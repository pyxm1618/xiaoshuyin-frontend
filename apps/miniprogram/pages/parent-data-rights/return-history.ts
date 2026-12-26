import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { ReceiptSubject } from './receipt-reader';

type Item = components['schemas']['OwnReturnHistoryResponse']['dataRequestReceipts']['items'][number];
type Detail = components['schemas']['OwnReturnHistoryDetail'];
type FileData = components['schemas']['ConfirmedReturn'];
type Failure = 'session' | 'denied' | 'missing' | 'error';
type Outcome<T> = {ok:true; value:T} | {ok:false; reason:Failure};
const scope = 'OWN_CONFIRMED_RETURN';
const utc6 = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/;
const fail = (reason:Failure) => ({ok:false as const,reason});
const good = <T>(value:T) => ({ok:true as const,value});
const failure = (r:{kind:string;status?:number}) => fail(r.kind==='http'
  ? r.status===401?'session':r.status===403?'denied':r.status===404?'missing':'error' : 'error');
const matches = (a:Item,b:Item) => a.id===b.id && a.submittedAt===b.submittedAt && a.type===b.type && a.scopeKind===b.scopeKind;

export function createReturnHistoryReads(t:Transport,subject:ReceiptSubject) {
  const {accountId,personId,bearerToken}=subject;
  async function identity(signal:TransportSignal):Promise<Outcome<true>> {
    const r=await t.request('/api/v1/me','get',{bearerToken,signal});
    if(r.kind!=='data') return failure(r);
    return r.data.account.id===accountId && r.data.account.status==='ACTIVE' && r.data.person.id===personId
      && r.data.person.profile?.ageBand==='ADULT' && r.data.person.profile.minorMode===false
      ? good(true) : fail('denied');
  }
  return {
    async list(cursor:string|null,signal:TransportSignal) {
      const proof=await identity(signal); if(!proof.ok) return proof;
      const r=await t.request('/api/v1/me','get',{bearerToken,signal,query:{view:'DATA_REQUEST_RECEIPTS',
        scopeKind:scope,...(cursor===null?{}:{cursor})}});
      if(r.kind!=='data') return failure(r);
      const page=r.data.dataRequestReceipts;
      return page.items.every(x=> utc6.test(x.submittedAt)) && page.nextCursor!=='' ? good(page) : fail('error');
    },
    async detail(item:Item,signal:TransportSignal):Promise<Outcome<Detail>> {
      const proof=await identity(signal); if(!proof.ok) return proof;
      const r=await t.request('/api/v1/data-requests/{id}','get',{bearerToken,signal,pathParams:{id:item.id},query:{scopeKind:scope}});
      if(r.kind!=='data') return failure(r);
      return matches(item,r.data) && (r.data.availability==='UNAVAILABLE' || utc6.test(r.data.expiresAt))
        ? good(r.data) : fail('error');
    },
    async file(item:Item,signal:TransportSignal) {
      const proof=await identity(signal); if(!proof.ok) return proof;
      const r=await t.request('/api/v1/data-requests/{id}/download','get',{
        bearerToken,signal,pathParams:{id:item.id},originalAttachment:true,
      });
      return r.kind==='data' ? good({bytes:r.originalBytes,data:r.data}) : failure(r);
    },
  };
}

type PublicItem={index:number; submittedAt:string; reference:string};
export type HistoryView =
  | {kind:'hidden'|'closed'|'loading'|'denied'|'session'|'missing'|'error'|'unavailable'|'reading'|'local-error'}
  | {kind:'list';rows:PublicItem[];generation:number;more:boolean;loadingMore:boolean;moreFailed:boolean}
  | {kind:'ready';submittedAt:string;expiresAt:string}
  | {kind:'opened';dueAt:string;timezone:string;scheduled:boolean;expiresAt:string};

let fileSequence=0;
// JSON isn't a supported WeChat openDocument format. Read the downloaded original
// through the filesystem, then show it in our own viewer. Never persist an extra copy.
function readOriginal(bytes:ArrayBuffer,data:FileData):FileData {
  const fs=wx.getFileSystemManager(), path=wx.env.USER_DATA_PATH+'/return-read-'+Date.now()+'-'+(++fileSequence)+'.json';
  try {
    fs.writeFileSync(path,bytes);
    const actual=fs.readFileSync(path);
    if(!(actual instanceof ArrayBuffer) || actual.byteLength!==bytes.byteLength) throw Error('File verification failed');
    const original=new Uint8Array(bytes);
    if(!new Uint8Array(actual).every((b,i)=>b===original[i])) throw Error('File verification failed');
    // data was strictly decoded from those identical original bytes by FE001.
    return {state:data.state,dueAt:data.dueAt,timezone:data.timezone};
  } finally {
    try {fs.unlinkSync(path);}
    catch { fs.writeFileSync(path,'','utf8');fs.unlinkSync(path); }
  }
}

