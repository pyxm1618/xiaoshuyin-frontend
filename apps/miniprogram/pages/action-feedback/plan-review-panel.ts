import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator } from '../family-entry/journey';
import { createKey } from './command-key';
import type { bindCaregiverPlanReceipt } from './draft-receipt';
import type { DraftReceipt, PlanningContext } from './planning';
import { completePlanReview, openPlanReview, readPlanReview, reviewActionLabels } from './plan-review';
import type { ReviewAction, ReviewView } from './plan-review';

export type PlanReviewReturn = {
  caseVersion: number; planId: string; planVersion: number; contentHash: string;
  taskId?: string; checkinId?: string; adjustReviewId?: string;
};

type Panel = ReviewView | { kind: 'hidden' | 'ready' | 'loading' };
const actions = (Object.keys(reviewActionLabels) as ReviewAction[]).map(value => ({ value, label: reviewActionLabels[value] }));
const emptyCompletion = { completing: false, action: '' as ReviewAction | '', rationale: '',
  feedbackIds: [] as string[], reviewDate: '', reviewTime: '', timezone: '' };

function nextReviewAt(date: string, time: string, timezone: string) {
  if (!timezone || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return;
  const wallTime = `${date}T${time}`;
  const instant = new Date(wallTime);
  const due = instant.getTime();
  if (!Number.isFinite(due) || due <= Date.now()) return;
  const pad = (part: number) => String(part).padStart(2, '0');
  const display = (value: Date) => `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
  if (display(instant) !== wallTime) return;
  // A repeated wall time can map to a second instant after a timezone transition.
  const followingDay = new Date(due + 86_400_000);
  const repeatedMinutes = followingDay.getTimezoneOffset() - instant.getTimezoneOffset();
  if (repeatedMinutes > 0 && display(new Date(due + repeatedMinutes * 60_000)) === wallTime) return;
  return { dueAt: instant.toISOString(), timezone };
}

function currentTimezone(): string {
  return typeof Intl === 'undefined' ? '' : Intl.DateTimeFormat().resolvedOptions().timeZone || '';
}

type Binding = {
  transport: Transport; context: PlanningContext; locator: CaseLocator;
  receiptIsCurrent(): boolean; receipt: DraftReceipt;
  owner?: RequestOwner; caseVersion?: number | undefined; snapshot?: Awaited<ReturnType<typeof readPlanReview>>;
};
const bindings = new WeakMap<object, Binding>();

Component({
  data: { historical: false, view: { kind: 'hidden' } as Panel, reviewing: false, notice: '', actions, ...emptyCompletion },
  methods: {
    configure(transport: Transport, context: PlanningContext, locator: CaseLocator, slot: ReturnType<typeof bindCaregiverPlanReceipt>, historicalReceipt?: DraftReceipt): void {
      this.clear();
      const currentReceipt = slot.receipt;
      if (!currentReceipt) return;
      bindings.set(this, {
        transport, context: historicalReceipt ? { ...context, readOnly: true } : context, locator,
        receipt: historicalReceipt ?? currentReceipt, receiptIsCurrent: () => slot.current && slot.receipt === currentReceipt,
      });
      this.setData({ historical: !!historicalReceipt, view: { kind: 'ready' } });
    },
    async loadReview(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.receiptIsCurrent() || this.data.view.kind === 'loading') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', ...emptyCompletion });
      const result = await readPlanReview(binding.transport, binding.context, binding.locator, binding.receipt, owner.signal);
      if (!owner.active) return;
      if (!binding.receiptIsCurrent()) { this.clear(); return; }
      binding.caseVersion = result.caseVersion;
      binding.snapshot = result;
      this.setData({ view: result.view });
    },
    reviewOpen(): void {
      if ((this.data.view.kind === 'empty' || this.data.view.kind === 'history') && this.data.view.canOpen) this.setData({ reviewing: true, notice: '' });
    },
    deferOpen(): void { this.setData({ reviewing: false }); },
    async submitOpen(): Promise<void> {
      const binding = bindings.get(this);
      const view = this.data.view;
      if (!binding || !binding.receiptIsCurrent() || !binding.caseVersion
        || (view.kind !== 'empty' && view.kind !== 'history') || !view.canOpen || !this.data.reviewing) return;
      const { transport, context, locator, receipt, caseVersion } = binding;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, reviewing: false, notice: '', ...emptyCompletion });
      const key = await createKey();
      if (!owner.active) return;
      if (!binding.receiptIsCurrent()) { this.clear(); return; }
      if (!key) {
        this.setData({ view, reviewing: true, notice: '暂时无法提交，请重试。' });
        return;
      }
      const result = await openPlanReview(transport, context, locator, receipt, caseVersion, key, owner.signal,
        binding.receiptIsCurrent);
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
      const { view, action, rationale, feedbackIds, reviewDate, reviewTime, timezone } = this.data;
      const snapshot = binding?.snapshot;
      if (!binding || !snapshot?.openReview || !binding.receiptIsCurrent()
        || view.kind !== 'history' || !this.data.completing) return;
      if (!action || !rationale.trim() || !feedbackIds.length) {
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
      this.setData({ view: { kind: 'loading' }, notice: '' });
      const key = await createKey();
      if (!owner.active) return;
      const { receiptIsCurrent } = binding;
      if (!receiptIsCurrent()) { this.clear(); return; }
      if (!key) { this.setData({ view, notice: '暂时无法提交，请重试。' }); return; }
      const result = await completePlanReview(binding.transport, binding.context, binding.locator, binding.receipt,
        snapshot, { action, rationale, feedbackIds, ...(nextReview ? { nextReview } : {}) }, key, owner.signal, receiptIsCurrent);
      if (!owner.active) return;
      if (!receiptIsCurrent()) { this.clear(); return; }
      binding.caseVersion = result.caseVersion;
      binding.snapshot = result;
      this.setData({ view: result.view, notice: result.notice, ...emptyCompletion });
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
      this.setData({ view: { kind: 'ready' }, reviewing: false, notice: '', ...emptyCompletion });
      if (this.data.historical) return;
      const { id, version, contentHash } = binding.receipt;
      const detail: PlanReviewReturn = { caseVersion: binding.caseVersion, planId: id, planVersion: version, contentHash,
        ...(adjustReviewId ? { adjustReviewId } : {}), ...(taskId ? { taskId } : {}), ...(checkinId ? { checkinId } : {}) };
      this.triggerEvent('reviewreturn', detail);
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ historical: false, view: { kind: 'hidden' }, reviewing: false, notice: '', ...emptyCompletion });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
