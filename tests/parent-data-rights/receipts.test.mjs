import { expect, it, vi } from 'vitest';

const receipt = (id, submittedAt = '2026-12-12T04:30:22.123456Z') =>
  ({ id, submittedAt, type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE' });
const first = receipt('c0000000-0000-4000-8000-000000000001');
const second = receipt('c0000000-0000-4000-8000-000000000002', '2026-12-12T04:31:22.123456Z');
const pageOf = (items, nextCursor = null) => ({ kind: 'page', items, nextCursor });
const detailOf = item => ({ kind: 'detail', receipt: { ...item, status: 'PENDING', scopeReviewClaim: null } });
const select = index => ({ currentTarget: { dataset: { index } } });

async function mount() {
  let definition;
  vi.resetModules();
  vi.stubGlobal('Component', options => { definition = options; });
  try { await import('../../apps/miniprogram/pages/parent-data-rights/receipts'); }
  finally { vi.unstubAllGlobals(); }
  const panel = { ...definition.methods, data: structuredClone(definition.data),
    setData(update) { Object.assign(this.data, update); } };
  return { panel, hide: () => definition.pageLifetimes.hide.call(panel) };
}

it('uses a new open to discover receipts, and reads only the item the adult explicitly selects', async () => {
  const { panel, hide } = await mount();
  const oldSession = { readPage: vi.fn().mockResolvedValue(pageOf([first])), readDetail: vi.fn() };
  const newSession = { readPage: vi.fn().mockResolvedValue(pageOf([first, second])),
    readDetail: vi.fn().mockResolvedValue(detailOf(second)) };
  panel.configure(oldSession);
  expect(panel.data.view.kind).toBe('closed');
  expect(oldSession.readPage).not.toHaveBeenCalled();
  await panel.openReceipts();
  expect(panel.data.view.items).toHaveLength(1);
  hide();
  expect(panel.data.view).toEqual({ kind: 'hidden' });
  panel.configure(newSession);
  await panel.openReceipts();
  expect(newSession.readPage.mock.calls).toEqual([[undefined, expect.any(Object)]]);
  expect(newSession.readDetail).not.toHaveBeenCalled();
  expect(JSON.stringify(panel.data.view)).not.toContain(second.id);
  await panel.selectReceipt(select(12));
  await panel.selectReceipt(select(second.id));
  expect(newSession.readDetail).not.toHaveBeenCalled();
  await panel.selectReceipt(select(1));
  expect(newSession.readDetail.mock.calls).toEqual([[second.id, expect.any(Object)]]);
  expect(panel.data.view).toEqual({ kind: 'detail', claimedAt: null, receipt: {
    index: 1, title: '删除申请', scope: '本人提交的一条对话记录', submittedAt: second.submittedAt,
  } });
  panel.backToReceipts();
  expect(panel.data.view.items).toHaveLength(2);
});

it('keeps a verified empty page, a failed read and loss of session distinct', async () => {
  const { panel } = await mount();
  const reads = { readPage: vi.fn().mockResolvedValueOnce({ kind: 'unavailable' }).mockResolvedValueOnce(pageOf([]))
    .mockResolvedValueOnce({ kind: 'expired' }), readDetail: vi.fn() };
  panel.configure(reads);
  await panel.openReceipts();
  expect(panel.data.view).toEqual({ kind: 'unavailable' });
  await panel.openReceipts();
  expect(panel.data.view).toEqual({ kind: 'list', items: [], hasMore: false, more: 'idle' });
  panel.closeReceipts();
  await panel.openReceipts();
  expect(panel.data.view).toEqual({ kind: 'expired' });
  expect(reads.readDetail).not.toHaveBeenCalled();
});

it('uses only the supplied opaque cursor to read more and never guesses a detail', async () => {
  const { panel } = await mount();
  const cursor = 'synthetic-cursor';
  const reads = { readPage: vi.fn().mockResolvedValueOnce(pageOf([first], cursor))
    .mockResolvedValueOnce({ kind: 'unavailable' }).mockResolvedValueOnce(pageOf([second])),
    readDetail: vi.fn().mockResolvedValue(detailOf(first)) };
  panel.configure(reads);
  await panel.openReceipts();
  await panel.loadMore();
  expect(panel.data.view).toMatchObject({ kind: 'list', more: 'unavailable', items: [{ index: 0 }] });
  await panel.loadMore();
  expect(reads.readPage.mock.calls.map(([value]) => value)).toEqual([undefined, cursor, cursor]);
  expect(panel.data.view).toMatchObject({ kind: 'list', hasMore: false, items: [{ index: 0 }, { index: 1 }] });
  await panel.selectReceipt(select(1));
  expect(reads.readDetail.mock.calls).toEqual([[second.id, expect.any(Object)]]);
  expect(panel.data.view).toEqual({ kind: 'detail-unavailable' });
});

it('discards an old detail response on navigation away or identity replacement', async () => {
  const { panel, hide } = await mount();
  let finishDetail;
  const reads = { readPage: vi.fn().mockResolvedValue(pageOf([first])),
    readDetail: vi.fn().mockImplementation(() => new Promise(resolve => { finishDetail = resolve; })) };
  panel.configure(reads);
  await panel.openReceipts();
  const pending = panel.selectReceipt(select(0));
  expect(panel.data.view).toEqual({ kind: 'detail-loading' });
  hide();
  expect(reads.readDetail.mock.calls[0][1].cancelled).toBe(true);
  panel.configure({ readPage: vi.fn().mockResolvedValue(pageOf([])), readDetail: vi.fn() });
  await panel.openReceipts();
  finishDetail(detailOf(first));
  await pending;
  expect(panel.data.view).toEqual({ kind: 'list', items: [], hasMore: false, more: 'idle' });
});

it('forgets the previously authorized list after detail authorization expires', async () => {
  const { panel } = await mount();
  const reads = { readPage: vi.fn().mockResolvedValue(pageOf([first])),
    readDetail: vi.fn().mockResolvedValue({ kind: 'expired' }) };
  panel.configure(reads);
  await panel.openReceipts();
  await panel.selectReceipt(select(0));
  panel.backToReceipts();
  expect(panel.data.view).toEqual({ kind: 'expired' });
  panel.closeReceipts();
  await panel.selectReceipt(select(0));
  expect(reads.readDetail).toHaveBeenCalledTimes(1);
});

const accountId = 'c0000000-0000-4000-8000-000000000011';
const personId = 'c0000000-0000-4000-8000-000000000012';
const subject = { accountId, personId, bearerToken: 'isolated-person-session' };
const identity = {
  account: { id: accountId, status: 'ACTIVE', createdAt: first.submittedAt },
  person: { id: personId, createdAt: first.submittedAt, profile: {
    ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT',
  } },
};

async function contractFixture(handle) {
  const { createTransport } = await import('../../apps/miniprogram/transport/index');
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const url = new URL(options.url);
      calls.push({ path: url.pathname, query: [...url.searchParams], method: options.method, authorization: options.header.Authorization });
      const [statusCode, body] = handle(url);
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(body), header: {
        'content-type': 'application/json', 'cache-control': 'private, no-store',
      } }));
      return { abort() {} };
    },
  } });
  return { transport, calls };
}

