import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator } from '../family-entry/journey';
import { createKey } from './command-key';
import { currentTimezone, nextReviewAt } from './review-time';
import type { bindCaregiverPlanReceipt } from './draft-receipt';
import type { DraftReceipt, PlanningContext } from './planning';
import { completePlanReview, openPlanReview, readPlanReview, reviewActionLabels } from './plan-review';
import type { ReviewAction, ReviewView } from './plan-review';
import type { ConfirmedReturnReviewTarget } from '../plan-followups/reader';
import { projectReviewWait, readReviewWait, recordedWaitResult, resumedObservationSources, reviewWaitCommand, submitReviewWait } from './review-wait';
import type { WaitSnapshot } from './review-wait';
import type { ReviewWaitFormDecision, ReviewWaitFormView } from './review-wait-form';

export type PlanReviewReturn = {
  caseVersion: number; planId: string; planVersion: number; contentHash: string;
  taskId?: string; checkinId?: string; adjustReviewId?: string;
};
export type WaitReviewResume = { caseVersion: number; planId: string; reviewId: string };

type Panel = ReviewView | { kind: 'hidden' | 'ready' | 'loading' };
const actions = (Object.keys(reviewActionLabels) as ReviewAction[]).map(value => ({ value, label: reviewActionLabels[value] }));
const emptyCompletion = { completing: false, action: '' as ReviewAction | '', rationale: '',
  feedbackIds: [] as string[], observationIds: [] as string[], reviewDate: '', reviewTime: '', timezone: '' };

type Binding = {
  transport: Transport; context: PlanningContext; locator: CaseLocator;
  receiptIsCurrent(): boolean; receipt: DraftReceipt;
  owner?: RequestOwner; caseVersion?: number | undefined; snapshot?: Awaited<ReturnType<typeof readPlanReview>>;
  reviewTarget?: ConfirmedReturnReviewTarget;
};
const bindings = new WeakMap<object, Binding>();
type WaitBinding = {
  transport: Transport; context: PlanningContext; locator: CaseLocator; isCurrent(): boolean;
  owner?: RequestOwner; snapshot?: WaitSnapshot;
  attempt?: { signature: string; key: string };
};
const waitBindings = new WeakMap<object, WaitBinding>();
type WaitForm = { show(view: ReviewWaitFormView): void; clear(): void };

