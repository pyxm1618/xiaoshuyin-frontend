import type { operations } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner, type RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext } from '../family-entry/journey';

type Read = Extract<operations['listConsents']['responses'][200]['content']['application/json'], { scope: unknown }>;
type DecisionList = Extract<operations['listConsents']['responses'][200]['content']['application/json'],
  { items: unknown[]; consentAdministrationRecovery?: never }>;
type Decision = DecisionList['items'][number];
export type DecisionLabel = { index: number; text: string; selectable: boolean };

export async function discoverDecisions(transport: Transport, context: AuthorisedReadContext,
  caseId: string, owner: RequestOwner, loseAccess: () => void) {
  if (context.readOnly || !owner.active) return;
  const result = await transport.request('/api/v1/consents', 'get', {
    bearerToken: context.bearerToken, signal: owner.signal, query: { purpose, caseId, view: 'OWN_A2001_DECISIONS' },
  });
  if (!owner.active) return;
  if (result.kind !== 'data') {
    if (result.kind === 'http' && [401, 403, 404].includes(result.status)) loseAccess();
    return;
  }
  const rows = result.data.items;
  if (rows.some(row => row.caseId !== caseId) || new Set(rows.map(row => row.decisionId)).size !== rows.length) return;
  const descriptions = rows.map(row => [
    labels[row.decision], row.decidedAt, '决定版本 ' + row.version, '问题版本 ' + row.caseVersion,
    '题目版本 ' + row.questionVersion, '场景版本 ' + row.scenePackageVersion,
    '告知版本 ' + row.noticeVersion, '政策版本 ' + row.policyVersion,
    row.revokedBySuccessor ? '后来已撤回' : row.isChainHead ? '读取列表时为该题当前决定' : '该题过往决定',
  ].join(' · '));
  const counts = new Map<string, number>();
  for (const text of descriptions) counts.set(text, (counts.get(text) ?? 0) + 1);
  const items = descriptions.map((text, index) => ({ index, text, selectable: counts.get(text) === 1 }));
  return { items, selected(index: number) {
    return owner.active && Number.isInteger(index) && items[index]?.selectable ? rows[index] : undefined;
  } };
}

type Choice = operations['chooseA2001ModelProcessing']['requestBody']['content']['application/json'];
type Action = Choice['decision'] | 'REVOKED';
type Slot = { caseVersion: number; scenePackageVersion: string };
const purpose = 'A2001_MODEL_PROCESSING';
const labels = { GRANTED: '允许', DECLINED: '拒绝', REVOKED: '撤回' };
export type PurposeView = {
  busy: boolean; message: string; notice: Read['notice']; state: string; effective: boolean; revoked: boolean; decidedAt: string;
  choose: boolean; revoke: boolean; confirmation: string; retry: boolean;
};

function choiceBody(view: Read, decision: Choice['decision']): Choice | undefined {
  if (!view.canChoose || !view.notice || !Object.values(view.notice).every(value => value.trim())) return;
  const { noticeVersion, noticeHash, policyVersion } = view.notice;
  const fields = { ...view.scope, noticeVersion, noticeHash, policyVersion, decision };
  return view.record
    ? { ...fields, expectedDecisionId: view.record.decisionId, expectedVersion: view.record.version }
    : { ...fields, expectedDecisionId: null, expectedVersion: null };
}

function sameSlot(a: Read['scope'], b: Read['scope']) {
  return a.caseId === b.caseId && a.caseVersion === b.caseVersion && a.nodeId === b.nodeId && a.visitId === b.visitId
    && a.questionVersion === b.questionVersion && a.scenePackageVersion === b.scenePackageVersion;
}

