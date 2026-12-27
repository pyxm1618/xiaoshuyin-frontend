import type { components, operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { readPlanReview } from './plan-review';
import { createCurrentScope } from './current-scope';
import type { AuthorisedReadContext, CaseLocator } from './current-scope';

type Body<Operation extends { requestBody: { content: { 'application/json': unknown } } }> =
  Operation['requestBody']['content']['application/json'];
type SelectionBody = Body<operations['selectCaregiverIntervention']>;
type Proposal = Body<operations['proposeCaregiverActionPlan']>;
type Option = Extract<operations['listCaregiverInterventionOptions']['responses'][200]['content']['application/json'],
  { availability: 'AVAILABLE' }>['options'][number];
type Selection = operations['selectCaregiverIntervention']['responses'][201]['content']['application/json'];
type Plan = components['schemas']['CaregiverPlanVersion'];
export type DraftReceipt = Pick<Plan, 'id' | 'version' | 'contentHash'>;
export type PlanningContext = AuthorisedReadContext;
export type Execution = Proposal['caregiverExecution'];

type Catalog = { kind: 'available'; options: Option[] } | { kind: 'NO_RELEASED_INTERVENTION' | 'empty' | 'unavailable' };
type GoalRead = {
  kind: 'goal'; goal: SelectionBody['goal']; status: 'confirmed' | 'unconfirmed' | 'review'; catalog: Catalog; goalProtections: string[]; adjustedInterventionId?: string;
};
export type Planning = GoalRead | { kind: 'unavailable' | 'absent' };

export type PlanAdjustment = { predecessor: DraftReceipt; reviewId: string };

export type DraftIntent = {
  caseVersion: number; goal: SelectionBody['goal']; option: Option; execution: Execution;
  selectKey: string; proposeKey: string; reviewAt: string; selection?: Selection; adjustment?: PlanAdjustment;
  draftPredecessor?: DraftReceipt;
  proposalAttempted?: true;
};
export type DraftResult = { kind: 'created'; receipt: DraftReceipt }
  | { kind: 'unavailable' | 'uncertain' | 'PLAN_VERSION_CONFLICT' | 'PLAN_REVIEW_WINDOW_INVALID' };
export type DraftRead = { kind: 'draft' | 'known-plan'; status: Plan['status']; version: number; reviewAt: string; feasibility: Feasibility['outcome'] | null; canConfirm: boolean; canReportFeasibility: boolean;
  recordedConstraintNote?: string; recordedReasons?: string[]; unansweredConfirmed?: true; recoveredPending?: true; recordedCheckedAt?: string;
  rationale: string; goalProtections: string[]; reviewConditions: string[]; adjustConditions: string[];
  pauseConditions: string[]; safetyConditions: string[]; predecessorId: string | null; historicalReceipt?: DraftReceipt;
  tasks: (Pick<Plan['tasks'][number], 'action' | 'triggerOrCadence' | 'observationMethod' | 'supportOrBarrierPlan'> & { key: number })[] }
  | { kind: 'unavailable' | 'retry-read' };

function authorizedOptions(context: PlanningContext, signal?: TransportSignal) {
  return { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
}

function sameGoal(first: SelectionBody['goal'], second: SelectionBody['goal']): boolean {
  return first.id === second.id && first.version === second.version;
}

function sameRelease(first: SelectionBody['release'], second: SelectionBody['release']): boolean {
  return first.definitionId === second.definitionId && first.definitionVersion === second.definitionVersion
    && first.contentHash === second.contentHash;
}

export async function readPlanning(
  transport: Transport, context: PlanningContext, locator: CaseLocator, signal?: TransportSignal, adjustment?: PlanAdjustment, onUnauthenticated?: () => void,
): Promise<Planning> {
  const adjustmentSnapshot = adjustment && signal
    ? await readPlanReview(transport, context, locator, adjustment.predecessor, signal, true) : undefined;
  const adjusted = adjustmentSnapshot?.adjustReview;
  const intervention = adjustmentSnapshot?.adjustedIntervention;
  if (adjustment && (!adjusted || adjusted.id !== adjustment.reviewId || adjusted.caseVersion !== locator.version
    || !intervention || intervention.caseId !== locator.caseId || intervention.caseVersion !== locator.version
    || !sameGoal(intervention.goal, adjusted.goal.goal))) {
    return { kind: 'unavailable' };
  }
  const current = await createCurrentScope(transport, onUnauthenticated).openAuthorisedCurrent(context, locator, signal);
  if (signal?.cancelled || current.kind !== 'current' || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };
  const options = { ...authorizedOptions(context, signal), pathParams: { id: locator.caseId } };
  const result = await transport.request('/api/v1/cases/{id}/goals/current', 'get', options);
  if (!signal?.cancelled && result.kind === 'http' && result.status === 401) onUnauthenticated?.();
  if (signal?.cancelled || result.kind !== 'data' || result.data.caseId !== locator.caseId || result.data.caseVersion !== locator.version) {
    return { kind: 'unavailable' };
  }
  const record = result.data.goal;
  if (record.state === 'ABSENT') return { kind: 'absent' };
  if (record.state !== 'PRESENT' || record.content.state !== 'AVAILABLE') return { kind: 'unavailable' };
  const goal = { id: record.goalId, version: record.goalVersion };
  const { currentFormulation } = result.data;
  const bound = record.boundFormulation;
  const currentBasis = currentFormulation.state === 'AVAILABLE' && bound.state === 'AVAILABLE'
    && currentFormulation.formulationId === bound.formulationId && currentFormulation.formulationVersion === bound.formulationVersion
    && currentFormulation.status === 'CONFIRMED' && currentFormulation.reviewState === 'CURRENT';
  if (adjusted) {
    const exact = adjusted.goal.formulation;
    if (!sameGoal(goal, adjusted.goal.goal) || !currentBasis
      || currentFormulation.formulationId !== exact.id || currentFormulation.formulationVersion !== exact.version) return { kind: 'unavailable' };
  }
  const status = record.reviewState === 'NEEDS_REVIEW' || !currentBasis ? 'review'
    : record.confirmationState === 'CONFIRMED' ? 'confirmed' : 'unconfirmed';
  const goalView: GoalRead = { kind: 'goal', goal, status, catalog: { kind: 'unavailable' }, goalProtections: record.content.value.protectiveConditions };
  if (status !== 'confirmed' || current.status !== 'OPEN' || current.phase !== 'PLANNING') return goalView;
  const catalog = await transport.request('/api/v1/cases/{id}/interventions', 'get', options);
  if (!signal?.cancelled && catalog.kind === 'http' && catalog.status === 401) onUnauthenticated?.();
  if (signal?.cancelled || catalog.kind !== 'data' || catalog.data.caseId !== locator.caseId || catalog.data.caseVersion !== locator.version
    || !catalog.data.goal || !sameGoal(goal, catalog.data.goal)) return goalView;
  if (catalog.data.availability === 'AVAILABLE') {
    const options = intervention
      ? catalog.data.options.filter(option => sameRelease(option, intervention.release)) : catalog.data.options;
    goalView.catalog = options.length ? { kind: 'available', options } : { kind: 'empty' };
    if (intervention && options.length) goalView.adjustedInterventionId = intervention.interventionInstanceId;
  } else if (catalog.data.reasonCode === 'NO_RELEASED_INTERVENTION') goalView.catalog = { kind: 'NO_RELEASED_INTERVENTION' };
  else if (catalog.data.availability === 'NONE_ELIGIBLE') goalView.catalog = { kind: 'empty' };
  return goalView;
}

export async function writeDraft(
  transport: Transport, context: PlanningContext, locator: CaseLocator, intent: DraftIntent, signal?: TransportSignal,
): Promise<DraftResult> {
  if (context.readOnly || locator.version !== intent.caseVersion) return { kind: 'unavailable' };
  const previous = intent.draftPredecessor;
  let previousPlan: Plan | undefined;
  if (previous) {
    const exact = await readExactPlan(transport, context, locator, previous, signal);
    if (exact.kind === 'retry-read') return { kind: 'uncertain' };
    if (exact.kind !== 'exact' || exact.phase !== 'PLANNING' || exact.caseStatus !== 'OPEN'
      || exact.plan.status !== 'DRAFT' || exact.plan.confirmation !== null) return { kind: 'unavailable' };
    previousPlan = exact.plan;
    const assessment = previousPlan.feasibility;
    // After a lost proposal receipt the original draft's feasibility may no longer be projected.
    if (assessment ? assessment.version !== previous.version || assessment.contentHash !== previous.contentHash
      || assessment.outcome !== 'NEEDS_ADJUSTMENT' : !intent.proposalAttempted) {
      return { kind: 'PLAN_VERSION_CONFLICT' };
    }
    if (!sameGoal(previousPlan.goal.goal, intent.goal) || !sameRelease(previousPlan.intervention.release, intent.option)) {
      return { kind: 'unavailable' };
    }
  }
  const planning = await readPlanning(transport, context, locator, signal, intent.adjustment);
  if (signal?.cancelled || planning.kind !== 'goal' || !sameGoal(planning.goal, intent.goal) || planning.catalog.kind !== 'available'
    || !planning.catalog.options.some(option => option.interventionCode === intent.option.interventionCode
      && sameRelease(option, intent.option))) return { kind: 'unavailable' };
  const { bearerToken, signal: cancellation } = authorizedOptions(context, signal);
  const options = {
    bearerToken, ...(cancellation ? { signal: cancellation } : {}),
    pathParams: { id: locator.caseId },
  };
  const { definitionId, definitionVersion, contentHash, interventionCode } = intent.option;
  const release = { definitionId, definitionVersion, contentHash };
  const etag = '"case-v' + locator.version + '"';
  const existingInterventionId = planning.adjustedInterventionId ?? previousPlan?.intervention.interventionInstanceId;
  if (!existingInterventionId && !intent.selection) {
    const selected = await transport.request('/api/v1/cases/{id}/interventions/{code}/select', 'post', {
      ...options, pathParams: { id: locator.caseId, code: interventionCode },
      header: { 'If-Match': etag, 'Idempotency-Key': intent.selectKey }, body: { goal: intent.goal, release },
    });
    if (signal?.cancelled) return { kind: 'uncertain' };
    if (selected.kind === 'http' && selected.status < 500) return { kind: 'unavailable' };
    if (selected.kind !== 'data') return { kind: 'uncertain' };
    if (selected.data.caseId !== locator.caseId || selected.data.caseVersion !== locator.version
      || !sameGoal(selected.data.goal, intent.goal) || !sameRelease(selected.data.release, release)) {
      return { kind: 'uncertain' };
    }
    intent.selection = selected.data;
  }

  const selection = intent.selection;
  if (!existingInterventionId && (!selection || selection.caseId !== locator.caseId || selection.caseVersion !== locator.version
    || !sameGoal(selection.goal, intent.goal) || !sameRelease(selection.release, release))) return { kind: 'unavailable' };
  const interventionInstanceId = existingInterventionId ?? selection?.interventionInstanceId;
  if (!interventionInstanceId || signal?.cancelled) return { kind: 'unavailable' };
  const predecessor = previous ?? intent.adjustment?.predecessor;
  intent.proposalAttempted = true;
  const result = await transport.request('/api/v1/cases/{id}/plans/propose', 'post', {
    ...options, header: { 'If-Match': etag, 'Idempotency-Key': intent.proposeKey },
    body: { goal: intent.goal, interventionInstanceId, caregiverExecution: intent.execution, reviewAt: intent.reviewAt,
      ...(predecessor ? { predecessorPlanVersionId: predecessor.id } : {}) },
  });
  if (signal?.cancelled) return { kind: 'uncertain' };
  if (result.kind === 'http' && result.status < 500) {
    switch (result.error.code) {
      case 'PLAN_VERSION_CONFLICT': return { kind: 'PLAN_VERSION_CONFLICT' };
      case 'PLAN_REVIEW_WINDOW_INVALID': return { kind: 'PLAN_REVIEW_WINDOW_INVALID' };
      default: return { kind: 'unavailable' };
    }
  }
  if (result.kind !== 'data') return { kind: 'uncertain' };
  const plan = result.data;
  if (plan.caseId !== locator.caseId || plan.caseVersion !== locator.version || plan.ownerPersonId !== context.personId
    || plan.predecessorPlanVersionId !== (predecessor?.id ?? null)
    || (predecessor && (plan.id === predecessor.id
      || plan.version !== predecessor.version + 1 || plan.status !== 'DRAFT' || plan.confirmation !== null))
    || plan.intervention.interventionInstanceId !== interventionInstanceId
    || !sameRelease(plan.intervention.release, release) || !sameGoal(plan.goal.goal, intent.goal)) return { kind: 'uncertain' };
  return { kind: 'created', receipt: { id: plan.id, version: plan.version, contentHash: plan.contentHash } };
}

type Feasibility = components['schemas']['CaregiverPlanFeasibility'];
export type PlanDecision = { key: string; caseVersion: number } & (
  { kind: 'feasibility'; answer: Feasibility['answer']; constraintNote?: string } | { kind: 'confirm' });
export type PlanDecisionResult = { kind: 'recorded' | 'activated' | 'blocked' | 'conflict' | 'uncertain' };
type ExactPlan = { kind: 'exact'; plan: Plan; phase: string; caseStatus: string } | { kind: 'unavailable' | 'retry-read' };

function readyToConfirm(plan: Plan): boolean {
  const assessment = plan.feasibility;
  return !!assessment && assessment.version === plan.version && assessment.contentHash === plan.contentHash
    && assessment.answer === 'CAN_EXECUTE' && assessment.outcome === 'READY_TO_CONFIRM';
}

export async function readExactPlan(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt, signal?: TransportSignal, allowSuperseded = false, onUnauthenticated?: () => void,
): Promise<ExactPlan> {
  const current = await createCurrentScope(transport, onUnauthenticated).openAuthorisedCurrent(context, locator, signal);
  if (signal?.cancelled || current.kind !== 'current' || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    ...authorizedOptions(context, signal), pathParams: { id: receipt.id },
  });
  if (!signal?.cancelled && result.kind === 'http' && result.status === 401) onUnauthenticated?.();
  if (signal?.cancelled) return { kind: 'unavailable' };
  if (result.kind === 'network' || result.kind === 'timeout' || (result.kind === 'http' && result.status >= 500)) {
    return { kind: 'retry-read' };
  }
  if (result.kind !== 'data') return { kind: 'unavailable' };
  const plan = result.data;
  if (plan.caseId !== locator.caseId || plan.caseVersion !== locator.version || plan.ownerPersonId !== context.personId
    || plan.id !== receipt.id || plan.version !== receipt.version || plan.contentHash !== receipt.contentHash || (!allowSuperseded && plan.status === 'SUPERSEDED')) {
    return { kind: 'unavailable' };
  }
  return { kind: 'exact', plan, phase: current.phase, caseStatus: current.status };
}

export async function readDraft(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt, signal?: TransportSignal, onUnauthenticated?: () => void,
): Promise<DraftRead> {
  const exact = await readExactPlan(transport, context, locator, receipt, signal, true, onUnauthenticated);
  if (exact.kind !== 'exact') return { kind: exact.kind };
  return projectDraft(exact.plan, exact.caseStatus === 'OPEN' && exact.phase === 'PLANNING', false, !context.readOnly);
}

// New strict opt-in only: no default/historical fallback may be treated as a current draft.
export async function readStrictCurrentDraft(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt,
  signal: TransportSignal, onUnauthenticated: () => void,
): Promise<DraftRead> {
  if (signal.cancelled || context.readOnly) return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    ...authorizedOptions(context, signal), pathParams: { id: receipt.id }, query: { view: 'CURRENT_DRAFT' },
  });
  if (!signal.cancelled && result.kind === 'http' && result.status === 401) onUnauthenticated();
  if (signal.cancelled) return { kind: 'unavailable' };
  if (result.kind !== 'data' || result.status !== 200) return { kind: 'unavailable' };
  const plan = result.data;
  if (plan.id !== receipt.id || plan.caseId !== locator.caseId || plan.caseVersion !== locator.version
      || plan.version !== receipt.version || plan.contentHash !== receipt.contentHash || plan.ownerPersonId !== context.personId
      || plan.status !== 'DRAFT' || plan.confirmation !== null
      || (plan.feasibility && (plan.feasibility.version !== receipt.version || plan.feasibility.contentHash !== receipt.contentHash))) {
    return { kind: 'unavailable' };
  }
  const current = await createCurrentScope(transport, onUnauthenticated).openAuthorisedCurrent(context, locator, signal);
  if (signal.cancelled || current.kind !== 'current' || current.status !== 'OPEN' || current.phase !== 'PLANNING') return { kind: 'unavailable' };
  return projectDraft(plan, true, true);
}

