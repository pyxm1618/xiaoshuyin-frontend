import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createCurrentScope } from './current-scope';
import type { CaseLocator } from './current-scope';
import type { PlanningContext } from './planning';
import type { ReviewWaitFormDecision, ReviewWaitFormView } from './review-wait-form';

type Projection = Extract<components['schemas']['CaregiverReviewReadResponse'], { view: 'WAIT_FOR_OWN_OBSERVATION'; state: 'AVAILABLE' }>;
export type WaitTarget = NonNullable<Projection['target']>;
type Mutation = Extract<components['schemas']['CaregiverReviewMutationRequest'], { operation: ReviewWaitFormDecision['operation'] }>;
type OpenReview = Extract<components['schemas']['CaregiverReviewFullHistoryCollection']['items'][number], { version: 1 }>;
type History = Projection['history'][number];
export type WaitSnapshot = { kind: 'available'; projection: Projection; caseVersion: number; caseEtag: string }
  | { kind: 'denied' | 'unavailable' | 'failed' };

function sameReview(a: { id: string; version: number }, b: { id: string; version: number }): boolean {
  return a.id === b.id && a.version === b.version;
}

function matchesHistory(entry: History, context: PlanningContext, locator: CaseLocator, caseVersion: number): boolean {
  const { wait, report, resume } = entry;
  const matches = (fact: { caseId: string; actorPersonId: string; caseVersion: number; waitId: string }) =>
    fact.caseId === locator.caseId && fact.actorPersonId === context.personId && fact.caseVersion <= caseVersion
    && fact.waitId === wait.waitId;
  if (!matches(wait)) return false;
  if (resume && (!matches(resume) || resume.caseVersion <= wait.caseVersion
    || resume.planVersionId !== wait.planVersionId || !sameReview(resume.review, wait.review))) return false;
  if (report.state !== 'REPORTED') return report.state === 'UNAVAILABLE' || resume === null;
  const evidence = report.receipt;
  return matches(evidence) && evidence.caseVersion > wait.caseVersion
    && (!resume || (resume.reportId === evidence.reportId && resume.caseVersion > evidence.caseVersion));
}

export async function readReviewWait(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal: TransportSignal,
): Promise<WaitSnapshot> {
  if (context.readOnly || signal.cancelled) return { kind: 'denied' };
  const response = await transport.request('/api/v1/cases/{id}/reviews', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    query: { view: 'WAIT_FOR_OWN_OBSERVATION' },
  });
  if (signal.cancelled || (response.kind === 'http' && [401, 404].includes(response.status))) return { kind: 'denied' };
  if (response.kind !== 'data' || !response.caseEtag || !('view' in response.data)
    || response.data.view !== 'WAIT_FOR_OWN_OBSERVATION') return { kind: 'failed' };
  const projection = response.data;
  const current = await createCurrentScope(transport).readAuthorisedCurrent(context, signal);
  if (signal.cancelled || current.kind === 'session-unavailable' || current.kind === 'no-current') return { kind: 'denied' };
  if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version < locator.version
    || response.caseEtag !== `"case-v${current.version}"`) return { kind: 'failed' };
  if (current.status === 'SAFETY_HOLD' || current.status === 'CLOSED') return { kind: 'denied' };
  if (projection.state === 'UNAVAILABLE') return { kind: 'unavailable' };
  if (new Set(projection.history.map(item => item.wait.waitId)).size !== projection.history.length
    || projection.history.some(entry => !matchesHistory(entry, context, locator, current.version))) return { kind: 'failed' };
  const target = projection.target;
  if (target && (current.phase !== 'REVIEW' || (target.operation === 'WAIT' ? current.status !== 'OPEN'
    : current.status !== 'WAITING' || !projection.history.some(entry => !entry.resume && entry.wait.waitId === target.waitId
      && entry.wait.planVersionId === target.planVersionId && sameReview(entry.wait.review, target.review)
      && (target.operation === 'REPORT_WAIT_OBSERVATION' ? entry.report.state === 'NOT_REPORTED'
        && entry.wait.taskId === target.taskId && entry.wait.observationMethod === target.observationMethod
        : entry.report.state === 'REPORTED' && entry.report.receipt.reportId === target.reportId))))) {
    return { kind: 'failed' };
  }
  return { kind: 'available', projection, caseVersion: current.version, caseEtag: response.caseEtag };
}

function waitChoices(target: Extract<WaitTarget, { operation: 'WAIT' }>, open?: OpenReview) {
  if (!open || target.planVersionId !== open.planVersionId || !sameReview(target.review, open)) return [];
  const choices = target.items.flatMap(({ taskId, checkinId, observationMethod }) => {
    const task = open.executionSnapshot.items.find(item => item.id === taskId && item.ownerPersonId === open.reviewerSource);
    const checkin = open.executionSnapshot.checkins.find(item => item.id === checkinId && item.taskId === taskId
      && item.caseId === open.caseId && item.planVersionId === open.planVersionId && item.submittedByPersonId === open.reviewerSource
      && ['PARTIAL', 'COMPLETED'].includes(item.executionState));
    if (!task || !checkin || task.observationMethod !== observationMethod) return [];
    const state = checkin.executionState === 'PARTIAL' ? '完成一部分' : '已完成';
    const notes = [...checkin.observedChanges, ...checkin.barriers, ...checkin.newConcerns].join('；');
    const label = [task.action, state, checkin.submittedAt, notes].filter(Boolean).join(' · ');
    return [{ key: `${taskId}:${checkinId}`, label, observationMethod, taskId, checkinId }];
  });
  return choices.filter(choice => choices.filter(other => other.label === choice.label
    && other.observationMethod === choice.observationMethod).length === 1);
}

