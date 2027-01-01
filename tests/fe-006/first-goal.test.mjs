import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { caseId, date as fixtureDate, overview, returnSummary, testReadContext } from '../family-entry/fixtures.mjs';

const date=new Date(fixtureDate).toISOString();
const { accountId, personId, familyId } = testReadContext;
const casePath = '/api/v1/cases/' + caseId;
const locator = { caseId, version: 2 };
const formulationId = 'f0000000-0000-4000-8000-000000000005';
const messageId = 'f0000000-0000-4000-8000-000000000006';
const goalId = 'f0000000-0000-4000-8000-000000000007';
const previous = { type: 'PACKAGE', key: 'DIGITAL_USE', version: 'v1' };
const deletionPath = '/api/v1/data-requests';
const deletionReceipt = { id: 'f0000000-0000-4000-8000-000000000009', type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE',
  submittedAt: date, statusAtSubmission: 'PENDING' };
const observation = '这周一到周三，睡前关屏以后我们有两次争执。';
const receiptPath = casePath + '/messages/first-goal-baseline-receipt';
const markedBody = content => ({ mode: 'FIRST_GOAL_BASELINE', expectedCaseVersion: locator.version, formulationId, formulationVersion: 3, content });
const priorReceipt = (content = observation) => ({ state: 'AVAILABLE', caseId, caseVersion: locator.version,
  formulationId, formulationVersion: 3, messageId, recordedAt: date, content });
const noStore = { 'Cache-Control': 'no-store' };
const binding = { state: 'AVAILABLE', formulationId, formulationVersion: 3 };
const evidence = { type: 'DIALOGUE_MESSAGE', id: messageId };
const values = ['共同商量睡前关屏', '记有无争执', '一周', '我先听完孩子的意见', '留出必要的学习联系', '下周一回顾'];

