import { expect, it, vi } from 'vitest';
import { onsiteWindowMs } from '../../apps/miniprogram/pages/identity-pairing/material';
import { createInviteBinding } from '../../apps/miniprogram/pages/participation/binding';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, person, date } from '../family-entry/fixtures.mjs';

const participationId = 'f0000000-0000-4000-8000-000000000009';
const token = 'synthetic-binding-invitation';
const context = 'synthetic-binding-context';
const key = 'synthetic-binding-key';
const issued = { sessionToken: 'synthetic-bound-bearer', account: { id: account }, person: { id: person } };
const challenge = 'A'.repeat(192);
const notice = { version: 'synthetic-v1', title: '合成告知', body: '合成正文' };
const bootstrapPath = '/api/v1/identity-bindings/bootstrap';
const decisionPath = '/api/v1/identity-bindings/candidate-decision';
const statusPath = '/api/v1/identity-bindings/status';
const sessionPath = '/api/v1/identity-bindings/session';

function trial({ bootstrap = { binding: 'NOT_COMPLETED', pendingContextToken: context }, publicStatus = 200,
  invitationExpiry = '2099-01-01T00:00:00Z' } = {}) {
  let status = 'NOT_COMPLETED';
  let loginCalls = 0;
  const requests = [];
  const views = [];
  const handoffs = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      const body = options.data ? JSON.parse(options.data) : undefined;
      requests.push([path, options.method, options.header, body]);
      const payload = {
        [bootstrapPath]: bootstrap,
        [decisionPath]: body?.decision === 'REJECT' ? { binding: 'NOT_COMPLETED' } : { binding: 'NOT_COMPLETED', pairingChallenge: challenge },
        [statusPath]: { binding: status },
        [sessionPath]: { binding: 'COMMITTED', ...issued },
        ['/api/v1/participation-invites/' + token]: publicStatus === 200
          ? { participationId, expiresAt: invitationExpiry, state: 'PENDING', notice }
          : { code: 'INVITATION_NOT_AVAILABLE', message: 'synthetic' },
      }[path];
      const statusCode = path.startsWith('/api/v1/participation-invites/') ? publicStatus : 200;
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const binding = createInviteBinding(
    transport, token, view => views.push(view), (bound, id) => handoffs.push([bound, id]),
    async () => { loginCalls++; return 'synthetic-one-time-code'; }, async () => key,
  );
  return {
    binding, requests, handoffs,
    view: () => views.at(-1),
    logins: () => loginCalls,
    commit: () => { status = 'COMMITTED'; },
  };
}

it('only launches WeChat after user intent and hands off a REUSED session from the invitation-specific bootstrap', async () => {
  const flow = trial({ bootstrap: { binding: 'REUSED', ...issued } });
  expect(flow.logins()).toBe(0);
  await Promise.all([flow.binding.start(), flow.binding.start()]);
  expect(flow.logins()).toBe(1);
  expect(flow.requests.map(([path]) => path)).toEqual(['/api/v1/participation-invites/' + token, bootstrapPath]);
  expect(flow.requests[1][3]).toEqual({ code: 'synthetic-one-time-code', invitationToken: token, idempotencyKey: key });
  expect(flow.handoffs).toEqual([[{ accountId: account, personId: person, bearerToken: issued.sessionToken }, participationId]]);
});

