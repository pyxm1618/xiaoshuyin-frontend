import { expect, it, vi } from 'vitest';
import { createRequestOwner } from '../../miniprogram/transport/lifecycle';
import { createBrowserStaffSession, type StaffAssignment } from '../staff-session';

const accountId = '11111111-1111-4111-8111-111111111111';
const personId = '22222222-2222-4222-8222-222222222222';
const grantId = '33333333-3333-4333-8333-333333333333';
const familyId = '44444444-4444-4444-8444-444444444444';
const caseId = '55555555-5555-4555-8555-555555555555';
const assignmentId = '66666666-6666-4666-8666-666666666666';
const requestId = '77777777-7777-4777-8777-777777777777';
const grant = { id: grantId, capability: 'DATA_RIGHTS', scope: 'GLOBAL', familyId: null,
  caseId: null, parentGrantId: null } satisfies StaffAssignment;
const assignment = { ...grant, id: assignmentId, scope: 'CASE', familyId, caseId,
  parentGrantId: grantId } satisfies StaffAssignment;
const submittedAt = '2026-12-12T08:10:05.123456Z';
const item = { requestId, type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE', submittedAt };
const receipt = { requestId, claimedAt: '2026-12-12T08:30:05.123456Z' };
const scope = (assignments: StaffAssignment[] = [grant, assignment]) => Response.json({ staffPrincipal: { accountId, personId }, assignments });
const error = (status: number, code: string) => Response.json({ code, message: 'Isolated fixture' }, { status });
const path = '/api/v1/staff/cases/' + caseId + '/data-requests';

function setup() {
  const request = vi.fn<typeof fetch>();
  const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic', request });
  const owner = createRequestOwner();
  return { request, session, read: (cursor?: string) => session.readDataRequests(assignment, cursor, owner.signal),
    claim: () => session.claimDataRequest(assignment, requestId, 'claim-key-own-work', owner.signal), owner };
}

it('reads only the assigned Case with the opaque cursor and rejects unprojected fields', async () => {
  const { request, read } = setup();
  const page = { items: [item], nextCursor: null };
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(page))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({
      ...page, items: [{ ...item, requesterName: 'Unexpected field' }],
    }));
  await expect(read('a+/=')).resolves.toEqual({ kind: 'ready', page });
  expect(request.mock.calls[1]?.[0]).toBe(path + '?cursor=a%2B%2F%3D');
  await expect(read()).resolves.toEqual({ kind: 'error' });
});

it('passes the real JSON body and keeps case, request and key on an unknown-outcome retry', async () => {
  const { request, claim } = setup();
  request.mockResolvedValueOnce(scope()).mockRejectedValueOnce(new Error('connection lost'))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(receipt));
  await expect(claim()).resolves.toEqual({ kind: 'unknown' });
  await expect(claim()).resolves.toEqual({ kind: 'claimed', receipt });
  const posts = request.mock.calls.filter(([, options]) => options?.method === 'POST');
  expect(posts).toHaveLength(2);
  for (const [url, options] of posts) {
    expect(url).toBe(path + '/' + requestId + '/claim');
    expect(options?.body).toBe('{}');
    const headers = new Headers(options?.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Idempotency-Key')).toBe('claim-key-own-work');
    expect(options?.cache).toBe('no-store');
  }
});

it('distinguishes conflict, mismatched receipt, and scope loss from success', async () => {
  const { request, claim } = setup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(error(409, 'DATA_REQUEST_CLAIM_CONFLICT'))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({ ...receipt, requestId: familyId }))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(error(404, 'DATA_RIGHTS_CASE_UNAVAILABLE'));
  await expect(claim()).resolves.toEqual({ kind: 'conflict' });
  await expect(claim()).resolves.toEqual({ kind: 'unknown' });
  await expect(claim()).resolves.toEqual({ kind: 'forbidden' });
});

