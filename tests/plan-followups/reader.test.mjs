import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { account, caseId, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { readCurrentConfirmedReturn, readPlanFollowups } from '../../apps/miniprogram/pages/plan-followups/reader';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';

const planId = 'f0000000-0000-4000-8000-000000000009';
const receipt = { id: planId, version: 1, contentHash: 'a'.repeat(64) };
const locator = { caseId, version: overview.version };
const casePath = '/api/v1/cases/' + caseId;
const planPath = '/api/v1/plans/' + planId;
const followupsPath = casePath + '/followups';
const plan = {
  ...receipt, caseId, caseVersion: locator.version, predecessorPlanVersionId: null,
  planFormat: 'ACTION_PLAN', status: 'DRAFT', reviewState: 'NEEDS_REVIEW', ownerPersonId: person,
  intervention: { caseId, caseVersion: locator.version, goal: { id: planId, version: 1 },
    release: { definitionId: planId, definitionVersion: 1, contentHash: receipt.contentHash },
    interventionInstanceId: planId, rationale: '隔离验证', reviewState: 'NEEDS_REVIEW' },
  goal: { goal: { id: planId, version: 1 }, formulation: { id: planId, version: 1 }, baselineRefs: [],
    targetDescription: '隔离目标', observationMethod: '隔离观察', observationWindow: '隔离窗口',
    protectiveConditions: ['隔离保护条件'], reviewPoint: '隔离回顾点', reviewState: 'NEEDS_REVIEW' },
  rationale: '隔离验证', reviewAt: date, tasks: [{ ownerPersonId: person, action: '隔离行动', triggerOrCadence: '隔离时机',
    observationMethod: '隔离观察', supportOrBarrierPlan: '隔离预案', requiredCollaboratorPersonIds: [] }],
  followup: null, reviewConditions: [], adjustConditions: [], pauseConditions: [], safetyConditions: [], confirmation: null,
};
const row = { id: planId, planVersionId: planId, revision: 1, reviewAt: date, trackingMode: 'USER_INITIATED_RETURN' };
const cancelled = { ...row, id: caseId, status: 'CANCELLED', cancelledAt: date };
const scheduled = { ...row, status: 'SCHEDULED', cancelledAt: null };

function server(overrides = {}) {
  const calls = [];
  const replies = {
    '/api/v1/me': [200, { account: { id: account, createdAt: date, status: 'ACTIVE' },
      person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    '/api/v1/families/current': [200, { id: family, createdAt: date, isManager: true }],
    '/api/v1/cases': [200, { items: [overview] }],
    [casePath]: [200, overview],
    [planPath]: [200, plan],
    [followupsPath]: [200, { planVersionId: planId, items: [scheduled, cancelled] }],
    ...overrides,
  };
  return { calls, transport: createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(request) {
    const url = new URL(request.url);
    calls.push([request.method, url.pathname, url.search]);
    const fixture = replies[url.pathname + url.search] ?? replies[url.pathname];
    const reply = typeof fixture === 'function' ? fixture() : fixture;
    queueMicrotask(() => reply
      ? request.success({ statusCode: reply[0], header: { 'content-type': 'application/json', ...reply[2] }, data: JSON.stringify(reply[1]) })
      : request.fail({ errMsg: 'isolated network interruption' }));
    return { abort() {} };
  } } }) };
}

it('re-reads the authorised case and exact plan before fetching schedule and cancellation records', async () => {
  const { transport, calls } = server();
  const view = await readPlanFollowups(transport, testReadContext, locator, receipt);
  expect(view).toMatchObject({ kind: 'records', items: [
    { status: 'SCHEDULED', cancelledAt: null }, { status: 'CANCELLED', cancelledAt: expect.any(String) },
  ] });
  expect(calls.slice(-3)).toEqual([
    ['GET', casePath, ''], ['GET', planPath, ''], ['GET', followupsPath, '?planVersionId=' + planId],
  ]);
  expect(calls.every(([method]) => method === 'GET')).toBe(true);
});

