import type { StaffAssignment } from './staff-session';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function referralCaseIds(assignments: StaffAssignment[]): Set<string> {
  const grants = new Set(assignments.filter(row => row.scope === 'GLOBAL'
    && row.capability === 'EXCEPTION_SUPPORT' && row.caseId === null && row.familyId === null
    && row.parentGrantId === null).map(row => row.id));
  const caseRows = assignments.filter(row => row.scope === 'CASE' && row.capability === 'EXCEPTION_SUPPORT');
  return new Set(caseRows.flatMap(row => row.caseId && uuid.test(row.caseId) && row.familyId && uuid.test(row.familyId)
    && row.parentGrantId && grants.has(row.parentGrantId)
    && caseRows.filter(other => other.caseId === row.caseId).length === 1 ? [row.caseId] : []));
}

// #419 d19ac144: listStaffCaseReferrals 200. The published frontend contract does not yet contain this GET.
export type AssignedReferral = {
  referralId: string;
  status: 'ACCEPTED' | 'CONTACTED';
  version: number;
  recordedAt: string;
};

export type AssignedReferralsResult =
  | { kind: 'ready'; items: AssignedReferral[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function referral(value: unknown): value is AssignedReferral {
  const item = record(value);
  return !!item && Object.keys(item).length === 4
    && typeof item.referralId === 'string' && uuid.test(item.referralId)
    && (item.status === 'ACCEPTED' || item.status === 'CONTACTED')
    && typeof item.version === 'number' && Number.isInteger(item.version) && item.version > 0 && item.version <= 2147483647
    && typeof item.recordedAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(item.recordedAt)
    && Number.isFinite(Date.parse(item.recordedAt));
}

export function decodeAssignedReferrals(body: unknown, caseId: string): AssignedReferralsResult {
  const response = record(body);
  if (!response || Object.keys(response).length !== 2 || response.caseId !== caseId
    || !Array.isArray(response.items) || !response.items.every(referral)
    || new Set(response.items.map(item => item.referralId)).size !== response.items.length) return { kind: 'error' };
  return { kind: 'ready', items: response.items };
}