it('follows the generated ordinary opt-in contract with only the current adult identity and clicked ID', async () => {
  const { createOwnReceiptReads } = await import('../../apps/miniprogram/pages/parent-data-rights/receipt-reader');
  const { panel } = await mount();
  const detailPath = '/api/v1/data-requests/' + first.id;
  const { transport, calls } = await contractFixture(url => url.pathname === '/api/v1/me'
    ? [200, { ...identity, dataRequestReceipts: { items: [first], nextCursor: null } }]
    : [200, { ...first, status: 'PENDING', scopeReviewClaim: null }]);
  panel.configure(createOwnReceiptReads(transport, subject));
  await panel.openReceipts();
  expect(calls).toEqual([{ path: '/api/v1/me', method: 'GET', query: [['view', 'DATA_REQUEST_RECEIPTS']],
    authorization: 'Bearer ' + subject.bearerToken }]);
  await panel.selectReceipt(select(0));
  expect(calls.at(-1)).toEqual({ path: detailPath, method: 'GET', query: [['view', 'SCOPE_REVIEW_CLAIM']], authorization: 'Bearer ' + subject.bearerToken });
  expect(panel.data.view.kind).toBe('detail');
});

it('blocks a mismatched identity at opt-in read after any ordinary family access result', async () => {
  const { createOwnReceiptReads } = await import('../../apps/miniprogram/pages/parent-data-rights/receipt-reader');
  const { panel } = await mount();
  const { transport, calls } = await contractFixture(() => [200, {
    ...identity, person: { ...identity.person, id: first.id }, dataRequestReceipts: { items: [first], nextCursor: null },
  }]);
  panel.configure(createOwnReceiptReads(transport, subject));
  await panel.openReceipts();
  await panel.selectReceipt(select(0));
  expect(panel.data.view).toEqual({ kind: 'expired' });
  expect(calls.map(call => call.path)).toEqual(['/api/v1/me']);
});

