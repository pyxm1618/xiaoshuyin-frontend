import type { components, operations } from '../../../../packages/generated/openapi';
import { createJourney,currentReadIssue,isUnverifiedCurrentRead } from '../family-entry/journey';
import type { CaseLocator, PresentedUnderstanding, CurrentReadIssue } from '../family-entry/journey';
import type { Transport, TransportSignal } from '../../transport/index';
import type { UnderstandingGoalContext } from './goal';
import { goalMutationDisposition } from './goal';

type Formulation = components['schemas']['ProblemFormulation'];
type ResponseBasis = { id: string; version: number; caseVersion: number };
type AiFragments = Partial<Record<Fragment, 'LABEL_REQUIRED' | 'AI_GENERATED'>>;
type Fragment = 'primary' | `factor.${number}` | `alternative.${number}`;
export type FormulationContext = UnderstandingGoalContext & {
  sourceDisclosure?: { caseId: string; caseVersion: number; formulationId: string; formulationVersion: number;
    aiFragments: Readonly<AiFragments> } };

type Disclosure = NonNullable<FormulationContext['sourceDisclosure']>;
const pendingCorrectionSource = new WeakMap<FormulationContext, ResponseBasis & { caseId: string }>();
const pendingCorrectionNotice = '暂时无法核实更正是否已记录。';
const settledCorrectionSource = new WeakMap<FormulationContext, Disclosure>();

function fragments(context: FormulationContext, formulation: Formulation, caseVersion: number): Readonly<AiFragments> {
  const matching = (source: Disclosure | undefined) => source?.caseId === formulation.caseId && source.caseVersion === caseVersion
    && source.formulationId === formulation.id && source.formulationVersion === formulation.version ? source.aiFragments : {};
  return { ...matching(settledCorrectionSource.get(context)), ...matching(context.sourceDisclosure) };
}

function sameEvidenceText(left: Formulation['primaryProblem'], right: Formulation['primaryProblem'] | undefined): boolean {
  return !!right && left.text === right.text && left.evidenceRefs.length === right.evidenceRefs.length
    && left.evidenceRefs.every((ref, index) => ref.type === right.evidenceRefs[index]?.type && ref.id === right.evidenceRefs[index]?.id);
}

function carryUnchanged(
  context: FormulationContext, before: Formulation, version: number, saved: Formulation,
  verified: Formulation, newCaseVersion: number, changedIndex: number,
): void {
  const old = fragments(context, before, version);
  const aiFragments: AiFragments = {};
  if (old.primary && sameEvidenceText(before.primaryProblem, saved.primaryProblem)
    && sameEvidenceText(before.primaryProblem, verified.primaryProblem)) aiFragments.primary = old.primary;
  before.keyFactors.forEach((factor, index) => {
    const key = `factor.${index}` as const;
    if (old[key] && sameEvidenceText(factor, saved.keyFactors[index]) && sameEvidenceText(factor, verified.keyFactors[index])) {
      aiFragments[key] = old[key];
    }
  });
  before.alternativeExplanations.forEach((item, index) => {
    const key = `alternative.${index}` as const;
    if (index !== changedIndex && old[key] && item.text === saved.alternativeExplanations[index]?.text
      && item.text === verified.alternativeExplanations[index]?.text) aiFragments[key] = old[key];
  });
  if (Object.keys(aiFragments).length) settledCorrectionSource.set(context, {
    caseId: verified.caseId, caseVersion: newCaseVersion, formulationId: verified.id, formulationVersion: verified.version, aiFragments,
  });
}

const correctionLabels = {
  primaryProblem: '主要问题', keyFactors: '关键因素',
  alternativeExplanations: '可能的解释', sceneFit: '适用情况',
  reassessmentConditions: '何时重新评估', exitConditions: '何时结束',
} as const;
type CorrectionField = keyof typeof correctionLabels;
type CorrectionItem = { field: CorrectionField; index: number; text: string };
type CorrectionBasis = ResponseBasis & { items: CorrectionItem[] };

function correctionItems(formulation: Formulation): CorrectionItem[] {
  return [
    ...(['alternativeExplanations', 'reassessmentConditions', 'exitConditions'] as const).flatMap(field =>
      formulation[field].map(({ text }, index) => ({ field, index, text }))),
    ...(formulation.sceneFit.trim() ? [{ field: 'sceneFit' as const, index: 0, text: formulation.sceneFit }] : []),
    {field:'primaryProblem',index:0,text:formulation.primaryProblem.text},
    ...formulation.keyFactors.map((factor,index)=>({field:'keyFactors' as const,index,text:factor.text})),
  ];
}
type Field = { key: number; label: string; text: string; aiGenerated?: boolean };
type ReviewItem = { label:string; text:string; recordedAt:string };
export type RecheckMaterial = { mode:string; items:ReviewItem[]; limited:boolean };
export type FormulationView = { kind: 'unavailable' } | { kind:'recheck-readonly'; recheckMaterial:RecheckMaterial } | {
  kind:'recheck'; version:number; primary:string; alternatives:string[]; material:RecheckMaterial; actionLabel:string;
} | {
  kind: 'present'; recheckMaterial?:RecheckMaterial; version: number; status: string; needsReview: boolean;
  primaryProblem: string; primaryAiGenerated: boolean; evidenceTypes: string; fields: Field[]; canDispute: boolean; canConfirm: boolean; canAddFactor:boolean; correctableItems: { position: number; label: string; text: string }[];
};
type Snapshot = { view: FormulationView; notice?: string; basis?: ResponseBasis; correction?: CorrectionBasis };
type Readback = Snapshot & { notice: string; goalsReady?: true };
type Decision = 'confirm' | 'dispute';
const responseActions = {
  confirm: { path: '/api/v1/cases/{id}/problem-formulations/{version}/confirm',
    response: 'CONFIRM', status: 'CONFIRMED' },
  dispute: { path: '/api/v1/cases/{id}/problem-formulations/{version}/dispute',
    response: 'DISPUTE', status: 'DISPUTED' },
} as const;

