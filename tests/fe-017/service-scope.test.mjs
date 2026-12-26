import { describe, expect, it, vi } from 'vitest';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { createBrowserStaffSession, isServiceScopeGrant } from '../../apps/operations/staff-session';

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const personId = id(1), accountId = id(2);
const grant = { id: id(3), capability:'SERVICE_CONTROL', scope:'GLOBAL', familyId:null, caseId:null, parentGrantId:null };
const me = (...assignments) => ({ staffPrincipal: { accountId, personId }, assignments });
const entry = (version = 'edition-A', scope='家庭范围甲') => ({contentVersion:version, serviceScope:scope, aiDisclosure:'实际 AI 告知', availability:{status:'UNAVAILABLE',reason:'SERVICE_OPENING_NOT_VERIFIED'}, necessaryAuthorization:{status:'UNAVAILABLE',reason:'ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED'}});
const staffPath = '/api/v1/staff/me', publicPath='/api/v1/service-entry';
function fixture(...results) {
  const request = vi.fn(async () => {
    if (!results.length) throw Error('unexpected request');
    const r=results.shift();
    if(r instanceof Error) throw r;
    return typeof r === 'function' ? await r() : Response.json(r[1],{status:r[0]});
  });
  const session=createBrowserStaffSession({accountId,personId,bearerToken:'synthetic-test-only',request});
  return {request,run:(signal=createRequestOwner().signal)=>session.readServiceScope(grant,signal)};
}
describe('service scope read: family projection inside an authorized staff view',()=>{
  it.each([grant,{...grant,scope:'CASE'},{...grant,caseId:id(4)},{...grant,parentGrantId:id(5)},{...grant,familyId:id(6)},{...grant,capability:'QUALITY_REVIEW'}])('requires the exact global capability shape',g=>{
    expect(isServiceScopeGrant(g)).toBe(g===grant);
  });
  it.each([['edition-A','家庭范围甲'],['edition-B','仅适用家庭场景乙']])('reads the complete current display facts without overwriting them: %s',async(version,scope)=>{
    const payload=entry(version,scope), f=fixture([200,me(grant)],[200,payload],[200,me(grant)]);
    const accepted=await f.run();
    expect(accepted).toEqual({kind:'ready',entry:payload});
    expect(f.request.mock.calls.map(c=>c[0])).toEqual([staffPath,publicPath,staffPath]);
    expect(f.request.mock.calls.map(c=>new Headers(c[1].headers).has('Authorization'))).toEqual([true,false,true]);
    for(const [,opts] of f.request.mock.calls) expect(opts).toMatchObject({method:'GET',cache:'no-store',credentials:'omit',redirect:'error',body:null});
  });
  it.each([[me(),'forbidden'],[me({...grant,id:id(8)}),'forbidden'],[{...me(grant),staffPrincipal:{accountId,personId:id(9)}},'error']])('withholds public request on missing or mismatched authority',async(body,kind)=>{
    const f=fixture([200,body]); expect(await f.run()).toEqual({kind});expect(f.request).toHaveBeenCalledTimes(1);
  });
  it.each([[[200,me()],'forbidden'],[[200,me({...grant,id:id(9)})],'forbidden'],[[401,{error:'UNAUTHENTICATED'}],'unauthenticated'],[[500,{error:'INTERNAL'}],'error'],[new TypeError('offline'),'error']])('discards in-flight public success if final check is unavailable or revoked',async(last,kind)=>{
    const f=fixture([200,me(grant)],[200,entry()],last); expect(await f.run()).toEqual({kind});
  });
  it.each([[500,{error:'INTERNAL'}],[200,{...entry(),availability:{status:'OPEN',reason:'UNKNOWN'}}],[200,{...entry(),necessaryAuthorization:null}]])('bad public response is unreadable, never a business status',async(status,body)=>{
    const f=fixture([200,me(grant)],[status,body],[200,me(grant)]);
    expect(await f.run()).toEqual({kind:'error'});
  });
  it('cancelled authorization must not return late content',async()=>{
    let finish;const hanging=new Promise(resolve=>{finish=resolve;});
    const f=fixture([200,me(grant)],[200,entry()],()=>hanging); const owner=createRequestOwner();
    const result=f.run(owner.signal); await vi.waitFor(()=>expect(f.request).toHaveBeenCalledTimes(3));
    owner.cancel();finish(Response.json(me(grant)));expect(await result).toEqual({kind:'error'});
  });
});
