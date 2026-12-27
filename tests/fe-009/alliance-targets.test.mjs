import { readFileSync } from 'node:fs';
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
const nodePath = base + '/scene/nodes/A3002';
const responsePath = nodePath + '/responses';
const codes = ['SLEEP', 'EXERCISE', 'HOBBIES', 'CHORES', 'FAMILY_GATHERING', 'OUTDOOR_ACTIVITY',
  'EMOTION_REGULATION_1', 'TIME_MANAGEMENT', 'FAMILY_RELATIONSHIP', 'EMOTION_REGULATION_2'];

function server(status = 'RESOLVED', overrides = {}, loseReceipt = false, transform = value => value,
  deliver = (_path, complete) => queueMicrotask(complete)) {
  let nodeRevision = 1;
  let selectionRevision = 0;
  let options = [];
  const calls = [];
  const node = () => ({ ...assessmentNode.node, nodeCode: 'A3002', sourceNodeCode: 'A3002',
    status: selectionRevision ? 'COMPLETED' : 'AVAILABLE', revision: nodeRevision });
  const reachableNodes = [{ ...assessmentNode.reachableNodes[0], nodeCode: 'A3002', sourceNodeCode: 'A3002',
    entryModes: ['USER_INITIATED'] }];
  const targets = () => options.map((targetCode, index) => ({
    id: 'f0000000-0000-4000-8000-00000000001' + index, targetCode, selected: true, selectionRevision,
    revision: 1, concreteTargetText: null, progress: null, feasibility: null,
    progressEvidenceRefs: [], helpHistoryRefs: [], sourceRefs: [], createdAt: date,
  }));
  const draft = () => ({
    ...assessmentNode, node: node(), reachableNodes, targetSelectionRevision: selectionRevision,
    content: { ...assessmentNode.content, nodeCode: 'A3002', availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
      provenance: { authorityDocument: 'isolated', authorityDocumentVersion: 'isolated', sourceBlob: 'a'.repeat(40),
        sectionHeading: '目标清单', contentVersion: 'isolated' },
      question: { text: '隔离选择问题', selection: 'MULTI', submissionKind: 'TARGET_SELECTION', minSelections: 0,
        maxSelections: 10, options: codes.map(code => ({ value: code, label: code })) } }, targets: targets(),
    targetCatalog: { sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1', catalogVersion: 'isolated',
      authority: { authorityDocument: 'isolated', authorityDocumentVersion: 'isolated', sourceBlob: 'a'.repeat(40),
        sectionHeading: '目标清单', contentVersion: 'isolated' }, selectionRevision, mandatoryStatus: status, guidance: null, missing: status === 'UNAVAILABLE'
        ? [{ contentKind: 'INTEGRATED_TRIAGE_EVIDENCE', authorityRef: 'isolated', reason: '当前缺少测评证据' }] : [],
      targets: codes.map(code => ({ code, displayName: code, mandatoryBasis: 'isolated',
        mandatory: status === 'RESOLVED' ? code === 'SLEEP' : null, selected: options.includes(code),
        targetRevision: options.includes(code) ? 1 : null })),
    },
  });
  const routes = {
    '/api/v1/me': () => [200, { account: { id: account, status: 'ACTIVE', createdAt: date }, person: { id: person,
      createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    '/api/v1/families/current': () => [200, { id: family, createdAt: date, isManager: true }],
    '/api/v1/cases': () => [200, { items: [current] }],
    [base]: () => [200, current],
    [nodePath]: () => [200, transform(draft())],
    [responsePath]: ({ body }) => {
      options = body.response.selectedTargets;
      selectionRevision = ++nodeRevision;
      if (loseReceipt) return [500, { code: 'INTERNAL_ERROR', message: 'isolated' }];
      return [200, { ...assessmentScene, currentNode: node(), nodes: [node()], reachableNodes,
        targets: targets(), targetSelectionRevision: selectionRevision }];
    },
    ...overrides,
  };
  return { calls, transport: createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(req) {
    const path = new URL(req.url).pathname;
    const call = { path, method: req.method, body: req.data && JSON.parse(req.data), header: req.header };
    calls.push(call);
    const [statusCode, payload] = routes[path](call);
    deliver(path, () => req.success({ statusCode, header: { 'content-type': 'application/json' }, data: JSON.stringify(payload) }));
    return { abort() {} };
  } } }) };
}

