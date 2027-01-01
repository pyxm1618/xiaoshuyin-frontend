import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { readVoluntaryReviewProjection } from './voluntary-review';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import type { DraftReceipt, PlanningContext } from './planning';
import { readConfirmedReturnReviewTarget, sameConfirmedReturn } from '../plan-followups/reader';
import type { ConfirmedReturnReviewTarget } from '../plan-followups/reader';
import { readReviewWait, resumedObservationSources } from './review-wait';
import type { WaitSnapshot } from './review-wait';

type HistoryRow = components['schemas']['CaregiverReviewFullHistoryCollection']['items'][number];
type FullReview = Exclude<HistoryRow, { state: 'COMPLETED_BASIS_EXPIRED' }>;
type HistoryItem = Exclude<FullReview, { nextAction: 'MAINTENANCE' }>;
type OpenReview = Extract<HistoryItem, { version: 1 }>;
type CompletedReview = Extract<HistoryItem, { version: 2 }>;
type SourceRef = OpenReview['checkinRefs'][number];
type SourceEntry = HistoryItem['sourceIndex'][number];
type RefLike = { type: SourceEntry['ref']['type']; id: string };
export type ReviewAction = CompletedReview['nextAction'];
export const reviewActionLabels = {
  CONTINUE: '继续这版计划', ADJUST_PLAN: '调整照护计划', REASSESS: '重新了解当前问题',
} satisfies Record<ReviewAction, string>;
type Plan = components['schemas']['CaregiverPlanVersion'];
const executionLabels = {
  UNKNOWN: '暂不确定', IN_PROGRESS: '正在做', PARTIAL: '完成一部分', COMPLETED: '已完成', NOT_EXECUTED: '未执行',
  DECLINED: '不愿回答',
} satisfies Record<HistoryItem['executionState'] | 'DECLINED', string>;
const baselineLabels = {
  ASSERTION: '陈述记录', OBSERVATION: '观察记录', DIALOGUE_MESSAGE: '交流记录', CHECKIN: '行动反馈',
} satisfies Record<HistoryItem['goal']['baselineRefs'][number]['type'], string>;
const unknownStateLabels = {
  NOT_COLLECTED: '未采集', UNKNOWN: '未知', DECLINED: '不愿回答', NOT_APPLICABLE: '不适用',
} satisfies Record<HistoryItem['formulationSnapshot']['unknowns'][number]['state'], string>;
const sourceKindLabels: Partial<Record<NonNullable<SourceEntry['sourceKind']>, string>> = {
  SELF_STATEMENT: '本人陈述',
  GUARDIAN_OBSERVATION: '监护人观察',
  GUARDIAN_RELAY: '监护人转述',
  OTHER_MEMBER_RELAY: '其他成员转述',
  MANUAL_DEVICE_DATA: '手动记录的设备数据',
  STAFF_RECORD: '工作人员记录',
  AI_HYPOTHESIS: 'AI 假设',
};
const refTypes = new Set<string>(['ASSERTION', 'OBSERVATION', 'DIALOGUE_MESSAGE', 'CHECKIN']);

type ReviewBasis = {
  primaryProblem?: string;
  primaryProblemSources?: string;
  goalSources?: string;
  plannedActions?: string[];
  unknowns?: { key: number; topic: string; state: string; sources?: string }[];
  conflicts?: { key: number; topic: string; sources?: string }[];
};

function indexSources(entries: SourceEntry[]): Map<string, SourceEntry | null> {
  const index = new Map<string, SourceEntry | null>();
  for (const entry of entries) {
    const key = `${entry.ref.type}:${entry.ref.id}`;
    index.set(key, index.has(key) ? null : entry);
  }
  return index;
}

