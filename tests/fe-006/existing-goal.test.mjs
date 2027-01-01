import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { confirmDisplayedGoal, readUnderstandingGoal, saveRevisedGoal } from '../../apps/miniprogram/pages/understanding-goal/goal';

const id = n => 'f0000000-0000-4000-8000-00000000000' + n;
const [accountId, personId, familyId, caseId, formulationId, goalId, evidenceId] = Array.from({ length: 7 }, (_, i) => id(i + 1));
const context = { accountId, personId, familyId, bearerToken: 'isolated-fe006' };
const locator = { caseId, version: 2 };
const date = '2026-12-10T00:00:00.000Z';
const casePath = '/api/v1/cases/' + caseId;
const binding = { state: 'AVAILABLE', formulationId, formulationVersion: 3 };
const evidence = { type: 'DIALOGUE_MESSAGE', id: evidenceId };
const contents = {
  targetDescription: '隔离目标', observationMethod: '隔离观察', observationWindow: '一周', reviewPoint: '周末',
  protectiveConditions:['原睡眠安排保持','必要联系保留','有分歧时先暂停'], parentActions:['原家长行动'],
  clarification:{statementVersion:'PERSONAL_GOAL_V3',adoption:'ADOPTED',realityChange:{definition:{who:'SELF_AND_TARGET',context:'睡前',event:'争执',recognizer:'双方打断对方'},measurement:{kind:'EVENT_COUNT',countUnit:'TIMES',episodeStart:'开始打断',episodeEnd:'恢复交流'},baseline:{ref:{type:'DIALOGUE_MESSAGE',id:evidenceId},recordedAt:date,reportWindow:'本周',reportClause:{start:0,end:8},windowSpan:{start:0,end:2},contextSpan:{start:2,end:4},eventSpan:{start:4,end:6},valueSpan:{start:6,end:8},value:3},comparison:{direction:'DECREASE'},provenance:{context:{kind:'PRIOR_OWN_SOURCE',span:{start:2,end:4}},event:{kind:'PRIOR_OWN_SOURCE',span:{start:4,end:6}},reportWindow:{kind:'PRIOR_OWN_SOURCE',span:{start:0,end:2}},recognizer:{kind:'THIS_SAVE'},parentAction:{kind:'THIS_SAVE'},observationMethod:{kind:'THIS_SAVE'}}},intent:'OBSERVABLE_CHANGE',reduction:'NO',observableChange:'隔离目标',protections:{
    sleep:{kind:'PROVIDED',index:0,condition:'原睡眠安排保持',caregiverAction:'本人不延后讨论',observation:'记录原作息'},
    necessaryLearningOrContact:{kind:'PROVIDED',index:1,condition:'必要联系保留',caregiverAction:'本人保留渠道',observation:'核对实际联系'},
    familyConflict:{kind:'PROVIDED',index:2,condition:'有分歧时先暂停',caregiverAction:'本人先暂停讨论',observation:'记是否暂停'}}},
  baselineRefs: { state: 'AVAILABLE', value: [evidence] },
  dependencyRefs: { state: 'AVAILABLE', value: [{ type: 'EVIDENCE', evidence }] },
  participantResponsibilities: { state: 'AVAILABLE', value: [{ personId, responsibility: '隔离本人责任', evidenceRefs: [evidence] }] },
};
const saved = { state: 'PRESENT', goalId, goalVersion: 2, lifecycleStatus: 'ACTIVE', confirmationState: 'UNCONFIRMED',
  reviewState: 'CURRENT', boundFormulation: binding, content: { state: 'AVAILABLE', value: contents }, confirmation: { state: 'UNAVAILABLE' } };
const signal = () => createRequestOwner().signal;

function server(options = {}) {
  const calls = [];
  let version = locator.version;
  let phase = 'GOALS';
  let goal = options.goal ?? saved;let pending,adopted=options.adopted;const messageReplies=new Map();let sequence=10;const nextToken=()=> 'f0000000-0000-4000-8000-'+String(++sequence).padStart(12,'0');
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const path = new URL(request.url).pathname;
    const body = request.data && JSON.parse(request.data);
    const query=new URL(request.url).searchParams;calls.push({ path, query:Object.fromEntries(query),method: request.method, body, header: request.header });
    let reply;
    if(options.r8ReadFailure&&request.method==='GET'&&path.endsWith(options.r8ReadFailure.endpoint)&&!query.has('observationKind')&&!query.has('baselineForGoalId')){const failure=options.r8ReadFailure.kind;reply=failure==='timeout'?undefined:[Number(failure),{code:failure==='500'?'INTERNAL_ERROR':failure==='409'?'STALE_CASE_VERSION':failure==='401'?'UNAUTHENTICATED':failure==='403'?'FORBIDDEN':'CASE_NOT_FOUND',message:'isolated'}];}
    else if(options.preflightFailure&&request.method==='GET'&&path.endsWith('/goals/current')&&!query.has('observationKind')&&!query.has('baselineForGoalId')){const failure=options.preflightFailure;reply=failure==='timeout'?undefined:[Number(failure),{code:failure==='500'?'INTERNAL_ERROR':failure==='409'?'STALE_CASE_VERSION':failure==='401'?'UNAUTHENTICATED':'CASE_NOT_FOUND',message:'isolated'}];}
    else if (path === '/api/v1/me') reply = [200, { account: { id: accountId, status: 'ACTIVE', createdAt: date },
      person: { id: personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    else if (path === '/api/v1/families/current') reply = [200, { id: familyId, createdAt: date, isManager: !options.noManager }];
    else if (path === '/api/v1/cases' && options.caseError) reply = [options.caseError, {
      code: options.caseError === 403 ? 'CASE_ACCESS_DENIED' : 'UNAUTHENTICATED', message: 'isolated',
    }];
    else if (path === '/api/v1/cases') reply = [200, { items: [{ id: caseId, status: options.hold ? 'SAFETY_HOLD' : 'OPEN',
      primary: true, version, phase, createdAt: date, updatedAt: date }] }];
    else if(request.method==='GET'&&(query.has('observationKind')||query.has('baselineForGoalId'))&&options.r9auditReceipt){const f=options.r9auditReceipt;reply=f==='broken-200'?[200,{}]:f==='denied'?[403,{code:'FORBIDDEN',message:'isolated'}]:f==='conflict'?[409,{code:'STALE_CASE_VERSION',message:'isolated'}]:f==='timeout'?undefined:[500,{code:'INTERNAL_ERROR',message:'isolated'}];}
    else if(request.method==='GET'&&query.has('observationKind')&&options.observationError)reply=[options.observationError,{code:options.observationError===500?'INTERNAL_ERROR':'CASE_NOT_FOUND',message:'isolated'}];
    else if (request.method === 'GET') reply = [200, { caseId, caseVersion: version, currentFormulation: { ...binding, status: 'CONFIRMED', reviewState: 'CURRENT' },
      ...(options.flow&&query.has('observationKind')?{ownCurrentObservation:(query.get('observationKind')==='ADOPTED'?(options.nextAdopted??adopted):(options.nextPending??pending))??{state:'UNAVAILABLE'}}:{}),
      ...(query.has('baselineForGoalId')?{ownOriginalBaseline:options.original??{state:'UNAVAILABLE'}}:{}),
      goal:options.nextGoalRead??goal, save: options.lockSave ? { decision: 'BLOCKED' } : { decision: 'ALLOWED', basis: { caseVersion: version, formulationId, formulationVersion: 3 } },
      confirm: options.lockConfirm || phase === 'PLANNING' ? { decision: 'BLOCKED' }
        : { decision: 'ALLOWED', basis: { caseVersion: version, goalId, goalVersion: goal.goalVersion ?? 2 } } }];
    else if(options.denyMessage&&path.endsWith('/messages'))reply=[404,{code:'CASE_NOT_FOUND',message:'isolated'}];
    else if(options.validationReject&&path.endsWith('/messages')&&body.content.includes('\u0000'))
      reply=[422,{code:options.malformedValidation?'NOT_A_VALIDATION_ERROR':'VALIDATION_ERROR',message:'Observation did not pass validation'}];
    else if(options.unknownMessage&&path.endsWith('/messages')){}
    else if(options.flow&&path.endsWith('/messages')){
      const replacing=body.selection.action==='REPLACE_PENDING',k=request.header['Idempotency-Key'],replay=messageReplies.get(k);
      if(replay){expect(body).toEqual(replay.body);reply=replay.reply;}
      else if(replacing?pending?.proof?.selectionToken!==body.selection.expectedSelectionToken:!!pending)reply=[409,{code:'STALE_CASE_VERSION',message:'stale'}];
      else{pending={state:'AVAILABLE',kind:'PENDING',caseId,caseVersion:version,goalId,goalVersion:goal.goalVersion,formulationId,formulationVersion:3,messageId:nextToken(),recordedAt:date,content:body.content,proof:{kind:'DIRECT',selectionToken:nextToken()}};
      reply=[201,{id:pending.messageId,caseId,recordedAt:date}];messageReplies.set(k,{body,reply});options.acceptedMessages=(options.acceptedMessages??0)+1;
      if(options.loseMessageReceipt){options.loseMessageReceipt=false;reply=undefined;}}
    }
    else if (options.deny) reply = [404, { code: 'CASE_NOT_FOUND', message: 'isolated' }];
    else if (options.conflict) reply = [409, { code: 'STALE_CASE_VERSION', message: 'isolated' }];
    else if(options.r9MutationRefusal&&request.method==='POST'&&body.operation==='SAVE'){const code=options.r9MutationRefusal;reply=[code==='VALIDATION_ERROR'?422:409,{code,message:'isolated rejected goal'}];if(options.r9RefusalReadbackFailure){options.preflightFailure='500';options.r9RefusalReadbackFailure=false;}}
    else if(options.r9BrokenResponse&&request.method==='POST'&&(body.operation==='SAVE'||body.operation==='CONFIRM')){const fail=options.r9BrokenResponse;options.r9BrokenResponse=null;reply=fail==='timeout'?undefined:fail==='valid-500'?[500,{code:'INTERNAL_ERROR',message:'isolated'}]:[fail==='broken-201'?201:502,{}];}
    else if(options.loseSave&&body.operation==='SAVE'){options.loseSave=false;}
    else if (body.operation === 'SAVE') {
      version++;
      goal = { ...goal, goalVersion: goal.goalVersion + 1, content: { state: 'AVAILABLE', value: { ...contents,
        parentActions: body.parentActions, reviewPoint: body.reviewPoint, protectiveConditions: body.protectiveConditions,clarification:body.clarification } } };
      if(options.flow){
        const wrap=value=>({state:'AVAILABLE',value});
        const {operation,problemFormulationId,problemFormulationVersion,currentObservationSelection:sel,...values}=body;
        goal.content=wrap({...values,baselineRefs:wrap(values.baselineRefs),dependencyRefs:wrap(values.dependencyRefs),participantResponsibilities:wrap(values.participantResponsibilities)});
        if(sel){
          const before=sel.action==='CARRY_ADOPTED'?adopted:pending;
          expect(sel).toEqual({action:sel.action,goalId,goalVersion:goal.goalVersion-1,expectedSelectionToken:before.proof.selectionToken});
          const rotated={...before,caseVersion:version,goalVersion:goal.goalVersion,proof:{kind:'DIRECT',selectionToken:nextToken()}};
          if(sel.action==='ADOPT_PENDING'||sel.action==='CARRY_ADOPTED'){adopted={...rotated,kind:'ADOPTED'};pending=undefined;}
          if(sel.action==='CARRY_PENDING')pending=rotated;
          if(sel.action==='DISCARD_PENDING')pending=undefined;
        }
      }
      reply = [201, { operation: 'SAVE', goalId, goalVersion: goal.goalVersion, caseVersion: version, phase, confirmationState: 'UNCONFIRMED' }];if(options.r9CommittedBroken){reply=[201,{}];options.r9CommittedBroken=false;}
    } else {
      version++;
      phase = 'PLANNING';
      goal = { ...goal, confirmationState: 'CONFIRMED', confirmation: { state: 'AVAILABLE', confirmedBy: personId, confirmedAt: date } };
      if (!options.timeout) reply = [200, { operation: 'CONFIRM', goalId, goalVersion: goal.goalVersion, caseVersion: version,
        phase, confirmationState: 'CONFIRMED', confirmedBy: personId, confirmedAt: date }];
    }
    const dispatch=options.r8HoldRead&&request.method==='GET'&&path.endsWith('/goals/current')&&!query.has('observationKind')&&!query.has('baselineForGoalId')?options.r8HoldRead:options.holdSource&&(query.has('observationKind')||query.has('baselineForGoalId'))?options.holdSource:queueMicrotask;
    dispatch(() => reply
      ? request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json', ...(options.flow&&path.endsWith('/messages')&&reply[0]===201?{'Cache-Control':'no-store'}:{}), ...(request.method==='GET' && new URL(request.url).pathname.endsWith('/goals/current') && reply[0]===200 ? {'Cache-Control':'no-store'} : {}) } })
      : request.fail({ errMsg: 'request:fail timeout' }));
    return { abort() {} };
  } } });
  return { transport, calls };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('revises and then separately confirms the saved target through the native panel', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/goal-panel');
  const { transport, calls } = server();
  const panel = { ...registration.methods, data: registration.data,
    setData(update) { this.data = { ...this.data, ...update }; } };
  panel.configure(transport, context, locator);
  await panel.loadGoal();
  expect(panel.data.view.goal).toMatchObject({ version: 2, binding: '目标依据第 3 版问题理解。' });
  panel.openDraft();
  panel.updateActionRow({ currentTarget: { dataset: { id:panel.data.draft.actionRows[0].id } }, detail: { value: '改成家长独立记录' } });
  panel.clarifyGoal({currentTarget:{dataset:{field:'adopt'}},detail:{value:''}});
  panel.considerDraft();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  await panel.saveDraftRevision();
  expect(panel.data.view.goal).toMatchObject({ version: 3, status: '待确认' });
  expect(panel.data.notice).toBe('已保存第 3 版目标，仍待你另行确认。');
  panel.reviewConfirmation();
  panel.deferConfirmation();
  await panel.submitConfirmation();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(panel.data.notice).toBe('已核实你确认了第 3 版目标。');
  const writes = calls.filter(call => call.method === 'POST');
  expect(writes.map(call => call.body)).toMatchObject([
    { operation: 'SAVE', baselineRefs: [evidence], parentActions: ['改成家长独立记录'] },
    { operation: 'CONFIRM', goalId, goalVersion: 3 },
  ]);
});

