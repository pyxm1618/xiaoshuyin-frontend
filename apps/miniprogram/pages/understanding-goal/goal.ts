import type { components, operations } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney,currentReadIssue,isUnverifiedCurrentRead } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator, CurrentReadIssue } from '../family-entry/journey';

export type UnderstandingGoalContext = AuthorisedReadContext & { understandingGoalRead?: true };
type CurrentGoal = components['schemas']['CurrentGoalResponse'];
type Goal = Extract<CurrentGoal['goal'], { state: 'PRESENT' }>;
type Formulation = Extract<CurrentGoal['currentFormulation'], { state: 'AVAILABLE' }>;
export type SaveRequest = Extract<operations['mutateGoal']['requestBody']['content']['application/json'], { operation: 'SAVE' }>;
type GoalContent = Extract<Goal['content'], { state: 'AVAILABLE' }>['value'];
export type DraftFields = Pick<GoalContent, 'targetDescription' | 'observationMethod' | 'observationWindow'
  | 'protectiveConditions' | 'parentActions' | 'reviewPoint' | 'clarification'>;
export type GoalDraft = { caseVersion: number; formulationId: string; formulationVersion: number } & (
  { kind: 'new'; saveOffered: boolean } | { kind: 'revision'; goalId: string; goalVersion: number; source: SaveRequest }
);
type Confirmation = Extract<CurrentGoal['confirm'], { decision: 'ALLOWED' }>['basis'];

const formulationStatus = {
  DRAFT: '草稿',
  PRESENTED: '待家长查看',
  CONFIRMED: '已确认',
  DISPUTED: '已提出异议',
  SUPERSEDED: '已被新版替代',
} satisfies Record<Formulation['status'], string>;
const evidenceLabels = { DIALOGUE_MESSAGE: '对话记录', ASSERTION: '陈述记录', OBSERVATION: '观察记录' };

export type GoalView = {
  kind: 'available';
  formulation: { version: number; status: string; needsReview: boolean } | null;
  goal: { version: number; status: string; needsReview: boolean; binding: string; fields: { label: string; value: string }[] } | null;
  goalMessage: string;
  canConfirm: boolean;
  draftMode?: GoalDraft['kind'];
  firstSaveOffered?: true;
} | { kind: 'unavailable' | 'failed' };

const unavailable = { kind: 'unavailable' } as const;
export type OriginalBaseline = Extract<NonNullable<CurrentGoal['ownOriginalBaseline']>,{state:'AVAILABLE'}>;
type Snapshot = { view: GoalView; confirmation?: Confirmation; confirmedGoal?: Pick<Goal, 'goalId' | 'goalVersion' | 'confirmation'>; draft?: GoalDraft; savedGoal?: Goal; caseVersion?: number; phase?: string; readIssue?: CurrentReadIssue };

function sameFormulation(formulation: CurrentGoal['currentFormulation'], goal: Goal): boolean {
  const binding = goal.boundFormulation;
  return formulation.state === 'AVAILABLE' && binding.state === 'AVAILABLE'
    && formulation.formulationId === binding.formulationId && formulation.formulationVersion === binding.formulationVersion;
}

function draftFor(snapshot: CurrentGoal, context: UnderstandingGoalContext, canPrepare: boolean, includeFirstDraft: boolean): GoalDraft | undefined {
  const formulation = snapshot.currentFormulation;
  if (!canPrepare || context.readOnly === true || formulation.state !== 'AVAILABLE' || formulation.status !== 'CONFIRMED'
    || formulation.reviewState !== 'CURRENT') return undefined;
  const basis = { caseVersion: snapshot.caseVersion, formulationId: formulation.formulationId,
    formulationVersion: formulation.formulationVersion };
  const goal = snapshot.goal;
  const save = snapshot.save;
  const saveOffered = save.decision === 'ALLOWED' && save.basis.caseVersion === basis.caseVersion
    && save.basis.formulationId === basis.formulationId && save.basis.formulationVersion === basis.formulationVersion;
  if (goal.state === 'ABSENT' && includeFirstDraft) return { kind: 'new', ...basis, saveOffered };
  if (goal.state !== 'PRESENT' || goal.lifecycleStatus !== 'ACTIVE' || goal.confirmationState !== 'UNCONFIRMED' || goal.reviewState !== 'CURRENT'
    || !sameFormulation(formulation, goal)) return undefined;
  if (!saveOffered || goal.content.state !== 'AVAILABLE') return undefined;
  const { baselineRefs, dependencyRefs, participantResponsibilities, ...fields } = goal.content.value;
  if (baselineRefs.state !== 'AVAILABLE' || !baselineRefs.value.length || dependencyRefs.state !== 'AVAILABLE'
    || participantResponsibilities.state !== 'AVAILABLE'
    || participantResponsibilities.value.some(item => item.personId !== context.personId)) return undefined;
  return {
    kind: 'revision', ...basis, goalId: goal.goalId, goalVersion: goal.goalVersion,
    source: {
      operation: 'SAVE', problemFormulationId: basis.formulationId, problemFormulationVersion: basis.formulationVersion,
      ...fields, baselineRefs: baselineRefs.value, dependencyRefs: dependencyRefs.value,
      participantResponsibilities: participantResponsibilities.value,
    },
  };
}

function project(snapshot: CurrentGoal, context: UnderstandingGoalContext, canPrepare: boolean, includeFirstDraft: boolean): Snapshot {
  const draft = draftFor(snapshot, context, canPrepare, includeFirstDraft);
  const presentation = draft ? { draftMode: draft.kind,
    ...(draft.kind === 'new' && draft.saveOffered ? { firstSaveOffered: true as const } : {}) } : {};
  const current = snapshot.currentFormulation;
  const formulation = current.state === 'AVAILABLE' ? {
    version: current.formulationVersion, status: formulationStatus[current.status], needsReview: current.reviewState === 'NEEDS_REVIEW',
  } : null;
  const goal = snapshot.goal;
  if (goal.state !== 'PRESENT') return { ...(draft ? { draft } : {}), view: {
    kind: 'available', ...presentation, formulation, goal: null, canConfirm: false,
    goalMessage: goal.state === 'ABSENT' ? '当前还没有目标。' : '当前目标对本会话不可见。',
  } };

  const currentConfirmed=goal.confirmationState==='CONFIRMED'&&goal.lifecycleStatus==='ACTIVE'&&goal.reviewState==='CURRENT'&&sameFormulation(current,goal)&&current.state==='AVAILABLE'&&current.status==='CONFIRMED'&&current.reviewState==='CURRENT';
  const confirmationLabel=goal.confirmationState==='CONFIRMED'?(currentConfirmed?'current':'previous'):'unconfirmed';
  const fields: { label: string; value: string }[] = [];
  let canReviewFullGoal = false;
  if (goal.content.state === 'AVAILABLE') {
    const content = goal.content.value;
    const ownResponsibilities = content.participantResponsibilities.state === 'AVAILABLE'
      ? content.participantResponsibilities.value.filter(row => row.personId === context.personId) : [];
    const baselineTypes = content.baselineRefs.state === 'AVAILABLE'
      ? [...new Set(content.baselineRefs.value.map(ref => evidenceLabels[ref.type]))].join('、') : '';
    fields.push(
      { label: '当前基线的材料类型', value: baselineTypes || '此处暂无可展示的基线来源' },
      { label: '希望发生的变化', value: content.targetDescription },
      { label: '怎样观察', value: content.observationMethod },
      { label: '观察窗口', value: content.observationWindow },
      { label: '保护条件', value: content.protectiveConditions.join('\n') || '尚未填写实际保护条件；当前只能作为草稿。' },
      { label: '家长的行动', value: content.parentActions.join('\n') },
      { label: '复盘节点', value: content.reviewPoint },
    );
    if (content.clarification || goal.confirmationState==='UNCONFIRMED') fields.push({label:'本人对这版目标的说明',value:describeClarification(content.clarification,content.protectiveConditions,confirmationLabel)});
    if (ownResponsibilities.length) fields.push({
      label: '我的责任', value: ownResponsibilities.map(row => row.responsibility).join('\n'),
    });
    canReviewFullGoal = localFormalGoalReady(content,content.dependencyRefs.state==='AVAILABLE'&&content.dependencyRefs.value.some(d=>d.type==='PACKAGE'&&d.key==='DIGITAL_USE'))
      && content.baselineRefs.state === 'AVAILABLE' && content.dependencyRefs.state === 'AVAILABLE'
      && content.baselineRefs.value.some(ref=>ref.type==='DIALOGUE_MESSAGE'&&ref.id===v3(content.clarification)?.realityChange?.baseline?.ref?.id)
      && content.dependencyRefs.value.some(dep=>dep.type==='EVIDENCE'&&dep.evidence.type==='DIALOGUE_MESSAGE'&&dep.evidence.id===v3(content.clarification)?.realityChange?.baseline?.ref?.id)
      && content.participantResponsibilities.state === 'AVAILABLE'
      && content.participantResponsibilities.value.length === ownResponsibilities.length;
  }

  const confirm = snapshot.confirm;
  const allowed = context.readOnly !== true && canPrepare && canReviewFullGoal && sameFormulation(current, goal)
    && current.state === 'AVAILABLE' && current.status === 'CONFIRMED' && current.reviewState === 'CURRENT'
    && goal.lifecycleStatus === 'ACTIVE' && goal.confirmationState === 'UNCONFIRMED' && goal.reviewState === 'CURRENT' && confirm.decision === 'ALLOWED'
    && confirm.basis.caseVersion === snapshot.caseVersion
    && confirm.basis.goalId === goal.goalId && confirm.basis.goalVersion === goal.goalVersion;
  return {
    ...(draft ? { draft } : {}), savedGoal: goal, caseVersion: snapshot.caseVersion,
    view: {
      kind: 'available', ...presentation, formulation,
      goal: {
        version: goal.goalVersion,
        binding: goal.boundFormulation.state === 'UNAVAILABLE' ? '本会话无法查看目标所绑定的理解。'
          : `目标依据第 ${goal.boundFormulation.formulationVersion} 版问题理解。`,
        status: confirmationLabel==='current'?'已确认':confirmationLabel==='previous'?'曾确认，需核对当前版本':'待确认',
        needsReview: goal.reviewState === 'NEEDS_REVIEW', fields,
      },
      goalMessage: goal.content.state === 'MASKED' ? '本会话可查看目标版本和状态。' : '',
      canConfirm: allowed,
    },
    ...(allowed ? { confirmation: confirm.basis } : {}),
    ...(currentConfirmed ? { confirmedGoal: { goalId: goal.goalId, goalVersion: goal.goalVersion, confirmation: goal.confirmation } } : {}),
  };
}

export async function readUnderstandingGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, signal: TransportSignal,
  includeFirstDraft = false,
): Promise<Snapshot> {
  if (signal.cancelled) return { view: unavailable };
  let authorityIssue:CurrentReadIssue|undefined;
  const current = await createJourney(transport).readAuthorisedCurrent(context, signal, context.readOnly !== true,issue=>{authorityIssue=issue;});
  if (!signal.cancelled && current.kind === 'unknown') return authorityIssue==='denied'?{view:unavailable}:{ view: { kind: 'failed' },readIssue:authorityIssue??'uncertain' };
  if (signal.cancelled || current.kind !== 'current' || current.caseId !== locator.caseId
    || current.version < locator.version || current.status === 'SAFETY_HOLD') return { view: unavailable };
  const result = await transport.request('/api/v1/cases/{id}/goals/current', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: current.caseId }, signal,classifyReadFailure:true,
  });
  if (!signal.cancelled && result.kind !== 'data'
    && currentReadIssue(result)!=='denied') return { view: { kind: 'failed' },readIssue:currentReadIssue(result) };
  if (signal.cancelled || result.kind !== 'data' || result.data.caseId !== current.caseId || result.data.caseVersion !== current.version) {
    return { view: unavailable };
  }
  return {...project(result.data, context, current.status === 'OPEN' && current.phase === 'GOALS', includeFirstDraft),phase:current.phase};
}

export async function readOriginalForCurrentGoal(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator,basis:Extract<GoalDraft,{kind:'revision'}>,signal:TransportSignal,lost?:()=>void,onIssue?:(issue:CurrentReadIssue)=>void):Promise<OriginalBaseline|undefined>{
  if(context.readOnly || signal.cancelled)return;
  let issue:CurrentReadIssue|undefined;const current=await createJourney(transport).readAuthorisedCurrent(context,signal,true,value=>{issue=value;onIssue?.(value);});
  if(signal.cancelled)return;if(current.kind==='unknown'){if(issue==='denied')lost?.();else if(!issue)onIssue?.('uncertain');return;}if(current.kind!=='current'||current.status!=='OPEN'||current.phase!=='GOALS'||current.caseId!==locator.caseId||current.version!==basis.caseVersion){lost?.();return;}
  const result=await transport.request('/api/v1/cases/{id}/goals/current','get',{bearerToken:context.bearerToken,signal,
    pathParams:{id:current.caseId},classifyReadFailure:true,query:{baselineForGoalId:basis.goalId,baselineForGoalVersion:basis.goalVersion}});
  if(signal.cancelled)return;if(result.kind!=='data'){const issue=currentReadIssue(result);onIssue?.(issue);if(issue==='denied')lost?.();return;}if(result.data.caseId!==current.caseId||result.data.caseVersion!==basis.caseVersion){lost?.();return;}
  const projection=project(result.data,context,true,false), draft=projection.draft, src=result.data.ownOriginalBaseline;
  if(draft?.kind!=='revision'||draft.caseVersion!==basis.caseVersion||draft.formulationId!==basis.formulationId||draft.formulationVersion!==basis.formulationVersion||draft.goalId!==basis.goalId||draft.goalVersion!==basis.goalVersion||
    contractFingerprint(draft.source)!==contractFingerprint(basis.source)){lost?.();return;}
  if(!src||!['AVAILABLE','UNAVAILABLE'].includes(src.state)){onIssue?.('uncertain');return;}
  if(src.state!=='AVAILABLE'||
    src.caseId!==locator.caseId||src.caseVersion!==basis.caseVersion||src.goalId!==basis.goalId||src.goalVersion!==basis.goalVersion||
    src.formulationId!==basis.formulationId||src.formulationVersion!==basis.formulationVersion||
    !src.content.trim()||!basis.source.baselineRefs.some(r=>r.type==='DIALOGUE_MESSAGE'&&r.id===src.messageId))return;
  return src;
}

