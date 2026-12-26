import { createReturnHistoryReads } from './return-history';
import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';

export type ReceiptItem = components['schemas']['DataRequestReceiptItem'];
export type ReceiptProgress = components['schemas']['DataRequestProgressWithClaim'];
type ReceiptDetail = components['schemas']['DataRequestDetailsWithClaim'] | ReceiptProgress;
type ReadFailure = { kind: 'expired' | 'unavailable' };
export type ReceiptReads = {
  returnHistory?: ReturnType<typeof createReturnHistoryReads>;
  onReturnSessionExpired?: () => void;
  readPage(cursor: string | undefined, signal: TransportSignal): Promise<
    { kind: 'page'; items: ReceiptItem[]; nextCursor: string | null } | ReadFailure>;
  readDetail(id: string, signal: TransportSignal): Promise<{ kind: 'detail'; receipt: ReceiptDetail } | ReadFailure>;
};
export type ReceiptSubject = { accountId: string; personId: string; bearerToken: string };

function readFailure(result: { kind: string; status?: number }): ReadFailure {
  return { kind: result.kind === 'http' && (result.status === 401 || result.status === 403) ? 'expired' : 'unavailable' };
}

export function createOwnReceiptReads(transport: Transport, subject: ReceiptSubject, onReturnSessionExpired?: () => void): ReceiptReads {
  const bearerToken = subject.bearerToken;
  return {
    returnHistory:createReturnHistoryReads(transport,subject),
    ...(onReturnSessionExpired ? { onReturnSessionExpired } : {}),
    async readPage(cursor, signal) {
      const result = await transport.request('/api/v1/me', 'get', {
        bearerToken, signal, query: { view: 'DATA_REQUEST_RECEIPTS', ...(cursor === undefined ? {} : { cursor }) },
      });
      if (result.kind !== 'data') return readFailure(result);
      const { account, person } = result.data;
      if (account.id !== subject.accountId || person.id !== subject.personId || account.status !== 'ACTIVE'
        || person.profile?.ageBand !== 'ADULT' || person.profile.minorMode !== false) return { kind: 'expired' };
      if (!('dataRequestReceipts' in result.data)) return { kind: 'unavailable' };
      return { kind: 'page', ...result.data.dataRequestReceipts };
    },
    async readDetail(id, signal) {
      const result = await transport.request('/api/v1/data-requests/{id}', 'get', {
        bearerToken, signal, pathParams: { id }, query: { view: 'SCOPE_REVIEW_CLAIM' },
      });
      return (result.kind === 'data' || result.kind === 'progress') && 'scopeReviewClaim' in result.data
        ? { kind: 'detail', receipt: result.data } : readFailure(result);
    },
  };
}
