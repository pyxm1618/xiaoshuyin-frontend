import type { Transport } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import { createFirstAnswerScreen } from './answer';
import type { AnswerView, RequestAnswerDeletion } from './answer';

const screens = new WeakMap<object, ReturnType<typeof createFirstAnswerScreen>>();

Component({
  data: { view: { kind: 'hidden' } as AnswerView },

  methods: {
    configure(
      transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, requestDeletion?: RequestAnswerDeletion,
    ): void {
      this.clear();
      const screen = createFirstAnswerScreen(transport, context, locator, view => this.setData({ view }), createKey, requestDeletion);
      screens.set(this, screen);
      void screen.open();
    },
    updateAnswer(event: WechatMiniprogram.CustomEvent): void {
      const value: unknown = event.detail?.value;
      if (typeof value === 'string') screens.get(this)?.setDraft(value);
    },
    chooseAnswerOption(): void { screens.get(this)?.chooseOption(); },
    submitAnswer(): void { void screens.get(this)?.submit(); },
    chooseDeletion(): void { screens.get(this)?.chooseDeletion(); },
    cancelDeletion(): void { screens.get(this)?.cancelDeletion(); },
    submitDeletion(): void { void screens.get(this)?.submitDeletion(); },
    closeAnswer(): void { this.clear(); },
    clear(): void {
      screens.get(this)?.clear();
      screens.delete(this);
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
