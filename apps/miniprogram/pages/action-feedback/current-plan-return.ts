import type { Transport, TransportSignal } from '../../transport/index';
import { createCurrentScope } from './current-scope';
import type { CaseLocator } from './current-scope';
import type { DraftReceipt, DraftRead, PlanningContext } from './planning';
import { readStrictCurrentDraft, readStrictCurrentPendingConfirmation } from './planning';

export async function readActiveReturnPlan(
  transport: Transport, context: PlanningContext, locator: CaseLocator, planId: string, signal: TransportSignal,
): Promise<DraftReceipt | undefined> {
  if (context.readOnly || signal.cancelled) return;
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: planId },
  });
  if (signal.cancelled || result.kind !== 'data') return;
  const plan = result.data;
  if (plan.id !== planId || plan.caseId !== locator.caseId || plan.caseVersion !== locator.version
    || plan.ownerPersonId !== context.personId || plan.confirmation?.actorPersonId !== context.personId
    || plan.status !== 'ACTIVE' || plan.reviewState !== 'CURRENT') return;
  const current = await createCurrentScope(transport).openAuthorisedCurrent(context, locator, signal);
  if (signal.cancelled || current.kind !== 'current' || current.status !== 'OPEN' || current.phase !== 'EXECUTION') return;
  return { id: plan.id, version: plan.version, contentHash: plan.contentHash };
}

export async function readCurrentCaregiverPlan(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal: TransportSignal,
): Promise<{ kind: 'available'; receipt: DraftReceipt } | { kind: 'unavailable' | 'denied' | 'failed' }> {
  if (context.readOnly || signal.cancelled) return { kind: 'denied' };
  const result = await transport.request('/api/v1/cases/{id}/tasks', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId }, query: { view: 'CURRENT_CAREGIVER_PLAN' },
  });
  if (signal.cancelled || (result.kind === 'http' && (result.status === 401 || result.status === 404))) return { kind: 'denied' };
  if (result.kind !== 'data' || result.caseEtag !== `"case-v${locator.version}"`) return { kind: 'failed' };
  const projected = result.data;
  if (!('view' in projected) || projected.view !== 'CURRENT_CAREGIVER_PLAN') return { kind: 'failed' };
  if (projected.state === 'UNAVAILABLE') return { kind: 'unavailable' };
  if (projected.items.some(task => task.ownerPersonId !== context.personId)
    || projected.checkins.some(record => record.caseId !== locator.caseId || record.submittedByPersonId !== context.personId
      || record.planVersionId !== projected.planVersionId)) return { kind: 'failed' };
  const receipt = await readActiveReturnPlan(transport, context, locator, projected.planVersionId, signal);
  return receipt ? { kind: 'available', receipt } : { kind: 'failed' };
}


type LocatedOwnDraft = { kind: 'available'; receipt: DraftReceipt; draft: Extract<DraftRead, { status: string }> }
  | { kind: 'unavailable' | 'failed' };

export async function readCurrentOwnDraft(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal: TransportSignal,
  onUnauthenticated: () => void, expectedReceipt?: DraftReceipt,
): Promise<LocatedOwnDraft> {
  if (context.readOnly || signal.cancelled) return { kind: 'failed' };
  const found = await transport.request('/api/v1/cases/{id}/plans/current-draft', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
  });
  if (!signal.cancelled && found.kind === 'http' && found.status === 401) onUnauthenticated();
  if (signal.cancelled || found.kind !== 'data' || found.status !== 200
      || found.caseEtag !== `"case-v${locator.version}"`) return { kind: 'failed' };
  if (found.data.state === 'UNAVAILABLE') return { kind: 'unavailable' };
  if (found.data.caseId !== locator.caseId) return { kind: 'failed' };
  const receipt = { id: found.data.id, version: found.data.version, contentHash: found.data.contentHash };
  if (expectedReceipt && (expectedReceipt.id !== receipt.id || expectedReceipt.version !== receipt.version
    || expectedReceipt.contentHash !== receipt.contentHash)) return { kind: 'failed' };
  const draft = await readStrictCurrentDraft(transport, context, locator, receipt, signal, onUnauthenticated);
  if (signal.cancelled || draft.kind !== 'draft' || draft.status !== 'DRAFT') return { kind: 'failed' };
  return { kind: 'available', receipt, draft };
}


// This separate explicit read never interprets the DRAFT locator's failure or
// a prior receipt as a reason to search another status.
export async function readCurrentOwnPendingConfirmation(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal: TransportSignal,
  onUnauthenticated: () => void, expectedReceipt?: DraftReceipt,
): Promise<LocatedOwnDraft> {
  if (context.readOnly || signal.cancelled) return { kind: 'failed' };
  const current = await createCurrentScope(transport, onUnauthenticated).openAuthorisedCurrent(context, locator, signal);
  if (signal.cancelled || current.kind !== 'current' || current.status !== 'OPEN' || current.phase !== 'PLANNING') return { kind: 'failed' };
  const found = await transport.request('/api/v1/cases/{id}/plans/current-pending-confirmation', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
  });
  if (!signal.cancelled && found.kind === 'http' && found.status === 401) onUnauthenticated();
  if (signal.cancelled || found.kind !== 'data' || found.status !== 200
      || found.caseEtag !== `"case-v${locator.version}"`) return { kind: 'failed' };
  if (found.data.state === 'UNAVAILABLE') return { kind: 'unavailable' };
  if (found.data.caseId !== locator.caseId) return { kind: 'failed' };
  const receipt = { id: found.data.id, version: found.data.version, contentHash: found.data.contentHash };
  if (expectedReceipt && (expectedReceipt.id !== receipt.id || expectedReceipt.version !== receipt.version
    || expectedReceipt.contentHash !== receipt.contentHash)) return { kind: 'failed' };
  const plan = await readStrictCurrentPendingConfirmation(transport, context, locator, receipt, signal, onUnauthenticated);
  if (signal.cancelled || plan.kind !== 'known-plan' || plan.status !== 'PENDING_CONFIRMATION' || !plan.recoveredPending) return { kind: 'failed' };
  return { kind: 'available', receipt, draft: plan };
}
