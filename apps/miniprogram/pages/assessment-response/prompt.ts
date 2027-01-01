import { noticeHash } from '../guardian-consent/notice-hash';
import type { components, operations } from '../../../../packages/generated/openapi';

type NodeDetail = Extract<operations['getDigitalUseSceneNode']['responses'][200]['content']['application/json'], { caseId: string }>;
export type Scene = Extract<operations['getDigitalUseScene']['responses'][200]['content']['application/json'], { sceneCode: 'DIGITAL_USE'; nodes: unknown[] }>;

type PromptBasis = {
  caseId: string; caseVersion: number; targetPersonId: string;
  nodeRevision: number; scenePackageVersion: Scene['scenePackageVersion'];
};
export type PreparationNode = keyof typeof preparationDecisions;
export type ChoicePrompt = PromptBasis & {
  kind: 'choice'; nodeCode: 'A2001' | 'A2002' | '01004' | '01005' | '01006' | 'A1000' | PreparationNode; question: string; options: { value: string; label: string }[];
};
type Interview = NonNullable<NodeDetail['content']['interview']>;
export type InterviewPrompt = PromptBasis & { kind: 'interview'; nodeCode: 'A2003'; interview: Interview };
export type InitialFactsPrompt = PromptBasis & { kind: 'facts'; nodeCode: 'A1001'; recoveryCorrection?: true; correction?: string; selectionRevision?: number };
export type TimelinePrompt = PromptBasis & { kind: 'timeline'; nodeCode: 'A2007' };
export type SummaryPrompt = PromptBasis & { kind: 'summary'; nodeCode: 'A2010'; timelineId: string };
export type AssessmentPrompt = IntakePrompt | ChoicePrompt | InterviewPrompt | InitialFactsPrompt | TimelinePrompt | SummaryPrompt;
export type SummaryDocument = {
  title: string; introduction: string; timing: { label: string; time: string }[];
  nextSteps: { title: string; description: string }[]; reminderNote: string;
};

export function projectChoicePrompt(detail: NodeDetail): ChoicePrompt | undefined {
  const { caseId, caseVersion, targetPersonId, node, scenePackageVersion, content } = detail;
  if ((node.nodeCode !== 'A2002' && node.nodeCode !== 'A2001') || node.sourceNodeCode !== node.nodeCode
    || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === node.nodeCode && active.sourceNodeCode === node.sourceNodeCode
      && active.revision === node.revision && active.status === node.status)
    || content.nodeCode !== node.nodeCode || content.availability !== 'AVAILABLE'
    || content.authorityKind !== 'PRODUCT_FROZEN' || content.provenance?.contentVersion !== content.contentVersion
    || content.provenance.authorityDocument !== 'Docs/V1产品需求.md'
    || content.provenance.sectionHeading !== '原始需求正文镜像 / ' + node.nodeCode
    || content.missing.some(item => node.nodeCode !== 'A2001' || item.contentKind !== 'CLARIFICATION_STATE_UNAVAILABLE')) {
    return undefined;
  }
  const question = content.question;
  if (question?.submissionKind !== 'CHOICE' || question.selection !== 'SINGLE'
    || question.minSelections !== 1 || question.maxSelections !== 1 || !question.text.trim() || !question.options.length
    || question.options.some(option => !option.value.trim() || !option.label.trim())
    || new Set(question.options.map(option => option.value)).size !== question.options.length) return undefined;
  const intent = content.explicitIntentSubmission;
  const options = node.nodeCode === 'A2001'
    ? question.options.filter(option => option.value === 'GENERAL_ADVICE'
      && intent?.when === 'USER_EXPLICITLY_STATES_INTENT' && intent.field === 'choice'
      && intent.acceptedValues.includes('GENERAL_ADVICE'))
    : question.options;
  if (node.nodeCode === 'A2001' && intent?.when === 'USER_EXPLICITLY_STATES_INTENT'
    && intent.field === 'choice' && intent.acceptedValues.includes('CONTINUE_DIGITAL_USE')) {
    options.push({ value: 'CONTINUE_DIGITAL_USE', label: '我还是想继续解决手机使用问题' });
  }
  if (!options.length && !(node.nodeCode === 'A2001' && content.firstAnswerChallenge)) return undefined;
  return {
    kind: 'choice', caseId, caseVersion, targetPersonId, nodeCode: node.nodeCode, nodeRevision: node.revision, scenePackageVersion,
    question: question.text, options,
  };
}


