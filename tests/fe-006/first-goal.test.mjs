import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { caseId, date, overview, returnSummary, testReadContext } from '../family-entry/fixtures.mjs';

const { accountId, personId, familyId } = testReadContext;
const casePath = '/api/v1/cases/' + caseId;
const locator = { caseId, version: 2 };
const formulationId = 'f0000000-0000-4000-8000-000000000005';
const messageId = 'f0000000-0000-4000-8000-000000000006';
const goalId = 'f0000000-0000-4000-8000-000000000007';
const previous = { type: 'PACKAGE', key: 'DIGITAL_USE', version: 'v1' };
const deletionPath = '/api/v1/data-requests';
const deletionReceipt = { id: 'f0000000-0000-4000-8000-000000000009', type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE',
  submittedAt: date, statusAtSubmission: 'PENDING' };
const observation = '这周一到周三，睡前关屏以后我们有两次争执。';
const binding = { state: 'AVAILABLE', formulationId, formulationVersion: 3 };
const evidence = { type: 'DIALOGUE_MESSAGE', id: messageId };
const values = ['共同商量睡前关屏', '记有无争执', '一周', '我先听完孩子的意见', '留出必要的学习联系', '下周一回顾'];

function server(options = {}) {
  const calls = [];
  let version = locator.version;
  let phase = 'GOALS';
  let goal = { state: 'ABSENT' };
  let message;
  let goalWrite;
  let deletionWrite;
  let loseReadback = options.loseReadback;
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const path = new URL(request.url).pathname;
    const body = request.data && JSON.parse(request.data);
    const key = request.header['Idempotency-Key'];
    calls.push({ path, method: request.method, body, key, ifMatch: request.header['If-Match'] });
    let reply;
    if (options.preflightFailure && path.endsWith(options.preflightFailure.endpoint)) {
      const { kind } = options.preflightFailure;
      delete options.preflightFailure;
      queueMicrotask(() => kind === 'timeout'
        ? request.fail({ errMsg: 'request:fail timeout' })
        : request.success({ statusCode: 500, data: JSON.stringify({
          code: 'INTERNAL_ERROR', message: 'isolated preflight read failure',
        }), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    }
    if (path === '/api/v1/me') reply = options.expired
      ? [401, { code: 'UNAUTHENTICATED', message: 'synthetic expiry' }]
      : [200, { account: { id: options.otherAccount ?? accountId, status: 'ACTIVE', createdAt: date },
        person: { id: personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    else if (path === '/api/v1/families/current') reply = [200, { id: familyId, createdAt: date, isManager: !options.noManager }];
    else if (path === '/api/v1/cases') {
      if (options.changedVersion) {
        version++;
        options.changedVersion = false;
      }
      reply = [200, { items: [{ ...overview, status: 'OPEN', id: options.otherCase ?? caseId, version, phase }] }];
    }
    else if (path === casePath) reply = [200, { ...overview, status: 'OPEN', version, phase }];
    else if (path.endsWith('/return-summary')) reply = [200, returnSummary({ ...overview, status: 'OPEN', version, phase })];
    else if (path.endsWith('/reviews')) reply = [200, { view: 'VOLUNTARY_PAUSE', state: 'UNAVAILABLE' }];
    else if (path.endsWith('/plans/current-draft')) reply = [200, { state: 'UNAVAILABLE' },
      { ETag: '"case-v' + version + '"', 'Cache-Control': 'no-store' }];
    else if (path.endsWith('/interventions')) {
      const option = { definitionId: 'f0000000-0000-4000-8000-000000000008', definitionVersion: 1,
        contentHash: 'a'.repeat(64), interventionCode: 'ISOLATED', rationale: '隔离验证用目录条目' };
      reply = [200, { caseId, caseVersion: version, goal: { id: goalId, version: 1 },
        ...(options.released ? { availability: 'AVAILABLE', reasonCode: null, options: [option] }
          : { availability: 'UNAVAILABLE', reasonCode: 'NO_RELEASED_INTERVENTION', options: [] }) }];
    } else if (path.endsWith('/problem-formulations/current')) reply = [200, { caseVersion: version, current: {
      id: formulationId, caseId, version: 3, status: 'CONFIRMED', reviewState: 'CURRENT',
      primaryProblem: { text: '晚间家庭冲突', evidenceRefs: [evidence] }, keyFactors: [], evidenceRefs: [evidence],
      unknowns: [], conflicts: [], sceneFit: 'DIGITAL_USE', alternativeExplanations: [], reassessmentConditions: [],
      exitConditions: [], dependencyRefs: options.dependencies ?? [previous], supersedesVersion: null,
      userResponse: null, confirmedBy: personId, confirmedAt: date, createdAt: date, updatedAt: date,
    } }];
    else if (path.endsWith('/goals/current') && goal.state === 'PRESENT' && loseReadback) {
      loseReadback = false;
      reply = [500, { code: 'INTERNAL_ERROR', message: 'isolated failed readback' }];
    } else if (path.endsWith('/goals/current')) reply = [200, {
      caseId, caseVersion: version, currentFormulation: { ...binding, status: 'CONFIRMED', reviewState: 'CURRENT' },
      goal, save: options.noSave || phase !== 'GOALS' ? { decision: 'BLOCKED' }
        : { decision: 'ALLOWED', basis: { caseVersion: version, formulationId, formulationVersion: 3 } },
      confirm: options.noConfirm || phase !== 'GOALS' || goal.state === 'ABSENT' ? { decision: 'BLOCKED' }
        : { decision: 'ALLOWED', basis: { caseVersion: version, goalId, goalVersion: 1 } },
    }];
    else if (path.endsWith('/messages')) {
      if (!message) {
        message = { key, body };
        if (!options.messageLost) reply = [201, { id: messageId, caseId, recordedAt: date }];
      } else {
        expect({ key, body }).toEqual(message);
        reply = [201, { id: messageId, caseId, recordedAt: date }];
      }
    } else if (path === deletionPath) {
      if (deletionWrite) {
        expect({ key, body }).toEqual(deletionWrite);
        reply = [200, deletionReceipt];
      } else {
        deletionWrite = { key, body };
        if (!options.deletionReceiptLost) reply = [201, deletionReceipt];
      }
    } else if (body.operation === 'SAVE') {
      if (options.saveConflict) {
        version++;
        reply = [409, { code: 'STALE_CASE_VERSION', message: 'isolated conflicting update' }];
      } else if (options.saveLostBeforeWrite && !goalWrite) {
        goalWrite = { key, body };
      } else {
        if (goalWrite) expect({ key, body }).toEqual(goalWrite);
        const { operation, problemFormulationId, problemFormulationVersion, ...fields } = body;
        const wrap = value => ({ state: 'AVAILABLE', value });
        goal = { state: 'PRESENT', goalId, goalVersion: 1, lifecycleStatus: 'ACTIVE', confirmationState: 'UNCONFIRMED',
          reviewState: 'CURRENT', boundFormulation: binding, confirmation: { state: 'UNAVAILABLE' },
          content: wrap({ ...fields, baselineRefs: wrap(fields.baselineRefs),
            dependencyRefs: wrap([...fields.dependencyRefs].reverse()), participantResponsibilities: wrap(fields.participantResponsibilities) }) };
        version++;
        if (!options.saveLostAfterWrite) reply = [201, { operation, goalId, goalVersion: 1, caseVersion: version,
          phase, confirmationState: 'UNCONFIRMED' }];
      }
    } else if (body.operation === 'CONFIRM') {
      version++;
      phase = 'PLANNING';
      goal = { ...goal, confirmationState: 'CONFIRMED', confirmation: { state: 'AVAILABLE', confirmedBy: personId, confirmedAt: date } };
      if (!options.confirmLost) reply = [200, { operation: 'CONFIRM', goalId, goalVersion: 1, caseVersion: version, phase,
        confirmationState: 'CONFIRMED', confirmedBy: personId, confirmedAt: date }];
    }
    const deliver = path.endsWith('/return-summary') && options.holdSummary ? options.holdSummary : queueMicrotask;
    deliver(() => reply
      ? request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json', ...reply[2] } })
      : request.fail({ errMsg: 'request:fail timeout' }));
    return { abort() {} };
  } } });
  return { transport, calls, writes: () => calls.filter(call => call.method === 'POST') };
}

async function mountGoal(options) {
  let registered;
  let random = 0;
  vi.stubGlobal('Component', component => { registered = component; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(++random).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const { transport, writes, calls } = server(options);
  const panel = { ...registered.methods, data: registered.data, setData(patch) { this.data = { ...this.data, ...patch }; } };
  panel.configure(transport, testReadContext, locator);
  await panel.loadGoal();
  return { panel, writes, calls, hide: () => registered.pageLifetimes.hide.call(panel) };
}

async function nativePanel(options) {
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  return { panel, writes };
}

function fillGoal(panel) {
  panel.openDraft();
  values.forEach((value, index) => panel.updateDraft({ detail: { value }, currentTarget: { dataset: { index } } }));
  panel.considerDraft();
  panel.updateBaseline({ detail: { value: observation } });
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('records the caregiver’s current observation, saves a distinct first version, then separately confirms it', async () => {
  const { panel, writes } = await nativePanel();
  expect(panel.data.view).toMatchObject({ firstSaveOffered: true, canConfirm: false });
  expect(writes()).toEqual([]);
  await panel.submitFirstGoal();
  expect(writes()).toEqual([]);
  await panel.submitBaseline();
  expect(panel.data.baseline).toEqual({ content: observation, status: 'recorded', recordedAt: date,
    deletion: { status: 'available' } });
  expect(writes().map(call => call.body)).toEqual([{ content: observation }]);
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.notice).toBe('已保存第 1 版目标，仍待你另行确认。');
  const [recorded, saved] = writes();
  expect(writes()).toHaveLength(2);
  expect(recorded.path).toBe(casePath + '/messages');
  expect(saved.key).not.toBe(recorded.key);
  expect(saved.ifMatch).toBe('"case-v2"');
  expect(saved.body).toMatchObject({ operation: 'SAVE', problemFormulationId: formulationId, problemFormulationVersion: 3,
    baselineRefs: [evidence], dependencyRefs: [previous, { type: 'EVIDENCE', evidence }],
    parentActions: [values[3]], participantResponsibilities: [] });
  await panel.submitConfirmation();
  expect(writes()).toHaveLength(2);
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(panel.data.notice).toBe('已核实你确认了第 1 版目标。');
  expect(writes()[2]).toMatchObject({ path: casePath + '/goals', ifMatch: '"case-v3"', body: { operation: 'CONFIRM', goalVersion: 1 } });
});

it('refreshes once on the confirmed understanding event and preserves edits until an explicit reload', async () => {
  const { panel, calls } = await mountGoal();
  const initial = structuredClone(calls);
  expect(initial.some(call => call.path === casePath + '/goals/current')).toBe(true);
  const first = panel.loadGoalOnly();
  expect(panel.data.view.kind).toBe('loading');
  await Promise.all([first, panel.loadGoalOnly()]);
  expect(calls).toEqual([...initial, ...initial]);
  fillGoal(panel);
  panel.openDraft();
  expect(panel.data.draft.stage).toBe('editing');
  await expectReentryUnchanged(panel, calls);
  panel.deferDraft();
  expect(panel.data.draft.stage).toBe('deferred');
  await expectReentryUnchanged(panel, calls);
  await panel.loadGoal();
  expect(calls).toEqual([...initial, ...initial, ...initial]);
  expect(panel.data.draft).toBeNull();
  expect(panel.data.baseline.content).toBe('');
});

it('ignores a late goal read after hiding the page', async () => {
  const { panel, hide } = await mountGoal();
  const first = panel.loadGoalOnly();
  hide();
  await first;
  expect(panel.data.view.kind).toBe('hidden');
  expect(panel.data.draft).toBeNull();
});

async function expectReentryUnchanged(panel, calls) {
  const before = structuredClone({ view: panel.data, calls });
  await panel.loadGoalOnly();
  expect({ view: panel.data, calls }).toEqual(before);
}

it('reuses the exact baseline and goal commands after an uncertain receipt', async () => {
  const { panel, writes, calls } = await mountGoal({ messageLost: true, saveLostBeforeWrite: true });
  await panel.loadGoalOnly();
  fillGoal(panel);
  await expectReentryUnchanged(panel, calls);
  const recording = panel.submitBaseline();
  expect(panel.data.working).toBe(true);
  const beforeTap = structuredClone({ view: panel.data, calls });
  const repeated = panel.loadGoalOnly();
  expect({ view: panel.data, calls }).toEqual(beforeTap);
  await Promise.all([recording, repeated]);
  expect(panel.data.baseline.status).toBe('unknown');
  await expectReentryUnchanged(panel, calls);
  panel.updateBaseline({ detail: { value: '不能替换原请求' } });
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
  await panel.submitBaseline();
  expect(panel.data.baseline.status).toBe('recorded');
  await expectReentryUnchanged(panel, calls);
  expect(writes()[1]).toEqual(writes()[0]);
  await panel.submitFirstGoal();
  expect(panel.data.firstSavePending).toBe(true);
  await expectReentryUnchanged(panel, calls);
  await panel.submitFirstGoal();
  expect(writes()[3]).toEqual(writes()[2]);
  expect(panel.data.notice).toBe('已保存第 1 版目标，仍待你另行确认。');
});

it('shows a matching saved version without attributing a lost receipt to the current request', async () => {
  const { panel, writes } = await nativePanel({ saveLostAfterWrite: true, noConfirm: true });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.view).toMatchObject({ goal: { version: 1, status: '待确认' }, canConfirm: false });
  expect(panel.data.notice).toBe('当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。');
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
});

it('recovers a previously saved first version by reading after both the receipt and initial readback fail', async () => {
  const { panel, writes } = await nativePanel({ saveLostAfterWrite: true, loseReadback: true });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.firstSavePending).toBe(true);
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(panel.data.notice).toBe('当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。');
  expect(panel.data.view).toMatchObject({ goal: { version: 1, status: '待确认' } });
});

it.each([{ noSave: true }, { noManager: true }, { dependencies: [{ type: 'POLICY', key: 'p', version: 'v1' }] }])(
  'does not record or save without an authorized exact goal and supported dependency bundle', async options => {
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    await panel.submitFirstGoal();
    expect(writes()).toHaveLength(0);
  },
);

it.each([{ changedVersion: true }, { otherCase: 'f0000000-0000-4000-8000-000000000010' }])(
  'keeps the independent recorded observation and stops a stale or switched case before SAVE', async change => {
    const options = {};
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    expect(panel.data.baseline.status).toBe('recorded');
    Object.assign(options, change);
    await panel.submitFirstGoal();
    expect(writes()).toHaveLength(1);
    expect(panel.data.notice).toContain('暂未提交目标');
    expect(panel.data.baseline.content).toBe('');
    if (change.changedVersion) expect(panel.data.notice).toContain('情况已记录');
    else expect(panel.data.notice).not.toContain('情况已记录');
  },
);

it('retires entered text and its unknown receipt when the user leaves or changes session', async () => {
  const { panel, writes } = await nativePanel({ messageLost: true });
  await panel.submitBaseline();
  expect(panel.data.baseline).toMatchObject({ status: 'unknown', content: observation });
  panel.clear();
  expect(panel.data.baseline).toEqual({ status: 'editing', content: '' });
  expect(panel.data.draft).toBeNull();
  expect(panel.data.firstSavePending).toBe(false);
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
});

it('lets a new draft select its own observation after the previous draft is discarded', async () => {
  const { panel, writes } = await nativePanel();
  await panel.submitBaseline();
  panel.discardDraft();
  expect(panel.data.notice).toContain('已记录在原问题');
  expect(panel.data.baseline).toEqual({ status: 'editing', content: '' });
  panel.openDraft();
  panel.updateBaseline({ detail: { value: '新一轮的独立观察' } });
  expect(panel.data.baseline).toEqual({ status: 'editing', content: '新一轮的独立观察' });
  expect(writes()).toHaveLength(1);
});

it('preserves the recorded fact after SAVE is refused for a concurrent case update', async () => {
  const { panel, writes } = await nativePanel({ saveConflict: true });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(panel.data.notice).toContain('已记录在当前问题下。本次目标未保存');
  expect(panel.data.baseline.content).toBe('');
});

it.each([
  ['/goals/current', 'timeout'],
  ['/goals/current', '500'],
  ['/problem-formulations/current', 'timeout'],
  ['/problem-formulations/current', '500'],
])('retains the draft and recorded observation when first SAVE preflight %s returns %s', async (endpoint, kind) => {
  const options = {};
  const { panel, writes } = await nativePanel(options);
  await panel.submitBaseline();
  const draft = structuredClone(panel.data.draft);
  const baseline = structuredClone(panel.data.baseline);
  options.preflightFailure = { endpoint, kind };
  await panel.submitFirstGoal();
  expect(panel.data.draft).toEqual(draft);
  const { deletion, ...recorded } = baseline;
  expect(deletion).toEqual({ status: 'available' });
  expect(panel.data.baseline).toEqual(recorded);
  expect(panel.data.firstSavePending).toBe(true);
  expect(panel.data.notice).toContain('目标尚未提交');
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);

  await panel.submitFirstGoal();
  expect(panel.data.notice).toBe('已保存第 1 版目标，仍待你另行确认。');
  expect(writes()).toHaveLength(2);
  expect(writes()[1]).toMatchObject({ path: casePath + '/goals', key: '02'.repeat(16),
    body: { operation: 'SAVE', baselineRefs: [evidence], targetDescription: values[0],
      observationMethod: values[1], observationWindow: values[2], parentActions: [values[3]],
      protectiveConditions: [values[4]], reviewPoint: values[5] } });
});

it.each([{ noManager: true }, { otherCase: 'f0000000-0000-4000-8000-000000000010' }, { changedVersion: true }])(
  'rechecks authority and the original binding on retry after preflight failure', async change => {
    const options = {};
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    options.preflightFailure = { endpoint: '/goals/current', kind: '500' };
    await panel.submitFirstGoal();
    expect(panel.data.firstSavePending).toBe(true);
    Object.assign(options, change);
    await panel.submitFirstGoal();
    expect(panel.data.draft).toBeNull();
    expect(panel.data.baseline.content).toBe('');
    expect(panel.data.firstSavePending).toBe(false);
    expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
    if (change.changedVersion) expect(panel.data.notice).toContain('情况已记录');
    else expect(panel.data.notice).not.toContain('情况已记录');
  },
);

it.each([false, true])('uses only the observation receipt and a separate key for an explicitly requested deletion, lost receipt %s', async deletionReceiptLost => {
  const { panel, writes } = await nativePanel({ deletionReceiptLost });
  await panel.submitBaselineDeletion();
  expect(writes()).toEqual([]);
  await panel.submitBaseline();
  expect(panel.data.baseline.deletion).toEqual({ status: 'available' });
  expect(JSON.stringify(panel.data.baseline)).not.toContain(messageId);
  panel.chooseBaselineDeletion();
  panel.cancelBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes()).toHaveLength(1);
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes()[1]).toMatchObject({ path: deletionPath, key: '02'.repeat(16), ifMatch: undefined,
    body: { type: 'DELETE', scope: { kind: 'OWN_DIALOGUE_MESSAGE', caseId, messageId } } });
  if (deletionReceiptLost) {
    expect(panel.data.baseline.deletion).toEqual({ status: 'unknown' });
    await panel.submitBaselineDeletion();
    expect(writes()[2]).toEqual(writes()[1]);
  }
  expect(panel.data.baseline.deletion).toEqual({ status: 'received', submittedAt: date });
  await panel.submitFirstGoal();
  expect(writes().at(-1)).toMatchObject({ path: casePath + '/goals', key: '03'.repeat(16),
    body: { operation: 'SAVE', baselineRefs: [evidence] } });
  expect(panel.data.baseline.deletion).toBeUndefined();
  panel.openDraft();
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes().filter(call => call.path === deletionPath)).toHaveLength(deletionReceiptLost ? 2 : 1);
});

