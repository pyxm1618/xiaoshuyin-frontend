import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, caseId, date, family, overview, person, token } from '../family-entry/fixtures.mjs';

const context = { accountId: account, personId: person, bearerToken: token, familyId: family };
const families = '/api/v1/families/current';
const cases = '/api/v1/cases';
const detail = cases + '/' + caseId;
const empty = [200, { items: [] }];
const current = [200, { items: [overview] }];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function mount({ lists = [], posts = [], details = [], session = context, familyId = family }) {
  let registration;
  let keySequence = 0;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keySequence).buffer }),
  });
  await import('../../apps/miniprogram/pages/first-problem/index');
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      calls.push([path, options.method, options.header, options.data]);
      const me = [200, {
        account: { id: account, createdAt: date, status: 'ACTIVE' },
        person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } },
      }];
      const familyResponse = [200, { id: familyId, createdAt: date, isManager: true }];
      const response = path === '/api/v1/me' ? me
        : path === families ? familyResponse
          : path === cases ? (options.method === 'POST' ? posts.shift() : lists.shift())
            : path === detail ? details.shift() : undefined;
      if (!response) throw new Error('Unexpected fixture request ' + options.method + ' ' + path);
      const [statusCode, payload] = response;
      queueMicrotask(() => {
        if (statusCode === 0) options.fail({ errMsg: 'request:fail synthetic unavailable' });
        else options.success({ statusCode, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } });
      });
      return { abort() {} };
    },
  } });
  const component = {
    ...registration.methods,
    data: { ...registration.data },
    setData(update) { Object.assign(this.data, update); },
    triggerEvent: vi.fn(),
  };
  component.configure(transport, session);
  return { component, calls };
}

it('starts the primary case only on click and opens a separately reverified locator', async () => {
  const { component, calls } = await mount({
    lists: [empty, empty, current, current, current],
    posts: [[201, overview]],
    details: [[200, overview], [200, overview]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
  await Promise.all([component.startProblem(), component.startProblem()]);
  expect(component.data.stage).toBe('created');
  const writes = calls.filter(call => call[1] === 'POST');
  expect(writes).toHaveLength(1);
  expect(writes[0][0]).toBe(cases);
  expect(writes[0][2]['Idempotency-Key']).toHaveLength(32);
  const body = writes[0][3];
  expect(typeof body === 'string' ? JSON.parse(body) : body).toEqual({ mode: 'START_PRIMARY' });
  expect(component.triggerEvent).not.toHaveBeenCalled();
  await component.openCurrent();
  expect(component.triggerEvent).toHaveBeenCalledWith('opencurrent', { caseId, version: overview.version });
});

it('opens an existing current problem without a write or a creation success', async () => {
  const { component, calls } = await mount({ lists: [current, current], details: [[200, overview]] });
  await vi.waitFor(() => expect(component.data.stage).toBe('existing'));
  await component.startProblem();
  await component.openCurrent();
  expect(component.triggerEvent).toHaveBeenCalledWith('opencurrent', { caseId, version: overview.version });
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
});

it('handles an existing primary case returned by a concurrent start without claiming creation', async () => {
  const { component } = await mount({
    lists: [empty, empty, current, current], posts: [[200, overview]], details: [[200, overview]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.startProblem();
  expect(component.data.stage).toBe('existing');
});

it('does not enable creation with a different current family', async () => {
  const { component, calls } = await mount({ familyId: person });
  await vi.waitFor(() => expect(component.data.stage).toBe('denied'));
  await component.startProblem();
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
});

it('does not request anything with read-only admission', async () => {
  const { component, calls } = await mount({ session: { ...context, readOnly: true } });
  expect(component.data.stage).toBe('hidden');
  await component.startProblem();
  expect(calls).toHaveLength(0);
});

it('does not treat a failed list read as an empty family', async () => {
  const { component, calls } = await mount({ lists: [[0, null]] });
  await vi.waitFor(() => expect(component.data.stage).toBe('unknown'));
  await component.startProblem();
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
});

it('does not offer completion when server readback points to a different primary case', async () => {
  const { component } = await mount({
    lists: [empty, empty, [200, { items: [{ ...overview, id: person }] }]], posts: [[201, overview]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.startProblem();
  expect(component.data.stage).toBe('unconfirmed');
  await component.openCurrent();
  expect(component.triggerEvent).not.toHaveBeenCalled();
});

it('rechecks an uncertain result and reuses the same command key if the current case is still absent', async () => {
  const { component, calls } = await mount({
    lists: [empty, empty, empty, empty, empty, current, current],
    posts: [[0, null], [201, overview]], details: [[200, overview]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.startProblem();
  expect(component.data.stage).toBe('unconfirmed');
  await component.refresh();
  expect(component.data.stage).toBe('ready');
  await component.startProblem();
  expect(component.data.stage).toBe('created');
  const keys = calls.filter(call => call[1] === 'POST').map(call => call[2]['Idempotency-Key']);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

it('rechecks the list on click and never posts if another window started a case', async () => {
  const { component, calls } = await mount({ lists: [empty, current] });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.startProblem();
  expect(component.data.stage).toBe('existing');
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
});

it('clears the operation after the server denies the separate purpose', async () => {
  const { component, calls } = await mount({
    lists: [empty, empty], posts: [[403, { code: 'CASE_ACCESS_DENIED', message: 'synthetic' }]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.startProblem();
  expect(component.data.stage).toBe('denied');
  await component.refresh();
  await component.startProblem();
  await component.openCurrent();
  expect(calls.filter(call => call[1] === 'POST')).toHaveLength(1);
  expect(component.triggerEvent).not.toHaveBeenCalled();
});

it('M1 T025 exposes only the precise recording button within the original ready/submitting guard', async () => {
  const template = readFileSync(new URL('../../apps/miniprogram/pages/first-problem/index.wxml', import.meta.url), 'utf8');
  const startButton = template.match(/<button\b[^>]*bindtap="startProblem"[^>]*>([^<]+)<\/button>/s);
  expect(startButton?.[1]).toBe('开始记录这个问题');
  expect(startButton?.[0]).toContain('wx:if="{{stage === \'ready\' || stage === \'submitting\'}}"');
  expect(startButton?.[0]).toContain('loading="{{stage === \'submitting\'}}"');
  expect(startButton?.[0]).toContain('disabled="{{stage === \'submitting\'}}"');
  expect(template).not.toContain('开始我的第一个问题');

  const { component, calls } = await mount({
    lists: [empty, empty, current, current, current],
    posts: [[201, overview]], details: [[200, overview], [200, overview]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  const first = component.startProblem();
  expect(component.data.stage).toBe('submitting');
  await Promise.all([first, component.startProblem()]);
  expect(component.data.stage).toBe('created');
  expect(calls.filter(call => call[1] === 'POST')).toHaveLength(1);
});
