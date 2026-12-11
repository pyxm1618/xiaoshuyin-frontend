import type { Transport, TransportSignal } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import { readPhoneContractSnapshot } from './reader';
import type { TermField } from './terms';
import type { Contract, PhoneContractContext, PhoneContractVersions, Version } from './reader';

type EditOutcome = {
  view: PhoneContractVersions;
  status: 'verified' | 'changed' | 'retry-key' | 'rejected' | 'unconfirmed';
};

function matchesSavedDraft(candidate: Contract | null, source: Contract, terms: Contract['terms']): boolean {
  return candidate?.id === source.id && candidate.caseId === source.caseId && candidate.familyId === source.familyId
    && candidate.adultPartyPersonId === source.adultPartyPersonId && candidate.childPartyPersonId === source.childPartyPersonId
    && candidate.version === source.version && candidate.draftRevision === source.draftRevision + 1
    && candidate.status === 'DRAFT' && candidate.reviewState === 'CURRENT' && candidate.parentConfirmation === null && candidate.childConfirmation === null
    && JSON.stringify(candidate.terms) === JSON.stringify(terms)
    && JSON.stringify(candidate.dependencyRefs) === JSON.stringify(source.dependencyRefs);
}

export async function saveDraftTerm(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator, displayed: Version,
  field: TermField, value: string, makeKey: () => Promise<string | undefined>, signal: TransportSignal,
): Promise<EditOutcome> {
  const { view, openContract } = await readPhoneContractSnapshot(transport, context, locator, signal);
  const open = view.kind === 'available' ? view.open : null;
  if (!open?.editableTerms.some(term => term.field === field) || !openContract || open.id !== displayed.id || open.version !== displayed.version
    || open.revision !== displayed.revision || JSON.stringify(open.terms) !== JSON.stringify(displayed.terms)) {
    return { view, status: 'changed' };
  }
  if (signal.cancelled) return { view, status: 'unconfirmed' };
  const key = await makeKey();
  if (signal.cancelled) return { view, status: 'unconfirmed' };
  if (context.readOnly === true) {
    return { view: { kind: 'unavailable' }, status: 'changed' };
  }
  if (!key) return { view, status: 'retry-key' };
  const terms: Contract['terms'] = { ...openContract.terms, [field]: { state: 'VALUE', value } };
  const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/drafts/{version}', 'patch', {
    bearerToken: context.bearerToken, signal,
    pathParams: { id: locator.caseId, version: open.version },
    header: { 'Idempotency-Key': key },
    body: { expectedCaseVersion: locator.version, expectedDraftRevision: open.revision,
      dependencyRefs: openContract.dependencyRefs, terms },
  });
  const refreshed = await readPhoneContractSnapshot(transport, context, locator, signal);
  if (result.kind === 'data' && result.status === 200 && matchesSavedDraft(result.data, openContract, terms)
    && matchesSavedDraft(refreshed.openContract, openContract, terms)) {
    return { view: refreshed.view, status: 'verified' };
  }
  if (result.kind === 'http') {
    if (result.status === 409) return { view: refreshed.view, status: 'changed' };
    if ([401, 403, 404, 422].includes(result.status)) return { view: refreshed.view, status: 'rejected' };
  }
  return { view: refreshed.view, status: 'unconfirmed' };
}
