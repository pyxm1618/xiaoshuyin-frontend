import { otherContentReturnMatches, readAssessmentScene, readAfterAdviceOffer, sameAfterAdviceOffer, readAfterAdviceCurrent } from '../assessment-recovery/reader';
import type { AfterAdviceOffer } from '../assessment-recovery/reader';
import { factsRecoveryMatches, intakeRecoveryMatches, intakeResponse } from './prompt';
import type { IntakeDraft, IntakePrompt } from './prompt';
import { noticeHash } from '../guardian-consent/notice-hash';
import { initialFactsResponse, interviewResponse, isPreparationNode, isPreparationStep, readSummaryDocument, timelineResponse } from './prompt';
import type { AssessmentPrompt, ChoicePrompt, FactsDraft, InterviewDraft, Scene, SummaryDocument, TimelineDraft } from './prompt';
export { projectChoicePrompt } from './prompt';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext } from '../family-entry/journey';

export type AnswerOutcome = { kind: 'recorded'; hasNext: boolean; returnsHome?: true; document?: SummaryDocument } | { kind: 'changed' | 'denied' | 'uncertain' | 'conflict' | 'incomplete' | 'timeline-required' | 'recorded-source-unavailable' };

export type AfterAdviceOutcome = { kind: 'recorded' | 'changed' | 'denied' | 'uncertain' | 'session-unavailable' };
function sameHandoffNode(a: Scene['nodes'][number] | undefined, b: Scene['nodes'][number]): boolean {
  return !!a && a.nodeCode === b.nodeCode && a.sourceNodeCode === b.sourceNodeCode
    && a.status === b.status && a.revision === b.revision
    && a.enteredAt === b.enteredAt && a.completedAt === b.completedAt
    && JSON.stringify(a.branchReasonCodes) === JSON.stringify(b.branchReasonCodes)
    && JSON.stringify(a.inputRefs) === JSON.stringify(b.inputRefs)
    && JSON.stringify(a.outputRefs) === JSON.stringify(b.outputRefs);
}
function committedAfterAdvice(scene: Scene, offer: AfterAdviceOffer): boolean {
  const choices = scene.nodes.filter(n => n.nodeCode === 'A2001');
  const advices = scene.nodes.filter(n => n.nodeCode === 'A1000');
  const handoffs = scene.nodes.filter(n => n.nodeCode === 'A2003');
  const choice = choices[0], advice = advices[0], active = scene.currentNode;
  return scene.caseId === offer.caseId && scene.caseVersion > offer.caseVersion
    && scene.targetPersonId === offer.targetPersonId && scene.scenePackageVersion === offer.scenePackageVersion
    && scene.targetSelectionRevision === offer.targetSelectionRevision && !scene.recovery
    && scene.routeReasonCode === 'USER_CONTINUES_DIGITAL_USE'
    && choices.length === 1 && !!choice && choice.sourceNodeCode === 'A2001' && choice.status === 'COMPLETED'
    && choice.revision === offer.a2001NodeRevision + 1 && choice.branchReasonCodes.includes('USER_CONTINUES_DIGITAL_USE')
    && advices.length === 1 && !!advice && advice.sourceNodeCode === 'A1000' && advice.status === 'COMPLETED'
    && advice.revision === offer.a1000NodeRevision && advice.branchReasonCodes.includes('RETURN_MAIN')
    && !!active && active.nodeCode === 'A2003' && active.sourceNodeCode === 'A2003'
    && active.status === 'AVAILABLE'
    && scene.activeNodes.length === 1 && sameHandoffNode(scene.activeNodes[0], active)
    && handoffs.length === 1 && sameHandoffNode(handoffs[0], active)
    && scene.reachableNodes.some(n => n.nodeCode === 'A2003' && n.sourceNodeCode === 'A2003');
}

