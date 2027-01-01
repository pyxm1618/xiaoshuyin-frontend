import { expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { bindCaregiverPlanReceipt, clearCaregiverPlanReceipt } from '../../apps/miniprogram/pages/action-feedback/draft-receipt';
import { readPlanning, writeDraft, readDraft, readKnownPredecessor, submitPlanDecision } from '../../apps/miniprogram/pages/action-feedback/planning';

const account = 'f0000000-0000-4000-8000-000000000001';
const person = 'f0000000-0000-4000-8000-000000000002';
const family = 'f0000000-0000-4000-8000-000000000003';
const caseId = 'f0000000-0000-4000-8000-000000000004';
const date = '2026-12-10T00:00:00Z';
const testReadContext = { accountId: account, personId: person, familyId: family, bearerToken: 'isolated-family-session' };
const overview = { id: caseId, primary: true, version: 2, createdAt: date, updatedAt: date };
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
    const {pathname:path,search:query}=new URL(request.url);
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
    const mountPanel = () => ({
      ...registration.methods,
      data: registration.data,
      selectComponent: () => undefined,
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
    await panel.submitDraft({ detail: { value: {
      triggerOrCadence: ' 隔离时机 ', burden: '隔离负担', barrierPlan: '隔离预案',
    } } });
    expect(panel.data.view).toMatchObject({ kind: 'draft', version: 1, tasks: [{ action: '隔离行动' }] });
    const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    const receiptSlot = bindCaregiverPlanReceipt(context, locator);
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

it('stops before the catalog when the goal’s underlying formulation is unavailable or superseded', async () => {
  for (const currentFormulation of [{ state: 'UNAVAILABLE' }, { ...goalRead.currentFormulation, formulationVersion: 2 }]) {
    const { transport, calls } = server({ ['GET ' + base + '/goals/current']: [200, { ...goalRead, currentFormulation }, { 'Cache-Control': 'no-store' }] });
    expect(await readPlanning(transport, context, locator)).toMatchObject({ kind: 'goal', status: 'review',
      catalog: { kind: 'unavailable' } });
    expect(calls.some(call => call.path.endsWith('/interventions'))).toBe(false);
  }
});

it.each([
  { ['GET /api/v1/families/current']: [200, { id: family, createdAt: date, isManager: false }] },
  { ['GET ' + base]: [200, { ...planningCase, version: locator.version + 1 }] },
  { ['GET /api/v1/cases']: [200, { items: [{ ...planningCase, id: 'f0000000-0000-4000-8000-000000000020' }] }] },
  { ['GET /api/v1/cases']: [200, { items: [{ ...planningCase, status: 'SAFETY_HOLD' }] }],
    ['GET ' + base]: [200, { ...planningCase, status: 'SAFETY_HOLD' }] },
])('stops before goal, catalog or plan reads when authority or the exact Case fails', async replies => {
  const { transport, calls } = server(replies);
  expect(await readPlanning(transport, context, locator)).toEqual({ kind: 'unavailable' });
  expect(await readDraft(transport, context, locator, receipt)).toEqual({ kind: 'unavailable' });
  expect(calls.map(call => call.method).every(method => method === 'GET')).toBe(true);
  expect(calls.some(call => call.path.endsWith('/goals/current') || call.path === planPath)).toBe(false);
});

it('discards a late catalog and the old plan slot when a same-family session is replaced', async () => {
  vi.resetModules();
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  try {
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    const { transport, calls } = server();
    let finishCatalog;
    const delayed = { request(path, method, options) {
      if (!path.endsWith('/interventions')) return transport.request(path, method, options);
      return new Promise(resolve => { finishCatalog = () => resolve({ kind: 'data', status: 200, data: {
        caseId, caseVersion: locator.version, goal, options: [option], availability: 'AVAILABLE', reasonCode: null,
      } }); });
    } };
    const panel = { ...registration.methods, data: registration.data, selectComponent: () => undefined,
      setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } };
    const first = bindCaregiverPlanReceipt(context, locator);
    panel.configure(delayed, context, locator);
    await vi.waitFor(()=>expect(panel.data.mayOpenPlanning).toBe(true));
    const previous = panel.beginPlanning();
    await vi.waitFor(() => expect(finishCatalog).toBeTypeOf('function'));
    panel.configure(transport, { ...context, bearerToken: 'replacement-session' }, locator);
    finishCatalog();
    await previous;
    expect(first.current).toBe(false);
    expect(panel.data.view).toEqual({ kind: 'ready' });
    expect(calls.every(call => call.method === 'GET')).toBe(true);
  } finally { vi.unstubAllGlobals(); }
});
