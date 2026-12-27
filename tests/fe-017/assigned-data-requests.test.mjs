import '../../apps/operations/tests/assigned-data-requests.test.ts';

import { expect, it, vi } from 'vitest';
import { createBrowserStaffSession, createStaffSessionStore } from '../../apps/operations/staff-session';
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

it.each(['recover', 'replace'])('settled receipt GET survives an empty pending list, but never a replaced account (%s)', async mode => {
  const principal = { accountId: crypto.randomUUID(), personId: crypto.randomUUID() };
  const grant = { id: crypto.randomUUID(), scope: 'GLOBAL', familyId: null, caseId: null, parentGrantId: null, capability: 'DATA_RIGHTS' };
  const assignment = { ...grant, id: crypto.randomUUID(), scope: 'CASE', familyId: crypto.randomUUID(),
    caseId: crypto.randomUUID(), parentGrantId: grant.id };
  const item = { requestId: crypto.randomUUID(), submittedAt: '2026-12-12T08:10:05.123456Z',
    type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE' };
  const path = '/api/v1/staff/cases/' + assignment.caseId + '/data-requests';
  const command = path + '/' + item.requestId + '/verify-scope';
  const originalKey = crypto.randomUUID();
  const receipt = { requestId: item.requestId, verifiedAt: '2026-12-13T08:10:05.123456Z',
    onlineDueAt: '2026-12-20T08:10:05.123456Z' };
  let pending = true, finish;
  const request = vi.fn(async (url, init) => {
    if (url === '/api/v1/staff/me') return Response.json({ staffPrincipal: principal, assignments: [grant, assignment] });
    if (url === path + '?view=MY_CLAIMED_PENDING_SCOPE') return Response.json({ items: pending ? [item] : [], nextCursor: null });
    expect(url).toBe(command);
    expect(new Headers(init.headers).get('Idempotency-Key')).toBe(originalKey);
    if (init.method === 'POST') {
      expect(init.body).toBe('{}');
      pending = false;
      throw new Error('response lost after synthetic settlement');
    }
    expect(init.method).toBe('GET');
    expect(init.body).toBeNull();
    return mode === 'replace' ? new Promise(resolve => { finish = resolve; }) : Response.json(receipt);
  });
  const current = createBrowserStaffSession({ ...principal, bearerToken: 'synthetic-old', request });
  const store = createStaffSessionStore();
  store.replace(current);
  const { signal } = createRequestOwner();
  const read = () => current.readDataRequests(assignment, undefined, signal, 'MY_CLAIMED_PENDING_SCOPE');
  const row = (await read()).page.items[0];
  const unknown = await current.verifyDataRequestScope(assignment, row, originalKey, signal);
  expect(unknown).toMatchObject({ kind: 'unknown', recovery: { read: expect.any(Function), dispose: expect.any(Function) } });
  await expect(read()).resolves.toEqual({ kind: 'ready', page: { items: [], nextCursor: null } });
  await expect(current.verifyDataRequestScope(assignment, row, originalKey, signal)).resolves.toEqual({ kind: 'forbidden' });
  const recover = unknown.recovery.read(signal);
  if (mode === 'replace') {
    await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
    const next = createBrowserStaffSession({ accountId: crypto.randomUUID(), personId: crypto.randomUUID(),
      bearerToken: 'synthetic-next', request: vi.fn() });
    store.replace(next);
    finish(Response.json(receipt));
    await expect(recover).resolves.toEqual({ kind: 'unknown' });
    await expect(unknown.recovery.read(signal)).resolves.toEqual({ kind: 'forbidden' });
    expect(store.getSnapshot().session).toBe(next);
  } else {
    await expect(recover).resolves.toEqual({ kind: 'verified', receipt });
    await expect(unknown.recovery.read(signal)).resolves.toEqual({ kind: 'forbidden' });
  }
  expect(request.mock.calls.filter(([url]) => url === command).map(([, init]) => init.method)).toEqual(['POST', 'GET']);
});

it.each([200,401])('retires an actual in-flight progress request before another Staff session accepts results (%i)', async code=>{
  const principal={accountId:crypto.randomUUID(),personId:crypto.randomUUID()};
  const grant={id:crypto.randomUUID(),scope:'GLOBAL',familyId:null,caseId:null,parentGrantId:null,capability:'DATA_RIGHTS'};
  const assignment={...grant,id:crypto.randomUUID(),scope:'CASE',familyId:crypto.randomUUID(),caseId:crypto.randomUUID(),parentGrantId:grant.id};
  const path='/api/v1/staff/cases/'+assignment.caseId+'/data-requests?view=MY_VERIFIED_PENDING_PROCESSING';
  const item={requestId:crypto.randomUUID(),status:'IN_PROGRESS',verifiedAt:'2026-12-13T08:10:05.123456Z',onlineDueAt:'2026-12-20T08:10:05.123456Z',pendingCategories:['SOURCE']};
  let finish;
  const request=vi.fn(async (url,init)=>{
    expect(init.method).toBe('GET');
    expect(new Headers(init.headers).has('Idempotency-Key')).toBe(false);
    if(url==='/api/v1/staff/me')return Response.json({staffPrincipal:principal,assignments:[grant,assignment]});
    expect(url).toBe(path);
    return new Promise(resolve=>{finish=resolve});
  });
  const store=createStaffSessionStore();
  const former=createBrowserStaffSession({...principal,bearerToken:'synthetic-first',request});
  store.replace(former);
  const pending=former.readVerifiedProcessing(assignment,undefined,createRequestOwner().signal);
  await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));
  const current=createBrowserStaffSession({accountId:crypto.randomUUID(),personId:crypto.randomUUID(),bearerToken:'synthetic-next',request:vi.fn()});
  store.replace(current);
  finish(code===200?Response.json({items:[item],nextCursor:null},{headers:{'Cache-Control':'private, no-store'}}):Response.json({code:'UNAUTHENTICATED',message:'Isolated fixture'},{status:401,headers:{'Cache-Control':'private, no-store'}}));
  await expect(pending).resolves.toEqual({kind:'error'});
  expect(store.getSnapshot().session).toBe(current);
  expect(request).toHaveBeenCalledTimes(2);
});
