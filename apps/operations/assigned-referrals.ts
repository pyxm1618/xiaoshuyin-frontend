import type { RequestOptions, TransportResult, TransportSignal } from '../miniprogram/transport';
import type { StaffAssignment } from './staff-session';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function referralCaseIds(assignments: StaffAssignment[]): Set<string> {
  const grants = new Set(assignments.filter(row => row.scope === 'GLOBAL'
    && row.capability === 'EXCEPTION_SUPPORT' && row.caseId === null && row.familyId === null
    && row.parentGrantId === null).map(row => row.id));
  const caseRows = assignments.filter(row => row.scope === 'CASE' && row.capability === 'EXCEPTION_SUPPORT');
  return new Set(caseRows.flatMap(row => row.caseId && uuid.test(row.caseId) && row.familyId && uuid.test(row.familyId)
    && row.parentGrantId && grants.has(row.parentGrantId)
    && caseRows.filter(other => other.caseId === row.caseId).length === 1 ? [row.caseId] : []));
}

export const assignedReferralsPath = '/api/v1/staff/cases/{id}/referrals';
type AssignedReferralsResponse = Extract<TransportResult<typeof assignedReferralsPath, 'get'>, { kind: 'data' }>['data'];

type ReferralItem = AssignedReferralsResponse['items'][number];
type DefaultReferralItem = Extract<ReferralItem, { recordedAt: string }>;

