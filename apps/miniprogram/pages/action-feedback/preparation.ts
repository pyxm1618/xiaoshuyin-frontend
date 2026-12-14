import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createKey } from './command-key';
import { selfAssessmentOptions, selfAssessmentQuestions } from './preparation-content';
import type { Answers } from './preparation-content';
import { readPreparation, savePreparation as submitPreparation } from './preparation-reader';
import type { Preparation, PreparationIntent } from './preparation-reader';

type View = Preparation | { kind: 'hidden' | 'ready' | 'loading' | 'retry' | 'changed' };
type Binding = {
  transport: Transport; context: AuthorisedReadContext; locator: CaseLocator; owner?: RequestOwner; busy?: boolean;
  intent?: PreparationIntent; commit?: { revision: number; artifact?: string };
};
const bindings = new WeakMap<object, Binding>();
const blankAnswers: Answers = {
  emotionAttention: 'NOT_COLLECTED', negotiatedAgreement: 'NOT_COLLECTED', trustsAgreement: 'NOT_COLLECTED',
  familyCoordination: 'NOT_COLLECTED', parentEmotionFluctuation: 'NOT_COLLECTED', keepsPromises: 'NOT_COLLECTED',
};

Component({
  data: { view: { kind: 'hidden' } as View, questions: selfAssessmentQuestions, options: selfAssessmentOptions,
    questionIndex: 0, answers: blankAnswers, assessing: false, reviewOpen: false, message: '' },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },
    async openPreparation(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const binding = bindings.get(this);
      const code: unknown = event.currentTarget.dataset.node;
      if (!binding || binding.busy || binding.intent || (code !== 'A3000' && code !== 'A3001')) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, questionIndex: 0, answers: blankAnswers, assessing: false, reviewOpen: false, message: '' });
      const view = await readPreparation(binding.transport, binding.context, binding.locator, code, owner.signal);
      if (owner.active) this.setData({ view, assessing: view.kind === 'step' && view.node === 'A3000'
        && view.maySubmit && view.artifactIds.length === 0 });
    },
    startAssessment(): void {
      const view = this.data.view;
      if (view.kind === 'step' && view.node === 'A3000' && view.maySubmit) {
        this.setData({ questionIndex: 0, assessing: true, reviewOpen: false, answers: blankAnswers, message: '' });
      }
    },
    openReview(): void {
      const { view, assessing } = this.data;
      if (view.kind === 'step' && view.node === 'A3000' && view.maySubmit && assessing && !bindings.get(this)?.busy) {
        this.setData({ reviewOpen: true });
      }
    },
    closeReview(): void {
      this.setData({ reviewOpen: false });
    },
    showQuestion(event: WechatMiniprogram.BaseEvent): void {
      const index = event.currentTarget.dataset.index;
      if (this.data.assessing && Number.isInteger(index) && selfAssessmentQuestions[index]) {
        this.setData({ questionIndex: index, reviewOpen: false });
      }
    },
    answerQuestion(event: WechatMiniprogram.RadioGroupChange): void {
      const view = this.data.view;
      const question = selfAssessmentQuestions.find(item => item.key === event.currentTarget.dataset.question);
      const answer = selfAssessmentOptions.find(item => item.value === event.detail.value);
      if (view.kind !== 'step' || view.node !== 'A3000' || !view.maySubmit || !this.data.assessing || this.data.reviewOpen || bindings.get(this)?.busy || !question || !answer) return;
      this.setData({ answers: { ...this.data.answers, [question.key]: answer.value }, message: '' });
    },
    async savePreparation(): Promise<void> {
      const binding = bindings.get(this);
      const { view, answers } = this.data;
      if (!binding || binding.busy || binding.intent || view.kind !== 'step' || !view.maySubmit) return;
      if (view.node === 'A3000' && !this.data.assessing) return;
      if (view.node === 'A3000' && Object.values(answers).every(answer => answer === 'NOT_COLLECTED')) {
        this.setData({ message: '请选择至少一项回答，也可以选择不愿回答。' });
        return;
      }
      binding.busy = true;
      const key = await createKey();
      binding.busy = false;
      if (bindings.get(this) !== binding) return;
      if (!key) {
        this.setData({ message: '当前设备无法安全提交。' });
        return;
      }
      binding.intent = { node: view.node, revision: view.revision, targetPersonId: view.targetPersonId, key,
        response: view.node === 'A3000' ? { kind: 'SELF_ASSESSMENT', answers } : { kind: 'COMMUNICATION_PREP', action: 'ACKNOWLEDGED' } };
      await this.sendPreparation();
    },
    async sendPreparation(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy || !binding.intent) return;
      const { transport, context, locator, intent, commit } = binding;
      binding.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, questionIndex: 0, answers: blankAnswers, assessing: false, reviewOpen: false, message: '' });
      const result = await submitPreparation(transport, context, locator, intent, owner.signal, commit);
      binding.busy = false;
      if (!owner.active) return;
      if (result.kind === 'uncertain') {
        if (result.commit) binding.commit = result.commit;
        this.setData({ view: { kind: 'retry' } });
        return;
      }
      delete binding.intent;
      delete binding.commit;
      if (result.kind === 'recorded') {
        this.setData({ view: result.step, message: intent.node === 'A3000' ? '已核对这次家长自评。' : '已记录阅读确认。' });
      } else {
        this.setData({ view: { kind: result.kind === 'changed' ? 'changed' : 'unavailable' } });
      }
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, questionIndex: 0, answers: blankAnswers, assessing: false, reviewOpen: false, message: '' });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