export async function confirmDisplayedGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator, displayed: Confirmation,
  key: string, signal: TransportSignal, alreadyDispatched=false,
): Promise<Snapshot & { notice: string; confirmedCaseVersion?: number; retryConfirmation?:true }> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { view: unavailable, notice: '暂时无法提交确认。' };
  }
  const latest = await readUnderstandingGoal(transport, context, locator, signal);
  if (signal.cancelled) return { view: unavailable, notice: '' };
  if(latest.view.kind==='unavailable')return {view:unavailable,notice:'当前不能查看或确认本案。'};
  if(temporarilyUnreadableGoal(latest))return {...latest,...(alreadyDispatched?{retryConfirmation:true as const}:{}),
    notice:alreadyDispatched?'暂时无法核实当前版本；本次没有再次发送确认，先前提交仍待核实。':'暂时无法核实当前版本；本次没有发送确认。请重新读取后由你核对确认。'};
  if(latest.confirmedGoal?.goalId===displayed.goalId&&latest.confirmedGoal.goalVersion===displayed.goalVersion&&latest.caseVersion===displayed.caseVersion+1)
    return {...latest,notice:'当前读取到这版目标已确认。'};
  const current = latest.confirmation;
  if (!current || current.caseVersion !== displayed.caseVersion
    || current.goalId !== displayed.goalId || current.goalVersion !== displayed.goalVersion) {
    return { ...latest, notice: '目标或可操作状态已变化，请重新查看。' };
  }

  let dispatched=false;
  const result = await transport.request('/api/v1/cases/{id}/goals', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal,onWriteDispatch:()=>{dispatched=true;},
    header: { 'If-Match': `"case-v${current.caseVersion}"`, 'Idempotency-Key': key },
    body: { operation: 'CONFIRM', goalId: current.goalId, goalVersion: current.goalVersion },
  });
  if (signal.cancelled) return { view: unavailable, notice: '' };
  const disposition=goalMutationDisposition(result,dispatched,200);
  if(disposition==='unsubmitted')return {...latest,...(alreadyDispatched?{retryConfirmation:true as const}:{}),notice:alreadyDispatched?'本次没有再次发送确认；先前提交仍待核实。':'本次没有发送确认，请重新核对。'};
  if (disposition==='denied') {
    return { view: unavailable, notice: '暂时无法查看或确认目标。' };
  }
  const reread = await readUnderstandingGoal(transport, context, locator, signal);
  if (signal.cancelled) return { view: unavailable, notice: '' };
  const confirmed = reread.confirmedGoal?.goalId === current.goalId && reread.confirmedGoal.goalVersion === current.goalVersion;
  const recorded = result.kind === 'data' && result.data.operation === 'CONFIRM' && result.data.goalId === current.goalId
    && result.data.goalVersion === current.goalVersion && result.data.caseVersion === current.caseVersion + 1
    && reread.caseVersion === result.data.caseVersion && result.data.confirmedBy === context.personId && confirmed
    && reread.phase==='PLANNING' && reread.confirmedGoal?.confirmation.state === 'AVAILABLE'
    && reread.confirmedGoal.confirmation.confirmedBy === context.personId
    && reread.confirmedGoal.confirmation.confirmedAt === result.data.confirmedAt;
  if(reread.view.kind==='unavailable')return {view:unavailable,notice:'当前不能查看或确认本案。'};
  const same=reread.confirmation?.caseVersion===current.caseVersion&&reread.confirmation.goalId===current.goalId&&reread.confirmation.goalVersion===current.goalVersion;
  if(!recorded&&!confirmed&&(disposition==='unknown'||disposition==='recorded')&&(same||temporarilyUnreadableGoal(reread)))
    return {...reread,retryConfirmation:true,notice:'暂未核实本版目标的确认结果。请重新核对原确认。'};
  const notice = recorded ? `已核实你确认了第 ${current.goalVersion} 版目标。`
    : confirmed ? '当前读取到这版目标已确认。'
    : result.kind === 'http' && result.status === 409 ? '目标或问题状态已变化，请重新查看。'
      : '暂未核实本版目标的确认结果，请重新读取。';
  return recorded && result.data.phase === 'PLANNING'
    ? { ...reread, notice, confirmedCaseVersion: result.data.caseVersion }
    : { ...reread, notice };
}

function observedRevisionSuccessor(snapshot:Snapshot,basis:Revision,request:SaveRequest){
 const saved=snapshot.savedGoal;
 return saved?.goalId===basis.goalId&&saved.goalVersion===basis.goalVersion+1&&snapshot.caseVersion===basis.caseVersion+1&&
   saved.lifecycleStatus==='ACTIVE'&&saved.reviewState==='CURRENT'&&saved.confirmationState==='UNCONFIRMED'&&saved.boundFormulation.state==='AVAILABLE'&&
   saved.boundFormulation.formulationId===basis.formulationId&&saved.boundFormulation.formulationVersion===basis.formulationVersion&&
   matchesSavedGoalContent(saved.content.state==='AVAILABLE'?saved.content.value:undefined,request)?saved:undefined;
}
export async function saveRevisedGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  displayed: Extract<GoalDraft, { kind: 'revision' }>, fields: DraftFields, key: string, signal: TransportSignal, reviewedOriginal?:OriginalBaseline, selection?:SelectedObservation, priorRequest?:SaveRequest,
): Promise<Snapshot & { notice: string; localDraftUnsubmitted?:true; retryRevision?:true; retryRequest?:SaveRequest; temporaryPreflight?:true; definiteRefusal?:true }> {
  if (context.readOnly === true || !/^[a-f0-9]{32}$/.test(key)) {
    return { view: unavailable, notice: '暂时无法保存目标。' };
  }
  const latest = await readUnderstandingGoal(transport, context, locator, signal);
  const next = latest.draft;
  if(signal.cancelled||latest.view.kind==='unavailable')return {view:unavailable,notice:'当前不能查看或保存目标。'};
  if(priorRequest&&observedRevisionSuccessor(latest,displayed,priorRequest))return {...latest,notice:'当前已读到相同内容的新版待确认目标，原提交回执暂无法核实。'};
  const temporary=(issue:'temporary'|'uncertain'='temporary')=>({view:{kind:'failed' as const},readIssue:issue,temporaryPreflight:true as const,notice:'暂时未能读取保存前的当前版本；本次没有发送保存。请重新读取后继续填写。'});
  if(latest.view.kind==='failed')return latest.readIssue!=='conflict'?temporary(isUnverifiedCurrentRead(latest.readIssue)?latest.readIssue:'uncertain'):{...latest,notice:'目标或基线已变化，请重新核对。'};
  if (next?.kind !== 'revision' || !scopesEqual(next,displayed))return { ...latest, notice: '目标或基线已变化，请重新核对。' };
  const source = next.source;
  if(!priorRequest&&v3(fields.clarification)?.adoption==='ADOPTED'&&!localFormalGoalReady(fields))return {...latest,localDraftUnsubmitted:true,definiteRefusal:true,notice:'目标要求尚未齐备，没有发送保存。请继续填写，或由你选择仅保存未确认草稿。'};
  if (!fields.targetDescription.trim() || fields.targetDescription.length>4000 || fields.observationMethod.length>4000 || fields.observationWindow.length>2000 || fields.reviewPoint.length>2000 || fields.parentActions.some(t=>!t.trim()||t.length>2000)) return {...latest,notice:'请补全草稿。'};
  if(selection){
    let lost=false,issue:CurrentReadIssue|undefined;const observed=await readCurrentObservation(transport,context,locator,next,selection.item.kind,signal,()=>{lost=true;},value=>{issue=value;});
    if(lost||signal.cancelled)return {view:unavailable,notice:'当前不能查看本案。'};if(isUnverifiedCurrentRead(issue))return temporary(issue);
    if(!observed||observed.proof.kind!=='DIRECT'||selection.item.proof.kind!=='DIRECT'||stableJson(observed)!==stableJson(selection.item))
      return {...latest,localDraftUnsubmitted:true,notice:'本版观察依据已变化，请重新查看。'};
    if(selection.action==='CARRY_ADOPTED'&&(v3(fields.clarification)?.adoption!=='ADOPTED'||!canCarryAdoptedReality(source.clarification,v3(fields.clarification)?.realityChange)))
      return {...latest,localDraftUnsubmitted:true,notice:'原观察依据已修改，不能沿用旧的采用结果。'};
    if(selection.action==='ADOPT_PENDING'&&(v3(fields.clarification)?.adoption!=='ADOPTED'||!hasAdoptableReality(v3(fields.clarification)?.realityChange)||v3(fields.clarification)?.realityChange?.baseline?.ref?.id!==observed.messageId||v3(fields.clarification)?.realityChange?.baseline?.recordedAt!==observed.recordedAt))
      return {...latest,localDraftUnsubmitted:true,notice:'请先核对这条本人观察及完整的现实变化。'};
  }
  if(revisionChangesBaseline(source,fields)&&!selection){
    if(!reviewedOriginal) return {...latest,localDraftUnsubmitted:true,notice:'请先查看本人当时的记录，草稿仍保留在本页、未保存。'};
    let lost=false,issue:CurrentReadIssue|undefined;const fresh=await readOriginalForCurrentGoal(transport,context,locator,next,signal,()=>{lost=true;},value=>{issue=value;});
    if(lost||signal.cancelled)return {view:unavailable,notice:'当前不能查看本案。'};if(isUnverifiedCurrentRead(issue))return temporary(issue);
    if(!fresh||fresh.messageId!==reviewedOriginal.messageId||fresh.content!==reviewedOriginal.content||fresh.recordedAt!==reviewedOriginal.recordedAt)
      return {...latest,localDraftUnsubmitted:true,notice:'当前不能核实这版目标的本人基线，草稿仍保留在本页、未保存。'};
  }
  const {clarification: priorClarification,...unchanged}=source;
  const body: SaveRequest = { ...unchanged,targetDescription:fields.targetDescription,observationMethod:fields.observationMethod,observationWindow:fields.observationWindow, ...(fields.clarification ? {clarification:fields.clarification} : {}), parentActions: fields.parentActions,
    protectiveConditions: fields.protectiveConditions, reviewPoint: fields.reviewPoint };
  const oldV3=v3(source.clarification),newV3=v3(body.clarification);
  if(!selection && oldV3?.realityChange&&newV3?.realityChange && oldV3.realityChange.baseline?.ref?.id===newV3.realityChange.baseline?.ref?.id){
    const previous=oldV3.realityChange.provenance??{},now={...newV3.realityChange.provenance};
    const scalar=(contract:SaveRequest,k:keyof Provenance)=>{
      const cl=v3(contract.clarification);
      if(k==='context'||k==='event'||k==='recognizer')return cl?.realityChange?.definition?.[k];
      if(k==='reportWindow')return cl?.realityChange?.baseline?.reportWindow;
      if(k==='originalExpectation')return cl?.originalExpectation;
      if(k==='parentAction')return contract.parentActions[0];
      return contract[k];
    };
    for(const k of Object.keys(now) as (keyof Provenance)[])if(now[k]?.kind==='THIS_SAVE'&&scalar(body,k)===scalar(source,k)){
      const original=previous[k];if(original)now[k]=original;else delete now[k];
    }
    const {provenance:_,...reality}=newV3.realityChange;
    body.clarification={...newV3,realityChange:{...reality,...(Object.keys(now).length||oldV3.realityChange.provenance?{provenance:now}:{})}};
  }
  if(selection && selection.item.proof.kind==='DIRECT'){
    body.currentObservationSelection={action:selection.action,goalId:next.goalId,goalVersion:next.goalVersion,expectedSelectionToken:selection.item.proof.selectionToken};
    if(selection.action==='ADOPT_PENDING'){
      const ref={type:'DIALOGUE_MESSAGE' as const,id:selection.item.messageId};
      if(!body.baselineRefs.some(r=>r.type===ref.type&&r.id===ref.id))body.baselineRefs=[...body.baselineRefs,ref];
      if(!body.dependencyRefs.some(d=>d.type==='EVIDENCE'&&d.evidence.type===ref.type&&d.evidence.id===ref.id))body.dependencyRefs=[...body.dependencyRefs,{type:'EVIDENCE',evidence:ref}];
    }
  }
  if ((!selection||selection.action==='CARRY_ADOPTED')&&contractFingerprint(body) === contractFingerprint(source) || (!selection && (source.clarification?.statementVersion!=='PERSONAL_GOAL_V3'||v3(source.clarification)?.adoption==='ADOPTED') && v3(body.clarification)?.adoption==='DRAFT' && contractFingerprint(withoutAdoption(body))===contractFingerprint(withoutAdoption(source))))
    return { ...latest, notice: '当前表单没有需要保存的修改。' };
  const requestBody=priorRequest??body;
  if(priorRequest&&stableJson(priorRequest)!==stableJson(body))return {...latest,localDraftUnsubmitted:true,notice:'原提交的依据已变化，不能改用不同内容重试。'};
  let dispatched=false;
  const result = await transport.request('/api/v1/cases/{id}/goals', 'post', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal,onWriteDispatch:()=>{dispatched=true;},
    header: { 'If-Match': `"case-v${next.caseVersion}"`, 'Idempotency-Key': key }, body:requestBody,
  });
  if(signal.cancelled)return {view:unavailable,notice:''};
  const disposition=goalMutationDisposition(result,dispatched,201);
  if(disposition==='denied')return {view:unavailable,notice:'暂时无法查看或保存目标。'};
  if(disposition==='unsubmitted')return priorRequest?{...latest,retryRevision:true,retryRequest:priorRequest,notice:'本次没有再次发送保存；原提交仍待核实。'}
    :{...latest,localDraftUnsubmitted:true,definiteRefusal:true,notice:'本次没有发送保存，请核对填写内容。'};
  const reread = await readUnderstandingGoal(transport, context, locator, signal);
  const saved = reread.savedGoal;
  const savedContent = saved?.content.state === 'AVAILABLE' ? saved.content.value : undefined;
  const matchedContent = matchesSavedGoalContent(savedContent, requestBody);
  const confirmedSave = result.kind === 'data' && result.status === 201 && result.data.operation === 'SAVE'
    && result.data.goalId === next.goalId && result.data.goalVersion === next.goalVersion + 1
    && reread.caseVersion === result.data.caseVersion && result.data.caseVersion === next.caseVersion + 1
    && saved?.goalId === result.data.goalId && saved.goalVersion === result.data.goalVersion
    && saved.confirmationState === 'UNCONFIRMED' && saved.boundFormulation.state === 'AVAILABLE'
    && saved.boundFormulation.formulationId === next.formulationId && saved.boundFormulation.formulationVersion === next.formulationVersion
    && matchedContent;
  if(confirmedSave&&selection?.action==='ADOPT_PENDING'&&reread.draft?.kind==='revision'){
    let lost=false;const rotated=await readCurrentObservation(transport,context,locator,reread.draft,'ADOPTED',signal,()=>{lost=true;});
    if(lost||signal.cancelled)return {view:unavailable,notice:'当前不能查看本案。'};
    if(!rotated||rotated.messageId!==selection.item.messageId||rotated.content!==selection.item.content||rotated.recordedAt!==selection.item.recordedAt||
      rotated.proof.kind!=='DIRECT'||selection.item.proof.kind!=='DIRECT'||rotated.proof.selectionToken===selection.item.proof.selectionToken){
      const {confirmation:_,...read}=reread;
      return {...read,view:read.view.kind==='available'?{...read.view,canConfirm:false}:read.view,notice:'已保存新版草稿，但未能核实本版已采用的本人原句。请重新读取。'};
    }
  }
  if(confirmedSave)return {...reread,notice:savedGoalNotice(requestBody,saved.goalVersion)};
  if(reread.view.kind==='unavailable')return {view:unavailable,notice:'当前不能查看或保存目标。'};
  if(observedRevisionSuccessor(reread,next,requestBody))return {...reread,notice:'当前已读到相同内容的新版待确认目标，本次提交回执暂无法核实。'};
  const same=reread.draft?.kind==='revision'&&scopesEqual(reread.draft,next);
  if(definiteGoalInputRefusal(result,dispatched)){
    if(same)return {...reread,localDraftUnsubmitted:true,definiteRefusal:true,notice:'这次目标未保存；请核对本人填写的要求，再由你选择保存草稿或采用。'};
    if(temporarilyUnreadableGoal(reread))return {...temporary(),definiteRefusal:true,notice:'这次目标提交已被明确拒绝；暂时不能核实当前版本，请重新读取后继续填写。'};
  }
  if((disposition==='unknown'||disposition==='recorded')&&(same||temporarilyUnreadableGoal(reread)))
    return {...reread,retryRevision:true,retryRequest:requestBody,notice:'暂未核实这份提交。重试仅核对原版本、原内容和同一个提交。'};
  return {...reread,notice:disposition==='changed'?'目标或基线已变化，请重新核对。':'暂时无法核实新版目标是否已保存。'};

}

