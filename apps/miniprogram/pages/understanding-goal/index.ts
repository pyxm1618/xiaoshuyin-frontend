import type { Transport } from '../../transport/index';
import type { RequestOwner } from '../../transport/lifecycle';
import { createRequestOwner } from '../../transport/lifecycle';
import type { CaseLocator, PresentedUnderstanding } from '../family-entry/journey';
import type { DraftFields, GoalView, UnderstandingGoalContext } from './goal';
import { confirmDisplayedGoal, readUnderstandingGoal, saveRevisedGoal } from './goal';

type Panel = { kind: 'hidden' | 'ready' | 'loading' | 'submitting' | 'formulation-only' } | GoalView;
type FormulationPanel = {
  load(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, presented?: PresentedUnderstanding): Promise<void>;
  clear(): void;
};
type Snapshot = Awaited<ReturnType<typeof readUnderstandingGoal>>;
type Binding = {
  transport: Transport;
  context: UnderstandingGoalContext;
  locator: CaseLocator;
  owner?: RequestOwner;
  snapshot?: Snapshot;
  reviewing?: boolean;
  submitting?: boolean;
};
const bindings = new WeakMap<object, Binding>();

const draftFields = [
  { key: 'targetDescription', label: '你希望看到什么具体变化？' },
  { key: 'observationMethod', label: '你准备怎么观察这项变化？' },
  { key: 'observationWindow', label: '你准备观察多久？' },
  { key: 'parentActions', label: '你自己愿意做哪些事？' },
  { key: 'protectiveConditions', label: '有哪些需要保留的保护条件？' },
  { key: 'reviewPoint', label: '你准备什么时候回顾？' },
] as const;
type DraftInput = { key: keyof DraftFields; label: string; value: string; locked: boolean };
type DraftPanel = { stage: 'editing' | 'considering' | 'deferred'; revision: boolean; fields: DraftInput[] };

function collectDraft(fields: DraftInput[]): DraftFields | undefined {
  if (fields.some(field => !field.value.trim())) return undefined;
  const read = (key: keyof DraftFields) => {
    const field = fields.find(entry => entry.key === key);
    return field?.locked ? field.value : field?.value.trim() ?? '';
  };
  const lines = (key: keyof DraftFields) => read(key).split('\n').map(line => line.trim()).filter(Boolean);
  return { targetDescription: read('targetDescription'), observationMethod: read('observationMethod'),
    observationWindow: read('observationWindow'), reviewPoint: read('reviewPoint'),
    protectiveConditions: lines('protectiveConditions'), parentActions: lines('parentActions') };
}

function createConfirmationKey(): Promise<string | undefined> {
  if (typeof wx.getRandomValues !== 'function') return Promise.resolve(undefined);
  return new Promise(resolve => {
    wx.getRandomValues({
      length: 16,
      success({ randomValues }) {
        resolve(Array.from(new Uint8Array(randomValues), byte => byte.toString(16).padStart(2, '0')).join(''));
      },
      fail() { resolve(undefined); },
    });
  });
}

