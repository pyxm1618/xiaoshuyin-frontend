import {expect,it,vi} from 'vitest';
import {createCapabilityIntent} from '../../apps/operations/staff-session';
import {createStaffSessionStore} from '../../apps/operations/staff-session';
function fixture(){
 const store=createStaffSessionStore();store.replace({});
 const body={accountId:'B',personId:'PB',familyId:'F',caseId:'C',scope:'CASE',parentGrantId:'BG',capability:'EXCEPTION_SUPPORT',validFrom:'2020-01-01T00:00:00Z',validUntil:null};
 const grant={id:'child',account_id:'B',person_id:'PB',scope_type:'CASE',family_id:'F',case_id:'C',capability_grant_id:'BG',capability:'EXCEPTION_SUPPORT',valid_from:body.validFrom,valid_until:null,granted_by_account_id:'A',revoked_at:null,revoked_by_account_id:null};
 const data=x=>({kind:'data',data:x});let mode='ok',active=true,keys=[],last;
 const request=vi.fn(async(path,verb,opt)=>{
 if(verb==='get')return mode==='getFail'?{kind:'network'}:data({staffPrincipal:{accountId:'A',personId:'PA'},assignments:active?[{id:'AG',scope:'GLOBAL',capability:'SERVICE_CONTROL',caseId:null,familyId:null,parentGrantId:null}]:[]});
 keys.push(opt.header['Idempotency-Key']);if(mode==='lost')return {kind:'network'};
 if(mode==='afterFail')mode='getFail';if(path.endsWith('revoke')){expect(opt.body).toBeUndefined();expect(opt.pathParams.grantId).toBe('child');return data({...grant,revoked_at:body.validFrom,revoked_by_account_id:'A'});}
 return data(grant);});
 const make=t=>createCapabilityIntent({store,snapshot:store.getSnapshot(),transport:{request},bearerToken:'synthetic',accountId:'A',personId:'PA',operatorGrant:'AG'},t,x=>{last=x;});
 return {make,target:{title:'测试乙',caseTitle:'样例',body},keys,store,state:()=>last,mode:m=>{mode=m;},withdraw:()=>{active=false;}};
}
it('reuses only the original explicitly reconfirmed grant key; revoke uses returned child and a distinct key',async()=>{
 const f=fixture(),w=f.make(f.target);await w.verify();f.mode('lost');await w.confirm();expect(f.state()).toBe('unknown');expect(f.keys).toHaveLength(1);
 f.mode('ok');await w.confirm();expect(f.state()).toBe('granted');await w.confirm();expect(f.state()).toBe('revoked');expect(f.keys[0]).toBe(f.keys[1]);expect(f.keys[2]).not.toBe(f.keys[0]);
});
it('rechecks a known 200 without another command',async()=>{const f=fixture(),w=f.make(f.target);await w.verify();f.mode('afterFail');await w.confirm();expect(f.state()).toBe('unavailable');f.mode('ok');await w.verify();expect(f.state()).toBe('granted');expect(f.keys).toHaveLength(1);});
it('refuses absent, self, revoked or replaced session',async()=>{const f=fixture();for(const t of [null,{...f.target,body:{...f.target.body,accountId:'A'}}]){const w=f.make(t);await w.verify();await w.confirm();}const w=f.make(f.target);await w.verify();f.withdraw();await w.confirm();f.store.replace({});await w.confirm();expect(f.keys).toEqual([]);});
it.each([[401,'denied'],[403,'denied'],[404,'denied'],[409,'conflict'],[422,'invalid'],[500,'unknown']])('does not invent success for %i',async(status,expected)=>{
 const f=fixture();const st=createStaffSessionStore();st.replace({});
 const transport={request:async(p,method)=>method==='get'?{kind:'data',data:{staffPrincipal:{accountId:'A',personId:'PA'},assignments:[{id:'AG',scope:'GLOBAL',capability:'SERVICE_CONTROL',familyId:null,caseId:null,parentGrantId:null}]}}:{kind:'http',status,error:{code:'SYNTH'}}};
 let result;const w=createCapabilityIntent({store:st,snapshot:st.getSnapshot(),transport,bearerToken:'synthetic',accountId:'A',personId:'PA',operatorGrant:'AG'},f.target,x=>{result=x;});await w.verify();await w.confirm();expect(result).toBe(expected);
});
it('an unsafe supplied label must never dispatch a command',async()=>{
 const f=fixture();const work=f.make({...f.target,title:'unsafe\u202e'});
 await work.verify();await work.confirm();expect(f.keys).toEqual([]);
});
it('a presentation gate may close during preflight without destroying the current intent',async()=>{
 const f=fixture(),st=createStaffSessionStore();st.replace({});
 let enabled=true,close=false,posts=0;
 const transport={request:async(p,method)=>{
   if(method==='get'){
     if(close)enabled=false;
     return {kind:'data',data:{staffPrincipal:{accountId:'A',personId:'PA'},assignments:[{id:'AG',scope:'GLOBAL',capability:'SERVICE_CONTROL',familyId:null,caseId:null,parentGrantId:null}]}};
   }
   posts++;return {kind:'network'};
 }};
 let state;const work=createCapabilityIntent({store:st,snapshot:st.getSnapshot(),transport,bearerToken:'synthetic',accountId:'A',personId:'PA',operatorGrant:'AG'},f.target,x=>state=x,()=>enabled);
 await work.verify();close=true;await work.confirm();expect(posts).toBe(0);expect(state).toBe('ready');
 close=false;enabled=true;await work.confirm();expect(posts).toBe(1);expect(state).toBe('unknown');
});