export function projectAssessmentPrompt(detail: NodeDetail): AssessmentPrompt | undefined {
  const nodeCode = detail.node.nodeCode;
  if (nodeCode === '01005' || nodeCode === '01006' || nodeCode === 'A1000') return projectExit(detail, nodeCode);
  if (nodeCode === 'A2007') return projectTimeline(detail);
  if (isPreparationNode(nodeCode)) return projectPreparationChoice(detail, nodeCode);
  if (detail.node.nodeCode === '01004') return projectSupplementalDisclosure(detail);
  if (detail.node.nodeCode === 'A1001') return projectInitialFacts(detail);
  if (detail.node.nodeCode !== 'A2003') return projectChoicePrompt(detail);
  const { caseId, caseVersion, targetPersonId, node, scenePackageVersion, content } = detail;
  const { interview } = content;
  if (node.sourceNodeCode !== 'A2003' || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === node.nodeCode && active.sourceNodeCode === node.sourceNodeCode
      && active.status === node.status && active.revision === node.revision)
    || content.nodeCode !== 'A2003' || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || content.provenance?.contentVersion !== content.contentVersion
    || content.provenance.authorityDocument !== 'Docs/V1产品需求.md'
    || content.provenance.sectionHeading !== '原始需求正文镜像 / A2003'
    || content.missing.length || !interview || interview.fields.length !== 5
    || new Set(interview.fields.map(field => field.key)).size !== 5
    || interview.fields.some(field => !field.label.trim()
      || field.kind !== (field.key === 'expectedDuration' ? 'DURATION_MINUTES_PER_DAY' : 'TEXT'))
    || new Set(interview.unresolvedStates).size !== interview.unresolvedStates.length) return undefined;
  return { kind: 'interview', nodeCode: 'A2003', caseId, caseVersion, targetPersonId, scenePackageVersion,
    nodeRevision: node.revision, interview };
}

const timelineTaskLabels = {
  alliancePrinciplesDays: '了解家庭使用手机联盟的原则',
  allianceCommunicationDays: '与家庭成员沟通',
  allianceGoalListDays: '制订目标清单',
  allianceGoalExecutionDays: '实施目标清单中的任务',
  contractPreparationDays: '准备制订手机使用合约',
  contractConversationDays: '准备与孩子沟通',
  contractToolsDays: '选择合约工具',
  contractDraftDays: '制订手机使用合约',
  contractExecutionDays: '执行手机使用合约',
  contractSupportDays: '应对合约执行中的常见问题',
};

export type TimelineDraft = { date: string; tasks: { key: string; days: string }[] };
export const timelineTaskOptions = Object.entries(timelineTaskLabels).map(([key, label]) => ({ key, label }));

function projectTimeline(detail: NodeDetail): TimelinePrompt | undefined {
  const { caseId, caseVersion, targetPersonId, node, scenePackageVersion, content } = detail;
  if (node.sourceNodeCode !== 'A2007' || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === 'A2007' && active.sourceNodeCode === 'A2007'
      && active.status === node.status && active.revision === node.revision)
    || content.nodeCode !== 'A2007' || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || content.contentVersion !== 'digital-use-node-content-v1' || content.provenance?.contentVersion !== content.contentVersion
    || content.provenance.authorityDocument !== 'Docs/V1产品需求.md' || content.provenance.sectionHeading !== '## 时间线'
    || !content.body?.trim() || content.missing.length) return undefined;
  return { kind: 'timeline', nodeCode: 'A2007', caseId, caseVersion, targetPersonId, scenePackageVersion,
    nodeRevision: node.revision };
}

export function timelineResponse(draft: TimelineDraft): Record<string, unknown> | undefined {
  const timeline: Record<string, string | number> = {};
  if (draft.date) {
    const timestamp = Date.parse(draft.date);
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== draft.date) return undefined;
    timeline.reviewDate = draft.date;
  }
  for (const task of draft.tasks) {
    const input = task.days.trim();
    if (!input) continue;
    const days = Number(input);
    if (!Number.isSafeInteger(days) || days <= 0 || !Object.prototype.hasOwnProperty.call(timelineTaskLabels, task.key)) {
      return undefined;
    }
    timeline[task.key] = days;
  }
  return Object.keys(timeline).length ? { timeline } : undefined;
}

