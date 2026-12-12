const answers = [
  { state: 'OBSERVED_CHANGE', label: '观察到了变化' },
  { state: 'NO_CHANGE', label: '观察了，没有变化' },
  { state: 'UNKNOWN', label: '暂时无法判断' },
  { state: 'NOT_OBSERVED', label: '这次没有观察' },
] as const;

type ObservationState = typeof answers[number]['state'];
type ReportState = ObservationState | 'NOT_REPORTED' | 'UNAVAILABLE';

const reportLabels: Record<ReportState, string> = {
  OBSERVED_CHANGE: '观察到了变化',
  NO_CHANGE: '观察了，没有变化',
  UNKNOWN: '暂时无法判断',
  NOT_OBSERVED: '这次没有观察',
  NOT_REPORTED: '还没有补报观察',
  UNAVAILABLE: '暂时无法查看补报状态',
};

type Choice = { key: string; label: string; observationMethod: string };
type Action =
  | { operation: 'WAIT'; choices: Choice[] }
  | { operation: 'REPORT_WAIT_OBSERVATION'; observationMethod: string }
  | { operation: 'RESUME_AFTER_INFORMATION' };
type HistoryEntry = {
  reason: string; observationMethod: string; reportState: ReportState; statement?: string; resumed: boolean;
};

export type ReviewWaitFormView =
  | { kind: 'hidden' | 'loading' | 'failed' | 'unavailable' }
  | { kind: 'available'; history: HistoryEntry[]; action?: Action };

type ObservationAnswer =
  | { state: 'OBSERVED_CHANGE'; statement: string }
  | { state: Exclude<ObservationState, 'OBSERVED_CHANGE'>; statement?: string };

export type ReviewWaitFormDecision =
  | { operation: 'WAIT'; choiceKey: string; reason: string }
  | { operation: 'REPORT_WAIT_OBSERVATION'; answer: ObservationAnswer }
  | { operation: 'RESUME_AFTER_INFORMATION' };

function project(view: ReviewWaitFormView) {
  if (view.kind !== 'available') return view;
  return {
    ...view,
    history: view.history.map((row, key) => ({ ...row, key, reportLabel: reportLabels[row.reportState] })),
  };
}

const maxTextLength = 8000;
const blankForm = {
  choiceIndex: -1, reason: '', answerState: '' as ObservationState | '', statement: '',
  confirmingResume: false, sent: false, notice: '',
};

Component({
  data: { view: { kind: 'hidden' } as ReturnType<typeof project>, answers, ...blankForm },
  methods: {
    show(view: ReviewWaitFormView): void {
      this.setData({ view: project(view), ...blankForm });
    },

    clear(): void {
      this.show({ kind: 'hidden' });
    },

    retryRead(): void {
      if (this.data.view.kind === 'failed') this.triggerEvent('retryread');
    },

    chooseTask(event: WechatMiniprogram.CustomEvent): void {
      const { view, sent } = this.data;
      const index: unknown = event.currentTarget.dataset.index;
      if (sent || view.kind !== 'available' || view.action?.operation !== 'WAIT'
        || typeof index !== 'number' || !Number.isInteger(index) || !view.action.choices[index]) return;
      this.setData({ choiceIndex: index, notice: '' });
    },

    enterReason(event: WechatMiniprogram.CustomEvent): void {
      const { view, sent } = this.data;
      const reason: unknown = event.detail?.value;
      if (!sent && view.kind === 'available' && view.action?.operation === 'WAIT' && typeof reason === 'string') {
        this.setData({ reason: reason.slice(0, maxTextLength), notice: '' });
      }
    },

    submitWait(): void {
      const { view, sent, choiceIndex, reason } = this.data;
      if (sent || view.kind !== 'available' || view.action?.operation !== 'WAIT') return;
      const choice = view.action.choices[choiceIndex];
      if (!choice || !reason.trim()) {
        this.setData({ notice: '请选择一条已提交的任务反馈，并写下暂时等待的原因。' });
        return;
      }
      this.emitDecision({ operation: 'WAIT', choiceKey: choice.key, reason: reason.trim() });
    },

    chooseObservation(event: WechatMiniprogram.CustomEvent): void {
      const { view, sent } = this.data;
      const selected: unknown = event.detail?.value;
      if (sent || view.kind !== 'available' || view.action?.operation !== 'REPORT_WAIT_OBSERVATION') return;
      const answer = answers.find(option => option.state === selected);
      if (answer) this.setData({ answerState: answer.state, notice: '' });
    },

    enterObservation(event: WechatMiniprogram.CustomEvent): void {
      const { view, sent } = this.data;
      const statement: unknown = event.detail?.value;
      if (!sent && view.kind === 'available' && view.action?.operation === 'REPORT_WAIT_OBSERVATION'
        && typeof statement === 'string') {
        this.setData({ statement: statement.slice(0, maxTextLength), notice: '' });
      }
    },

    submitObservation(): void {
      const { view, sent, answerState, statement } = this.data;
      if (sent || view.kind !== 'available' || view.action?.operation !== 'REPORT_WAIT_OBSERVATION') return;
      const text = statement.trim();
      if (!answerState || (answerState === 'OBSERVED_CHANGE' && !text)) {
        this.setData({ notice: answerState ? '请写下你观察到的变化。' : '请选择你这次的观察情况。' });
        return;
      }
      const answer: ObservationAnswer = answerState === 'OBSERVED_CHANGE' || text
        ? { state: answerState, statement: text } : { state: answerState };
      this.emitDecision({ operation: 'REPORT_WAIT_OBSERVATION', answer });
    },

    reviewResume(): void {
      const { view, sent } = this.data;
      if (!sent && view.kind === 'available' && view.action?.operation === 'RESUME_AFTER_INFORMATION') {
        this.setData({ confirmingResume: true });
      }
    },

    cancelResume(): void {
      this.setData({ confirmingResume: false });
    },

    submitResume(): void {
      const { view, sent, confirmingResume } = this.data;
      if (!sent && confirmingResume && view.kind === 'available' && view.action?.operation === 'RESUME_AFTER_INFORMATION') {
        this.emitDecision({ operation: 'RESUME_AFTER_INFORMATION' });
      }
    },

    emitDecision(decision: ReviewWaitFormDecision): void {
      this.setData({ sent: true, notice: '' });
      this.triggerEvent('decision', decision);
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
});