export function projectReviewWait(snapshot: WaitSnapshot, open?: OpenReview): ReviewWaitFormView {
  if (snapshot.kind !== 'available') return { kind: snapshot.kind === 'failed' ? 'failed' : 'hidden' };
  const { target, history } = snapshot.projection;
  const choices = target?.operation === 'WAIT'
    ? waitChoices(target, open).map(({ key, label, observationMethod }) => ({ key, label, observationMethod })) : [];
  const action = target?.operation === 'WAIT' ? (choices.length ? { operation: target.operation, choices } : undefined)
    : target?.operation === 'REPORT_WAIT_OBSERVATION' ? { operation: target.operation, observationMethod: target.observationMethod }
      : target?.operation === 'RESUME_AFTER_INFORMATION' ? { operation: target.operation } : undefined;
  return { kind: 'available', history: history.map(({ wait, report, resume }) => {
    const result = report.state === 'REPORTED' ? report.receipt.result : undefined;
    return { reason: wait.reason, observationMethod: wait.observationMethod,
      reportState: report.state === 'REPORTED' ? report.receipt.result.state : report.state,
      ...(result && 'statement' in result ? { statement: result.statement } : {}), resumed: resume !== null };
  }), ...(action ? { action } : {}) };
}

export function resumedObservationSources(snapshot: WaitSnapshot, review?: OpenReview) {
  if (snapshot.kind !== 'available' || !review) return [];
  return snapshot.projection.history.flatMap(({ wait, report, resume }) => {
    if (!resume || report.state !== 'REPORTED' || wait.planVersionId !== review.planVersionId
      || !sameReview(wait.review, review) || !('sourceRef' in report.receipt.result)) return [];
    const { result } = report.receipt;
    return 'sourceRef' in result ? [{ id: result.sourceRef.id, statement: result.statement }] : [];
  });
}

export function reviewWaitCommand(target: WaitTarget | null, decision: ReviewWaitFormDecision, open?: OpenReview): Mutation | undefined {
  if (!target || target.operation !== decision.operation) return;
  if (target.operation === 'WAIT' && decision.operation === 'WAIT') {
    const choice = waitChoices(target, open).find(item => item.key === decision.choiceKey);
    const reason = decision.reason.trim();
    if (!choice || !reason || reason.length > 8000) return;
    return { operation: 'WAIT', planVersionId: target.planVersionId, review: target.review,
      taskId: choice.taskId, checkinId: choice.checkinId, reason };
  }
  if (target.operation === 'REPORT_WAIT_OBSERVATION' && decision.operation === 'REPORT_WAIT_OBSERVATION') {
    const { state } = decision.answer;
    const statement = decision.answer.statement?.trim();
    if ((state === 'OBSERVED_CHANGE' && !statement) || (statement && statement.length > 8000)) return;
    const answer = state === 'OBSERVED_CHANGE' ? { state, statement: statement! } : { state, ...(statement ? { statement } : {}) };
    return { operation: 'REPORT_WAIT_OBSERVATION', waitId: target.waitId, answer };
  }
  if (target.operation === 'RESUME_AFTER_INFORMATION') {
    return { operation: 'RESUME_AFTER_INFORMATION', waitId: target.waitId, reportId: target.reportId };
  }
}

export async function submitReviewWait(
  transport: Transport, context: PlanningContext, locator: CaseLocator, snapshot: Extract<WaitSnapshot, {kind:'available'}>,
  command: Mutation, key: string, signal: TransportSignal,
) {
  return transport.request('/api/v1/cases/{id}/reviews', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'If-Match': snapshot.caseEtag, 'Idempotency-Key': key }, body: command,
  });
}

export function recordedWaitResult(snapshot: WaitSnapshot, previous: Extract<WaitSnapshot, {kind:'available'}>, command: Mutation) {
  if (snapshot.kind !== 'available' || snapshot.caseVersion !== previous.caseVersion + 1) return;
  const target = previous.projection.target;
  const history = snapshot.projection.history;
  const match = history.find(entry => {
    if (command.operation === 'WAIT') {
      const { wait } = entry;
      return wait.caseVersion === snapshot.caseVersion && wait.planVersionId === command.planVersionId
        && sameReview(wait.review, command.review) && wait.taskId === command.taskId && wait.checkinId === command.checkinId
        && wait.reason === command.reason;
    }
    if (entry.wait.waitId !== command.waitId || !target || entry.wait.planVersionId !== target.planVersionId
      || !sameReview(entry.wait.review, target.review)) return false;
    if (command.operation === 'REPORT_WAIT_OBSERVATION') {
      const result = entry.report.state === 'REPORTED' ? entry.report.receipt : undefined;
      return result?.caseVersion === snapshot.caseVersion && result.result.state === command.answer.state
        && ('statement' in result.result ? result.result.statement : undefined) === command.answer.statement;
    }
    return entry.resume?.caseVersion === snapshot.caseVersion && entry.resume.reportId === command.reportId;
  });
  return match;
}
