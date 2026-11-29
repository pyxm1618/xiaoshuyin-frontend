import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createProbeSettlement } from '../../apps/miniprogram/probes/runtime/settlement';

describe('probe settlement guard', () => {
  test('the first terminal is accepted and there is exactly one settlement', () => {
    const guard = createProbeSettlement();
    expect(guard.settledCount).toBe(0);
    const decision = guard.settle({ kind: 'success', status: 200, body: { ok: true } });
    expect(decision).toEqual({ accepted: true, late: false, settled: { kind: 'success', status: 200, body: { ok: true } } });
    expect(guard.settledCount).toBe(1);
    expect(guard.lateTerminals).toEqual([]);
  });

  test('a late success after a settled success cannot alter the settled result', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'success', status: 200, body: { first: true } });
    const decision = guard.settle({ kind: 'success', status: 200, body: { second: true } });
    expect(decision.accepted).toBe(false);
    expect(decision.late).toBe(true);
    expect(decision.settled).toEqual({ kind: 'success', status: 200, body: { first: true } });
    expect(guard.settledCount).toBe(1);
    expect(guard.lateTerminals).toHaveLength(1);
  });

  test('a late failure after a settled success cannot alter the settled result', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'success', status: 200, body: { first: true } });
    const decision = guard.settle({ kind: 'fail', errMsg: 'request:fail abort' });
    expect(decision.accepted).toBe(false);
    expect(decision.late).toBe(true);
    expect(decision.settled).toEqual({ kind: 'success', status: 200, body: { first: true } });
    expect(guard.lateTerminals).toEqual([{ kind: 'fail', errMsg: 'request:fail abort' }]);
  });

  test('a late success after a settled failure cannot alter the settled result', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'fail', errMsg: 'request:fail timeout' });
    const decision = guard.settle({ kind: 'success', status: 200, body: { late: true } });
    expect(decision.accepted).toBe(false);
    expect(decision.settled).toEqual({ kind: 'fail', errMsg: 'request:fail timeout' });
    expect(guard.settledCount).toBe(1);
  });

  test('repeated terminal callbacks keep a single settlement and record every late terminal', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'success', status: 200, body: {} });
    guard.settle({ kind: 'success', status: 200, body: {} });
    guard.settle({ kind: 'fail', errMsg: 'request:fail' });
    guard.settle({ kind: 'success', status: 500, body: undefined });
    expect(guard.settledCount).toBe(1);
    expect(guard.lateTerminals).toHaveLength(3);
    expect(guard.settled).toEqual({ kind: 'success', status: 200, body: {} });
  });
});


async function runNativeFailureCases({ failure = 'net::ERR_EMPTY_RESPONSE', duplicateFail = false } = {}) {
  let page;
  vi.useFakeTimers();
  vi.resetModules();
  vi.stubGlobal('Page', (definition) => {
    page = { ...definition, setData(changes) { Object.assign(this.data, changes); } };
  });
  vi.stubGlobal('wx', {
    request(options) {
      const url = new URL(options.url);
      const fail = (reason) => {
        options.fail({ errMsg: `request:fail ${reason}` });
        options.complete();
      };
      const timer = setTimeout(() => {
        if (url.port === '1' || url.pathname === '/disconnect') fail(failure);
        else if (options.timeout) fail('timeout');
        else {
          options.success({ statusCode: 200, data: '{}', header: {} });
          options.complete();
          if (duplicateFail) fail('connection closed');
        }
      }, url.pathname === '/slow' ? 800 : 10);
      return { abort() { clearTimeout(timer); fail('abort'); } };
    },
  });
  await import('../../apps/miniprogram/probes/runtime/index');
  const pending = page.runFailureModes('http://isolated.test');
  await vi.advanceTimersByTimeAsync(15_000);
  return new Map((await pending).map(({ name, pass }) => [name, pass]));
}

describe('native HTTP engineering page', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test.each(['timeout', 'abort', 'net::ERR_UNSAFE_PORT'])('does not misclassify %s as a network failure', async (failure) => {
    const cases = await runNativeFailureCases({ failure });
    expect(cases.get('network error')).toBe(false);
  });

  test('accepts a genuine connection failure', async () => {
    const cases = await runNativeFailureCases();
    expect(cases.get('network error')).toBe(true);
    expect(cases.get('single settlement')).toBe(true);
  });

  test('a second raw terminal callback is counted even when it is failure', async () => {
    const cases = await runNativeFailureCases({ duplicateFail: true });
    expect(cases.get('single settlement')).toBe(false);
  });
});


describe('native PATCH diagnostic', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.resetModules(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  test.each([false, true])('attributes server evidence to the current probe (matching=%s)', async (matchesCurrentProbe) => {
    let page;
    let sentProbeId;
    let queriedProbeId;
    const privateValue = 'synthetic-device-token-for-privacy-test';
    vi.stubGlobal('Page', (definition) => {
      page = { ...definition, setData(changes) { Object.assign(this.data, changes); } };
    });
    vi.stubGlobal('wx', {
      request(options) {
        const url = new URL(options.url);
        if (url.pathname === '/method') sentProbeId = url.searchParams.get('probeId');
        if (url.pathname === '/observed') queriedProbeId = url.searchParams.get('probeId');
        const probeId = matchesCurrentProbe ? sentProbeId : '9999999999999-9-zzzzzzzz';
        const body = url.pathname === '/method'
          ? { probeId: sentProbeId, path: '/method', observedMethod: 'PATCH', body: privateValue }
          : {
            observation: { probeId, method: 'PATCH', path: '/method', at: '2026-11-29T07:50:00.000Z', userAgent: privateValue },
            observed: [{ method: 'SERVER-OBSERVED PATCH', path: '/method', userAgent: privateValue }],
          };
        options.success({ statusCode: 200, data: JSON.stringify(body), header: {} });
        return { abort() {} };
      },
    });
    await import('../../apps/miniprogram/probes/runtime/index');
    const running = page.runPatch('http://isolated.test');
    await vi.advanceTimersByTimeAsync(2000);
    const results = await running;
    expect(results.find(({ name }) => name === 'PATCH server observation').pass).toBe(matchesCurrentProbe);
    expect(JSON.stringify(page.data.lines)).not.toContain(privateValue);
    expect(sentProbeId).toMatch(/^\d+-\d+-[a-z0-9]{8}$/);
    expect(queriedProbeId).toBe(sentProbeId);
  });
});
