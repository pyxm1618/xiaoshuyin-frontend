import { forgetFreshInitialStatement, readFreshInitialStatement } from '../../apps/miniprogram/pages/initial-statement/fresh-statement';
import { expect, it } from 'vitest';
import { createInitialStatementScreen } from '../../apps/miniprogram/pages/initial-statement/screen';
import { createReceiptMemory } from '../../apps/miniprogram/pages/initial-statement/receipt-memory';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { caseId, date, family, overview, person, testReadContext, token } from '../family-entry/fixtures.mjs';

const context = testReadContext;
const current = { caseId, version: overview.version };
const intake = { ...overview, status: 'OPEN', phase: 'INTAKE' };
const receipt = { id: person, caseId, recordedAt: date };
const writePath = '/api/v1/cases/' + caseId + '/messages';
const receiptPath = writePath + '/initial-statement-receipt';
const key = 'isolated-statement-key';

function scenario({ write = [201, receipt], lookup = [200, { receipt }] } = {}) {
  const requests = [];
  const views = [];
  const state = { current: intake, receiptAvailable: true, admitted: true };
  const transport = createTransport({
    baseUrl: 'https://fixture.invalid',
    platform: {
      request(options) {
        requests.push(options);
        const path = new URL(options.url).pathname;
        const [statusCode, response] = ({
          '/api/v1/me': [200, {
            account: { id: context.accountId, status: 'ACTIVE', createdAt: date },
            person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } },
          }],
          '/api/v1/families/current': [200, { id: family, createdAt: date, isManager: true }],
          '/api/v1/cases': [200, { items: [state.current] }],
          [writePath]: write ?? [],
          [receiptPath]: state.receiptAvailable && state.current.status === 'OPEN'
            && state.current.phase === 'INTAKE' && state.current.version === intake.version
            ? lookup : [200, { receipt: null }],
        })[path];
        queueMicrotask(() => {
          if (statusCode === undefined) options.fail({ errMsg: 'request:fail synthetic connection drop' });
          else options.success({ statusCode, data: JSON.stringify(response), header: { 'content-type': 'application/json' } });
        });
        return { abort() {} };
      },
    },
  });
  const memory = createReceiptMemory();
  function make(authorisation = context, locator = current, receipts = memory) {
    return createInitialStatementScreen(
      transport, authorisation, locator, async () => state.admitted, receipts,
      view => views.push(view), async () => key,
    );
  }
  return {
    make, state,
    view: () => views.at(-1),
    posts: () => requests.filter(request => request.method === 'POST'),
    checks: () => requests.filter(request => new URL(request.url).pathname.endsWith('initial-statement-receipt')),
  };
}

async function prepare(screen) {
  await screen.open();
  screen.edit('合成自述');
}

it('sends only explicitly confirmed current-case text once and reads its receipt after re-entry', async () => {
  const flow = scenario();
  const screen = flow.make();
  await prepare(screen);
  expect(flow.posts()).toHaveLength(0);
  expect(flow.view()).toEqual({ kind: 'draft', ready: true });
  await Promise.all([screen.submit(), screen.submit()]);
  const [sent] = flow.posts();
  expect(flow.posts()).toHaveLength(1);
  expect(new URL(sent.url).pathname).toBe(writePath);
  expect(sent.header).toMatchObject({ Authorization: 'Bearer ' + token, 'Idempotency-Key': key });
  expect(JSON.parse(sent.data)).toEqual({
    content: '合成自述', mode: 'INITIAL_PROBLEM_STATEMENT', expectedCaseVersion: current.version,
    source: 'SELF_STATEMENT', submission: { kind: 'CASE_SCOPED' },
  });
  expect(flow.view()).toEqual({ kind: 'recorded', recordedAt: date });
  screen.clear();
  flow.state.admitted = false;
  await flow.make().open();
  expect(flow.view()).toEqual({ kind: 'recorded', recordedAt: date });
  expect(flow.checks()[0].header['Idempotency-Key']).toBe(key);
  expect(flow.posts()).toHaveLength(1);
});