export function savedGoalNotice(body:DraftFields,version:number):string{
 return !body.protectiveConditions.length?`已保存第 ${version} 版目标草稿；尚无实际保护条件，不能正式确认。`
  :v3(body.clarification)?.adoption==='DRAFT'?`已保存第 ${version} 版未确认草稿；仍待你补充核对并采用，不能正式确认。`
  :`已保存第 ${version} 版目标，仍待你另行确认。`;
}
export function matchesSavedGoalContent(content: GoalContent | undefined, request: SaveRequest): boolean {
  return !!content && content.baselineRefs.state === 'AVAILABLE' && content.dependencyRefs.state === 'AVAILABLE'
    && content.participantResponsibilities.state === 'AVAILABLE'
    && stableJson(content.clarification) === stableJson(request.clarification)
    && contractFingerprint({ ...request, ...content, baselineRefs: content.baselineRefs.value,
      dependencyRefs: content.dependencyRefs.value, participantResponsibilities: content.participantResponsibilities.value })
      === contractFingerprint(request);
}

function withoutAdoption(contract:SaveRequest):SaveRequest {
  if(!contract.clarification)return contract;
  const {statementVersion:_v,...rest}=contract.clarification;const {adoption:_a,...clarification}='adoption' in rest?rest:{...rest,adoption:undefined};
  const {clarification:old,...other}=contract;return Object.keys(clarification).length?{...other,clarification}:other;
}
function contractFingerprint(contract: SaveRequest): string {
  const {currentObservationSelection:_,...content}=contract; return stableJson({ ...content,
    baselineRefs: contract.baselineRefs.map(stableJson).sort(),
    dependencyRefs: contract.dependencyRefs.map(stableJson).sort(),
  });
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, entry: unknown) => entry && typeof entry === 'object' && !Array.isArray(entry)
    ? Object.fromEntries(Object.entries(entry).sort(([left], [right]) => left.localeCompare(right))) : entry);
}

type Value = NonNullable<SaveRequest['clarification']>;
type Domain = 'sleep'|'necessaryLearningOrContact'|'familyConflict';
type Protection = NonNullable<NonNullable<Value['protections']>['sleep']>;
export const domains = [{key:'sleep',label:'睡眠'},{key:'necessaryLearningOrContact',label:'必要的学习或联系'},{key:'familyConflict',label:'家庭冲突'}] as const;
const intents={OBSERVABLE_CHANGE:'希望看到具体变化',OBEDIENCE_ONLY:'只是希望孩子听话',DURATION_ONLY:'只是希望时长数字改变',UNSURE:'还没想清楚'} as const;
const reductions={YES:'是',NO:'否',UNSURE:'尚不确定'} as const;
export type ClarificationEdit = { sourceClarification?:Value; legacyBindings?:Partial<Record<Domain,{rowId:number;condition:string}>>; requestedBindings?:Partial<Record<Domain,'EDIT'|'EXPLICIT'>>; protectionOrigin?:Partial<Record<Domain,{index:number;condition:string;sharedRowId?:number}>>; statementVersion?:Value['statementVersion']; adoption?:V3['adoption']; realityChange?:V3['realityChange']; originalExpectation?:string; intent:''|Value['intent']; reduction:''|Value['reduction']; observableChange:string; protections: Partial<Record<Domain,Protection>> };
export const controlChoices={domains,intents:Object.entries(intents).map(([value,label])=>({value,label})),reductions:Object.entries(reductions).map(([value,label])=>({value,label}))};
export function editClarification(value?:Value):ClarificationEdit {
  return {observableChange:value?.observableChange??'',intent:value?.intent??'',reduction:value?.reduction??'',
    ...(value!==undefined?{sourceClarification:value}:{}),
    ...(value?.statementVersion?{statementVersion:value.statementVersion}:{}), ...(value?.statementVersion==='PERSONAL_GOAL_V3'?{adoption:value.adoption,...(value.realityChange?{realityChange:value.realityChange}:{})}:{}),
    ...(value?.originalExpectation!==undefined?{originalExpectation:value.originalExpectation}:{}),protections:{...value?.protections}};
}
export type ProtectionRow = {id:number;value:string;sourceIndex?:number};
export type GoalProtectionDraft = {answers:ClarificationEdit;conditionRows:ProtectionRow[]};
let nextProtectionRowId=0;
const makeProtectionRow=(value:string):ProtectionRow=>({id:++nextProtectionRowId,value});
export const goalDraftInputDefinitions = [
  { key: 'targetDescription', label: '你希望看到什么具体变化？' },
  { key: 'observationMethod', label: '你准备怎么观察这项变化？' },
  { key: 'observationWindow', label: '你准备观察多久？' },
  { key: 'parentActions', label: '你自己愿意做哪些事？' },
  { key: 'protectiveConditions', label: '还有哪些需要保留的保护条件？' },
  { key: 'reviewPoint', label: '你准备什么时候回顾？' },
] as const;
export type GoalDraftInput = { key:typeof goalDraftInputDefinitions[number]['key']; label:string; value:string; locked:boolean };
// A physical item is one actual authored array element, never a line of an aggregate.
export type GoalFormDraft = GoalProtectionDraft & {fields:GoalDraftInput[];actionRows:ProtectionRow[];actualValueText?:string;boolValue?:string;thresholdText?:string;clockOriginText?:string};
export function openGoalFormDraft(source?:SaveRequest):GoalFormDraft {
  const protectionDraft=openGoalProtectionDraft(source);
  const actionRows=(source?.parentActions??[]).map(value=>makeProtectionRow(value));
  const fields=goalDraftInputDefinitions.map(({key,label})=>{
    const value=key==='protectiveConditions'?protectionDraft.conditionRows.map(row=>row.value):source?.[key]??'';
    return {key,label,value:Array.isArray(value)?value.join('\n'):value,locked:false};
  });
  const r=protectionDraft.answers.realityChange,clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const fmt=(v:number|boolean|undefined)=>v===undefined?'':typeof v==='number'&&r?.measurement?.kind==='TIME_OF_DAY'?clock(v):String(v);
  return {...protectionDraft,fields,actionRows,actualValueText:fmt(r?.baseline?.value),boolValue:fmt(r?.baseline?.value),thresholdText:fmt(r?.comparison?.threshold),
    clockOriginText:r?.measurement?.clockOriginMinute===undefined?'':clock(r.measurement.clockOriginMinute)};
}
export function changeActionRows(rows:ProtectionRow[],mode:'add'|'edit'|'remove',rowId?:number,value?:string):ProtectionRow[] {
  if(mode==='add')return [...rows,makeProtectionRow('')];
  const position=rows.findIndex(row=>row.id===rowId);
  if(position<0)return rows;
  if(mode==='remove')return rows.filter((_,index)=>index!==position);
  if(typeof value!=='string'||value.length>2000||rows[position]?.value===value)return rows;
  return rows.map((row,index)=>index===position?{...row,value}:row);
}
export function actualRowValues(rows:ProtectionRow[]):string[] { return rows.filter(row=>row.value.trim()).map(row=>row.value); }
export function physicalValuesChanged(before:ProtectionRow[],after:ProtectionRow[]):boolean {
  return stableJson(actualRowValues(before))!==stableJson(actualRowValues(after));
}
export function collectGoalDraft(fields:GoalDraftInput[],answers:ClarificationEdit,conditionRows:ProtectionRow[],actionRows:ProtectionRow[]):DraftFields|undefined {
  const read=(key:GoalDraftInput['key'])=>fields.find(field=>field.key===key)?.value??'';
  // Reuse raw authorised scalar values exactly; validate non-blank, never normalise text the person did not edit.
  const targetDescription=read('targetDescription'),observationMethod=read('observationMethod'),observationWindow=read('observationWindow'),reviewPoint=read('reviewPoint');
  const parentActions=actualRowValues(actionRows);
  if(!targetDescription.trim()||targetDescription.length>4000||observationMethod.length>4000||observationWindow.length>2000||reviewPoint.length>2000||parentActions.some(value=>value.length>2000))return undefined;
  const extra=collectClarification(answers,conditionRows);if(!extra)return undefined;
  return {targetDescription,observationMethod,observationWindow,reviewPoint,parentActions,...extra};
}

/** Split only the same authorised Goal version's proved typed source positions.
 * Equal text alone never proves a row is owned by a domain. Legacy indices still
 * refer to the old general list and must not be reinterpreted as typed ownership.
 */
export function openGoalProtectionDraft(source?:Pick<SaveRequest,'clarification'|'protectiveConditions'>):GoalProtectionDraft {
  const answers=editClarification(source?.clarification);
  if(!source)return {answers,conditionRows:[]};
  const original=source.protectiveConditions;
  const typed=new Set<number>();
  const protectionOrigin:NonNullable<ClarificationEdit['protectionOrigin']>={};
  const legacy=new Set<number>();
  for(const {key} of domains){
    const p=answers.protections[key];
    if(p?.kind==='CONDITION'&&Number.isInteger(p.index)&&original[p.index]!==undefined)legacy.add(p.index);
    if(p?.kind==='PROVIDED'&&p.index!==undefined&&Number.isInteger(p.index)&&!!p.condition?.trim()&&original[p.index]===p.condition){
      typed.add(p.index);protectionOrigin[key]={index:p.index,condition:p.condition};
    }
  }
  const conditionRows:ProtectionRow[]=[];
  const remainingPositions=new Map<number,number>();
  original.forEach((condition,index)=>{
    if(!typed.has(index)||legacy.has(index)){
      remainingPositions.set(index,conditionRows.length);
      conditionRows.push({...makeProtectionRow(condition),sourceIndex:index});
    }
  });
  for(const {key} of domains){
    const origin=protectionOrigin[key];
    if(origin){const position=remainingPositions.get(origin.index);
      const row=position===undefined?undefined:conditionRows[position];
      if(row)protectionOrigin[key]={...origin,sharedRowId:row.id};
    }
  }
  const protections:ClarificationEdit['protections']={};
  const legacyBindings:NonNullable<ClarificationEdit['legacyBindings']>={};
  for(const {key} of domains){
    const p=answers.protections[key];
    if(!p)continue;
    if(p.kind==='PROVIDED'){
      const {index:_,...withoutIndex}=p;
      protections[key]=withoutIndex;
    }else if(p.kind==='CONDITION'){
      const current=remainingPositions.get(p.index);
      if(current!==undefined){
        const row=conditionRows[current]!;
        legacyBindings[key]={rowId:row.id,condition:row.value};
        protections[key]={kind:'CONDITION',index:current};
      }
    }else protections[key]=p;
  }
  return {answers:{...answers,protections,...(Object.keys(protectionOrigin).length?{protectionOrigin}:{}),
    ...(Object.keys(legacyBindings).length?{legacyBindings}:{})},conditionRows};
}

export function unadopt(c:ClarificationEdit):ClarificationEdit {
  return c.adoption==='DRAFT'?c:{...c,statementVersion:'PERSONAL_GOAL_V3',adoption:'DRAFT'};
}
/** Edit a single actual independent row; never reinterpret line breaks as array boundaries.
 * Legacy references follow only an unchanged exact row. Changes to others retain their identity.
 */
export function changeIndependentProtection(state:GoalProtectionDraft,mode:'add'|'edit'|'remove',rowId?:number,value?:string):GoalProtectionDraft {
  if(mode==='add')return {...state,conditionRows:[...state.conditionRows,makeProtectionRow('')]};
  const position=state.conditionRows.findIndex(r=>r.id===rowId);
  if(position<0)return state;
  if(mode==='edit'&&(typeof value!=='string'||value.length>2000||state.conditionRows[position]?.value===value))return state;
  const rows=mode==='remove'?state.conditionRows.filter((_,i)=>i!==position):
    state.conditionRows.map((r,i)=>i===position?{...r,value:value!}:r);
  const protections:ClarificationEdit['protections']={};
  const legacyBindings={...state.answers.legacyBindings};
  for(const {key} of domains){
    const p=state.answers.protections[key],binding=legacyBindings[key];
    if(binding){
      const current=rows.findIndex(row=>row.id===binding.rowId);
      // An edited original row temporarily loses its active selection, but retains
      // the only proved local identity. Restoring the exact same row/value restores
      // the old selection; removing the row destroys that authority permanently.
      if(current<0)delete legacyBindings[key];
      else if(rows[current]?.value===binding.condition)protections[key]={kind:'CONDITION',index:current};
    }else if(p&&p.kind!=='CONDITION')protections[key]=p;
  }
  const actualChange=physicalValuesChanged(state.conditionRows,rows)||stableJson(protections)!==stableJson(state.answers.protections);
  const bindingsChanged=stableJson(legacyBindings)!==stableJson(state.answers.legacyBindings??{});
  return {conditionRows:rows,answers:actualChange||bindingsChanged?{...(actualChange?unadopt(state.answers):state.answers),protections,
    ...(Object.keys(legacyBindings).length||state.answers.legacyBindings?{legacyBindings}:{})}:state.answers};
}

