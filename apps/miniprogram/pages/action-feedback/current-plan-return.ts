import type { Transport, TransportSignal } from '../../transport/index';
import { createCurrentScope } from './current-scope';
import type { CaseLocator } from './current-scope';
import type { DraftReceipt, PlanningContext } from './planning';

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
