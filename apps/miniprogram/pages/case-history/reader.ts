import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../action-feedback/current-scope';

export type CaseRecord = components['schemas']['CaseResponse'];

const statusLabels: Record<CaseRecord['status'], string> = {
  OPEN: '处理中', WAITING: '等待中', LOST_CONTACT: '联系中断', SAFETY_HOLD: '已暂停', CLOSED: '已结束',
};

const phaseLabels: Record<CaseRecord['phase'], string> = {
  INTAKE: '初步了解', ASSESSMENT: '评估', PROBLEM_FORMULATION: '理解问题', GOALS: '确定目标',
  PLANNING: '制定方案', EXECUTION: '尝试方案', REVIEW: '回顾', MAINTENANCE: '维持', CLOSED: '结束',
};

export function projectRecord(record: CaseRecord) {
  return {
    id: record.id,
    status: record.status,
    phase: record.phase,
    primary: record.primary,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    statusLabel: statusLabels[record.status],
    phaseLabel: phaseLabels[record.phase],
    createdDate: record.createdAt.slice(0, 10),
    createdTime: record.createdAt.slice(11, 19),
    updatedDate: record.updatedAt.slice(0, 10),
  };
}

export type RecordSummary = ReturnType<typeof projectRecord>;
export type CaseHistory =
  | { kind: 'unavailable' }
  | { kind: 'history'; currentPurposeCaseId?: string; currentRoundId?: string; closed: RecordSummary[]; other: RecordSummary[] }
  | { kind: 'detail'; record: RecordSummary; canSwitch: boolean };

const unavailable = { kind: 'unavailable' } as const;

function captureAudience(context: AuthorisedReadContext, signal: TransportSignal) {
  const { accountId, personId, familyId, bearerToken, readOnly } = context;
  return () => !signal.cancelled && accountId === context.accountId && personId === context.personId
    && familyId === context.familyId && bearerToken === context.bearerToken && readOnly === context.readOnly;
}

async function readScopedCaseAudience(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, requireManager: boolean,
  onUnauthenticated?: () => void,
) {
  const isCurrent = captureAudience(context, signal);
  if (!isCurrent() || !context.bearerToken.trim()) return undefined;
  const options = { bearerToken: context.bearerToken, signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (isCurrent() && me.kind === 'http' && me.status === 401) onUnauthenticated?.();
  if (!isCurrent() || me.kind !== 'data' || me.status !== 200
    || me.data.account.status !== 'ACTIVE' || me.data.account.id !== context.accountId
    || me.data.person.id !== context.personId || me.data.person.profile?.ageBand !== 'ADULT'
    || me.data.person.profile.minorMode !== false) return undefined;

  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (isCurrent() && family.kind === 'http' && family.status === 401) onUnauthenticated?.();
  if (!isCurrent() || family.kind !== 'data' || family.status !== 200 || family.data.id !== context.familyId
    || (requireManager && !family.data.isManager)) return undefined;

  const list = await transport.request('/api/v1/cases', 'get', options);
  if (isCurrent() && list.kind === 'http' && list.status === 401) onUnauthenticated?.();
  if (!isCurrent() || list.kind !== 'data' || list.status !== 200) return undefined;
  if (new Set(list.data.items.map(record => record.id)).size !== list.data.items.length) return undefined;
  return { records: list.data.items, canManage: family.data.isManager && !context.readOnly };
}

export async function readScopedCases(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, requireManager = false,
  onUnauthenticated?: () => void,
) {
  const audience = await readScopedCaseAudience(transport, context, signal, requireManager, onUnauthenticated);
  return audience?.records;
}

export async function readExactCase(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, expected: CaseRecord, onUnauthenticated?: () => void,
): Promise<CaseRecord | undefined> {
  const isCurrent = captureAudience(context, signal);
  if (!isCurrent()) return undefined;
  const detail = await transport.request('/api/v1/cases/{id}', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: expected.id },
  });
  if (isCurrent() && detail.kind === 'http' && detail.status === 401) onUnauthenticated?.();
  if (!isCurrent() || detail.kind !== 'data' || detail.status !== 200 || detail.data.id !== expected.id
    || detail.data.version !== expected.version || detail.data.status !== expected.status
    || detail.data.phase !== expected.phase || detail.data.primary !== expected.primary
    || detail.data.createdAt !== expected.createdAt) return undefined;
  return detail.data;
}

