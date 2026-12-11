import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { noticeHash } from './notice-hash';

type Notice = components['schemas']['Notice'];
type ConsentRecord = components['schemas']['ConsentRecord'];
type Subject = components['schemas']['ConsentAdministrationRecovery']['subjects'][number];

export type GuardianConsentContext = AuthorisedReadContext;

interface RevokeTarget {
  id: string;
  personId: string;
  version: number;
  decidedAt: string;
  noticeVersion: string;
  noticeHash: string;
  revocationText: string;
}

export interface ReconsentTarget {
  id: string;
  personId: string;
  version: number;
  noticeVersion: string;
  noticeHash: string;
  acceptanceHash: string;
}

export interface ReconsentIntent {
  target: ReconsentTarget;
  requestKey: string;
  grantKey: string;
  requestId?: string;
}

type RecordView = {
  status: Subject['status'];
  version: number | null;
  decidedAt: string;
  noticeVersion: string | null;
  canRevoke: boolean;
  canReconsent?: true;
};

export interface ConsentSnapshot {
  view: {
    notice: Pick<Notice, 'title' | 'version' | 'body' | 'acceptanceText'> | null;
    records: RecordView[] | null;
  };
  targets: (RevokeTarget | undefined)[];
  reconsentTargets: (ReconsentTarget | undefined)[];
  verifiedRecords: (ConsentRecord | undefined)[];
}

const unavailable: ConsentSnapshot = {
  view: { notice: null, records: null },
  targets: [],
  reconsentTargets: [],
  verifiedRecords: [],
};

export function verifiedNotice(notices: Notice[]): Notice | undefined {
  // The frozen catalog exposes v1 for this purpose. The OpenAPI list has no
  // active-version field, so an ambiguous or expanded catalog needs review.
  const notice = notices[0];
  if (notices.length !== 1 || !notice || notice.version !== 'v1'
    || notice.purpose !== 'UNDER_14_GUARDIAN_CONSENT' || !notice.title.trim()
    || !notice.body.trim() || !notice.acceptanceText.trim() || !notice.revocationText.trim()
    || !Number.isFinite(Date.parse(notice.effectiveAt)) || Date.parse(notice.effectiveAt) > Date.now()
    || noticeHash(notice.body) !== notice.hash
    || noticeHash(notice.acceptanceText) !== notice.acceptanceHash
    || noticeHash(notice.revocationText) !== notice.revocationHash) return undefined;
  return notice;
}

