import type { operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import { readAllianceActions } from '../action-feedback/reader';
import { canReadPhoneContracts, readPhoneContractVersions } from '../phone-contract/reader';
import type { PhoneContractContext } from '../phone-contract/reader';

export type FamilyReviewContext = PhoneContractContext & { familyReviewRead?: true };
export type ReviewPath = 'A5001' | 'A5002';

type NodeView = Extract<operations['getDigitalUseSceneNode']['responses'][200]['content']['application/json'], { caseId: string }>;
type Artifact = NodeView['artifacts'][number];
type TargetCode = NodeView['targets'][number]['targetCode'];
export type AllianceReviewTarget = { id: string; code: TargetCode; label: string; revision: number; selectionRevision: number };
export type ContractReviewTarget = { id: string; version: number; revision: number };

type RecordInfo = { id: string; revision: number; date: string };
type ReviewRecord = RecordInfo & (
  | { path: 'A5001'; selectionRevision: number; targets: { id: string; label: string; revision: number }[] }
  | { path: 'A5002'; contractId: string; version: number; contractRevision: number }
);
export type ReviewHistory =
  | { kind: 'unavailable' | 'stale' | 'safety' }
  | { kind: 'unreachable'; targets?: AllianceReviewTarget[]; contract?: ContractReviewTarget }
  | { kind: 'history'; records: ReviewRecord[]; targets?: AllianceReviewTarget[]; contract?: ContractReviewTarget;
      contentPending?: true; contentUnavailable?: true; historyOnly?: true };

const targetLabels: Record<TargetCode, string> = {
  SLEEP: '睡眠',
  EXERCISE: '运动',
  HOBBIES: '兴趣爱好',
  CHORES: '家务',
  FAMILY_GATHERING: '家庭聚会',
  OUTDOOR_ACTIVITY: '户外活动',
  EMOTION_REGULATION_1: '情绪调节技能 1',
  TIME_MANAGEMENT: '时间管理',
  FAMILY_RELATIONSHIP: '家庭关系',
  EMOTION_REGULATION_2: '情绪调节技能 2',
};

function record(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  return undefined;
}

function revision(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function id(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

function projectArtifact(
  artifact: Artifact, path: ReviewPath, context: FamilyReviewContext, caseId: string,
): ReviewRecord | undefined {
  // OpenAPI leaves artifact.data open. Project only the narrow v1 receipt fields.
  const payload = artifact.data;
  const subject = record(payload.subject);
  const author = record(payload.submittedBy);
  const stream = path === 'A5001' ? 'FAMILY_ALLIANCE_REVIEW' : 'PHONE_USE_CONTRACT_REVIEW';
  const artifactType = path === 'A5001' ? 'DIGITAL_USE_A5001_EFFECT_EVALUATION' : 'DIGITAL_USE_A5002_EFFECT_EVALUATION';
  if (artifact.type !== artifactType || artifact.sourceNodeCode !== path || artifact.schemaVersion !== 'v1'
    || payload.nodeCode !== path || payload.stream !== stream || payload.completion !== 'REVIEW_COMPLETE'
    || !subject || subject.caseId !== caseId || subject.familyId !== context.familyId || subject.scenePackageVersion !== 'v1'
    || author?.accountId !== context.accountId || author.personId !== context.personId
    || author.provenance !== 'AUTHENTICATED_ACTOR') return undefined;

  const receipt = { id: artifact.id, revision: artifact.revision, date: artifact.createdAt.slice(0, 10) };
  if (path === 'A5002') {
    const { contractId, contractVersion, contractRevision, contractStatus } = subject;
    if (!id(contractId) || !revision(contractVersion) || !revision(contractRevision) || contractStatus !== 'ACTIVE') return undefined;
    return { ...receipt, path, contractId, version: contractVersion, contractRevision };
  }

  const selection = record(subject.familyAllianceSubject);
  const selectionRevision = selection?.selectionRevision;
  if (!revision(selectionRevision) || !Array.isArray(subject.selectedTargets) || !subject.selectedTargets.length) return undefined;
  const targets: { id: string; label: string; revision: number }[] = [];
  for (const item of subject.selectedTargets as unknown[]) {
    const target = record(item);
    if (!target || !id(target.id) || !revision(target.revision) || target.selectionRevision !== selectionRevision
      || typeof target.targetCode !== 'string' || !Object.prototype.hasOwnProperty.call(targetLabels, target.targetCode)
      || targets.some(existing => existing.id === target.id)) return undefined;
    targets.push({ id: target.id, label: targetLabels[target.targetCode as TargetCode], revision: target.revision });
  }
  return { ...receipt, path, selectionRevision, targets };
}

async function readCurrentContract(
  transport: Transport, context: FamilyReviewContext, locator: CaseLocator, signal?: TransportSignal,
): Promise<ContractReviewTarget | undefined> {
  if (!canReadPhoneContracts(context, locator)) return undefined;
  const versions = await readPhoneContractVersions(transport, context, locator, signal);
  if (versions.kind !== 'available' || !versions.active) return undefined;
  const { id, version, revision } = versions.active;
  return { id, version, revision };
}

export async function readReviewHistory(
  transport: Transport,
  context: FamilyReviewContext,
  locator: CaseLocator,
  path: ReviewPath,
  signal?: TransportSignal,
): Promise<ReviewHistory> {
  if (context.readOnly && context.familyReviewRead !== true) return { kind: 'unavailable' };
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal);
  if (current.kind !== 'current' || current.caseId !== locator.caseId) return { kind: 'unavailable' };
  if (current.status === 'SAFETY_HOLD') return { kind: 'safety' };
  if (current.version !== locator.version) return { kind: 'stale' };
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    bearerToken: context.bearerToken,
    pathParams: { id: current.caseId, nodeCode: path },
    ...(signal ? { signal } : {}),
  });
  if (result.kind === 'http') {
    const { code } = result.error;
    if (code === 'SAFETY_HOLD_BLOCKED') return { kind: 'safety' };
    if (code === 'SCENE_NODE_UNREACHABLE') {
      if (path === 'A5002') {
        const contract = await readCurrentContract(transport, context, locator, signal);
        return { kind: 'unreachable', ...(contract ? { contract } : {}) };
      }
      const main = await readAllianceActions(transport, context, locator, signal);
      const targets = main.kind === 'available' ? main.actions.map(action => ({
        id: action.key, code: action.code, label: targetLabels[action.code], revision: action.revision,
        selectionRevision: action.selectionRevision,
      })) : [];
      return { kind: 'unreachable', ...(targets.length ? { targets } : {}) };
    }
    if (code === 'STALE_CASE_VERSION' || code === 'STALE_SCENE_PACKAGE') return { kind: 'stale' };
  }
  if (result.kind !== 'data' || result.status !== 200) return { kind: 'unavailable' };
  const scene = result.data;
  if (scene.caseId !== current.caseId || scene.node.nodeCode !== path || scene.node.sourceNodeCode !== path) return { kind: 'unavailable' };
  if (scene.caseVersion !== current.version) return { kind: 'stale' };
  const records: ReviewRecord[] = [];
  for (const artifact of scene.artifacts) {
    const receipt = projectArtifact(artifact, path, context, current.caseId);
    if (receipt) records.push(receipt);
  }
  records.sort((first, second) => second.revision - first.revision);
  const contentPending = scene.content.nodeCode === path
    && scene.content.missing.some(item => item.contentKind === 'PROFESSIONAL_APPROVED_CONTENT'
      || item.contentKind === 'APPROVED_CONTENT_VERSION');
  const contentUnavailable = scene.content.nodeCode === path && scene.content.availability === 'UNAVAILABLE'
    && scene.content.missing.length > 0 && !contentPending;
  const targets = path === 'A5001' ? scene.targets.filter(target => target.selected
    && target.selectionRevision === scene.targetSelectionRevision).map(target => ({
      id: target.id, code: target.targetCode, label: targetLabels[target.targetCode], revision: target.revision,
      selectionRevision: target.selectionRevision,
    })) : [];
  const contract = path === 'A5002' ? await readCurrentContract(transport, context, locator, signal) : undefined;
  const hasCurrent = targets.length > 0 || !!contract;
  return { kind: 'history', records, ...(targets.length ? { targets } : {}), ...(contract ? { contract } : {}),
    ...(contentPending ? { contentPending: true } : {}), ...(contentUnavailable ? { contentUnavailable: true } : {}),
    ...(records.length && !hasCurrent ? { historyOnly: true } : {}) };
}
