import type { Transport, TransportSignal } from '../../transport/index';
import { currentReadIssue,isUnverifiedCurrentRead } from '../family-entry/journey';
import type { CaseLocator, CurrentReadIssue } from '../family-entry/journey';
import { matchesSavedGoalContent, readUnderstandingGoal,observationPreflightDisposition,observationWriteDisposition,goalMutationDisposition,definiteGoalInputRefusal,localFormalGoalReady,savedGoalNotice } from './goal';
import type { DraftFields, GoalDraft, SaveRequest, UnderstandingGoalContext } from './goal';

export type FirstDraft = Extract<GoalDraft, { kind: 'new' }>;
type Dependency = SaveRequest['dependencyRefs'][number];
type Snapshot = Awaited<ReturnType<typeof readUnderstandingGoal>>;
export type BaselineSubmission = { basis: FirstDraft; content: string; key: string };
export type BaselineSource = { basis: FirstDraft; content: string; id: string; caseId: string; recordedAt: string };
export type RecordedBaseline = BaselineSource & { origin: 'recorded'; key: string };
export type RecoveredBaseline = BaselineSource & { origin: 'recovered' };
export type BaselineReceipt = RecordedBaseline | RecoveredBaseline;
export type FirstSaveSubmission = { baseline: BaselineReceipt; fields: DraftFields; key: string; request?: SaveRequest };

type BaselineOutcome = { kind: 'recorded'; receipt: RecordedBaseline }
  | { kind: 'unavailable' | 'changed' | 'unknown' | 'denied' | 'session' | 'unsubmitted' | 'rejected' };
type ReceiptOutcome = { kind: 'available'; source: RecoveredBaseline }
  | { kind: 'unavailable' | 'denied' | 'session' } | {kind:'failed';issue?:'temporary'|'uncertain'};
type FirstSaveOutcome = { snapshot: Snapshot; notice: string; retry?: FirstSaveSubmission; hideBaseline?: true; sessionExpired?: true; temporaryPreflight?: true;localDraftUnsubmitted?:true;definiteRefusal?:true };
const unknownSave = '暂时无法核实本次目标提交，重试会使用同一次提交。';

export function firstDraftFieldsValid(fields: DraftFields): boolean {
  const valid = (text: string, maximum: number) => text.trim().length > 0 && text.length <= maximum;
  return valid(fields.targetDescription, 4000) && fields.observationMethod.length <= 4000
    && fields.observationWindow.length <= 2000 && fields.reviewPoint.length <= 2000
    && fields.parentActions.every(text => valid(text, 2000))
    && (fields.protectiveConditions.length > 0 || fields.clarification!==undefined) && fields.protectiveConditions.every(text => valid(text, 2000));
}

function sameDraft(latest: GoalDraft | undefined, displayed: FirstDraft): latest is FirstDraft {
  return !!displayed.saveOffered && latest?.kind === 'new' && latest.saveOffered
    && latest.caseVersion === displayed.caseVersion && latest.formulationId === displayed.formulationId
    && latest.formulationVersion === displayed.formulationVersion;
}

async function readFirstGoalBasis(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  displayed: FirstDraft, signal: TransportSignal, readSnapshot?: Snapshot,
): Promise<{ snapshot: Snapshot; dependencies?: Dependency[]; issue?: CurrentReadIssue; sessionExpired?: true }> {
  const snapshot = readSnapshot ?? await readUnderstandingGoal(transport, context, locator, signal, true);
  if (signal.cancelled || !sameDraft(snapshot.draft, displayed)) return { snapshot };
  const result = await transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal,classifyReadFailure:true,
  });
  if (currentReadIssue(result)==='denied') return { snapshot: { view: { kind: 'unavailable' } },
    ...((result.kind==='http'?result.status:result.kind==='invalid'?result.readFailureStatus:undefined) === 401 ? { sessionExpired: true as const } : {}) };
  if (result.kind !== 'data') return { snapshot, issue: currentReadIssue(result) };
  if (signal.cancelled || result.status !== 200
    || result.data.caseVersion !== displayed.caseVersion) return { snapshot };
  const row = result.data.current;
  if (row?.caseId !== locator.caseId || row.id !== displayed.formulationId
    || row.version !== displayed.formulationVersion || row.status !== 'CONFIRMED' || row.reviewState !== 'CURRENT') {
    return { snapshot };
  }
  const dependencies: Dependency[] = [];
  for (const dependency of row.dependencyRefs) {
    if (dependency.type === 'EVIDENCE' || dependency.type === 'CONSENT') dependencies.push(dependency);
    else if (dependency.type === 'PACKAGE') dependencies.push({ ...dependency, type: 'PACKAGE' });
    else return { snapshot };
  }
  return { snapshot, dependencies };
}

