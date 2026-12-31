import { afterEach, describe, expect, test, vi } from 'vitest';
import { createRequestOwner, runOwnedRequest } from '../../apps/miniprogram/transport/lifecycle';

afterEach(() => {
  vi.useRealTimers();
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('request ownership', () => {
  test('a completed execution resolves its outcome and closes the owner', async () => {
    const owner = createRequestOwner();
    const me = { account: { id: 'a' }, person: { id: 'p' } };
    await expect(
      runOwnedRequest({
        owner,
        timeoutMs: 1000,
        execute: async () => ({ kind: 'data', status: 200, data: me, error: undefined }),
      }),
    ).resolves.toEqual({ kind: 'data', status: 200, data: me, error: undefined });
    expect(owner.active).toBe(false);
  });

  test('rejection settles as network', async () => {
    const owner = createRequestOwner();
    await expect(
      runOwnedRequest({
        owner,
        timeoutMs: 1000,
        execute: async () => {
          throw new TypeError('network down');
        },
      }),
    ).resolves.toEqual({ kind: 'network' });
  });

  test('timeout settles once, signals cancellation, and ignores the late success response', async () => {
    vi.useFakeTimers();
    const owner = createRequestOwner();
    const pending = deferred();
    const cancels = [];
    const result = runOwnedRequest({
      owner,
      timeoutMs: 250,
      execute: async (signal) => {
        signal.subscribe(() => cancels.push(signal.cancelled));
        return pending.promise;
      },
    });
    await vi.advanceTimersByTimeAsync(250);
    await expect(result).resolves.toEqual({ kind: 'timeout' });
    expect(cancels).toEqual([true]);
    expect(owner.active).toBe(false);
    pending.resolve({ status: 200, data: { late: true }, error: undefined });
    await vi.advanceTimersByTimeAsync(0);
    await expect(result).resolves.toEqual({ kind: 'timeout' });
  });

  test('timeout ignores a late failure response', async () => {
    vi.useFakeTimers();
    const owner = createRequestOwner();
    const pending = deferred();
    const result = runOwnedRequest({ owner, timeoutMs: 250, execute: async () => pending.promise });
    await vi.advanceTimersByTimeAsync(250);
    await expect(result).resolves.toEqual({ kind: 'timeout' });
    pending.reject(new Error('late network failure'));
    await vi.advanceTimersByTimeAsync(0);
    await expect(result).resolves.toEqual({ kind: 'timeout' });
  });

  test('cancel settles as cancelled and ignores the late success response', async () => {
    const owner = createRequestOwner();
    const pending = deferred();
    const result = runOwnedRequest({ owner, timeoutMs: 1000, execute: async () => pending.promise });
    owner.cancel();
    await expect(result).resolves.toEqual({ kind: 'cancelled' });
    pending.resolve({ status: 200, data: { late: true }, error: undefined });
    await expect(result).resolves.toEqual({ kind: 'cancelled' });
  });

  test('cancel ignores a late failure response', async () => {
    const owner = createRequestOwner();
    const pending = deferred();
    const result = runOwnedRequest({ owner, timeoutMs: 1000, execute: async () => pending.promise });
    owner.cancel();
    await expect(result).resolves.toEqual({ kind: 'cancelled' });
    pending.reject(new Error('late network failure'));
    await expect(result).resolves.toEqual({ kind: 'cancelled' });
  });

  test('an owner that already ended does not execute', async () => {
    const owner = createRequestOwner();
    owner.cancel();
    let executed = false;
    await expect(
      runOwnedRequest({
        owner,
        timeoutMs: 1000,
        execute: async () => {
          executed = true;
          return { status: 200, data: 1, error: undefined };
        },
      }),
    ).resolves.toEqual({ kind: 'cancelled' });
    expect(executed).toBe(false);
  });

  test('cancellation listeners can unsubscribe before the terminal event', () => {
    const owner = createRequestOwner();
    let unsubscribed = 0;
    let subscribed = 0;
    owner.signal.subscribe(() => {
      unsubscribed += 1;
    })();
    owner.signal.subscribe(() => {
      subscribed += 1;
    });
    owner.cancel();
    expect(unsubscribed).toBe(0);
    expect(subscribed).toBe(1);
  });

  test('the timeout timer is cleared after settlement', async () => {
    vi.useFakeTimers();
    const owner = createRequestOwner();
    await runOwnedRequest({
      owner,
      timeoutMs: 5000,
      execute: async () => ({ kind: 'data', status: 200, data: 1, error: undefined }),
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  test('owner end invalidates an in-flight request and suppresses the late success', async () => {
    const owner = createRequestOwner();
    const pending = deferred();
    const result = runOwnedRequest({ owner, timeoutMs: 5000, execute: async () => pending.promise });
    owner.cancel();
    await expect(result).resolves.toEqual({ kind: 'cancelled' });
    expect(owner.active).toBe(false);
    pending.resolve({ status: 200, data: { late: true }, error: undefined });
    await Promise.resolve();
    await expect(result).resolves.toEqual({ kind: 'cancelled' });
  });

  test('a second owner cannot inherit an ended owner generation', async () => {
    const first = createRequestOwner();
    first.cancel();
    const second = createRequestOwner();
    await expect(
      runOwnedRequest({
        owner: second,
        timeoutMs: 1000,
        execute: async () => ({ kind: 'data', status: 200, data: 1, error: undefined }),
      }),
    ).resolves.toEqual({ kind: 'data', status: 200, data: 1, error: undefined });
  });
});
import assert from 'node:assert/strict';
import { readConfiguredTransport } from '../../apps/miniprogram/configured-api';
import { readRequestDiagnostics } from '../../apps/miniprogram/transport/lifecycle';

// Exercise the actual ordinary configured transport, not a probe or a second
// transport implementation. Only the native platform callback bridge is controlled.
const diagnosticOrigin = 'https://synthetic-diagnostics.test';
const diagnosticMarker = 'synthetic-private-field-not-for-diagnostics';
const diagnosticMe = {
  account: { id: '00000000-0000-4000-8000-000000000001', status: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' },
  person: { id: '00000000-0000-4000-8000-000000000002', createdAt: '2026-01-01T00:00:00Z' },
};
const diagnosticError = { code: diagnosticMarker, message: diagnosticMarker };

function deliverDiagnosticResponse(request, statusCode, body) {
  request.options.success({ statusCode, data: JSON.stringify(body), header: { 'content-type': 'application/json' } });
}

async function withConfiguredDiagnostics(run) {
  const previousWx = Object.getOwnPropertyDescriptor(globalThis, 'wx');
  const previousNow = Date.now;
  const previousPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  const requests = [];
  Object.defineProperty(globalThis, 'wx', {
    configurable: true,
    writable: true,
    value: {
      getExtConfigSync: () => ({ xiaoshuyinApiOrigin: diagnosticOrigin }),
      request(options) {
        const request = { options, aborts: 0 };
        requests.push(request);
        return { abort() { request.aborts++; } };
      },
    },
  });
  try {
    let transport;
    readConfiguredTransport((configured, origin) => {
      assert.equal(origin, diagnosticOrigin);
      transport = configured;
    });
    assert(transport);
    await run(transport, requests);
  } finally {
    Date.now = previousNow;
    if (previousPerformance) Object.defineProperty(globalThis, 'performance', previousPerformance);
    else delete globalThis.performance;
    if (previousWx) Object.defineProperty(globalThis, 'wx', previousWx);
    else delete globalThis.wx;
  }
}

test('ordinary configured requests have distinct redacted start and terminal events, even in reverse completion order', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const owner = createRequestOwner();
    const read = () => readRequestDiagnostics(owner.signal);
    const start = () => transport.request('/api/v1/me', 'get', {
      bearerToken: diagnosticMarker, signal: owner.signal, timeoutMs: 1000,
    });
    const first = start(), second = start();
    const started = read();
    assert.equal(started.length, 2);
    assert(started.every(event => event.event === 'START' && event.elapsedMs === 0));
    assert.notEqual(started[0].requestId, started[1].requestId);
    for (const {options} of requests) {
      assert.equal(options.url, diagnosticOrigin + '/api/v1/me');
      assert.deepEqual(options.header, { Authorization: 'Bearer ' + diagnosticMarker });
    }
    deliverDiagnosticResponse(requests[1], 401, diagnosticError);
    assert.deepEqual(await second, { kind: 'http', status: 401, data: undefined, error: diagnosticError });
    assert.deepEqual(read().map(event => event.event), ['START', 'START', 'TERMINAL']);
    deliverDiagnosticResponse(requests[0], 200, diagnosticMe);
    assert.deepEqual(await first, { kind: 'data', status: 200, data: diagnosticMe, error: undefined });
    const finished = read();
    expect(finished.map(event => [event.requestId, event.event, event.code])).toEqual([
      [started[0].requestId, 'START', undefined], [started[0].requestId, 'TERMINAL', 'data'],
      [started[1].requestId, 'START', undefined], [started[1].requestId, 'TERMINAL', 'http'],
    ]);
    for (const event of finished) {
      assert.match(event.requestId, /^request-\d+$/);
      assert.deepEqual(Object.keys(event).sort(), event.event === 'START'
        ? ['elapsedMs', 'event', 'requestId'] : ['code', 'elapsedMs', 'event', 'requestId']);
      assert(Number.isSafeInteger(event.elapsedMs) && event.elapsedMs >= 0 && event.elapsedMs < 60_000);
    }
    const encoded = JSON.stringify(finished);
    for (const value of [diagnosticMarker, diagnosticOrigin, diagnosticMe.account.id, diagnosticMe.person.id, '/api/v1/me']) {
      assert(!encoded.includes(value));
    }
    finished[0].requestId = 'changed-copy';
    finished[1].code = 'changed-copy';
    assert.equal(JSON.stringify(read()), encoded);
    assert.equal(requests.length, 2);
    owner.cancel();
    assert.deepEqual(read(), []);
  });
});

test('ordinary transport diagnostics identify real callback result categories and keep one terminal after a local timeout', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const owner = createRequestOwner();
    const read = () => readRequestDiagnostics(owner.signal);
    const start = (timeoutMs = 1000) => transport.request('/api/v1/me', 'get', { signal: owner.signal, timeoutMs });
    for (const [reason, kind] of [['timeout ' + diagnosticMarker, 'timeout'], ['connection closed ' + diagnosticMarker, 'network'], ['abort ' + diagnosticMarker, 'cancelled']]) {
      const pending = start();
      requests.at(-1).options.fail({ errMsg: 'request:fail ' + reason });
      assert.deepEqual(await pending, { kind });
    }
    const malformed = start();
    deliverDiagnosticResponse(requests.at(-1), 200, {});
    assert.deepEqual(await malformed, { kind: 'invalid' });
    const pending = start(20), slow = requests.at(-1);
    assert.deepEqual(await pending, { kind: 'timeout' });
    assert.equal(slow.aborts, 1);
    const beforeLate = read();
    deliverDiagnosticResponse(slow, 200, diagnosticMe);
    slow.options.fail({ errMsg: 'request:fail ' + diagnosticMarker });
    await Promise.resolve();
    assert.deepEqual(read(), beforeLate);
    expect(beforeLate.filter(event => event.event === 'TERMINAL').map(event => event.code)).toEqual(
      ['timeout', 'network', 'cancelled', 'invalid', 'timeout']);
    assert.equal(new Set(beforeLate.filter(event => event.event === 'TERMINAL').map(event => event.requestId)).size, 5);
    assert(!JSON.stringify(beforeLate).includes(diagnosticMarker));
    owner.cancel();
  });
});

test('ordinary owner invalidation purges before listeners and prevents late events crossing to a replacement owner', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const first = createRequestOwner();
    const old = transport.request('/api/v1/me', 'get', { signal: first.signal });
    const oldNative = requests[0];
    assert.equal(readRequestDiagnostics(first.signal).length, 1);
    let observedDuringCancel;
    first.signal.subscribe(() => { observedDuringCancel = readRequestDiagnostics(first.signal); });
    first.cancel();
    expect(observedDuringCancel).toEqual([]);
    assert.deepEqual(await old, { kind: 'cancelled' });
    assert.equal(oldNative.aborts, 1);
    const second = createRequestOwner();
    const current = transport.request('/api/v1/me', 'get', { signal: second.signal });
    const beforeLate = readRequestDiagnostics(second.signal);
    deliverDiagnosticResponse(oldNative, 200, diagnosticMe);
    oldNative.options.fail({ errMsg: 'request:fail connection closed' });
    await Promise.resolve();
    assert.deepEqual(readRequestDiagnostics(first.signal), []);
    assert.deepEqual(readRequestDiagnostics(second.signal), beforeLate);
    deliverDiagnosticResponse(requests[1], 200, diagnosticMe);
    assert.equal((await current).kind, 'data');
    assert.equal(readRequestDiagnostics(second.signal).length, 2);
    const preCancelled = await transport.request('/api/v1/me', 'get', { signal: first.signal });
    assert.deepEqual(preCancelled, {kind: 'cancelled'});
    const preInvalid = await transport.request('/api/v1/me', 'get', { signal: second.signal, timeoutMs: 0 });
    assert.deepEqual(preInvalid, {kind: 'invalid'});
    assert.equal(requests.length, 2);
    assert.equal(readRequestDiagnostics(second.signal).length, 2);
    const unscoped = transport.request('/api/v1/me', 'get');
    deliverDiagnosticResponse(requests[2], 200, diagnosticMe);
    assert.equal((await unscoped).kind, 'data');
    const unrelatedSignal = { cancelled: false, subscribe: () => () => {} };
    const unrelated = transport.request('/api/v1/me', 'get', { signal: unrelatedSignal });
    deliverDiagnosticResponse(requests[3], 200, diagnosticMe);
    assert.equal((await unrelated).kind, 'data');
    assert.deepEqual(readRequestDiagnostics(unrelatedSignal), []);
    assert.equal(readRequestDiagnostics(second.signal).length, 2);
    second.cancel();
  });
});