Component({
  data: { view: { kind: 'hidden' } as Panel, reviewing: false, notice: '', draft: null as DraftPanel | null },
  methods: {
    configure(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },
    async loadPresentedUnderstanding(presented: PresentedUnderstanding): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      await new Promise<void>(rendered => this.setData({ view: { kind: 'formulation-only' } }, rendered));
      if (bindings.get(this) !== binding) return;
      await this.formulationPanel()?.load(binding.transport, binding.context, binding.locator, presented);
    },
    async loadGoal(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      void this.formulationPanel()?.load(binding.transport, binding.context, binding.locator);
      await this.loadGoalOnly();
    },
    async loadGoalOnly(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.snapshot;
      binding.reviewing = false;
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', draft: null });
      const snapshot = await readUnderstandingGoal(binding.transport, binding.context, binding.locator, owner.signal, true);
      if (!owner.active) return;
      binding.snapshot = snapshot;
      this.setData({ view: snapshot.view });
    },
    openDraft(): void {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      if (!offer || binding?.submitting) return;
      const pending = this.data.draft;
      const revision = offer.kind === 'revision';
      const fields = draftFields.map(({ key, label }, index) => {
        const item = offer.kind === 'revision' ? offer.source[key] : '';
        return { key, label, value: Array.isArray(item) ? item.join('\n') : item, locked: revision && index < 3 };
      });
      if (binding) binding.reviewing = false;
      this.setData({ draft: pending ? { ...pending, stage: 'editing' } : { stage: 'editing', revision, fields },
        reviewing: false, notice: '' });
    },
    updateDraft(event: WechatMiniprogram.CustomEvent): void {
      const { draft } = this.data;
      const value: unknown = event.detail?.value;
      const index: unknown = event.currentTarget.dataset.index;
      if (draft?.stage !== 'editing' || typeof value !== 'string' || typeof index !== 'number'
        || !draft.fields[index] || draft.fields[index].locked) return;
      this.setData({ draft: { ...draft, fields: draft.fields.map((field, position) => position === index ? { ...field, value } : field) },
        notice: '' });
    },
    considerDraft(): void {
      const { draft } = this.data;
      if (draft?.stage !== 'editing') return;
      if (!collectDraft(draft.fields)) {
        this.setData({ notice: '请先填写目标草案中的每一项。' });
        return;
      }
      this.setData({ draft: { ...draft, stage: 'considering' }, notice: '' });
    },
    deferDraft(): void {
      const { draft } = this.data;
      if (draft) this.setData({ draft: { ...draft, stage: 'deferred' }, notice: '' });
    },
    discardDraft(): void { this.setData({ draft: null, notice: '' }); },
    async saveDraftRevision(): Promise<void> {
      const binding = bindings.get(this);
      const previous = binding?.snapshot;
      const { draft } = this.data;
      const basis = previous?.draft;
      if (!binding || binding.submitting || !previous || basis?.kind !== 'revision' || draft?.stage !== 'considering') return;
      const fields = collectDraft(draft.fields);
      if (!fields) return;

      binding.submitting = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'submitting' }, notice: '', draft: null });
      const key = await createConfirmationKey();
      if (!owner.active) return;
      if (!key) {
        binding.submitting = false;
        this.setData({ view: previous.view, draft, notice: '暂时无法保存，请重试。' });
        return;
      }
      const result = await saveRevisedGoal(binding.transport, binding.context, binding.locator, basis, fields, key, owner.signal);
      if (!owner.active) return;
      binding.submitting = false;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice });
    },
    reviewConfirmation(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || !binding.snapshot?.confirmation) return;
      binding.reviewing = true;
      this.setData({ reviewing: true, notice: '' });
    },
    deferConfirmation(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.reviewing = false;
      this.setData({ reviewing: false });
    },
    async submitConfirmation(): Promise<void> {
      const binding = bindings.get(this);
      const snapshot = binding?.snapshot;
      if (!binding || !snapshot?.confirmation || !binding.reviewing || binding.submitting) return;
      binding.submitting = true;
      binding.reviewing = false;
      delete binding.snapshot;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'submitting' }, reviewing: false, notice: '' });

      const key = await createConfirmationKey();
      if (!owner.active) return;
      const result = key
        ? await confirmDisplayedGoal(binding.transport, binding.context, binding.locator, snapshot.confirmation, key, owner.signal)
        : { ...snapshot, notice: '暂时无法提交确认，请稍后再试。' };
      if (!owner.active) return;
      binding.submitting = false;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice });
    },
    formulationPanel(): FormulationPanel | undefined {
      const component: unknown = this.selectComponent?.('#formulation-panel');
      return component && typeof component === 'object' && 'load' in component && 'clear' in component
        && typeof component.load === 'function' && typeof component.clear === 'function'
        ? component as FormulationPanel : undefined;
    },
    clear(): void {
      this.formulationPanel()?.clear();
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, reviewing: false, notice: '', draft: null });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
