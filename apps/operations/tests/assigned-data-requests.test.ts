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
  await expect(verify()).resolves.toEqual({ kind: 'unknown', recovery: { read: expect.any(Function), dispose: expect.any(Function) } });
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
  await expect(verify()).resolves.toEqual({ kind: 'unknown', recovery: { read: expect.any(Function), dispose: expect.any(Function) } });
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

const mine = 'MY_CLAIMED_PENDING_SCOPE';

async function readOwnPending() {
  const { session, request, owner } = setup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({ items: [item], nextCursor: null }));
  const result = await session.readDataRequests(assignment, 'a+/=', owner.signal, mine);
  if (result.kind !== 'ready' || !result.page.items[0]) throw new Error('Missing own pending request');
  const row = result.page.items[0];
  const verify = (key = 'own-scope-verification') =>
    session.verifyDataRequestScope(assignment, row, key, createRequestOwner().signal);
  return { session, request, owner, row, verify };
}

it('uses the explicit own view, original submitted time and separate verification without another claim', async () => {
  const { request, row, verify } = await readOwnPending();
  const url = new URL(String(request.mock.calls[1]?.[0]), 'https://fixture.invalid');
  expect(url.pathname).toBe(path);
  expect(Object.fromEntries(url.searchParams)).toEqual({ view: mine, cursor: 'a+/=' });
  expect(row).toEqual(item);
  expect(Object.isFrozen(row)).toBe(true);
  request.mockResolvedValueOnce(scope()).mockRejectedValueOnce(new Error('connection lost'));
  await expect(verify()).resolves.toEqual({ kind: 'unknown', recovery: { read: expect.any(Function), dispose: expect.any(Function) } });
  await expect(verify('different-key')).resolves.toEqual({ kind: 'forbidden' });
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(verified));
  await expect(verify()).resolves.toEqual({ kind: 'verified', receipt: verified });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  const writes = request.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(writes).toHaveLength(2);
  for (const [target, init] of writes) {
    expect(target).toBe(path + '/' + requestId + '/verify-scope');
    expect(init?.body).toBe('{}');
    expect(new Headers(init?.headers).get('Idempotency-Key')).toBe('own-scope-verification');
  }
});

it('rejects copied, ordinary, abandoned and superseded rows even when all four fields are identical', async () => {
  const { session, request, row, owner, verify } = await readOwnPending();
  const check = (candidate: typeof row) => session.verifyDataRequestScope(assignment, candidate, 'own-scope-verification', owner.signal);
  await expect(check({ ...row })).resolves.toEqual({ kind: 'forbidden' });
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({ items: [item], nextCursor: null }));
  const ordinary = await session.readDataRequests(assignment, undefined, owner.signal);
  expect(request.mock.calls[3]?.[0]).toBe(path);
  if (ordinary.kind !== 'ready' || !ordinary.page.items[0]) throw new Error('Missing ordinary row');
  await expect(check(ordinary.page.items[0])).resolves.toEqual({ kind: 'forbidden' });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(4);
  const stale = await readOwnPending();
  stale.owner.cancel();
  await expect(stale.verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(stale.request).toHaveBeenCalledTimes(2);
});

it.each([
  [grant], [assignment], [grant, { ...assignment, id: requestId }], [grant, { ...assignment, familyId: requestId }],
  [{ ...grant, id: personId }, { ...assignment, parentGrantId: personId }], [grant, assignment, { ...assignment, id: personId }],
])('requires the original current case assignment and parent authority before resuming verification', async (...rows) => {
  const { verify, request } = await readOwnPending();
  request.mockResolvedValueOnce(scope(rows));
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[2]?.[0]).toBe('/api/v1/staff/me');
});

it('drops a selected item when the page changes during the final assignment read', async () => {
  const { verify, request, owner } = await readOwnPending();
  request.mockImplementationOnce(async () => { owner.cancel(); return scope(); });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(3);
});

