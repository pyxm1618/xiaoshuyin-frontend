import { expect, it, vi } from 'vitest';
import { createRequestOwner } from '../../miniprogram/transport/lifecycle';
import { createBrowserStaffSession, type StaffAssignment } from '../staff-session';

const accountId = '11111111-1111-4111-8111-111111111111';
const personId = '22222222-2222-4222-8222-222222222222';
const grantId = '33333333-3333-4333-8333-333333333333';
const familyId = '44444444-4444-4444-8444-444444444444';
const caseId = '55555555-5555-4555-8555-555555555555';
const assignmentId = '66666666-6666-4666-8666-666666666666';
const grant = { id: grantId, capability: 'EXCEPTION_SUPPORT', scope: 'GLOBAL', familyId: null,
  caseId: null, parentGrantId: null } satisfies StaffAssignment;
const assignment = { ...grant, id: assignmentId, scope: 'CASE', familyId, caseId,
  parentGrantId: grantId } satisfies StaffAssignment;
const item = { referralId: '77777777-7777-4777-8777-777777777777', status: 'ACCEPTED', version: 2,
  recordedAt: '2026-12-10T14:21:00.000Z' };

// Another legal projection of the same GET must not be shown as the default list.
const serviceItem = { referralId: item.referralId, status: 'ACCEPTED', version: 2, serviceLabel: 'Service B',
  contactEvents: [{ occurredAt: item.recordedAt, description: 'Fixture attempt',
    evidenceRef: { sourceId: 'fixture', recordId: 'contact-2', recordVersion: '1' } }] };
const contactedItem = { ...item, referralId: '88888888-8888-4888-8888-888888888888', status: 'CONTACTED' };

function setup(assignments: StaffAssignment[], result: Response) {
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ staffPrincipal: { accountId, personId }, assignments }))
    .mockResolvedValueOnce(result);
  const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic', request });
  return { request, read: () => session.readAssignedReferrals(caseId, createRequestOwner().signal) };
}

it.each([
  [200, { caseId, items: [item] }, { kind: 'ready', items: [item] }],
  [200, { caseId, items: [item, contactedItem] }, { kind: 'ready', items: [item, contactedItem] }],
  [200, { caseId, items: [serviceItem] }, { kind: 'error' }],
  [200, { caseId, items: [contactedItem, serviceItem] }, { kind: 'error' }],
  [200, { caseId, items: [{ ...serviceItem, recordedAt: item.recordedAt }] }, { kind: 'error' }],
  [200, { caseId, items: [] }, { kind: 'ready', items: [] }],
  [200, { caseId: familyId, items: [] }, { kind: 'error' }],
  [200, { caseId, items: [item, item] }, { kind: 'error' }],
  [200, { caseId, items: [{ ...item, contactName: 'unexpected' }] }, { kind: 'error' }],
  [401, {}, { kind: 'unauthenticated' }],
  [404, {}, { kind: 'forbidden' }],
  [503, {}, { kind: 'error' }],
])('checks the precise assigned Case GET and handles HTTP %i without a write', async (status, body, expected) => {
  const { read, request } = setup([grant, assignment], Response.json(body, { status }));
  await expect(read()).resolves.toEqual(expected);
  expect(request.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
    ['/api/v1/staff/me', 'GET'], ['/api/v1/staff/cases/' + caseId + '/referrals', 'GET'],
  ]);
  expect(request.mock.calls[1]?.[1]).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' });
});