export type AssignedReferralsResult =
  | { kind: 'ready'; items: DefaultReferralItem[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

export function readExactAssignedReferrals(body: AssignedReferralsResponse, caseId: string): AssignedReferralsResult {
  const items: ReferralItem[] = body.items;
  // The transport has validated the response schema. This no-query reader accepts only its default projection.
  if (body.caseId !== caseId
    || !items.every((row): row is DefaultReferralItem => 'recordedAt' in row && Object.keys(row).length === 4)
    || new Set(items.map(item => item.referralId)).size !== items.length) {
    return { kind: 'error' };
  }
  return { kind: 'ready', items };
}

export const contactedPath = '/api/v1/staff/cases/{id}/referrals/{referralId}/contacted';
type ContactReceipt = Extract<TransportResult<typeof contactedPath,'post'>,{kind:'data'}>['data'];
type Evidence = RequestOptions<typeof contactedPath,'post'>['body']['evidenceRef'];
// One human choice, not the wire response. Only the authenticated selection reader may supply it.
export interface ContactCandidate {
  readonly title:string; readonly detail:string; readonly when:string;
  readonly referral:string; readonly revision:number; readonly evidence:Readonly<Evidence>;
}
export interface ContactChoice { readonly title:string; readonly detail:string; readonly when:string; readonly available:boolean }
type FlowFault = 'unauthenticated'|'forbidden'|'unavailable'|'error';
type Read<T> = {kind:'ready';items:T[]} | {kind:FlowFault};
type ReceiptResult = {kind:'receipt';receipt:ContactReceipt} | {kind:FlowFault|'unknown'|'conflict'|'ineligible'};
type ContactResult = {kind:'recorded';at:string} | {kind:FlowFault|'stale'|'unknown'|'conflict'|'ineligible'|'busy'};
export interface ContactPorts {
  authorize(signal:TransportSignal):Promise<'ready'|FlowFault>;
  select(signal:TransportSignal):Promise<Read<ContactCandidate>>;
  post(candidate:ContactCandidate,key:string,signal:TransportSignal):Promise<ReceiptResult>;
}
export function isOriginalReferralGrant(original:StaffAssignment, current:StaffAssignment[]):boolean {
  return !!original.caseId && original.scope === 'CASE' && original.capability === 'EXCEPTION_SUPPORT'
    && referralCaseIds(current).has(original.caseId)
    && current.some(r => r.scope === original.scope && r.capability === original.capability && r.id === original.id
      && r.caseId === original.caseId && r.familyId === original.familyId && r.parentGrantId === original.parentGrantId);
}
const visible = (s:string) => s.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu,'').replace(/\s+/gu,' ').trim();
function prepare(rows:ContactCandidate[]) {
  const result = rows.map(candidate => {
    const date = new Date(candidate.when);
    const title = visible(candidate.title), detail = visible(candidate.detail);
    const when = Number.isFinite(date.valueOf()) ? date.toISOString() : '';
    const valid = !!title && !!detail && !!when && uuid.test(candidate.referral) && Number.isSafeInteger(candidate.revision) && candidate.revision > 0
      && !!candidate.evidence.sourceId.trim() && !!candidate.evidence.recordId.trim() && !!candidate.evidence.recordVersion.trim();
    return { candidate, title, detail, when, valid, signature:JSON.stringify([title,detail,when]) };
  });
  const counts = new Map<string,number>();
  for (const r of result) counts.set(r.signature,(counts.get(r.signature) ?? 0)+1);
  return result.map(r => ({
    row:Object.freeze({ title:r.title, detail:r.detail, when:r.when, available:r.valid && counts.get(r.signature) === 1 }),
    candidate:Object.freeze({ ...r.candidate, evidence:Object.freeze({ ...r.candidate.evidence }) }),
  }));
}
function same(a:ContactCandidate,b:ContactCandidate):boolean {
  return a.referral === b.referral && a.revision === b.revision && a.title === b.title && a.detail === b.detail && a.when === b.when
    && a.evidence.sourceId === b.evidence.sourceId && a.evidence.recordId === b.evidence.recordId && a.evidence.recordVersion === b.evidence.recordVersion;
}
// Scoped to one mounted case + authenticated session. Pending writes never enter the DOM or persistence.
export function createContactWork(ports:ContactPorts,caseId:string) {
  let generation = 0, closed = false, busy = false;
  let choices = new Map<ContactChoice,ContactCandidate>();
  let intent:{ candidate:ContactCandidate; key:string; sent:boolean }|null = null;
  const active = (g:number,s:TransportSignal) => !closed && g === generation && !s.cancelled;
  function clear() { ++generation; choices.clear(); intent=null; }
  return {
    dispose() { closed=true; clear(); },
    cancel() { if (!busy && !intent?.sent) intent=null; },
    async read(s:TransportSignal):Promise<Read<ContactChoice>> {
      if (busy || intent?.sent || closed || s.cancelled) return {kind:'error'};
      clear(); const g=generation;
      try {
        const auth = await ports.authorize(s);
        if (!active(g,s)) return {kind:'error'};
        if (auth !== 'ready') return {kind:auth};
        const selection=await ports.select(s);
        if (!active(g,s)) return {kind:'error'};
        if (selection.kind !== 'ready') return selection;
        const rows=prepare(selection.items);
        choices=new Map(rows.filter(r=>r.row.available).map(r=>[r.row,r.candidate]));
        return {kind:'ready',items:rows.map(r=>r.row)};
      } catch { return {kind:'error'}; }
    },
    confirm(row:ContactChoice) {
      if (busy || closed || intent || !choices.has(row)) return false;
      intent={ candidate:choices.get(row)!,key:crypto.randomUUID(),sent:false }; return true;
    },
    async submit(s:TransportSignal):Promise<ContactResult> {
      if (busy) return {kind:'busy'};
      const i=intent,g=generation;
      if (!i || !active(g,s)) return {kind:'stale'};
      busy=true;
      try {
        const auth=await ports.authorize(s);
        if (!active(g,s)) return {kind:'stale'};
        if (auth !== 'ready') {
          if (auth === 'forbidden' || auth === 'unauthenticated') { clear(); return {kind:auth}; }
          if (i.sent) return {kind:'unknown'};
          clear(); return {kind:auth};
        }
        // Fresh submission: confirm precisely the same occurrence still has an unambiguous visible label.
        // Recovery: previously committed records disappear from ACCEPTED; replay the exact original request.
        if (!i.sent) {
          const list=await ports.select(s);
          if (!active(g,s)) return {kind:'stale'};
          if (list.kind !== 'ready') { clear(); return {kind:list.kind}; }
          const exists=prepare(list.items).filter(r=>r.row.available && same(r.candidate,i.candidate));
          if (exists.length !== 1) { clear(); return {kind:'ineligible'}; }
        }
        const replay=i.sent;
        i.sent=true;
        const ack=await ports.post(i.candidate,i.key,s);
        if (!active(g,s)) return {kind:'stale'};
        if (ack.kind === 'receipt') {
          const r=ack.receipt;
          if (r.id !== i.candidate.referral || r.caseId !== caseId || r.status !== 'CONTACTED'
            || r.version !== i.candidate.revision+1 || !Number.isFinite(Date.parse(r.recordedAt))) return {kind:'unknown'};
          clear(); return {kind:'recorded',at:r.recordedAt};
        }
        if (ack.kind === 'unknown' || ack.kind === 'error' || (replay && ack.kind === 'unavailable')) return {kind:'unknown'};
        clear(); return {kind:ack.kind};
      } catch {
        if (!active(g,s)) return {kind:'stale'};
        if (i.sent) return {kind:'unknown'};
        clear(); return {kind:'error'};
      } finally { busy=false; }
    },
  };
}
export type ContactWork = ReturnType<typeof createContactWork>;