export function change(c:ClarificationEdit,field:string,key:string|undefined,value:string,conditions:ProtectionRow[]):ClarificationEdit {
  if(field==='observableChange' && value.length<=2000) return value===c.observableChange?c:{...unadopt(c),observableChange:value};
  if(field==='intent' && Object.prototype.hasOwnProperty.call(intents,value)) return value===c.intent?c:{...unadopt(c),intent:value as Value['intent']};
  if(field==='reduction' && Object.prototype.hasOwnProperty.call(reductions,value)) return value===c.reduction?c:{...unadopt(c),reduction:value as Value['reduction']};
  if(!domains.some(d=>d.key===key)) return c;
  const k=key as Domain,p=c.protections[k];let next:Protection|undefined;
  if(field==='bindCondition'&&p?.kind==='PROVIDED'&&!!p.condition?.trim()&&!c.protectionOrigin?.[k]&&!c.requestedBindings?.[k])
    return {...unadopt(c),requestedBindings:{...c.requestedBindings,[k]:'EXPLICIT'}};
  if(field==='reason' && p?.kind==='NOT_APPLICABLE' && value.length<=2000){
    if((p.reason??'')===value)return c;
    const initial=c.sourceClarification?.protections?.[k];
    next=value===''&&initial?.kind==='NOT_APPLICABLE'&&initial.reason===undefined?{kind:'NOT_APPLICABLE'}:{kind:'NOT_APPLICABLE',reason:value};
  }
  if(field==='na'){
    const initial=c.sourceClarification?.protections?.[k];
    next=p?.kind==='NOT_APPLICABLE'?p:initial?.kind==='NOT_APPLICABLE'&&initial.reason===undefined?{kind:'NOT_APPLICABLE'}:{kind:'NOT_APPLICABLE',reason:''};
  }
  if(field==='none') next={kind:'NONE'};
  if(field==='unknown') next={kind:'UNKNOWN'};
  if(field==='provided') next=p?.kind==='PROVIDED'?p:{kind:'PROVIDED'};
  if((field==='conditionText'||field==='caregiverAction'||field==='observation') && p?.kind==='PROVIDED' && value.length<=2000) {
    const part=field==='conditionText'?'condition':field;
    if((p[part]??'')===value)return c;
    const {index:_,[part]:oldValue,...withoutPart}=p;
    const initial=c.sourceClarification?.protections?.[k];
    next=value===''&&initial?.kind==='PROVIDED'&&initial[part]===undefined?withoutPart:{...withoutPart,[part]:value};
  }
  // Legacy selector events can at most preserve a draft; never constitute an adopted protection.
  if(field==='condition' && /^(0|[1-9]\d*)$/.test(value) && conditions[Number(value)]?.value.trim())
    next={kind:'CONDITION',index:Number(value)};
  if(!next||stableJson(next)===stableJson(p))return c;
  const requestedBindings={...c.requestedBindings};
  // An explicit domain selection supersedes any previous reversible legacy link;
  // no later text edit may silently recreate it. A legacy event must choose the actual row.
  const legacyBindings={...c.legacyBindings};
  if(next.kind==='CONDITION'){const row=conditions[next.index]!;legacyBindings[k]={rowId:row.id,condition:row.value};}
  else delete legacyBindings[k];
  if(next.kind!=='PROVIDED')delete requestedBindings[k];
  else if(field==='conditionText'){
    const initial=c.sourceClarification?.protections?.[k];
    if(!next.condition?.trim()||(initial?.kind==='PROVIDED'&&initial.index===undefined&&initial.condition===next.condition&&requestedBindings[k]!=='EXPLICIT'))delete requestedBindings[k];
    else if(requestedBindings[k]!=='EXPLICIT')requestedBindings[k]='EDIT';
  }
  return {...unadopt(c),...(Object.keys(requestedBindings).length||c.requestedBindings?{requestedBindings}:{}),
    ...(Object.keys(legacyBindings).length||c.legacyBindings?{legacyBindings}:{}),protections:{...c.protections,[k]:next}};
}
export function collectClarification(c:ClarificationEdit, rows:ProtectionRow[]):{clarification?:Value;protectiveConditions:string[]}|undefined {
  const {intent,reduction,observableChange,originalExpectation}=c;
  const protections:NonNullable<Value['protections']>={};
  // Physical entries retain existing positions when possible; new rows are appended.
  // References follow the entry object rather than a string or a guessed line.
  type Entry={value:string;slot?:number;originSlot?:number;unchanged?:boolean};
  const independent:Entry[]=[],typed:Entry[]=[];
  const entryByRowId=new Map<number,Entry>();
  const bindingByDomain:Partial<Record<Domain,Entry>>={};
  for(const row of rows){
    if(row.value.length>2000)return undefined;
    if(row.value.trim()){
      const entry:Entry={value:row.value,...(row.sourceIndex!==undefined?{slot:row.sourceIndex}:{})};
      independent.push(entry);entryByRowId.set(row.id,entry);
    }
  }
  const typedGroups=new Map<string,Entry>();
  for (const {key} of domains) {
    const p=c.protections[key],legacyBinding=c.legacyBindings?.[key];
    if(legacyBinding){
      const entry=entryByRowId.get(legacyBinding.rowId);
      if(entry&&entry.value===legacyBinding.condition){bindingByDomain[key]=entry;protections[key]={kind:'CONDITION',index:0};}
      continue;
    }
    if(!p||p.kind==='CONDITION')continue;
    if(p.kind!=='PROVIDED'){protections[key]=p;continue;}
    const {index:_,...partial}=p;const condition=partial.condition;
    protections[key]=partial;
    if(!condition?.trim())continue;
    const origin=c.protectionOrigin?.[key];
    // A previously unbound partial draft stays unbound when other fields are changed.
    // Only actual author input of this condition, or the separate explicit bind control, creates a new physical item.
    if(!origin&&!c.requestedBindings?.[key])continue;
    const shared=origin?.sharedRowId===undefined?undefined:entryByRowId.get(origin.sharedRowId);
    // Only an actual known former shared physical source is reused as independent.
    if(origin?.condition===condition&&shared?.value===condition){bindingByDomain[key]=shared;continue;}
    const group=origin?'original:'+origin.index+':'+condition:'new:'+condition;
    let entry=typedGroups.get(group);
    if(!entry){entry={value:condition,...(origin?{originSlot:origin.index,unchanged:origin.condition===condition}:{})};typed.push(entry);typedGroups.set(group,entry);}
    bindingByDomain[key]=entry;
  }
  // An unchanged owner of an old position wins over a changed owner of that same
  // former shared position. If nobody else keeps it, a replacement can reuse it.
  const reserved=new Set(independent.flatMap(e=>e.slot===undefined?[]:[e.slot]));
  for(const unchanged of [true,false]){
    for(const entry of typed){
      if(entry.slot!==undefined||entry.unchanged!==unchanged||entry.originSlot===undefined||reserved.has(entry.originSlot))continue;
      entry.slot=entry.originSlot;reserved.add(entry.slot);
    }
  }
  const entries=[...independent,...typed];
  const ordered=[...entries.filter(e=>e.slot!==undefined).sort((a,b)=>a.slot!-b.slot!),...entries.filter(e=>e.slot===undefined)];
  const positions=new Map(ordered.map((entry,index)=>[entry,index]));
  for(const {key} of domains){
    const p=protections[key],entry=bindingByDomain[key];
    if(entry&&(p?.kind==='PROVIDED'||p?.kind==='CONDITION')){
      const index=positions.get(entry);if(index===undefined)return undefined;
      protections[key]={...p,index};
    }
  }
  const all=ordered.map(entry=>entry.value);
  const answered=Object.keys(protections).length>0;
  return {clarification:{
    statementVersion:'PERSONAL_GOAL_V3',adoption:c.adoption??'DRAFT',...(c.realityChange?{realityChange:c.realityChange}:{}),...(intent?{intent}:{}),...(reduction?{reduction}:{}),
    ...(observableChange!==''||c.sourceClarification?.observableChange!==undefined?{observableChange}:{}),...(originalExpectation!==undefined?{originalExpectation}:{}),
    ...(answered||c.sourceClarification?.protections!==undefined?{protections}:{})
  },protectiveConditions:all};
}
// Mechanical local checklist aligned with the exact integrated V3 contract
// (BE goal-runtime.ts goalClarificationReady/observationReady). It does not
// classify natural language or confer authority: the server still validates
// the actual source, meaning, rights, provenance, and exact-version decision.
const actualRequiredGoalText=(value:string|undefined):boolean=>{
 const visible=(value??'').replace(/[\p{Default_Ignorable_Code_Point}\p{Cc}]/gu,'').replace(/^[\p{White_Space}\p{Punctuation}]+|[\p{White_Space}\p{Punctuation}]+$/gu,'');
 return visible!==''&&visible!=='无';
};
export function localFormalGoalReady(fields:DraftFields,requireDigitalProtections=true):boolean{
 const c=v3(fields.clarification),conditions=fields.protectiveConditions;
 const boundedText=(v:string|undefined,max=2000)=>v===undefined||typeof v==='string'&&v.length<=max;
 if(!c||!boundedText(c.originalExpectation,4000)||!boundedText(c.observableChange)||c.adoption!=='ADOPTED'||!['YES','NO'].includes(c.reduction??'')||!conditions.length||!fields.parentActions.length||
   ![fields.targetDescription,fields.observationMethod,fields.observationWindow,fields.reviewPoint,...fields.parentActions,...conditions].every(actualRequiredGoalText))return false;
 if(Object.values(c.protections??{}).some(p=>!p||p.kind==='PROVIDED'&&![p.condition,p.caregiverAction,p.observation].every(v=>boundedText(v))||p.kind==='NOT_APPLICABLE'&&!boundedText(p.reason)))return false;
 if(requireDigitalProtections&&!domains.every(({key})=>{const p=c.protections?.[key];return p?.kind==='PROVIDED'
   ? Number.isInteger(p.index)&&p.index!==undefined&&p.index>=0&&p.index<conditions.length&&conditions[p.index]===p.condition&&[p.condition,p.caregiverAction,p.observation].every(actualRequiredGoalText)
   : p?.kind==='NOT_APPLICABLE'&&actualRequiredGoalText(p.reason);}))return false;
 return hasAdoptableReality(c.realityChange);
}
export function attemptGoalAdoption<D extends V3PanelDraft>(panel:object,draft:D):{draft:D;notice:string}{
 const target=draft.fields.find(f=>f.key==='targetDescription'),v=draft.answers.observableChange;
 if(!target)return {draft,notice:'请核对填写内容。'};
 const candidate={...draft,answers:{...draft.answers,originalExpectation:draft.answers.originalExpectation??target.value,statementVersion:'PERSONAL_GOAL_V3' as const,adoption:'ADOPTED' as const},
   fields:draft.fields.map(f=>f.key==='targetDescription'&&v.trim()?{...f,value:v}:f)};
 const body=collectGoalDraft(candidate.fields,candidate.answers,candidate.conditionRows,candidate.actionRows);
 if(!body||!localFormalGoalReady(body))return {draft:retireGoalAdoptionSelection(panel,{...draft,answers:unadopt(draft.answers)}),notice:'尚有目标要求待补充。可以继续填写，或由你选择仅保存未确认草稿。'};
 // Adoption can align the displayed target with the selected change, but
 // a still-quoted value remains owned by that source until formal SAVE.
 // Its independent original field and any copied default expectation must
 // retire separately if the source is subsequently withdrawn.
 const memo=formSources.get(panel);
 if(memo&&memo.targetCopy&&target.value===memo.targetCopy.copied&&draft.answers.originalExpectation===undefined){
   memo.fieldBefore??={};memo.fieldBefore.originalExpectation??=ownDraft(draft);
 }
 if(memo&&v.trim()&&target.value!==v){
   if(memo.fieldBefore?.desiredChange) memo.targetCopy={before:memo.targetCopy?.before??target.value,copied:v};
   else if(memo.targetCopy){delete memo.targetCopy;memo.targetAuthored=true;}
 }
 return {draft:candidate,notice:'已核对本版填写内容；还未保存或正式确认。'};
}
export function describeClarification(c:Value|undefined,conditions:string[],confirmation:'unconfirmed'|'current'|'previous'='unconfirmed'):string {
  if(!c)return '尚未填写，可以另存一版补充。';
  const protections=domains.map(d=>{
    const p=c.protections?.[d.key];
    const answer=!p?'尚未填写':p.kind==='CONDITION'?'旧草稿尚待补充：'+(conditions[p.index]??'尚未核实'):
      p.kind==='NONE'?'尚无保护措施':p.kind==='UNKNOWN'?'尚不明确':p.kind==='NOT_APPLICABLE'?'本人认为不适用：'+(p.reason??'尚未说明原因'):
      '保护：'+(p.condition??'尚未填写')+'；本人怎么做：'+(p.caregiverAction??'尚未填写')+'；怎样观察：'+(p.observation??'尚未填写');
    return d.label+'：'+answer;
  });
  return [
    ...(c.originalExpectation!==undefined?['原期待：'+c.originalExpectation]:[]),
    c.intent?intents[c.intent]:'尚未选定目标原意',c.observableChange??'尚未说明具体生活变化',
    '是否以减少时长为目标：'+(c.reduction?reductions[c.reduction]:'尚未作答'),
    v3(c)?.adoption==='ADOPTED'?'本人已核对采用这版本人观察；'+(confirmation==='current'?'这一版目标已确认。':confirmation==='previous'?'该版曾确认，需核对当前版本。':'尚需单独确认目标'):c.statementVersion==='PERSONAL_GOAL_V2'?'历史版本的目标说明':'本人尚未采用为正式目标',
    ...describeReality(v3(c)?.realityChange),
    ...protections].join('\n');
}
export function revisionChangesBaseline(source:SaveRequest,fields:DraftFields):boolean {
  return fields.targetDescription!==source.targetDescription || fields.observationMethod!==source.observationMethod || fields.observationWindow!==source.observationWindow;
}

type Revision=Extract<GoalDraft,{kind:'revision'}>;
type V3=Extract<Value,{statementVersion:'PERSONAL_GOAL_V3'}>;
type Reality=NonNullable<V3['realityChange']>;
const v3=(v:Value|undefined)=>v?.statementVersion==='PERSONAL_GOAL_V3'?v:undefined;
type Baseline=NonNullable<Reality['baseline']>;
type Provenance=NonNullable<Reality['provenance']>;
export type RevisionRetry={basis:Revision;fields:DraftFields;key:string;original?:OriginalBaseline|undefined;selection?:SelectedObservation|undefined;request?:SaveRequest};
export type CurrentObservation=Extract<NonNullable<CurrentGoal['ownCurrentObservation']>,{state:'AVAILABLE'}>;
type SourceText={id:string;content:string;recordedAt:string};
export type SelectionAction=NonNullable<SaveRequest['currentObservationSelection']>['action'];
export type SelectedObservation={item:CurrentObservation;action:SelectionAction};
const scopesEqual=(a:Revision|undefined,b:Revision)=>!!a&&a.caseVersion===b.caseVersion&&a.formulationId===b.formulationId
  &&a.formulationVersion===b.formulationVersion&&a.goalId===b.goalId&&a.goalVersion===b.goalVersion
  &&contractFingerprint(a.source)===contractFingerprint(b.source);
