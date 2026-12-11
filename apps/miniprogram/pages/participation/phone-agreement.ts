import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { projectPhoneAgreementTerms } from '../phone-contract/terms';

type Contract = components['schemas']['PhoneUseContractDto'];
type Scope = Pick<components['schemas']['ParticipationResource'], 'id' | 'caseId' | 'personId' | 'state'>;
type ChildAccount = { accountId: string; personId: string; bearerToken: string };
interface Version {
  version: number;
  revision: number;
  pending: boolean;
  executionBlocked: boolean;
  signature: 'waiting' | 'active' | null;
  terms: ReturnType<typeof projectPhoneAgreementTerms>;
}
export type ChildAgreement =
  | { kind: 'loading' | 'unavailable' }
  | { kind: 'available'; active: Version | null; open: Version | null };

export type SignableRevision = Pick<Contract, 'id' | 'familyId' | 'caseId' | 'version' | 'draftRevision' | 'terms'>
  & { expectedCaseVersion: number };
export type ChildAgreementSnapshot = {
  temporarilyUnknown?: true;
  denied?: true;
  view: ChildAgreement;
  candidate?: SignableRevision;
  active: Contract | null;
  open: Contract | null;
};
export type SignatureIdentity = Omit<SignableRevision, 'terms'>;
export type SignatureResult = 'received' | 'changed' | 'rejected' | 'unknown';

const unavailable: ChildAgreementSnapshot = { view: { kind: 'unavailable' }, active: null, open: null };

function belongsToChild(contract: Contract | undefined | null, scope: Scope): contract is Contract {
  return !!contract && contract.caseId === scope.caseId && contract.childPartyPersonId === scope.personId
    && (contract.childParticipationId === scope.id || contract.status !== 'ACTIVE' && contract.childParticipationId === null);
}

function isChildSignature(contract: Contract, account: ChildAccount, scope: Scope): boolean {
  const signed = contract.childConfirmation;
  return belongsToChild(contract, scope) && contract.childParticipationId === scope.id
    && signed?.kind === 'CHILD' && signed.accountId === account.accountId && signed.personId === account.personId
    && signed.participationId === scope.id && signed.draftRevision === contract.draftRevision
    && signed.authorizationAction === 'PHONE_USE_CONTRACT_CONFIRM_SELF';
}

function adultSigned(contract: Contract): boolean {
  const signed = contract.parentConfirmation;
  return signed?.kind === 'ADULT' && signed.personId === contract.adultPartyPersonId
    && signed.draftRevision === contract.draftRevision && signed.authorizationAction === 'CASE_RESPOND_ASSESSMENT_SCENE';
}

function showVersion(contract: Contract, executionBlocked: boolean, account: ChildAccount, scope: Scope): Version {
  const own = isChildSignature(contract, account, scope);
  return {
    version: contract.version, revision: contract.draftRevision, pending: contract.status === 'PENDING_CONFIRMATION',
    executionBlocked, terms: projectPhoneAgreementTerms(contract.terms),
    signature: own && contract.status === 'ACTIVE' && adultSigned(contract) ? 'active'
      : own && contract.status === 'PENDING_CONFIRMATION' && !contract.parentConfirmation ? 'waiting' : null,
  };
}

function sameContract(contract: Contract | null, candidate: SignatureIdentity | SignableRevision): contract is Contract {
  return !!contract && contract.id === candidate.id && contract.familyId === candidate.familyId
    && contract.caseId === candidate.caseId && contract.version === candidate.version
    && contract.draftRevision === candidate.draftRevision
    && (!('terms' in candidate) || JSON.stringify(contract.terms) === JSON.stringify(candidate.terms));
}

export function sameSignableRevision(fresh: SignableRevision | undefined, shown: SignatureIdentity | SignableRevision): boolean {
  return !!fresh && fresh.id === shown.id && fresh.familyId === shown.familyId && fresh.caseId === shown.caseId
    && fresh.version === shown.version && fresh.draftRevision === shown.draftRevision
    && fresh.expectedCaseVersion === shown.expectedCaseVersion
    && (!('terms' in shown) || JSON.stringify(fresh.terms) === JSON.stringify(shown.terms));
}

