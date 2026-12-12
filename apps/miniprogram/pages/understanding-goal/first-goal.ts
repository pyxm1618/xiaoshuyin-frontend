import type { Transport, TransportSignal } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import { matchesSavedGoalContent, readUnderstandingGoal } from './goal';
import type { DraftFields, GoalDraft, SaveRequest, UnderstandingGoalContext } from './goal';

type FirstDraft = Extract<GoalDraft, { kind: 'new' }>;
type Dependency = SaveRequest['dependencyRefs'][number];
type Snapshot = Awaited<ReturnType<typeof readUnderstandingGoal>>;
export type BaselineSubmission = { basis: FirstDraft; content: string; key: string };
export type BaselineReceipt = BaselineSubmission & { id: string; caseId: string; recordedAt: string };
export type FirstSaveSubmission = { baseline: BaselineReceipt; fields: DraftFields; key: string; request?: SaveRequest };

type BaselineOutcome = { kind: 'recorded'; receipt: BaselineReceipt }
  | { kind: 'unavailable' | 'changed' | 'unknown' | 'denied' };
type FirstSaveOutcome = { snapshot: Snapshot; notice: string; retry?: FirstSaveSubmission };
const unknownSave = '暂时无法核实本次目标提交，重试会使用同一次提交。';

export function firstDraftFieldsValid(fields: DraftFields): boolean {
  const valid = (text: string, maximum: number) => text.trim().length > 0 && text.length <= maximum;
  return valid(fields.targetDescription, 4000) && valid(fields.observationMethod, 4000)
    && valid(fields.observationWindow, 2000) && valid(fields.reviewPoint, 2000)
    && fields.parentActions.length > 0 && fields.parentActions.every(text => valid(text, 2000))
    && fields.protectiveConditions.length > 0 && fields.protectiveConditions.every(text => valid(text, 2000));
}

function sameDraft(latest: GoalDraft | undefined, displayed: FirstDraft): latest is FirstDraft {
  return !!displayed.saveOffered && latest?.kind === 'new' && latest.saveOffered
    && latest.caseVersion === displayed.caseVersion && latest.formulationId === displayed.formulationId
    && latest.formulationVersion === displayed.formulationVersion;
}

async function readFirstGoalBasis(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  displayed: FirstDraft, signal: TransportSignal,
): Promise<{ snapshot: Snapshot; dependencies?: Dependency[]; readFailed?: true }> {
  const snapshot = await readUnderstandingGoal(transport, context, locator, signal, true);
  if (signal.cancelled || !sameDraft(snapshot.draft, displayed)) return { snapshot };
  const result = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal,
  });
  if (result.kind === 'http' && [401, 403, 404].includes(result.status)) return { snapshot: { view: { kind: 'unavailable' } } };
  if (result.kind !== 'data') return { snapshot, readFailed: true };
  if (signal.cancelled || result.status !== 200
    || result.data.caseVersion !== displayed.caseVersion) return { snapshot };
  const row = result.data.current;
  if (row?.caseId !== locator.caseId || row.id !== displayed.formulationId
    || row.version !== displayed.formulationVersion || row.status !== 'CONFIRMED' || row.reviewState !== 'CURRENT') {
    return { snapshot };
  }
  const dependencies: Dependency[] = [];
  for (const dependency of row.dependencyRefs) {
    if (dependency.type === 'EVIDENCE' || dependency.type === 'CONSENT') dependencies.push(dependency);
    else if (dependency.type === 'PACKAGE') dependencies.push({ ...dependency, type: 'PACKAGE' });
    else return { snapshot };
  }
  return { snapshot, dependencies };
}

export async function recordGoalBaseline(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  submission: BaselineSubmission, signal: TransportSignal,
): Promise<BaselineOutcome> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(submission.key)
    || !submission.content.trim() || submission.content.length > 8000) return { kind: 'unavailable' };
  const { snapshot, dependencies } = await readFirstGoalBasis(transport, context, locator, submission.basis, signal);
  if (signal.cancelled) return { kind: 'unavailable' };
  if (snapshot.view.kind === 'unavailable') return { kind: 'denied' };
  if (!dependencies) return { kind: 'changed' };
  const result = await transport.request('/api/v1/cases/{id}/messages', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'Idempotency-Key': submission.key }, body: { content: submission.content },
  });
  if (signal.cancelled) return { kind: 'unknown' };
  if (result.kind === 'data' && result.status === 201 && 'id' in result.data && result.data.caseId === locator.caseId) {
    return { kind: 'recorded', receipt: { ...submission, id: result.data.id, caseId: result.data.caseId, recordedAt: result.data.recordedAt } };
  }
  if (result.kind === 'http' && [401, 403, 404].includes(result.status)) return { kind: 'denied' };
  return { kind: 'unknown' };
}

