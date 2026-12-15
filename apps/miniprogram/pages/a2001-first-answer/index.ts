import type { PurposeView } from './model-purpose';
import type { Transport } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import { createFirstAnswerScreen } from './answer';
import type { AnswerView } from './answer';

const screens = new WeakMap<object, ReturnType<typeof createFirstAnswerScreen>>();

Component({
  data: { purpose: null as PurposeView | null, view: { kind: 'hidden' } as AnswerView },

  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      this.clear();
      const screen = createFirstAnswerScreen(transport, context, locator, view => this.setData({ view }), createKey,
        purpose => this.setData({ purpose }));
      screens.set(this, screen);
      void screen.open();
    },
    openPurpose() { return screens.get(this)?.model?.open(); },
    allowPurpose() { screens.get(this)?.model?.select('GRANTED'); },
    declinePurpose() { screens.get(this)?.model?.select('DECLINED'); },
    revokePurpose() { screens.get(this)?.model?.select('REVOKED'); },
    cancelPurpose() { screens.get(this)?.model?.cancel(); },
    confirmPurpose() { return screens.get(this)?.model?.confirm(); },
    closePurpose() { screens.get(this)?.model?.collapse(); },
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
