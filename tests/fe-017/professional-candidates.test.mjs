import {describe,it,expect,vi} from 'vitest';
import {decodeCandidatePage,professionalGrant,createCandidateReader} from '../../apps/operations/professional-candidates';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const item=n=>({knowledgeId:id(100+n),versionId:id(n),semanticVersion:'1.0.1',revision:2,reviewState:'NEEDS_REVIEW',updatedAt:'2026-11-01T12:35:42.002Z',sourceCount:0});
const page=(n=1,more=false)=>({reviewEligibility:'NOT_ASSESSED',items:Array.from({length:n},(_,i)=>item(i+1)),nextAfter:more?id(n):null});
const grant={id:id(1),scope:'GLOBAL',capability:'PROFESSIONAL_REVIEW',caseId:null,familyId:null,parentGrantId:null};
it('requires one exact global grant and refuses ambiguous or mixed shape',()=>{
 expect(professionalGrant([grant])).toEqual({kind:'ready',id:grant.id});
 expect(professionalGrant([{...grant,caseId:id(5)}]).kind).not.toBe('ready');
 expect(professionalGrant([grant,{...grant,id:id(2)}])).toEqual({kind:'error'});
});
describe('current server pages only',()=>{
 it.each([0,1,20])('accepts %s with no user-invented continuation',n=>expect(decodeCandidatePage(page(n),null)?.nextAfter).toBeNull());
 it('accepts precisely the returned last of twenty cursor',()=>expect(decodeCandidatePage(page(20,true),null)?.nextAfter).toBe(id(20)));
 it.each([p=>({...p,items:[...p.items,item(21)]}),p=>({...p,nextAfter:id(4)}),p=>({...p,reviewEligibility:'APPROVED'}),p=>({...p,items:p.items.map(()=>item(1))}),p=>({...p,items:[...p.items].reverse()}),p=>({...p,privateBody:'x'}),p=>({...p,items:p.items.map(x=>({...x,privateBody:'x'}))}),p=>({...p,items:p.items.map(x=>({...x,updatedAt:'2026-02-31T00:00:00.000Z'}))}),p=>({...p,items:p.items.map(x=>({...x,sourceCount:-1}))})])('rejects unsafe/bad pages',f=>expect(decodeCandidatePage(f(page(20,true)),null)).toBeNull());
 it('after must advance; a legitimately empty follow-up is not an error',()=>{expect(decodeCandidatePage(page(),id(1))).toBeNull();expect(decodeCandidatePage(page(0),id(1))).not.toBeNull()});
});
const setup=(response,checks=[{kind:'ready',assignments:[grant]},{kind:'ready',assignments:[grant]}])=>{
 let active=true; const check=vi.fn(async()=>checks.shift()??{kind:'error'});
 const fetchPage=vi.fn(async()=>typeof response==='function'?await response():response);
 const events=[];const read=createCandidateReader({current:()=>active,check,fetchPage},grant.id,e=>events.push(e));
 return {read,check,fetchPage,events,switch:()=>{active=false;}};
};
it('precheck prevents a read on revoked/ambiguous/changed grants',async()=>{
 for (const [gs,kind] of [[[],'forbidden'],[[{...grant,id:id(4)}],'forbidden'],[[grant,grant],'error']]){const f=setup(null,[{kind:'ready',assignments:gs}]);await f.read.first();expect(f.events.at(-1).kind).toBe(kind);expect(f.fetchPage).not.toHaveBeenCalled();}
});
it.each([[401,'unauthenticated'],[403,'forbidden'],[422,'invalidCursor'],[500,'error']])('separates status %i: %s',async(status,kind)=>{const f=setup({status});await f.read.first();expect(f.events.at(-1).kind).toBe(kind);});
it('rechecks same grant after bytes arrive; on uncertainty no stale rows',async()=>{const f=setup({status:200,body:page()},[{kind:'ready',assignments:[grant]},{kind:'error'}]);await f.read.first();expect(f.events.at(-1)).toEqual({kind:'error'});});
it.each([200,401,403,422,500])('late %i cannot affect the replacement session',async status=>{let release;const f=setup(()=>new Promise(r=>{release=r}));const waiting=f.read.first();await vi.waitFor(()=>expect(f.fetchPage).toHaveBeenCalledOnce());f.switch();release({status,body:page()});await waiting;expect(f.events.map(e=>e.kind)).toEqual(['loading']);});
it('next only from last adopted page, no guessing, and one request at a time',async()=>{const f=setup({status:200,body:page(20,true)},Array(4).fill({kind:'ready',assignments:[grant]}));await f.read.next();expect(f.fetchPage).not.toHaveBeenCalled();await f.read.first();await Promise.all([f.read.next(),f.read.next()]);expect(f.fetchPage.mock.calls.map(c=>c[0])).toEqual([null,id(20)]);expect(f.events.at(-1).kind).toBe('error');});
it.each(['hide','close'])('leaving the active view (%s) cancels even a late 403',async action=>{let finish;const f=setup(()=>new Promise(r=>{finish=r}));const wait=f.read.first();await vi.waitFor(()=>expect(f.fetchPage).toHaveBeenCalledOnce());f.read[action]();finish({status:403});await wait;expect(f.events.some(x=>x.kind==='forbidden')).toBe(false);});
it('does not treat a CASE-scoped professional flag as global authority',()=>expect(professionalGrant([{...grant,scope:'CASE',caseId:id(4),familyId:id(5),parentGrantId:id(6)}])).toEqual({kind:'forbidden'}));

