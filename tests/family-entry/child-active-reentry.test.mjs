import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createFamilyEntryHost } from '../../apps/miniprogram/family-entry-host';
import { account, caseId, date, family, person, service } from './fixtures.mjs';

const origin = 'https://fixture.invalid';
const activePath = '/api/v1/participations/self/active';
const participationId = 'f0000000-0000-4000-8000-000000000005';
const unrelatedId = 'f0000000-0000-4000-8000-000000000006';
const recordPath = '/api/v1/participations/' + participationId;
const responsePath = recordPath + '/responses';
const privateText = '我想先说说自己的想法。';
const receiptId = 'f0000000-0000-4000-8000-000000000008';
const agreementPath = '/api/v1/cases/' + caseId + '/digital-use/contract/current/versions';
const confirmPath = '/api/v1/cases/' + caseId + '/digital-use/contract/1/confirm';
const pendingTerm = { state: 'PENDING' };
const firstAgreement = {
  id: 'f0000000-0000-4000-8000-000000000009', familyId: family, caseId, version: 1, draftRevision: 2,
  status: 'PENDING_CONFIRMATION', reviewState: 'CURRENT', adultPartyPersonId: unrelatedId, childPartyPersonId: person,
  childParticipationId: null, sourceTemplateVersion: 'synthetic', dependencyRefs: [], childConfirmation: null,
  parentConfirmation: { kind: 'ADULT', accountId: unrelatedId, personId: unrelatedId, draftRevision: 2,
    confirmedAt: date, authorizationAction: 'CASE_RESPOND_ASSESSMENT_SCENE' },
  supersedesId: null, createdByPersonId: unrelatedId, updateReason: null, updateTrigger: null,
  createdAt: date, updatedAt: date, activatedAt: null, supersededAt: null, pausedAt: null,
  terms: { purpose: pendingTerm, phoneUseRules: { state: 'VALUE', value: '用餐时把手机放在桌外。' },
    executionPeriod: pendingTerm, parentSupportMeasures: pendingTerm, supervisionMeasures: pendingTerm,
    incentives: pendingTerm, breachResponsibilities: pendingTerm },
};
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
  let participationCaseId = caseId;
  let privateReplyMode;
  let holdPrivateReply;
  let failNextParticipationRead = false;
  let discoveryError;
  let writeRejected = false;
  let recoverWrite;
  let holdDiscovery;
  let holdAgreement;
  let agreementReadFails = false;
  let signatureTimesOut = false;
  let expectedCaseVersion = 4;
  let agreement = firstAgreement;
  const agreementIncludes = [];
  const agreementKeys = [];
  let pageDefinition;
  let componentDefinition;
  const wait = work => vi.waitFor(work);
  const session = () => 'synthetic-child-' + issuance;
  const record = () => ({ id: participationId, caseId: participationCaseId, personId: actor, state: participationState, createdAt: date });
  vi.stubGlobal('getApp', () => host);
  vi.stubGlobal('Page', definition => { pageDefinition = definition; });
  vi.stubGlobal('Component', definition => { componentDefinition = definition; });
  vi.stubGlobal('wx', {
    getExtConfigSync: () => ({ xiaoshuyinApiOrigin: origin }),
    login({ success }) { success({ code: 'synthetic-code' }); },
    getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(++key).buffer }); },
    request(options) {
      const url = new URL(options.url);
      const path = url.pathname;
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
        reply = failNextParticipationRead ? [500, { code: 'INTERNAL_ERROR', message: 'synthetic read failure' }] : [200, record()];
        failNextParticipationRead = false;
      } else if (authenticated && path === responsePath) {
        const mode = privateReplyMode;
        privateReplyMode = undefined;
        if (mode === 'match-then-read-fails') failNextParticipationRead = true;
        if (mode === 'expired') reply = [401, { code: 'UNAUTHENTICATED', message: 'synthetic expiry' }];
        else if (mode === 'denied') reply = [403, { code: 'PARTICIPATION_PROCESSING_DISALLOWED', message: 'synthetic denial' }];
        else if (mode === 'timeout') {
          queueMicrotask(() => options.fail({ errMsg: 'request:fail timeout' }));
          return { abort() {} };
        } else reply = [201, { id: receiptId, caseId, participationId,
          authorPersonId: mode === 'mismatch' ? unrelatedId : person, content: body.content, createdAt: date }];
      } else if (authenticated && path === agreementPath) {
        agreementIncludes.push(url.searchParams.get('include'));
        reply = agreementReadFails ? [500, { code: 'INTERNAL_ERROR', message: 'synthetic read failure' }]
          : agreement.status === 'ACTIVE'
          ? [200, { activeVersion: { contract: agreement, execution: { status: 'EXECUTABLE' } }, openRevision: null, expectedCaseVersion: null }]
          : [200, { activeVersion: null, openRevision: agreement, expectedCaseVersion }];
      } else if (authenticated && path === confirmPath) {
        agreementKeys.push(options.header['Idempotency-Key']);
        if (signatureTimesOut) {
          signatureTimesOut = false;
          queueMicrotask(() => options.fail({ errMsg: 'request:fail timeout' }));
          return { abort() {} };
        }
        agreement = { ...agreement, status: 'ACTIVE', childParticipationId: participationId, activatedAt: date,
          childConfirmation: { kind: 'CHILD', accountId: account, personId: person, draftRevision: agreement.draftRevision,
            confirmedAt: date, authorizationAction: 'PHONE_USE_CONTRACT_CONFIRM_SELF', participationId } };
        reply = [200, agreement];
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
      } else if (path === responsePath && holdPrivateReply) {
        holdPrivateReply = resolve;
      } else if (path === agreementPath && holdAgreement) {
        holdAgreement = resolve;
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
  return { calls, page, component, stage, signIn, finish, agreementIncludes, agreementKeys,
    failAgreementReads() { agreementReadFails = true; },
    timeoutNextSignature() { signatureTimesOut = true; },
    limitToRead() { expectedCaseVersion = null; },
    holdAgreementRead() { holdAgreement = true; },
    async waitUntilAgreementHeld() { await wait(() => expect(typeof holdAgreement).toBe('function')); },
    releaseAgreementRead() { const release = holdAgreement; holdAgreement = undefined; release(); },
    changeHostEntry() { host.provideFamilyEntry({ kind: 'sign-in', apiOrigin: origin,
      approval: { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' } }); },
    discover(idsToList) { ids = idsToList; },
    mismatchRecord() { actor = unrelatedId; },
    changeRecordCase() { participationCaseId = unrelatedId; },
    nextPrivateReply(mode) { privateReplyMode = mode; },
    holdPrivateReply() { holdPrivateReply = true; },
    async waitUntilPrivateReplyHeld() { await wait(() => expect(typeof holdPrivateReply).toBe('function')); },
    releasePrivateReply() { const release = holdPrivateReply; holdPrivateReply = undefined; release(); },
    revoke() { listed = false; },
    expireRecord() { participationState = 'EXPIRED'; },
    rejectNextWrite() { writeRejected = true; },
    loseSession() { discoveryError = [401, { code: 'UNAUTHENTICATED', message: 'synthetic expiry' }]; },
    recoverSession() { discoveryError = undefined; },
    failNextWrite() { recoverWrite = true; },
    holdActiveRead() { holdDiscovery = true; },
    takeActiveRead() { const release = holdDiscovery; holdDiscovery = undefined; return release; },
    releaseActiveRead() { this.takeActiveRead()(); },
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
    expect(component.data.view).toMatchObject({ kind: 'state', state: 'ACTIVE' });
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
    expect(component.data).toEqual({ stage: 'empty', view: null, privateReplyLimit: 2000 });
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


it('continues from ordinary child reentry to exact agreement read, explicit signature and readback', async () => {
  const runtime = await mount();
  const { component, calls, page } = runtime;
  try {
    const reentryTemplate = markup('participation/active-reentry.wxml');
    expect(reentryTemplate).toContain('<import src="./index.wxml" />');
    expect(reentryTemplate).toContain('is="phone-agreement"');
    const invited = markup('participation/index.wxml');
    expect(invited).toContain('name="phone-agreement"');
    expect(invited).toContain('bindtap="openAgreement">查看与我有关的手机约定');
    expect(invited).toContain('bindtap="submitAgreementSignature">我同意这些条款并签署');
    await runtime.signIn('active');
    await page.logOut();
    await runtime.signIn('active');
    expect(calls.some(call => call.path === agreementPath)).toBe(false);
    component.openAgreement();
    await vi.waitFor(() => expect(component.data.view).toMatchObject({
      agreement: { open: { version: 1, revision: 2, terms: expect.arrayContaining([{ label: '手机使用细则', value: '用餐时把手机放在桌外。' }]) } },
      canSignAgreement: true,
    }));
    expect(runtime.agreementIncludes).toEqual(['CHILD_CONFIRMATION_CONTEXT']);
    component.chooseAgreementSignature();
    expect(component.data.view.agreementStatus).toBe('confirm');
    expect(calls.filter(call => call.path === confirmPath)).toEqual([]);
    component.submitAgreementSignature();
    await vi.waitFor(() => expect(component.data.view).toMatchObject({
      agreement: { active: { version: 1, revision: 2, signature: 'active' } },
    }));
    expect(calls.filter(call => call.path === confirmPath)).toEqual([{
      method: 'POST', path: confirmPath, bearer: 'Bearer synthetic-child-2',
      body: { expectedCaseVersion: 4, expectedDraftRevision: 2 },
    }]);
    expect(runtime.agreementKeys).toEqual(['01'.repeat(16)]);
    expect(calls.filter(call => call.path === agreementPath)).toHaveLength(3);
    expect(component.data.view.canSignAgreement).toBeUndefined();
    component.closeAgreement();
    expect(component.data.view.agreement).toBeUndefined();
    component.chooseWithdrawal();
    expect(component.data.stage).toBe('confirm');
  } finally { runtime.finish(); }
});

it('shows only readable terms when the child confirmation context is null, then clears on logout', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    runtime.limitToRead();
    await runtime.signIn('active');
    component.openAgreement();
    await vi.waitFor(() => expect(component.data.view).toMatchObject({ agreement: { open: { version: 1, revision: 2 } } }));
    expect(component.data.view.canSignAgreement).toBeUndefined();
    component.chooseAgreementSignature();
    component.submitAgreementSignature();
    expect(calls.filter(call => call.path === confirmPath)).toEqual([]);
    await runtime.page.logOut();
    expect(component.data).toEqual({ stage: 'loading', view: null, privateReplyLimit: 2000 });
  } finally { runtime.finish(); }
});

it('drops a late agreement when re-discovery is ambiguous and rechecks unique scope before submitting', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    await runtime.signIn('active');
    runtime.holdAgreementRead();
    component.openAgreement();
    await runtime.waitUntilAgreementHeld();
    runtime.discover([participationId, unrelatedId]);
    runtime.releaseAgreementRead();
    await runtime.stage('ambiguous');
    expect(component.data.view).toBeNull();
    runtime.discover([participationId]);
    component.reload();
    await runtime.stage('active');
    component.openAgreement();
    await vi.waitFor(() => expect(component.data.view.canSignAgreement).toBe(true));
    component.chooseAgreementSignature();
    runtime.revoke();
    component.submitAgreementSignature();
    await runtime.stage('empty');
    expect(component.data.view).toBeNull();
    expect(calls.filter(call => call.path === confirmPath)).toEqual([]);
  } finally { runtime.finish(); }
});

it('retains the original signature key if a reentry reload is attempted while reconfirming an unresolved signature', async () => {
  const runtime = await mount();
  const { component, calls, agreementKeys } = runtime;
  try {
    await runtime.signIn('active');
    component.openAgreement();
    await vi.waitFor(() => expect(component.data.view.canSignAgreement).toBe(true));
    component.chooseAgreementSignature();
    runtime.timeoutNextSignature();
    component.submitAgreementSignature();
    await runtime.stage('agreement-recovery');
    expect(component.data.view.pendingSignature).toBe(true);
    component.closeAgreement();
    expect(component.data.view.pendingSignature).toBe(true);

    component.recheckAgreementSignature();
    await vi.waitFor(() => expect(component.data.view.agreementStatus).toBe('retry-confirm'));
    const beforeReload = calls.length;
    component.reload();
    expect(component.data.view.agreementStatus).toBe('retry-confirm');
    expect(calls).toHaveLength(beforeReload);
    expect(agreementKeys).toEqual(['01'.repeat(16)]);

    component.submitAgreementSignature();
    await vi.waitFor(() => expect(component.data.view.agreement?.active?.signature).toBe('active'));
    expect(agreementKeys).toEqual(['01'.repeat(16), '01'.repeat(16)]);
    const signatures = calls.filter(call => call.path === confirmPath);
    expect(signatures).toHaveLength(2);
    expect(signatures[0]).toEqual(signatures[1]);
  } finally { runtime.finish(); }
});

it('returns to fresh participation and permits explicit withdrawal despite persistent agreement reads failing', async () => {
  const runtime = await mount();
  const { component, calls } = runtime;
  try {
    await runtime.signIn('active');
    runtime.failAgreementReads();
    component.openAgreement();
    await runtime.stage('agreement-recovery');
    expect(component.data.view.pendingSignature).toBe(false);
    component.openAgreement();
    await vi.waitFor(() => expect(calls.filter(call => call.path === agreementPath)).toHaveLength(2));
    await runtime.stage('agreement-recovery');
    expect(markup('participation/active-reentry.wxml')).toContain('allowReturnToParticipation: true');
    expect(markup('participation/index.wxml')).toContain('bindtap="closeAgreement">返回我的参与');
    const readsBeforeReturn = calls.filter(call => call.path === activePath).length;
    component.closeAgreement();
    await runtime.stage('active');
    expect(calls.filter(call => call.path === activePath)).toHaveLength(readsBeforeReturn + 1);
    expect(component.data.view.agreement).toBeUndefined();
    expect(calls.filter(call => call.path === confirmPath)).toEqual([]);
    expect(writes(calls)).toEqual([]);
    component.chooseWithdrawal();
    expect(component.data.stage).toBe('confirm');
    component.confirmWithdrawal();
    await runtime.stage('withdrawn');
    expect(writes(calls)).toHaveLength(1);
  } finally { runtime.finish(); }
});

function privateReplyWrites(calls) {
  return calls.filter(call => call.path === responsePath && call.method === 'POST');
}

function privateReplyStage(native, kind) {
  return vi.waitFor(() => expect(native.component.data.view?.reply?.kind).toBe(kind));
}

async function composePrivateReply(native) {
  native.component.openPrivateReply();
  await privateReplyStage(native, 'notice');
  native.component.startPrivateReply();
  native.component.editPrivateReply({ detail: { value: privateText } });
}

it('opens the shared private reply notice from ordinary sign-in, lets the child skip, and records only the explicit submission', async () => {
  const reentry = markup('participation/active-reentry.wxml');
  const original = markup('participation/index.wxml');
  expect(reentry).toContain('<import src="./index.wxml"');
  expect(reentry).toContain('is="private-reply"');
  const panel = original.match(/<template name="private-reply">([\s\S]*?)<\/template>/)?.[1];
  expect(panel).toContain('答复也不会加入共同方案');
  const button = (template, label) => template.match(new RegExp('<button [^>]*bindtap="([^"]+)"[^>]*>' + label + '</button>'))?.[1];
  const native = await mount();
  const tap = (template, label) => {
    const handler = button(template, label);
    expect(handler).toBeTruthy();
    native.component[handler]();
  };
  try {
    await native.signIn('active');
    tap(reentry, '我的私下答复');
    await privateReplyStage(native, 'notice');
    tap(panel, '略过');
    await native.stage('active');
    expect(privateReplyWrites(native.calls)).toEqual([]);
    tap(reentry, '我的私下答复');
    await privateReplyStage(native, 'notice');
    tap(panel, '开始填写');
    const input = panel.match(/<textarea[^>]*bindinput="([^"]+)"/)?.[1];
    native.component[input]({ detail: { value: privateText } });
    expect(privateReplyWrites(native.calls)).toEqual([]);
    tap(panel, '提交我的私下答复');
    await privateReplyStage(native, 'recorded');
    expect(privateReplyWrites(native.calls)).toEqual([
      { method: 'POST', path: responsePath, bearer: 'Bearer synthetic-child-1',
        body: { content: privateText, idempotencyKey: expect.any(String) } },
    ]);
    expect(JSON.stringify(native.component.data)).not.toContain(privateText);
    expect(native.calls.every(call => !/\/participation-invites\/|\/families\/|\/cases\//.test(call.path))).toBe(true);
  } finally { native.finish(); }
});

it.each(['ambiguous', 'changed case'])('does not write a private reply when the verified scope becomes %s', async change => {
  const native = await mount();
  try {
    await native.signIn('active');
    await composePrivateReply(native);
    if (change === 'ambiguous') native.discover([participationId, unrelatedId]);
    else native.changeRecordCase();
    native.component.submitPrivateReply();
    if (change === 'ambiguous') await native.stage('ambiguous');
    else await privateReplyStage(native, 'unavailable');
    expect(privateReplyWrites(native.calls)).toEqual([]);
  } finally { native.finish(); }
});

it('requires the original intent for an explicit retry and discards it when the child returns to participation', async () => {
  const native = await mount();
  try {
    await native.signIn('active');
    await composePrivateReply(native);
    native.nextPrivateReply('timeout');
    native.component.submitPrivateReply();
    await privateReplyStage(native, 'retry');
    native.nextPrivateReply('mismatch');
    native.component.submitPrivateReply();
    await vi.waitFor(() => expect(privateReplyWrites(native.calls)).toHaveLength(2));
    await privateReplyStage(native, 'retry');
    const [first, retry] = privateReplyWrites(native.calls);
    expect(retry.body).toEqual(first.body);
    native.component.closePrivateReply();
    await native.stage('active');
    await composePrivateReply(native);
    native.component.submitPrivateReply();
    await privateReplyStage(native, 'recorded');
    expect(privateReplyWrites(native.calls)[2].body.idempotencyKey).not.toBe(first.body.idempotencyKey);
  } finally { native.finish(); }
});

it('returns to sign-in on a private reply 401 and does not revive the old intent', async () => {
  const native = await mount();
  try {
    await native.signIn('active');
    await composePrivateReply(native);
    native.nextPrivateReply('expired');
    native.component.submitPrivateReply();
    await vi.waitFor(() => expect(native.page.data.childEntryVisible).toBe(false));
    expect(privateReplyWrites(native.calls)).toHaveLength(1);
    await native.signIn('active');
    native.component.openPrivateReply();
    await privateReplyStage(native, 'notice');
    expect(privateReplyWrites(native.calls)).toHaveLength(1);
  } finally { native.finish(); }
});

it('drops an exact private reply receipt when the sole participation becomes ambiguous while the write is in flight', async () => {
  const native = await mount();
  try {
    await native.signIn('active');
    await composePrivateReply(native);
    native.holdPrivateReply();
    native.component.submitPrivateReply();
    await native.waitUntilPrivateReplyHeld();
    native.discover([participationId, unrelatedId]);
    native.releasePrivateReply();
    await native.stage('ambiguous');
    expect(native.component.data.view).toBeNull();
    expect(privateReplyWrites(native.calls)).toHaveLength(1);
  } finally { native.finish(); }
});

it('only reads to verify continued access after an exact 201 and an uncertain participation read', async () => {
  const native = await mount();
  try {
    await native.signIn('active');
    await composePrivateReply(native);
    native.nextPrivateReply('match-then-read-fails');
    native.component.submitPrivateReply();
    await privateReplyStage(native, 'receipt-check');
    const template = markup('participation/index.wxml');
    const recheck = template.match(/bindtap="([^"]+)">重新核对我的参与<\/button>/)?.[1];
    expect(recheck).toBeTruthy();
    const callCount = native.calls.length;
    native.component.submitPrivateReply();
    native.component[recheck]();
    await privateReplyStage(native, 'recorded');
    expect(privateReplyWrites(native.calls)).toHaveLength(1);
    expect(native.calls.slice(callCount).map(({ method, path }) => [method, path])).toEqual([
      ['GET', '/api/v1/me'], ['GET', recordPath], ['GET', activePath],
    ]);
  } finally { native.finish(); }
});

it('returns from an in-flight private reply check without reopening the notice when the old read finishes', async () => {
  const native = await mount();
  try {
    await native.signIn('active');
    native.holdActiveRead();
    native.component.openPrivateReply();
    await native.waitUntilHeld();
    await privateReplyStage(native, 'checking');
    const releaseOldRead = native.takeActiveRead();
    const template = markup('participation/index.wxml');
    const back = template.match(/bindtap="([^"]+)">返回参与页<\/button>/)?.[1];
    expect(back).toBeTruthy();
    native.component[back]();
    await native.stage('active');
    releaseOldRead();
    await new Promise(resolve => setImmediate(resolve));
    expect(native.component.data.view?.kind).toBe('state');
    expect(native.component.data.view.canOpenPrivateReply).toBe(true);
    expect(privateReplyWrites(native.calls)).toEqual([]);
  } finally { native.finish(); }
});