export async function readConsent(
  transport: Transport, context: GuardianConsentContext, signal?: TransportSignal,
): Promise<ConsentSnapshot> {
  const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
  const identity = await transport.request('/api/v1/me', 'get', options);
  if (identity.kind !== 'data' || identity.data.account.status !== 'ACTIVE'
    || identity.data.account.id !== context.accountId || identity.data.person.id !== context.personId
    || identity.data.person.profile?.ageBand !== 'ADULT' || identity.data.person.profile.minorMode) return unavailable;

  const catalog = await transport.request('/api/v1/compliance/notices', 'get', options);
  const notice = catalog.kind === 'data' ? verifiedNotice(catalog.data.notices) : undefined;
  const viewNotice = notice ? {
    title: notice.title, version: notice.version, body: notice.body, acceptanceText: notice.acceptanceText,
  } : null;
  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (family.kind !== 'data' || family.data.id !== context.familyId) {
    return { ...unavailable, view: { notice: viewNotice, records: null } };
  }
  const management = await transport.request('/api/v1/consents', 'get', options);
  if (management.kind !== 'data') return { ...unavailable, view: { notice: viewNotice, records: null } };

  const { items, consentAdministrationRecovery: { subjects } } = management.data;
  const verifiedRecords = subjects.map(subject => {
    if (subject.status === 'UNAVAILABLE' || !subject.consentId
      || subjects.filter(candidate => candidate.personId === subject.personId || candidate.consentId === subject.consentId).length !== 1) return undefined;
    const [record, duplicate] = items.filter(item => item.id === subject.consentId);
    if (!record || duplicate || record.guardianPersonId !== context.personId || record.boundPersonId !== subject.personId
      || record.purpose !== 'UNDER_14_GUARDIAN_CONSENT' || record.version !== subject.consentVersion
      || record.decision !== (subject.status === 'CURRENT_VALID' ? 'GRANTED' : 'REVOKED')) return undefined;
    return record;
  });
  const targets = verifiedRecords.map((record): RevokeTarget | undefined => {
    // The consent projection is not a household roster. In a two-person family,
    // its one verified child is the only member besides the current adult.
    if (context.readOnly || family.data.memberCount !== 2 || subjects.length !== 1 || !record
      || record.decision !== 'GRANTED' || !record.boundPersonId || record.boundPersonId === context.personId || !notice
      || record.noticeVersion !== notice.version
      || record.noticeHash !== notice.hash || record.policyVersion !== 'v1') return undefined;
    return {
      id: record.id, personId: record.boundPersonId, version: record.version, decidedAt: record.decidedAt,
      noticeVersion: notice.version, noticeHash: notice.hash, revocationText: notice.revocationText,
    };
  });

  const reconsentTargets = verifiedRecords.map((record): ReconsentTarget | undefined => {
    if (context.readOnly || family.data.isManager !== true || family.data.memberCount !== 2 || subjects.length !== 1
      || record?.decision !== 'REVOKED' || !record.boundPersonId || record.boundPersonId === context.personId
      || !record.boundAt || !record.supersedesId || !notice) return undefined;
    return { id: record.id, personId: record.boundPersonId, version: record.version,
      noticeVersion: notice.version, noticeHash: notice.hash, acceptanceHash: notice.acceptanceHash };
  });

  const records = subjects.map((subject, index): RecordView => {
    const record = verifiedRecords[index];
    return record
      ? { status: subject.status, version: record.version, decidedAt: record.decidedAt, noticeVersion: record.noticeVersion || null, canRevoke: Boolean(targets[index]),
        ...(reconsentTargets[index] ? { canReconsent: true as const } : {}) }
      : { status: 'UNAVAILABLE', version: null, decidedAt: '', noticeVersion: null, canRevoke: false };
  });
  return { view: { notice: viewNotice, records }, targets, reconsentTargets, verifiedRecords };
}

export function verifyRevocation(snapshot: ConsentSnapshot, displayed: RevokeTarget): boolean {
  return snapshot.verifiedRecords.some(record => record?.decision === 'REVOKED'
    && record.boundPersonId === displayed.personId && record.supersedesId === displayed.id
    && record.version === displayed.version + 1 && record.noticeVersion === displayed.noticeVersion
    && record.noticeHash === displayed.noticeHash && record.policyVersion === 'v1');
}

export async function revokeDisplayedConsent(
  transport: Transport, context: GuardianConsentContext, displayed: RevokeTarget, key: string, signal?: TransportSignal,
) {
  const fresh = await readConsent(transport, context, signal);
  if (!context.readOnly && !signal?.cancelled && verifyRevocation(fresh, displayed)) {
    return { outcome: 'revoked' as const, snapshot: fresh };
  }
  const matched = fresh.targets.find(target => target?.id === displayed.id);
  if (!matched || matched.personId !== displayed.personId || matched.version !== displayed.version
    || matched.decidedAt !== displayed.decidedAt || matched.noticeVersion !== displayed.noticeVersion
    || matched.noticeHash !== displayed.noticeHash || matched.revocationText !== displayed.revocationText || signal?.cancelled) {
    return { outcome: 'changed' as const, snapshot: fresh };
  }

  await transport.request('/api/v1/consents/{id}/revoke', 'post', {
    bearerToken: context.bearerToken, ...(signal ? { signal } : {}),
    pathParams: { id: displayed.id }, header: { 'Idempotency-Key': key }, body: {},
  });
  const snapshot = await readConsent(transport, context, signal);
  return { outcome: verifyRevocation(snapshot, displayed) ? 'revoked' as const : 'unknown' as const, snapshot };
}


