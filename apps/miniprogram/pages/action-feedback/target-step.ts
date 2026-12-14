import type { operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { sameAllianceRecord } from './alliance-report';
import type { AllianceReport, Feasibility, Progress } from './alliance-report';
import { createJourney } from '../family-entry/journey';

type NodeRead = Extract<operations['getDigitalUseSceneNode']['responses'][200]['content']['application/json'], { caseId: string }>;
type Target = NodeRead['targets'][number];
export type TargetCode = Target['targetCode'];
export type TargetStage = 'define' | 'feasibility' | 'feedback' | 'help';

// Frozen Digital Use node-manifest names. Selection, release and reachability
// remain server decisions for each exact Case, node and target version.
const nodes: Record<TargetCode, Record<TargetStage, string | null>> = {
  SLEEP: { define: 'A3010', feasibility: 'A3011', feedback: 'A3012', help: 'A3013' },
  EXERCISE: { define: 'A3020', feasibility: 'A3021', feedback: 'A3022', help: 'A3033' },
  HOBBIES: { define: 'A3040', feasibility: 'A3041', feedback: 'A3042', help: 'A3043' },
  CHORES: { define: 'A3050', feasibility: 'A3051', feedback: 'A3052', help: 'A3053' },
  FAMILY_GATHERING: { define: 'A3060', feasibility: 'A3061', feedback: 'A3062', help: 'A3063' },
  OUTDOOR_ACTIVITY: { define: 'A3070', feasibility: 'A3071', feedback: 'A3072', help: 'A3073' },
  EMOTION_REGULATION_1: { define: 'A3080', feasibility: null, feedback: 'A3082', help: 'A3083' },
  TIME_MANAGEMENT: { define: 'A3090', feasibility: 'A3091', feedback: 'A3092', help: 'A3093' },
  FAMILY_RELATIONSHIP: { define: 'A3100', feasibility: 'A3101', feedback: 'A3102', help: 'A3103' },
  EMOTION_REGULATION_2: { define: 'A3110', feasibility: 'A3111', feedback: 'A3112', help: 'A3113' },
};

export function isTargetCode(code: unknown): code is TargetCode {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(nodes, code);
}

type StepDetail = {
  kind: 'step'; code: TargetCode; stage: TargetStage; nodeCode: string; nodeRevision: number; targetRevision: number;
  targetPersonId: string; targetId: string; selectionRevision: number; caseId: string; caseVersion: number;
  body: string | null; currentText: string | null; viewed: number; maySubmit: boolean;
  feasibility: Feasibility | null; progress: Progress | null;
};
export type TargetStep = StepDetail | { kind: 'unavailable' | 'uncertain' | 'content-missing' };
export type TargetStepReceipt = { nodeRevision: number; targetRevision: number; targetId: string };
type Result = { kind: 'saved'; step: StepDetail } | { kind: 'unavailable' | 'changed' }
  | { kind: 'uncertain'; committed?: TargetStepReceipt; replay?: true };

const journalEntryLimit = 64;

function isJournalStep(step: Pick<StepDetail, 'code' | 'stage'>): boolean {
  return step.code === 'EMOTION_REGULATION_2' && step.stage === 'feedback';
}

export function isTargetJournalFull(step: Pick<StepDetail, 'code' | 'stage' | 'progress'>): boolean {
  return isJournalStep(step) && step.progress?.kind === 'EMOTION_REGULATION_2_LOG'
    && step.progress.entries.length >= journalEntryLimit;
}

export async function readTargetStep(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, code: TargetCode,
  stage: TargetStage, signal?: TransportSignal,
): Promise<TargetStep> {
  const nodeCode = nodes[code][stage];
  if (!nodeCode) return { kind: 'unavailable' };
  const current = await createJourney(transport).openAuthorisedCurrent(context, locator, signal);
  if (current.kind !== 'current' || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };
  const reply = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId, nodeCode }, ...(signal ? { signal } : {}),
  });
  if (reply.kind !== 'data') return { kind: reply.kind === 'http' && reply.status < 500 ? 'unavailable' : 'uncertain' };
  const scene = reply.data;
  const { content, node, targetSelectionRevision } = scene;
  const target = scene.targets.find(row => row.targetCode === code && row.selected && row.selectionRevision === targetSelectionRevision);
  if (scene.caseId !== locator.caseId || scene.caseVersion !== locator.version || node.nodeCode !== nodeCode
    || content.nodeCode !== nodeCode || !target) return { kind: 'unavailable' };
  const isObservation = stage === 'feasibility' || stage === 'feedback';
  // Slice 13 §§14.4–5 define these caregiver forms in the product contract.
  // Missing node presentation is distinct from an explicit professional or evidence gate.
  const fixedForm = isObservation && content.missing.length > 0
    && content.missing.every(item => item.contentKind === 'NODE_CONTENT_NOT_REGISTERED');
  if (!fixedForm) {
    if (content.availability === 'UNAVAILABLE' || content.missing.length > 0) return { kind: 'content-missing' };
    if (content.authorityKind !== 'PRODUCT_FROZEN' || !content.provenance) return { kind: 'unavailable' };
  }
  const reachable = scene.reachableNodes.find(item => item.nodeCode === nodeCode && item.sourceNodeCode === node.sourceNodeCode);
  return {
    kind: 'step', code, stage, nodeCode, nodeRevision: node.revision, targetRevision: target.revision,
    caseId: scene.caseId, caseVersion: scene.caseVersion, selectionRevision: targetSelectionRevision,
    targetId: target.id, targetPersonId: scene.targetPersonId,
    body: content.body, currentText: target.concreteTargetText,
    feasibility: target.feasibility, progress: target.progress,
    viewed: target.helpHistoryRefs.filter(item => item.nodeCode === nodeCode).length,
    maySubmit: !isTargetJournalFull({ code, stage, progress: target.progress })
      && !context.readOnly && current.status === 'OPEN' && scene.recovery === null && !!reachable
      && (stage !== 'help' || !!content.body)
      && (node.status === 'AVAILABLE' || node.status === 'IN_PROGRESS' || (node.status === 'COMPLETED'
        && (reachable.entryModes.some(mode => mode === 'USER_INITIATED' || mode === 'SCHEDULED')
          || reachable.helpOrReentryRefs.length > 0))),
  };
}