it.each(['discard', 'leave', 'identity-change', 'case-change', 'save-preflight-failure'])(
  'withdraws the locally offered deletion source on %s without another observation write', async event => {
    const options = {};
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    panel.chooseBaselineDeletion();
    if (event === 'discard') panel.discardDraft();
    if (event === 'leave') panel.clear();
    if (event === 'identity-change') options.otherAccount = goalId;
    if (event === 'case-change') options.otherCase = goalId;
    if (event === 'save-preflight-failure') {
      options.preflightFailure = { endpoint: '/goals/current', kind: '500' };
      await panel.submitFirstGoal();
      expect(panel.data.firstSavePending).toBe(true);
      expect(panel.data.baseline).toMatchObject({ status: 'recorded', content: observation });
    }
    await panel.submitBaselineDeletion();
    expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
    expect(panel.data.baseline.deletion).toBeUndefined();
  },
);

it('keeps the deletion action absent when the observation has not been confirmed by its own 201', async () => {
  const { panel, writes } = await nativePanel({ messageLost: true });
  await panel.submitBaseline();
  expect(panel.data.baseline.status).toBe('unknown');
  expect(panel.data.baseline.deletion).toBeUndefined();
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
});

it('clears the observation, draft and previous actions after the active-session read returns 401', async () => {
  const options = {};
  const { panel, writes } = await nativePanel(options);
  await panel.submitBaseline();
  panel.chooseBaselineDeletion();
  options.expired = true;
  await panel.submitBaselineDeletion();
  expect(panel.data.view).toEqual({ kind: 'session-unavailable' });
  expect(panel.data.baseline).toEqual({ content: '', status: 'editing' });
  expect(panel.data.draft).toBeNull();
  expect(panel.data.firstSavePending).toBe(false);
  await panel.submitBaselineDeletion();
  await panel.submitFirstGoal();
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
});

