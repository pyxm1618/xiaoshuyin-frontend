import { describe, expect, it, vi } from 'vitest';
import { createRequestOwner } from '../../miniprogram/transport/lifecycle';
import { createBrowserStaffSession, createStaffSessionStore, isCurrentSafetyHoldAssignment, readCurrentSafetyHold, type StaffAssignment } from '../staff-session';

const accountId = '11111111-1111-4111-8111-111111111111';
const personId = '22222222-2222-4222-8222-222222222222';
const example = {
  staffPrincipal: { accountId, personId },
  assignments: [{
    id: '33333333-3333-4333-8333-333333333333',
    capability: 'SAFETY_REVIEW',
    scope: 'CASE',
    familyId: '44444444-4444-4444-8444-444444444444',
    caseId: '55555555-5555-4555-8555-555555555555',
    parentGrantId: null,
  }],
};

describe('operations staff session', () => {
  it.each([
    [200, example, { kind: 'ready', assignments: example.assignments }],
    [200, { staffPrincipal: null, assignments: [] }, { kind: 'ready', assignments: [] }],
    [200, { staffPrincipal: null, assignments: example.assignments }, { kind: 'error' }],
    [200, { ...example, staffPrincipal: { accountId, personId: accountId } }, { kind: 'error' }],
    [200, { ...example, assignments: [{ ...example.assignments[0], scope: 'FAMILY' }] }, { kind: 'error' }],
    [401, { error: 'UNAUTHENTICATED' }, { kind: 'unauthenticated' }],
    [403, { error: 'FORBIDDEN' }, { kind: 'forbidden' }],
    [500, { error: 'INTERNAL' }, { kind: 'error' }],
  ])('handles HTTP %i as a distinct reading state', async (status, body, expected) => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, { status }));
    const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic', request });
    await expect(session.readAssignments(createRequestOwner().signal)).resolves.toEqual(expected);
    expect(request).toHaveBeenCalledWith('/api/v1/staff/me', expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer synthetic' },
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    }));
  });

  it('does not expose a staff result after cancellation even if fetch returns late', async () => {
    let resolveResponse!: (response: Response) => void;
    const response = new Promise<Response>(resolve => { resolveResponse = resolve; });
    const request = vi.fn<typeof fetch>(() => response);
    const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic', request });
    const owner = createRequestOwner();
    const pending = session.readAssignments(owner.signal);
    const fetchSignal = request.mock.calls[0]?.[1]?.signal;

    owner.cancel();
    expect(fetchSignal?.aborted).toBe(true);
    resolveResponse(Response.json(example));

    await expect(pending).resolves.toEqual({ kind: 'error' });
  });

  it('distinguishes a network failure from an authorized empty result', async () => {
    const request = vi.fn().mockRejectedValue(new TypeError('network failure'));
    const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic', request });
    await expect(session.readAssignments(createRequestOwner().signal)).resolves.toEqual({ kind: 'error' });
  });

  it('replaces the snapshot when a session changes, and clears it on exit', () => {
    const source = createStaffSessionStore();
    const listener = vi.fn();
    source.subscribe(listener);
    const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic' });
    expect(source.getSnapshot().session).toBeNull();
    source.replace(session);
    const first = source.getSnapshot();
    source.replace(session);
    expect(source.getSnapshot().revision).not.toBe(first.revision);
    source.replace(null);
    expect(source.getSnapshot().session).toBeNull();
    expect(listener).toHaveBeenCalledTimes(3);
  });
});

// SH01 — scoped, read-only current registration; these use the actual StaffSession
// and the shared typed transport, with synthetic HTTP replies (not a PG/Chrome receipt).
const holdParent: StaffAssignment = {
  id: '66666666-6666-4666-8666-666666666666', capability: 'SAFETY_RESOLVE',
  scope: 'GLOBAL', familyId: null, caseId: null, parentGrantId: null,
};
const holdChild: StaffAssignment = {
  id: '77777777-7777-4777-8777-777777777777', capability: 'SAFETY_RESOLVE', scope: 'CASE',
  familyId: '44444444-4444-4444-8444-444444444444', caseId: '55555555-5555-4555-8555-555555555555',
  parentGrantId: holdParent.id,
};
const holdPath = '/api/v1/staff/cases/' + holdChild.caseId + '/safety/current-hold';
const holdRecordedAt = '2026-12-28T01:02:03.456789Z';
const holdRegistered = { state: 'REGISTERED', recordedAt: holdRecordedAt };
const holdAbsent = { state: 'NOT_REGISTERED' };
const holdUnverifiable = { state: 'UNAVAILABLE' };
const holdHeaders = { 'Cache-Control': 'private, no-store' };