function server(options = {}) {
  const calls = [];
  let version = locator.version;
  let phase = 'GOALS';
  let goal = { state: 'ABSENT' };
  let message;
  let goalWrite;
  let deletionWrite;
  let loseReadback = options.loseReadback;
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const path = new URL(request.url).pathname;
    const body = request.data && JSON.parse(request.data);
    const key = request.header['Idempotency-Key'];
    calls.push({ path, method: request.method, body, key, ifMatch: request.header['If-Match'] });
    let reply;
    if (options.preflightFailure && path.endsWith(options.preflightFailure.endpoint)) {
      const { kind } = options.preflightFailure;
      delete options.preflightFailure;
      queueMicrotask(() => kind === 'timeout'
        ? request.fail({ errMsg: 'request:fail timeout' })
        : request.success({ statusCode: Number(kind), data: JSON.stringify({
          code: kind==='401'?'UNAUTHENTICATED':kind==='403'?'FORBIDDEN':kind==='404'?'CASE_NOT_FOUND':kind==='409'?'STALE_CASE_VERSION':'INTERNAL_ERROR', message: 'isolated preflight read failure',
        }), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    }
    if (path === '/api/v1/me') reply = options.expired
      ? [401, { code: 'UNAUTHENTICATED', message: 'synthetic expiry' }]
      : [200, { account: { id: options.otherAccount ?? accountId, status: 'ACTIVE', createdAt: date },
        person: { id: personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    else if (path === '/api/v1/families/current') reply = [200, { id: familyId, createdAt: date, isManager: !options.noManager }];
    else if (path === '/api/v1/cases') {
      if (options.changedVersion) {
        version++;
        options.changedVersion = false;
      }
      reply = [200, { items: [{ ...overview, status: 'OPEN', id: options.otherCase ?? caseId, version, phase }] }];
    }
    else if (path === casePath) reply = [200, { ...overview, status: 'OPEN', version, phase }];
    else if (path.endsWith('/return-summary')) reply = [200, returnSummary({ ...overview, status: 'OPEN', version, phase })];
    else if (path.endsWith('/reviews')) reply = [200, { view: 'VOLUNTARY_PAUSE', state: 'UNAVAILABLE' }];
    else if (path.endsWith('/plans/current-draft')) reply = [200, { state: 'UNAVAILABLE' },
      { ETag: '"case-v' + version + '"', 'Cache-Control': 'no-store' }];
    else if (path.endsWith('/interventions')) {
      const option = { definitionId: 'f0000000-0000-4000-8000-000000000008', definitionVersion: 1,
        contentHash: 'a'.repeat(64), interventionCode: 'ISOLATED', rationale: '隔离验证用目录条目' };
      reply = [200, { caseId, caseVersion: version, goal: { id: goalId, version: 1 },
        ...(options.released ? { availability: 'AVAILABLE', reasonCode: null, options: [option] }
          : { availability: 'UNAVAILABLE', reasonCode: 'NO_RELEASED_INTERVENTION', options: [] }) }];
    } else if (path.endsWith('/problem-formulations/current')) reply = [200, { caseVersion: version, current: {
      id: formulationId, caseId, version: 3, status: 'CONFIRMED', reviewState: 'CURRENT',
      primaryProblem: { text: '晚间家庭冲突', evidenceRefs: [evidence] }, keyFactors: [], evidenceRefs: [evidence],
      unknowns: [], conflicts: [], sceneFit: 'DIGITAL_USE', alternativeExplanations: [], reassessmentConditions: [],
      exitConditions: [], dependencyRefs: options.dependencies ?? [previous], supersedesVersion: null,
      userResponse: null, confirmedBy: personId, confirmedAt: date, createdAt: date, updatedAt: date,
    } }];
    else if (path.endsWith('/goals/current') && goal.state === 'PRESENT' && loseReadback) {
      loseReadback = false;
      reply = [500, { code: 'INTERNAL_ERROR', message: 'isolated failed readback' }];
    } else if (path.endsWith('/goals/current')) reply = [200, {
      caseId, caseVersion: version, currentFormulation: { ...binding, status: 'CONFIRMED', reviewState: 'CURRENT' },
      goal, save: options.noSave || phase !== 'GOALS' ? { decision: 'BLOCKED' }
        : { decision: 'ALLOWED', basis: { caseVersion: version, formulationId, formulationVersion: 3 } },
      confirm: options.noConfirm || phase !== 'GOALS' || goal.state === 'ABSENT' ? { decision: 'BLOCKED' }
        : { decision: 'ALLOWED', basis: { caseVersion: version, goalId, goalVersion: 1 } },
    }];
    else if(path===receiptPath&&options.r9auditReceipt){const f=options.r9auditReceipt;reply=f==='broken-200'?[200,{}]:f==='broken-no-store'?[200,{},noStore]:f==='denied'?[403,{code:'FORBIDDEN',message:'isolated'},noStore]:f==='unavailable'?[200,{state:'UNAVAILABLE'},noStore]:f==='conflict'?[409,{code:'STALE_CASE_VERSION',message:'isolated'},noStore]:f==='timeout'?undefined:[500,{code:'INTERNAL_ERROR',message:'isolated'}];}
    else if (path === receiptPath) {
      const returned = goal.state === 'ABSENT' && message && message.body.mode === 'FIRST_GOAL_BASELINE'
        ? priorReceipt(message.body.content) : { state: 'UNAVAILABLE' };
      reply = options.receiptReply ? options.receiptReply() : [200, options.priorBaseline ?? returned, noStore];
    }
    else if (path.endsWith('/messages')) {
      if(options.messageValidation&&body.content.includes('\u0000'))reply=[422,{code:'VALIDATION_ERROR',message:'isolated rejected observation'},noStore];
      else if (options.messagePhaseConflict) reply = [409, { code: 'CASE_PHASE_CONFLICT', message: 'fixture basis changed' }, noStore];
      else if (!message) {
        message = { key, body };
        if (!options.messageLost) reply = [201, { id: messageId, caseId, recordedAt: date }, noStore];
      } else {
        expect({ key, body }).toEqual(message);
        reply = [201, { id: messageId, caseId, recordedAt: date }, noStore];
      }
    } else if (path === deletionPath) {
      if (deletionWrite) {
        expect({ key, body }).toEqual(deletionWrite);
        reply = [200, deletionReceipt];
      } else {
        deletionWrite = { key, body };
        if (!options.deletionReceiptLost) reply = [201, deletionReceipt];
      }
    } else if (body.operation === 'SAVE') {
      if(options.r9MutationRefusal){const code=options.r9MutationRefusal;reply=[code==='VALIDATION_ERROR'?422:409,{code,message:'isolated rejected goal'}];if(options.r9RefusalReadbackFailure){options.preflightFailure={endpoint:'/goals/current',kind:'500'};options.r9RefusalReadbackFailure=false;}}
      else if(options.r9BrokenResponse){const fail=options.r9BrokenResponse;options.r9BrokenResponse=null;reply=fail==='timeout'?undefined:fail==='valid-500'?[500,{code:'INTERNAL_ERROR',message:'isolated'}]:[fail==='broken-201'?201:502,{}];}
      else if (options.saveConflict) {
        version++;
        reply = [409, { code: 'STALE_CASE_VERSION', message: 'isolated conflicting update' }];
      } else if (options.saveLostBeforeWrite && !goalWrite) {
        goalWrite = { key, body };
      } else {
        if (goalWrite) expect({ key, body }).toEqual(goalWrite);
        const { operation, problemFormulationId, problemFormulationVersion, ...fields } = body;
        const wrap = value => ({ state: 'AVAILABLE', value });
        goal = { state: 'PRESENT', goalId, goalVersion: 1, lifecycleStatus: 'ACTIVE', confirmationState: 'UNCONFIRMED',
          reviewState: 'CURRENT', boundFormulation: binding, confirmation: { state: 'UNAVAILABLE' },
          content: wrap({ ...fields, baselineRefs: wrap(fields.baselineRefs),
            dependencyRefs: wrap([...fields.dependencyRefs].reverse()), participantResponsibilities: wrap(fields.participantResponsibilities) }) };
        version++;
        if (!options.saveLostAfterWrite) reply = [201, { operation, goalId, goalVersion: 1, caseVersion: version,
          phase, confirmationState: 'UNCONFIRMED' }];
      }
    } else if (body.operation === 'CONFIRM') {
      version++;
      phase = 'PLANNING';
      goal = { ...goal, confirmationState: 'CONFIRMED', confirmation: { state: 'AVAILABLE', confirmedBy: personId, confirmedAt: date } };
      if (!options.confirmLost) reply = [200, { operation: 'CONFIRM', goalId, goalVersion: 1, caseVersion: version, phase,
        confirmationState: 'CONFIRMED', confirmedBy: personId, confirmedAt: date }];
    }
    const deliver = path === receiptPath && options.holdReceipt ? options.holdReceipt
      : path === casePath + '/goals' && request.method === 'POST' && options.holdSave ? options.holdSave
      : path.endsWith('/return-summary') && options.holdSummary ? options.holdSummary : queueMicrotask;
    deliver(() => reply
      ? request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json', ...reply[2], ...(request.method==='GET' && new URL(request.url).pathname.endsWith('/goals/current') && reply[0]===200 ? {'Cache-Control':'no-store'} : {}) } })
      : request.fail({ errMsg: 'request:fail timeout' }));
    return { abort() {} };
  } } });
  return { transport, calls, writes: () => calls.filter(call => call.method === 'POST') };
}

async function mountGoal(options) {
  let registered;
  let random = 0;
  vi.stubGlobal('Component', component => { registered = component; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(++random).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const { transport, writes, calls } = server(options);
  const panel = { ...registered.methods, data: registered.data, setData(patch, done) { this.data = { ...this.data, ...patch }; done?.(); } };
  panel.configure(transport, testReadContext, locator);
  await panel.loadGoal();
  return { panel, writes, calls, hide: () => registered.pageLifetimes.hide.call(panel) };
}

async function nativePanel(options) {
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  return { panel, writes };
}

const actualProtections=['不推迟原来睡觉时间',values[4],'有分歧先停止讨论'];
function fillGoalFields(panel,{incomplete=false}={}){
  if(!panel.data.draft)return;
  values.forEach((value,index)=>{
    const field=panel.data.draft.fields[index];
    if(field.key==='parentActions'){if(!panel.data.draft.actionRows.length)panel.addActionRow();panel.updateActionRow({detail:{value},currentTarget:{dataset:{id:panel.data.draft.actionRows[0].id}}});}
    else if(field.key!=='protectiveConditions')panel.updateDraft({detail:{value},currentTarget:{dataset:{index}}});
  });
  if(incomplete)return;
  const choose=(field,value='',key)=>panel.clarifyGoal({currentTarget:{dataset:{field,key}},detail:{value}});
  choose('intent','OBSERVABLE_CHANGE');choose('reduction','YES');choose('observableChange',values[0]);
  for(const [i,domain] of ['sleep','necessaryLearningOrContact','familyConflict'].entries()){
    choose('provided','',domain);choose('conditionText',actualProtections[i],domain);choose('caregiverAction',['本人按原睡觉安排结束讨论','本人留出必要联系','本人遇分歧先暂停'][i],domain);choose('observation',['记录原作息','核对学习联系','记录是否暂停争执'][i],domain);
  }
  choose('adopt');
}
async function useActualObservation(panel) {
  await panel.reviewFirstRealitySource();
  const input=(field,value)=>panel.realityInput({currentTarget:{dataset:{field}},detail:{value}});
  input('who','SELF_AND_TARGET'); input('kind','EVENT_COUNT');input('countUnit','TIMES');input('episodeStart','开始打断对方说话');input('episodeEnd','恢复正常交流');
  input('recognizer','双方提高音量打断对方');input('value','2');input('direction','DECREASE');
  const raw=panel.data.draft.sourceUI.content;
  for(const [role,part] of Object.entries({reportClause:raw.replace(/。$/,''),windowSpan:'这周一到周三',contextSpan:'睡前关屏以后',eventSpan:'争执',valueSpan:'两次'})){
    const start=Array.from(raw.slice(0,raw.indexOf(part))).length;
    panel.sourceRole({currentTarget:{dataset:{role}}});
    panel.sourcePoint({currentTarget:{dataset:{position:start}}});
    panel.sourcePoint({currentTarget:{dataset:{position:start+[...part].length-1}}});
  }
  panel.clarifyGoal({currentTarget:{dataset:{field:'adopt'}},detail:{}});
  panel.considerDraft();
}
function fillGoal(panel) {
  panel.openDraft();
  fillGoalFields(panel);
  panel.considerDraft();
  panel.updateBaseline({ detail: { value: observation } });
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('records the caregiver’s current observation, saves a distinct first version, then separately confirms it', async () => {
  const { panel, writes } = await nativePanel();
  expect(panel.data.view).toMatchObject({ firstSaveOffered: true, canConfirm: false });
  expect(writes()).toEqual([]);
  await panel.submitFirstGoal();
  expect(writes()).toEqual([]);
  await panel.submitBaseline();
  expect(panel.data.baseline).toEqual({ content: observation, status: 'recorded', recordedAt: date,
    deletion: { status: 'available' } });
  expect(writes().map(call => call.body)).toEqual([markedBody(observation)]);
  await panel.submitBaseline();
  await useActualObservation(panel);
  await panel.submitFirstGoal();
  expect(panel.data.notice).toBe('已保存第 1 版目标，仍待你另行确认。');
  const [recorded, saved] = writes();
  expect(writes()).toHaveLength(2);
  expect(recorded.path).toBe(casePath + '/messages');
  expect(saved.key).not.toBe(recorded.key);
  expect(saved.ifMatch).toBe('"case-v2"');
  expect(saved.body).toMatchObject({ operation: 'SAVE', problemFormulationId: formulationId, problemFormulationVersion: 3,
    baselineRefs: [evidence], dependencyRefs: [previous, { type: 'EVIDENCE', evidence }],
    parentActions: [values[3]], participantResponsibilities: [] });
  await panel.submitConfirmation();
  expect(writes()).toHaveLength(2);
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(panel.data.notice).toBe('已核实你确认了第 1 版目标。');
  expect(writes()[2]).toMatchObject({ path: casePath + '/goals', ifMatch: '"case-v3"', body: { operation: 'CONFIRM', goalVersion: 1 } });
});

it('refreshes once on the confirmed understanding event and preserves edits until an explicit reload', async () => {
  const { panel, calls } = await mountGoal();
  const initial = structuredClone(calls);
  expect(initial.some(call => call.path === casePath + '/goals/current')).toBe(true);
  const first = panel.loadGoalOnly();
  expect(panel.data.view.kind).toBe('loading');
  await Promise.all([first, panel.loadGoalOnly()]);
  expect(calls).toEqual([...initial, ...initial]);
  fillGoal(panel);
  panel.openDraft();
  expect(panel.data.draft.stage).toBe('editing');
  await expectReentryUnchanged(panel, calls);
  panel.deferDraft();
  expect(panel.data.draft.stage).toBe('deferred');
  await expectReentryUnchanged(panel, calls);
  await panel.loadGoal();
  expect(calls).toEqual([...initial, ...initial, ...initial]);
  expect(panel.data.draft).toBeNull();
  expect(panel.data.baseline.content).toBe('');
});

it('ignores a late goal read after hiding the page', async () => {
  const { panel, hide } = await mountGoal();
  const first = panel.loadGoalOnly();
  hide();
  await first;
  expect(panel.data.view.kind).toBe('hidden');
  expect(panel.data.draft).toBeNull();
});

async function expectReentryUnchanged(panel, calls) {
  const before = structuredClone({ view: panel.data, calls });
  await panel.loadGoalOnly();
  expect({ view: panel.data, calls }).toEqual(before);
}

it('reuses the exact baseline and goal commands after an uncertain receipt', async () => {
  const { panel, writes, calls } = await mountGoal({ messageLost: true, saveLostBeforeWrite: true });
  await panel.loadGoalOnly();
  fillGoal(panel);
  await expectReentryUnchanged(panel, calls);
  const recording = panel.submitBaseline();
  expect(panel.data.working).toBe(true);
  const beforeTap = structuredClone({ view: panel.data, calls });
  const repeated = panel.loadGoalOnly();
  expect({ view: panel.data, calls }).toEqual(beforeTap);
  await Promise.all([recording, repeated]);
  expect(panel.data.baseline.status).toBe('unknown');
  await expectReentryUnchanged(panel, calls);
  panel.updateBaseline({ detail: { value: '不能替换原请求' } });
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
  await panel.submitBaseline();
  expect(panel.data.baseline.status).toBe('recorded');
  await expectReentryUnchanged(panel, calls);
  expect(writes()[1]).toEqual(writes()[0]);
  await panel.submitFirstGoal();
  expect(panel.data.firstSavePending).toBe(true);
  await expectReentryUnchanged(panel, calls);
  await panel.submitFirstGoal();
  expect(writes()[3]).toEqual(writes()[2]);
  expect(panel.data.notice).toBe('已保存第 1 版未确认草稿；仍待你补充核对并采用，不能正式确认。');
});

it('shows a matching saved version without attributing a lost receipt to the current request', async () => {
  const { panel, writes } = await nativePanel({ saveLostAfterWrite: true, noConfirm: true });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.view).toMatchObject({ goal: { version: 1, status: '待确认' }, canConfirm: false });
  expect(panel.data.notice).toBe('当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。');
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
});

it('recovers a previously saved first version by reading after both the receipt and initial readback fail', async () => {
  const { panel, writes } = await nativePanel({ saveLostAfterWrite: true, loseReadback: true });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.firstSavePending).toBe(true);
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(panel.data.notice).toBe('当前已读到相同的第 1 版待确认目标，本次提交的回执暂无法核实。');
  expect(panel.data.view).toMatchObject({ goal: { version: 1, status: '待确认' } });
});

it.each([{ noSave: true }, { noManager: true }, { dependencies: [{ type: 'POLICY', key: 'p', version: 'v1' }] }])(
  'does not record or save without an authorized exact goal and supported dependency bundle', async options => {
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    await panel.submitFirstGoal();
    expect(writes()).toHaveLength(0);
  },
);

it.each([{ changedVersion: true }, { otherCase: 'f0000000-0000-4000-8000-000000000010' }])(
  'keeps the independent recorded observation and stops a stale or switched case before SAVE', async change => {
    const options = {};
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    expect(panel.data.baseline.status).toBe('recorded');
    Object.assign(options, change);
    await panel.submitFirstGoal();
    expect(writes()).toHaveLength(1);
    expect(panel.data.notice).toContain('暂未提交目标');
    expect(panel.data.baseline.content).toBe('');
    if (change.changedVersion) expect(panel.data.notice).toContain('情况已记录');
    else expect(panel.data.notice).not.toContain('情况已记录');
  },
);

it('retires entered text and its unknown receipt when the user leaves or changes session', async () => {
  const { panel, writes } = await nativePanel({ messageLost: true });
  await panel.submitBaseline();
  expect(panel.data.baseline).toMatchObject({ status: 'unknown', content: observation });
  panel.clear();
  expect(panel.data.baseline).toEqual({ status: 'editing', content: '' });
  expect(panel.data.draft).toBeNull();
  expect(panel.data.firstSavePending).toBe(false);
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
});

it('lets a new draft select its own observation after the previous draft is discarded', async () => {
  const { panel, writes } = await nativePanel();
  await panel.submitBaseline();
  panel.discardDraft();
  expect(panel.data.notice).toContain('已记录在原问题');
  expect(panel.data.baseline).toEqual({ status: 'editing', content: '' });
  panel.openDraft();
  panel.updateBaseline({ detail: { value: '新一轮的独立观察' } });
  expect(panel.data.baseline).toEqual({ status: 'editing', content: '新一轮的独立观察' });
  expect(writes()).toHaveLength(1);
});

it('preserves the recorded fact after SAVE is refused for a concurrent case update', async () => {
  const { panel, writes } = await nativePanel({ saveConflict: true });
  await panel.submitBaseline();
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(panel.data.notice).toContain('已记录在当前问题下。本次目标未保存');
  expect(panel.data.baseline.content).toBe('');
});

it.each([
  ['/goals/current', 'timeout'],
  ['/goals/current', '500'],
  ['/problem-formulations/current', 'timeout'],
  ['/problem-formulations/current', '500'],
])('retains the draft and recorded observation when first SAVE preflight %s returns %s', async (endpoint, kind) => {
  const options = {};
  const { panel, writes } = await nativePanel(options);
  await panel.submitBaseline();
  const draft = structuredClone(panel.data.draft);
  const baseline = structuredClone(panel.data.baseline);
  options.preflightFailure = { endpoint, kind };
  await panel.submitFirstGoal();
  // A never-dispatched SAVE is not an unknown command. Conceal the
  // disclosure, reread and keep exactly the personally entered fields.
  expect(panel.data.draft).toBeNull();
  expect(baseline.deletion).toEqual({ status: 'available' });
  expect(panel.data.baseline).toEqual({content:'',status:'editing'});
  expect(panel.data.firstSavePending).toBe(false);
  expect(panel.data.notice).toContain('没有发送保存');
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
  await panel.loadGoal();
  expect(panel.data.draft.fields).toEqual(draft.fields);
  expect(panel.data.draft.actionRows).toEqual(draft.actionRows);
  expect(panel.data.draft.conditionRows).toEqual(draft.conditionRows);
  expect(panel.data.draft.stage).toBe('deferred');
  expect(panel.data.baseline.content).toBe('');
  await panel.submitFirstGoal();expect(writes()).toHaveLength(1);
  panel.openDraft();await panel.lookupRecordedBaseline();
  expect(panel.data.baseline.recovery.content).toBe(observation);
  panel.adoptRecordedBaseline();panel.considerDraft();await panel.submitFirstGoal();
  expect(panel.data.notice).toBe('已保存第 1 版未确认草稿；仍待你补充核对并采用，不能正式确认。');
  expect(writes()).toHaveLength(2);
  expect(writes()[1]).toMatchObject({ path: casePath + '/goals', key: '03'.repeat(16),
    body: { operation: 'SAVE', baselineRefs: [evidence], targetDescription: values[0],
      observationMethod: values[1], observationWindow: values[2], parentActions: [values[3]],
      protectiveConditions: actualProtections, reviewPoint: values[5] } });
});

it.each([{ noManager: true }, { otherCase: 'f0000000-0000-4000-8000-000000000010' }, { changedVersion: true }])(
  'rechecks authority and the original binding on retry after preflight failure', async change => {
    const options = {};
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    options.preflightFailure = { endpoint: '/goals/current', kind: '500' };
    await panel.submitFirstGoal();
    expect(panel.data.firstSavePending).toBe(false);
    Object.assign(options, change);
    await panel.loadGoal();
    await panel.submitFirstGoal();
    expect(panel.data.draft).toBeNull();
    expect(panel.data.baseline.content).toBe('');
    expect(panel.data.firstSavePending).toBe(false);
    expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
    expect(panel.data.notice).not.toContain('情况已记录');
  },
);

it.each([false, true])('uses only the observation receipt and a separate key for an explicitly requested deletion, lost receipt %s', async deletionReceiptLost => {
  const { panel, writes } = await nativePanel({ deletionReceiptLost });
  await panel.submitBaselineDeletion();
  expect(writes()).toEqual([]);
  await panel.submitBaseline();
  expect(panel.data.baseline.deletion).toEqual({ status: 'available' });
  expect(JSON.stringify(panel.data.baseline)).not.toContain(messageId);
  panel.chooseBaselineDeletion();
  panel.cancelBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes()).toHaveLength(1);
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes()[1]).toMatchObject({ path: deletionPath, key: '02'.repeat(16), ifMatch: undefined,
    body: { type: 'DELETE', scope: { kind: 'OWN_DIALOGUE_MESSAGE', caseId, messageId } } });
  if (deletionReceiptLost) {
    expect(panel.data.baseline.deletion).toEqual({ status: 'unknown' });
    await panel.submitBaselineDeletion();
    expect(writes()[2]).toEqual(writes()[1]);
  }
  expect(panel.data.baseline.deletion).toEqual({ status: 'received', submittedAt: date });
  await panel.submitFirstGoal();
  expect(writes().at(-1)).toMatchObject({ path: casePath + '/goals', key: '03'.repeat(16),
    body: { operation: 'SAVE', baselineRefs: [evidence] } });
  expect(panel.data.baseline.deletion).toBeUndefined();
  panel.openDraft();
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes().filter(call => call.path === deletionPath)).toHaveLength(deletionReceiptLost ? 2 : 1);
});

