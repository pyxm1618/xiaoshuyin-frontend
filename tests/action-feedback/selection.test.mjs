import { expect, it, vi } from 'vitest';
import { account, caseId, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';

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

const assessmentScene = { ...subject, currentNode: availableNode, nodes: [availableNode] };
const assessmentNode = {
  ...subject,
  node: availableNode,
  targetCatalog: null,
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

function server(status = 'RESOLVED', overrides = {}, loseReceipt = false) {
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
    [nodePath]: () => [200, draft()],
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
    queueMicrotask(() => req.success({ statusCode, header: { 'content-type': 'application/json' }, data: JSON.stringify(payload) }));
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

it('completes official self-assessment and communication as separate paths through the alliance parent', async () => {
  const registrations = [];
  vi.stubGlobal('Component', options => { registrations.push(options); });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    await import('../../apps/miniprogram/pages/action-feedback/index');
    await import('../../apps/miniprogram/pages/action-feedback/preparation');
    const [parent, preparation] = registrations;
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
    const { transport } = server('RESOLVED', routes);
    const mount = (definition, selectComponent = () => undefined) => ({ ...definition.methods, data: definition.data, selectComponent,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } });
    const child = mount(preparation);
    mount(parent, id => id === '#alliance-preparation' ? child : undefined).configure(transport, testReadContext, locator);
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
    mount(parent, id => id === '#alliance-preparation' ? reopened : undefined).configure(transport, testReadContext, locator);
    await reopened.openPreparation({ currentTarget: { dataset: { node: 'A3000' } } });
    expect(reopened.data.view.latestOwn).toMatchObject({ revision: 2, createdAt: expect.stringContaining('2026-12-11') });
    expect(reopened.data.assessing).toBe(false);
    reopened.startAssessment();
    expect(reopened.data.assessing).toBe(true);
    expect(reopened.data.answers.emotionAttention).toBe('NOT_COLLECTED');
    const unproved = mount(preparation);
    mount(parent, id => id === '#alliance-preparation' ? unproved : undefined).configure(transport, { ...testReadContext }, locator);
    await unproved.openPreparation({ currentTarget: { dataset: { node: 'A3000' } } });
    expect(unproved.data.view.latestOwn).toBeNull();
    expect(writes).toHaveLength(3);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('defines a current time-management target and opens official help without skipping stage authority', async () => {
  const { readTargetStep, submitTargetStep } = await import('../../apps/miniprogram/pages/action-feedback/target-step');
  let target = { id: family, targetCode: 'TIME_MANAGEMENT', selected: true, selectionRevision: 2, revision: 1,
    concreteTargetText: null, progress: null, feasibility: null, progressEvidenceRefs: [], helpHistoryRefs: [],
    sourceRefs: [], createdAt: date };
  const revisions = { A3090: 1, A3093: 1 };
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
    routes[base + '/scene/nodes/' + nodeCode + '/responses'] = ({ body }) => {
      revisions[nodeCode]++;
      target = { ...target, revision: target.revision + 1, ...(nodeCode === 'A3090'
        ? { concreteTargetText: body.response.concreteTargetText }
        : { helpHistoryRefs: [{ nodeCode, scenePackageVersion: 'v1', interactionRefs: [], helpOrReentryRefs: [],
          authorityRefs: [], evidenceRefs: [] }] }) };
      return [200, { ...assessmentScene, nodes: [node()], reachableNodes, targetSelectionRevision: 2, targets: [target] }];
    };
  }
  const { transport, calls } = server('RESOLVED', routes);
  const definition = await readTargetStep(transport, testReadContext, locator, 'TIME_MANAGEMENT', 'define');
  expect(definition).toMatchObject({ kind: 'step', nodeCode: 'A3090', maySubmit: true, body: null });
  const saved = await submitTargetStep(transport, testReadContext, locator, definition, 'a'.repeat(32), '提前写下明天安排');
  expect(saved).toMatchObject({ kind: 'saved', step: { currentText: '提前写下明天安排' } });
  const help = await readTargetStep(transport, testReadContext, locator, 'TIME_MANAGEMENT', 'help');
  expect(help).toMatchObject({ kind: 'step', nodeCode: 'A3093', body: '隔离的正式帮助正文', targetRevision: 2 });
  expect(await submitTargetStep(transport, testReadContext, locator, help, 'b'.repeat(32), '')).toMatchObject({ kind: 'saved' });
  expect(calls.filter(call => call.method === 'POST').map(call => call.body)).toMatchObject([
    { expectedTargetRevision: 1, expectedSelectionRevision: 2, response: { kind: 'TARGET_DEFINITION', concreteTargetText: '提前写下明天安排' } },
    { expectedTargetRevision: 2, expectedSelectionRevision: 2, response: { kind: 'HELP', action: 'VIEWED' } },
  ]);
});

it('records and rereads time-management feasibility and progress through the alliance parent', async () => {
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
      const node = () => ({ ...assessmentNode.node, nodeCode, sourceNodeCode: nodeCode, revision,
        status: revision > 1 ? 'COMPLETED' : 'AVAILABLE' });
      const reachableNodes = [{ ...assessmentNode.reachableNodes[0], nodeCode, sourceNodeCode: nodeCode, entryModes: ['USER_INITIATED'] }];
      routes[base + '/scene/nodes/' + nodeCode] = () => [200, { ...assessmentNode, node: node(), reachableNodes,
        targetSelectionRevision: 2, targets: [selected], content: { ...assessmentNode.content, nodeCode,
          missing: [{ contentKind: 'NODE_CONTENT_NOT_REGISTERED', authorityRef: 'v1', reason: 'no registered formatted content' }] } }];
      routes[base + '/scene/nodes/' + nodeCode + '/responses'] = ({ body }) => {
        revision++;
        const { feasibility, progress } = body.response;
        selected = { ...selected, revision: selected.revision + 1, ...(feasibility ? { feasibility } : { progress }) };
        return [200, { ...assessmentScene, nodes: [node()], reachableNodes, targetSelectionRevision: 2, targets: [selected] }];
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
    expect(child.data.message).toBe('已核对这次可行性记录。');
    expect(child.data.previousFields.some(row => row.value === '7')).toBe(true);
    parent.openTarget({ currentTarget: { dataset: { code: 'TIME_MANAGEMENT', stage: 'feedback' } } });
    await vi.waitFor(() => expect(child.data.view).toMatchObject({ kind: 'step', stage: 'feedback' }));
    await child.saveTargetStep({ detail: { value: { taskPlan: '今天只完成了一部分', 'userObservation.challengeResistance': '回家晚' } } });
    expect(child.data.message).toBe('已核对这次进展记录。');
    expect(child.data.previousFields.some(row => row.value === '回家晚')).toBe(true);
    expect(calls.filter(call => call.method === 'POST').map(call => call.body.response)).toMatchObject([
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