it.each([
  ['empty', { [followupsPath]: [200, { planVersionId: planId, items: [] }] }],
  ['denied', { [planPath]: [404, { code: 'NOT_FOUND', message: 'Unavailable' }] }],
  ['failed', { [followupsPath]: null }],
  ['changed', { [planPath]: [200, { ...plan, version: 2 }] }],
  ['failed', { [followupsPath]: [200, { planVersionId: planId, items: [{ ...scheduled, planVersionId: caseId }] }] }],
])('shows %s without substituting records from another plan', async (kind, overrides) => {
  const { transport, calls } = server(overrides);
  expect(await readPlanFollowups(transport, testReadContext, locator, receipt)).toEqual({ kind });
  if (kind === 'changed' || kind === 'denied') expect(calls.some(([, path]) => path === followupsPath)).toBe(false);
});

it('waits for the native tap, allows re-read, and clears stale results on hide or receipt revocation', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  try {
    await import('../../apps/miniprogram/pages/plan-followups/index');
    const { bindCaregiverPlanReceipt, clearCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
    const slot = bindCaregiverPlanReceipt(testReadContext, locator);
    const { transport, calls } = server();
    const component = {
      ...registration.methods, data: registration.data, triggerEvent: vi.fn(),
      setData(update) { this.data = { ...this.data, ...update }; },
    };
    component.configure(transport, testReadContext, locator, slot);
    expect(component.data.view.kind).toBe('hidden');
    slot.save(receipt);
    component.configure(transport, testReadContext, locator, slot);
    expect(component.data.view.kind).toBe('ready');
    expect(calls).toEqual([]);
    await component.openFollowups();
    expect(component.data.view.kind).toBe('records');
    component.openDuePlan({ currentTarget: { dataset: { id: cancelled.id } } });
    expect(component.triggerEvent).not.toHaveBeenCalled();
    component.openDuePlan({ currentTarget: { dataset: { id: scheduled.id } } });
    expect(component.triggerEvent).toHaveBeenCalledExactlyOnceWith('opendueplan');

    const reload = component.openFollowups();
    registration.pageLifetimes.hide.call(component);
    await reload;
    expect(component.data.view.kind).toBe('hidden');
    component.configure(transport, testReadContext, locator, slot);
    const revokedRead = component.openFollowups();
    clearCaregiverPlanReceipt();
    await revokedRead;
    expect(component.data.view).toEqual({ kind: 'denied' });
    expect(calls.filter(([, path]) => path === followupsPath)).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

const projected = {
  view: 'CURRENT_CONFIRMED_RETURN', state: 'SCHEDULED', dueAt: '2026-01-15T18:30:00.000000Z',
  timezone: 'Asia/Kolkata', trackingMode: 'USER_INITIATED_RETURN',
};

it.each([
  [projected, { kind: 'current-return', status: 'SCHEDULED', time: expect.stringMatching(/2026.*01.*16.*00:00/),
    timezone: 'Asia/Kolkata', utcFallback: false }],
  [{ ...projected, state: 'CANCELLED' }, { kind: 'current-return', status: 'CANCELLED', due: false }],
  [{ view: projected.view, state: 'UNAVAILABLE' }, { kind: 'current-unavailable' }],
])('reads the case-only projection without resolving or inventing a plan (%j)', async (payload, expected) => {
  const { transport, calls } = server({ [followupsPath]: [200, payload] });
  const owner = createRequestOwner();
  expect(await readCurrentConfirmedReturn(transport, testReadContext, locator, owner.signal)).toMatchObject(expected);
  expect(calls).toEqual([
    ['GET', followupsPath, '?view=CURRENT_CONFIRMED_RETURN'],
    ['GET', '/api/v1/me', ''], ['GET', '/api/v1/families/current', ''], ['GET', '/api/v1/cases', ''],
  ]);
});

it.each([
  [{ '/api/v1/me': [401, { code: 'UNAUTHENTICATED', message: 'Expired' }] }, 'denied'],
  [{ '/api/v1/cases': [200, { items: [{ ...overview, id: planId }] }] }, 'changed'],
])('drops a received arrangement after current Case or session changes', async (overrides, kind) => {
  const { transport } = server({ [followupsPath]: [200, projected], ...overrides });
  const owner = createRequestOwner();
  expect(await readCurrentConfirmedReturn(transport, testReadContext, locator, owner.signal)).toEqual({ kind });
});

it.each([
  [[401, { code: 'UNAUTHENTICATED', message: 'Expired' }], { kind: 'denied' }],
  [[404, { code: 'NOT_FOUND', message: 'Unavailable' }], { kind: 'denied' }],
  [[500, { code: 'INTERNAL_ERROR', message: 'Synthetic failure' }], {
    kind: 'current-return', status: 'SCHEDULED', timezone: projected.timezone, reviewCheckFailed: true,
  }],
  [[200, { view: 'WRONG', state: 'UNAVAILABLE' }], {
    kind: 'current-return', status: 'SCHEDULED', timezone: projected.timezone, reviewCheckFailed: true,
  }],
  [[200, { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'UNAVAILABLE' }, { ETag: `"case-v${locator.version}"` }],
    { kind: 'current-return', status: 'SCHEDULED', timezone: projected.timezone }],
  [[200, { ...projected, view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', planVersionId: planId,
    dueAt: '2026-03-08T08:30:00.999999Z', timezone: 'Pacific/Auckland' }, { ETag: `"case-v${locator.version + 2}"` }],
  { kind: 'changed' }],
])('preserves later review-entry access decisions without offering a review (%j)', async (later, expected) => {
  const { transport, calls } = server({
    [followupsPath]: [200, projected],
    [followupsPath + '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY']: later,
  });
  const offerReview = vi.fn();
  const result = await readCurrentConfirmedReturn(transport, testReadContext, locator, createRequestOwner().signal, offerReview);
  if (expected.kind === 'current-return') expect(result).toMatchObject(expected);
  else expect(result).toEqual(expected);
  expect(offerReview).not.toHaveBeenCalled();
  expect(calls.at(-1)).toEqual(['GET', followupsPath, '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY']);
});

it('rereads the authorized schedule and review entry when the first eligibility check fails', async () => {
  vi.resetModules();
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  try {
    await import('../../apps/miniprogram/pages/plan-followups/index');
    let attempt = 0;
    const { transport, calls } = server({
      [followupsPath]: [200, projected],
      [followupsPath + '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY']: () => ++attempt === 1
        ? [500, { code: 'INTERNAL_ERROR', message: 'Synthetic failure' }]
        : [200, { ...projected, view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', planVersionId: planId },
          { ETag: `"case-v${locator.version}"` }],
    });
    const component = { ...definition.methods, data: { ...definition.data }, triggerEvent: vi.fn(),
      setData(update) { this.data = { ...this.data, ...update }; } };
    component.configure(transport, testReadContext, locator);
    await component.openFollowups();
    expect(component.data).toMatchObject({ view: { kind: 'current-return', reviewCheckFailed: true }, mayReturnToReview: false });
    await component.openFollowups();
    expect(component.data).toMatchObject({ view: { kind: 'current-return', status: 'SCHEDULED' }, mayReturnToReview: true });
    expect(component.data.view).not.toHaveProperty('reviewCheckFailed');
    expect(calls.filter(([, path]) => path === followupsPath).map(([, , query]) => query)).toEqual([
      '?view=CURRENT_CONFIRMED_RETURN', '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY',
      '?view=CURRENT_CONFIRMED_RETURN', '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY',
    ]);
    expect(calls.every(([method]) => method === 'GET')).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps the original 091 appointment visible without offering or writing OPEN for a hidden reservation', async () => {
  vi.resetModules();
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  try {
    await import('../../apps/miniprogram/pages/plan-followups/index');
    const { transport, calls } = server({
      [followupsPath]: [200, projected],
      [followupsPath + '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY']: [200,
        { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'UNAVAILABLE' }, { ETag: '"case-v' + locator.version + '"' }],
    });
    const component = { ...definition.methods, data: { ...definition.data }, triggerEvent: vi.fn(),
      setData(update) { this.data = { ...this.data, ...update }; } };
    component.configure(transport, testReadContext, locator);
    await component.openFollowups();
    expect(component.data).toMatchObject({ view: { kind: 'current-return', status: 'SCHEDULED',
      timezone: projected.timezone, time: expect.stringMatching(/2026.*01.*16.*00:00/) }, mayReturnToReview: false });
    expect(component.data.view).not.toHaveProperty('reviewCheckFailed');
    component.openScheduledReview();
    expect(component.triggerEvent).not.toHaveBeenCalled();
    expect(calls.every(([method]) => method === 'GET')).toBe(true);
    expect(calls.some(([, path]) => path.endsWith('/reviews') || path.includes('/plans/'))).toBe(false);
    component.clear();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps the original time zone label and clears the clock when no visit is readable', async ({ onTestFinished }) => {
  vi.resetModules();
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  let component;
  vi.stubGlobal('Component', definition => { component = definition; });
  await import('../../apps/miniprogram/pages/plan-followups/index');
  const panel = { setData(change) { this.stamp = change.visitStamp; } };
  const show = view => component.observers.view.call(panel, view);
  const current = { kind: 'current-return', timezone: 'Asia/Kolkata', time: '2026/01/16 00:00' };
  show(current);
  expect(panel.stamp).toEqual({ date: '2026/01/16', clock: '00:00' });
  expect(current.timezone).toBe('Asia/Kolkata');
  show({ kind: 'denied' });
  expect(panel.stamp).toBeNull();
  show({ ...current, time: 'alternate localized format' });
  expect(panel.stamp).toBeNull();
  show({ ...current, time: '2026-01-15 18:30', utcFallback: true });
  expect(panel.stamp).toEqual({ date: '2026-01-15', clock: '18:30' });
  show({ kind: 'hidden' });
  expect(panel.stamp).toBeNull();
});

it('retries a failed initial case-only return read via the wired button and separates scheduled and cancelled guidance', async ({ onTestFinished }) => {
  const template = readFileSync(new URL('../../apps/miniprogram/pages/plan-followups/index.wxml', import.meta.url), 'utf8');
  const retryMatch = template.match(/<button\b[^>]*wx:if="\{\{caseOnly && view\.kind === 'failed'\}\}"[^>]*bindtap="(\w+)"[^>]*>/);
  expect(retryMatch?.[1]).toBe('openFollowups');
  const retryMethod = retryMatch[1];
  expect(template).toMatch(/<view wx:elif="\{\{view\.kind === 'failed'\}\}"[^>]*>回访记录读取失败，请重试。<\/view>\s*<view wx:elif="\{\{view\.kind === 'empty'\}\}"/);
  expect(template).toContain('wx:if="{{!caseOnly && (view.kind === \'records\' || view.kind === \'empty\' || view.kind === \'failed\')}}"');
  expect(template).toContain('wx:if="{{view.reviewCheckFailed && !exportView}}" bindtap="openFollowups"');

  const scheduledCopy = template.match(/<block wx:if="\{\{view\.status === 'SCHEDULED'\}\}">([\s\S]*?)<\/block>/)?.[1];
  const cancelledCopy = template.match(/<view wx:elif="\{\{view\.status === 'CANCELLED'\}\}"[^>]*>([\s\S]*?)<\/view>/)?.[1];
  expect(scheduledCopy).toMatch(/自行返回/);
  expect(scheduledCopy).toMatch(/无法确认.*提醒/);
  expect(scheduledCopy).toMatch(/进展/);
  expect(cancelledCopy).toMatch(/已取消/);
  expect(cancelledCopy).toMatch(/原.*时间/);
  expect(cancelledCopy).toMatch(/进展/);
  expect(cancelledCopy).not.toMatch(/按原时间|届时|到期|提醒/);

  vi.resetModules();
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  await import('../../apps/miniprogram/pages/plan-followups/index');

  let attempt = 0;
  const { transport, calls } = server({
    [followupsPath + '?view=CURRENT_CONFIRMED_RETURN']: () => (++attempt === 2 ? [200, projected] : null),
    [followupsPath + '?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY']: [200,
      { ...projected, view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', planVersionId: planId },
      { ETag: `"case-v${locator.version}"` }],
  });
  const component = {
    ...definition.methods,
    data: { ...definition.data },
    triggerEvent: vi.fn(),
    setData(update) {
      this.data = { ...this.data, ...update };
      if ('view' in update) definition.observers.view.call(this, update.view);
    },
  };

  component.configure(transport, testReadContext, locator);
  expect(component.data).toMatchObject({ caseOnly: true, view: { kind: 'ready' } });

  await component[retryMethod]();
  expect(component.data).toMatchObject({
    caseOnly: true, view: { kind: 'failed' }, visitStamp: null, mayReturnToReview: false, mayExport: false,
  });
  expect(component.data.view).toEqual({ kind: 'failed' });
  expect(calls).toEqual([['GET', followupsPath, '?view=CURRENT_CONFIRMED_RETURN']]);

  await new Promise(resolve => setTimeout(resolve, 0));
  expect(calls).toHaveLength(1);

  await component[retryMethod]();
  expect(component.data).toMatchObject({
    caseOnly: true,
    view: { kind: 'current-return', status: 'SCHEDULED', timezone: projected.timezone,
      time: expect.stringMatching(/2026.*01.*16.*00:00/), utcFallback: false },
    visitStamp: { date: expect.stringMatching(/2026.*01.*16/), clock: '00:00' },
    mayReturnToReview: true,
    mayExport: true,
  });

  const retryFail = component[retryMethod]();
  expect(component.data).toMatchObject({ view: { kind: 'loading' }, visitStamp: null, mayReturnToReview: false, mayExport: false });
  await component[retryMethod]();
  await retryFail;
  expect(component.data).toMatchObject({ view: { kind: 'failed' }, visitStamp: null, mayReturnToReview: false, mayExport: false });
  expect(component.data.view).toEqual({ kind: 'failed' });
  component.openScheduledReview();
  expect(component.triggerEvent).not.toHaveBeenCalled();

  await new Promise(resolve => setTimeout(resolve, 0));
  expect(calls.filter(([, path, query]) => path === followupsPath && query === '?view=CURRENT_CONFIRMED_RETURN')).toHaveLength(3);
  expect(calls.every(([method]) => method === 'GET')).toBe(true);
  component.clear();
});

const confirmedPath = followupsPath + '?view=CURRENT_CONFIRMED_RETURN';
const resumedPath = followupsPath + '?view=CURRENT_RESUMED_RETURN';
const oldUnavailable = { view: 'CURRENT_CONFIRMED_RETURN', state: 'UNAVAILABLE' };
const noResumed = { view: 'CURRENT_RESUMED_RETURN', state: 'UNAVAILABLE' };
const resumed = { view: 'CURRENT_RESUMED_RETURN', state: 'SCHEDULED', dueAt: '2027-01-15T19:30:00.123456Z',
  timezone: 'Asia/Kathmandu', trackingMode: 'USER_INITIATED_RETURN' };
const noStore = { 'cache-control': 'no-store' };
const executionCase = { ...overview, status: 'OPEN', phase: 'EXECUTION' };
async function resumedPanel(replies = {}, customTransport) {
  vi.resetModules();
  let def, hostDefinition;
  vi.stubGlobal('Component', d => { def = d; });
  vi.stubGlobal('Page', d => { hostDefinition = d; });
  try {
    await import('../../apps/miniprogram/pages/family-entry/index');
    await import('../../apps/miniprogram/pages/plan-followups/index');
  } finally { vi.unstubAllGlobals(); }
  const { transport, calls } = server({
    '/api/v1/cases': [200, { items: [executionCase] }], [confirmedPath]: [200, oldUnavailable],
    [resumedPath]: [200, resumed, noStore], ...replies,
  });
  const activeTransport = customTransport ? customTransport(transport) : transport;
  const expire = vi.fn(); const panel = { ...def.methods, triggerEvent: vi.fn(), data: structuredClone(def.data),
    setData(change) { Object.assign(this.data, change); if ('view' in change) def.observers.view.call(this, change.view); } };
  panel.configure(activeTransport, testReadContext, locator, undefined, expire);
  return { panel, calls, expire, transport: activeTransport, hostDefinition };
}

it('the actual resumed panel uses the original microsecond instant and zone without taking review, export or reminder privileges', async () => {
  let reply = [200, resumed, noStore];
  const { panel, calls } = await resumedPanel({ [resumedPath]: () => reply });
  await panel.openFollowups();
  expect(panel.data.view).toMatchObject({ kind: 'resumed-return', status: 'SCHEDULED', dueAt: resumed.dueAt,
    timezone: resumed.timezone, time: expect.stringMatching(/2027.*01.*16.*01:15/), trackingMode: 'USER_INITIATED_RETURN' });
  expect(panel.data.visitStamp.clock).toBe('01:15');
  const tmpl = readFileSync(new URL('../../apps/miniprogram/pages/plan-followups/index.wxml', import.meta.url), 'utf8');
  expect(tmpl).toContain("view.kind === 'current-return' || view.kind === 'resumed-return'");
  expect(tmpl).toContain('恢复计划时约定的回访');
  expect(tmpl).toContain('{{view.timezone}}');
  expect(tmpl).toMatch(/自行返回/);
  expect(panel.data).toMatchObject({ mayReturnToReview: false, mayExport: false });
  await panel.chooseExport(); panel.openScheduledReview(); expect(panel.triggerEvent).not.toHaveBeenCalled();
  expect(calls.filter(([,p])=>p===followupsPath).map(r=>r[2])).toEqual(['?view=CURRENT_CONFIRMED_RETURN','?view=CURRENT_RESUMED_RETURN']);
  expect(calls.every(([method])=>method==='GET')).toBe(true);
  reply = [200, noResumed, noStore];
  await panel.openFollowups();
  expect(panel.data).toMatchObject({ view: {kind:'current-unavailable'}, visitStamp:null, mayExport:false, mayReturnToReview:false });
  expect(panel.data.view).toEqual({kind:'current-unavailable'});
});

it.each([
  [[200, { ...projected, state:'CANCELLED' }], 'current-return'], [[200, projected], 'current-return'],
  [[401, {code:'UNAUTHENTICATED',message:'Expired'}], 'denied'], [[404,{code:'NOT_FOUND',message:'Unavailable'}],'denied'],
  [[500,{code:'INTERNAL_ERROR',message:'Failed'}],'failed'], [[200, noResumed], 'failed'],
])('never probes the resumed selector after a recognized CONTINUE or an untrusted first read %#', async (reply, kind) => {
  const { panel, calls } = await resumedPanel({ [confirmedPath]:reply,
    [followupsPath+'?view=CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY']:[200,{view:'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY',state:'UNAVAILABLE'},{etag:'"case-v'+locator.version+'"'}] });
  await panel.openFollowups(); expect(panel.data.view.kind).toBe(kind);
  expect(calls.some(r=>r[2]==='?view=CURRENT_RESUMED_RETURN')).toBe(false);
});

it.each([
  [[200, resumed, {}], 'failed', 0], [[200, projected, noStore], 'failed', 0],
  [[401,{code:'UNAUTHENTICATED',message:'Expired'}],'denied',1], [[404,{code:'NOT_FOUND',message:'Unavailable'}],'denied',0],
  [[409,{code:'CONFLICT',message:'Changed'}],'conflict',0], [[403,{code:'FORBIDDEN',message:'Denied'}],'failed',0],
  [[503,{code:'UNAVAILABLE',message:'Failed'}],'failed',0],
])('keeps inaccessible or broken resumed reads separate from absence and only expires the true current 401 %#', async (reply, kind, expired) => {
  const { panel, expire } = await resumedPanel({ [resumedPath]:reply }); await panel.openFollowups();
  expect(panel.data.view).toEqual({kind}); expect(panel.data.visitStamp).toBeNull();
  expect(expire).toHaveBeenCalledTimes(expired); expect(panel.data.mayExport).toBe(false);
});

it.each(['switch','new version','hold','closed'])('does not publish a delayed date when the authorized primary context changes: %s',async event=>{
  let reads=0;const another=event==='switch'?{...executionCase,id:planId}:event==='new version'?{...executionCase,version:locator.version+1}
    :{...executionCase,status:event==='hold'?'SAFETY_HOLD':'CLOSED'};
  const {panel}=await resumedPanel({'/api/v1/cases':()=>[200,{items:[++reads===1?executionCase:another]}]});
  await panel.openFollowups(); expect(panel.data.view).toEqual({kind:'changed'});expect(panel.data.visitStamp).toBeNull();
});

it('an old late 401 cannot clear the replacement binding; restricted reading never broadens to RESUME',async()=>{
  let release,started;const deferred=new Promise(r=>{release=r;});const seen=new Promise(r=>{started=r;});
  const {panel,calls,expire,transport}=await resumedPanel({},raw=>({ request(path,method,opts){
    if(opts?.query?.view==='CURRENT_RESUMED_RETURN'){started();return deferred;}return raw.request(path,method,opts);
  }}));
  const pending=panel.openFollowups();await seen;
  panel.configure(transport,{...testReadContext,readOnly:true,bearerToken:'new-isolated-session'},locator,undefined,expire);
  release({kind:'http',status:401,error:{code:'UNAUTHENTICATED',message:'Expired'}});await pending;
  expect(panel.data.view).toEqual({kind:'ready'});expect(expire).not.toHaveBeenCalled();
  await panel.openFollowups();expect(panel.data.view).toEqual({kind:'current-unavailable'});
  expect(calls.some(r=>r[2]==='?view=CURRENT_RESUMED_RETURN')).toBe(false);
});

it('the ordinary native host wires a current resumed 401 to retirement of that exact app-owned session',async({onTestFinished})=>{
  const {panel,transport,hostDefinition}=await resumedPanel({[resumedPath]:[401,{code:'UNAUTHENTICATED',message:'Expired'}]});
  const {createFamilyEntryHost}=await import('../../apps/miniprogram/family-entry-host');
  const handoff=createFamilyEntryHost();vi.stubGlobal('getApp',()=>handoff);onTestFinished(()=>vi.unstubAllGlobals());
  const session={kind:'session',source:'ordinary',context:testReadContext,expiresAt:Date.now()+60000,apiOrigin:'https://fixture.invalid'};handoff.provideFamilyEntry(session);
  let settled;const open=panel.openFollowups;panel.openFollowups=function(){settled=open.call(this);return settled;};
  const host={...hostDefinition,runtimeEntry:session,connectedContext:testReadContext,connectedTransport:transport,
    data:{...structuredClone(hostDefinition.data),entry:{kind:'mine'}},
    connectedComponent:id=>id==='#my-followups'?panel:undefined,scrollToStart(){},
    connectJourney(){this.connectedContext=undefined;panel.clear();},setData(change,after){Object.assign(this.data,change);after?.call(this);}};
  await host.openMyFollowups();expect(settled).toBeDefined();await settled;
  expect(handoff.readFamilyEntry()).toBeUndefined();expect(host.runtimeEntry).toBeUndefined();expect(host.connectedContext).toBeUndefined();
  expect(host.data.sessionNotice).toMatch(/失效/);expect(panel.data.view.kind).toBe('hidden');
});
