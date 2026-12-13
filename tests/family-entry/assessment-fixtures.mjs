import { caseId, overview, person, returnSummary } from './fixtures.mjs';

export const openAssessment = { ...overview, status: 'OPEN' };
const availableNode = {
  nodeCode: 'A1001', sourceNodeCode: 'A1001', status: 'IN_PROGRESS', revision: 1,
  branchReasonCodes: [], inputRefs: [], outputRefs: [], enteredAt: overview.updatedAt, completedAt: null,
};
const subject = {
  targetPersonId: person, caseId, caseVersion: overview.version, sceneCode: 'DIGITAL_USE',
  scenePackageVersion: 'v1', activeNodes: [availableNode], artifacts: [],
  reachableNodes: [{ nodeCode: 'A1001', sourceNodeCode: 'A1001', entryModes: ['ROUTED'],
    interactionRefs: [], outputRefs: [], helpOrReentryRefs: [], reasonCode: 'ISOLATED_REPLAY' }],
  targetSelectionRevision: 1, targets: [], routeReasonCode: null, recovery: null,
  downstream: { routeIntent: null, available: false, reasonCode: null },
};

export const assessmentScene = { ...subject, currentNode: availableNode, nodes: [availableNode] };
export const assessmentNode = {
  ...subject,
  node: availableNode,
  targetCatalog: null,
  content: { nodeCode: 'A1001', contentVersion: 'isolated-replay', availability: 'UNAVAILABLE',
    authorityKind: null, provenance: null, body: null, question: null, missing: [] },
};

export const assessmentResponses = {
  '/api/v1/cases': [200, { items: [openAssessment] }],
  ['/api/v1/cases/' + caseId]: [200, openAssessment],
  ['/api/v1/cases/' + caseId + '/return-summary']: [200, {
    ...returnSummary(openAssessment),
    scene: { state: 'AVAILABLE', value: {
      sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1', currentNodeCode: 'A1001', activeNodeCodes: ['A1001'],
    } },
  }],
  ['/api/v1/cases/' + caseId + '/scene']: [200, assessmentScene],
  ['/api/v1/cases/' + caseId + '/scene/nodes/A1001']: [200, assessmentNode],
};

// A caller supplies the frozen Authority text. No test publication is bundled with the app.
export function intakeFixture(document, code, recovery = null) {
  const row = document.split('</tr>').find(item => item.includes('<td>' + code));
  const question = {
    text: row.match(/<p>(最近[^<]+：)<\/p>/)[1], selection: code === '01002' ? 'MULTI' : 'SINGLE',
    submissionKind: 'CHOICE', minSelections: 1, maxSelections: code === '01002' ? 2 : 1,
    options: [...row.matchAll(/<p>([A-F]) ([^<]+)<\/p>/g)].map(([, value, label]) => ({ value, label })),
  };
  const node = { ...availableNode, nodeCode: code, sourceNodeCode: code,
    branchReasonCodes: recovery ? ['INTEGRATED_TRIAGE_INSUFFICIENT'] : [] };
  const reachable = { ...subject.reachableNodes[0], nodeCode: code, sourceNodeCode: code };
  const shared = { activeNodes: [node], reachableNodes: [reachable], recovery };
  const scene = { ...assessmentScene, ...shared, nodes: [node], currentNode: node };
  const detail = { ...assessmentNode, ...shared, node, content: {
    ...assessmentNode.content, nodeCode: code, availability: 'AVAILABLE', contentVersion: '1.0.0',
    authorityKind: 'PROFESSIONAL_PUBLISHED', question, intakePublicationRef: 'a'.repeat(64),
  } };
  const path = '/api/v1/cases/' + caseId + '/scene';
  const url = path + '/nodes/' + code;
  const responses = { ...assessmentResponses, [path]: [200, scene], [url]: [200, detail] };
  function commit(nextCode, status = 'COMPLETED', held = null) {
    const written = { ...node, revision: 2, status, branchReasonCodes: [held ? 'INTEGRATED_TRIAGE_INSUFFICIENT' : 'SERVICE_DECISION'],
      outputRefs: [{ type: 'ASSERTION', id: person }] };
    const next = { ...availableNode, nodeCode: nextCode, sourceNodeCode: nextCode, status: 'AVAILABLE' };
    const updated = status !== 'COMPLETED'
      ? { ...scene, nodes: [written], currentNode: written, recovery: held, activeNodes: held ? [written] : [] }
      : { ...scene, nodes: [written, next], currentNode: next, activeNodes: [next], recovery: held,
      reachableNodes: [{ ...reachable, nodeCode: nextCode, sourceNodeCode: nextCode }] };
    responses[path] = [200, updated];
    responses[url] = [200, { ...detail, node: written, activeNodes: updated.activeNodes,
      reachableNodes: updated.reachableNodes, recovery: held }];
    responses[url + '/responses'] = [200, updated];
    return updated;
  }
  return { responses, path, url, scene, detail, commit };
}