it.each([
  [404, 'CURRENT_FAMILY_NOT_FOUND', 'no-family', 'NO_CURRENT_FAMILY'],
  [403, 'NOT_FAMILY_MEMBER', 'own-receipts-only', 'FAMILY_ACCESS_DENIED'],
  [401, 'UNAUTHENTICATED', 'unavailable', undefined],
])('retains only the verified adult personal route after a family status %d', async (status, code, kind, entry) => {
  const { readFamilySession } = await import('../../apps/miniprogram/pages/family-entry/session');
  const { createRequestOwner } = await import('../../apps/miniprogram/transport/lifecycle');
  const { transport, calls } = await contractFixture(url => url.pathname === '/api/v1/me'
    ? [200, identity] : [status, { code, message: 'fixture' }]);
  const result = await readFamilySession(transport, subject, Date.now() + 60_000, createRequestOwner().signal);
  expect(result.kind).toBe(kind);
  expect(result.context?.dataReceiptEntry).toBe(entry);
  expect(result.context?.familyId).toBeUndefined();
  expect(calls.map(call => [call.path, call.query])).toEqual([['/api/v1/me', []], ['/api/v1/families/current', []]]);
});

it('does not install the receipt reader in a restricted family handoff', async () => {
  let definition;
  vi.resetModules();
  vi.stubGlobal('Component', options => { definition = options; });
  try { await import('../../apps/miniprogram/pages/parent-data-rights/index'); }
  finally { vi.unstubAllGlobals(); }
  const configure = vi.fn();
  const panel = { ...definition.methods, data: structuredClone(definition.data),
    setData(update) { Object.assign(this.data, update); }, selectComponent: () => ({ configure }) };
  const { transport, calls } = await contractFixture(() => [500, { code: 'INTERNAL_ERROR', message: 'unexpected' }]);
  panel.configure(transport, { ...subject, familyId: first.id, readOnly: true });
  panel.openRights();
  panel.configureReceipts();
  expect(configure).not.toHaveBeenCalled();
  expect(calls).toEqual([]);
});

it('reads claim time only on explicit detail selection and keeps the original submitted time', async () => {
  const { createOwnReceiptReads } = await import('../../apps/miniprogram/pages/parent-data-rights/receipt-reader');
  const { panel } = await mount();
  const claimedAt = '2026-12-12T04:35:00.123456Z';
  let claim = null;
  const { transport, calls } = await contractFixture(url => url.pathname === '/api/v1/me'
    ? [200, { ...identity, dataRequestReceipts: { items: [first], nextCursor: null } }]
    : [200, { ...first, status: 'PENDING', scopeReviewClaim: claim }]);
  panel.configure(createOwnReceiptReads(transport, subject));
  await panel.openReceipts();
  expect(calls).toHaveLength(1);
  await panel.selectReceipt(select(0));
  expect(panel.data.view).toMatchObject({ kind: 'detail', claimedAt: null, receipt: { submittedAt: first.submittedAt } });
  panel.backToReceipts();
  claim = { claimedAt };
  await panel.selectReceipt(select(0));
  expect(panel.data.view).toMatchObject({ kind: 'detail', claimedAt, receipt: { submittedAt: first.submittedAt } });
  expect(calls.slice(1).every(call => call.query[0]?.[1] === 'SCOPE_REVIEW_CLAIM')).toBe(true);
});

