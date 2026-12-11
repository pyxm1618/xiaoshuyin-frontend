import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { Transport } from '../../transport/index';
import type { bindCaregiverPlanReceipt } from '../action-feedback/draft-receipt';
import type { DraftReceipt } from '../action-feedback/planning';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { readCurrentConfirmedReturn, readPlanFollowups } from './reader';
import type { FollowupView } from './reader';

type ReceiptSlot = ReturnType<typeof bindCaregiverPlanReceipt>;
type Binding = {
  transport: Transport;
  context: AuthorisedReadContext;
  locator: CaseLocator;
  exact?: { slot: ReceiptSlot; receipt: DraftReceipt };
  owner?: RequestOwner;
};
type View = FollowupView | { kind: 'hidden' | 'ready' | 'loading' };
const bindings = new WeakMap<object, Binding>();

Component({
  data: { caseOnly: false, view: { kind: 'hidden' } as View },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, slot?: ReceiptSlot): void {
      this.clear();
      const receipt = slot?.receipt;
      if (slot && (!slot.current || !receipt)) return;
      const exact = slot && receipt ? { slot, receipt } : undefined;
      bindings.set(this, { transport, context, locator, ...(exact ? { exact } : {}) });
      this.setData({ caseOnly: !exact, view: { kind: 'ready' } });
    },
    async openFollowups(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.owner) return;
      const { transport, context, locator, exact } = binding;
      const receiptIsCurrent = () => !exact || (exact.slot.current && exact.slot.receipt === exact.receipt);
      if (!receiptIsCurrent()) {
        this.setData({ view: { kind: 'denied' } });
        return;
      }
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' } });
      const view = exact
        ? await readPlanFollowups(transport, context, locator, exact.receipt, owner.signal, receiptIsCurrent)
        : await readCurrentConfirmedReturn(transport, context, locator, owner.signal);
      if (!owner.active) return;
      delete binding.owner;
      this.setData({ view: receiptIsCurrent() ? view : { kind: 'denied' } });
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
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' } });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
