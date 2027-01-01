import { readCaseHistory } from '../../apps/miniprogram/pages/case-history/reader';
import { createModelPurpose, discoverDecisions } from '../../apps/miniprogram/pages/a2001-first-answer/model-purpose';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createKey } from '../../apps/miniprogram/pages/action-feedback/command-key';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { date, overview, scenario, testReadContext } from '../family-entry/fixtures.mjs';

const closed = { ...overview, id: 'f0000000-0000-4000-8000-000000000009',
  status: 'CLOSED', phase: 'CLOSED', primary: false };
const other = { ...overview, createdAt: '2026-12-09T00:00:00Z', id: 'f0000000-0000-4000-8000-000000000008', primary: false };
const listPath = '/api/v1/cases';
const closedPath = listPath + '/' + closed.id;
const withdrawalPath = closedPath + '/closure';
const withdrawalReceipt = { caseId: closed.id, closureReason: 'USER_WITHDREW', closedAt: '2026-12-11T19:53:04.327Z' };
const fixtures = {
  [listPath]: [200, { items: [overview, closed, other] }],
  [closedPath]: [200, closed],
  [withdrawalPath]: [404, { code: 'CASE_NOT_FOUND', message: 'Case not found' }],
};

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function mount(transport, context = testReadContext, expire) {
  let options;
  vi.stubGlobal('Component', value => { options = value; });
  await import('../../apps/miniprogram/pages/case-history/index');
  const page = {
    ...options.methods,
    triggerEvent: vi.fn(),
    data: { ...options.data },
    setData(update) { this.data = { ...this.data, ...update }; },
    hide() { options.pageLifetimes.hide.call(this); },
  };
  page.configure(transport, context);
  if (expire) page.bindSessionExpiry(expire);
  return page;
}

function select(page, record) {
  return page.openRecord({ currentTarget: { dataset: { id: record.id } } });
}

it('browses closed and other active cases, opens the same closed case, and returns using only scoped reads', async () => {
  const { transport, calls, journey } = scenario(fixtures);
  const page = await mount(transport);
  expect(calls).toEqual([]);
  await page.loadHistory();
  expect(page.data.view).toMatchObject({ kind: 'history', closed: [{ id: closed.id }], other: [{ id: other.id }] });
  await select(page, overview);
  expect(calls.map(call => call[0])).not.toContain(listPath + '/' + overview.id);
  await select(page, closed);
  expect(page.data.view).toMatchObject({ kind: 'detail', record: { id: closed.id, statusLabel: '已结束',
    phaseLabel: '结束', createdDate: date.slice(0, 10), updatedDate: date.slice(0, 10) } });
  await page.loadHistory();
  expect(page.data.view.kind).toBe('history');
  expect(await journey.readAuthorisedCurrent(testReadContext)).toMatchObject({ kind: 'current', caseId: overview.id });
  expect(calls.map(call => call[0]).filter(path => path.startsWith(listPath + '/'))).toEqual([closedPath, withdrawalPath, closedPath + '/problem-formulations/current']);
  expect(calls.every(([, method, authorization]) => method === 'GET'
    && authorization === 'Bearer ' + testReadContext.bearerToken)).toBe(true);
});

it.each([
  [404, { code: 'CASE_NOT_FOUND', message: 'Case not found' }],
  [200, other],
  [200, { ...closed, version: closed.version + 1 }],
])('withdraws stale rows immediately and withholds an unconfirmed detail (%s)', async (status, response) => {
  const { transport } = scenario({ ...fixtures, [closedPath]: [status, response] });
  const page = await mount(transport);
  await page.loadHistory();
  const opening = select(page, closed);
  expect(page.data.view).toEqual({ kind: 'loading' });
  await opening;
  expect(page.data.view).toEqual({ kind: 'unavailable' });
});

it('clears a previous audience and ignores a late read after configuration or hide', async () => {
  const { transport } = scenario(fixtures);
  const page = await mount(transport);
  const staleLoad = page.loadHistory();
  const blocked = scenario({ ...fixtures, [listPath]: [403, { code: 'CASE_ACCESS_DENIED', message: 'Case access denied' }] });
  page.configure(blocked.transport, testReadContext);
  await staleLoad;
  expect(page.data.view).toEqual({ kind: 'ready' });
  await page.loadHistory();
  expect(page.data.view).toEqual({ kind: 'unavailable' });
  const pending = page.loadHistory();
  page.hide();
  await pending;
  expect(page.data.view).toEqual({ kind: 'hidden' });
});

it('uses the refreshed list before opening a case that has since become primary', async () => {
  const caseList = { items: [overview, other] };
  const { transport, calls } = scenario({ [listPath]: [200, caseList] });
  const page = await mount(transport);
  await page.loadHistory();
  expect(page.data.view).toMatchObject({ kind: 'history', other: [{ id: other.id }] });
  caseList.items = [{ ...overview, primary: false }, { ...other, primary: true }];
  await select(page, other);
  expect(page.data.view).toEqual({ kind: 'unavailable' });
  expect(calls.map(call => call[0]).filter(path => path.startsWith(listPath + '/'))).toEqual([]);
});

it('clears a rendered list when the current family changes on recheck', async () => {
  const family = { id: testReadContext.familyId, createdAt: date, isManager: true };
  const { transport, calls } = scenario({ ...fixtures, '/api/v1/families/current': [200, family] });
  const page = await mount(transport);
  await page.loadHistory();
  expect(page.data.view).toMatchObject({ kind: 'history', closed: [{ id: closed.id }] });
  family.id = 'f0000000-0000-4000-8000-000000000099';
  const refresh = page.loadHistory();
  expect(page.data.view).toEqual({ kind: 'loading' });
  await refresh;
  expect(page.data.view).toEqual({ kind: 'unavailable' });
  expect(calls.filter(([path]) => path === listPath)).toHaveLength(1);
});

const switchPath = listPath + '/' + other.id + '/switch-primary';
function switchScenario({ context = testReadContext, error, ambiguous = false, manager = true } = {}) {
  const currentFamily = { id: testReadContext.familyId, createdAt: date, isManager: manager };
  const old = { ...overview };
  const candidate = { ...other, ...(ambiguous ? { createdAt: overview.createdAt } : {}) };
  const items = { items: [old, candidate, closed] };
  const response = { primary: { ...candidate, primary: true, version: candidate.version + 1 },
    previousPrimary: { ...old, primary: false, version: old.version + 1 }, switchedAt: date };
  const { transport, calls } = scenario({
    ...fixtures,
    '/api/v1/families/current': [200, currentFamily],
    [listPath]: [200, items],
    [listPath + '/' + old.id]: [200, old],
    [listPath + '/' + candidate.id]: [200, candidate],
    [switchPath]: error ?? [200, response],
    [listPath + '/' + old.id + '/switch-primary']: [200, response],
  });
  const posts = [];
  const wrapped = { request(path, method, options) {
    if (method === 'post') {
      posts.push({ path, options });
      if (!error) {
        const forward = options.pathParams.id === candidate.id;
        const [previous, next] = forward ? [old, candidate] : [candidate, old];
        Object.assign(previous, { primary: false, version: previous.version + 1 });
        Object.assign(next, { primary: true, version: next.version + 1 });
        response.previousPrimary = { ...previous };
        response.primary = { ...next };
      }
    }
    return transport.request(path, method, options);
  } };
  return { old, candidate, calls, posts, currentFamily, mount: () => mount(wrapped, context) };
}

async function openSwitch(page) {
  await page.loadHistory();
  await select(page, other);
  await page.reviewPrimarySwitch();
}

async function confirmSwitch(page) {
  page.editSwitchReason({ detail: { value: '先处理另一个问题' } });
  await page.confirmPrimarySwitch();
}