const preparationDecisions = {
  A2004: { heading: '## 原始需求正文镜像', choices: {
    YES: '愿意和孩子商量', NO: '不愿意', ASKED_WHY: '想知道为什么要和孩子商量',
    TRIED_BEFORE_NOT_WORKED: '以前商量过，但没有用', UNKNOWN: '还不确定', DECLINED: '暂不回答',
  } },
  A2005: { heading: '## 原始需求正文镜像', choices: {
    WILLING: '愿意和孩子一起尝试', UNWILLING: '不愿意',
    TRIED_BEFORE_NOT_WORKED: '以前尝试过，但没有用', QUESTIONS: '还有问题想了解',
    UNKNOWN: '还不确定', DECLINED: '暂不回答',
  } },
  A2006: { heading: '## 内在动机', choices: { WILLING: '愿意试试', UNWILLING: '不愿意试' } },
  A2008: { heading: '## 原始需求正文镜像', choices: { AGREE: '愿意继续尝试', DISAGREE: '先返回首页' } },
  A2009: { heading: '## 亲子关系潜在问题', choices: { AGREE: '先看看评估说明', DISAGREE: '先返回首页' } },
} as const;

export function isPreparationStep(nodeCode: string): boolean {
  return nodeCode === 'A2003' || nodeCode === 'A2007' || nodeCode === 'A2010' || isPreparationNode(nodeCode);
}

export function isPreparationNode(nodeCode: string): nodeCode is PreparationNode {
  return Object.prototype.hasOwnProperty.call(preparationDecisions, nodeCode);
}

function projectPreparationChoice(detail: NodeDetail, nodeCode: PreparationNode): ChoicePrompt | undefined {
  const { caseId, caseVersion, targetPersonId, node, scenePackageVersion, content } = detail;
  const { heading, choices } = preparationDecisions[nodeCode];
  if (node.sourceNodeCode !== nodeCode || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === nodeCode && active.sourceNodeCode === nodeCode
      && active.status === node.status && active.revision === node.revision)
    || content.nodeCode !== nodeCode || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || content.contentVersion !== 'digital-use-node-content-v1' || content.provenance?.contentVersion !== content.contentVersion
    || content.provenance.authorityDocument !== 'Docs/V1产品需求.md' || content.provenance.sectionHeading !== heading
    || !content.body?.trim() || content.missing.length) return undefined;
  return {
    kind: 'choice', nodeCode, caseId, caseVersion, targetPersonId, nodeRevision: node.revision, scenePackageVersion,
    question: '', options: Object.entries(choices).map(([value, label]) => ({ value, label })),
  };
}

function projectExit(detail: NodeDetail, nodeCode: '01005' | '01006' | 'A1000'): ChoicePrompt | undefined {
  const { caseId, caseVersion, targetPersonId, scenePackageVersion, node, content } = detail;
  if (node.sourceNodeCode !== nodeCode || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === nodeCode && active.sourceNodeCode === nodeCode
      && active.status === node.status && active.revision === node.revision)
    || content.nodeCode !== nodeCode) return undefined;
  return {
    kind: 'choice', nodeCode, caseId, caseVersion, targetPersonId, scenePackageVersion, nodeRevision: node.revision,
    question: {
      '01005': '先关注孩子的情绪。你可以结束这次评估，返回首页。',
      '01006': '这次先关注如何缓和亲子冲突。你可以结束这次评估，返回首页。',
      'A1000': '',
    }[nodeCode],
    options: [{ value: nodeCode === 'A1000' ? 'RETURN_MAIN' : 'EXIT', label: '结束这个分支，返回首页' }],
  };
}

const supplementalDisclosure = {
  reference: 'digital-use-01004-supplemental-assessment-disclosure',
  version: 'v1',
  hash: '45a4edce1d9b160265ac425facacd1ddbc0a33c7f2b35d76c5257d98301371d7',
};