it('waits without changing participation, then exchanges only after a confirmed status', async () => {
  const flow = trial();
  await flow.binding.start();
  expect(flow.view()).toEqual({ kind: 'candidate' });
  await flow.binding.affirm();
  expect(flow.requests.at(-1).slice(0, 2)).toEqual([decisionPath, 'POST']);
  expect(flow.requests.at(-1)[2]['X-Binding-Context']).toBe(context);
  expect(flow.requests.at(-1)[3]).toEqual({ decision: 'AFFIRM', confirmationVersion: 'candidate-binding-v1', idempotencyKey: key });
  expect(flow.view()).toEqual({ kind: 'waiting' });
  flow.binding.showPairing();
  expect(flow.view()).toEqual({ kind: 'waiting', pairingVisible: true });
  expect(flow.binding.readVisiblePairing()).toBe(challenge);
  await flow.binding.check();
  expect(flow.view()).toEqual({ kind: 'waiting' });
  expect(flow.requests.at(-1).slice(0, 2)).toEqual([statusPath, 'GET']);
  expect(flow.handoffs).toEqual([]);
  flow.commit();
  await flow.binding.check();
  expect(flow.requests.at(-1).slice(0, 2)).toEqual([sessionPath, 'POST']);
  expect(flow.handoffs).toHaveLength(1);
});

it('keeps a masked rejection incomplete and does not send a decline or a leave command', async () => {
  const flow = trial();
  await flow.binding.start();
  await flow.binding.reject();
  expect(flow.view()).toEqual({ kind: 'incomplete' });
  expect(flow.requests.at(-1)[3]).toEqual({ decision: 'REJECT', idempotencyKey: key });
  flow.binding.clear();
  await flow.binding.check();
  expect(flow.requests.map(([path]) => path).slice(1)).toEqual([bootstrapPath, decisionPath]);
  expect(flow.handoffs).toHaveLength(0);
});

it('does not start WeChat on an unavailable invitation or treat bare COMMITTED replay as a session', async () => {
  const unavailable = trial({ publicStatus: 404 });
  await unavailable.binding.start();
  expect(unavailable.logins()).toBe(0);
  expect(unavailable.view()).toEqual({ kind: 'unavailable' });
  const replay = trial({ bootstrap: { binding: 'COMMITTED' } });
  await replay.binding.start();
  expect(replay.view()).toEqual({ kind: 'incomplete' });
  expect(replay.handoffs).toHaveLength(0);
});

it('connects the native Verify action to the existing P37 panel without putting credentials in view data', async () => {
  let registered;
  let logins = 0;
  const writes = [];
  const render = [];
  vi.stubGlobal('Component', value => { registered = value; });
  vi.stubGlobal('wx', {
    login(options) { logins++; options.success({ code: 'synthetic-native-code' }); },
    getRandomValues(options) { options.success({ randomValues: new Uint8Array(16).fill(7).buffer }); },
  });
  try {
    await import('../../apps/miniprogram/pages/participation/index');
    const native = {
      ...registered.methods,
      data: structuredClone(registered.data),
      setData(update) { Object.assign(this.data, update); render.push(update); },
      triggerEvent() {},
    };
    const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
      request(options) {
        const path = new URL(options.url).pathname;
        if (options.method === 'POST') writes.push([path, JSON.parse(options.data)]);
        const payload = {
          ['/api/v1/participation-invites/' + token]: { participationId, expiresAt: date, state: 'PENDING', notice },
          [bootstrapPath]: { binding: 'REUSED', ...issued },
          '/api/v1/me': {
            account: { id: account, status: 'ACTIVE', createdAt: date },
            person: { id: person, createdAt: date, profile: { ageBand: 'MINOR_14_17', minorMode: true, verifiedSource: 'SYNTHETIC' } },
          },
          ['/api/v1/participations/' + participationId]: {
            id: participationId, caseId: account, personId: person, state: 'PENDING', createdAt: date,
          },
        }[path];
        queueMicrotask(() => options.success({ statusCode: 200, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } }));
        return { abort() {} };
      },
    } });
    native.configure(transport, { inviteToken: token });
    await vi.waitFor(() => expect(native.data.view.kind).toBe('preview'));
    expect(logins).toBe(0);
    native.verifyIdentity();
    await vi.waitFor(() => expect(native.data.view.actions).toEqual(['accept', 'decline']));
    expect(logins).toBe(1);
    expect(writes).toEqual([[bootstrapPath, {
      code: 'synthetic-native-code', invitationToken: token, idempotencyKey: '07'.repeat(16),
    }]]);
    const visible = JSON.stringify(render);
    for (const secret of [token, issued.sessionToken, 'synthetic-native-code']) {
      expect(visible).not.toContain(secret);
    }
    native.clear();
    expect(native.data.view.kind).toBe('hidden');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('hides material after the local display window, after leaving and at the public invitation expiry', async () => {
  vi.useFakeTimers();
  try {
    const expiry = Date.now() + onsiteWindowMs + 5;
    const flow = trial({ invitationExpiry: new Date(expiry).toISOString() });
    await flow.binding.start();
    await flow.binding.affirm();
    expect(flow.binding.readVisiblePairing()).toBeUndefined();
    flow.binding.showPairing();
    expect(flow.binding.readVisiblePairing()).toBe(challenge);
    await vi.advanceTimersByTimeAsync(onsiteWindowMs);
    expect(flow.binding.readVisiblePairing()).toBeUndefined();
    expect(flow.view()).toEqual({ kind: 'waiting' });
    flow.binding.showPairing();
    await vi.advanceTimersByTimeAsync(5);
    expect(flow.binding.readVisiblePairing()).toBeUndefined();
    expect(flow.binding.showPairing()).toBeUndefined();
    flow.binding.clear();
    expect(flow.view()).toEqual({ kind: 'idle' });
  } finally {
    vi.useRealTimers();
  }
});

