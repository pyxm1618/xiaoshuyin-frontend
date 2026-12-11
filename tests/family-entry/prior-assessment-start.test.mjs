import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createPriorAssessmentScreen } from '../../apps/miniprogram/pages/prior-assessment-start/screen';
import { account, caseId, date, family, overview, person, returnSummary, testReadContext } from './fixtures.mjs';
import { assessmentNode, assessmentScene } from './assessment-fixtures.mjs';

const caseA = { ...overview, version: 3, status: 'OPEN', phase: 'INTAKE' };
const locator = { caseId, version: caseA.version };
const targetPersonId = 'c0000000-0000-4000-8000-000000000005';
const target = { targetPersonId, displayName: '合成苗苗' };
const other = { targetPersonId: 'c0000000-0000-4000-8000-000000000006', displayName: '合成林林' };
const key = 'a'.repeat(32);
const context = testReadContext;
const base = '/api/v1/cases/' + caseId;
const summary = base + '/return-summary';

function replay(options = {}) {
  const calls = [];
  let current = { ...caseA };
  const setCurrent = record => { current = record; };
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(request) {
      const url = new URL(request.url);
      const query = Object.fromEntries(url.searchParams);
      const body = request.data && JSON.parse(request.data);
      calls.push({ path: url.pathname, query, method: request.method, body, header: request.header });
      let reply;
      if (url.pathname === summary) {
        if (!query.include) reply = [200, returnSummary(current)];
        else if (query.targetPersonId) reply = [200, {
          ...returnSummary(current),
          actions: options.action ?? { state: 'VERIFIED', items: [{
            actionCode: 'CASE_START_ASSESSMENT', decision: 'ALLOWED',
            target: { operationId: 'startDigitalUseAssessment', parameters: { id: caseId }, expectedCaseVersion: current.version },
          }] },
        }];
        else reply = [200, { ...returnSummary(current), assessmentTargetChoices: (typeof options.choices === 'function' ? options.choices() : options.choices)
          ?? { state: 'AVAILABLE', items: [target], hasUnidentifiedChoices: false } }];
      } else if (url.pathname.endsWith('/assessments')) {
        if (options.write) reply = options.write(setCurrent);
        else {
          setCurrent({ ...current, phase: 'ASSESSMENT', version: current.version + 1 });
          reply = [200, { ...assessmentScene, caseVersion: current.version, targetPersonId }];
        }
      } else if (url.pathname.endsWith('/scene')) {
        reply = [200, { ...assessmentScene, caseVersion: current.version, targetPersonId }];
      } else if (url.pathname.endsWith('/scene/nodes/A1001')) {
        reply = [200, { ...assessmentNode, caseVersion: current.version, targetPersonId: options.readbackTarget ?? targetPersonId }];
      }
      if (url.pathname === base) reply = [200, current];
      else if (url.pathname === '/api/v1/cases') reply = [200, { items: [current] }];
      else if (url.pathname === '/api/v1/me') reply = [200, {
        account: { id: account, createdAt: date, status: 'ACTIVE' },
        person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } },
      }];
      else if (url.pathname === '/api/v1/families/current') reply = [200, { id: family, createdAt: date, isManager: true }];
      queueMicrotask(() => reply
        ? request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json' } })
        : request.fail({ errMsg: 'unexpected synthetic route' }));
      return { abort() {} };
    },
  } });
  return { calls, transport, setCurrent };
}

function screenFor(options = {}) {
  const { calls, transport, setCurrent } = replay(options);
  const views = [];
  const screen = createPriorAssessmentScreen(transport, context, locator, view => views.push(view), async () => key);
  screen.configure();
  return { screen, calls, views, transport, setCurrent };
}

