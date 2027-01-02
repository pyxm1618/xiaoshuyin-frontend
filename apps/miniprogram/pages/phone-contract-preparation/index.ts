import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { isTermField, termFields } from '../phone-contract/terms';
import { createFirstDraft, firstDraftTerms, readFirstDraftBasis } from './first-draft';
import type { DraftInput, FirstDraftState } from './first-draft';
import { createKey } from '../action-feedback/command-key';
import { isToolCode, preparationTools, readContractSupervision, readPreparationTool, submitPreparationTool, toolResponse } from './tools';
import type { ToolView } from './tools';
import { createRoleplay } from './roleplay';
import type { RoleplayState } from './roleplay';
import { submitQuiz } from './quiz';
import type { RequestOwner } from '../../transport/lifecycle';
import type { ContractReviewTarget } from '../family-review/reader';
import type { CaseLocator } from '../family-entry/journey';
import { canReadPhoneContracts } from '../phone-contract/reader';
import type { PhoneContractContext } from '../phone-contract/reader';
import { readContractPreparation } from './reader';
import type { PreparationView } from './reader';

type Panel = { kind: 'hidden' | 'ready' | 'loading' | 'roleplay' | 'tools' | 'first-draft' } | PreparationView;
type ToolReturn = {
  snapshot: Extract<ToolView, { kind: 'ready' | 'read-only' }>;
  toolChoice: string; toolText: string; toolExtra: string;
};
type Binding = { supervisionContract?: ContractReviewTarget; toolReturn?: ToolReturn; transport: Transport; context: PhoneContractContext; locator: CaseLocator; owner?: RequestOwner; roleplay?: ReturnType<typeof createRoleplay> };
const emptyQuiz = { quizFocus: 0, answers: [] as (boolean | null)[], quizStatus: '' };
const emptyRoleplay = { practice: { kind: 'unavailable' } as RoleplayState, practiceInput: '' };
const emptyTools = { toolView: { kind: 'unavailable' } as ToolView, toolChoice: '', toolText: '',
  toolExtra: '', fromActiveContract: false, toolStatus: '', canAcknowledge: false, hasToolReturn: false };
const emptyFirstDraft = { firstDraft: { kind: 'unavailable' } as FirstDraftState, firstDraftInput: {} as DraftInput,
  firstDraftIncomplete: false };
const bindings = new WeakMap<object, Binding>();