it.each([
  [{ goal: { state: 'ABSENT' } }, '当前还没有目标。'],
  [{ goal: { state: 'MASKED' } }, '当前目标对本会话不可见。'],
])('never offers a first baseline or invents content', async (configuration, goalMessage) => {
  const { transport, calls } = server(configuration);
  const current = await readUnderstandingGoal(transport, context, locator, signal());
  expect(current.view).toMatchObject({ goal: null, goalMessage, canConfirm: false });
  expect(current).not.toHaveProperty('draft');
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('separates SAVE readiness and CONFIRM readiness and preserves server authority', async () => {
  const saveOnly = server({ lockConfirm: true });
  const shown = await readUnderstandingGoal(saveOnly.transport, context, locator, signal());
  expect(shown).toHaveProperty('draft');
  expect(shown).not.toHaveProperty('confirmation');
  const confirmOnly = server({ lockSave: true });
  const ready = await readUnderstandingGoal(confirmOnly.transport, context, locator, signal());
  expect(ready).not.toHaveProperty('draft');
  expect(ready).toHaveProperty('confirmation');
  for (const configuration of [{ noManager: true }, { hold: true }]) {
    const blocked = server(configuration);
    expect((await confirmDisplayedGoal(blocked.transport, context, locator, ready.confirmation, 'a'.repeat(32), signal())).view.kind).toBe('unavailable');
    expect(blocked.calls.every(call => call.method === 'GET')).toBe(true);
  }
});

it('keeps conflict and loss distinct and does not attribute a timed-out confirmation to this request', async () => {
  for (const configuration of [{ conflict: true }, { deny: true }, { timeout: true }]) {
    const { transport, calls } = server(configuration);
    const current = await readUnderstandingGoal(transport, context, locator, signal());
    const result = await confirmDisplayedGoal(transport, context, locator, current.confirmation, 'b'.repeat(32), signal());
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
    if (configuration.timeout) expect(result.notice).toBe('当前读取到这版目标已确认。');
    else if (configuration.deny) expect(result.view).toEqual({ kind: 'unavailable' });
    else expect(result.notice).toContain('已变化');
  }
});

it('does not write revised content after the exact baseline becomes masked', async () => {
  const available = server();
  const old = await readUnderstandingGoal(available.transport, context, locator, signal());
  const blocked = server({ goal: { ...saved, content: { state: 'AVAILABLE', value: { ...contents, baselineRefs: { state: 'MASKED' } } } } });
  const result = await saveRevisedGoal(blocked.transport, context, locator, old.draft,
    { ...contents, parentActions: ['修改行动'] }, 'a'.repeat(32), signal());
  expect(result.notice).toContain('基线已变化');
  expect(blocked.calls.every(call => call.method === 'GET')).toBe(true);
});

it.each([[500, 'failed'], [401, 'unavailable'], [403, 'unavailable']])(
  'classifies a current-case list HTTP %s without reaching goal content', async (caseError, kind) => {
    const { transport, calls } = server({ caseError });
    const { view } = await readUnderstandingGoal(transport, context, locator, signal());
    expect(view).toEqual({ kind });
    expect(calls.at(-1).path).toBe('/api/v1/cases');
  },
);

it('recovers the goal panel through the normal read action after a current-case service error', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  await import('../../apps/miniprogram/pages/understanding-goal/goal-panel');
  const configuration = { caseError: 500 };
  const { transport, calls } = server(configuration);
  const panel = { ...registration.methods, data: registration.data, setData(update) { this.data = { ...this.data, ...update }; } };
  panel.configure(transport, context, locator);
  await panel.loadGoal();
  expect(panel.data.view).toEqual({ kind: 'failed' });
  configuration.caseError = undefined;
  await panel.loadGoal();
  expect(panel.data.view).toMatchObject({ kind: 'available', goal: { version: 2 } });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('T112 selects a person-chosen complete occurrence by Unicode scalar position, not the first matching phrase or a numeric suffix',async()=>{
  const {signedSourceSlice}=await import('../../apps/miniprogram/pages/understanding-goal/goal');
  const raw='😀上周3次\n本周13次，另有3次';
  const units=Array.from(raw);
  const last=units.lastIndexOf('3');
  expect(signedSourceSlice(raw,last,last+1)).toEqual({span:{start:last,end:last+2},text:'3次'});
  expect(signedSourceSlice(raw,units.indexOf('1')+1,units.indexOf('1')+2,'valueSpan')).toBeUndefined();
  expect(signedSourceSlice(raw,1,0)).toBeUndefined();
});
it('T112 rejects the V2 permissive confirmation projection even if all old text was retained',async()=>{
  const old=structuredClone(saved);old.content.value.clarification={statementVersion:'PERSONAL_GOAL_V2',intent:'OBSERVABLE_CHANGE',observableChange:contents.targetDescription,reduction:'NO'};const {transport}=server({goal:old});const snap=await readUnderstandingGoal(transport,context,locator,signal());
  expect(snap.confirmation).toBeUndefined();
});

async function editingCurrent(page,options={}) {
  let registration,seq=0;
  vi.stubGlobal('wx',{getRandomValues({success}){success({randomValues:new Uint8Array(16).fill(++seq).buffer});}});
  vi.stubGlobal('Component',component=>{registration=component;});
  if(page==='index')await import('../../apps/miniprogram/pages/understanding-goal/index');
  else await import('../../apps/miniprogram/pages/understanding-goal/goal-panel');
  const seed=structuredClone(saved);
  seed.content.value.clarification={statementVersion:'PERSONAL_GOAL_V3',adoption:'DRAFT',originalExpectation:'要他听话，两小时以内',reduction:'NO',protections:contents.clarification.protections};
  Object.assign(options,{goal:options.goal??seed,flow:true});
  const {transport,calls}=server(options);
  const panel={...registration.methods,data:registration.data,setData(patch,done){this.data={...this.data,...patch};done?.();},selectComponent(){return undefined;}};
  panel.configure(transport,context,locator);if(page==='index')await panel.loadGoalOnly();else await panel.loadGoal();
  const event=(dataset,value)=>({currentTarget:{dataset},detail:{value}});
  return {panel,event,calls,transport,posts:()=>calls.filter(r=>r.method==='POST')};
}
it.each(['index','goal-panel'])('T112 %s binds actual current recording, explicit replacement and V3 adoption to exact versions and separate confirmation',async page=>{
  const {panel,event,calls,posts}=await editingCurrent(page);
  panel.openDraft();await panel.lookupPendingObservation();
  expect(panel.data.draft.sourceUI).toBeNull();expect(posts()).toHaveLength(0);
  panel.editCurrentNote(event({},'昨天的旧记录'));await panel.recordObservation();
  expect(panel.data.draft.sourceUI).toMatchObject({kind:'PENDING',content:'昨天的旧记录'});const first=posts()[0];
  expect(first).toMatchObject({body:{mode:'CURRENT_GOAL_OBSERVATION',selection:{action:'RECORD_IF_NONE'},goalVersion:2,expectedCaseVersion:2},header:{'If-Match':'"case-v2"'}});
  const raw='😀上周睡前争执13次；本周睡前争执3次';
  panel.editCurrentNote(event({},raw));await panel.replaceObservation();expect(posts()).toHaveLength(1);
  panel.askReplaceObservation();await panel.replaceObservation();
  expect(posts()[1].body.selection.action).toBe('REPLACE_PENDING');expect(posts()[1].body.selection.expectedSelectionToken).toBeTruthy();
  expect(panel.data.draft.sourceUI.content).toBe(raw);
  for(const [field,val] of Object.entries({who:'SELF_AND_TARGET',kind:'EVENT_COUNT',countUnit:'TIMES',episodeStart:'当双方都开始提高声音',episodeEnd:'到双方恢复自然交流',recognizer:'双方以高声打断彼此',value:'3',direction:'DECREASE'}))panel.realityInput(event({field},val));
  const glyphs=Array.from(raw),start=glyphs.lastIndexOf('本');
  for(const [role,from,to] of [['reportClause',start,glyphs.length-1],['windowSpan',start,start+1],['contextSpan',start+2,start+3],['eventSpan',start+4,start+5],['valueSpan',start+6,start+7]]){
    panel.sourceRole(event({role}));panel.sourcePoint(event({position:from}));panel.sourcePoint(event({position:to}));
  }
  panel.clarifyGoal(event({field:'observableChange'},'不只要求听话，想减少睡前争执'));panel.clarifyGoal(event({field:'adopt'}));
  panel.chooseObservation(event({action:'ADOPT_PENDING'}));panel.chooseObservation(event({action:'ADOPT_PENDING'}));expect(posts()).toHaveLength(2);
  panel.considerDraft();await panel.saveDraftRevision();
  const third=posts()[2];expect(third.body).toMatchObject({operation:'SAVE',currentObservationSelection:{action:'ADOPT_PENDING',goalVersion:2},clarification:{statementVersion:'PERSONAL_GOAL_V3',originalExpectation:'要他听话，两小时以内',adoption:'ADOPTED',realityChange:{baseline:{value:3,reportClause:{start,end:glyphs.length}}}}});
  expect(calls.some(c=>c.query.observationForGoalVersion==='3'&&c.query.observationKind==='ADOPTED')).toBe(true);
  expect(panel.data.view).toMatchObject({canConfirm:true,goal:{version:3,status:'待确认'}});
  await panel.submitConfirmation();expect(posts()).toHaveLength(3);panel.reviewConfirmation();await panel.submitConfirmation();
  expect(posts()[3]).toMatchObject({body:{operation:'CONFIRM',goalId,goalVersion:3},header:{'If-Match':'"case-v3"'}});
  expect(new Set(posts().map(r=>r.header['Idempotency-Key'])).size).toBe(4);expect(panel.data.view.goal.status).toBe('已确认');
});
it.each(['index','goal-panel'])('T112 %s carries then discards pending material only by explicit separate exact-token SAVE',async page=>{
  const {panel,event,posts}=await editingCurrent(page); panel.openDraft();
  panel.editCurrentNote(event({},'这周尚未摸清实际情况。'));await panel.recordObservation();
  panel.chooseObservation(event({action:'CARRY_PENDING'}));panel.considerDraft();await panel.saveDraftRevision();
  expect(posts()[1].body.currentObservationSelection).toMatchObject({action:'CARRY_PENDING',goalVersion:2});
  expect(panel.data.view.canConfirm).toBe(false);
  panel.openDraft();await panel.lookupPendingObservation();expect(panel.data.draft.sourceUI.content).toBe('这周尚未摸清实际情况。');
  panel.chooseObservation(event({action:'DISCARD_PENDING'}));panel.considerDraft();await panel.saveDraftRevision();
  expect(posts()[2].body.currentObservationSelection).toMatchObject({action:'DISCARD_PENDING',goalVersion:3});
  expect(posts()[1].body.currentObservationSelection.expectedSelectionToken).not.toBe(posts()[2].body.currentObservationSelection.expectedSelectionToken);
  panel.openDraft();await panel.lookupPendingObservation();expect(panel.data.draft.sourceUI).toBeNull();expect(posts()).toHaveLength(3);
});

it.each(['index','goal-panel'])('T112 %s leaves an unchanged source alone; explicitly carrying ADOPTED preserves its exact definition and measurement',async page=>{
 const src={state:'AVAILABLE',kind:'ADOPTED',caseId,caseVersion:2,goalId,goalVersion:2,formulationId,formulationVersion:3,messageId:evidenceId,content:'本周睡前争执三次',recordedAt:date,proof:{kind:'DIRECT',selectionToken:id(8)}};
 const {panel,event,posts}=await editingCurrent(page,{goal:saved,adopted:src});
 panel.openDraft();await panel.lookupAdoptedObservation();panel.chooseObservation(event({action:'CARRY_ADOPTED'}));panel.considerDraft();await panel.saveDraftRevision();expect(posts()).toHaveLength(0);
 panel.openDraft();await panel.lookupAdoptedObservation();panel.updateDraft(event({index:5},'周日晚饭后复盘'));panel.chooseObservation(event({action:'CARRY_ADOPTED'}));
 panel.considerDraft();await panel.saveDraftRevision();expect(posts()).toHaveLength(1);
 expect(posts()[0].body).toMatchObject({reviewPoint:'周日晚饭后复盘',currentObservationSelection:{action:'CARRY_ADOPTED',expectedSelectionToken:id(8)},clarification:{adoption:'ADOPTED',realityChange:{baseline:contents.clarification.realityChange.baseline,definition:contents.clarification.realityChange.definition,measurement:contents.clarification.realityChange.measurement}}});
});
it.each(['index','goal-panel'])('T112 %s retries an unverified SAVE with only the original key, exact fields and prior goal version',async page=>{
 const {panel,event,posts}=await editingCurrent(page,{loseSave:true});
 panel.openDraft();panel.updateDraft(event({index:5},'下一周周末再核对'));panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(true);
 await panel.saveDraftRevision();expect(posts()).toHaveLength(2); expect(posts()[1].body).toEqual(posts()[0].body);
 expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);expect(panel.data.view.goal.version).toBe(3);
});
it('T112 preserves zero, occurrence false, clock-origin zero, seconds vs minutes, count units, and same-quote Unicode positions without guessing',async()=>{
 const {changeReality,signedSourceSlice,hasReviewedLayout}=await import('../../apps/miniprogram/pages/understanding-goal/goal');
 const build=steps=>steps.reduce((draft,[k,v])=>changeReality(draft,k,v),{answers:{protections:{},intent:'',reduction:'',observableChange:''},fields:[],actionRows:[],conditionRows:[],stage:'editing'});
 expect(build([['kind','OCCURRENCE'],['value','false'],['direction','BECOME_PRESENT']]).answers.realityChange).toMatchObject({baseline:{value:false},comparison:{direction:'BECOME_PRESENT'}});
 expect(build([['kind','TIME_OF_DAY'],['clockOriginMinute','00:00'],['value','22:30'],['direction','TARGET'],['threshold','19:10']]).answers.realityChange).toMatchObject({measurement:{clockOriginMinute:0},baseline:{value:1350},comparison:{threshold:1150}});
 for(const unit of ['SECOND','MINUTE'])expect(build([['kind','DURATION'],['unit',unit],['value','0'],['direction','INCREASE']]).answers.realityChange).toMatchObject({measurement:{unit},baseline:{value:0}});
 for(const countUnit of ['TIMES','DAYS','ITEMS'])expect(build([['kind','EVENT_COUNT'],['countUnit',countUnit],['value','0'],['direction','INCREASE']]).answers.realityChange).toMatchObject({measurement:{countUnit},baseline:{value:0}});
 const raw='😀e\u0301。\n上周3次；这周13次';expect(signedSourceSlice(raw,1,2)).toEqual({span:{start:1,end:3},text:'e\u0301'});
 expect(signedSourceSlice(raw,0,6,'reportClause')).toBeUndefined(); const b=contents.clarification.realityChange.baseline;
 expect(hasReviewedLayout({baseline:b})).toBe(true);expect(hasReviewedLayout({baseline:{...b,valueSpan:b.eventSpan}})).toBe(false);
});
it('T112 does not open formal confirmation on masked other-member dependencies or on a substituted V3 evidence ref',async()=>{
 for(const field of ['participantResponsibilities','dependencyRefs','baselineRefs']){
  const g=structuredClone(saved);g.content.value[field]={state:'MASKED'};
  const {transport,calls}=server({goal:g});const snap=await readUnderstandingGoal(transport,context,locator,signal());
  expect(snap.view.canConfirm).toBe(false);expect(snap.confirmation).toBeUndefined();expect(snap.draft).toBeUndefined();expect(calls.every(c=>c.method==='GET')).toBe(true);
 }
 const g=structuredClone(saved);g.content.value.clarification.realityChange.baseline.ref.id=id(9);const snap=await readUnderstandingGoal(server({goal:g}).transport,context,locator,signal());expect(snap.view.canConfirm).toBe(false);
});
it('T112 a different own source cannot inherit four supposedly reviewed pieces from an earlier receipt',async()=>{
 const {installSource,pickSource}=await import('../../apps/miniprogram/pages/understanding-goal/goal');
 const h={}, prior=contents.clarification.realityChange;
 const view=installSource(h,{id:id(9),content:'本周睡前争执三次',recordedAt:date},'PENDING');
 let d={fields:[],actionRows:[],conditionRows:[],answers:{realityChange:prior,observableChange:'',intent:'',reduction:'',protections:{}},stage:'editing',sourceUI:{...view,role:'valueSpan'}};
 d=pickSource(h,d,6);d=pickSource(h,d,7);expect(d.answers.realityChange.baseline).toEqual({ref:{type:'DIALOGUE_MESSAGE',id:id(9)},recordedAt:date,valueSpan:{start:6,end:8}});
 expect(d.answers.realityChange.provenance.context).toBeUndefined();expect(d.answers.realityChange.provenance.recognizer).toEqual({kind:'THIS_SAVE'});
});
it('T112 both native entry templates accept the full contracted original wish, and SAVE returns its exact text unchanged',async()=>{
 const fs=await import('node:fs/promises');
 const markup=await fs.readFile(new URL('../../apps/miniprogram/pages/understanding-goal/goal-panel.wxml',import.meta.url),'utf8');
 expect(markup).toMatch(/<textarea\b[^>]*data-field="originalExpectation"[^>]*maxlength="4000"/u);
 const wish='我希望孩子听话，仍想保留这段原话。\n'+'现实里发生的变化。'.repeat(361)+'😀e\u0301';expect(wish.length).toBeGreaterThan(3000);expect(wish.length).toBeLessThanOrEqual(4000);
 const {panel,event,posts}=await editingCurrent('index');panel.openDraft();panel.realityInput(event({field:'originalExpectation'},wish));panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);expect(posts()[0].body.clarification.originalExpectation).toBe(wish);
 panel.openDraft();expect(panel.data.draft.answers.originalExpectation).toBe(wish);
});

it.each(['index','goal-panel'])('A2 C1/C2 %s known denial after display removes all prior goal and draft text and opportunities to submit',async page=>{
 const options={goal:saved}; const {panel,event,calls,posts}=await editingCurrent(page,options);
 panel.openDraft();panel.editCurrentNote(event({},'isolated temporary note'));
 options.caseError=403;await panel.recordObservation();
 expect(posts()).toHaveLength(0);expect(calls.at(-1).path).toBe('/api/v1/cases');
 expect(panel.data.view).toEqual({kind:'unavailable'});expect(panel.data.draft).toBeNull();
 expect(JSON.stringify(panel.data)).not.toContain('隔离目标');expect(JSON.stringify(panel.data)).not.toContain('原家长行动');
 const count=calls.length;
 panel.openDraft();panel.editCurrentNote(event({},'attempt to reuse prior draft'));await panel.recordObservation();
 panel.considerDraft();await panel.saveDraftRevision();panel.reviewConfirmation();await panel.submitConfirmation();
 expect(calls).toHaveLength(count);expect(panel.data.draft).toBeNull();
});
it.each(['index','goal-panel'])('A2 C7 %s timeout and defer/resume preserves one original observation command and its idempotency key',async page=>{
 const options={goal:saved,unknownMessage:true}; const {panel,event,posts}=await editingCurrent(page,options);
 panel.openDraft();panel.editCurrentNote(event({},'a single past observation'));await panel.recordObservation();
 const first=posts()[0];expect(first).toBeDefined();
 panel.deferDraft();panel.openDraft();panel.editCurrentNote(event({},'a single past observation'));await panel.recordObservation();
 expect(posts()).toHaveLength(2);expect(posts()[1].body).toEqual(first.body);
 expect(posts()[1].header).toEqual(first.header);
});
it.each(['index','goal-panel'])('A2 C6 %s same exact previously selected ADOPTED span does not change adoption or write',async page=>{
 const src={state:'AVAILABLE',kind:'ADOPTED',caseId,caseVersion:2,goalId,goalVersion:2,formulationId,formulationVersion:3,messageId:evidenceId,content:'本周睡前争执三次',recordedAt:date,proof:{kind:'DIRECT',selectionToken:id(8)}};
 const {panel,event,posts}=await editingCurrent(page,{goal:saved,adopted:src});
 panel.openDraft();await panel.lookupAdoptedObservation();const before=structuredClone(panel.data.draft.answers.realityChange);
 panel.sourceRole(event({role:'contextSpan'}));panel.sourcePoint(event({position:2}));panel.sourcePoint(event({position:3}));
 expect(panel.data.draft.answers.realityChange).toEqual(before);expect(panel.data.draft.answers.adoption).toBe('ADOPTED');
 panel.considerDraft();await panel.saveDraftRevision();expect(posts()).toHaveLength(0);
});
it.each(['index','goal-panel'])('A2 C5 %s count to clock changes displayed and serialized measure together',async page=>{
 const {panel,event}=await editingCurrent(page,{goal:saved});panel.openDraft();
 expect(panel.data.draft.actualValueText).toBe('3');panel.realityInput(event({field:'kind'},'TIME_OF_DAY'));
 expect(panel.data.draft.answers.realityChange.baseline.value).toBeUndefined();expect(panel.data.draft.actualValueText).toBe('');
});

it.each(['index','goal-panel'])('A2 C1 %s explicit private POST 404 clears old text',async page=>{
 const {panel,event,posts}=await editingCurrent(page,{goal:saved,denyMessage:true});
 panel.openDraft();panel.editCurrentNote(event({},'private old text'));await panel.recordObservation();
 expect(posts()).toHaveLength(1);expect(panel.data.view).toEqual({kind:'unavailable'});expect(panel.data.draft).toBeNull();
});
it.each(['index','goal-panel'])('A2 C2 %s 201 followed by exact PENDING 404 does not disclose or reuse old goal',async page=>{
 const {panel,event,posts,calls}=await editingCurrent(page,{goal:saved,observationError:404});
 panel.openDraft();panel.editCurrentNote(event({},'private note recorded'));await panel.recordObservation();
 expect(posts()).toHaveLength(1);expect(calls.at(-1).query.observationKind).toBe('PENDING');
 expect(panel.data.view).toEqual({kind:'unavailable'});expect(panel.data.draft).toBeNull();
 expect(JSON.stringify(panel.data)).not.toContain('private note recorded');
});
it.each(['index','goal-panel'])('A2 C1/C7 %s transient preflight has no POST, preserves editable authored input instead of an unresolved command',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'真正观察'));options.caseError=500;await panel.recordObservation();expect(posts()).toHaveLength(0);
 expect(panel.data.view.kind).toBe('available');expect(panel.data.draft.observationPending).toBe(false);
 expect(panel.data.draft.currentNote).toBe('真正观察');panel.editCurrentNote(event({},'本人修改后的观察'));panel.deferDraft();panel.openDraft();
 expect(panel.data.draft.stage).toBe('editing');expect(posts()).toHaveLength(0);
 options.caseError=undefined;await panel.recordObservation();expect(posts()).toHaveLength(1);
 expect(posts()[0].body.content).toBe('本人修改后的观察');expect(panel.data.draft.observationPending).toBe(false);
 expect(panel.data.draft.sourceUI.content).toBe('本人修改后的观察');
});
it.each(['index','goal-panel'])('A2 C7 %s timed-out replacement reuses exact original selection token, body and key through defer and fresh view read',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'最初待核'));await panel.recordObservation();panel.editCurrentNote(event({},'新的待核观察'));
 panel.askReplaceObservation();options.loseMessageReceipt=true;await panel.replaceObservation();
 expect(panel.data.draft.observationPending).toBe(true);expect(panel.data.draft.sourceUI).toBeNull();
 const original=posts()[1];expect(original.body.selection.action).toBe('REPLACE_PENDING');
 panel.deferDraft();if(page==='index')await panel.refreshGoal();else await panel.loadGoal();panel.openDraft();
 expect(panel.data.draft.observationPending).toBe(true);
 panel.editCurrentNote(event({},'错误的新正文'));panel.askReplaceObservation();await panel.lookupPendingObservation();await panel.recordObservation();
 expect(posts()).toHaveLength(3);expect(posts()[2]).toEqual(original);
 expect(panel.data.draft.observationPending).toBe(false);expect(panel.data.draft.sourceUI.content).toBe('新的待核观察');
});
it.each(['index','goal-panel'])('A2 C7 %s cold binding has no local private command; previously committed observation is separately read without rewriting',async page=>{
 const options={goal:saved,loseMessageReceipt:true};const {panel,event,posts,transport}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'旧页收到前断线但已记'));await panel.recordObservation();
 expect(posts()).toHaveLength(1);expect(panel.data.draft.observationPending).toBe(true);
 panel.clear();panel.configure(transport,{...context,bearerToken:'isolated-cold-session'},locator);
 if(page==='index')await panel.loadGoalOnly();else await panel.loadGoal();panel.openDraft();
 expect(JSON.stringify(panel.data)).not.toContain('旧页收到前断线但已记');expect(panel.data.draft.observationPending).toBe(false);
 await panel.lookupPendingObservation();expect(panel.data.draft.sourceUI.content).toBe('旧页收到前断线但已记');
 expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2 C5 %s old numerical/boolean/clock/threshold representations clear with new dimensions and direction',async page=>{
 const {panel,event}=await editingCurrent(page,{goal:saved});panel.openDraft();
 const input=(field,value)=>panel.realityInput(event({field},value));
 const empty=(name,field)=>{expect(panel.data.draft[name]).toBe('');expect(field()).toBeUndefined();};
 const r=()=>panel.data.draft.answers.realityChange;
 input('direction','TARGET');input('threshold','4');input('countUnit','DAYS');
 empty('actualValueText',()=>r().baseline.value);empty('thresholdText',()=>r().comparison.threshold);
 input('kind','TIME_OF_DAY');input('clockOriginMinute','00:00');input('value','22:30');input('direction','TARGET');input('threshold','19:10');
 expect(r().measurement.clockOriginMinute).toBe(0);expect(r().baseline.value).toBe(1350);expect(panel.data.draft.actualValueText).toBe('22:30');
 input('direction','EARLIER');empty('thresholdText',()=>r().comparison.threshold);
 input('kind','OCCURRENCE');empty('actualValueText',()=>r().baseline.value);empty('clockOriginText',()=>r().measurement.clockOriginMinute);
 input('value','false');expect(r().baseline.value).toBe(false);expect(panel.data.draft.boolValue).toBe('false');
 input('kind','DURATION');expect(panel.data.draft.boolValue).toBe('');input('unit','SECOND');input('value','0');expect(r().baseline.value).toBe(0);expect(panel.data.draft.actualValueText).toBe('0');
 input('unit','MINUTE');empty('actualValueText',()=>r().baseline.value);
 input('kind','EVENT_COUNT');input('countUnit','ITEMS');input('value','0');expect(r().baseline.value).toBe(0);expect(panel.data.draft.actualValueText).toBe('0');
});
it.each(['index','goal-panel'])('A2 C6 %s actual different occurrence invalidates adoption, exact repeated click does not',async page=>{
 const src={state:'AVAILABLE',kind:'ADOPTED',caseId,caseVersion:2,goalId,goalVersion:2,formulationId,formulationVersion:3,messageId:evidenceId,content:'本周睡前争执三次；另一次睡前',recordedAt:date,proof:{kind:'DIRECT',selectionToken:id(8)}};
 const {panel,event,posts}=await editingCurrent(page,{goal:saved,adopted:src});
 panel.openDraft();await panel.lookupAdoptedObservation();panel.sourceRole(event({role:'contextSpan'}));panel.sourcePoint(event({position:2}));panel.sourcePoint(event({position:3}));panel.deferDraft();panel.openDraft();
 expect(panel.data.draft.answers.adoption).toBe('ADOPTED');await panel.lookupAdoptedObservation();const start=Array.from(src.content).lastIndexOf('睡');
 panel.sourceRole(event({role:'contextSpan'}));panel.sourcePoint(event({position:start}));panel.sourcePoint(event({position:start+1}));
 expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(panel.data.draft.answers.realityChange.baseline.contextSpan).toEqual({start,end:start+2});
 expect(posts()).toHaveLength(0);
});

