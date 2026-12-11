import { expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';


const fixtureId = suffix => 'f0000000-0000-4000-8000-00000000000' + suffix;
const [account, person, family, caseId] = [1,2,3,4].map(fixtureId);
const date = '2026-12-10T00:00:00Z';
const overview = { id: caseId, status: 'OPEN', phase: 'GOALS', primary: true, version: 2, createdAt: date, updatedAt: date };
const testReadContext = { accountId: account, personId: person, familyId: family, bearerToken: 'isolated-session' };
const availableNode = {
  nodeCode: 'A1001', sourceNodeCode: 'A1001', status: 'IN_PROGRESS', revision: 1,
  branchReasonCodes: [], inputRefs: [], outputRefs: [], enteredAt: date, completedAt: null,
};
const assessmentScene = {
  targetPersonId: person, caseId, caseVersion: overview.version, sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1',
  activeNodes: [availableNode], artifacts: [], currentNode: availableNode, nodes: [availableNode],
  reachableNodes: [{ nodeCode: 'A1001', sourceNodeCode: 'A1001', entryModes: ['ROUTED'],
    interactionRefs: [], outputRefs: [], helpOrReentryRefs: [], reasonCode: 'ISOLATED_REPLAY' }],
  targetSelectionRevision: 1, targets: [], routeReasonCode: null, recovery: null,
  downstream: { routeIntent: null, available: false, reasonCode: null },
};
const { currentNode, nodes, ...sceneDetail } = assessmentScene;
const assessmentNode = {
  ...sceneDetail, node: availableNode, targetCatalog: null,
  content: { nodeCode: 'A1001', contentVersion: 'isolated-replay', availability: 'UNAVAILABLE',
    authorityKind: null, provenance: null, body: null, question: null, missing: [] },
};

const current = { ...overview, status: 'OPEN', phase: 'GOALS' };
const locator = { caseId, version: current.version };
const base = '/api/v1/cases/' + caseId;
function server(overrides = {}) {
  const calls = [];
  const routes = {
    '/api/v1/me': () => [200, { account: { id: account, status: 'ACTIVE', createdAt: date }, person: { id: person,
      createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    '/api/v1/families/current': () => [200, { id: family, createdAt: date, isManager: true }],
    '/api/v1/cases': () => [200, { items: [current] }],
    [base]: () => [200, current],
    ...overrides,
  };
  return { calls, transport: createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(req) {
    const path = new URL(req.url).pathname;
    const call = { path, method: req.method, body: req.data && JSON.parse(req.data), header: req.header };
    calls.push(call);
    const response = routes[path](call);
    queueMicrotask(() => response
      ? req.success({ statusCode: response[0], header: { 'content-type': 'application/json' }, data: JSON.stringify(response[1]) })
      : req.fail({ errMsg: 'request:fail timeout' }));
    return { abort() {} };
  } } }) };
}

it('completes official self-assessment and communication as separate paths through the native preparation leaf', async () => {
  const registrations = [];
  vi.stubGlobal('Component', options => { registrations.push(options); });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    await import('../../apps/miniprogram/pages/action-feedback/preparation');
    const [preparation] = registrations;
    const revisions = { A3000: 1, A3001: 1 };
    const artifacts = [];
    const writes = [];
    const step = code => ({ ...assessmentNode.node, nodeCode: code, sourceNodeCode: code, revision: revisions[code],
      status: revisions[code] > 1 ? 'COMPLETED' : 'AVAILABLE',
      outputRefs: code === 'A3000' && artifacts.length ? [{ type: 'SCENE_ARTIFACT', id: artifacts.at(-1).id }] : [] });
    const content = code => ({ ...assessmentNode.content, nodeCode: code, availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
      provenance: { authorityDocument: 'isolated', authorityDocumentVersion: 'isolated', sourceBlob: 'a'.repeat(40),
        sectionHeading: '隔离验证', contentVersion: 'isolated' }, body: '隔离正式来源交付的正文' });
    const ready = code => [{ ...assessmentNode.reachableNodes[0], nodeCode: code, sourceNodeCode: code, entryModes: ['USER_INITIATED'] }];
    const routes = {};
    for (const code of ['A3000', 'A3001']) {
      routes[base + '/scene/nodes/' + code] = () => [200, { ...assessmentNode,
        content: content(code), node: step(code), reachableNodes: ready(code),
        artifacts: code === 'A3000' ? artifacts : [] }];
      routes[base + '/scene/nodes/' + code + '/responses'] = ({ body }) => {
        writes.push(body.response);
        revisions[code]++;
        if (code === 'A3000') artifacts.push({ id: artifacts.length ? family : caseId, sourceNodeCode: code, type: 'FAMILY_ALLIANCE_SELF_ASSESSMENT',
          schemaVersion: 'v1', revision: artifacts.length + 1, data: { blockingResult: false }, sourceRefs: [],
          createdAt: artifacts.length ? '2026-12-11T10:00:00Z' : date });
        return [200, { ...assessmentScene, nodes: [step(code)], artifacts }];
      };
    }
    const { transport } = server(routes);
    const mount = (definition, selectComponent = () => undefined) => ({ ...definition.methods, data: definition.data, selectComponent,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } });
    const child = mount(preparation);
    child.configure(transport, testReadContext, locator);
    await child.openPreparation({ currentTarget: { dataset: { node: 'A3001' } } });
    await child.savePreparation();
    expect(writes).toEqual([{ kind: 'COMMUNICATION_PREP', action: 'ACKNOWLEDGED' }]);
    expect(child.data.view).toMatchObject({ kind: 'step', node: 'A3001', completed: true });
    await child.openPreparation({ currentTarget: { dataset: { node: 'A3000' } } });
    child.answerQuestion({ currentTarget: { dataset: { question: 'emotionAttention' } }, detail: { value: 'UNKNOWN' } });
    await child.savePreparation();
    expect(writes.at(-1)).toEqual({ kind: 'SELF_ASSESSMENT', answers: {
      emotionAttention: 'UNKNOWN', negotiatedAgreement: 'NOT_COLLECTED', trustsAgreement: 'NOT_COLLECTED',
      familyCoordination: 'NOT_COLLECTED', parentEmotionFluctuation: 'NOT_COLLECTED', keepsPromises: 'NOT_COLLECTED',
    } });
    expect(child.data.view).toMatchObject({ kind: 'step', node: 'A3000', completed: true });
    expect(child.data.message).toBe('已核对这次家长自评。');
    child.startAssessment();
    child.answerQuestion({ currentTarget: { dataset: { question: 'emotionAttention' } }, detail: { value: 'YES' } });
    await child.savePreparation();
    preparation.lifetimes.detached.call(child);
    const reopened = mount(preparation);
    reopened.configure(transport, testReadContext, locator);
    await reopened.openPreparation({ currentTarget: { dataset: { node: 'A3000' } } });
    expect(reopened.data.view.latestOwn).toMatchObject({ revision: 2, createdAt: expect.stringContaining('2026-12-11') });
    expect(reopened.data.assessing).toBe(false);
    reopened.startAssessment();
    expect(reopened.data.assessing).toBe(true);
    expect(reopened.data.answers.emotionAttention).toBe('NOT_COLLECTED');
    const unproved = mount(preparation);
    unproved.configure(transport, { ...testReadContext }, locator);
    await unproved.openPreparation({ currentTarget: { dataset: { node: 'A3000' } } });
    expect(unproved.data.view.latestOwn).toBeNull();
    expect(writes).toHaveLength(3);
  } finally {
    vi.unstubAllGlobals();
  }
});


