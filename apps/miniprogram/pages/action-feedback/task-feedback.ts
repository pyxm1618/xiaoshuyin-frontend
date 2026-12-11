import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import { readExactPlan } from './planning';
import type { DraftReceipt, PlanningContext } from './planning';

type Report = components['schemas']['CaregiverCheckinView'];
export type Checkin = components['schemas']['CaregiverCheckinRequest'] & { taskId: string };
type Task = components['schemas']['CaregiverExecutionTaskView'];
type TaskView = Task & { mayReport: boolean; records: Report[] };
export type ExecutionTasks = {
  kind: 'tasks';
  planStatus: 'ACTIVE' | 'PAUSED';
  inReview: boolean;
  items: TaskView[];
  planRecords: Report[];
  recent: { id: string; action: string; time: string; state: Report['executionState'] }[];
} | { kind: 'blocked' | 'uncertain' | 'conflict' };
export type CheckinResult = { kind: 'recorded'; id: string } | { kind: 'blocked' | 'uncertain' | 'conflict' };

function failure(result: { kind: string; status?: number }): { kind: 'blocked' | 'uncertain' | 'conflict' } {
  if (result.kind === 'http' && result.status === 409) return { kind: 'conflict' };
  if (result.kind === 'http' && result.status !== undefined && result.status < 500) return { kind: 'blocked' };
  return { kind: 'uncertain' };
}

export async function readExecutionTasks(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt, signal?: TransportSignal,
): Promise<ExecutionTasks> {
  const exact = await readExactPlan(transport, context, locator, receipt, signal);
  if (exact.kind === 'retry-read') return { kind: 'uncertain' };
  if (exact.kind !== 'exact') return { kind: 'blocked' };
  const { plan } = exact;
  if (plan.status !== 'ACTIVE' && plan.status !== 'PAUSED') return { kind: 'blocked' };
  const options = { bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, ...(signal ? { signal } : {}) };
  const response = await transport.request('/api/v1/cases/{id}/tasks', 'get', {
    ...options, query: { planVersionId: plan.id },
  });
  if (response.kind !== 'data') return failure(response);
  const { items, checkins, planVersionId } = response.data;
  if (planVersionId !== plan.id || new Set(items.map(task => task.id)).size !== items.length
    || items.some(task => task.ownerPersonId !== context.personId)
    || checkins.some(report => report.caseId !== locator.caseId || report.planVersionId !== plan.id
      || report.submittedByPersonId !== context.personId)) return { kind: 'blocked' };
  const current = await transport.request('/api/v1/cases/{id}', 'get', options);
  if (current.kind !== 'data') return failure(current);
  if (current.data.id !== locator.caseId || !current.data.primary || current.data.status === 'SAFETY_HOLD') return { kind: 'blocked' };
  if (current.data.version !== locator.version || current.data.phase !== exact.phase || current.data.status !== exact.caseStatus) {
    return { kind: 'conflict' };
  }
  const mayReport = !context.readOnly && exact.phase === 'EXECUTION' && exact.caseStatus === 'OPEN'
    && plan.status === 'ACTIVE' && plan.reviewState === 'CURRENT' && plan.intervention.reviewState === 'CURRENT'
    && plan.confirmation?.actorPersonId === context.personId;
  const now = Date.now();
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const recent = checkins
    .map(report => ({ report, timestamp: Date.parse(report.submittedAt) }))
    .filter(({ timestamp }) => timestamp >= weekAgo && timestamp <= now)
    .sort((first, second) => second.timestamp - first.timestamp)
    .map(({ report, timestamp }) => {
      const date = new Date(timestamp);
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return { id: report.id, action: items.find(task => task.id === report.taskId)?.action ?? '',
        time: `${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${minutes}`, state: report.executionState };
    });
  return { kind: 'tasks', planStatus: plan.status, inReview: exact.phase === 'REVIEW', recent, planRecords: checkins.filter(report => report.taskId === null), items: items.map(task => ({
    ...task,
    mayReport: mayReport && task.reviewState === 'CURRENT' && task.state !== 'PAUSED' && task.state !== 'CANCELLED',
    records: checkins.filter(report => report.taskId === task.id),
  })) };
}

function sameNotes(saved: string[], entered: string[]): boolean {
  return saved.length === entered.length && saved.every((entry, index) => entry === entered[index]);
}

export function matchesCheckin(report: Report, submitted: Checkin): boolean {
  return report.clientSubmissionId === submitted.clientSubmissionId && report.planVersionId === submitted.planVersionId
    && report.taskId === submitted.taskId && report.executionState === submitted.executionState
    && sameNotes(report.barriers, submitted.barriers) && sameNotes(report.observedChanges, submitted.observedChanges)
    && sameNotes(report.newConcerns, submitted.newConcerns) && report.sourceRefs.length === submitted.sourceRefs.length
    && report.sourceRefs.every((source, index) => {
      const original = submitted.sourceRefs[index];
      return source.type === original?.type && source.id === original.id;
    });
}

export async function submitCheckin(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt, body: Checkin,
  signal?: TransportSignal,
): Promise<CheckinResult> {
  if (context.readOnly || body.planVersionId !== receipt.id) return { kind: 'blocked' };
  const tasks = await readExecutionTasks(transport, context, locator, receipt, signal);
  if (tasks.kind !== 'tasks') return { kind: tasks.kind };
  const task = tasks.items.find(item => item.id === body.taskId);
  if (!task?.mayReport) return { kind: 'blocked' };
  const existing = task.records.find(report => report.clientSubmissionId === body.clientSubmissionId);
  if (existing) return matchesCheckin(existing, body) ? { kind: 'recorded', id: existing.id } : { kind: 'uncertain' };
  const result = await transport.request('/api/v1/cases/{id}/checkins', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, ...(signal ? { signal } : {}),
    header: { 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': body.clientSubmissionId }, body,
  });
  if (result.kind !== 'data') return failure(result);
  return result.data.caseId === locator.caseId && result.data.caseVersion === locator.version
    && result.data.planVersionId === receipt.id && result.data.submittedByPersonId === context.personId
    ? { kind: 'recorded', id: result.data.id } : { kind: 'uncertain' };
}
