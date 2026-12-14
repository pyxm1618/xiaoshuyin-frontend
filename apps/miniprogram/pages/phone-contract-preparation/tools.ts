import type { paths } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import { canReadPhoneContracts, readPhoneContractSnapshot } from '../phone-contract/reader';
import type { PhoneContractContext, Version } from '../phone-contract/reader';

type SceneNode = Extract<paths['/api/v1/cases/{id}/scene/nodes/{nodeCode}']['get']['responses'][200]['content']['application/json'], { caseId: string }>;

export const preparationTools = [
  { code: 'A4005', choice: 'DURATION', label: '使用时长' },
  { code: 'A4006', choice: 'SUPERVISION', label: '监督措施与记录' },
  { code: 'A4007', choice: 'INCENTIVE', label: '激励计划' },
  { code: 'A4008', choice: 'BREACH', label: '未做到时的责任' },
  { code: 'A4009', choice: 'SELF_REGULATION', label: '家长自我调节' },
] as const;
type ToolCode = typeof preparationTools[number]['code'];
export type PreparationNode = 'A4002' | 'A4004' | ToolCode;
export function isToolCode(code: unknown): code is ToolCode {
  return preparationTools.some(tool => tool.code === code);
}

export type ToolView =
  | { kind: 'unavailable' | 'loading' }
  | { kind: 'ready' | 'read-only'; code: PreparationNode; nodeRevision: number; targetPersonId: string;
      scenePackageVersion: SceneNode['scenePackageVersion']; title: string; saved: boolean; reachable?: true;
      guidance: string | null; savedNotes: { id: string; text: string }[] };

function termText(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  if ('state' in value && value.state === 'VALUE' && 'value' in value && typeof value.value === 'string') return value.value;
  if ('state' in value && value.state === 'PENDING') return '待商量';
  if ('state' in value && value.state === 'NOT_APPLICABLE' && 'reason' in value && typeof value.reason === 'string') {
    return '不适用：' + value.reason;
  }
  return '';
}

function lineList(value: unknown): string {
  return Array.isArray(value) && value.every(item => typeof item === 'string') ? value.join('\n') : '';
}

function savedNotes(detail: SceneNode, code: PreparationNode, author: string): { id: string; text: string }[] {
  return detail.artifacts.flatMap(artifact => {
    if (artifact.sourceNodeCode !== code || artifact.schemaVersion !== 'v1'
      || artifact.data.provenance !== 'AUTHENTICATED_ACTOR_INPUT' || artifact.data.actorPersonId !== author
      || !detail.node.outputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === artifact.id)) return [];
    const { data, type } = artifact;
    let text = '';
    if (code === 'A4004' && type === 'PHONE_USE_CONTRACT_TOOL_SELECTION') {
      text = preparationTools.find(tool => tool.choice === data.tool)?.label ?? '';
    } else if (code === 'A4005' && type === 'PHONE_USE_DURATION_COMPONENT') {
      const attribution = data.reportedPerspective === 'PARENT_INPUT' ? '家长初步想法'
        : data.reportedPerspective === 'PARENT_REPORT_OF_CHILD_VIEW' ? '家长转述孩子意见'
          : data.reportedPerspective === 'JOINT_DISCUSSION_REPORTED_BY_PARENT' ? '家长记录共同讨论' : '';
      const value = termText(data.duration);
      if (attribution && value) text = attribution + '：' + value;
    } else if (code === 'A4006' && type === 'PHONE_USE_SUPERVISION_COMPONENT') {
      text = lineList(data.measures);
    } else if (code === 'A4006' && type === 'PHONE_USE_SUPERVISION_LOG' && typeof data.note === 'string') {
      text = data.note;
    } else if (code === 'A4007' && type === 'PHONE_USE_INCENTIVE_COMPONENT') {
      text = termText(data.incentive);
    } else if (code === 'A4008' && type === 'PHONE_USE_BREACH_COMPONENT') {
      text = termText(data.responsibility);
    } else if (code === 'A4009' && type === 'PARENT_SELF_REGULATION_CHECKLIST') {
      const commitments = lineList(data.commitments);
      const methods = lineList(data.methods);
      if (commitments && methods) text = '承诺：' + commitments + '\n方法：' + methods;
    }
    return text.trim() ? [{ id: artifact.id, text }] : [];
  });
}

function scopeMatches(current: Awaited<ReturnType<ReturnType<typeof createJourney>['readAuthorisedCurrent']>>, locator: CaseLocator) {
  return current.kind === 'current' && current.caseId === locator.caseId && current.version === locator.version && current.status === 'OPEN';
}