it('does not display an A3000 response without released principles or after case scope loss', async () => {
  const { readPreparation } = await import('../../apps/miniprogram/pages/action-feedback/preparation-reader');
  const nodeCode = 'A3000';
  const path = base + '/scene/nodes/' + nodeCode;
  const empty = server({ [path]: () => [200, { ...assessmentNode,
    node: { ...assessmentNode.node, nodeCode }, content: { ...assessmentNode.content, nodeCode } }] });
  expect(await readPreparation(empty.transport, testReadContext, locator, nodeCode)).toEqual({ kind: 'unavailable' });
  const denied = server({ '/api/v1/families/current': () => [200, { id: fixtureId(8), createdAt: date, isManager: true }] });
  expect(await readPreparation(denied.transport, testReadContext, locator, nodeCode)).toEqual({ kind: 'unavailable' });
  expect(denied.calls.some(call => call.path === path)).toBe(false);
});

it.each([[409, 'changed'], [null, 'uncertain']])('keeps an A3001 HTTP %s or lost response out of read confirmations', async (status, kind) => {
  const { readPreparation, savePreparation } = await import('../../apps/miniprogram/pages/action-feedback/preparation-reader');
  const nodeCode = 'A3001';
  const path = base + '/scene/nodes/' + nodeCode;
  const node = { ...assessmentNode.node, nodeCode, sourceNodeCode: nodeCode };
  const { transport, calls } = server({
    [path]: () => [200, { ...assessmentNode, node, reachableNodes: [{ ...assessmentNode.reachableNodes[0], nodeCode, sourceNodeCode: nodeCode }],
      content: { ...assessmentNode.content, nodeCode, availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
        provenance: { authorityDocument: 'isolated', authorityDocumentVersion: 'isolated', sourceBlob: 'a'.repeat(40),
          sectionHeading: '沟通准备', contentVersion: 'isolated' }, body: '隔离正文' } }],
    [path + '/responses']: () => status ? [status, { code: 'STALE_NODE_REVISION', message: 'isolated' }] : null,
  });
  const step = await readPreparation(transport, testReadContext, locator, nodeCode);
  const intent = { node: nodeCode, revision: step.revision, targetPersonId: step.targetPersonId, key: 'a'.repeat(32),
    response: { kind: 'COMMUNICATION_PREP', action: 'ACKNOWLEDGED' } };
  expect(await savePreparation(transport, testReadContext, locator, intent)).toEqual({ kind });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  expect(calls.every(call => !call.path.includes('A3002'))).toBe(true);
});