it.each([
  [grant], [assignment], [grant, { ...assignment, capability: 'EXCEPTION_SUPPORT' as const }],
  [grant, { ...assignment, id: familyId }], [grant, assignment, { ...assignment, id: familyId }],
])('never dispatches a list or claim after the exact assignment ceases to qualify', async (...assignments) => {
  const { request, read, claim } = setup();
  request.mockResolvedValueOnce(scope(assignments)).mockResolvedValueOnce(scope(assignments));
  await expect(read()).resolves.toEqual({ kind: 'forbidden' });
  await expect(claim()).resolves.toEqual({ kind: 'forbidden' });
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/v1/staff/me', '/api/v1/staff/me']);
});

it('cancels an in-flight claim and discards the late exact receipt', async () => {
  const { request, claim, owner } = setup();
  let respond: (response: Response) => void = () => { throw new Error('Missing pending response'); };
  request.mockResolvedValueOnce(scope()).mockImplementationOnce(() => new Promise(resolve => { respond = resolve; }));
  const pending = claim();
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  owner.cancel();
  respond(Response.json(receipt));
  await expect(pending).resolves.toEqual({ kind: 'unknown' });
});

const verified = { requestId, verifiedAt: '2026-12-12T08:40:05.123456Z', onlineDueAt: '2026-12-19T08:40:05.123456Z' };

async function claimedRequest() {
  const { session, request, owner, claim } = setup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(receipt));
  const result = await claim();
  if (result.kind !== 'claimed') throw new Error('Expected current claim');
  return { request, owner, verify: (key = 'scope-key-own-work', row = assignment) =>
    session.verifyDataRequestScope(row, result.receipt, key, owner.signal) };
}

it('requires a separate action and exact original assignment, then recovers only with the verification key', async () => {
  const { request, verify } = await claimedRequest();
  await expect(verify('claim-key-own-work')).resolves.toEqual({ kind: 'forbidden' });
  await expect(verify(undefined, { ...assignment, caseId: familyId })).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(2);
  request.mockResolvedValueOnce(scope()).mockRejectedValueOnce(new Error('connection lost'))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(verified));
  await expect(verify()).resolves.toEqual({ kind: 'unknown' });
  await expect(verify('different-key')).resolves.toEqual({ kind: 'forbidden' });
  await expect(verify()).resolves.toEqual({ kind: 'verified', receipt: verified });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(6);
  for (const [url, init] of [request.mock.calls[3]!, request.mock.calls[5]!]) {
    expect(url).toBe(path + '/' + requestId + '/verify-scope');
    expect(init?.body).toBe('{}');
    expect(new Headers(init?.headers).get('Idempotency-Key')).toBe('scope-key-own-work');
  }
});

it.each([409, 422, 401, 403, 404])('stops verification after %i', async status => {
  const { request, verify } = await claimedRequest();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(error(status, 'DATA_REQUEST_SCOPE_UNAVAILABLE'));
  await expect(verify()).resolves.toEqual({ kind: status === 409 ? 'conflict' : status === 422 ? 'error'
    : status === 401 ? 'unauthenticated' : 'forbidden' });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(4);
});

it.each([{ ...verified, requestId: caseId }, { ...verified, verifiedAt: 'invalid' },
  { ...verified, onlineDueAt: submittedAt }])('rejects a mismatched or invalid verification receipt', async candidate => {
  const { request, verify } = await claimedRequest();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(candidate));
  await expect(verify()).resolves.toEqual({ kind: 'unknown' });
});

it('rechecks authority and rejects late verification after cancellation', async () => {
  const revoked = await claimedRequest();
  revoked.request.mockResolvedValueOnce(scope([grant]));
  await expect(revoked.verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(revoked.request).toHaveBeenCalledTimes(3);
  const { request, verify, owner } = await claimedRequest();
  request.mockResolvedValueOnce(scope()).mockImplementationOnce(async () => {
    owner.cancel();
    return Response.json(verified);
  });
  await expect(verify()).resolves.toEqual({ kind: 'unknown' });
});
