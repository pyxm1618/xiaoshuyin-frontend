import type { Transport } from '../../transport/index';
import type { ParticipationEntry, ParticipationView } from './screen';
import { createParticipationScreen } from './screen';
import { createInviteBinding } from './binding';
import type { BindingView } from './binding';
import { privateReplyLimit } from './private-reply';
import { drawPairingQr, pairingQrSize } from './pairing-qr';

const screens = new WeakMap<object, ReturnType<typeof createParticipationScreen>>();
const bindings = new WeakMap<object, ReturnType<typeof createInviteBinding>>();

// Page navigation may preserve a current child session. Leaving the WeChat app
// foreground ends this continuation, including any transition to account switching.
const returnWindowMs = 10 * 60 * 1000;
let observingAppHide = false;
let foregroundGeneration = 0;
let continuationExpiry: ReturnType<typeof setTimeout> | undefined;
let continuation: {
  inviteToken: string;
  participationId: string;
  session: NonNullable<ParticipationEntry['session']>;
  transport: Transport;
  expiresAt: number;
} | undefined;

function forgetContinuation(): void {
  if (continuationExpiry !== undefined) clearTimeout(continuationExpiry);
  continuationExpiry = undefined;
  continuation = undefined;
}

function observeAppHide(): boolean {
  if (observingAppHide) return true;
  if (typeof wx.onAppHide !== 'function') return false;
  wx.onAppHide(() => {
    foregroundGeneration++;
    forgetContinuation();
  });
  observingAppHide = true;
  return true;
}

function createDecisionKey(): Promise<string | undefined> {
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

function readWeChatCode(): Promise<string | undefined> {
  return new Promise(resolve => {
    wx.login({
      success: ({ code }) => resolve(code),
      fail: () => resolve(undefined),
    });
  });
}

Component({
  data: {
    view: { kind: 'hidden' } as ParticipationView,
    bindingView: { kind: 'idle' } as BindingView,
    canVerify: false,
    privateReplyLimit,
    pairingQrSize,
    pairingText: '',
  },
  methods: {
    configure(transport: Transport, entry: ParticipationEntry): void {
      this.clear();
      const { inviteToken, participationId, session } = entry;
      const canResume = observeAppHide();
      const generation = foregroundGeneration;
      if (continuation && (!canResume || continuation.expiresAt <= Date.now()
        || continuation.inviteToken !== inviteToken || session && session !== continuation.session)) {
        forgetContinuation();
      }
      const returning = session ? undefined : continuation;
      const currentEntry = returning
        ? { participationId: returning.participationId, session: returning.session }
        : entry;
      const screen = createParticipationScreen(
        returning?.transport ?? transport,
        currentEntry,
        view => {
          if (generation !== foregroundGeneration) return;
          if (canResume && session && participationId && inviteToken && view.kind === 'state' && view.state === 'ACTIVE') {
            forgetContinuation();
            continuation = { transport, inviteToken, participationId, session, expiresAt: Date.now() + returnWindowMs };
            continuationExpiry = setTimeout(forgetContinuation, returnWindowMs);
          } else if (continuation && continuation.inviteToken === inviteToken
            && (view.kind === 'unavailable' || view.kind === 'state' && view.state !== 'ACTIVE')) {
            forgetContinuation();
          }
          this.setData({ view });
        },
        () => this.triggerEvent('leave'),
        createDecisionKey,
      );
      screens.set(this, screen);
      if (inviteToken && !currentEntry.session) {
        const binding = createInviteBinding(
          transport, inviteToken, bindingView => {
            this.setData({ bindingView, pairingText: '' }, () => {
              if (bindings.get(this) !== binding) return;
              const material = binding.readVisiblePairing();
              if (bindingView.kind === 'waiting' && bindingView.pairingVisible && material
                && typeof wx.createCanvasContext === 'function') {
                const canvas = wx.createCanvasContext('onsite-pairing-qr', this);
                drawPairingQr(canvas, material);
              }
            });
          },
          (bound, id) => this.configure(transport, { inviteToken, session: bound, participationId: id }),
          readWeChatCode, createDecisionKey,
        );
        bindings.set(this, binding);
      }
      this.setData({ canVerify: bindings.has(this) });
      void screen.refresh();
    },
    verifyIdentity(): void {
      if (this.data.view.kind === 'preview') void bindings.get(this)?.start();
    },
    affirmIdentity(): void { void bindings.get(this)?.affirm(); },
    rejectIdentity(): void { void bindings.get(this)?.reject(); },
    checkIdentity(): void { void bindings.get(this)?.check(); },
    showPairing(): void {
      if (this.data.view.kind === 'preview') bindings.get(this)?.showPairing();
    },
    showPairingText(): void {
      const material = bindings.get(this)?.readVisiblePairing();
      if (material) this.setData({ pairingText: material });
    },
    hidePairing(): void { bindings.get(this)?.hidePairing(); },
    refresh(): void { void screens.get(this)?.refresh(); },
    openAgreement(): void { void screens.get(this)?.openAgreement(); },
    chooseAgreementSignature(): void { screens.get(this)?.chooseAgreementSignature(); },
    cancelAgreementSignature(): void { screens.get(this)?.cancelAgreementSignature(); },
    recheckAgreementSignature(): void { void screens.get(this)?.recheckAgreementSignature(); },
    cancelAgreementRetry(): void { screens.get(this)?.cancelAgreementRetry(); },
    submitAgreementSignature(): void { void screens.get(this)?.submitAgreementSignature(); },
    closeAgreement(): void { screens.get(this)?.closeAgreement(); },
    openPrivateReply(): void { void screens.get(this)?.openPrivateReply(); },
    startPrivateReply(): void { screens.get(this)?.startPrivateReply(); },
    editPrivateReply(event: WechatMiniprogram.Input): void {
      screens.get(this)?.editPrivateReply(event.detail.value);
    },
    submitPrivateReply(): void { void screens.get(this)?.submitPrivateReply(); },
    closePrivateReply(): void { screens.get(this)?.closePrivateReply(); },
    accept(): void { screens.get(this)?.choose('accept'); },
    decline(): void { screens.get(this)?.choose('decline'); },
    withdraw(): void { screens.get(this)?.choose('withdraw'); },
    confirm(): void { void screens.get(this)?.confirm(); },
    leave(): void {
      bindings.get(this)?.clear();
      bindings.delete(this);
      screens.get(this)?.leave();
      screens.delete(this);
    },
    clear(): void {
      bindings.get(this)?.clear();
      bindings.delete(this);
      screens.get(this)?.clear();
      screens.delete(this);
    },
  },
  lifetimes: {
    detached(): void { this.clear(); },
  },
  pageLifetimes: {
    hide(): void { this.clear(); },
  },
});