it('preserves the six goal fields and the observation when the application identity read has a temporary failure', async () => {
  const options = {};
  const { panel, writes } = await nativePanel(options);
  await panel.submitBaseline();
  const draft = structuredClone(panel.data.draft);
  panel.chooseBaselineDeletion();
  options.preflightFailure = { endpoint: '/api/v1/me', kind: '500' };
  await panel.submitBaselineDeletion();
  expect(panel.data.baseline).toMatchObject({ content: observation, status: 'recorded', deletion: { status: 'confirm' } });
  expect(panel.data.draft).toEqual(draft);
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
  await panel.submitBaselineDeletion();
  expect(panel.data.baseline.deletion.status).toBe('received');
});

async function confirmFromProgress(options) {
  let page;
  let component;
  let random = 0;
  const children = {};
  const host = {
    setData(patch, done) { Object.assign(this.data, patch); done?.(); },
    selectComponent(selector) { return children[selector]; },
  };
  vi.stubGlobal('Page', definition => { page = Object.assign(definition, host); });
  vi.stubGlobal('Component', definition => { component = definition; });
  vi.stubGlobal('wx', { pageScrollTo() {}, getRandomValues({ success }) {
    success({ randomValues: new Uint8Array(16).fill(++random).buffer });
  } });
  function mount(selector) {
    children[selector] = { ...host, ...component.methods, data: structuredClone(component.data) };
    return children[selector];
  }
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const panel = mount('#understanding-goal');
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  mount('#formulation-panel');
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const plan = mount('#caregiver-plan');
  await import('../../apps/miniprogram/pages/family-entry/index');
  const { transport, calls, writes } = server(options);
  const chapter = chapter => page.showChapter({ currentTarget: { dataset: { chapter } } });
  page.connectJourney(transport, testReadContext);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  chapter('goal');
  await panel.loadGoal();
  panel.openDraft();
  values.forEach((value, index) => panel.updateDraft({ detail: { value }, currentTarget: { dataset: { index } } }));
  panel.considerDraft();
  panel.updateBaseline({ detail: { value: observation } });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(writes().map(write => write.ifMatch)).toEqual([undefined, '"case-v2"', '"case-v3"']);
  expect(panel.data.notice).toBe(options.confirmLost ? '当前读取到这版目标已确认。' : '已核实你确认了第 1 版目标。');
  return { page, plan, panel, chapter, calls, writes };
}

