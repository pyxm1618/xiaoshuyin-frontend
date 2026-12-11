import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { readCurrentProblem } from '../../apps/miniprogram/pages/current-problem/reader';

const origin = 'https://isolated.invalid';
const id = n => '78800000-0000-4000-8000-' + String(n).padStart(12, '0');
const date = '2026-12-10T00:00:00Z';
const context = { accountId: id(1), personId: id(2), familyId: id(3), bearerToken: 'synthetic-session' };
const record = { id: id(4), version: 1, primary: true, status: 'OPEN', phase: 'INTAKE', createdAt: date, updatedAt: date };
const detailPath = '/api/v1/cases/' + record.id;
const summaryPath = detailPath + '/return-summary';
const expected = ['/api/v1/me','/api/v1/families/current','/api/v1/cases', detailPath, summaryPath];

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
    [summaryPath]: [200, { case: record, understanding: { state: 'UNAVAILABLE' },
      scene: { state: 'UNAVAILABLE' }, comparison: { state: 'UNKNOWN' }, actions: { state: 'UNKNOWN' },
      safety: { state: 'UNAVAILABLE' }, support: { state: 'UNAVAILABLE' } }],
    [detailPath + '/messages']: [201, { id: id(5), caseId: record.id, recordedAt: date }],
    [detailPath + '/messages/initial-statement-receipt']: [200, { receipt: { id: id(5), caseId: record.id, recordedAt: date } }],
    '/api/v1/auth/logout': [204],
  };
  const platform = { request(options) {
    const path = new URL(options.url).pathname;
    calls.push({ path, method: options.method, headers: options.header, payload: options.data });
    const response = replies[path];
    const complete = () => response
      ? options.success({ statusCode: response[0], data: response.length > 1 ? JSON.stringify(response[1]) : '',
        header: response.length > 1 ? { 'content-type': 'application/json' } : {} })
      : options.fail({ errMsg: 'request:fail isolated' });
    if (delayed.has(path)) delayed.set(path, complete);
    else queueMicrotask(complete);
    return { abort() {} };
  } };
  const transport = createTransport({ baseUrl: origin, platform });
  return { calls, replies, delayed, platform, transport };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('reads exactly the five released GETs and retains the default unknown actions', async () => {
  const { transport, calls } = fixture();
  expect(await readCurrentProblem(transport, context, createRequestOwner().signal))
    .toMatchObject({ kind: 'current', locator: { caseId: record.id, version: 1 }, canOpenStatement: true,
      statusLabel: '处理中', phaseLabel: '初步了解', changes: [], support: [] });
  expect(calls.map(call => [call.method, call.path])).toEqual(expected.map(path => ['GET', path]));
});

