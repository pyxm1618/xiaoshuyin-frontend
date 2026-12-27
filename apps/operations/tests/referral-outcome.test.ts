import { expect, it, vi } from 'vitest';
import { createReferralOutcomeWork, type OutcomeCandidate, type OutcomePorts, type OutcomeScope } from '../referral-outcome';
import { createBrowserStaffSession, createStaffSessionStore, type StaffAssignment } from '../staff-session';

const id=(n:number)=>String(n).padStart(8,'0')+'-1111-4111-8111-111111111111';
const accountId=id(1), personId=id(2), caseId=id(3), familyId=id(4), grantId=id(5), assignmentId=id(6);
const parent:StaffAssignment={id:grantId,capability:'EXCEPTION_SUPPORT',scope:'GLOBAL',caseId:null,familyId:null,parentGrantId:null};
const assignment:StaffAssignment={...parent,id:assignmentId,scope:'CASE',caseId,familyId,parentGrantId:grantId};
const scope:OutcomeScope={accountId,personId,assignment};
const at='2026-12-27T02:00:00.000Z';
const ref=(n:number)=>({sourceId:'synthetic-source',recordId:id(n),recordVersion:'1'});
const base={accountId,personId,assignmentId,parentGrantId:grantId,familyId,caseId,referralId:id(7),version:3,
  service:'服务甲',detail:'合成服务已经完成衔接'};
const handoff:OutcomeCandidate={...base,status:'CONNECTED',occurredAt:at,handoffEvidenceRef:ref(9)};
const failed:OutcomeCandidate={...base,referralId:id(10),service:'服务乙',detail:'依据两次合规的实际失败记录',status:'UNREACHABLE',attempts:[
  {occurredAt:'2026-12-26T18:00:00+08:00',evidenceRef:ref(13)},
  {occurredAt:'2026-12-26T19:00:00+08:00',evidenceRef:ref(12)},
]};
const ready=<T>(items:T[])=>({kind:'ready' as const,items});
const raw=(c:OutcomeCandidate)=>({referralId:c.referralId,status:'CONTACTED' as const,version:c.version,recordedAt:at});
const receipt=(c:OutcomeCandidate)=>({id:c.referralId,caseId,status:c.status,version:c.version+1,recordedAt:at});

function setup() {
  const authorize=vi.fn<OutcomePorts['authorize']>().mockResolvedValue('ready');
  const read=vi.fn<OutcomePorts['read']>().mockResolvedValue(ready([raw(handoff),raw(failed)]));
  const source=vi.fn<OutcomePorts['source']>().mockResolvedValue(ready([handoff,failed]));
  const post=vi.fn<OutcomePorts['post']>().mockImplementation(async(c,_k,_s,sent)=>{
    sent();read.mockResolvedValue(ready([]));return {kind:'receipt',receipt:receipt(c)};
  });
  let active=true;
  const work=createReferralOutcomeWork(scope,{authorize,read,source,post},()=>active);
  async function choose(n=0) {
    await work.load();
    const state=work.snapshot();
    if(state.kind!=='ready')throw Error(state.kind);
    work.choose(state.choices[n]!);
  }
  return {authorize,read,source,post,work,choose,leave:()=>{active=false;}};
}

it.each([0,1])('records the expressly selected exact outcome, with no identifiers in the UI choice (%i)',async n=>{
  const t=setup(), expected=[handoff,failed][n]!;
  await t.choose(n);
  expect(t.work.snapshot()).toMatchObject({kind:'confirm',choice:{service:expected.service,status:expected.status}});
  expect(JSON.stringify(t.work.snapshot())).not.toContain(expected.referralId);
  expect(t.post).not.toHaveBeenCalled();
  await t.work.submit();
  expect(t.post.mock.calls[0]![0]).toEqual(expected);
  expect(t.source).toHaveBeenCalledTimes(2);
  expect(t.work.snapshot()).toEqual({kind:'recorded',status:expected.status,at,refreshed:true});
  await t.work.submit();expect(t.post).toHaveBeenCalledTimes(1);
});

