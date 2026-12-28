// Unmounted until the staff host has an accepted, generated, authenticated read port.
import {createRequestOwner} from '../miniprogram/transport/lifecycle';
import type {TransportSignal} from '../miniprogram/transport';
import type {StaffAssignment,StaffAssignmentsResult} from './staff-session';

type Meta = {versionId:string; version:string; revision:number; status:'待审核'|'需复审'; time:string; sources:number};
type View = {rows: Meta[]; nextAfter:string|null};
type Denied = 'unauthenticated'|'forbidden';
type State = {kind:'loading'|'hidden'|'error'|'invalidCursor'|Denied} | {kind:'ready';page:View;first:boolean};
export type CandidatePort = {
  // Bound to the same verified staff session object at construction by the host.
  current():boolean;
  check(signal:TransportSignal):Promise<StaffAssignmentsResult>;
  fetchPage(after:string|null,signal:TransportSignal):Promise<{status:number;body?:unknown}>;
};
export function professionalGrant(rows:readonly StaffAssignment[]):{kind:'ready';id:string}|{kind:'error'|'forbidden'} {
  const matches=rows.filter(r=>r.capability==='PROFESSIONAL_REVIEW'&&r.scope==='GLOBAL');
  if(matches.length===0)return {kind:'forbidden'};
  const g=matches[0];
  if(matches.length!==1||!g||g.parentGrantId!==null||g.caseId!==null||g.familyId!==null||!uuid(g.id))return {kind:'error'};
  return {kind:'ready',id:g.id};
}
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(v);
const exact=(v:unknown,fields:readonly string[]):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v)&&Object.keys(v).length===fields.length&&fields.every(k=>Object.prototype.hasOwnProperty.call(v,k));
const int=(v:unknown,min:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min;
function utc(v:unknown):v is string{if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v))return false;const epoch=Date.parse(v);return Number.isFinite(epoch)&&new Date(epoch).toISOString()===v;}
export function decodeCandidatePage(raw:unknown,after:string|null):View|null{
  if(!exact(raw,['reviewEligibility','items','nextAfter'])||raw.reviewEligibility!=='NOT_ASSESSED'||!Array.isArray(raw.items)||raw.items.length>20)return null;
  let prev=after?.toLowerCase()??'';
  const rows:Meta[]=[];
  for(const r of raw.items){
    if(!exact(r,['knowledgeId','versionId','semanticVersion','revision','reviewState','updatedAt','sourceCount'])||!uuid(r.knowledgeId)||!uuid(r.versionId)||typeof r.semanticVersion!=='string'||!int(r.revision,1)||!int(r.sourceCount,0)||!utc(r.updatedAt)||(r.reviewState!=='PENDING'&&r.reviewState!=='NEEDS_REVIEW')||r.versionId.toLowerCase()<=prev)return null;
    prev=r.versionId.toLowerCase();
    rows.push({versionId:r.versionId, version:r.semanticVersion,revision:r.revision,status:r.reviewState==='PENDING'?'待审核':'需复审',time:r.updatedAt,sources:r.sourceCount});
  }
  const cursor=raw.nextAfter;
  if(cursor!==null&&(!uuid(cursor)||rows.length!==20||cursor!==rows[19]?.versionId))return null;
  return {rows,nextAfter:cursor};
}
export function createCandidateReader(port:CandidatePort,grantId:string,onState:(s:State)=>void){
  let owner:ReturnType<typeof createRequestOwner>|undefined, accepted:View|null=null, disposed=false;
  function clear(){owner?.cancel();owner=undefined;accepted=null;}
  async function load(after:string|null){
    clear();if(disposed||!port.current())return;
    const o=createRequestOwner();owner=o;onState({kind:'loading'});
    const active=()=>!disposed&&port.current()&&o.active&&owner===o;
    const settle=(s:State)=>{if(active()){owner=undefined;accepted=s.kind==='ready'?s.page:null;onState(s);}};
    async function gate(){const result=await port.check(o.signal);if(result.kind!=='ready')return result.kind;const g=professionalGrant(result.assignments);return g.kind==='ready'?(g.id===grantId?'ready':'forbidden'):g.kind;}
    try{
      const first=await gate();if(!active())return;if(first!=='ready'){settle({kind:first});return;}
      const r=await port.fetchPage(after,o.signal);if(!active())return;
      // The host may already have replaced the account/assignment before any
      // late response, including a failure, is allowed to affect the view.
      const last=await gate();if(!active())return;if(last!=='ready'){settle({kind:last});return;}
      if(r.status===401||r.status===403){settle({kind:r.status===401?'unauthenticated':'forbidden'});return;}
      if(r.status!==200){settle({kind:r.status===422?'invalidCursor':'error'});return;}
      const data=decodeCandidatePage(r.body,after);
      settle(data?{kind:'ready',page:data,first:after===null}:{kind:'error'});
    }catch{settle({kind:'error'});}
  }
  return {first:()=>load(null),next:()=>accepted?.nextAfter&&!owner?load(accepted.nextAfter):Promise.resolve(),hide(){clear();if(!disposed)onState({kind:'hidden'});},close(){disposed=true;clear();}};
}