it('confirms a switch from the displayed original to the selected Case and rereads the new primary', async () => {
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const fixture = switchScenario();
  const page = await fixture.mount();
  await openSwitch(page);
  expect(page.data.view).toMatchObject({ kind: 'confirm-switch',
    previous: { id: overview.id }, target: { id: other.id } });
  expect(fixture.posts).toHaveLength(0);
  const template = readFileSync(new URL('../../apps/miniprogram/pages/case-history/index.wxml', import.meta.url), 'utf8');
  const beforeSubmit = template.match(/view.kind === 'confirm-switch'([\s\S]*?)bindtap="confirmPrimarySwitch"/)?.[1];
  expect(beforeSubmit).toContain('原问题的待办及其状态、已经记录的执行会保留');
  expect(beforeSubmit).toContain('原问题不再作为当前主线推进普通执行');
  expect(beforeSubmit).toContain('不会因切换逐项暂停、完成或删除待办');
  expect(beforeSubmit).toContain('尚未结束的普通回访安排，系统会取消这些安排及对应仍可取消的提醒任务');
  expect(beforeSubmit).toContain('切回不会自动恢复原安排');
  expect(beforeSubmit).toContain('之后能否继续需按届时资格核对');
  expect(beforeSubmit).toContain('此页不确认外部消息的发送或撤回');
  expect(beforeSubmit).toContain('所选问题保持原来的状态和阶段');
  expect(beforeSubmit).not.toContain('逐项待办会怎样处理，目前还无法确认');
  await confirmSwitch(page);
  expect(fixture.posts).toMatchObject([{ path: '/api/v1/cases/{id}/switch-primary', options: {
    pathParams: { id: other.id }, header: { 'Idempotency-Key': '0'.repeat(32) }, body: {
      reason: '先处理另一个问题', expectedPrimaryCaseId: overview.id, expectedPrimaryVersion: overview.version,
    },
  } }]);
  expect(fixture.calls.at(-1)?.slice(0, 2)).toEqual([listPath + '/' + other.id, 'GET']);
  expect(page.data.view).toMatchObject({ kind: 'switch-confirmed', record: { id: other.id } });
  page.returnToCurrent();
  expect(page.triggerEvent).toHaveBeenCalledExactlyOnceWith('returncurrent');
});

it('keeps browsing and closing read-only when the available family record is read-only', async () => {
  const fixture = switchScenario({ context: { ...testReadContext, readOnly: true } });
  const page = await fixture.mount();
  await openSwitch(page);
  expect(page.data.view).toMatchObject({ kind: 'detail', canSwitch: false });
  await select(page, closed);
  await page.confirmPrimarySwitch();
  expect(fixture.posts).toHaveLength(0);
});

it('keeps two indistinguishable cases read-only even for the authorised manager', async () => {
  const fixture = switchScenario({ ambiguous: true });
  const page = await fixture.mount();
  await openSwitch(page);
  expect(page.data.view).toMatchObject({ kind: 'detail', canSwitch: false });
  await confirmSwitch(page);
  expect(fixture.posts).toHaveLength(0);
});

it.each([
  ['old version changes', f => { f.old.version++; }],
  ['manager loses authority', f => { f.currentFamily.isManager = false; }],
  ['target version changes', f => { f.candidate.version++; }],
  ['old Case enters safety hold', f => { f.old.status = 'SAFETY_HOLD'; }],
  ['target closes', f => { f.candidate.status = 'CLOSED'; }],
])('sends no write if %s after showing the confirmation', async (_, change) => {
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const fixture = switchScenario();
  const page = await fixture.mount();
  await openSwitch(page);
  expect(page.data.view.kind).toBe('confirm-switch');
  change(fixture);
  await confirmSwitch(page);
  expect(fixture.posts).toHaveLength(0);
  expect(page.data.view.kind).toBe('switch-stopped');
});

it.each(['STALE_PRIMARY_VIEW', 'SAFETY_HOLD_BLOCKED'])('halts after a server %s without a retry or fictitious success', async code => {
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const fixture = switchScenario({ error: [409, { code, message: code }] });
  const page = await fixture.mount();
  await openSwitch(page);
  await confirmSwitch(page);
  expect(fixture.posts).toHaveLength(1);
  expect(fixture.old.primary).toBe(true);
  expect(page.data.view.kind).toBe('switch-stopped');
  await page.confirmPrimarySwitch();
  expect(fixture.posts).toHaveLength(1);
});

it('keeps the original primary after cancelling and after hiding during key creation', async () => {
  const fixture = switchScenario();
  const page = await fixture.mount();
  await openSwitch(page);
  await page.loadHistory();
  expect(page.data.view.kind).toBe('history');
  expect(fixture.old.primary).toBe(true);
  expect(fixture.posts).toHaveLength(0);

  let giveKey;
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => { giveKey = success; } });
  await openSwitch(page);
  const submitting = confirmSwitch(page);
  page.hide();
  giveKey({ randomValues: new Uint8Array(16).buffer });
  await submitting;
  expect(page.data.view.kind).toBe('hidden');
  expect(fixture.old.primary).toBe(true);
  expect(fixture.posts).toHaveLength(0);
});

it('clears confirmation and never writes when the authorisation audience is different', async () => {
  const fixture = switchScenario({ manager: false });
  const page = await fixture.mount();
  await openSwitch(page);
  expect(page.data.view).toMatchObject({ kind: 'detail', canSwitch: false });
  await confirmSwitch(page);
  expect(fixture.posts).toHaveLength(0);
  expect(fixture.old.primary).toBe(true);
});

it('reports an unknown outcome for a server error, rereads the primary, and never resends automatically', async () => {
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const fixture = switchScenario({ error: [500, { code: 'INTERNAL_ERROR', message: 'Internal error' }] });
  const page = await fixture.mount();
  await openSwitch(page);
  await confirmSwitch(page);
  expect(fixture.posts).toHaveLength(1);
  expect(page.data.view).toEqual({ kind: 'switch-unknown' });
  expect(fixture.calls.at(-1)?.slice(0, 2)).toEqual([listPath + '/' + overview.id, 'GET']);
  page.returnToCurrent();
  expect(page.triggerEvent).toHaveBeenCalledExactlyOnceWith('returncurrent');
});

it('lets a same-family manager use the registered history controls to switch A to B and back to A', async () => {
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const fixture = switchScenario();
  const page = await fixture.mount();
  const template = readFileSync(new URL('../../apps/miniprogram/pages/case-history/index.wxml', import.meta.url), 'utf8');
  const button = label => {
    const handler = template.match(new RegExp('<button ([^>]+)>' + label + '</button>'))?.[1]?.match(/bindtap="([^"]+)"/)?.[1];
    if (!handler) throw new Error('Missing control: ' + label);
    return handler;
  };
  const row = template.match(/<template name="caseRow">\s*<button[^>]*bindtap="([^"]+)"/)?.[1];
  const completed = template.match(/view.kind === 'switch-confirmed'([\s\S]*?)<\/block>/)?.[1];
  const back = completed?.match(/<button[^>]+bindtap="([^"]+)">返回问题列表<\/button>/)?.[1];
  expect(back).toBeTruthy();
  for (const target of [other.id, overview.id]) {
    await page[target === other.id ? button('过往问题') : back]();
    await page[row]({ currentTarget: { dataset: { id: target } } });
    expect(page.data.view.canSwitch).toBe(true);
    await page[button('设为主要问题')]();
    expect(page.data.view.kind).toBe('confirm-switch');
    page.editSwitchReason({ detail: { value: '合成：选择当前优先问题' } });
    await page[button('确认切换')]();
    expect(page.data.view).toMatchObject({ kind: 'switch-confirmed', record: { id: target } });
  }
  expect(fixture.posts.map(({ options }) => [options.pathParams.id, options.body.expectedPrimaryCaseId,
    options.body.expectedPrimaryVersion])).toEqual([[other.id, overview.id, overview.version],
    [overview.id, other.id, other.version + 1]]);
});

