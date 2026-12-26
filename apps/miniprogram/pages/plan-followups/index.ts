import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { Transport } from '../../transport/index';
import type { bindCaregiverPlanReceipt } from '../action-feedback/draft-receipt';
import type { DraftReceipt } from '../action-feedback/planning';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { readCurrentReturn, readPlanFollowups } from './reader';
import type { ConfirmedReturnReviewTarget, FollowupView } from './reader';

import { createReturnExport } from './return-export';
import type { ExportView } from './return-export';

type ReceiptSlot = ReturnType<typeof bindCaregiverPlanReceipt>;
type Binding = {
  transport: Transport;
  context: AuthorisedReadContext;
  locator: CaseLocator;
  exact?: { slot: ReceiptSlot; receipt: DraftReceipt };
  onExpired?: () => void;
  owner?: RequestOwner;
  exporting?: ReturnType<typeof createReturnExport>;
  reviewTarget?: ConfirmedReturnReviewTarget;
};
type View = FollowupView | { kind: 'hidden' | 'ready' | 'loading' };
const bindings = new WeakMap<object, Binding>();

Component({
  data: {
    exportView: null as ExportView | null, mayExport: false, caseOnly: false, mayReturnToReview: false,
    view: { kind: 'hidden' } as View,
    visitStamp: null as { date: string; clock: string } | null,
  },
  observers: {
    view(view: View) {
      // Split the already localized label for typography. Never reinterpret the time zone.
      const stamp = (view.kind === 'current-return' || view.kind === 'resumed-return') && /^(.+?)\s+(\d{2}:\d{2})$/.exec(view.time);
      this.setData({ visitStamp: stamp && stamp[1] && stamp[2] ? { date: stamp[1], clock: stamp[2] } : null });
    },
  },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, slot?: ReceiptSlot, onExpired?: () => void): void {
      this.clear();
      const receipt = slot?.receipt;
      if (slot && (!slot.current || !receipt)) return;
      const exact = slot && receipt ? { slot, receipt } : undefined;
      bindings.set(this, { transport, context, locator, ...(exact ? { exact } : {}), ...(onExpired ? { onExpired } : {}) });
      this.setData({ caseOnly: !exact, view: { kind: 'ready' } });
    },
    async openFollowups(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.owner || binding.exporting) return;
      const { transport, context, locator, exact } = binding;
      const receiptIsCurrent = () => !exact || (exact.slot.current && exact.slot.receipt === exact.receipt);
      if (!receiptIsCurrent()) {
        this.setData({ view: { kind: 'denied' } });
        return;
      }
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.reviewTarget;
      this.setData({ view: { kind: 'loading' }, mayReturnToReview: false, mayExport: false });
      const view = exact
        ? await readPlanFollowups(transport, context, locator, exact.receipt, owner.signal, receiptIsCurrent)
        : await readCurrentReturn(transport, context, locator, owner.signal, target => {
          if (owner.active) binding.reviewTarget = target;
        }, () => { if (owner.active && bindings.get(this) === binding) binding.onExpired?.(); });
      if (!owner.active) return;
      delete binding.owner;
      this.setData({ view: receiptIsCurrent() ? view : { kind: 'denied' }, mayReturnToReview: !!binding.reviewTarget,
        mayExport: !exact && !context.readOnly && view.kind === 'current-return' });
    },
    async chooseExport(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.exact || binding.owner || binding.exporting || binding.context.readOnly
        || this.data.view.kind !== 'current-return' || !this.data.mayExport) return;
      binding.exporting = createReturnExport(binding.transport, binding.context, binding.locator,
        exportView => this.setData({ exportView }), kind => {
          this.clear();
          this.setData({ view: { kind } });
        });
      await binding.exporting.choose();
    },
    async confirmExport(): Promise<void> {
      await bindings.get(this)?.exporting?.confirm();
    },
    async downloadExport(): Promise<void> {
      await bindings.get(this)?.exporting?.download();
    },
    async openExportFile(): Promise<void> {
      await bindings.get(this)?.exporting?.openFile();
    },
    closeExport(): void {
      const binding = bindings.get(this);
      if (!binding?.exporting || this.data.exportView?.kind === 'submitting') return;
      binding.exporting.clear();
      delete binding.exporting;
      this.setData({ exportView: null });
    },
    openScheduledReview(): void {
      const binding = bindings.get(this);
      if (!binding?.reviewTarget || binding.exporting || binding.context.readOnly || binding.owner || !this.data.mayReturnToReview) return;
      this.triggerEvent('opendueplan', { reviewTarget: binding.reviewTarget });
    },
    openDuePlan(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      const view = this.data.view;
      const id = event.currentTarget.dataset.id;
      const exact = binding?.exact;
      if (!exact || !exact.slot.current || exact.slot.receipt !== exact.receipt || view.kind !== 'records'
        || !view.items.some(item => item.id === id && item.status === 'SCHEDULED' && item.due)) return;
      this.triggerEvent('opendueplan');
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.get(this)?.exporting?.clear();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, mayReturnToReview: false, mayExport: false, exportView: null });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
