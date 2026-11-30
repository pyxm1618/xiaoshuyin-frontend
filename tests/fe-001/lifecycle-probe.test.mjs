import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const accountId = '00000000-0000-4000-8000-000000000001';
const personId = '00000000-0000-4000-8000-000000000002';
const createdAt = '2026-01-01T00:00:00Z';
const me = { account: { id: accountId, createdAt, status: 'ACTIVE' }, person: { id: personId, createdAt } };

async function loadPage({ lateSuccess = false, lateFailure = false, badControl = false, onLateCallback, transportTimer } = {}) {
  let page;
  let mode;
  vi.resetModules();
  vi.stubGlobal('Page', (definition) => {
    page = { ...definition, setData: vi.fn((changes) => Object.assign(page.data, changes)) };
  });
  vi.stubGlobal('wx', {
    request(options) {
      const url = new URL(options.url);
      const deadline = url.pathname === '/api/v1/me' ? transportTimer?.() : undefined;
      const success = (statusCode, body) => {
        options.success({ statusCode, data: JSON.stringify(body), header: { 'content-type': 'application/json' } });
        options.complete?.();
      };
      const fail = (reason) => {
        options.fail({ errMsg: `request:fail ${reason}` });
        options.complete?.();
      };
      const timer = setTimeout(() => {
        if (url.pathname === '/probe-mode') {
          mode = url.searchParams.get('mode');
          success(badControl ? 500 : 200, { mode });
        } else if (url.pathname === '/results') {
          success(200, {});
        } else if (mode === 'disconnect') {
          fail('net::ERR_EMPTY_RESPONSE');
        } else if (mode?.startsWith('slow')) {
          fail('timeout');
        } else if (mode === 'unauthorized') {
          success(401, { code: 'UNAUTHENTICATED', message: 'probe unauthorized' });
        } else {
          success(200, mode === 'invalid' ? {} : me);
        }
      }, mode?.startsWith('slow') && url.pathname === '/api/v1/me' ? options.timeout : 10);
      return {
        abort() {
          clearTimeout(timer);
          fail('abort');
          if (lateSuccess) setTimeout(() => onLateCallback
            ? onLateCallback(page, deadline, () => success(mode === 'slow-unauthorized' ? 401 : 200, me))
            : success(mode === 'slow-unauthorized' ? 401 : 200, me), 50);
          if (lateFailure) setTimeout(() => onLateCallback
            ? onLateCallback(page, deadline, () => fail('connection lost'))
            : fail('connection lost'), 50);
        },
      };
    },
    getAppBaseInfo: () => ({ SDKVersion: 'test' }),
    getDeviceInfo: () => ({ platform: 'test', model: 'test' }),
  });
  await import('../../apps/miniprogram/probes/lifecycle/index');
  return page;
}

async function run(page, pressCancel = true) {
  const running = page.onRun();
  const press = setInterval(() => {
    if (pressCancel && page.data.canCancel) page.onCancel();
  }, 100);
  await vi.advanceTimersByTimeAsync(45_000);
  clearInterval(press);
  await running;
  return new Map(page.data.lines.map(({ label, value }) => [label, value]));
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the page exposes native-first and local-first timeout observations', async () => {
  const lines = await run(await loadPage());
  expect(Object.fromEntries(lines)).toMatchObject({
    'native timeout first': expect.stringMatching(/^PASS .*native-timeout.*settled-timeout/),
  });
  expect(lines.get('local timeout first')).toMatch(/^PASS .*abort-requested.*native-abort.*settled-timeout/);
});

test('an abort callback does not stand in for an unobserved late success', async () => {
  const lines = await run(await loadPage());
  expect(Object.fromEntries(lines)).toMatchObject({
    'local timeout first': expect.stringContaining('lateSuccess=unobserved'),
  });
  expect(lines.get('owner invalidation')).toContain('lateSuccess=unobserved');
  expect(lines.get('local timeout first')).toContain('lateFail=unobserved');
  expect(lines.get('local timeout first')).toContain('abortCallback=observed');
  const summary = JSON.parse(lines.get('summary'));
  expect(summary.unobserved).toContain('local timeout first: late failure');
});

