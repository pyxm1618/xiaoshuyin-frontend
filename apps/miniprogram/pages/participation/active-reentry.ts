import type { Transport, TransportSignal } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import type { ChildParticipationSession } from '../family-entry/session';
import { createParticipationScreen } from './screen';
import { privateReplyLimit } from './private-reply';
import type { ParticipationView } from './screen';

export interface ActiveReentryComponent {
  configure(transport: Transport, session: ChildParticipationSession, onSessionLost: () => void): void;
  clear(): void;
}

type Stage = 'loading' | 'empty' | 'ambiguous' | 'active' | 'confirm' | 'submitting'
  | 'withdrawn' | 'unavailable' | 'unknown' | 'unconfirmed' | 'agreement-recovery' | 'private-reply';

type ActiveDiscovery = { kind: 'selected'; id: string } | { kind: 'empty' | 'ambiguous' | 'unknown' | 'lost' };

function projectStage(view: ParticipationView): Stage {
  switch (view.kind) {
    case 'state': return view.state === 'ACTIVE' ? 'active' : view.state === 'WITHDRAWN' ? 'withdrawn' : 'unavailable';
    case 'confirm':
    case 'loading':
    case 'submitting':
    case 'unconfirmed':
    case 'agreement-recovery':
    case 'private-reply':
    case 'unknown': return view.kind;
    default: return 'unavailable';
  }
}

function createReentry(
  transport: Transport,
  session: ChildParticipationSession,
  present: (stage: Stage, view?: ParticipationView) => void,
  onSessionLost: () => void,
) {
  const owner = createRequestOwner();
  let selected: { id: string; screen: ReturnType<typeof createParticipationScreen> } | undefined;
  let reading = false;

  function resetSelection(): void {
    const previous = selected;
    selected = undefined;
    previous?.screen.clear();
  }

  async function readSelectableParticipation(signal = owner.signal): Promise<ActiveDiscovery> {
    const response = await transport.request('/api/v1/participations/self/active', 'get', {
      bearerToken: session.bearerToken,
      signal,
    });
    if (!owner.active || signal.cancelled) return { kind: 'lost' };
    if (response.kind === 'http' && response.status === 401) {
      onSessionLost();
      return { kind: 'lost' };
    }
    if (response.kind !== 'data') return { kind: 'unknown' };

    const { participationIds } = response.data;
    const [id] = participationIds;
    if (id === undefined || participationIds.length !== 1) {
      return { kind: id === undefined ? 'empty' : 'ambiguous' };
    }
    return { kind: 'selected', id };
  }

  function presentUnavailableDiscovery(discovery: Exclude<ActiveDiscovery, { kind: 'selected' }>): void {
    if (discovery.kind === 'lost') return;
    if (discovery.kind !== 'unknown') resetSelection();
    present(discovery.kind);
  }

  async function verifyParticipationSelection(id: string, signal?: TransportSignal): Promise<'current' | 'changed' | 'unknown'> {
    const previous = selected;
    if (!owner.active || previous?.id !== id || signal?.cancelled) return 'changed';
    const discovery = await readSelectableParticipation(signal);
    if (!owner.active || selected !== previous || signal?.cancelled) return 'changed';
    if (discovery.kind === 'unknown') return 'unknown';
    if (discovery.kind !== 'selected') {
      presentUnavailableDiscovery(discovery);
      return 'changed';
    }
    if (discovery.id === id) return 'current';
    resetSelection();
    present('unavailable');
    return 'changed';
  }

  async function refresh(): Promise<void> {
    if (!owner.active || reading) return;
    reading = true;
    present('loading');
    try {
      const discovery = await readSelectableParticipation();
      if (!owner.active) return;
      if (discovery.kind !== 'selected') { presentUnavailableDiscovery(discovery); return; }
      const { id } = discovery;
      if (selected?.id !== id) {
        resetSelection();
        const screen = createParticipationScreen(
          transport,
          { session, participationId: id, activeReentry: { onSessionLost, verifyParticipationSelection } },
          view => { if (owner.active && view.kind !== 'hidden') present(projectStage(view), view); },
          () => {},
          createKey,
        );
        selected = { id, screen };
      }
      await selected.screen.refresh();
    } finally {
      reading = false;
    }
  }

  async function confirmWithdrawal(): Promise<void> {
    const selection = selected;
    if (!owner.active || reading || !selection) return;
    reading = true;
    present('loading');
    try {
      const discovery = await readSelectableParticipation();
      if (!owner.active) return;
      if (discovery.kind !== 'selected') { presentUnavailableDiscovery(discovery); return; }
      if (discovery.id !== selection.id) {
        resetSelection();
        present('unavailable');
        return;
      }
      await selection.screen.confirm();
    } finally {
      reading = false;
    }
  }

  return {
    refresh,
    chooseWithdrawal() { selected?.screen.choose('withdraw'); },
    confirmWithdrawal,
    currentScreen: () => reading ? undefined : selected?.screen,
    cancelPrivateReplyCheck() { resetSelection(); return refresh(); },
    clear() { owner.cancel(); resetSelection(); },
  };
}