it.each([
  ['no-current', '/api/v1/cases', [200, { items: [] }]],
  ['unknown', '/api/v1/cases', [200, { items: [record, { ...record, id: id(8) }] }]],
  ['changed', detailPath, [200, { ...record, version: 2 }]],
  ['unavailable', detailPath, [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }]],
  ['unknown', summaryPath, undefined],
])('preserves %s at %s without issuing a write', async (kind, path, response) => {
  const { transport, calls, replies } = fixture();
  replies[path] = response;
  expect(await readCurrentProblem(transport, context, createRequestOwner().signal)).toEqual({ kind });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('gives safety priority over ordinary actions and reads only disclosed support', async () => {
  const { transport, replies } = fixture();
  replies[summaryPath][1].safety = { state: 'AVAILABLE', value: { publicReason: '合成安全提示' } };
  replies[summaryPath][1].support = { state: 'AVAILABLE', value: { resources: [{ label: '合成支持', contact: '合成方式' }] } };
  expect(await readCurrentProblem(transport, context, createRequestOwner().signal))
    .toEqual({ kind: 'safety', reason: '合成安全提示', support: ['合成支持 合成方式'] });
});

it('blocks a wrong action version, a verified block and a read-only audience', async () => {
  const { transport, replies } = fixture();
  const target = { operationId: 'createCaseMessage', expectedCaseVersion: 2,
    parameters: { id: record.id, mode: 'INITIAL_PROBLEM_STATEMENT' } };
  replies[summaryPath][1].actions = { state: 'VERIFIED', items: [{ actionCode: 'CASE_CONTINUE_INTAKE', decision: 'ALLOWED', target }] };
  const read = scope => readCurrentProblem(transport, scope, createRequestOwner().signal);
  expect(await read(context)).toHaveProperty('canOpenStatement', false);
  target.expectedCaseVersion = 1;
  expect(await read(context)).toHaveProperty('canOpenStatement', true);
  expect(await read({ ...context, readOnly: true })).toHaveProperty('canOpenStatement', false);
  replies[summaryPath][1].actions.items.push({ actionCode: 'CASE_CONTINUE_INTAKE', decision: 'BLOCKED' });
  expect(await read(context)).toHaveProperty('canOpenStatement', false);
});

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
  const dataMethods = definition => ({ data: structuredClone(definition.data), setData(update, ready) {
    this.data = { ...this.data, ...update };
    ready?.();
  } });
  const statement = { ...definitions[0].methods, ...dataMethods(definitions[0]) };
  const parent = { ...page, ...dataMethods(page),
    selectComponent: id => id === '#initial-statement' ? statement : undefined };
  parent.onShow();
  return { app, parent, statement, stop() { parent.onUnload(); } };
}

const select = (parent, section) => parent.selectSection({ currentTarget: { dataset: { section } } });

const entry = scope => ({ kind: 'session', source: scope.readOnly ? 'restricted' : 'ordinary',
  context: scope, apiOrigin: origin, expiresAt: Date.now() + 60_000 });
const isCurrent = view => expect(view.kind).toBe('current');

it('mounts on the actual normal parent, explicitly hands off, reads the same receipt and clears on logout', async () => {
  const parentTemplate = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  const statementTemplate = readFileSync(new URL('../../apps/miniprogram/pages/initial-statement/index.wxml', import.meta.url), 'utf8');
  expect(parentTemplate).toContain('<initial-statement id="initial-statement">');
  expect(parentTemplate).toContain('data-section="progress" bindtap="selectSection"');
  expect(statementTemplate).toContain('bindtap="submitStatement"');
  const { platform, calls } = fixture();
  const { app, parent, statement, stop } = await mount(platform);
  try {
    app.provideFamilyEntry(entry(context));
    await vi.waitFor(() => isCurrent(parent.data.entry));
    expect(statement.data.view.kind).toBe('hidden');
    select(parent, 'progress');
    await vi.waitFor(() => expect(parent.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
    await vi.waitFor(() => expect(statement.data.view.kind).toBe('draft'));
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    statement.updateStatement({ detail: { value: '合成本人首述' } });
    statement.submitStatement();
    await vi.waitFor(() => expect(statement.data.view.kind).toBe('recorded'));
    select(parent, 'home');
    await vi.waitFor(() => expect(parent.data.entry).toMatchObject({ kind: 'current', section: 'home' }));
    expect(statement.data.view.kind).toBe('hidden');
    select(parent, 'progress');
    await vi.waitFor(() => expect(statement.data.view.kind).toBe('recorded'));
    const writes = calls.filter(call => call.method === 'POST');
    expect(writes).toHaveLength(1);
    expect(calls.find(call => call.path.endsWith('-receipt')).headers['Idempotency-Key']).toBe(writes[0].headers['Idempotency-Key']);
    expect(JSON.stringify(parent.data)).not.toContain(record.id);
    await parent.logOut();
    await vi.waitFor(() => expect(parent.data.entry.kind).toBe('unavailable'));
    expect(statement.data.view.kind).toBe('hidden');
  } finally { stop(); }
});

it('discards delayed data after host withdrawal and does not hand off a restricted scope', async () => {
  const { platform, delayed, calls } = fixture();
  const { app, parent, statement, stop } = await mount(platform);
  try {
    const active = entry(context);
    delayed.set(summaryPath, true);
    app.provideFamilyEntry(active);
    await vi.waitFor(() => isCurrent(parent.data.entry));
    select(parent, 'progress');
    await vi.waitFor(() => expect(delayed.get(summaryPath)).toBeTypeOf('function'));
    app.withdrawFamilyEntry(active);
    delayed.get(summaryPath)();
    delayed.delete(summaryPath);
    await vi.waitFor(() => expect(parent.data.entry.kind).toBe('unavailable'));
    app.provideFamilyEntry(entry({ ...context, readOnly: true, currentProblemRead: true }));
    await vi.waitFor(() => isCurrent(parent.data.entry));
    select(parent, 'progress');
    await vi.waitFor(() => expect(parent.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
    expect(parent.data.entry.canWriteInitialStatement).toBe(false);
    expect(statement.data.view.kind).toBe('hidden');
    expect(calls.every(call => call.method === 'GET')).toBe(true);
  } finally { stop(); }
});
