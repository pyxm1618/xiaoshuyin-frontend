import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator } from '../family-entry/journey';
import { readReviewHistory } from './reader';
import type { FamilyReviewContext, ReviewHistory, ReviewPath } from './reader';

type View = { kind: 'hidden' | 'ready' | 'loading' } | ReviewHistory;
type Binding = { transport: Transport; context: FamilyReviewContext; locator: CaseLocator; owner?: RequestOwner };

const bindings = new WeakMap<object, Binding>();

Component({
  properties: { canReturnToContract: Boolean },
  data: { path: '' as ReviewPath | '', view: { kind: 'hidden' } as View },

  methods: {
    configure(transport: Transport, context: FamilyReviewContext, locator: CaseLocator): void {
      this.clear();
      if (context.readOnly && context.familyReviewRead !== true) return;
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },

    async loadHistory(path: ReviewPath): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ path, view: { kind: 'loading' } });
      const view = await readReviewHistory(binding.transport, binding.context, binding.locator, path, owner.signal);
      if (owner.active) this.setData({ view });
    },

    selectPath(event: WechatMiniprogram.BaseEvent): void {
      const path: unknown = event.currentTarget.dataset.path;
      if (path === 'A5001' || path === 'A5002') void this.loadHistory(path);
    },

    returnToSubject(event: WechatMiniprogram.BaseEvent): void {
      const { path, view } = this.data;
      const binding = bindings.get(this);
      if (!binding || !path || view.kind === 'safety' || view.kind === 'loading' || view.kind === 'stale') return;
      if (path === 'A5001') {
        const id: unknown = event.currentTarget.dataset.id;
        const target = (view.kind === 'history' || view.kind === 'unreachable') ? view.targets?.find(item => item.id === id) : undefined;
        this.triggerEvent('returntoreviewsubject', target ? { path, target } : { path });
      } else {
        const contract = (view.kind === 'history' || view.kind === 'unreachable') ? view.contract : undefined;
        this.triggerEvent('returntoreviewsubject', contract ? { path, contract } : { path });
      }
      this.returnToReviewChoices();
    },

    returnToReviewChoices(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      this.setData({ path: '', view: { kind: 'ready' } });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ path: '', view: { kind: 'hidden' } });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