it('separately projects old-issue choices, rechecks the chosen target and starts only after explicit confirmation', async () => {
  const { screen, calls, views } = screenFor();
  expect(calls).toHaveLength(0);
  await screen.loadChoices();
  expect(views.at(-1)).toMatchObject({ kind: 'choices', names: [target.displayName] });
  await screen.confirm();
  await screen.choose(0);
  expect(views.at(-1)).toEqual({ kind: 'confirm', name: target.displayName });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(0);
  await screen.confirm();
  expect(views.at(-1)).toEqual({ kind: 'started' });
  const relevant = calls.filter(call => call.path.startsWith(base + '/'));
  expect(relevant.map(call => call.path)).toEqual([summary, summary, base + '/assessments', base + '/scene', base + '/scene/nodes/A1001']);
  expect(relevant[0].query).toEqual({ include: 'ASSESSMENT_START_CONFIRMATION' });
  expect(relevant[1].query).toEqual({ include: 'ASSESSMENT_START_CONFIRMATION', targetPersonId });
  expect(relevant[2].header['Idempotency-Key']).toBe(key);
  expect(relevant[2].body).toEqual({ mode: 'CONFIRMED_PRIOR_INITIAL_PROBLEM_STATEMENT', targetPersonId, expectedCaseVersion: 3 });
  expect(JSON.stringify(views)).not.toContain(targetPersonId);
  expect(relevant[2].body.targetPersonId).not.toBe(person);
});

it('keeps unique names and excludes ambiguous or unidentified options', async () => {
  const { screen, views } = screenFor({ choices: { state: 'AVAILABLE', items: [
    target, { ...other, displayName: target.displayName },
    { targetPersonId: 'c0000000-0000-4000-8000-000000000007', displayName: '合成杉杉' },
  ], hasUnidentifiedChoices: true } });
  await screen.loadChoices();
  expect(views.at(-1)).toMatchObject({ kind: 'choices', names: ['合成杉杉'], unidentified: true });
  for (const state of ['UNAVAILABLE', 'IDENTIFICATION_REQUIRED']) {
    const current = screenFor({ choices: { state } });
    await current.screen.loadChoices();
    expect(current.views.at(-1)).toEqual({ kind: state === 'UNAVAILABLE' ? 'unavailable' : 'identification' });
  }
});