// The dedicated source never accepts an id/key from the caller. Its original
// content and recordedAt are displayed without deriving them from other messages.
async function readBaselineReceipt(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  basis: FirstDraft, signal: TransportSignal,
): Promise<ReceiptOutcome> {
  const result = await transport.request('/api/v1/cases/{id}/messages/first-goal-baseline-receipt', 'get', {
    bearerToken: context.bearerToken, pathParams: { id: locator.caseId }, signal,classifyReadFailure:true,
  });
  if (signal.cancelled) return { kind: 'unavailable' };
  if (currentReadIssue(result)==='denied') return {kind:(result.kind==='http'?result.status:result.kind==='invalid'?result.readFailureStatus:undefined)===401?'session':'denied'};
  if(result.kind!=='data'||result.status!==200){const issue=currentReadIssue(result);return isUnverifiedCurrentRead(issue)?{kind:'failed',issue}:{kind:'unavailable'};}
  const row = result.data;
  if(!row||!['AVAILABLE','UNAVAILABLE'].includes(row.state))return {kind:'failed',issue:'uncertain'};
  if (row.state !== 'AVAILABLE' || row.caseId !== locator.caseId || row.caseVersion !== basis.caseVersion
    || row.formulationId !== basis.formulationId || row.formulationVersion !== basis.formulationVersion) return { kind: 'unavailable' };
  return { kind: 'available', source: { origin: 'recovered', basis, caseId: row.caseId, id: row.messageId,
    content: row.content, recordedAt: row.recordedAt } };
}

export async function findGoalBaseline(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  basis: FirstDraft, signal: TransportSignal,
): Promise<ReceiptOutcome> {
  if (context.readOnly || !basis.saveOffered) return { kind: 'unavailable' };
  const check = async () => {
    const result = await readFirstGoalBasis(transport, context, locator, basis, signal);
    if (signal.cancelled) return 'unavailable' as const;
    if (result.sessionExpired) return 'session' as const;
    if (result.snapshot.view.kind === 'unavailable') return 'denied' as const;
    if(isUnverifiedCurrentRead(result.issue)||isUnverifiedCurrentRead(result.snapshot.readIssue))return 'failed' as const;
    return result.dependencies ? 'available' as const : 'unavailable' as const;
  };
  const first = await check();
  if (first !== 'available') return { kind: first };
  const receipt = await readBaselineReceipt(transport, context, locator, basis, signal);
  if (receipt.kind !== 'available') return receipt;
  const current = await check();
  return current === 'available' ? receipt : { kind: current };
}

function sameBaseline(source: RecoveredBaseline, baseline: BaselineSource): boolean {
  return source.id === baseline.id && source.caseId === baseline.caseId && source.content === baseline.content
    && source.recordedAt === baseline.recordedAt && sameDraft(source.basis, baseline.basis);
}

