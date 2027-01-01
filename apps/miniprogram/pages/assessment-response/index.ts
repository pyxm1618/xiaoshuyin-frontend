import { readFreshInitialStatement } from '../initial-statement/fresh-statement';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import { answerAssessment } from './command';
import type { AnswerOutcome } from './command';
import { a1001Devices, a1001Fields, answerStateLabels, intakeResponse, initialFactsResponse, interviewResponse, timelineResponse, timelineTaskOptions } from './prompt';
import type { AssessmentPrompt, IntakeDraft, FactsDraft, InterviewDraft, TimelineDraft } from './prompt';

type InterviewFieldView = InterviewDraft[number] & { key: string; label: string; entryKind: 'DURATION_MINUTES_PER_DAY' | 'TEXT' | 'IMPACT'; stateIndex: number };
type Panel = AnswerOutcome | { kind: 'hidden' | 'submitting' } | { kind: 'summary'; notice: string }
  | { kind: 'interview' | 'facts'; fields: InterviewFieldView[]; stateLabels: string[]; notice: string; recoveryCorrection?: true; concern?: string; purpose?: string;
      deviceOptions: { value: string; label: string; selected: boolean }[]; age: string }
  | { kind: 'timeline'; date: string; tasks: { key: string; label: string; days: string }[]; notice: string }
  | { kind: 'intake'; question: string; multi: boolean; correcting: boolean; notice: string; canSubmit: boolean;
      options: { value: string; label: string; selected: boolean }[] }
  | { kind: 'question'; question: string; options: string[]; selected: number; notice: string; explicitIntent: boolean };
type Binding = { transport: Transport; context: AuthorisedReadContext; prompt: AssessmentPrompt; beginChoice?: () => boolean; owner?: RequestOwner };
const bindings = new WeakMap<object, Binding>();