it('unavailable or unsuitable source and ambiguous visible targets never enable a write',async()=>{
  const t=setup();
  t.source.mockResolvedValueOnce({kind:'unavailable'});
  await t.work.load();expect(t.work.snapshot()).toEqual({kind:'unavailable'});
  t.source.mockResolvedValueOnce(ready([handoff,{...handoff,referralId:failed.referralId}]));
  await t.work.load();expect(t.work.snapshot()).toMatchObject({kind:'ready',choices:[],blocked:[{count:2}]});
  await t.work.submit();expect(t.post).not.toHaveBeenCalled();
  t.source.mockResolvedValueOnce(ready([handoff,{...failed,caseId:id(99)}]));
  await t.work.load();expect(t.work.snapshot()).toEqual({kind:'ineligible'});
  t.source.mockResolvedValueOnce(ready([]));
  await t.work.load();expect(t.work.snapshot()).toEqual({kind:'ready',choices:[],blocked:[]});
});

it.each(['actor','version','time','source','evidence','status','permission','grant'] as const)('requires current exact %s on a fresh action',async reason=>{
  const t=setup();await t.choose();
  switch(reason){
    case 'actor':t.source.mockResolvedValue(ready([{...handoff,accountId:id(99)}]));break;
    case 'version':t.read.mockResolvedValue(ready([{...raw(handoff),version:4}]));break;
    case 'time':t.source.mockResolvedValue(ready([{...handoff,occurredAt:'2026-12-27T02:00:00.001Z'}]));break;
    case 'source':t.source.mockResolvedValue({kind:'unavailable'});break;
    case 'evidence':t.source.mockResolvedValue(ready([{...handoff,handoffEvidenceRef:ref(99)}]));break;
    case 'status':t.read.mockResolvedValue(ready([{...raw(handoff),status:'ACCEPTED'}]));break;
    case 'permission':t.source.mockResolvedValue(ready([]));break;
    case 'grant':t.authorize.mockResolvedValue('forbidden');break;
  }
  await t.work.submit();expect(t.post).not.toHaveBeenCalled();expect(t.work.snapshot().kind).not.toBe('recorded');
});

it('lost acknowledged response with terminal item no longer offered remains unknown, with zero replay',async()=>{
  const t=setup();await t.choose(1);
  t.post.mockImplementationOnce(async(_c,_k,_s,dispatched)=>{
    dispatched();t.read.mockResolvedValue(ready([raw(handoff)]));t.source.mockResolvedValue(ready([handoff]));
    return {kind:'unknown'};
  });
  await t.work.submit();expect(t.work.snapshot().kind).toBe('unknown');
  await t.work.revalidate();expect(t.work.snapshot().kind).toBe('retry-unavailable');
  await t.work.submit();expect(t.post).toHaveBeenCalledTimes(1);
  expect(t.work.snapshot().kind).toBe('retry-unavailable');
  await t.work.load();expect(t.work.snapshot().kind).toBe('retry-unavailable');
});

it('only a current exact ordered group permits a manual original-key retry after an unresolved dispatch',async()=>{
  const t=setup();await t.choose(1);
  t.post.mockImplementationOnce(async(_c,_k,_s,dispatched)=>{dispatched();return {kind:'unknown'};});
  await t.work.submit();const original=t.post.mock.calls[0]!;
  t.source.mockResolvedValueOnce({kind:'unavailable'});
  await t.work.submit();expect(t.post).toHaveBeenCalledTimes(1);
  expect(t.work.snapshot().kind).toBe('retry-unavailable');
  t.source.mockResolvedValueOnce(ready([{...failed,attempts:[...failed.attempts].reverse()}]));
  await t.work.submit();expect(t.post).toHaveBeenCalledTimes(1);
  expect(t.work.snapshot().kind).toBe('retry-unavailable');
  await t.work.revalidate();expect(t.post).toHaveBeenCalledTimes(1);
  expect(t.work.snapshot().kind).toBe('unknown');
  await t.work.submit();
  expect(t.source.mock.calls[t.source.mock.calls.length-1]?.[0]).toEqual(scope);
  expect(t.post.mock.calls[1]!.slice(0,2)).toEqual(original.slice(0,2));
  expect(t.work.snapshot().kind).toBe('recorded');
});

