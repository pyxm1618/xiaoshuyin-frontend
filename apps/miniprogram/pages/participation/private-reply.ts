import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';

type Participation = components['schemas']['ParticipationResource'];

export const privateReplyLimit = 2000;

export type PrivateReplyView =
  | { kind: 'checking' | 'notice' | 'submitting' | 'unavailable' | 'retry' | 'receipt-check' | 'recorded' }
  | { kind: 'writing'; canSubmit: boolean };

export function isPrivateReplyContent(content: string): boolean {
  return content.length <= privateReplyLimit && content.trim().length > 0;
}

export async function recordPrivateReply(
  transport: Transport, participation: Participation, bearerToken: string,
  content: string, idempotencyKey: string, signal: TransportSignal,
) {
  const response = await transport.request('/api/v1/participations/{id}/responses', 'post', {
    pathParams: { id: participation.id }, bearerToken, signal, body: { content, idempotencyKey },
  });
  if (response.kind === 'data' && response.status === 201) {
    const receipt = response.data;
    if ('authorPersonId' in receipt && receipt.authorPersonId === participation.personId
      && receipt.caseId === participation.caseId && receipt.participationId === participation.id
      && receipt.content === content) return 'recorded';
  }
  if (response.kind === 'http' && response.status === 401) return 'session-lost';
  if (response.kind === 'http' && [403, 404, 409, 422].includes(response.status)) return 'unavailable';
  return 'retry';
}