const unavailable = { kind: 'unavailable' } as const;
const hidden = { view: unavailable };
const labels = { PRESENTED: '待家长查看', CONFIRMED: '已确认', DISPUTED: '已提出异议' };
const unknownLabels: Record<Formulation['unknowns'][number]['state'], string> = {
  UNKNOWN: '情况不明',
  NOT_COLLECTED: '尚未收集',
  DECLINED: '此前未提供',
  NOT_APPLICABLE: '不适用',
};
const fieldLabels: Readonly<Record<string,string>> = {
  DIGITAL_USE:'孩子的数字使用','01002.emotion':'孩子的情绪','01003.family_relationship':'亲子关系',
  'a1001.devices':'使用的设备','a1001.reported_age_years':'所报告的年龄',
  'a2003.expected_duration':'期望的使用时长','a2003.reason':'提出这个期望的原因','a2003.prior_methods':'先前试过的做法',
  'a2003.observed_effect':'已经观察到的效果','a2003.difficulties':'遇到的困难',
  'a1001.impact.sleep':'睡眠受到的影响','a1001.impact.study_or_necessary_affairs':'学习或必要事务受到的影响',
  'a1001.impact.real_world_activity_displacement':'现实活动受到的影响',
  'a1001.duration.learning_research_homework':'学习使用时长','a1001.duration.necessary_contact':'必要联系时长',
  'a1001.duration.entertainment_gaming_video_social_non_learning':'娱乐使用时长',
  'a1001.duration.total_auxiliary':'总使用时长','a1001.duration.historical_band_auxiliary':'之前的使用时长',
};
function familyTopic(text:string):string { return Object.prototype.hasOwnProperty.call(fieldLabels,text)?fieldLabels[text]!:(/^(?:a[0-9]{4}|[0-9]{5})\.[a-z0-9_.]+$/.test(text)?'一项待核对的材料':text); }
function familyText(text:string):string { return Object.prototype.hasOwnProperty.call(fieldLabels,text) ? fieldLabels[text]! : text; }
const evidenceLabels = { DIALOGUE_MESSAGE: '对话记录', ASSERTION: '陈述记录', OBSERVATION: '观察记录' };

async function readExact(
  transport: Transport, context: FormulationContext, locator: CaseLocator, signal: TransportSignal,
  presented?: PresentedUnderstanding, requireSameVersion = false, classifyFailure = false,
): Promise<{ snapshot: Snapshot; formulation?: Formulation; caseVersion?: number; mayReview?: boolean; inGoals?: boolean; readIssue?:CurrentReadIssue }> {
  if (signal.cancelled) return { snapshot: hidden };
  let readIssue:CurrentReadIssue|undefined;
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal, context.readOnly !== true,
    classifyFailure?issue=>{readIssue=issue;}:undefined);
  if(classifyFailure&&current.kind==='unknown')return {snapshot:hidden,readIssue:readIssue??'uncertain'};
  if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version < locator.version
    || (requireSameVersion && current.version !== locator.version)
    || current.status === 'SAFETY_HOLD' || signal.cancelled) return { snapshot: hidden };
  if (presented && (current.version !== locator.version || current.status !== 'OPEN'
    || current.phase !== 'PROBLEM_FORMULATION')) return { snapshot: hidden };
  const response = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: current.caseId }, signal,...(classifyFailure?{classifyReadFailure:true as const}:{}),
  });
  if (response.kind !== 'data')return {snapshot:hidden,...(classifyFailure?{readIssue:currentReadIssue(response)}:{})};
  if (response.data.caseVersion !== current.version || signal.cancelled) return { snapshot: hidden };
  const formulation = response.data.current;
  if (!formulation || formulation.caseId !== current.caseId
    || formulation.status === 'DRAFT' || formulation.status === 'SUPERSEDED') return { snapshot: hidden };

  if (presented && (formulation.id !== presented.id || formulation.version !== presented.version
    || formulation.status !== 'PRESENTED' || formulation.reviewState !== 'CURRENT')) return { snapshot: hidden };
  const mayReview = context.readOnly !== true && current.status === 'OPEN' && current.phase === 'PROBLEM_FORMULATION'
    && formulation.reviewState === 'CURRENT';
  return { formulation, caseVersion: current.version, mayReview, inGoals: current.status === 'OPEN'
    && current.phase === 'GOALS', snapshot: projectFormulation(context, formulation, current.version, mayReview) };
}

function projectFormulation(context: FormulationContext, formulation: Formulation, caseVersion: number, mayReview: boolean): Snapshot {
  if (formulation.status === 'DRAFT' || formulation.status === 'SUPERSEDED') return hidden;
  const provenance = fragments(context, formulation, caseVersion);
  const pending = pendingCorrectionSource.get(context);
  if (pending?.caseId === formulation.caseId
    && (pending.id !== formulation.id || pending.version !== formulation.version || pending.caseVersion !== caseVersion)) {
    return { ...hidden, notice: pendingCorrectionNotice };
  }
  const primaryReadable = !!formulation.primaryProblem.text.trim() && provenance.primary !== 'LABEL_REQUIRED';
  const visibleFactors = formulation.keyFactors.flatMap((factor, index) => provenance[`factor.${index}`] === 'LABEL_REQUIRED' ? []
    : [{ label: '关键因素', text: factor.text, aiGenerated: provenance[`factor.${index}`] === 'AI_GENERATED' }]);
  const corrections = formulation.alternativeExplanations.flatMap((item, index) => item.text.trim()
    && provenance[`alternative.${index}`] !== 'LABEL_REQUIRED' ? [{ index, text: item.text }] : []);
  const fields = [
    ...visibleFactors,
    { label: '适用情况', text: familyText(formulation.sceneFit) },
    ...formulation.unknowns.map(item => ({ label: '资料状态', text: familyTopic(item.topic) + '：' + unknownLabels[item.state] })),
    ...formulation.conflicts.flatMap(item => item && typeof item === 'object'
      && 'topic' in item && typeof item.topic === 'string'
      ? [{ label: '资料不一致', text: familyTopic(item.topic) }] : []),
    ...corrections.map(item => ({ label: '其他可能的解释', text: item.text,
      aiGenerated: provenance[`alternative.${item.index}`] === 'AI_GENERATED' })),
    ...formulation.reassessmentConditions.map(item => ({ label: '何时重新评估', text: item.text })),
    ...formulation.exitConditions.map(item => ({ label: '何时结束', text: item.text })),
  ].filter(field => field.text.trim()).map((field, key) => ({ ...field, key }));
  const evidenceRefs = [...formulation.evidenceRefs, ...formulation.primaryProblem.evidenceRefs,
    ...formulation.keyFactors.flatMap(factor => factor.evidenceRefs)];
  const coreReadable = primaryReadable && visibleFactors.length === formulation.keyFactors.length
    && visibleFactors.every(factor => factor.text.trim());
  const mayRespond = mayReview && formulation.status === 'PRESENTED';
  const correctableItems = mayReview
    && (formulation.status === 'PRESENTED' || formulation.status === 'DISPUTED')
    ? correctionItems(formulation).filter(item => {
      if(item.field === 'primaryProblem') return primaryReadable;
      if(item.field === 'keyFactors') return provenance[`factor.${item.index}`] !== 'LABEL_REQUIRED' && !!item.text.trim();
      return item.field !== 'alternativeExplanations' || provenance[`alternative.${item.index}`] !== 'LABEL_REQUIRED';
    }) : [];
  const responseBasis = { id: formulation.id, version: formulation.version, caseVersion };
  const canDispute = mayRespond;
  const canConfirm = mayRespond && coreReadable;
  return {
    view: {
      kind: 'present', version: formulation.version, status: labels[formulation.status],
      needsReview: formulation.reviewState === 'NEEDS_REVIEW', primaryProblem: primaryReadable ? formulation.primaryProblem.text : '',
      primaryAiGenerated: provenance.primary === 'AI_GENERATED',
      evidenceTypes: [...new Set(evidenceRefs.map(ref => evidenceLabels[ref.type]))].join('、'),
      fields, canDispute, canConfirm, canAddFactor:mayReview && coreReadable && (formulation.status==='PRESENTED'||formulation.status==='DISPUTED'),
      correctableItems: correctableItems.map(({ field, text }, position) => ({ position, label: correctionLabels[field], text:field === 'sceneFit' ? familyText(text) : text })),
    },
    ...(canDispute || canConfirm ? { basis: responseBasis } : {}),
    ...(correctableItems.length ? { correction: { ...responseBasis, items: correctableItems } } : {}),
  };
}

