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

// Exact replay fixture only: BE authority 8eb660cd L2142–2160 and old A3000 body.
const a3000OriginalPrinciples = "1.  为了帮助孩子养成良好的使用手机的习惯，所有家庭成员需要共同参与、互相配合。达成“一致”意见比选择“正确”的意见更重要。哪怕最终的选择（决定）在你看来不是最好的，但是为了达成一致，你也可以先做出让步和妥协。这一点非常重要。\n\n2.  家长需要处理好自己的情绪并且为孩子提供情绪支持。\n\n3.  家长需要规范自身使用手机的习惯\n\n4.  家长需要用协商的方式或者孩子的同意和认可，而不是用命令的方式强制孩子执行\n\n5.  对于那些主要由妈妈负责管教孩子，爸爸忙于工作的家庭，爸爸需要尽可能的参与，至少需要了解这个家庭联盟并且配合其他人。祖父母也需要了解和配合。\n\n可以尝试的一些家庭规则：\n\n在家庭的某些区域，手机不能进入。比如洗手间，厨房，或者餐厅\n\n在某些场合，所有人都不能使用手机，比如餐桌上吃饭的时候，但是如果有来点可以离开餐桌接电话\n\n每周抽出一个特定的时段，比如每周半天或者一天时间，全家人不用手机，接电话除外\n\n用手机的时候就专门使用手机，不要一边玩手机一边做其他的事情";
const a3000OriginalHints = [
  "1.  情绪是沟通的基础。家长不仅要关注表面上的情绪，还要关注表面情绪背后的深层情绪。比如说家长和孩子商量事情的时候，孩子表现的不耐烦。不耐烦只是表面的情绪，更深层的可能是孩子对困难的担忧。解决的方法是多听少说，尽量让孩子多说。孩子如果不愿意说，通常是处于对家长的不信任，认为说了也没有用。",
  "    2）制订计划的时候需要取得孩子的同意。如果孩子不同意怎么办： 第一种方案是商量和折中，各让一步；第二种方案是使用奖励措施；第三种方案是暂时搁置，以后再说",
  "    3）如何判断孩子的同意是一种敷衍还是一种认真的同意：尽量把事情说得更具体，具体的时间、具体的做法。\n\n    对家长的试探：有时候孩子会故意试探家长的底线，试探的方式就是“言行不一”，先答应下来，然后又不去做。所以家长一定要保持自身的言行一致，说到做到。不要说大话，不要给出虚假承诺，不要滥用缓兵之计，不要威胁，也不要诱惑。",
  "    4）家庭成员需要协调一致。达成一致比争论谁对谁错更重要。无法达成一致时可以暂时搁置，以后再说。",
  "    5）保持言行一致，保持情绪的稳定，如果家长经常受到自身情绪的干扰，可以参考我们的情绪模块。",
  "    6）说到做不到的后果：如果家长答应了孩子一些事情，事后又变卦，这还不如答应，如果做不到就不要承诺，在做出决定之前要充分评估自己能否做到，以及如何去做，具体的措施，越具体越好。\n\n    一码事归一码事，不要追加条件。例1，家长答应了孩子写完作业就可以玩手机，孩子写完作业了，家长一看时间还早，就要求孩子先做家务，做完家务再玩手机。这就是典型的说到没做到。“做家务”是一个追加的条件。\n\n    例2：家长答应孩子每天背诵半小时语文，奖励暑假旅游。孩子坚持了一学期每天背诵，但是期末考试语文成绩不好，家长一气之下取消了旅游。这是典型的说到没做到。如果孩子做到了，而家长一开始的时候就没有提出把考试成绩作为条件，那么就应该兑现奖励。\n\n    注意：家长对孩子提出要求时，要尽量具体到行为，而不要把成绩（结果）作为要求。因为结果有不确定性，而行为有更多可控性。结果和好的行为习惯不一定有必然关联（有的人会作弊投机取巧），但是具体的行为是养成好的行为习惯的基础。"
];
const a3000V2Body = a3000OriginalPrinciples + '\n\n自我评估提示：\n\n' + a3000OriginalHints.join('\n\n');
const a3000V2Version = 'digital-use-a3000-content-v2';
const a3000V2Provenance = {
  authorityDocument: 'Docs/V1产品需求.md', authorityDocumentVersion: 'v3.9',
  sourceBlob: '8eb660cd905d8fba4b52fe0f74bbc214b3113117',
  sectionHeading: '家庭手机使用联盟', contentVersion: a3000V2Version,
};
const a3000V2Content = {
  nodeCode: 'A3000', contentVersion: a3000V2Version, availability: 'AVAILABLE',
  authorityKind: 'PRODUCT_FROZEN', provenance: a3000V2Provenance,
  body: a3000V2Body, question: null, missing: [],
};
const a3000V2Node = { ...assessmentNode.node, nodeCode: 'A3000', sourceNodeCode: 'A3000', status: 'AVAILABLE' };
const a3000V2Step = { ...assessmentNode, activeNodes: [a3000V2Node], node: a3000V2Node,
  reachableNodes: [{ ...assessmentNode.reachableNodes[0], nodeCode: 'A3000', sourceNodeCode: 'A3000' }],
  content: a3000V2Content };
