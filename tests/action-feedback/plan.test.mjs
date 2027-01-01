import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { account, caseId, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { bindCaregiverPlanReceipt, clearCaregiverPlanReceipt } from '../../apps/miniprogram/pages/action-feedback/draft-receipt';
import { readPlanning, writeDraft, readDraft, readKnownPredecessor, submitPlanDecision } from '../../apps/miniprogram/pages/action-feedback/planning';

const planningCase = { ...overview, phase: 'PLANNING', status: 'OPEN' };
const base = '/api/v1/cases/' + caseId;
const locator = { caseId, version: planningCase.version };
const context = testReadContext;
const goal = { id: 'f0000000-0000-4000-8000-000000000005', version: 2 };
const formulation = { formulationId: 'f0000000-0000-4000-8000-000000000006', formulationVersion: 1 };
const release = { definitionId: 'f0000000-0000-4000-8000-000000000007', definitionVersion: 1, contentHash: 'a'.repeat(64) };
const option = { ...release, interventionCode: 'ISOLATED', rationale: '隔离验证用目录条目' };
const selection = { caseId, caseVersion: locator.version, goal, release, interventionInstanceId: 'f0000000-0000-4000-8000-000000000008', rationale: option.rationale, reviewState: 'NEEDS_REVIEW' };
const planId = 'f0000000-0000-4000-8000-000000000009';
const planPath = '/api/v1/plans/' + planId;
const plan = {
  caseId, caseVersion: locator.version, id: planId, version: 1, contentHash: 'b'.repeat(64), predecessorPlanVersionId: null,
  planFormat: 'ACTION_PLAN', status: 'DRAFT', reviewState: 'NEEDS_REVIEW', ownerPersonId: person, intervention: selection,
  goal: { goal, formulation: { id: formulation.formulationId, version: formulation.formulationVersion }, baselineRefs: [],
    targetDescription: '隔离目标', observationMethod: '隔离观察', observationWindow: '隔离窗口', protectiveConditions: ['隔离保护条件'],
    reviewPoint: '隔离回顾点', reviewState: 'NEEDS_REVIEW' },
  rationale: option.rationale, reviewAt: date, tasks: [{ ownerPersonId: person, action: '隔离行动', triggerOrCadence: '隔离时机',
    observationMethod: '隔离观察', supportOrBarrierPlan: '隔离预案', requiredCollaboratorPersonIds: [] }],
  followup: null, reviewConditions: [], adjustConditions: [], pauseConditions: [], safetyConditions: [], confirmation: null,
};
const absent = { state: 'MASKED' };
const goalRead = {
  caseId, caseVersion: locator.version, currentFormulation: { state: 'AVAILABLE', ...formulation, status: 'CONFIRMED', reviewState: 'CURRENT' },
  goal: { state: 'PRESENT', goalId: goal.id, goalVersion: goal.version, lifecycleStatus: 'ACTIVE', confirmationState: 'CONFIRMED',
    reviewState: 'CURRENT', boundFormulation: { state: 'AVAILABLE', ...formulation },
    content: { state: 'AVAILABLE', value: { ...plan.goal, parentActions: ['隔离家长行动'], baselineRefs: absent,
      dependencyRefs: absent, participantResponsibilities: absent } },
    confirmation: { state: 'UNAVAILABLE' } },
  save: { decision: 'UNKNOWN' }, confirm: { decision: 'UNKNOWN' },
};
const { goal: ignoredGoal, formulation: ignoredFormulation, reviewState: ignoredReviewState, ...goalContent } = goalRead.goal.content.value;
goalRead.goal.content.value = goalContent;

function server(overrides = {}) {
  const calls = [];
  const replies = {
    'GET /api/v1/me': [200, { account: { id: account, createdAt: date, status: 'ACTIVE' }, person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    'GET /api/v1/families/current': [200, { id: family, createdAt: date, isManager: true }],
    'GET /api/v1/cases': [200, { items: [planningCase] }],
    ['GET ' + base]: [200, planningCase],
    ['GET ' + base + '/goals/current']: [200, goalRead, { 'Cache-Control': 'no-store' }],
    ['GET ' + base + '/interventions']: [200, { caseId, caseVersion: locator.version, goal,
      options: [option], availability: 'AVAILABLE', reasonCode: null }],
    ['POST ' + base + '/interventions/ISOLATED/select']: [201, selection],
    ['POST ' + base + '/plans/propose']: [201, plan],
    ['GET ' + base + '/plans/current-draft']: [200, { state:'AVAILABLE',caseId,id:planId,version:plan.version,contentHash:plan.contentHash },
      { ETag:'"case-v'+locator.version+'"', 'Cache-Control':'no-store' }],
    ['GET ' + planPath]: [200, plan],
    ...overrides,
  };
  return { calls, transport: createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const { pathname: path, search: query } = new URL(request.url);
    calls.push({ path, query, method: request.method, header: request.header, body: request.data && JSON.parse(request.data) });
    const route = replies[request.method + ' ' + path];
    const result = typeof route === 'function' ? route() : route;
    queueMicrotask(() => result
      ? request.success({ statusCode: result[0], header: { 'content-type': 'application/json', ...(path===planPath&&query==='?view=CURRENT_DRAFT'?{'Cache-Control':'no-store'}:{}), ...result[2] }, data: JSON.stringify(result[1]) })
      : request.fail({ errMsg: 'isolated network interruption' }));
    return { abort() {} };
  } } }) };
}