it.each(['discard', 'leave', 'identity-change', 'case-change', 'save-preflight-failure'])(
  'withdraws the locally offered deletion source on %s without another observation write', async event => {
    const options = {};
    const { panel, writes } = await nativePanel(options);
    await panel.submitBaseline();
    panel.chooseBaselineDeletion();
    if (event === 'discard') panel.discardDraft();
    if (event === 'leave') panel.clear();
    if (event === 'identity-change') options.otherAccount = goalId;
    if (event === 'case-change') options.otherCase = goalId;
    if (event === 'save-preflight-failure') {
      options.preflightFailure = { endpoint: '/goals/current', kind: '500' };
      await panel.submitFirstGoal();
      expect(panel.data.firstSavePending).toBe(false);
      expect(panel.data.baseline).toEqual({ status: 'editing', content: '' });
    }
    await panel.submitBaselineDeletion();
    expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
    expect(panel.data.baseline.deletion).toBeUndefined();
  },
);

it('keeps the deletion action absent when the observation has not been confirmed by its own 201', async () => {
  const { panel, writes } = await nativePanel({ messageLost: true });
  await panel.submitBaseline();
  expect(panel.data.baseline.status).toBe('unknown');
  expect(panel.data.baseline.deletion).toBeUndefined();
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
});

it('clears the observation, draft and previous actions after the active-session read returns 401', async () => {
  const options = {};
  const { panel, writes } = await nativePanel(options);
  await panel.submitBaseline();
  panel.chooseBaselineDeletion();
  options.expired = true;
  await panel.submitBaselineDeletion();
  expect(panel.data.view).toEqual({ kind: 'session-unavailable' });
  expect(panel.data.baseline).toEqual({ content: '', status: 'editing' });
  expect(panel.data.draft).toBeNull();
  expect(panel.data.firstSavePending).toBe(false);
  await panel.submitBaselineDeletion();
  await panel.submitFirstGoal();
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
});

it('preserves the six goal fields and the observation when the application identity read has a temporary failure', async () => {
  const options = {};
  const { panel, writes } = await nativePanel(options);
  await panel.submitBaseline();
  const draft = structuredClone(panel.data.draft);
  panel.chooseBaselineDeletion();
  options.preflightFailure = { endpoint: '/api/v1/me', kind: '500' };
  await panel.submitBaselineDeletion();
  expect(panel.data.baseline).toMatchObject({ content: observation, status: 'recorded', deletion: { status: 'confirm' } });
  expect(panel.data.draft).toEqual(draft);
  expect(writes().map(call => call.path)).toEqual([casePath + '/messages']);
  await panel.submitBaselineDeletion();
  expect(panel.data.baseline.deletion.status).toBe('received');
});

async function confirmFromProgress(options) {
  let page;
  let component;
  let random = 0;
  const children = {};
  const host = {
    setData(patch, done) { Object.assign(this.data, patch); done?.(); },
    selectComponent(selector) { return children[selector]; },
  };
  vi.stubGlobal('Page', definition => { page = Object.assign(definition, host); });
  vi.stubGlobal('Component', definition => { component = definition; });
  vi.stubGlobal('wx', { pageScrollTo() {}, getRandomValues({ success }) {
    success({ randomValues: new Uint8Array(16).fill(++random).buffer });
  } });
  function mount(selector) {
    children[selector] = { ...host, ...component.methods, data: structuredClone(component.data) };
    return children[selector];
  }
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const panel = mount('#understanding-goal');
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  mount('#formulation-panel');
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const plan = mount('#caregiver-plan');
  await import('../../apps/miniprogram/pages/family-entry/index');
  const { transport, calls, writes } = server(options);
  const chapter = chapter => page.showChapter({ currentTarget: { dataset: { chapter } } });
  page.connectJourney(transport, testReadContext);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  chapter('goal');
  await panel.loadGoal();
  panel.openDraft();
  fillGoalFields(panel);
  panel.considerDraft();
  panel.updateBaseline({ detail: { value: observation } });
  await panel.submitBaseline();
  await useActualObservation(panel);
  await panel.submitFirstGoal();
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(writes().map(write => write.ifMatch)).toEqual([undefined, '"case-v2"', '"case-v3"']);
  expect(panel.data.notice).toBe(options.confirmLost ? '当前读取到这版目标已确认。' : '已核实你确认了第 1 版目标。');
  return { page, plan, panel, chapter, calls, writes };
}

it.each([true, false])('returns from the confirmed first goal to the same plan without reopening home (release %s)', async released => {
  const { page, plan, chapter, calls, writes } = await confirmFromProgress({ released });
  const start = calls.length;
  chapter('');
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.chapter).toBe('');
  expect(calls.some(call => call.path.endsWith('/interventions'))).toBe(false);
  chapter('plan');
  const beforeView = calls.length;
  await plan.loadPlan();
  expect(plan.data.view.kind).toBe('current-draft-unavailable');
  expect(plan.data.mayCreate).toBe(false);
  expect(calls.slice(beforeView).some(call => call.path === casePath + '/plans/current-draft')).toBe(true);
  expect(calls.slice(beforeView).some(call => call.path.endsWith('/goals/current') || call.path.endsWith('/interventions') || call.method !== 'GET')).toBe(false);
  plan.returnToPlanEntry();
  await vi.waitFor(() => expect(plan.data.mayOpenPlanning).toBe(true));
  await plan.beginPlanning();
  expect(plan.data.view).toMatchObject({ kind: 'goal', status: 'confirmed', goal: { id: goalId, version: 1 },
    catalog: { kind: released ? 'available' : 'NO_RELEASED_INTERVENTION' } });
  expect(plan.data.mayCreate).toBe(released);
  expect(calls.slice(start).filter(call => call.path.endsWith('/return-summary')).map(call => call.path))
    .toEqual([casePath + '/return-summary']);
  expect(calls.slice(start).filter(call => call.path.endsWith('/interventions')).map(call => call.path))
    .toEqual([casePath + '/interventions']);
  chapter('');
  page.goBack();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  chapter('plan');
  await vi.waitFor(() => expect(plan.data.mayOpenPlanning).toBe(true));
  await plan.beginPlanning();
  expect(plan.data.view.catalog.kind).toBe(released ? 'available' : 'NO_RELEASED_INTERVENTION');
  expect(writes()).toHaveLength(3);
});

