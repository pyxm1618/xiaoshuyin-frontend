import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../family-entry/journey';

type ProfileValue = NonNullable<components['schemas']['MeResponse']['person']['values']>[number];
type FamilySummary = components['schemas']['FamilyResponse'];
type ValueView = { text: string; source: string; recordedAt: string };
type NameBasis = { proof: string; previousId: string | null };

export type OwnDataView = { kind: 'unavailable' } | {
  kind: 'ready';
  ageSource: string;
  names: ValueView[];
  family: { name: string | null; role: string } | null;
  canCorrectName: boolean;
};
export type PurposeView = { kind: 'unavailable' } | { kind: 'entry-unavailable'; version: string; scope: string };

const unavailable = { kind: 'unavailable' } as const;

function sourceLabel(source: string): string {
  switch (source) {
    case 'SELF_STATEMENT': return '本人陈述';
    case 'GUARDIAN_OBSERVATION': return '监护人观察';
    case 'GUARDIAN_RELAY': return '监护人转述';
    case 'OTHER_MEMBER_RELAY': return '其他成员转述';
    default: return '来源未确认';
  }
}

function requestOptions(context: AuthorisedReadContext, signal?: TransportSignal) {
  return { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
}

async function readAdultIdentity(transport: Transport, context: AuthorisedReadContext, signal?: TransportSignal) {
  const identity = await transport.request('/api/v1/me', 'get', requestOptions(context, signal));
  if (identity.kind !== 'data' || identity.data.account.id !== context.accountId
    || identity.data.account.status !== 'ACTIVE' || identity.data.person.id !== context.personId
    || identity.data.person.profile?.ageBand !== 'ADULT' || identity.data.person.profile.minorMode) return undefined;
  return { ...identity.data.person, profile: identity.data.person.profile };
}

async function readProfile(transport: Transport, context: AuthorisedReadContext, signal?: TransportSignal) {
  const self = await readAdultIdentity(transport, context, signal);
  if (!self) return undefined;
  const family = await transport.request('/api/v1/families/current', 'get', requestOptions(context, signal));
  if (family.kind === 'http' && family.status === 401) return undefined;
  return {
    self, family: family.kind === 'data' && family.data.id === context.familyId ? family.data : undefined,
  };
}

function activeNames(values: ProfileValue[] | undefined): ProfileValue[] {
  return values?.filter(record => record.attribute === 'DISPLAY_NAME' && record.status === 'RECORDED') ?? [];
}

function nameBasis(values: ProfileValue[] | undefined, family: FamilySummary | undefined, context: AuthorisedReadContext): NameBasis | undefined {
  if (context.readOnly || !values || !family?.isManager) return undefined;
  const names = activeNames(values);
  const ownNames = names.filter(record => record.source === 'SELF_STATEMENT');
  if (ownNames.length > 1 || ownNames.some(record => record.providedByPersonId !== context.personId
    && record.providedByPersonId != null)) return undefined;
  return {
    proof: JSON.stringify([context.accountId, context.personId, family.id, names.map(record => JSON.stringify([
      record.id, record.value, record.source, record.providedByPersonId ?? null, record.recordedAt, record.supersedesId ?? null,
    ])).sort()]),
    previousId: ownNames[0]?.id ?? null,
  };
}

function projectProfile(profile: Awaited<ReturnType<typeof readProfile>>, context: AuthorisedReadContext): OwnDataView {
  if (!profile) return unavailable;
  const { self, family } = profile;
  const names = activeNames(self.values).map(record => ({
    text: record.value, source: sourceLabel(record.source), recordedAt: record.recordedAt,
  }));
  return {
    kind: 'ready', ageSource: sourceLabel(self.profile.verifiedSource),
    names,
    family: family ? { name: family.displayName ?? null, role: family.isManager ? '家庭管理者' : '家庭成员' } : null,
    canCorrectName: Boolean(nameBasis(self.values, family, context)),
  };
}

export async function readOwnData(transport: Transport, context: AuthorisedReadContext, signal?: TransportSignal): Promise<OwnDataView> {
  return projectProfile(await readProfile(transport, context, signal), context);
}

export async function readOwnDataForReview(transport: Transport, context: AuthorisedReadContext, signal?: TransportSignal) {
  const profile = await readProfile(transport, context, signal);
  return {
    view: projectProfile(profile, context),
    basis: profile ? nameBasis(profile.self.values, profile.family, context) : undefined,
  };
}

export async function readPurposeAvailability(transport: Transport, context: AuthorisedReadContext, signal?: TransportSignal): Promise<PurposeView> {
  if (!await readAdultIdentity(transport, context, signal)) return unavailable;
  const entry = await transport.request('/api/v1/service-entry', 'get', signal ? { signal } : {});
  if (entry.kind !== 'data') return unavailable;
  return { kind: 'entry-unavailable', version: entry.data.contentVersion, scope: entry.data.serviceScope };
}

export async function prepareNameCorrection(transport: Transport, context: AuthorisedReadContext, signal?: TransportSignal) {
  const profile = await readProfile(transport, context, signal);
  return profile ? nameBasis(profile.self.values, profile.family, context) : undefined;
}

export async function correctOwnName(
  transport: Transport, context: AuthorisedReadContext, reviewed: NameBasis, displayName: string, key: string, signal?: TransportSignal,
) {
  const fresh = await prepareNameCorrection(transport, context, signal);
  const name = displayName.trim();
  if (!fresh || fresh.proof !== reviewed.proof || signal?.cancelled || !name || name.length > 120) {
    return { outcome: 'changed' as const, view: await readOwnData(transport, context, signal) };
  }
  const response = await transport.request('/api/v1/families/{id}/members/{personId}', 'patch', {
    ...requestOptions(context, signal),
    pathParams: { id: context.familyId, personId: context.personId },
    header: { 'Idempotency-Key': key },
    body: { values: [{ attribute: 'DISPLAY_NAME', value: name, source: 'SELF_STATEMENT' }] },
  });
  const profile = await readProfile(transport, context, signal);
  const isSuccessor = (record: ProfileValue) => record.value === name && record.source === 'SELF_STATEMENT'
    && record.providedByPersonId === context.personId && (record.supersedesId ?? null) === fresh.previousId;
  const receipt = response.kind === 'data' && response.data.personId === context.personId
    && response.data.familyId === context.familyId ? activeNames(response.data.values).find(isSuccessor) : undefined;
  const confirmed = receipt && profile?.family && activeNames(profile.self.values).some(record => record.id === receipt.id && isSuccessor(record));
  const view = projectProfile(profile, context);
  return { outcome: confirmed ? 'confirmed' as const : 'unknown' as const, view };
}