/** Mount into one existing workspace region; detach synchronously on host/session change. */
export function mountProfessionalCandidates(host:HTMLElement,port:CandidatePort,grantId:string,
  actions:{leave():void;lost(kind:Denied):void;subscribeSessionChange(listener:()=>void):()=>void;openReleasedVersions?():void}){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const section=doc.createElement('section'),title=doc.createElement('h2'),note=doc.createElement('p'),body=doc.createElement('div');
  section.setAttribute('aria-label','专业知识候选版本');title.textContent='专业知识候选版本';title.tabIndex=-1;
  note.textContent='这里列出候选版本，不是我的待办。专业审核资格尚未核实，此处不能审批。';
  const button=(s:string,fn:()=>void)=>{const e=doc.createElement('button');e.type='button';e.textContent=s;e.onclick=fn;return e;};
  const leave=button('返回我的分派',()=>actions.leave());
  section.append(title,note);
  if(actions.openReleasedVersions)section.append(button('查看曾发布版本',()=>actions.openReleasedVersions?.()));
  section.append(body,leave);host.replaceChildren(section);title.focus();
  let closed=false;
  const reader=createCandidateReader(port,grantId,s=>{
    body.replaceChildren();
    if(s.kind==='hidden')return;
    if(s.kind==='forbidden'||s.kind==='unauthenticated'){host.replaceChildren();actions.lost(s.kind);return;}
    const line=(text:string,role:'status'|'alert')=>{const p=doc.createElement('p');p.setAttribute('role',role);p.textContent=text;body.append(p);};
    if(s.kind==='loading'){line('正在核对分派并读取候选版本…','status');return;}
    if(s.kind==='ready'){
      if(!s.page.rows.length)line(s.first?'当前没有候选版本。':'本页没有候选版本，可返回首页。','status');
      else{
        const table=doc.createElement('table'),caption=table.createCaption();
        caption.textContent='本页候选版本';const header=table.createTHead().insertRow();
        for(const t of ['版本','修订','状态','更新时间（北京时间）','当前有效来源快照条数','版本标识']){const th=doc.createElement('th');th.scope='col';th.textContent=t;header.append(th);}
        const tbody=table.createTBody();
        for(const r of s.page.rows){const row=tbody.insertRow();for(const t of [r.version,String(r.revision),r.status])row.insertCell().textContent=t;
          const el=doc.createElement('time');el.dateTime=r.time;el.textContent=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(r.time));row.insertCell().append(el);row.insertCell().textContent=String(r.sources);
          const details=doc.createElement('details'),summary=doc.createElement('summary');
          summary.textContent='查看完整标识';
          const identity=doc.createElement('p'),versionId=doc.createElement('code');
          identity.style.overflowWrap='anywhere';identity.append('完整版本标识：',versionId);
          versionId.textContent=r.versionId;
          const preciseTime=doc.createElement('p'),utcTime=doc.createElement('time');
          preciseTime.style.overflowWrap='anywhere';preciseTime.append('精确更新时间（UTC）：',utcTime);
          utcTime.dateTime=r.time;utcTime.textContent=r.time;
          details.append(summary,identity,preciseTime);row.insertCell().append(details);}
        body.append(table);
      }
      if(s.page.nextAfter)body.append(button('下一页',()=>{void reader.next();}));
    }else if(s.kind==='invalidCursor'){line('这一页已无法定位，请从首页重新读取。','alert');}
    else line('候选版本暂时无法读取。','alert');
    body.append(button(s.kind==='ready'&&s.first?'重新读取首页':'从首页重新读取',()=>{void reader.first();}));
  });
  const read=()=>{if(doc.visibilityState!=='hidden'&&port.current())void reader.first();else reader.hide();};
  const hidden=()=>{if(doc.visibilityState==='hidden')reader.hide();else read();};
  const onSession=()=>{if(!port.current()){reader.close();if(section.parentNode===host)host.replaceChildren();}};
  const off=actions.subscribeSessionChange(onSession);
  win.addEventListener('focus',read);doc.addEventListener('visibilitychange',hidden);read();
  return ()=>{if(closed)return;closed=true;reader.close();off();win.removeEventListener('focus',read);doc.removeEventListener('visibilitychange',hidden);if(section.parentNode===host)host.replaceChildren();};
}

