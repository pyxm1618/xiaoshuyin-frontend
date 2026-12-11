import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, caseId, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';

const opened = { ...overview, status: 'OPEN' };
const historical = { ...opened, version: opened.version + 1, status: 'CLOSED', phase: 'CLOSED', primary: false };
const locator = { caseId, version: opened.version };
const scope = testReadContext;

async function mount({ granted = scope, manager = true, duplicate = false, writeResponse = 'valid', delayedRead = false, onUnauthenticated } = {}) {
  let definition;
  vi.stubGlobal('Component', entry => { definition = entry; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/case-closure/index');
  let record = opened;
  let historyVisible = !delayedRead;
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      const body = options.data ? JSON.parse(options.data) : undefined;
      calls.push({ method: options.method, path, body, headers: options.header });
      const source = path === '/api/v1/cases' && record.status === 'CLOSED' && !historyVisible ? opened : record;
      const fixed = {
        '/api/v1/me': [200, { account: { id: account, createdAt: date, status: 'ACTIVE' }, person: {
          id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' },
        } }],
        '/api/v1/families/current': [200, { id: family, createdAt: date, isManager: manager }],
        '/api/v1/cases': [200, { items: [source, ...(duplicate ? [{ ...source, id: family, primary: false }] : [])] }],
        ['/api/v1/cases/' + caseId]: [200, record],
      };
      let reply = fixed[path];
      if (path.endsWith('/close') && options.method === 'POST') {
        if (writeResponse === 'unauthenticated') reply = [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }];
        else if (writeResponse === 'conflict') reply = [409, { code: 'SAFETY_HOLD_BLOCKED', message: 'synthetic' }];
        else {
          record = historical;
          reply = writeResponse === 'unknown' ? undefined : [200, { caseId, status: 'CLOSED', phase: 'CLOSED',
            caseVersion: historical.version, closureReason: 'USER_WITHDREW', closedAt: date }];
        }
      }
      queueMicrotask(() => reply
        ? options.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json' } })
        : options.fail({ errMsg: 'request:fail synthetic disconnect' }));
      return { abort() {} };
    },
  } });
  const panel = {
    ...definition.methods, data: structuredClone(definition.data),
    setData(fields) { Object.assign(this.data, fields); },
    triggerEvent: vi.fn(),
  };
  panel.configure(transport, granted, locator, onUnauthenticated);
  return { panel, calls, update: value => { record = value; }, release: () => { historyVisible = true; } };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('requires a second explicit action and verifies the exact closed historical Case', async () => {
  const { panel, calls } = await mount();
  await panel.reviewClosure();
  expect(panel.data.view).toMatchObject({ kind: 'confirm', record: { createdDate: date.slice(0, 10) } });
  expect(JSON.stringify(panel.data)).not.toContain(caseId);
  panel.cancelClosure();
  await panel.confirmClosure();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  await panel.reviewClosure();
  await Promise.all([panel.confirmClosure(), panel.confirmClosure()]);
  expect(calls.filter(call => call.method === 'POST')).toEqual([expect.objectContaining({
    path: '/api/v1/cases/' + caseId + '/close', body: { reason: 'USER_WITHDREW' },
    headers: expect.objectContaining({ 'If-Match': '"case-v' + opened.version + '"', 'Idempotency-Key': '0'.repeat(32) }),
  })]);
  expect(panel.triggerEvent).toHaveBeenCalledExactlyOnceWith('viewclosed', { caseId, verifiedSubmission: true });
});

it.each([{ granted: { ...testReadContext, readOnly: true } }, { manager: false }, { duplicate: true }])('preserves zero writes for unavailable authority or an ambiguous record (%j)', async choice => {
  const { panel, calls } = await mount(choice);
  await panel.reviewClosure();
  await panel.confirmClosure();
  expect(['hidden', 'stopped']).toContain(panel.data.view.kind);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('stops the command after observing a newer Safety Hold', async () => {
  const { panel, calls, update } = await mount();
  await panel.reviewClosure();
  update({ ...opened, status: 'SAFETY_HOLD', version: opened.version + 1 });
  await panel.confirmClosure();
  expect(panel.data.view.kind).toBe('stopped');
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it.each([['unknown', false], ['valid', true]])('only rereads after missing history data (%s)', async (writeResponse, verifiedSubmission) => {
  const { panel, calls, release } = await mount({ writeResponse, delayedRead: true });
  await panel.reviewClosure();
  await panel.confirmClosure();
  expect(panel.data.view.kind).toBe('uncertain');
  expect(panel.triggerEvent).not.toHaveBeenCalled();
  release();
  await panel.reloadClosure();
  expect(panel.triggerEvent).toHaveBeenCalledExactlyOnceWith('viewclosed', { caseId, verifiedSubmission });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});

it('invalidates only the session that received the closure 401', async () => {
  const { createFamilyEntryHost } = await import('../../apps/miniprogram/family-entry-host');
  const host = createFamilyEntryHost();
  const apiOrigin = 'https://fixture.invalid';
  const approval = { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' };
  const original = { kind: 'session', source: 'ordinary', apiOrigin, context: scope,
    expiresAt: Date.now() + 60_000, reentryApproval: approval };
  const replacement = { ...original, context: { ...scope, bearerToken: 'different-synthetic-session' } };
  let page;
  vi.stubGlobal('getApp', () => host);
  vi.stubGlobal('Page', registered => { page = registered; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const parent = {
    ...page, runtimeEntry: original, connectedContext: scope,
    setData: vi.fn(),
    leaveFamilySession: vi.fn(() => host.withdrawFamilyEntry(original)),
  };
  const { panel, calls } = await mount({
    writeResponse: 'unauthenticated',
    onUnauthenticated: () => parent.expireClosureSession(scope, original),
  });
  host.provideFamilyEntry(original);
  await panel.reviewClosure();
  await panel.confirmClosure();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  expect(calls.at(-1).path).toBe('/api/v1/cases/' + caseId + '/close');
  expect(panel.triggerEvent).not.toHaveBeenCalled();
  expect(parent.leaveFamilySession).toHaveBeenCalledExactlyOnceWith('当前会话已失效，请重新登录。');
  expect(host.readFamilyEntry()).toEqual({ kind: 'sign-in', apiOrigin, approval });

  host.provideFamilyEntry(replacement);
  parent.expireClosureSession(scope, original);
  parent.runtimeEntry = replacement;
  parent.connectedContext = replacement.context;
  parent.expireClosureSession(scope, original);
  expect(parent.leaveFamilySession).toHaveBeenCalledTimes(1);
  expect(host.readFamilyEntry()).toBe(replacement);
});