export async function continueAfterAdvice(transport: Transport, context: AuthorisedReadContext,
  offer: AfterAdviceOffer, key: string, signal: TransportSignal, retry: boolean): Promise<AfterAdviceOutcome> {
  const denied = { kind: 'denied' } as const;
  const changed = { kind: 'changed' } as const;
  const uncertain = { kind: 'uncertain' } as const;
  const expired = { kind: 'session-unavailable' } as const;
  if (context.readOnly || signal.cancelled || !/^[a-f0-9]{32}$/.test(key)) return denied;
  const journey = createJourney(transport);
  const exact = await readAfterAdviceCurrent(transport, context, offer.caseId, signal, retry ? undefined : offer.caseVersion);
  if (signal.cancelled) return denied;
  if (exact.kind === 'session-unavailable') return expired;
  if (exact.kind === 'uncertain') return retry ? uncertain : changed;
  if (exact.kind !== 'current' || exact.version < offer.caseVersion) return changed;
  const options = { bearerToken: context.bearerToken, signal };
  if (!retry) {
    const fresh = await readAfterAdviceOffer(transport, context, exact, signal);
    if (signal.cancelled) return denied;
    if (fresh.kind === 'session-unavailable') return expired;
    // Before dispatch, uncertainty must not confer a replay grant.
    if (fresh.kind !== 'available' || !sameAfterAdviceOffer(offer, fresh.offer)) return changed;
  } else {
    // A previously dispatched request may have advanced the same Case.
    // Do not demand AVAILABLE, or manufacture a new key/body.
    const observed = await transport.request('/api/v1/cases/{id}/scene', 'get', { ...options, pathParams: { id: offer.caseId } });
    if (signal.cancelled) return denied;
    if (observed.kind === 'http' && observed.status === 401) return expired;
    if (observed.kind !== 'data' || observed.status !== 200) return observed.kind === 'http' && observed.status < 500 ? denied : uncertain;
    if (observed.data.caseId !== offer.caseId || observed.data.targetPersonId !== offer.targetPersonId
      || observed.data.targetSelectionRevision !== offer.targetSelectionRevision || observed.data.scenePackageVersion !== offer.scenePackageVersion
      || observed.data.caseVersion !== exact.version) return changed;
  }
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    ...options, pathParams: { id: offer.caseId, nodeCode: 'A2001' }, header: { 'Idempotency-Key': key },
    body: { targetPersonId: offer.targetPersonId, expectedCaseVersion: offer.caseVersion,
      expectedNodeRevision: offer.a2001NodeRevision, expectedScenePackageVersion: offer.scenePackageVersion,
      response: { action: 'CONTINUE_AFTER_ADVICE', choice: 'CONTINUE_DIGITAL_USE', expectedAdviceRevision: offer.a1000NodeRevision } },
  });
  if (signal.cancelled) return denied;
  if (result.kind === 'http' && result.status === 401) return expired;
  if (result.kind === 'http' && result.status === 409) return changed;
  if (result.kind === 'http' && result.status < 500) return denied;
// 'invalid' is shared by pre-dispatch guards and decoded responses; it
  // supplies no reliable evidence that THIS exact POST entered dispatch.
  // Keep the outcome unverified, discard replay eligibility and return the
  // person to authoritative progress. No successful/failed write is inferred.
  if (result.kind === 'invalid' || result.kind === 'cancelled') return changed;
  // 'network'/'timeout' reached the transport's dispatch/owned-request path;
  // an HTTP 5xx also reached a remote response, but commit is still unknown.
  if (result.kind === 'network' || result.kind === 'timeout' || result.kind === 'http') return uncertain;
  if (result.kind !== 'data') return changed;
  if (result.status !== 200 || !committedAfterAdvice(result.data, offer)) return uncertain;
  const latest = await transport.request('/api/v1/cases/{id}/scene', 'get', { ...options, pathParams: { id: offer.caseId } });
  if (signal.cancelled) return denied;
  if (latest.kind === 'http' && latest.status === 401) return expired;
  if (latest.kind === 'http' && latest.status < 500) return denied;
  if (latest.kind !== 'data' || latest.status !== 200 || latest.data.caseVersion !== result.data.caseVersion
    || !committedAfterAdvice(latest.data, offer)) return uncertain;
  const actual = await readAfterAdviceCurrent(transport, context, offer.caseId, signal, latest.data.caseVersion);
  if (signal.cancelled) return denied;
  if (actual.kind === 'session-unavailable') return expired;
  if (actual.kind !== 'current' || actual.status !== 'OPEN' || actual.phase !== 'PROBLEM_FORMULATION') return uncertain;
  const formulation = await journey.readPresentedUnderstanding(context, actual, signal);
  if (signal.cancelled) return denied;
  if (formulation?.kind === 'session-unavailable') return expired;
  return formulation?.kind === 'presented' ? { kind: 'recorded' } : uncertain;
}