export async function readPanelFormulation(
  transport: Transport, context: FormulationContext, locator: CaseLocator, signal: TransportSignal,
  presented: PresentedUnderstanding | undefined, retry: boolean,
): Promise<{ snapshot: Snapshot; temporary: boolean }> {
  // Journey also uses unknown for ambiguous identity. Observe only this round's actual result.
  let temporary = false;
  const request = new Proxy(transport.request, {
    async apply(target, _receiver, args: Parameters<Transport['request']>) {
      const result = await target.apply(transport, args);
      temporary = result.kind === 'network' || result.kind === 'timeout'
        || (result.kind === 'http' && result.status >= 500 && result.status < 600);
      return result;
    },
  });
  const { snapshot } = await readExact({ request }, context, locator, signal, presented, retry);
  return { snapshot, temporary: temporary && !signal.cancelled };
}

export async function readProblemFormulation(
  transport: Transport, context: FormulationContext, locator: CaseLocator, signal: TransportSignal,
  presented?: PresentedUnderstanding,
): Promise<Snapshot> {
  return (await readExact(transport, context, locator, signal, presented)).snapshot;
}

function ownResponse(
  action: typeof responseActions[Decision],
  row: Formulation | null | undefined,
  displayed: ResponseBasis,
  personId: string,
  note: string,
) {
  const response = row?.userResponse;
  return row?.id === displayed.id && row.version === displayed.version && row.status === action.status
    && response?.kind === action.response && response.actorPersonId === personId && (response.note ?? '') === note
    && (action.response !== 'CONFIRM' || (row.confirmedBy === personId && row.confirmedAt === response.respondedAt))
    ? response : undefined;
}

export async function respondToDisplayedFormulation(
  decision: Decision, transport: Transport, context: FormulationContext, locator: CaseLocator,
  displayed: ResponseBasis, note: string, key: string, signal: TransportSignal,
): Promise<Readback> {
  const action = responseActions[decision];
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const latest = await readProblemFormulation(transport, context, locator, signal);
  const basis = latest.basis;
  if (latest.view.kind !== 'present' || (decision === 'confirm' ? !latest.view.canConfirm : !latest.view.canDispute)
    || !basis || displayed.id !== basis.id || displayed.version !== basis.version || displayed.caseVersion !== basis.caseVersion) {
    return { ...latest, notice: '问题理解已变化，请核对当前版本。' };
  }
  const trimmedNote = note.trim();
  const result = await transport.request(action.path, 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, version: basis.version },
    header: { 'If-Match': `"case-v${basis.caseVersion}"`, 'Idempotency-Key': key },
    body: trimmedNote ? { note: trimmedNote } : {},
  });
  if (signal.cancelled) return { ...hidden, notice: '' };
  if (result.kind === 'http' && (result.status === 401 || result.status === 404)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const reread = await readExact(transport, context, {
    caseId: locator.caseId, version: result.kind === 'data' ? result.data.caseVersion : basis.caseVersion,
  }, signal);
  const written = result.kind === 'data' && result.data.caseVersion === basis.caseVersion + 1
    && result.data.current?.caseId === locator.caseId
    ? ownResponse(action, result.data.current, basis, context.personId, trimmedNote) : undefined;
  const verified = ownResponse(action, reread.formulation, basis, context.personId, trimmedNote);
  if (written && result.kind === 'data' && reread.caseVersion === result.data.caseVersion
    && verified?.respondedAt === written.respondedAt) {
    if (decision === 'dispute') return { ...reread.snapshot, notice: `已记录你对第 ${basis.version} 版提出的异议。` };
    if (reread.inGoals) return {
      ...reread.snapshot, notice: `已确认第 ${basis.version} 版理解，当前已进入目标阶段。`, goalsReady: true,
    };
  }
  const notice = result.kind === 'http' && result.status === 409 ? '问题理解已变化，请核对当前版本。'
    : decision === 'confirm' ? '暂时无法核实确认及目标阶段是否已更新。' : '暂时无法核实异议是否已记录。';
  return { ...reread.snapshot, notice };
}

export function disputeDisplayedFormulation(
  transport: Transport, context: FormulationContext, locator: CaseLocator, displayed: ResponseBasis,
  note: string, key: string, signal: TransportSignal,
): Promise<Readback> {
  return respondToDisplayedFormulation('dispute', transport, context, locator, displayed, note, key, signal);
}