it('renders the candidate QR into the native canvas only after tapping to present it', async () => {
  let definition;
  const canvas = { setFillStyle: vi.fn(), fillRect: vi.fn(), draw: vi.fn() };
  const drawContext = vi.fn(() => canvas);
  vi.stubGlobal('Component', component => { definition = component; });
  vi.stubGlobal('wx', {
    createCanvasContext: drawContext,
    login: ({ success }) => success({ code: 'synthetic-native-code' }),
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }),
  });
  vi.resetModules();
  try {
    await import('../../apps/miniprogram/pages/participation/index');
    const requestPaths = [];
    const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
      request(options) {
        const path = new URL(options.url).pathname;
        requestPaths.push(path);
        const data = {
          ['/api/v1/participation-invites/' + token]: { participationId,
            expiresAt: '2099-01-01T00:00:00Z', state: 'PENDING', notice },
          [bootstrapPath]: { binding: 'NOT_COMPLETED', pendingContextToken: context },
          [decisionPath]: { binding: 'NOT_COMPLETED', pairingChallenge: challenge },
        }[path];
        queueMicrotask(() => options.success({ statusCode: 200, data: JSON.stringify(data), header: { 'content-type': 'application/json' } }));
        return { abort() {} };
      },
    } });
    const native = {
      ...definition.methods,
      data: structuredClone(definition.data),
      setData(update, afterRender) {
        Object.assign(this.data, update);
        afterRender?.();
      },
      triggerEvent() {},
    };
    native.configure(transport, { inviteToken: token });
    await vi.waitFor(() => expect(native.data.view.kind).toBe('preview'));
    native.verifyIdentity();
    await vi.waitFor(() => expect(native.data.bindingView.kind).toBe('candidate'));
    native.affirmIdentity();
    await vi.waitFor(() => expect(native.data.bindingView.kind).toBe('waiting'));
    expect(drawContext).not.toHaveBeenCalled();
    expect(JSON.stringify(native.data)).not.toContain(challenge);
    const requestCount = requestPaths.length;
    native.showPairing();
    expect(drawContext).toHaveBeenCalledWith('onsite-pairing-qr', native);
    expect(canvas.fillRect).toHaveBeenCalledWith(0, 0, 260, 260);
    expect(canvas.draw).toHaveBeenCalledOnce();
    expect(requestPaths).toHaveLength(requestCount);
    expect(JSON.stringify(native.data)).not.toContain(challenge);
    definition.pageLifetimes.hide.call(native);
    expect(native.data.bindingView.kind).toBe('idle');
    expect(native.data.pairingText).toBe('');
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