it('adds the confirmed UTC time only to the exact original detail and no later selection', async () => {
  const { transport, calls } = scenario({ ...fixtures, [withdrawalPath]: [200, withdrawalReceipt], [listPath + '/' + other.id]: [200, other] });
  const page = await mount(transport);
  await page.loadHistory();
  await select(page, closed);
  expect(page.data.view).toMatchObject({ kind: 'detail', withdrawal: {
    kind: 'recorded', decision: '你主动结束了这个问题', closedAt: '2026-12-11 19:53:04.327 UTC',
  } });
  await page.loadHistory();
  expect(page.data.view).not.toHaveProperty('withdrawal');
  await select(page, other);
  expect(page.data.view).toMatchObject({ kind: 'detail', record: { id: other.id } });
  expect(page.data.view).not.toHaveProperty('withdrawal');
  expect(calls.filter(([path]) => path.endsWith('/closure'))).toHaveLength(1);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it('preserves ordinary history after 404, makes 500 retry explicit, and clears the view on 401', async () => {
  const replies = { ...fixtures, [withdrawalPath]: [500, { code: 'INTERNAL_ERROR', message: 'synthetic' }] };
  const { transport } = scenario(replies);
  const expired = vi.fn();
  const page = await mount(transport, testReadContext, expired);
  await page.loadHistory();
  await select(page, closed);
  expect(page.data.view).toMatchObject({ kind: 'detail', withdrawal: { kind: 'retry' } });
  replies[withdrawalPath] = fixtures[withdrawalPath];
  page.retryWithdrawal();
  await vi.waitFor(() => expect(page.data.view).toMatchObject({ kind: 'detail', withdrawal: { kind: 'hidden' } }));
  expect(expired).not.toHaveBeenCalled();
  replies[withdrawalPath] = [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }];
  await page.loadHistory();
  await select(page, closed);
  expect(page.data.view).toEqual({ kind: 'unavailable' });
  expect(expired).toHaveBeenCalledOnce();
});

it('ignores a late withdrawal response after changing the selected case or leaving', async () => {
  for (const leave of [false, true]) {
    vi.resetModules();
    const { transport } = scenario({ ...fixtures, [listPath + '/' + other.id]: [200, other] });
    let release;
    const delayed = { request(path, ...args) {
      if (path !== '/api/v1/cases/{id}/closure') return transport.request(path, ...args);
      return new Promise(resolve => { release = () => resolve({ kind: 'data', status: 200, data: withdrawalReceipt }); });
    } };
    const page = await mount(delayed);
    await page.loadHistory();
    const pending = select(page, closed);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    if (leave) page.hide();
    else {
      await page.loadHistory();
      await select(page, other);
    }
    release();
    await pending;
    expect(page.data.view.kind).toBe(leave ? 'hidden' : 'detail');
    expect(page.data.view).not.toHaveProperty('withdrawal');
  }
});

function sourceTransport(replies, posts = []) {
  const { transport } = scenario({ ...fixtures, [withdrawalPath]: [200, withdrawalReceipt] });
  const requests = [];
  return { requests, transport: { request(path, method, options) {
    if (options?.query?.view === 'DATA_REQUEST_A2001_SOURCE_CHOICES') {
      requests.push([method, options.query, options.bearerToken]);
      return Promise.resolve(replies.shift());
    }
    if (path === '/api/v1/data-requests') {
      requests.push([method, options.body, options.header]);
      return Promise.resolve(posts.shift());
    }
    return transport.request(path, method, options);
  } } };
}

const messageId = 'c0000000-0000-4000-8000-000000000004';
const source = { state: 'SELECTABLE', kind: 'A2001_FIRST_ANSWER', recordedAt: date, messageId };
const ambiguous = { state: 'UNIDENTIFIABLE', kind: 'A2001_FIRST_ANSWER', recordedAt: '2026-12-09T01:02:03Z' };
function sourcePage(items, nextCursor = null, hasUnavailableSource = false) {
  return { kind: 'data', data: {
    account: { id: testReadContext.accountId },
    person: { id: testReadContext.personId },
    dataRequestSourceChoices: { items, nextCursor, hasUnavailableSource },
  } };
}
function chooseSource(page, index) {
  page.selectA2001Source({ currentTarget: { dataset: { index } } });
}

it('opens original-case choices only on request and rechecks the selected later page before submitting', async () => {
  let keyCount = 0;
  vi.stubGlobal('wx', { getRandomValues({ success }) {
    success({ randomValues: new Uint8Array(16).fill(++keyCount).buffer });
  } });
  const { transport, requests } = sourceTransport([
    sourcePage([ambiguous], date, true), sourcePage([source]), sourcePage([source]), sourcePage([source]),
  ], [{ kind: 'http', status: 500 }, { kind: 'data', status: 200, data: { submittedAt: date } }]);
  const page = await mount(transport, { ...testReadContext, bearerToken: 'new-session' });
  await page.loadHistory();
  await select(page, closed);
  expect(requests).toEqual([]);
  await page.openA2001Sources();
  expect(page.data.sourceView).toEqual({
    kind: 'choices', items: [{ time: '2026-12-09 01:02:03 UTC', selectable: false }], unavailable: true, more: true,
  });
  chooseSource(page, 0);
  expect(page.data.sourceView.kind).toBe('choices');
  await page.nextA2001Sources();
  chooseSource(page, 0);
  expect(page.data.sourceView).toMatchObject({ kind: 'selected', action: { status: 'confirm' } });
  expect(JSON.stringify(page.data.sourceView)).not.toContain(messageId);
  expect(requests.map(([method]) => method)).toEqual(['get', 'get']);
  await page.submitA2001SourceRequest();
  expect(page.data.sourceView.action.status).toBe('unknown');
  await page.submitA2001SourceRequest();
  expect(page.data.sourceView.action).toEqual({ status: 'received', submittedAt: date });
  expect(requests.filter(([method]) => method === 'get').map(([, query, token]) => [query, token])).toEqual([
    [{ view: 'DATA_REQUEST_A2001_SOURCE_CHOICES', caseId: closed.id }, 'new-session'],
    ...Array.from({ length: 3 }, () => [
      { view: 'DATA_REQUEST_A2001_SOURCE_CHOICES', caseId: closed.id, cursor: date }, 'new-session',
    ]),
  ]);
  const [first, retry] = requests.filter(([method]) => method === 'post');
  expect(first[1]).toEqual({ type: 'DELETE', scope: { kind: 'OWN_DIALOGUE_MESSAGE', caseId: closed.id, messageId } });
  expect(retry).toEqual(first);
  expect(keyCount).toBe(1);
  await page.loadHistory();
  expect(page.data.sourceView).toBeNull();
});

it.each([
  [{ kind: 'http', status: 401 }, 'hidden'],
  [{ kind: 'http', status: 403 }, 'detail'],
  [sourcePage([]), 'detail'],
])('clears or withholds a stale selection and makes no write when recheck returns %j', async (reply, state) => {
  const { transport, requests } = sourceTransport([sourcePage([source]), reply]);
  const expire = vi.fn();
  const page = await mount(transport, testReadContext, expire);
  await page.loadHistory();
  await select(page, closed);
  expect(page.data.view).toMatchObject({ withdrawal: { kind: 'recorded', closedAt: '2026-12-11 19:53:04.327 UTC' } });
  await page.openA2001Sources();
  chooseSource(page, 0);
  await page.submitA2001SourceRequest();
  expect(page.data.view.kind).toBe(state);
  expect(page.data.sourceView).toEqual(state === 'hidden' ? null : { kind: 'blocked' });
  expect(expire).toHaveBeenCalledTimes(state === 'hidden' ? 1 : 0);
  if (state === 'detail') expect(page.data.view).toMatchObject({ withdrawal: { kind: 'recorded' } });
  expect(requests.map(([method]) => method)).toEqual(['get', 'get']);
});

async function modelHistoryFixture(past = false) {
  const target = past === 'other' ? other : closed;
  const { createTransport } = await import('../../apps/miniprogram/transport/index');
  const current = { ...overview, status: 'OPEN', phase: 'EXECUTION' };
  const { transport: ordinary, calls } = scenario({ ...fixtures, [listPath + '/' + other.id]: [200, other],
    [listPath]: [200, { items: past ? [current, target] : [current] }] });
  const caseId = past ? target.id : current.id;
  const purpose = 'A2001_MODEL_PROCESSING';
  const scope = { purpose, caseId, caseVersion: 1, nodeId: '55555555-5555-4555-8555-555555555555',
    visitId: '66666666-6666-4666-8666-666666666666', questionVersion: 'q1', scenePackageVersion: 'v1' };
  const basis = { noticeVersion: 'n1', noticeHash: 'a'.repeat(64), policyVersion: 'p1' };
  const notice = { ...basis, noticeText: '合成告知', purposeText: '合成用途', category: 'OWN_SINGLE_FIRST_ANSWER',
    processor: '合成处理者', destination: '合成去向', withdrawalPath: '合成撤回方式', withdrawalEffect: '合成撤回影响',
    validFrom: '2026-12-01T02:00:00Z', validUntil: '2027-01-01T02:00:00Z' };
  const decisionId = '44444444-4444-4444-8444-444444444444';
  const grant = { ...scope, ...basis, decisionId, decision: 'GRANTED', version: 1, decidedAt: '2026-12-12T12:30:12.123Z' };
  const { purpose: omitted, noticeHash, ...fields } = grant;
  const row = { ...fields, decidedAt: '2026-12-12T12:30:12.123456Z', isChainHead: true, revokedBySuccessor: false };
  const items = [{ ...row, visitId: other.id, decisionId: '77777777-7777-4777-8777-777777777777',
    decidedAt: '2026-12-13T12:30:12.654321Z', decision: 'DECLINED' }, row];
  const { accountId, personId, familyId } = testReadContext;
  const detail = { scope, accountId, personId, familyId, notice, record: grant, canChoose: false,
    canRevoke: true, revoked: false, effective: false };
  const requests = [];
  const platform = { request(options) {
    const url = new URL(options.url);
    const call = { path: url.pathname, method: options.method, query: Object.fromEntries(url.searchParams),
      body: options.data && JSON.parse(options.data), key: options.header['Idempotency-Key'] };
    requests.push(call);
    const respond = (statusCode, data) => queueMicrotask(() => options.success({
      statusCode, data: JSON.stringify(data), header: { 'content-type': 'application/json' },
    }));
    if (platform.denied) respond(404, { code: 'CONSENT_NOT_FOUND', message: 'unavailable' });
    else if (call.method === 'GET') respond(200, call.query.view ? { items } : detail);
    else {
      Object.assign(detail, { revoked: true, canRevoke: false, record: null });
      respond(200, { ...grant, decision: 'REVOKED', decisionId: other.id, version: 2 });
    }
    return { abort() {} };
  } };
  const consent = createTransport({ baseUrl: 'https://fixture.invalid', platform });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(3).buffer }); } });
  const transport = { request(path, method, options) {
    return (path.startsWith('/api/v1/consents') ? consent : ordinary).request(path, method, options);
  } };
  return { transport, requests, calls, detail, items, platform, purpose, decisionId, caseId };
}

