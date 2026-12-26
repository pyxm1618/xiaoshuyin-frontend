import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, caseId, date, family, overview, person, token } from '../family-entry/fixtures.mjs';
import { neutralShareCard } from '../../apps/miniprogram/pages/parent-invite/share-card';

const child = 'f0000000-0000-4000-8000-000000000005';
const participationId = 'f0000000-0000-4000-8000-000000000006';
const inviteToken = 'synthetic+invite/token';
const expiresAt = '2099-12-31T00:00:00Z';
const context = { accountId: account, personId: person, familyId: family, bearerToken: token };
const member = { familyId: family, personId: child, ageBand: 'MINOR_14_17' };
const pending = { caseId, participationId, personId: child, state: 'PENDING', inviteToken, expiresAt, createdAt: date };
const publicInvite = { participationId, state: 'PENDING', expiresAt, notice: { version: 'fixture', title: '合成邀请', body: '合成说明' } };
const button = { from: 'button', target: { dataset: { sharePurpose: 'child-participation-invite' } } };

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function mount({ target = member, session = context, response = [201, pending], publicResponse = [200, publicInvite], cases = [], isManager = true, replies = new Map(), onExpired } = {}) {
  let registration;
  let keySequence = 0;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keySequence).buffer }),
  });
  await import('../../apps/miniprogram/pages/parent-invite/index');
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      calls.push([path, options.method, options.header, options.data]);
      const fixtures = {
        '/api/v1/me': [200, { account: { id: account, status: 'ACTIVE', createdAt: date }, person: {
          id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' },
        } }],
        '/api/v1/families/current': [200, { id: family, isManager, createdAt: date }],
        ['/api/v1/cases/' + caseId + '/participation-invites']: response,
        ['/api/v1/participation-invites/' + encodeURIComponent(inviteToken)]: publicResponse,
      };
      const reply = replies.get(path) ?? (path === '/api/v1/cases' ? cases.shift() ?? [200, { items: [overview] }] : fixtures[path]);
      Promise.resolve(typeof reply === 'function' ? reply() : reply).then(([statusCode,payload]) => {
        if (statusCode === 0) options.fail({ errMsg: 'request:fail synthetic unavailable' });
        else options.success({ statusCode, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } });
      });
      return { abort() {} };
    },
  } });
  const component = {
    ...registration.methods,
    data: { ...registration.data },
    setData(update) { Object.assign(this.data, update); },
  };
  component.configure(transport, session, target);
  if (onExpired) component.bindSessionExpiry(onExpired);
  return { component, calls, neutralShareCard, transport };
}

it('only issues an invitation on explicit action and only yields its token through the specific share button', async () => {
  const { component, calls, neutralShareCard } = await mount();
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
  await Promise.all([component.createInvite(), component.createInvite()]);
  expect(component.data.stage).toBe('generated');
  const writes = calls.filter(call => call[1] === 'POST');
  expect(writes).toHaveLength(1);
  const body = writes[0][3];
  const payload = typeof body === 'string' ? JSON.parse(body) : body;
  expect(payload).toEqual({ personId: child, idempotencyKey: expect.stringMatching(/^[a-f0-9]{32}$/) });
  expect(JSON.stringify(component.data)).not.toContain(inviteToken);
  expect(component.shareInvitation({ ...button, from: 'menu' })).toEqual(neutralShareCard);
  expect(component.shareInvitation({ ...button, target: {} })).toEqual(neutralShareCard);
  const card = component.shareInvitation(button);
  expect(card.path).toBe(neutralShareCard.path);
  const prepared = await card.promise;
  expect(prepared).toEqual({
    title: '小树荫助手', imageUrl: neutralShareCard.imageUrl,
    path: '/pages/participation-invite/index?inviteToken=' + encodeURIComponent(inviteToken),
  });
  expect(calls.find(call => call[0].includes('/participation-invites/' + encodeURIComponent(inviteToken)))[2]).not.toHaveProperty('Authorization');
});

it.each([
  { ...member, ageBand: 'UNDER_14' },
  { ...member, familyId: person },
  { ...member, personId: person },
])('does not offer an invitation for an out-of-scope receipt', async target => {
  const { component, calls } = await mount({ target });
  expect(component.data.stage).toBe('hidden');
  await component.createInvite();
  expect(calls).toHaveLength(0);
});

it('keeps explicit read-only sessions from creating an invite', async () => {
  const { component, calls } = await mount({ session: { ...context, readOnly: true } });
  expect(component.data.stage).toBe('hidden');
  await component.createInvite();
  expect(calls).toHaveLength(0);
});