function describeSources(
  refs: readonly RefLike[],
  sources: Map<string, SourceEntry | null>,
  ownCheckin?: { id: string; personId: string },
): string | undefined {
  const labels: string[] = [];
  for (const ref of refs) {
    const entry = sources.get(`${ref.type}:${ref.id}`);
    if (!entry || !entry.sourceKind) continue;
    if (ownCheckin && ref.type === 'CHECKIN' && ref.id === ownCheckin.id
      && entry.sourcePersonId !== null && entry.sourcePersonId !== ownCheckin.personId) continue;
    const label = sourceKindLabels[entry.sourceKind];
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels.length ? labels.join('、') : undefined;
}

function extractRefs(value: unknown): RefLike[] {
  if (!Array.isArray(value)) return [];
  const refs: RefLike[] = [];
  for (const item of value) {
    if (item && typeof item === 'object' && 'type' in item && 'id' in item
      && typeof item.type === 'string' && refTypes.has(item.type) && typeof item.id === 'string') {
      refs.push({ type: item.type as SourceEntry['ref']['type'], id: item.id });
    }
  }
  return refs;
}

function ownTaskAction(item: HistoryItem, taskId: string | null): string | undefined {
  if (!taskId) return undefined;
  const matched = item.executionSnapshot.items.filter(task => task.id === taskId);
  if (matched.length !== 1) return undefined;
  const [task] = matched;
  if (!task || task.ownerPersonId !== item.reviewerSource) return undefined;
  const action = task.action.trim();
  return action || undefined;
}

function buildBasis(item: HistoryItem, sources: Map<string, SourceEntry | null>): ReviewBasis | undefined {
  const { formulationSnapshot, goal } = item;
  const primaryProblem = formulationSnapshot.primaryProblem.text.trim();
  const primaryProblemSources = primaryProblem ? describeSources(formulationSnapshot.primaryProblem.evidenceRefs, sources) : undefined;
  const goalSources = describeSources(goal.baselineRefs, sources);
  const plannedActions = item.goalParentActions
    .map(action => action.trim())
    .filter((action, index, list) => action.length > 0 && list.indexOf(action) === index);
  const unknowns = formulationSnapshot.unknowns.flatMap(entry => {
    const topic = entry.topic.trim();
    if (!topic) return [];
    const unknownSources = describeSources(entry.evidenceRefs, sources);
    return [{ topic, state: unknownStateLabels[entry.state], ...(unknownSources ? { sources: unknownSources } : {}) }];
  }).map((entry, key) => ({ key, ...entry }));
  const conflicts = formulationSnapshot.conflicts.flatMap(entry => {
    if (!entry || typeof entry !== 'object' || !('topic' in entry) || typeof entry.topic !== 'string') return [];
    const topic = entry.topic.trim();
    if (!topic) return [];
    const conflictSources = 'evidenceRefs' in entry ? describeSources(extractRefs(entry.evidenceRefs), sources) : undefined;
    return [{ topic, ...(conflictSources ? { sources: conflictSources } : {}) }];
  }).map((entry, key) => ({ key, ...entry }));
  const basis: ReviewBasis = {
    ...(primaryProblem ? { primaryProblem } : {}),
    ...(primaryProblemSources ? { primaryProblemSources } : {}),
    ...(goalSources ? { goalSources } : {}),
    ...(plannedActions.length ? { plannedActions } : {}),
    ...(unknowns.length ? { unknowns } : {}),
    ...(conflicts.length ? { conflicts } : {}),
  };
  return Object.keys(basis).length ? basis : undefined;
}

function checkinRefs(item: OpenReview): SourceRef[] {
  const ownIds = new Set(item.executionSnapshot.checkins.filter(record => record.submittedByPersonId === item.reviewerSource
    && record.caseId === item.caseId && record.planVersionId === item.planVersionId).map(record => record.id));
  return item.checkinRefs.filter(ref => ref.type === 'CHECKIN' && ownIds.has(ref.id));
}

function reviewFacts(item: HistoryItem, key: number, canComplete: boolean, noSelectableFeedback: boolean, canPrepareSuccessor: boolean, voluntaryPauseRecorded: boolean,
  separateCompletion?: { time: string; label: string }) {
  const { goal, executionSnapshot } = item;
  const selectableIds = new Set(item.version === 1 && canComplete ? checkinRefs(item).map(ref => ref.id) : []);
  const usedFeedbackIds = new Set(item.version === 2 ? item.completionBasis?.sourceRefs
    .filter(ref => ref.type === 'CHECKIN').map(ref => ref.id) : []);
  const sources = separateCompletion ? new Map<string, SourceEntry | null>() : indexSources(item.sourceIndex);
  const basis = separateCompletion ? undefined : buildBasis(item, sources);
  const feedback = executionSnapshot.checkins
    .filter(record => record.submittedByPersonId === item.reviewerSource
      && record.caseId === item.caseId && record.planVersionId === item.planVersionId)
    .map((record, index) => {
      const taskAction = separateCompletion ? undefined : ownTaskAction(item, record.taskId);
      const recordSources = separateCompletion ? undefined
        : describeSources([{ type: 'CHECKIN', id: record.id }, ...record.sourceRefs], sources, { id: record.id, personId: item.reviewerSource });
      return {
        index, id: record.id, taskId: record.taskId, time: localDateTime(record.submittedAt), state: executionLabels[record.executionState],
        selectable: selectableIds.has(record.id), usedInCompletion: usedFeedbackIds.has(record.id),
        barriers: record.barriers, observedChanges: record.observedChanges, newConcerns: record.newConcerns,
        ...(taskAction ? { taskAction } : {}),
        ...(recordSources ? { sources: recordSources } : {}),
      };
    });
  return {
    key, openedAt: localDateTime(item.openedAt), planVersion: item.planSnapshot.version,
    goal: goal.targetDescription, method: goal.observationMethod, window: goal.observationWindow,
    protectiveConditions: goal.protectiveConditions, baselineTypes: [...new Set(goal.baselineRefs.map(ref => baselineLabels[ref.type]))].join('、'),
    ...(basis ? { basis } : {}),
    voluntaryPauseRecorded, state: executionLabels[item.executionState], feedbackCount: feedback.length, feedback, canComplete, noSelectableFeedback, canPrepareSuccessor,
    ...(separateCompletion ? { completion: separateCompletion } : item.version === 2 ? {
      completion: { time: localDateTime(item.completedAt), action: item.nextAction, label: reviewActionLabels[item.nextAction],
        rationale: item.completionBasis?.rationale, uncertainty: item.uncertainty },
    } : {}),
  };
}

export type ReviewView =
  | { kind: 'unavailable' | 'failed' }
  | { kind: 'empty'; planVersion: number; canOpen: boolean; plannedAt?: string; beforePlannedDate?: true }
  | { kind: 'history'; items: ReturnType<typeof reviewFacts>[]; canOpen: boolean; planVersion: number; planPaused: boolean; phase: string };
type Snapshot = {
  view: ReviewView; caseVersion?: number; phase?: string; items?: HistoryItem[]; openReview?: OpenReview | undefined; adjustReview?: CompletedReview | undefined; adjustedIntervention?: Plan['intervention'] | undefined;
};
type ReviewResult = Snapshot & { notice: string };

const unavailable = { view: { kind: 'unavailable' } } as const;
const failed = { view: { kind: 'failed' } } as const;

function readFailure(result: { kind: string; status?: number }): Snapshot {
  return result.kind === 'http' && (result.status === 401 || result.status === 403 || result.status === 404) ? unavailable : failed;
}

function matchesReview(item: FullReview, plan: Plan, caseVersion: number): boolean {
  const snapshot = item.planSnapshot;
  return item.review_scope === 'CASE_OVERALL' && item.caseId === plan.caseId && item.caseVersion <= caseVersion
    && item.planVersionId === plan.id && item.executionSnapshot.planVersionId === plan.id
    && snapshot.id === plan.id && snapshot.version === plan.version && snapshot.contentHash === plan.contentHash
    && snapshot.caseId === plan.caseId && snapshot.ownerPersonId === plan.ownerPersonId
    && item.reviewerSource === plan.ownerPersonId && snapshot.confirmation.actorPersonId === plan.ownerPersonId
    && snapshot.confirmation.confirmedAt === plan.confirmation?.confirmedAt
    && item.goal.goal.id === plan.goal.goal.id && item.goal.goal.version === plan.goal.goal.version
    && item.formulationSnapshot.caseId === plan.caseId
    && item.formulationSnapshot.id === plan.goal.formulation.id
    && item.formulationSnapshot.version === plan.goal.formulation.version;
}

export async function readPlanReview(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt,
  signal: TransportSignal, requireManager = false,
): Promise<Snapshot> {
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal, requireManager);
  if (signal.cancelled || current.kind === 'session-unavailable' || current.kind === 'no-current') return unavailable;
  if (current.kind !== 'current') return failed;
  if (current.caseId !== locator.caseId || current.version < locator.version || current.status === 'SAFETY_HOLD') {
    return unavailable;
  }
  const options = { bearerToken: context.bearerToken, signal };
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    ...options, pathParams: { id: receipt.id },
  });
  if (signal.cancelled) return unavailable;
  if (result.kind !== 'data') return readFailure(result);
  const plan = result.data;
  if (plan.caseId !== locator.caseId || plan.caseVersion !== current.version || plan.id !== receipt.id
    || plan.version !== receipt.version || plan.contentHash !== receipt.contentHash
    || plan.ownerPersonId !== context.personId || plan.confirmation?.actorPersonId !== context.personId
    || (plan.status !== 'ACTIVE' && plan.status !== 'PAUSED')) return unavailable;

  const reviews = await transport.request('/api/v1/cases/{id}/reviews', 'get', {
    ...options, pathParams: { id: locator.caseId }, query: { planVersionId: plan.id, view: 'FULL_HISTORY' },
  });
  if (signal.cancelled) return unavailable;
  if (reviews.kind !== 'data') return readFailure(reviews);
  if (!('items' in reviews.data)) return failed;
  const { planVersionId, items: rows } = reviews.data;
  if (planVersionId !== plan.id || new Set(rows.map(row => row.id + ':' + row.version)).size !== rows.length
    || rows.some(row => !('state' in row) && !matchesReview(row, plan, current.version))) return unavailable;
  // Keep each newer completion together with its OPEN row outside the legacy action list.
  const separate = new Map<string, { time: string; label: string }>();
  for (const row of rows) {
    if (!('state' in row) && row.nextAction !== 'MAINTENANCE') continue;
    const opened = rows.find(item => item.id === row.id && item.version === 1);
    if (!opened || opened.version !== 1 || opened.caseVersion >= ('state' in row ? current.version : row.caseVersion)) return unavailable;
    separate.set(row.id, { time: localDateTime(row.completedAt),
      label: 'state' in row ? '已完成，相关观察已过有效期' : '已完成，进入维持阶段' });
  }
  const items = rows.filter((row): row is HistoryItem => !separate.has(row.id));
  const finished = new Set(items.filter(item => item.version === 2).map(item => item.id));
  // The original history retains the signed OPEN snapshot for a voluntary pause.
  const paused = new Set<string>();
  const pending = items.filter(item => item.version === 1 && !finished.has(item.id));
  if (plan.status === 'ACTIVE' && (pending.length > 1 || (current.phase === 'EXECUTION' && pending.length))) {
    const voluntary = await readVoluntaryReviewProjection(transport, context, locator, signal, receipt);
    if (signal.cancelled) return unavailable;
    if (voluntary.kind === 'available' && voluntary.projection.planStatus === 'ACTIVE') {
      for (const entry of voluntary.projection.history) {
        if (entry.resume && entry.resume.caseVersion <= current.version) paused.add(entry.pause.review.id);
      }
    }
  }
  const open = items.filter((item): item is OpenReview => item.version === 1 && !finished.has(item.id) && !paused.has(item.id));
  const mayWrite = !separate.size && !context.readOnly && current.status === 'OPEN' && plan.status === 'ACTIVE';
  // The plan reader's feasibility projection is bound to the activation Case version.
  // Review commands use the exact plan and live server eligibility instead.
  const currentOpen = mayWrite && current.phase === 'REVIEW' && open.length === 1 ? open[0] : undefined;
  const openReview = currentOpen && checkinRefs(currentOpen).length ? currentOpen : undefined;
  const canOpen = mayWrite && current.phase === 'EXECUTION' && open.length === 0;
  const adjustments = items.filter((item): item is CompletedReview => item.version === 2
    && item.nextAction === 'ADJUST_PLAN' && item.caseVersion === current.version);
  const adjustReview = !separate.size && !context.readOnly && current.status === 'OPEN' && current.phase === 'PLANNING'
    && plan.status === 'PAUSED' && adjustments.length === 1 ? adjustments[0] : undefined;
  const view: ReviewView = rows.length ? {
    kind: 'history',
    items: rows.filter((item): item is HistoryItem => item.version === 1 ? !finished.has(item.id) : !separate.has(item.id))
      .map((item, key) => reviewFacts(item, key, item === openReview, item === currentOpen && !openReview, item === adjustReview, paused.has(item.id), separate.get(item.id))),
    canOpen, planVersion: plan.version, planPaused: plan.status === 'PAUSED', phase: current.phase,
  } : {
    kind: 'empty', planVersion: plan.version,
    plannedAt: localDateTime(plan.reviewAt),
    ...(Date.parse(plan.reviewAt) > Date.now() ? { beforePlannedDate: true as const } : {}),
    canOpen,
  };
  return { view, caseVersion: current.version, phase: current.phase, items, openReview, adjustReview, adjustedIntervention: adjustReview && plan.intervention };
}