it('does not adopt a late own page after another view has been selected', async () => {
  const { session, request, owner } = setup();
  let finish!: (response: Response) => void;
  request.mockResolvedValueOnce(scope()).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({ items: [item], nextCursor: null }));
  const late = session.readDataRequests(assignment, undefined, owner.signal, mine);
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  const ordinary = await session.readDataRequests(assignment, undefined, owner.signal);
  expect(ordinary.kind).toBe('ready');
  finish(Response.json({ items: [item], nextCursor: null }));
  await expect(late).resolves.toEqual({ kind: 'error' });
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/v1/staff/me', path + '?view=' + mine, '/api/v1/staff/me', path]);
});

it.each([409, 404, 401])('invalidates a recovered row on %i without starting a second claim', async status => {
  const { verify, request } = await readOwnPending();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(error(status, 'DATA_REQUEST_SCOPE_UNAVAILABLE'));
  await expect(verify()).resolves.toEqual({ kind: status === 409 ? 'conflict' : status === 404 ? 'forbidden' : 'unauthenticated' });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  expect(request.mock.calls.filter(([, init]) => init?.method === 'POST').map(([url]) => url))
    .toEqual([path + '/' + requestId + '/verify-scope']);
});

async function attemptAndLoseReceipt() {
  const { session, request, owner, row, verify } = await readOwnPending();
  request.mockResolvedValueOnce(scope()).mockRejectedValueOnce(new Error('connection lost after dispatch'));
  const result = await verify();
  if (result.kind !== 'unknown' || !result.recovery) throw new Error('Missing actual recovery handle');
  return { session, request, owner, row, verify, recovery: result.recovery };
}

it('reads the original settled receipt without a second POST after the current list no longer includes the item', async () => {
  const { session, request, owner, verify, recovery } = await attemptAndLoseReceipt();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({ items: [], nextCursor: null }));
  await expect(session.readDataRequests(assignment, undefined, owner.signal, mine))
    .resolves.toEqual({ kind: 'ready', page: { items: [], nextCursor: null } });
  await expect(verify()).resolves.toEqual({ kind: 'forbidden' });
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(verified)).mockResolvedValueOnce(scope());
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'verified', receipt: verified });
  const calls = request.mock.calls.filter(([url]) => url === path + '/' + requestId + '/verify-scope');
  expect(calls.map(([, options]) => options?.method)).toEqual(['POST', 'GET']);
  expect(calls[1]![1]?.body).toBeNull();
  expect(new Headers(calls[1]![1]?.headers).get('Idempotency-Key')).toBe('own-scope-verification');
  expect(calls[1]![1]?.cache).toBe('no-store');
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  expect(request.mock.calls.filter(([url]) => url === path + '/' + requestId + '/verify-scope')).toHaveLength(2);
});

it('does not create a recovery handle from an authority read that failed before any POST', async () => {
  const { request, verify } = await readOwnPending();
  request.mockRejectedValueOnce(new Error('scope unavailable before dispatch'));
  await expect(verify()).resolves.toEqual({ kind: 'unknown' });
  expect(request.mock.calls.filter(([, opts]) => opts?.method === 'POST')).toHaveLength(0);
});

it.each([404, 503])('reports %i receipt lookup without inferring success or writing', async status => {
  const { recovery, request, owner } = await attemptAndLoseReceipt();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(error(status, 'DATA_RIGHTS_CASE_UNAVAILABLE'))
    .mockResolvedValueOnce(scope());
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: status === 404 ? 'unavailable' : 'unknown' });
  expect(request.mock.calls.filter(([, opts]) => opts?.method === 'POST')).toHaveLength(1);
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(verified)).mockResolvedValueOnce(scope());
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'verified', receipt: verified });
});

