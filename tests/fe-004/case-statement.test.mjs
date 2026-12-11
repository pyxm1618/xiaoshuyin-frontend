import { expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createInitialStatementScreen } from '../../apps/miniprogram/pages/initial-statement/screen';
import { createJourney } from '../../apps/miniprogram/pages/family-entry/journey';
import { createReceiptMemory } from '../../apps/miniprogram/pages/initial-statement/receipt-memory';

const id = n => '79000000-0000-4000-8000-' + String(n).padStart(12, '0');
const date = '2026-12-10T00:00:00Z';
const context = { accountId: id(1), personId: id(2), familyId: id(3), bearerToken: 'synthetic-session' };
const locator = { caseId: id(4), version: 1 };
const record = { id: locator.caseId, version: locator.version, primary: true, status: 'OPEN', phase: 'INTAKE', createdAt: date, updatedAt: date };
const path = '/api/v1/cases/' + record.id;
const key = 'isolated-key-012345';
const receipt = { id: id(5), caseId: record.id, recordedAt: date };
const message = path + '/messages';
const lookup = message + '/initial-statement-receipt';

function fixture() {
  const replies = {
    '/api/v1/me': [200, { account: { id: context.accountId, status: 'ACTIVE', createdAt: date },
      person: { id: context.personId, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    '/api/v1/families/current': [200, { id: context.familyId, isManager: true, createdAt: date }],
    '/api/v1/cases': [200, { items: [record] }], [path]: [200, record],
    [path + '/return-summary']: [200, { case: record, actions: { state: 'UNKNOWN' }, understanding: { state: 'UNAVAILABLE' },
      scene: { state: 'UNAVAILABLE' }, comparison: { state: 'UNKNOWN' }, safety: { state: 'UNAVAILABLE' }, support: { state: 'UNAVAILABLE' } }],
    [message]: [201, receipt], [lookup]: [200, { receipt }],
  };
  const calls = [];
  const views = [];
  const memory = createReceiptMemory();
  const transport = createTransport({ baseUrl: 'https://isolated.invalid', platform: { request(options) {
    const url = new URL(options.url);
    calls.push([options.method, url.pathname, options.header, options.data]);
    const reply = replies[url.pathname];
    queueMicrotask(() => reply ? options.success({ statusCode: reply[0], data: JSON.stringify(reply[1]),
      header: { 'content-type': 'application/json' } }) : options.fail({ errMsg: 'request:fail synthetic interruption' }));
    return { abort() {} };
  } } });
  const journey = createJourney(transport);
  const admissionFor = scope => async (currentContext, currentCase, signal) => {
    if (currentContext !== scope || currentCase.caseId !== locator.caseId || currentCase.version !== locator.version) return false;
    const summary = await journey.readAuthorisedReturn(currentContext, currentCase, signal);
    return summary.kind === 'return-detail' && summary.initialStatementAllowed;
  };
  return { replies, calls, transport, views, admissionFor, newScreen: (scope = { ...context }) =>
    createInitialStatementScreen(transport, scope, locator, admissionFor(scope), memory, view => views.push(view), async () => key) };
}

it.each(['no-primary', 'explicit-block', 'safety', 'version', 'manager', 'different-family', 'read-only'])(
  'offers no write in %s', async condition => {
    const { replies, calls, views, newScreen } = fixture();
    const summary = replies[path + '/return-summary'][1];
    if (condition === 'no-primary') replies['/api/v1/cases'][1].items = [];
    if (condition === 'explicit-block') summary.actions = { state: 'VERIFIED', items: [{ actionCode: 'CASE_CONTINUE_INTAKE', decision: 'BLOCKED' }] };
    if (condition === 'safety') summary.safety = { state: 'AVAILABLE', value: { publicReason: 'synthetic' } };
    if (condition === 'version') replies[path] = [200, { ...record, version: 2 }];
    if (condition === 'manager') replies['/api/v1/families/current'][1].isManager = false;
    if (condition === 'different-family') replies['/api/v1/families/current'][1].id = id(7);
    const screen = newScreen({ ...context, ...(condition === 'read-only' && { readOnly: true }) });
    await screen.open();
    screen.edit('合成');
    await screen.submit();
    expect(views).toEqual([]);
    expect(calls.every(([method]) => method === 'GET')).toBe(true);
  },
);

it.each([[201, receipt, 'recorded'], [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }, 'unavailable'],
  [409, { code: 'INITIAL_STATEMENT_ALREADY_RECORDED', message: 'synthetic' }, 'already-recorded'],
  [409, { code: 'INITIAL_STATEMENT_RECHECK_REQUIRED', message: 'synthetic' }, 'conflict']])(
  'uses the published unknown action shape and one explicit CASE_SCOPED submission for %s %j', async (status, body, view) => {
    const { replies, calls, views, newScreen } = fixture();
    replies[message] = [status, body];
    const screen = newScreen();
    await screen.open();
    await screen.submit();
    expect(calls.some(([method]) => method === 'POST')).toBe(false);
    screen.edit('合成本人首述');
    await Promise.all([screen.submit(), screen.submit()]);
    const posts = calls.filter(([method]) => method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0][2]['Idempotency-Key']).toBe(key);
    expect(JSON.parse(posts[0][3])).toEqual({ mode: 'INITIAL_PROBLEM_STATEMENT', expectedCaseVersion: 1,
      source: 'SELF_STATEMENT', submission: { kind: 'CASE_SCOPED' }, content: '合成本人首述' });
    expect(views.at(-1).kind).toBe(view);
  },
);

it('reconciles a lost write with its original key, including absent, unavailable and revoked results', async () => {
  const { replies, calls, views, newScreen } = fixture();
  delete replies[message];
  const screen = newScreen();
  await screen.open();
  screen.edit('合成');
  await screen.submit();
  expect(views.at(-1).kind).toBe('unconfirmed');
  for (const response of [[200, { receipt: null }], null, [200, { receipt }]]) {
    replies[lookup] = response;
    await screen.checkReceipt();
  }
  expect(views.at(-1)).toEqual({ kind: 'recorded', recordedAt: date });
  expect(calls.filter(([, request]) => request === lookup).map(call => call[2]['Idempotency-Key'])).toEqual([key, key, key]);
  const checks = calls.filter(([, request]) => request === lookup).length;
  replies['/api/v1/cases'][1].items = [{ ...record, id: id(9) }];
  await screen.checkReceipt();
  expect(views.at(-1).kind).toBe('unavailable');
  await newScreen({ ...context, personId: id(6) }).open();
  await newScreen({ ...context, familyId: id(6) }).open();
  expect(calls.filter(([, request]) => request === lookup)).toHaveLength(checks);
  const next = newScreen();
  const late = next.open();
  next.clear();
  await late;
  expect(views.at(-1).kind).toBe('hidden');
  expect(calls.filter(([method]) => method === 'POST')).toHaveLength(1);
});

it('binds the native component controls to the actual initial statement view', async () => {
  let native;
  vi.stubGlobal('Component', value => { native = value; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  try {
    await import('../../apps/miniprogram/pages/initial-statement/index');
    const { transport, calls, admissionFor } = fixture();
    const panel = { ...native.methods, data: native.data, setData(update) { this.data = { ...this.data, ...update }; } };
    await panel.forgetReceipt();
    const scope = { ...context };
    panel.configure(transport, scope, locator, admissionFor(scope));
    await vi.waitFor(() => expect(panel.data.view.kind).toBe('draft'));
    panel.updateStatement({ detail: { value: '合成文本' } });
    panel.submitStatement();
    await vi.waitFor(() => expect(panel.data.view.kind).toBe('recorded'));
    expect(calls.filter(([method]) => method === 'POST')).toHaveLength(1);
    panel.clear();
    expect(panel.data.view.kind).toBe('hidden');
  } finally { vi.unstubAllGlobals(); }
});

it('recovers only in the same ordinary session and never looks up the prior key after session replacement or restricting access', async () => {
  const { calls, views, newScreen } = fixture();
  const session = { ...context };
  const initial = newScreen(session);
  await initial.open();
  initial.edit('合成本人首述');
  await initial.submit();
  initial.clear();

  await newScreen({ ...session }).open();
  expect(views.at(-1)).toEqual({ kind: 'recorded', recordedAt: date });
  const count = calls.filter(([, path]) => path === lookup).length;
  await newScreen({ ...session, bearerToken: 'another-synthetic-session' }).open();
  await newScreen({ ...session, readOnly: true }).open();
  await newScreen({ ...session }).open();
  expect(calls.filter(([, path]) => path === lookup)).toHaveLength(count);
  expect(calls.filter(([method]) => method === 'POST')).toHaveLength(1);
});
