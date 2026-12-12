import type { CaseLocator } from '../family-entry/journey';
import type { Transport } from '../../transport/index';
import type { CheckWriteAdmission, InitialStatementContext, StatementView } from './screen';
import { createInitialStatementScreen } from './screen';
import { getForegroundReceiptMemory } from './receipt-memory';

const receipts = getForegroundReceiptMemory();

function createKey(): Promise<string | undefined> {
  if (typeof wx.getRandomValues !== 'function') return Promise.resolve(undefined);
  return new Promise(resolve => {
    wx.getRandomValues({
      length: 16,
      success({ randomValues }) {
        resolve(Array.from(new Uint8Array(randomValues), byte => byte.toString(16).padStart(2, '0')).join(''));
      },
      fail() {
        resolve(undefined);
      },
    });
  });
}

function formatRecordedAt(recordedAt: string): string {
  const time = new Date(recordedAt);
  const hours = String(time.getHours()).padStart(2, '0');
  const minutes = String(time.getMinutes()).padStart(2, '0');
  return `${time.getFullYear()}年${time.getMonth() + 1}月${time.getDate()}日 ${hours}:${minutes}`;
}

Component({
  data: {
    view: { kind: 'hidden' } as StatementView,
    timeLabel: '',
  },

  methods: {
    configure(
      transport: Transport,
      context: InitialStatementContext,
      locator: CaseLocator,
      checkWriteAdmission: CheckWriteAdmission,
    ): void {
      this.clear();
      const screen = createInitialStatementScreen(
        transport, context, locator, checkWriteAdmission, receipts,
        view => this.setData({ view, timeLabel: view.kind === 'recorded' ? formatRecordedAt(view.recordedAt) : '' }),
        createKey,
        true,
      );
      screens.set(this, screen);
      void screen.open();
    },

    updateStatement(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      screens.get(this)?.edit(event.detail.value);
    },

    updatePurpose(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      screens.get(this)?.editPurpose(event.detail.value);
    },

    submitStatement(): void {
      void screens.get(this)?.submit();
    },

    checkStatement(): void {
      void screens.get(this)?.checkReceipt();
    },

    chooseDeletion(): void { screens.get(this)?.chooseDeletion(); },
    cancelDeletion(): void { screens.get(this)?.cancelDeletion(); },
    submitDeletion(): void { void screens.get(this)?.submitDeletion(); },

    forgetReceipt(): void {
      this.clear();
      void receipts.forget();
    },

    clear(): void {
      screens.get(this)?.clear();
      screens.delete(this);
    },
  },

  lifetimes: {
    detached(): void {
      this.clear();
    },
  },

  pageLifetimes: {
    hide(): void {
      this.clear();
    },
  },
});

const screens = new WeakMap<object, ReturnType<typeof createInitialStatementScreen>>();
