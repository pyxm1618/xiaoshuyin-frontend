import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { correctDisplayedField, readProblemFormulation, respondToDisplayedFormulation } from '../../apps/miniprogram/pages/understanding-goal/formulation';

const id = n => 'f0000000-0000-4000-8000-00000000000' + n;
const [accountId, personId, familyId, caseId, formulationId, revisedId, evidenceId] = Array.from({ length: 7 }, (_, i) => id(i + 1));
const context = { accountId, personId, familyId, bearerToken: 'isolated-fe005' };
const locator = { caseId, version: 2 };
const date = '2026-12-10T00:00:00Z';
const base = '/api/v1/cases/' + caseId;
const evidence = { type: 'OBSERVATION', id: evidenceId };
const presented = { id: formulationId, caseId, version: 3, status: 'PRESENTED', reviewState: 'CURRENT',
  primaryProblem: { text: '隔离当前理解', evidenceRefs: [evidence] }, keyFactors: [{ text: '隔离因素', evidenceRefs: [evidence] }],
  evidenceRefs: [evidence], unknowns: [{ topic: '另一段信息', state: 'UNKNOWN', evidenceRefs: [evidence] }], conflicts: [],
  sceneFit: '隔离适用情况', alternativeExplanations: [{ text: '第一条解释' }, { text: '第二条解释' }],
  reassessmentConditions: [], exitConditions: [], userResponse: null, confirmedBy: null, confirmedAt: null,
  dependencyRefs: [], supersedesVersion: null, createdAt: date, updatedAt: date };
const signal = () => createRequestOwner().signal;

