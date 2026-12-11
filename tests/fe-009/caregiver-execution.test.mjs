import { expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
const account = 'f0000000-0000-4000-8000-000000000001';
const person = 'f0000000-0000-4000-8000-000000000002';
const family = 'f0000000-0000-4000-8000-000000000003';
const caseId = 'f0000000-0000-4000-8000-000000000004';
const date = '2026-12-10T00:00:00Z';
const token = 'isolated-test-session';
const overview = { id: caseId, status: 'WAITING', phase: 'ASSESSMENT', primary: true, version: 2, createdAt: date, updatedAt: date };
const planningCase = { ...overview, phase: 'PLANNING', status: 'OPEN' };
const base = '/api/v1/cases/' + caseId;
const locator = { caseId, version: planningCase.version };
const context = { accountId: account, personId: person, familyId: family, bearerToken: token };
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
function server(overrides = {}) {
  const calls = [];
  const replies = {
    'GET /api/v1/me': [200, { account: { id: account, createdAt: date, status: 'ACTIVE' }, person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    'GET /api/v1/families/current': [200, { id: family, createdAt: date, isManager: true }],
    'GET /api/v1/cases': [200, { items: [planningCase] }],
    ['GET ' + base]: [200, planningCase],
    ['GET ' + base + '/goals/current']: [200, goalRead],
    ['GET ' + base + '/interventions']: [200, { caseId, caseVersion: locator.version, goal,
      options: [option], availability: 'AVAILABLE', reasonCode: null }],
    ['POST ' + base + '/interventions/ISOLATED/select']: [201, selection],
    ['POST ' + base + '/plans/propose']: [201, plan],
    ['GET ' + planPath]: [200, plan],
    ...overrides,
  };
  return { calls, transport: createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const path = new URL(request.url).pathname;
    calls.push({ path, method: request.method, header: request.header, body: request.data && JSON.parse(request.data) });
    const route = replies[request.method + ' ' + path];
    const result = typeof route === 'function' ? route() : route;
    queueMicrotask(() => result
      ? request.success({ statusCode: result[0], header: { 'content-type': 'application/json' }, data: JSON.stringify(result[1]) })
      : request.fail({ errMsg: 'isolated network interruption' }));
    return { abort() {} };
  } } }) };
}

const receipt = { id: planId, version: 1, contentHash: plan.contentHash };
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