export async function readCaseHistory(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, selectedId?: string,
  canSwitch: (records: CaseRecord[], target: CaseRecord) => boolean = () => false,
  options?: { includeCurrentPurposeCase?: boolean; includeRoundLookup?: boolean; onUnauthenticated?: () => void },
): Promise<CaseHistory> {
  const isCurrent = captureAudience(context, signal);
  const audience = await readScopedCaseAudience(transport, context, signal, false, options?.onUnauthenticated);
  if (!isCurrent() || !audience) return unavailable;
  const visible = audience.records;
  const records = visible.filter(record => record.status === 'CLOSED' || !record.primary);
  if (selectedId === undefined) {
    const primary = visible.filter(record => record.primary && record.status !== 'CLOSED');
    const current = options?.includeCurrentPurposeCase && !context.readOnly && primary.length === 1 && primary[0]?.status === 'OPEN' ? primary[0] : undefined;
    return {
      kind: 'history', ...(current ? { currentPurposeCaseId: current.id } : {}),
      ...(options?.includeRoundLookup && !context.readOnly && primary.length === 1 && primary[0] ? { currentRoundId: primary[0].id } : {}),
      closed: records.filter(record => record.status === 'CLOSED').map(projectRecord),
      other: records.filter(record => record.status !== 'CLOSED').map(projectRecord),
    };
  }

  const matches = records.filter(record => record.id === selectedId);
  const [selected] = matches;
  if (matches.length !== 1 || !selected) return unavailable;
  const detail = await readExactCase(transport, context, signal, selected, options?.onUnauthenticated);
  if (!isCurrent() || !detail) return unavailable;
  return { kind: 'detail', record: projectRecord(detail), canSwitch: audience.canManage && canSwitch(visible, detail) };
}

type HistoricalPause = Extract<components['schemas']['CaregiverVoluntaryPlanView'], { state: 'AVAILABLE' }>;
type OwnFeedbackReport = components['schemas']['CaregiverCheckinView'];
const ownFeedbackLabels: Record<OwnFeedbackReport['executionState'] | 'DECLINED', string> = {
  UNKNOWN: '暂不确定', IN_PROGRESS: '正在做', PARTIAL: '完成一部分', COMPLETED: '已完成', NOT_EXECUTED: '未执行',
  DECLINED: '不愿回答',
};

export type OwnHistoricalFeedback =
  | { kind: 'available'; records: {
      stateLabel: string; submittedAt: string; barriers: string[]; observedChanges: string[]; newConcerns: string[];
    }[] }
  | { kind: 'unavailable' | 'retry' | 'expired' };

function matchingClosedPause(projection: HistoricalPause, record: RecordSummary, personId: string): boolean {
  const { history, plan } = projection;
  if (projection.target !== null || !history.length || new Set(history.map(row => row.pause.review.id)).size !== history.length) return false;
  const matched = (decision: HistoricalPause['history'][number]['pause'] | NonNullable<HistoricalPause['history'][number]['resume']>) =>
    decision.caseId === record.id && decision.actorPersonId === personId
      && decision.caseVersion <= record.version && decision.plan.id === plan.id
      && decision.plan.version === plan.version && decision.plan.contentHash === plan.contentHash;
  return history.every(({ pause, resume }) => matched(pause) && (!resume || (matched(resume)
    && resume.review.id === pause.review.id && resume.caseVersion > pause.caseVersion)));
}

