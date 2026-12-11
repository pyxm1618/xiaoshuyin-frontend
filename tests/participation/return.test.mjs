import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, person, caseId, date, family } from '../family-entry/fixtures.mjs';

const id = 'f0000000-0000-4000-8000-000000000009';
const otherPerson = 'f0000000-0000-4000-8000-000000000008';
const invite = 'synthetic-return-invitation';
const bearerToken = 'synthetic-return-child-session';
const invitationPath = '/api/v1/participation-invites/' + invite;
const participationPath = '/api/v1/participations/' + id;
const agreementPath = '/api/v1/cases/' + caseId + '/digital-use/contract/current/versions';
const pendingTerm = { state: 'PENDING' };
const activeAgreement = {
  id: 'f0000000-0000-4000-8000-00000000000a', familyId: family, caseId, version: 1, draftRevision: 1,
  status: 'ACTIVE', reviewState: 'CURRENT', adultPartyPersonId: otherPerson, childPartyPersonId: person,
  childParticipationId: id, sourceTemplateVersion: 'synthetic', dependencyRefs: [],
  parentConfirmation: null, childConfirmation: null, supersedesId: null, createdByPersonId: otherPerson,
  updateReason: null, updateTrigger: null,
  createdAt: date, updatedAt: date, activatedAt: date, supersededAt: null, pausedAt: null,
  terms: { purpose: pendingTerm, phoneUseRules: { state: 'VALUE', value: '餐桌以外使用手机。' },
    executionPeriod: pendingTerm, parentSupportMeasures: pendingTerm, supervisionMeasures: pendingTerm,
    incentives: pendingTerm, breachResponsibilities: pendingTerm },
};
const foreignAgreement = {
  ...activeAgreement, id: 'f0000000-0000-4000-8000-00000000000b', version: 2,
  status: 'DRAFT', childPartyPersonId: otherPerson, activatedAt: null,
  terms: { ...activeAgreement.terms, phoneUseRules: { state: 'VALUE', value: '他人的条款。' } },
};
const ownDraft = { ...foreignAgreement, childPartyPersonId: person, terms: activeAgreement.terms,
  childParticipationId: null, status: 'DRAFT' };
const adultSignature = revision => ({
  kind: 'ADULT', accountId: otherPerson, personId: otherPerson,
  draftRevision: revision, confirmedAt: date, authorizationAction: 'CASE_RESPOND_ASSESSMENT_SCENE',
});
const bootstrap = '/api/v1/identity-bindings/bootstrap';
const notice = { version: 'return-test', title: '合成邀请', body: '合成告知' };