it('rechecks the original receipt after a lost result, including a null lookup, without another POST', async () => {
  const flow = scenario({ write: null });
  const screen = flow.make();
  await prepare(screen);
  await screen.submit();
  expect(flow.view()).toEqual({ kind: 'unconfirmed' });
  flow.state.receiptAvailable = false;
  await screen.checkReceipt();
  expect(flow.view()).toEqual({ kind: 'unconfirmed' });
  screen.clear();
  flow.state.receiptAvailable = true;
  await flow.make().open();
  expect(flow.view()).toEqual({ kind: 'recorded', recordedAt: date });
  expect(flow.checks().map(request => request.header['Idempotency-Key'])).toEqual([key, key]);
  expect(flow.posts()).toHaveLength(1);
});

it('offers a check on conflict, and does not reveal a receipt from another case', async () => {
  const anotherCase = 'f0000000-0000-4000-8000-000000000009';
  const flow = scenario({
    write: [409, { code: 'INITIAL_STATEMENT_RECHECK_REQUIRED', message: 'synthetic' }],
    lookup: [200, { receipt: { ...receipt, caseId: anotherCase } }],
  });
  const screen = flow.make();
  await prepare(screen);
  await screen.submit();
  expect(flow.view()).toEqual({ kind: 'conflict' });
  await screen.checkReceipt();
  expect(flow.view()).toEqual({ kind: 'unconfirmed' });
  flow.state.current = { ...intake, id: anotherCase };
  await screen.checkReceipt();
  expect(flow.view()).toEqual({ kind: 'unavailable' });
  expect(flow.checks()).toHaveLength(1);
  expect(flow.posts()).toHaveLength(1);
});

it('keeps read-only, stale, paused and withdrawn admission cases from reaching the write', async () => {
  const flow = scenario();
  await prepare(flow.make(testReadContext));
  const stale = flow.make(context, { ...current, version: 1 });
  await prepare(stale);
  await stale.submit();
  const withdrawn = flow.make();
  await prepare(withdrawn);
  flow.state.admitted = false;
  await withdrawn.submit();
  expect(flow.view()).toEqual({ kind: 'unavailable' });
  flow.state.admitted = true;
  flow.state.current = { ...intake, status: 'SAFETY_HOLD' };
  const paused = flow.make();
  await prepare(paused);
  await paused.submit();
  expect(flow.posts()).toHaveLength(0);
});


it('does not disclose a previous receipt after another ordinary or read-only session binds the same identifiers', async () => {
  const flow = scenario({ write: null });
  const subject = { ...context };
  const screen = flow.make(subject);
  await prepare(screen);
  await screen.submit();
  screen.clear();

  await flow.make({ ...subject }).open();
  expect(flow.view()).toEqual({ kind: 'recorded', recordedAt: date });
  const checks = flow.checks().length;
  await flow.make({ ...subject, bearerToken: 'new-synthetic-session' }).open();
  await flow.make({ ...subject, readOnly: true }).open();
  await flow.make({ ...subject }).open();
  expect(flow.checks()).toHaveLength(checks);
  expect(flow.posts()).toHaveLength(1);
});

it('carries only the confirmed same-session concern and optional purpose into the assessment', async () => {
  const flow = scenario();
  const subject = { ...context };
  const screen = flow.make(subject);
  await prepare(screen);
  screen.editPurpose('弄清平日睡得晚的原因');
  expect(readFreshInitialStatement(subject, caseId)).toBeUndefined();
  await screen.submit();
  expect(JSON.parse(flow.posts()[0].data).content).toBe('合成自述\n\n我想弄清楚：弄清平日睡得晚的原因');
  expect(readFreshInitialStatement(subject, caseId)).toEqual({ caseId, concern: '合成自述', purpose: '弄清平日睡得晚的原因' });
  expect(readFreshInitialStatement({ ...context }, caseId)).toBeUndefined();
  expect(readFreshInitialStatement(subject, family)).toBeUndefined();
  forgetFreshInitialStatement(subject);
  expect(readFreshInitialStatement(subject, caseId)).toBeUndefined();
});


it('stops after the server confirms the exact case already has a statement', async () => {
  const flow = scenario({
    write: [409, { code: 'INITIAL_STATEMENT_ALREADY_RECORDED', message: 'synthetic' }],
  });
  const identity = { ...context };
  const screen = flow.make(identity);
  await prepare(screen);
  await screen.submit();
  expect(flow.view()).toEqual({ kind: 'already-recorded' });
  screen.clear();
  await flow.make(identity).open();
  expect(flow.view()).toEqual({ kind: 'already-recorded' });
  expect(flow.posts()).toHaveLength(1);
  expect(flow.checks()).toHaveLength(0);
});
