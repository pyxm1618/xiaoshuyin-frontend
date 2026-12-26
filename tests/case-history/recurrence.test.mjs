import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';

const app = '../../apps/miniprogram/';
const closed = { ...overview, id: 'f0000000-0000-4000-8000-000000000009', version: 6,
  status: 'CLOSED', phase: 'CLOSED', primary: false };
const newCase = { ...overview, id: 'f0000000-0000-4000-8000-000000000010', version: 1,
  primary: true, status: 'OPEN', phase: 'INTAKE' };
const oldPrimary = { ...overview, version: 4, primary: true };
const listPath = '/api/v1/cases';
const command = listPath + '/' + closed.id + '/recurrences';
const switchPath = listPath + '/' + newCase.id + '/switch-primary';
const casePath = id => listPath + '/' + id;
const template = readFileSync(new URL(app + 'pages/case-history/index.wxml', import.meta.url), 'utf8');

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function mount({ candidate = false, mode = 'normal', switching = false, readOnly = false } = {}) {
  let definition;
  let created = false;
  let switched = false;
  let source = closed;
  let posts = 0;
  let canReadNew = true;
  let manager = true;
  const requests = [];
  const context = { ...testReadContext, ...(readOnly ? { readOnly: true } : {}) };
  const currentNew = () => ({ ...newCase, primary: switched || !candidate, version: switched ? 2 : 1 });
  const currentPrevious = () => ({ ...oldPrimary, primary: !switched, version: switched ? 5 : 4 });
  function response(path) {
    if (path === '/api/v1/me') return [200, { account: { id: account, status: 'ACTIVE', createdAt: date },
      person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    if (path === '/api/v1/families/current') return [200, { id: family, createdAt: date, isManager: manager }];
    if (path === listPath) return [200, { items: [source, ...(candidate ? [currentPrevious()] : []), ...(created ? [currentNew()] : [])] }];
    if (path === casePath(source.id)) return [200, source];
    if (path === casePath(source.id) + '/closure') return [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
    if (path === casePath(oldPrimary.id)) return [200, currentPrevious()];
    if (path === casePath(newCase.id)) return canReadNew ? [200, currentNew()] : [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
    if (path === command) {
      posts++;
      if (mode === 'denied') return [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
      created = true;
      if (mode === 'lost' && posts === 1) return [0];
      return [201, { sourceCaseId: mode === 'wrong-receipt' ? oldPrimary.id : source.id,
        caseId: newCase.id, caseVersionAtCreation: 1, primaryAtCreation: true }];
    }
    if (path === switchPath && switching) {
      switched = true;
      return [200, { primary: currentNew(), previousPrimary: currentPrevious(), switchedAt: date }];
    }
    throw new Error('Unexpected path ' + path);
  }
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      requests.push({ path, method: options.method, header: options.header, body: options.data && JSON.parse(options.data) });
      const [statusCode, body] = response(path);
      queueMicrotask(() => {
        if (statusCode) options.success({ statusCode, data: JSON.stringify(body), header: { 'content-type': 'application/json' } });
        else options.fail({ errMsg: 'synthetic:fail response lost' });
      });
      return { abort() {} };
    },
  } });
  vi.stubGlobal('Component', value => { definition = value; });
  vi.stubGlobal('wx', { getRandomValues: opts => opts.success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/case-history/index');
  const panel = {
    ...definition.methods, data: structuredClone(definition.data),
    setData(update) { Object.assign(this.data, update); },
    triggerEvent: vi.fn(),
  };
  panel.configure(transport, context);
  function tap(label, event) {
    const element = template.match(new RegExp('<button ([^>]+)>' + label + '</button>'));
    if (!element) throw new Error('Missing control ' + label);
    const name = element[1].match(/bindtap="([^"]+)"/)?.[1];
    return panel[name](event);
  }
  async function chooseClosed() {
    await tap('过往问题');
    expect(panel.data.view.closed).toMatchObject([{ id: closed.id }]);
    const row = template.match(/<template name="caseRow">\s*<button[^>]*bindtap="([^"]+)"/)?.[1];
    await panel[row]({ currentTarget: { dataset: { id: closed.id } } });
  }
  return { panel, tap, requests, chooseClosed, post: () => requests.filter(r => r.method === 'POST'),
    hide: () => definition.pageLifetimes.hide.call(panel), reenter: () => panel.configure(transport, context),
    changeSource: () => { source = { ...closed, version: 7 }; },
    loseAuthority: () => { manager = false; },
    hideNew: () => { canReadNew = false; }, releaseNew: () => { canReadNew = true; },
  };
}

it('follows the registered app Mine/history controls, confirms the original Case and reads the live new primary', async () => {
  const appConfig = JSON.parse(readFileSync(new URL(app + 'app.json', import.meta.url), 'utf8'));
  const familyConfig = JSON.parse(readFileSync(new URL(app + 'pages/family-entry/index.json', import.meta.url), 'utf8'));
  const familyPage = readFileSync(new URL(app + 'pages/family-entry/index.wxml', import.meta.url), 'utf8');
  expect(appConfig.pages).toContain('pages/family-entry/index');
  expect(familyConfig.usingComponents['case-history']).toBe('/pages/case-history/index');
  expect(familyPage).toContain('<case-history id="case-history" bind:returncurrent="returnCurrentProblem">');
  const flow = await mount();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  expect(flow.panel.data.view.kind).toBe('confirm-round');
  flow.tap('取消并返回原记录');
  await vi.waitFor(() => expect(flow.panel.data.view.record?.id).toBe(closed.id));
  expect(flow.post()).toHaveLength(0);
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view).toMatchObject({ kind: 'round-ready', primary: true, current: { id: newCase.id } });
  expect(flow.post()).toEqual([{ path: command, method: 'POST', header: expect.objectContaining({
    Authorization: 'Bearer ' + testReadContext.bearerToken, 'If-Match': '"case-v6"', 'Idempotency-Key': '0'.repeat(32),
  }), body: { intent: 'CREATE_RECURRENCE' } }]);
  expect(flow.requests.findIndex(request => request.path === casePath(newCase.id))).toBeGreaterThan(flow.requests.findIndex(request => request.path === command));
  flow.tap('查看当前进展');
  expect(flow.panel.triggerEvent).toHaveBeenCalledWith('returncurrent');
  flow.tap('返回原记录');
  await vi.waitFor(() => expect(flow.panel.data.view).toMatchObject({ kind: 'detail', record: { id: closed.id } }));
  expect(flow.post()).toHaveLength(1);
});