// The current-plan and ordinary exact historical task endpoints are not
// locators. Require an original pause history or the new explicitly authorized
// singleton reference, and independently recheck both scope and source.
export async function readOwnHistoricalFeedback(transport: Transport, context: AuthorisedReadContext,
  signal: TransportSignal, record: RecordSummary): Promise<OwnHistoricalFeedback> {
  const isCurrent = captureAudience(context, signal);
  if (context.readOnly || record.status !== 'CLOSED' || record.phase !== 'CLOSED' || !isCurrent()) return unavailable;
  const options = { bearerToken: context.bearerToken, pathParams: { id: record.id }, signal };
  let expired = false;
  const onUnauthenticated = () => { if (isCurrent()) expired = true; };
  const blocked = (): OwnHistoricalFeedback => expired && isCurrent() ? { kind: 'expired' } : unavailable;
  const failure = (result: { kind: string; status?: number }): OwnHistoricalFeedback => {
    if (!isCurrent()) return unavailable;
    if (result.kind === 'http' && result.status === 401) return { kind: 'expired' };
    return result.kind === 'network' || result.kind === 'timeout' || (result.kind === 'http' && (result.status ?? 0) >= 500)
      ? { kind: 'retry' } : unavailable;
  };
  const authorisedRecord = async () => {
    const rows = await readScopedCases(transport, context, signal, true, onUnauthenticated);
    if (!isCurrent() || !rows) return false;
    const row = rows.find(item => item.id === record.id);
    if (!row || row.status !== 'CLOSED' || row.phase !== 'CLOSED' || row.version !== record.version
      || row.primary !== record.primary || row.createdAt.slice(0,10) !== record.createdDate
      || row.createdAt.slice(11,19) !== record.createdTime) return false;
    return !!await readExactCase(transport, context, signal, row, onUnauthenticated) && isCurrent();
  };
  if (!await authorisedRecord()) return blocked();
  const readLocator = () => transport.request('/api/v1/cases/{id}/reviews', 'get', {
    ...options, query: { view: 'VOLUNTARY_PAUSE' },
  });
  const first = await readLocator();
  if (!isCurrent()) return unavailable;
  if (first.kind !== 'data' || first.status !== 200) return failure(first);
  const locator = first.data;

  // Only a valid explicit non-disclosure of the previous pause locator opens
  // the separately authorized singleton reference. Failure, denial, or an
  // inconsistent AVAILABLE pause is never a fallback signal.
  if ('view' in locator && locator.view === 'VOLUNTARY_PAUSE' && locator.state === 'UNAVAILABLE') {
    const readReference = () => transport.request('/api/v1/cases/{id}/tasks', 'get', {
      ...options, query: { view: 'OWN_CLOSED_EXECUTION_REFERENCE' },
    });
    const reference = await readReference();
    if (!isCurrent()) return unavailable;
    if (reference.kind !== 'data' || reference.status !== 200) return failure(reference);
    if (reference.data.view !== 'OWN_CLOSED_EXECUTION_REFERENCE' || reference.data.state !== 'AVAILABLE') return unavailable;
    const plan = reference.data.planVersionId;
    const exact = await transport.request('/api/v1/cases/{id}/tasks', 'get', {
      ...options, query: { planVersionId: plan },
    });
    if (!isCurrent()) return unavailable;
    if (exact.kind !== 'data' || exact.status !== 200) return failure(exact);
    const { planVersionId, items, checkins } = exact.data;
    const taskIds = new Set(items.map(task => task.id));
    if (planVersionId !== plan || taskIds.size !== items.length
      || items.some(task => task.ownerPersonId !== context.personId)
      || new Set(checkins.map(report => report.id)).size !== checkins.length
      || checkins.some(report => report.caseId !== record.id || report.planVersionId !== plan
        || report.submittedByPersonId !== context.personId || (report.taskId !== null && !taskIds.has(report.taskId))
        || !report.submittedAt.endsWith('Z') || !Number.isFinite(Date.parse(report.submittedAt)))) return unavailable;
    // The opaque reference is not a durable authorization. Re-read the exact
    // closed-case scope and reference before adopting any returned feedback.
    if (!await authorisedRecord()) return blocked();
    const latest = await readReference();
    if (!isCurrent()) return unavailable;
    if (latest.kind !== 'data' || latest.status !== 200) return failure(latest);
    if (latest.data.view !== 'OWN_CLOSED_EXECUTION_REFERENCE' || latest.data.state !== 'AVAILABLE'
      || latest.data.planVersionId !== plan || !checkins.length) return unavailable;
    return { kind: 'available', records: checkins.map(report => ({
      stateLabel: ownFeedbackLabels[report.executionState], submittedAt: report.submittedAt,
      barriers: report.barriers, observedChanges: report.observedChanges, newConcerns: report.newConcerns,
    })) };
  }
  if (!('view' in locator) || locator.view !== 'VOLUNTARY_PAUSE' || locator.state !== 'AVAILABLE'
    || !matchingClosedPause(locator, record, context.personId)) return unavailable;

  const response = await transport.request('/api/v1/cases/{id}/tasks', 'get', {
    ...options, query: { planVersionId: locator.plan.id },
  });
  if (!isCurrent()) return unavailable;
  if (response.kind !== 'data' || response.status !== 200) return failure(response);
  const { planVersionId, items, checkins } = response.data;
  const taskIds = new Set(items.map(task => task.id));
  if (planVersionId !== locator.plan.id || taskIds.size !== items.length
    || items.some(task => task.ownerPersonId !== context.personId)
    || new Set(checkins.map(report => report.id)).size !== checkins.length
    || checkins.some(report => report.caseId !== record.id || report.planVersionId !== locator.plan.id
      || report.submittedByPersonId !== context.personId || (report.taskId !== null && !taskIds.has(report.taskId))
      || !report.submittedAt.endsWith('Z') || !Number.isFinite(Date.parse(report.submittedAt)))) return unavailable;

  // Do not adopt the acquired text unless both the selected case and the
  // current authorized historical source still match after the exact read.
  if (!await authorisedRecord()) return blocked();
  const final = await readLocator();
  if (!isCurrent()) return unavailable;
  if (final.kind !== 'data' || final.status !== 200) return failure(final);
  const latest = final.data;
  if (!('view' in latest) || latest.view !== 'VOLUNTARY_PAUSE' || latest.state !== 'AVAILABLE'
    || !matchingClosedPause(latest, record, context.personId)
    || latest.plan.id !== locator.plan.id || latest.plan.version !== locator.plan.version
    || latest.plan.contentHash !== locator.plan.contentHash || latest.planStatus !== locator.planStatus
    || JSON.stringify(latest.history) !== JSON.stringify(locator.history)) return unavailable;
  if (!checkins.length) return unavailable;
  return { kind: 'available', records: checkins.map(report => ({
    stateLabel: ownFeedbackLabels[report.executionState], submittedAt: report.submittedAt,
    barriers: report.barriers, observedChanges: report.observedChanges, newConcerns: report.newConcerns,
  })) };
}