Component({
  data: { view: { kind: 'hidden' } as Panel },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, prompt: AssessmentPrompt, beginChoice?: () => boolean): void {
      this.clear();
      bindings.set(this, { transport, context, prompt, ...(beginChoice ? { beginChoice } : {}) });
      if (prompt.kind === 'intake') {
        const reasons = Object.entries(answerStateLabels).map(([value, label]) => ({ value, label }));
        this.setData({ view: { kind: 'intake', question: prompt.question.text, multi: prompt.nodeCode === '01002',
          correcting: !!prompt.correction || !!prompt.previousRelationship, notice: '', canSubmit: false,
          options: [...prompt.question.options, ...reasons].map(item => ({ ...item, selected: false })) } });
      } else if (prompt.kind === 'choice') {
        if (!prompt.options.length) return;
        this.setData({ view: { kind: 'question', question: prompt.question,
          options: prompt.options.map(option => option.label), selected: -1, notice: '', explicitIntent: ['A2001', '01005', '01006', 'A1000'].includes(prompt.nodeCode) } });
      } else if (prompt.kind === 'summary') {
        this.setData({ view: { kind: 'summary', notice: '' } });
      } else if (prompt.kind === 'timeline') {
        this.setData({ view: { kind: 'timeline', date: '', tasks: timelineTaskOptions.map(task => ({ ...task, days: '' })), notice: '' } });
      } else {
        const stateLabels = prompt.kind === 'interview' ? prompt.interview.unresolvedStates.map(state => answerStateLabels[state])
          : Object.values(answerStateLabels);
        const fields = prompt.kind === 'interview' ? prompt.interview.fields : a1001Fields;
        const statement = prompt.kind === 'facts' && readFreshInitialStatement(context, prompt.caseId);
        this.setData({ view: { kind: prompt.kind, stateLabels: ['填写我了解的情况', ...stateLabels],
          fields: fields.map(field => ({ key: field.key, label: field.label, entryKind: field.kind,
            state: '', value: '', certainty: '', stateIndex: -1 })),
          ...(statement ? { concern: statement.concern, purpose: statement.purpose } : {}),
          ...(prompt.kind === 'facts' && prompt.recoveryCorrection ? { recoveryCorrection: true } : {}),
          deviceOptions: prompt.kind === 'facts' ? Object.entries(a1001Devices).map(([value, label]) => ({
            value, label, selected: false,
          })) : [],
          age: '', notice: '',
        } });
      }
    },
    toggleIntake(event: WechatMiniprogram.BaseEvent): void {
      const { view } = this.data;
      const index = event.currentTarget.dataset.index;
      if (view.kind !== 'intake' || !Number.isInteger(index) || !view.options[index]) return;
      const options = view.options.map((option, position) => ({ ...option, selected: position === index
        ? !option.selected : view.multi && index < 6 && position < 6 && option.selected }));
      const count = options.filter(item => item.selected).length;
      this.setData({ view: { ...view, options, canSubmit: count > 0 && count <= 2,
        notice: count > 2 ? '最多选两项，请取消多选的项。' : '' } });
    },
    choose(event: WechatMiniprogram.BaseEvent): void {
      const { view } = this.data;
      const selected: unknown = event.currentTarget.dataset.index;
      if (view.kind === 'question' && typeof selected === 'number' && Number.isInteger(selected) && view.options[selected]) {
        this.setData({ view: { ...view, selected, notice: '' } });
      }
    },
    setInterviewState(event: WechatMiniprogram.PickerChange): void {
      const binding = bindings.get(this);
      const stateIndex = Number(event.detail.value);
      if (!binding || (binding.prompt.kind !== 'interview' && binding.prompt.kind !== 'facts') || !Number.isInteger(stateIndex) || stateIndex < 0) return;
      const states = binding.prompt.kind === 'interview' ? binding.prompt.interview.unresolvedStates : Object.keys(answerStateLabels);
      const state = stateIndex === 0 ? 'KNOWN' : states[stateIndex - 1];
      if (state) this.updateInterviewField(event.currentTarget.dataset.index, { state, stateIndex, value: '', certainty: '' });
    },
    setInterviewText(event: WechatMiniprogram.CustomEvent): void {
      const value: unknown = event.detail?.value;
      if (typeof value === 'string') this.updateInterviewField(event.currentTarget.dataset.index, { value });
    },
    setCertainty(event: WechatMiniprogram.PickerChange): void {
      const selected = Number(event.detail.value);
      if (selected === 0 || selected === 1) this.updateInterviewField(event.currentTarget.dataset.index, {
        certainty: selected === 0 ? 'EXACT' : 'ESTIMATE',
      });
    },
    setImpact(event: WechatMiniprogram.PickerChange): void {
      const value = Number(event.detail.value);
      if (value === 0 || value === 1) this.updateInterviewField(event.currentTarget.dataset.index, {
        value: value === 0 ? 'YES' : 'NO',
      });
    },
    setDevices(event: WechatMiniprogram.CustomEvent): void {
      const { view } = this.data;
      const chosen: unknown = event.detail?.value;
      if (view.kind !== 'facts' || !Array.isArray(chosen)) return;
      this.setData({ view: { ...view, deviceOptions: view.deviceOptions.map(device => ({
        ...device, selected: chosen.includes(device.value),
      })), notice: '' } });
    },
    setAge(event: WechatMiniprogram.CustomEvent): void {
      const { view } = this.data;
      const age: unknown = event.detail?.value;
      if (view.kind === 'facts' && typeof age === 'string') this.setData({ view: { ...view, age, notice: '' } });
    },
    updateInterviewField(index: unknown, fields: Partial<InterviewFieldView>): void {
      const { view } = this.data;
      if ((view.kind !== 'interview' && view.kind !== 'facts') || typeof index !== 'number' || !Number.isInteger(index) || !view.fields[index]) return;
      this.setData({ view: { ...view, fields: view.fields.map((field, position) => position === index ? { ...field, ...fields } : field),
        notice: '' } });
    },
    setTimelineDate(event: WechatMiniprogram.PickerChange): void {
      const { view } = this.data;
      const date = event.detail.value;
      if (view.kind === 'timeline' && typeof date === 'string') this.setData({ view: { ...view, date, notice: '' } });
    },
    setTimelineDays(event: WechatMiniprogram.CustomEvent): void {
      const { view } = this.data;
      const key = event.currentTarget.dataset.key;
      const days = event.detail?.value;
      if (view.kind !== 'timeline' || typeof days !== 'string') return;
      this.setData({ view: { ...view, tasks: view.tasks.map(task => task.key === key ? { ...task, days } : task), notice: '' } });
    },
    async submit(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding) return;
      let input: IntakeDraft | number | InterviewDraft | FactsDraft | TimelineDraft | 'generate';
      if (view.kind === 'intake' && binding.prompt.kind === 'intake') {
        const answers = view.options.filter(item => item.selected).map(item => item.value);
        if (!intakeResponse(binding.prompt, answers)) return;
        input = { answers };
      } else if (view.kind === 'question' && binding.prompt.kind === 'choice' && binding.prompt.options[view.selected]) {
        if (binding.beginChoice && !binding.beginChoice()) {
          this.setData({ view: { ...view, notice: '请先处理原话草稿或提交结果。已记录回答时，请从回执核对当前评估。' } });
          return;
        }
        input = view.selected;
      } else if (view.kind === 'interview' && binding.prompt.kind === 'interview') {
        if (!interviewResponse(binding.prompt.interview, view.fields)) {
          this.setData({ view: { ...view, notice: '请逐项填写回答或选择暂时无法提供的原因。' } });
          return;
        }
        input = view.fields;
      } else if (view.kind === 'facts' && binding.prompt.kind === 'facts') {
        input = {
          age: view.age, fields: view.fields,
          devices: view.deviceOptions.filter(device => device.selected).map(device => device.value),
        };
        if (!initialFactsResponse(input)) {
          this.setData({ view: { ...view, notice: '请选择孩子在用的设备，并逐项填写或标明暂时无法提供的情况。年龄可留空。' } });
          return;
        }
      } else if (view.kind === 'timeline' && binding.prompt.kind === 'timeline') {
        input = { date: view.date, tasks: view.tasks };
        if (!timelineResponse(input)) {
          this.setData({ view: { ...view, notice: '请选择回顾日期，或填写至少一项有效的预计天数。' } });
          return;
        }
      } else if (view.kind === 'summary' && binding.prompt.kind === 'summary') {
        input = 'generate';
      } else return;
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'submitting' } });
      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ view: { ...view, notice: '暂时无法提交，请重试。' } });
        return;
      }
      const result = await answerAssessment(binding.transport, binding.context, binding.prompt, input, key, owner.signal);
      if (!owner.active) return;
      delete binding.owner;
      this.setData({ view: binding.prompt.kind === 'intake' && binding.prompt.previousRelationship && result.kind === 'recorded'
        ? { ...result, hasNext: false } : result });
    },
    reopen(): void {
      const { view } = this.data;
      const prompt = bindings.get(this)?.prompt;
      this.triggerEvent(prompt?.kind === 'intake' && prompt.previousRelationship ? 'assessmentprogress'
        : view.kind === 'recorded' && view.returnsHome ? 'assessmenthome'
        : view.kind === 'recorded' && view.document ? 'assessmentprogress' : 'continueassessment');
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' } });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
