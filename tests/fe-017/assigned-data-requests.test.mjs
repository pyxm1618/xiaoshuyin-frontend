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