// Explicit, current-only pending-confirmation read. The historical/default
// projection and CURRENT_DRAFT cannot supply this evidence.
export async function readStrictCurrentPendingConfirmation(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt,
  signal: TransportSignal, onUnauthenticated: () => void,
): Promise<DraftRead> {
  if (context.readOnly || signal.cancelled) return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    ...authorizedOptions(context, signal), pathParams: { id: receipt.id }, query: { view: 'CURRENT_PENDING_CONFIRMATION' },
  });
  if (!signal.cancelled && result.kind === 'http' && result.status === 401) onUnauthenticated();
  if (signal.cancelled || result.kind !== 'data' || result.status !== 200) return { kind: 'unavailable' };
  const plan = result.data;
  if (plan.id !== receipt.id || plan.caseId !== locator.caseId || plan.caseVersion !== locator.version
      || plan.ownerPersonId !== context.personId || plan.version !== receipt.version || plan.contentHash !== receipt.contentHash
      || plan.status !== 'PENDING_CONFIRMATION' || plan.reviewState !== 'CURRENT'
      || plan.confirmation !== null || plan.followup !== null || !plan.feasibility || !readyToConfirm(plan)) return { kind: 'unavailable' };
  const current = await createCurrentScope(transport, onUnauthenticated).openAuthorisedCurrent(context, locator, signal);
  if (signal.cancelled || current.kind !== 'current' || current.status !== 'OPEN' || current.phase !== 'PLANNING') return { kind: 'unavailable' };
  const projected = projectDraft(plan, true, false, false);
  if (projected.kind !== 'known-plan') return { kind: 'unavailable' };
  return { ...projected, recoveredPending: true, recordedCheckedAt: plan.feasibility.checkedAt, canReportFeasibility: false, canConfirm: true,
    ...(plan.feasibility.constraintNote ? { recordedConstraintNote: plan.feasibility.constraintNote } : {}),
    recordedReasons: plan.feasibility.reasonCodes.map(reason => reasonLabels[reason]) };
}

