import { createReturnHistory } from './return-history';
import type { HistoryView } from './return-history';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { ReceiptItem, ReceiptProgress, ReceiptReads } from './receipt-reader';

type ReceiptLabel = { index: number; title: string; scope: string; submittedAt: string };
const progressLabels = {
  IN_PROGRESS: '办理中', PARTIAL: '已部分处理', FAILED: '办理失败',
} satisfies Record<ReceiptProgress['status'], string>;
const categoryLabels = {
  SOURCE: '原始记录', EVIDENCE: '相关证据', CASE_PLAN_TASK: '个案、方案与任务',
  AI_RUN_CONTEXT_CACHE: 'AI 运行记录、上下文与缓存', MEMORY_EMBEDDING_INDEX: '记忆、向量与索引',
  SCHEDULE_JOB: '排期与后台任务', EXPORT: '导出文件', OBSERVABILITY: '日志与监测记录',
  CONTROLLED_OBJECT: '受控存储对象',
} satisfies Record<ReceiptProgress['pendingCategories'][number], string>;

type ReceiptView =
  | { kind: 'hidden' | 'closed' | 'loading' | 'expired' | 'unavailable' | 'detail-loading' | 'detail-unavailable' }
  | { kind: 'list'; items: ReceiptLabel[]; hasMore: boolean; more: 'idle' | 'loading' | 'unavailable' }
  | { kind: 'detail'; receipt: ReceiptLabel; claimedAt: string | null;
      progress?: { label: string; verifiedAt: string; onlineDueAt: string; pending: string } };

type Binding = {
  reads: ReceiptReads;
  history?: ReturnType<typeof createReturnHistory>;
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
  data: { view: { kind: 'hidden' } as ReceiptView, history: {kind:'hidden'} as HistoryView },
  methods: {
    configure(reads: ReceiptReads): void {
      if (bindings.get(this)?.reads === reads) return;
      this.clear();
      const history = reads.returnHistory && createReturnHistory(reads.returnHistory,view=>this.setData({history:view}),
        () => {
          const binding = bindings.get(this);
          if (binding?.reads !== reads) return;
          clearIndex(binding);
          bindings.delete(this);
          this.setData({ view: { kind: 'hidden' } });
          reads.onReturnSessionExpired?.();
        });
      bindings.set(this, { reads, items: [], nextCursor: null, ...(history?{history}:{}) });
      if(history)history.close();
      this.setData({ view: { kind: 'closed' } });
    },

    async openExports(): Promise<void> { await bindings.get(this)?.history?.list(); },
    async moreExports(): Promise<void> { await bindings.get(this)?.history?.list(true); },
    async selectExport(event:WechatMiniprogram.BaseEvent): Promise<void> {
      const {index,generation}=event.currentTarget.dataset;
      await bindings.get(this)?.history?.select(index,generation);
    },
    async openOriginal(): Promise<void> { await bindings.get(this)?.history?.open(); },
    closeExports(): void { bindings.get(this)?.history?.close(); },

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
        && result.receipt.scopeKind === item.scopeKind && result.receipt.submittedAt === item.submittedAt) {
        const detail = result.receipt;
        const view: ReceiptView = { kind: 'detail', receipt: label(item, index), claimedAt: detail.scopeReviewClaim?.claimedAt ?? null };
        if (detail.status !== 'PENDING') {
          view.progress = {
            label: progressLabels[detail.status], verifiedAt: detail.verifiedAt, onlineDueAt: detail.onlineDueAt,
            pending: detail.pendingCategories.map(category => categoryLabels[category]).join('、'),
          };
        }
        this.setData({ view });
      } else this.setData({ view: { kind: 'detail-unavailable' } });
    },

    backToReceipts(): void {
      const binding = bindings.get(this);
      if (!binding || !['detail', 'detail-loading', 'detail-unavailable'].includes(this.data.view.kind)) return;
      binding.owner?.cancel();
      this.showReceiptList(binding);
    },

    clear(): void {
      bindings.get(this)?.history?.clear();
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' } });
    },
  },
  lifetimes: {
    ready(): void { this.triggerEvent('receiptready'); },
    detached(): void { this.clear(); },
  },
  pageLifetimes: { hide(): void { this.clear(); } },
});