it('uses current candidate state even when the 201 says primary at creation, and the ordinary manager has to confirm the independent switch', async () => {
  const flow = await mount({ candidate: true, switching: true });
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view).toMatchObject({ kind: 'round-ready', primary: false, current: { id: newCase.id } });
  flow.tap('查看新一轮记录');
  await vi.waitFor(() => expect(flow.panel.data.view).toMatchObject({ kind: 'detail', canSwitch: true, record: { id: newCase.id } }));
  expect(flow.post().map(item => item.path)).toEqual([command]);
  await flow.tap('设为主要问题');
  flow.panel.editSwitchReason({ detail: { value: '合成：优先这轮新问题' } });
  await flow.tap('确认切换');
  expect(flow.panel.data.view).toMatchObject({ kind: 'switch-confirmed', record: { id: newCase.id } });
  expect(flow.post().map(item => item.path)).toEqual([command, switchPath]);
});

it.each(['changed', 'lost access'])('stops before a POST if the reviewed source or manager authority changes (%s)', async reason => {
  const flow = await mount();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  if (reason === 'changed') flow.changeSource();
  else flow.loseAuthority();
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view.kind).toBe('round-stopped');
  expect(flow.post()).toHaveLength(0);
});

it('uses the same command and key after a lost receipt across same foreground history re-entry', async () => {
  const flow = await mount({ mode: 'lost' });
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view.kind).toBe('round-unknown');
  flow.hide();
  flow.reenter();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  expect(flow.post()).toHaveLength(1);
  await flow.tap('核实同一次申请');
  expect(flow.post()).toHaveLength(2);
  expect(flow.post()[1]).toEqual(flow.post()[0]);
  expect(flow.panel.data.view.kind).toBe('round-ready');
});