export async function submitTargetStep(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, step: StepDetail,
  key: string, answer: string | AllianceReport, signal?: TransportSignal, committed?: TargetStepReceipt, replay = false,
): Promise<Result> {
  if (locator.caseId !== step.caseId || locator.version !== step.caseVersion) return { kind: 'changed' };
  const expectsReport = step.stage === 'feasibility' || step.stage === 'feedback';
  if (expectsReport ? typeof answer === 'string' || answer.kind !== (step.stage === 'feasibility' ? 'FEASIBILITY' : 'PROGRESS')
    : typeof answer !== 'string') return { kind: 'unavailable' };
  const current = await readTargetStep(transport, context, locator, step.code, step.stage, signal);
  if (current.kind !== 'step') return { kind: current.kind === 'uncertain' ? 'uncertain' : 'unavailable' };
  if (current.targetPersonId !== step.targetPersonId
    || current.selectionRevision !== step.selectionRevision) {
    return { kind: 'changed' };
  }
  const journal = isJournalStep(step);
  let response = answer;
  if (journal) {
    if (typeof answer === 'string' || answer.kind !== 'PROGRESS' || answer.progress.kind !== 'EMOTION_REGULATION_2_LOG'
      || answer.progress.entries.length !== 1 || isTargetJournalFull(step)
      || (step.progress !== null && step.progress.kind !== 'EMOTION_REGULATION_2_LOG')) return { kind: 'unavailable' };
    // The original authorized snapshot and the one new row stay fixed on replay.
    response = { kind: 'PROGRESS', progress: { ...answer.progress,
      entries: [...(step.progress?.entries ?? []), ...answer.progress.entries] } };
  }
  if (committed) {
    const matches = typeof response === 'string'
      ? step.stage === 'define' ? current.currentText === response : current.viewed === step.viewed + 1
      : response.kind === 'FEASIBILITY' ? sameAllianceRecord(current.feasibility, response.feasibility)
        : sameAllianceRecord(current.progress, response.progress);
    return current.targetId === committed.targetId && current.targetRevision === committed.targetRevision
      && current.nodeRevision === committed.nodeRevision && matches
      ? { kind: 'saved', step: current } : { kind: 'uncertain', committed };
  }
  const revisionsChanged = current.nodeRevision !== step.nodeRevision || current.targetRevision !== step.targetRevision;
  if (revisionsChanged && !replay) return { kind: 'changed' };
  if (!revisionsChanged && (current.targetId !== step.targetId
    || (journal && !sameAllianceRecord(current.progress, step.progress)))) return { kind: 'changed' };
  // An uncertain POST can already have advanced both revisions. The server
  // reauthorizes and replays the original key and body before revision checks.
  if (signal?.cancelled || context.readOnly || (!revisionsChanged && !current.maySubmit)
    || (step.stage === 'define' && typeof answer === 'string' && (!answer || answer.length > 2000))) return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId, nodeCode: current.nodeCode }, ...(signal ? { signal } : {}),
    header: { 'Idempotency-Key': key },
    body: { targetPersonId: step.targetPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: step.nodeRevision,
      expectedScenePackageVersion: 'v1', expectedSelectionRevision: step.selectionRevision, expectedTargetRevision: step.targetRevision,
      response: typeof response !== 'string' ? response : step.stage === 'define'
        ? { kind: 'TARGET_DEFINITION', concreteTargetText: response } : { kind: 'HELP', action: 'VIEWED' } },
  });
  if (result.kind === 'http' && result.status < 500) return { kind: result.status === 409 ? 'changed' : 'unavailable' };
  if (result.kind !== 'data') return { kind: 'uncertain', replay: true };
  const scene = result.data;
  const node = scene.nodes.find(candidate => candidate.nodeCode === step.nodeCode);
  const target = scene.targets.find(row => row.targetCode === step.code && row.selected && row.selectionRevision === step.selectionRevision);
  if (scene.caseId !== locator.caseId || scene.caseVersion !== locator.version || scene.targetPersonId !== step.targetPersonId
    || scene.targetSelectionRevision !== step.selectionRevision || node?.status !== 'COMPLETED'
    || node.revision !== step.nodeRevision + 1 || target?.revision !== step.targetRevision + 1
    || (journal && typeof response !== 'string' && response.kind === 'PROGRESS'
      && !sameAllianceRecord(target.progress, response.progress))) return { kind: 'uncertain', replay: true };
  const receipt = { nodeRevision: node.revision, targetRevision: target.revision, targetId: target.id };
  const verified = await submitTargetStep(transport, context, locator, step, key, answer, signal, receipt);
  return verified.kind === 'uncertain' ? { ...verified, committed: receipt } : verified;
}