it('dispatch can be absent; an unknown before dispatch cannot silently become retry',async()=>{
  const t=setup();await t.choose();
  t.post.mockResolvedValueOnce({kind:'unknown'});await t.work.submit();
  expect(t.work.snapshot().kind).toBe('error');
  await t.work.submit();expect(t.post).toHaveBeenCalledTimes(1);
});

it('changes in current assignment prevent original-key replay and erase old detail',async()=>{
  const t=setup();await t.choose();t.post.mockImplementationOnce(async(_c,_k,_s,dispatched)=>{dispatched();return {kind:'unknown'};});
  await t.work.submit();t.authorize.mockResolvedValue('forbidden');
  await t.work.submit();expect(t.work.snapshot()).toEqual({kind:'forbidden'});expect(t.post).toHaveBeenCalledTimes(1);
  t.authorize.mockResolvedValue('ready');await t.work.submit();expect(t.post).toHaveBeenCalledTimes(1);
});

it('cancellation, duplicate click, and late success after host replacement do not leak or repeat the operation',async()=>{
  const t=setup();
  await t.choose();t.work.cancel();await t.work.submit();expect(t.post).not.toHaveBeenCalled();
  await t.choose();
  let finish!:(result:Awaited<ReturnType<OutcomePorts['post']>>)=>void;
  t.post.mockImplementationOnce(async(_c,_k,_s,sent)=>{sent();return new Promise(resolve=>{finish=resolve;});});
  const first=t.work.submit();await vi.waitFor(()=>expect(t.post).toHaveBeenCalledOnce());
  await t.work.submit();expect(t.post).toHaveBeenCalledOnce();t.leave();
  finish({kind:'receipt',receipt:receipt(handoff)});await first;
  expect(t.work.snapshot()).toEqual({kind:'forbidden'});
});

it.each([{id:id(88)},{caseId:id(88)},{status:'UNREACHABLE' as const},{version:99},{recordedAt:'not-valid'}])('does not mistake a malformed or unrelated success for a receipt: %o',async change=>{
  const t=setup();await t.choose();
  t.post.mockImplementationOnce(async(_c,_k,_s,sent)=>{sent();return {kind:'receipt',receipt:{...receipt(handoff),...change}};});
  await t.work.submit();expect(t.work.snapshot().kind).toBe('unknown');
});

it('preserves exact acknowledged success if refresh fails, but discards lost access',async()=>{
  const a=setup();await a.choose();a.post.mockImplementationOnce(async(c,_k,_s,sent)=>{
    sent();a.read.mockResolvedValue({kind:'error'});return {kind:'receipt',receipt:receipt(c)};
  });await a.work.submit();expect(a.work.snapshot()).toEqual({kind:'recorded',at,status:'CONNECTED',refreshed:false});
  const b=setup();await b.choose();b.post.mockImplementationOnce(async(c,_k,_s,sent)=>{
    sent();b.read.mockResolvedValue({kind:'forbidden'});return {kind:'receipt',receipt:receipt(c)};
  });await b.work.submit();expect(b.work.snapshot()).toEqual({kind:'forbidden'});
});