async function harness({ openRevision = foreignAgreement, withdrawDuringRead = false, effective = activeAgreement,
  expectedVersion, issue = '', ageBand = 'MINOR_14_17' } = {}) {
  vi.resetModules();
  let registered;
  let onAppHide;
  let actor = person;
  let state = 'PENDING';
  let left = 0;
  let canReadAgreement = true;
  let breakIdentity = false;
  let currentDraft = openRevision;
  let version = expectedVersion;
  let sequence = 6;
  const signatures = [];
  const includes = [];
  const calls = [];
  vi.stubGlobal('Component', options => { registered = options; });
  vi.stubGlobal('wx', {
    login(options) { options.success({ code: 'synthetic-return-wechat-code' }); },
    getRandomValues(options) { options.success({ randomValues: new Uint8Array(16).fill(++sequence).buffer }); },
    onAppHide(listener) { onAppHide = listener; },
  });
  await import('../../apps/miniprogram/pages/participation/index');
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const url = new URL(options.url);
      const path = url.pathname;
      calls.push([options.method, path, options.header.Authorization]);
      if (path === invitationPath + '/accept') state = 'ACTIVE';
      if (path === participationPath + '/withdraw') state = 'WITHDRAWN';
      if (path === agreementPath) includes.push(url.searchParams.get('include'));
      if (path.endsWith('/confirm')) {
        const body = JSON.parse(options.data);
        signatures.push({ path, body, key: options.header['Idempotency-Key'], bearer: options.header.Authorization });
        if ((issue === 'network' || issue === 'service' || issue === 'committed') && signatures.length === 1) {
          if (issue !== 'network') breakIdentity = true;
          if (issue === 'committed') currentDraft = { ...currentDraft, status: 'PENDING_CONFIRMATION', childParticipationId: id,
            childConfirmation: { kind: 'CHILD', accountId: account, personId: person, draftRevision: currentDraft.draftRevision,
              confirmedAt: date, authorizationAction: 'PHONE_USE_CONTRACT_CONFIRM_SELF', participationId: id } };
          if (breakIdentity) {
            queueMicrotask(() => options.success({ statusCode: 500, data: JSON.stringify({ code: 'INTERNAL_ERROR', message: 'isolated' }),
              header: { 'content-type': 'application/json' } }));
            return { abort() {} };
          }
          queueMicrotask(() => options.fail({ errMsg: 'request:fail connection lost' }));
          return { abort() {} };
        }
        if ((issue === 'case' || issue === 'revision') && signatures.length === 1) {
          if (issue === 'case') version++;
          else {
            currentDraft = { ...currentDraft, draftRevision: currentDraft.draftRevision + 1,
              terms: { ...currentDraft.terms, phoneUseRules: { state: 'VALUE', value: '新版条款，须重新核对。' } } };
          }
          queueMicrotask(() => options.success({ statusCode: 409,
            data: JSON.stringify({ code: issue === 'case' ? 'STALE_CASE_VERSION' : 'PHONE_USE_CONTRACT_STALE_REVISION', message: 'isolated' }),
            header: { 'content-type': 'application/json' } }));
          return { abort() {} };
        }
        const signed = { ...currentDraft, status: currentDraft.parentConfirmation ? 'ACTIVE' : 'PENDING_CONFIRMATION',
          childParticipationId: id, childConfirmation: {
            kind: 'CHILD', accountId: account, personId: person, draftRevision: currentDraft.draftRevision,
            confirmedAt: date, authorizationAction: 'PHONE_USE_CONTRACT_CONFIRM_SELF', participationId: id,
          } };
        if (signed.status === 'ACTIVE') { effective = { ...signed, activatedAt: date }; currentDraft = null; }
        else currentDraft = signed;
        queueMicrotask(() => options.success({ statusCode: 200, data: JSON.stringify(signed),
          header: { 'content-type': 'application/json' } }));
        return { abort() {} };
      }
      if (path === '/api/v1/me' && breakIdentity) {
        breakIdentity = false;
        queueMicrotask(() => options.success({ statusCode: 500, data: JSON.stringify({ code: 'INTERNAL_ERROR', message: 'isolated' }),
          header: { 'content-type': 'application/json' } }));
        return { abort() {} };
      }
      const publicUnavailable = path === invitationPath && state !== 'PENDING';
      if (path === agreementPath && withdrawDuringRead) state = 'WITHDRAWN';
      const agreementUnavailable = path === agreementPath && !canReadAgreement;
      const payload = agreementUnavailable ? { code: 'PHONE_USE_CONTRACT_NOT_FOUND', message: 'synthetic' }
        : publicUnavailable ? { code: 'INVITATION_NOT_AVAILABLE', message: 'synthetic' } : {
        [invitationPath]: { participationId: id, expiresAt: date, state: 'PENDING', notice },
        [agreementPath]: { activeVersion: effective ? { contract: effective, execution: { status: 'EXECUTABLE' } } : null,
          openRevision: currentDraft, ...(url.searchParams.get('include') && version !== undefined
            ? { expectedCaseVersion: currentDraft?.childConfirmation || !currentDraft ? null : version } : {}) },
        [bootstrap]: { binding: 'REUSED', sessionToken: bearerToken, account: { id: account }, person: { id: person } },
        '/api/v1/me': {
          account: { id: account, status: 'ACTIVE', createdAt: date },
          person: { id: actor, createdAt: date, profile: { ageBand, minorMode: true, verifiedSource: 'SYNTHETIC' } },
        },
        [participationPath]: { id, caseId, personId: person, state, createdAt: date },
        [invitationPath + '/accept']: { id, caseId, personId: person, state, createdAt: date },
        [participationPath + '/withdraw']: { id, caseId, personId: person, state, createdAt: date },
      }[path];
      queueMicrotask(() => options.success({ statusCode: publicUnavailable || agreementUnavailable ? 404 : 200,
        data: JSON.stringify(payload), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const mount = () => {
    const page = {
      ...registered.methods, data: structuredClone(registered.data),
      setData(update) { Object.assign(this.data, update); },
      triggerEvent(event) { if (event === 'leave') left++; },
    };
    page.configure(transport, { inviteToken: invite });
    return page;
  };
  return {
    calls, signatures, includes, mount, revokeAgreement: () => { canReadAgreement = false; }, hideApp: () => onAppHide?.(), left: () => left, switchActor: () => { actor = otherPerson; },
    coldStart: async () => {
      const previousProcessHide = onAppHide;
      vi.resetModules();
      await import('../../apps/miniprogram/pages/participation/index');
      previousProcessHide?.();
    },
  };
}

async function acceptAndLeave(flow) {
  const initial = flow.mount();
  await vi.waitFor(() => expect(initial.data.view.kind).toBe('preview'));
  initial.verifyIdentity();
  await vi.waitFor(() => expect(initial.data.view.actions).toEqual(['accept', 'decline']));
  initial.accept();
  initial.confirm();
  await vi.waitFor(() => expect(initial.data.view.state).toBe('ACTIVE'));
  const beforeLeave = flow.calls.length;
  initial.leave();
  expect(flow.calls).toHaveLength(beforeLeave);
  expect(flow.left()).toBe(1);
}

it('returns through the authenticated foreground session after acceptance and can independently confirm withdrawal', async () => {
  try {
    const flow = await harness();
    await acceptAndLeave(flow);
    const count = flow.calls.length;
    const returned = flow.mount();
    await vi.waitFor(() => expect(returned.data.view).toEqual({ kind: 'state', state: 'ACTIVE', actions: ['withdraw'], canOpenPrivateReply: true }));
    expect(flow.calls.slice(count)).toEqual([
      ['GET', '/api/v1/me', 'Bearer ' + bearerToken],
      ['GET', participationPath, 'Bearer ' + bearerToken],
    ]);
    returned.withdraw();
    expect(flow.calls.filter(([method]) => method === 'POST').map(([, path]) => path)).toEqual([bootstrap, invitationPath + '/accept']);
    returned.confirm();
    await vi.waitFor(() => expect(returned.data.view.state).toBe('WITHDRAWN'));
    expect(flow.calls.filter(([method]) => method === 'POST').map(([, path]) => path))
      .toEqual([bootstrap, invitationPath + '/accept', participationPath + '/withdraw']);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each(['background', 'changed actor', 'cold start'])('keeps the old invitation private after %s', async reason => {
  try {
    const flow = await harness();
    await acceptAndLeave(flow);
    if (reason === 'background') flow.hideApp();
    if (reason === 'changed actor') flow.switchActor();
    if (reason === 'cold start') await flow.coldStart();
    const count = flow.calls.length;
    const returned = flow.mount();
    await vi.waitFor(() => expect(returned.data.view).toEqual({ kind: 'unavailable' }));
    expect(flow.calls.slice(count)).toEqual(reason === 'changed actor'
      ? [['GET', '/api/v1/me', 'Bearer ' + bearerToken]]
      : [['GET', invitationPath, undefined]]);
    returned.withdraw();
    returned.confirm();
    expect(flow.calls.filter(([method]) => method === 'POST').map(([, path]) => path)).toEqual([bootstrap, invitationPath + '/accept']);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('lets an accepted invitee read only their agreement with the scoped child session, then clears it on leave', async () => {
  try {
    const flow = await harness();
    await acceptAndLeave(flow);
    const returned = flow.mount();
    await vi.waitFor(() => expect(returned.data.view.state).toBe('ACTIVE'));
    const before = flow.calls.length;
    returned.openAgreement();
    await vi.waitFor(() => expect(returned.data.view.agreement).toMatchObject({
      kind: 'available', active: { version: 1, terms: expect.arrayContaining([
        { label: '手机使用细则', value: '餐桌以外使用手机。' },
      ]) }, open: null,
    }));
    expect(flow.calls.slice(before)).toEqual([
      ['GET', '/api/v1/me', 'Bearer ' + bearerToken],
      ['GET', participationPath, 'Bearer ' + bearerToken],
      ['GET', agreementPath, 'Bearer ' + bearerToken],
      ['GET', '/api/v1/me', 'Bearer ' + bearerToken],
      ['GET', participationPath, 'Bearer ' + bearerToken],
    ]);
    expect(JSON.stringify(returned.data)).not.toContain('他人的条款。');
    returned.leave();
    expect(returned.data.view).toEqual({ kind: 'hidden' });
    returned.openAgreement();
    expect(flow.calls.slice(before).filter(([, path]) => path === agreementPath)).toHaveLength(1);
  } finally { vi.unstubAllGlobals(); }
});

it('reads no contract while pending, and hides the contract when its independent read scope is refused', async () => {
  try {
    const flow = await harness();
    const initial = flow.mount();
    await vi.waitFor(() => expect(initial.data.view.kind).toBe('preview'));
    initial.verifyIdentity();
    await vi.waitFor(() => expect(initial.data.view.state).toBe('PENDING'));
    initial.openAgreement();
    expect(flow.calls.some(([, path]) => path === agreementPath)).toBe(false);
    initial.accept();
    initial.confirm();
    await vi.waitFor(() => expect(initial.data.view.state).toBe('ACTIVE'));
    initial.openAgreement();
    await vi.waitFor(() => expect(initial.data.view.agreement?.kind).toBe('available'));
    flow.revokeAgreement();
    initial.openAgreement();
    await vi.waitFor(() => expect(initial.data.view.agreement?.kind).toBe('unavailable'));
    expect(JSON.stringify(initial.data)).not.toContain('餐桌以外使用手机。');
  } finally { vi.unstubAllGlobals(); }
});

it('shows both eligible versions without inferring that the open one is effective', async () => {
  try {
    const open = { ...foreignAgreement, childPartyPersonId: person, childParticipationId: null,
      status: 'PENDING_CONFIRMATION', terms: { ...activeAgreement.terms,
        phoneUseRules: { state: 'VALUE', value: '等待双方确认的新条款。' } } };
    const flow = await harness({ openRevision: open });
    await acceptAndLeave(flow);
    const returned = flow.mount();
    await vi.waitFor(() => expect(returned.data.view.state).toBe('ACTIVE'));
    returned.openAgreement();
    await vi.waitFor(() => expect(returned.data.view.agreement).toMatchObject({
      kind: 'available', active: { version: 1 }, open: { version: 2, pending: true },
    }));
    returned.closeAgreement();
    expect(returned.data.view.agreement).toBeUndefined();
  } finally { vi.unstubAllGlobals(); }
});

it('discards returned terms when the verified participation changes during the read', async () => {
  try {
    const flow = await harness({ withdrawDuringRead: true });
    await acceptAndLeave(flow);
    const returned = flow.mount();
    await vi.waitFor(() => expect(returned.data.view.state).toBe('ACTIVE'));
    returned.openAgreement();
    await vi.waitFor(() => expect(returned.data.view).toEqual({ kind: 'unavailable' }));
  } finally { vi.unstubAllGlobals(); }
});

const template = readFileSync(new URL('../../apps/miniprogram/pages/participation/index.wxml', import.meta.url), 'utf8');
function tap(page, label) {
  const button = [...template.matchAll(/<button\b([^>]*)>([^<]+)<\/button>/g)]
    .find(([, , text]) => text.trim() === label);
  const handler = button?.[1].match(/bindtap="([^"]+)"/)?.[1];
  expect(typeof page[handler]).toBe('function');
  page[handler]();
}
async function readOnReturn(flow) {
  await acceptAndLeave(flow);
  const returned = flow.mount();
  await vi.waitFor(() => expect(returned.data.view.state).toBe('ACTIVE'));
  tap(returned, '查看与我有关的手机约定');
  await vi.waitFor(() => expect(returned.data.view.agreement?.kind).toBe('available'));
  return returned;
}

it('follows the native buttons to the child’s first assent and reads back their signature waiting for the other party', async () => {
  try {
    const initial = { ...ownDraft, version: 1 };
    const flow = await harness({ openRevision: initial, effective: null, expectedVersion: 7 });
    const page = await readOnReturn(flow);
    expect(flow.includes).toEqual(['CHILD_CONFIRMATION_CONTEXT']);
    expect(page.data.view.canSignAgreement).toBe(true);
    tap(page, '签署这一版');
    expect(page.data.view.agreementStatus).toBe('confirm');
    tap(page, '暂不签');
    expect(flow.signatures).toEqual([]);
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view.agreement.open).toMatchObject({ version: 1, signature: 'waiting' }));
    expect(flow.signatures).toEqual([{
      path: '/api/v1/cases/' + caseId + '/digital-use/contract/1/confirm',
      body: { expectedCaseVersion: 7, expectedDraftRevision: initial.draftRevision },
      key: expect.stringMatching(/^[a-f0-9]{32}$/), bearer: 'Bearer ' + bearerToken,
    }]);
    expect(page.data.view.canSignAgreement).toBeUndefined();
  } finally { vi.unstubAllGlobals(); }
});

it('keeps the old effective version until both people sign the same replacement and the service changes the slot', async () => {
  try {
    const replacement = { ...ownDraft, draftRevision: 3, status: 'PENDING_CONFIRMATION', supersedesId: activeAgreement.id,
      parentConfirmation: adultSignature(3) };
    const flow = await harness({ openRevision: replacement, expectedVersion: 8 });
    const page = await readOnReturn(flow);
    expect(page.data.view.agreement).toMatchObject({ active: { version: 1 }, open: { version: 2, revision: 3 } });
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view.agreement).toMatchObject({ active: { version: 2, revision: 3, signature: 'active' }, open: null }));
    expect(flow.signatures).toHaveLength(1);
    expect(flow.signatures[0].body).toEqual({ expectedCaseVersion: 8, expectedDraftRevision: 3 });
  } finally { vi.unstubAllGlobals(); }
});

it.each(['case', 'revision'])('rereads after %s conflict and sends a new key only after new assent', async issue => {
  try {
    const flow = await harness({ openRevision: ownDraft, expectedVersion: 7, issue });
    const page = await readOnReturn(flow);
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view.agreementStatus).toBe('changed'));
    page.submitAgreementSignature();
    expect(flow.signatures).toHaveLength(1);
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view.agreement.open.signature).toBe('waiting'));
    expect(flow.signatures).toHaveLength(2);
    expect(flow.signatures[1].key).not.toBe(flow.signatures[0].key);
    expect(flow.signatures[1].body).toEqual(issue === 'case'
      ? { expectedCaseVersion: 8, expectedDraftRevision: 1 } : { expectedCaseVersion: 7, expectedDraftRevision: 2 });
  } finally { vi.unstubAllGlobals(); }
});

