import { options, recordLabels } from './execution-labels';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { Transport } from '../../transport/index';
import type { CaseLocator } from '../family-entry/journey';
import type { DraftReceipt, PlanningContext } from './planning';
import type { bindCaregiverPlanReceipt } from './draft-receipt';
import { createKey } from './command-key';
import { matchesCheckin, readExecutionTasks, submitCheckin } from './task-feedback';
import type { Checkin, ExecutionTasks } from './task-feedback';

type ReceiptSlot = ReturnType<typeof bindCaregiverPlanReceipt>;
type FeedbackNotes = { barriers: string; observedChanges: string; newConcerns: string };
type DeferredFeedback = { executionState: string; notes: FeedbackNotes; intent: '' | 'difficulty' | 'supplement' };
const missingStateMessage = '请选择实际执行情况。';
const emptyNotes: FeedbackNotes = { barriers: '', observedChanges: '', newConcerns: '' };

type Binding = {
  transport: Transport; context: PlanningContext; locator: CaseLocator; slot: ReceiptSlot; receipt: DraftReceipt;
  pending?: Checkin; checkinId?: string; owner?: RequestOwner; busy?: boolean; drafts: Map<string, DeferredFeedback>;
};
type View = ExecutionTasks | { kind: 'hidden' | 'ready' | 'loading' | 'retry' };
const bindings = new WeakMap<object, Binding>();

const taskLabels = {
  PENDING: '待执行', IN_PROGRESS: '进行中', PARTIAL: '部分完成', COMPLETED: '完成',
  NOT_EXECUTED: '未执行', PAUSED: '已暂停', CANCELLED: '已取消',
};

function current(binding: Binding): boolean {
  return binding.slot.current && binding.slot.receipt === binding.receipt;
}

function note(value: unknown): string[] {
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
}

function submissionId(key: string): string {
  const variant = (Number.parseInt(key.charAt(16), 16) & 3) | 8;
  return key.slice(0, 8) + '-' + key.slice(8, 12) + '-4' + key.slice(13, 16)
    + '-' + variant.toString(16) + key.slice(17, 20) + '-' + key.slice(20);
}