export async function prepareDraftRevision(
  transport: Transport, context: PlanningContext, locator: CaseLocator, predecessor: DraftReceipt,
  execution: Execution, reviewAt: string, key: string, signal: TransportSignal,
): Promise<DraftIntent | undefined> {
  if (context.readOnly) return;
  const exact = await readExactPlan(transport, context, locator, predecessor, signal);
  if (exact.kind !== 'exact' || exact.phase !== 'PLANNING' || exact.caseStatus !== 'OPEN'
    || exact.plan.status !== 'DRAFT' || exact.plan.feasibility?.outcome !== 'NEEDS_ADJUSTMENT'
    || exact.plan.feasibility.version !== predecessor.version || exact.plan.feasibility.contentHash !== predecessor.contentHash) return;
  const planning = await readPlanning(transport, context, locator, signal);
  if (signal?.cancelled || planning.kind !== 'goal' || !sameGoal(planning.goal, exact.plan.goal.goal) || planning.catalog.kind !== 'available') return;
  const option = planning.catalog.options.find(entry => sameRelease(entry, exact.plan.intervention.release));
  if (!option || signal.cancelled) return;
  return { caseVersion: locator.version, goal: planning.goal, option, execution, reviewAt,
    selectKey: key + '-select', proposeKey: key + '-propose', draftPredecessor: predecessor };
}