function projectSupplementalDisclosure(detail: NodeDetail): ChoicePrompt | undefined {
  const { caseId, caseVersion, targetPersonId, scenePackageVersion, node, content } = detail;
  const { body, disclosure, provenance } = content;
  if (node.sourceNodeCode !== '01004' || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === '01004' && active.sourceNodeCode === '01004'
      && active.status === node.status && active.revision === node.revision)
    || content.nodeCode !== '01004' || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || content.missing.length || provenance?.authorityDocument !== 'Docs/V1产品需求.md'
    || provenance.sectionHeading !== '### 01004 Supplemental Assessment Disclosure V1（产品冻结 Authority）'
    || provenance.contentVersion !== supplementalDisclosure.version
    || disclosure?.reference !== supplementalDisclosure.reference || disclosure.version !== supplementalDisclosure.version
    || disclosure.hash !== supplementalDisclosure.hash || !body || noticeHash(body) !== disclosure.hash) return undefined;
  return {
    kind: 'choice', nodeCode: '01004', caseId, caseVersion, targetPersonId, scenePackageVersion,
    nodeRevision: node.revision, question: body, options: [
      { value: 'GRANTED', label: '我同意进行补充测评' },
      { value: 'DECLINED', label: '我不同意进行补充测评' },
    ],
  };
}

export function factsRecoveryMatches(view: Pick<Scene, 'reachableNodes' | 'recovery' | 'activeNodes'>): boolean {
  const reason = 'DIRECT_IMPACT_MISSING_FAMILY';
  const recovery = view.recovery;
  const reachable = view.reachableNodes.filter(item => item.nodeCode === 'A1001');
  if (recovery?.correctionTargetNodeCode !== 'A1001' || recovery.reasonCode !== reason
    || !recovery.missingRequirements.length || view.activeNodes.some(item => item.nodeCode === 'A1001')
    || reachable.length !== 1 || reachable[0]?.sourceNodeCode !== 'A1001' || reachable[0].reasonCode !== reason) return false;
  return recovery.missingRequirements.every(item => {
    if (item.nodeCode !== 'A1001' || item.reasonCode !== reason || item.missingState !== 'UNKNOWN') return false;
    switch (item.evidenceFamily) {
      case 'SLEEP': return item.evidenceCode === 'a1001.impact.sleep';
      case 'STUDY_OR_NECESSARY_AFFAIRS': return item.evidenceCode === 'a1001.impact.study_or_necessary_affairs';
      case 'REAL_WORLD_ACTIVITY_DISPLACEMENT': return item.evidenceCode === 'a1001.impact.real_world_activity_displacement';
      case 'OTHER_APPROVED': return /^a1001[.]impact[.]other_approved[.](0|[1-9][0-9]*)$/.test(item.evidenceCode);
      default: return false;
    }
  });
}

export function projectInitialFacts(detail: NodeDetail, correction?: string): InitialFactsPrompt | undefined {
  const { caseId, caseVersion, targetPersonId, node, scenePackageVersion, content } = detail;
  const canOpen = correction
    ? node.status === 'COMPLETED' && factsRecoveryMatches(detail)
    : (node.status === 'AVAILABLE' || node.status === 'IN_PROGRESS')
      && detail.activeNodes.some(active => active.nodeCode === 'A1001' && active.sourceNodeCode === 'A1001'
        && active.status === node.status && active.revision === node.revision);
  if (node.nodeCode !== 'A1001' || node.sourceNodeCode !== 'A1001' || !canOpen
    || content.nodeCode !== 'A1001' || content.availability !== 'AVAILABLE' || content.authorityKind !== 'PRODUCT_FROZEN'
    || content.contentVersion !== 'digital-use-a1001-product-facts-v1' || content.provenance?.contentVersion !== content.contentVersion
    || content.provenance.authorityDocument !== 'Docs/V1产品需求.md'
    || content.provenance.sectionHeading !== '原始需求正文镜像 / A1001'
    || !content.body?.trim() || content.missing.length) return undefined;
  return { kind: 'facts', nodeCode: 'A1001', caseId, caseVersion, targetPersonId, scenePackageVersion,
    nodeRevision: node.revision, ...(correction ? { recoveryCorrection: true, correction, selectionRevision: detail.targetSelectionRevision } : {}) };
}

// Labels follow the published A1001 product text and wire values follow the public A1001Response schema.
export const a1001Devices = {
  PHONE: '手机', TABLET: '平板', COMPUTER: '电脑', GAME_CONSOLE_OR_DEVICE: '游戏机或游戏设备',
  OTHER_RELATED_DIGITAL_DEVICE: '其他相关数字设备',
};