it.each(['index','goal-panel'])('A2-r2 C3/C7 %s definitive validation refusal allows correction of the original raw note and explicit new recording',async page=>{
 const options={goal:saved,validationReject:true};const {panel,event,posts,calls}=await editingCurrent(page,options);
 panel.openDraft();const original='一段原'+String.fromCharCode(0)+'观察';panel.editCurrentNote(event({},original));
 await panel.recordObservation();
 expect(posts()).toHaveLength(1);expect(posts()[0].body.content).toBe(original);expect(options.acceptedMessages??0).toBe(0);
 expect(panel.data.draft.observationPending).toBe(false);expect(panel.data.draft.currentNote).toBe(original);
 expect(panel.data.notice).toContain('未记录');expect(panel.data.notice).not.toContain('暂未核实');
 panel.deferDraft();panel.openDraft();expect(panel.data.draft.currentNote).toBe(original);
 panel.editCurrentNote(event({},'我改过的观察'));expect(posts()).toHaveLength(1);await panel.recordObservation();
 expect(posts()).toHaveLength(2);expect(posts()[1].body).toEqual({...posts()[0].body,content:'我改过的观察'});
 expect(posts()[1].header['Idempotency-Key']).not.toBe(posts()[0].header['Idempotency-Key']);
 expect(options.acceptedMessages).toBe(1);expect(panel.data.draft.sourceUI).toMatchObject({kind:'PENDING',content:'我改过的观察'});
 expect(calls.at(-1).query.observationKind).toBe('PENDING');expect(panel.data.draft.observationPending).toBe(false);
});
it.each(['index','goal-panel'])('A2-r2 C3/C7 %s definitive replacement refusal preserves exact prior pending source, requires fresh explicit replacement with corrected note/key',async page=>{
 const options={goal:saved,validationReject:true};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'先前已记录的真实观察'));await panel.recordObservation();
 const oldSource=structuredClone(panel.data.draft.sourceUI);
 const original='本次更正'+String.fromCharCode(0)+'观察';panel.editCurrentNote(event({},original));panel.askReplaceObservation();await panel.replaceObservation();
 expect(posts()).toHaveLength(2);expect(posts()[1].body.selection.action).toBe('REPLACE_PENDING');
 expect(options.acceptedMessages).toBe(1);expect(panel.data.draft.observationPending).toBe(false);
 expect(panel.data.draft.currentNote).toBe(original);expect(panel.data.draft.sourceUI).toEqual(oldSource);
 expect(panel.data.draft.replacement).toBe(false);
 panel.editCurrentNote(event({},'本次重新填写的实际观察'));await panel.replaceObservation();await panel.recordObservation();expect(posts()).toHaveLength(2);
 panel.askReplaceObservation();await panel.replaceObservation();expect(posts()).toHaveLength(3);
 expect(posts()[2].body).toEqual({...posts()[1].body,content:'本次重新填写的实际观察'});
 expect(posts()[2].header['Idempotency-Key']).not.toBe(posts()[1].header['Idempotency-Key']);
 expect(options.acceptedMessages).toBe(2);
 expect(panel.data.draft.sourceUI).toMatchObject({kind:'PENDING',content:'本次重新填写的实际观察'});
});
it.each(['index','goal-panel'])('A2-r2 C3/C7 %s deferred rejected replacement keeps the local correction but must re-read the prior pending token and explicitly replace it',async page=>{
 const options={goal:saved,validationReject:true};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'原先待核'));await panel.recordObservation();
 const original='更正'+String.fromCharCode(0)+'观察';panel.editCurrentNote(event({},original));panel.askReplaceObservation();await panel.replaceObservation();
 panel.deferDraft();panel.openDraft();expect(panel.data.draft.currentNote).toBe(original);expect(panel.data.draft.sourceUI).toBeNull();
 panel.editCurrentNote(event({},'我现在重新写的观察'));await panel.recordObservation();await panel.replaceObservation();expect(posts()).toHaveLength(2);
 await panel.lookupPendingObservation();expect(panel.data.draft.sourceUI.content).toBe('原先待核');expect(panel.data.draft.currentNote).toBe('我现在重新写的观察');
 panel.askReplaceObservation();await panel.replaceObservation();expect(posts()).toHaveLength(3);
 expect(posts()[2].body.selection).toEqual(posts()[1].body.selection);expect(posts()[2].header['Idempotency-Key']).not.toBe(posts()[1].header['Idempotency-Key']);
 expect(options.acceptedMessages).toBe(2);expect(panel.data.draft.sourceUI.content).toBe('我现在重新写的观察');
});
it.each(['index','goal-panel'])('A2-r2 C7 %s malformed non-contract 422 does not release unresolved command; only later exact validation rejection permits a new explicit write',async page=>{
 const options={goal:saved,validationReject:true,malformedValidation:true};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 const original='真实观察'+String.fromCharCode(0)+'补充';panel.editCurrentNote(event({},original));await panel.recordObservation();
 expect(panel.data.draft.observationPending).toBe(true);panel.editCurrentNote(event({},'修正尝试'));
 options.malformedValidation=false;await panel.recordObservation();
 expect(posts()).toHaveLength(2);expect(posts()[1].body).toEqual(posts()[0].body);expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);
 expect(panel.data.draft.observationPending).toBe(false);expect(panel.data.draft.currentNote).toBe(original);
 panel.editCurrentNote(event({},'正确的实际观察'));await panel.recordObservation();expect(posts()).toHaveLength(3);
 expect(posts()[2].header['Idempotency-Key']).not.toBe(posts()[1].header['Idempotency-Key']);expect(options.acceptedMessages).toBe(1);
});

