import { expect, it } from 'vitest';
import { readCaseHistory } from '../../apps/miniprogram/pages/case-history/reader';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const context = { accountId: uuid(1), personId: uuid(2), familyId: uuid(3), bearerToken: 'synthetic-history-session' };
const date = '2026-12-10T18:40:50Z';
const oldDate = '2026-12-01T07:08:09Z';
const caseBase = { status: 'OPEN', phase: 'REVIEW', primary: false, version: 7, createdAt: oldDate, updatedAt: date };
const closed = { ...caseBase, id: uuid(4), status: 'CLOSED', phase: 'CLOSED' };
const newer = { ...closed, id: uuid(5), status: 'WAITING', phase: 'GOALS' };
const secondClosed = { ...closed, id: uuid(6), primary: true };
const other = { ...newer, id: uuid(7), status: 'SAFETY_HOLD', phase: 'EXECUTION' };
const primary = { ...caseBase, id: uuid(8), primary: true };
const listPath = '/api/v1/cases';
const mePath = '/api/v1/me';
const familyPath = '/api/v1/families/current';
const detailPath = listPath + '/' + closed.id;
const me = { account: { id: context.accountId, status: 'ACTIVE', createdAt: date },
  person: { id: context.personId, createdAt: date,
    profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } };
const family = { id: context.familyId, createdAt: date, isManager: false };
const baseline = {
  [mePath]: [200, me],
  [familyPath]: [200, family],
  [listPath]: [200, { items: [newer, secondClosed, primary, other, closed] }],
  [detailPath]: [200, closed],
};
const unavailable = { kind: 'unavailable' };

function fixture(responses = {}, onReceive) {
  const owner = createRequestOwner();
  const binding = { ...context };
  const requests = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      requests.push([path, options.method, options.header.Authorization]);
      const response = { ...baseline, ...responses }[path];
      if (!response) throw new Error('Unexpected request path: ' + path);
      const [statusCode, body] = response;
      const receive = () => options.success({ statusCode, data: JSON.stringify(body),
        header: { 'content-type': 'application/json' } });
      queueMicrotask(() => {
        if (onReceive) onReceive(path, receive, owner, binding);
        else receive();
      });
      return { abort() {} };
    },
  } });
  return { owner, binding, requests, read: id => readCaseHistory(transport, binding, owner.signal, id) };
}

function onlyGets(requests, paths) {
  expect(requests).toEqual(paths.map(path => [path, 'GET', 'Bearer ' + context.bearerToken]));
}

it('preserves the authorised order within closed and other records, and preserves the original status, phase, version, primary flag and timestamps', async () => {
  const flow = fixture();
  expect(await flow.read()).toEqual({
    kind: 'history',
    closed: [secondClosed, closed].map(record => ({ ...record, statusLabel: '已结束', phaseLabel: '结束',
      createdDate: '2026-12-01', createdTime: '07:08:09', updatedDate: '2026-12-10' })),
    other: [
      { ...newer, statusLabel: '等待中', phaseLabel: '确定目标', createdDate: '2026-12-01', createdTime: '07:08:09', updatedDate: '2026-12-10' },
      { ...other, statusLabel: '已暂停', phaseLabel: '尝试方案', createdDate: '2026-12-01', createdTime: '07:08:09', updatedDate: '2026-12-10' },
    ],
  });
  onlyGets(flow.requests, [mePath, familyPath, listPath]);
});

it('returns a verified empty collection and stops on wrong account, Person, family or denied list', async () => {
  const empty = fixture({ [listPath]: [200, { items: [] }] });
  expect(await empty.read()).toEqual({ kind: 'history', closed: [], other: [] });
  onlyGets(empty.requests, [mePath, familyPath, listPath]);

  for (const [path, response, requests] of [
    [mePath, [200, { ...me, account: { ...me.account, id: uuid(99) } }], [mePath]],
    [mePath, [200, { ...me, person: { ...me.person, id: uuid(99) } }], [mePath]],
    [mePath, [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }], [mePath]],
    [familyPath, [200, { ...family, id: uuid(99) }], [mePath, familyPath]],
    [listPath, [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }], [mePath, familyPath, listPath]],
    [listPath, [200, { items: null }], [mePath, familyPath, listPath]],
  ]) {
    const denied = fixture({ [path]: response });
    expect(await denied.read()).toEqual(unavailable);
    onlyGets(denied.requests, requests);
  }
});

it('opens exactly the selected closed record from a freshly authorised list using the fourth GET', async () => {
  const flow = fixture();
  expect(await flow.read(closed.id)).toEqual({ kind: 'detail', canSwitch: false, record: { ...closed, statusLabel: '已结束',
    phaseLabel: '结束', createdDate: '2026-12-01', createdTime: '07:08:09', updatedDate: '2026-12-10' } });
  onlyGets(flow.requests, [mePath, familyPath, listPath, detailPath]);
});

it('never reads detail for absent, duplicate or now-primary choices', async () => {
  for (const items of [[], [closed, { ...closed, primary: true }],
    [{ ...closed, status: 'OPEN', phase: 'REVIEW', primary: true }]]) {
    const flow = fixture({ [listPath]: [200, { items }] });
    expect(await flow.read(closed.id)).toEqual(unavailable);
    onlyGets(flow.requests, [mePath, familyPath, listPath]);
  }
});

it('withholds a denied detail or one with a changed ID, version, state, phase, primary flag or creation time', async () => {
  for (const reply of [[404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }],
    ...[{ id: other.id }, { version: 8 }, { status: 'OPEN' }, { phase: 'REVIEW' }, { primary: true },
      { createdAt: date }].map(change => [200, { ...closed, ...change }])]) {
    const flow = fixture({ [detailPath]: reply });
    expect(await flow.read(closed.id)).toEqual(unavailable);
    onlyGets(flow.requests, [mePath, familyPath, listPath, detailPath]);
  }
});

it('discards a late list or detail when the request is cancelled or its known family or session changes', async () => {
  for (const target of [listPath, detailPath]) {
    for (const invalidate of [(owner) => owner.cancel(), (_, binding) => { binding.familyId = uuid(99); },
      (_, binding) => { binding.bearerToken = 'synthetic-replacement'; }]) {
      const flow = fixture({}, (path, receive, owner, binding) => {
        if (path === target) invalidate(owner, binding);
        receive();
      });
      expect(await flow.read(closed.id)).toEqual(unavailable);
      onlyGets(flow.requests, target === detailPath ? [mePath, familyPath, listPath, detailPath] : [mePath, familyPath, listPath]);
    }
  }
});

it('prevents adoption when a list or detail has returned and its owner or known subject then changes', async () => {
  for (const target of [listPath, detailPath]) {
    for (const invalidate of [(owner) => owner.cancel(), (_, binding) => { binding.personId = uuid(99); }]) {
      const flow = fixture({}, (path, receive, owner, binding) => {
        receive();
        if (path === target) invalidate(owner, binding);
      });
      expect(await flow.read(target === detailPath ? closed.id : undefined)).toEqual(unavailable);
      onlyGets(flow.requests, target === detailPath ? [mePath, familyPath, listPath, detailPath] : [mePath, familyPath, listPath]);
    }
  }
});
