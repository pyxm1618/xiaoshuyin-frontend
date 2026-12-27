import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import type { AllianceReviewTarget } from '../family-review/reader';
import { readAllianceActions } from './reader';
import type { AllianceActions } from './reader';

type Panel = 'preparation' | 'selection' | 'actions' | 'target' | 'menu';
type View = ({ kind: 'hidden' | 'ready' | 'loading' } | AllianceActions) & { panel?: Panel };
type Binding = { transport: Transport; context: AuthorisedReadContext; locator: CaseLocator; owner?: RequestOwner };
interface SelectionComponent {
  configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void;
  clear(): void;
  dismissHint?(): void;
  data?: { view: { kind: string; node?: string }; assessing?: boolean };
  openPreparation?(event: WechatMiniprogram.BaseEvent): Promise<void>;
  openSelection?(): Promise<void>;
  openTarget?(code: unknown, stage: unknown, exact?: AllianceReviewTarget): void;
  configureIfUnbound?(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void;
}
const bindings = new WeakMap<object, Binding>();

Component({
  data: { view: { kind: 'hidden' } as View },
  observers: {
    'view.panel'(panel?: Panel) {
      this.triggerEvent('alliancepanel', { panel: panel ?? 'menu' });
    },
  },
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
    showPanel(panel: Panel): void {
      if (!bindings.has(this)) return;
      if (this.data.view.panel === 'preparation' && panel !== 'preparation') {
        this.allianceComponent('#alliance-preparation')?.dismissHint?.();
      }
      this.setData({ view: { ...this.data.view, panel } }, () => {
        if (this.data.view.panel === panel && typeof wx !== 'undefined') {
          wx.pageScrollTo?.({ scrollTop: 0, duration: 0 });
        }
      });
    },
    returnToAlliance(): void {
      this.showPanel(this.data.view.panel === 'target' ? 'actions' : 'menu');
    },
    openPreparation(event: WechatMiniprogram.BaseEvent): void {
      const child = this.allianceComponent('#alliance-preparation');
      if (!child) return;
      this.showPanel('preparation');
      // Returning to an unfinished self-assessment keeps the answers in this component.
      if (child.data?.assessing && child.data.view.kind === 'step'
        && child.data.view.node === event.currentTarget.dataset.node) return;
      void child.openPreparation?.(event);
    },
    openSelection(): void {
      const child = this.allianceComponent('#alliance-selection');
      if (!child) return;
      this.showPanel('selection');
      // The explicit refresh inside the catalog still reads the latest selection.
      if (child.data?.view.kind !== 'catalog') void child.openSelection?.();
    },
    async loadActions(event?: WechatMiniprogram.BaseEvent): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      if (event) this.showPanel('actions');
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading', panel: this.data.view.panel ?? 'menu' } });
      const view = await readAllianceActions(binding.transport, binding.context, binding.locator, owner.signal);
      if (!owner.active) return;
      if (view.kind !== 'available') this.allianceComponent('#alliance-target')?.clear();
      else this.allianceComponent('#alliance-target')?.configureIfUnbound?.(binding.transport, binding.context, binding.locator);
      const panel = this.data.view.panel ?? 'menu';
      this.setData({ view: { ...view, panel: view.kind !== 'available' && panel === 'target' ? 'actions' : panel } });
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
      this.showPanel('actions');
      await this.loadActions();
      const view = this.data.view;
      if (bindings.get(this) !== binding || !target || view.kind !== 'available' || view.panel !== 'actions') return;
      if (view.actions.some(action => action.key === target.id && action.code === target.code
        && action.revision === target.revision && action.selectionRevision === target.selectionRevision)) {
        this.presentTarget(target.code, 'feedback', target);
      }
    },
    openTarget(event: WechatMiniprogram.BaseEvent): void {
      this.presentTarget(event.currentTarget.dataset.code, event.currentTarget.dataset.stage);
    },
    presentTarget(code: unknown, stage: unknown, exact?: AllianceReviewTarget): void {
      const target = this.allianceComponent('#alliance-target');
      if (!target?.openTarget) return;
      this.showPanel('target');
      target.openTarget(code, stage, exact);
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