const priorAdopted={state:'AVAILABLE',kind:'ADOPTED',caseId,caseVersion:2,goalId,goalVersion:2,formulationId,formulationVersion:3,messageId:evidenceId,content:'本周睡前争执三次',recordedAt:date,proof:{kind:'DIRECT',selectionToken:id(8)}};
async function holdSource(options,call){
 let release;options.holdSource=deliver=>{release=deliver;};
 const reading=call();await vi.waitFor(()=>expect(release).toBeTypeOf('function'));
 delete options.holdSource;return {reading,release};
}
it.each(['index','goal-panel'])('A2-r3 C6/C7 %s asynchronous same-PENDING re-read cannot overwrite the corrected rejected note or restore replacement confirmation',async page=>{
 const options={goal:saved,validationReject:true};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'原来待核的观察'));await panel.recordObservation();
 const bad='更正'+String.fromCharCode(0)+'观察';panel.editCurrentNote(event({},bad));panel.askReplaceObservation();await panel.replaceObservation();
 expect(panel.data.draft.currentNote).toBe(bad);const prior=panel.data.draft.sourceUI.content;
 const {reading,release}=await holdSource(options,()=>panel.lookupPendingObservation());
 panel.editCurrentNote(event({},'我真正改好的观察'));const current=panel.data.draft.currentNote;
 release();await reading;
 expect(panel.data.draft.currentNote).toBe(current);expect(panel.data.draft.replacement).toBe(false);expect(panel.data.draft.sourceUI.content).toBe(prior);
 panel.askReplaceObservation();await panel.replaceObservation();
 expect(posts()).toHaveLength(3);expect(posts()[2].body.content).toBe(current);
 expect(posts()[2].body.selection).toEqual(posts()[1].body.selection);expect(posts()[2].header['Idempotency-Key']).not.toBe(posts()[1].header['Idempotency-Key']);
});
it.each(['index','goal-panel'])('A2-r3 C6 %s same ADOPTED source read preserves all current independently editable state and does not re-adopt a real edit',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 await panel.lookupAdoptedObservation();panel.chooseObservation(event({action:'CARRY_ADOPTED'}));
 panel.editCurrentNote(event({},'点查看前写下的笔记'));const {reading,release}=await holdSource(options,()=>panel.lookupAdoptedObservation());
 expect(panel.data.draft.currentNote).toBe('点查看前写下的笔记');
 panel.editCurrentNote(event({},'等待时的新笔记'));panel.updateDraft(event({index:5},'下个星期天自己复盘'));
 panel.realityInput(event({field:'originalExpectation'},'本人完整原诉求😀\n不代替我确认'));
 panel.addProtectionRow();const pRow=panel.data.draft.conditionRows.at(-1).id;panel.updateProtectionRow(event({id:pRow},'家长保持安全休息\n下一行'));
 panel.addActionRow();const aRow=panel.data.draft.actionRows.at(-1).id;panel.updateActionRow(event({id:aRow},'自己准备再聊'));
 panel.realityInput(event({field:'kind'},'TIME_OF_DAY'));panel.realityInput(event({field:'value'},'22:30'));
 const expected=structuredClone(panel.data.draft);release();await reading;
 for(const k of ['fields','answers','conditionRows','actionRows','actualValueText','boolValue','thresholdText','clockOriginText','currentNote'])expect(panel.data.draft[k]).toEqual(expected[k]);
 expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(panel.data.draft.sourceUI.content).toBe(priorAdopted.content);
 expect(posts()).toHaveLength(0);
});
it.each(['index','goal-panel'])('A2-r3 C6 %s source-only read does not clear unsent currentNote even if the real pending source differs',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'旧观察记录'));await panel.recordObservation();
 const oldNote='查看前的独立未提交观察';panel.editCurrentNote(event({},oldNote));panel.askReplaceObservation();
 const newer={...priorAdopted,kind:'PENDING',messageId:id(9),content:'另一会话实际更新后的待核',proof:{kind:'DIRECT',selectionToken:id(7)}};
 options.nextPending=newer;
 await panel.lookupPendingObservation();
 expect(panel.data.draft.currentNote).toBe(oldNote);expect(panel.data.draft.replacement).toBe(false);
 expect(panel.data.draft.sourceUI).toMatchObject({content:newer.content,kind:'PENDING'});
 expect(panel.data.draft.sourceUI.action).toBeUndefined();await panel.replaceObservation();expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2-r3 C6 %s same source read without substantive changes preserves exact selected evidence and ADOPTED, not a replacement request',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 await panel.lookupAdoptedObservation();panel.chooseObservation(event({action:'CARRY_ADOPTED'}));
 panel.sourceRole(event({role:'contextSpan'}));panel.sourcePoint(event({position:2}));panel.sourcePoint(event({position:3}));
 const before=structuredClone(panel.data.draft);const {reading,release}=await holdSource(options,()=>panel.lookupAdoptedObservation());release();await reading;
 expect(panel.data.draft.answers).toEqual(before.answers);expect(panel.data.draft.sourceUI).toEqual(before.sourceUI);expect(posts()).toHaveLength(0);
});
it.each(['index','goal-panel'])('A2-r3 C2 %s late source response cannot override a newer source lookup, defer/reopen, or loss of authority',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'原先合法观察'));await panel.recordObservation();
 const pending=panel.data.draft.sourceUI.content;
 let old=await holdSource(options,()=>panel.lookupPendingObservation());
 await panel.lookupAdoptedObservation();old.release();await old.reading;expect(panel.data.draft.sourceUI.kind).toBe('ADOPTED');
 old=await holdSource(options,()=>panel.lookupPendingObservation());panel.deferDraft();panel.openDraft();old.release();await old.reading;
 expect(panel.data.draft.sourceUI).toBeNull();
 options.observationError=404;old=await holdSource(options,()=>panel.lookupPendingObservation());
 panel.editCurrentNote(event({},'刚刚本地编辑但当前已失权'));old.release();await old.reading;
 expect(panel.data.view).toEqual({kind:'unavailable'});expect(panel.data.draft).toBeNull();expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2-r3 C2 %s exact ORIGINAL re-read merges independent authored fields and cannot reinstate old acceptance after edits',async page=>{
 const original={state:'AVAILABLE',caseId,caseVersion:2,goalId,goalVersion:2,formulationId,formulationVersion:3,messageId:evidenceId,content:'本周睡前争执三次',recordedAt:date};
 const options={goal:saved,original};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 await panel.reviewOriginalBaseline();panel.acceptOriginalBaseline();expect(panel.data.draft.acceptedOriginal).toBe(true);
 const {reading,release}=await holdSource(options,()=>panel.reviewOriginalBaseline());
 panel.editCurrentNote(event({},'本人新观察未记录'));panel.updateDraft(event({index:1},'本人重新填写观察法'));
 const expected=structuredClone(panel.data.draft);release();await reading;
 expect(panel.data.draft.fields).toEqual(expected.fields);expect(panel.data.draft.currentNote).toEqual(expected.currentNote);
 expect(panel.data.draft.acceptedOriginal).toBe(false);expect(panel.data.draft.original).toEqual(original);expect(posts()).toHaveLength(0);
});
it.each(['index','goal-panel'])('A2-r3 C7 %s same pending read retracts old replacement confirmation even after the same text is restored',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'原观察'));await panel.recordObservation();
 panel.editCurrentNote(event({},'拟更换但未确认'));panel.askReplaceObservation();expect(panel.data.draft.replacement).toBe(true);
 const {reading,release}=await holdSource(options,()=>panel.lookupPendingObservation());
 expect(panel.data.draft.replacement).toBe(false);
 panel.editCurrentNote(event({},'先改文字'));panel.editCurrentNote(event({},'拟更换但未确认'));
 release();await reading;expect(panel.data.draft.currentNote).toBe('拟更换但未确认');expect(panel.data.draft.replacement).toBe(false);
 await panel.replaceObservation();expect(posts()).toHaveLength(1);panel.askReplaceObservation();await panel.replaceObservation();
 expect(posts()).toHaveLength(2);expect(posts()[1].body.content).toBe('拟更换但未确认');
});
it.each(['index','goal-panel'])('A2-r3 C2/C6 %s changed evidence revokes old selected source/action but preserves newly authored rows, independent measurements and note',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'我本次观察到的新措辞'));await panel.recordObservation();
 const part=panel.data.draft.sourceUI.content;panel.sourceRole(event({role:'parentAction'}));panel.sourcePoint(event({position:0}));panel.sourcePoint(event({position:[...part].length-1}));
 const quotedId=panel.data.draft.actionRows[0].id;panel.chooseObservation(event({action:'CARRY_PENDING'}));
 const future={...priorAdopted,kind:'PENDING',messageId:id(9),content:'另一份新来源',proof:{kind:'DIRECT',selectionToken:id(7)}};
 options.nextPending=future;
 const {reading,release}=await holdSource(options,()=>panel.lookupPendingObservation());
 panel.editCurrentNote(event({},'当前本人独立笔记'));panel.addActionRow();const idNew=panel.data.draft.actionRows.at(-1).id;panel.updateActionRow(event({id:idNew},'我新明确的行动'));
 panel.realityInput(event({field:'kind'},'TIME_OF_DAY'));panel.realityInput(event({field:'value'},'22:30'));
 release();await reading;
 expect(panel.data.draft.sourceUI).toMatchObject({content:future.content,kind:'PENDING'});
 expect(panel.data.draft.sourceUI.action).toBeUndefined();expect(panel.data.draft.currentNote).toBe('当前本人独立笔记');
 expect(panel.data.draft.actionRows.some(r=>r.id===quotedId)).toBe(false);
 expect(panel.data.draft.actionRows.find(r=>r.id===idNew)?.value).toBe('我新明确的行动');
 expect(panel.data.draft.actualValueText).toBe('22:30');expect(panel.data.draft.answers.realityChange.baseline.value).toBe(1350);
 expect(panel.data.draft.answers.realityChange.baseline.valueSpan).toBeUndefined();expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2-r3 C2 %s rejected SAVE source preflight returns current authored draft without the old raw disclosure or token',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
 panel.editCurrentNote(event({},'原待核记录'));await panel.recordObservation();
 panel.chooseObservation(event({action:'CARRY_PENDING'}));panel.updateDraft(event({index:5},'本人新指定回顾点'));
 options.nextPending={...priorAdopted,kind:'PENDING',messageId:id(9),content:'另一份真实待核记录',proof:{kind:'DIRECT',selectionToken:id(7)}};
 panel.considerDraft();await panel.saveDraftRevision();expect(posts()).toHaveLength(1);
 expect(panel.data.draft?.stage).toBe('editing');expect(panel.data.draft?.sourceUI).toBeNull();
 expect(panel.data.draft.fields.find(x=>x.key==='reviewPoint').value).toBe('本人新指定回顾点');
 await panel.lookupPendingObservation();expect(panel.data.draft.sourceUI.content).toBe('另一份真实待核记录');expect(posts()).toHaveLength(1);
});