export async function correctDisplayedField(
  transport: Transport, context: FormulationContext, locator: CaseLocator, displayed: CorrectionBasis,
  selected: number, replacement: string, key: string, signal: TransportSignal, sameSourcesConfirmed = false,
): Promise<Readback> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const originalRead = await readExact(transport, context, locator, signal);
  const before = originalRead.snapshot;
  const originalFormulation = originalRead.formulation;
  const current = before.correction;
  if (!originalFormulation || !current || current.id !== displayed.id || current.version !== displayed.version
    || current.caseVersion !== displayed.caseVersion || !sameCorrectionItems(current.items, displayed.items)) {
    return { ...before, notice: '问题理解已变化，请核对当前版本。' };
  }
  const text = replacement.trim();
  const original = current.items[selected];
  if (!Number.isInteger(selected) || !original || !text || original.text.trim() === text) {
    return { ...before, notice: '请填写与原文字不同的内容。' };
  }
  const keyed = original.field === 'primaryProblem' || original.field === 'keyFactors';
  if (keyed && !sameSourcesConfirmed) return { ...before, notice: '请先核对：只是更正表述，原材料仍适用。如材料本身不符，可以提出异议。' };
  if (original.field === 'sceneFit' && familyText(original.text) === text) return { ...before, notice: '请填写与原文字不同的内容。' };
  const corrected = correctionItems(originalFormulation).map(item =>
    item.field === original.field && item.index === original.index ? { ...item, text } : item);
  let changes: components['schemas']['ProblemFormulationContentChanges'];
  if (original.field === 'primaryProblem') changes = {primaryProblem:{...originalFormulation.primaryProblem,text}};
  else if (original.field === 'keyFactors') changes = {keyFactors:originalFormulation.keyFactors.map((v,i)=>i===original.index?{...v,text}:v)};
  else if (original.field === 'sceneFit') changes = {sceneFit:text};
  else changes = { [original.field]: corrected.filter(item => item.field === original.field).map(({ text }) => ({ text })) };
  const sameCoreSources = (row:Formulation) => sameEvidenceText(
    changes.primaryProblem ?? originalFormulation.primaryProblem, row.primaryProblem
  ) && row.keyFactors.length === originalFormulation.keyFactors.length &&
    (changes.keyFactors ?? originalFormulation.keyFactors).every((v,i)=>sameEvidenceText(v,row.keyFactors[i]));
  const updated = await transport.request('/api/v1/cases/{id}/problem-formulations/{version}/corrections', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, version: current.version },
    header: { 'If-Match': `"case-v${current.caseVersion}"`, 'Idempotency-Key': key },
    body: { changes },
  });
  if (signal.cancelled) return { ...hidden, notice: '' };
  if (updated.kind === 'http' && (updated.status === 401 || updated.status === 404)) {
    return { ...hidden, notice: '暂时无法查看或提交这版理解。' };
  }
  const reread = await readExact(transport, context, {
    caseId: locator.caseId, version: updated.kind === 'data' ? updated.data.caseVersion : current.caseVersion,
  }, signal);
  const saved = updated.kind === 'data' && updated.status === 201 && updated.data.caseVersion === current.caseVersion + 1
    ? updated.data.current : null;
  const verified = reread.formulation;
  if (signal.cancelled) return { ...hidden, notice: '' };
  if (saved && updated.kind === 'data' && reread.caseVersion === updated.data.caseVersion && verified?.id === saved.id && saved.id !== current.id &&
    [saved, verified].every(row => row.caseId === locator.caseId && row.version === current.version + 1
      && row.supersedesVersion === current.version && row.status === 'PRESENTED'
      && row.userResponse?.kind === 'CORRECTION' && row.userResponse.actorPersonId === context.personId
      && row.userResponse.respondedAt === saved.userResponse?.respondedAt
      && (!keyed || sameCoreSources(row)) && sameCorrectionItems(
        correctionItems(row).filter(item=>keyed||item.field!=='keyFactors'&&item.field!=='primaryProblem'),
        corrected.filter(item=>keyed||item.field!=='keyFactors'&&item.field!=='primaryProblem')))) {
    pendingCorrectionSource.delete(context);
    carryUnchanged(context, originalFormulation, current.caseVersion, saved, verified, updated.data.caseVersion,
      original.field === 'alternativeExplanations' ? original.index : -1);
    return {
      ...projectFormulation(context, verified, updated.data.caseVersion, reread.mayReview === true),
      notice: `已记录你对第 ${current.version} 版的更正。请核对第 ${saved.version} 版理解。`,
    };
  }
  if (Object.keys(fragments(context, originalFormulation, current.caseVersion)).length) {
    pendingCorrectionSource.set(context, { caseId: locator.caseId, id: current.id,
      version: current.version, caseVersion: current.caseVersion });
    if (verified && reread.caseVersion !== undefined) {
      const snapshot = projectFormulation(context, verified, reread.caseVersion, reread.mayReview === true);
      if (snapshot.notice) return { ...snapshot, notice: snapshot.notice };
    }
  }
  const notice = updated.kind === 'http' && updated.status === 409 ? '问题理解已变化，请核对当前版本。'
    : '暂时无法核实更正是否已记录。';
  return { ...reread.snapshot, notice };
}

function sameCorrectionItems(left: CorrectionItem[], right: CorrectionItem[]): boolean {
  return left.length === right.length && left.every((item, index) =>
    item.field === right[index]?.field && item.index === right[index]?.index && item.text === right[index]?.text);
}

// A message receipt is scoped to this live authorised Case/F. The command,
 // actual receipt and adoption are different states. A read cannot establish
 // that a previously dispatched command was never sent, or mint a receipt.
type OwnFactorReceipt={caseId:string; personId:string; accountId:string; familyId:string;
  basis:ResponseBasis; text:string; id:string; recordedAt:string};
type OwnFactorCommand=Readonly<{basis:ResponseBasis;text:string;key:string}>;
export type OwnFactorRecording=Readonly<{kind:'draft'|'unknown';command:OwnFactorCommand}
  |{kind:'recorded';command:OwnFactorCommand;receipt:OwnFactorReceipt}>;
