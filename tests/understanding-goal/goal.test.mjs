import { afterEach, describe, expect, it, vi } from 'vitest';
import { caseId, date, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { confirmDisplayedGoal, readUnderstandingGoal } from '../../apps/miniprogram/pages/understanding-goal/goal';

const formulationId = 'f0000000-0000-4000-8000-000000000005';
const goalId = 'f0000000-0000-4000-8000-000000000006';
const caseVersion = overview.version;
const locator = { caseId, version: caseVersion };
const context = testReadContext;
const basis = { caseVersion, goalId, goalVersion: 2 };
const key = '9'.repeat(32);
const binding = { state: 'AVAILABLE', formulationId, formulationVersion: 3 };
const currentCase = { ...overview, status: 'OPEN', phase: 'GOALS' };
const goal = {
  caseId, caseVersion,
  currentFormulation: { ...binding, status: 'CONFIRMED', reviewState: 'CURRENT' },
  goal: {
    state: 'PRESENT', goalId, goalVersion: 2, lifecycleStatus: 'ACTIVE',
    confirmationState: 'UNCONFIRMED', reviewState: 'CURRENT', boundFormulation: binding,
    confirmation: { state: 'UNAVAILABLE' },
    content: { state: 'AVAILABLE', value: {
      clarification: {statementVersion:'PERSONAL_GOAL_V3',adoption:'ADOPTED',realityChange:{definition:{who:'SELF_AND_TARGET',context:'睡前',event:'争执',recognizer:'双方打断对方'},measurement:{kind:'EVENT_COUNT',countUnit:'TIMES',episodeStart:'开始打断',episodeEnd:'恢复交流'},baseline:{ref:{type:'DIALOGUE_MESSAGE',id:formulationId},recordedAt:new Date(date).toISOString(),reportWindow:'本周',reportClause:{start:0,end:8},windowSpan:{start:0,end:2},contextSpan:{start:2,end:4},eventSpan:{start:4,end:6},valueSpan:{start:6,end:8},value:3},comparison:{direction:'DECREASE'},provenance:{context:{kind:'PRIOR_OWN_SOURCE',span:{start:2,end:4}},event:{kind:'PRIOR_OWN_SOURCE',span:{start:4,end:6}},reportWindow:{kind:'PRIOR_OWN_SOURCE',span:{start:0,end:2}},recognizer:{kind:'THIS_SAVE'},parentAction:{kind:'THIS_SAVE'},observationMethod:{kind:'THIS_SAVE'}}},intent:'OBSERVABLE_CHANGE',reduction:'NO',observableChange:'合成目标',protections:{sleep:{kind:'NOT_APPLICABLE',reason:'只调整早饭的谈话'},necessaryLearningOrContact:{kind:'PROVIDED',index:0,condition:'保留必要联系时间',caregiverAction:'本人保持可用',observation:'记录必要联系是否仍可用'},familyConflict:{kind:'NOT_APPLICABLE',reason:'家长只记录自己的行动，不要求配合'}}}, targetDescription: '合成目标', observationMethod: '每日记录一次', observationWindow: '一周',
      reviewPoint: '下周末一起回顾', protectiveConditions: ['保留必要联系时间'],
      parentActions: ['家长与孩子一起回顾'],
      baselineRefs: { state: 'AVAILABLE', value: [{ type: 'DIALOGUE_MESSAGE', id: formulationId }] },
      dependencyRefs: { state: 'AVAILABLE', value: [{ type: 'EVIDENCE', evidence: { type: 'DIALOGUE_MESSAGE', id: formulationId } }] },
      participantResponsibilities: { state: 'AVAILABLE', value: [] },
    } },
  },
  save: { decision: 'BLOCKED' }, confirm: { decision: 'ALLOWED', basis },
};

function replay(initial = goal, options = {}) {
  const base = '/api/v1/cases/' + caseId;
  let state = initial;
  const requests = [];
  const goalTransport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(request) {
      requests.push(request);
      const [statusCode, reply] = new URL(request.url).pathname.endsWith('/current')
        ? [200, state] : options.write?.() ?? [200, {
          operation: 'CONFIRM', goalId, goalVersion: 2, caseVersion: caseVersion + 1,
          confirmationState: 'CONFIRMED', phase: 'PLANNING', confirmedBy: person, confirmedAt: date,
        }];
      if (request.method === 'POST' && statusCode === 200) state = {
        ...state, caseVersion: caseVersion + 1, confirm: { decision: 'BLOCKED' },
        goal: { ...state.goal, confirmationState: 'CONFIRMED' },
      };
      queueMicrotask(() => request.success({ statusCode, data: JSON.stringify(reply), header: { 'content-type': 'application/json', ...(request.method==='GET' && new URL(request.url).pathname.endsWith('/goals/current') && statusCode===200 ? {'Cache-Control':'no-store'} : {}) } }));
      return { abort() {} };
    },
  } });
  const identityCalls = [];
  const transport = {
    request(path, method, request) {
      if (path.endsWith('/goals') || path.endsWith('/goals/current')) return goalTransport.request(path, method, request);
      const record = { ...currentCase, ...options.record, version: state.caseVersion };
      const fixture = scenario({
        '/api/v1/cases': [200, { items: [record] }],
        [base]: [200, record],
        ...options.identity,
      });
      const pending = fixture.transport.request(path, method, request);
      identityCalls.push(...fixture.calls);
      return pending;
    },
  };
  return { transport, requests, identityCalls };
}