function useDiagnosticPerformance(value) {
  Object.defineProperty(globalThis, 'performance', { configurable:true, writable:true, value });
}

test('ordinary diagnostic observation respects monotonic TTL, wall-clock changes, cap, and clock failure', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const owner = createRequestOwner();
    const read = () => readRequestDiagnostics(owner.signal);
    let tick = 1000, wall = 1_800_000_000_000, broken = false;
    Date.now = () => wall;
    const clock = { now() { if (broken) throw Error('synthetic diagnostic clock failure'); return tick; } };
    useDiagnosticPerformance(clock);
    let oldest;
    for (let i = 0; i < 33; i++) {
      const pending = transport.request('/api/v1/me', 'get', { signal: owner.signal });
      if (i === 0) oldest = read()[0].requestId;
      deliverDiagnosticResponse(requests.at(-1), 200, diagnosticMe);
      assert.equal((await pending).kind, 'data');
    }
    expect(read()).toHaveLength(64);
    assert(read().every(event => event.requestId !== oldest));
    assert.equal(new Set(read().map(event => event.requestId)).size, 32);
    const beforeWallChanges = read();
    wall += 86_400_000;
    expect(read()).toEqual(beforeWallChanges);
    wall -= 2 * 86_400_000;
    expect(read()).toEqual(beforeWallChanges);

    const expiring = transport.request('/api/v1/me', 'get', { signal: owner.signal });
    const expiringId = read().at(-1).requestId;
    tick += 59_999;
    expect(read().some(x => x.requestId===expiringId)).toBe(true);
    wall += 5 * 86_400_000;
    expect(read().some(x => x.requestId===expiringId)).toBe(true);
    tick += 1;
    wall -= 10 * 86_400_000;
    expect(read()).toEqual([]);
    deliverDiagnosticResponse(requests.at(-1), 200, diagnosticMe);
    assert.equal((await expiring).kind, 'data');
    expect(read()).toEqual([]);

    const fault = transport.request('/api/v1/me', 'get', { signal: owner.signal });
    expect(read()).toHaveLength(1);
    broken = true;
    deliverDiagnosticResponse(requests.at(-1), 200, diagnosticMe);
    assert.equal((await fault).kind, 'data');
    broken = false;
    const noClock = transport.request('/api/v1/me', 'get', { signal: owner.signal });
    deliverDiagnosticResponse(requests.at(-1), 200, diagnosticMe);
    assert.equal((await noClock).kind, 'data');
    expect(read()).toEqual([]);
    owner.cancel();
  });
});

