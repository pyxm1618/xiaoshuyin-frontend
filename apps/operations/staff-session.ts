import {
  createTransport,
  type Platform,
  type TransportResult,
  type Transport,
  type TransportSignal,
} from '../miniprogram/transport';
import { createRequestOwner } from '../miniprogram/transport/lifecycle';

import { assignedReferralsPath, readExactAssignedReferrals, referralCaseIds, type AssignedReferralsResult,
  contactedPath, createContactWork, isOriginalReferralGrant, type ContactPorts, type ContactWork } from './assigned-referrals';

import {
  claimDataRequestPath, dataRequestsPath, isCurrentDataRightsAssignment,
  verifyScopePath, myPendingScope, myVerifiedProcessing, validProcessingPage, validProcessingCursor, type VerifiedProcessingResult, type ScopeResult, type ScopeReceiptRecovery, type VerificationTarget, type ClaimResult, type PendingDataRequests,
} from './assigned-data-requests';

import type { CandidatePort, ReleasedVersionsPort } from './professional-candidates';
import type { operations } from '../../packages/generated/openapi';
import { connectedPath, unreachablePath, readContractOutcomeSelection, createReferralOutcomeWork,
  type ReferralOutcomeWork } from './referral-outcome';

const staffMePath = '/api/v1/staff/me';
type StaffMeResponse = Extract<TransportResult<typeof staffMePath, 'get'>, { kind: 'data' }>['data'];
export type StaffAssignment = StaffMeResponse['assignments'][number];