import {createTargetPicker,choiceIdentity} from '../../apps/operations/staff-session';
it('selector only sends the exact freshly re-read option and retains the original key when a lost outcome leaves the list',async()=>{
 const st=createStaffSessionStore();st.replace({});const choice={action:'GRANT',displayLabel:'Approved desk',grant:{accountId:'B',personId:'PB',capability:'QUALITY_REVIEW',scope:'GLOBAL',validFrom:'2099-01-01T00:00:00.123456Z',validUntil:null}};
 let items=[choice],view,mode='lost',posted=[];
 const transport={request:async(p,method,opt)=>{
   if(p.endsWith('/me'))return {kind:'data',data:{staffPrincipal:{accountId:'A',personId:'PA'},assignments:[{id:'AG',scope:'GLOBAL',capability:'SERVICE_CONTROL',familyId:null,caseId:null,parentGrantId:null}]}};
   if(method==='get')return mode==='unavailable'?{kind:'http',status:503}:{kind:'data',data:{items}};
   posted.push(opt);if(mode==='lost'){items=[];return {kind:'network'};}
   return {kind:'data',data:{id:'G',account_id:'B',person_id:'PB',capability:'QUALITY_REVIEW',scope_type:'GLOBAL',family_id:null,case_id:null,capability_grant_id:null,valid_from:choice.grant.validFrom,valid_until:null,granted_by_account_id:'A',revoked_at:null,revoked_by_account_id:null}};
 }};
 const work=createTargetPicker({store:st,snapshot:st.getSnapshot(),transport,bearerToken:'synthetic',accountId:'A',personId:'PA',operatorGrant:'AG'},v=>view=v);
 await work.refresh();work.select(choiceIdentity(choice));items=[];await work.confirm();expect(posted).toHaveLength(0);
 items=[choice];await work.refresh();work.select(choiceIdentity(choice));await work.confirm();expect(posted).toHaveLength(1);expect(view.outcome).toBe('unknown');expect(view.chosen).toBeNull();
 await work.confirm();expect(posted).toHaveLength(1);mode='unavailable';await work.refresh();expect(view.status).toBe('unavailable');
 mode='ok';items=[{...choice,displayLabel:'Approved desk renamed'}];await work.refresh();expect(view.chosen).toBe(choiceIdentity(choice));await work.confirm();expect(posted).toHaveLength(2);expect(posted[1].header).toEqual(posted[0].header);expect(posted[1].body).toEqual(choice.grant);expect(view.outcome).toBe('done');
});

import {setOperationsAccountSession} from '../../apps/operations/account-session-host';
import {operationsStaffSessions} from '../../apps/operations/staff-session';
it('the real Account host supplies only the scoped picker work and rejects stale or non-global sessions',async()=>{
 const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const accountId=uuid(1),personId=uuid(2),assignment={id:uuid(3),capability:'SERVICE_CONTROL',scope:'GLOBAL',familyId:null,caseId:null,parentGrantId:null};
 const calls=[];let resolve;
 const fetch=vi.fn(async(path,opts)=>{calls.push([path,opts]);if(path.endsWith('/me'))return Response.json({staffPrincipal:{accountId,personId},assignments:[assignment]});if(path.endsWith('/targets'))return new Promise(r=>{resolve=r});throw Error('unexpected command');});
 vi.stubGlobal('fetch',fetch);
 try{
 const source=operationsStaffSessions;setOperationsAccountSession({accountId,personId,bearerToken:'synthetic-A'});const snap=source.getSnapshot(),publish=vi.fn();
 expect(snap.session.openCapabilityTargetPicker({...assignment,scope:'CASE'},source,snap,publish)).toBeNull();expect(fetch).not.toHaveBeenCalled();
 const work=snap.session.openCapabilityTargetPicker(assignment,source,snap,publish);expect(work).not.toBeNull();expect(Object.keys(work).sort()).toEqual(['cancel','confirm','refresh','retire','select']);expect(fetch).not.toHaveBeenCalled();
 const read=work.refresh();await vi.waitFor(()=>expect(resolve).toBeDefined());
 setOperationsAccountSession({accountId:uuid(4),personId:uuid(5),bearerToken:'synthetic-B'});
 resolve(Response.json({items:[]},{headers:{'Cache-Control':'private, no-store'}}));await read;
 expect(publish.mock.calls.at(-1)[0]).toMatchObject({status:'denied',items:[]});expect(snap.session.openCapabilityTargetPicker(assignment,source,snap,publish)).toBeNull();
 await work.confirm();expect(calls.map(([path])=>path)).toEqual(['/api/v1/staff/me','/api/v1/staff/capability-grants/targets']);
 expect(calls.every(([,opts])=>opts.method==='GET'&&new Headers(opts.headers).get('Authorization')==='Bearer synthetic-A'&&opts.cache==='no-store')).toBe(true);
 }finally{setOperationsAccountSession(null);vi.unstubAllGlobals();}
});
