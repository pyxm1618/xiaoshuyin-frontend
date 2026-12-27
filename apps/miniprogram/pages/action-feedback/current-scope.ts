import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';

type CaseOverview = components['schemas']['CaseResponse'];
export type AuthorisedReadContext = {
  accountId: string; personId: string; familyId: string; bearerToken: string; readOnly?: true;
};
export type CaseLocator = { caseId: string; version: number };
type SessionUnavailable = { kind: 'session-unavailable'; reason?: 'no-family' };
type CurrentProblem = ({ kind: 'current'; status: CaseOverview['status']; phase: CaseOverview['phase'] } & CaseLocator)
  | { kind: 'unknown' | 'no-current' } | SessionUnavailable;

const unknown = { kind: 'unknown' } as const;
const sessionUnavailable = { kind: 'session-unavailable' } as const;

function projectCase(record: CaseOverview): CurrentProblem {
  return { kind: 'current', caseId: record.id, version: record.version, status: record.status, phase: record.phase };
}

export function createCurrentScope(transport: Transport, onUnauthenticated?: () => void) {
  async function readAdultSession(context: AuthorisedReadContext, signal?: TransportSignal) {
    const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
    const me = await transport.request('/api/v1/me', 'get', options);
    if (signal?.cancelled) return unknown;
    if (me.kind === 'http' && me.status === 401) onUnauthenticated?.();
    if (me.kind !== 'data') return me.kind === 'http' && me.status === 401 ? sessionUnavailable : unknown;
    if (me.data.account.status !== 'ACTIVE' || me.data.account.id !== context.accountId
      || me.data.person.id !== context.personId || me.data.person.profile?.ageBand !== 'ADULT'
      || me.data.person.profile.minorMode) return sessionUnavailable;
    return { kind: 'active' as const, options };
  }

  async function checkCurrentFamily(context: AuthorisedReadContext, options: { bearerToken: string; signal?: TransportSignal }) {
    const family = await transport.request('/api/v1/families/current', 'get', options);
    if (options.signal?.cancelled) return unknown;
    if (family.kind === 'http' && family.status === 401) onUnauthenticated?.();
    if (family.kind === 'http' && family.status === 404 && family.error.code === 'CURRENT_FAMILY_NOT_FOUND') {
      return { kind: 'session-unavailable', reason: 'no-family' } satisfies SessionUnavailable;
    }
    if (family.kind === 'http' && (family.status === 401 || family.status === 403 || family.status === 404)) return sessionUnavailable;
    if (family.kind !== 'data' || family.status !== 200) return unknown;
    return family.data.id === context.familyId ? { kind: 'matched', isManager: family.data.isManager } as const : sessionUnavailable;
  }

  async function readAuthorisedCurrent(context: AuthorisedReadContext, signal?: TransportSignal, requireManager = true): Promise<CurrentProblem> {
    const session = await readAdultSession(context, signal);
    if (session.kind !== 'active') return session;
    const { options } = session;
    const family = await checkCurrentFamily(context, options);
    if (family.kind !== 'matched') return family;
    if (requireManager && !family.isManager) return sessionUnavailable;
    const list = await transport.request('/api/v1/cases', 'get', options);
    if (signal?.cancelled) return unknown;
    if (list.kind === 'http' && list.status === 401) onUnauthenticated?.();
    if (list.kind === 'http' && (list.status === 401 || list.status === 403)) return sessionUnavailable;
    if (list.kind !== 'data' || list.status !== 200) return unknown;
    const current = list.data.items.filter(record => record.primary);
    if (current.length === 0) return { kind: 'no-current' };
    const [record] = current;
    return current.length === 1 && record ? projectCase(record) : unknown;
  }

  async function openAuthorisedCurrent(
    context: AuthorisedReadContext,
    locator: CaseLocator,
    signal?: TransportSignal,
  ): Promise<CurrentProblem> {
    const current = await readAuthorisedCurrent(context, signal);
    if (current.kind === 'session-unavailable') return current;
    if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version !== locator.version) return unknown;
    const detail = await transport.request('/api/v1/cases/{id}', 'get', {
      bearerToken: context.bearerToken,
      pathParams: { id: current.caseId },
      ...(signal ? { signal } : {}),
    });
    if (signal?.cancelled) return unknown;
    if (detail.kind === 'http' && detail.status === 401) onUnauthenticated?.();
    if (detail.kind === 'http' && detail.status === 401) return sessionUnavailable;
    if (detail.kind !== 'data' || detail.status !== 200 || detail.data.id !== current.caseId
      || detail.data.version !== current.version || !detail.data.primary
      || detail.data.status !== current.status || detail.data.phase !== current.phase) return unknown;
    return projectCase(detail.data);
  }

  return { readAuthorisedCurrent, openAuthorisedCurrent };
}
