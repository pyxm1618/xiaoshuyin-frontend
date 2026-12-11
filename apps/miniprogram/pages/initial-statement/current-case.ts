import type { Transport, TransportSignal } from '../../transport/index';

export type StatementContext = {
  accountId: string;
  personId: string;
  familyId: string;
  bearerToken: string;
  readOnly?: true;
};
export type CaseLocator = { caseId: string; version: number };

export async function readStatementCase(
  transport: Transport, context: StatementContext, locator: CaseLocator, signal: TransportSignal,
  purpose: 'write' | 'receipt',
) {
  if (signal.cancelled || context.readOnly) return undefined;
  const options = { bearerToken: context.bearerToken, signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (signal.cancelled) return undefined;
  if (me.kind !== 'data') return me.kind === 'http' && [401, 403].includes(me.status) ? undefined : 'unconfirmed' as const;
  if (me.data.account.id !== context.accountId
    || me.data.account.status !== 'ACTIVE' || me.data.person.id !== context.personId
    || me.data.person.profile?.ageBand !== 'ADULT' || me.data.person.profile.minorMode !== false) return undefined;
  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (signal.cancelled) return undefined;
  if (family.kind !== 'data') return family.kind === 'http' && [401, 403, 404].includes(family.status)
    ? undefined : 'unconfirmed' as const;
  if (family.data.id !== context.familyId || !family.data.isManager) return undefined;
  const cases = await transport.request('/api/v1/cases', 'get', options);
  if (signal.cancelled) return undefined;
  if (cases.kind !== 'data') return cases.kind === 'http' && [401, 403, 404].includes(cases.status)
    ? undefined : 'unconfirmed' as const;
  const primary = cases.data.items.filter(record => record.primary);
  const [record] = primary;
  if (primary.length !== 1 || !record || record.id !== locator.caseId || record.status === 'SAFETY_HOLD'
    || (purpose === 'write' && (record.status !== 'OPEN' || record.phase !== 'INTAKE' || record.version !== locator.version))) return undefined;
  if (purpose === 'receipt') return record;
  const caseOptions = { ...options, pathParams: { id: locator.caseId } };
  const detail = await transport.request('/api/v1/cases/{id}', 'get', caseOptions);
  const matches = (candidate: typeof record) => candidate.id === record.id && candidate.primary
    && candidate.version === record.version && candidate.phase === record.phase && candidate.status === record.status;
  if (signal.cancelled || detail.kind !== 'data' || !matches(detail.data)) return undefined;
  const summary = await transport.request('/api/v1/cases/{id}/return-summary', 'get', caseOptions);
  if (signal.cancelled || summary.kind !== 'data' || !matches(summary.data.case) || summary.data.safety.state === 'AVAILABLE') return undefined;
  const { actions } = summary.data;
  if (actions.state === 'UNKNOWN') return record;
  const explicitlyBlocked = actions.items.some(action => action.decision === 'BLOCKED'
    && (action.actionCode === 'CASE_CONTINUE_INTAKE' || action.actionCode === 'INITIAL_PROBLEM_STATEMENT'));
  return !explicitlyBlocked && actions.items.some(action => action.decision === 'ALLOWED'
    && action.target.operationId === 'createCaseMessage' && action.target.parameters.mode === 'INITIAL_PROBLEM_STATEMENT'
    && action.target.parameters.id === record.id && action.target.expectedCaseVersion === record.version) ? record : undefined;
}