// The formal same-origin host now consumes the accepted generated operation,
// never a test-only fetch port or independently invented transport.
import {createBrowserStaffSession} from '../../apps/operations/staff-session';
import {createRequestOwner} from '../../apps/miniprogram/transport/lifecycle';
describe('real generated candidate transport in the operations session',()=>{
 const principal={accountId:id(51),personId:id(52)};
 const path='/api/v1/staff/professional-knowledge/candidates';
 function session(status,body) {
   const request=vi.fn(async()=>Response.json(body,{status}));
   return {request,client:createBrowserStaffSession({...principal,bearerToken:'isolated-synthetic',request})};
 }
 it.each([null,id(30)])('uses only the optional genuine after cursor, session auth and safe GET: %s',async after=>{
   const response={reviewEligibility:'NOT_ASSESSED',items:[item(31)],nextAfter:null},f=session(200,response);
   expect(await f.client.readProfessionalCandidatePage(after,createRequestOwner().signal)).toEqual({status:200,body:response});
   const [url,opts]=f.request.mock.calls[0];
   expect(url).toBe(path+(after?'?after='+after:''));
   expect(opts).toMatchObject({method:'GET',cache:'no-store',credentials:'omit',redirect:'error',body:null});expect(new Headers(opts.headers).get('Authorization')).toBe('Bearer isolated-synthetic');
 });
 it.each([401,403,422,500])('reports only status, no error body disclosure: %i',async status=>{
   const f=session(status,{error:'private-test-not-disclosed'});expect(await f.client.readProfessionalCandidatePage(null,createRequestOwner().signal)).toEqual({status});
 });
 it('invalid 200 cannot be treated as empty readiness',async()=>{
   const f=session(200,{items:[],reviewEligibility:'APPROVED',nextAfter:null});expect(await f.client.readProfessionalCandidatePage(null,createRequestOwner().signal)).toEqual({status:0});
 });
});

// T014: the proof used for the real expandable row must retain each exact
// server value even when every previously visible field is indistinguishable.
// Rendering, actual access loss and no-write evidence use the real browser/PG fixture.
describe('candidate row identity and exact UTC milliseconds for T014',()=>{
 it.each(['2026-11-01T12:35:42.002Z','2026-11-01T12:35:42.987Z'])('preserves each real version ID and its precise UTC text: %s',updatedAt=>{
   const a=item(1),b={...item(2),updatedAt};
   const raw={reviewEligibility:'NOT_ASSESSED',items:[a,b],nextAfter:null};
   const found=decodeCandidatePage(raw,null);
   expect(found?.nextAfter).toBeNull();
   expect(found?.rows).toEqual([
     {versionId:a.versionId,version:a.semanticVersion,revision:a.revision,status:'需复审',time:a.updatedAt,sources:a.sourceCount},
     {versionId:b.versionId,version:b.semanticVersion,revision:b.revision,status:'需复审',time:b.updatedAt,sources:b.sourceCount},
   ]);
   for(const row of found.rows){expect(row).not.toHaveProperty('knowledgeId');expect(JSON.stringify(row)).not.toContain(a.knowledgeId);expect(JSON.stringify(row)).not.toContain(b.knowledgeId);}
 });
});