export const a1001Fields = [
  { key: 'learningResearchHomework', label: '用于学习、查资料或作业的时间', kind: 'DURATION_MINUTES_PER_DAY' },
  { key: 'necessaryContact', label: '用于必要联系的时间', kind: 'DURATION_MINUTES_PER_DAY' },
  { key: 'entertainmentGamingVideoSocialNonLearning', label: '用于娱乐、游戏、视频、社交等非学习活动的时间', kind: 'DURATION_MINUTES_PER_DAY' },
  { key: 'sleep', label: '是否影响睡眠', kind: 'IMPACT' },
  { key: 'studyOrNecessaryAffairs', label: '是否影响学习或必要事务', kind: 'IMPACT' },
  { key: 'realWorldActivityDisplacement', label: '是否影响日常线下活动', kind: 'IMPACT' },
] as const;

export type FactsDraft = { devices: string[]; age: string; fields: InterviewDraft };

export function initialFactsResponse(draft: FactsDraft): Record<string, unknown> | undefined {
  const devices = [...new Set(draft.devices)];
  if (!devices.length || devices.some(device => !Object.prototype.hasOwnProperty.call(a1001Devices, device))) return undefined;
  const age = draft.age.trim();
  const ageYears = Number(age);
  if (age && (!Number.isInteger(ageYears) || ageYears < 0 || ageYears > 150)) return undefined;
  const purposeDurations: Record<string, unknown> = {};
  const functionalImpact: Record<string, unknown> = {};
  for (const [index, field] of a1001Fields.entries()) {
    const entry = draft.fields[index];
    if (!entry) return undefined;
    const result = field.kind === 'IMPACT' && entry.state === 'KNOWN'
      ? entry.value === 'YES' || entry.value === 'NO' ? { state: 'KNOWN', impacted: entry.value === 'YES' } : undefined
      : draftResponse(entry, field.kind === 'DURATION_MINUTES_PER_DAY', Object.keys(answerStateLabels));
    if (!result) return undefined;
    const group = field.kind === 'IMPACT' ? functionalImpact : purposeDurations;
    group[field.key] = result;
  }
  return { devices, ...(age ? { reportedAgeYears: ageYears } : {}), purposeDurations, functionalImpact };
}

export type InterviewDraft = { state: string; value: string; certainty: string }[];
export const answerStateLabels: Record<Interview['unresolvedStates'][number], string> = {
  UNKNOWN: '不清楚', NOT_COLLECTED: '尚未记录', DECLINED: '暂不回答', NOT_APPLICABLE: '不适用',
};

export function interviewResponse(interview: Interview, draft: InterviewDraft): Record<string, unknown> | undefined {
  const response: Record<string, unknown> = {};
  for (const [index, field] of interview.fields.entries()) {
    const entry = draft[index];
    if (!entry) return undefined;
    const result = draftResponse(entry, field.kind === 'DURATION_MINUTES_PER_DAY', interview.unresolvedStates);
    if (!result) return undefined;
    response[field.key] = result;
  }
  return response;
}

function draftResponse(entry: InterviewDraft[number], duration: boolean, unresolvedStates: readonly string[]) {
  if (entry.state !== 'KNOWN') return unresolvedStates.includes(entry.state) ? { state: entry.state } : undefined;
  const value = entry.value.trim();
  if (!duration) return value && value.length <= 2000 ? { state: 'KNOWN', text: value } : undefined;
  const minutesPerDay = Number(value);
  if (!value || !Number.isFinite(minutesPerDay) || minutesPerDay < 0 || minutesPerDay > 1440
    || (entry.certainty !== 'EXACT' && entry.certainty !== 'ESTIMATE')) return undefined;
  return { state: 'KNOWN', minutesPerDay, certainty: entry.certainty };
}

