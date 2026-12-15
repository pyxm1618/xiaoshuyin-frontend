import '../../apps/operations/tests/assigned-data-requests.test.ts';

import { expect, it, vi } from 'vitest';
import { createBrowserStaffSession } from '../../apps/operations/staff-session';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';

it('never offers an unbound receipt to the verification endpoint after a new login', async () => {
  const request = vi.fn();
  const session = createBrowserStaffSession({ accountId: crypto.randomUUID(), personId: crypto.randomUUID(),
    bearerToken: 'synthetic', request });
  const assignment = { id: crypto.randomUUID(), scope: 'CASE', familyId: crypto.randomUUID(),
    caseId: crypto.randomUUID(), parentGrantId: crypto.randomUUID(), capability: 'DATA_RIGHTS' };
  const receipt = { requestId: crypto.randomUUID(), claimedAt: '2026-12-12T08:30:05.123456Z' };
  await expect(session.verifyDataRequestScope(assignment, receipt, crypto.randomUUID(), createRequestOwner().signal))
    .resolves.toEqual({ kind: 'forbidden' });
  expect(request).not.toHaveBeenCalled();
});

it('re-enters through the current staff session and cannot act on a matching row from a former session', async () => {
  const principal = { accountId: crypto.randomUUID(), personId: crypto.randomUUID() };
  const grant = { id: crypto.randomUUID(), scope: 'GLOBAL', familyId: null, caseId: null, parentGrantId: null, capability: 'DATA_RIGHTS' };
  const assignment = { ...grant, id: crypto.randomUUID(), scope: 'CASE', familyId: crypto.randomUUID(),
    caseId: crypto.randomUUID(), parentGrantId: grant.id };
  const item = { requestId: crypto.randomUUID(), submittedAt: '2026-12-12T08:10:05.123456Z',
    type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE' };
  const path = '/api/v1/staff/cases/' + assignment.caseId + '/data-requests';
  let pending = true;
  const request = vi.fn(async (url, init) => {
    if (url === '/api/v1/staff/me') return Response.json({ staffPrincipal: principal, assignments: [grant, assignment] });
    if (url === path + '?view=MY_CLAIMED_PENDING_SCOPE') return Response.json({ items: pending ? [item] : [], nextCursor: null });
    if (url !== path + '/' + item.requestId + '/verify-scope' || init.method !== 'POST') throw new Error('Unexpected staff request');
    pending = false;
    return Response.json({ requestId: item.requestId, verifiedAt: '2026-12-13T08:10:05.123456Z', onlineDueAt: '2026-12-20T08:10:05.123456Z' });
  });
  const enter = bearerToken => createBrowserStaffSession({ ...principal, bearerToken, request });
  const { signal } = createRequestOwner();
  const read = session => session.readDataRequests(assignment, undefined, signal, 'MY_CLAIMED_PENDING_SCOPE');
  const former = await read(enter('synthetic-first'));
  const current = enter('synthetic-second');
  const verify = row => current.verifyDataRequestScope(assignment, row, crypto.randomUUID(), signal);
  await expect(verify(former.page.items[0])).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(2);
  const fresh = await read(current);
  await expect(verify(fresh.page.items[0])).resolves.toMatchObject({ kind: 'verified', receipt: { requestId: item.requestId } });
  await expect(read(current)).resolves.toEqual({ kind: 'ready', page: { items: [], nextCursor: null } });
  expect(request.mock.calls.filter(([, init]) => init.method === 'POST')).toHaveLength(1);
});
