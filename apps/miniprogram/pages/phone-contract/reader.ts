import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import type { TermField } from './terms';
import { projectPhoneAgreementTerms, termFields } from './terms';

export type PhoneContractContext = AuthorisedReadContext & {
  phoneContractRead?: true;
  // Trusted workflow handoff for explicit parent preparation actions on this Case.
  phoneContractPreparation?: CaseLocator & { accountId: string; personId: string; familyId: string };
  phoneContractRoleplay?: { professionalContentVersion: string };
};

export type Contract = components['schemas']['PhoneUseContractDto'];
export type RevisionTrigger = NonNullable<Contract['updateTrigger']>;

export interface Version {
  id: string;
  version: number;
  revision: number;
  pendingConfirmation: boolean;
  needsReview: boolean;
  supersedesId: Contract['supersedesId'];
  updateTrigger: Contract['updateTrigger'];
  updateReason: Contract['updateReason'];
  signature: 'available' | 'waiting' | 'active' | null;
  terms: { label: string; value: string }[];
}

export type PhoneContractVersions =
  | { kind: 'unavailable' }
  | { kind: 'available'; active: (Version & { blocked: boolean; reviewUpdatedAt: string | null; canRevise: boolean }) | null; open: (Version & { editableTerms: { field: TermField; label: string; draft: string }[] }) | null };

export function hasPreparationGrant(context: PhoneContractContext, locator: CaseLocator): boolean {
  const grant = context.phoneContractPreparation;
  return !!grant && grant.accountId === context.accountId && grant.personId === context.personId
    && grant.familyId === context.familyId && grant.caseId === locator.caseId && grant.version === locator.version;
}

export function canReadPhoneContracts(context: PhoneContractContext, locator: CaseLocator): boolean {
  return !context.readOnly || context.phoneContractRead === true || hasPreparationGrant(context, locator);
}

export function hasOwnSignature(contract: Contract, context: PhoneContractContext): boolean {
  const signed = contract.parentConfirmation;
  return contract.adultPartyPersonId === context.personId && signed?.kind === 'ADULT'
    && signed.personId === context.personId && signed.accountId === context.accountId
    && signed.draftRevision === contract.draftRevision && signed.authorizationAction === 'CASE_RESPOND_ASSESSMENT_SCENE';
}

function otherPartySigned(contract: Contract): boolean {
  const signed = contract.childConfirmation;
  return signed?.kind === 'CHILD' && signed.personId === contract.childPartyPersonId
    && signed.draftRevision === contract.draftRevision && signed.authorizationAction === 'PHONE_USE_CONTRACT_CONFIRM_SELF'
    && !!contract.childParticipationId && signed.participationId === contract.childParticipationId;
}

function projectVersion(contract: Contract, context: PhoneContractContext): Version {
  return {
    id: contract.id,
    version: contract.version,
    revision: contract.draftRevision,
    pendingConfirmation: contract.status === 'PENDING_CONFIRMATION',
    supersedesId: contract.supersedesId, updateTrigger: contract.updateTrigger, updateReason: contract.updateReason,
    needsReview: contract.reviewState === 'NEEDS_REVIEW',
    signature: hasOwnSignature(contract, context)
      ? contract.status === 'ACTIVE' && otherPartySigned(contract) ? 'active'
        : contract.status === 'PENDING_CONFIRMATION' && !contract.childConfirmation ? 'waiting' : null
      : null,
    terms: projectPhoneAgreementTerms(contract.terms),
  };
}

export async function readPhoneContractVersions(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator, signal?: TransportSignal,
): Promise<PhoneContractVersions> {
  return (await readPhoneContractSnapshot(transport, context, locator, signal)).view;
}

export async function readPhoneContractSnapshot(
  transport: Transport,
  context: PhoneContractContext,
  locator: CaseLocator,
  signal?: TransportSignal,
): Promise<{ view: PhoneContractVersions; openContract: Contract | null; activeContract?: Contract }> {
  const unavailable = { view: { kind: 'unavailable' } as const, openContract: null };
  if (!canReadPhoneContracts(context, locator)) return unavailable;
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal, true);
  if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version !== locator.version
    || current.status === 'SAFETY_HOLD') return unavailable;
  const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/current/versions', 'get', {
    bearerToken: context.bearerToken,
    pathParams: { id: locator.caseId },
    ...(signal ? { signal } : {}),
  });
  if (result.kind !== 'data' || result.status !== 200) return unavailable;
  const { activeVersion, openRevision } = result.data;
  const effective = activeVersion?.contract;
  if ((effective && (effective.caseId !== locator.caseId || effective.familyId !== context.familyId
    || effective.status !== 'ACTIVE'))
    || (openRevision && (openRevision.caseId !== locator.caseId || openRevision.familyId !== context.familyId
      || !['DRAFT', 'PENDING_CONFIRMATION'].includes(openRevision.status)))
    || (effective && openRevision && (effective.id === openRevision.id || effective.version >= openRevision.version))) {
    return unavailable;
  }
  const open = openRevision ? {
    ...projectVersion(openRevision, context),
    editableTerms: [] as { field: TermField; label: string; draft: string }[],
  } : null;
  const mayRespond = context.readOnly !== true && current.status === 'OPEN';
  if (mayRespond && openRevision && open && openRevision.status === 'DRAFT'
    && openRevision.adultPartyPersonId === context.personId && !openRevision.parentConfirmation && !openRevision.childConfirmation) {
    open.editableTerms = termFields
      .map(({ field, label }) => {
        const term = openRevision.terms[field];
        return { field, label, draft: term.state === 'VALUE' ? term.value : '' };
      });
  }
  if (mayRespond && openRevision && open && openRevision.adultPartyPersonId === context.personId
    && openRevision.reviewState === 'CURRENT' && !openRevision.parentConfirmation
    && Object.entries(openRevision.terms).some(([field, term]) => field !== 'purpose' && field !== 'executionPeriod'
      && term.state === 'VALUE' && term.value.trim())) {
    open.signature = 'available';
  }
  const active = effective ? projectVersion(effective, context) : null;
  const canReview = mayRespond && effective?.adultPartyPersonId === context.personId && effective.reviewState === 'NEEDS_REVIEW'
    && activeVersion?.execution.status === 'BLOCKED' && activeVersion.execution.reasonCode === 'PHONE_USE_CONTRACT_STALE_REVISION';
  const view: PhoneContractVersions = {
    kind: 'available',
    active: activeVersion && active ? {
      ...active,
      canRevise: mayRespond && !open && activeVersion.contract.adultPartyPersonId === context.personId
        && (activeVersion.execution.status === 'EXECUTABLE' || canReview),
      blocked: activeVersion.execution.status === 'BLOCKED',
      reviewUpdatedAt: canReview ? activeVersion.contract.updatedAt : null,
    } : null,
    open,
  };
  return { view, openContract: openRevision, ...(effective && { activeContract: effective }) };
}
