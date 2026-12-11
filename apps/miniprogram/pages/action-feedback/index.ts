import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import type { AllianceReviewTarget } from '../family-review/reader';
import { readAllianceActions } from './reader';
import type { AllianceActions } from './reader';

type View = { kind: 'hidden' | 'ready' | 'loading' } | AllianceActions;
type Binding = { transport: Transport; context: AuthorisedReadContext; locator: CaseLocator; owner?: RequestOwner };
interface SelectionComponent {
  configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void;
  clear(): void;
  openTarget?(code: unknown, stage: unknown, exact?: AllianceReviewTarget): void;
  configureIfUnbound?(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void;
}
const bindings = new WeakMap<object, Binding>();

Component({
  data: { view: { kind: 'hidden' } as View },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator });
      const binding = bindings.get(this);
      this.setData({ view: { kind: 'ready' } }, () => {
        if (bindings.get(this) !== binding) return;
        this.allianceComponent('#alliance-selection')?.configure(transport, context, locator);
        this.allianceComponent('#alliance-preparation')?.configure(transport, context, locator);
        this.allianceComponent('#alliance-target')?.configure(transport, context, locator);
      });
    },
    async loadActions(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' } });
      const view = await readAllianceActions(binding.transport, binding.context, binding.locator, owner.signal);
      if (!owner.active) return;
      if (view.kind !== 'available') this.allianceComponent('#alliance-target')?.clear();
      else this.allianceComponent('#alliance-target')?.configureIfUnbound?.(binding.transport, binding.context, binding.locator);
      this.setData({ view });
    },
    selectionSaved(): void {
      const binding = bindings.get(this);
      if (binding) this.allianceComponent('#alliance-target')?.configure(binding.transport, binding.context, binding.locator);
      this.refreshVisibleActions();
    },
    refreshVisibleActions(): void {
      if (this.data.view.kind === 'available') void this.loadActions();
    },
    async openReviewTarget(target?: AllianceReviewTarget): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      await this.loadActions();
      const view = this.data.view;
      if (bindings.get(this) !== binding || !target || view.kind !== 'available') return;
      if (view.actions.some(action => action.key === target.id && action.code === target.code
        && action.revision === target.revision && action.selectionRevision === target.selectionRevision)) {
        this.allianceComponent('#alliance-target')?.openTarget?.(target.code, 'feedback', target);
      }
    },
    openTarget(event: WechatMiniprogram.BaseEvent): void {
      this.allianceComponent('#alliance-target')?.openTarget?.(event.currentTarget.dataset.code, event.currentTarget.dataset.stage);
    },
    allianceComponent(id: '#alliance-selection' | '#alliance-preparation' | '#alliance-target'): SelectionComponent | undefined {
      const component: unknown = this.selectComponent?.(id);
      if (component && typeof component === 'object' && 'configure' in component && 'clear' in component
        && typeof component.configure === 'function' && typeof component.clear === 'function') {
        return component as SelectionComponent;
      }
      return undefined;
    },
    clear(): void {
      this.allianceComponent('#alliance-selection')?.clear();
      this.allianceComponent('#alliance-preparation')?.clear();
      this.allianceComponent('#alliance-target')?.clear();
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' } });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
