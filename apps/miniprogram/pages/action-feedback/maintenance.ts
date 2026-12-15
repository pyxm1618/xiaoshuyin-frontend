import { localDateTime } from './plan-review';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

export type MaintenanceView =
  | { kind: 'loading' | 'unavailable' }
  | { kind: 'expired' | 'completed'; completedAt: string }
  | { kind: 'current'; enteredAt: string; sections: { title: string; lines: string[] }[] };

const unavailable = { kind: 'unavailable' } as const;

export async function readMaintenance(transport: Transport, context: AuthorisedReadContext,
  locator: CaseLocator, signal: TransportSignal): Promise<MaintenanceView> {
  const journey = createJourney(transport);
  async function stillCurrent() {
    if (signal.cancelled) return false;
    const current = await journey.readAuthorisedCurrent(context, signal);
    return !signal.cancelled && current.kind === 'current' && current.caseId === locator.caseId
      && current.version === locator.version && current.status === 'OPEN' && current.phase === 'MAINTENANCE';
  }
  if (!await stillCurrent()) return unavailable;
  const options = { bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId } };
  const etag = `"case-v${locator.version}"`;
  async function readHistory() {
    const history = await transport.request('/api/v1/cases/{id}/reviews', 'get', {
      ...options, query: { view: 'FULL_HISTORY' },
    });
    if (signal.cancelled || history.kind !== 'data' || history.caseEtag !== etag || !('items' in history.data)) return null;
    const { items, planVersionId } = history.data;
    if (new Set(items.map(row => row.id + ':' + row.version)).size !== items.length
      || items.some(row => !('state' in row) && (row.caseId !== locator.caseId || row.planVersionId !== planVersionId
        || row.reviewerSource !== context.personId || row.planSnapshot.ownerPersonId !== context.personId
        || row.planSnapshot.id !== planVersionId || row.planSnapshot.caseId !== locator.caseId
        || row.caseVersion > locator.version))) return null;
    const candidates = items.filter(row => row.version === 2 && ('state' in row
      || (row.caseVersion === locator.version && row.nextAction === 'MAINTENANCE')));
    const completed = candidates[0];
    if (candidates.length !== 1 || !completed || completed.version !== 2) return null;
    const opened = items.find(row => row.id === completed.id && row.version === 1);
    if (!opened || opened.version !== 1 || opened.caseVersion >= locator.version) return null;
    return { planVersionId, completed, opened };
  }
  const first = await readHistory();
  if (!first) return unavailable;
  const { planVersionId, completed } = first;
  if ('state' in completed) {
    return await stillCurrent() ? { kind: 'expired', completedAt: localDateTime(completed.completedAt) } : unavailable;
  }
  const detail = await transport.request('/api/v1/cases/{id}/reviews', 'get', {
    ...options, query: { view: 'MAINTENANCE', planVersionId },
  });
  if (detail.kind === 'http' && detail.status === 404) {
    if (!await stillCurrent()) return unavailable;
    const fresh = await readHistory();
    if (!fresh || fresh.planVersionId !== planVersionId || fresh.completed.id !== completed.id
      || fresh.opened.caseVersion !== first.opened.caseVersion || !await stillCurrent()) return unavailable;
    const completedAt = localDateTime(fresh.completed.completedAt);
    if ('state' in fresh.completed) return { kind: 'expired', completedAt };
    return fresh.completed.completionBasis === null ? { kind: 'completed', completedAt } : unavailable;
  }
  if (signal.cancelled || detail.kind !== 'data' || detail.caseEtag !== etag || !('enteredAt' in detail.data)) return unavailable;
  const record = detail.data;
  if (record.caseVersion !== locator.version || record.planVersionId !== planVersionId
    || record.review.id !== completed.id || record.review.version !== 2 || !await stillCurrent()) return unavailable;
  return { kind: 'current', enteredAt: localDateTime(record.enteredAt), sections: [
    { title: '已经稳定的情况', lines: record.stableConditions },
    { title: '可以继续的做法', lines: record.retainedPractices },
    { title: '下次观察时间（本地时间）', lines: record.checkpoints.map(localDateTime) },
    { title: '问题可能再次出现的信号', lines: record.relapseSignals },
    { title: '什么时候再回来看看', lines: record.reentryConditions },
  ] };
}
