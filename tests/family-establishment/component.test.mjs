import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, date, family, person, token } from '../family-entry/fixtures.mjs';

const context = { accountId: account, personId: person, bearerToken: token };
const record = { id: family, isManager: true, createdAt: date, displayName: '合成家庭' };
const missing = [404, { code: 'CURRENT_FAMILY_NOT_FOUND', message: 'synthetic' }];
const current = '/api/v1/families/current';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function scenario(familyReads, posts = [], memberId = person, admission = context, profile = null) {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  let keysIssued = 0;
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keysIssued).buffer }),
  });
  await import('../../apps/miniprogram/pages/family-establishment/index');
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      calls.push([path, options.method, options.header, options.data]);
      const [statusCode, payload] = path === '/api/v1/me' ? [200, {
        account: { id: account, createdAt: date, status: 'ACTIVE' },
        person: { id: memberId, createdAt: date, ...(profile ? { profile } : {}) },
      }] : path === current ? familyReads.shift() : posts.shift();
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
  component.configure(transport, admission);
  return { component, calls, transport };
}

it('writes only after the parent confirms and displays success only after matching current family', async () => {
  const { component, calls } = await scenario([missing, missing, [200, record]], [[201, record]]);
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  expect(calls.map(call => call[1])).toEqual(['GET', 'GET']);
  component.enterName({ detail: { value: '  合成家庭  ' } });
  component.confirmAdult({ detail: { value: ['adult'] } });
  await component.createFamily();
  expect(component.data).toMatchObject({ stage: 'created', displayName: '合成家庭' });
  expect(calls.map(call => call.slice(0, 2))).toEqual([
    ['/api/v1/me', 'GET'], [current, 'GET'],
    ['/api/v1/me', 'GET'], [current, 'GET'], ['/api/v1/families', 'POST'], [current, 'GET'],
  ]);
  const post = calls[4];
  expect(post[2]['Idempotency-Key']).toHaveLength(32);
  expect(typeof post[3] === 'string' ? JSON.parse(post[3]) : post[3]).toEqual({
    displayName: '合成家庭', creator: { ageBand: 'ADULT', ageBandSource: 'SELF_STATEMENT' },
  });
});

it.each([
  [[200, record], 'existing'],
  [[403, { code: 'FORBIDDEN', message: 'synthetic' }], 'denied'],
  [[409, { code: 'CURRENT_FAMILY_AMBIGUOUS', message: 'synthetic' }], 'ambiguous'],
  [[404, { code: 'UNKNOWN', message: 'synthetic' }], 'unknown'],
  [[0, null], 'unknown'],
])('offers no create action for %j', async (response, stage) => {
  const { component, calls } = await scenario([response]);
  await vi.waitFor(() => expect(component.data.stage).toBe(stage));
  await component.createFamily();
  expect(calls.map(call => call[1])).toEqual(['GET', 'GET']);
});

it('rejects a replaced person', async () => {
  const { component, calls } = await scenario([], [], family);
  await vi.waitFor(() => expect(component.data.stage).toBe('denied'));
  expect(calls).toHaveLength(1);
});

it('keeps an explicitly read-only session from creating a family', async () => {
  const notGranted = await scenario([], [], person, { ...context, readOnly: true });
  expect(notGranted.component.data.stage).toBe('hidden');
  expect(notGranted.calls).toHaveLength(0);
});

it('requires affirmative adult self-declaration and blocks duplicate submission', async () => {
  const { component, calls } = await scenario([missing, missing, [200, record]], [[201, record]]);
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.createFamily();
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
  component.confirmAdult({ detail: { value: ['adult'] } });
  await Promise.all([component.createFamily(), component.createFamily()]);
  expect(calls.filter(call => call[1] === 'POST')).toHaveLength(1);
});

it('can only report an unconfirmed creation when the service cannot read back the same family', async () => {
  const { component } = await scenario([missing, missing, [200, { ...record, id: person }]], [[201, record]]);
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  component.confirmAdult({ detail: { value: ['adult'] } });
  await component.createFamily();
  expect(component.data).toMatchObject({ stage: 'unconfirmed', displayName: '' });
});

it('rechecks absence before writing and prevents a write after another window establishes a family', async () => {
  const { component, calls } = await scenario([missing, [200, record]]);
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  component.confirmAdult({ detail: { value: ['adult'] } });
  await component.createFamily();
  expect(component.data.stage).toBe('existing');
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
});

it('does not offer adult self-declaration to a known minor', async () => {
  const { component, calls } = await scenario([], [], person, context, {
    ageBand: 'MINOR_14_17', minorMode: true, verifiedSource: 'SELF_STATEMENT',
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('denied'));
  expect(calls).toHaveLength(1);
});

it('does not present a successful creation when the command outcome was lost', async () => {
  const { component, calls } = await scenario([missing, missing, [200, record]], [[0, null]]);
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  component.confirmAdult({ detail: { value: ['adult'] } });
  await component.createFamily();
  expect(component.data.stage).toBe('existing');
  expect(calls.find(call => call[1] === 'POST')[3]).not.toContain('displayName');
  await component.createFamily();
  expect(calls.filter(call => call[1] === 'POST')).toHaveLength(1);
});

it('reuses the same command key when retrying the same details after an uncertain result', async () => {
  const { component, calls } = await scenario(
    [missing, missing, [0, null], missing, missing, [200, record]],
    [[0, null], [201, record]],
  );
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  component.confirmAdult({ detail: { value: ['adult'] } });
  await component.createFamily();
  expect(component.data.stage).toBe('unconfirmed');
  await component.refreshFamily();
  expect(component.data.stage).toBe('ready');
  await component.createFamily();
  expect(component.data.stage).toBe('created');
  const keys = calls.filter(call => call[1] === 'POST').map(call => call[2]['Idempotency-Key']);
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
});

it('preserves the 201 receipt during two ordinary refreshes before allowing the next step', async () => {
  const { component, calls, transport } = await scenario(
    [missing, missing, missing, missing, [200, record]], [[201, record]],
  );
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  component.confirmAdult({ detail: { value: ['adult'] } });
  await component.createFamily();
  expect(component.data.stage).toBe('unconfirmed');
  component.configure(transport, { ...context });
  await component.refreshFamily();
  expect(component.data.stage).toBe('unconfirmed');
  await component.createFamily();
  expect(calls.filter(call => call[1] === 'POST')).toHaveLength(1);
  expect(component.triggerEvent).not.toHaveBeenCalled();
  await component.refreshFamily();
  expect(component.data.stage).toBe('created');
  expect(component.triggerEvent).toHaveBeenCalledExactlyOnceWith('familyconfirmed', { familyId: family });
});

it('withdraws a previously confirmed family on an explicit refusal while retaining it through a transient error', async () => {
  const { component } = await scenario([[200, record], [0, null], [403, { code: 'FORBIDDEN', message: 'synthetic' }]]);
  await vi.waitFor(() => expect(component.data.stage).toBe('existing'));
  expect(component.triggerEvent).toHaveBeenCalledExactlyOnceWith('familyconfirmed', { familyId: family });
  await component.refreshFamily();
  expect(component.triggerEvent).toHaveBeenCalledTimes(1);
  await component.refreshFamily();
  expect(component.data.stage).toBe('denied');
  expect(component.triggerEvent).toHaveBeenLastCalledWith('familyunconfirmed');
});
