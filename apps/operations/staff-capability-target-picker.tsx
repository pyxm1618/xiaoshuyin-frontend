import {useLayoutEffect,useState} from 'react';
import {isServiceScopeGrant,CapabilityTargetPickerCore,createTargetPicker,choiceIdentity,type SessionSnapshot,type StaffSessionStore,type StaffAssignment,type TargetPickerState,type TargetPickerWork} from './staff-session';
export {createTargetPicker,choiceIdentity} from './staff-session';
export type {TargetPickerState,TargetPickerWork} from './staff-session';
type Host=CapabilityTargetPickerCore.Host;
const describe=CapabilityTargetPickerCore.describe;
const capabilityText={PROFESSIONAL_REVIEW:'专业审核',SAFETY_REVIEW:'安全审核',SAFETY_RESOLVE:'安全解除',DATA_RIGHTS:'资料权利',QUALITY_REVIEW:'质量抽查',EXCEPTION_SUPPORT:'异常支持',SERVICE_CONTROL:'服务管理'};
export function StaffCapabilityTargetPicker({host}:{host:Host}){
 const {store,snapshot,transport,bearerToken,accountId,personId,operatorGrant}=host;
 const [view,set]=useState<{state:TargetPickerState;work:ReturnType<typeof createTargetPicker>;host:Host}|null>(null);
 useLayoutEffect(()=>{let live=true;const binding={store,snapshot,transport,bearerToken,accountId,personId,operatorGrant};const work=createTargetPicker(binding,state=>{if(live)set({state,work,host:binding})});const stop=store.subscribe(work.retire);const refresh=()=>void work.refresh();window.addEventListener('focus',refresh);refresh();return()=>{live=false;stop();window.removeEventListener('focus',refresh);work.retire()};},[store,snapshot,transport,bearerToken,accountId,personId,operatorGrant]);
 if(!view||view.host.store!==store||view.host.snapshot!==snapshot||view.host.transport!==transport||view.host.bearerToken!==bearerToken||view.host.accountId!==accountId||view.host.personId!==personId||view.host.operatorGrant!==operatorGrant||store.getSnapshot()!==snapshot||view.state.status==='denied')return <p>当前无法办理授权。</p>;
 return <PickerContent state={view.state} work={view.work}/>;
}

// The real Account host owns credentials; this component receives only a current scoped work handle.
export function StaffCapabilityTargetPickerForSession({source,snapshot,assignment}:{source:StaffSessionStore;snapshot:SessionSnapshot;assignment:StaffAssignment}){
 const [view,set]=useState<{state:TargetPickerState;work:TargetPickerWork;snapshot:SessionSnapshot;id:string}|null>(null);
 const id=assignment.id;
 useLayoutEffect(()=>{
  if(source.getSnapshot()!==snapshot||!isServiceScopeGrant(assignment))return;
  let live=true;const work=snapshot.session?.openCapabilityTargetPicker?.(assignment,source,snapshot,state=>{if(live&&work)set({state,work,snapshot,id});});
  if(!work)return;
  const stop=source.subscribe(work.retire), refresh=()=>void work.refresh();
  window.addEventListener('focus',refresh);refresh();
  return()=>{live=false;stop();window.removeEventListener('focus',refresh);work.retire()};
 },[source,snapshot,id,assignment.scope,assignment.capability,assignment.familyId,assignment.caseId,assignment.parentGrantId]);
 if(!view||view.snapshot!==snapshot||view.id!==id||source.getSnapshot()!==snapshot||!isServiceScopeGrant(assignment)||view.state.status==='denied')return <p>当前无法办理授权。</p>;
 return <PickerContent state={view.state} work={view.work}/>;
}
function PickerContent({state,work}:{state:TargetPickerState;work:TargetPickerWork}){
 const selected=state.items.find(c=>choiceIdentity(c)===state.chosen);
 return <section><h2>授权管理</h2>
 <button disabled={state.busy} onClick={()=>void work.refresh()}>重新读取可办理项</button>
 {state.status==='unavailable'&&<p>暂时无法读取可办理项。</p>}
 {state.status==='ready'&&!state.items.length&&<p>当前没有可办理的选项。</p>}
 {state.outcome==='unknown'&&<p>{selected&&state.status==='ready'&&!state.busy?'原申请结果未确认。再次确认不是查询；若首次请求未送达，可能会实际完成首次授予或撤销。':'原申请结果未确认，当前无法再次办理。'}</p>}
 {state.outcome==='known'&&<p>已收到回执，正在核对当前权限。请勿重复办理。</p>}
 {state.outcome==='done'&&<p>本次办理已确认。</p>}
 {state.outcome==='rejected'&&<p>本次办理被拒绝，未确认成功。</p>}
 {state.items.map(c=><button key={choiceIdentity(c)} disabled={state.busy||state.outcome==='unknown'||state.outcome==='known'} onClick={()=>work.select(choiceIdentity(c))}>{c.displayLabel} · {c.action==='GRANT'?'授予':'撤销'} · {capabilityText[describe(c).capability]} · {describe(c).scope==='CASE'?'个案':'全局'}</button>)}
 {selected&&['none','unknown'].includes(state.outcome)&&<div><p>确认：{selected.displayLabel} · {selected.action==='GRANT'?'授予':'撤销'} · {capabilityText[describe(selected).capability]} · {describe(selected).scope==='CASE'?'个案':'全局'}</p>{selected.action==='GRANT'&&<p>{selected.grant.validFrom} 至 {selected.grant.validUntil??'无固定截止时间'}</p>}<button disabled={state.busy} onClick={()=>void work.confirm()}>{state.outcome==='unknown'?'再次确认原申请':'确认办理'}</button><button disabled={state.busy||state.outcome==='unknown'} onClick={work.cancel}>取消</button></div>}
 </section>;
}