export function localDateTime(value: string): string {
  const date = new Date(value);
  const two = (unit: number) => String(unit).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

export async function openPlanReview(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt,
  displayedCaseVersion: number, key: string, signal: TransportSignal, receiptIsCurrent: () => boolean = () => true,
  reviewTarget?: ConfirmedReturnReviewTarget,
): Promise<ReviewResult> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key) || !receiptIsCurrent()) {
    return { ...unavailable, notice: '暂时无法开始计划回顾。' };
  }
  const before = await readPlanReview(transport, context, locator, receipt, signal, true);
  if (!receiptIsCurrent() || signal.cancelled) return { ...unavailable, notice: '' };
  if (before.view.kind === 'history' && !before.view.canOpen) return { ...before, notice: '这版计划已经有回顾记录。' };
  if ((before.view.kind !== 'empty' && before.view.kind !== 'history') || !before.view.canOpen || before.caseVersion !== displayedCaseVersion) {
    return { ...before, notice: '计划或问题状态已变化，请核对当前记录。' };
  }
  let ifMatch = `"case-v${displayedCaseVersion}"`;
  if (reviewTarget) {
    const read = await readConfirmedReturnReviewTarget(transport, context, { ...locator, version: displayedCaseVersion }, signal);
    if (!receiptIsCurrent() || signal.cancelled) return { ...unavailable, notice: '' };
    if (read.kind === 'denied') return { ...unavailable, notice: '暂时无法开始计划回顾。' };
    if (read.kind === 'failed') return { ...before, notice: '暂时无法核实当前回访安排。请重试。' };
    if (read.kind !== 'available' || !sameConfirmedReturn(reviewTarget, read.target) || read.target.planVersionId !== receipt.id) {
      const latest = await readPlanReview(transport, context, locator, receipt, signal);
      const view = latest.view.kind === 'empty' || latest.view.kind === 'history' ? { ...latest.view, canOpen: false } : latest.view;
      return { ...latest, view, notice: '计划或回访安排已变化，请返回重新查看。' };
    }
    ifMatch = read.target.caseEtag;
  }
  const result = await transport.request('/api/v1/cases/{id}/reviews', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'If-Match': ifMatch, 'Idempotency-Key': key },
    body: { operation: 'OPEN', planVersionId: receipt.id },
  });
  if (signal.cancelled) return { ...unavailable, notice: '' };
  if (result.kind === 'http' && (result.status === 401 || result.status === 404)) {
    return { ...unavailable, notice: '暂时无法开始计划回顾。' };
  }
  const latest = await readPlanReview(transport, context, locator, receipt, signal);
  if (result.kind === 'data' && result.status === 200 && 'openedAt' in result.data && result.data.version === 1) {
    const opened = result.data;
    const confirmed = latest.phase === 'REVIEW' && latest.items?.some(item => item.id === opened.id
      && item.version === opened.version && item.caseVersion === opened.caseVersion
      && opened.caseVersion === displayedCaseVersion + 1 && item.caseId === opened.caseId
      && opened.caseId === locator.caseId && item.planVersionId === opened.planVersionId
      && opened.planVersionId === receipt.id && item.openedAt === opened.openedAt
      && opened.reviewerSource === context.personId
      && opened.planSnapshot.version === receipt.version && opened.planSnapshot.contentHash === receipt.contentHash);
    if (confirmed) return { ...latest, notice: '已开始回顾，可查看这次的回顾记录。' };
  }
  return { ...latest, notice: result.kind === 'http' && result.status === 409
    ? '计划或回顾状态已变化，请核对当前记录。' : '暂时无法核实回顾是否已开始。' };
}