test('reports a late native result only when its callback actually arrived', async () => {
  const lines = await run(await loadPage({ lateSuccess: true }));
  expect(Object.fromEntries(lines)).toMatchObject({
    'local timeout first': expect.stringMatching(/^PASS .*lateSuccess=observed.*late-native-http-200/),
  });
  expect(lines.get('owner invalidation')).toMatch(/^PASS .*lateSuccess=observed.*late-native-http-401/);
});

test('runs explicit cancellation and reports a malformed response separately from HTTP failure', async () => {
  const lines = await run(await loadPage());
  expect(Object.fromEntries(lines)).toMatchObject({
    'explicit cancel': expect.stringMatching(/^PASS .*cancel-pressed.*settled-cancelled/),
  });
  expect(lines.get('owner invalidation')).toMatch(/^PASS .*owner-ended.*settled-cancelled/);
  expect(lines.get('protocol invalid response')).toMatch(/^PASS .*native-http-200.*settled-invalid/);
});

test('a failed fixture setup cannot report a passing lifecycle run', async () => {
  const lines = await run(await loadPage({ badControl: true }));
  expect(Object.fromEntries(lines)).toMatchObject({ 'probe error': expect.stringMatching(/HTTP 500/) });
  const summary = JSON.parse(lines.get('summary'));
  expect(summary.total).toBeGreaterThan(0);
  expect(summary.passed).toBe(0);
});

test('records a real late failure separately from the native abort acknowledgement', async () => {
  const lines = await run(await loadPage({ lateFailure: true }));
  expect(lines.get('local timeout first')).toMatch(/^PASS .*lateFail=observed.*late-native-network-error/);
});

test('explicit cancellation cannot pass if the cancel action was never invoked', async () => {
  const lines = await run(await loadPage(), false);
  expect(lines.get('explicit cancel')).toMatch(/^FAIL /);
  expect(lines.get('explicit cancel')).not.toContain('cancel-pressed');
});

test.each([
  ['lateSuccess', 'lateSuccess=observed'],
  ['lateFailure', 'lateFail=observed'],
])('preserves all three formal Transport outcomes after %s', async (scenario, observation) => {
  const scheduleTimeout = vi.spyOn(globalThis, 'setTimeout');
  const cancelTimeout = vi.spyOn(globalThis, 'clearTimeout');
  let observedCallbacks = 0;
  const page = await loadPage({
    [scenario]: true,
    transportTimer: () => scheduleTimeout.mock.results.at(-1)?.value,
    async onLateCallback(page, deadline, deliver) {
      expect(deadline).toBeDefined();
      expect(cancelTimeout).toHaveBeenCalledWith(deadline);
      const writesBefore = page.setData.mock.calls.length;
      const pageBefore = structuredClone(page.data);
      deliver();
      await Promise.resolve();
      expect(page.setData).toHaveBeenCalledTimes(writesBefore);
      expect(page.data).toEqual(pageBefore);
      observedCallbacks += 1;
    },
  });
  const lines = await run(page);
  expect(observedCallbacks).toBe(3);
  expect(vi.getTimerCount()).toBe(0);
  expect(page.run).toBeUndefined();
  for (const [label, kind] of [
    ['explicit cancel', 'cancelled'],
    ['owner invalidation', 'cancelled'],
    ['local timeout first', 'timeout'],
  ]) {
    const result = lines.get(label);
    expect(result).toContain(`PASS kind=${kind}`);
    expect(result).toContain(observation);
    expect(result).toMatch(/settled-(?:cancelled|timeout).*late-native-(?:http-200|http-401|network-error)/);
    expect(result.match(/settled-(?:cancelled|timeout|data|network)/g)).toEqual([`settled-${kind}`]);
  }
});