it.each([{ expired: true }, { otherCase: messageId }, { changedVersion: true }])(
  'drops the prior goal and plan when the return is no longer authorised or current %o', async change => {
    const options = {};
    const { page, plan, panel, chapter, calls, writes } = await confirmFromProgress(options);
    Object.assign(options, change);
    const start = calls.length;
    chapter('');
    await vi.waitFor(() => expect(page.data.entry.kind).not.toBe('loading'));
    expect(page.data.entry.kind).not.toBe('detail');
    expect(panel.data.view.kind).toBe('hidden');
    expect(plan.data.view.kind).toBe('hidden');
    expect(calls.slice(start).some(call => call.path.endsWith('/return-summary') || call.path.endsWith('/interventions'))).toBe(false);
    expect(writes()).toHaveLength(3);
  });

it('does not hand off an observed confirmation without the matching receipt', async () => {
  const { calls, chapter, writes } = await confirmFromProgress({ confirmLost: true });
  const start = calls.length;
  chapter('');
  await new Promise(resolve => setImmediate(resolve));
  expect(calls.slice(start)).toEqual([]);
  expect(writes()).toHaveLength(3);
});

it('discards the new summary when the page hides during the return', async () => {
  const options = {};
  const { page, panel, plan, chapter, calls, writes } = await confirmFromProgress(options);
  let release;
  options.holdSummary = deliver => { release = deliver; };
  chapter('');
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  page.onHide();
  release();
  await new Promise(resolve => setImmediate(resolve));
  expect(page.data.entry.kind).not.toBe('detail');
  expect(panel.data.view.kind).toBe('hidden');
  expect(plan.data.view.kind).toBe('hidden');
  expect(calls.some(call => call.path.endsWith('/interventions'))).toBe(false);
  expect(writes()).toHaveLength(3);
});


it('finds the one permitted prior original without automatically recording, adopting or saving', async () => {
  const exact = '  原来的观察，未改写。\n由我当时记录。  ';
  const { panel, writes, calls } = await mountGoal({ priorBaseline: priorReceipt(exact) });
  panel.openDraft();
  expect(calls.filter(call => call.path === receiptPath)).toHaveLength(0);
  await panel.lookupRecordedBaseline();
  expect(panel.data.baseline.recovery).toEqual({ kind: 'available', content: exact, recordedAt: date, formulationVersion: 3 });
  expect(panel.data.baseline).toMatchObject({ content: '', status: 'editing' });
  await panel.submitFirstGoal();
  expect(writes()).toEqual([]);
  panel.adoptRecordedBaseline();
  expect(panel.data.baseline).toEqual({ content: exact, status: 'recorded', recordedAt: date, recovered: true });
  panel.chooseBaselineDeletion();
  await panel.submitBaselineDeletion();
  expect(writes()).toEqual([]);
  fillGoalFields(panel);
  panel.considerDraft();
  expect(writes()).toEqual([]);
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
  expect(writes()[0]).toMatchObject({ path: casePath + '/goals', method: 'POST', ifMatch: '"case-v2"',
    body: { operation: 'SAVE', baselineRefs: [evidence] } });
  expect(calls.filter(call => call.path === receiptPath)).toHaveLength(2);
  expect(panel.data.view.goal.status).toBe('待确认');
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.baseline.content).toBe('');
  await panel.submitConfirmation();
  expect(writes()).toHaveLength(1);
});

it.each([
  [200, { state: 'UNAVAILABLE' }, noStore],
  [200, { ...priorReceipt(), formulationVersion: 2 }, noStore],
  [200, { ...priorReceipt(), caseVersion: 3 }, noStore],
  [500, { code: 'INTERNAL_ERROR', message: 'fixture unavailable' }, noStore],
])('does not select or write when the dedicated original is not verified (%j)', async (...reply) => {
  const { panel, writes } = await mountGoal({ receiptReply: () => reply });
  fillGoal(panel);
  await panel.lookupRecordedBaseline();
  expect(['failed', 'unavailable']).toContain(panel.data.baseline.recovery.kind);
  expect(JSON.stringify(panel.data.baseline.recovery)).not.toContain(observation);
  panel.adoptRecordedBaseline();
  await panel.submitFirstGoal();
  expect(writes()).toEqual([]);
});

it('clears a previously selected recovered original when the server can no longer verify it before SAVE', async () => {
  const options = { priorBaseline: priorReceipt() };
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  await panel.lookupRecordedBaseline();
  panel.adoptRecordedBaseline();
  options.priorBaseline = { state: 'UNAVAILABLE' };
  await panel.submitFirstGoal();
  expect(writes()).toEqual([]);
  expect(panel.data.baseline.content).toBe('');
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.notice).toContain('暂未提交目标');
});

it('holds an uncertain first SAVE on the original key while hiding the previously read original on an unavailable verification request', async () => {
  const options = { priorBaseline: priorReceipt(), saveLostBeforeWrite: true };
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  await panel.lookupRecordedBaseline();
  panel.adoptRecordedBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.firstSavePending).toBe(true);
  options.receiptReply = () => [500, { code: 'INTERNAL_ERROR', message: 'fixture unavailable' }, noStore];
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
  expect(panel.data.baseline).toEqual({ status: 'unverified', content: '' });
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.firstSavePending).toBe(true);
  delete options.receiptReply;
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(writes()[1]).toEqual(writes()[0]);
  expect(panel.data.view.goal.status).toBe('待确认');
});

it('ignores a late prior receipt after clearing or replacing its component binding', async () => {
  let release;
  const options = { priorBaseline: priorReceipt(), holdReceipt: deliver => { release = deliver; } };
  const { panel, calls, writes } = await mountGoal(options);
  panel.openDraft();
  const old = panel.lookupRecordedBaseline();
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  expect(calls.filter(call => call.path === receiptPath)).toHaveLength(1);
  panel.clear();
  release();
  await old;
  panel.adoptRecordedBaseline();
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.baseline.content).toBe('');
  expect(panel.data.view.kind).toBe('hidden');
  expect(writes()).toEqual([]);
});

it('clears the current component when its dedicated receipt read returns a session expiry', async () => {
  const { panel, writes } = await mountGoal({ receiptReply: () => [401, { code: 'UNAUTHENTICATED', message: 'fixture expiry' }, noStore] });
  panel.openDraft();
  await panel.lookupRecordedBaseline();
  expect(panel.data.view.kind).toBe('session-unavailable');
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.baseline.content).toBe('');
  expect(panel.data.draft).toBeNull();
  expect(writes()).toEqual([]);
});

it('retains the original warm record and separate SAVE while sending the disclosed new purpose without rewriting the text', async () => {
  const { panel, writes } = await nativePanel();
  const exact = '  本人原话。\n保留原样。  ';
  panel.updateBaseline({ detail: { value: exact } });
  await panel.submitBaseline();
  expect(writes()[0].body).toEqual(markedBody(exact));
  expect(panel.data.baseline.content).toBe(exact);
  expect(panel.data.baseline.status).toBe('recorded');
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
});


it('keeps the first marked record unsubmitted when the server definitively reports a changed basis', async () => {
  const { panel, writes } = await nativePanel({ messagePhaseConflict: true });
  await panel.submitBaseline();
  expect(panel.data.baseline).toEqual({ content: observation, status: 'editing' });
  expect(panel.data.notice).toContain('当前问题或依据已变化');
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(1);
  expect(writes()[0].body).toEqual(markedBody(observation));
});


it.each([false, true])('leaving a goal chapter drops a recovered candidate or adoption without losing the six fields (%s)', async selected => {
  const { panel, calls, writes } = await mountGoal({ priorBaseline: priorReceipt() });
  fillGoal(panel);
  const local = '这次新输入但尚未记录的文字';
  panel.updateBaseline({ detail: { value: local } });
  await panel.lookupRecordedBaseline();
  if (selected) panel.adoptRecordedBaseline();
  const fields = structuredClone(panel.data.draft);
  const before = calls.length;
  panel.leaveGoalChapter();
  expect(panel.data.baseline).toEqual({ content: selected ? '' : local, status: 'editing' });
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.draft).toEqual(fields);
  panel.adoptRecordedBaseline();
  await panel.submitFirstGoal();
  expect(calls).toHaveLength(before);
  expect(writes()).toEqual([]);
  await panel.lookupRecordedBaseline();
  expect(panel.data.baseline.recovery.kind).toBe('available');
  expect(writes()).toEqual([]);
});

it('cancels only the currently pending original lookup on chapter exit, ignoring a late previous result', async () => {
  let release;
  const options = { priorBaseline: priorReceipt(), holdReceipt: deliver => { release = deliver; } };
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  const draft = structuredClone(panel.data.draft);
  const old = panel.lookupRecordedBaseline();
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  panel.leaveGoalChapter();
  expect(panel.data.baseline.recovery).toBeUndefined();
  expect(panel.data.working).toBe(false);
  expect(panel.data.draft).toEqual(draft);
  const deliverOld = release;
  delete options.holdReceipt;
  options.priorBaseline = { state: 'UNAVAILABLE' };
  await panel.lookupRecordedBaseline();
  expect(panel.data.baseline.recovery).toEqual({ kind: 'unavailable' });
  deliverOld();
  await old;
  expect(panel.data.baseline.recovery).toEqual({ kind: 'unavailable' });
  expect(writes()).toEqual([]);
});

it('leaves the warm marked 201 and its complete draft, including unknown original key retry, completely unchanged', async () => {
  const { panel, writes, calls } = await mountGoal({ messageLost: true, saveLostBeforeWrite: true });
  fillGoal(panel);
  await panel.submitBaseline();
  const unknown = structuredClone(panel.data);
  const n = calls.length;
  panel.leaveGoalChapter();
  expect(panel.data).toEqual(unknown);
  expect(calls).toHaveLength(n);
  await panel.submitBaseline();
  expect(writes()[1]).toEqual(writes()[0]);
  const recorded = structuredClone(panel.data);
  panel.leaveGoalChapter();
  expect(panel.data).toEqual(recorded);
  await panel.submitFirstGoal();
  const before = structuredClone(panel.data);
  panel.leaveGoalChapter();
  expect(panel.data).toEqual(before);
  await panel.submitFirstGoal();
  expect(writes()[3]).toEqual(writes()[2]);
  expect(panel.data.view.goal.status).toBe('待确认');
});

