import type { TransportResult, TransportSignal, StaffVerifiedProcessingResult } from '../miniprogram/transport';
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
export type VerifiedProcessingPage = Extract<StaffVerifiedProcessingResult, { kind: 'data' }>['data'];
export const myVerifiedProcessing = 'MY_VERIFIED_PENDING_PROCESSING';
export type VerifiedProcessingResult = { kind: 'ready'; page: VerifiedProcessingPage }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' | 'invalidCursor' };
const categoryNames = {
  SOURCE: '原始内容', EVIDENCE: '证据', CASE_PLAN_TASK: '个案计划与任务',
  AI_RUN_CONTEXT_CACHE: 'AI 上下文缓存', MEMORY_EMBEDDING_INDEX: '记忆与向量检索索引',
  SCHEDULE_JOB: '排程任务', EXPORT: '导出副本', OBSERVABILITY: '运行观察记录',
  CONTROLLED_OBJECT: '受控对象',
} satisfies Record<VerifiedProcessingPage['items'][number]['pendingCategories'][number], string>;
const statusNames = { IN_PROGRESS: '办理中', PARTIAL: '部分处理', FAILED: '办理失败' } satisfies Record<VerifiedProcessingPage['items'][number]['status'], string>;
export function processingCategoryName(category: keyof typeof categoryNames) { return categoryNames[category]; }
export function processingStatusName(status: keyof typeof statusNames) { return statusNames[status]; }
export function validProcessingCursor(cursor: string): boolean {
  return cursor.length >= 5 && cursor.length <= 128 && /^vp1\.[A-Za-z0-9_-]+$/.test(cursor);
}
export function validProcessingPage(page: VerifiedProcessingPage, cursor?: string): boolean {
  return (page.nextCursor === null || (validProcessingCursor(page.nextCursor) && page.nextCursor !== cursor
      && page.items.length > 0))
    && new Set(page.items.map(row => row.requestId)).size === page.items.length
    && page.items.every(row => {
      // Transport validates exact shape and timestamps. Keep the domain order, never
      // infer a state or a missing category from its position or from the current time.
      const order = Object.keys(categoryNames);
      return Date.parse(row.onlineDueAt) > Date.parse(row.verifiedAt)
        && row.pendingCategories.every((category, index) => index === 0
          || order.indexOf(category) > order.indexOf(row.pendingCategories[index - 1]!));
    });
}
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
