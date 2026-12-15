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
export type DraftTerm = Contract['terms'][TermField];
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
  | { kind: 'available'; active: (Version & { feedbackTarget: string | null; feedbackWritable: boolean; blocked: boolean; reviewUpdatedAt: string | null; canRevise: boolean }) | null; open: (Version & { editableTerms: EditableTerm[] }) | null };
type EditableTerm = { field: TermField; label: string; term: DraftTerm };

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

function temporaryReadFailure(result: { kind: string; status?: number }): boolean {
  return result.kind === 'network' || result.kind === 'timeout' || (result.kind === 'http' && (result.status ?? 0) >= 500);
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
    editableTerms: [] as EditableTerm[],
  } : null;
  const mayRespond = context.readOnly !== true && current.status === 'OPEN';
  if (mayRespond && openRevision && open && openRevision.status === 'DRAFT'
    && openRevision.adultPartyPersonId === context.personId && !openRevision.parentConfirmation && !openRevision.childConfirmation) {
    open.editableTerms = termFields.map(({ field, label }) => ({ field, label, term: openRevision.terms[field] }));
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
      feedbackTarget: activeVersion.execution.status === 'EXECUTABLE' && hasOwnSignature(activeVersion.contract, context)
        ? activeVersion.contract.childPartyPersonId : null,
      feedbackWritable: mayRespond,
      blocked: activeVersion.execution.status === 'BLOCKED',
      reviewUpdatedAt: canReview ? activeVersion.contract.updatedAt : null,
    } : null,
    open,
  };
  return { view, openContract: openRevision, ...(effective && { activeContract: effective }) };
}

type EffectiveVersion = NonNullable<Extract<PhoneContractVersions, { kind: 'available' }>['active']>;
export type FeedbackItems = components['schemas']['A4011FeedbackView']['items'];
export type FeedbackIntent = { key: string; note: string; revision: number };
const feedbackPath = '/api/v1/cases/{id}/scene/nodes/{nodeCode}';

async function currentFeedbackVersion(transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  selected: EffectiveVersion, signal: TransportSignal) {
  // Journey also returns unknown for some denials. Preserve the actual failure category
  // without repeating identity reads or changing the shared authorization checks.
  let temporary = false;
  const request = new Proxy(transport.request, {
    async apply(target, _receiver, args: Parameters<Transport['request']>) {
      const result = await target.apply(transport, args);
      temporary = temporaryReadFailure(result);
      return result;
    },
  });
  const view = await readPhoneContractVersions({ request }, context, locator, signal);
  if (temporary) return 'offline' as const;
  const active = view.kind === 'available' && view.active;
  return active && active.feedbackTarget && active.feedbackTarget === selected.feedbackTarget
    && active.id === selected.id && active.version === selected.version && active.revision === selected.revision
    && !signal.cancelled ? active : null;
}

export async function readOwnFeedback(transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  selected: EffectiveVersion, signal: TransportSignal) {
  const active = await currentFeedbackVersion(transport, context, locator, selected, signal);
  if (!active || active === 'offline') return active;
  const result = await transport.request(feedbackPath, 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, nodeCode: 'A4011' },
    query: { view: 'OWN_EXECUTION_FEEDBACK', contractVersionId: active.id, contractVersion: active.version },
  });
  if (temporaryReadFailure(result)) return 'offline' as const;
  if (result.kind !== 'data' || !('items' in result.data) || result.data.contractVersionId !== active.id
    || result.data.contractVersion !== active.version || signal.cancelled) return null;
  return { items: result.data.items, writable: active.feedbackWritable };
}

export function validFeedback(note: string): boolean {
  return !!note.trim() && Array.from(note).length <= 4000;
}

export async function writeOwnFeedback(transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  selected: EffectiveVersion, signal: TransportSignal, note: string, retry: FeedbackIntent | undefined,
  createKey: () => Promise<string | undefined>): Promise<'changed' | 'verified' | 'no-key' | FeedbackIntent> {
  if (!validFeedback(note) || context.readOnly || (retry && retry.note !== note)) return 'changed';
  const active = await currentFeedbackVersion(transport, context, locator, selected, signal);
  if (active === 'offline') return retry ?? 'changed';
  if (!active?.feedbackWritable || !active.feedbackTarget) return 'changed';
  const options = { bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, nodeCode: 'A4011' } };
  const scene = await transport.request(feedbackPath, 'get', options);
  if (retry && temporaryReadFailure(scene)) return retry;
  if (scene.kind !== 'data' || scene.data.caseId !== locator.caseId || scene.data.caseVersion !== locator.version
    || scene.data.targetPersonId !== active.feedbackTarget || signal.cancelled) return 'changed';
  const { node, scenePackageVersion, targetPersonId } = scene.data;
  if (node.nodeCode !== 'A4011' || node.sourceNodeCode !== 'A4011'
    || !['AVAILABLE', 'IN_PROGRESS', 'COMPLETED'].includes(node.status)
    || (retry && retry.revision !== node.revision)) return 'changed';
  const key = retry?.key ?? await createKey();
  if (!key || signal.cancelled) return 'no-key';
  const receipt = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    ...options, header: { 'Idempotency-Key': key },
    body: { targetPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: node.revision,
      expectedScenePackageVersion: scenePackageVersion, response: { action: 'EXECUTION_FEEDBACK',
        contractVersionId: active.id, contractVersion: active.version, note } },
  });
  if (receipt.kind === 'http' && [401, 403, 404, 409, 422].includes(receipt.status)) return 'changed';
  if (receipt.kind === 'data' && receipt.status === 200 && receipt.data.caseId === locator.caseId
    && receipt.data.targetPersonId === targetPersonId && receipt.data.scenePackageVersion === scenePackageVersion
    && receipt.data.caseVersion >= locator.version) return 'verified';
  return { key, note, revision: node.revision };
}