function acceptedNode(scene: Scene, prompt: AssessmentPrompt): Scene['nodes'][number] | undefined {
  if (scene.caseId !== prompt.caseId || scene.caseVersion < prompt.caseVersion
    || scene.targetPersonId !== prompt.targetPersonId || scene.scenePackageVersion !== prompt.scenePackageVersion) return undefined;
  return scene.nodes.find(node => node.nodeCode === prompt.nodeCode && node.sourceNodeCode === (prompt.nodeCode === 'A2010' ? 'A 2010' : prompt.nodeCode)
      && node.revision > prompt.nodeRevision && (node.status === 'COMPLETED'
        || (prompt.nodeCode === 'A2004' || prompt.nodeCode === 'A2005') && node.status === 'IN_PROGRESS'
          && node.branchReasonCodes.some(code => code === 'A2004_DISCUSS_WITH_CHILD' || code === 'A2005_LEARN_DURING_PRACTICE'
            || code === 'ASSESSMENT_RESPONSE_DECLINED')
        || prompt.nodeCode === 'A2010' && node.status === 'IN_PROGRESS'
          && node.branchReasonCodes.includes('A2007_TIMELINE_REQUIRED')));
}

function sameTimeline(scene: Scene, written: Scene['nodes'][number], expected: unknown): boolean {
  if (!expected || typeof expected !== 'object' || Array.isArray(expected)) return false;
  return scene.artifacts.some(artifact => {
    if (artifact.type !== 'TIMELINE' || artifact.sourceNodeCode !== 'A2007' || artifact.schemaVersion !== 'v1'
      || !written.outputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === artifact.id)) return false;
    const timeline = artifact.data.timeline;
    return !!timeline && typeof timeline === 'object' && !Array.isArray(timeline)
      && Object.keys(timeline).length === Object.keys(expected).length
      && Object.entries(expected).every(([key, value]) =>
        (timeline as Record<string, unknown>)[key] === value);
  });
}

export async function answerAssessmentChoice(
  transport: Transport, context: AuthorisedReadContext, prompt: ChoicePrompt,
  optionIndex: number, key: string, signal: TransportSignal,
): Promise<AnswerOutcome> {
  return answerAssessment(transport, context, prompt, optionIndex, key, signal);
}