it('retries read-only if a valid receipt exists but the new Case read fails', async () => {
  const flow = await mount();
  flow.hideNew();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view.kind).toBe('round-unknown');
  flow.releaseNew();
  await flow.tap('核实同一次申请');
  expect(flow.panel.data.view.kind).toBe('round-ready');
  expect(flow.post()).toHaveLength(1);
});

it('does not allow a read-only context or adopt a 201 for a different source', async () => {
  const readOnly = await mount({ readOnly: true });
  await readOnly.chooseClosed();
  expect(readOnly.panel.data.recurrenceEnabled).toBe(false);
  await readOnly.tap('开新一轮');
  expect(readOnly.post()).toHaveLength(0);
  vi.resetModules();
  const mismatch = await mount({ mode: 'wrong-receipt' });
  await mismatch.chooseClosed();
  await mismatch.tap('开新一轮');
  await mismatch.tap('确认开新一轮');
  expect(mismatch.panel.data.view.kind).toBe('round-unknown');
  expect(mismatch.requests.some(item => item.path === casePath(newCase.id))).toBe(false);
});

it('stops an already reviewed recurrence switch when current manager authority is lost', async () => {
  const flow = await mount({ candidate: true, switching: true });
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  flow.tap('查看新一轮记录');
  await vi.waitFor(() => expect(flow.panel.data.view).toMatchObject({ kind: 'detail', canSwitch: true }));
  await flow.tap('设为主要问题');
  expect(flow.panel.data.view.kind).toBe('confirm-switch');
  flow.panel.editSwitchReason({ detail: { value: '合成：优先这轮新问题' } });
  flow.loseAuthority();
  await flow.tap('确认切换');
  expect(flow.panel.data.view.kind).toBe('switch-stopped');
  expect(flow.post().map(item => item.path)).toEqual([command]);
});

// T114: a new component and transport, without any previous POST attempt or original receipt.
async function coldRoundScreen(options = {}) {
  const another = { ...oldPrimary, id: 'f0000000-0000-4000-8000-000000000078' };
  const b = { ...newCase, ...options.b };
  let visible = [closed, b, ...(options.withOther ? [another] : [])], reply = [200, { view: 'SOURCE', sourceCaseId: closed.id }];
  const calls = []; let def; let pending, late;
  vi.resetModules();
  vi.stubGlobal('Component', x => { def = x; });
  await import('../../apps/miniprogram/pages/case-history/index');
  const ctx = { ...testReadContext, ...options.context };
  const currentMe = { account: { id: account, status: 'ACTIVE', createdAt: date }, person: {
    id: person, createdAt: date, profile: { ageBand:'ADULT', minorMode:false, verifiedSource:'SELF_STATEMENT' }
  }};
  const transport = createTransport({ baseUrl:'https://fixture.invalid', platform:{ request(opts) {
    const u = new URL(opts.url); calls.push({url: u.pathname + u.search, method: opts.method});
    const item = visible.find(x => u.pathname === casePath(x.id));
    let v;
    if (options.afterLinkFailure && calls.filter(x=>x.url.includes('/recurrences')).length===2
      && u.pathname===options.afterLinkFailure.path) {
      const statusCode=options.afterLinkFailure.status;
      const deliver=()=>opts.success({statusCode,data:JSON.stringify({code:statusCode===401?'UNAUTHORIZED':'CASE_NOT_FOUND',message:'synthetic'}),header:{'content-type':'application/json'}});
      if (options.afterLinkFailure.late) late=deliver; else queueMicrotask(deliver);
      return {abort(){}};
    }
    if (u.pathname === '/api/v1/me') v=[200,currentMe];
    else if (u.pathname === '/api/v1/families/current') v=[200,{id:family,createdAt:date,isManager:true}];
    else if (u.pathname === listPath) v=[200,{items:visible}];
    else if (item) v=[200,item];
    else if (u.pathname.endsWith('/recurrences')) {
      if (u.pathname !== casePath(b.id)+'/recurrences' || u.search !== '?view=SOURCE' || opts.method !== 'GET') throw Error('wrong round lookup');
      if (options.delayed && !pending) { pending = () => opts.success({statusCode:401,data:JSON.stringify({code:'UNAUTHORIZED',message:'synthetic'}),header:{'content-type':'application/json','cache-control':'no-store'}}); return {abort(){}}; }
      v=reply;
    } else v=[404,{code:'CASE_NOT_FOUND',message:'synthetic'}];
    queueMicrotask(()=>opts.success({statusCode:v[0],data:JSON.stringify(v[1]),header:{'content-type':'application/json','cache-control':'no-store'}})); return {abort(){}};
  }}});
  const panel = {...def.methods,data:structuredClone(def.data),triggerEvent(){},setData(x){Object.assign(this.data,x);}};
  const expired = vi.fn(); panel.configure(transport,ctx); panel.bindSessionExpiry(expired); await panel.loadHistory();
  return {panel,b,expired,calls, visible:v=>{visible=v;}, reply:v=>{reply=v;}, pending:()=>pending, late:()=>late,
    rebind:()=>panel.configure(transport,{...ctx,bearerToken:'isolated-replacement-session'})};
}