it.each([false, true, 'other'])('keeps normal history free of model controls and requests (past=%s)', async past => {
  const { transport, requests } = await modelHistoryFixture(past);
  const page = await mount(transport);
  await page.loadHistory();
  expect(page.data.view.kind).toBe('history');
  expect(page.data.view).not.toHaveProperty('currentPurposeCaseId');
  if (past) {
    await select(page, past === 'other' ? other : closed);
    expect(page.data.view.kind).toBe('detail');
  }
  expect(Object.keys(page).filter(key => /model|purpose/i.test(key))).toEqual([]);
  expect(page.data).not.toHaveProperty('purpose');
  expect(readFileSync(new URL('../../apps/miniprogram/pages/case-history/index.wxml', import.meta.url), 'utf8'))
    .not.toMatch(/模型|purpose|modelHistory/i);
  expect(requests).toEqual([]);
});

async function isolatedDecisions(transport, caseId) {
  const owner = createRequestOwner();
  const loseAccess = () => {
    owner.cancel();
    model.reset();
  };
  const decisions = await discoverDecisions(transport, testReadContext, caseId, owner, () => owner.cancel());
  const state = { purpose: null };
  const model = createModelPurpose(transport, testReadContext, caseId,
    purpose => { state.purpose = purpose; }, createKey, loseAccess);
  return { decisions, model, state, owner };
}

it.each([false, true, 'other'])('discovers only by case and revokes the explicitly selected older grant (past=%s)', async past => {
  const { transport, requests, calls, purpose, caseId, decisionId } = await modelHistoryFixture(past);
  const owner = createRequestOwner();
  const view = await readCaseHistory(transport, testReadContext, owner.signal, past ? caseId : undefined,
    undefined, { includeCurrentPurposeCase: true });
  if (past) expect(view).toMatchObject({ kind: 'detail', record: { id: caseId } });
  else {
    expect(view).toMatchObject({ currentPurposeCaseId: caseId, closed: [], other: [] });
    expect(calls.some(([path]) => path === listPath + '/' + caseId)).toBe(false);
  }
  const { model, decisions, state } = await isolatedDecisions(transport, past ? view.record.id : view.currentPurposeCaseId);
  expect(requests.map(call => call.query)).toEqual([{ purpose, caseId, view: 'OWN_A2001_DECISIONS' }]);
  expect(state.purpose).toBeNull();
  expect(decisions.items[1].text).toContain('.123456Z');
  await model.inspect(decisions.selected(1));
  expect(state.purpose).toMatchObject({ choose: false, revoke: true, notice: { noticeText: '合成告知' } });
  model.select('REVOKED');
  expect(requests).toHaveLength(2);
  await model.confirm();
  expect(requests.map(call => call.method)).toEqual(['GET', 'GET', 'GET', 'POST', 'GET']);
  expect(requests[2].query).toEqual(requests[1].query);
  expect(requests[3]).toMatchObject({ path: '/api/v1/consents/' + decisionId + '/revoke', method: 'POST',
    key: expect.any(String), body: { purpose, caseId, expectedVersion: 1 } });
  expect(requests[1].query).toEqual({ purpose, caseId, decisionId });
  expect(requests.at(-1).query).toEqual(requests[1].query);
  expect(state.purpose).toMatchObject({ revoked: true, revoke: false, choose: false });
  model.reset();
  expect(view.kind).toBe(past ? 'detail' : 'history');
  expect(state.purpose).toBeNull();
});

it('withholds writes on mismatched original scope and clears personal records after access loss', async () => {
  const { transport, caseId, detail, requests, platform } = await modelHistoryFixture();
  const { model, decisions, state, owner } = await isolatedDecisions(transport, caseId);
  detail.scope = { ...detail.scope, visitId: other.id };
  detail.record = { ...detail.record, visitId: other.id };
  await model.inspect(decisions.selected(1));
  expect(state.purpose.revoke).toBe(false);
  platform.denied = true;
  await model.open();
  expect(owner.active).toBe(false);
  expect(state.purpose).toBeNull();
  expect(requests.every(call => call.method === 'GET')).toBe(true);
});

// U16 uses the actual transport decoder for the historical projection. Only the
// mini-program network adapter is replaced here; ordinary history still uses its own reader.
const historicalPath = '/api/v1/cases/{id}/problem-formulations/current';
const historicalUrl = closedPath + '/problem-formulations/current?view=HISTORICAL_PRIMARY';
const hiddenPrimary = { sourceDisclosure: 'HIDDEN' };
const exactText = '  合成：家里能否商量一个都能遵守的约定？\n第二行。  ';
async function historicalFixture(reply, context = testReadContext, expire) {
  const { createTransport } = await import('../../apps/miniprogram/transport/index');
  const ordinary = scenario({ ...fixtures, [listPath + '/' + other.id]: [200, other],
    [withdrawalPath]: [200, withdrawalReceipt] });
  const requests = [];
  const read = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(req) {
    const url = new URL(req.url);
    requests.push({ url: url.pathname + url.search, method: req.method, auth: req.header.Authorization });
    void Promise.resolve().then(() => reply()).then(([statusCode, data, cache = 'private,no-store']) => {
      req.success({ statusCode, data: JSON.stringify(data), header: { 'content-type': 'application/json', 'cache-control': cache } });
    });
    return { abort() {} };
  } } });
  const transport = { request(path, ...args) {
    return (path === historicalPath ? read : ordinary.transport).request(path, ...args);
  } };
  return { requests, transport, page: await mount(transport, context, expire) };
}

it('shows only the explicitly selected closed record’s exact words, through the actual page binding', async () => {
  const { requests, page } = await historicalFixture(() => [200, { sourceDisclosure: 'DIRECT', primaryProblem: exactText }]);
  await page.loadHistory();
  await select(page, overview); // the new primary is not a past record
  expect(requests).toEqual([]);
  await select(page, closed);
  expect(page.data.view).toMatchObject({ record: { id: closed.id }, withdrawal: { kind: 'recorded' },
    historicalPrimary: { kind: 'direct', text: exactText } });
  expect(requests).toEqual([{ url: historicalUrl, method: 'GET', auth: 'Bearer ' + testReadContext.bearerToken }]);
  const template = readFileSync(new URL('../../apps/miniprogram/pages/case-history/index.wxml', import.meta.url), 'utf8');
  const block = template.match(/<block wx:if="{{view.historicalPrimary.kind === 'direct'}}">([\s\S]*?)<\/block>/)?.[1];
  expect(block).toContain('这份记录中的主要问题');
  expect(block).toContain('{{view.historicalPrimary.text}}');
  expect(template.match(/view\.historicalPrimary\.text/g)).toHaveLength(1);
  page.returnToCurrent();
  expect(JSON.stringify(page.data)).not.toContain('合成：家里');
  expect(page.triggerEvent).toHaveBeenCalledWith('returncurrent');
  await page.loadHistory();
  await select(page, other);
  expect(page.data.view.record.id).toBe(other.id);
  expect(page.data.view).not.toHaveProperty('historicalPrimary');
  expect(requests).toHaveLength(1);
});

