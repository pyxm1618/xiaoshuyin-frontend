import type { CaseRecord } from './reader';

export type WithdrawalView =
  | { kind: 'recorded'; decision: string; closedAt: string }
  | { kind: 'hidden' | 'retry' | 'session-unavailable' };

// The selected record has already passed the ordinary history read. The
// withdrawal lookup adds to that detail; it never supplies Case authority.
export function projectWithdrawal(
  selected: Pick<CaseRecord, 'id' | 'status'>,
  result: { kind: string; status?: number; data?: unknown },
): WithdrawalView {
  if (selected.status !== 'CLOSED') return { kind: 'hidden' };
  if (result.kind === 'http') {
    if (result.status === 401) return { kind: 'session-unavailable' };
    if (result.status === 404) return { kind: 'hidden' };
  }
  if (result.kind !== 'data' || result.status !== 200) return { kind: 'retry' };

  const record = result.data;
  if (!record || typeof record !== 'object' || !('caseId' in record) || record.caseId !== selected.id
    || !('closureReason' in record) || record.closureReason !== 'USER_WITHDREW'
    || !('closedAt' in record) || typeof record.closedAt !== 'string'
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(record.closedAt)) return { kind: 'retry' };
  const date = new Date(record.closedAt);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== record.closedAt) return { kind: 'retry' };
  return { kind: 'recorded', decision: '你主动结束了这个问题', closedAt: record.closedAt.replace('T', ' ').replace('Z', ' UTC') };
}