type HistoricalReviewRow = components['schemas']['CaregiverReviewFullHistoryCollection']['items'][number];
type FullHistoricalReview = Exclude<HistoricalReviewRow, { state: 'COMPLETED_BASIS_EXPIRED' }>;

export type OwnHistoricalReview =
  | { kind: 'available'; records: { completedAt: string; action: 'CONTINUE'; rationale?: string }[] }
  | { kind: 'unavailable' | 'retry' | 'expired' };

function utc(value: string): boolean {
  return value.endsWith('Z') && Number.isFinite(Date.parse(value));
}

// Only adopt legally disclosed completed CONTINUE pairs from this exact
// original plan. Never carry source identifiers or full snapshots into UI.
function projectOwnCompletedReview(rows: HistoricalReviewRow[], plan: string, record: RecordSummary, personId: string) {
  const full = rows.filter((row): row is FullHistoricalReview => !('state' in row));
  const source = (row: FullHistoricalReview) => JSON.stringify([
    row.planSnapshot.version, row.planSnapshot.contentHash, row.planSnapshot.confirmation.confirmedAt,
    row.goal.goal.id, row.goal.goal.version, row.goal.formulation.id, row.goal.formulation.version,
  ]);
  const [anchor] = full;
  if (!anchor || full.some(row => source(row) !== source(anchor))) return undefined;
  if (new Set(rows.map(row => row.id + ':' + row.version)).size !== rows.length
    || full.some(row => row.review_scope !== 'CASE_OVERALL' || row.caseId !== record.id
      || row.caseVersion > record.version || row.planVersionId !== plan
      || row.reviewerSource !== personId || row.executionSnapshot.planVersionId !== plan
      || row.planSnapshot.id !== plan || row.planSnapshot.caseId !== record.id
      || row.planSnapshot.ownerPersonId !== personId || row.planSnapshot.confirmation.actorPersonId !== personId
      || row.formulationSnapshot.caseId !== record.id || row.formulationSnapshot.id !== row.goal.formulation.id
      || row.formulationSnapshot.version !== row.goal.formulation.version || !utc(row.openedAt))) return undefined;
  const completed = full.filter(row => row.version === 2 && row.nextAction === 'CONTINUE');
  const projected: { key: string; source: string; completedAt: string; action: 'CONTINUE'; rationale?: string }[] = [];
  for (const row of completed) {
    if (row.version !== 2 || row.nextAction !== 'CONTINUE') return undefined;
    const opened = full.filter(item => item.id === row.id && item.version === 1);
    const [original] = opened;
    if (opened.length !== 1 || !original || original.caseVersion >= row.caseVersion
      || original.openedAt !== row.openedAt || !utc(row.completedAt)
      || Date.parse(row.completedAt) < Date.parse(row.openedAt)
      || original.planSnapshot.version !== row.planSnapshot.version
      || original.planSnapshot.contentHash !== row.planSnapshot.contentHash
      || original.planSnapshot.confirmation.confirmedAt !== row.planSnapshot.confirmation.confirmedAt
      || original.goal.goal.id !== row.goal.goal.id || original.goal.goal.version !== row.goal.goal.version
      || original.goal.formulation.id !== row.goal.formulation.id
      || original.goal.formulation.version !== row.goal.formulation.version) return undefined;
    projected.push({ key: row.id, source: JSON.stringify([source(row), original.caseVersion, row.caseVersion, original.openedAt]),
      completedAt: row.completedAt, action: 'CONTINUE',
      ...(row.completionBasis !== null ? { rationale: row.completionBasis.rationale } : {}) });
  }
  return projected.length ? projected : undefined;
}