export async function answerAssessment(
  transport: Transport, context: AuthorisedReadContext, prompt: AssessmentPrompt,
  input: IntakeDraft | number | InterviewDraft | FactsDraft | TimelineDraft | 'generate', key: string, signal: TransportSignal,
): Promise<AnswerOutcome> {
  const option = prompt.kind === 'choice' && typeof input === 'number' && Number.isInteger(input)
    ? prompt.options[input] : undefined;
  const statementHash = option && prompt.nodeCode === '01004' ? noticeHash(option.label) : undefined;
  const response = prompt.kind === 'intake' && typeof input === 'object' && 'answers' in input
    ? intakeResponse(prompt, input.answers) : option ? prompt.nodeCode === '01004'
    ? statementHash ? { decision: option.value, confirmationStatementHash: statementHash } : undefined
    : prompt.nodeCode === '01005' || prompt.nodeCode === '01006' || prompt.nodeCode === 'A1000' ? { action: option.value }
      : isPreparationNode(prompt.nodeCode) ? { decision: option.value } : { choice: option.value } : prompt.kind === 'interview' && Array.isArray(input)
    ? interviewResponse(prompt.interview, input)
    : prompt.kind === 'facts' && typeof input === 'object' && 'devices' in input ? initialFactsResponse(input)
      : prompt.kind === 'timeline' && typeof input === 'object' && 'tasks' in input ? timelineResponse(input)
        : prompt.kind === 'summary' && input === 'generate' ? { action: 'GENERATE_SUMMARY' } : undefined;
  if (context.readOnly || !response || !/^[a-f0-9]{32}$/.test(key) || signal.cancelled) return { kind: 'denied' };
  const journey = createJourney(transport);
  const correctingFacts = prompt.kind === 'facts' && prompt.recoveryCorrection;
  const current = prompt.kind === 'intake' || correctingFacts
    ? await journey.openAuthorisedCurrent(context, { caseId: prompt.caseId, version: prompt.caseVersion }, signal,
      prompt.kind === 'intake' && prompt.previousRelationship === true)
    : await journey.readAuthorisedCurrent(context, signal);
  if (signal.cancelled || current.kind !== 'current' || current.caseId !== prompt.caseId || current.status !== 'OPEN') {
    return { kind: 'denied' };
  }
  const preparing = isPreparationStep(prompt.nodeCode);
  const phaseAllowed = prompt.nodeCode === 'A2010' ? current.phase === 'GOALS' : preparing ? current.phase === 'PROBLEM_FORMULATION' || current.phase === 'GOALS'
    : current.phase === 'ASSESSMENT' || (prompt.nodeCode === '01004' || prompt.kind === 'intake' && (!!prompt.correction || prompt.previousRelationship))
      && (current.phase === 'PROBLEM_FORMULATION' || current.phase === 'GOALS');
  if (current.version !== prompt.caseVersion || !phaseAllowed) return { kind: 'changed' };

  const options = { bearerToken: context.bearerToken, signal };
  if (prompt.kind === 'intake') {
    const fresh = await readAssessmentScene(transport, context, current, signal, prompt.correction, prompt.previousRelationship);
    if (signal.cancelled || fresh.kind === 'session-unavailable') return { kind: 'denied' };
    if (fresh.kind !== 'assessment' || fresh.prompt?.kind !== 'intake'
      || !sameIntake(prompt, fresh.prompt)) return { kind: 'changed' };
  }
  if (correctingFacts) {
    if (!prompt.correction) return { kind: 'denied' };
    const fresh = await readAssessmentScene(transport, context, current, signal, prompt.correction);
    if (signal.cancelled || fresh.kind === 'session-unavailable') return { kind: 'denied' };
    if (fresh.kind !== 'assessment' || fresh.prompt?.kind !== 'facts'
      || fresh.prompt.correction !== prompt.correction || fresh.prompt.nodeRevision !== prompt.nodeRevision
      || fresh.prompt.targetPersonId !== prompt.targetPersonId || fresh.prompt.selectionRevision !== prompt.selectionRevision
      || fresh.prompt.scenePackageVersion !== prompt.scenePackageVersion) return { kind: 'changed' };
  }
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    ...options, pathParams: { id: prompt.caseId, nodeCode: prompt.nodeCode },
    header: { 'Idempotency-Key': key },
    body: { targetPersonId: prompt.targetPersonId, expectedCaseVersion: prompt.caseVersion,
      expectedNodeRevision: prompt.nodeRevision, expectedScenePackageVersion: prompt.scenePackageVersion,
      ...(prompt.kind === 'intake' ? { expectedIntakePublicationRef: prompt.publication } : {}),
      response },
  });
  if (signal.cancelled) return { kind: 'denied' };
  if (result.kind === 'http' && result.status === 409) return { kind: 'changed' };
  if (result.kind === 'http' && result.status < 500) return { kind: 'denied' };
  if (result.kind !== 'data') return { kind: 'uncertain' };
  if (prompt.kind === 'intake') return verifyIntake(transport, context, prompt, result.data, signal);
  const written = acceptedNode(result.data, prompt);
  const disclosure = prompt.nodeCode === '01004';
  if (!written && !disclosure) return { kind: 'uncertain' };
  const reread = await transport.request('/api/v1/cases/{id}/scene', 'get', {
    ...options, pathParams: { id: prompt.caseId },
  });
  if (reread.kind === 'http' && reread.status < 500) return { kind: 'denied' };
  if (reread.kind !== 'data' || signal.cancelled || reread.data.caseVersion < result.data.caseVersion) return { kind: 'uncertain' };
  const verified = acceptedNode(reread.data, prompt);
  if (!written || !verified || verified.revision !== written.revision || verified.status !== written.status) return { kind: 'uncertain' };
  if (prompt.nodeCode === 'A2002' && option?.value === 'OTHER_CONTENT') {
    return otherContentReturnMatches(result.data, written) && otherContentReturnMatches(reread.data, verified)
      ? { kind: 'recorded', hasNext: false, returnsHome: true }
      : { kind: 'uncertain' };
  }
  if (correctingFacts) {
    const receipt = result.data;
    const scene = reread.data;
    const uncertain = { kind: 'uncertain' } as const;
    if (written.revision !== prompt.nodeRevision + 1 || receipt.caseVersion !== scene.caseVersion
      || receipt.targetSelectionRevision !== prompt.selectionRevision || scene.targetSelectionRevision !== prompt.selectionRevision
      || JSON.stringify(written) !== JSON.stringify(verified)
      || JSON.stringify(receipt.currentNode) !== JSON.stringify(scene.currentNode)
      || JSON.stringify(receipt.recovery) !== JSON.stringify(scene.recovery)) return uncertain;
    const detail = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
      ...options, pathParams: { id: prompt.caseId, nodeCode: 'A1001' },
    });
    if (signal.cancelled || detail.kind !== 'data' || detail.data.caseId !== prompt.caseId
      || detail.data.caseVersion !== scene.caseVersion || detail.data.targetPersonId !== prompt.targetPersonId
      || detail.data.targetSelectionRevision !== prompt.selectionRevision
      || detail.data.scenePackageVersion !== prompt.scenePackageVersion
      || JSON.stringify(detail.data.node) !== JSON.stringify(verified)
      || JSON.stringify(detail.data.recovery) !== JSON.stringify(scene.recovery)) return uncertain;
    const views = [receipt, scene, detail.data];
    if (scene.recovery?.correctionTargetNodeCode === 'A1001') {
      return views.every(factsRecoveryMatches) ? { kind: 'incomplete' } : uncertain;
    }
    if (views.some(view => view.reachableNodes.some(item => item.nodeCode === 'A1001'))) return uncertain;
    if (scene.recovery) return { kind: 'incomplete' };
  }
  if (disclosure) {
    const expected = option?.value === 'GRANTED' ? 'CONSENT_ACCEPTED'
      : option?.value === 'DECLINED' ? 'CONSENT_DECLINED' : undefined;
    const opposite = expected === 'CONSENT_ACCEPTED' ? 'CONSENT_DECLINED' : 'CONSENT_ACCEPTED';
    if (!expected || [written, verified].some(node => !node.branchReasonCodes.includes(expected)
      || node.branchReasonCodes.includes(opposite))) return { kind: 'uncertain' };
  }
  if (prompt.nodeCode === 'A2007' && (!('timeline' in response) || !sameTimeline(reread.data, verified, response.timeline))) {
    return { kind: 'uncertain' };
  }
  const document = prompt.kind === 'summary' && verified.status === 'COMPLETED'
    ? readSummaryDocument(reread.data, verified, prompt) : undefined;
  if (prompt.kind === 'summary') {
    if (verified.status === 'IN_PROGRESS') return { kind: 'timeline-required' };
    if (!document) return { kind: 'uncertain' };
    return { kind: 'recorded', document, hasNext: false };
  }
  const homeReason = prompt.nodeCode === '01004' && option?.value === 'DECLINED' ? 'CONSENT_DECLINED'
    : prompt.nodeCode === 'A2008' && option?.value === 'DISAGREE' ? 'FAMILY_ALLIANCE_DECLINED'
    : prompt.nodeCode === 'A2009' && option?.value === 'DISAGREE' ? 'RELATIONSHIP_ASSESSMENT_DECLINED'
    : prompt.nodeCode === '01005' ? 'PRIORITY_EMOTION_EXIT'
    : prompt.nodeCode === '01006' ? 'PRIORITY_CONFLICT_EXIT'
    : prompt.nodeCode === 'A1000' ? 'RETURN_MAIN'
    : undefined;
  if (homeReason && reread.data.nodes.some(node => node.nodeCode === prompt.nodeCode && node.status === 'COMPLETED'
    && node.branchReasonCodes.includes(homeReason))) return { kind: 'recorded', hasNext: false, returnsHome: true };
  const next = reread.data.currentNode;
  return { kind: 'recorded', hasNext: !!next && (next.status === 'AVAILABLE' || next.status === 'IN_PROGRESS')
    && reread.data.reachableNodes.some(node => node.nodeCode === next.nodeCode && node.sourceNodeCode === next.sourceNodeCode) };
}

