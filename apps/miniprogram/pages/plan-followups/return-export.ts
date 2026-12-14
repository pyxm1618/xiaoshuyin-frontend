import type { components } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

type Arrangement = components['schemas']['ConfirmedReturn'];
type Receipt = components['schemas']['OwnReturnReceipt'];
export type ExportView =
  | { kind: 'confirm'; arrangement: Arrangement }
  | { kind: 'ready' | 'device-error' | 'file' | 'open-error'; expiresAt: string }
  | { kind: 'downloaded'; expiresAt: string; content: string }
  | { kind: 'checking' | 'opening' | 'submitting' | 'unknown' | 'downloading' | 'unavailable' | 'expired' | 'missing' };

function sameArrangement(a: Arrangement, b: Arrangement) {
  return a.state === b.state && a.dueAt === b.dueAt && a.timezone === b.timezone;
}

function attachmentText({ state, dueAt, timezone }: Arrangement) {
  return JSON.stringify({ state, dueAt, timezone }, null, 2);
}

// Each controller owns one local attachment. The file path never enters page data.
function createAttachment() {
  let path: string | undefined;

  function remove() {
    if (!path) return;
    const fs = wx.getFileSystemManager();
    try {
      fs.unlinkSync(path);
    } catch {
      // If removal fails, erase the contents before a second removal attempt.
      fs.writeFileSync(path, '', 'utf8');
      fs.unlinkSync(path);
    }
    path = undefined;
  }

  function read(value: Arrangement) {
    if (!path) throw new Error('Return attachment is missing');
    const content = wx.getFileSystemManager().readFileSync(path, 'utf8');
    if (content !== attachmentText(value)) throw new Error('Return attachment changed');
    return content;
  }

  function write(value: Arrangement) {
    const fs = wx.getFileSystemManager();
    path = wx.env.USER_DATA_PATH + '/confirmed-return-' + Date.now() + '.json';
    fs.writeFileSync(path, attachmentText(value), 'utf8');
    read(value);
  }

  return { read, write, remove };
}

export function createReturnExport(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator,
  render: (view: ExportView) => void, invalidate: (kind: 'changed' | 'denied') => void) {
  const attachment = createAttachment();
  const owner = createRequestOwner();
  const { signal } = owner;
  const { caseId, version } = locator;
  const { bearerToken } = context;
  let submitted = false;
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

  function removeFile() {
    try {
      attachment.remove();
    } catch {
      wx.showToast({ title: '临时文件清理失败，请清理小程序缓存', icon: 'none' });
    }
  }

  function clear() {
    owner.cancel();
    if (timer !== undefined) clearTimeout(timer);
    selected = undefined;
    key = undefined;
    receipt = undefined;
    removeFile();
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

  function readFailure(result: { kind: string; status?: number }) {
    if (result.kind === 'network' || result.kind === 'timeout' || (result.status ?? 0) >= 500) {
      if (receipt && stillValid()) show({ kind: stage === 'opening' ? 'open-error' : 'device-error', expiresAt: receipt.expiresAt });
      else if (submitted) show({ kind: 'unknown' });
      else show({ kind: 'unavailable' });
    } else {
      stop(result.status === 409 ? 'changed' : 'denied');
    }
    return undefined;
  }

  // The ordinary journey collapses transient failures and some permission failures
  // into one unknown state. Preserve the distinction for same-command retries.
  async function readSource(): Promise<Arrangement | undefined> {
    const options = { bearerToken, signal };
    const me = await transport.request('/api/v1/me', 'get', options);
    if (!owner.active) return;
    if (me.kind !== 'data') return readFailure(me);
    const { account, person } = me.data;
    if (account.id !== context.accountId || account.status !== 'ACTIVE' || person.id !== context.personId
      || person.profile?.ageBand !== 'ADULT' || person.profile.minorMode !== false || context.readOnly) {
      stop('denied');
      return;
    }
    const family = await transport.request('/api/v1/families/current', 'get', options);
    if (!owner.active) return;
    if (family.kind !== 'data') return readFailure(family);
    if (family.data.id !== context.familyId) {
      stop('denied');
      return;
    }
    const list = await transport.request('/api/v1/cases', 'get', options);
    if (!owner.active) return;
    if (list.kind !== 'data') return readFailure(list);
    const primary = list.data.items.filter(item => item.primary);
    const [current] = primary;
    if (primary.length !== 1 || !current || current.id !== caseId || current.status === 'CLOSED'
      || current.status === 'SAFETY_HOLD') {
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
    if (result.kind !== 'data') return readFailure(result);
    if (result.data.state === 'UNAVAILABLE') {
      stop('denied');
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
    submitted = true;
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
    try {
      attachment.write(file.data);
    } catch {
      removeFile();
      show({ kind: 'device-error', expiresAt: receipt.expiresAt });
      return;
    }
    if (stillValid()) show({ kind: 'file', expiresAt: receipt.expiresAt });
  }

  async function openFile() {
    if ((stage !== 'file' && stage !== 'open-error') || !receipt || !stillValid()) return;
    show({ kind: 'opening' });
    const source = await readSource();
    if (!source || !stillValid()) return;
    let content: string;
    try {
      content = attachment.read(source);
    } catch {
      removeFile();
      show({ kind: 'device-error', expiresAt: receipt.expiresAt });
      return;
    }
    if (stillValid()) show({ kind: 'downloaded', expiresAt: receipt.expiresAt, content });
  }

  return { choose, confirm, download, openFile, clear };
}