Component({
  data: {
    view: { kind: 'hidden' } as View, selected: '', executionState: '', message: '', focusCheckin: '',
    options, taskLabels, recordLabels, notes: emptyNotes,
    writingNotes: false, confirmingDiscard: false,
    intent: '' as DeferredFeedback['intent'],
  },
  methods: {
    configure(transport: Transport, context: PlanningContext, locator: CaseLocator, slot: ReceiptSlot): void {
      this.clear();
      if (!slot.current || !slot.receipt) return;
      bindings.set(this, { transport, context, locator, slot, receipt: slot.receipt, drafts: new Map() });
      this.setData({ view: { kind: 'ready' } });
    },
    async openTasks(focusTask?: string, focusCheckin?: string): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy || !current(binding)) return;
      if (binding.pending) {
        this.setData({ view: { kind: 'retry' } });
        return;
      }
      this.rememberDraft();
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, selected: '', executionState: '', message: '', focusCheckin: '', notes: emptyNotes, intent: '' });
      const { transport, context, locator, receipt } = binding;
      const view = await readExecutionTasks(transport, context, locator, receipt, owner.signal);
      if (owner.active && current(binding)) {
        const selected = typeof focusTask === 'string' && view.kind === 'tasks' && !focusCheckin
          && view.items.some(task => task.id === focusTask && task.mayReport) ? focusTask : '';
        const draft = selected ? binding.drafts.get(selected) : undefined;
        const matchedCheckin = typeof focusCheckin === 'string' && view.kind === 'tasks'
          && (focusTask ? view.items.some(task => task.id === focusTask && task.records.some(record => record.id === focusCheckin))
            : view.planRecords.some(record => record.id === focusCheckin))
          ? focusCheckin : '';
        this.setData({ view, selected, focusCheckin: matchedCheckin, writingNotes: false, confirmingDiscard: false,
          message: focusCheckin && !matchedCheckin && view.kind === 'tasks' ? '当前无法核对回顾中的那条反馈。' : '',
          executionState: draft?.executionState ?? '', notes: draft?.notes ?? emptyNotes,
          intent: draft?.intent ?? '' });
      }
    },
    pickTask(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      const taskId: unknown = event.currentTarget.dataset.task;
      const intent: unknown = event.currentTarget.dataset.intent;
      const view = this.data.view;
      if (!binding || !current(binding) || view.kind !== 'tasks' || typeof taskId !== 'string'
        || !view.items.some(task => task.id === taskId && task.mayReport)) return;
      this.rememberDraft();
      const draft = binding.drafts.get(taskId);
      this.setData({ selected: taskId, writingNotes: false, confirmingDiscard: false,
        executionState: draft?.executionState ?? '', notes: draft?.notes ?? emptyNotes,
        intent: intent === 'difficulty' || intent === 'supplement' ? intent : draft?.intent ?? '', message: '' });
    },
    showFeedbackNotes(): void {
      this.setData({ writingNotes: true });
    },
    requestDiscard(): void {
      this.setData({ confirmingDiscard: true });
    },
    continueReport(): void {
      this.setData({ confirmingDiscard: false });
    },
    pickState(event: WechatMiniprogram.RadioGroupChange): void {
      this.setData({ executionState: event.detail.value,
        message: this.data.message === missingStateMessage ? '' : this.data.message });
    },
    updateFeedbackNote(event: WechatMiniprogram.CustomEvent): void {
      const field = event.currentTarget.dataset.note;
      const value: unknown = event.detail?.value;
      if (!this.data.selected || typeof value !== 'string'
        || (field !== 'barriers' && field !== 'observedChanges' && field !== 'newConcerns')) return;
      this.setData({ notes: { ...this.data.notes, [field]: value } });
    },
    rememberDraft(): void {
      const binding = bindings.get(this);
      const { selected, notes, executionState, intent } = this.data;
      if (binding && current(binding) && selected && (executionState || Object.values(notes).some(value => value.trim()))) {
        binding.drafts.set(selected, { executionState, notes, intent });
      }
    },
    deferReport(): void {
      const binding = bindings.get(this);
      if (!binding || !current(binding) || !this.data.selected) return;
      this.rememberDraft();
      this.setData({ selected: '', executionState: '', notes: emptyNotes, intent: '', writingNotes: false, confirmingDiscard: false,
        message: '已暂缓填写。这次草稿仅保留在当前页面。' });
    },
    discardReport(): void {
      const binding = bindings.get(this);
      if (!binding || !current(binding) || !this.data.selected) return;
      binding.drafts.delete(this.data.selected);
      this.setData({ selected: '', executionState: '', notes: emptyNotes, intent: '', writingNotes: false, confirmingDiscard: false,
        message: '' });
    },
    async reportTask(event: WechatMiniprogram.CustomEvent<{ value: Record<string, unknown> }>): Promise<void> {
      const binding = bindings.get(this);
      const { view, selected, executionState } = this.data;
      const outcome = options.find(option => option.value === executionState)?.value;
      if (!binding || binding.busy || binding.pending || !current(binding) || view.kind !== 'tasks'
        || !view.items.some(task => task.id === selected && task.mayReport)) return;
      if (!outcome) {
        this.setData({ message: missingStateMessage });
        return;
      }
      binding.busy = true;
      const key = await createKey();
      binding.busy = false;
      if (bindings.get(this) !== binding || !current(binding)) return;
      if (!key) {
        this.setData({ message: '当前设备无法安全提交反馈。' });
        return;
      }
      const values = event.detail.value;
      binding.drafts.delete(selected);
      binding.pending = {
        clientSubmissionId: submissionId(key), planVersionId: binding.receipt.id, taskId: selected,
        executionState: outcome, barriers: note(values.barriers), observedChanges: note(values.observedChanges),
        newConcerns: note(values.newConcerns), sourceRefs: [],
      };
      await this.sendReport();
    },
    async sendReport(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy || !binding.pending || !current(binding)) return;
      const { transport, context, locator, receipt, pending } = binding;
      binding.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, selected: '', executionState: '', message: '', focusCheckin: '', notes: emptyNotes, intent: '' });
      const result = binding.checkinId ? { kind: 'recorded' as const, id: binding.checkinId }
        : await submitCheckin(transport, context, locator, receipt, pending, owner.signal);
      if (result.kind === 'recorded') binding.checkinId = result.id;
      const view = result.kind === 'recorded'
        ? await readExecutionTasks(transport, context, locator, receipt, owner.signal) : result;
      binding.busy = false;
      if (!owner.active || !current(binding)) return;
      if (result.kind === 'recorded' && view.kind === 'tasks'
        && view.items.some(task => task.id === pending.taskId
          && task.records.some(report => report.id === result.id && matchesCheckin(report, pending)))) {
        delete binding.pending;
        delete binding.checkinId;
        this.setData({ view, message: '已记录这次反馈。' });
      } else if (view.kind === 'blocked' || view.kind === 'conflict') {
        delete binding.pending;
        delete binding.checkinId;
        this.setData({ view });
      } else {
        this.setData({ view: { kind: 'retry' } });
      }
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, selected: '', executionState: '', message: '', focusCheckin: '',
        notes: emptyNotes, intent: '', writingNotes: false, confirmingDiscard: false });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