it.each([
  [grant], [assignment], [grant, { ...assignment, capability: 'SAFETY_REVIEW' as const }],
  [grant, assignment, { ...assignment, id: familyId }],
])('opens no referral request without a unique current same-capability Case assignment under its grant', async (...assignments) => {
  const { read, request } = setup(assignments, Response.json({ caseId, items: [] }));
  await expect(read()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(1);
});

import { createContactWork, type ContactCandidate, type ContactPorts } from '../assigned-referrals';
const normal: ContactCandidate = {
  title: '服务甲', detail: '值班人员已尝试联系', when: '2026-12-10T15:00:00Z',
  referral: item.referralId, revision: 2, evidence: { sourceId: 'source', recordId: 'event', recordVersion: 'v1' },
};
const second: ContactCandidate = { ...normal, title: '服务乙', referral: grantId,
  evidence: { ...normal.evidence, recordId: 'event2' } };
const goodReceipt = { id: second.referral, caseId, status: 'CONTACTED' as const, version: 3, recordedAt: item.recordedAt };
const ready = <T>(items: T[]) => ({ kind: 'ready' as const, items });
function contactSetup() {
  const scope = vi.fn<ContactPorts['authorize']>().mockResolvedValue('ready');
  const read = vi.fn<ContactPorts['select']>().mockResolvedValue(ready([normal, second]));
  const post = vi.fn<ContactPorts['post']>().mockResolvedValue({ kind: 'receipt', receipt: goodReceipt });
  const work = createContactWork({ authorize: scope, select: read, post }, caseId);
  const sig = createRequestOwner().signal;
  async function choices() { const r = await work.read(sig); if (r.kind !== 'ready') throw Error('no choices'); return r.items; }
  return { work, sig, scope, read, post, choices };
}
it('only the distinguishable human-readable selection can authorize a write', async () => {
  const t = contactSetup();
  t.read.mockResolvedValue(ready([normal, { ...normal, title: ' 服务甲 ', referral: familyId }, second]));
  const rows = await t.choices();
  expect(rows.map(r => r.available)).toEqual([false,false,true]);
  expect(t.work.confirm(rows[0]!)).toBe(false);
  expect(t.work.confirm({ ...rows[2]! })).toBe(false);
  expect(t.work.confirm(rows[2]!)).toBe(true);
  expect(t.post).not.toHaveBeenCalled();
  await expect(t.work.submit(t.sig)).resolves.toEqual({ kind:'recorded', at: item.recordedAt });
  expect(t.post.mock.calls[0]?.[0]).toMatchObject({referral: second.referral, evidence: second.evidence, revision:2});
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'stale'});
  expect(t.post).toHaveBeenCalledTimes(1);
});
it('preserves the original intent/key after a lost reply even when ACCEPTED no longer exists', async () => {
  const t = contactSetup(); const rows = await t.choices(); t.work.confirm(rows[1]!);
  t.post.mockResolvedValueOnce({kind:'unknown'});
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'unknown'});
  const first = t.post.mock.calls[0]; t.read.mockResolvedValue(ready([]));
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'recorded',at:item.recordedAt});
  expect(t.post.mock.calls[1]?.slice(0,2)).toEqual(first?.slice(0,2));
  expect(t.read).toHaveBeenCalledTimes(2);
});
it.each([
  {...goodReceipt, id:normal.referral}, {...goodReceipt, caseId:familyId}, {...goodReceipt, version:2},
  {...goodReceipt, version:4}, {...goodReceipt, status:'CONNECTED' as const}, {...goodReceipt, recordedAt:'invalid'},
])('rejects an inexact or unrelated receipt, even if the row independently disappeared',async receipt=>{
  const t=contactSetup(); t.work.confirm((await t.choices())[1]!);
  t.post.mockResolvedValue({kind:'receipt',receipt});
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'unknown'});
  t.scope.mockResolvedValue('forbidden');
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'forbidden'});
  expect(t.post).toHaveBeenCalledTimes(1);
});
it.each(['conflict','ineligible','forbidden','unauthenticated'] as const)('never replays a definitive %s',async kind=>{
  const t=contactSetup(); t.work.confirm((await t.choices())[1]!);
  t.post.mockResolvedValueOnce({kind});
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind});
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'stale'});
});
it('honors revocation, evidence changes and newly ambiguous service/event labels before sending',async()=>{
  for(const replacement of [[{...second,revision:3}], [{...second,evidence:{...second.evidence,recordVersion:'v2'}}],
    [second,{...second,referral:familyId}], []]) {
    const t=contactSetup(); t.work.confirm((await t.choices())[1]!);
    t.read.mockResolvedValue(ready(replacement));
    await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'ineligible'}); expect(t.post).not.toHaveBeenCalled();
  }
});
it('cancellation is zero-write; double-submit is blocked and late receipt after leaving is rejected',async()=>{
  const t=contactSetup(); const rows=await t.choices();
  t.work.confirm(rows[1]!);t.work.cancel();await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'stale'});
  expect(t.post).not.toHaveBeenCalled(); t.work.confirm(rows[1]!);
  let resolve!:(r:{kind:'receipt';receipt:typeof goodReceipt})=>void;
  const pending=new Promise<{kind:'receipt';receipt:typeof goodReceipt}>(res=>{resolve=res;});
  t.post.mockReturnValue(pending); const first=t.work.submit(t.sig);
  await vi.waitFor(()=>expect(t.post).toHaveBeenCalledOnce());
  await expect(t.work.submit(t.sig)).resolves.toEqual({kind:'busy'});
  t.work.dispose();resolve({kind:'receipt',receipt:goodReceipt});await expect(first).resolves.toEqual({kind:'stale'});
});
it('uses existing authenticated typed POST; re-reads the original grant; sends only the original source evidence and quoted version',async()=>{
  const request=vi.fn<typeof fetch>().mockImplementation(async url=>String(url).endsWith('/staff/me')
    ?Response.json({staffPrincipal:{accountId,personId},assignments:[grant,assignment]})
    :Response.json(goodReceipt));
  const reader=vi.fn().mockResolvedValue(ready([normal,second]));
  const s=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic',request},reader);
  const work=s.openReferralContact!(assignment)!;const sig=createRequestOwner().signal;
  const result=await work.read(sig); if(result.kind!=='ready')throw Error(result.kind);
  expect(work.confirm(result.items[1]!)).toBe(true);
  await expect(work.submit(sig)).resolves.toEqual({kind:'recorded',at:goodReceipt.recordedAt});
  expect(reader).toHaveBeenCalledTimes(2); expect(request.mock.calls.map(([url])=>String(url))).toEqual([
    '/api/v1/staff/me','/api/v1/staff/me','/api/v1/staff/cases/'+caseId+'/referrals/'+second.referral+'/contacted']);
  const sent=request.mock.calls[2]![1]!;
  expect(sent).toMatchObject({method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
    headers:{Authorization:'Bearer synthetic','If-Match':'"referral-v2"','Idempotency-Key':expect.stringMatching(/^[0-9a-f-]{36}$/)}});
  expect(JSON.parse(String(sent.body))).toEqual({evidenceRef:second.evidence});
});
it('requires original CASE id, family and GLOBAL parent, not a new assignment to the same case',async()=>{
  for(const [g,a] of [[grant,{...assignment,id:familyId}],[grant,{...assignment,familyId:assignmentId}],
    [{...grant,id:familyId},{...assignment,parentGrantId:familyId}]] as const) {
    const request=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({staffPrincipal:{accountId,personId},assignments:[grant,assignment]}))
      .mockResolvedValueOnce(Response.json({staffPrincipal:{accountId,personId},assignments:[g,a]}));
    const reader=vi.fn().mockResolvedValue(ready([normal,second]));
    const s=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic',request},reader);
    const w=s.openReferralContact!(assignment)!;const sig=createRequestOwner().signal;
    const r=await w.read(sig);if(r.kind!=='ready') throw Error(r.kind);
    w.confirm(r.items[1]!);await expect(w.submit(sig)).resolves.toEqual({kind:'forbidden'});
    expect(reader).toHaveBeenCalledOnce();expect(request.mock.calls.every(([,opts])=>opts?.method==='GET')).toBe(true);
  }
});

