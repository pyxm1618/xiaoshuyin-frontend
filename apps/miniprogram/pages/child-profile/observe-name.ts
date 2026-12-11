import type { components } from '../../../../packages/generated/openapi';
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
