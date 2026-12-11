import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, date, family, person, token } from '../family-entry/fixtures.mjs';

const context = { accountId: account, personId: person, familyId: family, bearerToken: token };
const child = '00000000-0000-4000-8000-000000000025';
const target = { familyId: family, personId: child, label: '刚刚为其建档的这位孩子' };
const challenge = 'q'.repeat(192);
const pendingRoute = '/api/v1/identity-bindings/pending';
const pairingRoute = '/api/v1/identity-bindings/pairing-decision';
const expiry = '2099-01-01T00:00:00.000Z';
const attemptId = '00000000-0000-4000-8000-000000000026';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllTimers();
  vi.resetModules();
});

async function mount({ scope = context, selection = target, currentActor = person, posts = [[200, { state: 'COMMITTED' }]],
  attempts = [{ attemptId, createdAt: date, expiresAt: expiry }],
  pending = [200, { attempts }] } = {}) {
  let component;
  let keys = 0;
  const camera = vi.fn();
  vi.stubGlobal('Component', definition => { component = definition; });
  vi.stubGlobal('wx', {
    scanCode: camera,
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keys).buffer }),
  });
  await import('../../apps/miniprogram/pages/binding-confirmation/index');
  const calls = [];
  const decide = vi.fn(() => posts.shift());

  function respond(path) {
    if (path === '/api/v1/me') return [200, {
      account: { id: account, status: 'ACTIVE', createdAt: date },
      person: { id: currentActor, createdAt: date,
        profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } },
    }];
    if (path === '/api/v1/families/current') return [200, { id: family, isManager: false, createdAt: date }];
    if (path === pendingRoute) return pending;
    if (path === pairingRoute) return decide();
    throw new Error('Unexpected request path: ' + path);
  }

  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const url = new URL(options.url);
      calls.push({ url, method: options.method, headers: options.header, body: options.data && JSON.parse(options.data) });
      const [statusCode, body] = respond(url.pathname);
      queueMicrotask(() => {
        if (statusCode) {
          options.success({ statusCode, data: JSON.stringify(body), header: { 'content-type': 'application/json' } });
        } else {
          options.fail({ errMsg: 'request:fail synthetic unavailable' });
        }
      });
      return { abort() {} };
    },
  } });
  const panel = {
    ...component.methods,
    data: { ...component.data },
    setData(update) { Object.assign(this.data, update); },
  };
  panel.configure(transport, scope, selection);
  const writes = () => calls.filter(call => call.method === 'POST');
  const hide = () => component.pageLifetimes.hide.call(panel);
  return { panel, writes, calls, hide, camera };
}

function attest(panel, selected = ['target', 'recognition', 'material'], material = challenge) {
  if (!panel.data.manualPairing) panel.openManualPairing();
  panel.enterPairing({ detail: { value: material } });
  panel.setAttestation({ detail: { value: selected } });
}

it('reads for the named target using only the independent second-party session and never writes on viewing', async () => {
  const { panel, calls, writes } = await mount();
  expect(calls).toEqual([]);
  await panel.openPairing();
  await panel.openPairing();
  expect(panel.data.stage).toBe('review');
  expect(panel.data.label).toBe(target.label);
  expect(calls.map(call => call.url.pathname)).toEqual([
    '/api/v1/me', '/api/v1/families/current', pendingRoute,
    '/api/v1/me', '/api/v1/families/current', pendingRoute,
  ]);
  expect(calls[2].url.searchParams.get('personId')).toBe(child);
  expect(calls.every(call => call.headers.Authorization === 'Bearer ' + token)).toBe(true);
  expect(writes()).toEqual([]);
  expect(JSON.stringify(panel.data)).not.toContain(attemptId);
});

it.each([
  { scope: { ...context, readOnly: true }, stage: 'hidden' },
  { selection: null, stage: 'missing' },
  { selection: { ...target, label: child }, stage: 'missing' },
  { selection: { ...target, familyId: child }, stage: 'missing' },
  { currentActor: child, stage: 'unavailable', identityCheck: true },
  { pending: [404, { code: 'BINDING_NOT_FOUND', message: 'synthetic' }], stage: 'unavailable', identityCheck: true },
  { attempts: [{ attemptId, createdAt: date, expiresAt: date }], stage: 'empty', identityCheck: true },
])('fails closed before write when target, scope, session or current pending record is unavailable (%j)', async scenario => {
  const { panel, calls, writes } = await mount(scenario);
  await panel.openPairing();
  attest(panel);
  await panel.affirmPairing();
  expect(panel.data.stage).toBe(scenario.stage);
  expect(writes()).toEqual([]);
  if (!scenario.identityCheck) expect(calls).toEqual([]);
});

it('requires both human attestations and exact material, then submits one decision without participating', async () => {
  const { panel, calls, writes } = await mount();
  await panel.openPairing();
  attest(panel, ['material', 'target']);
  await panel.affirmPairing();
  attest(panel, ['material', 'target', 'recognition'], challenge.slice(1));
  await panel.affirmPairing();
  expect(writes()).toEqual([]);
  attest(panel);
  expect(JSON.stringify(panel.data)).not.toContain(challenge);
  await Promise.all([panel.affirmPairing(), panel.affirmPairing()]);
  const [request] = writes();
  expect(writes()).toHaveLength(1);
  expect(request.url.pathname).toBe(pairingRoute);
  expect(request.url.search).toBe('');
  expect(request.body).toEqual({
    personId: child, pairingChallenge: challenge, decision: 'AFFIRM', targetConfirmed: true,
    candidateRecognized: true, confirmationVersion: 'second-party-recognition-v1', idempotencyKey: expect.stringMatching(/^[a-f0-9]{32}$/),
  });
  expect(panel.data.stage).toBe('submitted');
  expect(calls.every(call => !call.url.pathname.includes('participation'))).toBe(true);
});

