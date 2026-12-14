import type { operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Detail = Extract<operations['getDigitalUseSceneNode']['responses'][200]['content']['application/json'], { caseId: string }>;
type Catalog = NonNullable<Detail['targetCatalog']>;
type CatalogView = {
  kind: 'catalog'; editable: boolean; mandatoryCount: number; missingEvidence: boolean; minimum: number; maximum: number; question: string; targets: Catalog['targets'];
  targetPersonId: string; nodeRevision: number; selectionRevision: number;
};
export type TargetSelection = CatalogView | { kind: 'unavailable' | 'failed' };
export type SelectionIntent = Pick<CatalogView, 'targetPersonId' | 'nodeRevision' | 'selectionRevision'>
  & { caseVersion: number; key: string; selected: string[] };
type SaveResult = { kind: 'verified' | 'current'; view: CatalogView } | { kind: 'blocked' | 'changed' } | { kind: 'uncertain'; submittedRevision?: number };

export function sameTargets(first: string[], second: string[]): boolean {
  return first.length === second.length && new Set(first).size === first.length
    && new Set(second).size === second.length && first.every(code => second.includes(code));
}

export async function readTargetSelection(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, signal?: TransportSignal,
): Promise<TargetSelection> {
  const current = await createJourney(transport).openAuthorisedCurrent(context, locator, signal);
  if (current.kind !== 'current' || current.status === 'SAFETY_HOLD') return { kind: 'unavailable' };
  const reply = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId, nodeCode: 'A3002' }, ...(signal ? { signal } : {}),
  });
  if (reply.kind !== 'data') return { kind: reply.kind === 'http' && reply.status < 500 ? 'unavailable' : 'failed' };
  const result = reply.data;
  const catalog = result.targetCatalog;
  const node = result.node;
  const question = result.content.question;
  if (!catalog || result.caseId !== locator.caseId || result.caseVersion !== locator.version || node.nodeCode !== 'A3002'
    || result.content.nodeCode !== node.nodeCode || catalog.sceneCode !== result.sceneCode
    || catalog.scenePackageVersion !== result.scenePackageVersion || catalog.selectionRevision !== result.targetSelectionRevision
    || result.content.availability !== 'AVAILABLE' || result.content.authorityKind !== 'PRODUCT_FROZEN'
    || !question || question.selection !== 'MULTI' || question.submissionKind !== 'TARGET_SELECTION'
    || question.minSelections > question.maxSelections
    || !sameTargets(question.options.map(option => option.value), catalog.targets.map(target => target.code))) return { kind: 'unavailable' };
  const selected = catalog.targets.filter(target => target.selected).map(target => target.code);
  const currentRows = result.targets.filter(target => target.selected && target.selectionRevision === catalog.selectionRevision);
  if (!sameTargets(selected, currentRows.map(target => target.targetCode))
    || currentRows.some(row => catalog.targets.find(target => target.code === row.targetCode)?.targetRevision !== row.revision)) {
    return { kind: 'unavailable' };
  }
  const reachable = result.reachableNodes.find(candidate => candidate.nodeCode === node.nodeCode
    && candidate.sourceNodeCode === node.sourceNodeCode);
  const missingEvidence = result.recovery !== null || catalog.mandatoryStatus === 'UNAVAILABLE' || catalog.missing.length > 0;
  return { kind: 'catalog', targets: catalog.targets, missingEvidence,
    editable: !context.readOnly && current.status === 'OPEN' && !missingEvidence
      && catalog.targets.every(target => target.mandatory !== null)
      && !!reachable && (node.status === 'AVAILABLE' || node.status === 'IN_PROGRESS'
        || (node.status === 'COMPLETED' && reachable.entryModes.includes('USER_INITIATED'))),
    mandatoryCount: catalog.targets.filter(target => target.mandatory).length,
    minimum: question.minSelections, maximum: question.maxSelections, question: question.text,
    targetPersonId: result.targetPersonId, nodeRevision: node.revision, selectionRevision: catalog.selectionRevision,
  };
}

export async function saveTargetSelection(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, intent: SelectionIntent,
  signal?: TransportSignal, submittedRevision?: number,
): Promise<SaveResult> {
  const latest = await readTargetSelection(transport, context, locator, signal);
  if (latest.kind !== 'catalog') return { kind: latest.kind === 'failed' ? 'uncertain' : 'blocked' };
  if (latest.targetPersonId !== intent.targetPersonId || locator.version !== intent.caseVersion) return { kind: 'changed' };
  if (submittedRevision !== undefined) {
    return latest.selectionRevision === submittedRevision
      && sameTargets(latest.targets.filter(target => target.selected).map(target => target.code), intent.selected)
      ? { kind: 'verified', view: latest } : { kind: 'uncertain' };
  }
  if (latest.nodeRevision !== intent.nodeRevision || latest.selectionRevision !== intent.selectionRevision) {
    return latest.selectionRevision === intent.nodeRevision + 1 && latest.nodeRevision === latest.selectionRevision
      && sameTargets(latest.targets.filter(target => target.selected).map(target => target.code), intent.selected)
      ? { kind: 'current', view: latest } : { kind: 'changed' };
  }
  if (!latest.editable || intent.selected.length < latest.minimum || intent.selected.length > latest.maximum
    || new Set(intent.selected).size !== intent.selected.length
    || intent.selected.some(code => !latest.targets.some(target => target.code === code))
    || latest.targets.some(target => target.mandatory && !intent.selected.includes(target.code))) return { kind: 'blocked' };

  const reply = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId, nodeCode: 'A3002' }, ...(signal ? { signal } : {}),
    header: { 'Idempotency-Key': intent.key },
    body: { targetPersonId: intent.targetPersonId, expectedCaseVersion: intent.caseVersion, expectedNodeRevision: intent.nodeRevision,
      expectedSelectionRevision: intent.selectionRevision, expectedScenePackageVersion: 'v1',
      response: { kind: 'TARGET_SELECTION', confirmed: true, selectedTargets: intent.selected } },
  });
  if (reply.kind === 'http' && reply.status < 500) return { kind: reply.status === 409 ? 'changed' : 'blocked' };
  if (reply.kind !== 'data') return { kind: 'uncertain' };
  const result = reply.data;
  const revision = result.targetSelectionRevision;
  const recordedNode = result.nodes.find(node => node.nodeCode === 'A3002');
  const matches = result.caseId === locator.caseId && result.caseVersion === locator.version && result.targetPersonId === intent.targetPersonId
    && revision === intent.nodeRevision + 1 && revision > intent.selectionRevision
    && recordedNode?.status === 'COMPLETED' && recordedNode.revision === revision && sameTargets(result.targets.filter(row => row.selected
      && row.selectionRevision === revision).map(row => row.targetCode), intent.selected);
  if (!matches) return { kind: 'uncertain' };
  const verified = await saveTargetSelection(transport, context, locator, intent, signal, revision);
  return verified.kind === 'uncertain' ? { ...verified, submittedRevision: revision } : verified;
}