export function sameReconsentTarget(first: ReconsentTarget, second: ReconsentTarget): boolean {
  return first.id === second.id && first.personId === second.personId && first.version === second.version
    && first.noticeVersion === second.noticeVersion && first.noticeHash === second.noticeHash
    && first.acceptanceHash === second.acceptanceHash;
}

export function verifyReconsent(snapshot: ConsentSnapshot, intent: ReconsentIntent): boolean {
  const { target, requestId } = intent;
  return !!requestId && snapshot.verifiedRecords.some(record => record?.decision === 'GRANTED'
    && record.boundPersonId === target.personId && !!record.boundAt && record.supersedesId === target.id
    && record.version === target.version + 1 && record.onboardingRequestId === requestId
    && record.noticeVersion === target.noticeVersion && record.noticeHash === target.noticeHash && record.policyVersion === 'v1');
}

export async function reconsentDisplayedTarget(
  transport: Transport, context: GuardianConsentContext, intent: ReconsentIntent, signal?: TransportSignal,
) {
  const { target } = intent;
  const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
  const stillCurrent = (snapshot: ConsentSnapshot) => !context.readOnly && !signal?.cancelled
    && snapshot.reconsentTargets.some(candidate => candidate && sameReconsentTarget(candidate, target));

  let snapshot = await readConsent(transport, context, signal);
  if (!context.readOnly && !signal?.cancelled && verifyReconsent(snapshot, intent)) {
    return { outcome: 'granted' as const, snapshot };
  }
  if (!stillCurrent(snapshot)) {
    return { outcome: snapshot.view.records === null ? 'unknown' as const : 'changed' as const, snapshot };
  }

  if (!intent.requestId) {
    const result = await transport.request('/api/v1/compliance/guardian-consents/requests', 'post', {
      ...options, header: { 'Idempotency-Key': intent.requestKey },
      body: { existingSubjectPersonId: target.personId, declaredAgeBand: 'UNDER_14',
        noticeVersion: target.noticeVersion, channel: 'MINIPROGRAM' },
    });
    if (result.kind === 'http' && [400, 401, 403, 409, 422].includes(result.status)) {
      return { outcome: 'changed' as const, snapshot: await readConsent(transport, context, signal) };
    }
    if (result.kind !== 'data' || result.status !== 201 || result.data.status !== 'PENDING'
      || result.data.declaredAgeBand !== 'UNDER_14' || result.data.noticeVersion !== target.noticeVersion
      || result.data.noticeHash !== target.noticeHash) return { outcome: 'unknown' as const, snapshot };
    intent.requestId = result.data.requestId;

    snapshot = await readConsent(transport, context, signal);
    if (!stillCurrent(snapshot)) return { outcome: 'changed' as const, snapshot };
  }

  const result = await transport.request('/api/v1/compliance/guardian-consents', 'post', {
    ...options, header: { 'Idempotency-Key': intent.grantKey },
    body: { onboardingRequestId: intent.requestId, noticeVersion: target.noticeVersion, accepted: true },
  });
  snapshot = await readConsent(transport, context, signal);
  if (verifyReconsent(snapshot, intent)) return { outcome: 'granted' as const, snapshot };
  if (result.kind === 'http' && result.status === 403 && result.error.code === 'GUARDIAN_CONSENT_EXPIRED') {
    return { outcome: 'expired' as const, snapshot };
  }
  if (result.kind === 'http' && (result.status === 401 || result.status === 403)) {
    return { outcome: 'changed' as const, snapshot };
  }
  return { outcome: 'unknown' as const, snapshot };
}