export function projectSummaryPrompt(detail: NodeDetail, scene: Scene): SummaryPrompt | undefined {
  const { caseId, caseVersion, targetPersonId, scenePackageVersion, node } = detail;
  if (node.nodeCode !== 'A2010' || node.sourceNodeCode !== 'A 2010'
    || (node.status !== 'AVAILABLE' && node.status !== 'IN_PROGRESS')
    || !detail.activeNodes.some(active => active.nodeCode === 'A2010' && active.sourceNodeCode === 'A 2010'
      && active.status === node.status && active.revision === node.revision)
    || detail.content.nodeCode !== node.nodeCode) return undefined;
  const timelines = scene.artifacts.filter(artifact => artifact.type === 'TIMELINE' && artifact.sourceNodeCode === 'A2007'
    && artifact.schemaVersion === 'v1' && node.inputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === artifact.id));
  const [timeline] = timelines;
  if (!timeline || timelines.length !== 1 || !asRecord(timeline.data.timeline)) return undefined;
  return { kind: 'summary', nodeCode: 'A2010', caseId, caseVersion, targetPersonId, scenePackageVersion,
    nodeRevision: node.revision, timelineId: timeline.id };
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function readSummaryDocument(
  scene: Scene, node: Scene['nodes'][number], prompt: SummaryPrompt,
): SummaryDocument | undefined {
  const artifact = scene.artifacts.find(item => item.type === 'SOLUTION_SUMMARY' && item.sourceNodeCode === 'A2010'
    && item.schemaVersion === 'v1' && item.data.derivedFromTimelineArtifactId === prompt.timelineId
    && node.outputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === item.id));
  return projectSummaryDocument(artifact?.data.document);
}

function projectSummaryDocument(value: unknown): SummaryDocument | undefined {
  const document = asRecord(value);
  if (!document || typeof document.title !== 'string' || typeof document.introduction !== 'string'
    || typeof document.reminderNote !== 'string' || !Array.isArray(document.timing) || !Array.isArray(document.nextSteps)) return undefined;
  const timing = document.timing.flatMap((value: unknown) => {
    const item = asRecord(value);
    return typeof item?.label === 'string' && typeof item.time === 'string' ? [{ label: item.label, time: item.time }] : [];
  });
  const nextSteps = document.nextSteps.flatMap((value: unknown) => {
    const item = asRecord(value);
    return typeof item?.title === 'string' && typeof item.description === 'string'
      ? [{ title: item.title, description: item.description }] : [];
  });
  if (!timing.length || timing.length !== document.timing.length || nextSteps.length !== document.nextSteps.length) return undefined;
  return { title: document.title, introduction: document.introduction, timing, nextSteps, reminderNote: document.reminderNote };
}

export function readStoredSummaryDocument(scene: Scene): SummaryDocument | undefined {
  const nodes = scene.nodes.filter(node => node.nodeCode === 'A2010');
  const [node] = nodes;
  if (nodes.length !== 1 || node?.sourceNodeCode !== 'A 2010' || node.status !== 'COMPLETED') return undefined;
  const timelineId = uniqueArtifactId(node.inputRefs);
  const summaryId = uniqueArtifactId(node.outputRefs);
  if (!timelineId || !summaryId || timelineId === summaryId) return undefined;
  const timelines = scene.artifacts.filter(item => item.id === timelineId);
  const summaries = scene.artifacts.filter(item => item.id === summaryId);
  const [timeline] = timelines;
  const [summary] = summaries;
  if (timelines.length !== 1 || timeline?.type !== 'TIMELINE' || timeline.sourceNodeCode !== 'A2007'
    || timeline.schemaVersion !== 'v1' || !asRecord(timeline.data.timeline)
    || summaries.length !== 1 || summary?.type !== 'SOLUTION_SUMMARY' || summary.sourceNodeCode !== 'A2010'
    || summary.schemaVersion !== 'v1' || uniqueArtifactId(summary.sourceRefs) !== timelineId
    || summary.data.derivedFromTimelineArtifactId !== timelineId) return undefined;
  return projectSummaryDocument(summary.data.document);
}

function uniqueArtifactId(refs: Scene['nodes'][number]['inputRefs']): string | undefined {
  const artifacts = refs.filter(ref => ref.type === 'SCENE_ARTIFACT');
  return artifacts.length === 1 ? artifacts[0]?.id : undefined;
}

// Canonical SHA-256 of the two ordered V1 questions, as checked by #442.
// Never fall back to a local copy when a publication is unavailable.
const intakeHashes = {
  '01002': 'ab1f3c5922ecb9bc25bc9a0fab05b3365b113f92a4b0bd496092edb15c5f68b1',
  '01003': '6325d3aec83e07504256ba9143e2005d7b111f09581b332d331e8d7ffe3d2bf2',
};
export type IntakePrompt = PromptBasis & {
  kind: 'intake'; nodeCode: keyof typeof intakeHashes; question: NonNullable<NodeDetail['content']['question']>;
  selectionRevision: number; contentVersion: string; publication: string; correction: string | undefined;
  viewer: string; previousRelationship?: true;
};
export type IntakeDraft = { answers: string[] };
type IntakeAnswer = components['schemas']['Assessment01002Answer'] | components['schemas']['Assessment01003Answer'];

