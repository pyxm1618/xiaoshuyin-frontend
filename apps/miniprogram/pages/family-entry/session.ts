import type { Transport, TransportSignal } from '../../transport/index';
import type { operations } from '../../../../packages/generated/openapi';

export type EntryContext = {
  accountId: string;
  personId: string;
  bearerToken: string;
  familyId?: string;
  readOnly?: true;
  dataReceiptEntry?: 'NO_CURRENT_FAMILY' | 'FAMILY_ACCESS_DENIED';
};
type FamilySummary = operations['getCurrentFamily']['responses'][200]['content']['application/json'];

export type ApprovedOrdinaryWechatEntry = Readonly<{ ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' }>;

export type ChildParticipationSession = Pick<EntryContext, 'accountId' | 'personId' | 'bearerToken'>;

type IssuedSession = { bearerToken: string; expiresAt: number };
export type FamilySignIn =
  | { kind: 'unavailable' }
  | { kind: 'home'; session: IssuedSession; context: EntryContext & { familyId: string }; family: FamilySummary }
  | { kind: 'child'; session: IssuedSession; context: ChildParticipationSession }
  | { kind: 'no-family' | 'own-receipts-only'; session: IssuedSession; context: Omit<EntryContext, 'familyId'> & { familyId?: never } }
  | { kind: 'identity-unconfirmed' | 'family-unconfirmed'; session: IssuedSession; context: EntryContext };

function wechatCode(): Promise<string | undefined> {
  return new Promise(resolve => {
    if (typeof wx.login !== 'function') { resolve(undefined); return; }
    wx.login({
      success: ({ code }) => resolve(typeof code === 'string' && code.trim() ? code : undefined),
      fail: () => resolve(undefined),
    });
  });
}

export async function signInToFamily(
  transport: Transport, approval: ApprovedOrdinaryWechatEntry, signal: TransportSignal,
): Promise<FamilySignIn> {
  if (approval.ordinaryWechatLogin !== 'APPROVED_ACCOUNT_CREATION_OR_REUSE') return { kind: 'unavailable' };
  const code = await wechatCode();
  if (!code || signal.cancelled) return { kind: 'unavailable' };

  const issued = await transport.request('/api/v1/auth/wechat', 'post', { body: { code }, signal });
  if (issued.kind !== 'data' || issued.status !== 200 || signal.cancelled) return { kind: 'unavailable' };
  const { sessionToken: bearerToken, expiresAt: issuedExpiry, accountId, person } = issued.data;
  const expiresAt = Date.parse(issuedExpiry);
  if (!bearerToken.trim() || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) return { kind: 'unavailable' };
  return readFamilySession(transport, { accountId, personId: person.id, bearerToken }, expiresAt, signal);
}

export async function readFamilySession(
  transport: Transport, context: EntryContext, expiresAt: number, signal: TransportSignal,
): Promise<FamilySignIn> {
  if (expiresAt <= Date.now() || !Number.isFinite(expiresAt) || signal.cancelled) return { kind: 'unavailable' };
  const { accountId, personId, bearerToken } = context;
  const session = { bearerToken, expiresAt };
  const options = { bearerToken, signal };
  const actor = await transport.request('/api/v1/me', 'get', options);
  if (signal.cancelled || (actor.kind === 'http' && [401, 403].includes(actor.status))) return { kind: 'unavailable' };
  if (actor.kind !== 'data') return { kind: 'identity-unconfirmed', session, context };
  if (actor.data.account.id !== accountId || actor.data.account.status !== 'ACTIVE'
    || actor.data.person.id !== personId || expiresAt <= Date.now()) return { kind: 'unavailable' };
  const profile = actor.data.person.profile;
  if (profile?.ageBand === 'MINOR_14_17' && profile.minorMode === true) {
    return { kind: 'child', session, context: { accountId, personId, bearerToken } };
  }
  if (profile && (profile.ageBand !== 'ADULT' || profile.minorMode !== false)) return { kind: 'unavailable' };

  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (signal.cancelled || expiresAt <= Date.now()) return { kind: 'unavailable' };
  if (family.kind === 'data' && family.status === 200 && actor.data.person.profile) {
    if (context.familyId && context.familyId !== family.data.id) return { kind: 'unavailable' };
    return { kind: 'home', session, context: { ...context, familyId: family.data.id }, family: family.data };
  }
  if (family.kind === 'http' && family.status === 403 && profile?.ageBand === 'ADULT' && profile.minorMode === false) {
    return { kind: 'own-receipts-only', session, context: { accountId, personId, bearerToken, dataReceiptEntry: 'FAMILY_ACCESS_DENIED' } };
  }
  if (family.kind === 'http' && [401, 403].includes(family.status)) return { kind: 'unavailable' };
  if (family.kind === 'http' && family.status === 404 && family.error.code === 'CURRENT_FAMILY_NOT_FOUND') {
    return { kind: 'no-family', session, context: { accountId, personId, bearerToken,
      ...(profile?.ageBand === 'ADULT' && profile.minorMode === false ? { dataReceiptEntry: 'NO_CURRENT_FAMILY' } : {}) } };
  }
  return { kind: 'family-unconfirmed', session, context };
}
