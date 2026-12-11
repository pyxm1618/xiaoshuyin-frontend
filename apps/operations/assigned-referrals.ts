import type { TransportResult } from '../miniprogram/transport';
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

export const assignedReferralsPath = '/api/v1/staff/cases/{id}/referrals';
type AssignedReferralsResponse = Extract<TransportResult<typeof assignedReferralsPath, 'get'>, { kind: 'data' }>['data'];

export type AssignedReferralsResult =
  | { kind: 'ready'; items: AssignedReferralsResponse['items'] }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

export function readExactAssignedReferrals(body: AssignedReferralsResponse, caseId: string): AssignedReferralsResult {
  if (body.caseId !== caseId || new Set(body.items.map(item => item.referralId)).size !== body.items.length) {
    return { kind: 'error' };
  }
  return { kind: 'ready', items: body.items };
}