it('looks up the actual primary from Mine; confirms the direct link again before using the separately authorized original detail', async()=>{
  const {panel,b,calls} = await coldRoundScreen();
  expect(template).toContain('bindtap="lookupPreviousRound"'); expect(template).toContain('bindtap="openPreviousRound"');
  expect(panel.data.view.currentRoundId).toBe(b.id); expect(panel.data.view.closed.map(x=>x.id)).not.toContain(b.id);
  expect(panel.data.previousRound).toBeNull(); expect(calls.filter(x=>x.url.includes('/recurrences'))).toHaveLength(0);
  await panel.lookupPreviousRound();
  expect(panel.data.previousRound).toMatchObject({kind:'found',record:{id:closed.id,createdDate:date.slice(0,10)}});
  await panel.openPreviousRound();
  expect(panel.data.view).toMatchObject({kind:'detail',record:{id:closed.id,status:'CLOSED'}}); expect(panel.data.previousRound).toBeNull();
  expect(panel.data.followedPreviousLink).toBe(true); await panel.lookupPreviousRound();
  expect(calls.filter(x=>x.url.includes('/recurrences'))).toEqual(Array(2).fill({url:casePath(b.id)+'/recurrences?view=SOURCE',method:'GET'}));
  expect(calls.every(x=>x.method==='GET')).toBe(true);
});

it.each([{status:'OPEN',phase:'INTAKE'},{status:'CLOSED',phase:'CLOSED'}])('reads for an explicitly selected nonprimary B, not the other current problem (%o)',async state=>{
  const {panel,b,calls}=await coldRoundScreen({b:{primary:false,...state},withOther:true});
  await panel.openRecord({currentTarget:{dataset:{id:b.id}}}); await panel.lookupPreviousRound();
  expect(panel.data.previousRound).toMatchObject({kind:'found',record:{id:closed.id}});
  expect(calls.filter(x=>x.url.includes('/recurrences'))).toEqual([{url:casePath(b.id)+'/recurrences?view=SOURCE',method:'GET'}]);
});

it.each([401,403,404,409,503])('never preserves a link after a current %i and never mistakes a temporary failure for a gone link',async status=>{
  const {panel,reply,expired}=await coldRoundScreen(); await panel.lookupPreviousRound(); expect(panel.data.previousRound.kind).toBe('found');
  reply([status,{code:status===401?'UNAUTHORIZED':status===404?'CASE_NOT_FOUND':'SYNTHETIC',message:'synthetic'}]); await panel.openPreviousRound();
  expect(panel.data.previousRound?.kind).not.toBe('found');expect(panel.data.view.kind).not.toBe('detail');expect(expired).toHaveBeenCalledTimes(status===401?1:0);
  if(status===503)expect(panel.data.previousRound?.kind).toBe('retry');
  if(status===404)expect(panel.data.previousRound?.kind).toBe('unavailable');
});

