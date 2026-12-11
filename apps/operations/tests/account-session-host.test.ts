import { afterEach, expect, it, vi } from 'vitest';
import { setOperationsAccountSession } from '../account-session-host';
import { operationsStaffSessions, readCurrentAssignments } from '../staff-session';

it('hands a bound session to the application store and clears it on host revocation', () => {
  expect(operationsStaffSessions.getSnapshot().session).toBeNull();
  setOperationsAccountSession({
    accountId: '11111111-1111-4111-8111-111111111111',
    personId: '22222222-2222-4222-8222-222222222222',
    bearerToken: 'synthetic',
  });
  expect(operationsStaffSessions.getSnapshot().session).not.toBeNull();
  setOperationsAccountSession(null);
  expect(operationsStaffSessions.getSnapshot().session).toBeNull();
});

it('clears the previous binding when the host sends an invalid replacement', () => {
  const session = {
    accountId: '11111111-1111-4111-8111-111111111111',
    personId: '22222222-2222-4222-8222-222222222222',
    bearerToken: 'synthetic',
  };
  setOperationsAccountSession(session);
  expect(() => setOperationsAccountSession({ ...session, bearerToken: '' })).toThrow(TypeError);
  expect(operationsStaffSessions.getSnapshot().session).toBeNull();
});

const prior = {
  accountId: '11111111-1111-4111-8111-111111111111',
  personId: '22222222-2222-4222-8222-222222222222', bearerToken: 'synthetic-old',
};
const current = {
  accountId: '33333333-3333-4333-8333-333333333333',
  personId: '44444444-4444-4444-8444-444444444444', bearerToken: 'synthetic-new',
};
const priorAssignment = {
  id: '55555555-5555-4555-8555-555555555555', capability: 'SAFETY_REVIEW' as const, scope: 'GLOBAL' as const,
  familyId: null, caseId: null, parentGrantId: null,
};
const ready = { kind: 'ready', assignments: [] };
const read = (publish: Parameters<typeof readCurrentAssignments>[2]) => readCurrentAssignments(operationsStaffSessions, operationsStaffSessions.getSnapshot(), publish);

afterEach(() => {
  setOperationsAccountSession(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('drops an in-flight result when the real Account host changes and adopts the new Account response', async () => {
  let resolvePriorResponse!: (response: Response) => void;
  const priorResponse = new Promise<Response>(resolve => { resolvePriorResponse = resolve; });
  const currentAssignment = { ...priorAssignment, id: '66666666-6666-4666-8666-666666666666', capability: 'QUALITY_REVIEW' };
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementationOnce(() => priorResponse).mockResolvedValueOnce(
    Response.json({ staffPrincipal: { accountId: current.accountId, personId: current.personId },
      assignments: [currentAssignment] }),
  );
  vi.stubGlobal('fetch', fetch);
  const publishPrior = vi.fn();
  const publishCurrent = vi.fn();
  expect(read(publishPrior)).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
  setOperationsAccountSession(prior);
  const priorSnapshot = operationsStaffSessions.getSnapshot();
  if (priorSnapshot.session === null) throw new Error('Expected the prior Account session');
  const priorRead = vi.spyOn(priorSnapshot.session, 'readAssignments');
  const stopPrior = read(publishPrior);
  setOperationsAccountSession(current);
  const stopCurrent = read(publishCurrent);
  resolvePriorResponse(Response.json({ staffPrincipal: { accountId: prior.accountId, personId: prior.personId },
    assignments: [priorAssignment] }));
  await expect(priorRead.mock.results[0]?.value).resolves.toEqual({ kind: 'ready', assignments: [priorAssignment] });
  await vi.waitFor(() => expect(publishCurrent).toHaveBeenCalledExactlyOnceWith({ kind: 'ready', assignments: [currentAssignment] }));
  expect(publishPrior).not.toHaveBeenCalled();
  expect(readCurrentAssignments(operationsStaffSessions, priorSnapshot, publishPrior)).toBeUndefined();
  expect(priorRead).toHaveBeenCalledOnce();
  expect(fetch.mock.calls.map(([, options]) => (options?.headers as Record<string, string>).Authorization)).toEqual(['Bearer synthetic-old', 'Bearer synthetic-new']);
  stopPrior?.();
  stopCurrent?.();
});

it.each(['switch', 'exit', 'invalid binding'])('drops a settled result changed before adoption (%s)', async change => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ staffPrincipal: null, assignments: [] })));
  setOperationsAccountSession(prior);
  const session = operationsStaffSessions.getSnapshot().session;
  if (session === null) throw new Error('Expected the prior Account session');
  type Reading = Awaited<ReturnType<typeof session.readAssignments>>;
  let publishSettledRead!: (reading: Reading) => void;
  const settledRead = new Promise<Reading>(resolve => { publishSettledRead = resolve; });
  vi.spyOn(session, 'readAssignments').mockReturnValue(settledRead);
  const publishPrior = vi.fn();
  const stopPrior = read(publishPrior);
  publishSettledRead({ kind: 'ready', assignments: [priorAssignment] });
  if (change === 'switch') setOperationsAccountSession(current);
  else if (change === 'exit') setOperationsAccountSession(null);
  else expect(() => setOperationsAccountSession({ ...current, bearerToken: '' })).toThrow(TypeError);
  await settledRead;
  expect(publishPrior).not.toHaveBeenCalled();
  const publishCurrent = vi.fn();
  const stopCurrent = read(publishCurrent);
  if (change === 'switch') await vi.waitFor(() => expect(publishCurrent).toHaveBeenCalledExactlyOnceWith(ready));
  else expect(stopCurrent).toBeUndefined();
  stopPrior?.();
  stopCurrent?.();
});
