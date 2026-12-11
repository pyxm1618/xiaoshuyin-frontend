import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, person, family, caseId, date, returnSummary } from '../family-entry/fixtures.mjs';

const referralId = 'f0000000-0000-4000-8000-000000000007';
const resourceId = 'f0000000-0000-4000-8000-000000000008';
const summaryPath = '/api/v1/cases/' + caseId + '/return-summary';
const listPath = '/api/v1/cases/' + caseId + '/referrals';
const entry = { caseId, version: 2 };
const overview = { id: caseId, status: 'OPEN', phase: 'REVIEW', primary: true, version: entry.version, createdAt: date, updatedAt: date };
const row = { id: referralId, status: 'PROPOSED', version: 3, recordedAt: date,
  resource: { resourceId, resourceVersion: 2, availability: 'CURRENT', displayName: '合成支持机构', contactPath: '合成联系说明' } };
const complete = items => ({ resultKind: 'COMPLETE', items });
const tap = dataset => ({ currentTarget: { dataset } });

async function mount(respond) {
  vi.resetModules();
  let registration;
  vi.stubGlobal('Component', definition => { registration = definition; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(8).buffer }) });
  await import('../../apps/miniprogram/pages/family-referrals/index');
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      calls.push({ path, method: options.method, headers: options.header, body: options.data });
      const [statusCode, data] = respond(path, calls) ?? [200, returnSummary(overview)];
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(data), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const panel = { ...registration.methods, data: structuredClone(registration.data),
    setData(update) { Object.assign(this.data, update); } };
  panel.configure(transport, { accountId: account, personId: person, familyId: family, bearerToken: 'synthetic' }, entry);
  return { panel, calls, hide: () => registration.pageLifetimes.hide.call(panel) };
}

afterEach(() => vi.unstubAllGlobals());

it.each([
  [{ resultKind: 'UNKNOWN' }, 'unknown'],
  [{ resultKind: 'UNAVAILABLE' }, 'unavailable'],
  [complete([]), 'empty'],
])('distinguishes %j from other list states', async (body, expected) => {
  const { panel } = await mount(path => path === listPath ? [200, body] : undefined);
  await panel.refresh();
  expect(panel.data.view.kind).toBe(expected);
});

it('submits only after explicit confirmation and verifies the matching case receipt by a fresh read', async () => {
  let item = row;
  const { panel, calls } = await mount(path => {
    if (path === listPath) return [200, complete([item])];
    if (path.endsWith('/accept')) {
      item = { ...item, status: 'ACCEPTED', version: 4 };
      return [200, { id: referralId, caseId, status: item.status, version: item.version, recordedAt: date }];
    }
  });
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  panel.chooseDecision(tap({ decision: 'accept' }));
  expect(calls.some(call => call.method === 'POST')).toBe(false);
  await panel.confirmDecision();
  expect(calls.filter(call => call.method === 'POST')).toEqual([expect.objectContaining({
    path: listPath + '/' + referralId + '/accept',
    headers: expect.objectContaining({ 'If-Match': '"referral-v3"', 'Idempotency-Key': '08'.repeat(16), Authorization: 'Bearer synthetic' }),
    body: '{}',
  })]);
  expect(panel.data.view.detail.status).toBe('已接受转介');
  expect(panel.data.notice).toBe('已记录你愿意尝试此转介。');
});

it('reloads an authoritative conflict and permits a deliberate refusal after a recorded contact attempt', async () => {
  let item = { ...row, status: 'CONTACTED' };
  const { panel, calls } = await mount(path => {
    if (path === listPath) return [200, complete([item])];
    if (path.endsWith('/decline')) {
      item = { ...item, status: 'CONNECTED', version: 4 };
      return [409, { code: 'REFERRAL_VERSION_CONFLICT', message: 'synthetic' }];
    }
  });
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  expect(panel.data.view.detail.canAccept).toBe(false);
  expect(panel.data.view.detail.canDecline).toBe(true);
  panel.chooseDecision(tap({ decision: 'decline' }));
  await panel.confirmDecision();
  expect(calls.filter(call => call.method === 'POST').map(call => call.path)).toEqual([listPath + '/' + referralId + '/decline']);
  expect(panel.data.view.detail.status).toBe('已记录服务衔接');
  expect(panel.data.notice).toContain('请核对');
});

it('uses only the exact referral support read while the case is on Safety Hold', async () => {
  const { panel, calls } = await mount(path => path === summaryPath
    ? [200, returnSummary({ ...overview, status: 'SAFETY_HOLD' })] : [200, complete([row])]);
  await panel.refresh();
  expect(calls.map(call => call.path)).toEqual([summaryPath, listPath]);
  expect(panel.data.view.kind).toBe('records');
});

