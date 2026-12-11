import { createRequestOwner } from '../../transport/lifecycle';
import type { Transport } from '../../transport/index';
import type { ParticipationEntry } from './screen';
import { onsiteWindowMs, isPairingMaterial } from '../identity-pairing/material';

type BoundSession = NonNullable<ParticipationEntry['session']>;
export type BindingView =
  | { kind: 'idle' | 'working' | 'candidate' | 'incomplete' | 'unavailable' | 'retry' }
  | { kind: 'waiting'; pairingVisible?: true };

const bootstrapPath = '/api/v1/identity-bindings/bootstrap';
const decisionPath = '/api/v1/identity-bindings/candidate-decision';
const statusPath = '/api/v1/identity-bindings/status';
const sessionPath = '/api/v1/identity-bindings/session';

export function createInviteBinding(
  transport: Transport,
  invitationToken: string,
  render: (view: BindingView) => void,
  onBound: (session: BoundSession, participationId: string) => void,
  login: () => Promise<string | undefined>,
  createKey: () => Promise<string | undefined>,
) {
  const owner = createRequestOwner();
  let view: BindingView = { kind: 'idle' };
  let participationId: string | undefined;
  let pendingContextToken: string | undefined;
  let pairingChallenge: string | undefined;
  let invitationExpiresAt = 0;
  let pairingVisibleUntil = 0;
  let pairingDisplayTimer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  const decisionKeys: Partial<Record<'AFFIRM' | 'REJECT', string>> = {};

  function show(next: BindingView): void {
    if (!owner.active) return;
    if (next.kind !== 'waiting' || !next.pairingVisible) stopPairingDisplay();
    view = next;
    render(next);
  }

  function stopPairingDisplay(): void {
    if (pairingDisplayTimer !== undefined) clearTimeout(pairingDisplayTimer);
    pairingDisplayTimer = undefined;
    pairingVisibleUntil = 0;
  }

  function hidePairing(): void {
    if (view.kind === 'waiting') show({ kind: 'waiting' });
  }

  function readVisiblePairing(): string | undefined {
    return owner.active && pairingVisibleUntil > Date.now() ? pairingChallenge : undefined;
  }

  function showPairing(): string | undefined {
    if (!owner.active || view.kind !== 'waiting' || !pairingChallenge) return undefined;
    const now = Date.now();
    const deadline = Math.min(invitationExpiresAt, now + onsiteWindowMs);
    if (deadline <= now) {
      show({ kind: 'unavailable' });
      return undefined;
    }
    stopPairingDisplay();
    pairingVisibleUntil = deadline;
    pairingDisplayTimer = setTimeout(hidePairing, deadline - now);
    show({ kind: 'waiting', pairingVisible: true });
    return readVisiblePairing();
  }

  function handoff(data: { sessionToken: string; account: { id: string }; person: { id: string } }): void {
    if (!owner.active || !participationId) return;
    stopPairingDisplay();
    pendingContextToken = undefined;
    pairingChallenge = undefined;
    onBound({ accountId: data.account.id, personId: data.person.id, bearerToken: data.sessionToken }, participationId);
  }

  async function start(): Promise<void> {
    if (busy || !owner.active || pendingContextToken || !invitationToken || invitationToken.length > 256) return;
    busy = true;
    show({ kind: 'working' });
    try {
      const preview = await transport.request('/api/v1/participation-invites/{token}', 'get', {
        pathParams: { token: invitationToken }, signal: owner.signal,
      });
      if (!owner.active) return;
      if (preview.kind !== 'data') {
        show({ kind: preview.kind === 'http' && preview.status === 404 ? 'unavailable' : 'retry' });
        return;
      }
      participationId = preview.data.participationId;
      invitationExpiresAt = Date.parse(preview.data.expiresAt) || 0;
      const idempotencyKey = await createKey();
      if (!owner.active) return;
      const code = idempotencyKey ? await login() : undefined;
      if (!owner.active) return;
      if (!idempotencyKey || !code || !code.trim() || code.length > 512) {
        show({ kind: 'retry' });
        return;
      }
      const response = await transport.request(bootstrapPath, 'post', {
        body: { code, invitationToken, idempotencyKey }, signal: owner.signal,
      });
      if (!owner.active) return;
      if (response.kind !== 'data') {
        show({ kind: 'retry' });
      } else if (response.data.binding === 'REUSED') {
        handoff(response.data);
      } else if (response.data.binding === 'NOT_COMPLETED') {
        pendingContextToken = response.data.pendingContextToken;
        show({ kind: 'candidate' });
      } else {
        // Bootstrap's bare COMMITTED is a settled replay, without a session.
        show({ kind: 'incomplete' });
      }
    } finally {
      busy = false;
    }
  }

  async function decide(decision: 'AFFIRM' | 'REJECT'): Promise<void> {
    const context = pendingContextToken;
    if (busy || !owner.active || !context || view.kind !== 'candidate') return;
    busy = true;
    show({ kind: 'working' });
    try {
      const idempotencyKey = decisionKeys[decision] ?? await createKey();
      if (!owner.active) return;
      if (!idempotencyKey) {
        show({ kind: 'candidate' });
        return;
      }
      decisionKeys[decision] = idempotencyKey;
      const response = await transport.request(decisionPath, 'post', {
        header: { 'X-Binding-Context': context },
        body: decision === 'AFFIRM'
          ? { decision, confirmationVersion: 'candidate-binding-v1', idempotencyKey }
          : { decision, idempotencyKey },
        signal: owner.signal,
      });
      if (!owner.active) return;
      if (response.kind === 'data') {
        if (decision === 'AFFIRM' && 'pairingChallenge' in response.data) {
          // Real and masked outcomes intentionally share the same shape.
          pairingChallenge = isPairingMaterial(response.data.pairingChallenge)
            ? response.data.pairingChallenge : undefined;
          show({ kind: 'waiting' });
        } else {
          pendingContextToken = undefined;
          show({ kind: 'incomplete' });
        }
      } else if (response.kind === 'http' && response.status === 401) {
        pendingContextToken = undefined;
        show({ kind: 'retry' });
      } else {
        show({ kind: 'candidate' });
      }
    } finally {
      busy = false;
    }
  }

  async function check(): Promise<void> {
    const context = pendingContextToken;
    if (busy || !owner.active || !context || view.kind !== 'waiting') return;
    busy = true;
    show({ kind: 'working' });
    const options = { header: { 'X-Binding-Context': context }, signal: owner.signal };
    try {
      const status = await transport.request(statusPath, 'get', options);
      if (!owner.active) return;
      if (status.kind === 'data' && status.data.binding === 'COMMITTED') {
        const result = await transport.request(sessionPath, 'post', options);
        if (!owner.active) return;
        if (result.kind === 'data' && result.data.binding === 'COMMITTED') {
          handoff(result.data);
          return;
        }
        if (result.kind === 'http' && result.status === 401) {
          pendingContextToken = undefined;
          pairingChallenge = undefined;
          show({ kind: 'retry' });
          return;
        }
      }
      if (status.kind === 'http' && status.status === 401) {
        pendingContextToken = undefined;
        pairingChallenge = undefined;
        show({ kind: 'retry' });
      } else {
        show({ kind: 'waiting' });
      }
    } finally {
      busy = false;
    }
  }

  function clear(): void {
    owner.cancel();
    stopPairingDisplay();
    pendingContextToken = undefined;
    pairingChallenge = undefined;
    render({ kind: 'idle' });
  }

  return {
    start,
    affirm: () => decide('AFFIRM'),
    reject: () => decide('REJECT'),
    check,
    showPairing,
    hidePairing,
    readVisiblePairing,
    clear,
  };
}
