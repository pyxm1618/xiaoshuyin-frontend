import { noticeHash } from '../guardian-consent/notice-hash';
import { initialFactsResponse, interviewResponse, isPreparationNode, isPreparationStep, readSummaryDocument, timelineResponse } from './prompt';
import type { AssessmentPrompt, ChoicePrompt, FactsDraft, InterviewDraft, Scene, SummaryDocument, TimelineDraft } from './prompt';
export { projectChoicePrompt } from './prompt';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext } from '../family-entry/journey';

export type AnswerOutcome = { kind: 'recorded'; hasNext: boolean; returnsHome?: true; document?: SummaryDocument } | { kind: 'changed' | 'denied' | 'uncertain' | 'timeline-required' };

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
  input: number | InterviewDraft | FactsDraft | TimelineDraft | 'generate', key: string, signal: TransportSignal,
): Promise<AnswerOutcome> {
  const option = prompt.kind === 'choice' && typeof input === 'number' && Number.isInteger(input)
    ? prompt.options[input] : undefined;
  const statementHash = option && prompt.nodeCode === '01004' ? noticeHash(option.label) : undefined;
  const response = option ? prompt.nodeCode === '01004'
    ? statementHash ? { decision: option.value, confirmationStatementHash: statementHash } : undefined
    : prompt.nodeCode === '01005' || prompt.nodeCode === '01006' || prompt.nodeCode === 'A1000' ? { action: option.value }
      : isPreparationNode(prompt.nodeCode) ? { decision: option.value } : { choice: option.value } : prompt.kind === 'interview' && Array.isArray(input)
    ? interviewResponse(prompt.interview, input)
    : prompt.kind === 'facts' && typeof input === 'object' && 'devices' in input ? initialFactsResponse(input)
      : prompt.kind === 'timeline' && typeof input === 'object' && 'tasks' in input ? timelineResponse(input)
        : prompt.kind === 'summary' && input === 'generate' ? { action: 'GENERATE_SUMMARY' } : undefined;
  if (context.readOnly || !response || !/^[a-f0-9]{32}$/.test(key) || signal.cancelled) return { kind: 'denied' };
  const journey = createJourney(transport);
  const current = await journey.readAuthorisedCurrent(context, signal);
  if (signal.cancelled || current.kind !== 'current' || current.caseId !== prompt.caseId || current.status !== 'OPEN') {
    return { kind: 'denied' };
  }
  const preparing = isPreparationStep(prompt.nodeCode);
  const phaseAllowed = prompt.nodeCode === 'A2010' ? current.phase === 'GOALS' : preparing ? current.phase === 'PROBLEM_FORMULATION' || current.phase === 'GOALS'
    : current.phase === 'ASSESSMENT' || prompt.nodeCode === '01004'
      && (current.phase === 'PROBLEM_FORMULATION' || current.phase === 'GOALS');
  if (current.version !== prompt.caseVersion || !phaseAllowed) return { kind: 'changed' };

  const options = { bearerToken: context.bearerToken, signal };
  if (prompt.kind === 'facts' && prompt.recoveryCorrection) {
    const result = await transport.request('/api/v1/cases/{id}/scene', 'get', {
      ...options, pathParams: { id: prompt.caseId },
    });
    if (signal.cancelled || result.kind === 'http' && (result.status === 401 || result.status === 404)) {
      return { kind: 'denied' };
    }
    if (result.kind !== 'data') return { kind: 'uncertain' };
    const scene = result.data;
    if (scene.caseId !== prompt.caseId || scene.caseVersion !== prompt.caseVersion
      || scene.targetPersonId !== prompt.targetPersonId || scene.scenePackageVersion !== prompt.scenePackageVersion
      || scene.recovery?.reasonCode !== 'INTEGRATED_TRIAGE_INSUFFICIENT' || scene.recovery.correctionTargetNodeCode !== 'A1001'
      || !scene.nodes.some(node => node.nodeCode === 'A1001' && node.sourceNodeCode === 'A1001'
        && node.revision === prompt.nodeRevision && node.status === 'COMPLETED')
      || !scene.reachableNodes.some(node => node.nodeCode === 'A1001' && node.sourceNodeCode === 'A1001')) {
      return { kind: 'changed' };
    }
  }
  const result = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses', 'post', {
    ...options, pathParams: { id: prompt.caseId, nodeCode: prompt.nodeCode },
    header: { 'Idempotency-Key': key },
    body: { targetPersonId: prompt.targetPersonId, expectedCaseVersion: prompt.caseVersion,
      expectedNodeRevision: prompt.nodeRevision, expectedScenePackageVersion: prompt.scenePackageVersion,
      response },
  });
  if (signal.cancelled) return { kind: 'denied' };
  if (result.kind === 'http' && result.status === 409) return { kind: 'changed' };
  if (result.kind === 'http' && result.status < 500) return { kind: 'denied' };
  if (result.kind !== 'data') return { kind: 'uncertain' };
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
  return { kind: 'recorded', ...(document ? { document } : {}), hasNext: !!next && (next.status === 'AVAILABLE' || next.status === 'IN_PROGRESS')
    && reread.data.reachableNodes.some(node => node.nodeCode === next.nodeCode && node.sourceNodeCode === next.sourceNodeCode) };
}
