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
  expect(calls.map(call => call[0]).filter(path => path.startsWith(listPath + '/'))).toEqual([closedPath, withdrawalPath]);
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
  expect(beforeSubmit).toContain('原主要问题以后尚未发出的普通提醒会取消');
  expect(beforeSubmit).toContain('已经记录的执行会保留');
  expect(beforeSubmit).toContain('所选问题保持原来的状态和阶段');
  expect(beforeSubmit).toContain('逐项待办会怎样处理，目前还无法确认');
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
