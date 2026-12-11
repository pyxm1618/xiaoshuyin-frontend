import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../family-entry/journey';

export type BindingConfirmationContext = AuthorisedReadContext;

export interface BindingTarget {
  familyId: string;
  personId: string;
  // The parent view supplies the label for an explicitly selected, identifiable
  // child in the current authorised context. It is never identity proof.
  label: string;
}

export type PairingDecision = components['schemas']['BindingConfirmerDecisionRequest']['decision'];
export type PairingCommand = components['schemas']['BindingConfirmerDecisionRequest'];

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function verifiedTarget(context: AuthorisedReadContext, target?: BindingTarget): BindingTarget | undefined {
  if (!target || target.familyId !== context.familyId || !uuid.test(target.personId)
    || target.personId === context.personId || typeof target.label !== 'string' || !target.label.trim()
    || target.label.length > 100 || uuid.test(target.label.trim())) return undefined;
  return { ...target, label: target.label.trim() };
}

export async function verifyConfirmer(transport: Transport, context: AuthorisedReadContext, signal: TransportSignal) {
  if (context.readOnly || !context.bearerToken.trim()) return undefined;
  const options = { bearerToken: context.bearerToken, signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (signal.cancelled || me.kind !== 'data' || me.data.account.status !== 'ACTIVE'
    || me.data.account.id !== context.accountId || me.data.person.id !== context.personId
    || me.data.person.profile?.ageBand !== 'ADULT' || me.data.person.profile.minorMode) return undefined;
  const family = await transport.request('/api/v1/families/current', 'get', options);
  return !signal.cancelled && family.kind === 'data' && family.data.id === context.familyId ? options : undefined;
}

type ConfirmerOptions = NonNullable<Awaited<ReturnType<typeof verifyConfirmer>>>;

export async function readPendingDeadline(transport: Transport, target: BindingTarget, options: ConfirmerOptions) {
  const response = await transport.request('/api/v1/identity-bindings/pending', 'get', {
    ...options, query: { personId: target.personId },
  });
  if (response.kind !== 'data') return undefined;
  const now = Date.now();
  // The list is an availability check. Never select or identify an attempt
  // using its position, timestamps or attemptId.
  return response.data.attempts.reduce((latest, attempt) => {
    const created = Date.parse(attempt.createdAt);
    const expires = Date.parse(attempt.expiresAt);
    return Number.isFinite(created) && expires > created && expires > now ? Math.max(latest, expires) : latest;
  }, 0);
}

export function pairingCommand(
  personId: string, pairingChallenge: string, decision: PairingDecision, idempotencyKey: string,
): PairingCommand {
  const common = { personId, pairingChallenge, idempotencyKey, confirmationVersion: 'second-party-recognition-v1' } as const;
  return decision === 'AFFIRM'
    ? { ...common, decision, targetConfirmed: true, candidateRecognized: true }
    : { ...common, decision, targetConfirmed: false, candidateRecognized: false };
}

export async function submitPairing(transport: Transport, body: PairingCommand, options: ConfirmerOptions) {
  const response = await transport.request('/api/v1/identity-bindings/pairing-decision', 'post', { ...options, body });
  if (response.kind === 'data') {
    return (body.decision === 'REJECT' && response.data.state === 'TERMINAL')
      || (body.decision === 'AFFIRM' && ['COMMITTED', 'PENDING'].includes(response.data.state))
      ? 'submitted' : 'unconfirmed';
  }
  if (response.kind === 'http' && [401, 404, 409, 422].includes(response.status)) return 'unconfirmed';
  return 'retry';
}
