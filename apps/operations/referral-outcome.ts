import { type RequestOptions, type Transport, type TransportResult, type TransportSignal } from '../miniprogram/transport';
import { createRequestOwner } from '../miniprogram/transport/lifecycle';
import { assignedReferralsPath, type AssignedReferralsResult } from './assigned-referrals';
import type { StaffAssignment } from './staff-session';

export const connectedPath = '/api/v1/staff/cases/{id}/referrals/{referralId}/connected';
export const unreachablePath = '/api/v1/staff/cases/{id}/referrals/{referralId}/unreachable';
type Evidence = RequestOptions<typeof connectedPath, 'post'>['body']['handoffEvidenceRef'];
type Receipt = Extract<TransportResult<typeof connectedPath, 'post'>, { kind: 'data' }>['data'];
type Status = 'CONNECTED' | 'UNREACHABLE';
type Fault = 'unauthenticated' | 'forbidden' | 'unavailable' | 'error';
type Read<T> = { kind: 'ready'; items: T[] } | { kind: Fault };
export interface OutcomeScope {
  readonly accountId: string;
  readonly personId: string;
  readonly assignment: Readonly<StaffAssignment>;
}
type CandidateCommon = {
  readonly accountId: string; readonly personId: string; readonly assignmentId: string; readonly parentGrantId: string;
  readonly familyId: string; readonly caseId: string; readonly referralId: string; readonly version: number;
  readonly service: string; readonly detail: string;
};
type Attempt = Readonly<{ occurredAt: string; evidenceRef: Readonly<Evidence> }>;
export type OutcomeCandidate = CandidateCommon & (
  | { readonly status: 'CONNECTED'; readonly occurredAt: string; readonly handoffEvidenceRef: Readonly<Evidence> }
  | { readonly status: 'UNREACHABLE'; readonly attempts: readonly Attempt[] }
);
// This endpoint returns CURRENT CONTACTED work items only, whether an intent
// has never dispatched or has an unresolved response. No terminal replay view.
export type OutcomeSource = (scope: OutcomeScope, signal: TransportSignal) => Promise<Read<OutcomeCandidate>>;
export async function readContractOutcomeSelection(transport: Transport, bearerToken: string,
  scope: OutcomeScope, signal: TransportSignal, httpStatus: () => number | undefined): Promise<Read<OutcomeCandidate>> {
  const { assignment } = scope;
  if (!assignment.caseId || !assignment.familyId || !assignment.parentGrantId) return {kind:'forbidden'};
  const {caseId, familyId, parentGrantId}=assignment;
  const response=await transport.request(assignedReferralsPath,'get',{
    bearerToken,signal,pathParams:{id:caseId},query:{view:'OUTCOME_SELECTION'},
  },{outcomeSelection:true});
  if (httpStatus()===401) return {kind:'unauthenticated'};
  if (httpStatus()===403 || httpStatus()===404) return {kind:'forbidden'};
  if (response.kind==='http' && response.status===503) return {kind:'unavailable'};
  if (response.kind!=='data' || response.data.caseId!==caseId) return {kind:'error'};
  const {items}=response.data;
  if (new Set(items.map(row=>row.referralId)).size!==items.length) return {kind:'error'};
  return {kind:'ready',items:items.flatMap(row=>row.outcomes.map((outcome):OutcomeCandidate=>{
    const common={accountId:scope.accountId,personId:scope.personId,assignmentId:assignment.id,
      parentGrantId,familyId,caseId,referralId:row.referralId,version:row.version,
      service:row.serviceLabel,detail:outcome.description};
    return outcome.kind==='CONNECTED'
      ? {...common,status:'CONNECTED',occurredAt:outcome.occurredAt,handoffEvidenceRef:outcome.handoffEvidenceRef}
      : {...common,status:'UNREACHABLE',attempts:outcome.attempts};
  }))};
}
type PostResult = { kind: 'receipt'; receipt: Receipt } | { kind: Fault | 'unknown' | 'conflict' | 'ineligible' };
export interface OutcomePorts {
  authorize(signal: TransportSignal): Promise<'ready' | Fault>;
  read(signal: TransportSignal): Promise<AssignedReferralsResult>;
  source: OutcomeSource;
  post(candidate: OutcomeCandidate, key: string, signal: TransportSignal, dispatched: () => void): Promise<PostResult>;
}
export const outcomeLabel = (status: Status) => status === 'CONNECTED' ? '已完成服务衔接' : '已有依据确认联系失败';
type ShownOccurrence = Readonly<{ occurredAt: string; displayTime: string }>;
export type OutcomeChoice = Readonly<{ service: string; detail: string; times: readonly ShownOccurrence[]; status: Status }>;
type BlockedOutcome = Readonly<Pick<OutcomeChoice, 'service' | 'detail' | 'status'> & {
  displayTimes: readonly string[]; count: number;
}>;
type State =
  | { kind: 'idle' | 'loading' | 'sending' | 'checking-unknown' | 'unknown' | 'ambiguous' | 'ineligible' | 'conflict' | 'unavailable' | 'error' | 'forbidden' | 'unauthenticated' }
  | { kind: 'retry-unavailable'; reason?: 'ambiguous' }
  | { kind: 'ready'; choices: readonly OutcomeChoice[]; blocked: readonly BlockedOutcome[] }
  | { kind: 'confirm'; choice: OutcomeChoice }
  | { kind: 'recorded'; status: Status; at: string; refreshed: boolean };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const locator = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const version = (n: number) => Number.isInteger(n) && n > 0 && n <= 2147483647;
