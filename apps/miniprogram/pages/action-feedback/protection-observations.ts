import type { components } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createKey } from './command-key';

type Snapshot = Extract<components['schemas']['CaregiverProtectionObservationView'], { state: 'AVAILABLE' }>;
type Condition = Snapshot['conditions'][number];
type Choice = Condition['choices'][number];
type RecordBody = components['schemas']['CaregiverProtectionObservationRequest'];
type EnterBody = Extract<components['schemas']['CaregiverReviewMutationRequest'], { operation: 'ENTER_MAINTENANCE' }>;
type Command = RecordBody | EnterBody;
const route = '/api/v1/cases/{id}/reviews';
const states = { KNOWN: '可以说明', UNKNOWN: '不知道', NOT_COLLECTED: '未收集', DECLINED: '不愿提供', NOT_APPLICABLE: '不适用' };
const times = { KNOWN: '知道发生时间', UNKNOWN: '发生时间不确定' };
const empty = () => ({ state: '', text: '', boolean: '', time: '', date: '', clock: '' });
type Draft = ReturnType<typeof empty>;

function describe(choice: Choice) {
  const v = choice.value;
  const text = v.type === 'TEXT' ? v.valueText : v.type === 'BOOLEAN' ? (v.valueBoolean ? '是' : '否')
    : String(v.valueNumber) + (v.unit ?? '');
  return text + ' · ' + (choice.occurredAt ? '发生于 ' + choice.occurredAt : '发生时间不确定') + ' · 记录于 ' + choice.recordedAt;
}

function project(c: Condition, draft: Draft, selected?: Choice) {
  const descriptions = c.choices.map(describe);
  const counts = new Map<string, number>();
  for (const description of descriptions) counts.set(description, (counts.get(description) ?? 0) + 1);
  return {
    index: c.conditionIndex, title: c.condition, method: c.observationMethod, type: c.input.valueType,
    unit: c.input.valueType === 'NUMBER' ? c.input.unit ?? '' : '', draft,
    states: c.input.valueStates.map(code => ({ code, label: states[code] })),
    times: c.input.occurredTimeStates.map(code => ({ code, label: times[code] })),
    choices: descriptions.map((label, i) => ({ index: i, label, distinct: counts.get(label) === 1,
      selected: c.choices[i]?.sourceRef.id === selected?.sourceRef.id })),
    chosen: selected ? describe(selected) : '',
  };
}
export type ProtectionView = {
  rows: ReturnType<typeof project>[]; busy: boolean; message: string; ready: boolean; retry: boolean;
};

function valueFor(input: Condition['input'], draft: Draft): RecordBody['value'] | undefined {
  const state = input.valueStates.find(s => s === draft.state);
  if (!state) return;
  if (state !== 'KNOWN') return { state };
  if (input.valueType === 'BOOLEAN') {
    if (draft.boolean === 'yes' || draft.boolean === 'no') return { state, type: 'BOOLEAN', valueBoolean: draft.boolean === 'yes' };
    return;
  }
  const text = draft.text.trim();
  if (!text) return;
  if (input.valueType === 'TEXT') return { state, type: 'TEXT', valueText: draft.text };
  if (input.valueType === 'NUMBER' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text) && Number.isFinite(Number(text))) {
    return { state, type: 'NUMBER', valueNumber: Number(text), ...(input.unit !== undefined ? { unit: input.unit } : {}) };
  }
}

function recordBody(s: Snapshot, c: Condition, draft: Draft): RecordBody | undefined {
  const value = valueFor(c.input, draft);
  const occurredTimeState = c.input.occurredTimeStates.find(t => t === draft.time);
  if (!value || !occurredTimeState) return;
  const common = { operation: 'RECORD_REVIEW_PROTECTION_OBSERVATION' as const, planVersionId: s.planVersionId,
    review: s.review, goal: s.goal, conditionIndex: c.conditionIndex, definitionRef: c.definitionRef, value };
  if (occurredTimeState === 'UNKNOWN') return { ...common, occurredTimeState, occurredAt: null };
  const when = new Date(draft.date + 'T' + draft.clock + ':00');
  if (!Number.isFinite(when.getTime())) return;
  const two = (value: number) => String(value).padStart(2, '0');
  if (draft.date !== [String(when.getFullYear()).padStart(4, '0'), two(when.getMonth() + 1), two(when.getDate())].join('-')
    || draft.clock !== two(when.getHours()) + ':' + two(when.getMinutes())) return;
  return { ...common, occurredTimeState, occurredAt: when.toISOString() };
}

