import { describe, expect, it, vi } from 'vitest';
import { createRequestOwner } from '../../miniprogram/transport/lifecycle';
import { createBrowserStaffSession, createStaffSessionStore } from '../staff-session';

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
