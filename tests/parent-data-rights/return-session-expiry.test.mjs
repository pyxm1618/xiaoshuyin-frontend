import { afterEach, expect, it, vi } from 'vitest';
import { account, person, family, service, date, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';

const originalId = 'f0000000-0000-4000-8000-000000000071';
const row = { id: originalId, type: 'EXPORT', scopeKind: 'OWN_CONFIRMED_RETURN', submittedAt: '2026-12-10T00:00:00.123456Z' };
const me = { account: { id: account, createdAt: date, status: 'ACTIVE' }, person: {
  id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' },
} };
const oldToken = testReadContext.bearerToken;
const approval = { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' };
const expired = { code: 'UNAUTHENTICATED', message: 'synthetic' };
const origin = 'https://fixture.invalid';
const event = section => ({ currentTarget: { dataset: { section } } });
let dispose = () => {};
afterEach(() => { dispose(); dispose = () => {}; vi.unstubAllGlobals(); vi.resetModules(); });

async function mount({ noFamily = false } = {}) {
  vi.resetModules();
  const { createFamilyEntryHost } = await import('../../apps/miniprogram/family-entry-host');
  const host = createFamilyEntryHost();
  const notices = [];
  host.watchFamilyEntry(entry => notices.push(entry));
  vi.stubGlobal('getApp', () => host);
  let definition;
  vi.stubGlobal('Component', o => definition = o);
  await import('../../apps/miniprogram/pages/parent-data-rights/receipts');
  const receiptsDefinition = definition;
  await import('../../apps/miniprogram/pages/parent-data-rights/index');
  const rightsDefinition = definition;
  const instance = def => ({ ...def.methods, data: structuredClone(def.data),
    setData(patch) { Object.assign(this.data, patch); }, triggerEvent() {},
  });
  const receipts = instance(receiptsDefinition);
  const rights = { ...instance(rightsDefinition), selectComponent: id => id === '#own-request-receipts' ? receipts : undefined };
  let reg;
  vi.stubGlobal('Page', o => reg = o);
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = { ...reg, data: structuredClone(reg.data), selectComponent(id) {
    if (id === '#parent-data-rights' && !noFamily) return rights;
    if (id === '#own-request-receipts' && noFamily) return receipts;
  }, setData(patch, done) { Object.assign(this.data, patch); done?.(); } };

  const calls = [];
  let intercept;
  function request(options) {
    const url = new URL(options.url);
    const path = url.pathname;
    const call = { path, query: url.searchParams, bearer: options.header.Authorization };
    calls.push(call);
    const response = intercept?.(call, options);
    if (response === 'hold') return { abort() {} };
    let [statusCode, body] = response ?? (
      path === '/api/v1/service-entry' ? [200, service] :
      path === '/api/v1/me' && url.searchParams.has('scopeKind') ? [200, { dataRequestReceipts: { items:[row], nextCursor:null } }] :
      path === '/api/v1/me' ? [200, me] :
      path === '/api/v1/families/current' && noFamily ? [404, { code:'CURRENT_FAMILY_NOT_FOUND', message:'synthetic' }] :
      path === '/api/v1/families/current' ? [200, { id: family, createdAt: date, isManager: true }] :
      path === '/api/v1/cases' ? [200, { items: [] }] :
      path === '/api/v1/data-requests/' + originalId ? [200, { ...row, availability:'READY',expiresAt:'2099-12-10T00:00:00.123456Z' }] :
      [500, { code:'INTERNAL_ERROR',message:'synthetic' }]
    );
    const bodyText=JSON.stringify(body);
    queueMicrotask(() => options.success({ statusCode, data: options.responseType==='arraybuffer' ? new TextEncoder().encode(bodyText).buffer : bodyText,
      header: {'content-type':'application/json','cache-control':'private, no-store'} }));
    return { abort() {} };
  }
  vi.stubGlobal('wx', { request, getExtConfig: ({success}) => success({ extConfig: {xiaoshuyinApiOrigin:origin} }) });
  const transport = createTransport({baseUrl:origin, platform:{ request }});
  const previousContext = noFamily
    ? { accountId:account,personId:person,bearerToken:oldToken,dataReceiptEntry:'NO_CURRENT_FAMILY' }
    : {...testReadContext};
  function start(ctx) {
    const entry = {kind:'session',source:'ordinary',apiOrigin:origin,context:ctx,expiresAt:Date.now()+60000,reentryApproval:approval};
    host.provideFamilyEntry(entry);page.runtimeEntry=entry;
    page.issuedSession={bearerToken:ctx.bearerToken,expiresAt:entry.expiresAt};
    page.connectJourney(transport,ctx);
    return entry;
  }
  async function openRights() {
    if (noFamily) {
      await vi.waitFor(() => expect(page.data.entry.canReadOwnReceipts).toBe(true));
      page.configureOwnReceipts();
    } else {
      page.selectSection(event('mine'));
      await vi.waitFor(() => expect(page.data.entry.kind).toBe('mine'));
      rights.openRights();
      rights.configureReceipts();
    }
  }
  const oldEntry = start(previousContext);
  await vi.waitFor(() => expect(page.data.entry.kind).not.toBe('loading'));
  await openRights();
  const watch = host.watchFamilyEntry(entry => page.applyRuntimeEntry(entry));
  dispose = () => { watch(); receipts.clear(); rights.clear(); page.onUnload(); };
  return { page, rights, receipts, host, notices, oldEntry, calls, previousContext, openRights, start, stopWatching:watch,
    intercept(v) { intercept = v; }, tap:() => receipts.selectExport({currentTarget:{dataset:{index:0,generation:receipts.data.history.generation}}}) };
}

it.each([false,true])('invalidates the actual old entry on first history 401 and cannot reopen it (personal-only=%s)',async noFamily=>{
  const h = await mount({noFamily});
  const {page,receipts,host,oldEntry,notices,calls} = h;
  const previousCount=notices.length;
  h.intercept(c=>c.path==='/api/v1/me'&&c.bearer==='Bearer '+oldToken ? [401,expired]:undefined);
  const before = calls.length;
  await receipts.openExports();
  expect(host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:origin,approval});
  expect(host.readFamilyEntry()).not.toBe(oldEntry);
  expect(notices.slice(previousCount).map(x=>x?.kind)).toEqual([undefined,'sign-in']);
  await vi.waitFor(()=>expect(page.data.wechatEntry).toBe('available'));
  expect(page.connectedContext).toBeUndefined();
  expect(page.issuedSession).toBeUndefined();
  receipts.closeExports();await receipts.openExports();
  // Existing sibling receipt reads share the invalidated token and must not revive it.
  receipts.closeReceipts();await receipts.openReceipts();
  if(noFamily)page.configureOwnReceipts();
  else {h.rights.back();h.rights.openRights();h.rights.configureReceipts();}
  await receipts.openExports();
  expect(calls.slice(before).filter(c=>c.bearer==='Bearer '+oldToken)).toHaveLength(1);
});

it.each([403,404,409,503])('non-401 read result %s does not invalidate a current entry', async status=>{
  const h=await mount();
  const previous=h.notices.length;
  h.intercept(c=>c.path==='/api/v1/me'&&c.query.has('scopeKind')?[status,{code:'TEST',message:'synthetic'}]:undefined);
  await h.receipts.openExports();
  expect(h.receipts.data.history.kind).toBe(status===403?'denied':'error');
  expect(h.host.readFamilyEntry()).toBe(h.oldEntry);
  expect(h.page.connectedContext).toBe(h.previousContext);
  expect(h.notices).toHaveLength(previous);
});

it.each(['detail','download'])('401 from real %s request (after successful identity checks) invalidates the correct host',async where=>{
  const h=await mount();
  await h.receipts.openExports();
  expect(h.receipts.data.history.kind).toBe('list');
  if(where==='download')await h.tap();
  h.intercept(c=>c.path==='/api/v1/data-requests/'+originalId+(where==='download'?'/download':'')?[401,expired]:undefined);
  if(where==='detail')await h.tap();else await h.receipts.openOriginal();
  expect(h.host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:origin,approval});
  expect(h.page.connectedContext).toBeUndefined();
});