// R4: source ownership is changed by actual person edits, not string/value equality or read timing.
const ownershipCases=[['EVENT_COUNT','countUnit','TIMES','9',9],['DURATION','unit','MINUTE','0',0],['OCCURRENCE',null,null,'false',false],['TIME_OF_DAY',null,null,'22:30',1350]];
for(const page of ['index','goal-panel'])for(const [kind,unitField,unit,value,physical] of ownershipCases){
 it(`A2-r4 ${page} ${kind} actual authored value survives source withdrawal before a read without reviving adopted history`,async()=>{
  const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
  panel.editCurrentNote(event({},'我会和孩子一起商量'));await panel.recordObservation();
  panel.sourceRole(event({role:'parentAction'}));panel.sourcePoint(event({position:0}));panel.sourcePoint(event({position:8}));
  const quote=panel.data.draft.actionRows[0].id;panel.realityInput(event({field:'kind'},kind));if(unitField)panel.realityInput(event({field:unitField},unit));panel.realityInput(event({field:'value'},value));
  expect(panel.data.draft.answers.realityChange.baseline.value).toBe(physical);await panel.lookupAdoptedObservation();
  const actual=panel.data.draft;expect(actual.actualValueText).toBe(value);expect(actual.answers.realityChange.baseline.value).toBe(physical);expect(actual.answers.realityChange.baseline.valueSpan).toBeUndefined();expect(actual.answers.adoption).toBe('DRAFT');expect(actual.sourceUI).toBeNull();expect(actual.actionRows.some(r=>r.id===quote)).toBe(false);expect(posts()).toHaveLength(1);
 });
}
it.each(['index','goal-panel'])('A2-r4 %s explicit reauthoring the same action and desire disowns obsolete source copies',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();const text='我会和孩子商量';panel.editCurrentNote(event({},text));await panel.recordObservation();
 const point=(role)=>{panel.sourceRole(event({role}));panel.sourcePoint(event({position:0}));panel.sourcePoint(event({position:[...text].length-1}));};point('parentAction');const own=panel.data.draft.actionRows[0].id;panel.updateActionRow(event({id:own},'先听孩子的意见'));panel.updateActionRow(event({id:own},text));point('desiredChange');panel.clarifyGoal(event({field:'observableChange'},'希望夜晚更安稳'));panel.clarifyGoal(event({field:'observableChange'},text));await panel.lookupAdoptedObservation();
 const actual=panel.data.draft;expect(actual.actionRows.find(r=>r.id===own)?.value).toBe(text);expect(actual.answers.realityChange.provenance.parentAction.kind).toBe('THIS_SAVE');expect(actual.answers.observableChange).toBe(text);expect(actual.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2-r4 %s clear, defer, and positive real source replacement preserve independently edited or cleared values without returning old adoption',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();panel.sourceRole(event({role:'parentAction'}));panel.sourcePoint(event({position:0}));panel.sourcePoint(event({position:7}));
 panel.realityInput(event({field:'value'},'9'));panel.realityInput(event({field:'value'},''));panel.deferDraft();panel.openDraft();expect(panel.data.draft.actualValueText).toBe('');expect(panel.data.draft.answers.realityChange.baseline?.value).toBeUndefined();expect(panel.data.draft.answers.adoption).toBe('DRAFT');
 await panel.lookupAdoptedObservation();panel.sourceRole(event({role:'parentAction'}));panel.sourcePoint(event({position:0}));panel.sourcePoint(event({position:7}));panel.realityInput(event({field:'value'},'9'));panel.editCurrentNote(event({},'另一份真正来自本人的记录'));await panel.recordObservation();expect(panel.data.draft.actualValueText).toBe('9');expect(panel.data.draft.answers.realityChange.baseline.value).toBe(9);expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(panel.data.draft.sourceUI.kind).toBe('PENDING');expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2-r4 %s a new-source quote does not overwrite lawful historical proof, and reselecting a source after personal edits rolls back only to the latest authored value',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();panel.editCurrentNote(event({},'本人来源原句甲；另一原句乙'));await panel.recordObservation();
 const quote=(role,start,end)=>{panel.sourceRole(event({role}));panel.sourcePoint(event({position:start}));panel.sourcePoint(event({position:end}));};quote('desiredChange',0,5);panel.clarifyGoal(event({field:'observableChange'},'这是我新亲自说明的生活变化'));quote('desiredChange',8,12);await panel.lookupAdoptedObservation();
 const d=panel.data.draft;expect(d.answers.observableChange).toBe('这是我新亲自说明的生活变化');expect(d.answers.realityChange.baseline).toEqual(contents.clarification.realityChange.baseline);expect(d.answers.realityChange.provenance.context).toEqual(contents.clarification.realityChange.provenance.context);expect(d.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(1);
});
it.each(['index','goal-panel'])('A2-r4 %s a user directly changing the stored context/measurement without picking a source cannot retain the obsolete value or context span',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();panel.realityInput(event({field:'context'},'晚饭后'));panel.realityInput(event({field:'value'},'9'));await panel.lookupPendingObservation();const r=panel.data.draft.answers.realityChange;expect(r.definition.context).toBe('晚饭后');expect(r.baseline.value).toBe(9);expect(r.baseline.valueSpan).toBeUndefined();expect(r.baseline.contextSpan).toBeUndefined();expect(r.provenance.context).toEqual({kind:'THIS_SAVE'});expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(0);
});