export async function readPreparationTool(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator, code: PreparationNode, signal: TransportSignal,
): Promise<ToolView> {
  if (!canReadPhoneContracts(context, locator) || !scopeMatches(await createJourney(transport).readAuthorisedCurrent(context, signal), locator)) {
    return { kind: 'unavailable' };
  }
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, nodeCode: code },
  });
  if (result.kind !== 'data' || result.status !== 200 || result.data.caseId !== locator.caseId
    || result.data.caseVersion !== locator.version || result.data.node.nodeCode !== code
    || result.data.node.sourceNodeCode !== code) return { kind: 'unavailable' };
  const { targetPersonId, scenePackageVersion, node, reachableNodes } = result.data;
  const canReenter = code !== 'A4002' && reachableNodes.some(row => row.nodeCode === code
    && row.sourceNodeCode === code && row.entryModes.includes('USER_INITIATED') && row.helpOrReentryRefs.length > 0);
  const writable = !context.readOnly && (
    node.status === 'AVAILABLE' || node.status === 'IN_PROGRESS' || node.status === 'COMPLETED' && canReenter);
  const title = code === 'A4002' ? '约定模板' : code === 'A4004' ? '选择约定准备工具'
    : preparationTools.find(tool => tool.code === code)?.label ?? '';
  const { content } = result.data;
  const guidance = content.nodeCode === code && content.authorityKind === 'PRODUCT_FROZEN'
    && content.availability === 'AVAILABLE' && content.provenance?.contentVersion === content.contentVersion
    && !content.missing.length && content.body?.trim() ? content.body : null;
  return { kind: writable ? 'ready' : 'read-only', code, targetPersonId, scenePackageVersion,
    nodeRevision: node.revision, ...(reachableNodes.some(row => row.nodeCode === code && row.sourceNodeCode === code)
      && (node.status === 'AVAILABLE' || node.status === 'IN_PROGRESS' || canReenter) ? { reachable: true as const } : {}), title, saved: node.status === 'COMPLETED', guidance,
    savedNotes: savedNotes(result.data, code, context.personId) };
}

export function toolResponse(code: PreparationNode, choice: string, value: string, second: string): Record<string, unknown> | undefined {
  const text = value.trim();
  const extra = second.trim();
  if (code === 'A4004') return preparationTools.some(tool => tool.choice === choice) ? { tool: choice } : undefined;
  if (!text) return undefined;
  const term = { state: 'VALUE', value: text };
  const sourceRefs: never[] = [];
  switch (code) {
    case 'A4005':
      if (!['PARENT_INPUT', 'PARENT_REPORT_OF_CHILD_VIEW', 'JOINT_DISCUSSION_REPORTED_BY_PARENT'].includes(choice)) return undefined;
      return text.length <= 8000 ? { duration: term, sourceRefs, reportedPerspective: choice } : undefined;
    case 'A4006':
      if (choice === 'LOG') return text.length <= 4000 ? { action: 'LOG', note: text, sourceRefs } : undefined;
      return choice === 'CONFIGURE' && text.length <= 2000 ? { action: 'CONFIGURE', measures: [text], sourceRefs } : undefined;
    case 'A4007': return text.length <= 8000 ? { incentive: term, sourceRefs } : undefined;
    case 'A4008': return text.length <= 8000 ? { responsibility: term, sourceRefs } : undefined;
    case 'A4009': return extra && text.length <= 2000 && extra.length <= 2000
      ? { commitments: [text], methods: [extra], sourceRefs } : undefined;
    default: return undefined;
  }
}

export async function submitPreparationTool(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  snapshot: Extract<ToolView, { kind: 'ready' | 'read-only' }>, response: Record<string, unknown>,
  makeKey: () => Promise<string | undefined>, signal: TransportSignal,
): Promise<'saved' | 'changed' | 'unconfirmed' | 'not-submitted'> {
  const current = await readPreparationTool(transport, context, locator, snapshot.code, signal);
  if (current.kind !== 'ready' || current.targetPersonId !== snapshot.targetPersonId
    || current.nodeRevision !== snapshot.nodeRevision || current.scenePackageVersion !== snapshot.scenePackageVersion) return 'changed';
  const key = await makeKey();
  if (!key || signal.cancelled) return 'not-submitted';
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    bearerToken: context.bearerToken, signal,
    pathParams: { id: locator.caseId, nodeCode: current.code }, header: { 'Idempotency-Key': key },
    body: { targetPersonId: current.targetPersonId, expectedCaseVersion: locator.version,
      expectedNodeRevision: current.nodeRevision, expectedScenePackageVersion: current.scenePackageVersion, response },
  });
  if (result.kind !== 'data' || result.status !== 200 || result.data.caseId !== locator.caseId
    || result.data.targetPersonId !== current.targetPersonId) {
    return result.kind === 'http' && [401, 403, 404, 409, 422].includes(result.status) ? 'changed' : 'unconfirmed';
  }
  const next = await readPreparationTool(transport, context, locator, current.code, signal);
  return (next.kind === 'ready' || next.kind === 'read-only') && next.targetPersonId === current.targetPersonId
    && next.nodeRevision > current.nodeRevision && next.saved ? 'saved' : 'unconfirmed';
}

export async function readContractSupervision(
  transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  version: Pick<Version, 'id' | 'version' | 'revision'>, signal: TransportSignal,
): Promise<ToolView> {
  const snapshot = await readPhoneContractSnapshot(transport, context, locator, signal);
  const contract = snapshot.activeContract;
  if (!contract || contract.id !== version.id || contract.version !== version.version || contract.draftRevision !== version.revision
    || snapshot.view.kind !== 'available' || !snapshot.view.active || signal.cancelled) {
    return { kind: 'unavailable' };
  }
  const tool = await readPreparationTool(transport, context, locator, 'A4006', signal);
  return (tool.kind === 'ready' || tool.kind === 'read-only') && tool.reachable
    && tool.targetPersonId === contract.childPartyPersonId ? tool : { kind: 'unavailable' };
}
