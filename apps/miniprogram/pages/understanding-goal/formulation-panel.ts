import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator, PresentedUnderstanding } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import type { UnderstandingGoalContext } from './goal';
import { correctDisplayedField, respondToDisplayedFormulation, readPanelFormulation } from './formulation';
import type { FormulationView } from './formulation';

type Panel = FormulationView | { kind: 'hidden' | 'temporary' | 'loading' | 'submitting' };
type Binding = {
  transport: Transport; context: UnderstandingGoalContext; locator: CaseLocator;
  owner: RequestOwner; presented: PresentedUnderstanding | undefined;
  snapshot?: Awaited<ReturnType<typeof readPanelFormulation>>['snapshot'];
};
const bindings = new WeakMap<object, Binding>();

Component({
  data: { view: { kind: 'hidden' } as Panel, reviewing: '' as '' | 'confirm' | 'dispute' | 'correction', note: '', notice: '', deferred: false,
    original: '', selectedExplanation: -1, goalsReady: false },

  methods: {
    async load(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, presented?: PresentedUnderstanding): Promise<void> {
      this.clear();
      const owner = createRequestOwner();
      const binding: Binding = { transport, context, locator, owner, presented };
      bindings.set(this, binding);
      await this.readPanel(false);
    },

    async retryRead(): Promise<void> {
      await this.readPanel(true);
    },

    async readPanel(retry: boolean): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.view.kind !== (retry ? 'temporary' : 'hidden')) return;
      const { transport, context, locator, owner, presented } = binding;
      delete binding.snapshot;
      this.setData({ view: { kind: 'loading' }, notice: '' });
      const { snapshot, temporary } = await readPanelFormulation(transport, context, locator, owner.signal, presented, retry);
      if (!owner.active) return;
      binding.snapshot = snapshot;
      this.setData({ view: temporary ? { kind: 'temporary' } : snapshot.view, notice: snapshot.notice ?? '' });
    },

    reviewConfirmation(): void {
      const view = bindings.get(this)?.snapshot?.view;
      if (view?.kind === 'present' && view.canConfirm) this.setData({ reviewing: 'confirm', note: '', notice: '' });
    },

    reviewDispute(): void {
      const view = bindings.get(this)?.snapshot?.view;
      if (view?.kind === 'present' && view.canDispute) this.setData({ reviewing: 'dispute', note: '', notice: '' });
    },

    reviewCorrection(event: WechatMiniprogram.CustomEvent): void {
      const selected = event.currentTarget.dataset.index;
      const correction = bindings.get(this)?.snapshot?.correction;
      if (typeof selected !== 'number' || !Number.isInteger(selected) || !correction) return;
      const original = correction.items[selected]?.text;
      if (original !== undefined) {
        this.setData({ reviewing: 'correction', original, selectedExplanation: selected, note: original, notice: '' });
      }
    },

    updateNote(event: WechatMiniprogram.CustomEvent): void {
      const note: unknown = event.detail?.value;
      if ((this.data.reviewing === 'dispute' || this.data.reviewing === 'correction') && typeof note === 'string') this.setData({ note });
    },

    deferConfirmation(): void {
      if (this.data.view.kind !== 'present' || !this.data.view.canConfirm) return;
      this.cancelResponse();
      this.setData({ deferred: true, notice: '' });
    },

    resumeConfirmation(): void {
      this.setData({ deferred: false });
    },

    cancelResponse(): void {
      this.setData({ reviewing: '', original: '', selectedExplanation: -1, note: '' });
    },

    async submitDispute(): Promise<void> {
      await this.submitResponse('dispute');
    },

    async submitConfirmation(): Promise<void> {
      await this.submitResponse('confirm');
    },

    async submitCorrection(): Promise<void> {
      await this.submitResponse('correction');
    },

    async submitResponse(decision: 'confirm' | 'dispute' | 'correction'): Promise<void> {
      const binding = bindings.get(this);
      const snapshot = binding?.snapshot;
      if (!binding || !snapshot || this.data.reviewing !== decision) return;
      if (decision === 'correction' ? !snapshot.correction : !snapshot.basis) return;
      const { transport, context, locator, owner } = binding;
      const { note, original, selectedExplanation } = this.data;
      if (decision === 'correction' && (!note.trim() || note.trim() === original.trim())) return;
      delete binding.snapshot;
      this.setData({ view: { kind: 'submitting' }, reviewing: '', note: '', original: '', selectedExplanation: -1,
        notice: '', goalsReady: false });
      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        binding.snapshot = snapshot;
        this.setData({ view: snapshot.view, reviewing: decision, note, original, selectedExplanation,
          notice: '暂时无法提交，请重试。' });
        return;
      }
      const result = decision === 'correction' && snapshot.correction
        ? await correctDisplayedField(transport, context, locator, snapshot.correction, selectedExplanation, note, key, owner.signal)
        : decision !== 'correction' && snapshot.basis
          ? await respondToDisplayedFormulation(decision, transport, context, locator, snapshot.basis,
            decision === 'dispute' ? note : '', key, owner.signal)
          : undefined;
      if (!result) return;
      if (!owner.active) return;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice, goalsReady: result.goalsReady === true });
    },

    openGoal(): void {
      if (this.data.goalsReady) this.triggerEvent('opengoal');
    },

    clear(): void {
      bindings.get(this)?.owner.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, reviewing: '', deferred: false, note: '', original: '', selectedExplanation: -1, notice: '', goalsReady: false });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