it('uses the real current A3002 versions to save and reopen the chosen targets', async () => {
  const registrations = [];
  vi.stubGlobal('Component', options => { registrations.push(options); });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  try {
    await import('../../apps/miniprogram/pages/action-feedback/index');
    await import('../../apps/miniprogram/pages/action-feedback/selection');
    const [parentRegistration, registration] = registrations;
    const { transport, calls } = server();
    const mount = (definition, selectComponent = () => undefined) => ({ ...definition.methods, data: definition.data, selectComponent,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } });
    const component = mount(registration);
    const parent = mount(parentRegistration, id => id === '#alliance-selection' ? component : undefined);
    parent.configure(transport, testReadContext, locator);
    await component.openSelection();
    expect(component.data.view).toMatchObject({ kind: 'catalog', editable: true, mandatoryCount: 1 });
    expect(component.data.view.targets).toHaveLength(10);
    await component.saveSelection();
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    component.selectTargets({ detail: { value: ['SLEEP', 'TIME_MANAGEMENT'] } });
    await component.saveSelection();
    expect(component.data.message).toBe('已保存本次目标选择。');
    expect(calls.filter(call => call.method === 'POST')).toMatchObject([{ path: responsePath,
      header: { 'Idempotency-Key': '0'.repeat(32) }, body: { expectedCaseVersion: locator.version,
        expectedNodeRevision: 1, expectedSelectionRevision: 0, expectedScenePackageVersion: 'v1', targetPersonId: person,
        response: { kind: 'TARGET_SELECTION', confirmed: true, selectedTargets: ['SLEEP', 'TIME_MANAGEMENT'] } } }]);
    registration.lifetimes.detached.call(component);
    const reopened = mount(registration);
    const reopenedParent = mount(parentRegistration, id => id === '#alliance-selection' ? reopened : undefined);
    reopenedParent.configure(transport, testReadContext, locator);
    await reopened.openSelection();
    expect(reopened.data.view.targets.filter(target => target.selected).map(target => target.code))
      .toEqual(['SLEEP', 'TIME_MANAGEMENT']);
    reopened.selectTargets({ detail: { value: ['SLEEP'] } });
    await reopened.saveSelection();
    expect(reopened.data.view.targets.filter(target => target.selected).map(target => target.code)).toEqual(['SLEEP']);
    expect(calls.filter(call => call.method === 'POST').at(-1).body.expectedSelectionRevision).toBe(2);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps evidence-pending choices read-only using the actual node response', async () => {
  const { readTargetSelection } = await import('../../apps/miniprogram/pages/action-feedback/target-selection');
  const { transport, calls } = server('UNAVAILABLE');
  const view = await readTargetSelection(transport, testReadContext, locator);
  expect(view).toMatchObject({ kind: 'catalog', editable: false, mandatoryCount: 0 });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it.each([false, true])('defines a current target and records help with lost receipts: %s', async loseReceipts => {
  const { readTargetStep, submitTargetStep } = await import('../../apps/miniprogram/pages/action-feedback/target-step');
  let target = { id: family, targetCode: 'TIME_MANAGEMENT', selected: true, selectionRevision: 2, revision: 1,
    concreteTargetText: null, progress: null, feasibility: null, progressEvidenceRefs: [], helpHistoryRefs: [],
    sourceRefs: [], createdAt: date };
  const revisions = { A3090: 1, A3093: 1 };
  const receipts = new Map();
  const routes = {};
  for (const nodeCode of ['A3090', 'A3093']) {
    const node = () => ({ ...assessmentNode.node, nodeCode, sourceNodeCode: nodeCode, revision: revisions[nodeCode],
      status: revisions[nodeCode] > 1 ? 'COMPLETED' : 'AVAILABLE' });
    const reachableNodes = [{ ...assessmentNode.reachableNodes[0], nodeCode, sourceNodeCode: nodeCode, entryModes: ['USER_INITIATED'] }];
    routes[base + '/scene/nodes/' + nodeCode] = () => [200, { ...assessmentNode, node: node(), reachableNodes,
      targetSelectionRevision: 2, targets: [target], content: { ...assessmentNode.content, nodeCode,
        availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN', body: nodeCode === 'A3093' ? '隔离的正式帮助正文' : null,
        provenance: { authorityDocument: 'isolated', authorityDocumentVersion: 'isolated', sourceBlob: 'a'.repeat(40),
          sectionHeading: '隔离目标', contentVersion: 'isolated' } } }];
    routes[base + '/scene/nodes/' + nodeCode + '/responses'] = ({ body, header }) => {
      const key = header['Idempotency-Key'];
      if (receipts.has(key)) return receipts.get(key);
      revisions[nodeCode]++;
      target = { ...target, ...(nodeCode === 'A3090' ? { id: fixtureId(8) } : {}), revision: target.revision + 1, ...(nodeCode === 'A3090'
        ? { concreteTargetText: body.response.concreteTargetText }
        : { helpHistoryRefs: [{ nodeCode, scenePackageVersion: 'v1', interactionRefs: [], helpOrReentryRefs: [],
          authorityRefs: [], evidenceRefs: [] }] }) };
      const receipt = [200, { ...assessmentScene, nodes: [node()], reachableNodes, targetSelectionRevision: 2, targets: [target] }];
      receipts.set(key, receipt);
      return loseReceipts ? [500, { code: 'INTERNAL_ERROR', message: 'isolated lost receipt' }] : receipt;
    };
  }
  const { transport, calls } = server('RESOLVED', routes);
  const definition = await readTargetStep(transport, testReadContext, locator, 'TIME_MANAGEMENT', 'define');
  expect(definition).toMatchObject({ kind: 'step', nodeCode: 'A3090', maySubmit: true, body: null });
  const commit = async (step, key, answer) => {
    const first = await submitTargetStep(transport, testReadContext, locator, step, key, answer);
    if (!loseReceipts) return first;
    expect(first).toEqual({ kind: 'uncertain', replay: true });
    expect(await submitTargetStep(transport, testReadContext, locator, step, 'c'.repeat(32), answer)).toEqual({ kind: 'changed' });
    return submitTargetStep(transport, testReadContext, locator, step, key, answer, undefined, first.committed, first.replay);
  };
  const saved = await commit(definition, 'a'.repeat(32), '提前写下明天安排');
  expect(saved).toMatchObject({ kind: 'saved', step: { targetId: fixtureId(8), currentText: '提前写下明天安排' } });
  const help = await readTargetStep(transport, testReadContext, locator, 'TIME_MANAGEMENT', 'help');
  expect(help).toMatchObject({ kind: 'step', nodeCode: 'A3093', body: '隔离的正式帮助正文', targetRevision: 2 });
  expect(await commit(help, 'b'.repeat(32), '')).toMatchObject({ kind: 'saved' });
  const posts = calls.filter(call => call.method === 'POST');
  if (loseReceipts) {
    expect(posts).toHaveLength(4);
    expect(posts[1]).toEqual(posts[0]);
    expect(posts[3]).toEqual(posts[2]);
  }
  expect(Object.values(revisions)).toEqual([2, 2]);
  expect(posts.filter((_, index) => !loseReceipts || index % 2 === 0).map(call => call.body)).toMatchObject([
    { expectedTargetRevision: 1, expectedSelectionRevision: 2, response: { kind: 'TARGET_DEFINITION', concreteTargetText: '提前写下明天安排' } },
    { expectedTargetRevision: 2, expectedSelectionRevision: 2, response: { kind: 'HELP', action: 'VIEWED' } },
  ]);
});

it.each([false, true])('records and rereads feasibility and progress through the alliance parent with lost receipts: %s', async loseReceipts => {
  const registrations = [];
  vi.stubGlobal('Component', options => { registrations.push(options); });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    await import('../../apps/miniprogram/pages/action-feedback/index');
    await import('../../apps/miniprogram/pages/action-feedback/target-actions');
    const [parentRegistration, targetRegistration] = registrations;
    const routes = {};
    let selected = { id: family, targetCode: 'TIME_MANAGEMENT', selected: true, selectionRevision: 2, revision: 2,
      concreteTargetText: '提前写下明天安排', progress: null, feasibility: null, progressEvidenceRefs: [], helpHistoryRefs: [],
      sourceRefs: [], createdAt: date };
    for (const nodeCode of ['A3091', 'A3092']) {
      let revision = 1;
      let receipt;
      const node = () => ({ ...assessmentNode.node, nodeCode, sourceNodeCode: nodeCode, revision,
        status: revision > 1 ? 'COMPLETED' : 'AVAILABLE' });
      const reachableNodes = [{ ...assessmentNode.reachableNodes[0], nodeCode, sourceNodeCode: nodeCode, entryModes: ['USER_INITIATED'] }];
      routes[base + '/scene/nodes/' + nodeCode] = () => [200, { ...assessmentNode, node: node(), reachableNodes,
        targetSelectionRevision: 2, targets: [selected], content: { ...assessmentNode.content, nodeCode,
          missing: [{ contentKind: 'NODE_CONTENT_NOT_REGISTERED', authorityRef: 'v1', reason: 'no registered formatted content' }] } }];
      routes[base + '/scene/nodes/' + nodeCode + '/responses'] = ({ body }) => {
        if (receipt) return receipt;
        revision++;
        const { feasibility, progress } = body.response;
        selected = { ...selected, revision: selected.revision + 1, ...(feasibility ? { feasibility } : { progress }) };
        receipt = [200, { ...assessmentScene, nodes: [node()], reachableNodes, targetSelectionRevision: 2, targets: [selected] }];
        return loseReceipts ? [500, { code: 'INTERNAL_ERROR', message: 'isolated lost receipt' }] : receipt;
      };
    }
    routes[base + '/scene'] = () => [200, { ...assessmentScene, targetSelectionRevision: 2, targets: [selected] }];
    const { transport, calls } = server('RESOLVED', routes);
    const mount = (definition, selectComponent = () => undefined) => ({ ...definition.methods, data: definition.data, selectComponent,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } });
    const child = mount(targetRegistration);
    const parent = mount(parentRegistration, id => id === '#alliance-target' ? child : undefined);
    parent.configure(transport, testReadContext, locator);
    await parent.loadActions();
    expect(parent.data.view.actions[0].code).toBe('TIME_MANAGEMENT');
    parent.openTarget({ currentTarget: { dataset: { code: 'TIME_MANAGEMENT', stage: 'feasibility' } } });
    await vi.waitFor(() => expect(child.data.view.kind).toBe('step'));
    expect(child.data.view).toMatchObject({ kind: 'step', maySubmit: true });
    await child.saveTargetStep({ detail: { value: { 'problemBehavior.need': '孩子说要自己安排', 'replacementBehavior.need': '7' } } });
    if (loseReceipts) {
      expect(child.data.view.kind).toBe('retry');
      await child.sendTargetStep();
    }
    expect(child.data.message).toBe('已核对这次可行性记录。');
    expect(child.data.previousFields.some(row => row.value === '7')).toBe(true);
    parent.openTarget({ currentTarget: { dataset: { code: 'TIME_MANAGEMENT', stage: 'feedback' } } });
    await vi.waitFor(() => expect(child.data.view).toMatchObject({ kind: 'step', stage: 'feedback' }));
    await child.saveTargetStep({ detail: { value: { taskPlan: '今天只完成了一部分', 'userObservation.challengeResistance': '回家晚' } } });
    if (loseReceipts) {
      expect(child.data.view.kind).toBe('retry');
      await child.sendTargetStep();
    }
    expect(child.data.message).toBe('已核对这次进展记录。');
    expect(child.data.previousFields.some(row => row.value === '回家晚')).toBe(true);
    const posts = calls.filter(call => call.method === 'POST');
    if (loseReceipts) {
      expect(posts).toHaveLength(4);
      expect(posts[1]).toEqual(posts[0]);
      expect(posts[3]).toEqual(posts[2]);
    }
    expect(posts.filter((_, index) => !loseReceipts || index % 2 === 0).map(call => call.body.response)).toMatchObject([
      { kind: 'FEASIBILITY', feasibility: { problemBehavior: { need: { state: 'KNOWN', text: '孩子说要自己安排' } },
        replacementBehavior: { need: { state: 'KNOWN', rating: 7 } } } },
      { kind: 'PROGRESS', progress: { kind: 'GENERAL_MATRIX', taskPlan: { state: 'KNOWN', text: '今天只完成了一部分' },
        userObservation: { challengeResistance: { state: 'KNOWN', text: '回家晚' } } } },
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uses the separate emotion progress contracts and never calls retired A3081', async () => {
  const { buildAllianceReport } = await import('../../apps/miniprogram/pages/action-feedback/alliance-report');
  const { readTargetStep } = await import('../../apps/miniprogram/pages/action-feedback/target-step');
  const { transport, calls } = server();
  expect(await readTargetStep(transport, testReadContext, locator, 'EMOTION_REGULATION_1', 'feasibility'))
    .toEqual({ kind: 'unavailable' });
  expect(calls).toEqual([]);
  expect(buildAllianceReport('EMOTION_REGULATION_1', 'feedback', {
    listening: '0', affirmation: '第一条\n第二条\n第三条', selfCare: '10', 'selfCare.activities': '散步',
  }, {}, 0)).toMatchObject({ kind: 'PROGRESS', progress: { kind: 'EMOTION_REGULATION_1',
    listening: { state: 'KNOWN', count: 0 }, affirmation: { state: 'KNOWN', observations: ['第一条', '第二条', '第三条'] },
    selfCare: { state: 'KNOWN', durationMinutes: 10, activities: ['散步'] } } });
  expect(buildAllianceReport('EMOTION_REGULATION_2', 'feedback', { time: '星期三晚饭后' }, { 'entry.childEmotion': 3 }, 0))
    .toMatchObject({ kind: 'PROGRESS', progress: { kind: 'EMOTION_REGULATION_2_LOG',
      entries: [{ time: '星期三晚饭后', childEmotion: { state: 'DECLINED' } }] } });
  expect(buildAllianceReport('TIME_MANAGEMENT', 'feasibility', { 'replacementBehavior.need': '11' }, {}, 0)).toBeUndefined();
});

it('does not turn an explicit professional publication gap into a fixed caregiver form', async () => {
  const { readTargetStep } = await import('../../apps/miniprogram/pages/action-feedback/target-step');
  const nodeCode = 'A3091';
  const { transport, calls } = server('RESOLVED', { [base + '/scene/nodes/' + nodeCode]: () => [200, {
    ...assessmentNode, node: { ...assessmentNode.node, nodeCode }, targets: [{ id: family, targetCode: 'TIME_MANAGEMENT',
      selected: true, selectionRevision: 1, revision: 1, concreteTargetText: '隔离目标', progress: null, feasibility: null,
      progressEvidenceRefs: [], helpHistoryRefs: [], sourceRefs: [], createdAt: date }],
    content: { ...assessmentNode.content, nodeCode, missing: [
      { contentKind: 'PROFESSIONAL_APPROVED_CONTENT', authorityRef: 'v1', reason: 'professional gate' },
    ] },
  }] });
  expect(await readTargetStep(transport, testReadContext, locator, 'TIME_MANAGEMENT', 'feasibility'))
    .toEqual({ kind: 'content-missing' });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('distinguishes matching current selections from an acknowledged save in the native panel', async () => {
  let definition;
  vi.stubGlobal('Component', value => { definition = value; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    await import('../../apps/miniprogram/pages/action-feedback/selection');
    const { transport, calls } = server('RESOLVED', {}, true);
    const panel = { ...definition.methods, data: definition.data, setData(update) { this.data = { ...this.data, ...update }; } };
    panel.configure(transport, testReadContext, locator);
    await panel.openSelection();
    panel.selectTargets({ detail: { value: ['SLEEP'] } });
    await panel.saveSelection();
    expect(panel.data.view.kind).toBe('retry');
    await panel.sendSelection();
    expect(panel.data.message).toBe('服务端当前的目标选择与这次所选一致。');
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps A3112 journal entries through successive saves, receipt replay and a stale draft', async () => {
  const { readTargetStep, submitTargetStep } = await import('../../apps/miniprogram/pages/action-feedback/target-step');
  const { buildAllianceReport } = await import('../../apps/miniprogram/pages/action-feedback/alliance-report');
  const nodeCode = 'A3112';
  const path = base + '/scene/nodes/' + nodeCode;
  let revision = 1;
  let target = { id: fixtureId(5), targetCode: 'EMOTION_REGULATION_2', selected: true, selectionRevision: 2, revision: 3,
    concreteTargetText: '隔离目标', feasibility: null, progress: null, progressEvidenceRefs: [], helpHistoryRefs: [],
    sourceRefs: [], createdAt: date };
  const node = () => ({ ...assessmentNode.node, nodeCode, sourceNodeCode: nodeCode, revision,
    status: revision === 1 ? 'AVAILABLE' : 'COMPLETED' });
  const reachableNodes = [{ ...assessmentNode.reachableNodes[0], nodeCode, sourceNodeCode: nodeCode,
    entryModes: ['USER_INITIATED'] }];
  const receipts = new Map();
  let race = false;
  let wrongReadbackId = false;
  const { transport, calls } = server('RESOLVED', {
    [path]: () => [200, { ...assessmentNode, node: node(), reachableNodes, targetSelectionRevision: target.selectionRevision,
      targets: [wrongReadbackId ? { ...target, id: fixtureId(9) } : target], content: { ...assessmentNode.content, nodeCode,
        missing: [{ contentKind: 'NODE_CONTENT_NOT_REGISTERED', authorityRef: 'v1', reason: 'isolated' }] } }],
    [path + '/responses']: ({ body, header }) => {
      const key = header['Idempotency-Key'];
      if (receipts.has(key)) return receipts.get(key);
      if (race) {
        race = false;
        revision++;
        target = { ...target, id: fixtureId(revision + 4), revision: target.revision + 1 };
      }
      if (body.expectedNodeRevision !== revision || body.expectedTargetRevision !== target.revision) {
        return [409, { code: 'STALE_TARGET_REVISION', message: 'isolated' }];
      }
      revision++;
      target = { ...target, id: fixtureId(revision + 4), revision: target.revision + 1, progress: body.response.progress };
      const result = [200, { ...assessmentScene, nodes: [node()], reachableNodes,
        targets: [target], targetSelectionRevision: target.selectionRevision }];
      receipts.set(key, result);
      if (revision === 4) wrongReadbackId = true;
      return revision === 2 ? [500, { code: 'INTERNAL_ERROR', message: 'isolated lost receipt' }] : result;
    },
  });
  const read = () => readTargetStep(transport, testReadContext, locator, 'EMOTION_REGULATION_2', 'feedback');
  const submit = (step, key, answer, replay = false) =>
    submitTargetStep(transport, testReadContext, locator, step, key, answer, undefined, undefined, replay);
  const first = await read();
  const observation = buildAllianceReport('EMOTION_REGULATION_2', 'feedback',
    { time: '晚饭后', 'entry.childEmotion': '感觉轻松' }, {}, 0);
  const firstKey = '4'.repeat(32);
  expect(await submit(first, firstKey, observation)).toEqual({ kind: 'uncertain', replay: true });
  const firstSave = await submit(first, firstKey, observation, true);
  expect(firstSave).toMatchObject({ kind: 'saved', step: { targetId: fixtureId(6), progress: observation.progress } });
  const firstRead = await read();
  race = true;
  expect(await submit(firstRead, '5'.repeat(32), observation)).toEqual({ kind: 'changed' });
  const refreshed = await read();
  expect(refreshed.progress).toEqual(observation.progress);
  const secondKey = '6'.repeat(32);
  const secondReceipt = await submit(refreshed, secondKey, observation);
  expect(secondReceipt).toEqual({ kind: 'uncertain', committed: { nodeRevision: 4, targetRevision: 6, targetId: fixtureId(8) } });
  wrongReadbackId = false;
  const secondSave = await submitTargetStep(transport, testReadContext, locator, refreshed, secondKey, observation,
    undefined, secondReceipt.committed);
  expect(secondSave).toMatchObject({ kind: 'saved', step: { targetId: fixtureId(8),
    progress: { entries: [observation.progress.entries[0], observation.progress.entries[0]] } } });
  expect(await submit(refreshed, '7'.repeat(32), observation)).toEqual({ kind: 'changed' });
  expect(await read()).toEqual(secondSave.step);
  const posts = calls.filter(call => call.method === 'POST');
  expect(posts).toHaveLength(4);
  expect(posts[1]).toEqual(posts[0]);
  expect(posts[2].body.expectedTargetRevision).toBe(4);
  expect(posts[3].body.expectedTargetRevision).toBe(5);
  expect(posts[3].body.response.progress.entries).toHaveLength(2);

  target = { ...target, progress: { ...target.progress, entries: Array(64).fill(observation.progress.entries[0]) } };
  const full = await read();
  expect(full).toMatchObject({ kind: 'step', maySubmit: false });
  expect(await submit(full, '8'.repeat(32), observation)).toEqual({ kind: 'unavailable' });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(4);

  target = { ...target, id: fixtureId(9), selectionRevision: 3, revision: 7, progress: null };
  expect(await submit(refreshed, secondKey, observation, true)).toEqual({ kind: 'changed' });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(4);
});

// Exact original release fixture, not fallback production copy.
const originalPurpose = "目标清单的作用：\n\n分析孩子“过度使用手机”这一行为背后的心理需求、动机和获益，在满足心理需求的前提下进行“行为”的替代，简单来说就是如果孩子不用手机，那么家长希望他在多余出来的这些时间做些什么";
const originalMethod = "目标清单以选项的方式列举出来供用户选择，其中有一些是可选项，有一些是必选项，必选项的依据是用户前面的测评结果（用户标签）";
const a3002Version = 'digital-use-a3002-content-v2';
const frozenSource = {
  authorityDocument: 'Docs/V1产品需求.md', authorityDocumentVersion: 'v3.9',
  sourceBlob: '379cb8cfb377924cd21ccfe55baa5aecdf207f5e', sectionHeading: '## 目标清单',
  contentVersion: a3002Version,
};
const exactA3002 = draft => ({ ...draft, content: { ...draft.content, contentVersion: a3002Version,
  provenance: frozenSource, body: originalPurpose,
  question: { ...draft.content.question, text: originalMethod } } });

it('shows the verified original A3002 purpose ahead of the unmodified method and saves the same ten-target catalog only on explicit confirmation', async () => {
  const { transport, calls } = server('RESOLVED', {}, false, exactA3002);
  let definition;
  vi.resetModules();
  vi.stubGlobal('Component', options => { definition = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  try {
    await import('../../apps/miniprogram/pages/action-feedback/selection');
    const panel = { ...definition.methods, data: structuredClone(definition.data), setData(update) { Object.assign(this.data, update); } };
    const template = readFileSync(new URL('../../apps/miniprogram/pages/action-feedback/selection.wxml', import.meta.url), 'utf8');
    panel.configure(transport, testReadContext, locator);
    await panel.openSelection();
    expect(panel.data.view).toMatchObject({ kind: 'catalog', purpose: originalPurpose, question: originalMethod, mandatoryCount: 1, editable: true });
    expect(panel.data.view.targets.map(target => target.code)).toEqual(codes);
    expect(template.match(/\{\{view\.purpose\}\}/g)).toHaveLength(2); // one visibility guard and one text binding
    expect(template.indexOf('{{view.purpose}}')).toBeLessThan(template.indexOf('{{view.question}}'));
    expect(template).not.toContain(originalPurpose);
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    panel.selectTargets({ detail: { value: ['EXERCISE'] } });
    await panel.saveSelection();
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    panel.selectTargets({ detail: { value: ['SLEEP', 'EXERCISE'] } });
    await panel.saveSelection();
    expect(panel.data.view).toMatchObject({ kind: 'catalog', purpose: originalPurpose, question: originalMethod });
    expect(panel.data.view.targets.filter(t => t.selected).map(t => t.code)).toEqual(['SLEEP', 'EXERCISE']);
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(1);
    expect(calls.find(c => c.method === 'POST').body.response).toEqual({
      kind: 'TARGET_SELECTION', confirmed: true, selectedTargets: ['SLEEP', 'EXERCISE'],
    });
  } finally { vi.unstubAllGlobals(); vi.resetModules(); }
});

it.each([
  ['registered old v1', v => { v.content.contentVersion = 'digital-use-node-content-v1'; v.content.provenance = { ...frozenSource, contentVersion: 'family-alliance-product-v1' }; v.content.body = null; }],
  ['top version mismatch', v => { v.content.contentVersion = 'digital-use-node-content-v1'; }],
  ['provenance version mismatch', v => { v.content.provenance = { ...frozenSource, contentVersion: 'family-alliance-product-v1' }; }],
  ['wrong authority source', v => { v.content.provenance = { ...frozenSource, sourceBlob: 'a'.repeat(40) }; }],
  ['wrong authority document', v => { v.content.provenance = { ...frozenSource, authorityDocument: 'isolated' }; }],
  ['wrong authority revision', v => { v.content.provenance = { ...frozenSource, authorityDocumentVersion: 'isolated' }; }],
  ['wrong section', v => { v.content.provenance = { ...frozenSource, sectionHeading: '目标清单' }; }],
  ['wrong origin node', v => { v.node.sourceNodeCode = 'A3001'; }],
  ['wrong body bytes', v => { v.content.body += '\n'; }],
  ['missing body', v => { v.content.body = null; }],
  ['changed original method', v => { v.content.question.text += '\n'; }],
  ['content gap', v => { v.content.missing = [{ contentKind: 'INTEGRATED_TRIAGE_EVIDENCE', authorityRef: 'isolated', reason: 'isolated' }]; }],
])('does not disclose unverified purpose or change old catalog behavior: %s', async (_name, mutate) => {
  const { readTargetSelection } = await import('../../apps/miniprogram/pages/action-feedback/target-selection');
  const transform = draft => { const v = exactA3002(draft); mutate(v); return v; };
  const { transport, calls } = server('RESOLVED', {}, false, transform);
  const without = server('RESOLVED', {}, false, draft => { const v = transform(draft); v.content.body = null; return v; });
  const actual = await readTargetSelection(transport, testReadContext, locator);
  expect(actual).not.toHaveProperty('purpose');
  expect(actual).toEqual(await readTargetSelection(without.transport, testReadContext, locator));
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('clears a previous purpose on denied or wrong-case refresh and rejects a late response after the native owner is cleared', async () => {
  let definition;
  vi.stubGlobal('Component', value => { definition = value; });
  vi.resetModules();
  try {
    await import('../../apps/miniprogram/pages/action-feedback/selection');
    let denyCase = false;
    const first = server('RESOLVED', {}, false, draft => {
      const v = exactA3002(draft);
      if (denyCase) v.caseId = fixtureId(8);
      return v;
    });
    const panel = { ...definition.methods, data: structuredClone(definition.data), setData(update) { Object.assign(this.data, update); } };
    panel.configure(first.transport, testReadContext, locator);
    await panel.openSelection();
    expect(panel.data.view.purpose).toBe(originalPurpose);
    denyCase = true;
    await panel.openSelection();
    expect(panel.data.view).toEqual({ kind: 'unavailable' });
    panel.configure(server('RESOLVED', { [nodePath]: () => [404, { code: 'CASE_NOT_FOUND', message: 'isolated' }] }).transport, testReadContext, locator);
    await panel.openSelection();
    expect(panel.data.view).toEqual({ kind: 'unavailable' });
    let release;
    const delayed = server('RESOLVED', {}, false, exactA3002, (path, complete) => {
      if (path === nodePath) release = complete;
      else queueMicrotask(complete);
    });
    panel.configure(delayed.transport, testReadContext, locator);
    const pending = panel.openSelection();
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    panel.clear();
    release();
    await pending;
    expect(panel.data.view).toEqual({ kind: 'hidden' });
    expect(delayed.calls.every(call => call.method === 'GET')).toBe(true);
  } finally { vi.unstubAllGlobals(); vi.resetModules(); }
});