it('hides an actually uncertain recovered SAVE on leaving, while a deliberate retry still uses the exact original command', async () => {
  const { panel, writes, calls } = await mountGoal({ priorBaseline: priorReceipt(), saveLostBeforeWrite: true });
  fillGoal(panel);
  await panel.lookupRecordedBaseline();
  panel.adoptRecordedBaseline();
  await panel.submitFirstGoal();
  expect(panel.data.firstSavePending).toBe(true);
  const exact = structuredClone(panel.data.draft);
  const n = calls.length;
  panel.leaveGoalChapter();
  expect(panel.data.baseline).toEqual({ content: '', status: 'unverified' });
  expect(panel.data.firstSavePending).toBe(true);
  expect(panel.data.draft).toEqual(exact);
  await panel.lookupRecordedBaseline();
  expect(calls).toHaveLength(n);
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(writes()[1]).toEqual(writes()[0]);
  expect(panel.data.view.goal.status).toBe('待确认');
});

it('does not turn an explicitly started but undispatched recovered SAVE preflight into an unknown sent command on exit', async () => {
  const options = { priorBaseline: priorReceipt() };
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  await panel.lookupRecordedBaseline();
  panel.adoptRecordedBaseline();
  let release;
  options.holdReceipt = deliver => { release = deliver; };
  const pending = panel.submitFirstGoal();
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  expect(writes()).toEqual([]);
  panel.leaveGoalChapter();
  expect(panel.data.baseline).toEqual({ content: '', status: 'editing' });
  expect(panel.data.working).toBe(false);
  expect(panel.data.firstSavePending).toBe(false);
  release();
  await pending;
  await panel.submitFirstGoal();
  expect(writes()).toEqual([]);
});

it('preserves the actual in-flight recovered SAVE and late unknown receipt without showing the departed cold text', async () => {
  let release;
  const options = { priorBaseline: priorReceipt(), saveLostBeforeWrite: true, holdSave: deliver => { release = deliver; } };
  const { panel, writes } = await mountGoal(options);
  fillGoal(panel);
  await panel.lookupRecordedBaseline();
  panel.adoptRecordedBaseline();
  const pending = panel.submitFirstGoal();
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  expect(writes()).toHaveLength(1);
  panel.leaveGoalChapter();
  expect(panel.data.baseline).toEqual({ content: '', status: 'unverified' });
  expect(panel.data.working).toBe(true);
  release();
  await pending;
  expect(panel.data.firstSavePending).toBe(true);
  expect(panel.data.baseline).toEqual({ content: '', status: 'unverified' });
  delete options.holdSave;
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(2);
  expect(writes()[1]).toEqual(writes()[0]);
  expect(panel.data.view.goal.status).toBe('待确认');
});

it('RR5 first goal can save an explicitly empty contemporary draft without fabricating protection or permitting confirmation',async()=>{
 const {panel,writes}=await mountGoal();
 panel.openDraft();fillGoalFields(panel,{incomplete:true});panel.considerDraft();panel.updateBaseline({detail:{value:observation}});
 await panel.submitBaseline();await panel.submitFirstGoal();
 expect(writes()[1].body.protectiveConditions).toEqual([]);expect(writes()[1].body.clarification).toMatchObject({statementVersion:'PERSONAL_GOAL_V3',adoption:'DRAFT'});
 expect(panel.data.notice).toContain('不能正式确认');expect(panel.data.view.canConfirm).toBe(false);
 panel.reviewConfirmation();await panel.submitConfirmation();expect(writes()).toHaveLength(2);
});

it('A2-r3 FIRST source re-read keeps current edits while opening the exact authorized raw receipt',async()=>{
 const options={};const {panel,writes}=await mountGoal(options);fillGoal(panel);await panel.submitBaseline();
 let release;options.holdReceipt=deliver=>{release=deliver;};const reading=panel.reviewFirstRealitySource();
 await vi.waitFor(()=>expect(release).toBeTypeOf('function'));panel.openDraft();
 panel.updateDraft({currentTarget:{dataset:{index:1}},detail:{value:'等待期间真实填写新的观察方式'}});
 panel.realityInput({currentTarget:{dataset:{field:'originalExpectation'}},detail:{value:'本人新的完整原话😀'}});
 panel.addActionRow();const id=panel.data.draft.actionRows.at(-1).id;
 panel.updateActionRow({currentTarget:{dataset:{id}},detail:{value:'本人在等待时加了一项行动'}});
 const before=structuredClone(panel.data.draft);delete options.holdReceipt;release();await reading;
 expect(panel.data.draft.fields).toEqual(before.fields);expect(panel.data.draft.answers).toEqual(before.answers);expect(panel.data.draft.actionRows).toEqual(before.actionRows);
 expect(panel.data.draft.sourceUI?.content).toBe(observation);expect(writes()).toHaveLength(1);
});

// First and revised goals share the unpublished-draft recovery rule, across
// every read required to authorize a first SAVE, for both warm and cold source.
const r7Wish='我想先听完再关屏。\n不替孩子说话🙂';
const r7Review='下周日一起回看实际发生的事';
const r7Endpoints=['/api/v1/me','/api/v1/families/current','/api/v1/cases','/goals/current','/problem-formulations/current','/first-goal-baseline-receipt'];
async function prepareR7(source,extra={}) {
  const options={...extra,...(source==='recovered'?{priorBaseline:priorReceipt()}: {})};
  const mounted=await mountGoal(options),{panel}=mounted;
  fillGoal(panel);panel.openDraft();
  panel.realityInput({currentTarget:{dataset:{field:'originalExpectation'}},detail:{value:r7Wish}});
  panel.updateDraft({currentTarget:{dataset:{index:5}},detail:{value:r7Review}});
  panel.considerDraft();
  if(source==='warm'){panel.updateBaseline({detail:{value:observation}});await panel.submitBaseline();}
  else{await panel.lookupRecordedBaseline();panel.adoptRecordedBaseline();}
  expect(panel.data.baseline.content).toBe(observation);
  return {...mounted,options};
}
function assertR7TemporarilyHidden(panel) {
  expect(panel.data.view.kind).toBe('failed');expect(panel.data.draft).toBeNull();
  expect(panel.data.baseline).toEqual({content:'',status:'editing'});
  expect(panel.data.firstSavePending).toBe(false);expect(panel.data.working).toBe(false);
  expect(panel.data.notice).toContain('没有发送保存');expect(panel.data.notice).not.toContain('已变化');
}
function assertR7Recovered(panel) {
  expect(panel.data.view.kind).toBe('available');expect(panel.data.draft?.stage).toBe('deferred');
  expect(panel.data.draft.answers.originalExpectation).toBe(r7Wish);
  expect(panel.data.draft.fields[5].value).toBe(r7Review);
  expect(panel.data.draft.sourceUI).toBeNull();expect(panel.data.draft.original).toBeNull();
  expect(panel.data.baseline).toEqual({content:'',status:'editing'});
  expect(panel.data.firstSavePending).toBe(false);
}
for(const source of ['warm','recovered'])for(const endpoint of r7Endpoints)for(const kind of ['500','timeout'])
it('R7 unpublished '+source+' '+endpoint+' '+kind,async()=>{
  const {panel,writes,options}=await prepareR7(source);const old=writes().length;
  const own=structuredClone(panel.data.draft);
  options.preflightFailure={endpoint,kind};await panel.submitFirstGoal();
  assertR7TemporarilyHidden(panel);expect(writes()).toHaveLength(old);
  // An additional failure while recovering never presents an unverified draft.
  options.preflightFailure={endpoint,kind};await panel.loadGoal();
  assertR7TemporarilyHidden(panel);expect(writes()).toHaveLength(old);
  await panel.loadGoal();assertR7Recovered(panel);
  expect(panel.data.draft.fields).toEqual(own.fields);
  expect(panel.data.draft.actionRows).toEqual(own.actionRows);
  expect(panel.data.draft.conditionRows).toEqual(own.conditionRows);
  expect(writes()).toHaveLength(old);
  panel.openDraft();panel.considerDraft();await panel.submitFirstGoal();expect(writes()).toHaveLength(old);
  panel.openDraft();await panel.lookupRecordedBaseline();panel.adoptRecordedBaseline();panel.considerDraft();
  await panel.submitFirstGoal();
  expect(writes()).toHaveLength(old+1);
  expect(writes().at(-1).body).toMatchObject({operation:'SAVE',reviewPoint:r7Review,clarification:{originalExpectation:r7Wish}});
  expect(panel.data.view.goal.status).toBe('待确认');
});

for(const source of ['warm','recovered'])for(const change of ['401','403','404','409','caseVersion','identity','familyManager','sourceId','sourceContent','sourceTime','leave','hide','presented'])
it('R7 recovery refuses changed/denied binding '+source+' '+change,async()=>{
  const {panel,writes,options,hide}=await prepareR7(source);const old=writes().length;
  options.preflightFailure={endpoint:'/first-goal-baseline-receipt',kind:'500'};await panel.submitFirstGoal();
  assertR7TemporarilyHidden(panel);
  if(/^[0-9]+$/.test(change))options.receiptReply=()=>[Number(change),{code:change==='409'?'STALE_CASE_VERSION':'DENIED',message:'isolated'},noStore];
  else if(change==='caseVersion')options.changedVersion=true;
  else if(change==='identity')options.otherAccount='f0000000-0000-4000-8000-000000000090';
  else if(change==='familyManager')options.noManager=true;
  else if(change==='sourceId')options.priorBaseline={...priorReceipt(),messageId:'f0000000-0000-4000-8000-000000000091'};
  else if(change==='sourceContent')options.priorBaseline=priorReceipt('不同的本人记录');
  else if(change==='sourceTime')options.priorBaseline={...priorReceipt(),recordedAt:new Date(Date.parse(date)+1000).toISOString()};
  else if(change==='hide'){hide();return expect(panel.data.draft).toBeNull();}
  else if(change==='leave')panel.leaveGoalChapter();
  else if(change==='presented')await panel.loadPresentedUnderstanding({});
  await panel.loadGoal();expect(panel.data.draft).toBeNull();expect(panel.data.baseline.content).toBe('');
  delete options.receiptReply;delete options.noManager;delete options.otherAccount;
  if(change.startsWith('source'))options.priorBaseline=priorReceipt();
  await panel.loadGoal();panel.openDraft();expect(panel.data.draft?.answers.originalExpectation).not.toBe(r7Wish);
  expect(writes()).toHaveLength(old);
});