export async function readCurrentObservation(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator,basis:Revision,
  which:'PENDING'|'ADOPTED',signal:TransportSignal,lost?:()=>void,onIssue?:(issue:CurrentReadIssue)=>void):Promise<CurrentObservation|undefined>{
  if(context.readOnly||signal.cancelled)return;
  let issue:CurrentReadIssue|undefined;const current=await createJourney(transport).readAuthorisedCurrent(context,signal,true,value=>{issue=value;onIssue?.(value);});
  if(signal.cancelled)return;if(current.kind==='unknown'){if(issue==='denied')lost?.();else if(!issue)onIssue?.('uncertain');return;}if(current.kind!=='current'||current.status!=='OPEN'||current.phase!=='GOALS'||current.caseId!==locator.caseId||current.version!==basis.caseVersion){lost?.();return;}
  const res=await transport.request('/api/v1/cases/{id}/goals/current','get',{bearerToken:context.bearerToken,signal,pathParams:{id:locator.caseId},classifyReadFailure:true,
    query:{observationForGoalId:basis.goalId,observationForGoalVersion:basis.goalVersion,observationKind:which}});
  if(signal.cancelled)return;if(res.kind!=='data'){const issue=currentReadIssue(res);onIssue?.(issue);if(issue==='denied')lost?.();return;}if(res.data.caseId!==locator.caseId||res.data.caseVersion!==basis.caseVersion){lost?.();return;}
  const exact=project(res.data,context,true,false).draft, row=res.data.ownCurrentObservation;
  if(exact?.kind!=='revision'||!scopesEqual(exact,basis)){lost?.();return;}
  if(!row||!['AVAILABLE','UNAVAILABLE'].includes(row.state)){onIssue?.('uncertain');return;}
  if(row.state!=='AVAILABLE'||row.kind!==which||row.caseId!==locator.caseId||
    row.caseVersion!==basis.caseVersion||row.goalId!==basis.goalId||row.goalVersion!==basis.goalVersion||row.formulationId!==basis.formulationId||
    row.formulationVersion!==basis.formulationVersion||!row.content.trim()||(which==='PENDING'&&row.proof.kind!=='DIRECT'))return;
  return row;
}
export type ObservationCommand={basis:Revision;text:string;key:string;replace?:CurrentObservation};
type ObservationDisposition='recorded'|'changed'|'unknown'|'denied'|'rejected'|'unsubmitted';
// Both M1 observation commands cross the same boundary. Temporary or
// unverifiable GETs and locally rejected writes have not been dispatched;
// unknown is reserved for a write handed to the transport platform.
export function observationPreflightDisposition(snapshot:Snapshot,exact:boolean,issue?:CurrentReadIssue):'denied'|'changed'|'unsubmitted'|undefined{
  if(snapshot.view.kind==='unavailable'||issue==='denied')return 'denied';
  if(snapshot.readIssue==='conflict'||issue==='conflict')return 'changed';
  if(snapshot.view.kind==='failed'||issue!==undefined)return 'unsubmitted';
  if(!exact)return 'changed';
}
export function goalMutationDisposition(result:{kind:string;status?:number;error?:unknown},dispatched:boolean,successStatus:number):ObservationDisposition{
  if(!dispatched)return 'unsubmitted';
  if(result.kind==='http'&&[401,403,404].includes(result.status??0))return 'denied';
  if(result.kind==='http'&&result.status===409)return 'changed';
  if(result.kind==='http'&&result.status===422&&typeof result.error==='object'&&result.error!==null&&'code'in result.error&&result.error.code==='VALIDATION_ERROR')return 'rejected';
  return result.kind==='data'&&result.status===successStatus?'recorded':'unknown';
}
export function observationWriteDisposition(result:{kind:string;status?:number;error?:unknown},dispatched:boolean):ObservationDisposition{
 return goalMutationDisposition(result,dispatched,201);
}
export function definiteGoalInputRefusal(result:{kind:string;status?:number;error?:unknown},dispatched:boolean):boolean{
 return dispatched&&result.kind==='http'&&typeof result.error==='object'&&result.error!==null&&'code'in result.error&&
   (result.status===409&&result.error.code==='CASE_PHASE_CONFLICT'||result.status===422&&result.error.code==='VALIDATION_ERROR');
}
const temporarilyUnreadableGoal=(s:Snapshot)=>s.view.kind==='failed'&&s.readIssue!=='conflict';
export async function recordCurrentObservation(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator,
  command:ObservationCommand,signal:TransportSignal,onDispatch?:()=>void):Promise<{row?:CurrentObservation;status:ObservationDisposition}>{
  const {basis,text,key,replace}=command;
  if(context.readOnly)return {status:'denied'};
  if(!text.trim()||text.length>8000||!/^[a-f0-9]{32}$/.test(key))return {status:'unsubmitted'};
  const fresh=await readUnderstandingGoal(transport,context,locator,signal),exact=fresh.draft;
  if(signal.cancelled)return {status:'unsubmitted'};
  const preflight=observationPreflightDisposition(fresh,exact?.kind==='revision'&&scopesEqual(exact,basis));
  if(preflight)return {status:preflight};
  if(replace&&(replace.kind!=='PENDING'||replace.proof.kind!=='DIRECT'||replace.goalId!==basis.goalId||replace.goalVersion!==basis.goalVersion||replace.caseVersion!==basis.caseVersion))return {status:'changed'};
  const selection=replace?.proof.kind==='DIRECT'?{action:'REPLACE_PENDING' as const,expectedSelectionToken:replace.proof.selectionToken}:{action:'RECORD_IF_NONE' as const};
  let dispatched=false;
  const result=await transport.request('/api/v1/cases/{id}/messages','post',{bearerToken:context.bearerToken,signal,pathParams:{id:locator.caseId},
    onWriteDispatch:()=>{dispatched=true;onDispatch?.();},
    header:{'If-Match':`"case-v${basis.caseVersion}"` as const,'Idempotency-Key':key},body:{mode:'CURRENT_GOAL_OBSERVATION',expectedCaseVersion:basis.caseVersion,
      formulationId:basis.formulationId,formulationVersion:basis.formulationVersion,goalId:basis.goalId,goalVersion:basis.goalVersion,selection,content:text}},{currentGoalObservation:true});
  if(signal.cancelled)return {status:dispatched?'unknown':'unsubmitted'};
  const disposition=observationWriteDisposition(result,dispatched);
  if(disposition!=='recorded')return {status:disposition};
  if(result.kind!=='data'||result.status!==201||result.data.caseId!==locator.caseId)return {status:'unknown'};
  let lost=false;const row=await readCurrentObservation(transport,context,locator,basis,'PENDING',signal,()=>{lost=true;});
  if(lost)return {status:'denied'};
  if(signal.cancelled)return {status:'unknown'};
  return row&&row.messageId===result.data.id&&row.recordedAt===result.data.recordedAt&&row.content===text?{row,status:'recorded'}:{status:'unknown'};
}
type Span={start:number;end:number};
type PickKey='desiredChange'|'reportClause'|'windowSpan'|'contextSpan'|'eventSpan'|'valueSpan'|keyof Provenance;
export const quoteChoices=[
  ['desiredChange','用之前已经说清的原话填写希望的变化'],['reportClause','整段实际观察'],['windowSpan','既往观察期间'],['contextSpan','观察的情境'],['eventSpan','观察到的事件'],['valueSpan','完整实际值和单位'],
  ['recognizer','原话中的辨认线索'],['observationMethod','原话中的观察方法'],['parentAction','用原话作第一项本人行动（保留原有行动）'],['originalExpectation','原来表达的诉求'],
  ['observationWindow','原话中的未来观察窗'],['reviewPoint','原话中的复盘点'],
].map(([value,label])=>({value,label}));
export function signedSourceSlice(raw:string,first:number,last:number,role?:string):{span:Span;text:string}|undefined{
  const chars=Array.from(raw);
  if(!Number.isInteger(first)||!Number.isInteger(last)||first<0||last<first||last>=chars.length)return;
  const text=chars.slice(first,last+1).join('');
  if(role==='reportClause'&&/[。；;！？!?\n\r]/u.test(text))return;
  if(!text.trim()||/[\uD800-\uDFFF]/u.test(text))return;
  const digit=(s:string|undefined)=>!!s&&/[\p{Nd}零〇一二三四五六七八九十百千万两]/u.test(s);
  if(role==='valueSpan'&&(digit(chars[first-1])&&digit(chars[first])||digit(chars[last])&&digit(chars[last+1])))return;
  return {span:{start:first,end:last+1},text};
}
export type EditorSource={content:string;recordedAt:string;page:number;glyphs:{position:number;letter:string}[];canNext:boolean;
  kind:'FIRST'|'ORIGINAL'|'PENDING'|'ADOPTED';writable:boolean;role?:PickKey|undefined;anchor?:number|undefined;selected?:string|undefined;selectedSpan?:Span;action?:SelectionAction;selectionNotice?:string|undefined};