const progress = {
  ...first, status: 'IN_PROGRESS', scopeReviewClaim: { claimedAt: '2026-12-12T04:35:00.123456Z' },
  verifiedAt: '2026-12-12T04:37:00.123456Z', onlineDueAt: '2026-12-19T04:37:00.123456Z',
  pendingCategories: ['SOURCE', 'CASE_PLAN_TASK', 'EXPORT'],
};

it.each([['IN_PROGRESS', '办理中'], ['PARTIAL', '已部分处理'], ['FAILED', '办理失败']])(
  'reads %s after login from the selected receipt alone and forgets progress on back and loss of access',
  async (status, label) => {
    const { createOwnReceiptReads } = await import('../../apps/miniprogram/pages/parent-data-rights/receipt-reader');
    const { panel } = await mount();
    const { transport, calls } = await contractFixture(url => {
      if (url.pathname === '/api/v1/me') return [200, { ...identity, dataRequestReceipts: { items: [second, first], nextCursor: null } }];
      if (url.pathname.endsWith(second.id)) return [401, { code: 'UNAUTHENTICATED', message: 'fixture' }];
      return [200, { ...progress, status }];
    });
    panel.configure(createOwnReceiptReads(transport, subject));
    await panel.openReceipts();
    expect(calls).toHaveLength(1);
    await panel.selectReceipt(select(1));
    expect(panel.data.view).toEqual({
      kind: 'detail', claimedAt: progress.scopeReviewClaim.claimedAt,
      receipt: { title: '删除申请', scope: '本人提交的一条对话记录', submittedAt: first.submittedAt, index: 1 },
      progress: { label, verifiedAt: progress.verifiedAt, onlineDueAt: progress.onlineDueAt, pending: '原始记录、个案、方案与任务、导出文件' },
    });
    panel.backToReceipts();
    expect(panel.data.view.progress).toBeUndefined();
    await panel.selectReceipt(select(0));
    expect(panel.data.view).toEqual({ kind: 'expired' });
    expect(calls.map(call => [call.method, call.path])).toEqual([
      ['GET', '/api/v1/me'], ['GET', '/api/v1/data-requests/' + first.id], ['GET', '/api/v1/data-requests/' + second.id],
    ]);
  },
);

it.each([
  { ...progress, submittedAt: '2026-12-12T04:30:22.123457Z' },
  { ...progress, id: second.id }, { ...progress, scopeReviewClaim: undefined },
  { ...progress, scopeReviewClaim: null }, { ...progress, pendingCategories: ['UNKNOWN'] },
])('withholds mismatched or incomplete progress %#', async detail => {
  const { createOwnReceiptReads } = await import('../../apps/miniprogram/pages/parent-data-rights/receipt-reader');
  const { panel } = await mount();
  const { transport } = await contractFixture(url => url.pathname === '/api/v1/me'
    ? [200, { ...identity, dataRequestReceipts: { items: [first], nextCursor: null } }] : [200, detail]);
  panel.configure(createOwnReceiptReads(transport, subject));
  await panel.openReceipts();
  await panel.selectReceipt(select(0));
  expect(panel.data.view).toEqual({ kind: 'detail-unavailable' });
});

it('never replaces a different selected receipt with late progress', async () => {
  const { panel, hide } = await mount();
  let finish;
  const readDetail = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(detailOf(second));
  panel.configure({ readPage: async () => pageOf([first, second]), readDetail });
  await panel.openReceipts();
  const pending = panel.selectReceipt(select(0));
  panel.backToReceipts();
  await panel.selectReceipt(select(1));
  finish({ kind: 'detail', receipt: progress });
  await pending;
  expect(panel.data.view.receipt.submittedAt).toBe(second.submittedAt);
  expect(panel.data.view.progress).toBeUndefined();
  hide();
  expect(panel.data.view).toEqual({ kind: 'hidden' });
});
