import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { CaseLocator } from './current-scope';
import type { DraftReceipt, PlanningContext } from './planning';
import { createKey } from './command-key';
import { currentTimezone, nextReviewAt } from './review-time';
import { readVoluntaryReview, submitVoluntaryDecision } from './voluntary-review';
import type { VoluntarySnapshot } from './voluntary-review';

type Attempt = {
  snapshot: Extract<VoluntarySnapshot, { kind: 'available' }>;
  target: NonNullable<Attempt['snapshot']['projection']['target']>;
  schedule: ReturnType<typeof nextReviewAt>;
  key: string;
};

type Binding = {
  transport: Transport;
  context: PlanningContext;
  locator: CaseLocator;
  receipt?: DraftReceipt;
  isCurrent(): boolean;
  owner?: RequestOwner;
  snapshot?: VoluntarySnapshot;
  pendingResume?: Attempt;
};
const bindings = new WeakMap<object, Binding>();
const statuses = { ACTIVE: '已生效', PAUSED: '已暂停', SUPERSEDED: '已被替代' };
const blankChoice = { confirming: false, reviewDate: '', reviewTime: '', timezone: '' };

function displayTime(value: string, timezone = 'UTC'): string {
  if (typeof Intl !== 'undefined') {
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }).format(new Date(value)) + '（' + timezone + '）';
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return value.slice(0, 16).replace('T', ' ') + '（UTC，原时区 ' + timezone + '）';
}

function project(snapshot: VoluntarySnapshot) {
  if (snapshot.kind !== 'available') return { kind: snapshot.kind };
  const { projection } = snapshot;
  return {
    kind: 'available' as const, planVersion: projection.plan.version,
    status: projection.planStatus, statusLabel: statuses[projection.planStatus], action: projection.target?.operation ?? '',
    history: projection.history.map((entry, key) => ({
      key, pausedAt: displayTime(entry.pause.decidedAt), resumedAt: entry.resume ? displayTime(entry.resume.decidedAt) : '',
      nextReview: entry.resume ? displayTime(entry.resume.nextReview.dueAt, entry.resume.nextReview.timezone) : '',
    })),
  };
}

Component({
  data: { view: { kind: 'hidden' } as ReturnType<typeof project> | { kind: 'hidden' | 'ready' | 'loading' | 'resume-retry' }, notice: '', ...blankChoice },
  methods: {
    configure(transport: Transport, context: PlanningContext, locator: CaseLocator, receipt?: DraftReceipt,
      isCurrent: () => boolean = () => true): void {
      this.clear();
      bindings.set(this, { transport, context, locator, isCurrent, ...(receipt ? { receipt } : {}) });
      this.setData({ view: { kind: 'ready' } });
    },

    async loadVoluntary(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.isCurrent() || binding.pendingResume || this.data.view.kind === 'loading') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, notice: '', ...blankChoice });
      const snapshot = await readVoluntaryReview(binding.transport, binding.context, binding.locator, owner.signal, binding.receipt);
      if (!owner.active) return;
      if (!binding.isCurrent()) { this.clear(); return; }
      binding.snapshot = snapshot;
      this.setData({ view: project(snapshot) });
    },

    beginVoluntary(): void {
      const snapshot = bindings.get(this)?.snapshot;
      if (this.data.view.kind !== 'available' || snapshot?.kind !== 'available' || !snapshot.projection.target) return;
      this.setData({ ...blankChoice, confirming: true, timezone: currentTimezone(), notice: '' });
    },

    cancelVoluntary(): void {
      this.setData({ ...blankChoice, notice: '' });
    },

    enterVoluntaryDate(event: WechatMiniprogram.PickerChange): void {
      if (this.data.confirming && typeof event.detail.value === 'string') this.setData({ reviewDate: event.detail.value });
    },

    enterVoluntaryTime(event: WechatMiniprogram.PickerChange): void {
      if (this.data.confirming && typeof event.detail.value === 'string') this.setData({ reviewTime: event.detail.value });
    },

    async confirmVoluntary(): Promise<void> {
      const binding = bindings.get(this);
      const snapshot = binding?.snapshot;
      const { view, confirming, reviewDate, reviewTime, timezone } = this.data;
      if (!binding || !binding.isCurrent() || snapshot?.kind !== 'available' || !confirming || view.kind !== 'available') return;
      const target = snapshot.projection.target;
      if (!target) return;
      const schedule = target.operation === 'RESUME_PLAN' ? nextReviewAt(reviewDate, reviewTime, timezone) : undefined;
      if (target.operation === 'RESUME_PLAN' && !schedule) {
        this.setData({ notice: '请选择设备时区中有效且尚未到来的回顾日期和时间。' });
        return;
      }

      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, notice: '' });
      const key = await createKey();
      if (!owner.active) return;
      if (!binding.isCurrent()) { this.clear(); return; }
      if (!key) {
        this.setData({ view, notice: '暂时无法提交，请重试。' });
        return;
      }
      await this.sendVoluntary(binding, owner, { snapshot, target, schedule, key }, false);
    },

    async retryVoluntary(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding?.pendingResume || !binding.isCurrent() || this.data.view.kind !== 'resume-retry') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, notice: '' });
      await this.sendVoluntary(binding, owner, binding.pendingResume, true);
    },

    async sendVoluntary(binding: Binding, owner: RequestOwner, attempt: Attempt, retry: boolean): Promise<void> {
      const { snapshot, target, schedule, key } = attempt;
      const result = await submitVoluntaryDecision(binding.transport, binding.context, binding.locator, snapshot,
        target, schedule, key, owner.signal, binding.isCurrent, retry);
      if (!owner.active) return;
      if (!binding.isCurrent()) { this.clear(); return; }
      if (result.retryResume) {
        binding.pendingResume = attempt;
        this.setData({ view: { kind: 'resume-retry' }, notice: result.notice, ...blankChoice });
        return;
      }
      delete binding.pendingResume;
      binding.snapshot = result.snapshot;
      this.setData({ view: project(result.snapshot), notice: result.notice, ...blankChoice });
      if (result.snapshot.kind === 'available'
        && (result.confirmedResume || result.snapshot.projection.planStatus !== snapshot.projection.planStatus)) {
        const { plan, planStatus } = result.snapshot.projection;
        this.triggerEvent('voluntarychange', { plan, status: planStatus, caseVersion: result.snapshot.caseVersion,
          confirmedResume: result.confirmedResume === true });
      }
    },

    closeVoluntary(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      delete binding.snapshot;
      this.setData({ view: { kind: 'ready' }, notice: '', ...blankChoice });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, notice: '', ...blankChoice });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
