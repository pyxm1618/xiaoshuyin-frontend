import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';

const origin = 'https://isolated.invalid';
const id = n => '78800000-0000-4000-8000-' + String(n).padStart(12, '0');
const date = '2026-12-10T00:00:00Z';
const context = { accountId: id(1), personId: id(2), familyId: id(3), bearerToken: 'synthetic-session' };
const record = { id: id(4), version: 1, primary: true, status: 'OPEN', phase: 'PLANNING', createdAt: date, updatedAt: date };
const detailPath = '/api/v1/cases/' + record.id;
const summaryPath = detailPath + '/return-summary';
const preparationPath = detailPath + '/scene/nodes/A3001';
const communicationNode = { nodeCode: 'A3001', sourceNodeCode: 'A3001', status: 'AVAILABLE', revision: 1,
  branchReasonCodes: [], inputRefs: [], outputRefs: [], enteredAt: date, completedAt: null };
const communication = {
  targetPersonId: context.personId, caseId: record.id, caseVersion: record.version, sceneCode: 'DIGITAL_USE',
  scenePackageVersion: 'v1', node: communicationNode, activeNodes: [communicationNode], artifacts: [],
  reachableNodes: [{ nodeCode: 'A3001', sourceNodeCode: 'A3001', entryModes: ['USER_INITIATED'],
    interactionRefs: [], outputRefs: [], helpOrReentryRefs: [], reasonCode: 'ISOLATED' }],
  targetSelectionRevision: 1, targets: [], targetCatalog: null, routeReasonCode: null, recovery: null,
  downstream: { routeIntent: null, available: false, reasonCode: null },
  content: { nodeCode: 'A3001', contentVersion: 'isolated', availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
    provenance: { authorityDocument: 'isolated', authorityDocumentVersion: 'isolated', sourceBlob: 'a'.repeat(40),
      sectionHeading: '隔离验证', contentVersion: 'isolated' }, body: '隔离服务端披露的沟通准备正文', question: null, missing: [] },
};

