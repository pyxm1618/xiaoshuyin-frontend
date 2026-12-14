import type { components } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Arrangement = components['schemas']['ConfirmedReturn'];
type Receipt = components['schemas']['OwnReturnReceipt'];
export type ExportView =
  | { kind: 'confirm'; arrangement: Arrangement }
  | { kind: 'ready' | 'device-error'; expiresAt: string }
  | { kind: 'downloaded'; expiresAt: string; content: string }
  | { kind: 'checking' | 'submitting' | 'unknown' | 'downloading' | 'unavailable' | 'expired' | 'missing' };

function sameArrangement(a: Arrangement, b: Arrangement) {
  return a.state === b.state && a.dueAt === b.dueAt && a.timezone === b.timezone;
}

// Read back the actual UTF-8 file before presenting it. Never retain a copy between sessions.
function readAttachment(value: Arrangement): string {
  const fs = wx.getFileSystemManager();
  const path = wx.env.USER_DATA_PATH + '/confirmed-return-' + Date.now() + '.json';
  const bytes = JSON.stringify(value, null, 2);
  try {
    fs.writeFileSync(path, bytes, 'utf8');
    const content = fs.readFileSync(path, 'utf8');
    if (content !== bytes) throw new Error('Incomplete return attachment');
    return content;
  } finally {
    try {
      fs.unlinkSync(path);
    } catch {
      // A failed unlink must not leave readable content in the app's file area.
      fs.writeFileSync(path, '', 'utf8');
      fs.unlinkSync(path);
    }
  }
}

export function createReturnExport(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator,
  render: (view: ExportView) => void, invalidate: (kind: 'changed' | 'denied') => void) {
  const owner = createRequestOwner();
  const { signal } = owner;
  const { caseId, version } = locator;
  const { bearerToken } = context;
  let selected: Arrangement | undefined;
  let key: string | undefined;
  let receipt: Receipt | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stage: ExportView['kind'] | undefined;

  function show(view: ExportView) {
    if (!owner.active) return;
    stage = view.kind;
    render(view);
  }

  function clear() {
    owner.cancel();
    if (timer !== undefined) clearTimeout(timer);
    selected = undefined;
    key = undefined;
    receipt = undefined;
  }

  function stop(kind: 'changed' | 'denied') {
    if (!owner.active) return;
    clear();
    invalidate(kind);
  }

  function stillValid() {
    if (!owner.active || !receipt) return false;
    if (Date.parse(receipt.expiresAt) > Date.now()) return true;
    show({ kind: 'expired' });
    clear();
    return false;
  }

  function scheduleExpiry() {
    if (!stillValid() || !receipt) return;
    timer = setTimeout(scheduleExpiry, Math.min(2147483647, Date.parse(receipt.expiresAt) - Date.now()));
  }

  async function readSource(): Promise<Arrangement | undefined> {
    const current = await createJourney(transport).readAuthorisedCurrent(context, signal);
    if (!owner.active) return;
    if (current.kind !== 'current' || current.caseId !== caseId || current.status === 'CLOSED'
      || current.status === 'SAFETY_HOLD' || context.readOnly) {
      stop('denied');
      return;
    }
    if (current.version !== version) {
      stop('changed');
      return;
    }
    const result = await transport.request('/api/v1/cases/{id}/followups', 'get', {
      bearerToken, signal, pathParams: { id: caseId }, query: { view: 'CURRENT_CONFIRMED_RETURN' }, exportVersion: true,
    });
    if (!owner.active) return;
    if (result.kind !== 'data' || result.data.state === 'UNAVAILABLE') {
      stop(result.kind === 'http' && result.status === 409 ? 'changed' : 'denied');
      return;
    }
    const { state, dueAt, timezone } = result.data;
    const arrangement = { state, dueAt, timezone };
    if (result.caseEtag !== '"case-v' + version + '"' || (selected && !sameArrangement(selected, arrangement))) {
      stop('changed');
      return;
    }
    return arrangement;
  }

  async function choose() {
    if (!owner.active || stage || context.readOnly) return;
    show({ kind: 'checking' });
    const source = await readSource();
    if (!source || !owner.active) return;
    selected = source;
    show({ kind: 'confirm', arrangement: { ...source } });
  }

  async function confirm() {
    if (!owner.active || !selected || (stage !== 'confirm' && stage !== 'unknown')) return;
    show({ kind: 'submitting' });
    const commandKey = key ?? await createKey();
    if (!owner.active) return;
    if (!commandKey) return show({ kind: 'unavailable' });
    key = commandKey;
    const source = await readSource();
    if (!source || !owner.active) return;
    const result = await transport.request('/api/v1/data-requests', 'post', {
      bearerToken, signal, header: { 'Idempotency-Key': commandKey },
      body: { type: 'EXPORT', scope: { kind: 'OWN_CONFIRMED_RETURN', caseId,
        expectedCaseVersion: version, confirmedReturn: source } },
    });
    if (!owner.active) return;
    if (result.kind === 'http') {
      if (result.status === 401 || result.status === 403 || result.status === 404) return stop('denied');
      if (result.status === 409) return stop('changed');
      if (result.status < 500 || result.error.code === 'DEPENDENCY_UNAVAILABLE') return show({ kind: 'unavailable' });
    }
    if (result.kind !== 'data') return show({ kind: 'unknown' });
    if (!result.data || result.data.type !== 'EXPORT' || result.data.scopeKind !== 'OWN_CONFIRMED_RETURN'
      || result.data.status !== 'READY' || !result.data.id || !Number.isFinite(Date.parse(result.data.expiresAt))) {
      return show({ kind: 'unknown' });
    }
    receipt = result.data;
    if (!stillValid()) return;
    scheduleExpiry();
    if (owner.active) show({ kind: 'ready', expiresAt: result.data.expiresAt });
  }

  async function download() {
    if ((stage !== 'ready' && stage !== 'device-error') || !receipt || !selected || !key || !stillValid()) return;
    show({ kind: 'downloading' });
    const source = await readSource();
    if (!source || !stillValid()) return;
    const file = await transport.request('/api/v1/data-requests/{id}/download', 'get', {
      bearerToken, signal, pathParams: { id: receipt.id },
    });
    if (!stillValid()) return;
    if (file.kind === 'http' && (file.status === 401 || file.status === 403)) return stop('denied');
    if (file.kind === 'http' && file.status === 404) {
      show({ kind: 'missing' });
      clear();
      return;
    }
    if (file.kind !== 'data' || Object.keys(file.data).length !== 3 || !sameArrangement(source, file.data)) {
      show({ kind: 'device-error', expiresAt: receipt.expiresAt });
      return;
    }
    let content: string;
    try {
      content = readAttachment(file.data);
    } catch {
      show({ kind: 'device-error', expiresAt: receipt.expiresAt });
      return;
    }
    if (stillValid()) show({ kind: 'downloaded', expiresAt: receipt.expiresAt, content });
  }

  return { choose, confirm, download, clear };
}