it('never follows a self-link, invisible A, or newly different successful relation',async()=>{
  const {panel,b,reply,visible}=await coldRoundScreen();
  reply([200,{view:'SOURCE',sourceCaseId:b.id}]); await panel.lookupPreviousRound(); expect(panel.data.previousRound?.kind).not.toBe('found');
  reply([200,{view:'SOURCE',sourceCaseId:closed.id}]); await panel.lookupPreviousRound();expect(panel.data.previousRound.kind).toBe('found');
  const other={...closed,id:'f0000000-0000-4000-8000-000000000042'}; visible([closed,b,other]);reply([200,{view:'SOURCE',sourceCaseId:other.id}]);
  await panel.openPreviousRound();expect(panel.data.view.kind).toBe('history');expect(panel.data.previousRound?.kind).not.toBe('found');
  visible([b]); reply([200,{view:'SOURCE',sourceCaseId:closed.id}]); await panel.lookupPreviousRound();expect(panel.data.previousRound?.kind).not.toBe('found');
});

it('a delayed 401 from an old foreground cannot expire or supply a link to a new session',async()=>{
  const {panel,expired,rebind,pending}=await coldRoundScreen({delayed:true});const flight=panel.lookupPreviousRound();await vi.waitFor(()=>expect(pending()).toBeTypeOf('function'));
  rebind();pending()();await flight;expect(expired).not.toHaveBeenCalled();expect(panel.data.previousRound).toBeNull();
});

it('a replaced primary must be selected again; a read-only context cannot start this lookup',async()=>{
  const a=await coldRoundScreen();a.visible([closed,{...a.b,primary:false},{...oldPrimary,primary:true,status:'OPEN'}]);await a.panel.lookupPreviousRound();
  expect(a.panel.data.previousRound?.kind).not.toBe('found');expect(a.calls.some(x=>x.url.includes('/recurrences'))).toBe(false);
  const ro=await coldRoundScreen({context:{readOnly:true}});await ro.panel.lookupPreviousRound();
  expect(ro.panel.data.view.currentRoundId).toBeUndefined();expect(ro.calls.some(x=>x.url.includes('/recurrences'))).toBe(false);
});


it.each(['/api/v1/me','/api/v1/families/current',listPath,casePath(closed.id)])('expires the current host once for a real 401 while opening the authorised A: %s', async path=>{
  const {panel,expired}=await coldRoundScreen({afterLinkFailure:{path,status:401}});
  await panel.lookupPreviousRound();await panel.openPreviousRound();
  expect(expired).toHaveBeenCalledTimes(1);expect(panel.data.previousRound).toBeNull();
  expect(panel.data.view.kind).toBe('unavailable');
});

it.each([404,503])('does not expire the host or render cached A on an ordinary linked A-detail failure %i',async status=>{
 const {panel,expired}=await coldRoundScreen({afterLinkFailure:{path:casePath(closed.id),status}});
 await panel.lookupPreviousRound();await panel.openPreviousRound();
 expect(expired).not.toHaveBeenCalled();expect(panel.data.view.kind).toBe('unavailable');expect(panel.data.previousRound).toBeNull();
});

it('does not apply a delayed A-detail 401 from the old host to a replacement session',async()=>{
 const {panel,expired,rebind,late}=await coldRoundScreen({afterLinkFailure:{path:casePath(closed.id),status:401,late:true}});
 await panel.lookupPreviousRound();const opening=panel.openPreviousRound();await vi.waitFor(()=>expect(late()).toBeTypeOf('function'));
 rebind();late()();await opening;expect(expired).not.toHaveBeenCalled();expect(panel.data.view.kind).toBe('ready');expect(panel.data.previousRound).toBeNull();
});