it.each([
  ['hidden', 200, hiddenPrimary, 'private,no-store', 'hidden'],
  ['not found', 404, { code: 'CASE_NOT_FOUND', message: 'Case not found' }, '', 'hidden'],
  ['wrong case version/phase', 409, { code: 'CASE_PHASE_CONFLICT', message: 'Case phase conflict' }, '', 'hidden'],
  ['server issue', 500, { code: 'INTERNAL_ERROR', message: 'synthetic' }, '', 'retry'],
  ['unknown provenance', 200, { sourceDisclosure: 'AI_LABEL_REQUIRED', primaryProblem: 'never disclose' }, 'private,no-store', 'retry'],
  ['extra hidden text', 200, { ...hiddenPrimary, primaryProblem: 'never disclose' }, 'private,no-store', 'retry'],
  ['missing private/no-store', 200, { sourceDisclosure: 'DIRECT', primaryProblem: 'never disclose' }, 'public', 'retry'],
])('discards the former body without inventing an explanation or source: %s', async (_, code, body, cache, state) => {
  let result = [200, { sourceDisclosure: 'DIRECT', primaryProblem: exactText }];
  const { page, requests } = await historicalFixture(() => result);
  await page.loadHistory(); await select(page, closed);
  expect(page.data.view.historicalPrimary.text).toBe(exactText);
  result = [code, body, cache]; await page.loadHistory();
  const next = select(page, closed);
  expect(page.data.view).toEqual({ kind: 'loading' });
  await next;
  expect(page.data.view.historicalPrimary).toEqual({ kind: state });
  expect(page.data.view.withdrawal.kind).toBe('recorded');
  expect(JSON.stringify(page.data)).not.toContain('never disclose');
  expect(requests.map(x => x.url)).toEqual([historicalUrl, historicalUrl]);
});

it('retires only the same active session on a current historical read 401', async () => {
  const expire = vi.fn();
  const { page } = await historicalFixture(() => [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }], testReadContext, expire);
  await page.loadHistory(); await select(page, closed);
  expect(page.data.view).toEqual({ kind: 'unavailable' });
  expect(expire).toHaveBeenCalledOnce();
});

it.each(['hide', 'switch record', 'new session'])('late historical reads cannot restore words or expire another session after %s', async mode => {
  let release; const once = new Promise(resolve => { release = resolve; }); const expire = vi.fn();
  const { page, transport, requests } = await historicalFixture(() => once, testReadContext, expire);
  await page.loadHistory(); const pending = select(page, closed);
  await vi.waitFor(() => expect(requests).toHaveLength(1));
  if (mode === 'hide') page.hide();
  if (mode === 'switch record') { await page.loadHistory(); await select(page, other); }
  if (mode === 'new session') {
    page.configure(transport, { ...testReadContext, bearerToken: 'another-isolated-session' });
    page.bindSessionExpiry(expire);
  }
  release(mode === 'new session' ? [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }]
    : [200, { sourceDisclosure: 'DIRECT', primaryProblem: exactText }]);
  await pending;
  expect(page.data.view.kind).toBe(mode === 'hide' ? 'hidden' : mode === 'new session' ? 'ready' : 'detail');
  expect(page.data.view).not.toHaveProperty('historicalPrimary');
  expect(expire).not.toHaveBeenCalled();
});

it('never reads the historical projection in the restricted read-only context', async () => {
  const { page, requests } = await historicalFixture(() => [200, hiddenPrimary], { ...testReadContext, readOnly: true });
  await page.loadHistory(); await select(page, closed);
  expect(page.data.view.kind).toBe('detail');
  expect(page.data.view).not.toHaveProperty('historicalPrimary');
  expect(requests).toEqual([]);
});

const feedbackPlanId='f0000000-0000-4000-8000-000000000031';
const feedbackReviewId='f0000000-0000-4000-8000-000000000032';
const feedbackId='f0000000-0000-4000-8000-000000000033';
const feedbackPlan={id:feedbackPlanId,version:1,contentHash:'a'.repeat(64)};
const feedbackLocator={view:'VOLUNTARY_PAUSE',state:'AVAILABLE',review_scope:'CASE_OVERALL',plan:feedbackPlan,planStatus:'PAUSED',target:null,history:[{pause:{
  operation:'PAUSE_PLAN',caseId:closed.id,caseVersion:closed.version-1,plan:feedbackPlan,review:{id:feedbackReviewId,version:2},review_scope:'CASE_OVERALL',actorPersonId:testReadContext.personId,decidedAt:date,nextAction:'PAUSE',basis:'CAREGIVER_CHOICE',planStatus:'PAUSED'},resume:null}]};
const feedbackReport={id:feedbackId,clientSubmissionId:feedbackId,caseId:closed.id,planVersionId:feedbackPlanId,
  taskId:null,submittedByPersonId:testReadContext.personId,submittedAt:date,executionState:'PARTIAL',
  barriers:['本人曾记的困难'],observedChanges:['本人曾记的变化'],newConcerns:['本人曾记的问题'],sourceRefs:[]};
const feedbackTasks={planVersionId:feedbackPlanId,items:[],checkins:[feedbackReport]};
const feedbackView={kind:'available',records:[{stateLabel:'完成一部分',submittedAt:date,
  barriers:feedbackReport.barriers,observedChanges:feedbackReport.observedChanges,newConcerns:feedbackReport.newConcerns}]};

async function ownFeedbackScenario({locator=feedbackLocator,tasks=feedbackTasks,context=testReadContext,expire,afterLocator,heldTasks,reference=[200,{view:'OWN_CLOSED_EXECUTION_REFERENCE',state:'UNAVAILABLE'}],afterReference,heldReference}={}){
  const replies={...fixtures,[closedPath+'/problem-formulations/current']:[200,{sourceDisclosure:'HIDDEN'}],
    [closedPath+'/reviews']:[200,locator],[closedPath+'/tasks']:[200,tasks]};
  const {transport,calls}=scenario(replies);const queries=[];let locators=0;
  const referenceCalls=[];const refTransport=createTransport({baseUrl:'https://fixture.invalid',platform:{request(options){
    const url=new URL(options.url);referenceCalls.push([url.pathname+url.search,options.method]);
    const [statusCode,body]=referenceCalls.length>1&&afterReference?afterReference:reference;
    queueMicrotask(()=>options.success({statusCode,data:JSON.stringify(body),header:{'content-type':'application/json','cache-control':'no-store'}}));
    return {abort(){}};
  }}});
  const wrapped={request(path,method,options){
    if(path==='/api/v1/cases/{id}/reviews'){
      queries.push({path,method,query:options.query,id:options.pathParams.id});
      if(++locators===2&&afterLocator!==undefined)replies[closedPath+'/reviews']=afterLocator;
    }
    if(path==='/api/v1/cases/{id}/tasks'){
      queries.push({path,method,query:options.query,id:options.pathParams.id});
      if(options.query.view==='OWN_CLOSED_EXECUTION_REFERENCE'){
        const read=()=>refTransport.request(path,method,options);
        return heldReference?heldReference.then(read):read();
      }
      if(heldTasks)return heldTasks.then(()=>transport.request(path,method,options));
    }
    return transport.request(path,method,options);
  }};
  const page=await mount(wrapped,context,expire);await page.loadHistory();await select(page,closed);
  return {page,queries,calls,replies,referenceCalls};
}

it('reads only the actual closed record on request, uses the confirmed locator twice, and projects only own original feedback',async()=>{
  const {page,queries,calls}=await ownFeedbackScenario();
  expect(queries).toEqual([]);
  expect(readFileSync(new URL('../../apps/miniprogram/pages/case-history/index.wxml',import.meta.url),'utf8')).toContain('bindtap="openOwnExecutionFeedback"');
  await page.openOwnExecutionFeedback();
  expect(page.data.view.executionFeedback).toEqual(feedbackView);
  expect(queries).toEqual([
    {path:'/api/v1/cases/{id}/reviews',method:'get',id:closed.id,query:{view:'VOLUNTARY_PAUSE'}},
    {path:'/api/v1/cases/{id}/tasks',method:'get',id:closed.id,query:{planVersionId:feedbackPlanId}},
    {path:'/api/v1/cases/{id}/reviews',method:'get',id:closed.id,query:{view:'VOLUNTARY_PAUSE'}},
  ]);
  expect(calls.every(call=>call[1]==='GET')).toBe(true);
  page.closeOwnExecutionFeedback();expect(page.data.view.executionFeedback).toBeUndefined();
});

