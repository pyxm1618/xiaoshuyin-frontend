import type { components, operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

export type UnderstandingGoalContext = AuthorisedReadContext & { understandingGoalRead?: true };
type CurrentGoal = components['schemas']['CurrentGoalResponse'];
type Goal = Extract<CurrentGoal['goal'], { state: 'PRESENT' }>;
type Formulation = Extract<CurrentGoal['currentFormulation'], { state: 'AVAILABLE' }>;
export type SaveRequest = Extract<operations['mutateGoal']['requestBody']['content']['application/json'], { operation: 'SAVE' }>;
type GoalContent = Extract<Goal['content'], { state: 'AVAILABLE' }>['value'];
export type DraftFields = Pick<GoalContent, 'targetDescription' | 'observationMethod' | 'observationWindow'
  | 'protectiveConditions' | 'parentActions' | 'reviewPoint'>;
export type GoalDraft = { caseVersion: number; formulationId: string; formulationVersion: number } & (
  { kind: 'new'; saveOffered: boolean } | { kind: 'revision'; goalId: string; goalVersion: number; source: SaveRequest }
);
type Confirmation = Extract<CurrentGoal['confirm'], { decision: 'ALLOWED' }>['basis'];

const formulationStatus = {
  DRAFT: '草稿',
  PRESENTED: '待家长查看',
  CONFIRMED: '已确认',
  DISPUTED: '已提出异议',
  SUPERSEDED: '已被新版替代',
} satisfies Record<Formulation['status'], string>;
const evidenceLabels = { DIALOGUE_MESSAGE: '对话记录', ASSERTION: '陈述记录', OBSERVATION: '观察记录' };

export type GoalView = {
  kind: 'available';
  formulation: { version: number; status: string; needsReview: boolean } | null;
  goal: { version: number; status: string; needsReview: boolean; binding: string; fields: { label: string; value: string }[] } | null;
  goalMessage: string;
  canConfirm: boolean;
  draftMode?: GoalDraft['kind'];
  firstSaveOffered?: true;
} | { kind: 'unavailable' | 'failed' };

const unavailable = { kind: 'unavailable' } as const;
type Snapshot = { view: GoalView; confirmation?: Confirmation; confirmedGoal?: Pick<Goal, 'goalId' | 'goalVersion' | 'confirmation'>; draft?: GoalDraft; savedGoal?: Goal; caseVersion?: number };

function sameFormulation(formulation: CurrentGoal['currentFormulation'], goal: Goal): boolean {
  const binding = goal.boundFormulation;
  return formulation.state === 'AVAILABLE' && binding.state === 'AVAILABLE'
    && formulation.formulationId === binding.formulationId && formulation.formulationVersion === binding.formulationVersion;
}

function draftFor(snapshot: CurrentGoal, context: UnderstandingGoalContext, canPrepare: boolean, includeFirstDraft: boolean): GoalDraft | undefined {
  const formulation = snapshot.currentFormulation;
  if (!canPrepare || context.readOnly === true || formulation.state !== 'AVAILABLE' || formulation.status !== 'CONFIRMED'
    || formulation.reviewState !== 'CURRENT') return undefined;
  const basis = { caseVersion: snapshot.caseVersion, formulationId: formulation.formulationId,
    formulationVersion: formulation.formulationVersion };
  const goal = snapshot.goal;
  const save = snapshot.save;
  const saveOffered = save.decision === 'ALLOWED' && save.basis.caseVersion === basis.caseVersion
    && save.basis.formulationId === basis.formulationId && save.basis.formulationVersion === basis.formulationVersion;
  if (goal.state === 'ABSENT' && includeFirstDraft) return { kind: 'new', ...basis, saveOffered };
  if (goal.state !== 'PRESENT' || goal.confirmationState !== 'UNCONFIRMED' || goal.reviewState !== 'CURRENT'
    || !sameFormulation(formulation, goal)) return undefined;
  if (!saveOffered || goal.content.state !== 'AVAILABLE') return undefined;
  const { baselineRefs, dependencyRefs, participantResponsibilities, ...fields } = goal.content.value;
  if (baselineRefs.state !== 'AVAILABLE' || !baselineRefs.value.length || dependencyRefs.state !== 'AVAILABLE'
    || participantResponsibilities.state !== 'AVAILABLE'
    || participantResponsibilities.value.some(item => item.personId !== context.personId)) return undefined;
  return {
    kind: 'revision', ...basis, goalId: goal.goalId, goalVersion: goal.goalVersion,
    source: {
      operation: 'SAVE', problemFormulationId: basis.formulationId, problemFormulationVersion: basis.formulationVersion,
      ...fields, baselineRefs: baselineRefs.value, dependencyRefs: dependencyRefs.value,
      participantResponsibilities: participantResponsibilities.value,
    },
  };
}

function project(snapshot: CurrentGoal, context: UnderstandingGoalContext, canPrepare: boolean, includeFirstDraft: boolean): Snapshot {
  const draft = draftFor(snapshot, context, canPrepare, includeFirstDraft);
  const presentation = draft ? { draftMode: draft.kind,
    ...(draft.kind === 'new' && draft.saveOffered ? { firstSaveOffered: true as const } : {}) } : {};
  const current = snapshot.currentFormulation;
  const formulation = current.state === 'AVAILABLE' ? {
    version: current.formulationVersion, status: formulationStatus[current.status], needsReview: current.reviewState === 'NEEDS_REVIEW',
  } : null;
  const goal = snapshot.goal;
  if (goal.state !== 'PRESENT') return { ...(draft ? { draft } : {}), view: {
    kind: 'available', ...presentation, formulation, goal: null, canConfirm: false,
    goalMessage: goal.state === 'ABSENT' ? '当前还没有目标。' : '当前目标对本会话不可见。',
  } };

  const fields: { label: string; value: string }[] = [];
  let canReviewFullGoal = false;
  if (goal.content.state === 'AVAILABLE') {
    const content = goal.content.value;
    const ownResponsibilities = content.participantResponsibilities.state === 'AVAILABLE'
      ? content.participantResponsibilities.value.filter(row => row.personId === context.personId) : [];
    const baselineTypes = content.baselineRefs.state === 'AVAILABLE'
      ? [...new Set(content.baselineRefs.value.map(ref => evidenceLabels[ref.type]))].join('、') : '';
    fields.push(
      { label: '当前基线的材料类型', value: baselineTypes || '此处暂无可展示的基线来源' },
      { label: '希望发生的变化', value: content.targetDescription },
      { label: '怎样观察', value: content.observationMethod },
      { label: '观察窗口', value: content.observationWindow },
      { label: '保护条件', value: content.protectiveConditions.join('\n') },
      { label: '家长的行动', value: content.parentActions.join('\n') },
      { label: '复盘节点', value: content.reviewPoint },
    );
    if (ownResponsibilities.length) fields.push({
      label: '我的责任', value: ownResponsibilities.map(row => row.responsibility).join('\n'),
    });
    canReviewFullGoal = content.baselineRefs.state === 'AVAILABLE' && content.baselineRefs.value.length > 0
      && content.dependencyRefs.state === 'AVAILABLE'
      && content.participantResponsibilities.state === 'AVAILABLE'
      && content.participantResponsibilities.value.length === ownResponsibilities.length;
  }

  const confirm = snapshot.confirm;
  const allowed = context.readOnly !== true && canPrepare && canReviewFullGoal && sameFormulation(current, goal)
    && current.state === 'AVAILABLE' && current.status === 'CONFIRMED' && current.reviewState === 'CURRENT'
    && goal.confirmationState === 'UNCONFIRMED' && goal.reviewState === 'CURRENT' && confirm.decision === 'ALLOWED'
    && confirm.basis.caseVersion === snapshot.caseVersion
    && confirm.basis.goalId === goal.goalId && confirm.basis.goalVersion === goal.goalVersion;
  return {
    ...(draft ? { draft } : {}), savedGoal: goal, caseVersion: snapshot.caseVersion,
    view: {
      kind: 'available', ...presentation, formulation,
      goal: {
        version: goal.goalVersion,
        binding: goal.boundFormulation.state === 'UNAVAILABLE' ? '本会话无法查看目标所绑定的理解。'
          : `目标依据第 ${goal.boundFormulation.formulationVersion} 版问题理解。`,
        status: goal.confirmationState === 'CONFIRMED' ? '已确认' : '待确认',
        needsReview: goal.reviewState === 'NEEDS_REVIEW', fields,
      },
      goalMessage: goal.content.state === 'MASKED' ? '本会话可查看目标版本和状态。' : '',
      canConfirm: allowed,
    },
    ...(allowed ? { confirmation: confirm.basis } : {}),
    ...(goal.confirmationState === 'CONFIRMED' ? { confirmedGoal: { goalId: goal.goalId, goalVersion: goal.goalVersion, confirmation: goal.confirmation } } : {}),
  };
}

export async function readUnderstandingGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, signal: TransportSignal,
  includeFirstDraft = false,
): Promise<Snapshot> {
  if (signal.cancelled) return { view: unavailable };
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal, context.readOnly !== true);
  if (!signal.cancelled && current.kind === 'unknown') return { view: { kind: 'failed' } };
  if (signal.cancelled || current.kind !== 'current' || current.caseId !== locator.caseId
    || current.version < locator.version || current.status === 'SAFETY_HOLD') return { view: unavailable };
  const result = await transport.request('/api/v1/cases/{id}/goals/current', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: current.caseId }, signal,
  });
  if (!signal.cancelled && result.kind !== 'data'
    && !(result.kind === 'http' && [401, 403, 404].includes(result.status))) return { view: { kind: 'failed' } };
  if (signal.cancelled || result.kind !== 'data' || result.data.caseId !== current.caseId || result.data.caseVersion !== current.version) {
    return { view: unavailable };
  }
  return project(result.data, context, current.status === 'OPEN' && current.phase === 'GOALS', includeFirstDraft);
}