type FactorRecordRead=Readback & {receipt?:OwnFactorReceipt;recording?:OwnFactorRecording;temporary?:true};
type FactorChanges=components['schemas']['ProblemFormulationContentChanges'];
export type OwnFactorAdoption=Readonly<{receipt:OwnFactorReceipt;key:string;changes:FactorChanges}>;
type FactorAdoptionRead=Readback & {temporary?:true;retainReceipt?:true;adoption?:OwnFactorAdoption};
const factorReceipts=new WeakMap<OwnFactorReceipt,{context:FormulationContext;signal:TransportSignal;bearerToken:string}>();
function sameBasis(a:ResponseBasis|undefined,b:ResponseBasis):boolean {
  return !!a && a.caseVersion===b.caseVersion && a.id===b.id && a.version===b.version;
}
function ownFactorReceiptMatches(receipt:OwnFactorReceipt,context:FormulationContext,locator:CaseLocator,signal:TransportSignal):boolean{
  const owner=factorReceipts.get(receipt);
  return owner?.context===context&&owner.signal===signal&&owner.bearerToken===context.bearerToken&&!signal.cancelled&&receipt.caseId===locator.caseId&&receipt.personId===context.personId
    &&receipt.familyId===context.familyId&&receipt.accountId===context.accountId;
}
const factorBasis=(r:Awaited<ReturnType<typeof readExact>>,basis:ResponseBasis)=>
  r.snapshot.view.kind==='present'&&r.snapshot.view.canAddFactor&&sameBasis(r.snapshot.correction,basis);
