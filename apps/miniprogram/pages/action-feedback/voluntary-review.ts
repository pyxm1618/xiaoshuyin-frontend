import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator } from './current-scope';
import type { DraftReceipt, PlanningContext } from './planning';

type Projection = Extract<components['schemas']['CaregiverVoluntaryPlanView'], { state: 'AVAILABLE' }>;
type Receipt = Projection['history'][number]['pause'] | NonNullable<Projection['history'][number]['resume']>;
type Target = NonNullable<Projection['target']>;
type ScopedRead = { kind: 'available'; projection: Projection } | { kind: 'unavailable' | 'failed' };
export type VoluntarySnapshot = (Extract<ScopedRead, { kind: 'available' }> & { caseVersion: number; caseStatus: string; phase: string })
  | Extract<ScopedRead, { kind: 'unavailable' | 'failed' }>;
export type ReviewTime = { dueAt: string; timezone: string };

function samePlan(a: DraftReceipt, b: DraftReceipt): boolean {
  return a.id === b.id && a.version === b.version && a.contentHash === b.contentHash;
}

function failedRead(result: { kind: string; status?: number }): ScopedRead & { kind: 'unavailable' | 'failed' } {
  return { kind: result.kind === 'http' && [401, 403, 404].includes(result.status ?? 0) ? 'unavailable' : 'failed' };
}

export async function readVoluntaryReviewProjection(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal: TransportSignal, receipt?: DraftReceipt,
): Promise<ScopedRead> {
  const result = await transport.request('/api/v1/cases/{id}/reviews', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    query: { view: 'VOLUNTARY_PAUSE', ...(receipt ? { planVersionId: receipt.id } : {}) },
  });
  if (signal.cancelled) return { kind: 'unavailable' };
  if (result.kind !== 'data') return failedRead(result);
  const projection = result.data;
  if (!('view' in projection) || projection.view !== 'VOLUNTARY_PAUSE' || projection.state !== 'AVAILABLE'
    || (receipt && !samePlan(receipt, projection.plan))) return { kind: 'unavailable' };
  const { history, plan } = projection;
  const matches = (row: Receipt) => row.caseId === locator.caseId && row.actorPersonId === context.personId && samePlan(row.plan, plan);
  if (history.some(({ pause, resume }) => !matches(pause) || resume
    && (!matches(resume) || resume.review.id !== pause.review.id || resume.caseVersion <= pause.caseVersion))) {
    return { kind: 'unavailable' };
  }
  return { kind: 'available', projection };
}

export async function readVoluntaryReview(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal: TransportSignal, receipt?: DraftReceipt,
): Promise<VoluntarySnapshot> {
  const journey = createJourney(transport);
  const current = await journey.readAuthorisedCurrent(context, signal);
  if (current.kind === 'unknown') return { kind: 'failed' };
  if (signal.cancelled || current.kind !== 'current' || current.caseId !== locator.caseId
    || current.version < locator.version || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };
  const read = await readVoluntaryReviewProjection(transport, context, locator, signal, receipt);
  if (read.kind !== 'available') return read;
  const { projection } = read;
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: projection.plan.id },
  });
  if (signal.cancelled) return { kind: 'unavailable' };
  if (result.kind !== 'data') return failedRead(result);
  const plan = result.data;
  if (!samePlan(plan, projection.plan) || plan.caseId !== locator.caseId || plan.ownerPersonId !== context.personId
    || plan.confirmation?.actorPersonId !== context.personId || plan.caseVersion !== current.version || plan.status !== projection.planStatus
    || projection.history.some(({ pause, resume }) => (resume ?? pause).caseVersion > current.version)) return { kind: 'unavailable' };
  const latest = await journey.readAuthorisedCurrent(context, signal);
  if (signal.cancelled || latest.kind !== 'current' || latest.caseId !== current.caseId || latest.version !== current.version
    || latest.status !== current.status || latest.phase !== current.phase) return { kind: 'unavailable' };
  const target = projection.target;
  const canDecide = !context.readOnly && latest.status === 'OPEN' && latest.phase === 'REVIEW'
    && (target?.operation === 'PAUSE_PLAN' && plan.status === 'ACTIVE'
      || target?.operation === 'RESUME_PLAN' && plan.status === 'PAUSED'
        && projection.history.some(entry => entry.pause.review.id === target.review.id && !entry.resume));
  return { kind: 'available', caseVersion: latest.version, caseStatus: latest.status, phase: latest.phase,
    projection: { ...projection, target: canDecide ? target : null } };
}

