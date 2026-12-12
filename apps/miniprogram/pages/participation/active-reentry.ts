import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import type { ChildParticipationSession } from '../family-entry/session';
import { createParticipationScreen } from './screen';
import type { ParticipationView } from './screen';

export interface ActiveReentryComponent {
  configure(transport: Transport, session: ChildParticipationSession, onSessionLost: () => void): void;
  clear(): void;
}

type Stage = 'loading' | 'empty' | 'ambiguous' | 'active' | 'confirm' | 'submitting'
  | 'withdrawn' | 'unavailable' | 'unknown' | 'unconfirmed' | 'agreement-recovery';

type ActiveDiscovery = { kind: 'selected'; id: string } | { kind: 'empty' | 'ambiguous' | 'unknown' | 'lost' };

function projectStage(view: ParticipationView): Stage {
  switch (view.kind) {
    case 'state': return view.state === 'ACTIVE' ? 'active' : view.state === 'WITHDRAWN' ? 'withdrawn' : 'unavailable';
    case 'confirm':
    case 'loading':
    case 'submitting':
    case 'unconfirmed':
    case 'agreement-recovery':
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

  async function readSelectableParticipation(): Promise<ActiveDiscovery> {
    const response = await transport.request('/api/v1/participations/self/active', 'get', {
      bearerToken: session.bearerToken,
      signal: owner.signal,
    });
    if (!owner.active) return { kind: 'lost' };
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

  async function verifyAgreementSelection(id: string): Promise<'current' | 'changed' | 'unknown'> {
    if (!owner.active || selected?.id !== id) return 'changed';
    const discovery = await readSelectableParticipation();
    if (!owner.active || selected?.id !== id) return 'changed';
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
          { session, participationId: id, activeReentry: { onSessionLost, verifyAgreementSelection } },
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
    agreementScreen: () => reading ? undefined : selected?.screen,
    clear() { owner.cancel(); resetSelection(); },
  };
}

const reentries = new WeakMap<object, ReturnType<typeof createReentry>>();

Component({
  data: { stage: 'loading' as Stage, view: null as ParticipationView | null },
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
      if (stage === 'loading' || stage === 'submitting' || stage === 'agreement-recovery'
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
    openAgreement(): void { void reentries.get(this)?.agreementScreen()?.openAgreement(); },
    chooseAgreementSignature(): void { reentries.get(this)?.agreementScreen()?.chooseAgreementSignature(); },
    cancelAgreementSignature(): void { reentries.get(this)?.agreementScreen()?.cancelAgreementSignature(); },
    recheckAgreementSignature(): void { void reentries.get(this)?.agreementScreen()?.recheckAgreementSignature(); },
    cancelAgreementRetry(): void { reentries.get(this)?.agreementScreen()?.cancelAgreementRetry(); },
    submitAgreementSignature(): void { void reentries.get(this)?.agreementScreen()?.submitAgreementSignature(); },
    closeAgreement(): void {
      const reentry = reentries.get(this);
      const { view } = this.data;
      if (view?.kind === 'agreement-recovery' && !view.pendingSignature) {
        void reentry?.refresh();
        return;
      }
      reentry?.agreementScreen()?.closeAgreement();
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
