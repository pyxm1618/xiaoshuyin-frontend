import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { confirmDisplayedGoal, readUnderstandingGoal, saveRevisedGoal } from '../../apps/miniprogram/pages/understanding-goal/goal';

const id = n => 'f0000000-0000-4000-8000-00000000000' + n;
const [accountId, personId, familyId, caseId, formulationId, goalId, evidenceId] = Array.from({ length: 7 }, (_, i) => id(i + 1));
const context = { accountId, personId, familyId, bearerToken: 'isolated-fe006' };
const locator = { caseId, version: 2 };
const date = '2026-12-10T00:00:00Z';
const casePath = '/api/v1/cases/' + caseId;
const binding = { state: 'AVAILABLE', formulationId, formulationVersion: 3 };
const evidence = { type: 'OBSERVATION', id: evidenceId };
const contents = {
  targetDescription: '隔离目标', observationMethod: '隔离观察', observationWindow: '一周', reviewPoint: '周末',
  protectiveConditions: ['隔离保护条件'], parentActions: ['原家长行动'],
  baselineRefs: { state: 'AVAILABLE', value: [evidence] },
  dependencyRefs: { state: 'AVAILABLE', value: [{ type: 'EVIDENCE', evidence }] },
  participantResponsibilities: { state: 'AVAILABLE', value: [{ personId, responsibility: '隔离本人责任', evidenceRefs: [evidence] }] },
};
const saved = { state: 'PRESENT', goalId, goalVersion: 2, lifecycleStatus: 'ACTIVE', confirmationState: 'UNCONFIRMED',
  reviewState: 'CURRENT', boundFormulation: binding, content: { state: 'AVAILABLE', value: contents }, confirmation: { state: 'UNAVAILABLE' } };
const signal = () => createRequestOwner().signal;

function server(options = {}) {
  const calls = [];
  let version = locator.version;
  let phase = 'GOALS';
  let goal = options.goal ?? saved;
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const path = new URL(request.url).pathname;
    const body = request.data && JSON.parse(request.data);
    calls.push({ path, method: request.method, body, header: request.header });
    let reply;
    if (path === '/api/v1/me') reply = [200, { account: { id: accountId, status: 'ACTIVE', createdAt: date },
      person: { id: personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    else if (path === '/api/v1/families/current') reply = [200, { id: familyId, createdAt: date, isManager: !options.noManager }];
    else if (path === '/api/v1/cases' && options.caseError) reply = [options.caseError, {
      code: options.caseError === 403 ? 'CASE_ACCESS_DENIED' : 'UNAUTHENTICATED', message: 'isolated',
    }];
    else if (path === '/api/v1/cases') reply = [200, { items: [{ id: caseId, status: options.hold ? 'SAFETY_HOLD' : 'OPEN',
      primary: true, version, phase, createdAt: date, updatedAt: date }] }];
    else if (request.method === 'GET') reply = [200, { caseId, caseVersion: version, currentFormulation: { ...binding, status: 'CONFIRMED', reviewState: 'CURRENT' },
      goal, save: options.lockSave ? { decision: 'BLOCKED' } : { decision: 'ALLOWED', basis: { caseVersion: version, formulationId, formulationVersion: 3 } },
      confirm: options.lockConfirm || phase === 'PLANNING' ? { decision: 'BLOCKED' }
        : { decision: 'ALLOWED', basis: { caseVersion: version, goalId, goalVersion: goal.goalVersion ?? 2 } } }];
    else if (options.deny) reply = [404, { code: 'CASE_NOT_FOUND', message: 'isolated' }];
    else if (options.conflict) reply = [409, { code: 'STALE_CASE_VERSION', message: 'isolated' }];
    else if (body.operation === 'SAVE') {
      version++;
      goal = { ...goal, goalVersion: goal.goalVersion + 1, content: { state: 'AVAILABLE', value: { ...contents,
        parentActions: body.parentActions, reviewPoint: body.reviewPoint, protectiveConditions: body.protectiveConditions } } };
      reply = [201, { operation: 'SAVE', goalId, goalVersion: goal.goalVersion, caseVersion: version, phase, confirmationState: 'UNCONFIRMED' }];
    } else {
      version++;
      phase = 'PLANNING';
      goal = { ...goal, confirmationState: 'CONFIRMED', confirmation: { state: 'AVAILABLE', confirmedBy: personId, confirmedAt: date } };
      if (!options.timeout) reply = [200, { operation: 'CONFIRM', goalId, goalVersion: goal.goalVersion, caseVersion: version,
        phase, confirmationState: 'CONFIRMED', confirmedBy: personId, confirmedAt: date }];
    }
    queueMicrotask(() => reply
      ? request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json' } })
      : request.fail({ errMsg: 'request:fail timeout' }));
    return { abort() {} };
  } } });
  return { transport, calls };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('revises and then separately confirms the saved target through the native panel', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/goal-panel');
  const { transport, calls } = server();
  const panel = { ...registration.methods, data: registration.data,
    setData(update) { this.data = { ...this.data, ...update }; } };
  panel.configure(transport, context, locator);
  await panel.loadGoal();
  expect(panel.data.view.goal).toMatchObject({ version: 2, binding: '目标依据第 3 版问题理解。' });
  panel.openDraft();
  panel.updateDraft({ currentTarget: { dataset: { index: 3 } }, detail: { value: '改成家长独立记录' } });
  panel.considerDraft();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  await panel.saveDraftRevision();
  expect(panel.data.view.goal).toMatchObject({ version: 3, status: '待确认' });
  expect(panel.data.notice).toBe('已保存第 3 版目标，仍待你另行确认。');
  panel.reviewConfirmation();
  panel.deferConfirmation();
  await panel.submitConfirmation();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(panel.data.notice).toBe('已核实你确认了第 3 版目标。');
  const writes = calls.filter(call => call.method === 'POST');
  expect(writes.map(call => call.body)).toMatchObject([
    { operation: 'SAVE', baselineRefs: [evidence], parentActions: ['改成家长独立记录'] },
    { operation: 'CONFIRM', goalId, goalVersion: 3 },
  ]);
});

