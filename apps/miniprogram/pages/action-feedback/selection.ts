import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createKey } from './command-key';
import { readTargetSelection, sameTargets, saveTargetSelection } from './target-selection';
import type { SelectionIntent, TargetSelection } from './target-selection';

type View = TargetSelection | { kind: 'hidden' | 'ready' | 'loading' | 'retry' | 'changed' };
type Binding = {
  transport: Transport; context: AuthorisedReadContext; locator: CaseLocator; owner?: RequestOwner;
  busy?: boolean; intent?: SelectionIntent; submittedRevision?: number;
};
const bindings = new WeakMap<object, Binding>();

function checkedOptions(selected: string[]): Record<string, boolean> {
  return Object.fromEntries(selected.map(code => [code, true]));
}

Component({
  data: {
    goalArt: {
      SLEEP: 'goal-1', EXERCISE: 'goal-2', HOBBIES: 'goal-3', CHORES: 'goal-4',
      FAMILY_GATHERING: 'goal-5', OUTDOOR_ACTIVITY: 'goal-6', TIME_MANAGEMENT: 'goal-7',
      EMOTION_REGULATION_2: 'goal-8', FAMILY_RELATIONSHIP: 'icon-16', EMOTION_REGULATION_1: 'goal-8',
    },
    view: { kind: 'hidden' } as View, selected: [] as string[], checked: {} as Record<string, boolean>, message: '' },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },
    async openSelection(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy) return;
      if (binding.intent) {
        this.setData({ view: { kind: 'retry' } });
        return;
      }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, selected: [], checked: {}, message: '' });
      const view = await readTargetSelection(binding.transport, binding.context, binding.locator, owner.signal);
      const selected = view.kind === 'catalog' ? view.targets.filter(target => target.selected).map(target => target.code) : [];
      if (owner.active) this.setData({ view, selected, checked: checkedOptions(selected) });
    },
    selectTargets(event: WechatMiniprogram.CheckboxGroupChange): void {
      const view = this.data.view;
      if (view.kind !== 'catalog' || !view.editable) return;
      const choices = new Set(event.detail.value);
      const selected = view.targets.filter(target => choices.has(target.code)).map(target => target.code);
      this.setData({ selected, checked: checkedOptions(selected), message: '' });
    },
    async saveSelection(): Promise<void> {
      const binding = bindings.get(this);
      const { view, selected } = this.data;
      if (!binding || binding.busy || binding.intent || view.kind !== 'catalog' || !view.editable) return;
      if (selected.length < view.minimum || selected.length > view.maximum) {
        this.setData({ message: `请选择 ${view.minimum} 至 ${view.maximum} 个目标。` });
        return;
      }
      if (view.targets.some(target => target.mandatory && !selected.includes(target.code))) {
        this.setData({ message: '请选上所有必选目标。' });
        return;
      }
      if (view.selectionRevision > 0 && sameTargets(selected, view.targets.filter(target => target.selected).map(target => target.code))) {
        this.setData({ message: '目标选择没有变化。' });
        return;
      }
      binding.busy = true;
      const key = await createKey();
      binding.busy = false;
      if (bindings.get(this) !== binding) return;
      if (!key) {
        this.setData({ message: '当前设备无法安全保存目标。' });
        return;
      }
      binding.intent = { key, selected, caseVersion: binding.locator.version, targetPersonId: view.targetPersonId,
        nodeRevision: view.nodeRevision, selectionRevision: view.selectionRevision };
      await this.sendSelection();
    },
    async sendSelection(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy || !binding.intent) return;
      const { transport, context, locator, intent, submittedRevision } = binding;
      binding.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, selected: [], checked: {}, message: '' });
      const result = await saveTargetSelection(transport, context, locator, intent, owner.signal, submittedRevision);
      binding.busy = false;
      if (!owner.active) return;
      if (result.kind === 'uncertain') {
        if (result.submittedRevision !== undefined) binding.submittedRevision = result.submittedRevision;
        this.setData({ view: { kind: 'retry' } });
        return;
      }
      delete binding.intent;
      delete binding.submittedRevision;
      if (result.kind === 'verified' || result.kind === 'current') {
        this.setData({ view: result.view, selected: intent.selected, checked: checkedOptions(intent.selected), message: result.kind === 'verified' ? '已保存本次目标选择。' : '服务端当前的目标选择与这次所选一致。' });
        this.triggerEvent?.('saved');
      } else {
        this.setData({ view: { kind: result.kind === 'changed' ? 'changed' : 'unavailable' } });
      }
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, selected: [], checked: {}, message: '' });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