const reentries = new WeakMap<object, ReturnType<typeof createReentry>>();

Component({
  data: { stage: 'loading' as Stage, view: null as ParticipationView | null, privateReplyLimit },
  methods: {
    configure(transport: Transport, session: ChildParticipationSession, onSessionLost: () => void): void {
      this.clear();
      const reentry = createReentry(transport, session,
        (stage, view) => this.setData({ stage, view: view ?? null }), onSessionLost);
      reentries.set(this, reentry);
      void reentry.refresh();
    },
    reload(): void {
      const { stage, view } = this.data;
      if (stage === 'loading' || stage === 'submitting' || stage === 'agreement-recovery' || stage === 'private-reply'
        || (view?.kind === 'state' && (view.agreement?.kind === 'loading'
          || view.agreementStatus === 'retry-confirm'))) return;
      void reentries.get(this)?.refresh();
    },
    chooseWithdrawal(): void {
      if (this.data.stage === 'active') reentries.get(this)?.chooseWithdrawal();
    },
    confirmWithdrawal(): void {
      if (this.data.stage === 'confirm') void reentries.get(this)?.confirmWithdrawal();
    },
    openAgreement(): void { void reentries.get(this)?.currentScreen()?.openAgreement(); },
    chooseAgreementSignature(): void { reentries.get(this)?.currentScreen()?.chooseAgreementSignature(); },
    cancelAgreementSignature(): void { reentries.get(this)?.currentScreen()?.cancelAgreementSignature(); },
    recheckAgreementSignature(): void { void reentries.get(this)?.currentScreen()?.recheckAgreementSignature(); },
    cancelAgreementRetry(): void { reentries.get(this)?.currentScreen()?.cancelAgreementRetry(); },
    submitAgreementSignature(): void { void reentries.get(this)?.currentScreen()?.submitAgreementSignature(); },
    closeAgreement(): void {
      const reentry = reentries.get(this);
      const { view } = this.data;
      if (view?.kind === 'agreement-recovery' && !view.pendingSignature) {
        void reentry?.refresh();
        return;
      }
      reentry?.currentScreen()?.closeAgreement();
    },
    openPrivateReply(): void {
      const { stage, view } = this.data;
      if (stage === 'active' && view?.kind === 'state' && view.canOpenPrivateReply && !view.agreement) {
        void reentries.get(this)?.currentScreen()?.openPrivateReply();
      }
    },
    startPrivateReply(): void { reentries.get(this)?.currentScreen()?.startPrivateReply(); },
    editPrivateReply(event: WechatMiniprogram.Input): void {
      reentries.get(this)?.currentScreen()?.editPrivateReply(event.detail.value);
    },
    submitPrivateReply(): void { void reentries.get(this)?.currentScreen()?.submitPrivateReply(); },
    recheckPrivateReplyReceipt(): void { void reentries.get(this)?.currentScreen()?.recheckPrivateReplyReceipt(); },
    closePrivateReply(): void {
      const reentry = reentries.get(this);
      const { view } = this.data;
      if (view?.kind === 'private-reply' && view.reply.kind === 'checking') {
        void reentry?.cancelPrivateReplyCheck();
        return;
      }
      reentry?.currentScreen()?.closePrivateReply(reentry.refresh);
    },
    clear(): void {
      reentries.get(this)?.clear();
      reentries.delete(this);
      this.setData({ stage: 'loading', view: null });
    },
  },
  lifetimes: {
    detached(): void { this.clear(); },
  },
  pageLifetimes: {
    hide(): void { this.clear(); },
  },
});
