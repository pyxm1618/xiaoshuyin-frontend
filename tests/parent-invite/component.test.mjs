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
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function mount({ target = member, session = context, response = [201, pending], publicResponse = [200, publicInvite], cases = [], isManager = true } = {}) {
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
      const [statusCode, payload] = path === '/api/v1/cases' ? cases.shift() ?? [200, { items: [overview] }] : fixtures[path];
      queueMicrotask(() => {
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
  return { component, calls, neutralShareCard };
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