// The released history is a distinct administrative projection: it never
// interprets candidate data or decides whether a version may be consumed.
export type ReleasedVersionsPort = CandidatePort;
type ReleasedMeta = {
  versionId:string; version:string; revision:number;
  lifecycleStatus:'PUBLISHED'|'SUPERSEDED'|'RETIRED'|'EXPIRED';
  reviewState:'PENDING'|'CURRENT'|'NEEDS_REVIEW';
  validityState:'UNKNOWN'|'VALID'|'INVALID';
  releasedAt:string; updatedAt:string;
};
type ReleasedView = {rows:ReleasedMeta[];nextAfter:string|null};
type ReleasedState = {kind:'loading'|'hidden'|'error'|'invalidCursor'|Denied}
  | {kind:'ready';page:ReleasedView;first:boolean};

export function decodeReleasedVersionsPage(raw:unknown,after:string|null):ReleasedView|null{
  if(after!==null&&!uuid(after))return null;
  if(!exact(raw,['reviewEligibility','items','nextAfter'])||raw.reviewEligibility!=='NOT_ASSESSED'||!Array.isArray(raw.items)||raw.items.length>20)return null;
  let prev=after?.toLowerCase()??'';
  const rows:ReleasedMeta[]=[];
  for(const r of raw.items){
    if(!exact(r,['versionId','semanticVersion','revision','lifecycleStatus','reviewState','validityState','releasedAt','updatedAt'])
      ||!uuid(r.versionId)||typeof r.semanticVersion!=='string'||!/^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/.test(r.semanticVersion)||!int(r.revision,1)
      ||(r.lifecycleStatus!=='PUBLISHED'&&r.lifecycleStatus!=='SUPERSEDED'&&r.lifecycleStatus!=='RETIRED'&&r.lifecycleStatus!=='EXPIRED')
      ||(r.reviewState!=='PENDING'&&r.reviewState!=='CURRENT'&&r.reviewState!=='NEEDS_REVIEW')
      ||(r.validityState!=='UNKNOWN'&&r.validityState!=='VALID'&&r.validityState!=='INVALID')
      ||!utc(r.releasedAt)||!utc(r.updatedAt)||r.versionId.toLowerCase()<=prev)return null;
    prev=r.versionId.toLowerCase();
    rows.push({versionId:r.versionId,version:r.semanticVersion,revision:r.revision,
      lifecycleStatus:r.lifecycleStatus,reviewState:r.reviewState,validityState:r.validityState,
      releasedAt:r.releasedAt,updatedAt:r.updatedAt});
  }
  const cursor=raw.nextAfter;
  if(cursor!==null&&(!uuid(cursor)||rows.length!==20||cursor!==rows[19]?.versionId))return null;
  return {rows,nextAfter:cursor};
}
export function createReleasedVersionsReader(port:ReleasedVersionsPort,grantId:string,onState:(s:ReleasedState)=>void){
  let owner:ReturnType<typeof createRequestOwner>|undefined, accepted:ReleasedView|null=null, disposed=false;
  function clear(){owner?.cancel();owner=undefined;accepted=null;}
  async function load(after:string|null){
    clear();if(disposed||!port.current())return;
    const o=createRequestOwner();owner=o;onState({kind:'loading'});
    const active=()=>!disposed&&port.current()&&o.active&&owner===o;
    const settle=(s:ReleasedState)=>{if(active()){owner=undefined;accepted=s.kind==='ready'?s.page:null;onState(s);}};
    async function gate(){
      const result=await port.check(o.signal);
      if(result.kind!=='ready')return result.kind;
      const g=professionalGrant(result.assignments);
      return g.kind==='ready'?(g.id===grantId?'ready':'forbidden'):g.kind;
    }
    try{
      const first=await gate();if(!active())return;
      if(first!=='ready'){settle({kind:first});return;}
      const r=await port.fetchPage(after,o.signal);if(!active())return;
      const last=await gate();if(!active())return;
      if(last==='unauthenticated'||r.status===401){settle({kind:'unauthenticated'});return;}
      if(last==='forbidden'||r.status===403){settle({kind:'forbidden'});return;}
      if(last!=='ready'){settle({kind:last});return;}
      if(r.status!==200){settle({kind:r.status===422?'invalidCursor':'error'});return;}
      const data=decodeReleasedVersionsPage(r.body,after);
      settle(data?{kind:'ready',page:data,first:after===null}:{kind:'error'});
    }catch{settle({kind:'error'});}
  }
  return {
    first:()=>load(null),
    next:()=>accepted?.nextAfter&&!owner?load(accepted.nextAfter):Promise.resolve(),
    hide(){clear();if(!disposed)onState({kind:'hidden'});},
    close(){disposed=true;clear();},
  };
}

