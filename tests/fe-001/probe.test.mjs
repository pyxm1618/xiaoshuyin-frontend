import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createChunkProbe } from '../../apps/miniprogram/probes/chunk';
import { fixtureBody } from '../../apps/miniprogram/probes/chunks/fixture';
import { isBuffered, isIncremental, startStream, validatesNetworkChange } from '../../apps/miniprogram/probes/chunks/stream';

function clock() {
  let value = 0;
  return {
    now: () => value,
    advance: (ms) => {
      value += ms;
    },
  };
}

function buffer(byteLength) {
  return new ArrayBuffer(byteLength);
}

describe('chunk probe', () => {
  test('records chunk size and arrival order without buffering payload', () => {
    const time = clock();
    const probe = createChunkProbe(time.now);
    probe.onChunk(buffer(3));
    time.advance(7);
    probe.onChunk(buffer(5));
    time.advance(2);
    probe.onChunk(buffer(2));
    const report = probe.report;
    expect(report.chunks.map((chunk) => chunk.index)).toEqual([0, 1, 2]);
    expect(report.chunks.map((chunk) => chunk.byteLength)).toEqual([3, 5, 2]);
    expect(report.chunks.map((chunk) => chunk.arrivedAtMs)).toEqual([0, 7, 9]);
    expect(report.totalBytes).toBe(10);
    expect(report.firstArrivalMs).toBe(0);
    expect(report.lastArrivalMs).toBe(9);
    expect(report.completed).toBe(false);
    expect(report.cancelled).toBe(false);
  });

  test('an empty probe reports no arrival', () => {
    const probe = createChunkProbe(() => 0);
    expect(probe.report.chunks).toEqual([]);
    expect(probe.report.totalBytes).toBe(0);
    expect(probe.report.firstArrivalMs).toBeNull();
    expect(probe.report.lastArrivalMs).toBeNull();
  });

  test('completion seals the probe and ignores later chunks', () => {
    const time = clock();
    const probe = createChunkProbe(time.now);
    probe.onChunk(buffer(4));
    const completed = probe.complete();
    expect(completed.completed).toBe(true);
    expect(completed.cancelled).toBe(false);
    probe.onChunk(buffer(99));
    expect(probe.report.chunks).toHaveLength(1);
    expect(probe.report.totalBytes).toBe(4);
  });

  test('cancellation seals the probe and ignores later chunks', () => {
    const probe = createChunkProbe(() => 5);
    probe.onChunk(buffer(1));
    const cancelled = probe.cancel();
    expect(cancelled.cancelled).toBe(true);
    expect(cancelled.completed).toBe(false);
    probe.onChunk(buffer(100));
    expect(probe.report.chunks).toHaveLength(1);
    expect(probe.report.totalBytes).toBe(1);
  });

  test('the report exposes counts only, never decoded content', () => {
    const probe = createChunkProbe(() => 0);
    probe.onChunk(buffer(3));
    expect(Object.keys(probe.report).sort()).toEqual([
      'cancelled',
      'chunks',
      'completed',
      'firstArrivalMs',
      'lastArrivalMs',
      'totalBytes',
    ]);
    expect(Object.keys(probe.report.chunks[0]).sort()).toEqual(['arrivedAtMs', 'byteLength', 'index']);
  });
});


const fixture = 'chunk-1@0000000000001\nchunk-2@0000000000002\ndone\n';

function controlledPlatform(config = {}) {
  let request;
  let chunkListener;
  let networkListener;
  let onNetworkType;
  let currentNetworkType = 'wifi';
  const task = {
    onChunkReceived: vi.fn((listener) => { chunkListener = listener; }),
    offChunkReceived: vi.fn((listener) => {
      expect(listener).toBe(chunkListener);
      chunkListener = undefined;
    }),
    abort: vi.fn(() => request.fail({ errMsg: 'request:fail abort' })),
  };
  const wx = {
    request: vi.fn((options) => {
      request = options;
      config.request?.(options);
      return task;
    }),
    getNetworkType: vi.fn(({ success }) => {
      onNetworkType = success;
      if (!config.deferNetworkType) success({ networkType: currentNetworkType });
    }),
    onNetworkStatusChange: vi.fn((listener) => { networkListener = listener; }),
    offNetworkStatusChange: vi.fn((listener) => {
      expect(listener).toBe(networkListener);
      networkListener = undefined;
    }),
  };
  vi.stubGlobal('wx', wx);
  return {
    wx, task,
    queuedNetworkEvent: () => networkListener,
    queuedChunk: () => chunkListener,
    networkType: (networkType) => onNetworkType({ networkType }),
    network: (networkType, isConnected = networkType !== 'none') => {
      currentNetworkType = isConnected ? networkType : 'none';
      networkListener?.({ networkType, isConnected });
    },
    chunk: (text) => chunkListener?.({ data: new TextEncoder().encode(text).buffer }),
    succeed: (data = '', statusCode = 200) => request.success({ statusCode, data }),
    fail: (errMsg = 'request:fail connection reset by peer') => request.fail({ errMsg }),
  };
}