it('disposes a recovery handle when original assignment is lost before or after GET', async () => {
  const before = await attemptAndLoseReceipt();
  before.request.mockResolvedValueOnce(scope([grant]));
  await expect(before.recovery.read(before.owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  expect(before.request.mock.calls.filter(([url]) => url === path + '/' + requestId + '/verify-scope')).toHaveLength(1);
  const after = await attemptAndLoseReceipt();
  after.request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json(verified)).mockResolvedValueOnce(scope([grant]));
  await expect(after.recovery.read(after.owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  const count = after.request.mock.calls.length;
  await expect(after.recovery.read(after.owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  expect(after.request.mock.calls).toHaveLength(count);
});

it('rejects a late GET after the original account session is retired', async () => {
  const { session, request, recovery, owner } = await attemptAndLoseReceipt();
  let finish!: (response: Response) => void;
  request.mockResolvedValueOnce(scope()).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pendingRead = recovery.read(owner.signal);
  await vi.waitFor(() => expect(request.mock.calls.filter(([url]) => url === path + '/' + requestId + '/verify-scope')).toHaveLength(2));
  session.retireReferralContact?.();
  finish(Response.json(verified));
  await expect(pendingRead).resolves.toEqual({ kind: 'unknown' });
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'forbidden' });
});

it('explicit disposal invalidates an unused recovery without additional calls', async () => {
  const { recovery, request, owner } = await attemptAndLoseReceipt();
  const count = request.mock.calls.length;
  recovery.dispose();
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  expect(request.mock.calls).toHaveLength(count);
});

it('does not keep a recovery handle after an explicit denial from the receipt endpoint', async () => {
  const { recovery, request, owner } = await attemptAndLoseReceipt();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(error(403, 'FORBIDDEN')).mockResolvedValueOnce(scope());
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  const count = request.mock.calls.length;
  await expect(recovery.read(owner.signal)).resolves.toEqual({ kind: 'forbidden' });
  expect(request.mock.calls).toHaveLength(count);
});

const progressView = 'MY_VERIFIED_PENDING_PROCESSING';
const progressPage = {
  items: [{ ...verified, status: 'IN_PROGRESS', pendingCategories: ['SOURCE', 'EVIDENCE'] }],
  nextCursor: 'vp1.c3ludGhldGlj',
};
const progressPath = path + '?view=' + progressView;
const progressSetup = () => {
  const fixture = setup();
  return { ...fixture, progress: (cursor?: string) =>
    fixture.session.readVerifiedProcessing(assignment, cursor, fixture.owner.signal) };
};
const processingError = (status: number, code: string) => Response.json({ code, message: 'Isolated fixture' }, { status, headers: {'Cache-Control': 'private, no-store'} });
const processingResponse = (body: unknown) => Response.json(body, { headers: {'Cache-Control': 'private, no-store'} });

it('reads the exact new view and opaque cursor with the original assignment before and after, without an idempotency key or writes', async () => {
  const { request, progress } = progressSetup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(progressPage)).mockResolvedValueOnce(scope());
  await expect(progress('vp1.b2xk')).resolves.toEqual({kind:'ready',page:progressPage});
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/v1/staff/me',progressPath+'&cursor=vp1.b2xk','/api/v1/staff/me']);
  for (const [, options] of request.mock.calls) {
    expect(options?.method).toBe('GET');
    expect(options?.body).toBeNull();
    expect(new Headers(options?.headers).has('Idempotency-Key')).toBe(false);
  }
});
it.each(['PARTIAL','FAILED'])('does not infer a different status or another category from a %s response', async status => {
  const { request, progress } = progressSetup();
  const page={items:[{...verified,status,pendingCategories:['EXPORT']}],nextCursor:null};
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(page)).mockResolvedValueOnce(scope());
  await expect(progress()).resolves.toEqual({kind:'ready',page});
});
it('accepts only a true authorized empty page, not a missing authority or unavailable source', async () => {
  const { request, progress } = progressSetup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse({items:[],nextCursor:null})).mockResolvedValueOnce(scope())
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingError(503,'DATA_RIGHTS_PROCESSING_UNAVAILABLE'))
    .mockResolvedValueOnce(scope([grant]));
  await expect(progress()).resolves.toEqual({kind:'ready',page:{items:[],nextCursor:null}});
  await expect(progress()).resolves.toEqual({kind:'error'});
  await expect(progress()).resolves.toEqual({kind:'forbidden'});
  expect(request.mock.calls.filter(([url])=>url===progressPath)).toHaveLength(2);
});
it.each([401,404])('returns actual denial %i without showing previous rows',async status=>{
  const {request,progress}=progressSetup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingError(status,'DATA_RIGHTS_CASE_UNAVAILABLE'));
  await expect(progress()).resolves.toEqual({kind:status===401?'unauthenticated':'forbidden'});
});
it.each([502,500])('does not treat provider or service %i as a legitimate empty list',async status=>{
  const {request,progress}=progressSetup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingError(status,'UNAVAILABLE'));
  await expect(progress()).resolves.toEqual({kind:'error'});
});
it.each([
  {items:[item],nextCursor:null},
  {items:[{...progressPage.items[0],status:'COMPLETE'}],nextCursor:null},
  {items:[{...progressPage.items[0],pendingCategories:['EVIDENCE','SOURCE']}],nextCursor:null},
  {items:[{...progressPage.items[0],pendingCategories:['SOURCE','SOURCE']}],nextCursor:null},
  {items:[{...progressPage.items[0],pendingCategories:[]}],nextCursor:null},
  {items:[{...progressPage.items[0],title:'hidden original content'}],nextCursor:null},
  {items:[progressPage.items[0],progressPage.items[0]],nextCursor:null},
  {items:[progressPage.items[0]],nextCursor:'legacy_cursor'},
  {items:[],nextCursor:'vp1.next'},
])('rejects a malformed or misplaced processing projection',async body=>{
  const {request,progress}=progressSetup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(body));
  await expect(progress()).resolves.toEqual({kind:'error'});
  expect(request).toHaveBeenCalledTimes(2);
});
it('rejects the new projection on the old default and owned-pending views',async ()=>{
  const {request,session,owner}=progressSetup();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(progressPage))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(progressPage));
  await expect(session.readDataRequests(assignment,undefined,owner.signal)).resolves.toEqual({kind:'error'});
  await expect(session.readDataRequests(assignment,undefined,owner.signal,mine)).resolves.toEqual({kind:'error'});
  expect(request.mock.calls).toHaveLength(4);
});
it('does not reoffer an old claim after entering progress and never creates a verification target from a progress row', async ()=>{
  const {session,request,owner,row,verify}=await readOwnPending();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(progressPage)).mockResolvedValueOnce(scope());
  const result=await session.readVerifiedProcessing(assignment,undefined,owner.signal);
  if(result.kind!=='ready')throw new Error('Missing progress');
  await expect(verify()).resolves.toEqual({kind:'forbidden'});
  await expect(session.verifyDataRequestScope(assignment,{...row},'progress-not-a-claim',owner.signal)).resolves.toEqual({kind:'forbidden'});
  expect(request.mock.calls.filter(([,options])=>options?.method==='POST')).toHaveLength(0);
});
it('rejects invalid/repeated cursors and offers a first-page restart on an actual 422',async ()=>{
  const {request,progress}=progressSetup();
  await expect(progress('legacy')).resolves.toEqual({kind:'invalidCursor'});
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(progressPage))
    .mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingError(422,'VALIDATION_ERROR'));
  await expect(progress(progressPage.nextCursor)).resolves.toEqual({kind:'error'});
  await expect(progress('vp1.b2xk')).resolves.toEqual({kind:'invalidCursor'});
});
it('rejects late rows when the original grant was replaced or revoked during the read',async ()=>{
  const {request,progress}=progressSetup();
  const replacement={...assignment,id:requestId};
  request.mockResolvedValueOnce(scope()).mockResolvedValueOnce(processingResponse(progressPage)).mockResolvedValueOnce(scope([grant,replacement]));
  await expect(progress()).resolves.toEqual({kind:'forbidden'});
});
it('after selecting an older list, neither a late progress success nor 401 may escape the retired read generation',async ()=>{
  for(const late of [processingResponse(progressPage),processingError(401,'UNAUTHENTICATED')]){
    const {request,progress,session,owner}=progressSetup();
    let finish!: (response:Response)=>void;
    request.mockResolvedValueOnce(scope()).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}))
       .mockResolvedValueOnce(scope()).mockResolvedValueOnce(Response.json({items:[item],nextCursor:null}));
    const pending=progress();
    await vi.waitFor(()=>expect(request).toHaveBeenCalledTimes(2));
    await expect(session.readDataRequests(assignment,undefined,owner.signal)).resolves.toMatchObject({kind:'ready'});
    finish(late);
    await expect(pending).resolves.toEqual({kind:'error'});
  }
});
