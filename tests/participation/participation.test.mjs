import { expect, it } from 'vitest';
import { createParticipationScreen } from '../../apps/miniprogram/pages/participation/screen';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, caseId, date, person } from '../family-entry/fixtures.mjs';

const id = 'f0000000-0000-4000-8000-000000000009';
const token = 'synthetic-known-invite';
const session = { accountId: account, personId: person, bearerToken: 'synthetic-own-session' };
const notice = { version: 'synthetic-v1', title: '合成告知', body: '合成邀请内容' };

function scenario(entry, initial = 'PENDING') {
  const requests = [];
  const views = [];
  let left = 0;
  const facts = { state: initial, own: true, loseNextWrite: false };
  const resource = () => ({ id, caseId, personId: person, createdAt: date, state: facts.state });
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const { pathname } = new URL(options.url);
      requests.push({ pathname, method: options.method, header: options.header, body: options.data });
      let statusCode = 200;
      let payload;
      if (pathname === '/api/v1/participation-invites/' + token) {
        if (facts.state === 'PENDING') payload = { participationId: id, notice, state: 'PENDING', expiresAt: date };
        else {
          statusCode = 404;
          payload = { code: 'INVITATION_NOT_AVAILABLE', message: 'synthetic' };
        }
      } else if (pathname === '/api/v1/me') {
        payload = {
          account: { id: account, status: 'ACTIVE', createdAt: date },
          person: { id: person, createdAt: date, profile: {
            ageBand: facts.own ? 'MINOR_14_17' : 'ADULT', minorMode: facts.own, verifiedSource: 'SYNTHETIC',
          } },
        };
      } else if (pathname === '/api/v1/participations/' + id) {
        payload = resource();
      } else if (options.method === 'POST') {
        if (facts.loseNextWrite) {
          facts.loseNextWrite = false;
          queueMicrotask(() => options.fail({ errMsg: 'request:fail synthetic timeout' }));
          return { abort() {} };
        }
        facts.state = pathname.endsWith('/decline') ? 'DECLINED'
          : pathname.endsWith('/withdraw') ? 'WITHDRAWN' : 'ACTIVE';
        payload = resource();
      }
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  function mount() {
    return createParticipationScreen(
      transport, entry, view => views.push(view), () => { left++; }, async () => 'synthetic-decision-key',
    );
  }
  return { facts, mount, view: () => views.at(-1), requests, posts: () => requests.filter(r => r.method === 'POST'), left: () => left };
}

it('shows only the public notice and returns from a temporary departure with zero writes', async () => {
  const flow = scenario({ inviteToken: token });
  const first = flow.mount();
  await first.refresh();
  expect(flow.view()).toEqual({ kind: 'preview', notice });
  expect(flow.requests[0].header.Authorization).toBeUndefined();
  first.leave();
  await flow.mount().refresh();
  expect(flow.view()).toEqual({ kind: 'preview', notice });
  expect(flow.left()).toBe(1);
  expect(flow.posts()).toHaveLength(0);
});

it('requires a separate decline confirmation and sends one command as the verified child', async () => {
  const flow = scenario({ inviteToken: token, session });
  const screen = flow.mount();
  await screen.refresh();
  screen.choose('decline');
  expect(flow.view().kind).toBe('confirm');
  expect(flow.posts()).toHaveLength(0);
  await Promise.all([screen.confirm(), screen.confirm()]);
  expect(flow.posts()).toHaveLength(1);
  expect(flow.posts()[0]).toMatchObject({
    pathname: '/api/v1/participations/' + id + '/decline', header: { Authorization: 'Bearer ' + session.bearerToken },
  });
  expect(flow.view()).toEqual({ kind: 'state', state: 'DECLINED', actions: [] });
});

it('keeps an adult manager session in public preview and hides expired public facts', async () => {
  const flow = scenario({ inviteToken: token, participationId: id, session });
  const screen = flow.mount();
  flow.facts.own = false;
  await screen.refresh();
  screen.choose('accept');
  await screen.confirm();
  expect(flow.view()).toEqual({ kind: 'preview', notice });
  expect(flow.posts()).toHaveLength(0);
  flow.facts.state = 'EXPIRED';
  await screen.refresh();
  expect(flow.view()).toEqual({ kind: 'unavailable' });
});

it('rechecks a lost withdrawal and preserves the original key when explicitly retried', async () => {
  const flow = scenario({ participationId: id, session }, 'ACTIVE');
  const screen = flow.mount();
  await screen.refresh();
  expect(flow.view()).toEqual({ kind: 'state', state: 'ACTIVE', actions: ['withdraw'], canOpenPrivateReply: true });
  screen.choose('withdraw');
  flow.facts.loseNextWrite = true;
  await screen.confirm();
  expect(flow.view()).toEqual({ kind: 'unconfirmed' });
  await screen.refresh();
  screen.choose('withdraw');
  await screen.confirm();
  expect(flow.posts().map(request => JSON.parse(request.body))).toEqual([
    { idempotencyKey: 'synthetic-decision-key' }, { idempotencyKey: 'synthetic-decision-key' },
  ]);
  expect(flow.view()).toEqual({ kind: 'state', state: 'WITHDRAWN', actions: [] });
});

it('accepts using the same known invite after explicit confirmation and then reads ACTIVE by known ID', async () => {
  const flow = scenario({ inviteToken: token, session });
  const screen = flow.mount();
  await screen.refresh();
  expect(flow.view()).toEqual({ kind: 'state', state: 'PENDING', actions: ['accept', 'decline'], notice });
  screen.choose('accept');
  expect(flow.posts()).toHaveLength(0);
  await screen.confirm();
  expect(flow.posts()[0]).toMatchObject({
    pathname: '/api/v1/participation-invites/' + token + '/accept',
    header: { Authorization: 'Bearer ' + session.bearerToken },
  });
  await screen.refresh();
  expect(flow.view()).toEqual({ kind: 'state', state: 'ACTIVE', actions: ['withdraw'], canOpenPrivateReply: true });
  expect(flow.posts()).toHaveLength(1);
});
