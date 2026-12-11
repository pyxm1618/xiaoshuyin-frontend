import { expect, it, vi } from 'vitest';
import { account, person, family, date, scenario, service, testReadContext } from '../family-entry/fixtures.mjs';
import { readOwnData, readPurposeAvailability } from '../../apps/miniprogram/pages/parent-data-rights/reader';

const id = 'f0000000-0000-4000-8000-000000000034';
const value = {
  id, attribute: 'DISPLAY_NAME', value: '合成称呼', source: 'SELF_STATEMENT',
  providedByPersonId: person, recordedAt: date, status: 'RECORDED',
};
const me = {
  account: { id: account, createdAt: date, status: 'ACTIVE' },
  person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' }, values: [value] },
};
const scope = { id: family, createdAt: date, isManager: true, displayName: '合成家庭' };
const signed = overrides => scenario({
  '/api/v1/me': [200, me],
  '/api/v1/families/current': [200, scope],
  ...overrides,
});

it('shows current self-declared data and the matching limited household without IDs', async () => {
  const { transport } = signed();
  const view = await readOwnData(transport, testReadContext);
  expect(view).toMatchObject({
    kind: 'ready', ageSource: '本人陈述',
    names: [{ text: '合成称呼', source: '本人陈述' }],
    family: { name: '合成家庭', role: '家庭管理者' },
  });
  expect(JSON.stringify(view)).not.toMatch(/f0000000/);
});

it('keeps provenance and avoids selecting the latest record when the current value is ambiguous', async () => {
  const withValues = values => signed({ '/api/v1/me': [200, { ...me, person: { ...me.person, values } }] });
  const relay = { ...value, source: 'GUARDIAN_RELAY' };
  expect(await readOwnData(withValues([relay, { ...value, status: 'SUPERSEDED' }]).transport, testReadContext))
    .toMatchObject({ names: [{ text: '合成称呼', source: '监护人转述' }] });
  expect(await readOwnData(withValues([relay, value]).transport, testReadContext)).toMatchObject({ names: [{ source: '监护人转述' }, { source: '本人陈述' }] });
});

it('rejects mismatched identity, and hides a mismatched family without hiding the adult’s own data', async () => {
  const wrong = await readOwnData(signed().transport, { ...testReadContext, personId: id });
  expect(wrong).toEqual({ kind: 'unavailable' });
  expect(await readOwnData(signed().transport, { ...testReadContext, familyId: id }))
    .toMatchObject({ kind: 'ready', family: null, names: [{ text: '合成称呼' }] });
});

it('reads actual entry availability and content version and preserves an unavailable read', async () => {
  expect(await readPurposeAvailability(signed().transport, testReadContext))
    .toEqual({ kind: 'entry-unavailable', version: service.contentVersion, scope: service.serviceScope });
  const { transport } = signed({ '/api/v1/service-entry': [500, { code: 'INTERNAL_ERROR', message: 'fixture' }] });
  expect(await readPurposeAvailability(transport, testReadContext)).toEqual({ kind: 'unavailable' });
});