it('clears resource details on hide and does not expose identifiers or act on indistinguishable rows', async () => {
  const duplicateLabel = { ...row, id: 'f0000000-0000-4000-8000-000000000009' };
  const { panel, calls, hide } = await mount(path => path === listPath ? [200, complete([row, duplicateLabel])] : undefined);
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  panel.chooseDecision(tap({ decision: 'decline' }));
  await panel.confirmDecision();
  expect(calls.some(call => call.method === 'POST')).toBe(false);
  expect(JSON.stringify(panel.data)).not.toContain(referralId);
  hide();
  expect(panel.data.view.kind).toBe('hidden');
});

it('stops a stale selection before writing and displays the newly checked record', async () => {
  let reads = 0;
  const { panel, calls } = await mount(path => path === listPath
    ? [200, complete([{ ...row, version: 3 + reads++ }])] : undefined);
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  panel.chooseDecision(tap({ decision: 'accept' }));
  await panel.confirmDecision();
  expect(calls.some(call => call.method === 'POST')).toBe(false);
  expect(panel.data.notice).toContain('请核对');
});

it('uses the same idempotency key after an uncertain response with an unchanged readback', async () => {
  const { panel, calls } = await mount(path => {
    if (path === listPath) return [200, complete([row])];
    if (path.endsWith('/accept')) return [503, { code: 'SYNTHETIC_UNAVAILABLE', message: 'synthetic' }];
  });
  let issued = 0;
  globalThis.wx.getRandomValues = ({ success }) => success({ randomValues: new Uint8Array(16).fill(++issued).buffer });
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  panel.chooseDecision(tap({ decision: 'accept' }));
  await panel.confirmDecision();
  expect(panel.data.notice).toContain('暂时无法核实');
  panel.chooseDecision(tap({ decision: 'accept' }));
  await panel.confirmDecision();
  expect(issued).toBe(1);
  expect(calls.filter(call => call.method === 'POST').map(call => call.headers['Idempotency-Key']))
    .toEqual(['01'.repeat(16), '01'.repeat(16)]);
});

it('discards a receipt for another case even if the refetched status happens to match', async () => {
  let item = row;
  const { panel } = await mount(path => {
    if (path === listPath) return [200, complete([item])];
    if (path.endsWith('/accept')) {
      item = { ...item, status: 'ACCEPTED', version: 4 };
      return [200, { id: referralId, caseId: resourceId, status: item.status, version: item.version, recordedAt: date }];
    }
  });
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  panel.chooseDecision(tap({ decision: 'accept' }));
  await panel.confirmDecision();
  expect(panel.data.view.detail.status).toBe('已接受转介');
  expect(panel.data.notice).toContain('暂时无法核实');
});

it('offers an explicit refusal for a distinguishable unavailable resource and reads the same referral back', async () => {
  const { resourceId, resourceVersion } = row.resource;
  let item = { ...row, resource: { resourceId, resourceVersion, availability: 'UNAVAILABLE' } };
  const { panel, calls } = await mount(path => {
    if (path === listPath) return [200, complete([item])];
    if (path.endsWith('/decline')) {
      item = { ...item, status: 'DECLINED', version: 4 };
      return [200, { id: referralId, caseId, status: item.status, version: item.version, recordedAt: date }];
    }
  });
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  expect(panel.data.view.detail).toMatchObject({ name: '资源当前不可用', contact: '', canAccept: false, canDecline: true });
  panel.chooseDecision(tap({ decision: 'accept' }));
  await panel.confirmDecision();
  panel.chooseDecision(tap({ decision: 'decline' }));
  expect(panel.data.confirmation).toContain('资源当前不可用');
  expect(calls.filter(call => call.method === 'POST')).toEqual([]);
  await panel.confirmDecision();
  expect(calls.filter(call => call.method === 'POST')).toEqual([expect.objectContaining({
    path: listPath + '/' + referralId + '/decline',
    headers: expect.objectContaining({ 'If-Match': '"referral-v3"', 'Idempotency-Key': '08'.repeat(16) }),
  })]);
  expect(panel.data.view.detail).toMatchObject({ status: '已拒绝转介', canAccept: false, canDecline: false, contact: '' });
  expect(panel.data.notice).toBe('已记录你拒绝此转介。');
});

it.each(['UNKNOWN', 'INDISTINGUISHABLE'])('keeps an unavailable or unidentifiable referral read-only (%s)', async state => {
  const { resourceId, resourceVersion } = row.resource;
  const resource = { resourceId, resourceVersion, availability: state === 'UNKNOWN' ? 'UNKNOWN' : 'UNAVAILABLE' };
  const item = { ...row, resource };
  const items = state === 'UNKNOWN' ? [item] : [item, {
    ...item, id: 'f0000000-0000-4000-8000-000000000009', recordedAt: '2026-12-10T00:00:00.001Z',
  }];
  const { panel, calls } = await mount(path => path === listPath ? [200, complete(items)] : undefined);
  await panel.refresh();
  panel.selectReferral(tap({ index: 0 }));
  expect(panel.data.view.detail).toMatchObject({ canAccept: false, canDecline: false, contact: '' });
  panel.chooseDecision(tap({ decision: 'decline' }));
  await panel.confirmDecision();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});