function fixture() {
  const calls = [];
  const delayed = new Map();
  const replies = {
    '/api/v1/service-entry': [200, { contentVersion: 'synthetic', serviceScope: '合成', aiDisclosure: '合成',
      availability: { status: 'UNAVAILABLE', reason: 'SERVICE_OPENING_NOT_VERIFIED' },
      necessaryAuthorization: { status: 'UNAVAILABLE', reason: 'ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED' } }],
    '/api/v1/me': [200, { account: { id: context.accountId, status: 'ACTIVE', createdAt: date },
      person: { id: context.personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    '/api/v1/families/current': [200, { id: context.familyId, isManager: true, displayName: '合成家庭', createdAt: date }],
    '/api/v1/cases': [200, { items: [record] }],
    [detailPath]: [200, record],
    [detailPath + '/plans/current-draft']: [200, { state: 'UNAVAILABLE' },
      { ETag: '"case-v' + record.version + '"', 'Cache-Control': 'no-store' }],
    [summaryPath]: [200, { case: record, understanding: { state: 'UNAVAILABLE' },
      scene: { state: 'UNAVAILABLE' }, comparison: { state: 'UNKNOWN' }, actions: { state: 'UNKNOWN' },
      safety: { state: 'UNAVAILABLE' }, support: { state: 'UNAVAILABLE' } }],
    [detailPath + '/messages']: [201, { id: id(5), caseId: record.id, recordedAt: date }],
    [detailPath + '/messages/initial-statement-receipt']: [200, { receipt: { id: id(5), caseId: record.id, recordedAt: date } }],
    [preparationPath]: [200, communication],
    '/api/v1/auth/logout': [204],
  };
  const platform = { request(options) {
    const path = new URL(options.url).pathname;
    calls.push({ path, method: options.method, headers: options.header, payload: options.data });
    const response = replies[path];
    const complete = () => response
      ? options.success({ statusCode: response[0], data: response.length > 1 ? JSON.stringify(response[1]) : '',
        header: response.length > 1 ? { 'content-type': 'application/json', ...response[2] } : {} })
      : options.fail({ errMsg: 'request:fail isolated' });
    if (delayed.has(path)) delayed.set(path, complete);
    else queueMicrotask(complete);
    return { abort() {} };
  } };
  const transport = createTransport({ baseUrl: origin, platform });
  return { calls, replies, delayed, platform, transport };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });


async function mount(platform) {
  let app, page;
  const definitions = [];
  vi.stubGlobal('App', definition => { app = definition; });
  vi.stubGlobal('Page', definition => { page = definition; });
  vi.stubGlobal('Component', definition => definitions.push(definition));
  vi.stubGlobal('getApp', () => app);
  vi.stubGlobal('wx', { ...platform, getExtConfigSync: () => ({ xiaoshuyinApiOrigin: origin }),
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/app');
  await import('../../apps/miniprogram/pages/family-entry/index');
  await import('../../apps/miniprogram/pages/initial-statement/index');
  await import('../../apps/miniprogram/pages/action-feedback/index');
  await import('../../apps/miniprogram/pages/action-feedback/preparation');
  await import('../../apps/miniprogram/pages/action-feedback/selection');
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const dataMethods = definition => ({ data: structuredClone(definition.data), setData(update, ready) {
    this.data = { ...this.data, ...update };
    ready?.();
  } });
  const component = (index, children = {}) => ({ ...definitions[index].methods,
    ...dataMethods(definitions[index]), selectComponent: name => children[name] });
  const preparation = component(2);
  const selection = component(3);
  const alliance = component(1, { '#alliance-preparation': preparation, '#alliance-selection': selection });
  const plan = component(4);
  const children = { '#initial-statement': component(0), '#action-feedback': alliance, '#caregiver-plan': plan };
  const parent = { ...page, ...dataMethods(page), selectComponent: name => children[name] };
  parent.onShow();
  return { app, parent, alliance, preparation, selection, plan, stop() { parent.onUnload(); } };
}

const progress = parent => parent.selectSection({ currentTarget: { dataset: { section: 'progress' } } });

const entry = scope => ({ kind: 'session', source: scope.readOnly ? 'restricted' : 'ordinary',
  context: scope, apiOrigin: origin, expiresAt: Date.now() + 60_000 });

it('opens the registered plan and alliance leaves on ordinary current progress and clears them on Safety and logout', async () => {
  const template = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  expect(template).toContain('data-section="progress" bindtap="selectSection"');
  expect(template).toContain('id="caregiver-plan"');
  expect(template).toContain('id="action-feedback"');
  const { platform, calls, replies } = fixture();
  const { app, parent, alliance, preparation, selection, plan, stop } = await mount(platform);
  try {
    const session = entry(context);
    const configurePlan = vi.spyOn(plan, 'configure');
    app.provideFamilyEntry(session);
    await vi.waitFor(() => expect(parent.data.entry.kind).toBe('current'));
    expect(plan.data.view.kind).toBe('hidden');
    progress(parent);
    await vi.waitFor(() => expect(parent.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
    for (const panel of [plan, alliance, preparation, selection]) expect(panel.data.view.kind).toBe('ready');
    await preparation.openPreparation({ currentTarget: { dataset: { node: 'A3001' } } });
    expect(preparation.data.view).toMatchObject({ kind: 'step', node: 'A3001', revision: 1,
      body: communication.content.body, maySubmit: true });
    expect(calls.some(call => call.path === preparationPath)).toBe(true);
    const beforeView = calls.length;
    await plan.loadPlan();
    expect(plan.data.view.kind).toBe('current-draft-unavailable');
    expect(plan.data.mayCreate).toBe(false);
    expect(calls.slice(beforeView).some(call => call.path === detailPath + '/plans/current-draft')).toBe(true);
    expect(calls.slice(beforeView).some(call => call.path.endsWith('/goals/current') || call.path.endsWith('/interventions') || call.method !== 'GET')).toBe(false);
    plan.returnToPlanEntry();
    await vi.waitFor(() => expect(plan.data.mayOpenPlanning).toBe(true));
    await plan.beginPlanning();
    expect(calls.some(call => call.path === detailPath + '/goals/current')).toBe(true);
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    const firstScope = configurePlan.mock.calls[0][1];
    parent.onHide();
    app.provideFamilyEntry(session);
    parent.onShow();
    await vi.waitFor(() => expect(parent.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
    await vi.waitFor(() => expect(plan.data.view.kind).toBe('ready'));
    expect(configurePlan.mock.calls.at(-1)[1]).toBe(firstScope);

    const stopped = { ...record, status: 'SAFETY_HOLD' };
    replies['/api/v1/cases'] = [200, { items: [stopped] }];
    replies[detailPath] = [200, stopped];
    replies[summaryPath][1].case = stopped;
    parent.refreshEntry();
    await vi.waitFor(() => expect(parent.data.entry.kind).toBe('safety'));
    for (const panel of [plan, alliance, preparation, selection]) expect(panel.data.view.kind).toBe('hidden');
    await parent.logOut();
    await vi.waitFor(() => expect(parent.data.entry.kind).toBe('unavailable'));
  } finally { stop(); }
});

it('notifies preparation to dismiss a transient hint only on a bound transition away, preserving the draft', async () => {
  const { platform, calls } = fixture();
  const { app, parent, alliance, preparation, stop } = await mount(platform);
  const originalDismissHint = preparation.dismissHint;
  try {
    // Observe the public child seam only; the FE008 integration verifies the real dismiss/cancellation.
    const dismissHint = vi.fn(() => expect(alliance.data.view.panel).toBe('preparation'));
    preparation.dismissHint = dismissHint;
    alliance.showPanel('preparation');
    alliance.returnToAlliance();
    expect(dismissHint).not.toHaveBeenCalled();
    preparation.dismissHint = originalDismissHint;

    app.provideFamilyEntry(entry(context));
    await vi.waitFor(() => expect(parent.data.entry.kind).toBe('current'));
    progress(parent);
    await vi.waitFor(() => expect(parent.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
    parent.showChapter({ currentTarget: { dataset: { chapter: 'alliance' } } });
    expect(parent.data.chapter).toBe('alliance');
    preparation.dismissHint = dismissHint;
    alliance.showPanel('preparation');
    const answers = { ...preparation.data.answers, trustsAgreement: 'YES' };
    preparation.setData({ answers, assessing: true, questionIndex: 2 });
    const draft = structuredClone(preparation.data);
    const clear = vi.spyOn(preparation, 'clear');
    const before = calls.length;
    alliance.showPanel('preparation');
    expect(dismissHint).not.toHaveBeenCalled();
    parent.backToAlliance();
    expect(alliance.data.view.panel).toBe('menu');
    expect(dismissHint).toHaveBeenCalledTimes(1);
    expect(preparation.data).toEqual(draft);
    expect(clear).not.toHaveBeenCalled();
    alliance.showPanel('selection');
    alliance.showPanel('actions');
    expect(dismissHint).toHaveBeenCalledTimes(1);
    alliance.showPanel('preparation');
    alliance.showPanel('target');
    expect(dismissHint).toHaveBeenCalledTimes(2);
    expect(preparation.data).toEqual(draft);
    expect(clear).not.toHaveBeenCalled();
    // Older compatible or currently missing child: leaving still navigates.
    preparation.dismissHint = undefined;
    alliance.showPanel('preparation');
    alliance.returnToAlliance();
    expect(alliance.data.view.panel).toBe('menu');
    const selectComponent = alliance.selectComponent;
    alliance.selectComponent = () => undefined;
    alliance.showPanel('preparation');
    alliance.returnToAlliance();
    expect(alliance.data.view.panel).toBe('menu');
    alliance.selectComponent = selectComponent;
    expect(calls).toHaveLength(before);
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    expect(preparation.data).toEqual(draft);
    expect(clear).not.toHaveBeenCalled();
    // Restore the real leaf method before normal logout/lifecycle elsewhere.
    preparation.dismissHint = originalDismissHint;
    alliance.clear();
    expect(preparation.data.view.kind).toBe('hidden');
    expect(preparation.data.assessing).toBe(false);
  } finally {
    preparation.dismissHint = originalDismissHint;
    stop();
  }
});
