import type { components, operations } from '../../../../packages/generated/openapi';
import type { ChildProfileSession } from './commands';

type MemberName = components['schemas']['MemberResponse']['values'][number];

export const observedNameLimit = 120;

export interface NameCommand {
  name: string;
  key: string;
}

export function observedChildName(input: string): string | undefined {
  const name = input.trim();
  return name && name.length <= observedNameLimit ? name : undefined;
}

export async function recordObservedChildName({ transport, context, signal }: ChildProfileSession, childId: string, command: NameCommand) {
  const response = await transport.request('/api/v1/families/{id}/members/{personId}', 'patch', {
    bearerToken: context.bearerToken,
    signal,
    pathParams: { id: context.familyId, personId: childId },
    header: { 'Idempotency-Key': command.key },
    body: {
      values: [{ attribute: 'DISPLAY_NAME', value: command.name, source: 'GUARDIAN_OBSERVATION' }],
    },
  });
  if (response.kind !== 'data' || response.status !== 200) {
    return response.kind === 'http' && [401, 403, 404, 409, 422].includes(response.status)
      ? { kind: 'unavailable' as const } : { kind: 'unknown' as const };
  }
  const member = response.data;
  if (member.personId !== childId || member.familyId !== context.familyId
    || member.profile.ageBand !== 'MINOR_14_17' || member.profile.minorMode !== true) {
    return { kind: 'unknown' as const };
  }
  const active: MemberName[] = member.values.filter(value => value.attribute === 'DISPLAY_NAME'
    && value.source === 'GUARDIAN_OBSERVATION' && value.status === 'RECORDED');
  const [value, duplicate] = active;
  if (!value || duplicate || value.value !== command.name || value.providedByPersonId !== context.personId
    || value.supersedesId === value.id) return { kind: 'unknown' as const };
  return { kind: 'recorded' as const, value };
}

type OwnNamesSuccess = operations['getOwnObservedMemberNames']['responses'][200]['content']['application/json'];
export type OwnObservedName = Extract<OwnNamesSuccess, { state: 'AVAILABLE' }>['items'][number];
export type OwnObservedPage = Extract<OwnNamesSuccess, { state: 'AVAILABLE' }>;
export type OwnCreatedUnnamed = Extract<OwnNamesSuccess, { state: 'OWN_CREATED_UNNAMED' }>['items'][number];
export type OwnNameCommand = NameCommand & ({ personId: string; kind: 'named'; valueId: string }
  | { personId: string; kind: 'created'; creationRef: string; createdAt: string });
export type CreatedNameCommand = Extract<OwnNameCommand, { kind: 'created' }>;

export async function readOwnObservedNames({ transport, context, signal }: ChildProfileSession, after?: string) {
  const result = await transport.request('/api/v1/families/{id}/own-observed-member-names', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: context.familyId },
    ...(after === undefined ? {} : { query: { after } }),
  });
  if (result.kind === 'http' && result.status === 401) return { kind: 'expired' as const };
  if (result.kind !== 'data' || result.status !== 200 || result.data.state !== 'AVAILABLE')
    return { kind: 'unavailable' as const };
  const page = result.data;
  // The UUID cursor is a strict server sort point, never a person lookup.
  // Refuse non-monotone or duplicated rows and unearned pagination cursors.
  let previous = after;
  const valueIds = new Set<string>();
  for (const item of page.items) {
    if (item.personId !== item.personId.toLowerCase() || item.valueId !== item.valueId.toLowerCase()
      || item.personId === context.personId || (previous !== undefined && item.personId <= previous)
      || valueIds.has(item.valueId)) return { kind: 'unavailable' as const };
    previous = item.personId;
    valueIds.add(item.valueId);
  }
  if (!page.items.length || (page.nextAfter !== null
    && (page.items.length !== 20 || page.nextAfter !== previous))) return { kind: 'unavailable' as const };
  return { kind: 'ready' as const, page };
}

// An explicitly requested creation-receipt projection is not the named
// observation list. The actual creationRef never becomes a profile valueId.
export async function readOwnCreatedUnnamed({ transport, context, signal }: ChildProfileSession, after?: string) {
  const result = await transport.request('/api/v1/families/{id}/own-observed-member-names', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: context.familyId },
    query: { view: 'OWN_CREATED_UNNAMED', ...(after === undefined ? {} : { after }) },
  });
  if (result.kind === 'http' && result.status === 401) return { kind: 'expired' as const };
  if (result.kind !== 'data' || result.status !== 200 || result.data.state !== 'OWN_CREATED_UNNAMED')
    return { kind: 'unavailable' as const };
  const page = result.data;
  let previous = after;
  const people = new Set<string>();
  for (const item of page.items) {
    if (item.ageBand !== 'MINOR_14_17' || item.personId !== item.personId.toLowerCase()
      || item.creationRef !== item.creationRef.toLowerCase() || item.personId === context.personId
      || people.has(item.personId) || (previous !== undefined && item.creationRef <= previous))
      return { kind: 'unavailable' as const };
    people.add(item.personId);
    previous = item.creationRef;
  }
  if (!page.items.length || page.items.length > 20 || (page.nextAfter !== null
    && (page.items.length !== 20 || page.nextAfter !== previous))) return { kind: 'unavailable' as const };
  return { kind: 'ready' as const, page };
}

export async function changeOwnObservedName({ transport, context, signal }: ChildProfileSession, command: OwnNameCommand) {
  const result = await transport.request('/api/v1/families/{id}/members/{personId}', 'patch', {
    bearerToken: context.bearerToken, signal,
    pathParams: { id: context.familyId, personId: command.personId },
    header: { 'Idempotency-Key': command.key, 'If-Match': command.kind === 'created'
      ? '"created-' + command.creationRef + '"' : '"ppv-' + command.valueId + '"' },
    body: { values: [{ attribute: 'DISPLAY_NAME', value: command.name, source: 'GUARDIAN_OBSERVATION' }] },
  }, { ownObservedMemberName: true });
  if (result.kind === 'data' && result.status === 204) return { kind: 'accepted' as const };
  if (result.kind === 'http') {
    if (result.status === 401) return { kind: 'expired' as const };
    if (result.status === 409) return { kind: 'changed' as const };
    if ([403, 404, 422].includes(result.status)) return { kind: 'unavailable' as const };
  }
  return { kind: 'unknown' as const };
}