it('401 from the scoped list after a successful identity probe still invalidates the host',async()=>{
  const h=await mount();
  h.intercept(c=>c.path==='/api/v1/me'&&c.query.has('scopeKind')?[401,expired]:undefined);
  await h.receipts.openExports();
  expect(h.host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:origin,approval});
  expect(h.page.connectedContext).toBeUndefined();
});

it.each([404,503])('real detail status %s is not logout',async status=>{
  const h=await mount();
  await h.receipts.openExports();
  h.intercept(c=>c.path==='/api/v1/data-requests/'+originalId?[status,{code:'TEST',message:'synthetic'}]:undefined);
  await h.tap();
  expect(h.receipts.data.history.kind).toBe(status===404?'missing':'error');
  expect(h.host.readFamilyEntry()).toBe(h.oldEntry);
  expect(h.page.connectedContext).toBe(h.previousContext);
});

it('a late 401 from an obsolete owner cannot log out the replacement or suppress its original history',async()=>{
  const h=await mount();
  let delayed;
  h.intercept((call, opts)=>{
    if(call.path==='/api/v1/me'&&call.query.has('scopeKind')&&call.bearer==='Bearer '+oldToken){delayed=opts;return 'hold';}
  });
  const pending=h.receipts.openExports();
  await vi.waitFor(()=>expect(delayed).toBeDefined());
  // Real replacement travels via host subscription. The old callback stays bound to the old context.
  const newContext={...h.previousContext,bearerToken:'new-synthetic-session'};
  const replacement={...h.oldEntry, context:newContext};
  h.host.provideFamilyEntry(replacement);
  await vi.waitFor(()=>{expect(h.page.connectedContext).toBe(newContext);expect(h.page.data.entry.kind).toBe('no-current');});
  await h.openRights();
  await h.receipts.openExports();
  expect(h.receipts.data.history.kind).toBe('list');
  const count=h.notices.length;
  delayed.success({statusCode:401,data:JSON.stringify(expired),header:{'content-type':'application/json'}});
  await pending;
  expect(h.host.readFamilyEntry()).toBe(replacement);
  expect(h.page.connectedContext).toBe(newContext);
  expect(h.notices).toHaveLength(count);
  expect(h.receipts.data.history.kind).toBe('list');
});