it('explicitly rejects only the exact challenge using the two false attestation flags', async () => {
  const { panel, writes } = await mount({ posts: [[200, { state: 'TERMINAL' }]] });
  await panel.openPairing();
  attest(panel, ['material']);
  await panel.rejectPairing();
  expect(writes()).toHaveLength(1);
  expect(writes()[0].body).toMatchObject({ personId: child, pairingChallenge: challenge, decision: 'REJECT',
    targetConfirmed: false, candidateRecognized: false });
  expect(panel.data.stage).toBe('submitted');
});

it.each([
  [404, { code: 'BINDING_NOT_FOUND', message: 'synthetic mismatch' }],
  [200, { state: 'TERMINAL' }],
])('does not report a matched acceptance after mismatch, expiry or a terminal affirmative response', async (status, body) => {
  const { panel, writes } = await mount({ posts: [[status, body]] });
  await panel.openPairing();
  attest(panel);
  await panel.affirmPairing();
  expect(panel.data.stage).toBe('unconfirmed');
  await panel.openPairing();
  expect(writes()).toHaveLength(1);
});

it('retries an uncertain response only after an explicit tap and uses the same exact request', async () => {
  const { panel, writes } = await mount({ posts: [[0], [200, { state: 'COMMITTED' }]] });
  await panel.openPairing();
  attest(panel);
  await panel.affirmPairing();
  expect(panel.data.stage).toBe('retry');
  expect(writes()).toHaveLength(1);
  await panel.retryPairing();
  expect(writes()).toHaveLength(2);
  expect(writes()[0].body).toEqual(writes()[1].body);
  expect(panel.data.stage).toBe('submitted');
});

it('discards the in-progress pairing on hide before any delayed result or submit can act', async () => {
  const { panel, writes, hide } = await mount();
  const opening = panel.openPairing();
  hide();
  await opening;
  attest(panel);
  await panel.affirmPairing();
  expect(writes()).toEqual([]);
  expect(panel.data.stage).toBe('hidden');
});

it('uses the camera and exact QR result without writing or carrying attestations over to the scanned material', async () => {
  const { panel, calls, writes, camera } = await mount();
  await panel.openPairing();
  attest(panel);
  const reads = calls.length;
  panel.scanPairing();
  expect(camera).toHaveBeenCalledOnce();
  const [options] = camera.mock.calls[0];
  expect(options).toMatchObject({ onlyFromCamera: true, scanType: ['qrCode'] });
  const material = 'aB9-_Z90'.repeat(24);
  options.success({ scanType: 'QR_CODE', result: material });
  expect(panel.data).toMatchObject({ validInput: true, scanning: false, confirmsTarget: false, recognizes: false, presentsMaterial: false });
  expect(JSON.stringify(panel.data)).not.toContain(material);
  await panel.affirmPairing();
  expect(calls).toHaveLength(reads);
  expect(writes()).toEqual([]);
  panel.setAttestation({ detail: { value: ['target', 'recognition', 'material'] } });
  await panel.affirmPairing();
  expect(writes()).toHaveLength(1);
  expect(writes()[0].body).toMatchObject({ pairingChallenge: material });
});

it.each(['cancel', 'url', 'wrong type', 'line break'])('keeps an invalid or cancelled scan ready for retry (%s)', async outcome => {
  const { panel, calls, writes, camera } = await mount();
  await panel.openPairing();
  const reads = calls.length;
  panel.scanPairing();
  const [options] = camera.mock.calls[0];
  if (outcome === 'cancel') options.fail({ errMsg: 'scanCode:fail cancel' });
  else if (outcome === 'wrong type') options.success({ scanType: 'CODE_128', result: challenge });
  else options.success({ scanType: 'QR_CODE', result: outcome === 'url' ? 'https://fixture.invalid' : challenge.slice(1) + '\n' });
  expect(panel.data).toMatchObject({ validInput: false, scanning: false, stage: 'review' });
  await panel.rejectPairing();
  expect(calls).toHaveLength(reads);
  expect(writes()).toEqual([]);
});

it('discards camera callbacks after hide and drops elapsed local scan material without a write', async () => {
  vi.useFakeTimers();
  const { panel, writes, camera, hide } = await mount();
  await panel.openPairing();
  panel.scanPairing();
  camera.mock.calls[0][0].success({ scanType: 'QR_CODE', result: challenge });
  await vi.advanceTimersByTimeAsync(30_000);
  expect(panel.data.validInput).toBe(false);
  await panel.affirmPairing();
  panel.scanPairing();
  hide();
  camera.mock.calls[1][0].success({ scanType: 'QR_CODE', result: challenge });
  expect(panel.data).toMatchObject({ stage: 'hidden', validInput: false });
  expect(writes()).toEqual([]);
});

it('does not open the camera when the last server pending record expires after entering review', async () => {
  const start = Date.parse(date) + 1;
  vi.useFakeTimers({ now: start });
  const { panel, camera, writes } = await mount({
    attempts: [{ attemptId, createdAt: date, expiresAt: new Date(start + 1000).toISOString() }],
  });
  await panel.openPairing();
  expect(panel.data.stage).toBe('review');
  vi.setSystemTime(start + 1000);
  panel.scanPairing();
  expect(camera).not.toHaveBeenCalled();
  expect(panel.data.stage).toBe('empty');
  expect(writes()).toEqual([]);
});