export async function confirmDisplayedGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, displayed: Confirmation,
  key: string, signal: TransportSignal,
): Promise<Snapshot & { notice: string; confirmedCaseVersion?: number }> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { view: unavailable, notice: '暂时无法提交确认。' };
  }
  const latest = await readUnderstandingGoal(transport, context, locator, signal);
  if (signal.cancelled) return { view: unavailable, notice: '' };
  const current = latest.confirmation;
  if (!current || current.caseVersion !== displayed.caseVersion
    || current.goalId !== displayed.goalId || current.goalVersion !== displayed.goalVersion) {
    return { ...latest, notice: '目标或可操作状态已变化，请重新查看。' };
  }

  const result = await transport.request('/api/v1/cases/{id}/goals', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal,
    header: { 'If-Match': `"case-v${current.caseVersion}"`, 'Idempotency-Key': key },
    body: { operation: 'CONFIRM', goalId: current.goalId, goalVersion: current.goalVersion },
  });
  if (signal.cancelled) return { view: unavailable, notice: '' };
  if (result.kind === 'http' && [401, 403, 404].includes(result.status)) {
    return { view: unavailable, notice: '暂时无法查看或确认目标。' };
  }
  const reread = await readUnderstandingGoal(transport, context, locator, signal);
  if (signal.cancelled) return { view: unavailable, notice: '' };
  const confirmed = reread.confirmedGoal?.goalId === current.goalId && reread.confirmedGoal.goalVersion === current.goalVersion;
  const recorded = result.kind === 'data' && result.data.operation === 'CONFIRM' && result.data.goalId === current.goalId
    && result.data.goalVersion === current.goalVersion && result.data.caseVersion === current.caseVersion + 1
    && reread.caseVersion === result.data.caseVersion && result.data.confirmedBy === context.personId && confirmed
    && reread.confirmedGoal?.confirmation.state === 'AVAILABLE'
    && reread.confirmedGoal.confirmation.confirmedBy === context.personId
    && reread.confirmedGoal.confirmation.confirmedAt === result.data.confirmedAt;
  const notice = recorded ? `已核实你确认了第 ${current.goalVersion} 版目标。`
    : confirmed ? '当前读取到这版目标已确认。'
    : result.kind === 'http' && result.status === 409 ? '目标或问题状态已变化，请重新查看。'
      : '暂未核实本版目标的确认结果，请重新读取。';
  return recorded && result.data.phase === 'PLANNING'
    ? { ...reread, notice, confirmedCaseVersion: result.data.caseVersion }
    : { ...reread, notice };
}