export const sourceView=(s:SourceText,kind:EditorSource['kind'],writable:boolean,page=0):EditorSource=>{
  const cp=Array.from(s.content),offset=Math.max(0,Math.min(Math.floor((cp.length-1)/80),page))*80;
  return {content:s.content,recordedAt:s.recordedAt,page:offset/80,kind,writable,canNext:offset+80<cp.length,
    glyphs:cp.slice(offset,offset+80).map((letter,i)=>({letter,position:offset+i}))};
};
export const measureChoices={
  who:[['SELF','我本人'],['ASSESSMENT_TARGET','孩子'],['SELF_AND_TARGET','我和孩子']],
  kind:[['EVENT_COUNT','数发生次数／天数／项数'],['OCCURRENCE','有没有发生'],['TIME_OF_DAY','当地时刻'],['DURATION','持续多久']],
  countUnit:[['TIMES','次'],['DAYS','天'],['ITEMS','项']], unit:[['MINUTE','分钟'],['SECOND','秒']],
  direction:[['INCREASE','增加'],['DECREASE','减少'],['EARLIER','更早'],['LATER','更晚'],['BECOME_PRESENT','变为发生'],['BECOME_ABSENT','变为未发生'],['TARGET','到达具体值']],
  bool:[['true','发生了'],['false','没有发生']],
};
export const visibleMeasureChoices=Object.fromEntries(Object.entries(measureChoices).map(([key,pairs])=>[key,pairs.map(([value,label])=>({value,label}))]));
function describeReality(r:Reality|undefined):string[]{
  if(!r)return [];
  const label=(options:string[][],key:string|undefined)=>options.find(pair=>pair[0]===key)?.[1]??'尚未明确';
  const m=r.measurement,b=r.baseline,c=r.comparison,v=b?.value;
  const clock=(minutes:number)=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  const quantity=(x:number|boolean|undefined)=>x===undefined?'尚未明确':typeof x==='boolean'?(x?'发生':'未发生'):m?.kind==='TIME_OF_DAY'?clock(x):
    String(x)+(m?.kind==='EVENT_COUNT'?label(measureChoices.countUnit,m.countUnit):m?.kind==='DURATION'?label(measureChoices.unit,m.unit):'');
  return [`现实变化：${label(measureChoices.who,r.definition?.who)}；${r.definition?.context??'情境待补'}；${r.definition?.event??'事件待补'}；${r.definition?.recognizer??'辨认线索待补'}`,
    `既往观察期间：${b?.reportWindow??'待补'}；实测：${quantity(v)}；计量方法：${label(measureChoices.kind,m?.kind)}`,
    ...(m?.episodeStart||m?.episodeEnd?[`计量起止：${m.episodeStart??'尚未明确'} → ${m.episodeEnd??'尚未明确'}`]:[]),
    ...(m?.clockOriginMinute!==undefined?['一天的界点：'+clock(m.clockOriginMinute)]:[]),
    '之后希望：'+(c?.direction==='TARGET'?'达到 '+quantity(c.threshold):label(measureChoices.direction,c?.direction))];
}
export type V3PanelDraft=GoalFormDraft&{stage:'editing'|'considering'|'deferred';sourceUI?:EditorSource|null;actualValueText?:string;thresholdText?:string;clockOriginText?:string;boolValue?:string;currentNote?:string;replacement?:boolean;observationPending?:boolean;observationCorrection?:'RECORD'|'REPLACE'|null;sourceReading?:boolean;manualBaselineValue?:boolean;actualValueAuthored?:boolean;manualBaselineSpans?:{context?:boolean;event?:boolean}};
type SourceDraft=V3PanelDraft&{original?:OriginalBaseline|null;acceptedOriginal?:boolean};
type SourceRead={ui:EditorSource|null;original:OriginalBaseline|null;acceptedOriginal:boolean;authorSignature:string;measureSignature:string;adoption:ClarificationEdit['adoption'];authoredVersion:number;measurementVersion:number};
type SourceMemo={source?:SourceText;row?:CurrentObservation;selection?:SelectedObservation;picked?:GoalFormDraft;fieldBefore?:Partial<Record<PickKey,GoalFormDraft>>;baselineBefore?:GoalFormDraft;switchedBefore?:GoalFormDraft;authoredFields?:string[];targetCopy?:{before:string;copied:string};targetAuthored?:boolean;autoCount?:{reportClause:Span;valueSpan:Span;value:number};quotedActions?:ProtectionRow[];authoredVersion?:number;measurementVersion?:number;reading?:SourceRead};
export const formSources=new WeakMap<object,SourceMemo>();
export function clearGoalSources(panel:object){formSources.delete(panel);}
export function installSource(panel:object,source:SourceText,kind:EditorSource['kind'],row?:CurrentObservation):EditorSource{
  formSources.set(panel,{source,...(row?{row}:{})});return sourceView(source,kind,row?.proof.kind!=='RESPONSIBILITY_SUCCESSOR');
}
const measureIdentity=(r:Reality|undefined)=>stableJson([r?.definition,r?.measurement,r?.baseline]);
// Reading a source is not an edit. Hide the stale disclosure and its controls,
// but leave the person's current editable draft in place throughout the read.
// The stamp owns the prior source only until the latest matching response.
const authorSignature=(d:SourceDraft)=>stableJson([d.fields,d.answers,d.conditionRows,d.actionRows,d.actualValueText,d.boolValue,d.thresholdText,d.clockOriginText]);
// Actual authored edits take ownership of their field, even if the person later
// types the former source's exact text. Gesture/value equality alone cannot
// reconstruct source ownership. Stamps are the active memo during delayed reads.
export function markGoalSourceAuthored(panel:object,field?:string,rowId?:number):void{
 const memo=formSources.get(panel);if(!memo)return;
 memo.authoredVersion=(memo.authoredVersion??0)+1;
 if(field==='measurement'||field==='actualValue'||field==='measurementShape'||field==='context'||field==='event'||field==='recognizer')memo.measurementVersion=(memo.measurementVersion??0)+1;
 if(field==='targetDescription'){memo.targetAuthored=true;delete memo.targetCopy;}
 if(field==='actualValue'||field==='measurementShape')delete memo.autoCount;
 const key=field==='observableChange'?'desiredChange':field;
 if(key&&!memo.authoredFields?.includes(key))memo.authoredFields=[...(memo.authoredFields??[]),key];
 if(key&&memo.fieldBefore)delete memo.fieldBefore[key as PickKey];
 if(rowId!==undefined&&memo.quotedActions)memo.quotedActions=memo.quotedActions.filter(r=>r.id!==rowId);
}
const adoptingAction=(action:SelectionAction|undefined)=>action==='ADOPT_PENDING'||action==='CARRY_ADOPTED';
function withoutAdoptingAction(ui:EditorSource|null|undefined):EditorSource|null|undefined{
 if(!ui||!adoptingAction(ui.action))return ui;const {action:_,...rest}=ui;return rest;
}
function retireGoalAdoptionSelection<D extends V3PanelDraft>(panel:object,d:D):D{
 const memo=formSources.get(panel);
 if(adoptingAction(memo?.selection?.action)&&memo)delete memo.selection;
 if(memo?.reading&&adoptingAction(memo.reading.ui?.action))memo.reading.ui=withoutAdoptingAction(memo.reading.ui)??null;
 if(!d.sourceUI||!adoptingAction(d.sourceUI.action))return d;
 return {...d,sourceUI:withoutAdoptingAction(d.sourceUI)??null};
}
export function applyAuthoredGoalEdit<D extends V3PanelDraft>(panel:object,d:D,field?:string,rowId?:number):D{
 markGoalSourceAuthored(panel,field,rowId);
 return retireGoalAdoptionSelection(panel,d);
}
const ownDraft=(d:SourceDraft):GoalFormDraft=>({fields:d.fields,actionRows:d.actionRows,conditionRows:d.conditionRows,answers:d.answers});
export function beginGoalSourceRead<D extends SourceDraft>(panel:object,d:D):{stamp:SourceMemo;draft:D}{
  const old=formSources.get(panel);
  const reading=old?.reading??{ui:d.sourceUI??null,original:d.original??null,acceptedOriginal:!!d.acceptedOriginal,
    authorSignature:authorSignature(d),measureSignature:measureIdentity(d.answers.realityChange),adoption:d.answers.adoption,authoredVersion:old?.authoredVersion??0,measurementVersion:old?.measurementVersion??0};
  const stamp:SourceMemo={...old,reading};formSources.set(panel,stamp);
  return {stamp,draft:{...d,sourceReading:true,sourceUI:null,original:null,acceptedOriginal:false,replacement:false}};
}
function resumeSameSource<D extends SourceDraft>(panel:object,stamp:SourceMemo,d:D):D{
  const {reading,...memo}=stamp;
  let ui=reading?.ui??null;
  // A real change to the evidence or adoption must not reinstate a previously
  // selected adoption. Review-only gestures never re-adopt the goal.
  if(memo.selection&&['ADOPT_PENDING','CARRY_ADOPTED'].includes(memo.selection.action)&&
    (reading?.measureSignature!==measureIdentity(d.answers.realityChange)||reading.adoption!==d.answers.adoption||reading.measurementVersion!==(stamp.measurementVersion??0))){
    delete memo.selection;
    if(ui){const {action:_,...withoutAction}=ui;ui=withoutAction;}
  }
  if(!memo.selection&&adoptingAction(ui?.action))ui=withoutAdoptingAction(ui)??null;
  formSources.set(panel,memo);
  return {...d,sourceReading:false,sourceUI:ui,replacement:false};
}
export function finishNewSourceRead<D extends SourceDraft>(panel:object,_stamp:SourceMemo,d:D):D{
 // Retirement is based on field ownership, not whether a value changed during
 // the network wait. The same retirement applies to writes, defer and leaving.
 const clean=leaveSourceEditor(panel,d,'warm');
 return {...clean,sourceReading:false,replacement:false};
}
export function finishOriginalSourceRead<D extends SourceDraft>(panel:object,stamp:SourceMemo,d:D,source?:OriginalBaseline):D{
  if(source&&stamp.reading?.original&&stableJson(source)===stableJson(stamp.reading.original)){
    const next=resumeSameSource(panel,stamp,d);
    return {...next,original:source,acceptedOriginal:stamp.reading.acceptedOriginal&&authorSignature(d)===stamp.reading.authorSignature&&stamp.reading.authoredVersion===(stamp.authoredVersion??0)};
  }
  return {...finishNewSourceRead(panel,stamp,d),original:source??null,acceptedOriginal:false};
}
export function finishFirstSourceRead<D extends SourceDraft>(panel:object,stamp:SourceMemo,d:D,source:SourceText):D{
  const same=stamp.reading?.ui?.kind==='FIRST'&&stamp.source&&stamp.source.id===source.id&&stamp.source.content===source.content&&stamp.source.recordedAt===source.recordedAt;
  return same?resumeSameSource(panel,stamp,d):{...finishNewSourceRead(panel,stamp,d),sourceUI:installSource(panel,source,'FIRST')};
}
const prior=(span:Span)=>({kind:'PRIOR_OWN_SOURCE' as const,span});
const typed={kind:'THIS_SAVE'} as const;
function asV3(a:ClarificationEdit,r:Reality):ClarificationEdit{return {...unadopt(a),realityChange:r};}
const sameSpan=(a:Span|undefined,b:Span|undefined)=>!!a&&!!b&&a.start===b.start&&a.end===b.end;
const withinSpan=(part:Span,whole:Span)=>whole.start<=part.start&&part.end<=whole.end;
function simpleFirstCount(raw:string,clause:Span|undefined,span:Span|undefined,measurement:Reality['measurement']):number|undefined{
  if(measurement?.kind!=='EVENT_COUNT'||measurement.countUnit!=='TIMES'||!clause||!span||clause.end!==span.end||clause.start>=span.start)return;
  // This is the existing narrowly mechanical copy of one complete, explicit
  // count; everything else remains the existing editor/server validation.
  const chars=Array.from(raw),text=chars.slice(span.start,span.end).join('');
  const match=/^([0-9]{1,9}|[零一二三四五六七八九两])次$/u.exec(text);
  const before=chars.slice(clause.start,span.start).join('').trimEnd(),after=chars.slice(span.end).join('').trimStart();
  if(!match||/[0-9零一二三四五六七八九十百千万亿两半.,:~～至到、/／点+－-]$/u.test(before)||
     /(约|大概|左右|近|不到|超过|至少|不足|接近|不是|并非|是不是|是否)$/u.test(before)||
     /^(多|余|左右|上下|以上|以下|以内|之间|出头|吗|[~～至到-])/u.test(after))return;
  const token=match[1]!;
  return /^[0-9]+$/u.test(token)?Number(token):token==='两'?2:'零一二三四五六七八九'.indexOf(token);
}
export function pickSource<D extends V3PanelDraft>(panel:object,d:D,pos:number):D|undefined{
  const ui=d.sourceUI,src=formSources.get(panel)?.source;
  if(!ui||!src||src.content!==ui.content||!ui.writable||!ui.role||!ui.glyphs.some(g=>g.position===pos))return;
  if(ui.anchor==null)return {...d,sourceUI:{...ui,anchor:pos,selected:undefined,selectionNotice:undefined}};
  const q=signedSourceSlice(src.content,ui.anchor,pos,ui.role);
  const memo=formSources.get(panel)!;
  const r:Reality={...d.answers.realityChange};
  const first=ui.kind==='FIRST',k=ui.role;
  const previous=r.baseline;
  const auto=memo.autoCount;
  const autoOwned=!!(first&&auto&&!d.actualValueAuthored&&previous?.ref?.id===src.id&&previous.recordedAt===src.recordedAt&&
    sameSpan(previous.reportClause,auto.reportClause)&&sameSpan(previous.valueSpan,auto.valueSpan)&&previous.value===auto.value);
  // Failed selection never leaves the previously inferred value vouching
  // for the new incomplete selection. A person's own input stays editable.
  if(!q){
    const {selectedSpan:_,...rest}=ui;
    const sourceUI={...rest,anchor:undefined,selected:'未选中完整片段，请重新点选起止。',selectionNotice:undefined};
    if(first&&(k==='reportClause'||k==='valueSpan')&&previous?.valueSpan){
      const baseline={...previous};delete baseline.valueSpan;
      if(autoOwned)delete baseline.value;
      delete memo.autoCount;
      return retireGoalAdoptionSelection(panel,{...d,answers:asV3(d.answers,{...r,baseline}),...(autoOwned?{actualValueText:'',boolValue:'',manualBaselineValue:false}:{}),sourceUI});
    }
    return {...d,sourceUI};
  }
  const switched=!!previous?.ref&&(previous.ref.id!==src.id||previous.recordedAt!==src.recordedAt);
  const previousValue=previous?.value;const b:Baseline=switched?(d.manualBaselineValue&&previousValue!==undefined?{value:previousValue}:{}):{...previous},prov={...r.provenance};
  if(switched){r.baseline=b;for(const key of Object.keys(prov) as (keyof Provenance)[])if(prov[key]?.kind==='PRIOR_OWN_SOURCE')delete prov[key];}
  let fields=d.fields,actionRows=d.actionRows,answers=d.answers;
  let copiedCount:number|undefined,clearedAuto=switched&&autoOwned,selectionNotice:string|undefined;
  const clearCountBinding=()=>{
    delete b.valueSpan;delete memo.autoCount;
    if(autoOwned){delete b.value;clearedAuto=true;}
  };
  if(['reportClause','windowSpan','contextSpan','eventSpan','valueSpan'].includes(k)){
    const bk=k as 'reportClause'|'windowSpan'|'contextSpan'|'eventSpan'|'valueSpan';
    const reportChanged=first&&bk==='reportClause'&&!!b.reportClause&&!sameSpan(b.reportClause,q.span);
    if(reportChanged){
      clearCountBinding();
      // Source-backed children of the former observation sentence cannot
      // silently describe a newly selected sentence. Independent authored
      // definition fields remain; stale old source positions retire.
      for(const [spanKey,field] of [['windowSpan','reportWindow'],['contextSpan','context'],['eventSpan','event']] as const){
        const part=b[spanKey];
        if(!part||withinSpan(part,q.span))continue;
        delete b[spanKey];
        const owned=prov[field];
        if(owned?.kind!=='PRIOR_OWN_SOURCE'||!sameSpan(owned.span,part))continue;
        delete prov[field];
        if(field==='reportWindow')delete b.reportWindow;
        else{
          const definition={...r.definition};delete definition[field];
          const priorReality=memo.fieldBefore?.[field]?.answers.realityChange;
          const priorValue=priorReality?.definition?.[field],priorProof=priorReality?.provenance?.[field];
          if(priorValue!==undefined&&priorProof?.kind!=='PRIOR_OWN_SOURCE'){
            definition[field]=priorValue;
            if(priorProof)prov[field]=priorProof;
          }
          r.definition=definition;
        }
      }
      selectionNotice='已改选观察原句，请核对新原句中的实际值。';
    }
    b[bk]=q.span;b.ref={type:'DIALOGUE_MESSAGE',id:src.id};b.recordedAt=src.recordedAt;
    if(bk==='windowSpan'){b.reportWindow=q.text;prov.reportWindow=prior(q.span);}
    if(bk==='contextSpan'||bk==='eventSpan'){const name=bk==='contextSpan'?'context':'event';r.definition={...r.definition,[name]:q.text};prov[name]=prior(q.span);}
    if(bk==='valueSpan'&&first&&r.measurement?.kind==='EVENT_COUNT'&&r.measurement.countUnit==='TIMES'){
      const value=simpleFirstCount(src.content,b.reportClause,q.span,r.measurement);
      const canCopy=!d.actualValueAuthored&&(autoOwned||b.value===undefined&&(!d.actualValueText||clearedAuto));
      if(value!==undefined&&canCopy&&b.reportClause){
        copiedCount=value;b.value=value;memo.autoCount={reportClause:b.reportClause,valueSpan:q.span,value};
      }else if(autoOwned){
        clearCountBinding();selectionNotice='本次圈选无法核实完整实际值，请重新圈选或由你填写。';
      }else if(d.actualValueAuthored&&(b.value===undefined||value!==undefined&&b.value!==value)||value!==undefined&&b.value!==undefined&&b.value!==value){
        // A person's independently authored value (including an unfinished
        // or cleared value) is not converted into proof of a different quote.
        delete b.valueSpan;delete memo.autoCount;
        selectionNotice='你填写的实际值与本次圈选尚未核对，请确认并重新选取原句。';
      }
    }
    r.baseline=b;
  }else if(k==='desiredChange'){
    answers={...answers,observableChange:q.text};
    if(first&&!memo.targetAuthored){
      const target=fields.find(field=>field.key==='targetDescription');
      if(target&&(!target.value.trim()||memo.targetCopy&&target.value===memo.targetCopy.copied)){
        fields=fields.map(field=>field.key==='targetDescription'?{...field,value:q.text}:field);
        memo.targetCopy={before:memo.targetCopy?.before??target.value,copied:q.text};
      }
    }
  }
  else{
    const pk=k as keyof Provenance;prov[pk]=prior(q.span);
    if(pk==='recognizer')r.definition={...r.definition,recognizer:q.text};
    else if(pk==='originalExpectation')answers={...answers,originalExpectation:q.text};
    else if(pk==='parentAction'){
      if(actionRows[0]?.value!==q.text){const quoted=makeProtectionRow(q.text);actionRows=[quoted,...actionRows];memo.quotedActions=[...(memo.quotedActions??[]),quoted];}
    }
    else fields=fields.map(f=>f.key===pk?{...f,value:q.text}:f);
  }
  if(Object.keys(prov).length||r.provenance)r.provenance=prov;
  const sourceUI={...ui,anchor:undefined,selected:q.text,selectedSpan:q.span,selectionNotice};
  // Rechecking the very same signed occurrence on the same source is not an edit.
  const realityChanged=stableJson(r)!==stableJson(d.answers.realityChange);
  if(!realityChanged && stableJson(answers)===stableJson(d.answers)&&stableJson(fields)===stableJson(d.fields)&&stableJson(actionRows)===stableJson(d.actionRows))
    return {...d,sourceUI};
  const before=ownDraft(d);memo.picked??=before;
  const baselineRole=['reportClause','windowSpan','contextSpan','eventSpan','valueSpan'].includes(k);
  if(baselineRole||switched)memo.baselineBefore??=before;
  if(switched)memo.switchedBefore??=before;
  const ownerKey=k==='contextSpan'?'context':k==='eventSpan'?'event':k==='windowSpan'?'reportWindow':k;
  if(!['reportClause','valueSpan'].includes(ownerKey)){memo.fieldBefore??={};memo.fieldBefore[ownerKey as PickKey]??=before;}
  return retireGoalAdoptionSelection(panel,{...d,fields,actionRows,answers:asV3(answers,r),...(switched&&!d.manualBaselineValue||clearedAuto?{actualValueText:'',boolValue:''}:{}),...(copiedCount!==undefined?{actualValueText:String(copiedCount),boolValue:String(copiedCount),manualBaselineValue:false,actualValueAuthored:false}:{}),sourceUI});
}
type Measurement=NonNullable<Reality['measurement']>;
export function changeReality<D extends V3PanelDraft>(d:D,key:string,value:string):D|undefined{
  const r:Reality={...d.answers.realityChange},m={...r.measurement};const prev=stableJson(r);
  let display:Partial<Pick<V3PanelDraft,'actualValueText'|'boolValue'|'thresholdText'|'clockOriginText'|'actualValueAuthored'>>={};
  const clearMeasureValue=()=>{const {value:_,...b}=r.baseline??{};r.baseline=b;r.comparison={};display={...display,actualValueText:'',boolValue:'',thresholdText:'',actualValueAuthored:false};};
  if(key==='who'&&measureChoices.who.some(x=>x[0]===value))r.definition={...r.definition,who:value as NonNullable<NonNullable<Reality['definition']>['who']>};
  else if(key==='kind'&&measureChoices.kind.some(x=>x[0]===value)){if(value===m.kind)return d;r.measurement={kind:value as NonNullable<Measurement['kind']>};clearMeasureValue();display.clockOriginText='';}
  else if(key==='recognizer'||key==='context'||key==='event'){if((r.definition?.[key]??'')===value)return d;r.definition={...r.definition,[key]:value};r.provenance={...r.provenance,[key]:typed};}
  else if(key==='episodeStart'||key==='episodeEnd'){if(m.kind!=='EVENT_COUNT'&&m.kind!=='DURATION')return;r.measurement={...m,[key]:value};}
  else if(key==='countUnit'&&m.kind==='EVENT_COUNT'&&measureChoices.countUnit.some(x=>x[0]===value)){
    if(m.countUnit===value)return d;
    if(m.countUnit!==undefined)clearMeasureValue();
    r.measurement={...m,countUnit:value as NonNullable<Measurement['countUnit']>};
  }
  else if(key==='unit'&&m.kind==='DURATION'&&measureChoices.unit.some(x=>x[0]===value)){
    if(m.unit===value)return d;
    if(m.unit!==undefined)clearMeasureValue();
    r.measurement={...m,unit:value as NonNullable<Measurement['unit']>};
  }
  else if(key==='direction'&&measureChoices.direction.some(x=>x[0]===value)){if(r.comparison?.direction===value)return d;r.comparison={direction:value as NonNullable<NonNullable<Reality['comparison']>['direction']>};display.thresholdText='';}
  else if(key==='originalExpectation'){if(value===d.answers.originalExpectation)return d;return {...d,answers:{...asV3(d.answers,{...r,provenance:{...r.provenance,originalExpectation:typed}}),originalExpectation:value}};}
  else if(key==='value'||key==='threshold'||key==='clockOriginMinute'){
    const time=key==='clockOriginMinute'||m.kind==='TIME_OF_DAY',match=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    const number=time?(match?Number(match[1])*60+Number(match[2]):undefined):/^\d+$/.test(value)?Number(value):undefined;
    const v=key!=='clockOriginMinute'&&m.kind==='OCCURRENCE'?(value==='true'?true:value==='false'?false:undefined):number;
    if(value!==''&&(v===undefined||typeof v==='number'&&!Number.isSafeInteger(v)))return;
    if(key==='value'){const {value:_,...b}=r.baseline??{};r.baseline=v===undefined?b:{...b,value:v};}else if(key==='threshold'){const {threshold:_,...c}=r.comparison??{};r.comparison=v===undefined?c:{...c,threshold:v};}else{const {clockOriginMinute:_,...m2}=m;r.measurement=number===undefined?m2:{...m2,clockOriginMinute:number};}
  }else return;
  if(stableJson(r)===prev)return d;
  return {...d,...display,...(['kind','countUnit','unit','value'].includes(key)?{manualBaselineValue:true}:{}),...((key==='context'||key==='event')?{manualBaselineSpans:{...d.manualBaselineSpans,[key]:true}}:{}),answers:asV3(d.answers,r)};
}

