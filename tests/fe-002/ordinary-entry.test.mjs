import { afterEach, expect, it, vi } from 'vitest';

const origin = 'https://isolated.invalid';
const id = n => '78000000-0000-4000-8000-' + String(n).padStart(12, '0');
const date = '2026-12-10T00:00:00Z';
const token = 'synthetic-session';
const context = { accountId: id(1), personId: id(2), bearerToken: token, familyId: id(3) };
const approval = { kind: 'sign-in', apiOrigin: origin, approval: { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' } };
const ordinary = () => ({ kind: 'session', source: 'ordinary', apiOrigin: origin, expiresAt: Date.now() + 60_000, context });
const profile = { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function fixture() {
  let app, page;
  const requests = [];
  const pending = new Map();
  const replies = {
    '/api/v1/service-entry': [200, { contentVersion: 'synthetic', serviceScope: '合成服务范围', aiDisclosure: '合成 AI 说明',
      availability: { status: 'UNAVAILABLE', reason: 'SERVICE_OPENING_NOT_VERIFIED' },
      necessaryAuthorization: { status: 'UNAVAILABLE', reason: 'ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED' } }],
    '/api/v1/auth/wechat': [200, { accountId: context.accountId, sessionToken: token,
      expiresAt: new Date(Date.now() + 60_000).toISOString(), person: { id: context.personId, createdAt: date, accountBound: true } }],
    '/api/v1/me': [200, { account: { id: context.accountId, status: 'ACTIVE', createdAt: date },
      person: { id: context.personId, createdAt: date, profile } }],
    '/api/v1/families/current': [200, { id: context.familyId, displayName: '合成家庭', createdAt: date, isManager: true }],
    '/api/v1/auth/logout': [204],
    '/api/v1/cases': [200, { items: [] }],
  };
  const login = vi.fn(({ success }) => success({ code: 'synthetic-code' }));
  vi.stubGlobal('wx', {
    login, getExtConfigSync: () => ({ xiaoshuyinApiOrigin: origin }),
    request(options) {
      const path = new URL(options.url).pathname;
      requests.push([path, options.method, options.header.Authorization, options.data]);
      const deliver = () => {
        const reply = replies[path];
        if (!reply) options.fail({ errMsg: 'request:fail isolated fixture' });
        else options.success({ statusCode: reply[0], data: reply.length > 1 ? JSON.stringify(reply[1]) : '',
          header: reply.length > 1 ? { 'content-type': 'application/json' } : {} });
      };
      if (pending.has(path)) pending.set(path, deliver);
      else queueMicrotask(deliver);
      return { abort() {} };
    },
  });
  vi.stubGlobal('App', value => { app = value; });
  vi.stubGlobal('Page', value => { page = value; });
  vi.stubGlobal('getApp', () => app);
  await import('../../apps/miniprogram/app');
  await import('../../apps/miniprogram/pages/family-entry/index');
  const panel = { ...page, data: structuredClone(page.data), selectComponent() {}, setData(update, ready) {
    this.data = { ...this.data, ...update }; ready?.();
  } };
  return { app, panel, requests, replies, pending, login };
}

it('uses the actual default entry for public facts and rejects invitation, restricted or mismatched handoffs', async () => {
  const { app, panel, requests, login } = await fixture();
  panel.onShow();
  await vi.waitFor(() => expect(panel.data.entry.serviceScope).toBe('合成服务范围'));
  expect(panel.data.entry.aiDisclosure).toBe('合成 AI 说明');
  expect(requests).toEqual([['/api/v1/service-entry', 'GET', undefined, undefined]]);
  app.provideFamilyEntry({ ...approval, approval: { invitation: 'synthetic' } });
  await vi.waitFor(() => expect(panel.data.wechatEntry).not.toBe('checking'));
  await panel.beginWechatSignIn();
  app.provideFamilyEntry({ ...ordinary(), source: 'restricted', context: { ...context, readOnly: true } });
  await vi.waitFor(() => expect(panel.data.wechatEntry).not.toBe('checking'));
  await panel.beginWechatSignIn();
  app.provideFamilyEntry({ ...approval, apiOrigin: 'https://other.invalid' });
  await vi.waitFor(() => expect(panel.data.wechatEntry).not.toBe('checking'));
  await panel.beginWechatSignIn();
  expect(panel.data.wechatEntry).toBe('idle');
  expect(login).not.toHaveBeenCalled();
  expect(requests.every(([path, method]) => method === 'GET' &&
    ['/api/v1/service-entry', '/api/v1/me', '/api/v1/families/current', '/api/v1/cases'].includes(path))).toBe(true);
  expect(requests.some(([path]) => path === '/api/v1/auth/wechat')).toBe(false);
  panel.onUnload();
});

it.each([
  [200, { id: context.familyId, displayName: '合成家庭', createdAt: date, isManager: true }, '已找到当前家庭。'],
  [404, { code: 'CURRENT_FAMILY_NOT_FOUND', message: 'synthetic' }, '已核对本人。当前没有关联的家庭。'],
  [409, { code: 'CURRENT_FAMILY_AMBIGUOUS', message: 'synthetic' }, '已核对本人，暂时无法确认当前家庭。'],
])('exchanges exactly one fresh code and distinguishes family response %s', async (status, body, notice) => {
  const { app, panel, requests, replies, login } = await fixture();
  replies['/api/v1/families/current'] = [status, body];
  app.provideFamilyEntry(approval);
  panel.onShow();
  await vi.waitFor(() => expect(panel.data.wechatEntry).toBe('available'));
  await Promise.all([panel.beginWechatSignIn(), panel.beginWechatSignIn()]);
  expect(login).toHaveBeenCalledTimes(1);
  const exchange = requests.findIndex(([path]) => path === '/api/v1/auth/wechat');
  expect(exchange).toBeGreaterThanOrEqual(0);
  expect(requests.slice(exchange, exchange + 3).map(([path]) => path)).toEqual(['/api/v1/auth/wechat','/api/v1/me','/api/v1/families/current']);
  expect(requests.filter(([, method]) => method === 'POST')).toHaveLength(1);
  if (status === 200) await vi.waitFor(() => expect(panel.data.entry.kind).toBe('no-current'));
  else expect(panel.data.sessionNotice).toBe(notice);
  if (status === 409) {
    expect(app.readFamilyEntry()).toBe(approval);
    expect(panel.data.wechatRetry).toBe(true);
  } else expect(app.readFamilyEntry()).toMatchObject({ kind: 'session', source: 'ordinary' });
  expect(JSON.stringify(panel.data)).not.toContain(token);
  panel.onUnload();
});

it.each([204, 401, 500])('restores an issued session without exchanging and reflects logout response %s', async status => {
  const { app, panel, requests, replies, login } = await fixture();
  replies['/api/v1/auth/logout'] = status === 204 ? [204] : [status, { code: status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR', message: 'synthetic' }];
  app.provideFamilyEntry(ordinary());
  panel.onShow();
  await vi.waitFor(() => expect(panel.data.entry.kind).toBe('no-current'));
  const logout = panel.logOut();
  expect(panel.data.entry.kind).not.toBe('no-current');
  expect(app.readFamilyEntry()).toBeUndefined();
  await logout;
  expect(panel.data.sessionNotice).toBe(status === 500 ? '本机已清除会话，暂时无法核实服务端退出结果。'
    : status === 401 ? '当前会话已失效，本机已清除会话。' : '当前账号已退出。');
  expect(login).not.toHaveBeenCalled();
  expect(requests.map(([path]) => path)).toEqual(['/api/v1/me','/api/v1/families/current','/api/v1/cases','/api/v1/service-entry','/api/v1/auth/logout']);
  panel.onUnload();
});

it('discards a previous family response after withdrawal, rejects changed identity, and clears expired sessions', async () => {
  const { app, panel, replies, pending } = await fixture();
  const issued = ordinary();
  const path = '/api/v1/families/current';
  pending.set(path, true);
  app.provideFamilyEntry(issued);
  panel.onShow();
  await vi.waitFor(() => expect(pending.get(path)).toBeTypeOf('function'));
  app.withdrawFamilyEntry(issued);
  pending.get(path)();
  await vi.waitFor(() => expect(panel.data.entry.serviceScope).toBe('合成服务范围'));
  expect(panel.data.entry.kind).not.toBe('no-current');
  replies['/api/v1/me'][1].person.id = id(9);
  app.provideFamilyEntry(ordinary());
  await vi.waitFor(() => expect(panel.data.sessionNotice).toBe('当前会话已失效，请重新进入。'));
  expect(panel.data.entry.kind).not.toBe('no-current');
  app.provideFamilyEntry({ ...ordinary(), expiresAt: Date.now() - 1 });
  expect(panel.data.sessionNotice).toBe('当前会话已过期。');
  expect(app.readFamilyEntry()).toBeUndefined();
  panel.onUnload();
});


it('keeps the exchanged session private until actual identity and family are verified, then clears a removed family in the host', async () => {
  const { app, panel, replies, requests, login } = await fixture();
  const observed = [];
  app.provideFamilyEntry(approval);
  app.watchFamilyEntry(entry => observed.push(entry));
  const actor = replies['/api/v1/me'];
  replies['/api/v1/me'] = null;
  panel.onShow();
  await vi.waitFor(() => expect(panel.data.wechatEntry).toBe('available'));
  await panel.beginWechatSignIn();
  expect(panel.data.wechatRetry).toBe(true);
  expect(app.readFamilyEntry()).toBe(approval);
  expect(observed).toEqual([]);
  expect(requests.some(([path]) => path === '/api/v1/families/current')).toBe(false);
  replies['/api/v1/me'] = actor;
  await panel.beginWechatSignIn();
  expect(login).toHaveBeenCalledTimes(1);
  expect(app.readFamilyEntry()?.context?.familyId).toBe(context.familyId);
  replies['/api/v1/families/current'] = null;
  panel.refreshEntry();
  await vi.waitFor(() => expect(panel.data.entry.kind).toBe('unknown'));
  expect(app.readFamilyEntry().context.familyId).toBe(context.familyId);
  expect(panel.data.entry.canEstablishFamily).toBeUndefined();
  replies['/api/v1/families/current'] = [404, { code: 'CURRENT_FAMILY_NOT_FOUND', message: 'synthetic' }];
  panel.refreshEntry();
  await vi.waitFor(() => expect(panel.data.sessionNotice).toBe('已核对本人。当前没有关联的家庭。'));
  expect(app.readFamilyEntry().context).not.toHaveProperty('familyId');
  expect(observed).toHaveLength(2);
  expect(requests.filter(([,method]) => method === 'POST')).toHaveLength(1);
  panel.onUnload();
});