it('keeps an ambiguous write through a temporary scope check AND a replay 503; recovers only the original command',async()=>{
  const t=contactSetup();t.work.confirm((await t.choices())[1]!);
  t.post.mockResolvedValueOnce({kind:'unknown'}).mockResolvedValueOnce({kind:'unavailable'});
  expect(await t.work.submit(t.sig)).toEqual({kind:'unknown'});
  t.scope.mockResolvedValueOnce('error');
  expect(await t.work.submit(t.sig)).toEqual({kind:'unknown'});expect(t.post).toHaveBeenCalledTimes(1);
  expect(await t.work.submit(t.sig)).toEqual({kind:'unknown'});
  expect(await t.work.submit(t.sig)).toEqual({kind:'recorded',at:item.recordedAt});
  const [first,...later]=t.post.mock.calls;
  expect(later.every(call=>call[0]===first![0]&&call[1]===first![1])).toBe(true);
  expect(await t.work.submit(t.sig)).toEqual({kind:'stale'});
});
it('cannot fabricate a receipt on a definite first service 503, or replay after genuine loss of authority',async()=>{
  const t=contactSetup();t.work.confirm((await t.choices())[1]!);
  t.post.mockResolvedValueOnce({kind:'unavailable'});
  expect(await t.work.submit(t.sig)).toEqual({kind:'unavailable'});
  expect(await t.work.submit(t.sig)).toEqual({kind:'stale'});expect(t.post).toHaveBeenCalledTimes(1);
  t.work.confirm((await t.choices())[1]!);t.post.mockResolvedValueOnce({kind:'unknown'});
  expect(await t.work.submit(t.sig)).toEqual({kind:'unknown'});
  t.scope.mockResolvedValueOnce('forbidden');
  expect(await t.work.submit(t.sig)).toEqual({kind:'forbidden'});
  expect(await t.work.submit(t.sig)).toEqual({kind:'stale'});expect(t.post).toHaveBeenCalledTimes(2);
});

it.each([
  ['verified',200,{caseId,items:[{referralId:second.referral,status:'ACCEPTED',version:2,serviceLabel:second.title,contactEvents:[
    {occurredAt:'2026-12-10T15:00:00.000Z',description:second.detail,evidenceRef:second.evidence}]}]},'ready',1],
  ['authorized empty',200,{caseId,items:[]},'ready',0],
  ['wrong case',200,{caseId:familyId,items:[]},'error',0],
  ['raw projection cannot be selected',200,{caseId,items:[item]},'error',0],
  ['source unavailable',503,{code:'DEPENDENCY_UNAVAILABLE',message:'Referral selection is unavailable'},'unavailable',0],
] as const)('normal host uses the strict selector contract: %s',async(_label,status,payload,kind,n)=>{
  const req=vi.fn<typeof fetch>().mockImplementation(async url=>String(url).endsWith('/staff/me')
    ?Response.json({staffPrincipal:{accountId,personId},assignments:[grant,assignment]})
    :Response.json(payload,{status,headers:{'cache-control':'no-store'}}));
  const session=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic',request:req});
  const w=session.openReferralContact!(assignment)!;const result=await w.read(createRequestOwner().signal);
  expect(result.kind).toBe(kind);
  if(result.kind==='ready'){expect(result.items).toHaveLength(n);if(n)expect(result.items[0]).toMatchObject({title:second.title,available:true});}
  expect(req.mock.calls.map(([url,init])=>[url,init?.method])).toEqual([
    ['/api/v1/staff/me','GET'],['/api/v1/staff/cases/'+caseId+'/referrals?view=CONTACT_SELECTION','GET']]);
});
