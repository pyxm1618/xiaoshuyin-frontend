import type { Transport, TransportSignal } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { createOwnMessageDeletion } from '../parent-data-rights/own-message-deletion';
import type { OwnMessageDeletionView } from '../parent-data-rights/own-message-deletion';
import type { CaseHistoryContext } from './primary-switch';

export type SourceView =
  | { kind: 'loading' | 'retry' | 'blocked' }
  | { kind: 'choices'; items: { time: string; selectable: boolean }[]; unavailable: boolean; more: boolean }
  | { kind: 'selected'; time: string; action: OwnMessageDeletionView };

export function createHistoryA2001Sources(
  transport: Transport,
  context: CaseHistoryContext,
  caseId: string,
  render: (view: SourceView) => void,
  onAccessLost: () => void,
) {
  let owner = createRequestOwner();
  let currentCursor: string | undefined;
  let nextCursor: string | null = null;
  let choices: { time: string; messageId?: string }[] = [];
  let selected: { time: string; messageId: string } | undefined;

  async function read(cursor: string | undefined, signal: TransportSignal) {
    const result = await transport.request('/api/v1/me', 'get', {
      bearerToken: context.bearerToken, signal,
      query: { view: 'DATA_REQUEST_A2001_SOURCE_CHOICES', caseId, ...(cursor ? { cursor } : {}) },
    });
    if (result.kind === 'http' && result.status === 401) return { kind: 'access-lost' } as const;
    if (result.kind === 'data') {
      if (result.data.account.id !== context.accountId || result.data.person?.id !== context.personId) {
        return { kind: 'access-lost' } as const;
      }
      return { kind: 'choices', page: result.data.dataRequestSourceChoices } as const;
    }
    return {
      kind: result.kind === 'http' && [403, 404, 409, 422].includes(result.status) ? 'blocked' : 'retry',
    } as const;
  }

  const deletion = createOwnMessageDeletion(transport, context, action => {
    if (action?.status === 'unavailable') {
      selected = undefined;
      choices = [];
      render({ kind: 'blocked' });
    } else if (selected && action) render({ kind: 'selected', time: selected.time, action });
  }, createKey, onAccessLost, async (source, signal) => {
    const result = await read(currentCursor, signal);
    if (result.kind === 'access-lost') return 'access-lost';
    if (result.kind === 'retry') return 'unknown';
    if (result.kind === 'choices' && source.caseId === caseId && selected
      && result.page.items.some(item => item.state === 'SELECTABLE' && item.messageId === source.messageId
        && displayTime(item.recordedAt) === selected?.time)) return 'eligible';
    return 'ineligible';
  });

  async function load(cursor?: string): Promise<void> {
    deletion.clear();
    selected = undefined;
    choices = [];
    nextCursor = null;
    currentCursor = cursor;
    owner.cancel();
    const request = createRequestOwner();
    owner = request;
    render({ kind: 'loading' });
    const result = await read(cursor, request.signal);
    if (!request.active) return;
    if (result.kind === 'access-lost') {
      onAccessLost();
    } else if (result.kind === 'choices') {
      choices = result.page.items.map(item => ({
        time: displayTime(item.recordedAt),
        ...(item.state === 'SELECTABLE' ? { messageId: item.messageId } : {}),
      }));
      nextCursor = result.page.nextCursor === cursor ? null : result.page.nextCursor;
      render({
        kind: 'choices',
        items: choices.map(item => ({ time: item.time, selectable: !!item.messageId })),
        unavailable: result.page.hasUnavailableSource,
        more: !!nextCursor,
      });
    } else render({ kind: result.kind });
  }

  function select(index: unknown): void {
    if (typeof index !== 'number' || !Number.isInteger(index) || selected) return;
    const item = choices[index];
    if (!item?.messageId) return;
    selected = { time: item.time, messageId: item.messageId };
    if (deletion.offer({ caseId, messageId: item.messageId })) deletion.choose();
  }

  return {
    load,
    select,
    next: () => nextCursor ? load(nextCursor) : undefined,
    retry: () => load(currentCursor),
    submit: deletion.submit,
    clear() {
      owner.cancel();
      choices = [];
      selected = undefined;
      deletion.clear();
    },
  };
}

function displayTime(recordedAt: string): string {
  return recordedAt.slice(0, 19).replace('T', ' ') + ' UTC';
}