// The recovery's private exact source comparator has no old idempotency key
// and never projects the previous raw receipt. Only a freshly read receipt
// under a current, authorized, still-empty goal can satisfy it.
export type FirstSourceProof = (fresh: RecoveredBaseline)=>boolean;
export function firstSourceProof(baseline: BaselineSource): FirstSourceProof {
  const {basis, id, caseId, content, recordedAt}=baseline;
  return fresh=>sameBaseline(fresh,{basis,id,caseId,content,recordedAt});
}
function failedSourceSnapshot(issue:'temporary'|'uncertain'):Snapshot{return {view:{kind:'failed'},readIssue:issue};}
function firstPreflightReadIssue(result: Awaited<ReturnType<typeof readFirstGoalBasis>>):'temporary'|'uncertain'|undefined{
  if(isUnverifiedCurrentRead(result.issue))return result.issue;
  if(isUnverifiedCurrentRead(result.snapshot.readIssue))return result.snapshot.readIssue;
  if(result.snapshot.view.kind==='failed'&&result.snapshot.readIssue!=='conflict')return 'uncertain';
}
async function checkFirstSource(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator,
  basis:FirstDraft,proof:FirstSourceProof|undefined,signal:TransportSignal,read:Awaited<ReturnType<typeof readFirstGoalBasis>>):
  Promise<{snapshot:Snapshot;exact:boolean;sessionExpired?:true}>{
  const {snapshot,dependencies,sessionExpired}=read;
  if(sessionExpired)return {snapshot,exact:false,sessionExpired:true};
  const issue=firstPreflightReadIssue(read);if(issue)return {snapshot:failedSourceSnapshot(issue),exact:false};
  if(!dependencies||signal.cancelled)return {snapshot,exact:false};
  if(!proof)return {snapshot,exact:true}; // No source was attached before an undispatched first observation.
  const receipt=await readBaselineReceipt(transport,context,locator,basis,signal);
  if(receipt.kind==='failed')return {snapshot:failedSourceSnapshot(receipt.issue??'uncertain'),exact:false};
  if(receipt.kind==='session'||receipt.kind==='denied')return {snapshot:{view:{kind:'unavailable'}},exact:false,
    ...(receipt.kind==='session'?{sessionExpired:true as const}:{})};
  return {snapshot,exact:receipt.kind==='available'&&proof(receipt.source)};
}
export async function verifyFirstDraftRecovery(transport:Transport,context:UnderstandingGoalContext,locator:CaseLocator,
  basis:FirstDraft,proof:FirstSourceProof|undefined,signal:TransportSignal,snapshot:Snapshot){
  return checkFirstSource(transport,context,locator,basis,proof,signal,await readFirstGoalBasis(transport,context,locator,basis,signal,snapshot));
}

export async function recordGoalBaseline(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  submission: BaselineSubmission, signal: TransportSignal, onDispatch?:()=>void,
): Promise<BaselineOutcome> {
  if (context.readOnly === true) return { kind: 'denied' };
  if (!/^[a-f0-9]{32}$/.test(submission.key) || !submission.content.trim() || submission.content.length > 8000) return { kind: 'unsubmitted' };
  const { snapshot, dependencies, issue,sessionExpired } = await readFirstGoalBasis(transport, context, locator, submission.basis, signal);
  if (signal.cancelled) return { kind: 'unsubmitted' };
  if (sessionExpired) return { kind: 'session' };
  const preflight=observationPreflightDisposition(snapshot,!!dependencies,issue);
  if(preflight)return {kind:preflight};
  let dispatched=false;
  const result = await transport.request('/api/v1/cases/{id}/messages', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },
    onWriteDispatch:()=>{dispatched=true;onDispatch?.();},
    header: { 'Idempotency-Key': submission.key }, body: {
      mode: 'FIRST_GOAL_BASELINE', expectedCaseVersion: submission.basis.caseVersion,
      formulationId: submission.basis.formulationId, formulationVersion: submission.basis.formulationVersion,
      content: submission.content,
    },
  }, { firstGoalBaseline: true });
  if (signal.cancelled) return { kind: dispatched?'unknown':'unsubmitted' };
  const disposition=observationWriteDisposition(result,dispatched);
  if(disposition==='denied'&&result.kind==='http'&&result.status===401)return {kind:'session'};
  if(disposition!=='recorded')return {kind:disposition};
  if (result.kind === 'data' && result.status === 201 && 'id' in result.data && result.data.caseId === locator.caseId) {
    return { kind: 'recorded', receipt: { ...submission, origin: 'recorded', id: result.data.id, caseId: result.data.caseId, recordedAt: result.data.recordedAt } };
  }
  return { kind: 'unknown' };
}

