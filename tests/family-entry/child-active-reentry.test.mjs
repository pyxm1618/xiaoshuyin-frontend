import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createFamilyEntryHost } from '../../apps/miniprogram/family-entry-host';
import { account, caseId, date, person, service } from './fixtures.mjs';

const origin = 'https://fixture.invalid';
const activePath = '/api/v1/participations/self/active';
const participationId = 'f0000000-0000-4000-8000-000000000005';
const unrelatedId = 'f0000000-0000-4000-8000-000000000006';
const recordPath = '/api/v1/participations/' + participationId;
const logoutPath = '/api/v1/auth/logout';
const markup = name => readFileSync(new URL('../../apps/miniprogram/pages/' + name, import.meta.url), 'utf8');

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function mount() {
  const host = createFamilyEntryHost();
  const calls = [];
  let issuance = 0;
  let key = 0;
  let ids = [participationId];
  let actor = person;
  let listed = true;
  let participationState = 'ACTIVE';
  let discoveryError;
  let writeRejected = false;
  let recoverWrite;
  let holdDiscovery;
  let pageDefinition;
  let componentDefinition;
  const wait = work => vi.waitFor(work);
  const session = () => 'synthetic-child-' + issuance;
  const record = () => ({ id: participationId, caseId, personId: actor, state: participationState, createdAt: date });
  vi.stubGlobal('getApp', () => host);
  vi.stubGlobal('Page', definition => { pageDefinition = definition; });
  vi.stubGlobal('Component', definition => { componentDefinition = definition; });
  vi.stubGlobal('wx', {
    getExtConfigSync: () => ({ xiaoshuyinApiOrigin: origin }),
    login({ success }) { success({ code: 'synthetic-code' }); },
    getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(++key).buffer }); },
    request(options) {
      const path = new URL(options.url).pathname;
      const bearer = options.header.Authorization;
      const body = options.data && JSON.parse(options.data);
      calls.push({ method: options.method, path, bearer, body });
      const authenticated = bearer === 'Bearer ' + session();
      let reply;
      if (path === '/api/v1/service-entry') reply = [200, service];
      else if (path === '/api/v1/auth/wechat') {
        issuance++;
        reply = [200, { accountId: account, person: { id: person, createdAt: date },
          sessionToken: session(), expiresAt: '2099-01-01T00:00:00Z' }];
      } else if (authenticated && path === '/api/v1/me') {
        reply = [200, { account: { id: account, status: 'ACTIVE', createdAt: date },
          person: { id: person, createdAt: date, profile: { ageBand: 'MINOR_14_17', minorMode: true, verifiedSource: 'GUARDIAN_OBSERVATION' } } }];
      } else if (authenticated && path === activePath) {
        reply = discoveryError ?? [200, { participationIds: listed ? ids : [] }];
      } else if (authenticated && path === recordPath) {
        reply = [200, record()];
      } else if (authenticated && path === recordPath + '/withdraw') {
        if (recoverWrite) {
          reply = [500, { code: 'INTERNAL_ERROR', message: 'synthetic uncertain write' }];
          recoverWrite = false;
        } else if (writeRejected) {
          reply = [409, { code: 'PARTICIPATION_STATE_CONFLICT', message: 'synthetic conflict', currentState: 'WITHDRAWN' }];
        } else {
          participationState = 'WITHDRAWN';
          listed = false;
          reply = [200, record()];
        }
      } else if (authenticated && path === logoutPath) reply = [204];

      const resolve = () => reply
        ? options.success({ statusCode: reply[0], ...(reply.length > 1
          ? { data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json' } } : {}) })
        : options.fail({ errMsg: 'unexpected synthetic route' });
      if (path === activePath && holdDiscovery) {
        holdDiscovery = resolve;
      } else queueMicrotask(resolve);
      return { abort() {} };
    },
  });
  await import('../../apps/miniprogram/pages/participation/active-reentry');
  await import('../../apps/miniprogram/pages/family-entry/index');
  const setData = function (fields, done) { this.data = { ...this.data, ...fields }; done?.(); };
  const component = { ...componentDefinition.methods, data: componentDefinition.data, setData };
  const page = { ...pageDefinition, data: pageDefinition.data, setData,
    selectComponent: selector => selector === '#active-child-reentry' ? component : undefined };
  page.onShow();
  host.provideFamilyEntry({ kind: 'sign-in', apiOrigin: origin,
    approval: { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' } });
  const stage = expected => wait(() => expect(component.data.stage).toBe(expected));
  const signIn = async expected => {
    expect(page.data.wechatEntry).toBe('available');
    await page.beginWechatSignIn();
    await stage(expected);
    expect(page.data.childEntryVisible).toBe(true);
  };
  const finish = () => page.onUnload();
  return { calls, page, component, stage, signIn, finish,
    changeHostEntry() { host.provideFamilyEntry({ kind: 'sign-in', apiOrigin: origin,
      approval: { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' } }); },
    discover(idsToList) { ids = idsToList; },
    mismatchRecord() { actor = unrelatedId; },
    revoke() { listed = false; },
    expireRecord() { participationState = 'EXPIRED'; },
    rejectNextWrite() { writeRejected = true; },
    loseSession() { discoveryError = [401, { code: 'UNAUTHENTICATED', message: 'synthetic expiry' }]; },
    recoverSession() { discoveryError = undefined; },
    failNextWrite() { recoverWrite = true; },
    holdActiveRead() { holdDiscovery = true; },
    releaseActiveRead() { const release = holdDiscovery; holdDiscovery = undefined; release(); },
    async waitUntilHeld() { await wait(() => expect(typeof holdDiscovery).toBe('function')); },
  };
}

function writes(calls) { return calls.filter(call => call.path.endsWith('/withdraw')); }

it('uses ordinary sign-in again, permits an explicit withdrawal and then sees the empty current list', async () => {
  const runtime = await mount();
  const { page, component, calls } = runtime;
  try {
    expect(markup('family-entry/index.wxml')).toContain('wx:if="{{childEntryVisible}}" id="active-child-reentry"');
    expect(markup('participation/active-reentry.wxml')).toContain('bindtap="confirmWithdrawal"');
    await runtime.signIn('active');
    await page.logOut();
    expect(page.data.childEntryVisible).toBe(false);
    expect(component.data.stage).toBe('loading');
    expect(calls.find(call => call.path === logoutPath).bearer).toBe('Bearer synthetic-child-1');
    await runtime.signIn('active');
    expect(calls.filter(call => call.path === activePath).at(-1).bearer).toBe('Bearer synthetic-child-2');
    expect(page.connectedContext).toBeUndefined();
    expect(component.data).toEqual({ stage: 'active' });
    expect(calls.some(call => call.path.startsWith('/api/v1/cases') || call.path.includes('families')
      || call.path.includes('participation-invites'))).toBe(false);
    component.chooseWithdrawal();
    expect(component.data.stage).toBe('confirm');
    expect(writes(calls)).toHaveLength(0);
    component.confirmWithdrawal();
    component.confirmWithdrawal();
    await runtime.stage('withdrawn');
    expect(writes(calls)).toEqual([{
      method: 'POST', path: recordPath + '/withdraw', bearer: 'Bearer synthetic-child-2',
      body: { idempotencyKey: '01'.repeat(16) },
    }]);
    component.reload();
    await runtime.stage('empty');
    component.confirmWithdrawal();
    expect(writes(calls)).toHaveLength(1);
  } finally { runtime.finish(); }
});

it('keeps empty and ambiguous results distinct and refuses a mismatched record despite a listed ID', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    runtime.discover([participationId, unrelatedId]);
    await runtime.signIn('ambiguous');
    expect(calls.some(call => call.path === recordPath)).toBe(false);
    component.chooseWithdrawal();
    component.confirmWithdrawal();
    expect(writes(calls)).toHaveLength(0);
    runtime.discover([]);
    component.reload();
    await runtime.stage('empty');
    runtime.discover([participationId]);
    runtime.mismatchRecord();
    component.reload();
    await runtime.stage('unavailable');
    component.chooseWithdrawal();
    component.confirmWithdrawal();
    expect(writes(calls)).toHaveLength(0);
  } finally { runtime.finish(); }
});

it('drops a late discovery on background, then refreshes current rights and clears a lost session', async () => {
  const runtime = await mount();
  const { page, component, calls } = runtime;
  try {
    await runtime.signIn('active');
    runtime.holdActiveRead();
    component.reload();
    await runtime.waitUntilHeld();
    page.onHide();
    runtime.releaseActiveRead();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(component.data.stage).toBe('loading');
    runtime.revoke();
    page.onShow();
    await runtime.stage('empty');
    expect(calls.filter(call => call.path === recordPath)).toHaveLength(1);
    runtime.loseSession();
    component.reload();
    await vi.waitFor(() => expect(page.data.childEntryVisible).toBe(false));
    expect(page.data.wechatEntry).toBe('available');
    expect(page.data.sessionNotice).toContain('会话已失效');
    runtime.recoverSession();
    await runtime.signIn('empty');
    expect(calls.filter(call => call.path === activePath).at(-1).bearer).toBe('Bearer synthetic-child-2');
  } finally { runtime.finish(); }
});

it('requires re-reading and reconfirming the selection before retrying with the same key', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    await runtime.signIn('active');
    runtime.failNextWrite();
    component.chooseWithdrawal();
    component.confirmWithdrawal();
    await runtime.stage('unconfirmed');
    component.confirmWithdrawal();
    expect(writes(calls)).toHaveLength(1);
    component.reload();
    await runtime.stage('active');
    component.chooseWithdrawal();
    component.confirmWithdrawal();
    await runtime.stage('withdrawn');
    expect(writes(calls)).toHaveLength(2);
    expect(writes(calls)[1].body).toEqual(writes(calls)[0].body);
  } finally { runtime.finish(); }
});


it('writes nothing when backing out or when the participation expires before the confirmed action', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    await runtime.signIn('active');
    component.chooseWithdrawal();
    expect(component.data.stage).toBe('confirm');
    component.reload();
    await runtime.stage('active');
    component.confirmWithdrawal();
    expect(writes(calls)).toHaveLength(0);

    component.chooseWithdrawal();
    runtime.expireRecord();
    component.confirmWithdrawal();
    await runtime.stage('unavailable');
    expect(writes(calls)).toHaveLength(0);
  } finally { runtime.finish(); }
});

it('keeps a service conflict separate from a withdrawal receipt and shows only the new session on replacement', async () => {
  const runtime = await mount();
  const { page, component, calls } = runtime;
  try {
    await runtime.signIn('active');
    runtime.rejectNextWrite();
    component.chooseWithdrawal();
    component.confirmWithdrawal();
    await runtime.stage('unavailable');
    expect(writes(calls)).toHaveLength(1);
    runtime.holdActiveRead();
    component.reload();
    await runtime.waitUntilHeld();
    runtime.changeHostEntry();
    expect(page.data.childEntryVisible).toBe(false);
    runtime.releaseActiveRead();
    runtime.discover([]);
    await runtime.signIn('empty');
    expect(calls.filter(call => call.path === activePath).at(-1).bearer).toBe('Bearer synthetic-child-2');
    expect(component.data).toEqual({ stage: 'empty' });
  } finally { runtime.finish(); }
});


it('rechecks the sole discovered ID at confirmation and writes nothing if it becomes ambiguous', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    await runtime.signIn('active');
    component.chooseWithdrawal();
    runtime.discover([participationId, unrelatedId]);
    component.confirmWithdrawal();
    await runtime.stage('ambiguous');
    expect(writes(calls)).toHaveLength(0);
    expect(calls.filter(call => call.path === recordPath)).toHaveLength(1);
  } finally { runtime.finish(); }
});