export type CompletionInput = {
  action: ReviewAction; rationale: string; feedbackIds: string[];
  observationIds?: string[];
  nextReview?: { dueAt: string; timezone: string };
};

export async function completePlanReview(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt,
  displayed: Snapshot, input: CompletionInput, key: string, signal: TransportSignal,
  receiptIsCurrent: () => boolean,
): Promise<ReviewResult & { waitDisclosure?: WaitSnapshot }> {
  const expected = displayed.openReview;
  const version = displayed.caseVersion;
  const rationale = input.rationale.trim();
  if (context.readOnly || !expected || !version || !rationale || !/^[a-f0-9]{32}$/.test(key) || !receiptIsCurrent()) {
    return { ...displayed, notice: '请先核对这次回顾并填写依据。' };
  }
  const before = await readPlanReview(transport, context, locator, receipt, signal, true);
  if (!receiptIsCurrent() || signal.cancelled) return { ...unavailable, notice: '' };
  const open = before.openReview;
  if (!open || open.id !== expected.id || open.version !== expected.version || before.caseVersion !== version) {
    return { ...before, notice: '计划或回顾状态已变化，请核对当前记录。' };
  }
  const selectedFeedback = checkinRefs(open).filter(ref => input.feedbackIds.includes(ref.id));
  const observationIds = input.observationIds ?? [];
  const observation = observationIds.length ? await readReviewWait(transport, context, { ...locator, version }, signal) : undefined;
  const selectedObservations = observation?.kind === 'available' && observation.caseVersion === version
    ? resumedObservationSources(observation, open).filter(ref => observationIds.includes(ref.id)).map(({ id }) => ({ type: 'ASSERTION' as const, id })) : [];
  if (!receiptIsCurrent() || signal.cancelled) return { ...unavailable, notice: '' };
  if (selectedObservations.length !== observationIds.length && observation
    && (observation.kind === 'unavailable' || observation.kind === 'denied'
      || (observation.kind === 'available' && observation.caseVersion === version))) {
    return { ...before, notice: '这次补报目前无法作为依据。请重新选择可用的反馈。', waitDisclosure: observation };
  }
  const sourceRefs = [...selectedFeedback, ...selectedObservations];
  if (!sourceRefs.length || selectedFeedback.length !== input.feedbackIds.length || selectedObservations.length !== observationIds.length
    || (input.action === 'CONTINUE' && !input.nextReview)) {
    return { ...before, notice: '请核对所选反馈和下次回顾时间。' };
  }
  const base = { operation: 'COMPLETE' as const, planVersionId: receipt.id, review: { id: open.id, version: open.version },
    rationale, sourceRefs };
  const body = input.action === 'CONTINUE'
    ? { ...base, requestedNextAction: input.action, nextReview: input.nextReview! }
    : { ...base, requestedNextAction: input.action };
  const response = await transport.request('/api/v1/cases/{id}/reviews', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'If-Match': `"case-v${version}"`, 'Idempotency-Key': key }, body,
  });
  if (signal.cancelled || !receiptIsCurrent()) return { ...unavailable, notice: '' };
  if (response.kind === 'http' && [401, 403, 404].includes(response.status)) {
    return { ...unavailable, notice: '暂时无法完成这次回顾。' };
  }
  const latest = await readPlanReview(transport, context, locator, receipt, signal, true);
  if (!receiptIsCurrent() || signal.cancelled) return { ...unavailable, notice: '' };
  const completed = latest.items?.find((item): item is CompletedReview => item.version === 2 && item.id === open.id);
  if (completed && response.kind === 'data' && 'version' in response.data && response.data.version === 2
    && response.data.id === completed.id && response.data.caseVersion === completed.caseVersion
    && completed.caseVersion === version + 1 && response.data.completedAt === completed.completedAt
    && response.data.caseId === completed.caseId && response.data.planVersionId === completed.planVersionId
    && response.data.reviewerSource === completed.reviewerSource
    && completed.nextAction === body.requestedNextAction && response.data.nextAction === completed.nextAction) {
    return { ...latest, notice: '已完成这次回顾。' };
  }
  if (completed) return { ...latest, notice: '已读到这次回顾的完成记录，请核对其中的下一步。' };
  const code = response.kind === 'http' ? response.error.code : undefined;
  if (code === 'REVIEW_EVIDENCE_UNVERIFIED' || code === 'REVIEW_EVIDENCE_BLOCKED') {
    return { ...latest, notice: code === 'REVIEW_EVIDENCE_BLOCKED' ? '现有依据不支持这项下一步。' : '暂时无法核实这项下一步所需的依据。' };
  }
  return { ...latest, notice: '暂时无法核实是否完成，请重新读取回顾。' };
}
