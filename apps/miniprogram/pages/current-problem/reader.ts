import type { components, operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { StatementContext, CaseLocator } from '../initial-statement/current-case';

type CaseRecord = components['schemas']['CaseResponse'];
type Summary = operations['getCaseReturnSummary']['responses'][200]['content']['application/json'];

export type CurrentProblem =
  | { kind: 'unavailable' | 'unknown' | 'no-current' | 'changed' }
  | { kind: 'safety'; reason: string; support: string[] }
  | { kind: 'current'; locator: CaseLocator; statusLabel: string; phaseLabel: string;
      understanding: string; scene: string; changes: string[]; action: string; support: string[]; canOpenStatement: boolean };

const statusLabels: Record<CaseRecord['status'], string> = {
  OPEN: '处理中', WAITING: '等待中', LOST_CONTACT: '联系中断', SAFETY_HOLD: '安全停步', CLOSED: '已结束',
};
const phaseLabels: Record<CaseRecord['phase'], string> = {
  INTAKE: '初步了解', ASSESSMENT: '评估', PROBLEM_FORMULATION: '理解问题', GOALS: '确定目标',
  PLANNING: '制定方案', EXECUTION: '尝试方案', REVIEW: '回顾', MAINTENANCE: '维持', CLOSED: '结束',
};
function failure(result: { kind: string; status?: number }): CurrentProblem {
  return { kind: result.kind === 'http' && [401, 403, 404].includes(result.status ?? 0) ? 'unavailable' : 'unknown' };
}
function matches(left: CaseRecord, right: CaseRecord): boolean {
  return left.id === right.id && left.primary && left.version === right.version
    && left.phase === right.phase && left.status === right.status;
}
function statementOffered(actions: Summary['actions'], record: CaseRecord): boolean {
  if (actions.state === 'UNKNOWN') return true;
  if (actions.items.some(action => action.decision === 'BLOCKED'
    && ['CASE_CONTINUE_INTAKE', 'INITIAL_PROBLEM_STATEMENT'].includes(action.actionCode))) return false;
  return actions.items.some(action => action.decision === 'ALLOWED' && action.target.operationId === 'createCaseMessage'
    && action.target.parameters.id === record.id && action.target.parameters.mode === 'INITIAL_PROBLEM_STATEMENT'
    && action.target.expectedCaseVersion === record.version);
}

export async function readCurrentProblem(
  transport: Transport, context: StatementContext, signal: TransportSignal, expectedCaseId?: string,
): Promise<CurrentProblem> {
  const options = { bearerToken: context.bearerToken, signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (signal.cancelled || me.kind !== 'data') return failure(me);
  if (me.data.account.id !== context.accountId || me.data.account.status !== 'ACTIVE'
    || me.data.person.id !== context.personId || me.data.person.profile?.ageBand !== 'ADULT'
    || me.data.person.profile.minorMode !== false) return { kind: 'unavailable' };
  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (signal.cancelled || family.kind !== 'data') return failure(family);
  if (family.data.id !== context.familyId) return { kind: 'unavailable' };

  const cases = await transport.request('/api/v1/cases', 'get', options);
  if (signal.cancelled || cases.kind !== 'data') return failure(cases);
  const primary = cases.data.items.filter(record => record.primary);
  if (primary.length === 0) return { kind: 'no-current' };
  const [record] = primary;
  if (primary.length !== 1 || !record) return { kind: 'unknown' };
  if (expectedCaseId && expectedCaseId !== record.id) return { kind: 'changed' };
  const caseOptions = { ...options, pathParams: { id: record.id } };
  const detail = await transport.request('/api/v1/cases/{id}', 'get', caseOptions);
  if (signal.cancelled || detail.kind !== 'data') return failure(detail);
  if (!matches(detail.data, record)) return { kind: 'changed' };

  const summary = await transport.request('/api/v1/cases/{id}/return-summary', 'get', caseOptions);
  if (signal.cancelled) return { kind: 'unavailable' };
  if (summary.kind !== 'data') {
    const result = failure(summary);
    return record.status === 'SAFETY_HOLD' && result.kind === 'unknown'
      ? { kind: 'safety', reason: '', support: [] } : result;
  }
  const { case: disclosed, understanding, scene, comparison, actions, safety, support } = summary.data;
  if (!matches(disclosed, record)) return { kind: 'changed' };
  const resources = support.state === 'AVAILABLE'
    ? support.value.resources.map(resource => [resource.label, resource.contact].filter(Boolean).join(' ')) : [];
  if (record.status === 'SAFETY_HOLD' || safety.state === 'AVAILABLE') {
    return { kind: 'safety', reason: safety.state === 'AVAILABLE' ? safety.value.publicReason : '', support: resources };
  }

  const statuses = { PRESENTED: '已呈现', DISPUTED: '存在异议', CONFIRMED: '已确认' };
  const known = understanding.state === 'AVAILABLE' && understanding.value.status !== 'DRAFT'
    && understanding.value.status !== 'SUPERSEDED' ? understanding.value : undefined;
  const canOpenStatement = !context.readOnly && family.data.isManager && record.status === 'OPEN'
    && record.phase === 'INTAKE' && statementOffered(actions, record);
  return {
    kind: 'current', locator: { caseId: record.id, version: record.version },
    statusLabel: statusLabels[record.status], phaseLabel: phaseLabels[record.phase],
    understanding: known
      ? `当前问题理解第 ${known.formulationVersion} 版，${statuses[known.status as keyof typeof statuses]}${known.reviewState === 'NEEDS_REVIEW' ? '，待复核' : ''}。`
      : '当前问题理解暂不可查看。',
    scene: scene.state === 'AVAILABLE' ? '已确认当前评估进展。' : '当前评估进展暂不可查看。',
    changes: comparison.state === 'VERIFIED' ? comparison.changes.map(change => change.description) : [],
    action: actions.state === 'UNKNOWN' ? '当前可用动作以实际核对为准。' : '',
    support: resources, canOpenStatement,
  };
}