it.each([
  {view:'VOLUNTARY_PAUSE',state:'UNAVAILABLE'},
  {...feedbackLocator,history:[]},
  {...feedbackLocator,target:{operation:'RESUME_PLAN',review:{id:feedbackReviewId,version:2}}},
  {...feedbackLocator,history:[{pause:{...feedbackLocator.history[0].pause,actorPersonId:other.id},resume:null}]},
  {...feedbackLocator,history:[{pause:{...feedbackLocator.history[0].pause,caseId:other.id},resume:null}]},
])('does not invent a locator or read exact tasks from a non-proven old case (%j)',async locator=>{
  const {page,queries}=await ownFeedbackScenario({locator});await page.openOwnExecutionFeedback();
  expect(page.data.view.executionFeedback).toEqual({kind:'unavailable'});
  expect(queries.map(q=>q.query)).toEqual(locator.state==='UNAVAILABLE' ? [{view:'VOLUNTARY_PAUSE'},{view:'OWN_CLOSED_EXECUTION_REFERENCE'}] : [{view:'VOLUNTARY_PAUSE'}]);
});

it.each([
  {...feedbackTasks,planVersionId:other.id},
  {...feedbackTasks,checkins:[{...feedbackReport,submittedByPersonId:other.id}]},
  {...feedbackTasks,checkins:[{...feedbackReport,caseId:other.id}]},
  {...feedbackTasks,checkins:[{...feedbackReport,taskId:other.id}]},
  {...feedbackTasks,checkins:[feedbackReport,feedbackReport]},
])('rejects mismatched or duplicate rows rather than disclosing any content (%j)',async tasks=>{
  const {page}=await ownFeedbackScenario({tasks});await page.openOwnExecutionFeedback();
  expect(page.data.view.executionFeedback).toEqual({kind:'unavailable'});
});

it('does not publish already fetched text if a fresh confirmation now denies the exact locator',async()=>{
  const {page,queries}=await ownFeedbackScenario({afterLocator:[200,{view:'VOLUNTARY_PAUSE',state:'UNAVAILABLE'}]});
  await page.openOwnExecutionFeedback();expect(queries).toHaveLength(3);
  expect(page.data.view.executionFeedback).toEqual({kind:'unavailable'});
});

it.each([401,403,404,409,500,503])('clears text and distinguishes current auth expiry from ordinary failure (%s)',async status=>{
  const expire=vi.fn();const {page,replies}=await ownFeedbackScenario({expire});
  replies[closedPath+'/tasks']=[status,{code:status===401?'UNAUTHENTICATED':status===500?'INTERNAL_ERROR':'CASE_NOT_FOUND',message:'unavailable'}];
  await page.openOwnExecutionFeedback();
  if(status===401){expect(expire).toHaveBeenCalledTimes(1);expect(page.data.view).toEqual({kind:'unavailable'});}
  else {expect(expire).not.toHaveBeenCalled();expect(page.data.view.executionFeedback).toEqual({kind:status===500?'retry':'unavailable'});}
});

it('cancelled read cannot show an old reply or expire a new configured account',async()=>{
  let release;const pending=new Promise(r=>{release=r});const expire=vi.fn();
  const {page,queries,replies}=await ownFeedbackScenario({heldTasks:pending,expire});
  const old=page.openOwnExecutionFeedback();await vi.waitFor(()=>expect(queries).toHaveLength(2));
  replies[closedPath+'/tasks']=[401,{code:'UNAUTHENTICATED',message:'old session'}];
  const newSession=scenario(fixtures);page.configure(newSession.transport,{...testReadContext,bearerToken:'new-session'});
  release();await old;expect(expire).not.toHaveBeenCalled();expect(page.data.view).toEqual({kind:'ready'});
});

it('read-only view cannot invoke the new history disclosure path',async()=>{
 const {page,queries}=await ownFeedbackScenario({context:{...testReadContext,readOnly:true}});
 await page.openOwnExecutionFeedback();expect(queries).toEqual([]);
});

it('removes displayed feedback when reopening or returning from the original detail',async()=>{
  const {page}=await ownFeedbackScenario();
  await page.openOwnExecutionFeedback();expect(page.data.view.executionFeedback).toEqual(feedbackView);
  await page.loadHistory();expect(page.data.view.kind).toBe('history');expect(page.data.view.executionFeedback).toBeUndefined();
  await select(page,closed);expect(page.data.view.executionFeedback).toBeUndefined();
  await page.openOwnExecutionFeedback();expect(page.data.view.executionFeedback).toEqual(feedbackView);
  page.returnToCurrent();expect(page.data.view.executionFeedback).toBeUndefined();
});

it('the same still-open detail cannot receive stale feedback after explicitly closing its request',async()=>{
  let release;const heldTasks=new Promise(r=>{release=r});const {page,queries}=await ownFeedbackScenario({heldTasks});
  const pending=page.openOwnExecutionFeedback();await vi.waitFor(()=>expect(queries).toHaveLength(2));
  page.closeOwnExecutionFeedback();release();await pending;
  expect(page.data.view.executionFeedback).toBeUndefined();expect(queries).toHaveLength(2);
});

const ownClosedReferenceView='OWN_CLOSED_EXECUTION_REFERENCE';
const ownClosedRef={view:ownClosedReferenceView,state:'AVAILABLE',planVersionId:feedbackPlanId};
const noClosedRef={view:ownClosedReferenceView,state:'UNAVAILABLE'};
const noPause={view:'VOLUNTARY_PAUSE',state:'UNAVAILABLE'};

it('finds the ordinary closed own plan through the new explicit locator only, reads exact and rechecks its authority before showing original notes',async()=>{
 const {page,queries,referenceCalls}=await ownFeedbackScenario({locator:noPause,reference:[200,ownClosedRef]});
 await page.openOwnExecutionFeedback();expect(page.data.view.executionFeedback).toEqual(feedbackView);
 expect(queries).toEqual([
  {path:'/api/v1/cases/{id}/reviews',method:'get',id:closed.id,query:{view:'VOLUNTARY_PAUSE'}},
  {path:'/api/v1/cases/{id}/tasks',method:'get',id:closed.id,query:{view:ownClosedReferenceView}},
  {path:'/api/v1/cases/{id}/tasks',method:'get',id:closed.id,query:{planVersionId:feedbackPlanId}},
  {path:'/api/v1/cases/{id}/tasks',method:'get',id:closed.id,query:{view:ownClosedReferenceView}},
 ]);
 expect(referenceCalls).toEqual([
  [closedPath+'/tasks?view='+ownClosedReferenceView,'GET'],
  [closedPath+'/tasks?view='+ownClosedReferenceView,'GET'],
 ]);
});

const originalOwnFeedbackExecutionLabels = [
  ['UNKNOWN', '暂不确定'], ['IN_PROGRESS', '正在做'], ['PARTIAL', '完成一部分'],
  ['COMPLETED', '已完成'], ['NOT_EXECUTED', '未执行'],
];