const visible = (s: string) => s.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, '').replace(/\s+/gu, ' ').trim();
function validRef(e: Readonly<Evidence>): boolean {
  return locator.test(e.sourceId) && locator.test(e.recordId) && locator.test(e.recordVersion);
}
function refs(c: OutcomeCandidate): readonly Readonly<Evidence>[] {
  return c.status === 'CONNECTED' ? [c.handoffEvidenceRef] : c.attempts.map(a=>a.evidenceRef);
}
const refKey = (e: Readonly<Evidence>) => JSON.stringify([e.sourceId, e.recordId, e.recordVersion]);
function exactKey(c: OutcomeCandidate): string {
  const occurrences = c.status==='CONNECTED'
    ? [[c.occurredAt, refKey(c.handoffEvidenceRef)]]
    : c.attempts.map(a=>[a.occurredAt,refKey(a.evidenceRef)]);
  return JSON.stringify([c.accountId, c.personId, c.assignmentId, c.parentGrantId, c.familyId, c.caseId, c.referralId,
    c.version, c.service, c.detail, c.status, occurrences]);
}
function snapshotCandidate(c: OutcomeCandidate): OutcomeCandidate {
  if (c.status === 'CONNECTED') return Object.freeze({ ...c, handoffEvidenceRef: Object.freeze({ ...c.handoffEvidenceRef }) });
  return Object.freeze({ ...c, attempts: Object.freeze(c.attempts.map(a=>Object.freeze({
    occurredAt:a.occurredAt,evidenceRef:Object.freeze({...a.evidenceRef}),
  }))) });
}
function prepare(scope: OutcomeScope, rows: OutcomeCandidate[], raw: Extract<AssignedReferralsResult,{kind:'ready'}>) {
  const { assignment: a } = scope;
  const candidates = rows.map(candidate => {
    const service = visible(candidate.service), detail = visible(candidate.detail);
    const occurred = candidate.status==='CONNECTED' ? [candidate.occurredAt] : candidate.attempts.map(a=>a.occurredAt);
    // Format exactly once, in original order, for both list and confirmation.
    // Hidden milliseconds or internal identifiers cannot disambiguate work.
    const times=Object.freeze(occurred.map(occurredAt=>{
      const date=new Date(occurredAt);
      return Object.freeze({occurredAt,displayTime:Number.isFinite(date.valueOf()) ? date.toLocaleString('zh-CN') : ''});
    }));
    const choice = Object.freeze({ service, detail, times, status: candidate.status });
    const evidence = refs(candidate);
    const valid = candidate.accountId === scope.accountId && candidate.personId === scope.personId
      && candidate.assignmentId === a.id && candidate.parentGrantId === a.parentGrantId
      && candidate.caseId === a.caseId && candidate.familyId === a.familyId
      && uuid.test(candidate.referralId)
      && version(candidate.version) && candidate.version < 2147483647
      && !!service && !!detail && times.length > 0 && times.every(t=>!!t.displayTime)
      && evidence.length > 0 && evidence.every(validRef)
      && new Set(evidence.map(refKey)).size === evidence.length && exactCurrent(raw,candidate);
    const displayTimes=Object.freeze(times.map(t=>t.displayTime));
    return { choice, candidate: snapshotCandidate(candidate), valid, displayTimes,
      signature: JSON.stringify([service, outcomeLabel(candidate.status), detail, displayTimes.length, displayTimes]) };
  });
  // Inconsistent or invalid source is not equivalent to an authoritative empty
  // reply. Never silently remove a conflicting row or split a failure group.
  if (candidates.some(row=>!row.valid)
    || new Set(candidates.map(row=>exactKey(row.candidate))).size!==candidates.length) return null;
  const groups = new Map<string, typeof candidates>();
  for (const row of candidates) {
    const group = groups.get(row.signature);
    if (group) group.push(row);
    else groups.set(row.signature, [row]);
  }
  const ready = [], ambiguous = [], blocked: BlockedOutcome[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) { ready.push(group[0]!); continue; }
    ambiguous.push(...group);
    const { service, detail, status } = group[0]!.choice;
    blocked.push(Object.freeze({ service, detail, status, displayTimes:group[0]!.displayTimes, count: group.length }));
  }
  return { ready, ambiguous, blocked: Object.freeze(blocked) };
}
function exactCurrent(raw: Extract<AssignedReferralsResult, {kind:'ready'}>, c: OutcomeCandidate) {
  const items = raw.items.filter(row => row.referralId === c.referralId);
  return items.length === 1 && items[0]!.status === 'CONTACTED' && items[0]!.version === c.version;
}
const denied = (kind: string) => kind === 'unauthenticated' || kind === 'forbidden';