it.each([handoff,failed])('uses the original generated and validated typed HTTP operations and correct intent headers: $status',async c=>{
  let settled=false;
  const request=vi.fn<typeof fetch>().mockImplementation(async (url,options)=>{
    if(String(url).endsWith('/staff/me'))return Response.json({staffPrincipal:{accountId,personId},assignments:[parent,assignment]});
    if(String(url).endsWith('?view=OUTCOME_SELECTION')) return Response.json({caseId,items:settled?[]:[wire(c)]},
      {headers:{'Cache-Control':'no-store'}});
    if(String(url).endsWith('?view=CONTACT_SELECTION')) throw Error('wrong selector');
    if(options?.method==='GET')return Response.json({caseId,items:settled?[]:[raw(c)]});
    settled=true;return Response.json(receipt(c));
  });
  const session=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic',request});
  const work=session.openReferralOutcome!(assignment)!;
  await work.load();const state=work.snapshot();if(state.kind!=='ready')throw Error(state.kind);
  work.choose(state.choices[0]!);await work.submit();
  expect(work.snapshot()).toMatchObject({kind:'recorded',refreshed:true});
  const writes=request.mock.calls.filter(([,options])=>options?.method==='POST');
  expect(writes).toHaveLength(1);
  expect(writes[0]![0]).toBe('/api/v1/staff/cases/'+caseId+'/referrals/'+c.referralId+(c.status==='CONNECTED'?'/connected':'/unreachable'));
  const headers=new Headers(writes[0]![1]!.headers);
  expect(headers.get('If-Match')).toBe('"referral-v3"');expect(headers.get('Idempotency-Key')).toMatch(/^[a-f0-9-]{36}$/);
  expect(JSON.parse(String(writes[0]![1]!.body))).toEqual(c.status==='CONNECTED'?{handoffEvidenceRef:c.handoffEvidenceRef}:{evidenceRefs:c.attempts.map(a=>a.evidenceRef)});
});

function wire(c:OutcomeCandidate) {
  return {referralId:c.referralId,status:'CONTACTED',version:c.version,serviceLabel:c.service,
    outcomes:[c.status==='CONNECTED' ? {kind:c.status,occurredAt:c.occurredAt,description:c.detail,handoffEvidenceRef:c.handoffEvidenceRef}
      : {kind:c.status,description:c.detail,attempts:c.attempts}]};
}

const handoffAt110:OutcomeCandidate={...handoff,occurredAt:'2026-12-27T02:00:00.110Z'};
const handoffAt710:OutcomeCandidate={...handoff,referralId:id(30),handoffEvidenceRef:ref(32),occurredAt:'2026-12-27T02:00:00.710Z'};
it('same visible second, service, description and outcome are unselectable together, not separated by hidden milliseconds',async()=>{
  const t=setup();
  t.read.mockResolvedValue(ready([raw(handoffAt110),raw(handoffAt710),raw(failed)]));
  t.source.mockResolvedValue(ready([handoffAt110,handoffAt710,failed]));
  await t.work.load();
  expect(t.work.snapshot()).toMatchObject({kind:'ready',choices:[{service:failed.service,status:failed.status}],blocked:[{service:handoff.service,count:2}]});
  expect(t.post).not.toHaveBeenCalled();
});
it('a newly identical visible option prevents submission after earlier selection',async()=>{
  const t=setup();
  t.read.mockResolvedValue(ready([raw(handoffAt110),raw(failed)]));
  t.source.mockResolvedValue(ready([handoffAt110,failed]));
  await t.choose();
  t.read.mockResolvedValue(ready([raw(handoffAt110),raw(handoffAt710),raw(failed)]));
  t.source.mockResolvedValue(ready([handoffAt110,handoffAt710,failed]));
  await t.work.submit();
  expect(t.post).not.toHaveBeenCalled();
  expect(t.work.snapshot()).toEqual({kind:'ambiguous'});
});
it('a newly identical visible option does not enable replay of an unresolved original intent',async()=>{
  const t=setup();
  t.read.mockResolvedValue(ready([raw(handoffAt110),raw(failed)]));
  t.source.mockResolvedValue(ready([handoffAt110,failed]));
  await t.choose();
  t.post.mockImplementationOnce(async(_c,_k,_s,sent)=>{sent();return {kind:'unknown'};});
  await t.work.submit();expect(t.work.snapshot().kind).toBe('unknown');
  t.read.mockResolvedValue(ready([raw(handoffAt110),raw(handoffAt710),raw(failed)]));
  t.source.mockResolvedValue(ready([handoffAt110,handoffAt710,failed]));
  await t.work.submit();
  expect(t.post).toHaveBeenCalledOnce();
  expect(t.work.snapshot()).toMatchObject({kind:'retry-unavailable',reason:'ambiguous'});
});