it.each([true, false])('returns from the confirmed first goal to the same plan without reopening home (release %s)', async released => {
  const { page, plan, chapter, calls, writes } = await confirmFromProgress({ released });
  const start = calls.length;
  chapter('');
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.chapter).toBe('');
  expect(calls.some(call => call.path.endsWith('/interventions'))).toBe(false);
  chapter('plan');
  const beforeView = calls.length;
  await plan.loadPlan();
  expect(plan.data.view.kind).toBe('current-draft-unavailable');
  expect(plan.data.mayCreate).toBe(false);
  expect(calls.slice(beforeView).some(call => call.path === casePath + '/plans/current-draft')).toBe(true);
  expect(calls.slice(beforeView).some(call => call.path.endsWith('/goals/current') || call.path.endsWith('/interventions') || call.method !== 'GET')).toBe(false);
  plan.returnToPlanEntry();
  await vi.waitFor(() => expect(plan.data.mayOpenPlanning).toBe(true));
  await plan.beginPlanning();
  expect(plan.data.view).toMatchObject({ kind: 'goal', status: 'confirmed', goal: { id: goalId, version: 1 },
    catalog: { kind: released ? 'available' : 'NO_RELEASED_INTERVENTION' } });
  expect(plan.data.mayCreate).toBe(released);
  expect(calls.slice(start).filter(call => call.path.endsWith('/return-summary')).map(call => call.path))
    .toEqual([casePath + '/return-summary']);
  expect(calls.slice(start).filter(call => call.path.endsWith('/interventions')).map(call => call.path))
    .toEqual([casePath + '/interventions']);
  chapter('');
  page.goBack();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  chapter('plan');
  await vi.waitFor(() => expect(plan.data.mayOpenPlanning).toBe(true));
  await plan.beginPlanning();
  expect(plan.data.view.catalog.kind).toBe(released ? 'available' : 'NO_RELEASED_INTERVENTION');
  expect(writes()).toHaveLength(3);
});

