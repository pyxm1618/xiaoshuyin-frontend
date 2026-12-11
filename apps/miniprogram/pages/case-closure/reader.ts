import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { projectRecord, readExactCase, readScopedCases } from '../case-history/reader';
import type { CaseRecord } from '../case-history/reader';

export type CaseClosureContext = AuthorisedReadContext;

export async function readClosureTarget(
  transport: Transport, context: CaseClosureContext, locator: CaseLocator, signal: TransportSignal,
): Promise<CaseRecord | undefined> {
  if (context.readOnly) return undefined;
  const cases = await readScopedCases(transport, context, signal, true);
  if (!cases || signal.cancelled) return undefined;
  const primary = cases.filter(candidate => candidate.primary);
  const [record] = primary;
  if (primary.length !== 1 || !record || record.id !== locator.caseId
    || record.version !== locator.version || record.status !== 'OPEN') return undefined;

  const label = projectRecord(record);
  if (cases.some(candidate => candidate.id !== record.id && candidate.status === record.status
    && candidate.phase === record.phase && projectRecord(candidate).createdDate === label.createdDate)) return undefined;
  return readExactCase(transport, context, signal, record);
}

export async function readClosedCase(
  transport: Transport, context: CaseClosureContext, record: CaseRecord, signal: TransportSignal,
): Promise<CaseRecord | undefined> {
  const cases = await readScopedCases(transport, context, signal);
  const matches = cases?.filter(candidate => candidate.id === record.id);
  const closed = matches?.[0];
  if (signal.cancelled || matches?.length !== 1 || !closed || closed.status !== 'CLOSED' || closed.phase !== 'CLOSED'
    || closed.primary || closed.version !== record.version + 1 || closed.createdAt !== record.createdAt) return undefined;
  return readExactCase(transport, context, signal, closed);
}