it('shows the exact current goal and the empty release catalog with zero writes', async () => {
  const { transport, calls } = server({ ['GET ' + base + '/interventions']: [200, { caseId, caseVersion: locator.version,
    goal, options: [], availability: 'UNAVAILABLE', reasonCode: 'NO_RELEASED_INTERVENTION' }] });
  const result = await readPlanning(transport, context, locator);
  expect(result).toMatchObject({ kind: 'goal', status: 'confirmed', catalog: { kind: 'NO_RELEASED_INTERVENTION' } });
  expect(result).not.toHaveProperty('actions');
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('retries only the incomplete command using its exact original key and then reads the exact returned version', async () => {
  let attempts = 0;
  const { transport, calls } = server({ ['POST ' + base + '/plans/propose']: () => ++attempts === 1 ? null : [201, plan] });
  const options = await readPlanning(transport, context, locator);
  expect(options.catalog.kind).toBe('available');
  const intent = { caseVersion: locator.version, goal, option, selectKey: '1'.repeat(32), proposeKey: '2'.repeat(32),
    execution: { triggerOrCadence: '真实时机', burden: '真实负担', barrierPlan: '真实预案' }, reviewAt: date };
  await expect(writeDraft(transport, { ...testReadContext, readOnly: true }, locator, intent)).resolves.toEqual({ kind: 'unavailable' });
  await expect(writeDraft(transport, context, locator, intent)).resolves.toEqual({ kind: 'uncertain' });
  const created = await writeDraft(transport, context, locator, intent);
  expect(created).toMatchObject({ kind: 'created', receipt: { id: planId, version: 1 } });
  await expect(readDraft(transport, context, locator, created.receipt)).resolves.toMatchObject({ kind: 'draft', version: 1 });
  const posts = calls.filter(call => call.method === 'POST');
  expect(posts).toHaveLength(3);
  expect(posts[0].header['Idempotency-Key']).toBe(intent.selectKey);
  expect(posts[0].body).toEqual({ goal, release });
  expect(posts[1]).toEqual(posts[2]);
  expect(posts[1].header['Idempotency-Key']).toBe(intent.proposeKey);
  expect(calls.at(-1).path).toBe(planPath);
});

it('surfaces a genuine predecessor conflict without reading or claiming a draft', async () => {
  const { transport, calls } = server({ ['POST ' + base + '/plans/propose']: [409, { code: 'PLAN_VERSION_CONFLICT', message: 'Conflict' }] });
  const intent = { caseVersion: locator.version, goal, option, selectKey: '1'.repeat(32), proposeKey: '2'.repeat(32),
    execution: { triggerOrCadence: '真实时机', burden: '真实负担', barrierPlan: '真实预案' }, reviewAt: date };
  await expect(writeDraft(transport, context, locator, intent)).resolves.toEqual({ kind: 'PLAN_VERSION_CONFLICT' });
  expect(calls.every(call => call.path !== planPath)).toBe(true);
});

it('the native form reopens the verified draft after unmount and clears its receipt when access ends', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  try {
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    let readReply = [200, plan];
    const { transport, calls } = server({ ['GET ' + planPath]: () => readReply,
      ['GET ' + base + '/plans/current-draft']: () => [200, readReply[0]===200
        ? {state:'AVAILABLE',caseId,id:planId,version:plan.version,contentHash:plan.contentHash} : {state:'UNAVAILABLE'},
      {ETag:'"case-v'+locator.version+'"','Cache-Control':'no-store'}] });
    const followups = { configure: vi.fn(), clear: vi.fn() };
    const mountPanel = () => ({
      ...registration.methods,
      data: registration.data,
      selectComponent(id) { return id === '#plan-followups' ? followups : undefined; },
      setData(update, afterRender) {
        this.data = { ...this.data, ...update };
        afterRender?.();
      },
    });
    const panel = mountPanel();
    panel.configure(transport, { ...testReadContext, readOnly: true }, locator);
    await panel.loadPlan();
    expect(panel.data.mayCreate).toBe(false);
    panel.configure(transport, context, locator);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.beginPlanning();
    expect(panel.data.mayCreate).toBe(true);
    panel.choose({ currentTarget: { dataset: { index: 0 } } });
    panel.setDate({ detail: { value: '2099-12-10' } });
    panel.setTime({ detail: { value: '11:00' } });
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    expect(followups.configure).not.toHaveBeenCalled();
    await panel.submitDraft({ detail: { value: {
      triggerOrCadence: ' 隔离时机 ', burden: '隔离负担', barrierPlan: '隔离预案',
    } } });
    expect(panel.data.view).toMatchObject({ kind: 'draft', version: 1, tasks: [{ action: '隔离行动' }] });
    const [boundTransport, boundContext, boundCase, receiptSlot] = followups.configure.mock.lastCall;
    expect([boundTransport, boundContext, boundCase]).toEqual([transport, context, locator]);
    expect(receiptSlot.receipt).toEqual({ id: planId, version: 1, contentHash: plan.contentHash });
    expect(calls.every(call => !call.path.includes('/followups'))).toBe(true);
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(2);
    expect(calls.find(call => call.path.endsWith('/plans/propose')).body.caregiverExecution.triggerOrCadence).toBe('隔离时机');
    registration.lifetimes.detached.call(panel);
    expect(panel.data.view.kind).toBe('hidden');

    const remounted = mountPanel();
    remounted.configure(transport, context, locator);
    await vi.waitFor(() => expect(remounted.data.view.kind).toBe('draft'));
    expect(calls).toContainEqual(expect.objectContaining({path:planPath,query:'?view=CURRENT_DRAFT'}));
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(2);

    readReply = [404, { code: 'CASE_NOT_FOUND', message: 'isolated revoked access' }];
    await remounted.loadPlan();
    expect(remounted.data.view).toEqual({ kind: 'draft-unavailable' });
    expect(followups.clear).toHaveBeenCalled();
    expect(followups.configure).toHaveBeenCalledTimes(2);
    expect(receiptSlot.receipt).toBeUndefined();
    const readsBeforeRemount = calls.filter(call => call.path === planPath).length;
    registration.lifetimes.detached.call(remounted);
    const afterRevocation = mountPanel();
    afterRevocation.configure(transport, context, locator);
    await afterRevocation.loadPlan();
    expect(calls.filter(call => call.path === planPath)).toHaveLength(readsBeforeRemount);
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(2);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('forgets the exact receipt on case or trusted-session changes and rejects writes from the earlier binding', () => {
  const receipt = { id: planId, version: 1, contentHash: plan.contentHash };
  const initial = bindCaregiverPlanReceipt(context, locator);
  initial.save(receipt);
  expect(bindCaregiverPlanReceipt(context, { ...locator, version: locator.version + 1 }).receipt).toEqual(receipt);
  expect(bindCaregiverPlanReceipt(context, { ...locator, caseId: goal.id }).receipt).toBeUndefined();
  initial.save(receipt);
  const sameCase = bindCaregiverPlanReceipt(context, locator);
  expect(sameCase.receipt).toBeUndefined();
  sameCase.save(receipt);
  expect(bindCaregiverPlanReceipt({ ...context }, locator).receipt).toBeUndefined();
  const prior = bindCaregiverPlanReceipt(context, locator);
  prior.save(receipt);
  clearCaregiverPlanReceipt();
  expect(prior.receipt).toBeUndefined();
  expect(bindCaregiverPlanReceipt(context, locator).receipt).toBeUndefined();
});

it('opens same-version scheduled and cancelled follow-ups through the parent for an active plan', async () => {
  const registrations = [];
  vi.stubGlobal('Component', options => { registrations.push(options); });
  vi.resetModules();
  try {
    const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    await import('../../apps/miniprogram/pages/plan-followups/index');
    const [parentRegistration, childRegistration] = registrations;
    const mount = (registration, selectComponent = () => undefined) => ({
      ...registration.methods, data: registration.data, selectComponent,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
    });
    const child = mount(childRegistration);
    const parent = mount(parentRegistration, id => id === '#plan-followups' ? child : undefined);
    const active = { ...plan, status: 'ACTIVE', reviewState: 'CURRENT', confirmation: { actorPersonId: person, confirmedAt: date } };
    const followup = { id: goal.id, planVersionId: planId, revision: 1, reviewAt: date, trackingMode: 'USER_INITIATED_RETURN' };
    let planReply = [200, active];
    const { transport, calls } = server({
      ['GET ' + planPath]: () => planReply,
      ['GET ' + base + '/followups']: [200, { planVersionId: planId, items: [
        { ...followup, status: 'SCHEDULED', cancelledAt: null },
        { ...followup, id: release.definitionId, status: 'CANCELLED', cancelledAt: date },
      ] }],
    });
    bindCaregiverPlanReceipt(context, locator).save({ id: planId, version: 1, contentHash: plan.contentHash });
    parent.configure(transport, context, locator);
    await vi.waitFor(() => expect(parent.data.view).toMatchObject({ kind: 'known-plan', status: 'ACTIVE' }));
    await child.openFollowups();
    expect(child.data.view.items.map(item => item.status)).toEqual(['SCHEDULED', 'CANCELLED']);
    expect(calls.every(call => call.method === 'GET')).toBe(true);

    planReply = [200, { ...active, status: 'SUPERSEDED' }];
    await parent.loadPlan();
    expect(child.data.view.kind).toBe('hidden');
    expect(parent.data.view).toMatchObject({ kind: 'known-plan', status: 'SUPERSEDED', canConfirm: false });
  } finally {
    vi.unstubAllGlobals();
  }
});

const ready = { version: 1, contentHash: plan.contentHash, answer: 'CAN_EXECUTE',
  outcome: 'READY_TO_CONFIRM', reasonCodes: [], checkedAt: date };
const feasibilityPath = planPath + '/feasibility';
const confirmPath = planPath + '/confirm';
const receipt = { id: planId, version: 1, contentHash: plan.contentHash };

it('records a report and only separately confirms a freshly allowed exact plan', async () => {
  let eligible = false;
  const { transport, calls } = server({
    ['GET ' + planPath]: () => [200, eligible ? { ...plan, feasibility: ready } : plan],
    ['POST ' + feasibilityPath]: () => { eligible = true; return [200, ready]; },
    ['POST ' + confirmPath]: [200, { ...plan, caseVersion: locator.version + 1, status: 'ACTIVE',
      reviewState: 'CURRENT', confirmation: { actorPersonId: person, confirmedAt: date } }],
  });
  const confirm = { kind: 'confirm', key: 'b'.repeat(32), caseVersion: locator.version };
  expect(await submitPlanDecision(transport, context, locator, receipt, confirm)).toEqual({ kind: 'blocked' });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  expect(await submitPlanDecision(transport, context, locator, receipt, {
    kind: 'feasibility', key: 'a'.repeat(32), caseVersion: locator.version, answer: 'CAN_EXECUTE',
  })).toEqual({ kind: 'recorded' });
  expect(calls.filter(call => call.method === 'POST').map(call => call.path)).toEqual([feasibilityPath]);
  expect(await submitPlanDecision(transport, context, locator, receipt, confirm)).toEqual({ kind: 'activated' });
  expect(calls.filter(call => call.method === 'POST').map(call => call.path)).toEqual([feasibilityPath, confirmPath]);
});

it('holds writes after access loss and resends only the same report when the result is uncertain', async () => {
  let count = 0;
  const { transport, calls } = server({ ['POST ' + feasibilityPath]: () => ++count === 1 ? null : [409, {
    code: 'PLAN_VERSION_MISMATCH', message: 'synthetic conflict',
  }] });
  const decision = { kind: 'feasibility', key: 'c'.repeat(32), caseVersion: locator.version, answer: 'UNSURE' };
  expect(await submitPlanDecision(transport, { ...testReadContext, readOnly: true }, locator, receipt, decision)).toEqual({ kind: 'blocked' });
  expect(await submitPlanDecision(transport, context, locator, receipt, decision)).toEqual({ kind: 'uncertain' });
  expect(await submitPlanDecision(transport, context, locator, receipt, decision)).toEqual({ kind: 'conflict' });
  const writes = calls.filter(call => call.method === 'POST');
  expect(writes).toHaveLength(2);
  expect(writes[0]).toEqual(writes[1]);

  const revoked = server({ ['GET ' + planPath]: [404, { code: 'PLAN_NOT_FOUND', message: 'isolated' }] });
  expect(await submitPlanDecision(revoked.transport, context, locator, receipt, decision)).toEqual({ kind: 'blocked' });
  expect(revoked.calls.every(call => call.method === 'GET')).toBe(true);
});

it('the native plan reports feasibility, waits for a separate tap, and rereads the newly active Case version', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    let phase = planningCase;
    let exact = plan;
    const { transport, calls } = server({
      'GET /api/v1/cases': () => [200, { items: [phase] }],
      ['GET ' + base]: () => [200, phase],
      ['GET ' + planPath]: () => [200, exact],
      ['POST ' + feasibilityPath]: () => { exact = { ...plan, feasibility: ready }; return [200, ready]; },
      ['POST ' + confirmPath]: () => {
        phase = { ...planningCase, phase: 'EXECUTION', version: locator.version + 1 };
        exact = { ...exact, status: 'ACTIVE', reviewState: 'CURRENT', caseVersion: phase.version,
          confirmation: { actorPersonId: person, confirmedAt: date } };
        return [200, exact];
      },
    });
    bindCaregiverPlanReceipt(context, locator).save(receipt);
    const panel = {
      ...registration.methods, data: registration.data, selectComponent: () => undefined,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
    };
    panel.configure(transport, context, locator);
    await vi.waitFor(() => expect(panel.data.view).toMatchObject({ kind: 'draft', canConfirm: false }));
    await panel.startDecision('CAN_EXECUTE');
    expect(panel.data.view).toMatchObject({ kind: 'draft', canConfirm: true, feasibility: 'READY_TO_CONFIRM' });
    expect(calls.filter(call => call.method === 'POST').map(call => call.path)).toEqual([feasibilityPath]);
    await panel.startDecision('confirm');
    expect(panel.data.view).toMatchObject({ kind: 'known-plan', status: 'ACTIVE', canReportFeasibility: false });
    expect(calls.filter(call => call.method === 'POST').map(call => call.path)).toEqual([feasibilityPath, confirmPath]);
    expect(calls.at(-1).path).toBe(planPath);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('reads a materialized current task and recovers a partial feedback receipt by exact submission ID', async () => {
  const { readExecutionTasks, submitCheckin } = await import('../../apps/miniprogram/pages/action-feedback/task-feedback');
  const executing = { ...planningCase, phase: 'EXECUTION' };
  const taskId = release.definitionId;
  const recordedId = goal.id;
  const task = { id: taskId, ownerPersonId: person, action: '实际任务', triggerOrCadence: '行动时机',
    observationMethod: '观察方式', supportOrBarrierPlan: '障碍预案', state: 'PENDING', reviewState: 'CURRENT' };
  let checkins = [];
  let taskReply = task;
  let writesAllowed = true;
  const options = { planVersionId: planId, items: [task], checkins };
  const draft = { clientSubmissionId: formulation.formulationId, planVersionId: planId, taskId,
    executionState: 'PARTIAL', barriers: ['太晚到家'], observedChanges: [], newConcerns: [], sourceRefs: [] };
  const { transport, calls } = server({
    'GET /api/v1/cases': () => [200, { items: [executing] }],
    ['GET ' + base]: [200, executing],
    ['GET ' + planPath]: [200, { ...plan, status: 'ACTIVE', reviewState: 'CURRENT', intervention: { ...plan.intervention, reviewState: 'CURRENT' },
      confirmation: { actorPersonId: person, confirmedAt: date } }],
    ['GET ' + base + '/tasks']: () => [200, { ...options, items: [taskReply], checkins }],
    ['POST ' + base + '/checkins']: () => {
      if (!writesAllowed) return [409, { code: 'STALE_CASE_VERSION', message: 'isolation' }];
      checkins = [{ ...draft, id: recordedId, caseId, submittedByPersonId: person, submittedAt: date }];
      return null;
    },
  });
  const read = await readExecutionTasks(transport, context, locator, receipt);
  expect(read).toMatchObject({ kind: 'tasks', items: [{ id: taskId, mayReport: true }] });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  taskReply = { ...task, reviewState: 'NEEDS_REVIEW' };
  expect(await submitCheckin(transport, context, locator, receipt, draft)).toEqual({ kind: 'blocked' });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  taskReply = task;
  expect(await submitCheckin(transport, context, locator, receipt, draft)).toEqual({ kind: 'uncertain' });
  expect(await submitCheckin(transport, context, locator, receipt, draft)).toMatchObject({ kind: 'recorded', id: recordedId });
  const posts = calls.filter(call => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ path: base + '/checkins', body: draft,
    header: { 'Idempotency-Key': draft.clientSubmissionId, 'If-Match': '"case-v' + locator.version + '"' } });
  expect(await readExecutionTasks(transport, context, locator, receipt)).toMatchObject({
    kind: 'tasks', items: [{ records: [{ id: recordedId, executionState: 'PARTIAL', barriers: ['太晚到家'] }] }],
  });
  const clock = vi.spyOn(Date, 'now');
  try {
    clock.mockReturnValue(Date.parse(date) + 6 * 86400000);
    expect(await readExecutionTasks(transport, context, locator, receipt)).toMatchObject({
      kind: 'tasks', recent: [{ id: recordedId, action: task.action, state: 'PARTIAL' }],
    });
    clock.mockReturnValue(Date.parse(date) + 8 * 86400000);
    expect(await readExecutionTasks(transport, context, locator, receipt)).toMatchObject({ kind: 'tasks', recent: [] });
  } finally {
    clock.mockRestore();
  }
  writesAllowed = false;
  expect(await submitCheckin(transport, context, locator, receipt, { ...draft, clientSubmissionId: release.definitionId }))
    .toEqual({ kind: 'conflict' });
});

it.each([
  ['matching feedback', {}],
  ['different submission ID', { clientSubmissionId: formulation.formulationId }],
  ['different execution state', { executionState: 'COMPLETED' }],
  ['different barriers', { barriers: ['另一条困难'] }],
  ['different observations', { observedChanges: ['另一条观察'] }],
  ['different concerns', { newConcerns: ['另一条担忧'] }],
  ['different sources', { sourceRefs: [{ type: 'OBSERVATION', id: goal.id }] }],
])('checks %s from the current parent before showing successful feedback', async (_label, mismatch) => {
  const registrations = [];
  vi.stubGlobal('Component', options => { registrations.push(options); });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    await import('../../apps/miniprogram/pages/action-feedback/execution');
    const executing = { ...planningCase, phase: 'EXECUTION' };
    const taskId = release.definitionId;
    const task = { id: taskId, ownerPersonId: person, action: '行动任务', triggerOrCadence: '行动时机',
      observationMethod: '观察方式', supportOrBarrierPlan: '障碍预案', state: 'PENDING', reviewState: 'CURRENT' };
    let checkins = [];
    let replaceWithExact = false;
    const { transport, calls } = server({
      'GET /api/v1/cases': [200, { items: [executing] }],
      ['GET ' + base]: [200, executing],
      ['GET ' + planPath]: [200, { ...plan, status: 'ACTIVE', reviewState: 'CURRENT', intervention: { ...plan.intervention, reviewState: 'CURRENT' },
        confirmation: { actorPersonId: person, confirmedAt: date } }],
      ['GET ' + base + '/tasks']: () => [200, { planVersionId: planId, items: [task], checkins: replaceWithExact ? checkins : checkins.map(row => ({ ...row, ...mismatch })) }],
      ['POST ' + base + '/checkins']: () => {
        const fields = { id: goal.id, caseId, planVersionId: planId, submittedByPersonId: person, submittedAt: date };
        checkins = [{ ...calls.at(-1).body, ...fields }];
        return [201, { ...fields, caseVersion: locator.version }];
      },
    });
    const mount = (registration, selectComponent = () => undefined) => ({
      ...registration.methods, data: registration.data, selectComponent,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
    });
    const child = mount(registrations[1]);
    const parent = mount(registrations[0], id => id === '#plan-execution' ? child : undefined);
    bindCaregiverPlanReceipt(context, locator).save(receipt);
    parent.configure(transport, context, locator);
    await vi.waitFor(() => expect(child.data.view.kind).toBe('ready'));
    await child.openTasks();
    const taskSelection = { currentTarget: { dataset: { task: taskId } } };
    child.pickTask({ currentTarget: { dataset: { task: taskId, intent: 'difficulty' } } });
    child.pickState({ detail: { value: 'PARTIAL' } });
    child.updateFeedbackNote({ currentTarget: { dataset: { note: 'barriers' } }, detail: { value: '难以提前安排' } });
    child.deferReport();
    child.pickTask(taskSelection);
    expect(child.data).toMatchObject({ executionState: 'PARTIAL', intent: 'difficulty', notes: { barriers: '难以提前安排' } });
    child.discardReport();
    child.pickTask(taskSelection);
    expect(child.data).toMatchObject({ executionState: '', intent: '', notes: { barriers: '' } });
    child.pickState({ detail: { value: 'NOT_EXECUTED' } });
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    await child.reportTask({ detail: { value: { barriers: '这次没找到时间' } } });
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
    if (Object.keys(mismatch).length) {
      expect(child.data.view).toEqual({ kind: 'retry' });
      expect(child.data.message).toBe('');
      replaceWithExact = true;
      await child.sendReport();
      expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
    }
    expect(child.data.message).toBe('已记录这次反馈。');
    expect(child.data.view.items[0]).toMatchObject({ state: 'PENDING',
      records: [{ executionState: 'NOT_EXECUTED', barriers: ['这次没找到时间'] }] });
    registrations[0].pageLifetimes.hide.call(parent);
    expect(child.data.view.kind).toBe('hidden');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uses the published rationale plus disclosed Goal safeguards without treating them as an eligibility verdict', async () => {
  const { transport } = server();
  const result = await readPlanning(transport, context, locator);
  expect(result).toMatchObject({ kind: 'goal', goalProtections: ['隔离保护条件'],
    catalog: { kind: 'available', options: [{ rationale: option.rationale }] } });
});

it('opens an exact known predecessor read-only and refuses guessed versions', async () => {
  const previousId = 'f0000000-0000-4000-8000-000000000099';
  const current = { ...plan, version: 2, predecessorPlanVersionId: previousId };
  const archived = { ...plan, id: previousId, status: 'SUPERSEDED', version: 1,
    reviewConditions: ['合成回顾'], adjustConditions: ['合成调整'], pauseConditions: ['合成暂停'], safetyConditions: ['合成安全'] };
  const receipt = { id: planId, version: 2, contentHash: current.contentHash };
  const { transport, calls } = server({ ['GET ' + planPath]: [200, current],
    ['GET /api/v1/plans/' + previousId]: [200, archived] });
  expect(await readKnownPredecessor(transport, context, locator, receipt, goal.id)).toEqual({ kind: 'unavailable' });
  expect(calls.some(call => call.path === '/api/v1/plans/' + goal.id)).toBe(false);
  expect(await readKnownPredecessor(transport, context, locator, receipt, previousId))
    .toMatchObject({ kind: 'known-plan', version: 1, status: 'SUPERSEDED', canConfirm: false,
      canReportFeasibility: false, reviewConditions: archived.reviewConditions, adjustConditions: archived.adjustConditions,
      pauseConditions: archived.pauseConditions, safetyConditions: archived.safetyConditions });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('can edit a local adjustment after an exact NEEDS_ADJUSTMENT readback without proposing or confirming again', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  vi.resetModules();
  try {
    const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    let exact = plan;
    const needsAdjustment = { ...ready, answer: 'NEEDS_ADJUSTMENT', outcome: 'NEEDS_ADJUSTMENT' };
    const { transport, calls } = server({
      ['GET ' + planPath]: () => [200, exact],
      ['POST ' + feasibilityPath]: () => { exact = { ...plan, feasibility: needsAdjustment }; return [200, needsAdjustment]; },
    });
    bindCaregiverPlanReceipt(context, locator).save(receipt);
    const panel = {
      ...registration.methods, data: registration.data, selectComponent: () => undefined,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
    };
    panel.configure(transport, context, locator);
    await vi.waitFor(() => expect(panel.data.view.kind).toBe('draft'));
    panel.beginAdjustment();
    expect(panel.data.editingAdjustment).toBe(false);
    await panel.startDecision('NEEDS_ADJUSTMENT');
    expect(panel.data.view).toMatchObject({ feasibility: 'NEEDS_ADJUSTMENT', canConfirm: false });
    panel.beginAdjustment();
    panel.updateAdjustment({ currentTarget: { dataset: { field: 'barrierPlan' } }, detail: { value: '先试周末的安排' } });
    panel.returnFromAdjustment();
    panel.beginAdjustment();
    expect(panel.data.adjustment.barrierPlan).toBe('先试周末的安排');
    panel.discardAdjustment();
    expect(panel.data.adjustment).toBeNull();
    expect(calls.filter(call => call.method === 'POST').map(call => call.path)).toEqual([feasibilityPath]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('replays the same proposal after revising a DRAFT whose old feasibility is no longer projected', async () => {
  const { prepareDraftRevision } = await import('../../apps/miniprogram/pages/action-feedback/planning');
  const { createRequestOwner } = await import('../../apps/miniprogram/transport/lifecycle');
  const adjusted = { ...ready, answer: 'NEEDS_ADJUSTMENT', outcome: 'NEEDS_ADJUSTMENT' };
  const next = { ...plan, id: 'f0000000-0000-4000-8000-000000000019', version: plan.version + 1,
    predecessorPlanVersionId: plan.id, contentHash: 'c'.repeat(64) };
  let attempted = false;
  const { transport, calls } = server({
    ['GET ' + planPath]: () => [200, attempted ? plan : { ...plan, feasibility: adjusted }],
    ['POST ' + base + '/plans/propose']: () => {
      if (attempted) return [201, next];
      attempted = true;
      return undefined;
    },
  });
  const signal = createRequestOwner().signal;
  const execution = { triggerOrCadence: '每周一次', burden: '一分钟', barrierPlan: '暂停后另约' };
  const reviewAt = '2030-04-05T19:30:00Z';
  const intent = await prepareDraftRevision(transport, context, locator, receipt, execution, reviewAt, 'revise', signal);
  expect(intent).toBeDefined();
  expect(await writeDraft(transport, context, locator, intent, signal)).toEqual({ kind: 'uncertain' });
  expect(await writeDraft(transport, context, locator, intent, signal)).toMatchObject({ kind: 'created', receipt: { id: next.id } });
  const posts = calls.filter(call => call.method === 'POST');
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual(posts[0]);
  expect(posts[0].body).toEqual({ goal, predecessorPlanVersionId: receipt.id,
    interventionInstanceId: selection.interventionInstanceId, caregiverExecution: execution, reviewAt });
});

const currentPlanView = 'CURRENT_CAREGIVER_PLAN';
const currentCaseTag = '"case-v' + locator.version + '"';
const executingCase = { ...planningCase, phase: 'EXECUTION' };
const activePlan = { ...plan, status: 'ACTIVE', reviewState: 'CURRENT', confirmation: { actorPersonId: person, confirmedAt: date } };
const currentPlanProjection = {
  view: currentPlanView, state: 'AVAILABLE', planVersionId: planId, items: [], checkins: [],
};

it.each([
  ['current', [200, currentPlanProjection, { ETag: currentCaseTag }], { kind: 'known-plan', status: 'ACTIVE', version: 1 }],
  ['server failure', [500, { code: 'INTERNAL_ERROR', message: 'Synthetic failure' }], { kind: 'current-plan-unknown' }],
  ['stale ETag', [200, currentPlanProjection, { ETag: '"case-v99"' }], { kind: 'current-plan-unknown' }],
  ['duplicate ETag', [200, currentPlanProjection, { ETag: currentCaseTag, etag: currentCaseTag }], { kind: 'current-plan-unknown' }],
  ['other owner', [200, currentPlanProjection, { ETag: currentCaseTag }], { kind: 'current-plan-unknown' }],
  ['unavailable', [200, { view: currentPlanView, state: 'UNAVAILABLE' }, { ETag: currentCaseTag }], { kind: 'current-plan-unavailable' }],
  ['lost scope', [404, { code: 'NOT_FOUND', message: 'Unavailable' }], { kind: 'draft-unavailable' }],
])('keeps the cold-start execution and planning paths separate (%s)', async (variant, reply, view) => {
  vi.resetModules();
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  try {
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const { transport, calls } = server({
      'GET /api/v1/cases': [200, { items: [executingCase] }],
      ['GET ' + base]: [200, executingCase],
      ['GET ' + base + '/reviews']: [200, { view: 'VOLUNTARY_PAUSE', state: 'UNAVAILABLE' }],
      ['GET ' + base + '/tasks']: reply,
      ['GET ' + planPath]: [200, { ...activePlan, ...(variant === 'other owner' ? { ownerPersonId: formulation.formulationId } : {}) }],
    });
    const mounted = { configure: vi.fn(), clear: vi.fn() };
    const panel = { ...definition.methods, data: { ...definition.data },
      selectComponent(id) { return id === '#plan-execution' ? mounted : undefined; },
      setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); } };
    panel.configure(transport, { ...context }, locator);
    await panel.loadPlan();
    expect(panel.data.view).toMatchObject(view);
    expect(mounted.configure).toHaveBeenCalledTimes(variant === 'current' ? 1 : 0);
    expect(calls).toContainEqual(expect.objectContaining({ path: base + '/tasks', query: '?view=' + currentPlanView }));
    expect(calls.some(call => call.path.endsWith('/goals/current'))).toBe(false);
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    panel.clear();
  } finally {
    vi.unstubAllGlobals();
    clearCaregiverPlanReceipt();
  }
});

it('waits for a successful current Case reread after cold-start Case lookup failure', async () => {
  vi.resetModules();
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  try {
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    let caseReads = 0;
    const { transport, calls } = server({
      // The initial phase classification is an additional read; fail the mandatory
      // fresh Case reread after the independent voluntary-review probe.
      'GET /api/v1/cases': () => ++caseReads === 3 ? [500, { code: 'INTERNAL_ERROR', message: 'Synthetic failure' }]
        : [200, { items: [executingCase] }],
      ['GET ' + base]: [200, executingCase],
      ['GET ' + base + '/reviews']: [200, { view: 'VOLUNTARY_PAUSE', state: 'UNAVAILABLE' }],
      ['GET ' + base + '/tasks']: [200, currentPlanProjection, { ETag: currentCaseTag }],
      ['GET ' + planPath]: [200, activePlan],
    });
    const panel = { ...definition.methods, data: { ...definition.data }, selectComponent: () => undefined,
      setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); } };
    panel.configure(transport, { ...context }, locator);
    await panel.loadPlan();
    expect(panel.data.view).toEqual({ kind: 'current-plan-unknown' });
    expect(calls.some(call => call.path === base + '/tasks')).toBe(false);
    expect(calls.some(call => call.path === base + '/goals/current')).toBe(false);

    await panel.loadPlan();
    expect(panel.data.view).toMatchObject({ kind: 'known-plan', status: 'ACTIVE', version: 1 });
    expect(calls).toContainEqual(expect.objectContaining({ path: base + '/tasks', query: '?view=' + currentPlanView }));
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    panel.clear();
  } finally {
    vi.unstubAllGlobals();
    clearCaregiverPlanReceipt();
  }
});

it('projects only the recorded feasibility text and reasons of the exact current draft, never an unanswered claim from legacy absence', async () => {
  const feedback = { ...ready, answer:'NEEDS_ADJUSTMENT', outcome:'NEEDS_ADJUSTMENT',
    constraintNote:'合成记录：工作日晚间时间不固定。', reasonCodes:['CAREGIVER_ADJUSTMENT_REQUIRED'] };
  const {transport}=server({['GET '+planPath]:[200,{...plan,feasibility:feedback}]});
  const current=await readDraft(transport,context,locator,receipt);
  expect(current).toMatchObject({feasibility:'NEEDS_ADJUSTMENT',recordedConstraintNote:feedback.constraintNote,recordedReasons:['你此前报告需要调整']});
  const restricted=await readDraft(transport,{...context,readOnly:true},locator,receipt);
  expect(restricted).not.toHaveProperty('recordedConstraintNote');
  expect(restricted).not.toHaveProperty('recordedReasons');
  const {transport:legacy}=server();
  expect(await readDraft(legacy,context,locator,receipt)).not.toHaveProperty('unansweredConfirmed');
  const {transport:mismatch}=server({['GET '+planPath]:[200,{...plan,feasibility:{...feedback,version:2}}]});
  const unmatched=await readDraft(mismatch,context,locator,receipt);
  expect(unmatched).not.toHaveProperty('recordedConstraintNote');
  expect(unmatched).not.toHaveProperty('recordedReasons');
});

it('only a real current 401 withdraws the exact root handoff and restores its existing sign-in offer', async () => {
  vi.resetModules();
  const { createFamilyEntryHost } = await import('../../apps/miniprogram/family-entry-host');
  const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const host=createFamilyEntryHost();
  let def, pageDef;
  vi.stubGlobal('Component',x=>def=x);vi.stubGlobal('Page',x=>pageDef=x);
  vi.stubGlobal('getApp',()=>host);
  vi.stubGlobal('wx',{getExtConfigSync:()=>({xiaoshuyinApiOrigin:'https://fixture.invalid'}),
    request(o){queueMicrotask(()=>o.fail({errMsg:'request:fail'}));return{abort(){}}}});
  try {
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    await import('../../apps/miniprogram/pages/family-entry/index');
    const ctx={...context};
    const approval={ordinaryWechatLogin:'APPROVED_ACCOUNT_CREATION_OR_REUSE'};
    const incoming={kind:'session',source:'ordinary',context:ctx,apiOrigin:'https://fixture.invalid',expiresAt:Date.now()+30_000,reentryApproval:approval};
    host.provideFamilyEntry(incoming);
    let reply=[200,plan];
    const {transport}=server({['GET '+planPath]:()=>reply});
    const panel={...def.methods,data:{...def.data},selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.()}};
    const page={...pageDef,data:{...pageDef.data},runtimeEntry:incoming,connectedContext:ctx,connectedTransport:transport,viewSequence:0,
      connectedComponent(id){return id==='#caregiver-plan'?panel:undefined},setData(x,done){Object.assign(this.data,x);done?.()},scrollToStart(){},scrollToSection(){}};
    const unwatch=host.watchFamilyEntry(e=>page.applyRuntimeEntry(e));
    bindCaregiverPlanReceipt(ctx,locator).save(receipt);panel.configure(transport,ctx,locator);
    await vi.waitFor(()=>expect(panel.data.view.kind).toBe('draft'));
    for(const status of [404,500]){
      reply=[status,{code:status===404?'CASE_NOT_FOUND':'INTERNAL_ERROR',message:'synthetic stop'}];await panel.loadPlan();
      expect(host.readFamilyEntry()).toBe(incoming);expect(page.connectedContext).toBe(ctx);
      bindCaregiverPlanReceipt(ctx,locator).save(receipt);
    }
    reply=[401,{code:'UNAUTHENTICATED',message:'synthetic expiry'}];await panel.loadPlan();
    expect(host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:incoming.apiOrigin,approval});
    expect(page.connectedContext).toBeUndefined();expect(page.data.mayLogOut).toBe(false);
    expect(page.loginOffer?.approval).toEqual(approval);
    expect(panel.data.view.kind).not.toBe('draft');
    expect(bindCaregiverPlanReceipt(ctx,locator).receipt).toBeUndefined();
    unwatch();page.cancelSessionTimer();
  } finally {vi.unstubAllGlobals();}
});

it('does not expire the replacement session when a prior draft response returns a delayed 401',async()=>{
  vi.resetModules();
  const {createFamilyEntryHost}=await import('../../apps/miniprogram/family-entry-host');
  const {bindCaregiverPlanReceipt}=await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const host=createFamilyEntryHost();
  let def;vi.stubGlobal('Component',x=>def=x);vi.stubGlobal('getApp',()=>host);
  try{
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const old={...context}, replacement={...context,bearerToken:'replacement-token'};
    const entry=ctx=>({kind:'session',source:'ordinary',context:ctx,apiOrigin:'https://fixture.invalid',expiresAt:Date.now()+30_000,reentryApproval:{ordinaryWechatLogin:'APPROVED_ACCOUNT_CREATION_OR_REUSE'}});
    const first=entry(old), second=entry(replacement);
    host.provideFamilyEntry(first);
    const {transport}=server();let delayed;
    const slow={request(path,method,options){
      if(path==='/api/v1/plans/{id}')return new Promise(r=>{delayed=r;});
      return transport.request(path,method,options);
    }};
    const panel={...def.methods,data:{...def.data},selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.();}};
    bindCaregiverPlanReceipt(old,locator).save(receipt);
    panel.configure(slow,old,locator);
    await vi.waitFor(()=>expect(delayed).toBeTypeOf('function'));
    host.provideFamilyEntry(second);
    panel.configure(transport,replacement,locator);
    delayed({kind:'http',status:401,error:{code:'UNAUTHENTICATED',message:'delayed synthetic'}});
    await new Promise(r=>setTimeout(r,10));
    expect(host.readFamilyEntry()).toBe(second);
    expect(panel.data.view.kind).toBe('ready');
    panel.clear();
  }finally{vi.unstubAllGlobals();}
});


it('only current strict read can recover a draft or prove its unanswered state; lookup failures never initiate a new plan',async()=>{
  vi.resetModules();let d;vi.stubGlobal('Component',x=>d=x);
  try{
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const newContext={...context};
    const tag='"case-v'+locator.version+'"';
    let located=[200,{state:'UNAVAILABLE'},{ETag:tag,'Cache-Control':'no-store'}], detail=[200,plan];
    const {transport,calls}=server({['GET '+base+'/plans/current-draft']:()=>located,['GET '+planPath]:()=>detail});
    const panel={...d.methods,data:{...d.data},selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.();}};
    panel.configure(transport,newContext,locator);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.loadPlan();
    expect(panel.data.view.kind).toBe('current-draft-unavailable');expect(panel.data.mayCreate).toBe(false);
    expect(calls.filter(c=>c.path.endsWith('/goals/current')||c.path.endsWith('/interventions')||c.method==='POST')).toHaveLength(0);
    await panel.beginPlanning();expect(panel.data.mayCreate).toBe(false);
    panel.returnToPlanEntry();await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.beginPlanning();expect(panel.data.mayCreate).toBe(true);expect(calls.every(x=>x.method==='GET')).toBe(true);
    panel.clear();
    // New ordinary session does not carry prior id or receipt.
    located=[200,{state:'AVAILABLE',caseId,id:planId,version:1,contentHash:plan.contentHash},{ETag:tag,'Cache-Control':'no-store'}];
    const feedback={...ready,answer:'NEEDS_ADJUSTMENT',outcome:'NEEDS_ADJUSTMENT',constraintNote:'合成备注',reasonCodes:['CAREGIVER_ADJUSTMENT_REQUIRED']};
    detail=[200,{...plan,feasibility:feedback}];
    panel.configure(transport,{...newContext},locator);
    await panel.loadPlan();
    expect(panel.data.view).toMatchObject({kind:'draft',status:'DRAFT',recordedConstraintNote:'合成备注',recordedReasons:['你此前报告需要调整']});
    expect(calls).toContainEqual(expect.objectContaining({path:planPath,query:'?view=CURRENT_DRAFT'}));
    expect(panel.data.mayCreate).toBe(false);
    detail=[200,plan];await panel.loadPlan();
    expect(panel.data.view).toMatchObject({kind:'draft',unansweredConfirmed:true});
    expect(panel.data.view).not.toHaveProperty('recordedConstraintNote');
    detail=[404,{code:'CASE_NOT_FOUND',message:'synthetic unavailable'}];await panel.loadPlan();
    expect(panel.data.view.kind).not.toBe('draft');
    expect(panel.data.view).not.toHaveProperty('unansweredConfirmed');
    expect(calls.every(x=>x.method==='GET')).toBe(true);
    panel.clear();
  }finally{vi.unstubAllGlobals();}
});

it.each([
  ['missing ETag',null,undefined],
  ['wrong ETag','"case-v999"',undefined],
  ['wrong locator case','match',{reference:{caseId:goal.id}}],
  ['wrong body version','match',{body:{caseVersion:locator.version+1}}],
  ['wrong owner','match',{body:{ownerPersonId:goal.id}}],
  ['wrong draft version','match',{body:{version:2}}],
  ['wrong draft hash','match',{body:{contentHash:'c'.repeat(64)}}],
  ['wrong plan status','match',{body:{status:'PENDING_CONFIRMATION'}}],
  ['wrong feedback hash','match',{feedback:{contentHash:'d'.repeat(64)}}],
])('rejects %s without exposing current draft content or fallback',async(_label,tag,variant)=>{
  const {readCurrentOwnDraft}=await import('../../apps/miniprogram/pages/action-feedback/current-plan-return');
  const reference={state:'AVAILABLE',caseId,id:planId,version:plan.version,contentHash:plan.contentHash,...variant?.reference};
  const headers={'Cache-Control':'no-store',...(tag?{ETag:tag==='match'?'"case-v'+locator.version+'"':tag}:{})};
  const {transport,calls}=server({
    ['GET '+base+'/plans/current-draft']:[200,reference,headers],
    ['GET '+planPath]:[200,{...plan,...variant?.body,...(variant?.feedback?{feasibility:{...ready,...variant.feedback}}:{})}],
  });
  const {createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
  const owner=createRequestOwner(), on401=vi.fn();
  const result=await readCurrentOwnDraft(transport,context,locator,owner.signal,on401);
  expect(result.kind).not.toBe('available');
  expect(result).not.toHaveProperty('draft');
  expect(on401).not.toHaveBeenCalled();
  expect(calls.filter(c=>c.path===planPath).every(c=>c.query==='?view=CURRENT_DRAFT')).toBe(true);
  expect(calls.every(c=>c.method==='GET')).toBe(true);
});

it.each([401,404,409,500])('does not turn strict detail HTTP %s into an unanswered projection',async status=>{
  const {readCurrentOwnDraft}=await import('../../apps/miniprogram/pages/action-feedback/current-plan-return');
  const {createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
  const {transport,calls}=server({['GET '+planPath]:[status,{code:status===401?'UNAUTHENTICATED':status===404?'CASE_NOT_FOUND':status===409?'STALE_CASE_VERSION':'INTERNAL_ERROR',message:'synthetic failure'}]});
  const owner=createRequestOwner(),expired=vi.fn(()=>owner.cancel());
  const result=await readCurrentOwnDraft(transport,context,locator,owner.signal,expired);
  expect(result.kind).not.toBe('available');expect(result).not.toHaveProperty('draft');
  expect(expired).toHaveBeenCalledTimes(status===401?1:0);
  expect(calls.filter(c=>c.path===planPath).map(c=>c.query)).toEqual(['?view=CURRENT_DRAFT']);
});

const pendingPath = base + '/plans/current-pending-confirmation';
const pendingTag = '"case-v' + locator.version + '"';
const pendingNote = 'synthetic saved feasibility note';
const pendingFeedback = {...ready,constraintNote:pendingNote};
const pendingPlan = {...plan,status:'PENDING_CONFIRMATION',reviewState:'CURRENT',feasibility:pendingFeedback};
const pendingReference = {state:'AVAILABLE',caseId,id:planId,version:plan.version,contentHash:plan.contentHash};
const strictHeaders = {'Cache-Control':'no-store'};
const pendingHeaders = {...strictHeaders,ETag:pendingTag};

it.each(['normal','lost before write','lost reply then read fails'])('explicit pending recovery rechecks on return and confirmation (%s)',async mode=>{
  vi.resetModules();
  let def;vi.stubGlobal('Component',x=>def=x);
  vi.stubGlobal('wx',{getRandomValues({success}){success({randomValues:new Uint8Array(16).buffer})}});
  try {
    const {bindCaregiverPlanReceipt}=await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const ctx={...context};let phase=planningCase, exact=pendingPlan, count=0, failRead=false;
    const {transport,calls}=server({
      'GET /api/v1/cases':()=>{if(failRead){failRead=false;return [503,{code:'SERVICE_UNAVAILABLE',message:'synthetic read failure'}]}return [200,{items:[phase]}]},
      ['GET '+base]:()=>[200,phase],
      ['GET '+base+'/plans/current-draft']:[200,{state:'UNAVAILABLE'},pendingHeaders],
      ['GET '+pendingPath]:()=>[200,phase.phase==='PLANNING'?pendingReference:{state:'UNAVAILABLE'},pendingHeaders],
      ['GET '+planPath]:()=>[200,exact,strictHeaders],
      ['POST '+confirmPath]:()=>{
        count++;
        if(mode==='lost before write'&&count===1)return null;
        phase={...planningCase,phase:'EXECUTION',version:locator.version+1};
        exact={...pendingPlan,status:'ACTIVE',caseVersion:phase.version,confirmation:{actorPersonId:person,confirmedAt:date}};
        if(mode==='lost reply then read fails'){failRead=true;return null;}
        return [200,exact];
      },
    });
    const panel={...def.methods,data:structuredClone(def.data),selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.()}};
    panel.configure(transport,ctx,locator);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    expect(calls.some(c=>c.path===pendingPath)).toBe(false);
    await panel.loadPlan();
    expect(panel.data.view.kind).toBe('current-draft-unavailable');
    expect(calls.some(c=>c.path===pendingPath)).toBe(false);
    panel.returnToPlanEntry();await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.openPendingConfirmation();
    expect(panel.data.view).toMatchObject({kind:'known-plan',status:'PENDING_CONFIRMATION',version:1,recoveredPending:true,
      feasibility:'READY_TO_CONFIRM',recordedConstraintNote:pendingNote,recordedCheckedAt:date,recordedReasons:[],canConfirm:true,canReportFeasibility:false});
    expect(panel.data.mayDecide).toBe(true);expect(panel.data.mayCreate).toBe(false);
    expect(calls.every(c=>c.method==='GET')).toBe(true);
    expect(calls.filter(c=>c.path===planPath).map(c=>c.query)).toEqual(['?view=CURRENT_PENDING_CONFIRMATION']);
    const original=bindCaregiverPlanReceipt(ctx,locator).receipt;
    await panel.startDecision('CAN_EXECUTE');expect(calls.every(c=>c.method==='GET')).toBe(true);
    panel.clear();panel.configure(transport,ctx,locator);
    await vi.waitFor(()=>expect(panel.data.view.recoveredPending).toBe(true));
    expect(bindCaregiverPlanReceipt(ctx,locator).receipt).toBe(original);
    expect(calls.filter(c=>c.path===planPath).map(c=>c.query)).toEqual(['?view=CURRENT_PENDING_CONFIRMATION','?view=CURRENT_PENDING_CONFIRMATION']);
    await panel.startDecision('confirm');
    if(mode!=='normal'){
      expect(panel.data.view.kind).toBe('decision-retry');
      await panel.runPlanDecision();
    }
    expect(panel.data.view).toMatchObject({kind:'known-plan',status:'ACTIVE',version:1,canConfirm:false});
    expect(panel.data.view).not.toHaveProperty('recoveredPending');
    const posts=calls.filter(c=>c.method==='POST');
    expect(posts).toHaveLength(mode==='lost before write'?2:1);expect(posts.every(c=>c.path===confirmPath)).toBe(true);
    expect(posts[0]).toMatchObject({header:{'If-Match':pendingTag},body:{version:1,contentHash:plan.contentHash,decision:'CONFIRM'}});
    if(posts.length===2)expect(posts[0]).toEqual(posts[1]);
    expect(calls.filter(c=>c.path===base+'/goals/current'||c.path===base+'/interventions')).toHaveLength(0);
    panel.clear();
  }finally{vi.unstubAllGlobals();}
});

it('renders the pending confirmation secure-submit error and waits for a second explicit tap',async()=>{
  vi.resetModules();
  let def;vi.stubGlobal('Component',x=>def=x);
  let entropyAvailable=false, entropyCalls=0;
  vi.stubGlobal('wx',{getRandomValues({success,fail}){
    entropyCalls++;
    if(!entropyAvailable){fail({errMsg:'synthetic secure-key unavailable'});return;}
    success({randomValues:new Uint8Array(16).buffer});
  }});
  try{
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const ctx={...context};let phase=planningCase, exact=pendingPlan;
    const {transport,calls}=server({
      'GET /api/v1/cases':()=>[200,{items:[phase]}],
      ['GET '+base]:()=>[200,phase],
      ['GET '+pendingPath]:[200,pendingReference,pendingHeaders],
      ['GET '+planPath]:()=>[200,exact,strictHeaders],
      ['POST '+confirmPath]:()=>{
        phase={...planningCase,phase:'EXECUTION',version:locator.version+1};
        exact={...pendingPlan,status:'ACTIVE',caseVersion:phase.version,confirmation:{actorPersonId:person,confirmedAt:date}};
        return [200,exact];
      }
    });
    const panel={...def.methods,data:structuredClone(def.data),selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.()}};
    panel.configure(transport,ctx,locator);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.openPendingConfirmation();
    expect(panel.data.view).toMatchObject({kind:'known-plan',status:'PENDING_CONFIRMATION',recoveredPending:true,canConfirm:true,canReportFeasibility:false});
    panel.confirmPlan();
    await vi.waitFor(()=>expect(panel.data.formMessage).toBe('当前设备无法安全提交，请稍后重试。'));
    expect(panel.data).toMatchObject({mayDecide:true,historical:false,view:{status:'PENDING_CONFIRMATION',recoveredPending:true,canConfirm:true,canReportFeasibility:false}});
    expect(entropyCalls).toBe(1);
    expect(calls.filter(c=>c.method==='POST')).toEqual([]);
    const template=readFileSync(new URL('../../apps/miniprogram/pages/action-feedback/plan.wxml',import.meta.url),'utf8');
    // Exact conditional branch of the original WXML, not merely a global
    // substring: the older report-feasibility branch is false on this view.
    const pending=template.match(/<block wx:if="\{\{mayDecide && view\.recoveredPending && view\.canConfirm && !historical\}\}">([\s\S]*?)<\/block>/);
    expect(pending?.[1]).toMatch(/<button [^>]*bindtap="confirmPlan">[^<]+<\/button>[\s\S]*?<view [^>]*wx:if="\{\{formMessage\}\}"[^>]*>\{\{formMessage\}\}<\/view>/);
    expect(panel.data.formMessage.length).toBeGreaterThan(0);
    entropyAvailable=true;
    await new Promise(resolve=>setTimeout(resolve,10));
    expect(entropyCalls).toBe(1);expect(calls.filter(c=>c.method==='POST')).toEqual([]);
    panel.confirmPlan();
    await vi.waitFor(()=>expect(panel.data.view.status).toBe('ACTIVE'));
    expect(entropyCalls).toBe(2);
    const posts=calls.filter(c=>c.method==='POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({path:confirmPath,header:{'If-Match':pendingTag},body:{version:plan.version,contentHash:plan.contentHash,decision:'CONFIRM'}});
    expect(panel.data.formMessage).toBe('');expect(panel.data.view.recoveredPending).toBeUndefined();
    panel.clear();
  }finally{vi.unstubAllGlobals();}
});

it.each([
  ['UNAVAILABLE',{reference:{state:'UNAVAILABLE',caseId:undefined,id:undefined,version:undefined,contentHash:undefined}}],
  ['wrong Case ETag',{headers:{...strictHeaders,ETag:'"case-v999"'}}],
  ['missing Case ETag',{headers:strictHeaders}],
  ['wrong locator case',{reference:{caseId:goal.id}}],
  ['other owner',{body:{ownerPersonId:goal.id}}],
  ['wrong case version',{body:{caseVersion:locator.version+1}}],
  ['alternate draft',{body:{status:'DRAFT'}}],
  ['not current',{body:{reviewState:'NEEDS_REVIEW'}}],
  ['other version',{body:{version:2}}],
  ['other hash',{body:{contentHash:'c'.repeat(64)}}],
  ['missing feedback',{body:{feasibility:undefined}}],
  ['incorrect feedback hash',{feedback:{contentHash:'e'.repeat(64)}}],
  ['incorrect feedback version',{feedback:{version:2}}],
  ['incorrect feedback answer',{feedback:{answer:'UNSURE',outcome:'UNVERIFIED'}}],
  ['non-null confirmation',{body:{confirmation:{actorPersonId:person,confirmedAt:date}}}],
])('strict pending lookup fails closed: %s',async(_label,change)=>{
  const{readCurrentOwnPendingConfirmation}=await import('../../apps/miniprogram/pages/action-feedback/current-plan-return');
  const{createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
  const ref={...pendingReference,...change.reference}, body={...pendingPlan,...change.body,
    ...(change.feedback?{feasibility:{...pendingFeedback,...change.feedback}}:{})};
  const{transport,calls}=server({['GET '+pendingPath]:[200,ref,change.headers??pendingHeaders],
    ['GET '+planPath]:[200,body,strictHeaders]});
  const owner=createRequestOwner(),expired=vi.fn();
  const result=await readCurrentOwnPendingConfirmation(transport,context,locator,owner.signal,expired);
  expect(result.kind).not.toBe('available');expect(result).not.toHaveProperty('draft');expect(expired).not.toHaveBeenCalled();
  expect(calls.filter(c=>c.path===planPath).every(c=>c.query==='?view=CURRENT_PENDING_CONFIRMATION')).toBe(true);
  expect(calls.every(c=>c.method==='GET')).toBe(true);
});

it('current pending loss before the separate confirmation hides the prior content and makes no POST',async()=>{
  vi.resetModules();let def;vi.stubGlobal('Component',x=>def=x);
  vi.stubGlobal('wx',{getRandomValues({success}){success({randomValues:new Uint8Array(16).buffer})}});
  try{
    const {bindCaregiverPlanReceipt}=await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const ctx={...context};
    let ref=pendingReference;
    const {transport,calls}=server({['GET '+pendingPath]:()=>[200,ref,pendingHeaders],['GET '+planPath]:[200,pendingPlan,strictHeaders]});
    const panel={...def.methods,data:structuredClone(def.data),selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.()}};
    panel.configure(transport,ctx,locator);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.openPendingConfirmation();expect(panel.data.view.recordedConstraintNote).toBe(pendingNote);
    ref={state:'UNAVAILABLE'};
    await panel.startDecision('confirm');
    expect(panel.data.view.kind).toBe('current-pending-unavailable');
    expect(panel.data.view).not.toHaveProperty('recordedConstraintNote');
    expect(panel.data.view).not.toHaveProperty('canConfirm');
    expect(bindCaregiverPlanReceipt(ctx,locator).receipt).toBeUndefined();
    expect(calls.filter(c=>c.path===planPath).map(c=>c.query)).toEqual(['?view=CURRENT_PENDING_CONFIRMATION']);
    expect(calls.every(c=>c.method==='GET')).toBe(true);
    panel.returnToPlanEntry();await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    expect(calls.filter(c=>c.path===pendingPath)).toHaveLength(2);
    panel.clear();
  }finally{vi.unstubAllGlobals();}
});

it.each([401,404,409,500])('pending strict HTTP %s only expires current session for actual 401',async status=>{
  const{readCurrentOwnPendingConfirmation}=await import('../../apps/miniprogram/pages/action-feedback/current-plan-return');
  const{createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
  const {transport,calls}=server({['GET '+pendingPath]:[200,pendingReference,pendingHeaders],
    ['GET '+planPath]:[status,{code:status===401?'UNAUTHENTICATED':status===404?'CASE_NOT_FOUND':status===409?'STALE_CASE_VERSION':'INTERNAL_ERROR',message:'synthetic refusal'}]});
  const owner=createRequestOwner(),expired=vi.fn(()=>owner.cancel());
  const result=await readCurrentOwnPendingConfirmation(transport,context,locator,owner.signal,expired);
  expect(result.kind).not.toBe('available');expect(result).not.toHaveProperty('draft');
  expect(expired).toHaveBeenCalledTimes(status===401?1:0);
  expect(calls.filter(c=>c.path===planPath).map(c=>c.query)).toEqual(['?view=CURRENT_PENDING_CONFIRMATION']);
  expect(calls.every(c=>c.method==='GET')).toBe(true);
});

it('pending recovery expires only the actual root handoff and preserves replaced sessions',async()=>{
  vi.resetModules();
  const {createFamilyEntryHost}=await import('../../apps/miniprogram/family-entry-host');
  const host=createFamilyEntryHost();let def;
  vi.stubGlobal('Component',x=>def=x);vi.stubGlobal('getApp',()=>host);
  try{
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const old={...context},next={...context,bearerToken:'new-synthetic-session'};
    const approval={ordinaryWechatLogin:'APPROVED_ACCOUNT_CREATION_OR_REUSE'};
    const entry=ctx=>({kind:'session',source:'ordinary',context:ctx,apiOrigin:'https://fixture.invalid',expiresAt:Date.now()+30000,reentryApproval:approval});
    const oldEntry=entry(old),nextEntry=entry(next);host.provideFamilyEntry(oldEntry);
    const base=server().transport;let resolveDelayed;
    const delayed={request(path,method,opts){if(path==='/api/v1/cases/{id}/plans/current-pending-confirmation')return new Promise(r=>{resolveDelayed=r});return base.request(path,method,opts)}};
    const panel={...def.methods,data:structuredClone(def.data),selectComponent:()=>undefined,setData(x,done){Object.assign(this.data,x);done?.()}};
    panel.configure(delayed,old,locator);await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    const ongoing=panel.openPendingConfirmation();await vi.waitFor(()=>expect(resolveDelayed).toBeTypeOf('function'));
    const {transport}=server({['GET '+pendingPath]:[401,{code:'UNAUTHENTICATED',message:'expired'}]});
    host.provideFamilyEntry(nextEntry);panel.configure(transport,next,locator);
    resolveDelayed({kind:'http',status:401,error:{code:'UNAUTHENTICATED',message:'late expiry'}});
    await ongoing;expect(host.readFamilyEntry()).toBe(nextEntry);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    await panel.openPendingConfirmation();
    expect(host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:nextEntry.apiOrigin,approval});
    expect(panel.data.view.kind).toBe('draft-session-expired');
    panel.clear();
  }finally{vi.unstubAllGlobals();}
});