it.each([{ expired: true }, { otherCase: messageId }, { changedVersion: true }])(
  'drops the prior goal and plan when the return is no longer authorised or current %o', async change => {
    const options = {};
    const { page, plan, panel, chapter, calls, writes } = await confirmFromProgress(options);
    Object.assign(options, change);
    const start = calls.length;
    chapter('');
    await vi.waitFor(() => expect(page.data.entry.kind).not.toBe('loading'));
    expect(page.data.entry.kind).not.toBe('detail');
    expect(panel.data.view.kind).toBe('hidden');
    expect(plan.data.view.kind).toBe('hidden');
    expect(calls.slice(start).some(call => call.path.endsWith('/return-summary') || call.path.endsWith('/interventions'))).toBe(false);
    expect(writes()).toHaveLength(3);
  });

it('does not hand off an observed confirmation without the matching receipt', async () => {
  const { calls, chapter, writes } = await confirmFromProgress({ confirmLost: true });
  const start = calls.length;
  chapter('');
  await new Promise(resolve => setImmediate(resolve));
  expect(calls.slice(start)).toEqual([]);
  expect(writes()).toHaveLength(3);
});

it('discards the new summary when the page hides during the return', async () => {
  const options = {};
  const { page, panel, plan, chapter, calls, writes } = await confirmFromProgress(options);
  let release;
  options.holdSummary = deliver => { release = deliver; };
  chapter('');
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  page.onHide();
  release();
  await new Promise(resolve => setImmediate(resolve));
  expect(page.data.entry.kind).not.toBe('detail');
  expect(panel.data.view.kind).toBe('hidden');
  expect(plan.data.view.kind).toBe('hidden');
  expect(calls.some(call => call.path.endsWith('/interventions'))).toBe(false);
  expect(writes()).toHaveLength(3);
});