for(const source of ['warm','recovered'])for(const endpoint of r7Endpoints)
it('R7 already dispatched '+source+' '+endpoint+' retries immutable original body and key',async()=>{
  const {panel,writes,options}=await prepareR7(source,{saveLostBeforeWrite:true});
  await panel.submitFirstGoal();expect(panel.data.firstSavePending).toBe(true);
  const sent=structuredClone(writes().at(-1)),old=writes().length;
  options.preflightFailure={endpoint,kind:'500'};await panel.submitFirstGoal();
  expect(writes()).toHaveLength(old);expect(panel.data.firstSavePending).toBe(true);
  expect(panel.data.notice).toContain('同一次提交');
  await panel.submitFirstGoal();expect(writes()).toHaveLength(old+1);expect(writes().at(-1)).toEqual(sent);
  expect(panel.data.view.goal.status).toBe('待确认');
});

for(const source of ['warm','recovered'])it('R7 source retirement preserves independent rows but discards unedited source-derived text '+source,async()=>{
 const {panel,writes,options}=await prepareR7(source);const old=writes().length;
 await useActualObservation(panel);
 expect(panel.data.draft.stage).toBe('considering');expect(panel.data.draft.answers.adoption).toBe('ADOPTED');
 panel.openDraft();
 const raw=panel.data.draft.sourceUI.content,part='睡前关屏以后',start=Array.from(raw.slice(0,raw.indexOf(part))).length;
 panel.sourceRole({currentTarget:{dataset:{role:'reviewPoint'}}});
 panel.sourcePoint({currentTarget:{dataset:{position:start}}});
 panel.sourcePoint({currentTarget:{dataset:{position:start+[...part].length-1}}});
 expect(panel.data.draft.fields[5].value).toBe(part);
 panel.considerDraft();options.preflightFailure={endpoint:'/first-goal-baseline-receipt',kind:'500'};
 await panel.submitFirstGoal();assertR7TemporarilyHidden(panel);
 await panel.loadGoal();assertR7Recovered(panel);
 expect(panel.data.draft.answers.adoption).toBe('DRAFT');
 expect(JSON.stringify(panel.data.draft)).not.toContain(messageId);
 expect(panel.data.draft.answers.realityChange.baseline?.ref).toBeUndefined();
 expect(writes()).toHaveLength(old);
});

for(const source of ['warm','recovered'])for(const endpoint of r7Endpoints)for(const status of [401,403,404,409])
it('R7 actual refusal never creates a temporary recoverable draft '+source+' '+endpoint+' '+status,async()=>{
 const {panel,writes,options}=await prepareR7(source);const old=writes().length;
 options.preflightFailure={endpoint,kind:String(status)};
 await panel.submitFirstGoal();expect(panel.data.draft).toBeNull();
 expect(panel.data.firstSavePending).toBe(false);expect(panel.data.baseline.content).toBe('');
 await panel.loadGoal();panel.openDraft();expect(panel.data.draft?.answers.originalExpectation).not.toBe(r7Wish);
 expect(writes()).toHaveLength(old);
});

const r8FirstNote='今天有两次争执。\n我自己说了重话🌱',r8FirstEdited='补充：我先提高音量，实际发生一次。';
const firstNoteEndpoints=['/api/v1/me','/api/v1/families/current','/api/v1/cases','/goals/current','/problem-formulations/current'];
for(const endpoint of firstNoteEndpoints)for(const kind of ['500','timeout'])
it('R8 first observation preflight '+endpoint+' '+kind,async()=>{
 const options={}, {panel,writes}=await mountGoal(options);fillGoal(panel);panel.openDraft();
 panel.realityInput({currentTarget:{dataset:{field:'originalExpectation'}},detail:{value:r7Wish}});
 panel.updateDraft({currentTarget:{dataset:{index:5}},detail:{value:r7Review}});
 panel.considerDraft();panel.updateBaseline({detail:{value:r8FirstNote}});
 options.preflightFailure={endpoint,kind};await panel.submitBaseline();expect(writes()).toHaveLength(0);
 expect(panel.data.baseline).toEqual({content:r8FirstNote,status:'editing'});expect(panel.data.notice).toContain('尚未发送');
 expect(panel.data.draft.answers.originalExpectation).toBe(r7Wish);
 panel.updateBaseline({detail:{value:r8FirstEdited}});panel.deferDraft();panel.openDraft();
 // If the person chooses to reread, keep the private authored draft hidden
 // until every required basis is authorized again.
 options.preflightFailure={endpoint,kind};await panel.loadGoal();expect(panel.data.draft).toBeNull();
 expect(panel.data.baseline.content).toBe('');await panel.loadGoal();
 expect(panel.data.draft.stage).toBe('deferred');expect(panel.data.draft.answers.originalExpectation).toBe(r7Wish);
 expect(panel.data.baseline.content).toBe(r8FirstEdited);expect(panel.data.draft.fields[5].value).toBe(r7Review);
 await panel.submitBaseline();expect(writes()).toHaveLength(0);
 panel.openDraft();panel.considerDraft();await panel.submitBaseline();
 expect(writes()).toHaveLength(1);expect(writes()[0].body.content).toBe(r8FirstEdited);expect(panel.data.baseline.status).toBe('recorded');
});
for(const endpoint of firstNoteEndpoints)
it('R8 first observation already sent uncertain survives later preflight '+endpoint,async()=>{
 const options={messageLost:true},{panel,writes}=await mountGoal(options);fillGoal(panel);
 await panel.submitBaseline();expect(writes()).toHaveLength(1);expect(panel.data.baseline.status).toBe('unknown');
 const command=structuredClone(writes()[0]);options.preflightFailure={endpoint,kind:'500'};
 await panel.submitBaseline();expect(writes()).toHaveLength(1);expect(panel.data.baseline.status).toBe('unknown');
 panel.updateBaseline({detail:{value:r8FirstEdited}});expect(panel.data.baseline.content).toBe(command.body.content);
 await panel.submitBaseline();expect(writes()).toHaveLength(2);expect(writes()[1]).toEqual(command);expect(panel.data.baseline.status).toBe('recorded');
});
it('R8 first observation definite validation rejects and permits explicit new text and key',async()=>{
 const options={messageValidation:true},{panel,writes}=await mountGoal(options);fillGoal(panel);
 panel.updateBaseline({detail:{value:'有非法字符\u0000'}});await panel.submitBaseline();
 expect(writes()).toHaveLength(1);expect(panel.data.baseline.status).toBe('editing');
 panel.updateBaseline({detail:{value:r8FirstEdited}});await panel.submitBaseline();
 expect(writes()).toHaveLength(2);expect(writes()[1].key).not.toBe(writes()[0].key);
 expect(writes()[1].body.content).toBe(r8FirstEdited);expect(panel.data.baseline.status).toBe('recorded');
});

for(const endpoint of firstNoteEndpoints)for(const kind of ['401','403','404','409'])
it('R8 first observation explicit failure is not an unsubmitted recovery '+endpoint+' '+kind,async()=>{
 const options={}, {panel,writes}=await mountGoal(options);fillGoal(panel);panel.updateBaseline({detail:{value:r8FirstNote}});
 options.preflightFailure={endpoint,kind};await panel.submitBaseline();expect(writes()).toHaveLength(0);
 expect(panel.data.notice).not.toContain('尚未发送');await panel.loadGoal();panel.openDraft();
 expect(panel.data.baseline.content).not.toBe(r8FirstNote);expect(writes()).toHaveLength(0);
});
it('R8 first observation explicit discard removes only its unsubmitted draft',async()=>{
 const options={}, {panel,writes}=await mountGoal(options);fillGoal(panel);panel.updateBaseline({detail:{value:r8FirstNote}});
 options.preflightFailure={endpoint:'/problem-formulations/current',kind:'500'};
 await panel.submitBaseline();panel.discardDraft();expect(panel.data.draft).toBeNull();
 await panel.loadGoal();panel.openDraft();expect(panel.data.baseline.content).toBe('');expect(writes()).toHaveLength(0);
});
it('R8 first observation actual unknown cannot be silently reset by the ordinary refresh route',async()=>{
 const options={messageLost:true}, {panel,writes,calls}=await mountGoal(options);fillGoal(panel);
 await panel.submitBaseline();const cmd=structuredClone(writes()[0]),old=calls.length;
 await panel.refreshGoal();expect(calls).toHaveLength(old);
 expect(panel.data.baseline.status).toBe('unknown');await panel.submitBaseline();
 expect(writes()[1]).toEqual(cmd);expect(panel.data.baseline.status).toBe('recorded');
});

for(const om of ['review','actions','none','no-reason','unsure','same-event','no-episode-end','complete'])
it('R9 first complete local adoption checklist '+om,async()=>{
 const {panel,writes}=await mountGoal();fillGoal(panel);await panel.submitBaseline();await useActualObservation(panel);
 panel.openDraft();panel.realityInput({currentTarget:{dataset:{field:'originalExpectation'}},detail:{value:r7Wish}});
 if(om==='review')panel.updateDraft({currentTarget:{dataset:{index:5}},detail:{value:''}});
 if(om==='actions')for(const row of [...panel.data.draft.actionRows])panel.removeActionRow({currentTarget:{dataset:{id:row.id}}});
 if(om==='none'||om==='no-reason')panel.clarifyGoal({currentTarget:{dataset:{field:om==='none'?'none':'na',key:'sleep'}},detail:{}});
 if(om==='unsure')panel.clarifyGoal({currentTarget:{dataset:{field:'reduction'}},detail:{value:'UNSURE'}});
 if(om==='same-event'||om==='no-episode-end')panel.realityInput({currentTarget:{dataset:{field:om==='same-event'?'recognizer':'episodeEnd'}},detail:{value:om==='same-event'?panel.data.draft.answers.realityChange.definition.event:''}});
 panel.clarifyGoal({currentTarget:{dataset:{field:'adopt'}},detail:{}});
 expect(panel.data.draft.answers.adoption).toBe(om==='complete'?'ADOPTED':'DRAFT');expect(panel.data.draft.answers.originalExpectation).toBe(r7Wish);
 panel.considerDraft();await panel.submitFirstGoal();expect(writes()).toHaveLength(2);
 expect(writes()[1].body.clarification.adoption).toBe(om==='complete'?'ADOPTED':'DRAFT');
 expect(writes()[1].body.clarification.originalExpectation).toBe(r7Wish);expect(panel.data.view.canConfirm).toBe(om==='complete');
});

for(const code of ['CASE_PHASE_CONFLICT','VALIDATION_ERROR'])
it('R9 first definite refusal on same exact scope retains personally authored goal '+code,async()=>{
 const options={r9MutationRefusal:code},{panel,writes}=await mountGoal(options);fillGoal(panel);await panel.submitBaseline();await useActualObservation(panel);
 panel.openDraft();panel.realityInput({currentTarget:{dataset:{field:'originalExpectation'}},detail:{value:r7Wish}});panel.considerDraft();await panel.submitFirstGoal();
 expect(writes()).toHaveLength(2);expect(panel.data.firstSavePending).toBe(false);expect(panel.data.draft?.answers.originalExpectation).toBe(r7Wish);
 expect(panel.data.draft.answers.adoption).toBe('DRAFT');expect(panel.data.baseline.content).toBe('');
 options.r9MutationRefusal=null;panel.openDraft();await panel.lookupRecordedBaseline();panel.adoptRecordedBaseline();panel.considerDraft();await panel.submitFirstGoal();
 expect(writes()).toHaveLength(3);expect(writes()[2].key).not.toBe(writes()[1].key);expect(writes()[2].body.clarification.originalExpectation).toBe(r7Wish);
});

