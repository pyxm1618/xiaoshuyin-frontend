import {expect,it,vi} from 'vitest';
import {createTransport} from '../../apps/miniprogram/transport/index';
const id='00000000-0000-4000-8000-000000000001', scopeKind='OWN_CONFIRMED_RETURN';
const wire=' { "timezone": "Asia/Shanghai", "dueAt":"2026-12-29T10:11:12.123456Z", "state": "SCHEDULED" }\n';
const json={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store'};
const head={...json,'content-disposition':'attachment; filename="confirmed-return.json"'};
function through(body,headers=head,status=200) {
 let init;
 return {request:async()=>{const t=createTransport({baseUrl:'https://test.invalid',platform:{
 request(o){init=o;queueMicrotask(()=>o.success({statusCode:status,data:body,header:headers}));return {abort(){}};}
 }}); return t.request('/api/v1/data-requests/{id}/download','get',{bearerToken:'test',pathParams:{id},originalAttachment:true});},init:()=>init};
}
it('requests and retains original UTF8 file bytes instead of re-serializing parsed JSON',async()=>{
 const bytes=new TextEncoder().encode(wire).buffer,f=through(bytes);const r=await f.request();
 expect(f.init().responseType).toBe('arraybuffer');expect(r.kind).toBe('data');
 expect(new Uint8Array(r.originalBytes)).toEqual(new Uint8Array(bytes));
});
it.each([[new Uint8Array([0xc0,0x80]).buffer,head],[new TextEncoder().encode(wire).buffer,json],
 [new TextEncoder().encode(wire.replace('SCHEDULED','SECRET')).buffer,head],
 [new TextEncoder().encode(wire).buffer,{...head,'content-type':'application/json; charset=latin1'}],
 [new TextEncoder().encode(wire.replace('{','{"timezone":"hidden duplicate",')).buffer,head],
 [new TextEncoder().encode(wire.replace('{','{"extra":"not in scope",')).buffer,head],
 [wire,head]])('invalid attachment never returns bytes %#',async(body,headers)=>{
 expect(await through(body,headers).request()).toEqual({kind:'invalid'});
});

const A='00000000-0000-4000-8000-000000000010', B='00000000-0000-4000-8000-000000000011';
const issued='2026-12-12T01:02:03.123456Z', expires='2099-12-12T01:02:03.654321Z';
const item=id=>({id,type:'EXPORT',scopeKind,submittedAt:issued});
const ok=value=>({ok:true,value}), bad=reason=>({ok:false,reason});
async function panel(reads) {
 let def;vi.resetModules();vi.stubGlobal('Component',o=>def=o);
 try{await import('../../apps/miniprogram/pages/parent-data-rights/receipts');}finally{vi.unstubAllGlobals();}
 const el={...def.methods,data:structuredClone(def.data),setData(v){Object.assign(this.data,v);}};
 el.configure({returnHistory:reads}); const tap=async(index)=>el.selectExport({currentTarget:{dataset:{index,generation:el.data.history.generation}}});
 return {el,tap,hide:()=>def.pageLifetimes.hide.call(el)};
}
function history(overrides={}){
 return {list:vi.fn(async()=>ok({items:[item(A),item(B)],nextCursor:null})),
 detail:vi.fn(async x=>ok({...x,availability:'READY',expiresAt:expires})),
 file:vi.fn(async()=>ok({bytes:new TextEncoder().encode(wire).buffer,data:JSON.parse(wire)})),...overrides};
}
it('two originals at the same microsecond: select second, never hand IDs to WXML, read exact file and clear',async()=>{
 const reads=history(),{el,tap,hide}=await panel(reads);await el.openExports();
 const rows=el.data.history.rows;expect(rows.map(x=>x.reference)).toEqual(['0010','0011']);
 expect(JSON.stringify(el.data)).not.toContain(B);expect(reads.detail).not.toHaveBeenCalled();
 await tap(1);expect(reads.detail.mock.calls[0][0].id).toBe(B);
 expect(el.data.history).toEqual({kind:'ready',submittedAt:issued,expiresAt:expires});
 let disk;const f={writeFileSync:vi.fn((_p,b)=>disk=b.slice(0)),readFileSync:vi.fn(()=>disk),unlinkSync:vi.fn(()=>disk=null)};
 vi.stubGlobal('wx',{env:{USER_DATA_PATH:'private'},getFileSystemManager:()=>f});
 try{await el.openOriginal(); expect(reads.file.mock.calls[0][0].id).toBe(B);expect(f.writeFileSync.mock.calls[0][1]).toEqual(new TextEncoder().encode(wire).buffer);
 expect(disk).toBeNull();expect(el.data.history).toMatchObject({kind:'opened',timezone:'Asia/Shanghai',scheduled:true});hide();
 expect(el.data.history).toEqual({kind:'hidden'});expect(JSON.stringify(el.data)).not.toContain('Asia/Shanghai');}finally{vi.unstubAllGlobals();}
});
it.each([['session','session'],['denied','denied'],['missing','unavailable'],['error','error']])('withholds the previous READY original after download %s',async(reason,expected)=>{
 const reads=history({file:vi.fn(async()=>bad(reason))}),{el,tap,hide}=await panel(reads);
 await el.openExports();await tap(0);await el.openOriginal();expect(el.data.history).toEqual({kind:expected});hide();
});
it('drops the selected original and file action once TTL expires',async()=>{
 const reads=history({detail:vi.fn(async x=>ok({...x,availability:'READY',expiresAt:'2031-04-03T02:01:01.000000Z'}))});
 const {el,tap,hide}=await panel(reads);vi.useFakeTimers();vi.setSystemTime(new Date('2031-04-03T02:01:00Z'));
 try{await el.openExports();await tap(0);expect(el.data.history.kind).toBe('ready');
 vi.advanceTimersByTime(1000);await el.openOriginal();expect(el.data.history.kind).toBe('unavailable');expect(reads.file).not.toHaveBeenCalled();}
 finally{hide();vi.useRealTimers();}
});
it('re-authenticates the linked account and person through ordinary /me, not export list identity',async()=>{
 const {createReturnHistoryReads}=await import('../../apps/miniprogram/pages/parent-data-rights/return-history');
 const {createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
 const invoke=vi.fn(async()=>({kind:'data',data:{account:{id:A,status:'ACTIVE'},person:{id:B,profile:{ageBand:'ADULT',minorMode:false}}}}));
 const r=createReturnHistoryReads({request:invoke},{accountId:A,personId:A,bearerToken:'synthetic'}),owner=createRequestOwner();
 for(const run of [()=>r.list(null,owner.signal),()=>r.detail(item(A),owner.signal),()=>r.file(item(A),owner.signal)]) expect(await run()).toEqual(bad('denied'));
 expect(invoke.mock.calls.every(([p,m,o])=>p==='/api/v1/me'&&m==='get'&&!o.query&&o.bearerToken==='synthetic')).toBe(true);owner.cancel();
});
it('uses opaque cursor, rejects loops and never reads old-row events after a list refresh',async()=>{
 const reads=history({list:vi.fn().mockResolvedValueOnce(ok({items:[item(A)],nextCursor:'opaque-1'}))
  .mockResolvedValueOnce(ok({items:[item(B)],nextCursor:'opaque-2'})).mockResolvedValueOnce(ok({items:[],nextCursor:'opaque-1'}))});
 const {el,hide}=await panel(reads);await el.openExports();const firstGeneration=el.data.history.generation;await el.moreExports();
 expect(el.data.history.rows).toHaveLength(2);
 await el.selectExport({currentTarget:{dataset:{index:0,generation:firstGeneration}}});expect(reads.detail).not.toHaveBeenCalled();
 await el.moreExports();expect(el.data.history.kind).toBe('error');expect(reads.list.mock.calls.map(x=>x[0])).toEqual([null,'opaque-1','opaque-2']);hide();
});
it('detaching while a file is travelling prevents late bytes from even touching the filesystem',async()=>{
 let finish;const reads=history({file:vi.fn(()=>new Promise(r=>finish=r))});
 const {el,tap,hide}=await panel(reads);await el.openExports();await tap(0);const waiting=el.openOriginal();
 const manager=vi.fn();vi.stubGlobal('wx',{getFileSystemManager:manager});try{hide();finish(ok({bytes:new ArrayBuffer(0),data:JSON.parse(wire)}));await waiting;
 expect(el.data.history.kind).toBe('hidden');expect(manager).not.toHaveBeenCalled();}finally{vi.unstubAllGlobals();}
});
it('verifies the original buffer read from disk before showing any contents and rejects altered bytes',async()=>{
 const reads=history(),{el,tap,hide}=await panel(reads);const del=vi.fn();vi.stubGlobal('wx',{env:{USER_DATA_PATH:'private'},getFileSystemManager:()=>({writeFileSync(){},readFileSync:()=>new Uint8Array([1]).buffer,unlinkSync:del})});
 try{await el.openExports();await tap(0);await el.openOriginal();expect(el.data.history.kind).toBe('local-error');expect(del).toHaveBeenCalledOnce();}finally{hide();vi.unstubAllGlobals();}
});
