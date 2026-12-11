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