export async function readOwnHistoricalReview(transport: Transport, context: AuthorisedReadContext,
  signal: TransportSignal, record: RecordSummary): Promise<OwnHistoricalReview> {
  const isCurrent = captureAudience(context, signal);
  if (context.readOnly || record.status !== 'CLOSED' || record.phase !== 'CLOSED' || !isCurrent()) return unavailable;
  const options = { bearerToken: context.bearerToken, pathParams: { id: record.id }, signal };
  let expired = false;
  const onUnauthenticated = () => { if (isCurrent()) expired = true; };
  const blocked = (): OwnHistoricalReview => expired && isCurrent() ? { kind: 'expired' } : unavailable;
  const failure = (result: { kind: string; status?: number }): OwnHistoricalReview => {
    if (!isCurrent()) return unavailable;
    if (result.kind === 'http' && result.status === 401) return { kind: 'expired' };
    return result.kind === 'network' || result.kind === 'timeout' || (result.kind === 'http' && (result.status ?? 0) >= 500)
      ? { kind: 'retry' } : unavailable;
  };
  const authorisedRecord = async () => {
    const rows = await readScopedCases(transport, context, signal, true, onUnauthenticated);
    if (!isCurrent() || !rows) return false;
    const row = rows.find(item => item.id === record.id);
    if (!row || row.status !== 'CLOSED' || row.phase !== 'CLOSED' || row.version !== record.version
      || row.primary !== record.primary || row.createdAt.slice(0,10) !== record.createdDate
      || row.createdAt.slice(11,19) !== record.createdTime) return false;
    return !!await readExactCase(transport, context, signal, row, onUnauthenticated) && isCurrent();
  };
  const locate = async (): Promise<OwnHistoricalReview | { kind: 'located'; plan: string }> => {
    const pause = await transport.request('/api/v1/cases/{id}/reviews', 'get', {
      ...options, query: { view: 'VOLUNTARY_PAUSE' },
    });
    if (!isCurrent()) return unavailable;
    if (pause.kind !== 'data' || pause.status !== 200) return failure(pause);
    if (!('view' in pause.data) || pause.data.view !== 'VOLUNTARY_PAUSE' || pause.data.state !== 'UNAVAILABLE') return unavailable;
    const ref = await transport.request('/api/v1/cases/{id}/tasks', 'get', {
      ...options, query: { view: 'OWN_CLOSED_EXECUTION_REFERENCE' },
    });
    if (!isCurrent()) return unavailable;
    if (ref.kind !== 'data' || ref.status !== 200) return failure(ref);
    return ref.data.view === 'OWN_CLOSED_EXECUTION_REFERENCE' && ref.data.state === 'AVAILABLE'
      ? { kind: 'located', plan: ref.data.planVersionId } : unavailable;
  };
  if (!await authorisedRecord()) return blocked();
  const first = await locate();
  if (first.kind !== 'located') return first;
  const exact = () => transport.request('/api/v1/cases/{id}/reviews', 'get', {
    ...options, query: { planVersionId: first.plan, view: 'FULL_HISTORY' },
  });
  const response = await exact();
  if (!isCurrent()) return unavailable;
  if (response.kind !== 'data' || response.status !== 200) return failure(response);
  if (!('items' in response.data) || response.data.planVersionId !== first.plan) return unavailable;
  const initial = projectOwnCompletedReview(response.data.items, first.plan, record, context.personId);
  if (!initial || !await authorisedRecord()) return blocked();
  const latest = await locate();
  if (latest.kind !== 'located') return latest;
  if (latest.plan !== first.plan) return unavailable;
  // Reason disclosure is independent of the locator. Adopt only the most
  // recent exact authorized collection, never the previously acquired reason.
  const final = await exact();
  if (!isCurrent()) return unavailable;
  if (final.kind !== 'data' || final.status !== 200) return failure(final);
  if (!('items' in final.data) || final.data.planVersionId !== first.plan) return unavailable;
  const current = projectOwnCompletedReview(final.data.items, first.plan, record, context.personId);
  if (!current || current.length !== initial.length
    || current.some((row, index) => row.key !== initial[index]?.key || row.source !== initial[index]?.source || row.completedAt !== initial[index]?.completedAt)) return unavailable;
  return { kind: 'available', records: current.map(({ key: _key, source: _source, ...row }) => row) };
}