// One in-memory original scope. No persistence, UI-supplied IDs, or automatic retries.
export function createReferralOutcomeWork(original: OutcomeScope, ports: OutcomePorts, current: () => boolean) {
  const scope: OutcomeScope = Object.freeze({ accountId: original.accountId, personId: original.personId,
    assignment: Object.freeze({ ...original.assignment }) });
  const owner = createRequestOwner(), signal = owner.signal;
  const listeners = new Set<() => void>();
  let state: State = { kind: 'idle' };
  let closed = false, busy = false, revalidateQueued = false;
  let choices = new Map<OutcomeChoice, OutcomeCandidate>();
  let blocked: readonly BlockedOutcome[] = Object.freeze([]);
  let intent: { candidate: OutcomeCandidate; key: string; dispatched: boolean } | null = null;
  function publish(next: State) { state = next; for (const listener of listeners) listener(); }
  function clear() { choices.clear(); blocked = Object.freeze([]); intent = null; }
  function retire() { if (closed) return; closed = true; owner.cancel(); clear(); publish({ kind: 'forbidden' }); }
  function alive() {
    if (closed || signal.cancelled) return false;
    if (!current()) { retire(); return false; }
    return true;
  }
  function fail(kind: Fault | 'ineligible' | 'conflict' | 'ambiguous', preserve = false) {
    if (!preserve || denied(kind)) clear();
    else { choices.clear(); blocked = Object.freeze([]); }
    if (preserve && !denied(kind)) publish(kind === 'ambiguous' ? {kind:'retry-unavailable',reason:'ambiguous'} : {kind:'retry-unavailable'});
    else publish({kind});
  }
  async function authorize() {
    if (scope.assignment.scope !== 'CASE' || scope.assignment.capability !== 'EXCEPTION_SUPPORT'
      || !scope.assignment.caseId || !scope.assignment.familyId || !scope.assignment.parentGrantId) return 'forbidden';
    return await ports.authorize(signal);
  }
  function finished() {
    busy=false;
    if (revalidateQueued && alive()) { revalidateQueued=false; void work.revalidate(); }
  }
  // Shared actual read path for fresh browsing, confirmation, and uncertain
  // revalidation. There is no separate source path that can expose old terminal work.
  async function readPrepared(): Promise<{kind:'ready'; prepared:NonNullable<ReturnType<typeof prepare>>}
    | {kind:Fault | 'ineligible'}> {
    const auth=await authorize();
    if (!alive()) return {kind:'forbidden'};
    if (auth!=='ready') return {kind:auth};
    const raw=await ports.read(signal);
    if (!alive()) return {kind:'forbidden'};
    if (raw.kind!=='ready') return {kind:raw.kind};
    const source=await ports.source(scope,signal);
    if (!alive()) return {kind:'forbidden'};
    if (source.kind!=='ready') return {kind:source.kind};
    const after=await authorize();
    if (!alive()) return {kind:'forbidden'};
    if (after!=='ready') return {kind:after};
    const prepared=prepare(scope,source.items,raw);
    return prepared ? {kind:'ready',prepared} : {kind:'ineligible'};
  }
  function findOriginal(prepared: NonNullable<ReturnType<typeof prepare>>, original: OutcomeCandidate) {
    const key=exactKey(original);
    if (prepared.ambiguous.some(row=>exactKey(row.candidate)===key)) return 'ambiguous';
    return prepared.ready.filter(row=>exactKey(row.candidate)===key).length===1 ? 'ready' : 'ineligible';
  }
  const work = {
    snapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    dispose: retire,
    async load() {
      if (!alive() || busy || intent?.dispatched) return;
      busy = true; clear(); publish({ kind: 'loading' });
      try {
        const reading=await readPrepared();
        if (!alive()) return;
        if (reading.kind!=='ready') { fail(reading.kind); return; }
        const {prepared}=reading;
        choices = new Map(prepared.ready.map(row => [row.choice, row.candidate]));
        blocked = prepared.blocked;
        publish({ kind: 'ready', choices: Object.freeze([...choices.keys()]), blocked });
      } catch { if (alive()) fail('error'); }
      finally { finished(); }
    },
    // Returning to the window hides unsent selections and refreshes authority
    // and source. With an unresolved dispatch, perform reads only.
    async revalidate() {
      if (!alive()) return;
      if (busy) { revalidateQueued=true; return; }
      if (!intent?.dispatched) { await work.load(); return; }
      const candidate=intent.candidate;
      busy=true;
      choices.clear(); blocked=Object.freeze([]);
      publish({kind:'checking-unknown'});
      try {
        const reading=await readPrepared();
        if (!alive()) return;
        if (reading.kind!=='ready') { fail(reading.kind,true); return; }
        const match=findOriginal(reading.prepared,candidate);
        if (match!=='ready') { fail(match,true); return; }
        publish({kind:'unknown'});
      } catch { if (alive()) fail('error',true); }
      finally { finished(); }
    },
    choose(choice: OutcomeChoice) {
      if (!alive() || busy || state.kind !== 'ready') return;
      const candidate = choices.get(choice);
      if (!candidate) return;
      intent = { candidate, key: crypto.randomUUID(), dispatched: false };
      publish({ kind: 'confirm', choice });
    },
    cancel() {
      if (!alive() || busy || intent?.dispatched) return;
      intent = null;
      publish({ kind: 'ready', choices: Object.freeze([...choices.keys()]), blocked });
    },
    // Explicit only: an uncertain original request can still first commit when
    // retried. A fresh current source recheck is mandatory on BOTH branches.
    async submit() {
      if (!alive() || busy || !intent || !['confirm','unknown','retry-unavailable'].includes(state.kind)) return;
      const original = intent;
      const retry = original.dispatched;
      busy = true;
      publish({ kind: 'sending' });
      try {
        const reading=await readPrepared();
        if (!alive()) return;
        if (reading.kind!=='ready') { fail(reading.kind,retry); return; }
        const match=findOriginal(reading.prepared,original.candidate);
        if (match!=='ready') { fail(match,retry); return; }
        // The original CONTACTED row and its whole, current evidence group
        // appeared in both projections. The server still enforces current
        // resource/evidence versions, authority, and the original command lock.
        const result = await ports.post(original.candidate, original.key, signal, () => { original.dispatched = true; });
        if (!alive()) return;
        // Never show a receipt or pending detail after scope/session was revoked.
        const after = await authorize();
        if (!alive()) return;
        if (after !== 'ready') { fail(after, original.dispatched); return; }
        if (result.kind === 'receipt') {
          const r = result.receipt;
          if (!original.dispatched || r.id !== original.candidate.referralId || r.caseId !== scope.assignment.caseId
            || r.status !== original.candidate.status || r.version !== original.candidate.version+1
            || !Number.isFinite(Date.parse(r.recordedAt))) {
            if (original.dispatched) { choices.clear(); publish({ kind:'unknown' }); }
            else fail('error');
            return;
          }
          // A mathematically valid row disappearing is not proof without the
          // exact authoritative receipt above. Preserve success on refresh failure.
          let refreshed = false;
          try {
            const latest = await ports.read(signal);
            if (!alive()) return;
            if (denied(latest.kind)) { fail(latest.kind as 'unauthenticated'|'forbidden'); return; }
            refreshed = latest.kind === 'ready' && !latest.items.some(row => row.referralId === r.id);
          } catch { if (!alive()) return; }
          const last = await authorize();
          if (!alive()) return;
          if (last !== 'ready') { fail(last, original.dispatched); return; }
          clear(); publish({ kind:'recorded', status:original.candidate.status, at:r.recordedAt, refreshed });
        } else if (result.kind === 'unknown' || result.kind === 'error' || (retry && result.kind === 'unavailable')) {
          if (original.dispatched) { choices.clear(); publish({kind:'unknown'}); }
          else fail('error');
        } else fail(result.kind,retry);
      } catch {
        if (!alive()) return;
        if (original.dispatched) { choices.clear(); publish({ kind:'unknown' }); }
        else fail('error');
      } finally { finished(); }
    },
  };
  return work;
}
export type ReferralOutcomeWork = ReturnType<typeof createReferralOutcomeWork>;