export async function saveFirstGoal(
  transport: Transport, context: UnderstandingGoalContext, locator: CaseLocator,
  submission: FirstSaveSubmission, signal: TransportSignal, onDispatch?: () => void,
): Promise<FirstSaveOutcome> {
  const { baseline, fields, key } = submission;
  const { basis } = baseline;
  const read = await readFirstGoalBasis(transport, context, locator, basis, signal);
  const {snapshot,dependencies,sessionExpired}=read;
  if (signal.cancelled || !/^[a-f0-9]{32}$/.test(key) || (baseline.origin === 'recorded' && key === baseline.key) || baseline.caseId !== locator.caseId
    || !firstDraftFieldsValid(fields)) return { snapshot, notice: '目标内容或当前问题无法核对。' };
  if(sessionExpired)return {snapshot,notice:'当前会话已失效，请重新登录。',sessionExpired:true};
  if(!dependencies&&submission.request&&sameFirstGoal(snapshot,basis,submission.request))
    return {snapshot,notice:'当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。'};
  // Use the same exact preflight proof for initial SAVE and restoring a
  // temporarily concealed draft. A former receipt never authorizes SAVE.
  const verified=await checkFirstSource(transport,context,locator,basis,firstSourceProof(baseline),signal,read);
  if(verified.sessionExpired)return {snapshot:verified.snapshot,notice:'当前会话已失效，请重新登录。',sessionExpired:true};
  if(isUnverifiedCurrentRead(verified.snapshot.readIssue))return submission.request
    ? {snapshot,notice:'暂时无法重新核实先前的提交；本次没有再次发送保存，重试只会核对同一次提交。',retry:submission,hideBaseline:true}
    : {snapshot:verified.snapshot,notice:'暂时未能读取保存前的当前版本或本人记录；本次没有发送保存。请重新读取后继续填写。',temporaryPreflight:true};
  if(!verified.exact||!dependencies)return {snapshot:verified.snapshot,notice:withRecordedBaseline(verified.snapshot,submission.request
    ? '当前无法核对原记录及原目标提交，请重新查看。'
    : !dependencies?'问题或理解版本已变化，暂未提交目标。':'当前无法核对原记录，暂未提交目标。请重新查看。')};
  if(!submission.request&&fields.clarification?.statementVersion==='PERSONAL_GOAL_V3'&&fields.clarification.adoption==='ADOPTED'&&!localFormalGoalReady(fields))
    return {snapshot,localDraftUnsubmitted:true,definiteRefusal:true,notice:'目标要求尚未齐备，没有发送保存。请继续填写，或选择仅保存未确认草稿。'};
  const evidence = { type: 'DIALOGUE_MESSAGE', id: baseline.id } as const;
  const body: SaveRequest = submission.request ?? {
    operation: 'SAVE', problemFormulationId: basis.formulationId, problemFormulationVersion: basis.formulationVersion,
    ...fields, baselineRefs: [evidence], dependencyRefs: [...dependencies, { type: 'EVIDENCE', evidence }],
    participantResponsibilities: [],
  };
  if (signal.cancelled) return { snapshot, notice: '' };
  let dispatched=false;
  const result = await transport.request('/api/v1/cases/{id}/goals', 'post', {
    bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId },onWriteDispatch:()=>{dispatched=true;onDispatch?.();},
    header: { 'If-Match': `"case-v${basis.caseVersion}"`, 'Idempotency-Key': key }, body,
  });
  if(signal.cancelled)return {snapshot:{view:{kind:'unavailable'}},notice:''};
  const disposition=goalMutationDisposition(result,dispatched,201);
  if(disposition==='denied')return {snapshot:{view:{kind:'unavailable'}},notice:'暂时无法查看或保存目标。',...(result.kind==='http'&&result.status===401?{sessionExpired:true as const}:{})};
  if(disposition==='unsubmitted')return submission.request?{snapshot,notice:'本次没有再次发送保存；原提交仍待核实。',retry:submission,hideBaseline:true}
    :{snapshot,localDraftUnsubmitted:true,definiteRefusal:true,notice:'本次没有发送保存，请核对填写内容。'};

  const reread = await readUnderstandingGoal(transport, context, locator, signal, true);
  const saved = sameFirstGoal(reread, basis, body);
  if (saved && result.kind === 'data' && result.status === 201 && result.data.operation === 'SAVE'
    && result.data.goalId === saved.goalId && result.data.goalVersion === 1 && result.data.caseVersion === reread.caseVersion) {
    return { snapshot: reread, notice:savedGoalNotice(body,1) };
  }
  if (saved) {
    return { snapshot: reread, notice: '当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。' };
  }
  if(reread.view.kind==='unavailable')return {snapshot:reread,notice:'当前不能查看或保存目标。'};
  const same=sameDraft(reread.draft,basis), unreadable=reread.view.kind==='failed'&&reread.readIssue!=='conflict';
  if(definiteGoalInputRefusal(result,dispatched)){
    // Refused by the service, not an unknown command. Restore only the
    // author's form once the current empty goal, F and original receipt
    // have been freshly verified; otherwise keep it hidden for that proof.
    const checked=await verifyFirstDraftRecovery(transport,context,locator,basis,firstSourceProof(baseline),signal,reread);
    if(checked.sessionExpired)return {snapshot:checked.snapshot,notice:'当前会话已失效，请重新登录。',sessionExpired:true};
    if(checked.exact)return {snapshot:checked.snapshot,localDraftUnsubmitted:true,definiteRefusal:true,notice:'这次目标未保存；请核对本人填写的要求，再由你选择保存草稿或采用。'};
    if(isUnverifiedCurrentRead(checked.snapshot.readIssue))return {snapshot:checked.snapshot,temporaryPreflight:true,definiteRefusal:true,notice:'这次目标提交已被明确拒绝；暂时不能核实当前版本或本人记录，请重新读取后继续填写。'};
    return {snapshot:checked.snapshot,notice:'当前目标或本人记录已变化，不能继续使用旧依据。请重新核对。'};
  }
  if((same||unreadable)&&(disposition==='unknown'||disposition==='recorded'))return {snapshot:reread,notice:unknownSave,retry:{...submission,request:body},
    ...(baseline.origin==='recovered'&&reread.view.kind==='failed'?{hideBaseline:true as const}:{})};
  const notice = disposition==='changed' ? '本次目标未保存，请重新核对当前进展。'
    : '本次未能核实第 1 版目标保存，请重新核对当前进展。';
  return { snapshot: reread, notice: withRecordedBaseline(reread, notice) };
}

function withRecordedBaseline(snapshot: Snapshot, notice: string): string {
  return snapshot.view.kind === 'available' ? '你描述的情况已记录在当前问题下。' + notice : notice;
}

function sameFirstGoal(snapshot: Snapshot, basis: FirstDraft, request: SaveRequest) {
  const saved = snapshot.savedGoal;
  return saved?.goalVersion === 1 && saved.confirmationState === 'UNCONFIRMED'
    && saved.reviewState === 'CURRENT' && saved.boundFormulation.state === 'AVAILABLE'
    && saved.boundFormulation.formulationId === basis.formulationId && saved.boundFormulation.formulationVersion === basis.formulationVersion
    && snapshot.caseVersion === basis.caseVersion + 1
    && matchesSavedGoalContent(saved.content.state === 'AVAILABLE' ? saved.content.value : undefined, request) ? saved : undefined;
}