it('retries only after an explicit action and preserves the original body and key for an unknown response', async () => {
  try {
    const flow = await harness({ openRevision: ownDraft, expectedVersion: 7, issue: 'network' });
    const page = await readOnReturn(flow);
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view.kind).toBe('agreement-recovery'));
    page.openAgreement();
    expect(flow.signatures).toHaveLength(1);
    tap(page, '重新核对这次签署');
    await vi.waitFor(() => expect(page.data.view.agreementStatus).toBe('retry-confirm'));
    expect(flow.signatures).toHaveLength(1);
    tap(page, '我同意这些条款并重试签署');
    await vi.waitFor(() => expect(page.data.view.agreement.open.signature).toBe('waiting'));
    expect(flow.signatures).toEqual([flow.signatures[0], flow.signatures[0]]);
  } finally { vi.unstubAllGlobals(); }
});

it.each([
  ['legacy without the opt-in field', { openRevision: ownDraft }],
  ['an explicit null field', { openRevision: ownDraft, expectedVersion: null }],
  ['the wrong party', { expectedVersion: 7 }],
  ['under 14', { openRevision: ownDraft, expectedVersion: 7, ageBand: 'UNDER_14' }],
])('preserves authorized reading without a signature option for %s', async (_name, options) => {
  try {
    const flow = await harness(options);
    const page = await readOnReturn(flow);
    expect(page.data.view.canSignAgreement).toBeUndefined();
    page.chooseAgreementSignature();
    page.submitAgreementSignature();
    expect(flow.signatures).toEqual([]);
    if (options.ageBand === 'UNDER_14') expect(flow.includes).toEqual([null]);
  } finally { vi.unstubAllGlobals(); }
});