for(const carrier of ['broken-502','broken-201','valid-500','timeout'])
it('R9 first actual dispatched malformed response remains original immutable SAVE '+carrier,async()=>{
 const options={r9BrokenResponse:carrier},{panel,writes}=await mountGoal(options);fillGoal(panel);await panel.submitBaseline();
 await panel.submitFirstGoal();expect(writes()).toHaveLength(2);const cmd=structuredClone(writes()[1]);expect(panel.data.firstSavePending).toBe(true);
 options.preflightFailure={endpoint:'/goals/current',kind:'500'};await panel.submitFirstGoal();expect(writes()).toHaveLength(2);expect(panel.data.firstSavePending).toBe(true);
 await panel.submitFirstGoal();expect(writes()).toHaveLength(3);expect(writes()[2]).toEqual(cmd);expect(panel.data.firstSavePending).toBe(false);
});
it('R9 first explicit refusal with temporary readback cannot restore private data until exact same current source',async()=>{
 const options={r9MutationRefusal:'CASE_PHASE_CONFLICT',r9RefusalReadbackFailure:true},{panel,writes}=await mountGoal(options);fillGoal(panel);await panel.submitBaseline();await useActualObservation(panel);panel.openDraft();panel.realityInput({currentTarget:{dataset:{field:'originalExpectation'}},detail:{value:r7Wish}});panel.considerDraft();
 await panel.submitFirstGoal();expect(writes()).toHaveLength(2);expect(panel.data.firstSavePending).toBe(false);expect(panel.data.draft).toBeNull();expect(panel.data.notice).toContain('明确拒绝');
 await panel.loadGoal();expect(panel.data.draft.stage).toBe('deferred');expect(panel.data.draft.answers.originalExpectation).toBe(r7Wish);expect(panel.data.baseline.content).toBe('');
});

for(const source of ['warm','recovered'])for(const fault of ['broken-200','broken-no-store','timeout','denied','unavailable','conflict'])
it('R9b first prior actual SAVE source check '+source+' '+fault,async()=>{
 const {panel,writes,options}=await prepareR7(source,{r9BrokenResponse:'broken-201'});
 await panel.submitFirstGoal();const old=writes().length,cmd=structuredClone(writes().at(-1));expect(panel.data.firstSavePending).toBe(true);
 options.r9auditReceipt=fault;await panel.submitFirstGoal();
 expect(writes()).toHaveLength(old);
 const unclear=['broken-200','broken-no-store','timeout'].includes(fault);
 expect(panel.data.firstSavePending).toBe(unclear);
 if(unclear){expect(panel.data.baseline.content).toBe('');expect(panel.data.notice).toContain('没有再次发送');}
 options.r9auditReceipt=null;await panel.submitFirstGoal();
 expect(writes()).toHaveLength(old+(unclear?1:0));
 if(unclear){expect(writes().at(-1)).toEqual(cmd);expect(panel.data.view.goal.version).toBe(1);}
});
for(const source of ['warm','recovered'])it('R9b no former first SAVE and malformed source remains local authored draft '+source,async()=>{
 const {panel,writes,options}=await prepareR7(source);const old=writes().length;
 options.r9auditReceipt='broken-200';await panel.submitFirstGoal();
 expect(writes()).toHaveLength(old);assertR7TemporarilyHidden(panel);
 await panel.loadGoal();expect(panel.data.draft).toBeNull();expect(writes()).toHaveLength(old);
 options.r9auditReceipt=null;await panel.loadGoal();assertR7Recovered(panel);
 panel.openDraft();await panel.lookupRecordedBaseline();panel.adoptRecordedBaseline();panel.considerDraft();await panel.submitFirstGoal();
 expect(writes()).toHaveLength(old+1);expect(writes().at(-1).body.clarification.originalExpectation).toBe(r7Wish);
});
it('R9b hides actual quoted source while the immutable submitted command survives a malformed receipt read',async()=>{
 const options={r9BrokenResponse:'broken-201'},{panel,writes}=await mountGoal(options);fillGoal(panel);await panel.submitBaseline();await useActualObservation(panel);
 panel.openDraft();const raw=panel.data.draft.sourceUI.content,part='睡前关屏以后',start=Array.from(raw.slice(0,raw.indexOf(part))).length;
 panel.sourceRole({currentTarget:{dataset:{role:'reviewPoint'}}});panel.sourcePoint({currentTarget:{dataset:{position:start}}});panel.sourcePoint({currentTarget:{dataset:{position:start+[...part].length-1}}});
 panel.considerDraft();await panel.submitFirstGoal();const cmd=structuredClone(writes()[1]);expect(cmd.body.reviewPoint).toBe(part);
 options.r9auditReceipt='broken-200';await panel.submitFirstGoal();expect(panel.data.firstSavePending).toBe(true);
 expect(panel.data.baseline.content).toBe('');expect(panel.data.draft.sourceUI).toBeNull();expect(panel.data.draft.fields[5].value).not.toBe(part);
 options.r9auditReceipt=null;await panel.submitFirstGoal();expect(writes()[2]).toEqual(cmd);expect(panel.data.view.goal.version).toBe(1);
});

// Owner M1-R2: directly pick the existing authorized wording from a blank
// first draft. Selection and receipt verification are not formal adoption.
const m1ColdWish='我希望减少睡前争执，并在原定时间入睡';
const m1ColdSource=count=>`这周睡前争执${count}。${m1ColdWish}。我会先和孩子商量。下周日晚上共同回顾。`;
const m1Target=p=>p.data.draft.fields.find(f=>f.key==='targetDescription').value;
function m1Pick(p,role,part) {
 const raw=p.data.draft.sourceUI.content;
 const start=[...raw.slice(0,raw.indexOf(part))].length;
 p.sourceRole({currentTarget:{dataset:{role}}});
 for(const position of [start,start+[...part].length-1])p.sourcePoint({currentTarget:{dataset:{position}}});
}
async function m1ColdPanel(count='三次'){
 const options={priorBaseline:priorReceipt(m1ColdSource(count))};
 const m=await mountGoal(options),p=m.panel;p.openDraft();await p.lookupRecordedBaseline();p.adoptRecordedBaseline();
 return {...m,options};
}
it.each(['3次','三次'])('M1-R2 an untouched recovered first draft can directly select its exact wish and complete simple count %s without retyping',async count=>{
 const {panel:p,writes,calls}=await m1ColdPanel(count);
 expect(m1Target(p)).toBe('');expect(p.data.draft.stage).toBe('editing');
 const reads=calls.filter(c=>c.path===receiptPath).length;
 await p.reviewFirstRealitySource();expect(calls.filter(c=>c.path===receiptPath)).toHaveLength(reads+1);
 expect(p.data.draft.sourceUI.content).toBe(m1ColdSource(count));expect(m1Target(p)).toBe('');
 m1Pick(p,'desiredChange',m1ColdWish);
 expect(m1Target(p)).toBe(m1ColdWish);expect(p.data.draft.answers.observableChange).toBe(m1ColdWish);
 expect(p.data.draft.answers.adoption).toBe('DRAFT');
 for(const [field,value] of Object.entries({kind:'EVENT_COUNT',countUnit:'TIMES'}))p.realityInput({currentTarget:{dataset:{field}},detail:{value}});
 for(const [role,part] of Object.entries({reportClause:'这周睡前争执'+count,windowSpan:'这周',contextSpan:'睡前',eventSpan:'争执',valueSpan:count}))m1Pick(p,role,part);
 expect(p.data.draft.answers.realityChange.baseline.value).toBe(3);expect(p.data.draft.actualValueText).toBe('3');
 expect(writes()).toEqual([]);expect(p.data.view.canConfirm).toBe(false);
 p.deferDraft();p.openDraft();expect(m1Target(p)).toBe('');expect(p.data.draft.actualValueText).toBe('');
 expect(p.data.draft.answers.realityChange?.baseline?.value).toBeUndefined();expect(writes()).toEqual([]);
});
it('M1-R2 source selection never overwrites an independently authored target; cancel preserves authored fields',async()=>{
 const {panel:p,writes}=await m1ColdPanel();
 const index=p.data.draft.fields.findIndex(f=>f.key==='targetDescription');
 p.updateDraft({currentTarget:{dataset:{index}},detail:{value:'我已经另外手写了自己的目标'}});
 await p.reviewFirstRealitySource();m1Pick(p,'desiredChange',m1ColdWish);
 expect(m1Target(p)).toBe('我已经另外手写了自己的目标');
 p.dismissRecoveredBaseline();expect(m1Target(p)).toBe('我已经另外手写了自己的目标');
 expect(p.data.draft.sourceUI).toBeNull();expect(writes()).toEqual([]);
});
it.each(['约三次','3.5次','三次左右'])('M1-R2 a selected ambiguous count is never copied as an exact value: %s',async count=>{
 const {panel:p,writes}=await m1ColdPanel(count);await p.reviewFirstRealitySource();
 for(const [field,value] of Object.entries({kind:'EVENT_COUNT',countUnit:'TIMES'}))p.realityInput({currentTarget:{dataset:{field}},detail:{value}});
 m1Pick(p,'reportClause','这周睡前争执'+count);m1Pick(p,'valueSpan',count.includes('三次')?'三次':'3.5次');
 expect(p.data.draft.answers.realityChange.baseline.value).toBeUndefined();expect(writes()).toEqual([]);
});
it('M1-R2 the blank draft read obeys real-session denial and cannot reveal a cancelled late source',async()=>{
 const {panel:p,options,writes}=await m1ColdPanel();let release;
 options.holdReceipt=deliver=>{release=deliver;};const pending=p.reviewFirstRealitySource();
 await vi.waitFor(()=>expect(release).toBeTypeOf('function'));p.dismissRecoveredBaseline();
 release();await pending;expect(p.data.draft.sourceUI).toBeNull();expect(p.data.baseline.content).toBe('');expect(writes()).toEqual([]);
 delete options.holdReceipt;await p.lookupRecordedBaseline();p.adoptRecordedBaseline();
 options.receiptReply=()=>[403,{code:'FORBIDDEN',message:'withdrawn'},noStore];await p.reviewFirstRealitySource();
 expect(p.data.view.kind).toBe('unavailable');expect(p.data.draft).toBeNull();expect(writes()).toEqual([]);
});

