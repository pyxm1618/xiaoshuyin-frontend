import type { Transport } from '../../transport/index';
import type { RequestOwner } from '../../transport/lifecycle';
import { createRequestOwner } from '../../transport/lifecycle';
import type { CaseLocator, PresentedUnderstanding } from '../family-entry/journey';
import { createOwnMessageDeletion } from '../parent-data-rights/own-message-deletion';
import type { OwnMessageDeletionView } from '../parent-data-rights/own-message-deletion';
import type { DraftFields, GoalView, UnderstandingGoalContext } from './goal';
import { confirmDisplayedGoal, readUnderstandingGoal, saveRevisedGoal } from './goal';
import { findGoalBaseline, firstDraftFieldsValid, recordGoalBaseline, saveFirstGoal } from './first-goal';
import type { BaselineReceipt, BaselineSubmission, FirstSaveSubmission, RecoveredBaseline } from './first-goal';

type Panel = { kind: 'hidden' | 'ready' | 'loading' | 'submitting' | 'formulation-only' | 'session-unavailable' } | GoalView;
type FormulationPanel = {
  load(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, presented?: PresentedUnderstanding): Promise<void>;
  clear(): void;
};
type Snapshot = Awaited<ReturnType<typeof readUnderstandingGoal>>;
type Binding = {
  transport: Transport;
  context: UnderstandingGoalContext;
  locator: CaseLocator;
  confirmedReturn?: CaseLocator;
  openedFromUnderstanding?: boolean;
  owner?: RequestOwner;
  snapshot?: Snapshot;
  reviewing?: boolean;
  submitting?: boolean;
  baseline?: BaselineReceipt;
  recoveredCandidate?: RecoveredBaseline;
  lookupOwner?: RequestOwner;
  coldFirstSave?: { owner: RequestOwner; dispatched: boolean };
  pendingBaseline?: BaselineSubmission;
  pendingFirstSave?: FirstSaveSubmission;
  baselineDeletion: ReturnType<typeof createOwnMessageDeletion>;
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
type BaselineView = { content: string; status: 'editing' | 'recording' | 'recorded' | 'unknown' | 'unverified'; recordedAt?: string; recovered?: true; recovery?: RecoveryView; deletion?: OwnMessageDeletionView };
const emptyBaseline: BaselineView = { content: '', status: 'editing' };
type RecoveryView = { kind: 'checking' | 'unavailable' | 'failed' }
  | { kind: 'available'; content: string; recordedAt: string; formulationVersion: number };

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
  data: { view: { kind: 'hidden' } as Panel, reviewing: false, notice: '', draft: null as DraftPanel | null,
    baseline: emptyBaseline, firstSavePending: false, working: false },
  methods: {
    configure(transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator): void {
      this.clear();
      const binding: Binding = {
        transport, context, locator,
        baselineDeletion: createOwnMessageDeletion(transport, context, deletion => {
          if (bindings.get(this) !== binding) return;
          const { deletion: previous, ...baseline } = this.data.baseline;
          if (deletion || previous) this.setData({ baseline: deletion ? { ...baseline, deletion } : baseline });
        }, createConfirmationKey, () => {
          if (bindings.get(this) !== binding) return;
          this.clear();
          this.setData({ view: { kind: 'session-unavailable' } });
        }),
      };
      bindings.set(this, binding);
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
      binding.openedFromUnderstanding = false;
      await this.refreshGoal();
    },
    async loadGoalOnly(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.openedFromUnderstanding) return;
      binding.openedFromUnderstanding = true;
      await this.refreshGoal();
    },
    async refreshGoal(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.snapshot;
      binding.reviewing = false;
      delete binding.baseline;
      delete binding.recoveredCandidate;
      delete binding.pendingBaseline;
      delete binding.pendingFirstSave;
      binding.baselineDeletion.clear();
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', draft: null,
        baseline: emptyBaseline, firstSavePending: false });
      const snapshot = await readUnderstandingGoal(binding.transport, binding.context, binding.locator, owner.signal, true);
      if (!owner.active) return;
      binding.snapshot = snapshot;
      this.setData({ view: snapshot.view });
    },
    openDraft(): void {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      if (!offer || binding?.submitting || binding?.pendingFirstSave) return;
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
      if (bindings.get(this)?.submitting || draft?.stage !== 'editing' || typeof value !== 'string' || typeof index !== 'number'
        || !draft.fields[index] || draft.fields[index].locked) return;
      this.setData({ draft: { ...draft, fields: draft.fields.map((field, position) => position === index ? { ...field, value } : field) },
        notice: '' });
    },
    considerDraft(): void {
      const { draft } = this.data;
      if (bindings.get(this)?.submitting || draft?.stage !== 'editing') return;
      const fields = collectDraft(draft.fields);
      if (!fields) {
        this.setData({ notice: '请先填写目标草案中的每一项。' });
        return;
      }
      if (!draft.revision && !firstDraftFieldsValid(fields)) {
        this.setData({ notice: '请缩短过长的填写项。希望的变化及观察方式各最多 4000 字符，其他各项最多 2000 字符。' });
        return;
      }
      this.setData({ draft: { ...draft, stage: 'considering' }, notice: '' });
    },
    deferDraft(): void {
      const { draft } = this.data;
      const binding = bindings.get(this);
      if (draft && !binding?.submitting && !binding?.pendingFirstSave) {
        this.dismissRecoveredBaseline();
        this.setData({ draft: { ...draft, stage: 'deferred' }, notice: '' });
      }
    },
    discardDraft(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.pendingBaseline || binding.pendingFirstSave) return;
      const recorded = binding.baseline?.origin === 'recorded';
      delete binding.baseline;
      delete binding.recoveredCandidate;
      binding.baselineDeletion.clear();
      this.setData({ draft: null, baseline: emptyBaseline,
        notice: recorded ? '目标草稿已放弃。你先前描述的情况已记录在原问题下。' : '' });
    },
    async lookupRecordedBaseline(): Promise<void> {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      if (!binding || binding.context.readOnly || binding.submitting || binding.baseline || binding.pendingBaseline
        || binding.pendingFirstSave || offer?.kind !== 'new' || !offer.saveOffered
        || !this.data.draft || this.data.draft.stage === 'deferred') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      binding.lookupOwner = owner;
      binding.submitting = true;
      delete binding.recoveredCandidate;
      this.setData({ baseline: { ...this.data.baseline, recovery: { kind: 'checking' } }, notice: '', working: true });
      const result = await findGoalBaseline(binding.transport, binding.context, binding.locator, offer, owner.signal);
      if (!owner.active || bindings.get(this) !== binding || binding.lookupOwner !== owner) return;
      delete binding.lookupOwner;
      binding.submitting = false;
      if (result.kind === 'session' || result.kind === 'denied') {
        this.clear();
        this.setData({ view: { kind: result.kind === 'session' ? 'session-unavailable' : 'unavailable' } });
        return;
      }
      if (result.kind === 'available') {
        binding.recoveredCandidate = result.source;
        this.setData({ working: false, baseline: { ...this.data.baseline, recovery: { kind: 'available', content: result.source.content,
          recordedAt: result.source.recordedAt, formulationVersion: result.source.basis.formulationVersion } } });
        return;
      }
      this.setData({ working: false, baseline: { ...this.data.baseline, recovery: { kind: result.kind } } });
    },
    adoptRecordedBaseline(): void {
      const binding = bindings.get(this);
      const source = binding?.recoveredCandidate;
      const draft = this.data.draft;
      if (!binding || !source || binding.submitting || binding.baseline || binding.pendingBaseline || binding.pendingFirstSave
        || !binding.owner?.active || this.data.baseline.recovery?.kind !== 'available' || !draft || draft.stage === 'deferred'
        || binding.context.readOnly || binding.snapshot?.draft !== source.basis) return;
      delete binding.recoveredCandidate;
      binding.baseline = source;
      binding.baselineDeletion.clear();
      this.setData({ baseline: { content: source.content, status: 'recorded',
        recordedAt: source.recordedAt, recovered: true },
        notice: '已选择原记录作为目标起点，目标还没有保存。' });
    },
    dismissRecoveredBaseline(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting || binding.pendingFirstSave) return;
      delete binding.recoveredCandidate;
      if (binding.baseline?.origin === 'recovered') {
        delete binding.baseline;
        this.setData({ baseline: emptyBaseline, notice: '' });
      }
      const { recovery, ...baseline } = this.data.baseline;
      if (recovery) this.setData({ baseline });
    },
    // The family host hides this chapter rather than detaching the component.
    // Leave only the new cold recovery state; never reset an unrelated warm
    // record, draft, or a command that may already have reached the server.
    leaveGoalChapter(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      const lookup = binding.lookupOwner;
      const cold = binding.baseline?.origin === 'recovered';
      const pending = binding.pendingFirstSave?.baseline.origin === 'recovered' ? binding.pendingFirstSave : undefined;
      const activeSave = binding.coldFirstSave;
      const { recovery, ...localBaseline } = this.data.baseline;
      if (!lookup && !binding.recoveredCandidate && !cold && !pending && !activeSave && !recovery) return;

      let cancelled = false;
      if (lookup) {
        lookup.cancel();
        delete binding.lookupOwner;
        if (binding.owner === lookup) {
          delete binding.owner;
          binding.submitting = false;
          cancelled = true;
        }
      }
      delete binding.recoveredCandidate;

      // An original SAVE POST may already have settled. Keep exactly that
      // request and key for a deliberate retry, but never re-render its old
      // recovered text. A fresh preflight that has not dispatched a POST
      // does not become an unknown command just because the chapter left.
      const keepSave = !!(pending?.request || activeSave?.dispatched);
      if (activeSave && !keepSave && binding.owner === activeSave.owner) {
        activeSave.owner.cancel();
        delete binding.owner;
        delete binding.coldFirstSave;
        binding.submitting = false;
        cancelled = true;
      }
      if (pending && !keepSave) delete binding.pendingFirstSave;
      if (cold) delete binding.baseline;

      if (cold || pending || activeSave) {
        this.setData({ baseline: keepSave ? { status: 'unverified', content: '' } : emptyBaseline,
          notice: '', ...(cancelled ? { working: false } : {}), ...(cancelled || (pending && !keepSave) ? { firstSavePending: false } : {}) });
      } else {
        this.setData({ baseline: localBaseline, ...(cancelled ? { working: false } : {}) });
      }
    },
    updateBaseline(event: WechatMiniprogram.CustomEvent): void {
      const value: unknown = event.detail?.value;
      if (!bindings.get(this)?.submitting && !bindings.get(this)?.recoveredCandidate && this.data.baseline.status === 'editing' && typeof value === 'string') {
        this.setData({ baseline: { content: value, status: 'editing' }, notice: '' });
      }
    },
    async submitBaseline(): Promise<void> {
      const binding = bindings.get(this);
      const offer = binding?.snapshot?.draft;
      const content = this.data.baseline.content;
      if (!binding || binding.submitting || binding.baseline || binding.recoveredCandidate || binding.pendingFirstSave || offer?.kind !== 'new'
        || !offer.saveOffered || !content.trim() || content.length > 8000 || this.data.draft?.stage !== 'considering') return;
      binding.submitting = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ baseline: { content, status: 'recording' }, working: true, notice: '' });

      const key = binding.pendingBaseline?.key ?? await createConfirmationKey();
      if (!owner.active) return;
      if (!key) {
        binding.submitting = false;
        this.setData({ baseline: { content, status: 'editing' }, working: false, notice: '暂时无法记录，请稍后再试。' });
        return;
      }
      const submission = binding.pendingBaseline ?? { basis: offer, content, key };
      const outcome = await recordGoalBaseline(binding.transport, binding.context, binding.locator, submission, owner.signal);
      if (!owner.active) return;
      binding.submitting = false;
      if (outcome.kind === 'recorded') {
        binding.baseline = outcome.receipt;
        delete binding.pendingBaseline;
        this.setData({ baseline: { content: outcome.receipt.content, status: 'recorded', recordedAt: outcome.receipt.recordedAt },
          working: false, notice: '已记录你描述的当前情况。目标还没有保存。' });
        binding.baselineDeletion.offer({ caseId: outcome.receipt.caseId, messageId: outcome.receipt.id });
        return;
      }
      if (outcome.kind === 'denied' || outcome.kind === 'session') {
        this.clear();
        this.setData({ view: { kind: outcome.kind === 'session' ? 'session-unavailable' : 'unavailable' }, notice: '暂时无法查看或记录这份情况。' });
        return;
      }
      if (outcome.kind === 'unknown' || binding.pendingBaseline) {
        binding.pendingBaseline = submission;
        this.setData({ baseline: { content: submission.content, status: 'unknown' }, working: false,
          notice: outcome.kind === 'changed' ? '当前问题或依据已变化，仍无法核实原记录。'
            : '暂时无法核实是否记录。重试会核对同一次提交。' });
        return;
      }
      this.setData({ baseline: { content, status: 'editing' }, working: false,
        notice: '当前问题或依据已变化。请重新查看进展。' });
    },
    chooseBaselineDeletion(): void {
      if (this.data.draft?.stage === 'considering' && !this.data.working) bindings.get(this)?.baselineDeletion.choose();
    },
    cancelBaselineDeletion(): void {
      bindings.get(this)?.baselineDeletion.cancel();
    },
    async submitBaselineDeletion(): Promise<void> {
      if (this.data.draft?.stage === 'considering' && !this.data.working) await bindings.get(this)?.baselineDeletion.submit();
    },
    async submitFirstGoal(): Promise<void> {
      const binding = bindings.get(this);
      const { draft } = this.data;
      const baseline = binding?.baseline ?? binding?.pendingFirstSave?.baseline;
      if (!binding || !baseline || binding.submitting || draft?.stage !== 'considering') return;
      const fields = collectDraft(draft.fields);
      if (!fields) return;
      binding.submitting = true;
      binding.baselineDeletion.clear();
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ working: true, notice: '' });
      const coldSave = baseline.origin === 'recovered'
        ? { owner, dispatched: !!binding.pendingFirstSave?.request } : undefined;
      if (coldSave) binding.coldFirstSave = coldSave;
      const key = binding.pendingFirstSave?.key ?? await createConfirmationKey();
      if (!owner.active) return;
      if (!key) {
        delete binding.coldFirstSave;
        binding.submitting = false;
        this.setData({ working: false, notice: '暂时无法保存，请稍后再试。' });
        return;
      }
      const submission = binding.pendingFirstSave ?? { baseline, fields, key };
      const outcome = await saveFirstGoal(binding.transport, binding.context, binding.locator, submission, owner.signal,
        coldSave ? () => { coldSave.dispatched = true; } : undefined);
      if (!owner.active) return;
      delete binding.coldFirstSave;
      binding.submitting = false;
      if (outcome.sessionExpired) {
        this.clear();
        this.setData({ view: { kind: 'session-unavailable' }, notice: outcome.notice });
        return;
      }
      if (outcome.retry) {
        binding.pendingFirstSave = outcome.retry;
        if (outcome.hideBaseline) {
          delete binding.baseline;
          delete binding.recoveredCandidate;
          this.setData({ baseline: { status: 'unverified', content: '' } });
        }
        this.setData({ firstSavePending: true, working: false, notice: outcome.notice });
        return;
      }
      binding.snapshot = outcome.snapshot;
      delete binding.pendingFirstSave;
      delete binding.baseline;
      delete binding.recoveredCandidate;
      this.setData({ view: outcome.snapshot.view, draft: null, baseline: emptyBaseline,
        firstSavePending: false, working: false, notice: outcome.notice });
    },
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
      if ('confirmedCaseVersion' in result) {
        binding.confirmedReturn = { caseId: binding.locator.caseId, version: result.confirmedCaseVersion };
      }
      this.setData({ view: result.view, notice: result.notice });
    },
    takeConfirmedReturn(): CaseLocator | undefined {
      const binding = bindings.get(this);
      if (!binding) return;
      const target = binding.confirmedReturn;
      delete binding.confirmedReturn;
      return target;
    },
    formulationPanel(): FormulationPanel | undefined {
      const component: unknown = this.selectComponent?.('#formulation-panel');
      return component && typeof component === 'object' && 'load' in component && 'clear' in component
        && typeof component.load === 'function' && typeof component.clear === 'function'
        ? component as FormulationPanel : undefined;
    },
    clear(): void {
      this.formulationPanel()?.clear();
      const binding = bindings.get(this);
      bindings.delete(this);
      binding?.owner?.cancel();
      binding?.baselineDeletion.clear();
      this.setData({ view: { kind: 'hidden' }, reviewing: false, notice: '', draft: null, baseline: emptyBaseline,
        firstSavePending: false, working: false });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
