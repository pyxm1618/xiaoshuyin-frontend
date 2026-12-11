import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { createParticipationScreen } from '../../apps/miniprogram/pages/participation/screen';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, date, person } from '../family-entry/fixtures.mjs';

const id = '00000000-0000-4000-8000-000000000024';
const caseId = '00000000-0000-4000-8000-000000000025';
const other = '00000000-0000-4000-8000-000000000026';
const receiptId = '00000000-0000-4000-8000-000000000027';
const bearerToken = 'synthetic-scope-child';
const privateText = '  我想先私下说几句。\n  ';
const participationPath = '/api/v1/participations/' + id;
const responsePath = participationPath + '/responses';

function scenario({ profile = 'MINOR_14_17', identity = person, participant = person, state = 'ACTIVE',
  replies = ['match'] } = {}) {
  const requests = [];
  let currentState = state;
  let keys = 0;
  let view;
  let left = false;
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      const body = options.data && JSON.parse(options.data);
      requests.push({ path, method: options.method, body, auth: options.header.Authorization });
      const result = path === '/api/v1/me' ? [200, {
        account: { id: account, status: 'ACTIVE', createdAt: date },
        person: { id: identity, createdAt: date, profile: { ageBand: profile, minorMode: profile !== 'ADULT', verifiedSource: 'SELF_STATEMENT' } },
      }] : path === participationPath ? [200, { id, caseId, personId: participant, state: currentState, createdAt: date }]
        : path === responsePath ? response(replies.shift(), body) : undefined;
      if (!result) throw new Error('Unexpected request path: ' + path);
      const [statusCode, payload] = result;
      queueMicrotask(() => {
        if (statusCode) options.success({ statusCode, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } });
        else options.fail({ errMsg: 'synthetic:fail response lost' });
      });
      return { abort() {} };
    },
  } });
  function response(mode, body) {
    if (mode === 'lost') return [0];
    if (mode === 'denied') return [403, { code: 'PARTICIPATION_PROCESSING_DISALLOWED', message: 'synthetic denial' }];
    if (mode === 'goal') return [201, {
      operation: 'CONFIRM_GOAL_RESPONSIBILITY', goalId: other, basisGoalVersion: 1, recordedAt: date,
      participationId: id, assertionId: receiptId,
    }];
    return [201, { id: receiptId, caseId, participationId: id,
      authorPersonId: mode === 'different-author' ? other : person, content: body.content, createdAt: date }];
  }
  const entry = { participationId: id, session: { accountId: account, personId: person, bearerToken } };
  const screen = createParticipationScreen(transport, entry,
    next => { view = next; }, () => { left = true; }, async () => 'synthetic-private-key-' + ++keys);
  return { screen, transport, entry, requests, writes: () => requests.filter(request => request.method === 'POST'), view: () => view,
    left: () => left, withdraw: () => { currentState = 'WITHDRAWN'; } };
}

async function open(flow) {
  await flow.screen.refresh();
  await flow.screen.openPrivateReply();
}

async function compose(flow) {
  await open(flow);
  flow.screen.startPrivateReply();
  flow.screen.editPrivateReply(privateText);
}

it('requires the purpose notice and an explicit private submit, using only the active child identity', async () => {
  const flow = scenario();
  await open(flow);
  expect(flow.view()).toEqual({ kind: 'private-reply', reply: { kind: 'notice' } });
  flow.screen.editPrivateReply(privateText);
  await flow.screen.submitPrivateReply();
  expect(flow.writes()).toEqual([]);

  flow.screen.startPrivateReply();
  flow.screen.editPrivateReply('  ');
  await flow.screen.submitPrivateReply();
  expect(flow.writes()).toEqual([]);
  flow.screen.editPrivateReply(privateText);
  expect(flow.view().reply).toEqual({ kind: 'writing', canSubmit: true });
  expect(JSON.stringify(flow.view())).not.toContain(privateText);
  await Promise.all([flow.screen.submitPrivateReply(), flow.screen.submitPrivateReply()]);
  expect(flow.writes()).toEqual([{ path: responsePath, method: 'POST',
    auth: 'Bearer ' + bearerToken, body: { content: privateText, idempotencyKey: 'synthetic-private-key-1' } }]);
  expect(flow.view()).toEqual({ kind: 'private-reply', reply: { kind: 'recorded' } });
});