// R4 same-review return: a native textbox edit owns its current text even
// while parsing yields no quantity yet. Same displayed valid values remain no-op.
const unfinishedCases=[['9.','absent'],['三','different'],['-','defer'],['  ','absent'],['1e','same'],['9007199254740992','different'],['','defer']];
for(const page of ['index','goal-panel'])for(const [text,outcome] of unfinishedCases){
 it(`A2-r4-recheck ${page} preserves unfinished or explicit empty count across ${outcome} (${JSON.stringify(text)})`,async()=>{
  const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();panel.editCurrentNote(event({},'上周早餐谈话三次'));await panel.recordObservation();
  panel.sourceRole(event({role:'parentAction'}));panel.sourcePoint(event({position:0}));panel.sourcePoint(event({position:3}));expect(panel.data.draft.actualValueText).toBe('');expect(panel.data.draft.answers.realityChange.baseline?.value).toBeUndefined();
  panel.realityInput(event({field:'value'},text));expect(panel.data.draft.actualValueText).toBe(text);expect(panel.data.draft.answers.realityChange.baseline?.value).toBeUndefined();
  if(outcome==='different'){options.nextPending={...priorAdopted,kind:'PENDING',messageId:id(9),content:'另外一份真实观察',proof:{kind:'DIRECT',selectionToken:id(7)}};await panel.lookupPendingObservation();}
  else if(outcome==='same')await panel.lookupPendingObservation();else if(outcome==='defer'){panel.deferDraft();panel.openDraft();}else await panel.lookupAdoptedObservation();
  const current=panel.data.draft;expect(current.manualBaselineValue).toBe(true);expect(current.actualValueText).toBe(text);expect(current.answers.realityChange.baseline?.value).toBeUndefined();expect(current.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(1);
 });
}
it.each(['index','goal-panel'])('A2-r4-recheck %s incomplete count, duration, time and threshold stay DRAFT; valid same displayed value is unchanged and explicit completion can be used',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();
 panel.realityInput(event({field:'value'},'3'));expect(panel.data.draft.answers.adoption).toBe('ADOPTED');expect(panel.data.draft.manualBaselineValue).toBeUndefined();
 panel.realityInput(event({field:'value'},'3.'));panel.clarifyGoal(event({field:'adopt'}));expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(panel.data.draft.answers.realityChange.baseline?.value).toBeUndefined();
 panel.realityInput(event({field:'value'},'3'));panel.clarifyGoal(event({field:'adopt'}));expect(panel.data.draft.answers.adoption).toBe('ADOPTED');
 panel.realityInput(event({field:'kind'},'DURATION'));panel.realityInput(event({field:'unit'},'MINUTE'));panel.realityInput(event({field:'value'},'2.'));await panel.lookupPendingObservation();expect(panel.data.draft.actualValueText).toBe('2.');expect(panel.data.draft.answers.realityChange.baseline?.value).toBeUndefined();
 panel.realityInput(event({field:'kind'},'TIME_OF_DAY'));panel.realityInput(event({field:'clockOriginMinute'},'06:'));panel.realityInput(event({field:'value'},'22:'));panel.realityInput(event({field:'direction'},'TARGET'));panel.realityInput(event({field:'threshold'},'19:'));await panel.lookupAdoptedObservation();
 const r=panel.data.draft;expect(r.actualValueText).toBe('22:');expect(r.clockOriginText).toBe('06:');expect(r.thresholdText).toBe('19:');expect(r.answers.realityChange.baseline?.value).toBeUndefined();expect(r.answers.realityChange.measurement.clockOriginMinute).toBeUndefined();expect(r.answers.realityChange.comparison.threshold).toBeUndefined();expect(r.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(0);
});
it.each(['index','goal-panel'])('A2-r4-recheck %s numeric equal representation is personally entered text, whereas truly unchanged saved value is not an edit',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();panel.realityInput(event({field:'value'},'03'));const now=panel.data.draft;expect(now.manualBaselineValue).toBe(true);expect(now.actualValueText).toBe('03');expect(now.answers.realityChange.baseline.value).toBe(3);expect(now.answers.adoption).toBe('DRAFT');await panel.lookupPendingObservation();expect(panel.data.draft.actualValueText).toBe('03');expect(panel.data.draft.answers.realityChange.baseline.value).toBe(3);expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(posts()).toHaveLength(0);
});

// R5: warm same-page deferral preserves only the person's unsubmitted text,
// never the old disclosed source, command or replacement confirmation.
for(const page of ['index','goal-panel'])for(const mode of ['fresh','pending','other-edit','late-read']){
 it(`A2-r5 ${page} warm defer/reopen retains unsubmitted note ${mode} without revived source or writes`,async()=>{
  const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();
  if(mode==='pending'){panel.editCurrentNote(event({},'另已记录来源'));await panel.recordObservation();}
  if(mode==='other-edit')panel.realityInput(event({field:'value'},'9.'));
  const text='昨晚我先关掉自己的手机。\n我想保留这段观察，明晚再补一次。😀';panel.editCurrentNote(event({},text));if(mode==='pending'){panel.askReplaceObservation();expect(panel.data.draft.replacement).toBe(true);}
  let pending;if(mode==='late-read')pending=await holdSource(options,()=>panel.lookupPendingObservation());const before=posts().length;
  panel.deferDraft();expect(panel.data.draft.stage).toBe('deferred');panel.openDraft();if(pending){pending.release();await pending.reading;}
  expect(panel.data.draft.currentNote).toBe(text);expect(panel.data.draft.sourceUI).toBeNull();expect(panel.data.draft.replacement).toBe(false);expect(posts()).toHaveLength(before);
  if(mode==='other-edit')expect(panel.data.draft.actualValueText).toBe('9.');
  panel.editCurrentNote(event({},''));panel.deferDraft();panel.openDraft();expect(panel.data.draft.currentNote).toBe('');panel.discardDraft();panel.openDraft();expect(panel.data.draft.currentNote??'').toBe('');expect(posts()).toHaveLength(before);
 });
}
for(const page of ['index','goal-panel'])for(const order of ['edit-first','select-first'])for(const value of ['9.','','2']){
 it(`A2-r5 ${page} ${order} carrying existing observation uses same adoption requirements for ${JSON.stringify(value)}`,async()=>{
  const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();
  if(order==='select-first')panel.chooseObservation(event({action:'CARRY_ADOPTED'}));
  panel.realityInput(event({field:'direction'},'TARGET'));panel.realityInput(event({field:'threshold'},value));
  panel.clarifyGoal(event({field:'adopt'}));panel.chooseObservation(event({action:'CARRY_ADOPTED'}));const d=panel.data.draft;expect(posts()).toHaveLength(0);expect(d.thresholdText).toBe(value);
  if(value==='2'){expect(d.answers.adoption).toBe('ADOPTED');expect(d.sourceUI.action).toBe('CARRY_ADOPTED');}
  else{expect(d.answers.adoption).toBe('DRAFT');expect(d.sourceUI.action).toBeUndefined();expect(d.answers.realityChange.comparison.threshold).toBeUndefined();}
  options.loseSave=true;panel.considerDraft();await panel.saveDraftRevision();const sent=posts().find(r=>r.body.operation==='SAVE')?.body;
  if(value==='2')expect(sent).toMatchObject({currentObservationSelection:{action:'CARRY_ADOPTED'},clarification:{adoption:'ADOPTED',realityChange:{comparison:{direction:'TARGET',threshold:2}}}});
  else if(sent){expect(sent.currentObservationSelection).toBeUndefined();expect(sent.clarification.adoption).toBe('DRAFT');expect(sent.clarification.realityChange.comparison.threshold).toBeUndefined();}
 });
}
it.each(['index','goal-panel'])('A2-r5 %s a stale carry is removed by actual editing even if a delayed same read tries to restore it; completing requires fresh explicit choice',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();panel.chooseObservation(event({action:'CARRY_ADOPTED'}));const old=await holdSource(options,()=>panel.lookupAdoptedObservation());panel.realityInput(event({field:'direction'},'TARGET'));panel.realityInput(event({field:'threshold'},'9.'));old.release();await old.reading;
 expect(panel.data.draft.sourceUI.action).toBeUndefined();expect(panel.data.draft.answers.adoption).toBe('DRAFT');panel.realityInput(event({field:'threshold'},'2'));expect(panel.data.draft.sourceUI.action).toBeUndefined();expect(panel.data.draft.answers.adoption).toBe('DRAFT');panel.chooseObservation(event({action:'CARRY_ADOPTED'}));expect(panel.data.draft.sourceUI.action).toBe('CARRY_ADOPTED');expect(panel.data.draft.answers.adoption).toBe('ADOPTED');expect(posts()).toHaveLength(0);
});