function server(options = {}) {
  const calls = [];
  let version = locator.version;
  let phase = 'PROBLEM_FORMULATION';
  let current = options.absent ? null : presented;
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const path = new URL(request.url).pathname;
    const body = request.data && JSON.parse(request.data);
    calls.push({ path, method: request.method, body, header: request.header });
    let reply;
    if (path === '/api/v1/me') reply = [200, { account: { id: accountId, status: 'ACTIVE', createdAt: date },
      person: { id: personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    else if (path === '/api/v1/families/current') reply = [200, { id: familyId, createdAt: date, isManager: true }];
    else if (path === '/api/v1/cases') reply = [200, { items: [{ id: caseId, status: options.hold ? 'SAFETY_HOLD' : 'OPEN',
      primary: true, version, phase, createdAt: date, updatedAt: date }] }];
    else if (path.endsWith('/goals/current')) reply = [200, { caseId, caseVersion: version,
      currentFormulation: { state: 'AVAILABLE', formulationId: current.id, formulationVersion: current.version,
        status: 'CONFIRMED', reviewState: 'CURRENT' }, goal: { state: 'ABSENT' },
      save: { decision: 'BLOCKED' }, confirm: { decision: 'BLOCKED' } }];
    else if (request.method === 'GET') reply = [200, { caseVersion: version, current }];
    else if (options.deny) reply = [404, { code: 'CASE_NOT_FOUND', message: 'isolated' }];
    else if (options.conflict) reply = [409, { code: 'STALE_CASE_VERSION', message: 'isolated' }];
    else if (path.endsWith('/corrections')) {
      version++;
      current = { ...current, id: revisedId, version: current.version + 1, supersedesVersion: current.version,
        alternativeExplanations: body.changes.alternativeExplanations,
        ...(options.replacedFactor ? { keyFactors: [{ text: '另一个因素', evidenceRefs: [evidence] }] } : {}),
        userResponse: { kind: 'CORRECTION', actorPersonId: personId, respondedAt: date } };
      if (options.loseCorrectionResponse) {
        queueMicrotask(() => request.fail({ errMsg: 'request:fail socket closed' }));
        return { abort() {} };
      }
      reply = [201, { caseVersion: version, current }];
    } else {
      version++;
      if (!options.stay) phase = 'GOALS';
      current = { ...current, status: 'CONFIRMED', confirmedBy: personId, confirmedAt: date,
        userResponse: { kind: 'CONFIRM', actorPersonId: personId, respondedAt: date } };
      reply = [200, { caseVersion: version, current }];
    }
    queueMicrotask(() => request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json',
      ...(request.method === 'GET' && path === '/api/v1/cases/' + caseId + '/goals/current' && reply[0] === 200 ? { 'Cache-Control': 'no-store' } : {}) } }));
    return { abort() {} };
  } } });
  return { transport, calls };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('reads the disclosed current understanding neutrally without an earlier frontend receipt', async () => {
  const { transport, calls } = server();
  const { view } = await readProblemFormulation(transport, context, locator, signal());
  expect(view).toMatchObject({ kind: 'present', status: '待家长查看', canConfirm: true,
    primaryProblem: '隔离当前理解', primaryAiGenerated: false, evidenceTypes: '观察记录' });
  expect(JSON.stringify(view)).not.toContain(evidenceId);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('marks only the exactly sourced fragment and withholds a core fragment that must be labelled', async () => {
  const { transport } = server();
  const sourceDisclosure = { caseId, caseVersion: locator.version, formulationId, formulationVersion: 3,
    aiFragments: { primary: 'LABEL_REQUIRED', 'alternative.0': 'AI_GENERATED' } };
  const { view } = await readProblemFormulation(transport, { ...context, sourceDisclosure }, locator, signal());
  expect(view).toMatchObject({ primaryProblem: '', canConfirm: false,
    fields: expect.arrayContaining([{ label: '其他可能的解释', text: '第一条解释', aiGenerated: true, key: expect.any(Number) }]) });
  expect(JSON.stringify(view)).not.toContain('隔离当前理解');
  const stale = { ...sourceDisclosure, formulationVersion: 2 };
  expect((await readProblemFormulation(transport, { ...context, sourceDisclosure: stale }, locator, signal())).view)
    .toMatchObject({ primaryProblem: '隔离当前理解', canConfirm: true });
});

it('corrects one displayed item, confirms the replacement explicitly and hands off to an independent ABSENT goal read', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const { transport, calls } = server();
  let goal;
  const panel = { ...registration.methods, data: registration.data, setData(update) { this.data = { ...this.data, ...update }; },
    async triggerEvent(name) {
      if (name === 'opengoal') goal = await transport.request('/api/v1/cases/{id}/goals/current', 'get', {
        bearerToken: context.bearerToken, pathParams: { id: caseId },
      });
    } };
  await panel.load(transport, context, locator);
  panel.reviewCorrection({ currentTarget: { dataset: { index: 0 } } });
  panel.updateNote({ detail: { value: '家长自己的更正' } });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  await panel.submitCorrection();
  expect(panel.data.view).toMatchObject({ version: 4, canConfirm: true });
  expect(panel.data.notice).toContain('已记录');
  panel.reviewConfirmation();
  panel.deferConfirmation();
  await panel.submitConfirmation();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  panel.resumeConfirmation();
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(panel.data.goalsReady).toBe(true);
  expect(calls.some(call => call.path.endsWith('/goals/current'))).toBe(false);
  panel.openGoal();
  await vi.waitFor(() => expect(goal?.data?.goal).toEqual({ state: 'ABSENT' }));
  expect(calls.filter(call => call.method === 'POST').map(call => [call.path, call.body])).toEqual([
    [base + '/problem-formulations/3/corrections', { changes: { alternativeExplanations: [{ text: '家长自己的更正' }, { text: '第二条解释' }] } }],
    [base + '/problem-formulations/4/confirm', {}],
  ]);
});

it('records neither a conflict nor an unverified GOALS transition as a success', async () => {
  const stale = server({ conflict: true });
  const initial = await readProblemFormulation(stale.transport, context, locator, signal());
  const corrected = await correctDisplayedField(stale.transport, context, locator, initial.correction, 0, '候选更正', '0'.repeat(32), signal());
  expect(corrected.notice).toContain('已变化');
  const still = server({ stay: true });
  const result = await respondToDisplayedFormulation('confirm', still.transport, context, locator, initial.basis, '', '0'.repeat(32), signal());
  expect(result).not.toHaveProperty('goalsReady');
  expect(result.notice).toContain('暂时无法核实');
  const denied = server({ deny: true });
  expect((await respondToDisplayedFormulation('confirm', denied.transport, context, locator, initial.basis, '', '0'.repeat(32), signal())).view)
    .toEqual({ kind: 'unavailable' });
});

it('keeps hidden data and cancelled owners out of the view', async () => {
  for (const configuration of [{ hold: true }, { absent: true }]) {
    const { transport, calls } = server(configuration);
    const snapshot = await readProblemFormulation(transport, context, locator, signal());
    expect(snapshot.view).toEqual({ kind: 'unavailable' });
    expect(calls.every(call => call.method === 'GET')).toBe(true);
  }
  const { transport, calls } = server();
  const owner = createRequestOwner();
  const pending = readProblemFormulation(transport, context, locator, owner.signal);
  owner.cancel();
  expect((await pending).view).toEqual({ kind: 'unavailable' });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('keeps proved labels and hidden core facts after correcting an unrelated fragment', async () => {
  const { transport, calls } = server();
  const session = { ...context, sourceDisclosure: { caseId, caseVersion: 2, formulationId, formulationVersion: 3,
    aiFragments: { primary: 'LABEL_REQUIRED', 'factor.0': 'AI_GENERATED', 'alternative.0': 'AI_GENERATED',
      'alternative.1': 'LABEL_REQUIRED' } } };
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const panel = { ...registration.methods, data: registration.data, setData(update) { this.data = { ...this.data, ...update }; } };
  await panel.load(transport, session, locator);
  panel.reviewCorrection({ currentTarget: { dataset: { index: 0 } } });
  panel.updateNote({ detail: { value: '本人明确写的新措辞' } });
  await panel.submitCorrection();
  const after = panel.data;
  expect(after.notice).toContain('已记录');
  expect(after.view).toMatchObject({ version: 4, primaryProblem: '', canConfirm: false,
    fields: expect.arrayContaining([{ label: '关键因素', text: '隔离因素', aiGenerated: true, key: expect.any(Number) },
      { label: '其他可能的解释', text: '本人明确写的新措辞', aiGenerated: false, key: expect.any(Number) }]) });
  expect(JSON.stringify(after.view)).not.toContain('第二条解释');
  await panel.load(transport, session, locator);
  expect(panel.data.view).toEqual(after.view);
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  await panel.load(transport, context, locator);
  expect(panel.data.view).toMatchObject({ version: 4, primaryProblem: '隔离当前理解' });
});

it('does not inherit proof for a fragment changed by the new server version', async () => {
  const { transport } = server({ replacedFactor: true });
  const session = { ...context, sourceDisclosure: { caseId, caseVersion: 2, formulationId, formulationVersion: 3,
    aiFragments: { 'factor.0': 'AI_GENERATED' } } };
  const before = await readProblemFormulation(transport, session, locator, signal());
  const after = await correctDisplayedField(transport, session, locator, before.correction, 0, '本人明确写的新措辞', 'a'.repeat(32), signal());
  expect(after.view.fields.find(field => field.label === '关键因素'))
    .toMatchObject({ text: '另一个因素', aiGenerated: false });
});
it('withholds the changed version when this protected review loses its correction receipt', async () => {
  const { transport, calls } = server({ loseCorrectionResponse: true });
  const session = { ...context, sourceDisclosure: { caseId, caseVersion: 2, formulationId, formulationVersion: 3,
    aiFragments: { primary: 'LABEL_REQUIRED', 'factor.0': 'AI_GENERATED', 'alternative.0': 'AI_GENERATED',
      'alternative.1': 'LABEL_REQUIRED' } } };
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const panel = { ...registration.methods, data: registration.data, setData(update) { this.data = { ...this.data, ...update }; } };
  await panel.load(transport, session, locator);
  panel.reviewCorrection({ currentTarget: { dataset: { index: 0 } } });
  panel.updateNote({ detail: { value: '本人明确写的新措辞' } });
  await panel.submitCorrection();
  const after = panel.data;
  expect(after.notice).toContain('暂时无法核实');
  expect(after.view).toEqual({ kind: 'unavailable' });
  await panel.load(transport, session, locator);
  expect(panel.data.view).toEqual(after.view);
  expect(panel.data.notice).toContain('暂时无法核实');
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  await panel.load(transport, context, locator);
  expect(panel.data.view).toMatchObject({ version: 4, primaryProblem: '隔离当前理解' });
});
