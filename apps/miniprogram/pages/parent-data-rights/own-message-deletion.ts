import type { Transport, TransportSignal } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext } from '../family-entry/journey';

type SourceEligibility = 'eligible' | 'unknown' | 'access-lost' | 'ineligible';
type OwnMessage = { caseId: string; messageId: string };
export type OwnMessageDeletionView = {
  status: 'available' | 'confirm' | 'submitting' | 'unknown' | 'received' | 'unavailable';
  submittedAt?: string;
};

export function createOwnMessageDeletion(
  transport: Transport,
  context: AuthorisedReadContext,
  render: (view: OwnMessageDeletionView | null) => void,
  createKey: () => Promise<string | undefined>,
  onAccessLost: () => void,
  verifySource?: (source: OwnMessage, signal: TransportSignal) => Promise<SourceEligibility>,
) {
  const journey = createJourney(transport);
  let owner: ReturnType<typeof createRequestOwner> | undefined;
  let message: OwnMessage | undefined;
  let key: string | undefined;
  let view: OwnMessageDeletionView | undefined;

  function show(next: OwnMessageDeletionView['status'], submittedAt?: string): void {
    view = { status: next, ...(submittedAt ? { submittedAt } : {}) };
    render(view);
  }

  function reset(): void {
    owner?.cancel();
    owner = undefined;
    message = undefined;
    key = undefined;
    view = undefined;
  }

  function clear(): void {
    reset();
    render(null);
  }

  function loseAccess(): void {
    reset();
    onAccessLost();
  }

  function offer(source: OwnMessage): boolean {
    if (message?.caseId === source.caseId && message.messageId === source.messageId && view) {
      render(view);
      return true;
    }
    reset();
    const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
    if (context.readOnly || !uuid.test(source.caseId) || !uuid.test(source.messageId)) {
      render(null);
      return false;
    }
    message = { caseId: source.caseId, messageId: source.messageId };
    owner = createRequestOwner();
    show('available');
    return true;
  }

  function choose(): void {
    if (view?.status === 'available') show('confirm');
  }

  function cancel(): void {
    if (view?.status === 'confirm') show('available');
  }

  async function verifyCurrentSource(source: OwnMessage, signal: TransportSignal): Promise<SourceEligibility> {
    const current = await journey.readAuthorisedCurrent(context, signal);
    if (current.kind === 'unknown') return 'unknown';
    if (current.kind === 'session-unavailable') return 'access-lost';
    return current.kind === 'current' && current.caseId === source.caseId ? 'eligible' : 'ineligible';
  }

  async function submit(): Promise<void> {
    const request = owner;
    const source = message;
    if (!request?.active || !source || (view?.status !== 'confirm' && view?.status !== 'unknown')) return;
    show('submitting');
    const eligibility = await (verifySource ?? verifyCurrentSource)(source, request.signal);
    if (!request.active) return;
    if (eligibility === 'unknown') {
      show(key ? 'unknown' : 'confirm');
      return;
    }
    if (eligibility === 'access-lost') {
      loseAccess();
      return;
    }
    if (eligibility !== 'eligible') {
      if (verifySource) {
        key = undefined;
        message = undefined;
        show('unavailable');
        return;
      }
      clear();
      return;
    }
    const nextKey = key ?? await createKey();
    if (!request.active) return;
    if (!nextKey) {
      show('confirm');
      return;
    }
    key = nextKey;
    const result = await transport.request('/api/v1/data-requests', 'post', {
      bearerToken: context.bearerToken, signal: request.signal,
      header: { 'Idempotency-Key': key },
      body: { type: 'DELETE', scope: { kind: 'OWN_DIALOGUE_MESSAGE', ...source } },
    });
    if (!request.active) return;
    if (result.kind === 'data' && (result.status === 200 || result.status === 201)) {
      key = undefined;
      show('received', result.data.submittedAt);
    } else if (result.kind === 'http' && (result.status === 401 || (result.status === 403 && !verifySource))) {
      loseAccess();
    } else if (result.kind === 'http' && [403, 404, 409, 422].includes(result.status)) {
      key = undefined;
      show('unavailable');
    } else show('unknown');
  }

  return { offer, choose, cancel, submit, clear };
}