function factorReadNotice(state:OwnFactorRecording,unverified:boolean):string{
  if(state.kind==='recorded')return unverified?'陈述已记录，暂时无法核实当前理解。请重新读取，不要重复记录。':'陈述已记录，还没有改动这版理解。';
  if(state.kind==='unknown')return unverified?'暂时无法核实当前理解，原提交仍待核实，本次没有再次发送。':'未核实是否已记录。可以用同一次请求再核对，不要重复填写。';
  return unverified?'暂时无法核实当前理解，本次没有发送陈述。请重新读取后继续填写。':'本次尚未记录，请核对后由你选择提交。';
}
function factorStopped(state:OwnFactorRecording):string{
  return state.kind==='recorded'?'陈述已记录；当前理解或可用范围已变化，未加入因素。'
    :state.kind==='unknown'?'当前理解或可用范围已变化；不再重试原提交，其结果尚未核实。'
    :'当前版本或查看资格已变化，未提交陈述。';
}
function factorRecordRead(r:Awaited<ReturnType<typeof readExact>>,state:OwnFactorRecording,signal:TransportSignal,afterDispatch=false):FactorRecordRead{
  if(signal.cancelled)return {...hidden,notice:''};
  if(isUnverifiedCurrentRead(r.readIssue))return {...hidden,recording:state,temporary:true,notice:afterDispatch&&state.kind==='unknown'?'这次已发送，暂时无法核实是否已记录。请重新读取。':factorReadNotice(state,true)};
  if(!factorBasis(r,state.command.basis)){if(state.kind==='recorded')factorReceipts.delete(state.receipt);return {...r.snapshot,notice:factorStopped(state)};}
  return {...r.snapshot,recording:state,...(state.kind==='recorded'?{receipt:state.receipt}:{}),notice:factorReadNotice(state,false)};
}
export async function recoverOwnFactorSource(transport:Transport,context:FormulationContext,locator:CaseLocator,state:OwnFactorRecording,
  signal:TransportSignal):Promise<FactorRecordRead>{
  if(signal.cancelled||context.readOnly||state.kind==='recorded'&&!ownFactorReceiptMatches(state.receipt,context,locator,signal))return {...hidden,notice:''};
  // Read recovery never creates a message or automatically adopts a receipt.
  return factorRecordRead(await readExact(transport,context,locator,signal,undefined,false,true),state,signal);
}
export async function recordOwnFactorSource(transport:Transport,context:FormulationContext,locator:CaseLocator,
  displayed:ResponseBasis,raw:string,key:string,signal:TransportSignal,prior?:OwnFactorRecording):Promise<FactorRecordRead> {
  const text=raw.trim();
  if(signal.cancelled||context.readOnly||!text||text.length>2000||!/^[a-f0-9]{32}$/.test(key))return {...hidden,notice:'此时不能记录这条陈述。'};
  if(prior&&(!sameBasis(prior.command.basis,displayed)||prior.command.key!==key||prior.command.text!==text))
    return {...hidden,notice:'原陈述不能改用不同内容重试。'};
  if(prior?.kind==='recorded')return recoverOwnFactorSource(transport,context,locator,prior,signal);
  const command=prior?.command??Object.freeze({basis:Object.freeze({id:displayed.id,version:displayed.version,caseVersion:displayed.caseVersion}),text,key});
  const state:OwnFactorRecording=prior??{kind:'draft',command};
  const original=await readExact(transport,context,locator,signal,undefined,false,true);
  const preflight=factorRecordRead(original,state,signal);
  if(signal.cancelled||preflight.temporary||!preflight.recording)return preflight;
  let dispatched=false;
  const result=await transport.request('/api/v1/cases/{id}/messages','post',{
    bearerToken:context.bearerToken,pathParams:{id:locator.caseId},header:{'Idempotency-Key':command.key},
    body:{content:command.text},signal,onWriteDispatch:()=>{dispatched=true;}});
  if(signal.cancelled)return {...hidden,notice:''};
  const disposition=goalMutationDisposition(result,dispatched,201);
  if(disposition==='denied')return {...hidden,notice:state.kind==='unknown'?'当前不能核实原提交。':'当前不能记录陈述。'};
  if(disposition==='unsubmitted')return {...preflight,notice:factorReadNotice(state,false)};
  if(result.kind==='data'&&disposition==='recorded'&&'id'in result.data&&'recordedAt'in result.data
    &&result.data.caseId===locator.caseId&&Number.isFinite(Date.parse(result.data.recordedAt))){
    const receipt=Object.freeze({caseId:locator.caseId,personId:context.personId,accountId:context.accountId,familyId:context.familyId,
      basis:command.basis,text:command.text,id:result.data.id,recordedAt:result.data.recordedAt});
    // Actual receipt remains private even if its next authorisation read fails.
    factorReceipts.set(receipt,{context,signal,bearerToken:context.bearerToken});
    return recoverOwnFactorSource(transport,context,locator,{kind:'recorded',command,receipt},signal);
  }
  const reread=await readExact(transport,context,locator,signal,undefined,false,true);
  if(disposition==='rejected'||disposition==='changed'){
    const rejected=factorRecordRead(reread,{kind:'draft',command},signal);
    return {...rejected,notice:rejected.recording?'这次陈述的提交已被明确拒绝；请重新核对后决定。':'当前理解或查看资格已变化，不能继续这次提交。'};
  }
  return factorRecordRead(reread,{kind:'unknown',command},signal,true);
}
function sameFactorChanges(left:FactorChanges,right:FactorChanges):boolean{
  // Each command is generated from the same immutable F and exact receipt.
  // Key order of decoded server fields must not influence a retry.
  const canonical=(x:unknown):unknown=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'
    ?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):x;
  return JSON.stringify(canonical(left))===JSON.stringify(canonical(right));
}
function observedFactorAdoption(r:Awaited<ReturnType<typeof readExact>>,receipt:OwnFactorReceipt,changes:FactorChanges):boolean{
  const x=r.formulation,b=receipt.basis;
  const ref={type:'DIALOGUE_MESSAGE' as const,id:receipt.id};
  return !!x&&r.snapshot.view.kind==='present'&&r.caseVersion===b.caseVersion+1&&x.id!==b.id&&x.caseId===receipt.caseId
    &&x.status==='PRESENTED'&&x.version===b.version+1&&x.supersedesVersion===b.version&&x.userResponse?.kind==='CORRECTION'
    &&x.userResponse.actorPersonId===receipt.personId&&x.keyFactors.length===changes.keyFactors?.length
    &&(changes.keyFactors??[]).every((it,i)=>sameEvidenceText(it,x.keyFactors[i]))
    &&x.evidenceRefs.some(it=>it.id===ref.id&&it.type===ref.type)&&x.dependencyRefs.some(it=>it.type==='EVIDENCE'&&it.evidence.id===ref.id&&it.evidence.type===ref.type);
}
function unresolvedAdoption(r:Awaited<ReturnType<typeof readExact>>,receipt:OwnFactorReceipt,prior:OwnFactorAdoption|undefined,signal:TransportSignal):FactorAdoptionRead{
  if(signal.cancelled)return {...hidden,notice:''};
  if(isUnverifiedCurrentRead(r.readIssue))return {...hidden,temporary:true,retainReceipt:true,...(prior?{adoption:prior}:{}),
    notice:prior?'陈述已记录，尚未核实采用结果，请重新读取。':'陈述已记录，暂时无法核实当前理解，未发送采用。请重新读取。'};
  if(prior&&observedFactorAdoption(r,receipt,prior.changes)){
    factorReceipts.delete(receipt);
    return {...r.snapshot,notice:'已读取含本人这条陈述的新版理解，仍待你核对。'};
  }
  if(factorBasis(r,receipt.basis))return {...r.snapshot,retainReceipt:true,...(prior?{adoption:prior}:{}),
    notice:prior?'陈述已记录，尚未核实采用结果。可以核对同一次采用。':'陈述已记录，仍由你决定是否采用。'};
  factorReceipts.delete(receipt);
  return {...r.snapshot,notice:'陈述已记录；当前理解或可用范围已变化，不能继续采用。'};
}
export async function recoverOwnFactorAdoption(transport:Transport,context:FormulationContext,locator:CaseLocator,receipt:OwnFactorReceipt,
  prior:OwnFactorAdoption|undefined,signal:TransportSignal):Promise<FactorAdoptionRead>{
  if(signal.cancelled||context.readOnly||!ownFactorReceiptMatches(receipt,context,locator,signal)||prior&&prior.receipt!==receipt)return {...hidden,notice:''};
  return unresolvedAdoption(await readExact(transport,context,locator,signal,undefined,false,true),receipt,prior,signal);
}
export async function adoptOwnFactor(transport:Transport,context:FormulationContext,locator:CaseLocator,receipt:OwnFactorReceipt,
  key:string,signal:TransportSignal,prior?:OwnFactorAdoption):Promise<FactorAdoptionRead> {
  if(signal.cancelled||context.readOnly||!ownFactorReceiptMatches(receipt,context,locator,signal)||!/^[a-f0-9]{32}$/.test(key)
    ||prior&&(prior.receipt!==receipt||prior.key!==key))return {...hidden,notice:'此时不能采用这条材料。'};
  const r=await readExact(transport,context,locator,signal,undefined,false,true), b=r.snapshot.correction, f=r.formulation;
  const preflight=unresolvedAdoption(r,receipt,prior,signal);
  if(!preflight.retainReceipt||preflight.temporary||!b||!f)return preflight;
  const ref={type:'DIALOGUE_MESSAGE' as const,id:receipt.id};
  if(f.evidenceRefs.some(x=>x.id===ref.id && x.type===ref.type)) {
    factorReceipts.delete(receipt);return {...r.snapshot,notice:'这个来源已在当前版本，请重新核对。'};
  }
  const factor={text:'本人陈述（待核）：'+receipt.text,evidenceRefs:[ref]};
  const changes={keyFactors:[...f.keyFactors,factor],evidenceRefs:[...f.evidenceRefs,ref],
    dependencyRefs:[...f.dependencyRefs,{type:'EVIDENCE' as const,evidence:ref}]};
  if(prior&&!sameFactorChanges(prior.changes,changes))return {...r.snapshot,notice:'原采用的依据已变化，不能改用不同内容重试。'};
  const cmd=prior??{receipt,key,changes};
  let dispatched=false;
  const updated=await transport.request('/api/v1/cases/{id}/problem-formulations/{version}/corrections','post',{
    bearerToken:context.bearerToken,pathParams:{id:locator.caseId,version:b.version},
    header:{'If-Match':'"case-v'+b.caseVersion+'"','Idempotency-Key':cmd.key},body:{changes:cmd.changes},signal,onWriteDispatch:()=>{dispatched=true;}});
  if(signal.cancelled)return {...hidden,notice:''};
  const disposition=goalMutationDisposition(updated,dispatched,201);
  if(disposition==='denied'){factorReceipts.delete(receipt);return {...hidden,notice:''};}
  if(disposition==='unsubmitted')return {...preflight,notice:prior?'本次没有再次发送采用，原提交仍待核实。':'陈述已记录，本次未发送采用。'};
  const saved=updated.kind==='data' && updated.status===201 && updated.data.caseVersion===b.caseVersion+1 ? updated.data.current:null;
  const after=await readExact(transport,context,locator,signal,undefined,false,true), v=after.formulation;
  if(signal.cancelled)return {...hidden,notice:''};
  const verified=observedFactorAdoption(after,receipt,cmd.changes);
  if(saved&&v&&saved.id===v.id&&verified&&observedFactorAdoption({...after,formulation:saved},receipt,cmd.changes)
    &&saved.userResponse?.respondedAt===v.userResponse?.respondedAt){
    factorReceipts.delete(receipt);pendingCorrectionSource.delete(context);
    carryUnchanged(context,f,b.caseVersion,saved,v,after.caseVersion!, -1);
    return {...projectFormulation(context,v,after.caseVersion!,after.mayReview===true),notice:'已将本人的这条材料加入新版理解，仍待你核对。'};
  }
  // Carry disclosure labels only from a verified receipt/successor pair. If
  // unresolved, keep the previous privacy guard; never infer provenance.
  if(Object.keys(fragments(context,f,b.caseVersion)).length&&!factorBasis(after,receipt.basis)){
    pendingCorrectionSource.set(context,{caseId:locator.caseId,id:b.id,version:b.version,caseVersion:b.caseVersion});
    if(v&&after.caseVersion!==undefined)after.snapshot=projectFormulation(context,v,after.caseVersion,after.mayReview===true);
  }
  if(disposition==='changed'||disposition==='rejected'){
    const rejected=unresolvedAdoption(after,receipt,undefined,signal);
    return {...rejected,notice:rejected.retainReceipt?'这次采用已被明确拒绝；陈述已记录，请重新核对。':rejected.notice};
  }
  return unresolvedAdoption(after,receipt,cmd,signal);
}