type EditorHost={data:{draft:V3PanelDraft|null};setData(patch:Record<string,unknown>):void};
type EditorBinding={transport:Transport;context:UnderstandingGoalContext;locator:CaseLocator;owner?:import('../../transport/lifecycle').RequestOwner;snapshot?:Snapshot;submitting?:boolean;reviewing?:boolean;pendingObservation?:ObservationCommand;activeObservation?:{owner:import('../../transport/lifecycle').RequestOwner;dispatched:boolean};revisionRetry?:RevisionRetry;revisionRecovery?:RevisionDraftRecovery<SourceDraft>;confirmRetry?:Confirmation&{key:string}};
// Only an active component binding retains the original in-flight command. The
// source view can be closed without losing its key; a logout/hide drops the binding.
export function reconcileObservationBinding(binding:EditorBinding,snapshot:Snapshot):void{
  if(!binding.pendingObservation||snapshot.view.kind==='failed')return;
  const basis=snapshot.draft;
  if(basis?.kind!=='revision'||!scopesEqual(basis,binding.pendingObservation.basis))delete binding.pendingObservation;
}
export function reconcileConfirmationBinding(binding:EditorBinding,snapshot:Snapshot):void{
 const pending=binding.confirmRetry;
 if(!pending||snapshot.view.kind==='failed')return;
 const next=snapshot.confirmation;
 if(!next||next.caseVersion!==pending.caseVersion||next.goalId!==pending.goalId||next.goalVersion!==pending.goalVersion)delete binding.confirmRetry;
}
export function withGoalCommandLocks(snapshot:Snapshot,binding:EditorBinding):GoalView{
 if(snapshot.view.kind!=='available')return snapshot.view;
 if(binding.pendingObservation||binding.revisionRetry)return {...snapshot.view,canConfirm:false};
 if(binding.confirmRetry){const {draftMode:_,firstSaveOffered:__,...view}=snapshot.view;return view;}
 return snapshot.view;
}
export function invalidateGoalContext(h:EditorHost,binding:EditorBinding,notice='当前不能查看本案。'):void{
  binding.owner?.cancel();clearGoalSources(h);delete binding.snapshot;delete binding.pendingObservation;delete binding.activeObservation;
  delete binding.revisionRetry;delete binding.revisionRecovery;delete binding.confirmRetry;binding.reviewing=false;binding.submitting=false;
  h.setData({view:unavailable,draft:null,reviewing:false,revisionRetry:false,notice});
}
import {createRequestOwner} from '../../transport/lifecycle';
type Gesture=WechatMiniprogram.CustomEvent;
export function observationMethods(get:(host:object)=>EditorBinding|undefined,key:()=>Promise<string|undefined>){
  const editable=(h:EditorHost)=>get(h)&&!get(h)?.submitting&&h.data.draft?.stage==='editing'?h.data.draft:null;
  const lookup=async(h:EditorHost,kind:'PENDING'|'ADOPTED')=>{
    const binding=get(h),d=editable(h),basis=binding?.snapshot?.draft;
    if(!binding||!d||basis?.kind!=='revision'||binding.pendingObservation)return;
    binding.owner?.cancel();const owner=createRequestOwner();binding.owner=owner;
    const {stamp,draft}=beginGoalSourceRead(h,d);
    h.setData({draft,notice:'正在核对这一版的本人记录。'});
    let lost=false;const row=await readCurrentObservation(binding.transport,binding.context,binding.locator,basis,kind,owner.signal,()=>{lost=true;});
    if(!owner.active||get(h)!==binding||binding.snapshot?.draft!==basis)return;
    if(lost){invalidateGoalContext(h,binding);return;}
    const current=h.data.draft;
    if(formSources.get(h)!==stamp||current?.stage!=='editing')return;
    if(row&&stamp.row&&stableJson(row)===stableJson(stamp.row)){
      h.setData({draft:resumeSameSource(h,stamp,current),notice:'已核对，仍是同一版本、同一条本人记录。'});return;
    }
    const clean=finishNewSourceRead(h,stamp,current);
    h.setData({draft:{...clean,sourceUI:row?installSource(h,{id:row.messageId,content:row.content,recordedAt:row.recordedAt},row.kind,row):null},
      notice:row?'已读取本人这版的记录；查看不等于选用。':'本次没有可核实的记录，不表示从未记录。'});
  };
  const record=async(h:EditorHost,replacing:boolean)=>{
    const d=editable(h),binding=get(h),basis=binding?.snapshot?.draft,prev=formSources.get(h);
    if(!d||!binding||d.sourceReading||basis?.kind!=='revision')return;
    const retry=binding.pendingObservation;
    if(retry&&!scopesEqual(retry.basis,basis)){invalidateGoalContext(h,binding,'目标或依据已变化，请重新读取。');return;}
    if(!retry&&(!d.currentNote?.trim()||replacing&&(!d.replacement||prev?.row?.kind!=='PENDING'||prev.row.proof.kind!=='DIRECT')||
      (prev?.row?.kind==='PENDING'||d.observationCorrection==='REPLACE')&&!replacing))return;
    binding.submitting=true;binding.owner?.cancel();const owner=createRequestOwner();binding.owner=owner; const origin=prev??{};formSources.set(h,origin);
    const active={owner,dispatched:!!retry};binding.activeObservation=active;
    const k=retry?.key??await key();
    if(!owner.active||get(h)!==binding||formSources.get(h)!==origin){if(get(h)===binding&&binding.owner===owner){binding.submitting=false;delete binding.activeObservation;}return;}
    if(!k){binding.submitting=false;delete binding.activeObservation;h.setData({notice:'暂时不能记录，请重试。'});return;}
    const cmd:ObservationCommand=retry??{basis,text:d.currentNote!,key:k,...(replacing&&prev?.row?{replace:prev.row}:{})};
    delete binding.revisionRecovery;
    h.setData({notice:retry?'正在核对原观察提交。':'正在核对本版记录条件。'});
    const result=await recordCurrentObservation(binding.transport,binding.context,binding.locator,cmd,owner.signal,()=>{
      active.dispatched=true;
      if(get(h)!==binding)return;
      binding.pendingObservation=cmd;
      if(formSources.get(h)===origin&&h.data.draft)h.setData({draft:{...h.data.draft,observationPending:true,currentNote:''},notice:'正在记录本次观察。'});
    });
    if(!owner.active||get(h)!==binding)return;
    binding.submitting=false;delete binding.activeObservation;
    if(result.status==='denied'||result.status==='changed'){
      invalidateGoalContext(h,binding,result.status==='denied'?'当前不能查看本案。':'本版或待核观察已变化，请重新读取并核对。');return;
    }
    if(result.status==='unsubmitted'&&retry){
      // A previous dispatch remains unresolved even though this attempt did
      // not reach the platform. Its original command stays immutable.
      binding.pendingObservation=retry;
      h.setData({notice:'本次没有再次发送。仍需核对同一次原观察提交。'});return;
    }
    if(result.status==='unsubmitted'||result.status==='rejected'){
      // Nothing new was dispatched, or the server definitively rejected this
      // input. Keep the personally authored note and same-page draft usable,
      // but retire stale disclosure/selection and any former command key.
      delete binding.pendingObservation;
      if(formSources.get(h)===origin&&h.data.draft&&binding.snapshot?.draft===basis){
        const authored={...h.data.draft,currentNote:cmd.text,observationPending:false,
          observationCorrection:cmd.replace?'REPLACE' as const:'RECORD' as const,replacement:false};
        if(result.status==='rejected'){
          // A verified 422 is not a failed authorization read. Keep the
          // already disclosed prior pending row (R2), revoke the replacement
          // gesture, and require another explicit decision on corrected text.
          h.setData({draft:authored,notice:'这条观察未记录。请核对或修改填写内容，再由你选择提交。'});
        }else{
          const held=holdRevisionDraft(h,basis,authored);
          binding.revisionRecovery={...held,operation:'observation'};
          h.setData({draft:{...held.draft,stage:'editing'},notice:'暂时不能核对当前记录条件；尚未发送这条观察。你可以更正、稍后再记录。'});
        }
      }else if(h.data.draft)h.setData({draft:{...h.data.draft,observationPending:false},notice:'这条观察没有完成记录；请重新查看当前进展。'});
      return;
    }
    if(result.row){
      delete binding.pendingObservation;
      if(formSources.get(h)!==origin||!h.data.draft){
        // The original chapter may have been hidden while the dispatched
        // write completed. Clear its retry lock without projecting old text.
        if(h.data.draft)h.setData({draft:{...h.data.draft,observationPending:false,currentNote:'',replacement:false},notice:'已核实这条观察的记录；可重新查看本人观察。'});
        return;
      }
      const row=result.row,clean=leaveSourceEditor(h,h.data.draft);const src=installSource(h,{id:row.messageId,content:row.content,recordedAt:row.recordedAt},row.kind,row);
      h.setData({draft:{...clean,sourceUI:src,replacement:false,currentNote:'',observationPending:false,...(h.data.draft.observationCorrection?{observationCorrection:null}:{})},notice:'已另行读回你刚记录的原话；仍待你选用并保存。'});
    }else{
      // Only a real dispatch with unresolved outcome gets a retry identity.
      binding.pendingObservation=cmd;
      if(formSources.get(h)!==origin||!h.data.draft)return;
      const clean=leaveSourceEditor(h,h.data.draft);
      h.setData({draft:{...clean,currentNote:'',observationPending:true},notice:'暂未核实；重试只会核对本次原提交。'});
    }
  };
  return {
    lookupPendingObservation(this:EditorHost){return lookup(this,'PENDING');},
    lookupAdoptedObservation(this:EditorHost){return lookup(this,'ADOPTED');},
    editCurrentNote(this:EditorHost,e:Gesture){const d=editable(this);if(d&&!get(this)?.pendingObservation&&typeof e.detail?.value==='string'&&e.detail.value.length<=8000)this.setData({draft:{...d,currentNote:e.detail.value,replacement:false}});},
    recordObservation(this:EditorHost){return record(this,false);},
    askReplaceObservation(this:EditorHost){const d=editable(this),row=formSources.get(this)?.row;if(d&&!d.sourceReading&&!get(this)?.pendingObservation&&row?.kind==='PENDING'&&row.proof.kind==='DIRECT'&&d.currentNote?.trim())this.setData({draft:{...d,replacement:true}});},
    replaceObservation(this:EditorHost){return record(this,true);},
    chooseObservation(this:EditorHost,e:Gesture){const d=editable(this),state=formSources.get(this),row=state?.row,a=e.currentTarget.dataset.action;
      if(!d?.sourceUI||get(this)?.pendingObservation||!state||row?.proof.kind!=='DIRECT'||!(row.kind==='PENDING'?['ADOPT_PENDING','CARRY_PENDING','DISCARD_PENDING']:['CARRY_ADOPTED']).includes(a))return;
      let answers=d.answers;
      const r=answers.realityChange;
      const candidateAnswers={...answers,statementVersion:'PERSONAL_GOAL_V3' as const,adoption:'ADOPTED' as const};
      const candidateBody=collectGoalDraft(d.fields,candidateAnswers,d.conditionRows,d.actionRows);
      if(adoptingAction(a as SelectionAction)&&(!candidateBody||!localFormalGoalReady(candidateBody)
        ||a==='CARRY_ADOPTED'&&!canCarryAdoptedReality(answers.sourceClarification,r)
        ||a==='ADOPT_PENDING'&&(answers.adoption!=='ADOPTED'||r?.baseline?.ref?.id!==row.messageId||r?.baseline?.recordedAt!==row.recordedAt))){
        this.setData({draft:retireGoalAdoptionSelection(this,{...d,answers:unadopt(answers)}),notice:'还可以先存草稿。请核对完整的本人观察和计量，再由你选择采用。'});return;
      }
      if(state.selection?.action===a)return;
      if(a==='CARRY_ADOPTED')answers={...answers,statementVersion:'PERSONAL_GOAL_V3',adoption:'ADOPTED'};
      if(a==='CARRY_PENDING')answers=unadopt(answers);
      if(a==='DISCARD_PENDING'&&answers.sourceClarification?.statementVersion==='PERSONAL_GOAL_V3'&&answers.sourceClarification.adoption==='DRAFT')answers=unadopt(answers);
      state.selection={item:row,action:a};this.setData({draft:{...d,sourceUI:{...d.sourceUI,action:a},
        answers},notice:'已选择本次保存方式；现在还没有提交。'});},
    sourceRole(this:EditorHost,e:Gesture){const d=editable(this),r=e.currentTarget.dataset.role;
      if(d?.sourceUI?.writable&&quoteChoices.some(c=>c.value===r))this.setData({draft:{...d,sourceUI:{...d.sourceUI,role:r,anchor:null,selected:'',selectedSpan:null,selectionNotice:undefined}}});},
    sourcePage(this:EditorHost,e:Gesture){const d=editable(this),src=formSources.get(this)?.source;if(!d?.sourceUI||!src)return;
      const ui=d.sourceUI,off=Number(e.currentTarget.dataset.step);if(off===1||off===-1)this.setData({draft:{...d,sourceUI:{...ui,...sourceView(src,ui.kind,ui.writable,ui.page+off)}}});},
    sourcePoint(this:EditorHost,e:Gesture){const d=editable(this);if(!d)return;const next=pickSource(this,d,Number(e.currentTarget.dataset.position));if(next)this.setData({draft:next,notice:next.sourceUI?.selectionNotice??''});},
    realityInput(this:EditorHost,e:Gesture){const d=editable(this),v=e.currentTarget.dataset.choice??e.detail?.value;if(!d||typeof v!=='string')return;
      const field=e.currentTarget.dataset.field;const extra=field==='value'?{actualValueText:v,boolValue:v}:field==='clockOriginMinute'?{clockOriginText:v}:field==='threshold'?{thresholdText:v}:{};
      const parsed=changeReality(d,field,v),numeric=Object.keys(extra).length>0;
      if(!parsed&&!numeric)return;
      // Native text editing owns its current text, even if parsing fails or
      // the model already lacks a quantity. An explicit clear also owns the
      // empty field. A truly unchanged, valid displayed value is still no-op.
      const shownChanged=numeric&&Object.entries(extra).some(([k,value])=>d[k as keyof typeof extra]!==value);
      const authored=!!(parsed&&parsed!==d)||numeric&&(shownChanged||v===''||!parsed);
      const next=parsed??changeReality(d,field,'')??d;
      let updated={...next,...extra,...(authored?{answers:unadopt(next.answers),...(field==='value'?{manualBaselineValue:true,actualValueAuthored:true}:{})}:{})};
      const memo=formSources.get(this),shape=['kind','countUnit','unit'].includes(field),first=d.sourceUI?.kind==='FIRST'||memo?.reading?.ui?.kind==='FIRST';
      if(authored&&first&&(field==='value'||shape)&&updated.answers.realityChange?.baseline?.valueSpan){
        const r=updated.answers.realityChange,b={...r.baseline};
        const quoted=memo?.source&&simpleFirstCount(memo.source.content,b.reportClause,b.valueSpan,r.measurement);
        if(shape&&!!memo?.autoCount||field==='value'&&(b.value===undefined||quoted!==undefined&&quoted!==b.value)){
          delete b.valueSpan;updated={...updated,answers:asV3(updated.answers,{...r,baseline:b})};
        }
      }
      this.setData({draft:authored?applyAuthoredGoalEdit(this,updated,['recognizer','context','event','originalExpectation'].includes(field)?field:field==='value'?'actualValue':shape?'measurementShape':'measurement'):updated,
        notice:parsed?'':'请核对填写的数值或当地时刻。'});},
  };
}