// Each GET seals the publication with a fresh nonce. Submit the original
// reference so a replacement with identical text still fails server validation.
function sameIntake(original: IntakePrompt, fresh: IntakePrompt): boolean {
  return original.nodeCode === fresh.nodeCode && original.viewer === fresh.viewer
    && original.caseId === fresh.caseId && original.caseVersion === fresh.caseVersion
    && original.targetPersonId === fresh.targetPersonId && original.selectionRevision === fresh.selectionRevision
    && original.scenePackageVersion === fresh.scenePackageVersion && original.nodeRevision === fresh.nodeRevision
    && original.previousRelationship === fresh.previousRelationship && original.contentVersion === fresh.contentVersion && original.correction === fresh.correction;
}

async function verifyIntake(transport: Transport, context: AuthorisedReadContext, prompt: IntakePrompt,
  receipt: Scene, signal: TransportSignal): Promise<AnswerOutcome> {
  const uncertain = { kind: 'uncertain' } as const;
  const node = receipt.nodes.find(item => item.nodeCode === prompt.nodeCode);
  if (!node || node.sourceNodeCode !== prompt.nodeCode || node.revision !== prompt.nodeRevision + 1
    || !node.outputRefs.some(ref => ref.type === 'ASSERTION') || !node.branchReasonCodes.length
    || receipt.caseId !== prompt.caseId || receipt.caseVersion < prompt.caseVersion
    || receipt.targetPersonId !== prompt.targetPersonId || receipt.targetSelectionRevision !== prompt.selectionRevision
    || receipt.scenePackageVersion !== prompt.scenePackageVersion) return uncertain;
  const options = { bearerToken: context.bearerToken, signal };
  const scene = await transport.request('/api/v1/cases/{id}/scene', 'get', {
    ...options, pathParams: { id: prompt.caseId },
  });
  if (signal.cancelled || scene.kind !== 'data') return uncertain;
  const current = scene.data;
  const verified = current.nodes.find(item => item.nodeCode === node.nodeCode);
  if (JSON.stringify(verified) !== JSON.stringify(node)
    || JSON.stringify(current.currentNode) !== JSON.stringify(receipt.currentNode)
    || JSON.stringify(current.recovery) !== JSON.stringify(receipt.recovery)) return uncertain;
  if (current.caseId !== receipt.caseId || current.caseVersion !== receipt.caseVersion || current.targetPersonId !== receipt.targetPersonId
    || current.targetSelectionRevision !== receipt.targetSelectionRevision || current.scenePackageVersion !== receipt.scenePackageVersion) return uncertain;
  const detail = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    ...options, pathParams: { id: prompt.caseId, nodeCode: prompt.nodeCode },
  });
  if (!signal.cancelled && prompt.previousRelationship && (detail.kind === 'http' && detail.status === 503
    || detail.kind === 'data' && detail.data.caseId === receipt.caseId && detail.data.caseVersion === receipt.caseVersion
    && detail.data.targetPersonId === receipt.targetPersonId && detail.data.targetSelectionRevision === receipt.targetSelectionRevision
    && detail.data.scenePackageVersion === receipt.scenePackageVersion && JSON.stringify(detail.data.node) === JSON.stringify(node)
    && detail.data.content.nodeCode === node.nodeCode && detail.data.content.availability === 'UNAVAILABLE')) {
    return { kind:'recorded-source-unavailable' };
  }
  if (signal.cancelled || detail.kind !== 'data' || JSON.stringify(detail.data.node) !== JSON.stringify(node)
    || detail.data.content.nodeCode !== node.nodeCode || detail.data.content.missing.length
    || JSON.stringify(detail.data.recovery) !== JSON.stringify(current.recovery)
    || detail.data.content.contentVersion !== prompt.contentVersion
    || detail.data.content.authorityKind !== 'PROFESSIONAL_PUBLISHED'
    || detail.data.content.availability !== 'AVAILABLE' || !detail.data.content.intakePublicationRef
    || JSON.stringify(detail.data.content.question) !== JSON.stringify(prompt.question)) return uncertain;
  for (const read of [current, detail.data]) {
    if (read.caseId !== receipt.caseId || read.caseVersion !== receipt.caseVersion
      || read.targetPersonId !== receipt.targetPersonId || read.targetSelectionRevision !== receipt.targetSelectionRevision
      || read.scenePackageVersion !== receipt.scenePackageVersion) return uncertain;
  }
  if (node.status === 'BLOCKED') return { kind: 'conflict' };
  if (node.status === 'IN_PROGRESS' && node.branchReasonCodes.includes('INTEGRATED_TRIAGE_INSUFFICIENT')
    && (intakeRecoveryMatches(current.recovery) || current.recovery?.reasonCode === 'DIRECT_IMPACT_MISSING_FAMILY'
      && current.recovery.correctionTargetNodeCode === 'A1001' && current.recovery.missingRequirements.length > 0
      && current.recovery.missingRequirements.every(item => item.nodeCode === 'A1001'
        && item.reasonCode === 'DIRECT_IMPACT_MISSING_FAMILY'))) return { kind: 'incomplete' };
  if (node.status !== 'COMPLETED') return uncertain;
  const next = current.currentNode;
  return { kind: 'recorded', hasNext: !!next && current.activeNodes.some(item => item.nodeCode === next.nodeCode)
    && current.reachableNodes.some(item => item.nodeCode === next.nodeCode && item.sourceNodeCode === next.sourceNodeCode) };
}