export async function readKnownPredecessor(
  transport: Transport, context: PlanningContext, locator: CaseLocator, currentPlan: DraftReceipt,
  predecessorId: string, signal?: TransportSignal,
): Promise<DraftRead> {
  const exact = await readExactPlan(transport, context, locator, currentPlan, signal, true);
  if (exact.kind !== 'exact') return { kind: exact.kind };
  if (exact.plan.predecessorPlanVersionId !== predecessorId || predecessorId === currentPlan.id) return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/plans/{id}', 'get', {
    ...authorizedOptions(context, signal), pathParams: { id: predecessorId },
  });
  if (result.kind === 'network' || result.kind === 'timeout' || (result.kind === 'http' && result.status >= 500)) {
    return { kind: 'retry-read' };
  }
  if (result.kind !== 'data') return { kind: 'unavailable' };
  const plan = result.data;
  if (plan.id !== predecessorId || plan.caseId !== locator.caseId || plan.caseVersion !== locator.version
    || plan.ownerPersonId !== context.personId || plan.version >= currentPlan.version
    || (plan.status !== 'SUPERSEDED' && !(plan.status === 'PAUSED'
      && (exact.plan.status === 'DRAFT' || exact.plan.status === 'PENDING_CONFIRMATION'))
      && !(plan.status === 'DRAFT' && plan.version + 1 === currentPlan.version))) {
    return { kind: 'unavailable' };
  }
  const view = projectDraft(plan, false);
  return view.kind === 'known-plan' && plan.status === 'PAUSED'
    ? { ...view, historicalReceipt: { id: plan.id, version: plan.version, contentHash: plan.contentHash } }
    : view;
}