it.each([
  [{ goal: { state: 'ABSENT' } }, '当前还没有目标。'],
  [{ goal: { state: 'MASKED' } }, '当前目标对本会话不可见。'],
])('never offers a first baseline or invents content', async (configuration, goalMessage) => {
  const { transport, calls } = server(configuration);
  const current = await readUnderstandingGoal(transport, context, locator, signal());
  expect(current.view).toMatchObject({ goal: null, goalMessage, canConfirm: false });
  expect(current).not.toHaveProperty('draft');
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('separates SAVE readiness and CONFIRM readiness and preserves server authority', async () => {
  const saveOnly = server({ lockConfirm: true });
  const shown = await readUnderstandingGoal(saveOnly.transport, context, locator, signal());
  expect(shown).toHaveProperty('draft');
  expect(shown).not.toHaveProperty('confirmation');
  const confirmOnly = server({ lockSave: true });
  const ready = await readUnderstandingGoal(confirmOnly.transport, context, locator, signal());
  expect(ready).not.toHaveProperty('draft');
  expect(ready).toHaveProperty('confirmation');
  for (const configuration of [{ noManager: true }, { hold: true }]) {
    const blocked = server(configuration);
    expect((await confirmDisplayedGoal(blocked.transport, context, locator, ready.confirmation, 'a'.repeat(32), signal())).view.kind).toBe('unavailable');
    expect(blocked.calls.every(call => call.method === 'GET')).toBe(true);
  }
});

it('keeps conflict and loss distinct and does not attribute a timed-out confirmation to this request', async () => {
  for (const configuration of [{ conflict: true }, { deny: true }, { timeout: true }]) {
    const { transport, calls } = server(configuration);
    const current = await readUnderstandingGoal(transport, context, locator, signal());
    const result = await confirmDisplayedGoal(transport, context, locator, current.confirmation, 'b'.repeat(32), signal());
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
    if (configuration.timeout) expect(result.notice).toBe('当前读取到这版目标已确认。');
    else if (configuration.deny) expect(result.view).toEqual({ kind: 'unavailable' });
    else expect(result.notice).toContain('已变化');
  }
});

it('does not write revised content after the exact baseline becomes masked', async () => {
  const available = server();
  const old = await readUnderstandingGoal(available.transport, context, locator, signal());
  const blocked = server({ goal: { ...saved, content: { state: 'AVAILABLE', value: { ...contents, baselineRefs: { state: 'MASKED' } } } } });
  const result = await saveRevisedGoal(blocked.transport, context, locator, old.draft,
    { ...contents, parentActions: ['修改行动'] }, 'a'.repeat(32), signal());
  expect(result.notice).toContain('基线已变化');
  expect(blocked.calls.every(call => call.method === 'GET')).toBe(true);
});

it.each([[500, 'failed'], [401, 'unavailable'], [403, 'unavailable']])(
  'classifies a current-case list HTTP %s without reaching goal content', async (caseError, kind) => {
    const { transport, calls } = server({ caseError });
    const { view } = await readUnderstandingGoal(transport, context, locator, signal());
    expect(view).toEqual({ kind });
    expect(calls.at(-1).path).toBe('/api/v1/cases');
  },
);

it('recovers the goal panel through the normal read action after a current-case service error', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  await import('../../apps/miniprogram/pages/understanding-goal/goal-panel');
  const configuration = { caseError: 500 };
  const { transport, calls } = server(configuration);
  const panel = { ...registration.methods, data: registration.data, setData(update) { this.data = { ...this.data, ...update }; } };
  panel.configure(transport, context, locator);
  await panel.loadGoal();
  expect(panel.data.view).toEqual({ kind: 'failed' });
  configuration.caseError = undefined;
  await panel.loadGoal();
  expect(panel.data.view).toMatchObject({ kind: 'available', goal: { version: 2 } });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});