// R6: a zero-dispatch temporary read is distinct from both a genuinely
// changed scope and an already-dispatched unknown SAVE.
const ownWarmWish='我原来只盼他听话。\n我想等自己记录完再说。😀';const ownWarmReview='下周日我们一起核对，先不要求他保证。';
function typeR6Draft(panel,event){panel.realityInput(event({field:'originalExpectation'},ownWarmWish));const pos=panel.data.draft.fields.findIndex(f=>f.key==='reviewPoint');panel.updateDraft(event({index:pos},ownWarmReview));panel.considerDraft();}
for(const page of ['index','goal-panel'])for(const failure of ['timeout','500']){
 it(`A2-r6 ${page} zero-dispatch ${failure} hides pending draft until exact authorized reread, then restores and deliberately saves`,async()=>{
  const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();typeR6Draft(panel,event);options.preflightFailure=failure;await panel.saveDraftRevision();
  expect(posts()).toHaveLength(0);expect(panel.data.view.kind).toBe('failed');expect(panel.data.draft).toBeNull();expect(panel.data.revisionRetry).toBe(false);expect(panel.data.notice).not.toContain('变化');expect(panel.data.notice).toContain('重新读取');
  await panel.loadGoal();expect(panel.data.draft).toBeNull();expect(posts()).toHaveLength(0);options.preflightFailure=null;await panel.loadGoal();panel.openDraft();expect(panel.data.draft.answers.originalExpectation).toBe(ownWarmWish);expect(panel.data.draft.fields.find(f=>f.key==='reviewPoint').value).toBe(ownWarmReview);expect(panel.data.draft.sourceUI).toBeNull();expect(posts()).toHaveLength(0);
  panel.considerDraft();await panel.saveDraftRevision();expect(posts()).toHaveLength(1);expect(posts()[0].body.clarification.originalExpectation).toBe(ownWarmWish);expect(posts()[0].body.reviewPoint).toBe(ownWarmReview);
 });
}
for(const page of ['index','goal-panel'])for(const failure of ['401','403','404','409','changed-on-retry']){
 it(`A2-r6 ${page} actual loss, conflict or new version must never restore old private draft (${failure})`,async()=>{
  const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();typeR6Draft(panel,event);options.preflightFailure=failure==='changed-on-retry'?'500':failure;await panel.saveDraftRevision();expect(posts()).toHaveLength(0);expect(panel.data.draft).toBeNull();options.preflightFailure=null;
  if(failure==='changed-on-retry')options.nextGoalRead={...saved,goalVersion:3};await panel.loadGoal();panel.openDraft();expect(panel.data.draft?.answers.originalExpectation).not.toBe(ownWarmWish);expect(panel.data.draft?.fields.find(f=>f.key==='reviewPoint').value).not.toBe(ownWarmReview);expect(posts()).toHaveLength(0);
 });
}
it.each(['index','goal-panel'])('A2-r6 %s once sent unknown SAVE is retried only with original exact body and key even if its next preflight times out',async page=>{
 const options={goal:saved,loseSave:true};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();typeR6Draft(panel,event);await panel.saveDraftRevision();expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(true);const original=posts()[0];options.preflightFailure='timeout';await panel.saveDraftRevision();expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(true);options.preflightFailure=null;await panel.saveDraftRevision();expect(posts()).toHaveLength(2);expect(posts()[1].body).toEqual(original.body);expect(posts()[1].header['Idempotency-Key']).toBe(original.header['Idempotency-Key']);
});
it('A2-r6 leaving the integrated goal chapter drops the hidden not-sent recovery before a late reread',async()=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent('index',options);panel.openDraft();typeR6Draft(panel,event);options.preflightFailure='500';await panel.saveDraftRevision();panel.leaveGoalChapter();options.preflightFailure=null;await panel.loadGoal();panel.openDraft();expect(panel.data.draft.answers.originalExpectation).not.toBe(ownWarmWish);expect(posts()).toHaveLength(0);
});
it.each(['index','goal-panel'])('A2-r6 %s actual CONFIRM and fresh reread distinguish adopted observation from confirmed current goal',async page=>{
 const {panel,posts}=await editingCurrent(page,{goal:saved});panel.openDraft();panel.discardDraft();const field=()=>panel.data.view.goal.fields.find(f=>f.label==='本人对这版目标的说明').value;expect(field()).toContain('尚需单独确认目标');panel.reviewConfirmation();await panel.submitConfirmation();expect(panel.data.view.goal.status).toBe('已确认');expect(field()).not.toContain('尚需单独确认目标');expect(field()).toContain('这一版目标已确认');await panel.loadGoal();expect(panel.data.view.goal.status).toBe('已确认');expect(field()).not.toContain('尚需单独确认目标');expect(posts()).toHaveLength(1);expect(posts()[0].body.operation).toBe('CONFIRM');
});
it('A2-r6 a historical confirmed goal does not present a current confirmed goal; unconfirmed draft never says confirmed',async()=>{
 const historical=server({lockSave:true,lockConfirm:true,goal:{...saved,reviewState:'NEEDS_REVIEW',confirmationState:'CONFIRMED',confirmation:{state:'AVAILABLE',confirmedBy:personId,confirmedAt:date}}});const h=await readUnderstandingGoal(historical.transport,context,locator,signal());expect(h.view.kind).toBe('available');expect(h.view.goal.status).not.toBe('已确认');expect(h.view.goal.fields.find(f=>f.label==='本人对这版目标的说明').value).toContain('该版曾确认');expect(h.view.canConfirm).toBe(false);
 const d=server({goal:{...saved,content:{state:'AVAILABLE',value:{...contents,clarification:{...contents.clarification,adoption:'DRAFT'}}}}});const draft=await readUnderstandingGoal(d.transport,context,locator,signal());expect(draft.view.goal.status).toBe('待确认');expect(draft.view.goal.fields.find(f=>f.label==='本人对这版目标的说明').value).not.toContain('这一版目标已确认');expect(draft.view.canConfirm).toBe(false);
});
it.each(['index','goal-panel'])('A2-r6 %s temporary read of selected source hides old adopting choice and recoverable authored draft, then requires fresh explicit selection',async page=>{
 const options={goal:saved,adopted:priorAdopted};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();await panel.lookupAdoptedObservation();panel.realityInput(event({field:'direction'},'TARGET'));panel.realityInput(event({field:'threshold'},'2'));panel.chooseObservation(event({action:'CARRY_ADOPTED'}));expect(panel.data.draft.answers.adoption).toBe('ADOPTED');
 options.observationError=500;panel.considerDraft();await panel.saveDraftRevision();expect(panel.data.view.kind).toBe('failed');expect(panel.data.draft).toBeNull();expect(posts()).toHaveLength(0);options.observationError=null;await panel.loadGoal();panel.openDraft();expect(panel.data.draft.sourceUI).toBeNull();expect(panel.data.draft.thresholdText).toBe('2');expect(panel.data.draft.answers.adoption).toBe('DRAFT');await panel.lookupAdoptedObservation();panel.chooseObservation(event({action:'CARRY_ADOPTED'}));expect(panel.data.draft.answers.adoption).toBe('ADOPTED');panel.considerDraft();await panel.saveDraftRevision();expect(posts()).toHaveLength(1);expect(posts()[0].body.currentObservationSelection.action).toBe('CARRY_ADOPTED');
});
it.each(['index','goal-panel'])('A2-r6 %s temporary authority list read is recoverable only after rechecking current case; explicit authority failure clears raw draft',async page=>{
 const options={goal:saved};const {panel,event,posts}=await editingCurrent(page,options);panel.openDraft();typeR6Draft(panel,event);options.caseError=500;await panel.saveDraftRevision();expect(panel.data.draft).toBeNull();expect(posts()).toHaveLength(0);options.caseError=null;await panel.loadGoal();panel.openDraft();expect(panel.data.draft.answers.originalExpectation).toBe(ownWarmWish);typeR6Draft(panel,event);options.caseError=403;await panel.saveDraftRevision();expect(panel.data.view.kind).toBe('unavailable');options.caseError=null;await panel.loadGoal();panel.openDraft();expect(panel.data.draft.answers.originalExpectation).not.toBe(ownWarmWish);expect(posts()).toHaveLength(0);
});

const r8OriginalNote='昨天我看见两次\n今天想改正🌱',r8EditedNote='我亲手改过：实际只看见一次🙂';
const r8ReadEndpoints=['/api/v1/me','/api/v1/families/current','/api/v1/cases','/goals/current'];
async function prepareR8(page,replace,extra={}){
 const options={goal:saved,...extra},m=await editingCurrent(page,options),{panel,event}=m;
 panel.openDraft();if(replace){panel.editCurrentNote(event({},'原来的独立记录'));await panel.recordObservation();}
 panel.editCurrentNote(event({},r8OriginalNote));if(replace)panel.askReplaceObservation();
 return {...m,options,submit:()=>replace?panel.replaceObservation():panel.recordObservation()};
}
for(const page of ['index','goal-panel'])for(const replace of [false,true])for(const endpoint of r8ReadEndpoints)for(const kind of ['500','timeout'])
it('R8 zero-dispatch '+page+' '+replace+' '+endpoint+' '+kind,async()=>{
 const {panel,event,posts,options,submit}=await prepareR8(page,replace);const before=posts().length;
 options.r8ReadFailure={endpoint,kind};await submit();
 expect(posts()).toHaveLength(before);expect(panel.data.draft.observationPending).toBe(false);
 expect(panel.data.draft.currentNote).toBe(r8OriginalNote);expect(panel.data.draft.replacement).toBe(false);
 expect(panel.data.draft.sourceUI).toBeNull();expect(panel.data.notice).toContain('尚未发送');
 panel.deferDraft();panel.openDraft();panel.editCurrentNote(event({},r8EditedNote));
 expect(panel.data.draft.currentNote).toBe(r8EditedNote);
 // Deliberate reread while temporarily failed must not expose stale private text.
 await panel.loadGoal();expect(panel.data.draft).toBeNull();expect(posts()).toHaveLength(before);
 options.r8ReadFailure=null;
 await panel.loadGoal();panel.openDraft();expect(panel.data.draft.currentNote).toBe(r8EditedNote);
 expect(panel.data.draft.sourceUI).toBeNull();expect(panel.data.draft.observationPending).toBe(false);
 if(replace){
   await panel.recordObservation();await panel.replaceObservation();expect(posts()).toHaveLength(before);
   await panel.lookupPendingObservation();await panel.replaceObservation();expect(posts()).toHaveLength(before);
   panel.askReplaceObservation();
 }
 await submit();expect(posts()).toHaveLength(before+1);
 expect(posts().at(-1).body).toMatchObject({content:r8EditedNote,selection:{action:replace?'REPLACE_PENDING':'RECORD_IF_NONE'}});
 expect(panel.data.draft.sourceUI.content).toBe(r8EditedNote);expect(panel.data.draft.observationPending).toBe(false);
});
for(const page of ['index','goal-panel'])for(const replace of [false,true])for(const endpoint of r8ReadEndpoints)
it('R8 already sent unknown '+page+' '+replace+' '+endpoint,async()=>{
 const {panel,event,posts,options,submit}=await prepareR8(page,replace);
 options.loseMessageReceipt=true;await submit();const old=posts().length,cmd=structuredClone(posts().at(-1));
 expect(panel.data.draft.observationPending).toBe(true);
 options.r8ReadFailure={endpoint,kind:'500'};await panel.recordObservation();
 expect(posts()).toHaveLength(old);expect(panel.data.draft.observationPending).toBe(true);
 panel.editCurrentNote(event({},r8EditedNote));expect(panel.data.draft.currentNote).not.toBe(r8EditedNote);
 options.r8ReadFailure=null;await panel.recordObservation();expect(posts().at(-1)).toEqual(cmd);expect(posts()).toHaveLength(old+1);
 expect(panel.data.draft.observationPending).toBe(false);
});
for(const page of ['index','goal-panel'])for(const replace of [false,true])for(const status of ['401','403','404','409'])
it('R8 actual refusal before message '+page+' '+replace+' '+status,async()=>{
 const {panel,event,posts,options,submit}=await prepareR8(page,replace);const old=posts().length;
 options.r8ReadFailure={endpoint:'/goals/current',kind:status};await submit();
 expect(panel.data.draft).toBeNull();expect(posts()).toHaveLength(old);
 options.r8ReadFailure=null;await panel.loadGoal();panel.openDraft();expect(panel.data.draft.currentNote).not.toBe(r8OriginalNote);
});
for(const page of ['index','goal-panel'])for(const replace of [false,true])
it('R8 may discard and then never resurrect undispatched text '+page+' '+replace,async()=>{
 const {panel,event,posts,options,submit}=await prepareR8(page,replace);const old=posts().length;
 options.r8ReadFailure={endpoint:'/goals/current',kind:'500'};await submit();panel.discardDraft();
 expect(panel.data.draft).toBeNull();options.r8ReadFailure=null;await panel.loadGoal();panel.openDraft();
 expect(panel.data.draft.currentNote).not.toBe(r8OriginalNote);expect(posts()).toHaveLength(old);
});