it('never signs when temporarily leaving during preflight or when participation no longer authorizes the revision', async () => {
  try {
    const flow = await harness({ openRevision: ownDraft, expectedVersion: 7 });
    const page = await readOnReturn(flow);
    tap(page, '签署这一版');
    flow.revokeAgreement();
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view.agreementStatus).toBe('changed'));
    expect(page.data.view.agreement.kind).toBe('unavailable');
    expect(flow.signatures).toEqual([]);
    page.leave();
    expect(page.data.view).toEqual({ kind: 'hidden' });
  } finally { vi.unstubAllGlobals(); }
});

it('cancels a chosen signature on the temporary-leave button before the in-flight precheck can write', async () => {
  try {
    const flow = await harness({ openRevision: ownDraft, expectedVersion: 7 });
    const page = await readOnReturn(flow);
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    tap(page, '暂时离开');
    await Promise.resolve();
    expect(page.data.view).toEqual({ kind: 'hidden' });
    expect(flow.signatures).toEqual([]);
  } finally { vi.unstubAllGlobals(); }
});

it.each(['service', 'committed', 'revoked', 'leave'])('keeps unknown POST plus identity failure recoverable and handles %s', async outcome => {
  try {
    const flow = await harness({ openRevision: ownDraft, expectedVersion: 7, issue: outcome === 'committed' ? outcome : 'service' });
    const page = await readOnReturn(flow);
    tap(page, '签署这一版');
    tap(page, '我同意这些条款并签署');
    await vi.waitFor(() => expect(page.data.view).toEqual({ kind: 'agreement-recovery', pendingSignature: true }));
    expect(JSON.stringify(page.data)).not.toContain('餐桌以外使用手机。');
    page.submitAgreementSignature();
    expect(flow.signatures).toHaveLength(1);
    if (outcome === 'revoked') flow.switchActor();
    if (outcome === 'leave') {
      tap(page, '暂时离开');
      page.recheckAgreementSignature();
      expect(page.data.view).toEqual({ kind: 'hidden' });
      expect(flow.signatures).toHaveLength(1);
      return;
    }
    tap(page, '重新核对这次签署');
    if (outcome === 'revoked') {
      await vi.waitFor(() => expect(page.data.view.kind).toBe('unavailable'));
      expect(flow.signatures).toHaveLength(1);
    } else if (outcome === 'committed') {
      await vi.waitFor(() => expect(page.data.view.agreement?.open?.signature).toBe('waiting'));
      expect(flow.signatures).toHaveLength(1);
    } else {
      await vi.waitFor(() => expect(page.data.view.agreementStatus).toBe('retry-confirm'));
      expect(flow.signatures).toHaveLength(1);
      tap(page, '我同意这些条款并重试签署');
      await vi.waitFor(() => expect(page.data.view.agreement.open.signature).toBe('waiting'));
      expect(flow.signatures).toEqual([flow.signatures[0], flow.signatures[0]]);
    }
  } finally { vi.unstubAllGlobals(); }
});
