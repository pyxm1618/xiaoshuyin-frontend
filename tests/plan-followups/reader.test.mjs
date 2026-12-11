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
    const reply = replies[url.pathname];
    queueMicrotask(() => reply
      ? request.success({ statusCode: reply[0], header: { 'content-type': 'application/json' }, data: JSON.stringify(reply[1]) })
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