function holdFixture(principal = { accountId, personId }) {
  let rows: StaffAssignment[] = [holdParent, holdChild];
  let holdReply: () => Response | Promise<Response> = () => Response.json(holdRegistered, { headers: holdHeaders });
  let meReply: () => Response | Promise<Response> = () => Response.json({ staffPrincipal: principal, assignments: rows });
  const request = vi.fn<typeof fetch>(async (url, options) => {
    expect(options?.method).toBe('GET');
    if (String(url) === '/api/v1/staff/me') return meReply();
    if (String(url) !== holdPath) throw new Error('Unexpected safety hold request');
    return holdReply();
  });
  const session = createBrowserStaffSession({ ...principal, bearerToken: 'synthetic-hold', request });
  const read = (assignment = holdChild, signal = createRequestOwner().signal) => {
    if (!session.readSafetyHold) throw new Error('Missing safety hold reader');
    return session.readSafetyHold(assignment, signal);
  };
  return {
    request, session, read,
    setRows(next: StaffAssignment[]) { rows = next; },
    setHold(next: () => Response | Promise<Response>) { holdReply = next; },
    setMe(next: () => Response | Promise<Response>) { meReply = next; },
    paths: () => request.mock.calls.map(([url]) => String(url)),
    assertReads() {
      for (const [, options] of request.mock.calls) {
        expect(options).toMatchObject({ method: 'GET', body: null, cache: 'no-store', credentials: 'omit', redirect: 'error' });
        expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer synthetic-hold');
      }
    },
  };
}