export async function saveFirstGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  submission: FirstSaveSubmission, signal: TransportSignal,
): Promise<FirstSaveOutcome> {
  const { baseline, fields, key } = submission;
  const { basis } = baseline;
  const { snapshot, dependencies, readFailed } = await readFirstGoalBasis(transport, context, locator, basis, signal);
  if (signal.cancelled || !/^[a-f0-9]{32}$/.test(key) || key === baseline.key || baseline.caseId !== locator.caseId
    || !firstDraftFieldsValid(fields)) return { snapshot, notice: '目标内容或当前问题无法核对。' };
  if (!dependencies) {
    if (submission.request && sameFirstGoal(snapshot, basis, submission.request)) {
      return { snapshot, notice: '当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。' };
    }
    if (readFailed || snapshot.view.kind === 'failed') {
      const notice = submission.request ? unknownSave
        : '你描述的情况已记录。暂时无法核对保存条件，目标尚未提交。请重试。';
      return { snapshot, notice, retry: submission };
    }
    return { snapshot, notice: withRecordedBaseline(snapshot, submission.request
      ? '问题或理解版本已变化，仍无法核实原目标提交。' : '问题或理解版本已变化，暂未提交目标。') };
  }

  const evidence = { type: 'DIALOGUE_MESSAGE', id: baseline.id } as const;
  const body: SaveRequest = submission.request ?? {
    operation: 'SAVE', problemFormulationId: basis.formulationId, problemFormulationVersion: basis.formulationVersion,
    ...fields, baselineRefs: [evidence], dependencyRefs: [...dependencies, { type: 'EVIDENCE', evidence }],
    participantResponsibilities: [],
  };
  const result = await transport.request('/api/v1/cases/{id}/goals', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'If-Match': `"case-v${basis.caseVersion}"`, 'Idempotency-Key': key }, body,
  });
  if (signal.cancelled || result.kind === 'http' && [401, 403, 404].includes(result.status)) {
    return { snapshot: { view: { kind: 'unavailable' } }, notice: '暂时无法查看或保存目标。' };
  }

  const reread = await readUnderstandingGoal(transport, context, locator, signal, true);
  const saved = sameFirstGoal(reread, basis, body);
  if (saved && result.kind === 'data' && result.status === 201 && result.data.operation === 'SAVE'
    && result.data.goalId === saved.goalId && result.data.goalVersion === 1 && result.data.caseVersion === reread.caseVersion) {
    return { snapshot: reread, notice: '已保存第 1 版目标，仍待你另行确认。' };
  }
  if (saved) {
    return { snapshot: reread, notice: '当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。' };
  }
  if ((sameDraft(reread.draft, basis) || reread.view.kind === 'failed')
    && (result.kind !== 'http' || result.status >= 500)) {
    return { snapshot: reread, notice: unknownSave, retry: { ...submission, request: body } };
  }
  const notice = result.kind === 'http' && result.status === 409 ? '本次目标未保存，请重新核对当前进展。'
    : '本次未能核实第 1 版目标保存，请重新核对当前进展。';
  return { snapshot: reread, notice: withRecordedBaseline(reread, notice) };
}

function withRecordedBaseline(snapshot: Snapshot, notice: string): string {
  return snapshot.view.kind === 'available' ? '你描述的情况已记录在当前问题下。' + notice : notice;
}

function sameFirstGoal(snapshot: Snapshot, basis: FirstDraft, request: SaveRequest) {
  const saved = snapshot.savedGoal;
  return saved?.goalVersion === 1 && saved.confirmationState === 'UNCONFIRMED'
    && saved.reviewState === 'CURRENT' && saved.boundFormulation.state === 'AVAILABLE'
    && saved.boundFormulation.formulationId === basis.formulationId && saved.boundFormulation.formulationVersion === basis.formulationVersion
    && snapshot.caseVersion === basis.caseVersion + 1
    && matchesSavedGoalContent(saved.content.state === 'AVAILABLE' ? saved.content.value : undefined, request) ? saved : undefined;
}