export async function submitVoluntaryDecision(
  transport: Transport, context: PlanningContext, locator: CaseLocator, displayed: Extract<VoluntarySnapshot, { kind: 'available' }>,
  target: Target, nextReview: ReviewTime | undefined, key: string, signal: TransportSignal, isCurrent: () => boolean,
  retryResume = false,
): Promise<{ snapshot: VoluntarySnapshot; notice: string; confirmedResume?: true; retryResume?: true }> {
  const exact = displayed.projection.plan;
  const before = await readVoluntaryReview(transport, context, locator, signal, exact);
  if (signal.cancelled || !isCurrent()) return { snapshot: { kind: 'unavailable' } as const, notice: '' };
  const mayRetryResume = target.operation === 'RESUME_PLAN' && !!nextReview && !context.readOnly;
  if (retryResume && mayRetryResume && before.kind === 'failed') {
    return { snapshot: before, notice: '暂时无法核实刚才的恢复，请重试。', retryResume: true };
  }
  const sameTarget = before.kind === 'available' && before.caseVersion === displayed.caseVersion
    && before.projection.target?.operation === target.operation && before.projection.target.review.id === target.review.id
    && before.projection.target.review.version === target.review.version;
  // An already committed resume no longer exposes a target. Only use the
  // exact history to authorize replay of the retained command, not its handoff.
  const mayRecoverReceipt = retryResume && mayRetryResume && before.kind === 'available'
    && before.caseVersion === displayed.caseVersion + 1 && before.phase === 'EXECUTION'
    && before.projection.planStatus === 'ACTIVE' && before.projection.history.some(({ resume }) =>
      resume?.review.id === target.review.id && resume.caseVersion === before.caseVersion
      && resume.nextReview.timezone === nextReview.timezone
      && Date.parse(resume.nextReview.dueAt) === Date.parse(nextReview.dueAt));
  if (!sameTarget && !mayRecoverReceipt) {
    return { snapshot: before, notice: '计划或回顾状态已变化，请核对后再决定。' };
  }
  const body = target.operation === 'PAUSE_PLAN' ? { ...target, planVersionId: exact.id }
    : nextReview ? { ...target, planVersionId: exact.id, nextReview } : undefined;
  if (!body) return { snapshot: before, notice: '请选择下次回顾时间。' };
  const result = await transport.request('/api/v1/cases/{id}/reviews', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'If-Match': `"case-v${displayed.caseVersion}"`, 'Idempotency-Key': key }, body,
  });
  if (signal.cancelled || !isCurrent()) return { snapshot: { kind: 'unavailable' } as const, notice: '' };
  if (result.kind === 'http' && [401, 403, 404].includes(result.status)) {
    return { snapshot: { kind: 'unavailable' } as const, notice: '当前无法提交这版计划的操作。' };
  }
  const snapshot = await readVoluntaryReview(transport, context, locator, signal, exact);
  if (signal.cancelled || !isCurrent()) return { snapshot: { kind: 'unavailable' }, notice: '' };
  if (result.kind === 'data' && 'operation' in result.data && snapshot.kind === 'available') {
    const response = result.data;
    const entry = snapshot.projection.history.find(row => row.pause.review.id === target.review.id);
    const recorded = target.operation === 'PAUSE_PLAN' ? entry?.pause : entry?.resume;
    if (response.operation === target.operation && recorded?.operation === response.operation
      && response.review.id === recorded.review.id && response.caseId === locator.caseId
      && response.actorPersonId === context.personId && samePlan(response.plan, exact)
      && response.caseVersion === displayed.caseVersion + 1 && recorded.caseVersion === response.caseVersion
      && recorded.decidedAt === response.decidedAt && snapshot.projection.planStatus === response.planStatus
      && snapshot.phase === (response.operation === 'PAUSE_PLAN' ? 'REVIEW' : 'EXECUTION')
      && (response.operation === 'PAUSE_PLAN' || recorded.operation === 'RESUME_PLAN'
        && response.nextReview.id === recorded.nextReview.id && response.nextReview.revision === recorded.nextReview.revision
        && response.nextReview.timezone === nextReview?.timezone && recorded.nextReview.timezone === response.nextReview.timezone
        && Date.parse(response.nextReview.dueAt) === Date.parse(nextReview.dueAt)
        && recorded.nextReview.dueAt === response.nextReview.dueAt)) {
      return target.operation === 'PAUSE_PLAN'
        ? { snapshot, notice: '已暂停这版计划。' }
        : { snapshot, notice: '已恢复同一版计划，并记录新的回顾时间。', confirmedResume: true };
    }
  }
  if (mayRetryResume && snapshot.kind !== 'unavailable'
    && (result.kind !== 'http' || result.status >= 500)) {
    return { snapshot, notice: '暂时无法核实刚才的恢复，请重新核对同一次提交。', retryResume: true };
  }
  return { snapshot, notice: result.kind === 'http' && result.status === 409
    ? '计划或回顾状态已变化，请核对后再决定。' : '暂时无法核实刚才的操作结果。请查看已记录的状态。' };
}