describe('authorized current goal confirmation', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([undefined,{intent:'OBSERVABLE_CHANGE',reduction:'UNSURE'},{intent:'OBEDIENCE_ONLY',reduction:'NO'},{intent:'DURATION_ONLY',reduction:'YES'}])('never offers confirmation on an old permissive reply missing the real current clarification',async clarification=>{
    const stale=structuredClone(goal);stale.goal.content.value.clarification=clarification;
    const {transport,requests}=replay(stale);
    const {view,confirmation}=await readUnderstandingGoal(transport,context,locator,createRequestOwner().signal);
    expect(view.canConfirm).toBe(false);expect(confirmation).toBeUndefined();expect(requests.every(r=>r.method==='GET')).toBe(true);
  });
  it('reads only displayable fields and re-reads the same version after explicit confirmation', async () => {
    const { transport, requests } = replay();
    const { signal } = createRequestOwner();
    const snapshot = await readUnderstandingGoal(transport, context, locator, signal);
    expect(snapshot.view).toMatchObject({
      kind: 'available', formulation: { version: 3, status: '已确认' },
      goal: { version: 2, status: '待确认' }, canConfirm: true,
    });
    expect(JSON.stringify(snapshot.view)).not.toContain(formulationId);
    expect(JSON.stringify(snapshot.view)).not.toContain(goalId);

    const result = await confirmDisplayedGoal(transport, context, locator, snapshot.confirmation, key, signal);
    expect(result).toMatchObject({ view: { goal: { version: 2, status: '已确认' }, canConfirm: false },
      notice: '当前读取到这版目标已确认。' });
    expect(requests.map(request => request.method)).toEqual(['GET', 'GET', 'POST', 'GET']);
    expect(requests[2].header).toMatchObject({ 'If-Match': '"case-v2"', 'Idempotency-Key': key });
    expect(JSON.parse(requests[2].data)).toEqual({ operation: 'CONFIRM', goalId, goalVersion: 2 });
  });

  it.each([
    [{ personId: formulationId }, {}],
    [{ familyId: formulationId }, {}],
    [{}, { record: { status: 'SAFETY_HOLD' } }],
    [{}, { record: { id: formulationId } }],
  ])('rejects a changed viewer or unsafe/wrong current case before goal reads', async (override, options) => {
    const { transport, requests } = replay(goal, options);
    const localContext = { ...context, ...override };
    const signal = createRequestOwner().signal;
    expect((await readUnderstandingGoal(transport, localContext, locator, signal)).view).toEqual({ kind: 'unavailable' });
    expect(requests).toHaveLength(0);
  });

  it('honors a read-only grant and suppresses confirmation for masked content or stale bindings', async () => {
    const { transport } = replay();
    const signal = createRequestOwner().signal;
    const readOnly = await readUnderstandingGoal(transport, { ...context, readOnly: true }, locator, signal);
    expect(readOnly.view).toMatchObject({ kind: 'available', canConfirm: false });
    expect((await confirmDisplayedGoal(transport, { ...context, readOnly: true }, locator, basis, key, signal)).view)
      .toMatchObject({ kind: 'unavailable' });
    for (const record of [{ phase: 'PLANNING' }, { status: 'CLOSED' }]) {
      const exact = replay(goal, { record });
      expect((await readUnderstandingGoal(exact.transport, context, locator, signal)).view)
        .toMatchObject({ kind: 'available', canConfirm: false });
    }
    for (const goalOverride of [
      { content: { state: 'MASKED' } },
      { boundFormulation: { ...binding, formulationVersion: 2 } },
      { reviewState: 'NEEDS_REVIEW' },
      { content: { state: 'AVAILABLE', value: { ...goal.goal.content.value,
        participantResponsibilities: { state: 'AVAILABLE', value: [{ personId: formulationId, responsibility: '不可透传', evidenceRefs: [{ type: 'DIALOGUE_MESSAGE', id: formulationId }] }] },
      } } },
    ]) {
      const { transport } = replay({ ...goal, goal: { ...goal.goal, ...goalOverride } });
      const snapshot = await readUnderstandingGoal(transport, context, locator, signal);
      expect(snapshot.view).toMatchObject({ kind: 'available', canConfirm: false });
      expect(JSON.stringify(snapshot.view)).not.toContain('不可透传');
    }
  });

  it('requires a fresh choice for a competing goal version without sending a write', async () => {
    const changedBasis = { ...basis, goalVersion: 3 };
    const { transport, requests } = replay({
      ...goal, confirm: { decision: 'ALLOWED', basis: changedBasis }, goal: { ...goal.goal, goalVersion: 3 },
    });
    const result = await confirmDisplayedGoal(transport, context, locator, basis, key, createRequestOwner().signal);
    expect(result).toMatchObject({ view: { goal: { version: 3, status: '待确认' } }, notice: '目标或可操作状态已变化，请重新查看。' });
    expect(requests.map(request => request.method)).toEqual(['GET']);
  });

  it('shows the authoritative read after a server conflict without asserting a confirmation', async () => {
    const { transport, requests } = replay(goal, {
      write: () => [409, { code: 'STALE_CASE_VERSION', message: 'fixture' }],
    });
    const result = await confirmDisplayedGoal(transport, context, locator, basis, key, createRequestOwner().signal);
    expect(result).toMatchObject({ view: { goal: { status: '待确认' } }, notice: '目标或问题状态已变化，请重新查看。' });
    expect(requests.map(request => request.method)).toEqual(['GET', 'POST', 'GET']);
  });

  it('uses a separate explicit confirmation tap, and clears views and pending work on leave', async () => {
    let registration;
    vi.stubGlobal('Component', options => { registration = options; });
    vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
    await import('../../apps/miniprogram/pages/understanding-goal/index');
    const { transport, requests } = replay();
    const panel = {
      ...registration.methods, data: { ...registration.data },
      setData(update) { this.data = { ...this.data, ...update }; },
    };
    panel.configure(transport, context, locator);
    await panel.loadGoal();
    await panel.submitConfirmation();
    panel.reviewConfirmation();
    panel.deferConfirmation();
    await panel.submitConfirmation();
    panel.reviewConfirmation();
    registration.pageLifetimes.hide.call(panel);
    expect(panel.data).toEqual({ revisionRetry:false,view: { kind: 'hidden' }, reviewing: false, notice: '', draft: null,
      baseline: { content: '', status: 'editing' }, firstSavePending: false, working: false });
    await panel.submitConfirmation();
    expect(requests.map(request => request.method)).toEqual(['GET']);

    panel.configure(transport, context, locator);
    await panel.loadGoal();
    panel.reviewConfirmation();
    await Promise.all([panel.submitConfirmation(), panel.submitConfirmation()]);
    expect(panel.data.view.goal.status).toBe('已确认');
    expect(requests.filter(request => request.method === 'POST')).toHaveLength(1);
  });
});

