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
  verifyScopePath, myPendingScope, type ScopeResult, type ScopeReceiptRecovery, type VerificationTarget, type ClaimResult, type PendingDataRequests,
} from './assigned-data-requests';

import type { CandidatePort } from './professional-candidates';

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
  retireReferralContact?():void;
  readProfessionalCandidatePage: CandidatePort['fetchPage'];
  readServiceScope(assignment: StaffAssignment, signal: TransportSignal): Promise<ServiceScopeResult>;
  readAssignments(signal: TransportSignal): Promise<StaffAssignmentsResult>;
  readAssignedReferrals(caseId: string, signal: TransportSignal): Promise<AssignedReferralsResult>;
  readDataRequests(assignment: StaffAssignment, cursor: string | undefined, signal: TransportSignal, view?: typeof myPendingScope): Promise<PendingDataRequests>;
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
      activeScopeRecovery?.dispose();
    },
    openReferralContact(original) {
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
