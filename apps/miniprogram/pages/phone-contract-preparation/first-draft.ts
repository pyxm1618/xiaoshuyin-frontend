import type { Transport, TransportSignal } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import { readPhoneContractSnapshot } from '../phone-contract/reader';
import type { Contract, PhoneContractContext } from '../phone-contract/reader';
import { termFields } from '../phone-contract/terms';
import type { TermField, Terms } from '../phone-contract/terms';
import { readContractPreparation } from './reader';
import { readPreparationTool } from './tools';

export type DraftInput = Partial<Record<TermField, string>>;
type DraftBasis = { childPersonId: string; templateVersion: string; templateSource: string };
export type FirstDraftState =
  | { kind: 'unavailable' | 'loading' | 'changed' | 'unconfirmed' }
  | ({ kind: 'ready' } & DraftBasis)
  | { kind: 'saved'; version: number; revision: number };

export async function readFirstDraftBasis(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator, signal: TransportSignal,
): Promise<FirstDraftState> {
  if (context.readOnly) return { kind: 'unavailable' };
  const progress = await readPreparationTool(transport, context, locator, 'A4004', signal);
  if ((progress.kind !== 'ready' && progress.kind !== 'read-only') || !progress.saved
    || !progress.savedNotes.length || progress.targetPersonId === context.personId) return { kind: 'unavailable' };
  const childPersonId = progress.targetPersonId;
  const template = await readContractPreparation(transport, context, locator, 'template', signal);
  if (template.kind !== 'template') return { kind: 'unavailable' };
  const existing = await transport.request('/api/v1/cases/{id}/digital-use/contract/current/versions', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
  });
  const absent = existing.kind === 'http' && existing.status === 404 && existing.error?.code === 'PHONE_USE_CONTRACT_NOT_FOUND'
    || existing.kind === 'data' && existing.status === 200 && !existing.data.activeVersion && !existing.data.openRevision;
  return absent
    ? { kind: 'ready', childPersonId, templateVersion: template.version, templateSource: template.sourceText }
    : { kind: 'unavailable' };
}

export function firstDraftTerms(input: DraftInput): Terms | undefined {
  const term = (field: TermField): Terms[TermField] => {
    const value = input[field]?.trim();
    return value ? { state: 'VALUE', value } : { state: 'PENDING' };
  };
  if (termFields.some(({ field }) => (input[field]?.length ?? 0) > 8000)
    || !termFields.some(({ field }) => field !== 'purpose' && field !== 'executionPeriod' && term(field).state === 'VALUE')) return undefined;
  return {
    purpose: term('purpose'), phoneUseRules: term('phoneUseRules'), executionPeriod: term('executionPeriod'),
    parentSupportMeasures: term('parentSupportMeasures'), supervisionMeasures: term('supervisionMeasures'),
    incentives: term('incentives'), breachResponsibilities: term('breachResponsibilities'),
  };
}

function matchesDraft(candidate: Contract | null, context: PhoneContractContext, locator: CaseLocator,
  basis: DraftBasis, terms: Terms): candidate is Contract {
  return !!candidate && candidate.caseId === locator.caseId && candidate.familyId === context.familyId
    && candidate.adultPartyPersonId === context.personId && candidate.childPartyPersonId === basis.childPersonId
    && candidate.sourceTemplateVersion === basis.templateVersion && candidate.status === 'DRAFT'
    && candidate.draftRevision === 1 && candidate.parentConfirmation === null && candidate.childConfirmation === null
    && candidate.supersedesId === null && JSON.stringify(candidate.terms) === JSON.stringify(terms);
}

export async function createFirstDraft(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator, basis: DraftBasis,
  terms: Terms, makeKey: () => Promise<string | undefined>, signal: TransportSignal,
): Promise<FirstDraftState> {
  const current = await readFirstDraftBasis(transport, context, locator, signal);
  if (current.kind !== 'ready' || current.childPersonId !== basis.childPersonId
    || current.templateVersion !== basis.templateVersion || current.templateSource !== basis.templateSource) return { kind: 'changed' };
  const key = await makeKey();
  if (!key || signal.cancelled || context.readOnly) return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/drafts', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId }, header: { 'Idempotency-Key': key },
    body: { expectedCaseVersion: locator.version, adultPartyPersonId: context.personId, childPartyPersonId: basis.childPersonId,
      sourceTemplateVersion: basis.templateVersion, dependencyRefs: [], terms },
  });
  if (result.kind === 'http' && [401, 403, 404, 409, 422].includes(result.status)) return { kind: 'changed' };
  const readBack = await readPhoneContractSnapshot(transport, context, locator, signal);
  const visible = readBack.view.kind === 'available' && !readBack.view.active && readBack.openContract;
  if (result.kind !== 'data' || result.status !== 201 || !matchesDraft(result.data, context, locator, basis, terms)
    || !visible || !matchesDraft(visible, context, locator, basis, terms) || visible.id !== result.data.id
    || visible.version !== result.data.version) return { kind: 'unconfirmed' };
  return { kind: 'saved', version: visible.version, revision: visible.draftRevision };
}