// Independent M1-R2 audit regressions; preserve the original negative probes.
it('freshA1 cancellation retires unedited auto-copied target but keeps independently edited observableChange',async()=>{
 const {panel:p,writes}=await m1ColdPanel();await p.reviewFirstRealitySource();m1Pick(p,'desiredChange',m1ColdWish);
 const newText='我想先把手机留在客厅。';
 p.clarifyGoal({currentTarget:{dataset:{field:'observableChange'}},detail:{value:newText}});
 expect(p.data.draft.answers.observableChange).toBe(newText);
 expect(m1Target(p)).toBe(m1ColdWish);
 p.dismissRecoveredBaseline();
 console.log('fresh audit cancellation:',JSON.stringify({target:m1Target(p),change:p.data.draft.answers.observableChange,source:p.data.draft.sourceUI,writes:writes().length}));
 expect(p.data.draft.answers.observableChange).toBe(newText);
 expect(m1Target(p)).toBe('');
});
it('freshA1 changing the selected explicit count in the same source updates the auto-sourced baseline',async()=>{
 const {panel:p,writes}=await mountGoal({priorBaseline:priorReceipt('上周睡前争执三次。这周睡前争执五次。')});
 p.openDraft();await p.lookupRecordedBaseline();p.adoptRecordedBaseline();await p.reviewFirstRealitySource();
 for(const [field,value] of Object.entries({kind:'EVENT_COUNT',countUnit:'TIMES'}))p.realityInput({currentTarget:{dataset:{field}},detail:{value}});
 for(const [role,part] of [['reportClause','上周睡前争执三次'],['valueSpan','三次'],['reportClause','这周睡前争执五次'],['valueSpan','五次']]) m1Pick(p,role,part);
 console.log('fresh audit reselect:',JSON.stringify({quote:p.data.draft.sourceUI.selected,number:p.data.draft.answers.realityChange.baseline.value,shown:p.data.draft.actualValueText,writes:writes().length}));
 expect(p.data.draft.sourceUI.selected).toBe('五次');expect(p.data.draft.answers.realityChange.baseline.value).toBe(5);
});

const R2twoReports='上周睡前争执三次。这周睡前争执五次。'+m1ColdWish+'。';
const R2firstClause='上周睡前争执三次',R2nextClause='这周睡前争执五次';
const R2ownChange='我想睡前先听完孩子的话。',R2ownTarget='我另写一个目标。';
const R2setTarget=(p,value)=>p.updateDraft({currentTarget:{dataset:{index:p.data.draft.fields.findIndex(f=>f.key==='targetDescription')}},detail:{value}});
const R2setChange=(p,value)=>p.clarifyGoal({currentTarget:{dataset:{field:'observableChange'}},detail:{value}});
const R2number=(p,value)=>p.realityInput({currentTarget:{dataset:{field:'value'}},detail:{value}});
const R2b=p=>p.data.draft.answers.realityChange?.baseline;
async function R2openSource(raw=R2twoReports, beforeRead){
 const options={priorBaseline:priorReceipt(raw)},{panel:p,writes}=await mountGoal(options);
 p.openDraft();if(beforeRead)beforeRead(p);
 await p.lookupRecordedBaseline();p.adoptRecordedBaseline();await p.reviewFirstRealitySource();
 return {p,writes,options};
}
function R2countKind(p){for(const [field,value] of Object.entries({kind:'EVENT_COUNT',countUnit:'TIMES'}))p.realityInput({currentTarget:{dataset:{field}},detail:{value}});}
function R2oldObservation(p){R2countKind(p);for(const [role,part] of [['reportClause',R2firstClause],['windowSpan','上周'],['valueSpan','三次']])m1Pick(p,role,part);}
it.each(['cancel','defer','dismiss-late-read'])('M1-R2 source title is retired independently from an edited wish (%s)',async mode=>{
 const {p,writes,options}=await R2openSource();m1Pick(p,'desiredChange',m1ColdWish);
 R2setChange(p,R2ownChange);expect(m1Target(p)).toBe(m1ColdWish);
 if(mode==='cancel')p.dismissRecoveredBaseline();
 if(mode==='defer'){p.deferDraft();p.openDraft();}
 if(mode==='dismiss-late-read'){let release;options.holdReceipt=deliver=>{release=deliver;};const pending=p.reviewFirstRealitySource();await vi.waitFor(()=>expect(release).toBeTypeOf('function'));p.dismissRecoveredBaseline();release();await pending;}
 expect(m1Target(p)).toBe('');expect(p.data.draft.answers.observableChange).toBe(R2ownChange);
 expect(p.data.draft.sourceUI).toBeNull();expect(writes()).toEqual([]);
});
it('M1-R2 source title independently edited is retained when only the quoted wish retires',async()=>{
 const {p,writes}=await R2openSource();m1Pick(p,'desiredChange',m1ColdWish);
 R2setTarget(p,R2ownTarget);p.dismissRecoveredBaseline();
 expect(m1Target(p)).toBe(R2ownTarget);expect(p.data.draft.answers.observableChange).toBe('');expect(writes()).toEqual([]);
});
it('M1-R2 reselecting source after a personal wish edit retires only the current source copies',async()=>{
 const second='另外我希望在晚上先和孩子一起读书。';
 const {p,writes}=await R2openSource(R2twoReports+second);
 m1Pick(p,'desiredChange',m1ColdWish);R2setChange(p,R2ownChange);m1Pick(p,'desiredChange',second);
 expect(m1Target(p)).toBe(second);expect(p.data.draft.answers.observableChange).toBe(second);
 p.dismissRecoveredBaseline();expect(m1Target(p)).toBe('');expect(p.data.draft.answers.observableChange).toBe(R2ownChange);
 expect(writes()).toEqual([]);
});
it('M1-R2 reselecting a second source wish does not overwrite the independently typed target, even if originally equal',async()=>{
 const second='我还希望周末共同散步。';
 const {p,writes}=await R2openSource(R2twoReports+second);
 m1Pick(p,'desiredChange',m1ColdWish);R2setTarget(p,R2ownTarget);R2setTarget(p,m1ColdWish);m1Pick(p,'desiredChange',second);
 expect(m1Target(p)).toBe(m1ColdWish);p.dismissRecoveredBaseline();expect(m1Target(p)).toBe(m1ColdWish);
 expect(p.data.draft.answers.observableChange).toBe('');expect(writes()).toEqual([]);
});
it('M1-R2 changing the selected observation invalidates old source spans and automatic count until the new value is selected',async()=>{
 const {p,writes}=await R2openSource();R2oldObservation(p);expect(R2b(p).value).toBe(3);
 m1Pick(p,'reportClause',R2nextClause);
 expect(R2b(p).value).toBeUndefined();expect(R2b(p).valueSpan).toBeUndefined();expect(R2b(p).windowSpan).toBeUndefined();
 expect(R2b(p).reportWindow).toBeUndefined();expect(p.data.draft.actualValueText).toBe('');expect(p.data.draft.answers.adoption).toBe('DRAFT');
 m1Pick(p,'windowSpan','这周');m1Pick(p,'valueSpan','五次');expect(R2b(p).value).toBe(5);expect(p.data.draft.actualValueText).toBe('5');
 m1Pick(p,'reportClause',R2firstClause);m1Pick(p,'valueSpan','三次');expect(R2b(p).value).toBe(3);
 expect(writes()).toEqual([]);p.dismissRecoveredBaseline();expect(p.data.draft.actualValueText).toBe('');expect(R2b(p)?.value).toBeUndefined();
});
it.each(['约五次','15次','五次左右'])('M1-R2 incomplete/ambiguous reselect does not keep a previous auto-count (%s)',async fragment=>{
 const next='这周睡前争执'+fragment;
 const {p,writes}=await R2openSource(R2firstClause+'。'+next+'。');
 R2oldObservation(p);m1Pick(p,'reportClause',next);m1Pick(p,'valueSpan',fragment==='15次'?'5次':'五次');
 expect(R2b(p).value).toBeUndefined();expect(p.data.draft.actualValueText).toBe('');expect(p.data.draft.answers.adoption).toBe('DRAFT');
 expect(writes()).toEqual([]);
});
it('M1-R2 invalid second value selection on the same report retires the prior automatic count',async()=>{
 const {p,writes}=await R2openSource('上周睡前争执13次。');R2countKind(p);
 m1Pick(p,'reportClause','上周睡前争执13次');m1Pick(p,'valueSpan','13次');expect(R2b(p).value).toBe(13);
 m1Pick(p,'valueSpan','3次');expect(R2b(p).value).toBeUndefined();expect(R2b(p).valueSpan).toBeUndefined();expect(p.data.draft.actualValueText).toBe('');
 expect(writes()).toEqual([]);
});
it.each([['0',0],['',undefined],['9.',undefined],['03',3]])('M1-R2 an independently edited actual value %s survives conflicting reselect and cancellation',async(text,value)=>{
 const {p,writes}=await R2openSource();R2oldObservation(p);R2number(p,text);
 expect(p.data.draft.actualValueText).toBe(text);expect(R2b(p).value).toBe(value);
 m1Pick(p,'reportClause',R2nextClause);m1Pick(p,'valueSpan','五次');
 expect(p.data.draft.actualValueText).toBe(text);expect(R2b(p).value).toBe(value);expect(R2b(p).valueSpan).toBeUndefined();
 expect(p.data.draft.answers.adoption).toBe('DRAFT');expect(writes()).toEqual([]);
 p.dismissRecoveredBaseline();expect(p.data.draft.actualValueText).toBe(text);expect(R2b(p)?.value).toBe(value);
});
it('M1-R2 a deliberate manual clear before first source access is not filled by a selected count',async()=>{
 const {p,writes}=await R2openSource(R2twoReports,p=>{R2countKind(p);R2number(p,'');});
 m1Pick(p,'reportClause',R2nextClause);m1Pick(p,'valueSpan','五次');
 expect(p.data.draft.actualValueText).toBe('');expect(R2b(p).value).toBeUndefined();expect(R2b(p).valueSpan).toBeUndefined();
 expect(writes()).toEqual([]);
});
it('M1-R2 corrected manual numeric input may be linked by a new matching explicit source choice only',async()=>{
 const {p,writes}=await R2openSource();R2oldObservation(p);R2number(p,'0');
 m1Pick(p,'reportClause',R2nextClause);m1Pick(p,'valueSpan','五次');expect(R2b(p).valueSpan).toBeUndefined();
 R2number(p,'5');expect(R2b(p).valueSpan).toBeUndefined();m1Pick(p,'valueSpan','五次');
 expect(R2b(p).value).toBe(5);expect(R2b(p).valueSpan).toBeDefined();expect(p.data.draft.answers.adoption).toBe('DRAFT');expect(writes()).toEqual([]);
});