it('keeps the entire ordered failed group visible and snapshots all exact original refs',async()=>{
  const t=setup();await t.choose(1);
  const s=t.work.snapshot();
  expect(s).toMatchObject({kind:'confirm',choice:{times:failed.attempts.map(a=>({occurredAt:a.occurredAt}))}});
  t.source.mockResolvedValueOnce(ready([{...failed,attempts:failed.attempts.slice(1)}]));
  await t.work.submit();expect(t.post).not.toHaveBeenCalled();
  expect(t.work.snapshot().kind).toBe('ineligible');
});
it('on focus revokes unsent confirmation; unknown revalidation never sends, and withdrawal clears choice',async()=>{
  const t=setup();await t.choose();
  await t.work.revalidate();expect(t.work.snapshot().kind).toBe('ready');expect(t.post).not.toHaveBeenCalled();
  await t.choose();
  t.post.mockImplementationOnce(async(_c,_k,_s,sent)=>{sent();return {kind:'unknown'};});
  await t.work.submit();t.authorize.mockResolvedValue('forbidden');
  await t.work.revalidate();expect(t.work.snapshot()).toEqual({kind:'forbidden'});
  expect(t.post).toHaveBeenCalledOnce();
});

it.each([
  ['exact-empty',200,{caseId,items:[]},'ready'],
  ['missing-source',503,{code:'SOURCE_UNAVAILABLE',message:'unavailable'},'unavailable'],
  ['no-access',404,{code:'NOT_FOUND',message:'not found'},'forbidden'],
  ['session-expired',401,{code:'UNAUTHENTICATED',message:'expired'},'unauthenticated'],
  ['wrong-case',200,{caseId:id(99),items:[]},'error'],
  ['old-view',200,{caseId,items:[raw(handoff)]},'error'],
])('real typed staff-session boundary distinguishes %s',async(_name,httpStatus,body,kind)=>{
  const request=vi.fn<typeof fetch>().mockImplementation(async(url)=>{
    if(String(url).endsWith('/staff/me'))return Response.json({staffPrincipal:{accountId,personId},assignments:[parent,assignment]});
    if(String(url).endsWith('?view=OUTCOME_SELECTION'))return Response.json(body,{status:Number(httpStatus),headers:{'Cache-Control':'no-store'}});
    return Response.json({caseId,items:[raw(handoff)]});
  });
  const session=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic',request});
  const work=session.openReferralOutcome!(assignment)!;
  await work.load();
  expect(work.snapshot().kind).toEqual(kind);
  expect(request.mock.calls.some(([url])=>String(url).endsWith('?view=OUTCOME_SELECTION'))).toBe(true);
});

it('new account replaces old host work and rejects a late genuine-selector response from the old session',async()=>{
  let finish!:(r:Response)=>void;
  const request=vi.fn<typeof fetch>().mockImplementation(async(url)=>{
    if(String(url).endsWith('/staff/me'))return Response.json({staffPrincipal:{accountId,personId},assignments:[parent,assignment]});
    if(String(url).endsWith('?view=OUTCOME_SELECTION'))return new Promise(resolve=>{finish=resolve;});
    return Response.json({caseId,items:[raw(handoff)]});
  });
  const store=createStaffSessionStore();
  const session=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic',request});
  store.replace(session);
  const work=session.openReferralOutcome!(assignment)!;
  const read=work.load();
  await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));
  store.replace(createBrowserStaffSession({accountId:id(88),personId:id(89),bearerToken:'other',request}));
  finish(Response.json({caseId,items:[wire(handoff)]},{headers:{'Cache-Control':'no-store'}}));
  await read;expect(work.snapshot()).toEqual({kind:'forbidden'});
  await work.submit();expect(request.mock.calls.filter(([,o])=>o?.method==='POST')).toHaveLength(0);
});