// The specialised response is private and authoritative only for this request. Never manufacture it from the ordinary scene.
type RecheckWire = Extract<operations['getDigitalUseScene']['responses'][200]['content']['application/json'],
  { status:'AVAILABLE'|'PRESENTED_RECHECK'; formulationId:string }>;
export type RecheckOffer = { wire:Extract<RecheckWire,{status:'AVAILABLE'}>; selectionRevision:number };
type RecheckRead = { snapshot:Snapshot; offer?:RecheckOffer; temporary?:boolean; presented?:(ResponseBasis & { supersedesVersion:number|null }); alreadyConfirmed?:boolean };
function projectMaterial(wire:RecheckWire):RecheckMaterial|undefined {
  if (wire.manualReview==='AUTOMATIC_ONLY' && wire.items.length!==0) return;
  const items:ReviewItem[]=[];
  let limited=false;
  for (const item of wire.items) {
    if (item.kind==='REMOVED'||item.kind==='UNAVAILABLE') { limited=true; continue; }
    if (item.attribution!=='SELF'||!item.text.trim()||!Number.isFinite(Date.parse(item.originalRecordedAt))) return;
    if (wire.manualReview==='PRESERVABLE_APPEND' && item.kind!=='RETAINED_APPEND') return;
    items.push({label:item.kind==='RETAINED_APPEND'?'本人先前补充的原话':'需单独核对的本人原话',
      text:item.text,recordedAt:item.originalRecordedAt});
  }
  return { mode:wire.manualReview==='AUTOMATIC_ONLY'?'本次按现在的自动线索核对。'
    :wire.manualReview==='PRESERVABLE_APPEND'?'先前补充的原话与现在线索分开展示。':'先前材料需要单独核对，不会自动合到新理解里。', items,limited };
}
export async function readRecheckFormulation(transport:Transport,context:FormulationContext,locator:CaseLocator,
  signal:TransportSignal, exactVersion=true):Promise<RecheckRead> {
  if(context.readOnly||signal.cancelled) return {snapshot:hidden};
  let issue:CurrentReadIssue|undefined;
  const fail=(reason?:CurrentReadIssue):RecheckRead=>({snapshot:hidden,temporary:!signal.cancelled&&isUnverifiedCurrentRead(reason)});
  const current=await createJourney(transport).readAuthorisedCurrent(context,signal,true,value=>{issue=value;});
  if(current.kind==='unknown')return fail(issue??'uncertain');
  if(signal.cancelled||current.kind!=='current'||current.caseId!==locator.caseId||current.version<locator.version
    ||exactVersion&&current.version!==locator.version||current.status!=='OPEN'
    ||!(current.phase==='PROBLEM_FORMULATION'||current.phase==='GOALS'))return fail();
  const v=current.version, inGoals=current.phase==='GOALS';
  const options={bearerToken:context.bearerToken,signal,pathParams:{id:locator.caseId},classifyReadFailure:true as const};
  const original=await transport.request('/api/v1/cases/{id}/problem-formulations/current','get',options);
  if(original.kind!=='data')return fail(currentReadIssue(original));
  if(signal.cancelled||original.data.caseVersion!==v)return fail();
  const f=original.data.current;
  if(f&&f.caseId!==locator.caseId)return fail();
  const normal=await transport.request('/api/v1/cases/{id}/scene','get',options);
  if(normal.kind!=='data')return fail(currentReadIssue(normal));
  if(signal.cancelled||normal.data.caseId!==locator.caseId||normal.data.caseVersion!==v
    ||normal.data.scenePackageVersion!=='v1') return fail();
  const scene=normal.data;
  const nodes=scene.nodes.filter(n=>n.nodeCode==='01003');
  const sourceNode=nodes[0];
  if(nodes.length!==1||sourceNode?.sourceNodeCode!=='01003') return fail();
  const reply=await transport.request('/api/v1/cases/{id}/scene','get',{...options,query:{view:'PROBLEM_FORMULATION_RECHECK'}});
  if(reply.kind!=='data')return fail(currentReadIssue(reply));
  if(signal.cancelled||reply.status!==200) return fail();
  const w=reply.data;
  if(w.status==='UNAVAILABLE'||w.caseId!==locator.caseId||w.caseVersion!==v||w.targetPersonId!==scene.targetPersonId
    ||w.scenePackageVersion!==scene.scenePackageVersion||w.nodeRevision!==sourceNode.revision
    ||f&&(w.formulationId!==f.id||w.formulationVersion!==f.version)) return fail();
  const material=projectMaterial(w);
  if(!material)return fail();
  if(w.status==='AVAILABLE'){
    if(!inGoals||f&&(f.status!=='CONFIRMED'||f.reviewState!=='NEEDS_REVIEW')||w.allowedActions.length!==1
      ||w.allowedActions[0]!=='RECHECK_PROBLEM_FORMULATION'||!w.currentBasis.primaryProblem.trim()) return fail();
    return {snapshot:{view:{kind:'recheck',version:w.formulationVersion,primary:w.currentBasis.primaryProblem,
      alternatives:w.currentBasis.alternativeExplanations,material,
      actionLabel:w.manualReview==='SEPARATE_REVIEW_REQUIRED'?'分别核对，查看新版理解':'按现在的依据重新核对'}},
      offer:{wire:w,selectionRevision:scene.targetSelectionRevision}};
  }
  // A withdrawn old source can mask the full formulation while its separate view
  // may still lawfully return surviving original materials. Never reconstruct a masked F.
  if(!f)return {snapshot:{view:{kind:'recheck-readonly',recheckMaterial:material}}};
  if(f.reviewState!=='CURRENT'||!(inGoals?f.status==='CONFIRMED':f.status==='PRESENTED'))return fail();
  const snapshot=projectFormulation(context,f,v,!inGoals);
  if(snapshot.view.kind!=='present')return fail();
  return {snapshot:{...snapshot,view:{...snapshot.view,recheckMaterial:material}},
    presented:{id:f.id,version:f.version,caseVersion:v,supersedesVersion:f.supersedesVersion},alreadyConfirmed:f.status==='CONFIRMED'};
}
export function sameRecheckOffer(left:RecheckOffer,right:RecheckOffer):boolean {
  const a=left.wire,b=right.wire;
  return left.selectionRevision===right.selectionRevision && a.caseId===b.caseId&&a.targetPersonId===b.targetPersonId
    &&a.caseVersion===b.caseVersion&&a.formulationId===b.formulationId&&a.formulationVersion===b.formulationVersion
    &&a.nodeRevision===b.nodeRevision&&a.scenePackageVersion===b.scenePackageVersion&&a.manualReview===b.manualReview
    && a.currentBasis.primaryProblem===b.currentBasis.primaryProblem
    &&JSON.stringify(a.currentBasis.alternativeExplanations)===JSON.stringify(b.currentBasis.alternativeExplanations)
    &&a.items.length===b.items.length&&a.items.every((item,i)=>{
      const other=b.items[i];
      return item.kind===other?.kind&&(!('text' in item)||'text' in other&&item.text===other.text
        &&item.attribution===other.attribution&&item.originalRecordedAt===other.originalRecordedAt);
    });
}
export async function submitRecheckFormulation(transport:Transport,context:FormulationContext,locator:CaseLocator,offer:RecheckOffer,
  key:string,signal:TransportSignal,alreadyDispatched=false):Promise<RecheckRead & {notice:string;pending?:true}> {
  if(signal.cancelled||context.readOnly||!/^[a-f0-9]{32}$/.test(key))return {snapshot:hidden,notice:''};
  const before=await readRecheckFormulation(transport,context,locator,signal,false);
  if(signal.cancelled)return {snapshot:hidden,notice:''};
  if(before.temporary)return {...before,...(alreadyDispatched?{pending:true as const}:{}),
    notice:alreadyDispatched?'暂时无法核实当前依据，本次没有再次发送，原提交仍待核实。':'暂时无法核实当前依据，本次没有发送，请重新读取后由你核对。'};
  if(!before.offer||!sameRecheckOffer(offer,before.offer))return {...before,notice:before.alreadyConfirmed?'当前版本已经确认。'
    :before.presented?'已读取当前待核对的新版理解。这不是确认。':'当前资料或版本已变化，请重新核对。'};
  const w=offer.wire;
  let dispatched=false;
  const result=await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses','post',{
    bearerToken:context.bearerToken,signal,pathParams:{id:locator.caseId,nodeCode:'01003'},header:{'Idempotency-Key':key},onWriteDispatch:()=>{dispatched=true;},
    body:{targetPersonId:w.targetPersonId,expectedCaseVersion:w.caseVersion,expectedNodeRevision:w.nodeRevision,
      expectedScenePackageVersion:w.scenePackageVersion,response:{action:'RECHECK_PROBLEM_FORMULATION',
      expectedFormulationId:w.formulationId,expectedFormulationVersion:w.formulationVersion,
      manualReviewAction:w.manualReview==='SEPARATE_REVIEW_REQUIRED'?'REVIEW_SEPARATELY':'RECHECK_CURRENT_BASIS'}}});
  if(signal.cancelled)return {snapshot:hidden,notice:''};
  const disposition=goalMutationDisposition(result,dispatched,200);
  if(disposition==='denied')return {snapshot:hidden,notice:''};
  if(disposition==='unsubmitted')return {...before,...(alreadyDispatched?{pending:true as const}:{}),
    notice:alreadyDispatched?'本次没有再次发送，原提交仍待核实。':'本次没有发送，请重新核对。'};
  const read=await readRecheckFormulation(transport,context,locator,signal,false);
  if(signal.cancelled)return {snapshot:hidden,notice:''};
  const accepted=result.kind==='data'&&result.status===200&&result.data.caseId===locator.caseId&&result.data.targetPersonId===w.targetPersonId
    &&result.data.scenePackageVersion===w.scenePackageVersion&&result.data.targetSelectionRevision===offer.selectionRevision;
  if(read.presented&&read.presented.id!==w.formulationId&&read.presented.version===w.formulationVersion+1 && read.presented.supersedesVersion===w.formulationVersion
    &&read.presented.caseVersion>w.caseVersion) {
    return {...read,notice:read.alreadyConfirmed?'当前版本已经确认。'
      :accepted&&result.data.caseVersion===read.presented.caseVersion?'已按现在的情况生成新版理解。请另行核对，再决定是否确认。'
      :'已读取当前待核对的新版理解。这不是确认。'};
  }
  // Even a decoded positive status alone is not a settled command; the
  // exact current successor must be independently verified. A definite
  // rejection or actual scope change never reuses the previous command.
  const uncertain=disposition==='unknown'||disposition==='recorded';
  if(uncertain&&read.temporary)return {...read,pending:true,notice:'未能核实原提交。请先重新读取。'};
  if(uncertain&&read.offer&&sameRecheckOffer(offer,read.offer)) return {...read,pending:true,notice:'还不能确定是否提交成功。可以核对同一次提交，不必重复填写。'};
  return {...read,notice:disposition==='rejected'||disposition==='changed'?'这次提交未获接受，请重新核对当前依据。':'尚未核实这次重核的结果，请查看原案当前进展。'};
}
