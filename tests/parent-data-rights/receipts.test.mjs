import { expect, it, vi } from 'vitest';

const receipt = (id, submittedAt = '2026-12-12T04:30:22.123456Z') =>
  ({ id, submittedAt, type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE' });
const first = receipt('c0000000-0000-4000-8000-000000000001');
const second = receipt('c0000000-0000-4000-8000-000000000002', '2026-12-12T04:31:22.123456Z');
const pageOf = (items, nextCursor = null) => ({ kind: 'page', items, nextCursor });
const detailOf = item => ({ kind: 'detail', receipt: { ...item, status: 'PENDING' } });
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
  expect(panel.data.view).toEqual({ kind: 'detail', receipt: {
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
