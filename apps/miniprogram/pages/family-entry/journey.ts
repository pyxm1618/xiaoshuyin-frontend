import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';

import { isPreparationStep, readStoredSummaryDocument } from '../assessment-response/prompt';
import type { SummaryDocument } from '../assessment-response/prompt';
import { readAssessmentScene } from '../assessment-recovery/reader';
import type { Assessment } from '../assessment-recovery/reader';

type CaseOverview = components['schemas']['CaseResponse'];

export type PublicEntry =
  | { kind: 'unavailable'; serviceScope: string; aiDisclosure: string }
  | { kind: 'unknown' };

// Supplied only by an environment with independently confirmed, current read
// permission. An account, family or successful Case read alone cannot supply it.
export interface AuthorisedReadContext {
  accountId: string;
  personId: string;
  familyId: string;
  bearerToken: string;
  readOnly?: true;
}

export interface CaseLocator {
  caseId: string;
  version: number;
}

export type PresentedUnderstanding = { kind: 'presented'; id: string; version: number };
type SavedSummary = { kind: 'saved-summary'; document: SummaryDocument } | { kind: 'unavailable' } | SessionUnavailable;
type SessionUnavailable = { kind: 'session-unavailable'; reason?: 'no-family' };

export type OwnProfile = {
  kind: 'mine';
  profileConfirmed: boolean;
} | SessionUnavailable | { kind: 'unknown' };

export type CurrentProblem =
  | ({ kind: 'current'; status: CaseOverview['status']; phase: CaseOverview['phase'] } & CaseLocator)
  | { kind: 'unknown' }
  | { kind: 'no-current' }
  | SessionUnavailable;

export type ReturnDetail = {
  kind: 'return-detail';
  record: CaseLocator & { status: CaseOverview['status']; phase: CaseOverview['phase'] };
  understanding: { version: number; needsReview: boolean; status: 'PRESENTED' | 'CONFIRMED' | 'DISPUTED' } | null;
  caseChanges: string[];
  support: { label: string; contact: string }[];
  canReadAssessment: boolean;
  initialStatementAllowed: boolean;
} | {
  kind: 'safety';
  publicReason: string | null;
  referralLocator?: CaseLocator;
  support: { label: string; contact: string }[];
} | { kind: 'unknown' } | SessionUnavailable;

// Optional read classification for a not-yet-dispatched goal SAVE. Usual
// journey public states stay unchanged for other callers.
export type CurrentReadIssue='temporary'|'denied'|'conflict'|'uncertain';
export function currentReadIssue(result:{kind:string;status?:number;readFailureStatus?:number}):CurrentReadIssue{
 const status=result.kind==='invalid'?result.readFailureStatus:result.kind==='http'?result.status:undefined;
 if([401,403,404].includes(status??0))return 'denied';
 if(status===409)return 'conflict';
 if(result.kind==='network'||result.kind==='timeout'||(status??0)>=500)return 'temporary';
 return 'uncertain';
}
// A non-authoritative read result is not proof of a changed or revoked
// source. Valid denial/conflict and valid UNAVAILABLE stay distinct.
export function isUnverifiedCurrentRead(issue:CurrentReadIssue|undefined):issue is 'temporary'|'uncertain'{
 return issue==='temporary'||issue==='uncertain';
}
const unknown = { kind: 'unknown' } as const;
const sessionUnavailable = { kind: 'session-unavailable' } as const;

function projectCase(record: CaseOverview): CurrentProblem {
  return { kind: 'current', caseId: record.id, version: record.version, status: record.status, phase: record.phase };
}

