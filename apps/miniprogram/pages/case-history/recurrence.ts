import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { projectRecord, readExactCase, readScopedCases } from './reader';
import type { CaseRecord, RecordSummary } from './reader';
import type { CaseHistoryContext } from './primary-switch';

type Receipt = components['schemas']['CreateCaseRecurrenceReceipt'];

export type RoundAttempt = {
  source: CaseRecord;
  key: string;
  receipt?: Receipt;
  stopped?: true;
};

export async function readRoundSource(
  transport: Transport, context: CaseHistoryContext, signal: TransportSignal, id: string,
): Promise<CaseRecord | undefined> {
  if (context.readOnly || signal.cancelled) return undefined;
  const records = await readScopedCases(transport, context, signal, true);
  const matches = records?.filter(record => record.id === id);
  const source = matches?.length === 1 ? matches[0] : undefined;
  if (!source || source.status !== 'CLOSED' || source.phase !== 'CLOSED'
    || !Number.isInteger(source.version) || source.version < 1 || source.version > 2147483647 || signal.cancelled
    || records?.some(other => other.id !== id && other.status === 'CLOSED'
      && other.createdAt.slice(0, 19) === source.createdAt.slice(0, 19)
      && other.updatedAt.slice(0, 10) === source.updatedAt.slice(0, 10))) return undefined;
  return readExactCase(transport, context, signal, source);
}

export async function openNewRound(
  transport: Transport, context: CaseHistoryContext, signal: TransportSignal, attempt: RoundAttempt,
): Promise<'receipt' | 'unknown' | 'stopped'> {
  if (attempt.receipt) return 'receipt';
  if (attempt.stopped) return 'stopped';
  const source = await readRoundSource(transport, context, signal, attempt.source.id);
  if (signal.cancelled) return 'unknown';
  if (!source || source.version !== attempt.source.version || source.createdAt !== attempt.source.createdAt) {
    attempt.stopped = true;
    return 'stopped';
  }
  const result = await transport.request('/api/v1/cases/{id}/recurrences', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: source.id },
    header: { 'If-Match': `"case-v${attempt.source.version}"`, 'Idempotency-Key': attempt.key },
    body: { intent: 'CREATE_RECURRENCE' },
  });
  if (signal.cancelled) return 'unknown';
  if (result.kind === 'http' && result.status < 500) {
    attempt.stopped = true;
    return 'stopped';
  }
  if (result.kind !== 'data' || result.status !== 201 || result.data.sourceCaseId !== source.id
    || result.data.caseId === source.id || result.data.caseVersionAtCreation !== 1) return 'unknown';
  attempt.receipt = result.data;
  return 'receipt';
}

export async function readNewRound(
  transport: Transport, context: CaseHistoryContext, signal: TransportSignal, attempt: RoundAttempt,
): Promise<CaseRecord | undefined> {
  const receipt = attempt.receipt;
  if (!receipt || context.readOnly || signal.cancelled) return undefined;
  const records = await readScopedCases(transport, context, signal, true);
  const matches = records?.filter(record => record.id === receipt.caseId);
  const primary = records?.filter(record => record.status !== 'CLOSED' && record.primary);
  const created = matches?.length === 1 ? matches[0] : undefined;
  if (!created || created.version < receipt.caseVersionAtCreation || signal.cancelled
    || (created.status !== 'CLOSED' && primary?.length !== 1)) return undefined;
  return readExactCase(transport, context, signal, created);
}

// Looking up the predecessor of B is never a retry of the original creation command for A.
export type PreviousRound = { kind: 'found'; record: RecordSummary }
  | { kind: 'loading' | 'unavailable' | 'retry' };

export async function lookupPrevious(
  transport: Transport, context: CaseHistoryContext, signal: TransportSignal,
  childId: string, fromCurrent: boolean,
): Promise<PreviousRound | { kind: 'expired' }> {
  if (signal.cancelled || context.readOnly) return { kind: 'unavailable' };
  let expired = false;
  const visible = await readScopedCases(transport, context, signal, false, () => { expired = true; });
  if (signal.cancelled) return { kind: 'unavailable' };
  if (expired) return { kind: 'expired' };
  if (!visible) return { kind: 'retry' };
  const child = visible.find(c => c.id === childId);
  const primary = visible.filter(c => c.primary && c.status !== 'CLOSED');
  if (!child || (fromCurrent ? primary.length !== 1 || primary[0]?.id !== child.id
    : child.primary && child.status !== 'CLOSED')) return { kind: 'unavailable' };

  const link = await transport.request('/api/v1/cases/{id}/recurrences', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: child.id }, query: { view: 'SOURCE' }, signal,
  });
  if (signal.cancelled) return { kind: 'unavailable' };
  if (link.kind === 'http' && link.status === 401) return { kind: 'expired' };
  if (link.kind === 'http' && link.status === 404) return { kind: 'unavailable' };
  if (link.kind !== 'data' || link.status !== 200 || link.data.view !== 'SOURCE') return { kind: 'retry' };
  const source = visible.find(c => c.id === link.data.sourceCaseId && c.id !== child.id
    && c.status === 'CLOSED' && c.phase === 'CLOSED');
  return source ? { kind: 'found', record: projectRecord(source) } : { kind: 'unavailable' };
}