// A picked layout only identifies the source; an unfinished/cleared value is
// not a quantity to adopt. Detailed eligibility remains the backend's contract.
export function hasReviewedRealityNumbers(r:Reality|undefined):boolean{
 return r?.baseline?.value!==undefined&&(r.measurement?.kind!=='TIME_OF_DAY'||r.measurement.clockOriginMinute!==undefined)&&
  (r.comparison?.direction!=='TARGET'||r.comparison.threshold!==undefined);
}
export function hasReviewedLayout(r:Reality|undefined):boolean{
  const b=r?.baseline,cl=b?.reportClause;if(!b?.ref||!b.recordedAt||!cl)return false;
  const spans=[b.windowSpan,b.contextSpan,b.eventSpan,b.valueSpan];if(spans.some(v=>!v))return false;
  const sorted=(spans as Span[]).slice().sort((a,b)=>a.start-b.start);
  return sorted.every((v,i)=>Number.isInteger(v.start)&&Number.isInteger(v.end)&&cl.start<=v.start&&v.start<v.end&&v.end<=cl.end&&(!i||sorted[i-1]!.end<=v.start));
}

// Check complete mechanical observation fields; actual source and authorization
// remain the server's job. No natural-language rejection or new rule.
export function hasAdoptableReality(r:Reality|undefined):boolean{
 const d=r?.definition,m=r?.measurement,b=r?.baseline,c=r?.comparison;
 const bounded=(v:unknown,max=2147483647):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=max;
 if(!d?.who||![d.context,d.event,d.recognizer].every(v=>actualRequiredGoalText(v)&&v!.length<=2000)||d.event===d.recognizer||!m?.kind||!b?.ref||!b.recordedAt||
   !actualRequiredGoalText(b.reportWindow)||b.reportWindow!.length>2000||!hasReviewedLayout(r)||!c?.direction)return false;
 const spans=[b.reportClause,b.windowSpan,b.contextSpan,b.eventSpan,b.valueSpan];
 if(spans.some(v=>!v||!Number.isInteger(v.start)||!Number.isInteger(v.end)||v.start<0||v.end<=v.start||v.end>8000))return false;
 const validValue=(value:unknown)=>m.kind==='OCCURRENCE'?typeof value==='boolean':bounded(value,m.kind==='TIME_OF_DAY'?1439:2147483647);
 if(!validValue(b.value))return false;
 if(m.kind==='DURATION'||m.kind==='EVENT_COUNT'){
  if(!actualRequiredGoalText(m.episodeStart)||!actualRequiredGoalText(m.episodeEnd)||m.episodeStart!.length>2000||m.episodeEnd!.length>2000||m.episodeStart===m.episodeEnd)return false;
  if(m.kind==='DURATION'&&!m.unit||m.kind==='EVENT_COUNT'&&!m.countUnit)return false;
 }
 if(m.kind==='TIME_OF_DAY'&&!bounded(m.clockOriginMinute,1439))return false;
 if(c.direction==='TARGET')return m.kind!=='OCCURRENCE'&&validValue(c.threshold)&&c.threshold!==b.value;
 if(c.threshold!==undefined)return false;
 if(m.kind==='OCCURRENCE')return c.direction==='BECOME_PRESENT'?b.value===false:c.direction==='BECOME_ABSENT'&&b.value===true;
 if(m.kind==='TIME_OF_DAY')return c.direction==='EARLIER'||c.direction==='LATER';
 return c.direction==='DECREASE'?(b.value as number)>0:c.direction==='INCREASE';
}
function canCarryAdoptedReality(source:Value|undefined,current:Reality|undefined):boolean{
 const base=v3(source);return !!(base?.adoption==='ADOPTED'&&hasAdoptableReality(current)&&measureIdentity(base.realityChange)===measureIdentity(current));
}
// A personally edited value is a draft, not a source quote. On retirement
// keep the user's numeric value (including false/0/explicit clear), but remove
// the corresponding previous evidence spans. Preserve unrelated historic proof.
function retireAuthoredBasis(d:SourceDraft,r:Reality):Reality{
 if(!d.manualBaselineValue&&!d.manualBaselineSpans?.context&&!d.manualBaselineSpans?.event)return r;
 const baseline={...r.baseline};
 if(d.manualBaselineValue){delete baseline.value;delete baseline.valueSpan;const next=d.answers.realityChange?.baseline?.value;if(next!==undefined)baseline.value=next;}
 if(d.manualBaselineSpans?.context)delete baseline.contextSpan;
 if(d.manualBaselineSpans?.event)delete baseline.eventSpan;
 return {...r,baseline};
}
// A chapter change clears separately disclosed originals and source-backed copies only.
// Independent warm inputs, physical protection/action rows and uncertain command identity survive.
export function leaveSourceEditor<D extends SourceDraft>(panel:object,d:D,transition:'scope'|'warm'='scope'):D {
  const memo=formSources.get(panel);clearGoalSources(panel);
  // A same authorized page's deferral/read retry keeps only the authored draft,
  // not separately disclosed source material or the old replacement intent.
  const currentNote=transition==='warm'||d.observationCorrection?d.currentNote??'':'';
  if(!memo?.picked){
    const r=d.answers.realityChange;
    const clean=r&&retireAuthoredBasis(d,r);
    return {...d,...(clean&&stableJson(clean)!==stableJson(r)?{answers:asV3(d.answers,clean)}:{}),...(d.sourceReading?{sourceReading:false}:{}),sourceUI:null,original:null,currentNote,replacement:false,acceptedOriginal:false};
  }
  const pre=memo.picked;let answers={...d.answers},r={...answers.realityChange},prov={...r.provenance},fields=d.fields,actionRows=d.actionRows;
  // Only rows still owned by this source can be removed. A valid edit of a
  // physical row disowns it permanently, including an edit back to equal text.
  if(memo.quotedActions?.length)actionRows=actionRows.filter(row=>!memo.quotedActions?.some(q=>q.id===row.id));
  // The title's copy is independent of the selected observable change.
  // Editing either field retires only that field's own source ownership.
  if(memo.targetCopy)fields=fields.map(f=>f.key==='targetDescription'&&f.value===memo.targetCopy!.copied?{...f,value:memo.targetCopy!.before}:f);
  for(const [raw,before] of Object.entries(memo.fieldBefore??{})){
    const k=raw as PickKey,old=before.answers.realityChange;
    if(k==='desiredChange'){
      answers.observableChange=before.answers.observableChange;
      continue;
    }
    if(k==='context'||k==='event'||k==='recognizer'){
      const def={...r.definition};delete def[k];const value=old?.definition?.[k];if(value!==undefined)def[k]=value;r.definition=def;
    }else if(k==='originalExpectation'){
      delete answers.originalExpectation;if(before.answers.originalExpectation!==undefined)answers.originalExpectation=before.answers.originalExpectation;
    }else if(k==='parentAction'){
      // The source may have quoted a pre-existing row without creating one.
      // Either way the surviving first physical row determines the old proof.
    }else if(k!=='reportWindow')fields=fields.map(f=>f.key===k?{...f,value:before.fields.find(p=>p.key===k)?.value??''}:f);
    const pk=k as keyof Provenance;delete prov[pk];const original=old?.provenance?.[pk];if(original)prov[pk]=original;
  }
  // Switching a baseline reference temporarily drops prior-source scalars;
  // restore only still-independent historical values that were not reauthored
  // or replaced by a newly copied field in the meantime.
  if(memo.switchedBefore){const old=memo.switchedBefore.answers.realityChange?.provenance??{};for(const k of Object.keys(old) as (keyof Provenance)[])if(!prov[k]&&old[k]?.kind==='PRIOR_OWN_SOURCE'&&!memo.authoredFields?.includes(k)&&!memo.fieldBefore?.[k])prov[k]=old[k];}
  if(actionRows!==d.actionRows){
    fields=fields.map(f=>f.key==='parentActions'?{...f,value:actionRows.map(row=>row.value).join('\n')}:f);
    const first=actionRows.find(row=>row.value.trim()),oldFirst=pre.actionRows.find(row=>row.value.trim());
    if(!first)delete prov.parentAction;
    else if(first.id===oldFirst?.id&&first.value===oldFirst.value){const old=pre.answers.realityChange?.provenance?.parentAction;delete prov.parentAction;if(old)prov.parentAction=old;}
    else prov.parentAction=typed;
  }
  // Source interval/ref/span ownership is separate from the author's value.
  // Restore only the pre-copy source layout, never a different live value or
  // a source span that could silently vouch for a separately authored value.
  if(memo.baselineBefore){const old=memo.baselineBefore.answers.realityChange;delete r.baseline;
    if(old?.baseline){const {value:_,...rest}=old.baseline;r.baseline=stableJson(old.measurement)===stableJson(r.measurement)?old.baseline:rest;}}
  r=retireAuthoredBasis(d,r);
  r.provenance=prov;
  // This was a real source selection (no-op reselect never sets picked).
  // Retirement is not a fresh user adoption and cannot restore ADOPTED.
  answers=asV3(answers,r);
  const revertedValue=stableJson(r.baseline?.value)!==stableJson(d.answers.realityChange?.baseline?.value);
  const formatter=(v:number|boolean|undefined)=>v===undefined?'':typeof v==='number'&&r.measurement?.kind==='TIME_OF_DAY'?String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0'):String(v);
  const output={...d,...(d.sourceReading?{sourceReading:false}:{}),fields,actionRows,answers,...(revertedValue?{actualValueText:formatter(r.baseline?.value),boolValue:formatter(r.baseline?.value)}:{}),sourceUI:null,original:null,currentNote,replacement:false,acceptedOriginal:false};
  return output;
}

export function deferGoalDraft<D extends SourceDraft>(panel:object,d:D):D {return {...leaveSourceEditor(panel,d,'warm'),stage:'deferred'};}

// An unpublished draft may be retained only in its live component binding.
// Both first and revised goals use the same authored-field retirement and
// temporary/changed/denied recovery policy; their exact read proofs differ.
export type GoalDraftRecovery<D extends SourceDraft,B extends GoalDraft=GoalDraft>={basis:B;draft:D;operation?:'observation'|'save-refused'|undefined};
export type RevisionDraftRecovery<D extends SourceDraft>=GoalDraftRecovery<D,Revision>;
export function holdGoalDraft<D extends SourceDraft,B extends GoalDraft>(panel:object,basis:B,draft:D):GoalDraftRecovery<D,B>{
 const selected=basis.kind==='new'||adoptingAction(formSources.get(panel)?.selection?.action);
 const clean=deferGoalDraft(panel,draft);
 return {basis,draft:selected?{...clean,answers:unadopt(clean.answers)}:clean};
}
export function holdRevisionDraft<D extends SourceDraft>(panel:object,basis:Revision,draft:D):RevisionDraftRecovery<D>{return holdGoalDraft(panel,basis,draft);}
export function restoreGoalDraft<D extends SourceDraft>(recovery:GoalDraftRecovery<D>,snapshot:Snapshot,exact:boolean):{keep?:true;draft?:D;notice:string}{
 if(temporarilyUnreadableGoal(snapshot))return {keep:true,notice:recovery.operation==='observation'?'暂时未能重新核实当前版本；尚未发送观察记录，草稿暂留本页。':recovery.operation==='save-refused'?'上次保存未成功；暂时未能重新核实当前版本，草稿暂留本页。':'暂时未能重新核实当前版本；本次没有发送保存，草稿暂留本页。'};
 if(exact)return {draft:recovery.draft,notice:recovery.operation==='observation'?'已重新核实同一版目标，可以继续填写；观察尚未发送。':recovery.operation==='save-refused'?'已重新核实同一版目标，上次保存未成功，可以继续填写。':'已重新核实同一版目标，可以继续填写；未发送保存。'};
 return {notice:snapshot.view.kind==='available'||snapshot.readIssue==='conflict'?'目标或基线已变化，请重新核对；原草稿不再用于其他版本。':'当前不能核实查看权限或目标，原草稿不再回显。'};
}
export function restoreRevisionDraft<D extends SourceDraft>(binding:{revisionRecovery?:RevisionDraftRecovery<D>},snapshot:Snapshot):{draft?:D;notice?:string}{
 const recovery=binding.revisionRecovery;if(!recovery)return {};
 const {keep,...result}=restoreGoalDraft(recovery,snapshot,snapshot.draft?.kind==='revision'&&scopesEqual(snapshot.draft,recovery.basis));
 if(!keep)delete binding.revisionRecovery;
 return result;
}