it('rejects an apparently allowed action bound to another version', async () => {
  const { screen, views, calls } = screenFor({ action: { state: 'VERIFIED', items: [{
    actionCode: 'CASE_START_ASSESSMENT', decision: 'ALLOWED',
    target: { operationId: 'startDigitalUseAssessment', parameters: { id: caseId }, expectedCaseVersion: 2 },
  }] } });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  expect(views.at(-1)).toEqual({ kind: 'denied' });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it.each([
  [409, 'STALE_CASE_VERSION', 'choices'],
  [403, 'COMPLIANCE_BLOCKED', 'denied'],
  [422, 'VALIDATION_ERROR', 'invalid'],
])('handles %s without retrying the write or retaining the selected object', async (status, code, kind) => {
  const { screen, views, calls } = screenFor({ write: setCurrent => {
    if (status === 409) setCurrent({ ...caseA, version: 4 });
    return [status, { code, message: 'synthetic' }];
  } });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  const view = views.at(-1);
  expect(view.kind).toBe(kind);
  expect(view).not.toHaveProperty('name');
  await screen.confirm();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  if (status === 409) expect(calls.at(-1).query).toEqual({ include: 'ASSESSMENT_START_CONFIRMATION' });
  if (status === 422) {
    const count = calls.length;
    await screen.loadChoices();
    expect(calls).toHaveLength(count);
  }
});

it('does not assert a start when the read-back A1001 belongs to another target', async () => {
  const { screen, views } = screenFor({ readbackTarget: other.targetPersonId });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  expect(views.at(-1)).toEqual({ kind: 'uncertain' });
});

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('mounts on the existing parent return route without opt-in on ordinary summary, and clears when leaving', async () => {
  let registered;
  vi.stubGlobal('Page', methods => { registered = methods; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const child = { configure: vi.fn(), clear: vi.fn() };
  const page = {
    ...registered, selectComponent: id => id === '#prior-assessment-start' ? child : undefined,
    setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); },
  };
  const { transport, calls } = replay();
  page.connectJourney(transport, context, locator);
  await vi.waitFor(() => expect(child.configure).toHaveBeenCalledWith(transport, context, locator));
  expect(calls.find(call => call.path === summary).query).toEqual({});
  expect(page.data.entry.canCheckPriorAssessment).toBe(true);
  page.onHide();
  expect(child.clear).toHaveBeenCalled();
});

it('requires a fresh deliberate target selection when switching away and returning to the same Case', async () => {
  const { screen, views, calls, setCurrent } = screenFor();
  await screen.loadChoices();
  await screen.choose(0);
  screen.clear();
  setCurrent({ ...caseA, id: other.targetPersonId, version: 4 });
  await screen.confirm();
  screen.configure();
  await screen.loadChoices();
  expect(views.at(-1)).toEqual({ kind: 'unavailable' });
  setCurrent({ ...caseA, version: 5 });
  screen.configure();
  await screen.loadChoices();
  expect(views.at(-1)).toMatchObject({ kind: 'choices' });
  await screen.confirm();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  await screen.choose(0);
  expect(views.at(-1)).toEqual({ kind: 'confirm', name: target.displayName });
});

it('rereads return once on traceable-source failure and offers only the remaining lawful route', async () => {
  let hasSource = true;
  const { screen, views, calls } = screenFor({
    choices: () => hasSource ? { state: 'AVAILABLE', items: [target], hasUnidentifiedChoices: false }
      : { state: 'UNAVAILABLE' },
    write: () => {
      hasSource = false;
      return [422, { code: 'TRACEABLE_PROBLEM_STATEMENT_REQUIRED', message: 'synthetic' }];
    },
  });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  expect(views.at(-1)).toEqual({ kind: 'source-unavailable' });
  expect(calls.at(-1)).toMatchObject({ path: summary, query: { include: 'ASSESSMENT_START_CONFIRMATION' } });
  expect(calls.filter(call => call.path === summary)).toHaveLength(3);
  await screen.confirm();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});

it('replaces the old selection with a fresh choice when traceable-source reread shows the action is still applicable', async () => {
  const { screen, views, calls } = screenFor({
    write: () => [422, { code: 'TRACEABLE_PROBLEM_STATEMENT_REQUIRED', message: 'synthetic' }],
  });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  expect(views.at(-1)).toMatchObject({ kind: 'choices', names: [target.displayName], changed: true });
  await screen.confirm();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});

it('reads current Scene instead if evaluation is already running after traceable-source failure', async () => {
  const { screen, views, calls } = screenFor({
    write: setCurrent => {
      setCurrent({ ...caseA, version: 4, phase: 'ASSESSMENT' });
      return [422, { code: 'TRACEABLE_PROBLEM_STATEMENT_REQUIRED', message: 'synthetic' }];
    },
  });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  expect(views.at(-1)).toEqual({ kind: 'assessment-current' });
  expect(calls.at(-1)).toMatchObject({ path: base + '/scene', query: {}, method: 'GET' });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  expect(JSON.stringify(views.at(-1))).not.toContain(target.displayName);
});

it('clears the old assessment choice when CASE_CLOSED is verified and keeps the Case in history', async () => {
  const { screen, calls, views } = screenFor({ write: setCurrent => {
    setCurrent({ ...caseA, version: caseA.version + 1, status: 'CLOSED' });
    return [409, { code: 'CASE_CLOSED', message: 'synthetic' }];
  } });
  await screen.loadChoices();
  await screen.choose(0);
  await screen.confirm();
  expect(views.at(-1)).toEqual({ kind: 'closed' });
  expect(calls.at(-1)).toMatchObject({ path: "/api/v1/cases", method: 'GET' });
  await screen.loadChoices();
  await screen.confirm();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});