it('offers a retry when the current-case service fails while preserving an authorization denial', async () => {
  for (const [status, code, kind] of [[500, 'INTERNAL_ERROR', 'failed'], [403, 'CASE_ACCESS_DENIED', 'unavailable']]) {
    const error = replay(goal, { identity: { '/api/v1/cases': [status, { code, message: 'isolated' }] } });
    expect((await readUnderstandingGoal(error.transport, context, locator, createRequestOwner().signal)).view).toEqual({ kind });
    expect(error.requests).toHaveLength(0);
  }
});

it('uses the exact server decision instead of guessing Digital Use from family goal text',async()=>{
  for(const decision of ['ALLOWED','BLOCKED']){
    const row=structuredClone(goal);
    row.goal.content.value.clarification={statementVersion:'PERSONAL_GOAL_V3',adoption:'ADOPTED',realityChange:{definition:{who:'SELF_AND_TARGET',context:'睡前',event:'争执',recognizer:'双方打断对方'},measurement:{kind:'EVENT_COUNT',countUnit:'TIMES',episodeStart:'开始打断',episodeEnd:'恢复交流'},baseline:{ref:{type:'DIALOGUE_MESSAGE',id:formulationId},recordedAt:new Date(date).toISOString(),reportWindow:'本周',reportClause:{start:0,end:8},windowSpan:{start:0,end:2},contextSpan:{start:2,end:4},eventSpan:{start:4,end:6},valueSpan:{start:6,end:8},value:3},comparison:{direction:'DECREASE'},provenance:{context:{kind:'PRIOR_OWN_SOURCE',span:{start:2,end:4}},event:{kind:'PRIOR_OWN_SOURCE',span:{start:4,end:6}},reportWindow:{kind:'PRIOR_OWN_SOURCE',span:{start:0,end:2}},recognizer:{kind:'THIS_SAVE'},parentAction:{kind:'THIS_SAVE'},observationMethod:{kind:'THIS_SAVE'}}},intent:'OBSERVABLE_CHANGE',reduction:'NO',observableChange:row.goal.content.value.targetDescription};
    if(decision==='BLOCKED')row.confirm={decision};
    const {transport}=replay(row);
    const res=await readUnderstandingGoal(transport,context,locator,createRequestOwner().signal);
    expect(res.view.canConfirm).toBe(decision==='ALLOWED');
  }
});

it('T112 mounts the visible recheck pane before reading, with no stale callback, raw text, or implicit confirmation',async()=>{
 let registration,rendered;const calls=[];
 vi.stubGlobal('Component',x=>{registration=x;});vi.resetModules();await import('../../apps/miniprogram/pages/understanding-goal/index');
 const component={load(){},clear(){},loadRecheck(...args){calls.push(args);}};
 const host={...registration.methods,data:{...registration.data},selectComponent(){return component;},setData(patch,done){this.data={...this.data,...patch};if(done)rendered=done;}};
 const {transport}=replay();host.configure(transport,context,locator);
 const a=host.loadRecheckUnderstanding();expect(calls).toEqual([]);expect(host.data.view.kind).toBe('formulation-only');host.leaveGoalChapter();rendered();await a;expect(calls).toEqual([]);
 const b=host.loadRecheckUnderstanding();expect(calls).toEqual([]);rendered();await b;expect(calls).toEqual([[transport,context,locator]]);
 host.clear();vi.unstubAllGlobals();vi.resetModules();
});