test('ordinary diagnostics use only an available stable relative clock, purge on backward or replaced clocks, and never fall back to wall time', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const finish = async owner => {
      const p=transport.request('/api/v1/me','get',{signal:owner.signal});
      deliverDiagnosticResponse(requests.at(-1),200,diagnosticMe);
      expect((await p).kind).toBe('data');
    };
    let tick = 1000.5;
    const clock = { now: () => tick };
    const missing=createRequestOwner();
    useDiagnosticPerformance(undefined);
    await finish(missing);
    expect(readRequestDiagnostics(missing.signal)).toEqual([]);
    useDiagnosticPerformance(clock);
    await finish(missing);
    expect(readRequestDiagnostics(missing.signal)).toEqual([]);
    missing.cancel();

    const good=createRequestOwner();
    const pending=transport.request('/api/v1/me','get',{signal:good.signal});
    tick += 8.75;
    Date.now=()=>{ throw Error('Wall clock unavailable'); };
    deliverDiagnosticResponse(requests.at(-1),200,diagnosticMe);
    expect((await pending).kind).toBe('data');
    expect(readRequestDiagnostics(good.signal).at(-1)).toEqual({
      requestId:'request-1',event:'TERMINAL',code:'data',elapsedMs:8
    });
    const later=transport.request('/api/v1/me','get',{signal:good.signal});
    tick -= 1;
    expect(readRequestDiagnostics(good.signal)).toEqual([]);
    tick += 200;
    deliverDiagnosticResponse(requests.at(-1),200,diagnosticMe);
    expect((await later).kind).toBe('data');
    expect(readRequestDiagnostics(good.signal)).toEqual([]);
    good.cancel();

    const replaced=createRequestOwner();
    await finish(replaced);
    expect(readRequestDiagnostics(replaced.signal)).toHaveLength(2);
    useDiagnosticPerformance({now:()=>tick}); // same numeric value, different origin capability
    expect(readRequestDiagnostics(replaced.signal)).toEqual([]);
    useDiagnosticPerformance(clock);
    await finish(replaced);
    expect(readRequestDiagnostics(replaced.signal)).toEqual([]);
    replaced.cancel();

    const readerChanged=createRequestOwner();
    await finish(readerChanged);
    clock.now=()=>tick;
    expect(readRequestDiagnostics(readerChanged.signal)).toEqual([]);
    readerChanged.cancel();

    for (const value of [NaN,Infinity,-1]) {
      const rejected=createRequestOwner();
      useDiagnosticPerformance({now:()=>value});
      await finish(rejected);
      expect(readRequestDiagnostics(rejected.signal)).toEqual([]);
      rejected.cancel();
    }
    const replacement=createRequestOwner();
    useDiagnosticPerformance({now:()=>tick});
    await finish(replacement);
    expect(readRequestDiagnostics(replacement.signal).map(x=>x.requestId)).toEqual(['request-1','request-1']);
    replacement.cancel();
  });
});

