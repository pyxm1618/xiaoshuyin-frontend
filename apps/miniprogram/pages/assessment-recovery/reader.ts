import { factsRecoveryMatches, intakeRecoveryMatches, projectIntake, projectAssessmentPrompt, projectInitialFacts, projectSummaryPrompt } from '../assessment-response/prompt';
import type { AssessmentPrompt } from '../assessment-response/prompt';
import type { operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Scene = Extract<operations['getDigitalUseScene']['responses'][200]['content']['application/json'], { sceneCode: 'DIGITAL_USE'; nodes: unknown[] }>;
type NodeDetail = Extract<operations['getDigitalUseSceneNode']['responses'][200]['content']['application/json'], { caseId: string }>;
type SceneNode = Scene['nodes'][number];
type Recovery = NonNullable<Scene['recovery']>;
type Requirement = Recovery['missingRequirements'][number];

const familyLabels: Record<Requirement['evidenceFamily'], string> = {
  EMOTION: '情绪',
  FAMILY_RELATIONSHIP: '家庭关系',
  SLEEP: '睡眠',
  STUDY_OR_NECESSARY_AFFAIRS: '学习或必要事务',
  REAL_WORLD_ACTIVITY_DISPLACEMENT: '日常线下活动',
  OTHER_APPROVED: '其他评估资料',
};
const stateLabels: Record<Requirement['missingState'], string> = {
  NO_RECORD: '没有记录',
  UNKNOWN: '情况不清楚',
  NOT_COLLECTED: '尚未收集',
  DECLINED: '此前选择不提供',
  NOT_APPLICABLE: '标记为不适用',
};
const correctionLabels: Record<Recovery['correctionTargetNodeCode'], string> = {
  A1001: '数字设备使用情况',
  '01002': '情绪相关情况',
  '01003': '家庭关系相关情况',
};

export type RecoveryView = {
  kind: 'assessment-recovery';
  requirements: { evidenceCode: string; family: string; state: string }[];
  correctionLabel: string;
  canOpen: boolean;
  opening: 'ready' | 'unreachable' | 'retry' | 'available' | 'unavailable-content';
  body: string | null;
};

export type Assessment =
  | { kind: 'assessment'; body: string | null; prompt?: AssessmentPrompt; stopMessage?: string }
  | (RecoveryView & { correction?: string })
  | { kind: 'unknown' }
  | { kind: 'session-unavailable' };

const unknown = { kind: 'unknown' } as const;
const sessionUnavailable = { kind: 'session-unavailable' } as const;

export type AfterAdviceOffer = Extract<operations['getDigitalUseScene']['responses'][200]['content']['application/json'], {
  status: 'AVAILABLE'; a2001NodeRevision: number; a1000NodeRevision: number; allowedChoices: 'CONTINUE_DIGITAL_USE'[];
}> & { targetSelectionRevision: number };
export type AfterAdviceRead = { kind: 'available'; offer: AfterAdviceOffer }
  | { kind: 'unavailable' | 'uncertain' | 'session-unavailable' };
export type AfterAdviceCurrent = { kind: 'current'; caseId: string; version: number; status: string; phase: string }
  | { kind: 'unavailable' | 'uncertain' | 'session-unavailable' };

function afterAdviceReadFailure(result: { kind: string; status?: number }): { kind: 'unavailable' | 'uncertain' | 'session-unavailable' } {
  return { kind: result.kind === 'http' && result.status === 401 ? 'session-unavailable'
    : result.kind === 'http' && result.status !== undefined && result.status < 500 ? 'unavailable' : 'uncertain' };
}
export async function readAfterAdviceCurrent(transport: Transport, context: AuthorisedReadContext,
  caseId: string, signal: TransportSignal, expectedVersion?: number): Promise<AfterAdviceCurrent> {
  const denied = { kind: 'unavailable' } as const;
  if (context.readOnly || signal.cancelled) return denied;
  const options = { bearerToken: context.bearerToken, signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (signal.cancelled) return denied;
  if (me.kind !== 'data' || me.status !== 200) return afterAdviceReadFailure(me);
  if (me.data.account.status !== 'ACTIVE' || me.data.account.id !== context.accountId || me.data.person.id !== context.personId
    || me.data.person.profile?.ageBand !== 'ADULT' || me.data.person.profile.minorMode) return denied;
  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (signal.cancelled) return denied;
  if (family.kind !== 'data' || family.status !== 200) return afterAdviceReadFailure(family);
  if (family.data.id !== context.familyId) return denied;
  const list = await transport.request('/api/v1/cases', 'get', options);
  if (signal.cancelled) return denied;
  if (list.kind !== 'data' || list.status !== 200) return afterAdviceReadFailure(list);
  const matches = list.data.items.filter(record => record.primary);
  const record = matches.length === 1 ? matches[0] : undefined;
  if (!record || record.id !== caseId || record.status !== 'OPEN' || (expectedVersion !== undefined && record.version !== expectedVersion)) return denied;
  const detail = await transport.request('/api/v1/cases/{id}', 'get', { ...options, pathParams: { id: caseId } });
  if (signal.cancelled) return denied;
  if (detail.kind !== 'data' || detail.status !== 200) return afterAdviceReadFailure(detail);
  if (detail.data.id !== caseId || !detail.data.primary || detail.data.status !== record.status || detail.data.phase !== record.phase
    || detail.data.version !== record.version) return denied;
  return { kind: 'current', caseId, version: record.version, status: record.status, phase: record.phase };
}

export function sameAfterAdviceOffer(a: AfterAdviceOffer, b: AfterAdviceOffer): boolean {
  return a.caseId === b.caseId && a.caseVersion === b.caseVersion && a.targetPersonId === b.targetPersonId
    && a.scenePackageVersion === b.scenePackageVersion && a.targetSelectionRevision === b.targetSelectionRevision
    && a.a2001NodeRevision === b.a2001NodeRevision && a.a1000NodeRevision === b.a1000NodeRevision;
}

export async function readAfterAdviceOffer(transport: Transport, context: AuthorisedReadContext,
  current: CaseLocator & { status: string; phase: string }, signal: TransportSignal): Promise<AfterAdviceRead> {
  const unavailable = { kind: 'unavailable' } as const;
  if (context.readOnly || signal.cancelled || current.status !== 'OPEN' || current.phase !== 'ASSESSMENT') return unavailable;
  const options = { bearerToken: context.bearerToken, signal, pathParams: { id: current.caseId } };
  const ordinary = await transport.request('/api/v1/cases/{id}/scene', 'get', options);
  if (signal.cancelled) return unavailable;
  if (ordinary.kind !== 'data' || ordinary.status !== 200) return afterAdviceReadFailure(ordinary);
  const scene = ordinary.data;
  if (scene.caseId !== current.caseId || scene.caseVersion !== current.version || scene.scenePackageVersion !== 'v1'
    || scene.activeNodes.length !== 0 || scene.recovery) return unavailable;
  const choices = scene.nodes.filter(node => node.nodeCode === 'A2001');
  const advices = scene.nodes.filter(node => node.nodeCode === 'A1000');
  const choice = choices[0], advice = advices[0];
  if (choices.length !== 1 || advices.length !== 1 || !choice || !advice || choice.status !== 'COMPLETED' || advice.status !== 'COMPLETED'
    || choice.sourceNodeCode !== 'A2001' || advice.sourceNodeCode !== 'A1000') return unavailable;
  const result = await transport.request('/api/v1/cases/{id}/scene', 'get', { ...options, query: { view: 'A2001_AFTER_ADVICE' } });
  if (signal.cancelled) return unavailable;
  if (result.kind !== 'data' || result.status !== 200) return afterAdviceReadFailure(result);
  const candidate = result.data;
  if (candidate.status !== 'AVAILABLE' || !('a2001NodeRevision' in candidate) || !('a1000NodeRevision' in candidate)
    || !('allowedChoices' in candidate) || !Array.isArray(candidate.allowedChoices)
    || candidate.caseId !== current.caseId || candidate.caseVersion !== current.version
    || candidate.scenePackageVersion !== 'v1' || candidate.targetPersonId !== scene.targetPersonId
    || candidate.a2001NodeRevision !== choice.revision || candidate.a1000NodeRevision !== advice.revision
    || ![candidate.a2001NodeRevision, candidate.a1000NodeRevision].every(n => Number.isInteger(n) && n >= 0 && n <= 2147483647)
    || candidate.allowedChoices.length !== 1 || candidate.allowedChoices[0] !== 'CONTINUE_DIGITAL_USE') return unavailable;
  return { kind: 'available', offer: { ...candidate, targetSelectionRevision: scene.targetSelectionRevision } };
}

const otherContentReason = 'USER_WANTS_OTHER_CONTENT';

export function otherContentReturnMatches(
  scene: Pick<Scene, 'routeReasonCode' | 'recovery' | 'activeNodes'>,
  node: SceneNode,
): boolean {
  return node.nodeCode === 'A2002' && node.sourceNodeCode === 'A2002' && node.status === 'COMPLETED'
    && node.branchReasonCodes.length > 0
    && node.branchReasonCodes.every(code => code === otherContentReason)
    && scene.routeReasonCode === otherContentReason
    && !scene.recovery
    && scene.activeNodes.length === 0;
}

function otherContentRecorded(scene: Scene): boolean {
  const nodes = scene.nodes.filter(node => node.nodeCode === 'A2002');
  const [node] = nodes;
  return nodes.length === 1 && node ? otherContentReturnMatches(scene, node) : false;
}

function isReachable(scene: Pick<Scene, 'reachableNodes'>, selected: SceneNode): boolean {
  return scene.reachableNodes.some(node =>
    node.nodeCode === selected.nodeCode && node.sourceNodeCode === selected.sourceNodeCode);
}

function recoverySnapshot(recovery: Recovery | null) {
  return recovery && [
    recovery.reasonCode, recovery.correctionTargetNodeCode,
    recovery.missingRequirements.map(item =>
      [item.evidenceCode, item.evidenceFamily, item.missingState, item.nodeCode, item.reasonCode]),
  ];
}

function isActiveNode(nodes: SceneNode[], selected: SceneNode): boolean {
  return nodes.some(node => node.nodeCode === selected.nodeCode && node.sourceNodeCode === selected.sourceNodeCode
    && node.revision === selected.revision && node.status === selected.status);
}

function approvedNodeBody(content: NodeDetail['content'], nodeCode: string, active: boolean): string | null {
  if (nodeCode === 'A1000') {
    const source = content.provenance;
    const body = content.body;
    if (!active || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PROFESSIONAL_PUBLISHED'
      || typeof body !== 'string' || !body.trim() || content.question !== null
      || content.missing.length !== 0 || !content.contentVersion.trim() || !source
      || source.contentVersion !== content.contentVersion
      || source.authorityDocument !== 'Docs/V1产品需求.md'
      || source.authorityDocumentVersion !== 'v3.9'
      || source.sourceBlob !== '41a04a12db3d3a6ce59141e136de968f8a4944ee'
      || source.sectionHeading !== '使用手机的建议') return null;
    return body;
  }
  return content.availability === 'AVAILABLE' && content.authorityKind === 'PRODUCT_FROZEN'
    && content.provenance?.contentVersion === content.contentVersion && content.missing.length === 0
    ? content.body
    : null;
}

export async function readAssessmentScene(
  transport: Transport,
  context: AuthorisedReadContext,
  current: CaseLocator & { phase?: string },
  signal?: TransportSignal,
  correction?: string,
  previousRelationship = false,
): Promise<Assessment> {
  const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
  const sceneResult = await transport.request('/api/v1/cases/{id}/scene', 'get', {
    ...options, pathParams: { id: current.caseId },
  });
  if (sceneResult.kind === 'http' && sceneResult.status === 401) return sessionUnavailable;
  if (sceneResult.kind !== 'data' || sceneResult.status !== 200) return unknown;
  const scene = sceneResult.data;
  if (scene.caseId !== current.caseId || scene.caseVersion !== current.version) return unknown;

  const recovery = scene.recovery;
  const recoveryBasis = JSON.stringify(recoverySnapshot(recovery));
  const candidates = previousRelationship ? scene.nodes.filter(item => item.nodeCode === '01003') : [];
  const previousUnavailable = { kind:'assessment', body:null, stopMessage:'当前没有可以重新作答的家庭关系原题。可返回原案核对进展。' } as const;
  if (previousRelationship) {
    const row = candidates[0], reachable = scene.reachableNodes.filter(item => item.nodeCode === '01003');
    // A prior answer of unknown/declined may now be the real active missing requirement.
    // Re-enter the existing recovery flow; never re-label that node as historical or bypass its separate open.
    if (!context.readOnly && !signal?.cancelled && !correction && candidates.length === 1 && row?.sourceNodeCode === '01003'
      && row.status === 'IN_PROGRESS' && row.branchReasonCodes.includes('INTEGRATED_TRIAGE_INSUFFICIENT')
      && row.outputRefs.some(item=>item.type==='ASSERTION') && reachable.length===1 && reachable[0]?.sourceNodeCode==='01003'
      && recovery?.correctionTargetNodeCode==='01003' && intakeRecoveryMatches(recovery)) {
      previousRelationship=false;
    } else if (context.readOnly || signal?.cancelled || correction || !['ASSESSMENT','PROBLEM_FORMULATION','GOALS'].includes(current.phase ?? '')
      || scene.scenePackageVersion !== 'v1' || candidates.length !== 1 || row?.sourceNodeCode !== '01003'
      || !['COMPLETED','BLOCKED'].includes(row.status) || !row.outputRefs.some(item => item.type === 'ASSERTION')
      || reachable.length !== 1 || reachable[0]?.sourceNodeCode !== '01003' || scene.activeNodes.some(item => item.nodeCode === '01003')) return previousUnavailable;
  }
  const selected = previousRelationship ? candidates[0] : recovery
    ? scene.nodes.find(node => node.nodeCode === recovery.correctionTargetNodeCode)
    : scene.currentNode;
  let recoveryView: (RecoveryView & { correction?: string }) | undefined;

  if (!previousRelationship && recovery) {
    if (!recovery.missingRequirements.length) return unknown;
    const facts = recovery.correctionTargetNodeCode === 'A1001';
    const reachable = selected && isReachable(scene, selected) && (!facts || (
      selected.status === 'COMPLETED' && selected.sourceNodeCode === 'A1001' && factsRecoveryMatches(scene)
      && !context.readOnly && !signal?.cancelled && current.phase === 'ASSESSMENT'));
    const latestCorrection = reachable && JSON.stringify([
      ...(facts ? [context.accountId, context.personId, context.familyId, current.caseId, current.version] : []),
      scene.targetPersonId, scene.targetSelectionRevision, scene.scenePackageVersion, recoveryBasis,
      selected.nodeCode, selected.sourceNodeCode, selected.status, selected.revision,
    ]);
    recoveryView = {
      kind: 'assessment-recovery',
      requirements: recovery.missingRequirements.map(item => ({
        evidenceCode: item.evidenceCode, family: familyLabels[item.evidenceFamily], state: stateLabels[item.missingState],
      })),
      correctionLabel: correctionLabels[recovery.correctionTargetNodeCode],
      canOpen: Boolean(latestCorrection),
      opening: latestCorrection ? 'ready' : 'unreachable',
      body: null,
      ...(latestCorrection ? { correction: latestCorrection } : {}),
    };
    if (!correction || correction !== latestCorrection) return recoveryView;
  } else if (!previousRelationship && (correction || !selected || !['AVAILABLE', 'IN_PROGRESS'].includes(selected.status)
    || !isReachable(scene, selected))) {
    return !correction && otherContentRecorded(scene)
      ? { kind: 'assessment', body: null, stopMessage: '已记录你的选择，可以返回首页。' }
      : unknown;
  }

  if (!selected) return unknown;
  const detail = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    ...options, pathParams: { id: current.caseId, nodeCode: selected.nodeCode },
  });
  if (detail.kind === 'http' && detail.status === 401) return sessionUnavailable;
  if (recoveryView && (detail.kind === 'network' || detail.kind === 'timeout'
    || (detail.kind === 'http' && detail.status >= 500))) return { ...recoveryView, opening: 'retry' };
  if (detail.kind === 'http' && detail.status === 503 && (selected.nodeCode === '01002' || selected.nodeCode === '01003')) {
    return { kind: 'assessment', body: null, stopMessage: '当前暂无可展示的评估题。' };
  }
  if (detail.kind !== 'data' || detail.status !== 200) return unknown;
  const { node, content } = detail.data;
  if (detail.data.caseId !== current.caseId || detail.data.caseVersion !== current.version
    || detail.data.targetPersonId !== scene.targetPersonId
    || detail.data.targetSelectionRevision !== scene.targetSelectionRevision
    || detail.data.sceneCode !== scene.sceneCode || detail.data.scenePackageVersion !== scene.scenePackageVersion
    || JSON.stringify(recoverySnapshot(detail.data.recovery)) !== recoveryBasis
    || node.nodeCode !== selected.nodeCode || node.sourceNodeCode !== selected.sourceNodeCode
    || node.revision !== selected.revision || node.status !== selected.status || content.nodeCode !== node.nodeCode
    || !isReachable(detail.data, selected)) return unknown;

  if (node.nodeCode === '01002' || node.nodeCode === '01003') {
    const viewer = JSON.stringify([context.accountId, context.personId, context.familyId]);
    const matches = (item: SceneNode) => item.nodeCode === node.nodeCode && item.sourceNodeCode === node.sourceNodeCode
      && item.revision === node.revision && item.status === node.status;
    const phaseAllowed = current.phase === 'ASSESSMENT' || (recoveryView || previousRelationship)
      && (current.phase === 'PROBLEM_FORMULATION' || current.phase === 'GOALS');
    const admitted = phaseAllowed && scene.nodes.some(matches)
      && (previousRelationship || recoveryView || scene.activeNodes.some(matches));
    const prompt = admitted && !context.readOnly && !signal?.cancelled && projectIntake(detail.data, viewer, correction, previousRelationship);
    if (prompt) return { kind: 'assessment', body: null, prompt };
    if (previousRelationship) return previousUnavailable;
    if (content.availability === 'AVAILABLE' && content.authorityKind !== 'PRODUCT_FROZEN') return recoveryView
      ? { ...recoveryView, opening: 'unavailable-content' }
      : { kind: 'assessment', body: null, stopMessage: '当前暂无可展示的评估题。' };
  }
  const activeAdvice = node.nodeCode === 'A1000' && node.sourceNodeCode === 'A1000'
    && ['AVAILABLE', 'IN_PROGRESS'].includes(node.status)
    && isActiveNode(scene.activeNodes, node) && isActiveNode(detail.data.activeNodes, node);
  const body = approvedNodeBody(content, node.nodeCode, activeAdvice);
  const correctionPrompt = recoveryView && selected.nodeCode === 'A1001' && !signal?.cancelled ? projectInitialFacts(detail.data, correction) : undefined;
  if (correctionPrompt) return { kind: 'assessment', body, prompt: correctionPrompt };
  let prompt = recoveryView ? undefined : projectAssessmentPrompt(detail.data);
  if (!recoveryView && selected.nodeCode === 'A2010') {
    const summaryPrompt = projectSummaryPrompt(detail.data, scene);
    if (summaryPrompt) {
      const formulation = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
        ...options, pathParams: { id: current.caseId },
      });
      if (formulation.kind === 'http' && formulation.status === 401) return sessionUnavailable;
      if (formulation.kind === 'data' && formulation.data.caseVersion === current.version
        && formulation.data.current?.caseId === current.caseId && formulation.data.current.status === 'CONFIRMED'
        && formulation.data.current.reviewState === 'CURRENT') prompt = summaryPrompt;
    }
  }
  const noProfessionalContent = content.availability === 'UNAVAILABLE'
    && content.missing.some(item => item.contentKind === 'PROFESSIONAL_APPROVED_CONTENT');
  const stopMessage = noProfessionalContent && selected.nodeCode === '01000' ? '当前没有已批准并可用的补充测评内容。'
    : noProfessionalContent && (selected.nodeCode === '01002' || selected.nodeCode === '01003') ? '当前暂无可展示的评估题。'
      : selected.nodeCode === 'A1000' && !body ? '当前没有可展示的手机使用建议。'
        : undefined;
  return recoveryView
    ? { ...recoveryView, opening: body ? 'available' : 'unavailable-content', body }
    : { kind: 'assessment', body: prompt?.kind === 'interview' ? null : body, ...(prompt ? { prompt } : {}),
      ...(stopMessage ? { stopMessage } : {}) };
}