export type StaffAssignmentsResult =
  | { kind: 'ready'; assignments: StaffAssignment[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

const serviceEntryPath = '/api/v1/service-entry';
type ServiceEntry = Extract<TransportResult<typeof serviceEntryPath, 'get'>, { kind: 'data' }>['data'];
export type ServiceScopeResult =
  | { kind: 'ready'; entry: ServiceEntry }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

const safetyHoldPath = '/api/v1/staff/cases/{caseId}/safety/current-hold';
type SafetyHoldEntry = Extract<TransportResult<typeof safetyHoldPath, 'get'>, { kind: 'data' }>['data'];
export type SafetyHoldReading =
  | { kind: 'ready'; entry: SafetyHoldEntry }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

type SafetyHoldCaseAssignment = StaffAssignment & { caseId: string; familyId: string; parentGrantId: string };
const safetyHoldUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function isSafetyHoldCase(row: StaffAssignment): row is SafetyHoldCaseAssignment {
  return row.capability === 'SAFETY_RESOLVE' && row.scope === 'CASE'
    && typeof row.caseId === 'string' && safetyHoldUuid.test(row.caseId)
    && typeof row.familyId === 'string' && safetyHoldUuid.test(row.familyId)
    && typeof row.parentGrantId === 'string' && safetyHoldUuid.test(row.parentGrantId)
    && safetyHoldUuid.test(row.id) && row.id !== row.parentGrantId;
}

// A UI candidate is only the original exact, distinguishable current assignment and
// its own current parent. The server remains the authorization and hold-status authority.
export function isCurrentSafetyHoldAssignment(original: StaffAssignment, current: StaffAssignment[]): boolean {
  if (!isSafetyHoldCase(original)) return false;
  const cases = current.filter(row => row.scope === 'CASE' && row.capability === 'SAFETY_RESOLVE'
    && row.caseId === original.caseId);
  const parents = current.filter(row => row.id === original.parentGrantId);
  const exact = cases[0], parent = parents[0];
  return cases.length === 1 && !!exact && exact.id === original.id && exact.familyId === original.familyId
    && exact.parentGrantId === original.parentGrantId
    && parents.length === 1 && !!parent && parent.scope === 'GLOBAL' && parent.capability === 'SAFETY_RESOLVE'
    && parent.caseId === null && parent.familyId === null && parent.parentGrantId === null;
}

export function isServiceScopeGrant(row: StaffAssignment): boolean {
  return row.scope === 'GLOBAL' && row.capability === 'SERVICE_CONTROL'
    && row.familyId === null && row.caseId === null && row.parentGrantId === null;
}

// Adapter receives the existing authenticated transport boundary, not raw response JSON.
// FE001 validates this exact selector and no-store response before any data reaches the page.
export type ContactSelectionReader = (
  transport:Transport, bearerToken:string, caseId:string, signal:TransportSignal,
) => ReturnType<ContactPorts['select']>;
const readContractContactSelection:ContactSelectionReader=async(transport,bearerToken,caseId,signal)=>{
  const response=await transport.request(assignedReferralsPath,'get',{bearerToken,signal,pathParams:{id:caseId},query:{view:'CONTACT_SELECTION'}});
  if (response.kind==='http') {
    if (response.status===401) return {kind:'unauthenticated'};
    if (response.status===404) return {kind:'forbidden'};
    if (response.status===503) return {kind:'unavailable'};
  }
  if (response.kind!=='data' || response.data.caseId!==caseId) return {kind:'error'};
  const {items}=response.data;
  if (new Set(items.map(row=>row.referralId)).size!==items.length) return {kind:'error'};
  return {kind:'ready',items:items.flatMap(row=>row.contactEvents.map(event=>({
    title:row.serviceLabel,detail:event.description,when:event.occurredAt,referral:row.referralId,
    revision:row.version,evidence:event.evidenceRef,
  })))};
};
export interface StaffSession {
  openReferralContact?(assignment:StaffAssignment):ContactWork|null;
  openCapabilityTargetPicker?(assignment:StaffAssignment, source:StaffSessionStore, snapshot:SessionSnapshot, publish:(state:TargetPickerState)=>void):TargetPickerWork|null;
  openReferralOutcome?(assignment:StaffAssignment):ReferralOutcomeWork|null;
  retireReferralContact?():void;
  readProfessionalCandidatePage: CandidatePort['fetchPage'];
  readProfessionalReleasedVersionsPage: ReleasedVersionsPort['fetchPage'];
  readServiceScope(assignment: StaffAssignment, signal: TransportSignal): Promise<ServiceScopeResult>;
  readAssignments(signal: TransportSignal): Promise<StaffAssignmentsResult>;
  readSafetyHold?(assignment: StaffAssignment, signal: TransportSignal): Promise<SafetyHoldReading>;
  readAssignedReferrals(caseId: string, signal: TransportSignal): Promise<AssignedReferralsResult>;
  readDataRequests(assignment: StaffAssignment, cursor: string | undefined, signal: TransportSignal, view?: typeof myPendingScope): Promise<PendingDataRequests>;
  readVerifiedProcessing(assignment: StaffAssignment, cursor: string | undefined, signal: TransportSignal): Promise<VerifiedProcessingResult>;
  verifyDataRequestScope(assignment: StaffAssignment, receipt: VerificationTarget, key: string, signal: TransportSignal): Promise<ScopeResult>;
  claimDataRequest(assignment: StaffAssignment, requestId: string, key: string, signal: TransportSignal): Promise<ClaimResult>;
}

export interface SessionSnapshot {
  readonly revision: number;
  readonly session: StaffSession | null;
}

export function createStaffSessionStore() {
  let snapshot: SessionSnapshot = { revision: 0, session: null };
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    replace(session: StaffSession | null) {
      snapshot.session?.retireReferralContact?.();
      snapshot = { revision: snapshot.revision + 1, session };
      for (const listener of listeners) listener();
    },
  };
}

export type StaffSessionStore = ReturnType<typeof createStaffSessionStore>;

export const operationsStaffSessions = createStaffSessionStore();

export function readCurrentAssignments(
  source: StaffSessionStore, snapshot: SessionSnapshot, publish: (reading: StaffAssignmentsResult) => void,
): (() => void) | undefined {
  const { session } = snapshot;
  if (!session || source.getSnapshot() !== snapshot) return;
  const owner = createRequestOwner();
  const accept = (reading: StaffAssignmentsResult) => {
    if (owner.active && source.getSnapshot() === snapshot) publish(reading);
  };
  void session.readAssignments(owner.signal).then(accept, () => accept({ kind: 'error' }));
  return owner.cancel;
}

interface StaffSessionCredentials {
  readonly accountId: string;
  readonly personId: string;
  readonly bearerToken: string;
  readonly request?: typeof fetch;
}

export function readCurrentReferrals(
  source: StaffSessionStore, snapshot: SessionSnapshot, caseId: string,
  publish: (reading: AssignedReferralsResult) => void,
): (() => void) | undefined {
  const { session } = snapshot;
  if (!session || source.getSnapshot() !== snapshot) return;
  const owner = createRequestOwner();
  const accept = (reading: AssignedReferralsResult) => {
    if (owner.active && source.getSnapshot() === snapshot) publish(reading);
  };
  void session.readAssignedReferrals(caseId, owner.signal).then(accept, () => accept({ kind: 'error' }));
  return owner.cancel;
}

export function readCurrentSafetyHold(
  source: StaffSessionStore, snapshot: SessionSnapshot, assignment: StaffAssignment,
  publish: (reading: SafetyHoldReading) => void,
): (() => void) | undefined {
  const session = snapshot.session;
  if (!session?.readSafetyHold || source.getSnapshot() !== snapshot) return;
  const owner = createRequestOwner();
  const unsubscribe = source.subscribe(() => {
    if (source.getSnapshot() !== snapshot) stop();
  });
  function stop() { owner.cancel(); unsubscribe(); }
  const accept = (reading: SafetyHoldReading) => {
    if (owner.active && source.getSnapshot() === snapshot) publish(reading);
  };
  void session.readSafetyHold(assignment, owner.signal).then(accept, () => accept({ kind: 'error' })).finally(unsubscribe);
  return stop;
}

/** The approved account/session host supplies the credential and its subject in memory. */
export function createBrowserStaffSession({
  accountId,
  personId,
  bearerToken,
  request = globalThis.fetch.bind(globalThis),
}: StaffSessionCredentials, readSelection:ContactSelectionReader=readContractContactSelection): StaffSession {
  const browserTransport = (recordStatus: (status: number) => void, onDispatch?: () => void) => {
    const platform: Platform = {
      request({ url, method, header, data, success, fail }) {
        const controller = new AbortController();
        const responsePromise = request(url, {
          method, headers: header, body: data ?? null, credentials: 'omit', redirect: 'error', cache: 'no-store',
          signal: controller.signal,
        });
        onDispatch?.();
        void responsePromise.then(async (response) => {
          recordStatus(response.status);
          success({
            statusCode: response.status,
            data: await response.text(),
            header: Object.fromEntries(response.headers),
          });
        }).catch(() => fail({ errMsg: 'request:fail' }));
        return { abort: () => controller.abort() };
      },
    };
    return createTransport({ baseUrl: '', platform });
  };
  async function checkDataRightsScope(assignment: StaffAssignment, signal: TransportSignal) {
    if (retired) return { kind: 'forbidden' } as const;
    if (signal.cancelled) return { kind: 'error' } as const;
    const current = await session.readAssignments(signal);
    if (retired) return { kind: 'forbidden' } as const;
    if (signal.cancelled) return { kind: 'error' } as const;
    if (current.kind !== 'ready') return { kind: current.kind } as const;
    if (!assignment.caseId || !isCurrentDataRightsAssignment(assignment, current.assignments)) {
      return { kind: 'forbidden' } as const;
    }
    return { kind: 'ready', caseId: assignment.caseId } as const;
  }

  // Only objects returned by this session can authorize a verification.
  let listRevision = 0;
  const claims = new WeakMap<VerificationTarget, {
    assignment: StaffAssignment; claimKey?: string; verifyKey?: string; current?: () => boolean;
  }>();
  let contactWork:ContactWork|null=null;
  let capabilityWork:TargetPickerWork|null=null;
  let outcomeWork:ReferralOutcomeWork|null=null;
  let retired=false;
  let activeScopeRecovery: ScopeReceiptRecovery | null = null;
  function startScopeRecovery(assignment: StaffAssignment, requestId: string, key: string): ScopeReceiptRecovery {
    activeScopeRecovery?.dispose();
    const original = Object.freeze({ ...assignment });
    let disposed = false, reading = false;
    const alive = (signal: TransportSignal) => !retired && !disposed && !signal.cancelled;
    const handle: ScopeReceiptRecovery = {
      dispose() {
        disposed = true;
        if (activeScopeRecovery === handle) activeScopeRecovery = null;
      },
      async read(signal) {
        if (disposed || retired) return { kind: 'forbidden' };
        if (reading || signal.cancelled) return { kind: 'unknown' };
        reading = true;
        try {
          const before = await checkDataRightsScope(original, signal);
          if (!alive(signal)) return { kind: 'unknown' };
          if (before.kind === 'unauthenticated' || before.kind === 'forbidden') {
            handle.dispose();
            return { kind: before.kind };
          }
          if (before.kind !== 'ready') return { kind: 'unknown' };
          let status: number | undefined;
          const response = await browserTransport(code => { status = code; }).request(verifyScopePath, 'get', {
            bearerToken, signal, pathParams: { caseId: before.caseId, requestId }, header: { 'Idempotency-Key': key },
          });
          if (!alive(signal)) return { kind: 'unknown' };
          // 404 intentionally does not distinguish an unsettled intent from an inaccessible receipt.
          // Recheck the actual original assignment even for unsuccessful reads.
          const after = await checkDataRightsScope(original, signal);
          if (!alive(signal)) return { kind: 'unknown' };
          if (status === 401 || status === 403 || after.kind === 'unauthenticated' || after.kind === 'forbidden') {
            handle.dispose();
            return { kind: status === 401 || after.kind === 'unauthenticated' ? 'unauthenticated' : 'forbidden' };
          }
          if (after.kind !== 'ready') return { kind: 'unknown' };
          if (status === 404) return { kind: 'unavailable' };
          if (status !== 200 || response.kind !== 'data' || response.data.requestId !== requestId
            || !(Date.parse(response.data.onlineDueAt) > Date.parse(response.data.verifiedAt))) return { kind: 'unknown' };
          handle.dispose();
          return { kind: 'verified', receipt: response.data };
        } catch {
          return { kind: 'unknown' };
        } finally { reading = false; }
      },
    };
    activeScopeRecovery = handle;
    return handle;
  }
  const session: StaffSession = {
    retireReferralContact() {
      retired=true; contactWork?.dispose(); contactWork=null;
      outcomeWork?.dispose(); outcomeWork=null;
      activeScopeRecovery?.dispose();
      capabilityWork?.retire(); capabilityWork=null;
    },
    openCapabilityTargetPicker(assignment,source,snapshot,publish) {
      if(retired || source.getSnapshot()!==snapshot || snapshot.session!==session || !isServiceScopeGrant(assignment)) return null;
      capabilityWork?.retire();
      // Credentials and transport remain inside the current authenticated Account host.
      capabilityWork=createTargetPicker({store:source,snapshot,transport:browserTransport(()=>{}),bearerToken,accountId,personId,operatorGrant:assignment.id},publish);
      return capabilityWork;
    },
    openReferralContact(original) {
      outcomeWork?.dispose(); outcomeWork=null;
      contactWork?.dispose(); contactWork=null;
      if (retired || !readSelection || !original.caseId || original.scope !== 'CASE'
        || original.capability !== 'EXCEPTION_SUPPORT') return null;
      const assign=Object.freeze({...original}), id=original.caseId;
      contactWork=createContactWork({
        async authorize(signal) {
          if (retired || signal.cancelled) return 'forbidden';
          const r=await session.readAssignments(signal);
          if (retired || signal.cancelled) return 'forbidden';
          return r.kind === 'ready' ? (isOriginalReferralGrant(assign,r.assignments) ? 'ready' : 'forbidden') : r.kind;
        },
        select(signal) { return readSelection(browserTransport(()=>{}),bearerToken,id,signal); },
        async post(c,key,signal) {
          if (retired || signal.cancelled) return {kind:'forbidden'};
          let code:number|undefined;
          const r=await browserTransport(n=>{code=n;}).request(contactedPath,'post',{
            pathParams:{id,referralId:c.referral},bearerToken,signal,
            header:{'If-Match':'"referral-v'+c.revision+'"','Idempotency-Key':key},body:{evidenceRef:c.evidence},
          });
          if (code===401) return {kind:'unauthenticated'};
          if (code===403 || code===404) return {kind:'forbidden'};
          if (code===409) return {kind:'conflict'};
          if (code===422) return {kind:'ineligible'};
          if (code===503 && r.kind==='http') return {kind:'unavailable'};
          if (code!==200 || r.kind!=='data') return {kind:'unknown'};
          return {kind:'receipt',receipt:r.data};
        },
      },id);
      return contactWork;
    },
    openReferralOutcome(original) {
      outcomeWork?.dispose(); outcomeWork=null;
      contactWork?.dispose(); contactWork=null;
      if (retired || !original.caseId || original.scope!=='CASE' || original.capability!=='EXCEPTION_SUPPORT'
        || !original.familyId || !original.parentGrantId) return null;
      const assignment=Object.freeze({...original}), id=original.caseId;
      outcomeWork=createReferralOutcomeWork({accountId,personId,assignment},{
        async authorize(signal) {
          if (retired || signal.cancelled) return 'forbidden';
          const current=await session.readAssignments(signal);
          if (retired || signal.cancelled) return 'forbidden';
          return current.kind==='ready' ? (isOriginalReferralGrant(assignment,current.assignments) ? 'ready' : 'forbidden') : current.kind;
        },
        read(signal) { return session.readAssignedReferrals(id,signal); },
        source(scope,signal) {
          let code:number|undefined;
          return readContractOutcomeSelection(browserTransport(n=>{code=n;}),bearerToken,scope,signal,()=>code);
        },
        async post(candidate,key,signal,dispatched) {
          if (retired || signal.cancelled || candidate.caseId!==id) return {kind:'forbidden'};
          let code:number|undefined;
          const transport=browserTransport(n=>{code=n;},dispatched);
          const common={pathParams:{id,referralId:candidate.referralId},bearerToken,signal,
            header:{'If-Match':'"referral-v'+candidate.version+'"','Idempotency-Key':key}};
          const result=candidate.status==='CONNECTED'
            ? await transport.request(connectedPath,'post',{...common,body:{handoffEvidenceRef:candidate.handoffEvidenceRef}})
            : await transport.request(unreachablePath,'post',{...common,body:{
              evidenceRefs:candidate.attempts.map(a=>({...a.evidenceRef})),
            }});
          if (code===401) return {kind:'unauthenticated'};
          if (code===403 || code===404) return {kind:'forbidden'};
          if (code===409) return {kind:'conflict'};
          if (code===422) return {kind:'ineligible'};
          if (code===503 && result.kind==='http') return {kind:'unavailable'};
          if (code!==200 || result.kind!=='data') return {kind:'unknown'};
          return {kind:'receipt',receipt:result.data};
        },
      },()=>!retired);
      return outcomeWork;
    },
    async readAssignments(signal) {
      let httpStatus: number | undefined;
      const transport = browserTransport(status => { httpStatus = status; });
      const result = await transport.request(staffMePath, 'get', { bearerToken, signal });
      if (httpStatus === 401) return { kind: 'unauthenticated' };
      // The operation declares 401. A deployment access layer can also deny with 403.
      if (httpStatus === 403) return { kind: 'forbidden' };
      if (result.kind !== 'data') return { kind: 'error' };

      const { staffPrincipal, assignments } = result.data;
      if (staffPrincipal === null) {
        return assignments.length === 0 ? { kind: 'ready', assignments } : { kind: 'error' };
      }
      if (staffPrincipal.accountId !== accountId || staffPrincipal.personId !== personId) {
        return { kind: 'error' };
      }
      return { kind: 'ready', assignments };
    },

    async readProfessionalCandidatePage(after, signal) {
      if (signal.cancelled) return { status: 0 };
      let status: number | undefined;
      const result = await browserTransport(code => { status = code; }).request(
        '/api/v1/staff/professional-knowledge/candidates', 'get',
        { bearerToken, signal, ...(after === null ? {} : { query: { after } }) },
      );
      if (signal.cancelled) return { status: 0 };
      if (result.kind === 'data' && status === 200) return { status, body: result.data };
      if (status === 401 || status === 403 || status === 422 || status === 500) return { status };
      return { status: 0 };
    },

    // Requires the real FE001 accepted generated operation and its response validation.
    // No fallback request, locally invented route type or hand-authored shared schema.
    async readProfessionalReleasedVersionsPage(after, signal) {
      if (retired || signal.cancelled) return { status: 0 };
      let status: number | undefined;
      const result = await browserTransport(code => { status = code; }).request(
        '/api/v1/staff/professional-knowledge/released-versions', 'get',
        { bearerToken, signal, ...(after === null ? {} : { query: { after } }) },
      );
      if (retired || signal.cancelled) return { status: 0 };
      if (result.kind === 'data' && status === 200) return { status, body: result.data };
      if (status === 401 || status === 403 || status === 422 || status === 500) return { status };
      return { status: 0 };
    },

    async readServiceScope(assignment, signal) {
      if (!isServiceScopeGrant(assignment)) return { kind: 'forbidden' };
      const grantId = assignment.id;
      async function checkGrant(): Promise<'ready' | 'error' | 'forbidden' | 'unauthenticated'> {
        if (signal.cancelled) return 'error';
        const current = await session.readAssignments(signal);
        if (signal.cancelled) return 'error';
        if (current.kind !== 'ready') return current.kind;
        return current.assignments.some(row => row.id === grantId && isServiceScopeGrant(row))
          ? 'ready' : 'forbidden';
      }
      const before = await checkGrant();
      if (before !== 'ready') return { kind: before };
      // This endpoint is public: no bearer, cookies, household selection or staff identifiers.
      const result = await browserTransport(() => {}).request(serviceEntryPath, 'get', { signal });
      const after = await checkGrant();
      if (after !== 'ready') return { kind: after };
      return result.kind === 'data' ? { kind: 'ready', entry: result.data } : { kind: 'error' };
    },

    async readSafetyHold(assignment, signal) {
      const original = Object.freeze({ ...assignment });
      if (!isSafetyHoldCase(original)) return { kind: 'forbidden' };
      const active = () => !retired && !signal.cancelled;
      async function checkGrant(): Promise<'ready' | 'unauthenticated' | 'forbidden' | 'error'> {
        if (!active()) return 'error';
        const current = await session.readAssignments(signal);
        if (!active()) return 'error';
        if (current.kind !== 'ready') return current.kind;
        return isCurrentSafetyHoldAssignment(original, current.assignments) ? 'ready' : 'forbidden';
      }
      const before = await checkGrant();
      if (before !== 'ready') return { kind: before };
      if (!active()) return { kind: 'error' };
      let status: number | undefined;
      // Only the typed, FE001-validated read is usable. Its independent strict
      // private/no-store decoder rejects unknown fields, bad time and cache responses.
      const result = await browserTransport(code => { status = code; }).request(safetyHoldPath, 'get', {
        bearerToken, signal, pathParams: { caseId: original.caseId },
      });
      if (!active()) return { kind: 'error' };
      // Explicit denial may immediately stop the current read; it releases no facts.
      if (status === 401) return { kind: 'unauthenticated' };
      if (status === 403) return { kind: 'forbidden' };
      const after = await checkGrant();
      if (!active()) return { kind: 'error' };
      if (after !== 'ready') return { kind: after };
      return status === 200 && result.kind === 'data' ? { kind: 'ready', entry: result.data } : { kind: 'error' };
    },

    async readDataRequests(assignment, cursor, signal, view) {
      const revision = ++listRevision;
      const current = () => revision === listRevision && !signal.cancelled;
      const scope = await checkDataRightsScope(assignment, signal);
      if (scope.kind !== 'ready') return { kind: scope.kind };
      if (!current()) return { kind: 'error' };
      let status: number | undefined;
      const result = await browserTransport(code => { status = code; }).request(dataRequestsPath, 'get', {
        bearerToken, signal, pathParams: { caseId: scope.caseId },
        query: { ...(view === myPendingScope ? { view } : {}), ...(cursor === undefined ? {} : { cursor }) },
      });
      if (!current()) return { kind: 'error' };
      if (status === 401) return { kind: 'unauthenticated' };
      if (status === 403 || status === 404) return { kind: 'forbidden' };
      if (result.kind !== 'data') return { kind: 'error' };
      const { items, nextCursor } = result.data;
      if (new Set(items.map(item => item.requestId)).size !== items.length
        || (nextCursor !== null && (!nextCursor.trim() || nextCursor.length > 128 || nextCursor === cursor))) {
        return { kind: 'error' };
      }
      if (view === myPendingScope) {
        for (const item of items) claims.set(Object.freeze(item), { assignment: { ...assignment }, current });
      }
      return { kind: 'ready', page: result.data };
    },

    async readVerifiedProcessing(assignment, cursor, signal) {
      // A progress read is not a verification target and cannot extend an old page's claims.
      const revision = ++listRevision;
      const current = () => revision === listRevision && !signal.cancelled && !retired;
      if (cursor !== undefined && !validProcessingCursor(cursor)) return { kind: 'invalidCursor' };
      const original = Object.freeze({ ...assignment });
      const before = await checkDataRightsScope(original, signal);
      if (!current()) return { kind: 'error' };
      if (before.kind !== 'ready') return { kind: before.kind };
      let status: number | undefined;
      const result = await browserTransport(code => { status = code; }).request(dataRequestsPath, 'get', {
        bearerToken, signal, pathParams: { caseId: before.caseId },
        query: { view: myVerifiedProcessing, ...(cursor === undefined ? {} : { cursor }) },
      }, { verifiedPendingProcessing: true });
      if (!current()) return { kind: 'error' };
      if (status === 401) return { kind: 'unauthenticated' };
      if (status === 403 || status === 404) return { kind: 'forbidden' };
      // Only a genuine 422 on an actual opaque page cursor offers a return to page one.
      if (status === 422 && result.kind === 'http' && cursor !== undefined) return { kind: 'invalidCursor' };
      if (status !== 200 || result.kind !== 'data' || !validProcessingPage(result.data, cursor)) return { kind: 'error' };
      const after = await checkDataRightsScope(original, signal);
      if (!current()) return { kind: 'error' };
      if (after.kind !== 'ready') return { kind: after.kind };
      return { kind: 'ready', page: result.data };
    },

    async claimDataRequest(assignment, requestId, key, signal) {
      const scope = await checkDataRightsScope(assignment, signal);
      if (scope.kind !== 'ready') return { kind: scope.kind === 'error' ? 'unknown' : scope.kind };
      let status: number | undefined;
      const result = await browserTransport(code => { status = code; }).request(claimDataRequestPath, 'post', {
        bearerToken, signal, pathParams: { caseId: scope.caseId, requestId }, header: { 'Idempotency-Key': key }, body: {},
      });
      if (signal.cancelled) return { kind: 'unknown' };
      if (status === 401) return { kind: 'unauthenticated' };
      if (status === 403 || status === 404) return { kind: 'forbidden' };
      if (result.kind === 'http' && result.status === 409) return { kind: 'conflict' };
      if (result.kind === 'http' && result.status === 422) return { kind: 'error' };
      if (result.kind === 'data' && result.data.requestId === requestId) {
        const receipt = Object.freeze(result.data);
        claims.set(receipt, { assignment: { ...assignment }, claimKey: key });
        return { kind: 'claimed', receipt };
      }
      return { kind: 'unknown' };
    },

    async verifyDataRequestScope(assignment, receipt, key, signal) {
      const claim = claims.get(receipt);
      if (!claim || (claim.current && !claim.current()) || claim.assignment.id !== assignment.id || claim.assignment.caseId !== assignment.caseId
        || claim.assignment.familyId !== assignment.familyId || claim.assignment.parentGrantId !== assignment.parentGrantId
        || key === claim.claimKey || (claim.verifyKey && claim.verifyKey !== key)) return { kind: 'forbidden' };
      claim.verifyKey = key;
      const { requestId } = receipt;
      const scope = await checkDataRightsScope(assignment, signal);
      if (claim.current && !claim.current()) return { kind: 'forbidden' };
      if (scope.kind === 'unauthenticated' || scope.kind === 'forbidden') {
        claims.delete(receipt);
        activeScopeRecovery?.dispose();
      }
      if (scope.kind !== 'ready') return { kind: scope.kind === 'error' ? 'unknown' : scope.kind };
      let status: number | undefined, dispatched = false;
      const result = await browserTransport(code => { status = code; }, () => { dispatched = true; }).request(verifyScopePath, 'post', {
        bearerToken, signal, pathParams: { caseId: scope.caseId, requestId }, header: { 'Idempotency-Key': key }, body: {},
      });
      if (signal.cancelled || retired) return { kind: 'unknown' };
      if (status === 401 || status === 403 || status === 404) {
        claims.delete(receipt);
        activeScopeRecovery?.dispose();
        return { kind: status === 401 ? 'unauthenticated' : 'forbidden' };
      }
      if (status === 409 || status === 422) {
        claims.delete(receipt);
        activeScopeRecovery?.dispose();
        return { kind: status === 409 ? 'conflict' : 'error' };
      }
      if (status !== 200 || result.kind !== 'data' || result.data.requestId !== requestId
        || !(Date.parse(result.data.onlineDueAt) > Date.parse(result.data.verifiedAt))) {
        return dispatched ? { kind: 'unknown', recovery: startScopeRecovery(claim.assignment, requestId, key) }
          : { kind: 'unknown' };
      }
      claims.delete(receipt);
      activeScopeRecovery?.dispose();
      return { kind: 'verified', receipt: result.data };
    },

    async readAssignedReferrals(caseId, signal) {
      if (signal.cancelled) return { kind: 'error' };
      const current = await session.readAssignments(signal);
      if (signal.cancelled) return { kind: 'error' };
      if (current.kind !== 'ready') return { kind: current.kind };
      if (!referralCaseIds(current.assignments).has(caseId)) return { kind: 'forbidden' };

      let httpStatus: number | undefined;
      const transport = browserTransport(status => { httpStatus = status; });
      const result = await transport.request(assignedReferralsPath, 'get', {
        bearerToken, pathParams: { id: caseId }, signal,
      });
      if (signal.cancelled) return { kind: 'error' };
      if (httpStatus === 401) return { kind: 'unauthenticated' };
      if (httpStatus === 403 || httpStatus === 404) return { kind: 'forbidden' };
      if (result.kind !== 'data') return { kind: 'error' };
      return readExactAssignedReferrals(result.data, caseId);
    },
  };
  return session;
}

// Transport-only capability controllers stay on the Staff session boundary; root tests
// and non-React session consumers must not load the optional Operations UI runtime.
export namespace CapabilityIntentCore {
const grant='/api/v1/staff/capability-grants', revoke='/api/v1/staff/capability-grants/{grantId}/revoke', me='/api/v1/staff/me';
type Request=Extract<operations['grantStaffCapability']['requestBody']['content']['application/json'],{scope:'CASE'}>;
type Receipt=Extract<TransportResult<typeof grant,'post'>,{kind:'data'}>['data'];
export type Target={readonly title:string;readonly caseTitle:string;readonly body:Readonly<Request>};
export type Host={store:StaffSessionStore;snapshot:SessionSnapshot;transport:Transport;bearerToken:string;accountId:string;personId:string;operatorGrant:string};
export type State='checking'|'absent'|'ready'|'busy'|'unknown'|'verify'|'granted'|'revoked'|'denied'|'conflict'|'overlap'|'invalid'|'unavailable';
const sameTime=(a:string|null,b:string|null)=>a===null||b===null?a===b:Date.parse(a)===Date.parse(b);
const safeLabel=(label:string)=>typeof label==='string'&&!!label.trim()&&!/[\p{Cc}\p{Cf}]/u.test(label);
export const canDisplayTarget=(t:Target|null)=>!!t&&safeLabel(t.title)&&safeLabel(t.caseTitle);
export function createCapabilityIntent(h:Host, target:Target|null, notify:(s:State)=>void, canDisplay=()=>canDisplayTarget(target)) {
 const t=target&&{title:target.title,caseTitle:target.caseTitle,body:{...target.body}};
 let ended=false,inFlight=false,state:State='checking',key='',last:Receipt|undefined,pending:Receipt|undefined;
 const current=()=>!ended&&h.snapshot.session!==null&&h.store.getSnapshot()===h.snapshot;
 const show=(s:State)=>{state=s;notify(s);};
 const retire=()=>{ended=true;key='';last=pending=undefined;show('denied');};
 const valid=()=>!!t&&t.body.scope==='CASE'&&t.body.capability==='EXCEPTION_SUPPORT'&&t.body.accountId!==h.accountId&&t.body.personId!==h.personId
   &&!!t.body.parentGrantId&&t.body.parentGrantId!==h.operatorGrant&&!!t.body.caseId&&!!t.body.familyId&&Date.parse(t.body.validFrom)<=Date.now()&&(t.body.validUntil===null||Date.parse(t.body.validUntil)>Date.now());
 const check=async()=>{
   if(!current()||!valid()){retire();return false;}
   const r=await h.transport.request(me,'get',{bearerToken:h.bearerToken});
   if(!current()){retire();return false;}
   if(r.kind!=='data'){if(r.kind==='http'&&(r.status===401||Number(r.status)===403))retire();else show('unavailable');return false;}
   if(r.data.staffPrincipal?.accountId!==h.accountId||r.data.staffPrincipal.personId!==h.personId||!r.data.assignments.some(a=>a.id===h.operatorGrant&&isServiceScopeGrant(a))||!valid()){retire();return false;}return true;
 };
 const disclose=()=>{if(!pending)return;const revoked=!!last; last=pending;pending=undefined;key='';show(revoked?'revoked':'granted');};
 const verify=async()=>{if(ended||inFlight)return;if(!t){show('absent');return;}
   inFlight=true;try{if(await check()){if(pending)disclose();else show(key?'unknown':last?(last.revoked_at?'revoked':'granted'):'ready');}}catch{if(current())show('unavailable');}finally{inFlight=false;}};
 const confirm=async()=>{if(!current()||!t||!canDisplay()||inFlight||!['ready','unknown','granted'].includes(state)||pending)return;
   const previous=state;inFlight=true;show('busy');try{if(!await check())return;if(!canDisplay()){show(previous);return;}key ||= crypto.randomUUID();
   const opts={bearerToken:h.bearerToken,header:{'Idempotency-Key':key}};
   const r=last?await h.transport.request(revoke,'post',{...opts,pathParams:{grantId:last.id}}):await h.transport.request(grant,'post',{...opts,body:{...t.body}});
   if(!current()){retire();return;}
   if(r.kind!=='data'){
     if(r.kind==='http'&&[401,403,404,409,422].includes(r.status)){const status=r.status;retire();show(status===409?(r.error?.code==='STAFF_AUTHORITY_GRANT_OVERLAP'?'overlap':'conflict'):status===422?'invalid':'denied');}
     else show('unknown');return;
   }
   const a=r.data,b=t.body;
   if(a.account_id!==b.accountId||a.person_id!==b.personId||a.scope_type!==b.scope||a.capability!==b.capability||a.case_id!==b.caseId||a.family_id!==b.familyId||a.capability_grant_id!==b.parentGrantId||a.granted_by_account_id!==h.accountId||!sameTime(a.valid_from,b.validFrom)||!sameTime(a.valid_until,b.validUntil)||(last?(a.id!==last.id||a.revoked_by_account_id!==h.accountId||!a.revoked_at):a.revoked_at!==null||a.revoked_by_account_id!==null)){retire();return;}
   pending=a;if(await check())disclose();
   }catch{if(current())show(pending?'unavailable':key?'unknown':'unavailable');}finally{inFlight=false;}};
 return {verify,confirm,retire};
}
}

export namespace CapabilityTargetPickerCore {
const path='/api/v1/staff/capability-grants/targets',me='/api/v1/staff/me',grant='/api/v1/staff/capability-grants',revoke='/api/v1/staff/capability-grants/{grantId}/revoke';
type Choice=Extract<TransportResult<typeof path,'get'>,{kind:'data'}>['data']['items'][number];
type Receipt=Extract<TransportResult<typeof grant,'post'>,{kind:'data'}>['data'];
export type Host={store:StaffSessionStore;snapshot:SessionSnapshot;transport:Transport;bearerToken:string;accountId:string;personId:string;operatorGrant:string};
export const choiceIdentity=(c:Choice)=>c.action==='REVOKE'?JSON.stringify([c.action,c.grantId,c.capability,c.scope]):JSON.stringify([c.action,c.grant.accountId,c.grant.personId,c.grant.capability,c.grant.scope,c.grant.validFrom,c.grant.validUntil,...(c.grant.scope==='CASE'?[c.grant.familyId,c.grant.caseId,c.grant.parentGrantId]:[])]);
const operationIdentity=(c:Choice)=>c.action==='REVOKE'?JSON.stringify([c.action,c.grantId]):choiceIdentity(c);
const labelKey=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ');
const safe=(s:string)=>typeof s==='string'&&Array.from(s).length<=64&&!!labelKey(s)&&!/[\p{Cc}\p{Cf}]/u.test(s);
export const describe=(c:Choice)=>c.action==='GRANT'?c.grant:c;
const labels=(c:Choice)=>[labelKey(c.displayLabel),c.action,describe(c).capability,describe(c).scope].join('|');
const time=(s:string|null)=>{
 if(s===null)return null;
 const m=/^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}(?::\d{2})?)$/.exec(s);
 if(!m)return undefined;
 // Parse whole seconds for offset conversion only; preserve every fractional digit.
 const zone=m[3]!.length===3?m[3]+':00':m[3];
 const seconds=Date.parse(m[1]!.replace(' ','T')+zone);
 return Number.isFinite(seconds)?new Date(seconds).toISOString().slice(0,19)+'.'+(m[2]??'').padEnd(6,'0')+'Z':undefined;
};
const sameTime=(x:string|null,y:string|null)=>{const a=time(x),b=time(y);return a!==undefined&&b!==undefined&&a===b;};
function receiptMatches(c:Choice,r:Receipt,actor:string){
 if(c.action==='REVOKE')return r.id===c.grantId&&r.capability===c.capability&&r.scope_type===c.scope&&r.revoked_by_account_id===actor&&!!r.revoked_at;
 const g=c.grant;
 return r.account_id===g.accountId&&r.person_id===g.personId&&r.capability===g.capability&&r.scope_type===g.scope&&r.granted_by_account_id===actor&&r.revoked_at===null&&r.revoked_by_account_id===null&&sameTime(r.valid_from,g.validFrom)&&sameTime(r.valid_until,g.validUntil)&&(g.scope==='CASE'?r.case_id===g.caseId&&r.family_id===g.familyId&&r.capability_grant_id===g.parentGrantId:r.case_id===null&&r.family_id===null&&r.capability_grant_id===null);
}
export type TargetPickerState={status:'loading'|'ready'|'unavailable'|'denied';items:Choice[];chosen:string|null;busy:boolean;outcome:'none'|'unknown'|'known'|'done'|'rejected';};
export function createTargetPicker(h:Host,emit:(v:TargetPickerState)=>void){
 let state:TargetPickerState={status:'loading',items:[],chosen:null,busy:false,outcome:'none'};
 let ended=false,running=false,selected:Choice|null=null,key='',pending:Receipt|null=null;
 const owner=createRequestOwner();
 const current=()=>!ended&&h.snapshot.session!==null&&h.store.getSnapshot()===h.snapshot;
 const show=(patch:Partial<TargetPickerState>)=>{state={...state,...patch};emit(state)};
 const retire=()=>{ended=true;owner.cancel();selected=null;key='';pending=null;show({status:'denied',items:[],chosen:null,busy:false,outcome:'none'})};
 const unavailable=()=>show({status:'unavailable',items:[],chosen:null});
 const authorized=async()=>{
   if(!current()){retire();return false}
   const r=await h.transport.request(me,'get',{bearerToken:h.bearerToken,signal:owner.signal});
   if(!current()){retire();return false}
   if(r.kind!=='data'){if(r.kind==='http'&&[401,403].includes(r.status))retire();else unavailable();return false}
   if(r.data.staffPrincipal?.accountId!==h.accountId||r.data.staffPrincipal.personId!==h.personId||!r.data.assignments.some(x=>x.id===h.operatorGrant&&isServiceScopeGrant(x))){retire();return false}
   return true;
 };
 const load=async()=>{
   if(!await authorized())return false;
   const r=await h.transport.request(path,'get',{bearerToken:h.bearerToken,signal:owner.signal});
   if(!current()){retire();return false}
   if(r.kind==='http'&&[401,403].includes(r.status)){retire();return false;}
   if(r.kind!=='data'||!Array.isArray(r.data.items)||r.data.items.length>20){unavailable();return false}
   const items=r.data.items;
   if(items.some(c=>!safe(c.displayLabel)||(c.action==='GRANT'&&(c.grant.accountId===h.accountId||c.grant.personId===h.personId)))||new Set(items.map(operationIdentity)).size!==items.length||new Set(items.map(labels)).size!==items.length){unavailable();return false}
   if(!await authorized())return false;
   const match=selected&&items.find(c=>choiceIdentity(c)===choiceIdentity(selected!));
   if(!match&&!key&&!pending&&state.outcome==='none')selected=null;
   show({status:'ready',items,chosen:match?choiceIdentity(match):null});
   return true;
 };
 const refresh=async()=>{if(!current()||running)return;running=true;show({busy:true,items:[],chosen:null,status:'loading'});
   try{if(pending&&await authorized()){pending=null;key='';show({outcome:'done'});}
     if(!ended)await load();
   }catch{if(current())unavailable()}finally{running=false;if(current())show({busy:false})}
 };
 const select=(id:string)=>{if(!current()||running||state.status!=='ready'||key||pending||state.outcome==='unknown'||state.outcome==='known')return;
   const row=state.items.find(c=>choiceIdentity(c)===id);
   if(row){selected=structuredClone(row);show({chosen:id,outcome:'none'})}
 };
 const cancel=()=>{if(running||key||pending||state.outcome==='unknown'||state.outcome==='known')return;selected=null;show({chosen:null,outcome:'none'})};
 const confirm=async()=>{if(!current()||running||state.status!=='ready'||!selected||!state.chosen||!['none','unknown'].includes(state.outcome))return;
   const intent=selected,identity=choiceIdentity(intent),wasUnknown=state.outcome==='unknown';
   running=true;show({busy:true});
   try{
     if(!await load()||!current()||!state.items.some(c=>choiceIdentity(c)===identity))return;
     key ||= crypto.randomUUID();
     const opts={bearerToken:h.bearerToken,header:{'Idempotency-Key':key},signal:owner.signal};
     const r=intent.action==='GRANT'?await h.transport.request(grant,'post',{...opts,body:intent.grant}):await h.transport.request(revoke,'post',{...opts,pathParams:{grantId:intent.grantId}});
     if(!current()){retire();return}
     if(r.kind==='http'&&[401,403].includes(r.status)){retire();return}
     if(r.kind==='http'&&[404,409,422].includes(r.status)){if(!wasUnknown){key='';selected=null;}show({outcome:wasUnknown?'unknown':'rejected',chosen:null,items:[],status:'loading'});await load();return}
     if(r.kind!=='data'||!receiptMatches(intent,r.data,h.accountId)){show({outcome:'unknown',items:[],chosen:null,status:'loading'});await load();return}
     pending=r.data;show({outcome:'known',items:[],chosen:null,status:'loading'});
     if(await authorized()){pending=null;key='';show({outcome:'done'});await load();}
   }catch{if(current()){if(key&&!pending)show({outcome:'unknown',items:[],chosen:null,status:'unavailable'});else unavailable()}}
   finally{running=false;if(current())show({busy:false})}
 };
 return {refresh,select,cancel,confirm,retire};
}
export type TargetPickerWork=ReturnType<typeof createTargetPicker>;
}

export const createCapabilityIntent=CapabilityIntentCore.createCapabilityIntent;
export const createTargetPicker=CapabilityTargetPickerCore.createTargetPicker;
export const choiceIdentity=CapabilityTargetPickerCore.choiceIdentity;
export type TargetPickerState=CapabilityTargetPickerCore.TargetPickerState;
export type TargetPickerWork=CapabilityTargetPickerCore.TargetPickerWork;
