import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { adjustOptions, buildAllianceReport, reportFields, savedFields, stateOptions } from './alliance-report';
import type { AllianceReport } from './alliance-report';
import { createKey } from './command-key';
import { isTargetCode, isTargetJournalFull, readTargetStep, submitTargetStep } from './target-step';
import type { AllianceReviewTarget } from '../family-review/reader';
import type { TargetStep, TargetStepReceipt } from './target-step';

type View = TargetStep | { kind: 'hidden' | 'loading' | 'retry' | 'changed' };
type Intent = { view: Extract<TargetStep, { kind: 'step' }>; key: string; answer: string | AllianceReport;
  replay?: true; committed?: TargetStepReceipt };
type Binding = { transport: Transport; context: AuthorisedReadContext; locator: CaseLocator;
  owner?: RequestOwner; busy?: boolean; intent?: Intent };
const bindings = new WeakMap<object, Binding>();

const emptyForm = { fields: [] as ReturnType<typeof reportFields>, previousFields: [] as ReturnType<typeof savedFields>,
  states: {} as Record<string, number>, adjustIndex: 0 };

Component({
  data: { view: { kind: 'hidden' } as View, text: '', message: '', stateOptions, adjustOptions, ...emptyForm },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator });
    },
    configureIfUnbound(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      if (!bindings.has(this)) this.configure(transport, context, locator);
    },
    async openTarget(code: unknown, stage: unknown, exact?: AllianceReviewTarget): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy || binding.intent || !isTargetCode(code)
        || (stage !== 'define' && stage !== 'feasibility' && stage !== 'feedback' && stage !== 'help')) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, text: '', message: '', ...emptyForm });
      const view = await readTargetStep(binding.transport, binding.context, binding.locator, code, stage, owner.signal);
      if (owner.active && exact && view.kind === 'step' && (view.targetId !== exact.id
        || view.targetRevision !== exact.revision || view.selectionRevision !== exact.selectionRevision)) {
        this.setData({ view: { kind: 'changed' } });
        return;
      }
      if (owner.active) this.displayStep(view);
    },
    setTargetText(event: WechatMiniprogram.Input): void {
      this.setData({ text: event.detail.value, message: '' });
    },
    setFieldState(event: WechatMiniprogram.PickerChange): void {
      const key: unknown = event.currentTarget.dataset.field;
      const index = Number(event.detail.value);
      if (typeof key !== 'string' || !stateOptions[index] || !this.data.fields.some(field => field.key === key && field.hasState)) return;
      this.setData({ states: { ...this.data.states, [key]: index }, message: '' });
    },
    setAdjustment(event: WechatMiniprogram.PickerChange): void {
      const index = Number(event.detail.value);
      if (adjustOptions[index]) this.setData({ adjustIndex: index, message: '' });
    },
    displayStep(view: TargetStep, message = ''): void {
      if (view.kind !== 'step') {
        this.setData({ view, text: '', message, ...emptyForm });
        return;
      }
      const journalLimitMessage = isTargetJournalFull(view) ? '这份日志已保存 64 条记录，暂不能再添加。' : '';
      this.setData({ view, text: view.currentText ?? '', message: [message, journalLimitMessage].filter(Boolean).join(' '),
        states: {}, adjustIndex: 0,
        fields: reportFields(view.code, view.stage),
        previousFields: savedFields(view.code, view.stage, view.stage === 'feasibility' ? view.feasibility : view.progress),
      });
    },
    async saveTargetStep(event?: WechatMiniprogram.CustomEvent<{ value: Record<string, unknown> }>): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      const text = this.data.text.trim();
      if (!binding || binding.busy || binding.intent || view.kind !== 'step' || !view.maySubmit) return;
      if (view.stage === 'define' && (!text || text.length > 2000)) {
        this.setData({ message: '请输入你打算做的具体行动。' });
        return;
      }
      let answer: string | AllianceReport = text;
      if (view.stage === 'feasibility' || view.stage === 'feedback') {
        const report = buildAllianceReport(view.code, view.stage, event?.detail?.value ?? {}, this.data.states, this.data.adjustIndex);
        if (!report) {
          this.setData({ message: '请填写至少一项记录，或明确选择无法填写的状态。也请核对各栏的格式。' });
          return;
        }
        answer = report;
      }
      binding.busy = true;
      const key = await createKey();
      binding.busy = false;
      if (bindings.get(this) !== binding) return;
      if (!key) {
        this.setData({ message: '当前设备无法安全提交。' });
        return;
      }
      binding.intent = { view, key, answer };
      await this.sendTargetStep();
    },
    async sendTargetStep(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy || !binding.intent) return;
      const { transport, context, locator, intent } = binding;
      binding.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, text: '', message: '' });
      const result = await submitTargetStep(transport, context, locator, intent.view, intent.key, intent.answer, owner.signal, intent.committed, intent.replay);
      binding.busy = false;
      if (!owner.active) return;
      if (result.kind === 'uncertain') {
        if (result.committed) intent.committed = result.committed;
        if (result.replay) intent.replay = true;
        this.setData({ view: { kind: 'retry' } });
        return;
      }
      delete binding.intent;
      if (result.kind === 'saved') {
        const messages = { define: '已核对这版目标。', help: '已记录阅读帮助。',
          feasibility: '已核对这次可行性记录。', feedback: '已核对这次进展记录。' };
        this.displayStep(result.step, messages[result.step.stage]);
        this.triggerEvent?.('saved');
      } else {
        this.setData({ view: { kind: result.kind } });
      }
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, text: '', message: '', ...emptyForm });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