it('navigates to the authenticated profile, guardian consent and actual case history without writing', async () => {
  let definition;
  vi.stubGlobal('Component', candidate => { definition = candidate; });
  try {
    await import('../../apps/miniprogram/pages/parent-data-rights/index');
    const page = {
      ...definition.methods,
      data: { ...definition.data },
      setData(patch) { Object.assign(this.data, patch); },
      triggerEvent: vi.fn(),
    };
    const { transport, calls } = signed();
    page.configure(transport, testReadContext);
    page.openRights();
    expect(page.data.section).toBe('rights');
    await page.openProfile();
    expect(page.data.profile.names[0].text).toBe('合成称呼');
    page.openHistory();
    expect(page.triggerEvent).toHaveBeenCalledWith('openunit', { unit: 'history' });
    await page.openPurposes();
    page.openConsent();
    expect(page.triggerEvent).toHaveBeenLastCalledWith('openunit', { unit: 'consent' });
    definition.pageLifetimes.hide.call(page);
    expect(page.data.profile).toBeNull();
    expect(calls.every(call => call[1] === 'GET')).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('corrects only the manager’s own stated name and verifies the exact successor by self read', async () => {
  const { prepareNameCorrection, correctOwnName } = await import('../../apps/miniprogram/pages/parent-data-rights/reader');
  const { transport } = signed();
  const basis = await prepareNameCorrection(transport, testReadContext);
  const next = {
    ...value, id: 'f0000000-0000-4000-8000-000000000035', value: '已更正合成称呼', supersedesId: id,
  };
  const history = [{ ...value, status: 'SUPERSEDED' }, next];
  const fromServer = signed({ '/api/v1/me': [200, { ...me, person: { ...me.person, values: history } }] });
  const patch = vi.fn();
  const commandTransport = { async request(path, method, options) {
    if (method === 'patch') {
      patch(path, options.pathParams, options.header, options.body);
      return { kind: 'data', status: 200, data: { personId: person, familyId: family, profile: me.person.profile, values: [next] } };
    }
    return (patch.mock.calls.length ? fromServer.transport : transport).request(path, method, options);
  } };
  const commandKey = 'a'.repeat(32);
  expect(await correctOwnName(commandTransport, testReadContext, basis, next.value, commandKey))
    .toMatchObject({ outcome: 'confirmed', view: { names: [{ text: next.value, source: '本人陈述' }] } });
  expect(patch).toHaveBeenCalledExactlyOnceWith('/api/v1/families/{id}/members/{personId}', { id: family, personId: person },
    { 'Idempotency-Key': commandKey }, { values: [{ attribute: 'DISPLAY_NAME', value: next.value, source: 'SELF_STATEMENT' }] });
});

it('blocks stale and non-manager corrections and leaves an unmatched readback unconfirmed', async () => {
  const { prepareNameCorrection, correctOwnName } = await import('../../apps/miniprogram/pages/parent-data-rights/reader');
  const key = 'a'.repeat(32);
  const basis = await prepareNameCorrection(signed().transport, testReadContext);
  const nonManager = signed({ '/api/v1/families/current': [200, { ...scope, isManager: false }] });
  expect(await prepareNameCorrection(nonManager.transport, testReadContext)).toBeUndefined();
  expect(await correctOwnName(nonManager.transport, testReadContext, basis, '合成修正', key))
    .toMatchObject({ outcome: 'changed' });
  expect(nonManager.calls.every(call => call[1] === 'GET')).toBe(true);
  const stale = signed({ '/api/v1/me': [200, { ...me, person: { ...me.person, values: [{ ...value, value: '另一条合成称呼' }] } }] });
  expect(await correctOwnName(stale.transport, testReadContext, basis, '合成修正', key))
    .toMatchObject({ outcome: 'changed' });
  expect(stale.calls.every(call => call[1] === 'GET')).toBe(true);
  const { transport } = signed();
  const lost = { request: (path, method, options) => method === 'patch' ? Promise.resolve({ kind: 'timeout' }) : transport.request(path, method, options) };
  expect(await correctOwnName(lost, testReadContext, basis, '合成修正', key)).toMatchObject({ outcome: 'unknown' });
});

it('cancels a name correction in the native panel and submits only after explicit confirmation', async () => {
  let definition;
  vi.resetModules();
  vi.stubGlobal('Component', candidate => { definition = candidate; });
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(13).buffer }),
  });
  try {
    await import('../../apps/miniprogram/pages/parent-data-rights/index');
    const page = {
      ...definition.methods,
      data: { ...definition.data },
      setData(patch) { Object.assign(this.data, patch); },
    };
    const { transport } = signed();
    const patchName = vi.fn(() => Promise.resolve({ kind: 'network' }));
    const controlled = { request(path, method, options) {
      return method === 'patch' ? patchName() : transport.request(path, method, options);
    } };
    page.configure(controlled, testReadContext);
    await page.openProfile();
    page.editName();
    page.updateDraft({ detail: { value: '新合成称呼' } });
    page.reviewName();
    page.cancelName();
    await page.confirmName();
    expect(patchName).not.toHaveBeenCalled();

    page.editName();
    page.updateDraft({ detail: { value: '新合成称呼' } });
    page.reviewName();
    await Promise.all([page.confirmName(), page.confirmName()]);
    expect(patchName).toHaveBeenCalledTimes(1);
    expect(page.data.feedback).toBe('暂时无法确认更正结果，请刷新查看本人资料。');
    await page.openProfile();
    expect(page.data.profile.canCorrectName).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