test('request correlation numbers are strictly local to the owner, including interleaved owners and replacement', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const first = createRequestOwner(), other = createRequestOwner();
    const start = owner => transport.request('/api/v1/me', 'get', { signal: owner.signal });
    const a = start(first), b = start(other), c = start(other), d = start(first);
    expect(readRequestDiagnostics(first.signal).map(event => event.requestId)).toEqual(['request-1','request-2']);
    expect(readRequestDiagnostics(other.signal).map(event => event.requestId)).toEqual(['request-1','request-2']);
    for (const request of requests) deliverDiagnosticResponse(request, 200, diagnosticMe);
    await Promise.all([a,b,c,d]);
    first.cancel();
    const replacement = createRequestOwner(), e = start(replacement);
    expect(readRequestDiagnostics(replacement.signal)).toEqual([{requestId:'request-1',event:'START',elapsedMs:0}]);
    expect(readRequestDiagnostics(first.signal)).toEqual([]);
    expect(readRequestDiagnostics(other.signal).map(event => event.requestId)).toEqual(['request-1','request-1','request-2','request-2']);
    deliverDiagnosticResponse(requests.at(-1), 200, diagnosticMe);
    expect((await e).kind).toBe('data');
    other.cancel();replacement.cancel();
  });
});

test('ordinary T110 text / T112 byte transport modes and rejected download results are unchanged by diagnostics', async () => {
  await withConfiguredDiagnostics(async (transport, requests) => {
    const owner = createRequestOwner(), other = createRequestOwner();
    const id = '00000000-0000-4000-8000-000000000009';
    const body = { timezone:'Asia/Shanghai', dueAt:'2026-12-29T10:11:12.123456Z', state:'SCHEDULED' };
    const wire = ' { "timezone": "Asia/Shanghai", "dueAt":"2026-12-29T10:11:12.123456Z", "state": "SCHEDULED" }\n';
    const bytes = new TextEncoder().encode(wire).buffer;
    const headers = { 'content-type':'application/json; charset=utf-8', 'cache-control':'private, no-store',
      'content-disposition':'attachment; filename="confirmed-return.json"' };
    const download = (signal, original) => transport.request('/api/v1/data-requests/{id}/download', 'get', {
      bearerToken: diagnosticMarker, pathParams:{id}, signal, ...(original?{originalAttachment:true}:{}),
    });
    const plain = download(owner.signal, false), raw = download(other.signal, true);
    for (const request of requests) {
      expect(request.options.url).toBe(diagnosticOrigin + '/api/v1/data-requests/' + id + '/download');
      expect(request.options.header).toEqual({Authorization:'Bearer '+diagnosticMarker});
      expect(request.options.method).toBe('GET');
      expect(request.options.data).toBeUndefined();
    }
    expect(requests.map(r=>r.options.responseType)).toEqual(['text','arraybuffer']);
    requests[1].options.success({statusCode:200,data:bytes,header:headers});
    requests[0].options.success({statusCode:200,data:wire,header:headers});
    const plainResult=await plain, rawResult=await raw;
    expect(plainResult).toEqual({kind:'data',status:200,data:body,error:undefined});
    expect(rawResult.kind).toBe('data');
    expect(rawResult.data).toEqual(body);
    expect(rawResult.originalBytes).not.toBe(bytes);
    expect(new Uint8Array(rawResult.originalBytes)).toEqual(new Uint8Array(bytes));
    expect(readRequestDiagnostics(owner.signal).map(x=>[x.requestId,x.event,x.code]))
      .toEqual([['request-1','START',undefined],['request-1','TERMINAL','data']]);
    expect(readRequestDiagnostics(other.signal).map(x=>[x.requestId,x.event,x.code]))
      .toEqual([['request-1','START',undefined],['request-1','TERMINAL','data']]);

    for(const signal of [owner.signal,other.signal]) {
      const original=signal===other.signal;
      for(const status of [401,403,404,500]) {
        const pending=download(signal,original);
        const errorBody={code:'NOT_AVAILABLE',message:diagnosticMarker};
        const response=JSON.stringify(errorBody);
        requests.at(-1).options.success({statusCode:status,
          data:original?new TextEncoder().encode(response).buffer:response,
          header:{'content-type':'application/json','cache-control':'private, no-store'}});
        expect(await pending).toEqual({kind:'http',status,data:undefined,error:errorBody});
        expect(readRequestDiagnostics(signal).at(-1).code).toBe('http');
      }
    }
    const pending=download(other.signal,true);
    const late=requests.at(-1);
    other.cancel();
    expect(await pending).toEqual({kind:'cancelled'});
    expect(late.aborts).toBe(1);
    late.options.success({statusCode:200,data:bytes,header:headers});
    await Promise.resolve();
    expect(readRequestDiagnostics(other.signal)).toEqual([]);
    const encoded=JSON.stringify(readRequestDiagnostics(owner.signal));
    for(const s of [id,diagnosticMarker,body.timezone,body.dueAt,'confirmed-return.json','private, no-store','/download','Authorization']) expect(encoded).not.toContain(s);
    expect(requests).toHaveLength(11); // two positives, 2×4 failures, one cancelled request; no diagnostic request
    owner.cancel();
  });
});
