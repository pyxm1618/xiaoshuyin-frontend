import type { TransportResult, TransportSignal } from '../miniprogram/transport';
import type { StaffAssignment } from './staff-session';

export const dataRequestsPath = '/api/v1/staff/cases/{caseId}/data-requests';
export const claimDataRequestPath = '/api/v1/staff/cases/{caseId}/data-requests/{requestId}/claim';

export const verifyScopePath = '/api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope';
export type ScopeReceipt = Extract<TransportResult<typeof verifyScopePath, 'post'>, { kind: 'data' }>['data'];
export type ScopeReceiptReading = { kind: 'verified'; receipt: ScopeReceipt }
  | { kind: 'unauthenticated' | 'forbidden' | 'unknown' | 'unavailable' };
/** Only an actual ambiguous verification submission can create this in-memory, read-only handle. */
export interface ScopeReceiptRecovery {
  read(signal: TransportSignal): Promise<ScopeReceiptReading>;
  dispose(): void;
}
export type ScopeResult = { kind: 'verified'; receipt: ScopeReceipt }
  | { kind: 'unauthenticated' | 'forbidden' | 'conflict' | 'error' }
  | { kind: 'unknown'; recovery?: ScopeReceiptRecovery };

type PendingPage = Extract<TransportResult<typeof dataRequestsPath, 'get'>, { kind: 'data' }>['data'];
export type ClaimReceipt = Extract<TransportResult<typeof claimDataRequestPath, 'post'>, { kind: 'data' }>['data'];
export type VerificationTarget = ClaimReceipt | PendingPage['items'][number];
export const myPendingScope = 'MY_CLAIMED_PENDING_SCOPE';
export type PendingDataRequests = { kind: 'ready'; page: PendingPage }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };
export type ClaimResult = { kind: 'claimed'; receipt: ClaimReceipt }
  | { kind: 'unauthenticated' | 'forbidden' | 'unknown' | 'conflict' | 'error' };

export function dataRightsAssignments(assignments: StaffAssignment[]): StaffAssignment[] {
  const caseRows = assignments.filter(row => row.scope === 'CASE' && row.capability === 'DATA_RIGHTS');
  return caseRows.filter(row => row.caseId && row.familyId && row.parentGrantId
    && caseRows.filter(other => other.caseId === row.caseId).length === 1
    && assignments.some(grant => grant.id === row.parentGrantId && grant.scope === 'GLOBAL'
      && grant.capability === 'DATA_RIGHTS' && grant.caseId === null && grant.familyId === null
      && grant.parentGrantId === null));
}

export function isCurrentDataRightsAssignment(assignment: StaffAssignment, assignments: StaffAssignment[]): boolean {
  return dataRightsAssignments(assignments).some(row => row.id === assignment.id && row.caseId === assignment.caseId
    && row.familyId === assignment.familyId && row.parentGrantId === assignment.parentGrantId);
}
