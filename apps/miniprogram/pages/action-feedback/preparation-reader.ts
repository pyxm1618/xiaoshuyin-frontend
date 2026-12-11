import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createJourney } from '../family-entry/journey';
import type { Answers } from './preparation-content';

export type PreparationNode = 'A3000' | 'A3001';
type PreparationDetail = {
  kind: 'step'; node: PreparationNode; revision: number; targetPersonId: string; body: string;
  completed: boolean; maySubmit: boolean; artifactIds: string[];
  latestOwn: { revision: number; createdAt: string } | null;
};
export type Preparation = PreparationDetail | { kind: 'unavailable' | 'uncertain' };
type PreparationResponse = { kind: 'SELF_ASSESSMENT'; answers: Answers }
  | { kind: 'COMMUNICATION_PREP'; action: 'ACKNOWLEDGED' };
export type PreparationIntent = {
  node: PreparationNode; revision: number; targetPersonId: string; key: string; response: PreparationResponse;
};
type KnownCommit = { revision: number; artifact?: string };
type Outcome = { kind: 'recorded'; step: PreparationDetail } | { kind: 'blocked' | 'changed' }
  | { kind: 'uncertain'; commit?: KnownCommit };

// The public artifact omits its owner. Associate only the node output of this
// trusted session's successful POST, and read all displayed metadata afresh.
const selfAssessmentReceipts = new WeakMap<AuthorisedReadContext, { scope: string; id: string }>();

function receiptScope(context: AuthorisedReadContext, locator: CaseLocator): string {
  return JSON.stringify([context.accountId, context.personId, context.familyId, locator.caseId]);
}

function displayTime(value: string): string {
  const time = new Date(value);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())} ${pad(time.getHours())}:${pad(time.getMinutes())}`;
}

export async function readPreparation(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, nodeCode: PreparationNode, signal?: TransportSignal,
): Promise<Preparation> {
  const current = await createJourney(transport).openAuthorisedCurrent(context, locator, signal);
  if (current.kind !== 'current' || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId, nodeCode }, ...(signal ? { signal } : {}),
  });
  if (result.kind !== 'data') return { kind: result.kind === 'http' && result.status < 500 ? 'unavailable' : 'uncertain' };
  const { node, content, recovery, reachableNodes, targetPersonId, artifacts } = result.data;
  if (result.data.caseId !== locator.caseId || result.data.caseVersion !== locator.version || node.nodeCode !== nodeCode
    || content.nodeCode !== nodeCode || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || content.missing.length > 0 || !content.provenance || !content.body) return { kind: 'unavailable' };
  const reachable = reachableNodes.some(item => item.nodeCode === nodeCode && item.sourceNodeCode === node.sourceNodeCode);
  const completed = node.status === 'COMPLETED';
  const assessments = artifacts.filter(artifact => artifact.sourceNodeCode === nodeCode
    && artifact.type === 'FAMILY_ALLIANCE_SELF_ASSESSMENT');
  const recorded = selfAssessmentReceipts.get(context);
  const latestOwn = recorded?.scope === receiptScope(context, locator)
    ? assessments.find(artifact => artifact.id === recorded.id) : undefined;
  return { kind: 'step', node: nodeCode, revision: node.revision, targetPersonId, body: content.body, completed,
    maySubmit: !context.readOnly && current.status === 'OPEN' && recovery === null && reachable
      && (node.status === 'AVAILABLE' || node.status === 'IN_PROGRESS' || (nodeCode === 'A3000' && completed)),
    artifactIds: assessments.map(artifact => artifact.id),
    latestOwn: latestOwn ? { revision: latestOwn.revision, createdAt: displayTime(latestOwn.createdAt) } : null,
  };
}

export async function savePreparation(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, intent: PreparationIntent,
  signal?: TransportSignal, committed?: KnownCommit,
): Promise<Outcome> {
  const step = await readPreparation(transport, context, locator, intent.node, signal);
  if (step.kind !== 'step') return { kind: step.kind === 'uncertain' ? 'uncertain' : 'blocked' };
  if (step.targetPersonId !== intent.targetPersonId) return { kind: 'changed' };
  if (committed) {
    return step.completed && step.revision === committed.revision
      && (!committed.artifact || step.artifactIds.includes(committed.artifact))
      ? { kind: 'recorded', step } : { kind: 'uncertain', commit: committed };
  }
  if (step.revision !== intent.revision || !step.maySubmit) return { kind: 'changed' };
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId, nodeCode: intent.node }, ...(signal ? { signal } : {}),
    header: { 'Idempotency-Key': intent.key },
    body: { expectedCaseVersion: locator.version, expectedNodeRevision: intent.revision,
      expectedScenePackageVersion: 'v1', targetPersonId: intent.targetPersonId, response: intent.response },
  });
  if (result.kind === 'http' && result.status < 500) return { kind: result.status === 409 ? 'changed' : 'blocked' };
  if (result.kind !== 'data') return { kind: 'uncertain' };
  const scene = result.data;
  const node = scene.nodes.find(candidate => candidate.nodeCode === intent.node);
  if (scene.caseId !== locator.caseId || scene.caseVersion !== locator.version || scene.targetPersonId !== intent.targetPersonId
    || node?.status !== 'COMPLETED' || node.revision !== step.revision + 1) return { kind: 'uncertain' };
  const newArtifact = scene.artifacts.find(artifact => artifact.sourceNodeCode === intent.node
    && artifact.type === 'FAMILY_ALLIANCE_SELF_ASSESSMENT' && !step.artifactIds.includes(artifact.id)
    && node.outputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === artifact.id));
  if (intent.node === 'A3000' && !newArtifact) return { kind: 'uncertain' };
  if (newArtifact && !signal?.cancelled) {
    selfAssessmentReceipts.set(context, { scope: receiptScope(context, locator), id: newArtifact.id });
  }
  const commit = { revision: node.revision, ...(newArtifact ? { artifact: newArtifact.id } : {}) };
  const verified = await savePreparation(transport, context, locator, intent, signal, commit);
  return verified.kind === 'uncertain' ? { ...verified, commit } : verified;
}