const lifecycleNames = {PUBLISHED:'已发布',SUPERSEDED:'已被后续版本替代',RETIRED:'已退役',EXPIRED:'已过期'} satisfies Record<ReleasedMeta['lifecycleStatus'],string>;
const releasedReviewNames = {PENDING:'待审核',CURRENT:'现行审核记录',NEEDS_REVIEW:'需复审'} satisfies Record<ReleasedMeta['reviewState'],string>;
const validityNames = {UNKNOWN:'未知',VALID:'有效',INVALID:'无效'} satisfies Record<ReleasedMeta['validityState'],string>;

export function mountProfessionalReleasedVersions(host:HTMLElement,port:ReleasedVersionsPort,grantId:string,
  actions:{leave():void;openCandidates():void;lost(kind:Denied):void;subscribeSessionChange(listener:()=>void):()=>void}){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const section=doc.createElement('section'),title=doc.createElement('h2'),note=doc.createElement('p'),body=doc.createElement('div');
  section.setAttribute('aria-label','曾发布的专业知识版本');title.textContent='曾发布的专业知识版本';title.tabIndex=-1;
  note.textContent='这里仅显示曾发布记录和当前登记状态，不代表目前可供家庭使用。专业审核资格尚未核实，此处不能审批。';
  const button=(s:string,fn:()=>void)=>{const e=doc.createElement('button');e.type='button';e.textContent=s;e.onclick=fn;return e;};
  section.append(title,note,button('返回候选版本',()=>actions.openCandidates()),body,button('返回我的分派',()=>actions.leave()));
  host.replaceChildren(section);title.focus();
  let closed=false;
  const reader=createReleasedVersionsReader(port,grantId,s=>{
    body.replaceChildren();
    if(s.kind==='hidden')return;
    if(s.kind==='forbidden'||s.kind==='unauthenticated'){host.replaceChildren();actions.lost(s.kind);return;}
    const line=(text:string,role:'status'|'alert')=>{const p=doc.createElement('p');p.setAttribute('role',role);p.textContent=text;body.append(p);};
    if(s.kind==='loading'){line('正在核对分派并读取曾发布版本…','status');return;}
    if(s.kind==='ready'){
      if(!s.page.rows.length)line(s.first?'当前没有曾发布版本。':'本页没有曾发布版本，可返回首页。','status');
      else{
        const table=doc.createElement('table'),caption=table.createCaption();
        caption.textContent='本页曾发布版本的行政登记记录';
        const header=table.createTHead().insertRow();
        for(const t of ['版本','修订','生命周期登记','审核状态登记','有效性登记','发布时间（北京时间）','更新时间（北京时间）','版本标识']){
          const th=doc.createElement('th');th.scope='col';th.textContent=t;header.append(th);
        }
        const time=(value:string,precise:boolean)=>{
          const e=doc.createElement('time');e.dateTime=value;
          e.textContent=precise?value:new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value));
          return e;
        };
        const tbody=table.createTBody();
        for(const r of s.page.rows){
          const row=tbody.insertRow();
          for(const t of [r.version,String(r.revision),lifecycleNames[r.lifecycleStatus],releasedReviewNames[r.reviewState],validityNames[r.validityState]])row.insertCell().textContent=t;
          row.insertCell().append(time(r.releasedAt,false));
          row.insertCell().append(time(r.updatedAt,false));
          const details=doc.createElement('details'),summary=doc.createElement('summary');
          summary.textContent='查看完整标识';
          const identity=doc.createElement('p'),versionId=doc.createElement('code');
          identity.style.overflowWrap='anywhere';versionId.textContent=r.versionId;identity.append('完整版本标识：',versionId);
          const releaseTime=doc.createElement('p'),updateTime=doc.createElement('p');
          releaseTime.style.overflowWrap='anywhere';releaseTime.append('精确发布时间（UTC）：',time(r.releasedAt,true));
          updateTime.style.overflowWrap='anywhere';updateTime.append('精确更新时间（UTC）：',time(r.updatedAt,true));
          details.append(summary,identity,releaseTime,updateTime);row.insertCell().append(details);
        }
        body.append(table);
      }
      if(s.page.nextAfter)body.append(button('下一页',()=>{void reader.next();}));
    }else if(s.kind==='invalidCursor'){line('这一页已无法定位，请从首页重新读取。','alert');}
    else line('曾发布版本暂时无法读取。','alert');
    body.append(button(s.kind==='ready'&&s.first?'重新读取首页':'从首页重新读取',()=>{void reader.first();}));
  });
  const read=()=>{if(doc.visibilityState!=='hidden'&&port.current())void reader.first();else reader.hide();};
  const hidden=()=>{if(doc.visibilityState==='hidden')reader.hide();else read();};
  const onSession=()=>{if(!port.current()){reader.close();if(section.parentNode===host)host.replaceChildren();}};
  const off=actions.subscribeSessionChange(onSession);
  win.addEventListener('focus',read);doc.addEventListener('visibilitychange',hidden);read();
  return ()=>{if(closed)return;closed=true;reader.close();off();win.removeEventListener('focus',read);doc.removeEventListener('visibilitychange',hidden);if(section.parentNode===host)host.replaceChildren();};
}
