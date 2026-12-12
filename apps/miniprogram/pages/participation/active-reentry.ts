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
  | 'withdrawn' | 'unavailable' | 'unknown' | 'unconfirmed';

function projectStage(view: ParticipationView): Stage {
  switch (view.kind) {
    case 'state': return view.state === 'ACTIVE' ? 'active' : view.state === 'WITHDRAWN' ? 'withdrawn' : 'unavailable';
    case 'confirm':
    case 'loading':
    case 'submitting':
    case 'unconfirmed':
    case 'unknown': return view.kind;
    default: return 'unavailable';
  }
}

function createReentry(
  transport: Transport,
  session: ChildParticipationSession,
  present: (stage: Stage) => void,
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

  async function readSelectableId(): Promise<string | undefined> {
    const response = await transport.request('/api/v1/participations/self/active', 'get', {
      bearerToken: session.bearerToken,
      signal: owner.signal,
    });
    if (!owner.active) return undefined;
    if (response.kind === 'http' && response.status === 401) {
      onSessionLost();
      return undefined;
    }
    if (response.kind !== 'data') {
      present('unknown');
      return undefined;
    }
    const { participationIds } = response.data;
    const [id] = participationIds;
    if (id === undefined || participationIds.length !== 1) {
      resetSelection();
      present(id === undefined ? 'empty' : 'ambiguous');
      return undefined;
    }
    return id;
  }

  async function refresh(): Promise<void> {
    if (!owner.active || reading) return;
    reading = true;
    present('loading');
    try {
      const id = await readSelectableId();
      if (id === undefined || !owner.active) return;
      if (selected?.id !== id) {
        resetSelection();
        const screen = createParticipationScreen(
          transport,
          { session, participationId: id, activeReentry: { onSessionLost } },
          view => { if (owner.active && view.kind !== 'hidden') present(projectStage(view)); },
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
      const id = await readSelectableId();
      if (id === undefined || !owner.active) return;
      if (id !== selection.id) {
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
    clear() { owner.cancel(); resetSelection(); },
  };
}

const reentries = new WeakMap<object, ReturnType<typeof createReentry>>();

Component({
  data: { stage: 'loading' as Stage },
  methods: {
    configure(transport: Transport, session: ChildParticipationSession, onSessionLost: () => void): void {
      this.clear();
      const reentry = createReentry(transport, session, stage => this.setData({ stage }), onSessionLost);
      reentries.set(this, reentry);
      void reentry.refresh();
    },
    reload(): void {
      if (this.data.stage !== 'loading' && this.data.stage !== 'submitting') void reentries.get(this)?.refresh();
    },
    chooseWithdrawal(): void {
      if (this.data.stage === 'active') reentries.get(this)?.chooseWithdrawal();
    },
    confirmWithdrawal(): void {
      if (this.data.stage === 'confirm') void reentries.get(this)?.confirmWithdrawal();
    },
    clear(): void {
      reentries.get(this)?.clear();
      reentries.delete(this);
      this.setData({ stage: 'loading' });
    },
  },
  lifetimes: {
    detached(): void { this.clear(); },
  },
  pageLifetimes: {
    hide(): void { this.clear(); },
  },
});