export function createReturnHistory(reads:ReturnType<typeof createReturnHistoryReads>,render:(v:HistoryView)=>void, onSessionExpired?:()=>void) {
  let items:Item[]=[]; let cursor:string|null=null; const seen=new Set<string>();
  let selected:Extract<Detail,{availability:'READY'}>|undefined;
  let owner:RequestOwner|undefined, timer:ReturnType<typeof setTimeout>|undefined, generation=0;
  let current:HistoryView={kind:'closed'}, sessionExpired=false;
  function emit(v:HistoryView){current=v;render(v);}
  function stop(){owner?.cancel();if(timer!==undefined)clearTimeout(timer);timer=undefined;selected=undefined;}
  function wipe(){stop(); items=[];cursor=null;seen.clear();generation++;}
  function close(){wipe();emit({kind:sessionExpired?'session':'closed'});}
  function reject(reason:Failure|'unavailable'|'local-error'){
    wipe();
    if(reason==='session')sessionExpired=true;
    emit({kind:reason});
    // Only an active, contract-validated 401 reaches this branch. Discard
    // this binding before asking its original host to withdraw the session.
    if(reason==='session')onSessionExpired?.();
  }
  function begin(){owner?.cancel();return owner=createRequestOwner();}
  function listing(loadingMore=false,moreFailed=false) {
    emit({kind:'list',rows:items.map((item,index)=>{
      const peers=items.filter(x=>x.id!==item.id && x.submittedAt===item.submittedAt);
      let length=4;while(length<item.id.length && peers.some(x=>x.id.slice(-length)===item.id.slice(-length))) length++;
      return {index,submittedAt:item.submittedAt,reference:peers.length?item.id.slice(-length):''};
    }),generation,more:cursor!==null,loadingMore,moreFailed});
  }
  async function list(more=false) {
    if(sessionExpired)return;
    if(more && (current.kind!=='list'||current.loadingMore||cursor===null))return;
    if(!more)wipe();
    const op=begin(), used=more?cursor:null;
    if(more)listing(true);else emit({kind:'loading'});
    const r=await reads.list(used,op.signal);
    if(!op.active)return;
    if(!r.ok) {if(more && r.reason==='error')listing(false,true);else reject(r.reason);return;}
    const page=r.value;
    if(page.nextCursor!==null && (page.nextCursor===used||seen.has(page.nextCursor))){reject('error');return;}
    const byId=new Map(items.map(x=>[x.id,x]));const merged=[...items];
    for(const x of page.items){const prev=byId.get(x.id);if(prev&&!matches(prev,x)){reject('error');return;}
      if(!prev){byId.set(x.id,x);merged.push(x);}}
    items=merged;cursor=page.nextCursor;if(used!==null)seen.add(used);generation++;listing();
  }
  function watchExpiry(expiresAt:string) {
    if(timer!==undefined)clearTimeout(timer);
    const left=Date.parse(expiresAt)-Date.now();
    if(!Number.isFinite(left)||left<=0){reject('unavailable');return false;}
    timer=setTimeout(()=>watchExpiry(expiresAt),Math.min(left,2147483647));
    return true;
  }
  async function select(index:unknown,epoch:unknown) {
    if(current.kind!=='list' || current.loadingMore || epoch!==generation || typeof index!=='number' || !Number.isInteger(index))return;
    const item=items[index];if(!item)return;
    stop();const op=begin();emit({kind:'reading'});
    const r=await reads.detail(item,op.signal);if(!op.active)return;
    if(!r.ok){reject(r.reason);return;}
    if(r.value.availability==='UNAVAILABLE'){reject('unavailable');return;}
    selected=r.value;if(watchExpiry(selected.expiresAt))emit({kind:'ready',submittedAt:item.submittedAt,expiresAt:selected.expiresAt});
  }
  async function open() {
    const item=selected;if(current.kind!=='ready'||!item||!watchExpiry(item.expiresAt))return;
    const op=begin();emit({kind:'reading'});
    const r=await reads.file(item,op.signal);if(!op.active)return;
    if(!r.ok){reject(r.reason==='missing'?'unavailable':r.reason);return;}
    if(!watchExpiry(item.expiresAt))return;
    try {
      const file=readOriginal(r.value.bytes,r.value.data);
      if(watchExpiry(item.expiresAt))emit({kind:'opened',dueAt:file.dueAt,timezone:file.timezone,
        scheduled:file.state==='SCHEDULED',expiresAt:item.expiresAt});
    } catch { reject('local-error'); }
  }
  return {list,select,open,close,clear(){wipe();emit({kind:'hidden'});}};
}