for(const page of ['index','goal-panel'])for(const replace of [false,true])
it('R8 a departed owner cannot begin a held, never-dispatched observation '+page+' '+replace,async()=>{
 const {panel,posts,options,submit}=await prepareR8(page,replace);const old=posts().length;
 let release;options.r8HoldRead=deliver=>{release=deliver;};
 const pending=submit();await vi.waitFor(()=>expect(release).toBeTypeOf('function'));
 expect(posts()).toHaveLength(old);
 if(page==='index')panel.leaveGoalChapter();else panel.clear();
 release();await pending;expect(posts()).toHaveLength(old);
 expect(panel.data.draft?.observationPending??false).toBe(false);
});

const r9Wish='我的原愿是不再争吵。\n我希望先听完🙂',r9Review='周五一起回看实际观察';
function changeR9Own(panel,event){panel.realityInput(event({field:'originalExpectation'},r9Wish));panel.updateDraft(event({index:5},r9Review));}
function omitR9(panel,event,omission){
 if(omission==='review')panel.updateDraft(event({index:5},''));
 if(omission==='review-empty-word')panel.updateDraft(event({index:5},'\u200B 无。'));
 if(omission==='observation')panel.updateDraft(event({index:1},''));
 if(omission==='window')panel.updateDraft(event({index:2},''));
 if(omission==='actions')for(const row of [...panel.data.draft.actionRows])panel.removeActionRow(event({id:row.id}));
 if(omission==='none')panel.clarifyGoal(event({field:'none',key:'sleep'},''));
 if(omission==='no-reason')panel.clarifyGoal(event({field:'na',key:'sleep'},''));
 if(omission==='unsure')panel.clarifyGoal(event({field:'reduction'},'UNSURE'));
 if(omission==='same-event')panel.realityInput(event({field:'recognizer'},panel.data.draft.answers.realityChange.definition.event));
 if(omission==='no-episode-end')panel.realityInput(event({field:'episodeEnd'},''));
}
for(const page of ['index','goal-panel'])for(const om of ['review','review-empty-word','actions','none','no-reason','unsure','same-event','no-episode-end','complete'])
it('R9 full local adoption checklist '+page+' '+om,async()=>{
 const {panel,event,posts}=await editingCurrent(page,{goal:saved});panel.openDraft();changeR9Own(panel,event);omitR9(panel,event,om);
 panel.clarifyGoal(event({field:'adopt'},''));
 expect(panel.data.draft.answers.adoption).toBe(om==='complete'?'ADOPTED':'DRAFT');expect(panel.data.draft.answers.originalExpectation).toBe(r9Wish);
 expect(posts()).toHaveLength(0);
 panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);expect(posts()[0].body.clarification.adoption).toBe(om==='complete'?'ADOPTED':'DRAFT');
 expect(posts()[0].body.clarification.originalExpectation).toBe(r9Wish);expect(panel.data.view.canConfirm).toBe(om==='complete');
});
for(const page of ['index','goal-panel'])for(const carrier of ['broken-502','broken-201','valid-500','timeout'])
it('R9 already dispatched revision response '+page+' '+carrier,async()=>{
 const options={goal:saved,r9BrokenResponse:carrier},{panel,event,posts}=await editingCurrent(page,options);
 panel.openDraft();changeR9Own(panel,event);panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);const cmd=structuredClone(posts()[0]);
 expect(panel.data.revisionRetry).toBe(true);expect(panel.data.view.canConfirm).toBe(false);
 panel.reviewConfirmation();await panel.submitConfirmation();expect(posts()).toHaveLength(1);
 options.preflightFailure='500';await panel.saveDraftRevision();expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(true);
 options.preflightFailure=null;await panel.saveDraftRevision();expect(posts()).toHaveLength(2);expect(posts()[1]).toEqual(cmd);
 expect(panel.data.revisionRetry).toBe(false);expect(panel.data.view.goal.version).toBe(3);
});
for(const page of ['index','goal-panel'])for(const code of ['CASE_PHASE_CONFLICT','VALIDATION_ERROR','STALE_CASE_VERSION'])
it('R9 revision definite refusal '+page+' '+code,async()=>{
 const options={goal:saved,r9MutationRefusal:code},{panel,event,posts}=await editingCurrent(page,options);
 panel.openDraft();changeR9Own(panel,event);panel.clarifyGoal(event({field:'adopt'},''));panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(false);
 if(code==='STALE_CASE_VERSION'){expect(panel.data.draft).toBeNull();return;}
 expect(panel.data.draft?.answers.originalExpectation).toBe(r9Wish);
 expect(panel.data.draft.fields[5].value).toBe(r9Review);expect(panel.data.draft.stage).toBe('editing');expect(panel.data.draft.answers.adoption).toBe('DRAFT');
 const original=posts()[0].header['Idempotency-Key'];options.r9MutationRefusal=null;
 panel.clarifyGoal(event({field:'adopt'},''));panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(2);expect(posts()[1].header['Idempotency-Key']).not.toBe(original);
});
for(const page of ['index','goal-panel'])for(const failure of ['500','timeout','403','409'])
it('R9 actual confirm preflight classification and fresh personal confirmation '+page+' '+failure,async()=>{
 const options={goal:saved},{panel,posts}=await editingCurrent(page,options);
 panel.reviewConfirmation();options.r8ReadFailure={endpoint:'/goals/current',kind:failure};await panel.submitConfirmation();
 expect(posts()).toHaveLength(0);
 if(failure==='500'||failure==='timeout'){expect(panel.data.notice).toContain('本次没有发送确认');expect(panel.data.notice).not.toContain('已变化');}
 if(failure==='403')expect(panel.data.notice).toContain('不能查看');
 if(failure==='409')expect(panel.data.notice).toContain('已变化');
 options.r8ReadFailure=null;await panel.loadGoal();await panel.submitConfirmation();expect(posts()).toHaveLength(0);
 panel.reviewConfirmation();await panel.submitConfirmation();expect(posts()).toHaveLength(1);
 expect(panel.data.view.goal.status).toBe('已确认');
});
for(const page of ['index','goal-panel'])for(const carrier of ['broken-502','broken-201','valid-500','timeout'])
it('R9 already dispatched confirm then temporarily unreadable '+page+' '+carrier,async()=>{
 const options={goal:saved,r9BrokenResponse:carrier},{panel,posts}=await editingCurrent(page,options);
 panel.reviewConfirmation();await panel.submitConfirmation();expect(posts()).toHaveLength(1);const sent=structuredClone(posts()[0]);
 options.r8ReadFailure={endpoint:'/goals/current',kind:'500'};panel.reviewConfirmation();await panel.submitConfirmation();
 expect(posts()).toHaveLength(1);expect(panel.data.notice).toContain('没有再次发送确认');
 options.r8ReadFailure=null;await panel.loadGoal();panel.reviewConfirmation();await panel.submitConfirmation();
 expect(posts()).toHaveLength(2);expect(posts()[1]).toEqual(sent);
});

for(const page of ['index','goal-panel'])it('R9 actual committed revision with malformed receipt only reports observed matching successor '+page,async()=>{
 const {panel,event,posts}=await editingCurrent(page,{goal:saved,r9CommittedBroken:true});panel.openDraft();changeR9Own(panel,event);panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(false);expect(panel.data.view.goal.version).toBe(3);
 expect(panel.data.notice).toContain('当前已读到相同内容');expect(panel.data.notice).toContain('回执暂无法核实');
 await panel.saveDraftRevision();expect(posts()).toHaveLength(1);
});
for(const page of ['index','goal-panel'])it('R9 definite rejected revision with temporary readback restores only exact author draft '+page,async()=>{
 const options={goal:saved,r9MutationRefusal:'CASE_PHASE_CONFLICT',r9RefusalReadbackFailure:true},{panel,event,posts}=await editingCurrent(page,options);
 panel.openDraft();changeR9Own(panel,event);panel.clarifyGoal(event({field:'adopt'},''));panel.considerDraft();await panel.saveDraftRevision();
 expect(posts()).toHaveLength(1);expect(panel.data.revisionRetry).toBe(false);expect(panel.data.draft).toBeNull();expect(panel.data.notice).toContain('明确拒绝');
 options.preflightFailure=null;await panel.loadGoal();expect(panel.data.draft.stage).toBe('deferred');expect(panel.data.draft.answers.originalExpectation).toBe(r9Wish);
});

async function prepareR9SourceCheck(page,kind,unknown){
 const original={state:'AVAILABLE',caseId,caseVersion:2,goalId,goalVersion:2,formulationId,formulationVersion:3,messageId:evidenceId,content:'本周睡前争执三次',recordedAt:date};
 const options={goal:saved,original,...(kind==='ADOPTED'?{adopted:priorAdopted}:{})},m=await editingCurrent(page,options),{panel,event}=m;
 panel.openDraft();
 if(kind==='PENDING'){
   panel.editCurrentNote(event({},'这周尚未摸清实际情况。'));await panel.recordObservation();panel.chooseObservation(event({action:'CARRY_PENDING'}));
 }else if(kind==='ORIGINAL'){
   panel.updateDraft(event({index:0},'减少睡前争执并且按时入睡'));await panel.reviewOriginalBaseline();panel.acceptOriginalBaseline();
 }else{
   await panel.lookupAdoptedObservation();panel.updateDraft(event({index:5},'下周一起复盘'));panel.chooseObservation(event({action:'CARRY_ADOPTED'}));
 }
 panel.considerDraft();
 if(unknown){options.r9BrokenResponse='broken-201';await panel.saveDraftRevision();expect(panel.data.revisionRetry).toBe(true);}
 return {...m,options};
}
for(const page of ['index','goal-panel'])for(const kind of ['PENDING','ORIGINAL','ADOPTED'])for(const fault of ['broken-200','timeout','denied','conflict','unavailable'])
it('R9b prior actual source-bearing revision '+page+' '+kind+' '+fault,async()=>{
 const {panel,posts,options}=await prepareR9SourceCheck(page,kind,true);const old=posts().length,cmd=structuredClone(posts().at(-1));
 if(fault==='unavailable'){if(kind==='PENDING')options.nextPending={state:'UNAVAILABLE'};else if(kind==='ADOPTED')options.nextAdopted={state:'UNAVAILABLE'};else options.original={state:'UNAVAILABLE'};}else options.r9auditReceipt=fault;
 await panel.saveDraftRevision();expect(posts()).toHaveLength(old);
 const unclear=fault==='broken-200'||fault==='timeout';expect(panel.data.revisionRetry).toBe(unclear);
 if(unclear){expect(panel.data.draft).toBeNull();expect(panel.data.notice).toContain('没有再次发送');expect(panel.data.view.canConfirm??false).toBe(false);}
 options.r9auditReceipt=null;delete options.nextPending;delete options.nextAdopted;
 await panel.saveDraftRevision();expect(posts()).toHaveLength(old+(unclear?1:0));if(unclear){expect(posts().at(-1)).toEqual(cmd);expect(panel.data.view.goal.version).toBe(3);}
});
for(const page of ['index','goal-panel'])for(const kind of ['PENDING','ORIGINAL','ADOPTED'])
it('R9b first attempt malformed source does not create prior command '+page+' '+kind,async()=>{
 const {panel,posts,options}=await prepareR9SourceCheck(page,kind,false);const old=posts().length;
 options.r9auditReceipt='broken-200';await panel.saveDraftRevision();
 expect(posts()).toHaveLength(old);expect(panel.data.revisionRetry).toBe(false);expect(panel.data.draft).toBeNull();expect(panel.data.notice).toContain('本次没有发送保存');
 options.r9auditReceipt=null;await panel.loadGoal();expect(panel.data.draft.stage).toBe('deferred');expect(panel.data.draft.sourceUI).toBeNull();expect(posts()).toHaveLength(old);
});
