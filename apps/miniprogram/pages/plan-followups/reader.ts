import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { DraftReceipt } from '../action-feedback/planning';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Followup = components['schemas']['CaregiverExecutionFollowupView'];
type RecordView = Pick<Followup, 'id' | 'status' | 'reviewAt' | 'cancelledAt'> & { due?: true };
export type FollowupView = { kind: 'records'; items: RecordView[] }
  | { kind: 'current-return'; status: 'SCHEDULED' | 'CANCELLED'; due: boolean; time: string; timezone: string; utcFallback: boolean; reviewCheckFailed?: true }
  | { kind: 'resumed-return'; status: 'SCHEDULED'; due: boolean; dueAt: string; trackingMode: 'USER_INITIATED_RETURN';
      time: string; timezone: string; utcFallback: boolean }
  | { kind: 'empty' | 'denied' | 'failed' | 'changed' | 'conflict' | 'current-unavailable' };

export type ConfirmedReturnReviewTarget = { planVersionId: string; caseEtag: string; dueAt: string; timezone: string };
type ConfirmedReturnReviewRead = { kind: 'available'; target: ConfirmedReturnReviewTarget }
  | { kind: 'denied' | 'changed' | 'unavailable' | 'failed' };

export function sameConfirmedReturn(expected: ConfirmedReturnReviewTarget, current?: ConfirmedReturnReviewTarget): current is ConfirmedReturnReviewTarget {
  return expected.planVersionId === current?.planVersionId && expected.caseEtag === current.caseEtag
    && expected.dueAt === current.dueAt && expected.timezone === current.timezone;
}

function failedRead(result: { kind: string; status?: number }): FollowupView {
  if (result.kind === 'http' && (result.status === 401 || result.status === 404)) return { kind: 'denied' };
  if (result.kind === 'http' && result.status === 409) return { kind: 'conflict' };
  return { kind: 'failed' };
}

function localTime(value: string): string {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export async function readPlanFollowups(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, receipt: DraftReceipt,
  signal?: TransportSignal, receiptIsCurrent: () => boolean = () => true,
): Promise<FollowupView> {
  const mayContinue = () => !signal?.cancelled && receiptIsCurrent();
  if (!mayContinue()) return { kind: 'denied' };
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal);
  if (!mayContinue() || current.kind === 'session-unavailable' || current.kind === 'no-current') return { kind: 'denied' };
  if (current.kind !== 'current') return { kind: 'failed' };
  if (current.caseId !== locator.caseId || current.status === 'SAFETY_HOLD') return { kind: 'denied' };
  if (current.version !== locator.version) return { kind: 'changed' };

  const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) };
  const caseOptions = { ...options, pathParams: { id: locator.caseId } };
  const detail = await transport.request('/api/v1/cases/{id}', 'get', caseOptions);
  if (!mayContinue()) return { kind: 'denied' };
  if (detail.kind !== 'data') return failedRead(detail);
  if (detail.data.id !== locator.caseId || !detail.data.primary || detail.data.status === 'SAFETY_HOLD'
    || detail.data.status === 'CLOSED') return { kind: 'denied' };
  if (detail.data.version !== locator.version || detail.data.status !== current.status
    || detail.data.phase !== current.phase) return { kind: 'changed' };

  const exact = await transport.request('/api/v1/plans/{id}', 'get', {
    ...options, pathParams: { id: receipt.id },
  });
  if (!mayContinue()) return { kind: 'denied' };
  if (exact.kind !== 'data') return failedRead(exact);
  const plan = exact.data;
  if (plan.caseId !== locator.caseId || plan.ownerPersonId !== context.personId) return { kind: 'denied' };
  if (plan.id !== receipt.id || plan.version !== receipt.version || plan.contentHash !== receipt.contentHash
    || plan.caseVersion !== locator.version || plan.status === 'SUPERSEDED') return { kind: 'changed' };

  const result = await transport.request('/api/v1/cases/{id}/followups', 'get', {
    ...caseOptions, query: { planVersionId: plan.id },
  });
  if (!mayContinue()) return { kind: 'denied' };
  if (result.kind !== 'data') return failedRead(result);
  if ('view' in result.data) return { kind: 'failed' };
  const { planVersionId, items } = result.data;
  if (planVersionId !== plan.id || items.some(item => item.planVersionId !== plan.id)) return { kind: 'failed' };
  if (items.length === 0) return { kind: 'empty' };
  return { kind: 'records', items: items.map(({ id, status, reviewAt, cancelledAt }) => ({
    id, status, reviewAt: localTime(reviewAt), cancelledAt: cancelledAt === null ? null : localTime(cancelledAt),
    ...(status === 'SCHEDULED' && Date.parse(reviewAt) <= Date.now() ? { due: true as const } : {}),
  })) };
}