describe('assigned current safety hold registration', () => {
  it.each([holdRegistered, holdAbsent, holdUnverifiable])('reads only the exact original assigned case and confirms current grants afterward: $state', async entry => {
    const f = holdFixture();
    f.setHold(() => Response.json(entry, { headers: holdHeaders }));
    expect(isCurrentSafetyHoldAssignment(holdChild, [holdParent, holdChild])).toBe(true);
    await expect(f.read()).resolves.toEqual({ kind: 'ready', entry });
    expect(f.paths()).toEqual(['/api/v1/staff/me', holdPath, '/api/v1/staff/me']);
    f.assertReads();
  });

  it('does not open or read an unqualified or replaced assignment', async () => {
    const invalidRows: StaffAssignment[][] = [
      [holdParent], [holdChild],
      [{ ...holdParent, capability: 'SAFETY_REVIEW' }, holdChild],
      [holdParent, { ...holdChild, id: '88888888-8888-4888-8888-888888888888' }],
      [holdParent, { ...holdChild, familyId: '88888888-8888-4888-8888-888888888888' }],
      [holdParent, holdChild, { ...holdChild, id: '88888888-8888-4888-8888-888888888888' }],
    ];
    for (const rows of invalidRows) {
      expect(isCurrentSafetyHoldAssignment(holdChild, rows)).toBe(false);
      const f = holdFixture(); f.setRows(rows);
      const result = await f.read();
      expect(result.kind).not.toBe('ready');
      expect(f.paths()).toEqual(['/api/v1/staff/me']);
      f.assertReads();
    }
    for (const original of [holdParent, { ...holdChild, capability: 'SAFETY_REVIEW' as const }]) {
      const f = holdFixture();
      await expect(f.read(original)).resolves.toEqual({ kind: 'forbidden' });
      expect(f.paths()).toEqual([]);
    }
  });

  it('keeps true unavailable separate from empty, bad response, cache failure and service failure', async () => {
    const failures = [
      () => Response.json(holdRegistered),
      () => Response.json(holdRegistered, { headers: { 'Cache-Control': 'no-store' } }),
      () => Response.json(holdRegistered, { headers: { 'Cache-Control': 'public, no-store' } }),
      () => Response.json(holdRegistered, { headers: { ...holdHeaders, ETag: '"unexpected"' } }),
      () => new Response(null, { status: 304, headers: holdHeaders }),
      () => Response.json({ state: 'REGISTERED', recordedAt: '2026-12-28T01:02:03.456Z' }, { headers: holdHeaders }),
      () => Response.json({ ...holdRegistered, unexpected: 'synthetic' }, { headers: holdHeaders }),
      () => Response.json({ ...holdAbsent, recordedAt: holdRecordedAt }, { headers: holdHeaders }),
      () => Response.json({ state: 'REGISTERED' }, { headers: holdHeaders }),
      ...[400, 422, 500, 503].map(status => () => Response.json({ code: 'SYNTHETIC_FAILURE', message: 'Synthetic failure' }, { status, headers: holdHeaders })),
      () => Promise.reject(new TypeError('synthetic network failure')),
    ];
    const f = holdFixture();
    for (const reply of failures) {
      f.setHold(reply);
      await expect(f.read()).resolves.toEqual({ kind: 'error' });
    }
    f.setHold(() => Response.json(holdUnverifiable, { headers: holdHeaders }));
    await expect(f.read()).resolves.toEqual({ kind: 'ready', entry: holdUnverifiable });
    f.assertReads();
  });

  it.each([[401, 'unauthenticated'], [403, 'forbidden']] as const)('reports an actual current denial %i without exposing any registration value', async (status, expected) => {
    const f = holdFixture();
    f.setHold(() => Response.json({ code: 'SYNTHETIC_DENIAL', message: 'Synthetic denial' }, { status, headers: holdHeaders }));
    await expect(f.read()).resolves.toEqual({ kind: expected });
    expect(f.paths()).toEqual(['/api/v1/staff/me', holdPath]);
    f.assertReads();
  });

  it('discards a successful response if the exactly original grant disappears or is replaced while reading', async () => {
    for (const next of [[holdChild], [holdParent], [holdParent, { ...holdChild, id: '88888888-8888-4888-8888-888888888888' }]]) {
      const f = holdFixture();
      f.setHold(() => { f.setRows(next); return Response.json(holdRegistered, { headers: holdHeaders }); });
      const response = await f.read();
      expect(response.kind).not.toBe('ready');
      expect(response).not.toHaveProperty('entry');
      expect(f.paths()).toEqual(['/api/v1/staff/me', holdPath, '/api/v1/staff/me']);
      f.assertReads();
    }
    const stale = holdFixture();
    stale.setHold(() => {
      stale.setMe(() => Response.json({ staffPrincipal: { accountId, personId: '99999999-9999-4999-8999-999999999999' }, assignments: [holdParent, holdChild] }));
      return Response.json(holdRegistered, { headers: holdHeaders });
    });
    await expect(stale.read()).resolves.toEqual({ kind: 'error' });
    stale.assertReads();
  });

  it.each(['refresh', 'replace', 'exit'] as const)('cancels a pending old read on %s and adopts only new current results', async mode => {
    const store = createStaffSessionStore(), first = holdFixture();
    store.replace(first.session);
    let release: ((response: Response) => void) | undefined;
    first.setHold(() => new Promise<Response>(resolve => { release = resolve; }));
    const lost = vi.fn(), oldSnapshot = store.getSnapshot();
    const cancel = readCurrentSafetyHold(store, oldSnapshot, holdChild, lost);
    expect(cancel).toBeTypeOf('function');
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    const oldSignal = first.request.mock.calls.find(([url]) => String(url) === holdPath)?.[1]?.signal;
    if (mode === 'refresh') cancel?.();
    else if (mode === 'exit') store.replace(null);
    const next = mode === 'refresh' ? first : holdFixture({
      accountId: '99999999-9999-4999-8999-999999999999', personId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    });
    next.setHold(() => Response.json(holdAbsent, { headers: holdHeaders }));
    if (mode === 'replace') store.replace(next.session);
    expect(oldSignal?.aborted).toBe(true);
    if (mode !== 'exit') {
      const accepted = vi.fn();
      readCurrentSafetyHold(store, store.getSnapshot(), holdChild, accepted);
      await vi.waitFor(() => {
        expect(accepted).toHaveBeenCalledTimes(1);
        expect(accepted).toHaveBeenCalledWith({ kind: 'ready', entry: holdAbsent });
      });
    }
    release?.(Response.json({ code: 'SYNTHETIC_DENIAL', message: 'Synthetic late expired session' }, { status: 401, headers: holdHeaders }));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(lost).not.toHaveBeenCalled();
    if (mode === 'exit') expect(store.getSnapshot().session).toBeNull();
    else expect(store.getSnapshot().session).toBe(next.session);
    first.assertReads(); next.assertReads();
  });

  it('does not publish a previously read registration while its final actual assignment reread is pending or cancelled', async () => {
    const f = holdFixture(), store = createStaffSessionStore();
    store.replace(f.session);
    let count = 0, release: ((response: Response) => void) | undefined;
    f.setMe(() => ++count === 1
      ? Response.json({ staffPrincipal: { accountId, personId }, assignments: [holdParent, holdChild] })
      : new Promise<Response>(resolve => { release = resolve; }));
    const publish = vi.fn(), cancel = readCurrentSafetyHold(store, store.getSnapshot(), holdChild, publish);
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    expect(publish).not.toHaveBeenCalled();
    cancel?.();
    const calls = f.request.mock.calls;
    const lastSignal = calls[calls.length - 1]?.[1]?.signal;
    expect(lastSignal?.aborted).toBe(true);
    release?.(Response.json({ staffPrincipal: { accountId, personId }, assignments: [holdParent, holdChild] }));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(publish).not.toHaveBeenCalled();
    f.assertReads();
  });
});