function sameScope(a: Snapshot, b: Snapshot) {
  return a.caseId === b.caseId && a.caseVersion === b.caseVersion && a.planVersionId === b.planVersionId
    && a.review.id === b.review.id && a.review.version === b.review.version
    && a.goal.id === b.goal.id && a.goal.version === b.goal.version && a.conditions.length === b.conditions.length
    && a.conditions.every(({ choices: _, ...condition }) => b.conditions.some(({ choices: __, ...other }) =>
      JSON.stringify(condition) === JSON.stringify(other)));
}

function validRows(s: Snapshot) {
  const indices = s.conditions.map(c => c.conditionIndex);
  const ids = s.conditions.flatMap(c => c.choices.map(choice => choice.sourceRef.id));
  return indices.length > 0 && new Set(indices).size === indices.length && new Set(ids).size === ids.length;
}

export function protectionSession(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator,
  publish: (view: ProtectionView | null) => void, refresh: () => void) {
  const owner = createRequestOwner();
  // Journey folds transient failures and ambiguous identity into the same unknown result.
  let temporaryFailure = false;
  const journey = createJourney({ request: (async (...args: unknown[]) => {
    const result = await Reflect.apply(transport.request, transport, args);
    temporaryFailure = temporary(result);
    return result;
  }) as Transport['request'] });
  const options = { signal: owner.signal, bearerToken: context.bearerToken, pathParams: { id: locator.caseId } };
  const expectedTag = '"case-v' + locator.version + '"';
  let etag: string | undefined;
  const drafts = new Map<number, Draft>();
  const selected = new Map<number, Choice>();
  let snapshot: Snapshot | undefined;
  let retry: { body: Command; key: string } | undefined;
  let busy = false;

  function display(message = '') {
    if (!owner.active) return;
    const rows = !etag ? [] : snapshot?.conditions.map(c => project(c, drafts.get(c.conditionIndex) ?? empty(), selected.get(c.conditionIndex))) ?? [];
    publish({ rows, message, busy, retry: !!retry && !!etag, ready: rows.length > 0 && rows.every(r => r.chosen) });
  }
  function clear() {
    snapshot = undefined;
    etag = undefined;
    drafts.clear();
    selected.clear();
    retry = undefined;
  }
  function temporary(result: { kind: string; status?: number }) {
    return result.kind === 'network' || result.kind === 'timeout'
      || (result.kind === 'http' && result.status !== undefined && result.status >= 500);
  }
  async function current() {
    if (!owner.active || context.readOnly) return 'changed';
    temporaryFailure = false;
    const result = await journey.readAuthorisedCurrent(context, owner.signal);
    if (owner.active && temporaryFailure) return 'temporary';
    return owner.active && result.kind === 'current' && result.caseId === locator.caseId && result.version === locator.version
      && result.status === 'OPEN' && result.phase === 'REVIEW' ? 'matched' : 'changed';
  }
  async function read() {
    const before = await current();
    if (before !== 'matched') return before;
    const response = await transport.request(route, 'get', { ...options, query: { view: 'REVIEW_PROTECTION_OBSERVATIONS' } });
    if (response.kind !== 'data') {
      if (!temporary(response)) return 'failed';
      return await current() === 'changed' ? 'changed' : 'temporary';
    }
    if (response.caseEtag !== expectedTag) return 'failed';
    const data = response.data;
    if (data.state === 'UNAVAILABLE') return 'unavailable';
    if (data.caseId !== locator.caseId || data.caseVersion !== locator.version || !validRows(data)) return 'failed';
    const after = await current();
    if (after !== 'matched') return after;
    etag = response.caseEtag;
    return data;
  }
  function accept(next: Awaited<ReturnType<typeof read>>) {
    if (!owner.active) return false;
    if (next === 'temporary' && retry) {
      // Keep the original scope for comparison, never publish it until verified again.
      etag = undefined;
      busy = false;
      display('还无法核对上次提交。请重新查看保护条件，再决定是否按原请求重试。');
      return false;
    }
    if (typeof next === 'string') {
      clear();
      busy = false;
      display(next === 'unavailable' ? '当前没有可查看的保护观察。' : '暂时无法核对保护观察，请重新查看。');
      if (next === 'changed') refresh();
      return false;
    }
    const changed = snapshot && !sameScope(snapshot, next);
    const expired = Array.from(selected).some(([index, original]) => {
      const choices = next.conditions.find(c => c.conditionIndex === index)?.choices ?? [];
      return !choices.some(c => JSON.stringify(c) === JSON.stringify(original))
        || choices.filter(c => describe(c) === describe(original)).length !== 1;
    });
    snapshot = next;
    if (changed || expired) {
      if (changed) drafts.clear();
      selected.clear();
      retry = undefined;
      busy = false;
      display('条件或记录已有变化，请重新核对并选择。');
      return false;
    }
    return true;
  }
  async function open() {
    if (busy || !owner.active) return;
    busy = true;
    display('正在读取保护观察…');
    if (!accept(await read())) return;
    busy = false;
    display(retry ? '还无法确认结果，请核对后决定是否按原请求重试。' : '');
  }
  function edit(index: number, field: string, value: string) {
    if (busy || retry || !snapshot?.conditions.some(c => c.conditionIndex === index)) return;
    if (field !== 'state' && field !== 'text' && field !== 'boolean' && field !== 'time' && field !== 'date' && field !== 'clock') return;
    const draft = { ...(drafts.get(index) ?? empty()) };
    draft[field] = value;
    drafts.set(index, draft);
    display();
  }
  function select(index: number, position: number) {
    if (busy || retry) return;
    const c = snapshot?.conditions.find(row => row.conditionIndex === index);
    const choice = c?.choices[position];
    if (!choice || c?.choices.filter(other => describe(other) === describe(choice)).length !== 1) return;
    if (selected.get(index)?.sourceRef.id === choice.sourceRef.id) selected.delete(index);
    else selected.set(index, choice);
    display();
  }
  async function write(body: Command, key: string, etag: string) {
    const header = { 'If-Match': etag, 'Idempotency-Key': key };
    if (body.operation === 'ENTER_MAINTENANCE') {
      const result = await transport.request(route, 'post', { ...options, header, body });
      if (result.kind !== 'data') return result.kind === 'http' && result.status < 500 ? result.status : 'unknown';
      const r = result.data;
      return r.version === 1 && r.review.id === body.review.id && r.review.version === 2 && r.planVersionId === body.planVersionId
        && r.caseVersion > locator.version && result.caseEtag === '"case-v' + r.caseVersion + '"' ? 'entered' : 'unknown';
    }
    const result = await transport.request(route, 'post', { ...options, header, body });
    if (result.kind !== 'data') return result.kind === 'http' && result.status < 500 ? result.status : 'unknown';
    const r = result.data;
    return r.caseId === locator.caseId && r.caseVersion === locator.version && result.caseEtag === etag
      && r.planVersionId === body.planVersionId && r.review.id === body.review.id && r.review.version === 1
      && r.goal.id === body.goal.id && r.goal.version === body.goal.version && r.conditionIndex === body.conditionIndex
      && r.definitionRef === body.definitionRef && r.sourceRef.type === 'OBSERVATION' && r.sourceRef.id
      && Number.isFinite(Date.parse(r.recordedAt)) ? 'recorded' : 'unknown';
  }
  async function submit(body: Command) {
    if (busy || !owner.active || context.readOnly) return;
    busy = true;
    display('正在核对本次选择…');
    const key = retry?.key ?? await createKey();
    if (!key) { busy = false; display('暂时无法提交，请稍后再试。'); return; }
    if (!accept(await read()) || !owner.active || !etag) return;
    const result = await write(body, key, etag);
    if (!owner.active) return;
    if (result === 'entered' || result === 401 || result === 404) {
      clear();
      publish(null);
      refresh();
      return;
    }
    retry = result === 'unknown' ? { body, key } : undefined;
    if (result === 'recorded' && body.operation === 'RECORD_REVIEW_PROTECTION_OBSERVATION') drafts.delete(body.conditionIndex);
    if (result === 409) selected.clear();
    if (!accept(await read())) return;
    busy = false;
    display(result === 'unknown' ? '还无法确认结果，请核对后决定是否按原请求重试。'
      : result === 'recorded' ? '已记录。请自行选择用于回顾的记录。'
      : result === 409 ? '回顾已有变化，请重新核对。' : '未能提交，请检查填写的内容和所选记录。');
  }
  return {
    open, edit, select,
    record(index: number) {
      if (busy || retry || !snapshot) return;
      const c = snapshot.conditions.find(row => row.conditionIndex === index);
      const body = c && recordBody(snapshot, c, drafts.get(index) ?? empty());
      if (!body) { display('请核对观察结果和发生时间。'); return; }
      return submit(body);
    },
    enter() {
      if (busy || retry || !snapshot || selected.size !== snapshot.conditions.length) return;
      const sourceRefs = snapshot.conditions.flatMap(c => selected.get(c.conditionIndex)?.sourceRef ?? []);
      if (sourceRefs.length !== snapshot.conditions.length) return;
      return submit({ operation: 'ENTER_MAINTENANCE', planVersionId: snapshot.planVersionId, review: snapshot.review, sourceRefs });
    },
    retry() { if (retry && etag) return submit(retry.body); },
    cancel() { owner.cancel(); clear(); },
  };
}