const reasonLabels: Record<Feasibility['reasonCodes'][number], string> = {
  CAREGIVER_ADJUSTMENT_REQUIRED: '你此前报告需要调整',
  CAREGIVER_UNSURE: '你此前报告还不确定',
  PROTECTIVE_CONDITION_FAILED: '当时保护条件未满足',
  PROTECTIVE_CONDITION_UNVERIFIED: '当时保护条件尚无法核实',
};

function projectDraft(plan: Plan, planningOpen: boolean, strictCurrent = false, allowRecordedFeedback = true): DraftRead {
  const review = new Date(plan.reviewAt);
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  const reviewAt = `${review.getFullYear()}-${twoDigits(review.getMonth() + 1)}-${twoDigits(review.getDate())} ${twoDigits(review.getHours())}:${twoDigits(review.getMinutes())}`;
  const canReportFeasibility = planningOpen
    && (plan.status === 'DRAFT' || (plan.status === 'PENDING_CONFIRMATION' && plan.reviewState === 'CURRENT'));
  const recorded = plan.feasibility?.version === plan.version && plan.feasibility.contentHash === plan.contentHash
    ? plan.feasibility : undefined;
  const ownDraft = plan.status === 'DRAFT' && planningOpen && allowRecordedFeedback;
  return { kind: plan.status === 'DRAFT' ? 'draft' : 'known-plan', status: plan.status, version: plan.version, reviewAt,
    ...(ownDraft && recorded ? {
      ...(recorded.constraintNote ? { recordedConstraintNote: recorded.constraintNote } : {}),
      recordedReasons: recorded.reasonCodes.map(reason => reasonLabels[reason]),
    } : {}),
    ...(ownDraft && strictCurrent && !plan.feasibility ? { unansweredConfirmed: true as const } : {}),
    feasibility: plan.feasibility?.version === plan.version && plan.feasibility.contentHash === plan.contentHash
      ? plan.feasibility.outcome : null,
    canReportFeasibility, canConfirm: canReportFeasibility && readyToConfirm(plan), rationale: plan.rationale,
    goalProtections: plan.goal.protectiveConditions, reviewConditions: plan.reviewConditions, adjustConditions: plan.adjustConditions,
    pauseConditions: plan.pauseConditions, safetyConditions: plan.safetyConditions, predecessorId: plan.predecessorPlanVersionId,
    tasks: plan.tasks.map(({ action, triggerOrCadence, observationMethod, supportOrBarrierPlan }, key) =>
      ({ action, triggerOrCadence, observationMethod, supportOrBarrierPlan, key })) };
}

