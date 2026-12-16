import type { Transport } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import { createFirstAnswerScreen } from './answer';
import type { AnswerView } from './answer';

const screens = new WeakMap<object, ReturnType<typeof createFirstAnswerScreen>>();

Component({
  data: { view: { kind: 'hidden' } as AnswerView },

  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, expected?: { targetPersonId: string; nodeRevision: number; scenePackageVersion: string }): void {
      this.clear();
      const screen = createFirstAnswerScreen(transport, context, locator, view => this.setData({ view }), createKey, undefined, expected);
      screens.set(this, screen);
      void screen.open();
    },
    updateAnswer(event: WechatMiniprogram.CustomEvent): void {
      const value: unknown = event.detail?.value;
      if (typeof value === 'string') screens.get(this)?.setDraft(value);
    },
    chooseAnswerOption(): void { screens.get(this)?.chooseOption(); },
    resolveReplacement(event: WechatMiniprogram.CustomEvent): void {
      const { token, action } = event.currentTarget.dataset;
      screens.get(this)?.resolveReplacement(token, action === 'replace');
    },
    mayLeave(forChoice = false): boolean {
      const { view } = this.data;
      if (view.kind === 'recorded') return !forChoice && !['confirm', 'submitting', 'unknown'].includes(view.deletion ?? '');
      if (view.kind === 'answer') return !view.draft && view.status !== 'submitting' && view.status !== 'unconfirmed';
      return view.kind === 'hidden';
    },
    checkAssessment(): void {
      if (this.data.view.kind === 'recorded' && this.mayLeave()) this.triggerEvent('checkassessment');
    },
    submitAnswer(): void { void screens.get(this)?.submit(); },
    chooseDeletion(): void { screens.get(this)?.chooseDeletion(); },
    cancelDeletion(): void { screens.get(this)?.cancelDeletion(); },
    submitDeletion(): void { void screens.get(this)?.submitDeletion(); },
    closeAnswer(): void {
      const { view } = this.data;
      if (view.kind === 'answer' && view.status !== 'submitting' && view.status !== 'unconfirmed') this.clear();
    },
    clear(): void {
      screens.get(this)?.clear();
      screens.delete(this);
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
