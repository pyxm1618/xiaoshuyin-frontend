import { afterEach, expect, it, vi } from 'vitest';
import { account, caseId, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';

const id = 'f0000000-0000-4000-8000-000000000009';
const locator = { caseId, version: overview.version };
const followups = '/api/v1/cases/' + caseId + '/followups';
const requests = '/api/v1/data-requests';
const attachment = requests + '/' + id + '/download';
const details = {state:'SCHEDULED', dueAt:'2026-01-15T18:30:00.106456Z', timezone:'Asia/Kolkata'};
const headers = {'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="confirmed-return.json"'};
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function setup(context = testReadContext) {
  let component;
  vi.stubGlobal('Component', config => { component = config; });
  vi.resetModules();
  await import('../../apps/miniprogram/pages/plan-followups/index');
  const files = new Map();
  const fs = {
    writeFileSync: vi.fn((path, value) => files.set(path,value)),
    readFileSync: vi.fn(path => files.get(path)),
    unlinkSync: vi.fn(path => files.delete(path)),
  };
  vi.stubGlobal('wx', {env:{USER_DATA_PATH:'wxfile://usr'},getFileSystemManager:()=>fs,
    getRandomValues:({success})=>success({randomValues:new Uint8Array(16).fill(8).buffer})});
  const calls = [];
  const source = {...details, view:'CURRENT_CONFIRMED_RETURN',trackingMode:'USER_INITIATED_RETURN'};
  const receipt = {id,type:'EXPORT',scopeKind:'OWN_CONFIRMED_RETURN',status:'READY',expiresAt:new Date(Date.now()+60000).toISOString()};
  const replies = {
    '/api/v1/me':[200,{account:{id:account,createdAt:date,status:'ACTIVE'},
      person:{id:person,createdAt:date,profile:{ageBand:'ADULT',minorMode:false,verifiedSource:'SELF_STATEMENT'}}}],
    '/api/v1/families/current':[200,{id:family,createdAt:date,isManager:true}],
    '/api/v1/cases':[200,{items:[{...overview}]}],
    [followups]:[200,source,{ETag:'"case-v'+locator.version+'"'}],
    [requests]:[201,receipt],
    [attachment]:[200,{...details},{...headers}],
  };
  const transport = createTransport({baseUrl:'https://fixture.invalid',platform:{request(req) {
    const url = new URL(req.url);
    calls.push({path:url.pathname,method:req.method,body:req.data,key:req.header['Idempotency-Key']});
    const reply = url.search.includes('REVIEW_ENTRY') ? [200,{view:'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY',state:'UNAVAILABLE'},
      {ETag:'"case-v'+locator.version+'"'}] : replies[url.pathname];
    if (typeof reply === 'function') reply(req);
    else if (reply) req.success({statusCode:reply[0],data:JSON.stringify(reply[1]),header:{'content-type':'application/json',...reply[2]}});
    else req.fail({errMsg:'request:fail'});
    return {abort(){}};
  }}});
  const page = {...component.methods,data:{...component.data},setData(update){Object.assign(this.data,update)}};
  page.configure(transport,context,locator);
  await page.openFollowups();
  return {page,files,fs,replies,source,receipt,posts:()=>calls.filter(x=>x.method==='POST'),
    downloads:()=>calls.filter(x=>x.path===attachment),hide:()=>component.pageLifetimes.hide.call(page)};
}

it.each(['SCHEDULED','CANCELLED'])('confirms exact %s fields, downloads only on request and reads the actual file',async state=>{
  const {page,fs,files,posts,downloads,source,replies,hide}=await setup();
  source.state=state;
  replies[attachment][1].state=state;
  await page.chooseExport();
  expect(page.data.exportView.kind).toBe('confirm');
  expect(posts()).toHaveLength(0);
  await Promise.all([page.confirmExport(),page.confirmExport()]);
  expect(posts()).toHaveLength(1);
  expect(JSON.parse(posts()[0].body)).toEqual({type:'EXPORT',scope:{kind:'OWN_CONFIRMED_RETURN',caseId,
    expectedCaseVersion:locator.version,confirmedReturn:{...details,state}}});
  expect(page.data.exportView.kind).toBe('ready');
  expect(downloads()).toHaveLength(0);
  await Promise.all([page.downloadExport(),page.downloadExport()]);
  expect(downloads()).toHaveLength(1);
  expect(fs.writeFileSync).toHaveBeenCalledTimes(1);
  expect(fs.readFileSync).toHaveBeenCalledTimes(1);
  expect(files.size).toBe(1);
  expect(page.data.exportView.kind).toBe('file');
  expect(page.data.exportView.content).toBeUndefined();
  await page.openExportFile();
  expect(fs.readFileSync).toHaveBeenCalledTimes(2);
  expect(JSON.parse(page.data.exportView.content)).toEqual({...details,state});
  expect(page.data.exportView.kind).toBe('downloaded');
  hide();
  expect(files.size).toBe(0);
  expect(page.data.exportView).toBeNull();
});

it('cancels before submission and blocks read-only views',async()=>{
  const {page,posts}=await setup();
  await page.chooseExport();
  page.closeExport();
  await page.confirmExport();
  expect(posts()).toHaveLength(0);
  const limited=await setup({...testReadContext,readOnly:true});
  await limited.page.chooseExport();
  expect(limited.page.data.mayExport).toBe(false);
  expect(limited.page.data.exportView).toBeNull();
});

it.each(['weak','missing','duplicate','version','precision','withdrawn','account','case'])('refuses changed confirmation %s',async change=>{
  const {page,source,replies,posts}=await setup();
  await page.chooseExport();
  const version=replies[followups][2];
  if(change==='weak') version.ETag='W/'+version.ETag;
  if(change==='missing') delete version.ETag;
  if(change==='duplicate') version.etag=version.ETag;
  if(change==='version') version.ETag='"case-v99"';
  if(change==='precision') source.dueAt=details.dueAt.replace('456','457');
  if(change==='withdrawn') replies[followups]=[200,{view:source.view,state:'UNAVAILABLE'},version];
  if(change==='account') replies['/api/v1/me'][1].account.id=id;
  if(change==='case') replies['/api/v1/cases'][1].items[0].id=id;
  await page.confirmExport();
  expect(posts()).toHaveLength(0);
  expect(page.data.exportView).toBeNull();
  expect(page.data.mayExport).toBe(false);
});

it('replays an uncertain outcome only by explicit retry with unchanged key and body',async()=>{
  const {page,replies,posts,receipt}=await setup();
  replies[requests]=req=>req.fail({errMsg:'request:fail timeout'});
  await page.chooseExport();
  await page.confirmExport();
  expect(page.data.exportView.kind).toBe('unknown');
  expect(posts()).toHaveLength(1);
  replies[requests]=[201,receipt];
  await page.confirmExport();
  expect(posts()[0].key).toHaveLength(32);
  expect(posts()[1]).toEqual(posts()[0]);
  expect(page.data.exportView.expiresAt).toBe(receipt.expiresAt);
  page.clear();
});

it.each([401,403,409,503])('handles rejected creation %s without auto retry',async status=>{
  const {page,replies,posts,downloads}=await setup();
  replies[requests]=[status,{code:status===503?'DEPENDENCY_UNAVAILABLE':'REFUSED',message:'拒绝'}];
  await page.chooseExport();
  await page.confirmExport();
  await page.downloadExport();
  expect(posts()).toHaveLength(1);
  expect(downloads()).toHaveLength(0);
  if(status===503) expect(page.data.exportView.kind).toBe('unavailable');
  else expect(page.data.view.kind).toBe(status===409?'changed':'denied');
});

it.each(['public','cache','disposition','type','state','timestamp','extra','401','403','404'])('never writes a rejected attachment %s',async reason=>{
  const {page,replies,fs}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  const [,body,h]=replies[attachment];
  if(reason==='public')h['Cache-Control']='public, private, no-store';
  if(reason==='cache')h['Cache-Control']='private';
  if(reason==='disposition')delete h['Content-Disposition'];
  if(reason==='type')h['content-type']='text/plain';
  if(reason==='state')body.state='CANCELLED';
  if(reason==='timestamp')body.dueAt=details.dueAt.replace('456','999');
  if(reason==='extra')body.personId=person;
  if(Number(reason))replies[attachment]=[Number(reason),{code:'NOT_AVAILABLE',message:'不可用'}];
  await page.downloadExport();
  expect(fs.writeFileSync).not.toHaveBeenCalled();
  if(reason==='401'||reason==='403')expect(page.data.view.kind).toBe('denied');
  else expect(page.data.exportView.kind).toBe(reason==='404'?'missing':'device-error');
  page.clear();
});

it('expires locally before a tap and never regenerates',async()=>{
  vi.useFakeTimers();
  const {page,downloads,posts}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  await vi.advanceTimersByTimeAsync(60001);
  await page.downloadExport();
  expect(page.data.exportView.kind).toBe('expired');
  expect(downloads()).toHaveLength(0);
  expect(posts()).toHaveLength(1);
});

it.each(['exit','expiry'])('drops a late file after %s',async reason=>{
  vi.useFakeTimers();
  const {page,fs,replies,hide}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  let deliver;
  const started=new Promise(resolve=>{
    replies[attachment]=req=>{deliver=()=>req.success({statusCode:200,header:{'content-type':'application/json',...headers},data:details});resolve()};
  });
  const pending=page.downloadExport();
  await started;
  if(reason==='exit')hide();
  else vi.setSystemTime(Date.now()+65000);
  deliver();
  await pending;
  expect(fs.writeFileSync).not.toHaveBeenCalled();
  expect(page.data.exportView?.kind).toBe(reason==='exit'?undefined:'expired');
});

it('reports failed file readback, cleans up, retries only the download',async()=>{
  const {page,fs,files,posts,downloads}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  fs.readFileSync.mockReturnValueOnce('truncated');
  await page.downloadExport();
  expect(files.size).toBe(0);
  expect(page.data.exportView.kind).toBe('device-error');
  await page.downloadExport();
  await page.openExportFile();
  expect(page.data.exportView.kind).toBe('downloaded');
  expect(posts()).toHaveLength(1);
  expect(downloads()).toHaveLength(2);
  page.clear();
});

it('removes a partially written file without exposing the command key',async()=>{
  const {page,fs,files,posts}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  fs.writeFileSync.mockImplementationOnce((path,content)=>{
    files.set(path,content.slice(0,5));
    throw new Error('storage full');
  });
  await page.downloadExport();
  expect(fs.writeFileSync.mock.calls[0][0]).not.toContain(posts()[0].key);
  expect(files.size).toBe(0);
  expect(page.data.exportView.kind).toBe('device-error');
  page.clear();
});

it('does not create a download with an already expired receipt',async()=>{
  const {page,receipt,downloads}=await setup();
  receipt.expiresAt=new Date(Date.now()-1000).toISOString();
  await page.chooseExport();
  await page.confirmExport();
  await page.downloadExport();
  expect(page.data.exportView.kind).toBe('expired');
  expect(downloads()).toHaveLength(0);
});

it.each(['/api/v1/me','/api/v1/families/current','/api/v1/cases',followups])('keeps the original key through an interrupted recheck of %s',async path=>{
  const {page,replies,posts,receipt}=await setup();
  await page.chooseExport();
  replies[requests]=req=>req.fail({errMsg:'request:fail timeout'});
  await page.confirmExport();
  const previous=replies[path];
  replies[path]=req=>req.fail({errMsg:'request:fail network'});
  await page.confirmExport();
  expect(posts()).toHaveLength(1);
  expect(page.data.exportView.kind).toBe('unknown');
  replies[path]=previous;
  replies[requests]=[201,receipt];
  await page.confirmExport();
  expect(posts()[1]).toEqual(posts()[0]);
  expect(page.data.exportView.kind).toBe('ready');
  page.clear();
});

it('keeps the receipt when download permissions cannot be rechecked until the network recovers',async()=>{
  const {page,replies,downloads,posts,receipt}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  const me=replies['/api/v1/me'];
  replies['/api/v1/me']=req=>req.fail({errMsg:'request:fail timeout'});
  await page.downloadExport();
  expect(downloads()).toHaveLength(0);
  expect(page.data.exportView.expiresAt).toBe(receipt.expiresAt);
  replies['/api/v1/me']=me;
  await page.downloadExport();
  await page.openExportFile();
  expect(page.data.exportView.kind).toBe('downloaded');
  expect(downloads()).toHaveLength(1);
  expect(posts()).toHaveLength(1);
  page.clear();
});

it.each(['/api/v1/me','/api/v1/families/current','/api/v1/cases',followups])('clears on denied permission at %s',async path=>{
  const {page,replies,downloads}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  replies[path]=[403,{code:'FORBIDDEN',message:'无权'}];
  await page.downloadExport();
  expect(page.data.exportView).toBeNull();
  expect(page.data.view.kind).toBe('denied');
  expect(downloads()).toHaveLength(0);
});

it('keeps an unexpired receipt through a temporary service error on the exact arrangement',async()=>{
  const {page,replies,receipt,downloads}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  const previous=replies[followups];
  replies[followups]=[500,{code:'INTERNAL_ERROR',message:'服务暂不可用'}];
  await page.downloadExport();
  expect(downloads()).toHaveLength(0);
  expect(page.data.exportView.expiresAt).toBe(receipt.expiresAt);
  replies[followups]=previous;
  await page.downloadExport();
  await page.openExportFile();
  expect(page.data.exportView.kind).toBe('downloaded');
  page.clear();
});

it.each(['expired','lost','closed','tampered','switched'])('withdraws the file before reading when %s',async reason=>{
  vi.useFakeTimers();
  const {page,replies,files,downloads,fs}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  await page.downloadExport();
  expect(files.size).toBe(1);
  if(reason==='expired')await vi.advanceTimersByTimeAsync(61000);
  if(reason==='lost')replies['/api/v1/me']=[401,{code:'REVOKED',message:'会话失效'}];
  if(reason==='closed')page.closeExport();
  if(reason==='switched')page.configure(null,{...testReadContext,personId:id},locator);
  if(reason==='tampered')files.set([...files.keys()][0],'{}');
  await page.openExportFile();
  expect(files.size).toBe(0);
  expect(page.data.exportView?.content).toBeUndefined();
  expect(downloads()).toHaveLength(1);
  expect(fs.readFileSync).toHaveBeenCalledTimes(reason==='tampered'?2:1);
  page.clear();
});

it('keeps the downloaded file accessible until the user finishes reading',async()=>{
  const {page,files,fs,downloads}=await setup();
  await page.chooseExport();
  await page.confirmExport();
  await page.downloadExport();
  await page.openExportFile();
  expect(files.size).toBe(1);
  expect(fs.readFileSync.mock.calls[1][0]).toBe([...files.keys()][0]);
  expect(downloads()).toHaveLength(1);
  page.closeExport();
  expect(files.size).toBe(0);
  expect(page.data.exportView).toBeNull();
});

it('opens the same three fields when the attachment keys arrive in database order',async()=>{
  const {page,replies,files}=await setup();
  const {dueAt,state,timezone}=details;
  replies[attachment][1]={dueAt,state,timezone};
  await page.chooseExport();
  await page.confirmExport();
  await page.downloadExport();
  expect(files.size).toBe(1);
  await page.openExportFile();
  expect(page.data.exportView.kind).toBe('downloaded');
  expect(JSON.parse(page.data.exportView.content)).toEqual(details);
  page.clear();
  expect(files.size).toBe(0);
});