export function intakeResponse(prompt: IntakePrompt, answers: string[]): IntakeAnswer | undefined {
  const [first] = answers;
  if (!first || new Set(answers).size !== answers.length || answers.length > prompt.question.maxSelections) return;
  if (first === 'UNKNOWN' || first === 'NOT_COLLECTED' || first === 'DECLINED' || first === 'NOT_APPLICABLE') {
    return answers.length === 1 ? { state: first } : undefined;
  }
  if (!answers.every((answer): answer is 'A'|'B'|'C'|'D'|'E'|'F' => /^[A-F]$/.test(answer))) return;
  return prompt.nodeCode === '01002' ? { state: 'KNOWN', selections: answers }
    : { state: 'KNOWN', selection: answers[0]! };
}

export function intakeRecoveryMatches(recovery: Scene['recovery']): boolean {
  if (!recovery || recovery.missingRequirements.length !== 1) return false;
  const code = recovery.correctionTargetNodeCode;
  const item = recovery.missingRequirements[0];
  return !!item && code !== 'A1001' && recovery.reasonCode === code + '_MISSING_FAMILY'
    && item.nodeCode === code && item.reasonCode === recovery.reasonCode
    && (code === '01002' ? item.evidenceFamily === 'EMOTION' && item.evidenceCode === '01002.emotion'
      : item.evidenceFamily === 'FAMILY_RELATIONSHIP' && item.evidenceCode === '01003.family_relationship');
}

export function projectIntake(detail: NodeDetail, viewer: string, correction?: string, previousRelationship = false): IntakePrompt | undefined {
  const { node, content, recovery } = detail;
  const { nodeCode } = node;
  const { question, intakePublicationRef } = content;
  if ((nodeCode !== '01002' && nodeCode !== '01003') || node.sourceNodeCode !== nodeCode
    || content.nodeCode !== nodeCode || !question || content.availability !== 'AVAILABLE'
    || content.authorityKind !== 'PROFESSIONAL_PUBLISHED' || content.missing.length || !content.contentVersion.trim()
    || !intakePublicationRef || !/^[A-Za-z0-9_-]{40,4096}$/.test(intakePublicationRef)) return;
  const held = node.branchReasonCodes.includes('INTEGRATED_TRIAGE_INSUFFICIENT');
  if (previousRelationship) {
    const reachable = detail.reachableNodes.filter(item => item.nodeCode === '01003');
    if (correction || nodeCode !== '01003' || !['COMPLETED','BLOCKED'].includes(node.status)
      || !node.outputRefs.some(item => item.type === 'ASSERTION') || reachable.length !== 1
      || reachable[0]?.sourceNodeCode !== '01003' || detail.activeNodes.some(item => item.nodeCode === '01003')) return;
  } else if (correction) {
    if (!intakeRecoveryMatches(recovery) || recovery?.correctionTargetNodeCode !== nodeCode
      || !(node.status === 'COMPLETED' || node.status === 'BLOCKED' || node.status === 'IN_PROGRESS' && held)) return;
  } else if (recovery || held || !detail.activeNodes.some(active => active.nodeCode === nodeCode
    && active.sourceNodeCode === nodeCode && active.status === node.status && active.revision === node.revision)) return;
  const { maxSelections, minSelections, options, selection, submissionKind, text } = question;
  const canonical = JSON.stringify({ maxSelections, minSelections, options: options.map(({ label, value }) => ({ label, value })),
    selection, submissionKind, text });
  if (noticeHash(canonical) !== intakeHashes[nodeCode]) return;
  return { kind: 'intake', nodeCode, question, viewer, correction, ...(previousRelationship ? { previousRelationship: true } : {}), publication: intakePublicationRef,
    caseId: detail.caseId, caseVersion: detail.caseVersion, targetPersonId: detail.targetPersonId,
    scenePackageVersion: detail.scenePackageVersion, nodeRevision: node.revision,
    selectionRevision: detail.targetSelectionRevision, contentVersion: content.contentVersion };
}
