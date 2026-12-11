import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { verifiedNotice } from '../guardian-consent/consent';

type Notice = components['schemas']['Notice'];
type Consent = components['schemas']['ConsentRecord'];
type ConsentRequest = components['schemas']['ConsentRequestResponse'];

export type ChildProfileContext = AuthorisedReadContext;
export type ChildAge = 'MINOR_14_17' | 'UNDER_14';
export type Command =
  | { ageBand: 'MINOR_14_17'; key: string }
  | { ageBand: 'UNDER_14'; key: string; consent: Consent };

export interface ConsentDraft {
  noticeHash: string;
  acceptanceHash: string;
  requestKey: string;
  request?: ConsentRequest;
  grantKey?: string;
  consent?: Consent;
}

export interface ProfileReceipt {
  ageBand: ChildAge;
  consentReadback: boolean;
}

export interface ChildProfileSession {
  transport: Transport;
  context: ChildProfileContext;
  signal: TransportSignal;
}

function requestOptions({ context, signal }: ChildProfileSession) {
  return { bearerToken: context.bearerToken, signal };
}

export async function verifyManager(session: ChildProfileSession): Promise<boolean> {
  const { transport, context, signal } = session;
  const actor = await transport.request('/api/v1/me', 'get', requestOptions(session));
  if (signal.cancelled || actor.kind !== 'data' || actor.data.account.id !== context.accountId
    || actor.data.account.status !== 'ACTIVE' || actor.data.person.id !== context.personId
    || actor.data.person.profile?.ageBand !== 'ADULT' || actor.data.person.profile.minorMode !== false) return false;

  const family = await transport.request('/api/v1/families/current', 'get', requestOptions(session));
  return family.kind === 'data' && family.data.id === context.familyId && family.data.isManager === true;
}

export async function readChildNotice(session: ChildProfileSession): Promise<Notice | undefined> {
  const catalog = await session.transport.request('/api/v1/compliance/notices', 'get', requestOptions(session));
  return catalog.kind === 'data' ? verifiedNotice(catalog.data.notices) : undefined;
}

export async function requestConsent(session: ChildProfileSession, notice: Notice, key: string) {
  const result = await session.transport.request('/api/v1/compliance/guardian-consents/requests', 'post', {
    ...requestOptions(session), header: { 'Idempotency-Key': key },
    body: { declaredAgeBand: 'UNDER_14', noticeVersion: notice.version, channel: 'MINIPROGRAM' },
  });
  if (result.kind !== 'data' || result.status !== 201) return undefined;
  const request = result.data;
  return request.status === 'PENDING' && request.declaredAgeBand === 'UNDER_14'
    && request.noticeVersion === notice.version && request.noticeHash === notice.hash ? request : undefined;
}

export async function grantConsent(session: ChildProfileSession, notice: Notice, draft: ConsentDraft) {
  if (!draft.request || !draft.grantKey) return { kind: 'unknown' } as const;
  const result = await session.transport.request('/api/v1/compliance/guardian-consents', 'post', {
    ...requestOptions(session), header: { 'Idempotency-Key': draft.grantKey },
    body: { onboardingRequestId: draft.request.requestId, noticeVersion: notice.version, accepted: true },
  });
  if (result.kind === 'http' && result.status === 403 && result.error.code === 'GUARDIAN_CONSENT_EXPIRED') {
    return { kind: 'expired' } as const;
  }
  if (result.kind !== 'data' || result.status !== 201) return { kind: 'unknown' } as const;
  const consent = result.data;
  const matches = consent.decision === 'GRANTED' && consent.version === 1
    && consent.purpose === notice.purpose && consent.noticeVersion === notice.version
    && consent.noticeHash === notice.hash && consent.policyVersion === 'v1'
    && consent.onboardingRequestId === draft.request.requestId && consent.guardianPersonId === session.context.personId
    && consent.boundPersonId === null && consent.boundAt === null && consent.supersedesId === null;
  return matches ? { kind: 'granted', consent } as const : { kind: 'unknown' } as const;
}

export async function submitChildProfile(session: ChildProfileSession, command: Command) {
  const consent = command.ageBand === 'UNDER_14' ? command.consent : undefined;
  const result = await session.transport.request('/api/v1/families/{id}/members', 'post', {
    ...requestOptions(session),
    pathParams: { id: session.context.familyId },
    header: { 'Idempotency-Key': command.key },
    body: { ageBand: command.ageBand, ageBandSource: 'GUARDIAN_OBSERVATION', ...(consent && { guardianConsentId: consent.id }) },
  });
  if (result.kind === 'http' && result.status === 403) return { kind: 'forbidden' } as const;
  if (result.kind !== 'data' || result.status !== 201) return { kind: 'unknown' } as const;
  const member = result.data;
  if (member.familyId !== session.context.familyId || member.personId === session.context.personId
    || member.accountBound !== false || member.profile.ageBand !== command.ageBand || member.profile.minorMode !== true
    || member.profile.verifiedSource !== 'GUARDIAN_OBSERVATION' || member.values.length !== 0
    || (consent && (member.profile.guardianPersonId !== session.context.personId
      || member.profile.guardianConsentVersion !== consent.version))) return { kind: 'unknown' } as const;
  return {
    kind: 'created',
    member: { familyId: member.familyId, personId: member.personId, ageBand: member.profile.ageBand },
  } as const;
}

export async function verifyBoundConsent(session: ChildProfileSession, consent: Consent, childId: string): Promise<boolean> {
  const result = await session.transport.request('/api/v1/consents', 'get', requestOptions(session));
  if (result.kind !== 'data') return false;
  const { items, consentAdministrationRecovery: { subjects } } = result.data;
  const [subject, duplicateSubject] = subjects.filter(item => item.personId === childId || item.consentId === consent.id);
  const [record, duplicateRecord] = items.filter(item => item.id === consent.id);
  return Boolean(subject && !duplicateSubject && subject.personId === childId && subject.consentId === consent.id
    && subject.status === 'CURRENT_VALID' && subject.consentVersion === consent.version
    && record && !duplicateRecord && record.decision === 'GRANTED' && record.boundPersonId === childId
    && record.guardianPersonId === session.context.personId && record.purpose === consent.purpose
    && record.version === consent.version && record.onboardingRequestId === consent.onboardingRequestId
    && record.noticeVersion === consent.noticeVersion && record.noticeHash === consent.noticeHash
    && record.policyVersion === consent.policyVersion);
}