export function createModelPurpose(transport: Transport, context: AuthorisedReadContext, caseId: string,
  render: (view: PurposeView | null) => void, createKey: () => Promise<string | undefined>, loseAccess: () => void) {
  let owner: RequestOwner | undefined;
  let view: Read | undefined;
  let slot: Slot | undefined;
  let currentScope: Read['scope'] | undefined;
  let original: Read['record'] = null;
  let recorded = false;
  let historical: Decision | undefined;
  let busy = false;
  let transientReadFailure = false;
  let intent: { action: Action; key?: string; pending?: Read } | undefined;

  function display(message = '') {
    const record = view?.record;
    render({ busy, message, notice: view?.notice ?? null,
      state: !view ? '' : record ? '已' + labels[record.decision] : view.revoked ? '已撤回' : '尚未选择',
      revoked: !!view?.revoked, decidedAt: record?.decidedAt ?? '',
      effective: !!view?.effective, choose: !recorded && !!view && !!choiceBody(view, 'GRANTED'),
      revoke: !!view?.canRevoke && record?.decision === 'GRANTED' && !view.revoked,
      confirmation: intent ? labels[intent.action] : '', retry: !!intent?.key });
  }

  function close() {
    owner?.cancel();
    owner = undefined;
    view = undefined;
    intent = undefined;
    busy = false;
    render(null);
  }

  function reset(next?: Slot) {
    close();
    slot = next;
    historical = undefined;
    currentScope = undefined;
    original = null;
    recorded = false;
  }

  function saved() {
    close();
    recorded = true;
    if (original) display('可查看这条回答的原决定。');
  }

  function denied(result: { kind: string; status?: number }) {
    if (result.kind === 'http' && (result.status === 401 || result.status === 403 || result.status === 404)) {
      loseAccess();
      return true;
    }
    return false;
  }

  async function read(active: RequestOwner, decisionId?: string) {
    transientReadFailure = false;
    if (!active.active || (!slot && !historical) || context.readOnly || (recorded && !decisionId)) return;
    const result = await transport.request('/api/v1/consents', 'get', {
      bearerToken: context.bearerToken, signal: active.signal, query: { purpose, caseId, ...(decisionId ? { decisionId } : {}) },
    });
    if (!active.active || denied(result)) return;
    if (result.kind !== 'data') {
      transientReadFailure = result.kind === 'network' || result.kind === 'timeout'
        || (result.kind === 'http' && result.status >= 500);
      return;
    }
    const data = result.data;
    if (data.accountId !== context.accountId || data.personId !== context.personId || data.familyId !== context.familyId) {
      loseAccess();
      return;
    }
    if (data.scope.caseId !== caseId || (!decisionId && (!slot || data.scope.caseVersion !== slot.caseVersion
      || data.scope.scenePackageVersion !== slot.scenePackageVersion))
      || (data.record && !sameSlot(data.scope, data.record))
      || (decisionId && data.record?.decisionId !== decisionId
        && !(data.revoked && !data.effective && !data.canRevoke && (!data.record || data.record.decision === 'REVOKED')))
      || (currentScope && !sameSlot(currentScope, data.scope))) return;
    if (historical) {
      const record = data.record;
      if (!sameSlot({ ...historical, purpose }, data.scope) || historical.decisionId !== decisionId) return;
      if (record && record.decisionId === decisionId && (record.version !== historical.version
        || record.decision !== historical.decision || record.noticeVersion !== historical.noticeVersion
        || record.policyVersion !== historical.policyVersion || Date.parse(record.decidedAt) !== Date.parse(historical.decidedAt))) return;
      if (data.notice && (data.notice.noticeVersion !== historical.noticeVersion || data.notice.policyVersion !== historical.policyVersion
        || (record && record.decisionId === decisionId && data.notice.noticeHash !== record.noticeHash))) return;
      if (data.canRevoke && (!historical.isChainHead || historical.revokedBySuccessor || historical.decision !== 'GRANTED')) return;
    }
    currentScope = data.scope;
    return data;
  }

  function finish(next?: Read, message = '') {
    view = next;
    busy = false;
    intent = undefined;
    if (next && !recorded && !next.revoked) original = next.record;
    display(next ? message : '暂时无法核对这题的模型用途。');
  }

  function deferRead(previous: Read, action: Action, key: string) {
    view = undefined;
    busy = false;
    intent = { action, key, pending: previous };
    display('还不能确认结果。请先重新查看本人选择。');
  }

  async function open() {
    if (!busy && intent?.pending && owner?.active) return confirm();
    if ((!slot && !historical) || context.readOnly || busy || intent?.key || (recorded && !original && !historical)) return;
    close();
    const active = owner = createRequestOwner();
    busy = true;
    display('正在核对本人选择…');
    const next = await read(active, historical?.decisionId ?? (recorded ? original?.decisionId : undefined));
    if (active.active) finish(next);
  }

  function select(action: Action) {
    if (busy || !view || intent?.key) return;
    if (action === 'REVOKED' ? !view.canRevoke || view.revoked || view.record?.decision !== 'GRANTED'
      : recorded || !choiceBody(view, action)) return;
    intent = { action };
    display();
  }

  function unchanged(previous: Read, next: Read, action: Action) {
    return sameSlot(previous.scope, next.scope) && next.record?.decisionId === previous.record?.decisionId
      && next.record?.version === previous.record?.version && next.record?.decision === previous.record?.decision
      && JSON.stringify(previous.notice) === JSON.stringify(next.notice)
      && (action === 'REVOKED' ? next.canRevoke && !next.revoked && next.record?.decision === 'GRANTED'
        : !!choiceBody(next, action));
  }

  async function confirm() {
    const previous = view ?? intent?.pending;
    if (busy || !intent || !previous || !owner?.active) return;
    const active = owner;
    const { action } = intent;
    const id = action === 'REVOKED' ? previous.record?.decisionId : undefined;
    busy = true;
    display('正在核对本人选择…');
    const fresh = await read(active, id);
    if (!active.active) return;
    if (!fresh && transientReadFailure && intent.key) return deferRead(previous, action, intent.key);
    if (!fresh || !unchanged(previous, fresh, action)) {
      finish(fresh, '信息已有变化，请重新查看。');
      return;
    }
    if (intent.pending && intent.key) {
      view = fresh;
      busy = false;
      intent = { action, key: intent.key };
      display('还不能确认结果。可以按原请求重试。');
      return;
    }
    const key = intent.key ?? await createKey();
    if (!active.active) return;
    if (!key) { finish(previous, '暂时无法提交，请重新选择。'); return; }
    const options = { bearerToken: context.bearerToken, signal: active.signal, header: { 'Idempotency-Key': key } };
    const result = action === 'REVOKED' && id && fresh.record
      ? await transport.request('/api/v1/consents/{id}/revoke', 'post', {
        ...options, pathParams: { id }, body: { purpose, caseId, expectedVersion: fresh.record.version },
      })
      : action !== 'REVOKED'
        ? await transport.request('/api/v1/consents', 'post', { ...options, body: choiceBody(fresh, action)! })
        : undefined;
    if (!active.active || !result || denied(result)) return;
    if (result.kind !== 'data') {
      if (result.kind === 'http' && result.status < 500) {
        const current = await read(active, recorded ? id : undefined);
        if (active.active) finish(current, '未能提交，请核对当前决定。');
      } else {
        const current = await read(active, id);
        if (!active.active) return;
        if (!current && transientReadFailure) return deferRead(fresh, action, key);
        if (!current || !unchanged(fresh, current, action)) {
          finish(current, '请核对重新读取的决定。');
          return;
        }
        busy = false;
        intent = { action, key };
        display('还不能确认结果。可以按原请求重试。');
      }
      return;
    }
    const receipt = result.data;
    if (!sameSlot(fresh.scope, receipt) || receipt.decision !== action) {
      const current = await read(active, id);
      if (active.active) finish(current, '无法核实本次回执，请查看当前决定。');
      return;
    }
    original = id ? fresh.record : receipt;
    const current = await read(active, id);
    if (!active.active) return;
    const matched = id ? current?.revoked && !current.effective && !current.canRevoke
      : current?.record?.decisionId === receipt.decisionId && current.record.version === receipt.version
        && current.record.decision === action;
    finish(current, matched ? '' : '请以重新读取的决定为准。');
  }

  return { reset, saved, open, select, confirm,
    inspect(row: Decision) {
      if (row.caseId !== caseId || context.readOnly || busy) return;
      reset();
      historical = row;
      recorded = true;
      return open();
    },
    collapse() {
      if (busy || intent?.key) return;
      close();
      if (recorded && original) display('可查看这条回答的原决定。');
    },
    cancel() { if (!busy && !intent?.key) { intent = undefined; display(); } },
    writing: () => busy && !!intent };
}