export function matchingSignature(snapshot: ChildAgreementSnapshot, shown: SignatureIdentity | SignableRevision, account: ChildAccount, scope: Scope): boolean {
  return (sameContract(snapshot.active, shown) && isChildSignature(snapshot.active, account, scope) && adultSigned(snapshot.active))
    || (sameContract(snapshot.open, shown) && isChildSignature(snapshot.open, account, scope)
      && snapshot.open.status === 'PENDING_CONFIRMATION' && !snapshot.open.parentConfirmation);
}

export async function readChildPhoneAgreement(
  transport: Transport, account: ChildAccount, scope: Scope, mayQuerySignature: boolean, signal: TransportSignal,
): Promise<ChildAgreementSnapshot> {
  if (scope.state !== 'ACTIVE' || scope.personId !== account.personId) return unavailable;
  const options = { bearerToken: account.bearerToken, signal, pathParams: { id: scope.caseId } };
  const path = '/api/v1/cases/{id}/digital-use/contract/current/versions';
  const requested = await transport.request(path, 'get', {
    ...options, ...(mayQuerySignature ? { query: { include: 'CHILD_CONFIRMATION_CONTEXT' as const } } : {}),
  });
  // A deployment still on the old read contract may reject the opt-in query.
  const fallback = mayQuerySignature && requested.kind === 'http' && requested.status === 422
    && requested.error?.code === 'VALIDATION_ERROR';
  const result = fallback ? await transport.request(path, 'get', options) : requested;
  if (result.kind !== 'data' || result.status !== 200) {
    return result.kind === 'http' && [401, 403, 404].includes(result.status)
      ? { ...unavailable, denied: true } : { ...unavailable, temporarilyUnknown: true };
  }
  const effective = result.data.activeVersion;
  const draft = result.data.openRevision;
  const active = effective && effective.contract.status === 'ACTIVE' && belongsToChild(effective.contract, scope)
    ? effective.contract : null;
  // The service resolves the current child's same-Case participation for an
  // unbound open revision before authorizing this snapshot.
  const open = draft && (draft.status === 'DRAFT' || draft.status === 'PENDING_CONFIRMATION') && belongsToChild(draft, scope)
    ? draft : null;
  if (!active && !open || active && open && (active.familyId !== open.familyId || active.version >= open.version
    || active.id === open.id)) return unavailable;
  const caseVersion = result.data.expectedCaseVersion;
  const candidate = mayQuerySignature && !fallback && open?.reviewState === 'CURRENT' && !open.childConfirmation
    && typeof caseVersion === 'number' && Number.isSafeInteger(caseVersion) && caseVersion > 0
    ? { id: open.id, familyId: open.familyId, caseId: open.caseId, version: open.version, draftRevision: open.draftRevision,
      terms: open.terms, expectedCaseVersion: caseVersion } : undefined;
  return {
    view: { kind: 'available',
      active: active ? showVersion(active, effective?.execution.status === 'BLOCKED', account, scope) : null,
      open: open ? showVersion(open, false, account, scope) : null },
    active, open, ...(candidate ? { candidate } : {}),
  };
}

export async function confirmChildPhoneAgreement(
  transport: Transport, account: ChildAccount, scope: Scope, shown: SignatureIdentity | SignableRevision, key: string, signal: TransportSignal,
): Promise<SignatureResult> {
  if (scope.state !== 'ACTIVE' || scope.personId !== account.personId || scope.caseId !== shown.caseId || signal.cancelled) return 'rejected';
  const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/{version}/confirm', 'post', {
    bearerToken: account.bearerToken, signal, pathParams: { id: scope.caseId, version: shown.version },
    header: { 'Idempotency-Key': key },
    body: { expectedCaseVersion: shown.expectedCaseVersion, expectedDraftRevision: shown.draftRevision },
  });
  if (result.kind === 'data' && result.status === 200 && sameContract(result.data, shown)
    && isChildSignature(result.data, account, scope)
    && (result.data.status === 'PENDING_CONFIRMATION' || result.data.status === 'ACTIVE' && adultSigned(result.data))) return 'received';
  if (result.kind === 'http' && result.status === 409
    && (result.error?.code === 'STALE_CASE_VERSION' || result.error?.code === 'PHONE_USE_CONTRACT_STALE_REVISION')) return 'changed';
  if (result.kind === 'http' && result.status < 500) return 'rejected';
  return 'unknown';
}