it('guards the original 401 callback if a newer host entry already exists, even before its page binding arrives',async()=>{
  const h=await mount();
  let delayed;
  h.intercept((call,opts)=>{
    if(call.path==='/api/v1/me'&&call.query.has('scopeKind')&&call.bearer==='Bearer '+oldToken){delayed=opts;return 'hold';}
  });
  const pending=h.receipts.openExports();
  await vi.waitFor(()=>expect(delayed).toBeDefined());
  // Model a host handoff before the old page receives the new entry.
  h.stopWatching();
  const replacement={...h.oldEntry,context:{...h.previousContext,bearerToken:'new-synthetic-session'}};
  h.host.provideFamilyEntry(replacement);
  const count=h.notices.length;
  delayed.success({statusCode:401,data:JSON.stringify(expired),header:{'content-type':'application/json','cache-control':'private, no-store'}});
  await pending;
  expect(h.receipts.data.history.kind).toBe('session');
  expect(h.host.readFamilyEntry()).toBe(replacement);
  expect(h.notices).toHaveLength(count);
  h.page.applyRuntimeEntry(replacement);
  await vi.waitFor(()=>{expect(h.page.connectedContext).toBe(replacement.context);expect(h.page.data.entry.kind).toBe('no-current');});
  await h.openRights();
  await h.receipts.openExports();
  expect(h.receipts.data.history.kind).toBe('list');
});
