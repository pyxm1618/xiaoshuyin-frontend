import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { projectRecord, readExactCase, readScopedCases } from './reader';
import type { CaseRecord, RecordSummary } from './reader';

export type CaseHistoryContext = AuthorisedReadContext;
export type SwitchOutcome =
  | { kind: 'switch-confirmed'; record: RecordSummary }
  | { kind: 'switch-stopped'; safety: boolean }
  | { kind: 'switch-unknown' };

function solePrimary(records: CaseRecord[]): CaseRecord | undefined {
  const current = records.filter(record => record.primary && record.status !== 'CLOSED');
  return current.length === 1 ? current[0] : undefined;
}

function uniquelyRecognisable(record: CaseRecord, records: CaseRecord[]): boolean {
  return !records.some(other => other.id !== record.id
    && other.status === record.status && other.phase === record.phase
    && other.createdAt.slice(0, 19) === record.createdAt.slice(0, 19));
}

export function eligibleSwitch(
  context: CaseHistoryContext, records: CaseRecord[], target: CaseRecord,
): { previous: CaseRecord; target: CaseRecord } | undefined {
  const previous = solePrimary(records);
  if (context.readOnly || !previous || records.filter(record => record.id === previous.id).length !== 1
    || records.filter(record => record.id === target.id).length !== 1 || previous.id === target.id
    || previous.status === 'SAFETY_HOLD' || target.primary || target.status === 'SAFETY_HOLD'
    || target.status === 'CLOSED' || !uniquelyRecognisable(previous, records)
    || !uniquelyRecognisable(target, records)) return undefined;
  return { previous, target };
}

export async function readSwitchPair(
  transport: Transport, context: CaseHistoryContext, signal: TransportSignal, id: string,
) {
  const records = await readScopedCases(transport, context, signal, true);
  const target = records?.find(record => record.id === id);
  const pair = records && target && eligibleSwitch(context, records, target);
  if (!pair) return undefined;
  const previous = await readExactCase(transport, context, signal, pair.previous);
  const destination = previous && await readExactCase(transport, context, signal, pair.target);
  return previous && destination ? { previous, target: destination } : undefined;
}

export async function submitPrimarySwitch(
  transport: Transport, context: CaseHistoryContext, signal: TransportSignal,
  reason: string, key: string, reviewed: { previous: CaseRecord; target: CaseRecord },
): Promise<SwitchOutcome> {
  const pair = await readSwitchPair(transport, context, signal, reviewed.target.id);
  const unchanged = (before: CaseRecord, after: CaseRecord) => before.id === after.id && before.version === after.version
    && before.status === after.status && before.phase === after.phase && before.createdAt === after.createdAt;
  if (!pair || signal.cancelled || !unchanged(reviewed.previous, pair.previous) || !unchanged(reviewed.target, pair.target)) {
    return { kind: 'switch-stopped', safety: false };
  }
  const result = await transport.request('/api/v1/cases/{id}/switch-primary', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: pair.target.id },
    header: { 'Idempotency-Key': key },
    body: { reason, expectedPrimaryCaseId: pair.previous.id, expectedPrimaryVersion: pair.previous.version },
  });
  if (result.kind === 'http' && result.status < 500) {
    return { kind: 'switch-stopped', safety: result.error.code === 'SAFETY_HOLD_BLOCKED' };
  }

  // A missing or invalid receipt can follow a committed request. Recheck
  // actual primary but report success only with a matching authoritative receipt.
  const records = await readScopedCases(transport, context, signal, true);
  const current = records && solePrimary(records);
  const detail = current && await readExactCase(transport, context, signal, current);
  if (result.kind !== 'data' || result.status !== 200 || !detail) return { kind: 'switch-unknown' };
  const { primary, previousPrimary } = result.data;
  if (primary.id !== pair.target.id || !primary.primary || primary.status === 'CLOSED'
    || primary.version <= pair.target.version || previousPrimary?.id !== pair.previous.id
    || previousPrimary.primary || previousPrimary.version <= pair.previous.version
    || detail.id !== primary.id || detail.version !== primary.version
    || detail.status !== primary.status || detail.phase !== primary.phase) return { kind: 'switch-unknown' };
  return { kind: 'switch-confirmed', record: projectRecord(detail) };
}