Component({
  data: { view: { kind: 'hidden' } as Panel, section: '', sourceOpen: false, ...emptyQuiz, ...emptyRoleplay, ...emptyTools, ...emptyFirstDraft, preparationTools, termFields, showFirstDraft: false },

  methods: {
    configure(transport: Transport, context: PhoneContractContext, locator: CaseLocator): void {
      this.clear();
      if (!canReadPhoneContracts(context, locator)) return;
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' }, showFirstDraft: !context.readOnly });
    },

    async openPreparation(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const step: unknown = event.currentTarget.dataset.step;
      if (step !== 'understanding' && step !== 'template' && step !== 'examples') return;
      const binding = bindings.get(this);
      if (!binding) return;
      const { toolView, toolChoice, toolText, toolExtra, toolStatus } = this.data;
      if (step === 'examples' && this.data.view.kind === 'tools'
        && (toolView.kind === 'ready' || toolView.kind === 'read-only') && toolStatus !== 'submitting') {
        binding.toolReturn = { snapshot: toolView, toolChoice, toolText, toolExtra };
      } else if (step !== 'examples') delete binding.toolReturn;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, section: '', sourceOpen: false, ...emptyQuiz, ...emptyRoleplay, ...emptyTools, ...emptyFirstDraft });
      const view = await readContractPreparation(binding.transport, binding.context, binding.locator, step, owner.signal);
      if (owner.active) this.setData({ view, hasToolReturn: !!binding.toolReturn, canAcknowledge: view.kind === 'template' && !binding.context.readOnly, answers: view.kind === 'understanding' && view.quiz
        ? view.questions.map(() => null) : [] });
    },

    async openFirstDraft(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !this.data.showFirstDraft) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'first-draft' }, ...emptyQuiz, ...emptyRoleplay, ...emptyTools,
        ...emptyFirstDraft, firstDraft: { kind: 'loading' } });
      const draft = await readFirstDraftBasis(binding.transport, binding.context, binding.locator, owner.signal);
      if (owner.active) this.setData({ firstDraft: draft });
    },

    updateFirstDraft(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      const field: unknown = event.currentTarget.dataset.field;
      if (this.data.firstDraft.kind === 'ready' && isTermField(field)) {
        this.setData({ firstDraftInput: { ...this.data.firstDraftInput, [field]: event.detail.value }, firstDraftIncomplete: false });
      }
    },

    async saveFirstDraft(): Promise<void> {
      const binding = bindings.get(this);
      const { view, firstDraft, firstDraftInput } = this.data;
      if (!binding || view.kind !== 'first-draft' || firstDraft.kind !== 'ready') return;
      const terms = firstDraftTerms(firstDraftInput);
      if (!terms) { this.setData({ firstDraftIncomplete: true }); return; }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ firstDraft: { kind: 'loading' }, firstDraftIncomplete: false });
      const result = await createFirstDraft(binding.transport, binding.context, binding.locator,
        firstDraft, terms, createKey, owner.signal);
      if (owner.active) this.setData({ firstDraft: result, firstDraftInput: {} });
    },

    async acknowledgeTemplate(): Promise<void> {
      const binding = bindings.get(this);
      const { view, toolStatus } = this.data;
      if (!binding || !this.data.canAcknowledge || view.kind !== 'template' || toolStatus === 'submitting') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      const { transport, context, locator } = binding;
      this.setData({ toolStatus: 'submitting' });
      const template = await readContractPreparation(transport, context, locator, 'template', owner.signal);
      if (!owner.active) return;
      if (template.kind !== 'template' || template.version !== view.version || template.sourceText !== view.sourceText) {
        this.setData({ view: template, toolStatus: 'changed', canAcknowledge: false });
        return;
      }
      const node = await readPreparationTool(transport, context, locator, 'A4002', owner.signal);
      if (!owner.active) return;
      const status = node.kind === 'ready'
        ? await submitPreparationTool(transport, context, locator, node,
          { action: 'ACKNOWLEDGE_TEMPLATE', contentVersion: template.version }, createKey, owner.signal)
        : node.kind === 'read-only' && node.saved ? 'saved' : 'changed';
      if (owner.active) this.setData({ toolStatus: status, canAcknowledge: status !== 'saved' });
    },

    async openContractSupervision(contract: ContractReviewTarget): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      binding.supervisionContract = contract;
      this.setData({ view: { kind: 'tools' }, ...emptyTools, fromActiveContract: true,
        toolView: { kind: 'loading' }, ...emptyRoleplay, ...emptyQuiz, ...emptyFirstDraft });
      const toolView = await readContractSupervision(binding.transport, binding.context, binding.locator, contract, owner.signal);
      if (owner.active) this.setData({ toolView });
    },

    returnToContract(): void {
      const contract = bindings.get(this)?.supervisionContract;
      if (!contract || !this.data.fromActiveContract) return;
      this.closePreparation();
      this.triggerEvent('returntoactivecontract', contract);
    },

    async openTool(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const code: unknown = event.currentTarget.dataset.code;
      const binding = bindings.get(this);
      if (!binding || (code !== 'A4004' && !isToolCode(code))) return;
      delete binding.supervisionContract;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'tools' }, ...emptyTools, toolView: { kind: 'loading' }, ...emptyRoleplay, ...emptyQuiz, ...emptyFirstDraft });
      const toolView = await readPreparationTool(binding.transport, binding.context, binding.locator, code, owner.signal);
      if (owner.active) this.setData({ toolView });
    },

    selectToolChoice(event: WechatMiniprogram.BaseEvent): void {
      const choice: unknown = event.currentTarget.dataset.choice;
      if (this.data.toolView.kind === 'ready' && this.data.toolStatus !== 'submitting' && typeof choice === 'string') {
        this.setData({ toolChoice: choice });
      }
    },

    writeToolText(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (this.data.toolView.kind === 'ready' && this.data.toolStatus !== 'submitting') this.setData({ toolText: event.detail.value });
    },
    writeToolExtra(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (this.data.toolView.kind === 'ready' && this.data.toolStatus !== 'submitting') this.setData({ toolExtra: event.detail.value });
    },

    async saveTool(): Promise<void> {
      const binding = bindings.get(this);
      const { toolView, toolStatus, toolChoice, toolText, toolExtra } = this.data;
      if (!binding || toolView.kind !== 'ready' || toolStatus === 'submitting') return;
      const response = toolResponse(toolView.code, toolChoice, toolText, toolExtra);
      if (!response) { this.setData({ toolStatus: 'incomplete' }); return; }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      const { transport, context, locator } = binding;
      this.setData({ toolStatus: 'submitting' });
      const contract = this.data.fromActiveContract ? binding.supervisionContract : undefined;
      if (contract) {
        const current = await readContractSupervision(transport, context, locator, contract, owner.signal);
        if (!owner.active) return;
        if (current.kind !== 'ready' || current.nodeRevision !== toolView.nodeRevision) {
          this.setData({ toolStatus: 'changed', toolView: { kind: 'unavailable' } });
          return;
        }
      }
      const status = await submitPreparationTool(transport, context, locator, toolView, response, createKey, owner.signal);
      if (!owner.active) return;
      const refreshed = await (contract ? readContractSupervision(transport, context, locator, contract, owner.signal)
        : readPreparationTool(transport, context, locator, toolView.code, owner.signal));
      if (owner.active) this.setData({ toolStatus: status, toolView: refreshed,
        ...(status === 'saved' ? { toolChoice: '', toolText: '', toolExtra: '' } : {}) });
    },

    async openRoleplay(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding) return;
      // The preparation menu remains available on the same mounted panel.
      // Re-opening this very practice is a read, not permission to create it again.
      if (this.data.view.kind === 'roleplay' && binding.owner?.active && binding.roleplay) {
        await binding.roleplay.open();
        return;
      }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      const practice = createRoleplay(binding.transport, binding.context, binding.locator, state => {
        if (owner.active) this.setData({ practice: state, ...(['unavailable', 'saved', 'saved-reference'].includes(state.kind) ? { practiceInput: '' } : {}) });
      }, createKey, owner.signal);
      binding.roleplay = practice;
      this.setData({ view: { kind: 'roleplay' }, ...emptyQuiz, ...emptyRoleplay, ...emptyTools, ...emptyFirstDraft });
      await practice.open();
    },

    startPractice(): void {
      if (this.data.view.kind === 'roleplay' && this.data.practice.kind === 'ready') void bindings.get(this)?.roleplay?.act({ kind: 'start' });
    },

    async refreshPractice(): Promise<void> {
      const binding = bindings.get(this);
      if (this.data.view.kind !== 'roleplay' || !binding?.owner?.active
        || (!['hold', 'open', 'read-pending'].includes(this.data.practice.kind)
          && !(this.data.practice.kind === 'unconfirmed' && this.data.practice.canCheckSelection))) return;
      await binding.roleplay?.open();
    },

    async resumePractice(): Promise<void> {
      const binding = bindings.get(this);
      if (this.data.view.kind !== 'roleplay' || this.data.practice.kind !== 'resume' || !binding?.owner?.active) return;
      await binding.roleplay?.resume();
    },

    async retryPractice(): Promise<void> {
      const binding = bindings.get(this);
      const practice = binding?.roleplay;
      if (!binding || !practice) return;
      const sent = await practice.retry();
      if (bindings.get(this) !== binding || binding.roleplay !== practice || !binding.owner?.active
        || this.data.view.kind !== 'roleplay' || this.data.practice.kind !== 'open'
        || typeof sent !== 'string') return;
      if (this.data.practiceInput.trim() === sent.trim()) this.setData({ practiceInput: '' });
    },

    updatePracticeInput(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (this.data.view.kind === 'roleplay' && this.data.practice.kind === 'open') this.setData({ practiceInput: event.detail.value });
    },

    async submitPracticeTurn(): Promise<void> {
      const binding = bindings.get(this);
      const practice = binding?.roleplay;
      if (!binding || this.data.view.kind !== 'roleplay' || this.data.practice.kind !== 'open' || !practice) return;
      const sent = await practice.act({ kind: 'turn', text: this.data.practiceInput });
      if (bindings.get(this) !== binding || binding.roleplay !== practice || !binding.owner?.active
        || this.data.view.kind !== 'roleplay' || this.data.practice.kind !== 'open'
        || typeof sent !== 'string') return;
      if (this.data.practiceInput.trim() === sent.trim()) this.setData({ practiceInput: '' });
    },

    ratePractice(event: WechatMiniprogram.BaseEvent): void {
      const { turnId, rating } = event.currentTarget.dataset;
      if (this.data.practice.kind === 'open' && typeof turnId === 'string' && typeof rating === 'number') {
        void bindings.get(this)?.roleplay?.act({ kind: 'rate', turnId, rating });
      }
    },

    selectPractice(event: WechatMiniprogram.BaseEvent): void {
      const { turnId } = event.currentTarget.dataset;
      if (this.data.practice.kind === 'open' && typeof turnId === 'string') {
        void bindings.get(this)?.roleplay?.act({ kind: 'select', turnId });
      }
    },

    focusQuizQuestion(event: WechatMiniprogram.BaseEvent): void {
      const { view } = this.data;
      const focus = event.currentTarget.dataset.focus;
      if (view.kind !== 'understanding' || typeof focus !== 'number' || !Number.isInteger(focus)
        || focus < -1 || focus >= view.questions.length) return;
      // -1 keeps every question visible for review without touching the answers.
      this.setData({ quizFocus: focus });
    },

    chooseAnswer(event: WechatMiniprogram.BaseEvent): void {
      const { question, option } = event.currentTarget.dataset;
      const { view, answers, quizStatus } = this.data;
      if (quizStatus === 'submitting' || view.kind !== 'understanding' || view.completed || !view.quiz
        || typeof question !== 'number' || !Number.isInteger(question) || question < 0 || question >= answers.length
        || typeof option !== 'number' || !Number.isInteger(option)) return;
      const value = view.quiz.optionValues[option];
      if (typeof value !== 'boolean') return;
      const changed = [...answers];
      changed[question] = value;
      this.setData({ answers: changed, quizStatus: '' });
    },

    async submitAnswers(): Promise<void> {
      const binding = bindings.get(this);
      const { view, answers, quizStatus } = this.data;
      if (!binding || binding.context.readOnly || quizStatus === 'submitting' || view.kind !== 'understanding'
        || view.completed || !view.quiz || answers.length !== 5 || answers.some(answer => typeof answer !== 'boolean')) return;
      const { transport, context, locator } = binding;
      const selected = view.quiz;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ quizStatus: 'submitting' });
      const current = await readContractPreparation(transport, context, locator, 'understanding', owner.signal);
      if (!owner.active) return;
      if (current.kind !== 'understanding' || current.completed || !current.quiz
        || JSON.stringify(current.quiz) !== JSON.stringify(selected)
        || JSON.stringify(current.questions) !== JSON.stringify(view.questions)
        || JSON.stringify(current.options) !== JSON.stringify(view.options)) {
        this.setData({ view: current, quizFocus: 0, answers: [null, null, null, null, null], quizStatus: 'changed' });
        return;
      }
      const key = await createKey();
      if (!owner.active) return;
      if (!key || context.readOnly) {
        this.setData({ quizStatus: 'not-submitted' });
        return;
      }
      const receipt = await submitQuiz(transport, context, locator, selected, answers as boolean[], key, owner.signal);
      if (!owner.active) return;
      const next = await readContractPreparation(transport, context, locator, 'understanding', owner.signal);
      if (!owner.active) return;
      const advanced = next.kind === 'understanding' && next.quiz?.targetPersonId === selected.targetPersonId
        && next.quiz.contentVersion === selected.contentVersion && next.quiz.nodeRevision > selected.nodeRevision
        && (next.completed || next.quiz.feedback.length > 0);
      this.setData({ view: next, quizFocus: -1, answers: [null, null, null, null, null],
        quizStatus: receipt === 'received' && !advanced ? 'unconfirmed' : receipt });
    },

    toggleSection(event: WechatMiniprogram.BaseEvent): void {
      const section: unknown = event.currentTarget.dataset.section;
      const view = this.data.view;
      if (view.kind !== 'template' || typeof section !== 'string'
        || !view.sections.some(item => item.code === section)) return;
      this.setData({ section: section === this.data.section ? '' : section });
    },

    toggleExample(event: WechatMiniprogram.BaseEvent): void {
      const id: unknown = event.currentTarget.dataset.id;
      const view = this.data.view;
      if (view.kind !== 'examples' || typeof id !== 'string'
        || !view.examples.some(item => item.id === id)) return;
      this.setData({ section: id === this.data.section ? '' : id });
    },

    async returnToTool(): Promise<void> {
      const binding = bindings.get(this);
      const saved = binding?.toolReturn;
      if (!binding || !saved || !this.data.hasToolReturn) return;
      delete binding.toolReturn;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'tools' }, section: '', sourceOpen: false,
        ...emptyTools, toolView: { kind: 'loading' } });
      const toolView = await readPreparationTool(binding.transport, binding.context, binding.locator, saved.snapshot.code, owner.signal);
      if (!owner.active) return;
      const sameDraft = toolView.kind === 'ready' && saved.snapshot.kind === 'ready'
        && toolView.targetPersonId === saved.snapshot.targetPersonId && toolView.nodeRevision === saved.snapshot.nodeRevision
        && toolView.scenePackageVersion === saved.snapshot.scenePackageVersion;
      this.setData({ toolView, ...(sameDraft
        ? { toolChoice: saved.toolChoice, toolText: saved.toolText, toolExtra: saved.toolExtra } : {}) });
    },

    closePreparation(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      delete binding.roleplay;
      delete binding.toolReturn;
      delete binding.supervisionContract;
      this.setData({ view: { kind: 'ready' }, section: '', sourceOpen: false, ...emptyQuiz, ...emptyRoleplay, ...emptyTools, ...emptyFirstDraft });
    },

    toggleSource(): void {
      if (this.data.view.kind === 'template') this.setData({ sourceOpen: !this.data.sourceOpen });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, section: '', sourceOpen: false, ...emptyQuiz, ...emptyRoleplay, ...emptyTools, ...emptyFirstDraft, showFirstDraft: false });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