const streamOptions = { route: 'chunks', count: 2, interval: 400, waitMs: 6000 };
const bufferedOptions = { ...streamOptions, route: 'buffered' };

describe('controlled chunk delivery', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test.each(['success.data', 'merged callback', 'split callbacks', 'both channels'])(
    'accepts a complete buffered fixture via %s',
    async (delivery) => {
      const platform = controlledPlatform();
      const stream = startStream('http://isolated.test', bufferedOptions);
      expect(platform.wx.request.mock.calls[0][0].url).toContain('/buffered?count=2&interval=400&fixture=fe001-v3&probeId=');
      vi.advanceTimersByTime(800);
      if (delivery === 'merged callback' || delivery === 'both channels') platform.chunk(fixture);
      if (delivery === 'split callbacks') {
        platform.chunk(fixture.slice(0, 10));
        platform.chunk(fixture.slice(10));
      }
      platform.succeed(delivery === 'success.data' || delivery === 'both channels' ? fixture : '');
      expect(isBuffered(await stream.result, 800)).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  test.each([
    ['empty success body', '', '', 200, 800],
    ['truncated success body', '', fixture.slice(0, -1), 200, 800],
    ['wrong same-length contents', '', fixture.replace('done', 'nope'), 200, 800],
    ['wrong chunk bytes', fixture.replace('done', 'nope'), '', 200, 800],
    ['disagreeing channels', fixture, fixture.replace('done', 'nope'), 200, 800],
    ['HTTP error with correct payload', '', fixture, 500, 800],
    ['premature delivery', fixture, '', 200, 400],
  ])('rejects the buffered control with %s', async (_label, chunk, body, status, at) => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', bufferedOptions);
    vi.advanceTimersByTime(at);
    if (chunk) platform.chunk(chunk);
    vi.advanceTimersByTime(400);
    platform.succeed(body, status);
    expect(isBuffered(await stream.result, 800)).toBe(false);
  });

  test('distinguishes full incremental delivery that starts before the buffered release', async () => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', streamOptions);
    vi.advanceTimersByTime(400);
    platform.chunk(fixture.slice(0, 21));
    vi.advanceTimersByTime(800);
    platform.chunk(fixture.slice(21));
    platform.succeed();
    const result = await stream.result;
    expect(result.payloadMatches).toBe(true);
    expect(isIncremental(result)).toBe(true);
    expect(isBuffered(result, 800)).toBe(false);
  });

  test('settles a mid-stream cancel before a synchronous abort callback and discards late calls', async () => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', { ...streamOptions, abortAfterMs: 800 });
    const delayedChunk = platform.queuedChunk();
    vi.advanceTimersByTime(400);
    platform.chunk(fixture.slice(0, 21));
    vi.advanceTimersByTime(400);
    delayedChunk({ data: new ArrayBuffer(40) });
    platform.succeed(fixture);
    const result = await stream.result;
    expect(result.terminal.kind).toBe('cancelled');
    expect(result.partialMatches).toBe(true);
    expect(result.report.chunks).toHaveLength(1);
    expect(platform.task.abort).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  test.each([
    ['no actual switch', [], 'request:fail connection reset by peer', false],
    ['unchanged type', [[200, 'wifi']], 'request:fail network disconnected', false],
    ['switch before any bytes', [[50, 'none']], 'request:fail network disconnected', false],
    ['unobservable network type', [[200, 'unknown']], 'request:fail network disconnected', false],
    ['abort callback', [[200, 'none']], 'request:fail abort', false],
    ['timeout callback', [[200, 'none']], 'request:fail timeout', false],
    ['ordinary abrupt closure after switch', [[200, 'none']], 'request:fail connection reset by peer', false],
    ['offline after actual switch', [[200, 'none']], 'request:fail network disconnected', true],
  ])('requires ordered native events for %s', async (_label, changes, terminal, pass) => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    for (const [at, network] of changes.filter(([ms]) => ms < 100)) {
      vi.advanceTimersByTime(at);
      platform.network(network);
    }
    vi.advanceTimersByTime(changes.some(([ms]) => ms < 100) ? 50 : 100);
    platform.chunk(fixture.slice(0, 21));
    for (const [at, network] of changes.filter(([ms]) => ms >= 100)) {
      vi.advanceTimersByTime(at - 100);
      platform.network(network);
    }
    vi.advanceTimersByTime(1800);
    platform.fail(terminal);
    expect(validatesNetworkChange(await stream.result)).toBe(pass);
    expect(platform.wx.offNetworkStatusChange).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  test.each([
    ['observed offline', 'none', 10, false, true],
    ['unknown sample', 'unknown', 10, false, false],
    ['expired sample', 'none', 510, false, false],
    ['superseded sample', 'none', 10, true, false],
  ])('bounds same-request native sampling: %s', async (_label, networkType, delay, superseded, pass) => {
    const platform = controlledPlatform();
    let sample;
    platform.wx.getNetworkType.mockImplementationOnce(({ success }) => success({ networkType: 'wifi' }));
    platform.wx.getNetworkType.mockImplementation((options) => { sample = options; });
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    vi.advanceTimersByTime(100);
    expect(platform.wx.getNetworkType).toHaveBeenCalledTimes(1);
    platform.chunk(fixture.slice(0, 21));
    vi.advanceTimersByTime(250);
    if (superseded) platform.network('wifi');
    vi.advanceTimersByTime(delay);
    sample.success({ networkType });
    sample.complete();
    vi.advanceTimersByTime(1);
    platform.fail('request:fail network disconnected');
    const result = await stream.result;
    expect(validatesNetworkChange(result)).toBe(pass);
    if (pass) expect(result.networkChange).toEqual({ from: 'wifi', to: 'none', sampledFromMs: 350, atMs: 360 });
    sample.success({ networkType: 'none' });
    sample.complete();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('accepts continued delivery on the same request after actual network transition', async () => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    vi.advanceTimersByTime(400);
    platform.chunk(fixture.slice(0, 21));
    vi.advanceTimersByTime(100);
    platform.network('5g');
    vi.advanceTimersByTime(1600);
    platform.chunk(fixture.slice(21));
    platform.succeed();
    const result = await stream.result;
    expect(result.networkChange).toEqual({ atMs: 500, from: 'wifi', to: '5g' });
    expect(validatesNetworkChange(result)).toBe(true);
  });

  test('rejects an event with zero delivered bytes, even with a network failure', async () => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    vi.advanceTimersByTime(200);
    platform.chunk('');
    vi.advanceTimersByTime(200);
    platform.network('none');
    vi.advanceTimersByTime(2000);
    platform.fail('request:fail network disconnected');
    const result = await stream.result;
    expect(result.report.totalBytes).toBe(0);
    expect(validatesNetworkChange(result)).toBe(false);
  });

  test('a gap in delivery followed by success without a network event still fails', async () => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    vi.advanceTimersByTime(400);
    platform.chunk(fixture.slice(0, 21));
    vi.advanceTimersByTime(1800);
    platform.chunk(fixture.slice(21));
    platform.succeed();
    expect(validatesNetworkChange(await stream.result)).toBe(false);
  });

  test('a timed out network lookup cleans the listener and ignores later callbacks', async () => {
    const platform = controlledPlatform({ deferNetworkType: true });
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    const queuedNetworkEvent = platform.queuedNetworkEvent();
    vi.advanceTimersByTime(6000);
    platform.networkType('wifi');
    queuedNetworkEvent({ networkType: 'none', isConnected: false });
    expect(platform.wx.request).not.toHaveBeenCalled();
    expect(platform.wx.offNetworkStatusChange).toHaveBeenCalledOnce();
    expect((await stream.result).terminal.kind).toBe('timeout');
    expect(vi.getTimerCount()).toBe(0);
  });

  test('unloading ends the listener window and aborts the task', async () => {
    const platform = controlledPlatform();
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true });
    stream.close();
    expect((await stream.result).terminal.kind).toBe('closed');
    expect(platform.wx.offNetworkStatusChange).toHaveBeenCalledOnce();
    expect(platform.task.abort).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('handles synchronous terminal callbacks without registering chunk listeners or leaking timers', async () => {
    const platform = controlledPlatform({ request: ({ fail }) => fail({ errMsg: 'request:fail timeout' }) });
    const stream = startStream('http://isolated.test', { ...streamOptions, observeNetwork: true, abortAfterMs: 200 });
    expect((await stream.result).terminal).toEqual({ kind: 'failure', reason: 'timeout' });
    expect(platform.task.onChunkReceived).not.toHaveBeenCalled();
    expect(platform.wx.offNetworkStatusChange).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});


describe('chunk page background observation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test.each([
    ['without a hide or show event', false, false],
    ['while still hidden', true, false],
    ['after an observed hide and show', true, true],
  ])('attributes streamed bytes to resume only %s', async (_label, hide, show) => {
    let page;
    const platform = controlledPlatform();
    vi.stubGlobal('Page', (definition) => {
      page = { ...definition, setData(changes) { Object.assign(this.data, changes); } };
    });
    await import('../../apps/miniprogram/probes/chunks/index');
    page.data.baseUrl = 'http://isolated.test';
    const running = page.onRun();
    // Complete the four earlier engineering cases to reach the background stream.
    for (let index = 0; index < 4; index += 1) {
      platform.fail();
      await vi.advanceTimersByTimeAsync(0);
    }
    expect(platform.wx.request.mock.lastCall[0].url).toContain('/chunks?count=40');
    const body = fixtureBody(40);
    await vi.advanceTimersByTimeAsync(100);
    platform.chunk(body.slice(0, 21));
    await vi.advanceTimersByTimeAsync(100);
    if (hide) page.onHide();
    await vi.advanceTimersByTimeAsync(200);
    if (show) page.onShow();
    await vi.advanceTimersByTimeAsync(100);
    platform.chunk(body.slice(21));
    platform.succeed();
    await vi.advanceTimersByTimeAsync(0);
    page.onUnload();
    await running;
    const observation = page.data.lines.findLast(({ label }) => label === 'background switch').value;
    expect(observation).toContain(`deliveredAfterResume=${show}`);
    expect(observation).toMatch(show ? /^PASS / : /^FAIL /);
  });
});