it('retains the exact five own closed feedback labels and predeclares only the dormant refusal label', () => {
  const text = readFileSync(new URL('../../apps/miniprogram/pages/case-history/reader.ts', import.meta.url), 'utf8');
  const dictionary = text.match(/const ownFeedbackLabels\b[^=]*=\s*\{([^}]+)\}/);
  expect(dictionary).not.toBeNull();
  expect(Object.fromEntries([...dictionary[1].matchAll(/\b([A-Z_]+):\s*'([^']+)'/g)].map(([, key, value]) => [key, value])))
    .toEqual(Object.fromEntries([...originalOwnFeedbackExecutionLabels, ['DECLINED', '不愿回答']]));
});

it.each(originalOwnFeedbackExecutionLabels.flatMap(([state, label]) =>
  ['VOLUNTARY_PAUSE', ownClosedReferenceView].map(view => [state, label, view])
))('preserves own closed feedback %s (%s) via the original authorized locator %s', async (executionState, label, view) => {
  const tasks = { ...feedbackTasks, checkins: [{ ...feedbackReport, executionState }] };
  const options = view === ownClosedReferenceView ? { locator: noPause, reference: [200, ownClosedRef] } : {};
  const { page, queries, calls, referenceCalls } = await ownFeedbackScenario({ ...options, tasks });
  await page.openOwnExecutionFeedback();
  expect(page.data.view.executionFeedback).toEqual({ ...feedbackView, records: [{ ...feedbackView.records[0], stateLabel: label }] });
  expect(queries.map(q => q.query)).toEqual(view === ownClosedReferenceView
    ? [{ view: 'VOLUNTARY_PAUSE' }, { view }, { planVersionId: feedbackPlanId }, { view }]
    : [{ view }, { planVersionId: feedbackPlanId }, { view }]);
  expect(queries.every(q => q.method === 'get' && q.id === closed.id)).toBe(true);
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
  expect(referenceCalls.every(([, method]) => method === 'GET')).toBe(true);
});

it.each(['VOLUNTARY_PAUSE', ownClosedReferenceView])('does not display unrecognized states in either own closed feedback locator %s', async view => {
  const tasks = { ...feedbackTasks, checkins: [{ ...feedbackReport, executionState: 'UNRECOGNIZED_EXECUTION_STATE' }] };
  const options = view === ownClosedReferenceView ? { locator: noPause, reference: [200, ownClosedRef] } : {};
  const { page, queries, calls, referenceCalls } = await ownFeedbackScenario({ ...options, tasks });
  await page.openOwnExecutionFeedback();
  expect(page.data.view.executionFeedback.kind).not.toBe('available');
  expect(JSON.stringify(page.data.view.executionFeedback)).not.toContain(feedbackReport.barriers[0]);
  expect(queries.every(q => q.method === 'get' && q.id === closed.id)).toBe(true);
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
  expect(referenceCalls.every(([, method]) => method === 'GET')).toBe(true);
});

it.each([noClosedRef,{...ownClosedRef,view:'CURRENT_CAREGIVER_PLAN'},{...ownClosedRef,items:[]}])(
 'does not invent a plan ID from absent or wrong-shaped ordinary reference (%j)',async ref=>{
 const {page,queries}=await ownFeedbackScenario({locator:noPause,reference:[200,ref]});
 await page.openOwnExecutionFeedback();expect(page.data.view.executionFeedback).toEqual({kind:'unavailable'});
 expect(queries.map(q=>q.query)).toEqual([{view:'VOLUNTARY_PAUSE'},{view:ownClosedReferenceView}]);
});

it.each([noClosedRef,{...ownClosedRef,planVersionId:other.id}])('does not display acquired feedback if final ordinary locator is denied or changes (%j)',async ref=>{
 const {page,queries}=await ownFeedbackScenario({locator:noPause,reference:[200,ownClosedRef],afterReference:[200,ref]});
 await page.openOwnExecutionFeedback();expect(page.data.view.executionFeedback).toEqual({kind:'unavailable'});expect(queries).toHaveLength(4);
});

it.each([
 {...feedbackTasks,planVersionId:other.id},
 {...feedbackTasks,checkins:[{...feedbackReport,submittedByPersonId:other.id}]},
 {...feedbackTasks,checkins:[{...feedbackReport,taskId:other.id}]},
])('ordinary locator alone does not authorize mismatched exact originals (%j)',async tasks=>{
 const {page,queries}=await ownFeedbackScenario({locator:noPause,reference:[200,ownClosedRef],tasks});
 await page.openOwnExecutionFeedback();expect(page.data.view.executionFeedback).toEqual({kind:'unavailable'});expect(queries).toHaveLength(3);
});

it.each([401,404,500])('not a normal successful UNAVAILABLE: first pause failure does not call ordinary selector (%s)',async status=>{
 const expire=vi.fn();const {page,queries,replies}=await ownFeedbackScenario({expire,reference:[200,ownClosedRef]});
 replies[closedPath+'/reviews']=[status,{code:status===401?'UNAUTHENTICATED':status===500?'INTERNAL_ERROR':'CASE_NOT_FOUND',message:'unavailable'}];
 await page.openOwnExecutionFeedback();expect(queries.map(q=>q.query)).toEqual([{view:'VOLUNTARY_PAUSE'}]);
 expect(expire).toHaveBeenCalledTimes(status===401?1:0);
 if(status===401)expect(page.data.view).toEqual({kind:'unavailable'});else expect(page.data.view.executionFeedback.kind).not.toBe('available');
});

it.each([401,404,500])('ordinary locator response failure is not an empty history or unauthorized retry (%s)',async status=>{
 const expire=vi.fn();const {page,queries}=await ownFeedbackScenario({locator:noPause,expire,
  reference:[status,{code:status===401?'UNAUTHENTICATED':status===500?'INTERNAL_ERROR':'CASE_NOT_FOUND',message:'unavailable'}]});
 await page.openOwnExecutionFeedback();expect(queries).toHaveLength(2);expect(expire).toHaveBeenCalledTimes(status===401?1:0);
 if(status===401)expect(page.data.view).toEqual({kind:'unavailable'});else expect(page.data.view.executionFeedback.kind).not.toBe('available');
});

it('an old ordinary reference read cannot expire new account after configuration or publish data when late',async()=>{
 let release;const waiting=new Promise(r=>{release=r});const expire=vi.fn();
 const {page,queries}=await ownFeedbackScenario({locator:noPause,reference:[401,{code:'UNAUTHENTICATED',message:'old session'}],heldReference:waiting,expire});
 const old=page.openOwnExecutionFeedback();await vi.waitFor(()=>expect(queries).toHaveLength(2));
 const next=scenario(fixtures);page.configure(next.transport,{...testReadContext,bearerToken:'next-account-context'});
 release();await old;expect(expire).not.toHaveBeenCalled();expect(page.data.view).toEqual({kind:'ready'});
});

const historicReviewPlan={id:feedbackPlanId,version:1,contentHash:'a'.repeat(64)};
const historicReviewId=feedbackReviewId;
const historicGoalId='f0000000-0000-4000-8000-000000000041';
const historicFormulationId='f0000000-0000-4000-8000-000000000042';
const historicReleaseId='f0000000-0000-4000-8000-000000000043';
const historicInstanceId='f0000000-0000-4000-8000-000000000044';
const historicMessageId='f0000000-0000-4000-8000-000000000045';
const reviewClosed={...closed,version:8};
const historicRef=[{type:'DIALOGUE_MESSAGE',id:historicMessageId}];
const historicGoal={goal:{id:historicGoalId,version:1},formulation:{id:historicFormulationId,version:1},
 baselineRefs:historicRef,targetDescription:'synthetic target',observationMethod:'synthetic method',
 observationWindow:'synthetic time',protectiveConditions:['synthetic condition'],reviewPoint:'synthetic review',reviewState:'CURRENT'};
const historyReviewOpened={id:historicReviewId,version:1,caseId:closed.id,caseVersion:4,planVersionId:historicReviewPlan.id,
 review_scope:'CASE_OVERALL',goal:historicGoal,goalParentActions:['synthetic original action'],
 formulationSnapshot:{id:historicFormulationId,caseId:closed.id,version:1,status:'CONFIRMED',reviewState:'CURRENT',
  primaryProblem:{text:'synthetic original problem',evidenceRefs:historicRef},keyFactors:[],evidenceRefs:historicRef,
  unknowns:[],conflicts:[],sceneFit:'synthetic scene',alternativeExplanations:[],reassessmentConditions:[],
  exitConditions:[],userResponse:null,confirmedBy:testReadContext.personId,confirmedAt:date,
  dependencyRefs:[],supersedesVersion:null,createdAt:date,updatedAt:date},
 planSnapshot:{...historicReviewPlan,caseId:closed.id,ownerPersonId:testReadContext.personId,planFormat:'ACTION_PLAN',
  rationale:'synthetic old plan',tasks:[{ownerPersonId:testReadContext.personId,action:'synthetic action',triggerOrCadence:'synthetic cadence',
  observationMethod:'synthetic method',supportOrBarrierPlan:'synthetic support',requiredCollaboratorPersonIds:[]}],
  reviewAt:date,reviewConditions:[],adjustConditions:[],pauseConditions:[],safetyConditions:[],
  confirmation:{actorPersonId:testReadContext.personId,confirmedAt:date},
  release:{definitionId:historicReleaseId,definitionVersion:1,contentHash:'b'.repeat(64)},
  interventionInstanceId:historicInstanceId,interventionRationale:'synthetic intervention'},
 executionSnapshot:{planVersionId:historicReviewPlan.id,items:[],checkins:[]},sourceIndex:[],checkinRefs:[],
 executionState:'UNKNOWN',benefits:[],adverseObservations:[],protectiveConditionObservations:[],
 uncertainty:['NOT_ASSESSED'],nextAction:null,completionBasis:null,reviewerSource:testReadContext.personId,
 openedAt:date,trigger:'MANUAL',assessmentStatus:'NOT_ASSESSED'};
const {assessmentStatus:_oldAssessment,...historyReviewSnapshot}=historyReviewOpened;
const completedHistoricReview={...historyReviewSnapshot,version:2,caseVersion:5,
 completedAt:'2026-12-10T02:00:00.123456Z',nextAction:'CONTINUE',completionBasis:{rationale:'original recorded reason',sourceRefs:historicRef},
 uncertainty:['synthetic unknown']};
const historicalFull=[historyReviewOpened,completedHistoricReview];
const historicalResult={kind:'available',records:[{action:'CONTINUE',completedAt:completedHistoricReview.completedAt,rationale:'original recorded reason'}]};

async function historicReviewScenario({pause=[200,noPause],ref=[200,ownClosedRef],reviews=[200,{planVersionId:historicReviewPlan.id,items:historicalFull}],
 finalReviews,finalRef,finalPause,hold,context=testReadContext,expire}={}){
 const normal=scenario({...fixtures,[listPath]:[200,{items:[overview,reviewClosed,other]}],
  [closedPath]:[200,reviewClosed],[closedPath+'/problem-formulations/current']:[200,{sourceDisclosure:'HIDDEN'}]});
 const queries=[];let pauses=0,refs=0,exacts=0;
 const specific=createTransport({baseUrl:'https://history-fixture.invalid',platform:{request(o){
  const u=new URL(o.url),view=u.searchParams.get('view');const read=view==='VOLUNTARY_PAUSE'? (++pauses===2&&finalPause?finalPause:pause)
   :view===ownClosedReferenceView?(++refs===2&&finalRef?finalRef:ref)
   :(++exacts===2&&finalReviews?finalReviews:reviews);
  const reply=()=>o.success({statusCode:read[0],data:JSON.stringify(read[1]),header:{'content-type':'application/json','cache-control':'no-store'}});
  if(hold&&view==='FULL_HISTORY')void hold.then(reply);else queueMicrotask(reply);
  return{abort(){}};
 }}});
 const wrapped={request(path,method,options){
  if(path==='/api/v1/cases/{id}/tasks'||path==='/api/v1/cases/{id}/reviews'){
   queries.push({path,method,query:options.query,id:options.pathParams.id});
   return specific.request(path,method,options);
  }
  return normal.transport.request(path,method,options);
 }};
 const page=await mount(wrapped,context,expire);await page.loadHistory();await select(page,reviewClosed);
 return {page,queries};
}

it('T117 reads original completed review on a deliberate click, tracks exact locator, and adopts only current permitted reason',async()=>{
 const {page,queries}=await historicReviewScenario();
 expect(queries).toEqual([]);
 const template=readFileSync(new URL('../../apps/miniprogram/pages/case-history/index.wxml',import.meta.url),'utf8');
 expect(template).toContain('bindtap="openOwnHistoricalReview"');
 expect(template).toContain('historicalReview.records');
 expect(template).toContain('review.completedAt');
 expect(template).toContain('review.rationale');
 await page.openOwnHistoricalReview();
 expect(page.data.historicalReview).toEqual(historicalResult);
 expect(queries.map(q=>q.query)).toEqual([{view:'VOLUNTARY_PAUSE'},{view:ownClosedReferenceView},
  {view:'FULL_HISTORY',planVersionId:historicReviewPlan.id},{view:'VOLUNTARY_PAUSE'},{view:ownClosedReferenceView},
  {view:'FULL_HISTORY',planVersionId:historicReviewPlan.id}]);
 expect(queries.every(q=>q.method==='get'&&q.id===reviewClosed.id)).toBe(true);
 expect(JSON.stringify(page.data.historicalReview)).not.toContain(historicReviewId);
 page.closeOwnHistoricalReview();expect(page.data.historicalReview).toBeNull();
});
it('T117 uses the final current disclosure, not an earlier reason',async()=>{
 const final={...completedHistoricReview,completionBasis:null};
 const {page}=await historicReviewScenario({finalReviews:[200,{planVersionId:historicReviewPlan.id,items:[historyReviewOpened,final]}]});
 await page.openOwnHistoricalReview();
 expect(page.data.historicalReview).toEqual({kind:'available',records:[{action:'CONTINUE',completedAt:completedHistoricReview.completedAt}]});
});
it.each([
 [historyReviewOpened],
 [completedHistoricReview],
 [historyReviewOpened,{...completedHistoricReview,reviewerSource:other.id}],
 [historyReviewOpened,{...completedHistoricReview,caseId:other.id}],
 [historyReviewOpened,{...completedHistoricReview,planVersionId:other.id}],
 [historyReviewOpened,{...completedHistoricReview,planSnapshot:{...completedHistoricReview.planSnapshot,contentHash:'c'.repeat(64)}}],
 [historyReviewOpened,{...completedHistoricReview,goal:{...historicGoal,goal:{id:other.id,version:1}}}],
 [historyReviewOpened,{...completedHistoricReview,nextAction:'REASSESS'}],
 [historyReviewOpened,completedHistoricReview,completedHistoricReview],
])('T117 refuses incomplete, different-identity or unsupported original completion',async (...args)=>{
 // it.each expands each row's array; reconstruct the intended collection.
 const {page}=await historicReviewScenario({reviews:[200,{planVersionId:historicReviewPlan.id,items:args}]});
 await page.openOwnHistoricalReview();expect(page.data.historicalReview).toEqual({kind:'unavailable'});
});
it.each([noClosedRef,{...ownClosedRef,planVersionId:other.id}])('T117 clears acquired review when final locator changes',async value=>{
 const {page}=await historicReviewScenario({finalRef:[200,value]});
 await page.openOwnHistoricalReview();expect(page.data.historicalReview).toEqual({kind:'unavailable'});
});
it.each([{pause:[200,feedbackLocator]},{ref:[200,noClosedRef]}])('T117 does not search arbitrary review history after a pause locator or missing ordinary reference',async args=>{
 const {page,queries}=await historicReviewScenario(args);
 await page.openOwnHistoricalReview();expect(page.data.historicalReview).toEqual({kind:'unavailable'});
 expect(queries).toHaveLength(args.pause?1:2);
});
it.each([401,404,500,503])('T117 exact review failure clears old text, with expiry only for the current 401 (%s)',async status=>{
 const expire=vi.fn(),error={code:status===401?'UNAUTHENTICATED':status===500?'INTERNAL_ERROR':'CASE_NOT_FOUND',message:'synthetic failure'};
 const {page}=await historicReviewScenario({finalReviews:[status,error],expire});
 await page.openOwnHistoricalReview();
 expect(expire).toHaveBeenCalledTimes(status===401?1:0);
 expect(page.data.historicalReview).toEqual(status===401?null:{kind:status===500?'retry':'unavailable'});
});
it.each(['hide','new session','close'])('T117 discards late old review after %s, including old 401',async mode=>{
 let release;const hold=new Promise(resolve=>{release=resolve});const expire=vi.fn();
 const {page,queries}=await historicReviewScenario({hold,reviews:[401,{code:'UNAUTHENTICATED',message:'synthetic'}],expire});
 const stale=page.openOwnHistoricalReview();await vi.waitFor(()=>expect(queries).toHaveLength(3));
 if(mode==='hide')page.hide();
 else if(mode==='close')page.closeOwnHistoricalReview();
 else {page.configure(scenario(fixtures).transport,{...testReadContext,bearerToken:'new-synthetic-session'});page.bindSessionExpiry(expire);}
 release();await stale;expect(page.data.historicalReview).toBeNull();expect(expire).not.toHaveBeenCalled();
});

it('T117 rejects an otherwise valid pair with a changed original plan snapshot during recheck',async()=>{
 const newer=historicalFull.map(row=>({...row,planSnapshot:{...row.planSnapshot,contentHash:'e'.repeat(64)}}));
 const {page}=await historicReviewScenario({finalReviews:[200,{planVersionId:historicReviewPlan.id,items:newer}]});
 await page.openOwnHistoricalReview();expect(page.data.historicalReview).toEqual({kind:'unavailable'});
});
