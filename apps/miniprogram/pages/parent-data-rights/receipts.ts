import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { TransportSignal } from '../../transport/index';

export type ReceiptItem = {
  id: string;
  type: 'DELETE';
  scopeKind: 'OWN_DIALOGUE_MESSAGE';
  submittedAt: string;
};
type ReceiptDetail = ReceiptItem & { status: 'PENDING' };
type ReadFailure = { kind: 'expired' | 'unavailable' };
export type ReceiptReads = {
  readPage(cursor: string | undefined, signal: TransportSignal): Promise<
    { kind: 'page'; items: ReceiptItem[]; nextCursor: string | null } | ReadFailure>;
  readDetail(id: string, signal: TransportSignal): Promise<{ kind: 'detail'; receipt: ReceiptDetail } | ReadFailure>;
};

type ReceiptLabel = { index: number; title: string; scope: string; submittedAt: string };
type ReceiptView =
  | { kind: 'hidden' | 'closed' | 'loading' | 'expired' | 'unavailable' | 'detail-loading' | 'detail-unavailable' }
  | { kind: 'list'; items: ReceiptLabel[]; hasMore: boolean; more: 'idle' | 'loading' | 'unavailable' }
  | { kind: 'detail'; receipt: ReceiptLabel };

type Binding = {
  reads: ReceiptReads;
  owner?: RequestOwner;
  items: ReceiptItem[];
  nextCursor: string | null;
};
const bindings = new WeakMap<object, Binding>();

function label(item: ReceiptItem, index: number): ReceiptLabel {
  return { index, title: '删除申请', scope: '本人提交的一条对话记录', submittedAt: item.submittedAt };
}

function clearIndex(binding: Binding): void {
  binding.owner?.cancel();
  binding.items = [];
  binding.nextCursor = null;
}

Component({
  data: { view: { kind: 'hidden' } as ReceiptView },
  methods: {
    configure(reads: ReceiptReads): void {
      if (bindings.get(this)?.reads === reads) return;
      this.clear();
      bindings.set(this, { reads, items: [], nextCursor: null });
      this.setData({ view: { kind: 'closed' } });
    },

    closeReceipts(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      clearIndex(binding);
      this.setData({ view: { kind: 'closed' } });
    },

    async openReceipts(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !['closed', 'unavailable'].includes(this.data.view.kind)) return;
      clearIndex(binding);
      await this.readReceiptPage(binding);
    },

    async loadMore(): Promise<void> {
      const binding = bindings.get(this);
      const view = this.data.view;
      if (!binding?.nextCursor || view.kind !== 'list' || view.more === 'loading') return;
      await this.readReceiptPage(binding, binding.nextCursor);
    },

    async readReceiptPage(binding: Binding, cursor?: string): Promise<void> {
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      if (cursor) this.showReceiptList(binding, 'loading');
      else this.setData({ view: { kind: 'loading' } });
      const result = await binding.reads.readPage(cursor, owner.signal);
      if (!owner.active) return;
      if (result.kind === 'expired') {
        clearIndex(binding);
        this.setData({ view: { kind: 'expired' } });
      } else if (result.kind !== 'page' || (cursor && result.nextCursor === cursor)) {
        if (cursor) this.showReceiptList(binding, 'unavailable');
        else this.setData({ view: { kind: 'unavailable' } });
      } else {
        const knownIds = new Set(binding.items.map(item => item.id));
        for (const item of result.items) {
          if (knownIds.has(item.id)) continue;
          binding.items.push(item);
          knownIds.add(item.id);
        }
        binding.nextCursor = result.nextCursor;
        this.showReceiptList(binding);
      }
    },

    showReceiptList(binding: Binding, more: 'idle' | 'loading' | 'unavailable' = 'idle'): void {
      this.setData({ view: { kind: 'list', items: binding.items.map(label), hasMore: binding.nextCursor !== null, more } });
    },

    async selectReceipt(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.view.kind !== 'list') return;
      const index: unknown = event.currentTarget.dataset.index;
      if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) return;
      const item = binding.items[index];
      if (!item) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'detail-loading' } });
      const result = await binding.reads.readDetail(item.id, owner.signal);
      if (!owner.active) return;
      if (result.kind === 'expired') {
        clearIndex(binding);
        this.setData({ view: { kind: 'expired' } });
      } else if (result.kind === 'detail' && result.receipt.id === item.id && result.receipt.type === item.type
        && result.receipt.scopeKind === item.scopeKind && result.receipt.submittedAt === item.submittedAt
        && result.receipt.status === 'PENDING') {
        this.setData({ view: { kind: 'detail', receipt: label(item, index) } });
      } else this.setData({ view: { kind: 'detail-unavailable' } });
    },

    backToReceipts(): void {
      const binding = bindings.get(this);
      if (!binding || !['detail', 'detail-loading', 'detail-unavailable'].includes(this.data.view.kind)) return;
      binding.owner?.cancel();
      this.showReceiptList(binding);
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' } });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