export async function submitPlanDecision(
  transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: DraftReceipt,
  decision: PlanDecision, signal?: TransportSignal, onUnauthenticated?: () => void,
): Promise<PlanDecisionResult> {
  if (context.readOnly || decision.caseVersion !== locator.version) return { kind: 'blocked' };
  const exact = await readExactPlan(transport, context, locator, receipt, signal, false, onUnauthenticated);
  if (exact.kind === 'retry-read') return { kind: 'uncertain' };
  if (exact.kind !== 'exact') return { kind: 'blocked' };
  const { plan, phase, caseStatus } = exact;
  if (phase !== 'PLANNING' || caseStatus !== 'OPEN' || (plan.status !== 'DRAFT' && plan.status !== 'PENDING_CONFIRMATION')
    || (plan.status === 'PENDING_CONFIRMATION' && plan.reviewState !== 'CURRENT')) return { kind: 'conflict' };
  if (decision.kind === 'confirm' && !readyToConfirm(plan)) return { kind: 'blocked' };
  const options = {
    ...authorizedOptions(context, signal),
    pathParams: { id: receipt.id },
    header: { 'If-Match': '"case-v' + decision.caseVersion + '"', 'Idempotency-Key': decision.key },
  };
  const basis = { version: receipt.version, contentHash: receipt.contentHash };
  if (decision.kind === 'feasibility') {
    const result = await transport.request('/api/v1/plans/{id}/feasibility', 'post', {
      ...options, body: { ...basis, answer: decision.answer,
        ...(decision.constraintNote ? { constraintNote: decision.constraintNote } : {}) },
    });
    if (result.kind !== 'data') return decisionFailure(result);
    const recorded = result.data;
    return recorded.version === receipt.version && recorded.contentHash === receipt.contentHash
      && recorded.answer === decision.answer ? { kind: 'recorded' } : { kind: 'uncertain' };
  }
  const result = await transport.request('/api/v1/plans/{id}/confirm', 'post', {
    ...options, body: { ...basis, decision: 'CONFIRM' },
  });
  if (!signal?.cancelled && result.kind === 'http' && result.status === 401) onUnauthenticated?.();
  if (result.kind !== 'data') return decisionFailure(result);
  const activated = result.data;
  return activated.id === receipt.id && activated.version === receipt.version && activated.contentHash === receipt.contentHash
    && activated.caseId === locator.caseId && activated.caseVersion > locator.version && activated.ownerPersonId === context.personId
    && activated.status === 'ACTIVE' && activated.confirmation?.actorPersonId === context.personId
    ? { kind: 'activated' } : { kind: 'uncertain' };
}

function decisionFailure(result: { kind: string; status?: number }): PlanDecisionResult {
  if (result.kind === 'http' && result.status === 409) return { kind: 'conflict' };
  if (result.kind === 'http' && result.status !== undefined && result.status < 500) return { kind: 'blocked' };
  return { kind: 'uncertain' };
}
