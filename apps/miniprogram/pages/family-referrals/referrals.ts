import type { operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Collection = operations['listCaseReferrals']['responses'][200]['content']['application/json'];
export type Referral = Extract<Collection, { resultKind: 'COMPLETE' }>['items'][number];
export type Decision = 'accept' | 'decline';
export type ReferralSnapshot =
  | { kind: 'records'; items: Referral[] }
  | { kind: 'empty' | 'unknown' | 'unavailable' | 'failed' }
  | { kind: 'session-expired' };

export const referralLabels: Record<Referral['status'], string> = {
  PROPOSED: '待选择',
  ACCEPTED: '已接受转介',
  CONTACTED: '已记录联系尝试',
  CONNECTED: '已记录服务衔接',
  DECLINED: '已拒绝转介',
  UNREACHABLE: '已记录未能联系',
};

export function referralTitle(item: Referral): string {
  const resource = item.resource;
  if (resource.availability === 'CURRENT' && resource.displayName.trim()) return resource.displayName.trim();
  return resource.availability === 'UNAVAILABLE' ? '资源当前不可用' : '资源信息暂未确认';
}

export function recordedTimeLabel(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 23).replace('T', ' ') + ' UTC' : value;
}

export function canDecide(items: Referral[], item: Referral, decision: Decision): boolean {
  const resource = item.resource;
  if (resource.availability === 'UNKNOWN'
    || (resource.availability === 'CURRENT' && !resource.displayName.trim())
    || (decision === 'accept' && resource.availability !== 'CURRENT')) return false;
  if (resource.availability === 'UNAVAILABLE' && items.some(other => other.id !== item.id
    && other.status !== 'DECLINED' && (other.resource.availability !== 'CURRENT' || !other.resource.displayName.trim()))) return false;
  const name = referralTitle(item);
  if (items.some(other => other.id !== item.id && referralTitle(other) === name
    && recordedTimeLabel(other.recordedAt) === recordedTimeLabel(item.recordedAt))) return false;
  return decision === 'accept' ? item.status === 'PROPOSED' : item.status !== 'DECLINED';
}

function sameSelection(before: Referral, after: Referral): boolean {
  const first = before.resource;
  const second = after.resource;
  return before.id === after.id && before.version === after.version
    && before.recordedAt === after.recordedAt && before.status === after.status
    && first.resourceId === second.resourceId && first.resourceVersion === second.resourceVersion
    && first.availability === second.availability
    && (first.availability !== 'CURRENT'
      || (second.availability === 'CURRENT' && first.displayName === second.displayName && first.contactPath === second.contactPath));
}

function readError(result: { kind: string; status?: number }): ReferralSnapshot {
  if (result.kind === 'http' && result.status === 401) return { kind: 'session-expired' };
  if (result.kind === 'http' && [403, 404].includes(result.status ?? 0)) {
    return { kind: 'unavailable' };
  }
  return { kind: 'failed' };
}

export async function readReferrals(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, signal: TransportSignal,
): Promise<ReferralSnapshot> {
  const options = { bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal };
  const summary = await transport.request('/api/v1/cases/{id}/return-summary', 'get', options);
  if (summary.kind !== 'data' || summary.status !== 200) return readError(summary);
  // Both return and safety routes may read admitted support. A referral
  // never changes Case state or opens any regular workflow during Safety Hold.
  const record = summary.data.case;
  if (signal.cancelled || record.id !== locator.caseId || !record.primary
    || record.version < locator.version || record.status === 'CLOSED') return { kind: 'unavailable' };

  const list = await transport.request('/api/v1/cases/{id}/referrals', 'get', options);
  if (list.kind !== 'data' || list.status !== 200) return readError(list);
  if (list.data.resultKind === 'UNKNOWN') return { kind: 'unknown' };
  if (list.data.resultKind === 'UNAVAILABLE') return { kind: 'unavailable' };
  const { items } = list.data;
  if (new Set(items.map(item => item.id)).size !== items.length) return { kind: 'failed' };
  return items.length ? { kind: 'records', items } : { kind: 'empty' };
}

type DecisionResult = { snapshot: ReferralSnapshot; notice: string; retry?: true };

export async function submitReferralDecision(
  transport: Transport, context: AuthorisedReadContext, locator: CaseLocator,
  selected: Referral, decision: Decision, key: string, signal: TransportSignal,
): Promise<DecisionResult> {
  const before = await readReferrals(transport, context, locator, signal);
  const exact = before.kind === 'records' && before.items.find(item => sameSelection(selected, item));
  if (context.readOnly || signal.cancelled || before.kind !== 'records' || !exact || !canDecide(before.items, exact, decision)) {
    return { snapshot: before, notice: '转介信息或权限可能已变化，请核对当前记录。' };
  }
  const options = {
    bearerToken: context.bearerToken, signal,
    pathParams: { id: locator.caseId, referralId: exact.id },
    header: { 'If-Match': `"referral-v${exact.version}"`, 'Idempotency-Key': key },
    body: {},
  };
  const response = decision === 'accept'
    ? await transport.request('/api/v1/cases/{id}/referrals/{referralId}/accept', 'post', options)
    : await transport.request('/api/v1/cases/{id}/referrals/{referralId}/decline', 'post', options);
  if (signal.cancelled) return { snapshot: { kind: 'unavailable' }, notice: '' };
  if (response.kind === 'http' && response.status === 401) {
    return { snapshot: { kind: 'session-expired' }, notice: '' };
  }
  if (response.kind === 'http' && [403, 404].includes(response.status)) {
    return { snapshot: { kind: 'unavailable' }, notice: '当前无法提交这项选择。' };
  }

  const snapshot = await readReferrals(transport, context, locator, signal);
  if (snapshot.kind === 'session-expired') return { snapshot, notice: '' };
  if (response.kind === 'data' && response.status === 200 && snapshot.kind === 'records') {
    const receipt = response.data;
    const expected = decision === 'accept' ? 'ACCEPTED' : 'DECLINED';
    if (receipt.caseId === locator.caseId && receipt.id === exact.id
      && receipt.version === exact.version + 1 && receipt.status === expected
      && snapshot.items.some(item => item.id === receipt.id && item.version === receipt.version
        && item.status === receipt.status && item.recordedAt === receipt.recordedAt
        && item.resource.resourceId === exact.resource.resourceId
        && item.resource.resourceVersion === exact.resource.resourceVersion)) {
      return { snapshot, notice: decision === 'accept' ? '已记录你愿意尝试此转介。' : '已记录你拒绝此转介。' };
    }
  }
  if (response.kind === 'http' && (response.status === 409 || response.status === 422)) {
    return { snapshot, notice: '转介信息或可用条件已变化，请核对当前记录。' };
  }
  return { snapshot, notice: '暂时无法核实这次选择，请核对当前记录。', retry: true };
}