export function createJourney(transport: Transport) {
  async function readPublicEntry(signal?: TransportSignal): Promise<PublicEntry> {
    const result = await transport.request('/api/v1/service-entry', 'get', signal ? { signal } : {});
    if (result.kind !== 'data' || result.status !== 200) return unknown;
    return { kind: 'unavailable', serviceScope: result.data.serviceScope, aiDisclosure: result.data.aiDisclosure };
  }

  async function readAdultSession(context: AuthorisedReadContext, signal?: TransportSignal,onIssue?:(issue:CurrentReadIssue)=>void) {
    const options = { bearerToken: context.bearerToken, ...(signal ? { signal } : {}),...(onIssue?{classifyReadFailure:true as const}:{}) };
    const me = await transport.request('/api/v1/me', 'get', options);
    if (me.kind !== 'data') {onIssue?.(currentReadIssue(me));return me.kind === 'http' && me.status === 401 ? sessionUnavailable : unknown;}
    if (me.data.account.status !== 'ACTIVE' || me.data.account.id !== context.accountId
      || me.data.person.id !== context.personId || me.data.person.profile?.ageBand !== 'ADULT'
      || me.data.person.profile.minorMode) return sessionUnavailable;
    return { kind: 'active' as const, options };
  }

  async function checkCurrentFamily(context: AuthorisedReadContext, options: { bearerToken: string; signal?: TransportSignal;classifyReadFailure?:true },onIssue?:(issue:CurrentReadIssue)=>void) {
    const family = await transport.request('/api/v1/families/current', 'get', options);
    if(family.kind!=='data')onIssue?.(currentReadIssue(family));
    if (family.kind === 'http' && family.status === 404 && family.error.code === 'CURRENT_FAMILY_NOT_FOUND') {
      return { kind: 'session-unavailable', reason: 'no-family' } satisfies SessionUnavailable;
    }
    if (family.kind === 'http' && (family.status === 401 || family.status === 403 || family.status === 404)) return sessionUnavailable;
    if (family.kind !== 'data' || family.status !== 200) return unknown;
    return family.data.id === context.familyId ? { kind: 'matched', isManager: family.data.isManager } as const : sessionUnavailable;
  }

  async function verifyCurrentManager(context: AuthorisedReadContext, signal?: TransportSignal): Promise<boolean> {
    const family = await checkCurrentFamily(context, { bearerToken: context.bearerToken, ...(signal ? { signal } : {}) });
    return !signal?.cancelled && family.kind === 'matched' && family.isManager;
  }

  async function readOwnProfile(context: AuthorisedReadContext, signal?: TransportSignal): Promise<OwnProfile> {
    const session = await readAdultSession(context, signal);
    if (session.kind !== 'active') return session;
    const family = await checkCurrentFamily(context, session.options);
    if (family.kind !== 'matched') return family;
    const profile = await transport.request('/api/v1/compliance/profile', 'get', session.options);
    if (profile.kind === 'http' && profile.status === 401) return sessionUnavailable;
    if (profile.kind === 'data' && (profile.data.personId !== context.personId
      || profile.data.ageBand !== 'ADULT' || profile.data.minorMode)) return sessionUnavailable;

    return { kind: 'mine', profileConfirmed: profile.kind === 'data' };
  }

  async function readAuthorisedCurrent(context: AuthorisedReadContext, signal?: TransportSignal, requireManager = false,onIssue?:(issue:CurrentReadIssue)=>void): Promise<CurrentProblem> {
    const session = await readAdultSession(context, signal,onIssue);
    if (session.kind !== 'active') return session;
    const { options } = session;
    const family = await checkCurrentFamily(context, options,onIssue);
    if (family.kind !== 'matched') return family;
    if (requireManager && !family.isManager) return sessionUnavailable;
    const list = await transport.request('/api/v1/cases', 'get', options);
    if(list.kind!=='data')onIssue?.(currentReadIssue(list));
    if (list.kind === 'http' && (list.status === 401 || list.status === 403)) return sessionUnavailable;
    if (list.kind !== 'data' || list.status !== 200) return unknown;
    const current = list.data.items.filter(record => record.primary);
    if (current.length === 0) return { kind: 'no-current' };
    const [record] = current;
    return current.length === 1 && record ? projectCase(record) : unknown;
  }

  async function openAuthorisedCurrent(
    context: AuthorisedReadContext,
    locator: CaseLocator,
    signal?: TransportSignal, requireManager = false,
  ): Promise<CurrentProblem> {
    const current = await readAuthorisedCurrent(context, signal, requireManager);
    if (current.kind === 'session-unavailable') return current;
    if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version !== locator.version) return unknown;
    const detail = await transport.request('/api/v1/cases/{id}', 'get', {
      bearerToken: context.bearerToken,
      pathParams: { id: current.caseId },
      ...(signal ? { signal } : {}),
    });
    if (detail.kind === 'http' && detail.status === 401) return sessionUnavailable;
    if (detail.kind !== 'data' || detail.status !== 200 || detail.data.id !== current.caseId
      || detail.data.version !== current.version || !detail.data.primary
      || detail.data.status !== current.status || detail.data.phase !== current.phase) return unknown;
    return projectCase(detail.data);
  }

  async function readAuthorisedReturn(
    context: AuthorisedReadContext,
    locator: CaseLocator,
    signal?: TransportSignal,
  ): Promise<ReturnDetail> {
    const current = await openAuthorisedCurrent(context, locator, signal);
    if (current.kind === 'session-unavailable') return current;
    if (current.kind !== 'current') return unknown;
    const result = await transport.request('/api/v1/cases/{id}/return-summary', 'get', {
      bearerToken: context.bearerToken,
      pathParams: { id: current.caseId },
      ...(signal ? { signal } : {}),
    });
    if (result.kind === 'http' && result.status === 401) return sessionUnavailable;
    if (current.status === 'SAFETY_HOLD' && (result.kind === 'network' || result.kind === 'timeout'
      || (result.kind === 'http' && result.status >= 500))) {
      return { kind: 'safety', publicReason: null, support: [] };
    }
    if (result.kind !== 'data' || result.status !== 200) return unknown;
    const summary = result.data;
    const record = summary.case;
    if (record.id !== current.caseId || record.version !== current.version || !record.primary
      || record.status !== current.status || record.phase !== current.phase) return unknown;

    if (record.status === 'SAFETY_HOLD' || summary.safety.state === 'AVAILABLE') {
      return {
        kind: 'safety',
        referralLocator: { caseId: current.caseId, version: current.version },
        publicReason: summary.safety.state === 'AVAILABLE' ? summary.safety.value.publicReason : null,
        support: summary.support.state === 'AVAILABLE' ? summary.support.value.resources : [],
      };
    }
    const statementIsOffered = summary.actions.state === 'UNKNOWN'
      || (summary.actions.items.some(action => action.decision === 'ALLOWED'
        && action.target.operationId === 'createCaseMessage'
        && action.target.parameters.mode === 'INITIAL_PROBLEM_STATEMENT'
        && action.target.parameters.id === record.id
        && action.target.expectedCaseVersion === record.version)
        && !summary.actions.items.some(action => action.decision === 'BLOCKED' && (
          action.actionCode === 'CASE_CONTINUE_INTAKE' || action.actionCode === 'INITIAL_PROBLEM_STATEMENT')));
    // The default return summary has no action projection. The dedicated statement command
    // independently checks eligibility, uniqueness and version on the server.
    const initialStatementAllowed = !context.readOnly && record.status === 'OPEN' && record.phase === 'INTAKE'
      && statementIsOffered && await verifyCurrentManager(context, signal);
    const understanding = summary.understanding.state === 'AVAILABLE' ? summary.understanding.value : undefined;
    return {
      kind: 'return-detail',
      record: current,
      understanding: understanding && understanding.status !== 'DRAFT' && understanding.status !== 'SUPERSEDED'
        ? { version: understanding.formulationVersion, status: understanding.status,
          needsReview: understanding.reviewState === 'NEEDS_REVIEW' }
        : null,
      caseChanges: summary.comparison.state === 'VERIFIED'
        ? summary.comparison.changes.filter(change => change.source === 'CASE').map(change => change.description)
        : [],
      support: summary.support.state === 'AVAILABLE' ? summary.support.value.resources : [],
      canReadAssessment: record.status === 'OPEN'
        && summary.scene.state === 'AVAILABLE'
        && (record.phase === 'ASSESSMENT'
          || (record.phase === 'PROBLEM_FORMULATION' || record.phase === 'GOALS')
            && (summary.scene.value.currentNodeCode === '01004' || summary.scene.value.currentNodeCode === '01003'
              || isPreparationStep(summary.scene.value.currentNodeCode ?? ''))),
      initialStatementAllowed,
    };
  }

  async function readPresentedUnderstanding(
    context: AuthorisedReadContext, locator: CaseLocator, signal?: TransportSignal,
  ): Promise<PresentedUnderstanding | SessionUnavailable | undefined> {
    const result = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
      bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, ...(signal ? { signal } : {}),
    });
    if (result.kind === 'http' && result.status === 401) return sessionUnavailable;
    if (result.kind !== 'data' || result.status !== 200 || result.data.caseVersion !== locator.version) return undefined;
    const row = result.data.current;
    if (row?.caseId !== locator.caseId || row.status !== 'PRESENTED' || row.reviewState !== 'CURRENT'
      || !row.primaryProblem.text.trim()) return undefined;
    return { kind: 'presented', id: row.id, version: row.version };
  }

  async function readAuthorisedAssessment(
    context: AuthorisedReadContext,
    locator: CaseLocator,
    signal?: TransportSignal,
    correction?: string, previousRelationship = false,
  ): Promise<Assessment & { presentedUnderstanding?: PresentedUnderstanding }> {
    if(previousRelationship && context.readOnly)return unknown;
    const current = await openAuthorisedCurrent(context, locator, signal, previousRelationship);
    if (current.kind === 'session-unavailable') return current;
    if (current.kind !== 'current' || current.status !== 'OPEN' || (current.phase !== 'ASSESSMENT' && current.phase !== 'PROBLEM_FORMULATION' && current.phase !== 'GOALS')) return unknown;
    const assessment = await readAssessmentScene(transport, context, current, signal, correction, previousRelationship);
    if (previousRelationship) return assessment;
    if (assessment.kind !== 'assessment' || current.phase !== 'PROBLEM_FORMULATION') return assessment;
    const presentedUnderstanding = await readPresentedUnderstanding(context, current, signal);
    if (presentedUnderstanding?.kind === 'session-unavailable') return presentedUnderstanding;
    return presentedUnderstanding ? { ...assessment, presentedUnderstanding } : assessment;
  }

  async function readAuthorisedSavedSummary(
    context: AuthorisedReadContext, locator: CaseLocator, signal?: TransportSignal,
  ): Promise<SavedSummary> {
    const current = await openAuthorisedCurrent(context, locator, signal);
    if (current.kind === 'session-unavailable') return current;
    if (current.kind !== 'current' || current.status !== 'OPEN' || signal?.cancelled) return { kind: 'unavailable' };
    const options = { bearerToken: context.bearerToken, pathParams: { id: current.caseId }, ...(signal ? { signal } : {}) };
    const formulation = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', options);
    if (formulation.kind === 'http' && formulation.status === 401) return sessionUnavailable;
    if (formulation.kind !== 'data' || formulation.status !== 200 || formulation.data.caseVersion !== current.version
      || formulation.data.current?.caseId !== current.caseId || formulation.data.current.status !== 'CONFIRMED'
      || formulation.data.current.reviewState !== 'CURRENT') return { kind: 'unavailable' };
    if (signal?.cancelled) return { kind: 'unavailable' };
    const sceneResult = await transport.request('/api/v1/cases/{id}/scene', 'get', options);
    if (sceneResult.kind === 'http' && sceneResult.status === 401) return sessionUnavailable;
    if (sceneResult.kind !== 'data' || sceneResult.status !== 200 || sceneResult.data.caseId !== current.caseId
      || sceneResult.data.caseVersion !== current.version) return { kind: 'unavailable' };
    if (signal?.cancelled) return { kind: 'unavailable' };
    const document = readStoredSummaryDocument(sceneResult.data);
    return document ? { kind: 'saved-summary', document } : { kind: 'unavailable' };
  }

  return { readPublicEntry, readOwnProfile, readAuthorisedCurrent, openAuthorisedCurrent, readAuthorisedReturn, readAuthorisedAssessment, readPresentedUnderstanding, readAuthorisedSavedSummary };
}
