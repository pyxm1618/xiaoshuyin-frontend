import { useLayoutEffect, useRef, useState } from 'react';
import {CapabilityIntentCore,createCapabilityIntent} from './staff-session';
export {createCapabilityIntent} from './staff-session';
export type Target=CapabilityIntentCore.Target;
type Host=CapabilityIntentCore.Host;
type State=CapabilityIntentCore.State;
const canDisplayTarget=CapabilityIntentCore.canDisplayTarget;
export function StaffCapabilityCommand({host,target}:{host:Host;target:Target|null}){
 // Compare the approved intent's actual values, not the parent's object identity.
 // No directory/source-version field exists in this private contract. Any future source
 // version must participate in this identity before integrating a real selector.
 const identity=target?JSON.stringify([target.body.accountId,
   target.body.personId,target.body.scope,target.body.capability,target.body.familyId,
   target.body.caseId,target.body.parentGrantId,target.body.validFrom,target.body.validUntil]):null;
 const displayable=canDisplayTarget(target);
 const visible=useRef(false);
 // Presentation changes cannot destroy a previously dispatched intent. While labels are
 // unusable, hide every action/result and prevent a new dispatch even after async preflight.
 useLayoutEffect(()=>{visible.current=displayable;return()=>{visible.current=false;};},[displayable,identity]);
 const {store,snapshot,transport,bearerToken,accountId,personId,operatorGrant}=host;
 const [view,set]=useState<{identity:string|null;host:Host;state:State;work:ReturnType<typeof createCapabilityIntent>}|null>(null);
 const matches=(bound:Host)=>bound.store===store&&bound.snapshot===snapshot&&bound.transport===transport
   &&bound.bearerToken===bearerToken&&bound.accountId===accountId&&bound.personId===personId&&bound.operatorGrant===operatorGrant;
 useLayoutEffect(()=>{
   let live=true;
   // Freeze the concrete host inputs. A new wrapper with identical values cannot reset a
   // settled receipt or the original idempotency key. Snapshot identity remains mandatory.
   const binding={store,snapshot,transport,bearerToken,accountId,personId,operatorGrant};
   const work=createCapabilityIntent(binding,target,state=>{if(live)set({identity,host:binding,state,work});},()=>visible.current);
   const stop=store.subscribe(()=>work.retire());
   const refresh=()=>{void work.verify();};window.addEventListener('focus',refresh);refresh();
   return()=>{live=false;stop();window.removeEventListener('focus',refresh);work.retire();};
 },[store,snapshot,transport,bearerToken,accountId,personId,operatorGrant,identity]);
 if(!view||!matches(view.host)||view.identity!==identity||!target||!displayable||store.getSnapshot()!==snapshot)return <p>没有已核实的操作目标。</p>;
 const {state,work}=view;
 if(state==='unavailable')return <p>暂时无法核对管理权限。<button onClick={()=>void work.verify()}>重新核对权限</button></p>;
 if(!['ready','unknown','busy','granted','revoked'].includes(state))return <p>{state==='overlap'?'已有相同范围的有效授权。':state==='conflict'?'原申请冲突，未确认成功。':state==='invalid'?'目标或授权范围不符合要求。':'当前无法办理。'}</p>;
 return <section><h2>确认工作人员权限</h2><p>{target.title} · {target.caseTitle} · 异常支持，仅此个案</p><p>生效：{target.body.validFrom}；截止：{target.body.validUntil??'无固定截止时间'}</p>
 {state==='granted'&&<p>已授予此个案权限。</p>}{state==='revoked'&&<p>已撤销此个案权限。</p>}{state==='unknown'&&<p>上次结果未确认，可能已经办理。再次确认沿用原申请，也可能首次生效。</p>}
 {state!=='revoked'&&<><button disabled={state==='busy'} onClick={()=>void work.confirm()}>{state==='unknown'?'再次确认原申请':state==='granted'?'确认撤销':'确认授予'}</button><button disabled={state==='busy'} onClick={work.retire}>取消</button></>}</section>;
}