it.each([
  { ...pending, caseId: family },
  { ...pending, personId: person },
  { ...pending, expiresAt: date },
  { ...pending, state: 'ACTIVE' },
])('does not share an inapplicable 201 receipt', async reply => {
  const { component, neutralShareCard } = await mount({ response: [201, reply] });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.createInvite();
  expect(component.data.stage).toBe('unconfirmed');
  expect(component.shareInvitation(button)).toEqual(neutralShareCard);
});

it('stops when the primary case changes before creation', async () => {
  const { component, calls } = await mount({
    cases: [[200, { items: [overview] }], [200, { items: [{ ...overview, id: family }] }]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.createInvite();
  expect(component.data.stage).toBe('unavailable');
  expect(calls.every(call => call[1] === 'GET')).toBe(true);
});

it('falls back to a neutral card after the server no longer returns the pending invitation', async () => {
  const { component, neutralShareCard } = await mount({
    publicResponse: [404, { code: 'INVITATION_NOT_AVAILABLE', message: 'synthetic' }],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.createInvite();
  expect(await component.shareInvitation(button).promise).toEqual(neutralShareCard);
});

it('discards a pending share on exit and does not revive it', async () => {
  const { component, neutralShareCard } = await mount();
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.createInvite();
  const card = component.shareInvitation(button);
  component.clear();
  expect(await card.promise).toEqual(neutralShareCard);
  expect(component.shareInvitation(button)).toEqual(neutralShareCard);
});

it('never offers the operation to a non-manager even when the child receipt is valid', async () => {
  const { component, calls } = await mount({ isManager: false });
  await vi.waitFor(() => expect(component.data.stage).toBe('unavailable'));
  await component.createInvite();
  expect(calls.map(call => call[0])).toEqual(['/api/v1/me', '/api/v1/families/current']);
});

it('does not share when the current case changed after the invitation was generated', async () => {
  const original = [200, { items: [overview] }];
  const { component } = await mount({
    cases: [original, original, [200, { items: [{ ...overview, id: family }] }]],
  });
  await vi.waitFor(() => expect(component.data.stage).toBe('ready'));
  await component.createInvite();
  expect(await component.shareInvitation(button).promise).toEqual(neutralShareCard);
  expect(component.data.shareFeedback).toContain('无法附上邀请');
});

const canonical404 = [404, { code:'INVITATION_NOT_AVAILABLE',message:'Unavailable' }];
const originalDetail = {id:participationId,caseId,personId:child,state:'EXPIRED',createdAt:date,expiredAt:'2100-01-01T00:00:00Z',acceptedAt:null,declinedAt:null,withdrawnAt:null};
const managementPath='/api/v1/participations/'+participationId;
const publicPath='/api/v1/participation-invites/'+encodeURIComponent(inviteToken);
const secondId='f0000000-0000-4000-8000-000000000008';
const secondToken='second-synthetic-invite';
const next201=[201,{...pending,createdAt:'2099-12-31T00:00:01Z',expiresAt:'2101-01-01T00:00:00Z',participationId:secondId,inviteToken:secondToken}];
const postPath='/api/v1/cases/'+caseId+'/participation-invites';

async function oldCard(overrides={}){
 const params={replies:new Map(),...overrides};const result=await mount(params);
 await vi.waitFor(()=>expect(result.component.data.stage).toBe('ready'));
 await result.component.createInvite();expect(result.component.data.stage).toBe('generated');
 vi.spyOn(Date,'now').mockReturnValue(Date.parse(expiresAt)+2000);
 expect(result.component.shareInvitation(button)).toEqual(neutralShareCard);
 return {...result,...params};
}

it('keeps the original assessment exit after public unavailability, without a status read or a new invite',async()=>{
 const {component,replies,calls,transport}=await oldCard();replies.set(publicPath,canonical404);
 await component.recheckInvitation();expect(component.data.stage).toBe('notShareable');
 let page;vi.stubGlobal('Page',v=>page=v);await import('../../apps/miniprogram/pages/family-entry/index');
 const opened=vi.fn(), original={caseId,version:overview.version};
 const profile={stage:'created',draftName:'',nameStage:'closed'},pairing={stage:'closed'};
 const host={...page,connectedTransport:transport, connectedContext:context, lastIntake:original,newChildReceipt:member,
   data:{...page.data,entry:{kind:'mine'},minePanel:'child',returnToIntake:'ready'}, screen:{open:opened},
   connectedComponent:id=>id==='#parent-invite'?component:{data:id==='#child-profile'?profile:pairing},
   setData(x){Object.assign(this.data,x)}};
 replies.set('/api/v1/cases',[200,{items:[{...overview,status:'OPEN',phase:'INTAKE'}]}]);
 await host.returnToProblem();expect(opened).toHaveBeenCalledWith(original);
 expect(calls.filter(x=>x[1]==='POST')).toHaveLength(1);expect(calls.some(x=>x[0]===managementPath)).toBe(false);
 pairing.stage='submitting';expect(host.canLeaveChildProfile()).toBe(false);
});

it('requires two distinct deliberate choices and preserves a new key on an ambiguous response',async()=>{
 const {component,replies,calls}=await oldCard();replies.set(publicPath,canonical404);replies.set(managementPath,[200,originalDetail]);
 await component.recheckInvitation();expect(component.data.stage).toBe('notShareable');await component.checkRenewal();
 expect(component.data.stage).toBe('expiredConfirmed');expect(calls.filter(x=>x[1]==='POST')).toHaveLength(1);
 replies.set(postPath,[0,{}]);await Promise.all([component.renewInvitation(),component.renewInvitation()]);
 expect(component.data.stage).toBe('retry');replies.set(postPath,next201);await component.createInvite();
 expect(component.data.stage).toBe('generated');const writes=calls.filter(x=>x[1]==='POST');
 const keys=writes.map(x=>JSON.parse(x[3]).idempotencyKey);expect(keys).toHaveLength(3);expect(keys[0]).not.toBe(keys[1]);expect(keys[1]).toBe(keys[2]);
 expect(JSON.stringify(component.data)).not.toContain(inviteToken);expect(JSON.stringify(component.data)).not.toContain(secondToken);
 replies.set('/api/v1/participation-invites/'+secondToken,[200,{...publicInvite,expiresAt:next201[1].expiresAt,participationId:secondId}]);
 expect((await component.shareInvitation(button).promise).path).toBe('/pages/participation-invite/index?inviteToken='+secondToken);
});

it.each(['PENDING','DECLINED','WITHDRAWN','ACTIVE','wrong-id','wrong-child','wrong-case','no-time','too-early','conflict-date','forbidden','missing','outage'])('never reissues on %s or reveals the decision',async reason=>{
 const {component,replies,calls}=await oldCard();replies.set(publicPath,canonical404);await component.recheckInvitation();
 const details={...originalDetail};
 const edits={'wrong-id':{id:secondId},'wrong-child':{personId:person},'wrong-case':{caseId:family},'no-time':{expiredAt:null},'too-early':{expiredAt:date},'conflict-date':{acceptedAt:date}};
 Object.assign(details,edits[reason]??{state:reason});
 replies.set(managementPath,reason==='forbidden'?[403,{code:'FORBIDDEN',message:'Forbidden'}]:reason==='missing'?[404,{code:'PARTICIPATION_NOT_FOUND',message:'Not found'}]:reason==='outage'?[503,{code:'SERVICE_UNAVAILABLE',message:'Unavailable'}]:[200,details]);
 await component.checkRenewal();expect(component.data.stage).not.toBe('expiredConfirmed');await component.renewInvitation();
 expect(calls.filter(x=>x[1]==='POST')).toHaveLength(1);expect(JSON.stringify(component.data)).not.toContain(inviteToken);
});

it.each([[200,publicInvite],[404,{code:'NOT_FOUND',message:'generic'}],[503,{code:'SERVICE_UNAVAILABLE',message:'Unavailable'}],[0,{}]])('does not infer expiration from local time or a nonspecific public response (%i)',async (s,b)=>{
 const {component,replies,calls}=await oldCard();replies.set(publicPath,[s,b]);await component.recheckInvitation();await component.checkRenewal();await component.renewInvitation();
 expect(calls.filter(x=>x[1]==='POST')).toHaveLength(1);expect(calls.some(x=>x[0]===managementPath)).toBe(false);
 expect(calls.filter(x=>x[0]===publicPath).every(x=>!x[2].Authorization)).toBe(true);
});

it.each(['/api/v1/me','/api/v1/families/current','/api/v1/cases',managementPath,postPath])('expires only the active adult session on protected 401 at %s',async path=>{
 const expired=vi.fn();const {component,replies}=await oldCard({onExpired:expired});
 replies.set(publicPath,canonical404);await component.recheckInvitation();
 replies.set(managementPath,[200,originalDetail]);await component.checkRenewal();
 replies.set(path,[401,{code:'UNAUTHENTICATED',message:'Session expired'}]);
 await component.renewInvitation();expect(expired).toHaveBeenCalledTimes(1);expect(component.data.stage).not.toBe('generated');
});

it('does not invalidate the replacement session for a late 401',async()=>{
 const expired=vi.fn();const {component,replies,transport}=await oldCard({onExpired:expired});
 replies.set(publicPath,canonical404);await component.recheckInvitation();
 let release;replies.set(managementPath,()=>new Promise(r=>release=r));const inFlight=component.checkRenewal();
 await vi.waitFor(()=>expect(release).toBeTypeOf('function'));
 const next=vi.fn();component.configure(transport,{...context,bearerToken:'another-test-bearer'},member);component.bindSessionExpiry(next);release([401,{code:'UNAUTHENTICATED',message:'Expired'}]);await inFlight;
 expect(expired).not.toHaveBeenCalled();expect(next).not.toHaveBeenCalled();expect(component.data.stage).not.toBe('expiredConfirmed');
});

it('does not retry a new intent after current authority changes or a 409',async()=>{
 const {component,replies,calls}=await oldCard();replies.set(publicPath,canonical404);replies.set(managementPath,[200,originalDetail]);
 await component.recheckInvitation();await component.checkRenewal();
 replies.set(postPath,[409,{code:'PARTICIPATION_ALREADY_EXISTS',message:'Exists'}]);await component.renewInvitation();
 expect(component.data.stage).toBe('existing');await component.createInvite();expect(calls.filter(x=>x[1]==='POST')).toHaveLength(2);
});

it.each([{participationId}, {inviteToken}, {personId:person}, {caseId:family}])('does not share a false replacement receipt %o',async change=>{
 const {component,replies}=await oldCard();replies.set(publicPath,canonical404);replies.set(managementPath,[200,originalDetail]);
 await component.recheckInvitation();await component.checkRenewal();replies.set(postPath,[201,{...next201[1],...change}]);
 await component.renewInvitation();expect(component.data.stage).toBe('unconfirmed');expect(component.shareInvitation(button)).toEqual(neutralShareCard);
});

it('does not lose an uncertain new write when status cannot be rechecked for a same-key retry',async()=>{
 const expired=vi.fn();const {component,replies,calls}=await oldCard({onExpired:expired});
 replies.set(publicPath,canonical404);replies.set(managementPath,[200,originalDetail]);await component.recheckInvitation();await component.checkRenewal();
 replies.set(postPath,[503,{code:'SERVICE_UNAVAILABLE',message:'Temporary'}]);await component.renewInvitation();expect(component.data.stage).toBe('retry');
 replies.set(managementPath,[503,{code:'SERVICE_UNAVAILABLE',message:'Temporary'}]);await component.createInvite();
 expect(component.data.stage).toBe('retry');expect(expired).not.toHaveBeenCalled();expect(calls.filter(x=>x[1]==='POST')).toHaveLength(2);
});

it('binds the actual household host 401 callback to the original context and handoff only',async()=>{
 const {component,transport}=await mount();let reg;
 vi.stubGlobal('Page',v=>reg=v);await import('../../apps/miniprogram/pages/family-entry/index');
 const gone=vi.fn(), oldEntry={kind:'session',source:'ordinary',context}, secondEntry={...oldEntry,context:{...context,bearerToken:'fresh-synthetic'}};
 let handoff=oldEntry;const app={readFamilyEntry:()=>handoff,provideFamilyEntry:()=>{},watchFamilyEntry:()=>()=>{},withdrawFamilyEntry:()=>{}};
 vi.stubGlobal('getApp',()=>app);
 let on401;const child={...component,configure(){},bindSessionExpiry(expire){on401=expire;}};
 const host={...reg,data:{...reg.data,entry:{kind:'mine',canCreateChildProfile:true}},connectedTransport:transport,connectedContext:context,
 runtimeEntry:oldEntry,leaveFamilySession:gone,connectedComponent:id=>id==='#parent-invite'?child:undefined,setData(x,done){Object.assign(this.data,x);done?.()}};
 host.childProfileCreated({detail:member});expect(on401).toBeTypeOf('function');
 host.connectedContext=secondEntry.context;host.runtimeEntry=secondEntry;handoff=secondEntry;on401();expect(gone).not.toHaveBeenCalled();
 host.connectedContext=context;host.runtimeEntry=oldEntry;handoff=oldEntry;on401();expect(gone).toHaveBeenCalledWith('当前会话已失效，请重新登录。');
});
