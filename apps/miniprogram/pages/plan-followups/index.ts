import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { Transport } from '../../transport/index';
import type { bindCaregiverPlanReceipt } from '../action-feedback/draft-receipt';
import type { DraftReceipt } from '../action-feedback/planning';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { readPlanFollowups } from './reader';
import type { FollowupView } from './reader';

type ReceiptSlot = ReturnType<typeof bindCaregiverPlanReceipt>;
type Binding = {
  transport: Transport;
  context: AuthorisedReadContext;
  locator: CaseLocator;
  slot: ReceiptSlot;
  receipt: DraftReceipt;
  owner?: RequestOwner;
};
type View = FollowupView | { kind: 'hidden' | 'ready' | 'loading' };
const bindings = new WeakMap<object, Binding>();

Component({
  data: { view: { kind: 'hidden' } as View },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, slot: ReceiptSlot): void {
      this.clear();
      const receipt = slot.receipt;
      if (!slot.current || !receipt) return;
      bindings.set(this, { transport, context, locator, slot, receipt });
      this.setData({ view: { kind: 'ready' } });
    },
    async openFollowups(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.owner) return;
      const { transport, context, locator, receipt, slot } = binding;
      const receiptIsCurrent = () => slot.current && slot.receipt === receipt;
      if (!receiptIsCurrent()) {
        this.setData({ view: { kind: 'denied' } });
        return;
      }
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' } });
      const view = await readPlanFollowups(transport, context, locator, receipt, owner.signal, receiptIsCurrent);
      if (!owner.active) return;
      delete binding.owner;
      this.setData({ view: receiptIsCurrent() ? view : { kind: 'denied' } });
    },
    openDuePlan(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      const view = this.data.view;
      const id = event.currentTarget.dataset.id;
      if (!binding || !binding.slot.current || binding.slot.receipt !== binding.receipt || view.kind !== 'records'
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