const a3000Path = base + '/scene/nodes/A3000';
const nodeEvent = { currentTarget: { dataset: { node: 'A3000' } } };
const questionEvent = index => ({ currentTarget: { dataset: { index } } });
async function mountedV2(t, testServer) {
  vi.resetModules();
  t.onTestFinished(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  let definition;
  vi.stubGlobal('Component', value => { definition = value; });
  await import('../../apps/miniprogram/pages/action-feedback/preparation');
  const child = { ...definition.methods, data: structuredClone(definition.data),
    setData(changes, callback) { Object.assign(this.data, changes); callback?.(); } };
  child.configure(testServer.transport, testReadContext, locator);
  await child.openPreparation(nodeEvent);
  return child;
}
it('shows each precise released original explanation only after a separate read; no answer or write changes', async t => {
  const f = server({ [a3000Path]: () => [200, a3000V2Step] });
  const child = await mountedV2(t, f);
  expect(child.data.view.body).toBe(a3000OriginalPrinciples);
  expect(child.data.view.hintAvailable).toBe(true);
  for (let i = 0; i < 6; i++) {
    child.showQuestion(questionEvent(i));
    expect(child.data.hintText).toBe('');
    const before = f.calls.length;
    await child.toggleHint();
    expect(child.data.hintText).toBe(a3000OriginalHints[i]);
    expect(f.calls.slice(before).map(c => c.path)).toEqual([
      '/api/v1/me', '/api/v1/families/current', '/api/v1/cases', base, a3000Path,
    ]);
    await child.toggleHint();
    expect(child.data.hintText).toBe('');
  }
  expect(Object.values(child.data.answers)).toEqual(Array(6).fill('NOT_COLLECTED'));
  expect(f.calls.every(call => call.method === 'GET')).toBe(true);
  expect(JSON.stringify(child.data)).not.toContain(a3000OriginalHints[5]);
});
it.each([
  { contentVersion: 'unexpected-version' },
  { provenance: { ...a3000V2Provenance, contentVersion: 'unexpected-version' } },
  { provenance: { ...a3000V2Provenance, sectionHeading: '建立家庭手机使用联盟的原则和注意事项' } },
  { provenance: { ...a3000V2Provenance, authorityDocumentVersion: 'wrong' } },
  { provenance: { ...a3000V2Provenance, sourceBlob: 'b'.repeat(40) } },
  { body: a3000V2Body.slice(0, -13) },
  { body: a3000V2Body.replace('    6）', '    5）') },
  { body: a3000V2Body + '\n\n自我评估提示：\n\nother' },
  { body: a3000V2Body.replace('    3）', '    6）') },
])('does not disclose an unchecked version, source, order or truncated new body', async (change) => {
  const { readPreparation } = await import('../../apps/miniprogram/pages/action-feedback/preparation-reader');
  const f = server({ [a3000Path]: () => [200, { ...a3000V2Step, content: { ...a3000V2Content, ...change } }] });
  const read = await readPreparation(f.transport, testReadContext, locator, 'A3000');
  expect(read.kind).toBe('step');
  expect(read.maySubmit).toBe(true); // no new hint-dependent answer restriction
  expect(read.hintAvailable).not.toBe(true);
  expect(read.body).not.toContain(a3000OriginalHints[0]);
  expect(read.body).not.toContain(a3000OriginalHints[5]);
});
it('does not require the new content version for original authorized self-assessment', async () => {
  const { readPreparation } = await import('../../apps/miniprogram/pages/action-feedback/preparation-reader');
  const oldVersion = 'digital-use-node-content-v1';
  const f = server({ [a3000Path]: () => [200, { ...a3000V2Step, content: {
    ...a3000V2Content, contentVersion: oldVersion,
    provenance: { ...a3000V2Provenance, contentVersion: oldVersion, sectionHeading: '建立家庭手机使用联盟的原则和注意事项' }, body: a3000OriginalPrinciples,
  } }] });
  const read = await readPreparation(f.transport, testReadContext, locator, 'A3000');
  expect(read).toMatchObject({ kind: 'step', body: a3000OriginalPrinciples, maySubmit: true });
  expect(read.hintAvailable).not.toBe(true);
});
it('clears old hint with withdrawal, session change, cancelled read and review gestures; retains draft answers', async t => {
  let response = [200, a3000V2Step];
  const f = server({ [a3000Path]: () => response });
  const child = await mountedV2(t, f);
  child.answerQuestion({ currentTarget: { dataset: { question: 'emotionAttention' } }, detail: { value: 'YES' } });
  await child.toggleHint();
  expect(child.data.hintText).toBe(a3000OriginalHints[0]);
  child.openReview();
  expect(child.data.hintText).toBe('');
  child.closeReview();
  response = [403, { code: 'FORBIDDEN', message: 'synthetic denial' }];
  await child.toggleHint();
  expect(child.data.hintText).toBe('');
  expect(child.data.hintLoading).toBe(false);
  response = [200, a3000V2Step];
  const pending = child.toggleHint();
  child.showQuestion(questionEvent(1));
  await pending;
  expect(child.data.hintText).toBe('');
  await child.toggleHint();
  expect(child.data.hintText).toBe(a3000OriginalHints[1]);
  expect(child.data.answers.emotionAttention).toBe('YES');
  child.clear();
  expect(child.data.hintText).toBe('');
  expect(child.data.view.kind).toBe('hidden');
  expect(f.calls.every(c => c.method === 'GET')).toBe(true);
});