Component({
  data: { historical: false, view: { kind: 'hidden' } as Panel, reviewing: false, notice: '', actions, expandedBasis: {} as Record<number, boolean>, ...emptyCompletion,
    waitEnabled: false, waitState: 'ready', waitNotice: '', observationSources: [] as { id: string; statement: string }[] },
  methods: {
    configure(transport: Transport, context: PlanningContext, locator: CaseLocator, slot: ReturnType<typeof bindCaregiverPlanReceipt>,
      historicalReceipt?: DraftReceipt, reviewTarget?: ConfirmedReturnReviewTarget): void {
      this.clear();
      const currentReceipt = slot.receipt;
      if (!currentReceipt) return;
      bindings.set(this, {
        transport, context: historicalReceipt ? { ...context, readOnly: true } : context, locator,
        receipt: historicalReceipt ?? currentReceipt, receiptIsCurrent: () => slot.current && slot.receipt === currentReceipt,
        ...(reviewTarget && !historicalReceipt ? { reviewTarget } : {}),
      });
      const waitEnabled = !historicalReceipt && !context.readOnly;
      if (waitEnabled) this.bindWaiting(transport, context, locator, () => slot.current && slot.receipt === currentReceipt);
      this.setData({ historical: !!historicalReceipt, view: { kind: 'ready' }, waitEnabled }, () => {
        const binding = bindings.get(this);
        if (binding?.receipt !== (historicalReceipt ?? currentReceipt) || !binding.receiptIsCurrent()) return;
        this.selectComponent?.('#voluntary-review')?.configure(transport, binding.context, locator, binding.receipt, binding.receiptIsCurrent);
      });
    },
    bindWaiting(transport: Transport, context: PlanningContext, locator: CaseLocator, isCurrent: () => boolean): void {
      waitBindings.set(this, { transport, context, locator, isCurrent });
    },
    configureWaiting(transport: Transport, context: PlanningContext, locator: CaseLocator, isCurrent: () => boolean): void {
      this.clear();
      if (context.readOnly) return;
      this.bindWaiting(transport, context, locator, isCurrent);
      this.setData({ waitEnabled: true });
    },
    waitForm(): WaitForm | undefined {
      const child = this.selectComponent?.('#review-wait-form') as Partial<WaitForm> | null;
      return child && typeof child.show === 'function' && typeof child.clear === 'function' ? child as WaitForm : undefined;
    },
    showWait(snapshot: WaitSnapshot): void {
      const binding = waitBindings.get(this);
      if (!binding?.isCurrent()) return;
      const review = bindings.get(this);
      if (snapshot.kind === 'available' && review) {
        const { projection } = snapshot;
        snapshot = { ...snapshot, projection: { ...projection,
          target: projection.target?.planVersionId === review.receipt.id ? projection.target : null,
          history: projection.history.filter(({ wait }) => wait.planVersionId === review.receipt.id) } };
      }
      binding.snapshot = snapshot;
      const open = review?.snapshot?.openReview;
      this.setData({ waitState: snapshot.kind, observationSources: resumedObservationSources(snapshot, open) }, () => {
        if (waitBindings.get(this) === binding && binding.isCurrent()) this.waitForm()?.show(projectReviewWait(snapshot, open));
      });
    },
    async loadWait(): Promise<void> {
      const binding = waitBindings.get(this);
      if (!binding?.isCurrent() || this.data.waitState === 'loading'
        || (bindings.has(this) && this.data.view.kind !== 'history')) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.snapshot;
      this.waitForm()?.clear();
      this.setData({ waitState: 'loading', waitNotice: '', observationSources: [], observationIds: [] });
      const result = await readReviewWait(binding.transport, binding.context, binding.locator, owner.signal);
      if (owner.active && binding.isCurrent()) this.showWait(result);
    },
    async submitWaitDecision(event: WechatMiniprogram.CustomEvent<ReviewWaitFormDecision>): Promise<void> {
      const binding = waitBindings.get(this);
      const shown = binding?.snapshot;
      if (!binding?.isCurrent() || shown?.kind !== 'available' || this.data.waitState === 'loading') return;
      const reviewBinding = bindings.get(this);
      const open = reviewBinding?.snapshot?.openReview;
      const command = reviewWaitCommand(shown.projection.target, event.detail, open);
      if (!command || (reviewBinding && shown.projection.target?.planVersionId !== reviewBinding.receipt.id)) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.waitForm()?.clear();
      this.setData({ waitState: 'loading', waitNotice: '', reviewing: false, expandedBasis: {}, ...emptyCompletion });
      const { transport, context, locator, isCurrent } = binding;
      const before = await readReviewWait(transport, context, locator, owner.signal);
      if (!owner.active || !isCurrent()) return;
      const checked = before.kind === 'available' && reviewWaitCommand(before.projection.target, event.detail, open);
      const signature = JSON.stringify([shown.caseEtag, command]);
      if (before.kind !== 'available' || before.caseEtag !== shown.caseEtag || JSON.stringify(checked) !== JSON.stringify(command)) {
        this.showWait(before);
        this.setData({ waitNotice: before.kind === 'failed' ? '暂时无法核实当前回顾。' : '回顾状态已变化，请重新核对。' });
        return;
      }
      const key = binding.attempt?.signature === signature ? binding.attempt.key : await createKey();
      if (!owner.active || !isCurrent()) return;
      if (!key) {
        this.showWait(before);
        this.setData({ waitNotice: '暂时无法提交，请重新操作。' });
        return;
      }
      binding.attempt = { signature, key };
      const write = await submitReviewWait(transport, context, locator, before, command, key, owner.signal);
      if (!owner.active || !isCurrent()) return;
      if (write.kind === 'http' && [401, 404].includes(write.status)) {
        delete binding.attempt;
        this.showWait({ kind: 'denied' });
        this.setData({ view: { kind: 'unavailable' }, waitNotice: '当前无法提交这次回顾操作。', expandedBasis: {} });
        return;
      }
      const latest = await readReviewWait(transport, context, locator, owner.signal);
      if (!owner.active || !isCurrent()) return;
      const confirmed = recordedWaitResult(latest, before, command);
      this.showWait(latest);
      if (!confirmed) {
        if (write.kind === 'http' && write.status < 500) delete binding.attempt;
        this.setData({ waitNotice: '暂时无法核实提交结果，请重新读取。' });
        if (reviewBinding && latest.kind !== 'failed') void this.loadReview();
        return;
      }
      delete binding.attempt;
      if (command.operation === 'RESUME_AFTER_INFORMATION' && confirmed.resume) {
        const { caseVersion, planVersionId, review } = confirmed.resume;
        const detail: WaitReviewResume = { caseVersion, planId: planVersionId, reviewId: review.id };
        this.triggerEvent('waitresumed', detail);
      } else {
        if (reviewBinding) {
          delete reviewBinding.snapshot;
          this.setData({ view: { kind: 'ready' }, reviewing: false, expandedBasis: {}, ...emptyCompletion });
          void this.loadReview();
        }
        this.setData({ waitNotice: command.operation === 'WAIT' ? '已记录等待这项观察。' : '已记录补报。你可以另行确认是否恢复回顾。' });
      }
    },
    async loadReview(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.receiptIsCurrent() || this.data.view.kind === 'loading') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', observationSources: [], expandedBasis: {}, ...emptyCompletion });
      const result = await readPlanReview(binding.transport, binding.context, binding.locator, binding.receipt, owner.signal);
      if (!owner.active) return;
      if (!binding.receiptIsCurrent()) { this.clear(); return; }
      binding.caseVersion = result.caseVersion;
      binding.snapshot = result;
      this.setData({ view: result.view });
    },
    toggleBasis(event: WechatMiniprogram.BaseEvent): void {
      if (this.data.view.kind !== 'history') return;
      const raw = event.currentTarget?.dataset?.key;
      const key = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : -1;
      if (!this.data.view.items.some(item => item.key === key && Boolean(item.basis))) return;
      this.setData({ expandedBasis: { ...this.data.expandedBasis, [key]: !this.data.expandedBasis[key] } });
    },
    reviewOpen(): void {
      if ((this.data.view.kind === 'empty' || this.data.view.kind === 'history') && this.data.view.canOpen) this.setData({ reviewing: true, notice: '' });
    },
    deferOpen(): void { this.setData({ reviewing: false }); },
    async submitOpen(): Promise<void> {
      const binding = bindings.get(this);
      const view = this.data.view;
      if (!binding || this.data.waitState === 'loading' || !binding.receiptIsCurrent() || !binding.caseVersion
        || (view.kind !== 'empty' && view.kind !== 'history') || !view.canOpen || !this.data.reviewing) return;
      const { transport, context, locator, receipt, caseVersion } = binding;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', expandedBasis: {}, ...emptyCompletion });
      const key = await createKey();
      if (!owner.active) return;
      if (!binding.receiptIsCurrent()) { this.clear(); return; }
      if (!key) {
        this.setData({ view, reviewing: true, notice: '暂时无法提交，请重试。' });
        return;
      }
      const result = await openPlanReview(transport, context, locator, receipt, caseVersion, key, owner.signal,
        binding.receiptIsCurrent, binding.reviewTarget);
      if (!owner.active) return;
      if (!binding.receiptIsCurrent()) { this.clear(); return; }
      binding.caseVersion = result.caseVersion;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice });
    },
    beginCompletion(): void {
      if (bindings.get(this)?.snapshot?.openReview && this.data.view.kind === 'history') {
        this.setData({ ...emptyCompletion, completing: true, timezone: currentTimezone(), notice: '' });
      }
    },
    deferCompletion(): void { this.setData(emptyCompletion); },
    selectAction(event: WechatMiniprogram.RadioGroupChange): void {
      const action = actions.find(option => option.value === event.detail.value);
      if (this.data.completing && action) this.setData({ action: action.value, notice: '' });
    },
    selectFeedback(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.completing) this.setData({ feedbackIds: event.detail.value });
    },
    selectObservation(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.completing) this.setData({ observationIds: event.detail.value });
    },
    enterRationale(event: WechatMiniprogram.TextareaInput): void {
      if (this.data.completing) this.setData({ rationale: event.detail.value });
    },
    enterReviewDate(event: WechatMiniprogram.PickerChange): void {
      if (this.data.completing && typeof event.detail.value === 'string') this.setData({ reviewDate: event.detail.value });
    },
    enterReviewTime(event: WechatMiniprogram.PickerChange): void {
      if (this.data.completing && typeof event.detail.value === 'string') this.setData({ reviewTime: event.detail.value });
    },
    async submitCompletion(): Promise<void> {
      const binding = bindings.get(this);
      const { view, action, rationale, feedbackIds, observationIds, reviewDate, reviewTime, timezone } = this.data;
      const snapshot = binding?.snapshot;
      if (!binding || this.data.waitState === 'loading' || !snapshot?.openReview || !binding.receiptIsCurrent()
        || view.kind !== 'history' || !this.data.completing) return;
      if (!action || !rationale.trim() || (!feedbackIds.length && !observationIds.length)) {
        this.setData({ notice: '请选一项下一步，勾选作为依据的反馈，并填写理由。' });
        return;
      }
      const nextReview = action === 'CONTINUE' ? nextReviewAt(reviewDate, reviewTime, timezone) : undefined;
      if (action === 'CONTINUE' && !nextReview) {
        this.setData({ notice: '请选择设备时区中有效且尚未到来的回顾日期和时间。' });
        return;
      }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, notice: '', expandedBasis: {} });
      const key = await createKey();
      if (!owner.active) return;
      const { receiptIsCurrent } = binding;
      if (!receiptIsCurrent()) { this.clear(); return; }
      if (!key) { this.setData({ view, notice: '暂时无法提交，请重试。' }); return; }
      const result = await completePlanReview(binding.transport, binding.context, binding.locator, binding.receipt,
        snapshot, { action, rationale, feedbackIds, ...(observationIds.length ? { observationIds } : {}),
          ...(nextReview ? { nextReview } : {}) }, key, owner.signal, receiptIsCurrent);
      if (!owner.active) return;
      if (!receiptIsCurrent()) { this.clear(); return; }
      binding.caseVersion = result.caseVersion;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice, expandedBasis: {}, ...emptyCompletion });
      if (result.waitDisclosure) this.showWait(result.waitDisclosure);
    },
    prepareSuccessor(): void {
      const review = bindings.get(this)?.snapshot?.adjustReview;
      if (review && this.data.view.kind === 'history') this.returnFromReview(undefined, undefined, review.id);
    },
    returnToPlan(): void { this.returnFromReview(); },

    returnToFeedback(event: WechatMiniprogram.BaseEvent): void {
      const { task, checkin } = event.currentTarget.dataset;
      if (typeof checkin === 'string') this.returnFromReview(typeof task === 'string' && task ? task : undefined, checkin);
    },

    returnFromReview(taskId?: string, checkinId?: string, adjustReviewId?: string): void {
      const binding = bindings.get(this);
      const view = this.data.view;
      if (!binding || !binding.receiptIsCurrent() || !binding.caseVersion
        || (view.kind !== 'history' && view.kind !== 'empty')) return;
      if (checkinId && (view.kind !== 'history' || !view.items.some(item => item.feedback.some(row =>
        row.taskId === (taskId ?? null) && row.id === checkinId)))) return;
      binding.owner?.cancel();
      this.setData({ view: { kind: 'ready' }, reviewing: false, notice: '', expandedBasis: {}, ...emptyCompletion });
      if (this.data.historical) return;
      const { id, version, contentHash } = binding.receipt;
      const detail: PlanReviewReturn = { caseVersion: binding.caseVersion, planId: id, planVersion: version, contentHash,
        ...(adjustReviewId ? { adjustReviewId } : {}), ...(taskId ? { taskId } : {}), ...(checkinId ? { checkinId } : {}) };
      this.triggerEvent('reviewreturn', detail);
    },
    voluntaryChanged(event: WechatMiniprogram.CustomEvent): void {
      const binding = bindings.get(this);
      if (!binding?.receiptIsCurrent()) return;
      binding.owner?.cancel();
      delete binding.snapshot;
      this.setData({ view: { kind: 'ready' }, reviewing: false, notice: '', expandedBasis: {}, ...emptyCompletion });
      this.triggerEvent('voluntarychange', event.detail);
    },

    clear(): void {
      this.selectComponent?.('#voluntary-review')?.clear();
      waitBindings.get(this)?.owner?.cancel();
      waitBindings.delete(this);
      this.waitForm()?.clear();
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ historical: false, view: { kind: 'hidden' }, reviewing: false, notice: '', expandedBasis: {}, ...emptyCompletion,
        waitEnabled: false, waitState: 'ready', waitNotice: '', observationSources: [] });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
