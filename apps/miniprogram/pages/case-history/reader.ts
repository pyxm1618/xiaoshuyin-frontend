import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../action-feedback/current-scope';

export type CaseRecord = components['schemas']['CaseResponse'];

const statusLabels: Record<CaseRecord['status'], string> = {
  OPEN: '处理中', WAITING: '等待中', LOST_CONTACT: '联系中断', SAFETY_HOLD: '已暂停', CLOSED: '已结束',
};

const phaseLabels: Record<CaseRecord['phase'], string> = {
  INTAKE: '初步了解', ASSESSMENT: '评估', PROBLEM_FORMULATION: '理解问题', GOALS: '确定目标',
  PLANNING: '制定方案', EXECUTION: '尝试方案', REVIEW: '回顾', MAINTENANCE: '维持', CLOSED: '结束',
};

export function projectRecord(record: CaseRecord) {
  return {
    id: record.id,
    status: record.status,
    phase: record.phase,
    primary: record.primary,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    statusLabel: statusLabels[record.status],
    phaseLabel: phaseLabels[record.phase],
    createdDate: record.createdAt.slice(0, 10),
    createdTime: record.createdAt.slice(11, 19),
    updatedDate: record.updatedAt.slice(0, 10),
  };
}

export type RecordSummary = ReturnType<typeof projectRecord>;
export type CaseHistory =
  | { kind: 'unavailable' }
  | { kind: 'history'; currentPurposeCaseId?: string; currentRoundId?: string; closed: RecordSummary[]; other: RecordSummary[] }
  | { kind: 'detail'; record: RecordSummary; canSwitch: boolean };

const unavailable = { kind: 'unavailable' } as const;

function captureAudience(context: AuthorisedReadContext, signal: TransportSignal) {
  const { accountId, personId, familyId, bearerToken, readOnly } = context;
  return () => !signal.cancelled && accountId === context.accountId && personId === context.personId
    && familyId === context.familyId && bearerToken === context.bearerToken && readOnly === context.readOnly;
}

async function readScopedCaseAudience(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, requireManager: boolean,
  onUnauthenticated?: () => void,
) {
  const isCurrent = captureAudience(context, signal);
  if (!isCurrent() || !context.bearerToken.trim()) return undefined;
  const options = { bearerToken: context.bearerToken, signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (isCurrent() && me.kind === 'http' && me.status === 401) onUnauthenticated?.();
  if (!isCurrent() || me.kind !== 'data' || me.status !== 200
    || me.data.account.status !== 'ACTIVE' || me.data.account.id !== context.accountId
    || me.data.person.id !== context.personId || me.data.person.profile?.ageBand !== 'ADULT'
    || me.data.person.profile.minorMode !== false) return undefined;

  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (isCurrent() && family.kind === 'http' && family.status === 401) onUnauthenticated?.();
  if (!isCurrent() || family.kind !== 'data' || family.status !== 200 || family.data.id !== context.familyId
    || (requireManager && !family.data.isManager)) return undefined;

  const list = await transport.request('/api/v1/cases', 'get', options);
  if (isCurrent() && list.kind === 'http' && list.status === 401) onUnauthenticated?.();
  if (!isCurrent() || list.kind !== 'data' || list.status !== 200) return undefined;
  if (new Set(list.data.items.map(record => record.id)).size !== list.data.items.length) return undefined;
  return { records: list.data.items, canManage: family.data.isManager && !context.readOnly };
}

export async function readScopedCases(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, requireManager = false,
  onUnauthenticated?: () => void,
) {
  const audience = await readScopedCaseAudience(transport, context, signal, requireManager, onUnauthenticated);
  return audience?.records;
}

export async function readExactCase(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, expected: CaseRecord, onUnauthenticated?: () => void,
): Promise<CaseRecord | undefined> {
  const isCurrent = captureAudience(context, signal);
  if (!isCurrent()) return undefined;
  const detail = await transport.request('/api/v1/cases/{id}', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: expected.id },
  });
  if (isCurrent() && detail.kind === 'http' && detail.status === 401) onUnauthenticated?.();
  if (!isCurrent() || detail.kind !== 'data' || detail.status !== 200 || detail.data.id !== expected.id
    || detail.data.version !== expected.version || detail.data.status !== expected.status
    || detail.data.phase !== expected.phase || detail.data.primary !== expected.primary
    || detail.data.createdAt !== expected.createdAt) return undefined;
  return detail.data;
}

export async function readCaseHistory(
  transport: Transport, context: AuthorisedReadContext, signal: TransportSignal, selectedId?: string,
  canSwitch: (records: CaseRecord[], target: CaseRecord) => boolean = () => false,
  options?: { includeCurrentPurposeCase?: boolean; includeRoundLookup?: boolean; onUnauthenticated?: () => void },
): Promise<CaseHistory> {
  const isCurrent = captureAudience(context, signal);
  const audience = await readScopedCaseAudience(transport, context, signal, false, options?.onUnauthenticated);
  if (!isCurrent() || !audience) return unavailable;
  const visible = audience.records;
  const records = visible.filter(record => record.status === 'CLOSED' || !record.primary);
  if (selectedId === undefined) {
    const primary = visible.filter(record => record.primary && record.status !== 'CLOSED');
    const current = options?.includeCurrentPurposeCase && !context.readOnly && primary.length === 1 && primary[0]?.status === 'OPEN' ? primary[0] : undefined;
    return {
      kind: 'history', ...(current ? { currentPurposeCaseId: current.id } : {}),
      ...(options?.includeRoundLookup && !context.readOnly && primary.length === 1 && primary[0] ? { currentRoundId: primary[0].id } : {}),
      closed: records.filter(record => record.status === 'CLOSED').map(projectRecord),
      other: records.filter(record => record.status !== 'CLOSED').map(projectRecord),
    };
  }

  const matches = records.filter(record => record.id === selectedId);
  const [selected] = matches;
  if (matches.length !== 1 || !selected) return unavailable;
  const detail = await readExactCase(transport, context, signal, selected, options?.onUnauthenticated);
  if (!isCurrent() || !detail) return unavailable;
  return { kind: 'detail', record: projectRecord(detail), canSwitch: audience.canManage && canSwitch(visible, detail) };
}