it.each([
  [{ profile: 'UNDER_14' }, undefined], [{ profile: 'ADULT' }, undefined],
  [{ identity: other }, undefined], [{ participant: other }, undefined],
  [{ state: 'WITHDRAWN' }, undefined], [{ state: 'PENDING' }, undefined],
])('allows no composition or write without a current supported own scope (%j)', async (scope, reason) => {
  const flow = scenario(scope);
  await compose(flow);
  await flow.screen.submitPrivateReply();
  expect(flow.view().reply?.kind).toBe(reason);
  expect(flow.writes()).toEqual([]);
});

it('rechecks scope before writing and stops when participation ended after opening', async () => {
  const flow = scenario();
  await compose(flow);
  flow.withdraw();
  await flow.screen.submitPrivateReply();
  expect(flow.view().reply.kind).toBe('unavailable');
  expect(flow.writes()).toEqual([]);
});

it.each(['different-author', 'goal', 'lost'])('uses only a matching private receipt and retries uncertain results exactly (%s)', async outcome => {
  const flow = scenario({ replies: [outcome, 'match'] });
  await compose(flow);
  await flow.screen.submitPrivateReply();
  expect(flow.view().reply.kind).toBe('retry');
  expect(flow.writes()).toHaveLength(1);
  await flow.screen.submitPrivateReply();
  expect(flow.writes()).toHaveLength(2);
  expect(flow.writes()[1]).toEqual(flow.writes()[0]);
  expect(flow.view().reply.kind).toBe('recorded');
});

it('fails closed on the current server processing gate', async () => {
  const flow = scenario({ replies: ['denied'] });
  await compose(flow);
  await flow.screen.submitPrivateReply();
  expect(flow.view().reply.kind).toBe('unavailable');
  await flow.screen.submitPrivateReply();
  expect(flow.writes()).toHaveLength(1);
});

it('leaving discards unsent private text and makes no write', async () => {
  const flow = scenario();
  await compose(flow);
  flow.screen.leave();
  await flow.screen.submitPrivateReply();
  expect(flow.left()).toBe(true);
  expect(flow.view().kind).toBe('hidden');
  expect(flow.writes()).toEqual([]);
});

it('follows the actual participation WXML buttons from entry through disclosure, submit and return', async () => {
  const template = readFileSync(new URL('../../apps/miniprogram/pages/participation/index.wxml', import.meta.url), 'utf8');
  function button(label) {
    const tag = template.match(new RegExp('<button ([^>]+)>' + label + '</button>'))?.[1];
    if (!tag) throw new Error('Missing participation WXML button: ' + label);
    return { condition: tag.match(/wx:if="{{([^}]+)}}"/)?.[1], handler: tag.match(/bindtap="([^"]+)"/)?.[1] };
  }
  const entry = button('我的私下答复');
  expect(entry.condition).toBe('view.canOpenPrivateReply');
  expect(entry.handler).toBeTruthy();
  expect(template.indexOf('家长和其他参与者不会通过这个操作看到原话')).toBeLessThan(template.indexOf('<textarea'));
  expect(template).toContain('答复也不会加入共同方案');
  const input = template.match(/<textarea[^>]+bindinput="([^"]+)"/)?.[1];
  expect(input).toBeTruthy();
  let component;
  vi.stubGlobal('Component', definition => { component = definition; });
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }),
  });
  try {
    await import('../../apps/miniprogram/pages/participation/index');
    const flow = scenario();
    const native = { ...component.methods, data: structuredClone(component.data),
      setData(update, done) { Object.assign(this.data, update); done?.(); }, triggerEvent() {} };
    function tap(label) {
      const { handler } = button(label);
      expect(typeof native[handler]).toBe('function');
      native[handler]();
    }
    native.configure(flow.transport, flow.entry);
    await vi.waitFor(() => expect(native.data.view.canOpenPrivateReply).toBe(true));
    tap('我的私下答复');
    await vi.waitFor(() => expect(native.data.view.reply?.kind).toBe('notice'));
    tap('开始填写');
    native[input]({ detail: { value: privateText } });
    expect(flow.writes()).toEqual([]);
    tap('提交我的私下答复');
    await vi.waitFor(() => expect(native.data.view.reply?.kind).toBe('recorded'));
    expect(flow.writes()).toHaveLength(1);
    tap('返回参与页');
    await vi.waitFor(() => expect(native.data.view.canOpenPrivateReply).toBe(true));
    flow.withdraw();
    tap('我的私下答复');
    await vi.waitFor(() => expect(native.data.view.reply?.kind).toBe('unavailable'));
    tap('返回参与页');
    await vi.waitFor(() => expect(native.data.view.state).toBe('WITHDRAWN'));
    expect(native.data.view.canOpenPrivateReply).toBeUndefined();
    expect(flow.writes()).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