export async function saveRevisedGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  displayed: Extract<GoalDraft, { kind: 'revision' }>, fields: DraftFields, key: string, signal: TransportSignal,
): Promise<Snapshot & { notice: string }> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { view: unavailable, notice: '暂时无法保存目标。' };
  }
  const latest = await readUnderstandingGoal(transport, context, locator, signal);
  const next = latest.draft;
  if (signal.cancelled || next?.kind !== 'revision' || next.caseVersion !== displayed.caseVersion
    || next.goalId !== displayed.goalId || next.goalVersion !== displayed.goalVersion
    || contractFingerprint(next.source) !== contractFingerprint(displayed.source)) {
    return { ...latest, notice: '目标或基线已变化，请重新核对。' };
  }
  // Reusing an existing baseline is limited to adjustments that preserve its
  // target, observation method and window.
  const source = next.source;
  if (fields.targetDescription !== source.targetDescription || fields.observationMethod !== source.observationMethod
    || fields.observationWindow !== source.observationWindow || !fields.parentActions.length
    || !fields.protectiveConditions.length || !fields.reviewPoint.trim()) {
    return { ...latest, notice: '请保留原目标与观察依据，并填写家长行动、保护条件和回顾点。' };
  }
  const body: SaveRequest = { ...source, parentActions: fields.parentActions,
    protectiveConditions: fields.protectiveConditions, reviewPoint: fields.reviewPoint };
  if (contractFingerprint(body) === contractFingerprint(source)) return { ...latest, notice: '当前表单没有需要保存的修改。' };
  const result = await transport.request('/api/v1/cases/{id}/goals', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    header: { 'If-Match': `"case-v${next.caseVersion}"`, 'Idempotency-Key': key }, body,
  });
  if (signal.cancelled) return { view: unavailable, notice: '' };
  if (result.kind === 'http' && [401, 403, 404].includes(result.status)) {
    return { view: unavailable, notice: '暂时无法查看或保存目标。' };
  }
  const reread = await readUnderstandingGoal(transport, context, locator, signal);
  const saved = reread.savedGoal;
  const savedContent = saved?.content.state === 'AVAILABLE' ? saved.content.value : undefined;
  const matchedContent = matchesSavedGoalContent(savedContent, body);
  const confirmedSave = result.kind === 'data' && result.status === 201 && result.data.operation === 'SAVE'
    && result.data.goalId === next.goalId && result.data.goalVersion === next.goalVersion + 1
    && reread.caseVersion === result.data.caseVersion && result.data.caseVersion === next.caseVersion + 1
    && saved?.goalId === result.data.goalId && saved.goalVersion === result.data.goalVersion
    && saved.confirmationState === 'UNCONFIRMED' && saved.boundFormulation.state === 'AVAILABLE'
    && saved.boundFormulation.formulationId === next.formulationId && saved.boundFormulation.formulationVersion === next.formulationVersion
    && matchedContent;
  return { ...reread, notice: confirmedSave ? `已保存第 ${saved.goalVersion} 版目标，仍待你另行确认。`
    : result.kind === 'http' && result.status === 409 ? '目标或基线已变化，请重新核对。'
      : '暂时无法核实新版目标是否已保存。' };
}

export function matchesSavedGoalContent(content: GoalContent | undefined, request: SaveRequest): boolean {
  return !!content && content.baselineRefs.state === 'AVAILABLE' && content.dependencyRefs.state === 'AVAILABLE'
    && content.participantResponsibilities.state === 'AVAILABLE'
    && contractFingerprint({ ...request, ...content, baselineRefs: content.baselineRefs.value,
      dependencyRefs: content.dependencyRefs.value, participantResponsibilities: content.participantResponsibilities.value })
      === contractFingerprint(request);
}

function contractFingerprint(contract: SaveRequest): string {
  return stableJson({ ...contract,
    baselineRefs: contract.baselineRefs.map(stableJson).sort(),
    dependencyRefs: contract.dependencyRefs.map(stableJson).sort(),
  });
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, entry: unknown) => entry && typeof entry === 'object' && !Array.isArray(entry)
    ? Object.fromEntries(Object.entries(entry).sort(([left], [right]) => left.localeCompare(right))) : entry);
}