export async function readCurrentConfirmedReturn(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, signal: TransportSignal,
  offerReview?: (target: ConfirmedReturnReviewTarget) => void,
): Promise<FollowupView> {
  const result = await transport.request('/api/v1/cases/{id}/followups', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    query: { view: 'CURRENT_CONFIRMED_RETURN' },
  });
  if (result.kind !== 'data') return failedRead(result);
  if (!('view' in result.data) || result.data.view !== 'CURRENT_CONFIRMED_RETURN') return { kind: 'failed' };

  const current = await createJourney(transport).readAuthorisedCurrent(context, signal);
  if (signal.cancelled || current.kind === 'session-unavailable' || current.kind === 'no-current') return { kind: 'denied' };
  if (current.kind !== 'current') return { kind: 'failed' };
  if (current.caseId !== locator.caseId || current.version !== locator.version
    || current.status === 'SAFETY_HOLD' || current.status === 'CLOSED') return { kind: 'changed' };

  const projected = result.data;
  if (projected.state === 'UNAVAILABLE') return { kind: 'current-unavailable' };
  const { state, dueAt, timezone } = projected;
  let reviewCheckFailed = false;
  if (state === 'SCHEDULED' && offerReview && !context.readOnly) {
    const review = await readConfirmedReturnReviewTarget(transport, context, locator, signal);
    if (signal.cancelled || review.kind === 'denied') return { kind: 'denied' };
    if (review.kind === 'changed') return { kind: 'changed' };
    if (review.kind === 'available' && review.target.dueAt === dueAt && review.target.timezone === timezone) offerReview(review.target);
    else reviewCheckFailed = review.kind !== 'unavailable';
  }
  return { kind: 'current-return', status: state, timezone, ...returnClock(dueAt, timezone),
    ...(reviewCheckFailed ? { reviewCheckFailed: true as const } : {}),
    due: state === 'SCHEDULED' && Date.parse(dueAt) <= Date.now() };
}

function returnClock(dueAt: string, timezone: string): { time: string; utcFallback: boolean } {
  const instant = new Date(dueAt);
  let time = dueAt.slice(0, 16).replace('T', ' ');
  let utcFallback = true;
  if (typeof Intl !== 'undefined') {
    try {
      time = new Intl.DateTimeFormat('zh-CN', {
        timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }).format(instant);
      utcFallback = false;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return { time, utcFallback };
}

// A restored appointment is not a confirmed review or an export entitlement.
export async function readCurrentReturn(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, signal: TransportSignal,
  offerReview: (target: ConfirmedReturnReviewTarget) => void, expireSession: () => void,
): Promise<FollowupView> {
  const confirmed = await readCurrentConfirmedReturn(transport, context, locator, signal, offerReview);
  if (signal.cancelled) return { kind: 'denied' };
  if (confirmed.kind !== 'current-unavailable' || context.readOnly) return confirmed;

  const resumed = await transport.request('/api/v1/cases/{id}/followups', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId }, query: { view: 'CURRENT_RESUMED_RETURN' },
  });
  if (signal.cancelled) return { kind: 'denied' };
  if (resumed.kind !== 'data') {
    if (resumed.kind === 'http' && resumed.status === 401) expireSession();
    return failedRead(resumed);
  }
  const arrangement = resumed.data;
  if (arrangement.view !== 'CURRENT_RESUMED_RETURN') return { kind: 'failed' };
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal);
  if (signal.cancelled || current.kind === 'session-unavailable' || current.kind === 'no-current') return { kind: 'denied' };
  if (current.kind !== 'current') return { kind: 'failed' };
  if (current.caseId !== locator.caseId || current.version !== locator.version
    || current.status === 'SAFETY_HOLD' || current.status === 'CLOSED') return { kind: 'changed' };
  if (arrangement.state === 'UNAVAILABLE') return { kind: 'current-unavailable' };
  if (current.status !== 'OPEN' || current.phase !== 'EXECUTION') return { kind: 'changed' };
  return { kind: 'resumed-return', status: arrangement.state, dueAt: arrangement.dueAt, timezone: arrangement.timezone,
    trackingMode: arrangement.trackingMode, ...returnClock(arrangement.dueAt, arrangement.timezone),
    due: Date.parse(arrangement.dueAt) <= Date.now() };
}

export async function readConfirmedReturnReviewTarget(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, signal: TransportSignal,
): Promise<ConfirmedReturnReviewRead> {
  if (context.readOnly || signal.cancelled) return { kind: 'denied' };
  const response = await transport.request('/api/v1/cases/{id}/followups', 'get', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    query: { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY' },
  });
  if (signal.cancelled || (response.kind === 'http' && (response.status === 401 || response.status === 404))) {
    return { kind: 'denied' };
  }
  if (response.kind === 'http' && response.status === 409) return { kind: 'changed' };
  if (response.kind !== 'data' || !response.caseEtag) return { kind: 'failed' };
  if (response.caseEtag !== `"case-v${locator.version}"`) return { kind: 'changed' };
  const entry = response.data;
  if (!('view' in entry) || entry.view !== 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY') return { kind: 'failed' };
  if (entry.state === 'UNAVAILABLE') return { kind: 'unavailable' };
  return { kind: 'available', target: {
    planVersionId: entry.planVersionId, caseEtag: response.caseEtag, dueAt: entry.dueAt, timezone: entry.timezone,
  } };
}
