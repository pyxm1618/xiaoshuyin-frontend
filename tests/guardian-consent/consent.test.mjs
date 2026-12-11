import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { date, family, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { noticeHash } from '../../apps/miniprogram/pages/guardian-consent/notice-hash';
import { readConsent, reconsentDisplayedTarget, revokeDisplayedConsent } from '../../apps/miniprogram/pages/guardian-consent/consent';

const id = 'f0000000-0000-4000-8000-000000000017';
const child = 'f0000000-0000-4000-8000-000000000018';
const secondId = 'f0000000-0000-4000-8000-000000000020';
const secondChild = 'f0000000-0000-4000-8000-000000000021';
const successor = 'f0000000-0000-4000-8000-000000000019';
const purpose = 'UNDER_14_GUARDIAN_CONSENT';
const body = '合成告知正文 🌱';
const acceptanceText = '合成接受声明';
const revocationText = '合成撤回声明';
const hash = text => createHash('sha256').update(text).digest('hex');
const notice = {
  purpose, title: '合成告知', version: 'v1', effectiveAt: date,
  body, hash: hash(body), acceptanceText, acceptanceHash: hash(acceptanceText),
  revocationText, revocationHash: hash(revocationText),
};
const grant = {
  id, purpose, decision: 'GRANTED', version: 1, guardianPersonId: person,
  boundPersonId: child, noticeVersion: 'v1', noticeHash: notice.hash, decidedAt: date, policyVersion: 'v1',
};
const revoked = { ...grant, id: successor, decision: 'REVOKED', version: 2, supersedesId: id };
const context = testReadContext;
const key = 'a'.repeat(32);
const targetPath = '/api/v1/consents/' + id + '/revoke';

function management(record, status = 'CURRENT_VALID') {
  return {
    items: [record],
    consentAdministrationRecovery: {
      scope: 'GUARDIAN_CONSENT_ADMINISTRATION', completeness: 'NOT_A_FAMILY_ROSTER',
      subjects: [{ personId: child, consentId: record.id, consentVersion: record.version, status }],
    },
  };
}

function managementWithTwoChildren() {
  const first = management(grant);
  const second = management({
    ...grant, id: secondId, boundPersonId: secondChild, decidedAt: '2026-12-10T00:00:01Z',
  });
  second.consentAdministrationRecovery.subjects[0].personId = secondChild;
  return {
    items: [...first.items, ...second.items],
    consentAdministrationRecovery: {
      ...first.consentAdministrationRecovery,
      subjects: [...first.consentAdministrationRecovery.subjects, ...second.consentAdministrationRecovery.subjects],
    },
  };
}

function replay({ record = grant, catalog = [notice], status, finish = true, afterRead = true, identity, current, memberCount = 2 } = {}) {
  const commands = [];
  const familyReply = { id: family, isManager: true, createdAt: date, memberCount };
  const fixtures = scenario({
    ...(identity ? { '/api/v1/me': identity } : {}),
    '/api/v1/families/current': [200, familyReply],
    '/api/v1/compliance/notices': [200, { notices: catalog }],
    '/api/v1/consents': [200, current ?? management(record, status)],
    [targetPath]: [finish ? 200 : 409, finish ? revoked : { code: 'GUARDIAN_CONSENT_STALE', message: 'fixture conflict' }],
  });
  const refreshed = scenario({ '/api/v1/consents': [200, management(revoked, 'REVOKED')] });
  let submitted = false;
  return {
    calls: fixtures.calls, commands,
    transport: {
      request(path, method, options) {
        if (submitted && afterRead && path === '/api/v1/consents') return refreshed.transport.request(path, method, options);
        if (method === 'post') {
          submitted = true;
          commands.push([path, options.pathParams, options.header, options.body]);
        }
        return fixtures.transport.request(path, method, options);
      },
    },
  };
}

describe('guardian consent panel', () => {
  it('reads verified official text separately from eligibility for the exact record', async () => {
    const { transport } = replay();
    const snapshot = await readConsent(transport, context);
    expect(snapshot.view.notice).toMatchObject({ body, acceptanceText });
    expect(snapshot.view.records).toEqual([{ status: 'CURRENT_VALID', version: 1, decidedAt: date, noticeVersion: 'v1', canRevoke: true }]);
    expect(JSON.stringify(snapshot.view)).not.toContain(child);
    expect(JSON.stringify(snapshot.view)).not.toContain(id);
    expect((await readConsent(transport, { ...testReadContext, readOnly: true })).view.records[0].canRevoke).toBe(false);
  });

  it.each([
    { catalog: [{ ...notice, body: '不同正文' }] },
    { catalog: [{ ...notice, revocationHash: '1'.repeat(64) }] },
    { catalog: [notice, notice] },
    { record: { ...grant, guardianPersonId: child } },
    { record: { ...grant, boundPersonId: null } },
    { record: { ...grant, noticeHash: '1'.repeat(64) } },
    { status: 'UNAVAILABLE' },
    { memberCount: 3 },
  ])('does not expose a write target for an unverified notice or record %#', async options => {
    const { transport } = replay(options);
    const snapshot = await readConsent(transport, context);
    expect(snapshot.targets.every(target => target === undefined)).toBe(true);
  });

  it('posts only after fresh exact match and uses server refresh to establish the successor', async () => {
    const { transport, commands } = replay();
    const snapshot = await readConsent(transport, context);
    expect(await revokeDisplayedConsent(transport, context, snapshot.targets[0], key))
      .toMatchObject({ outcome: 'revoked', snapshot: { view: { records: [{ status: 'REVOKED', canRevoke: false }] } } });
    expect(commands).toEqual([['/api/v1/consents/{id}/revoke', { id }, { 'Idempotency-Key': key }, {}]]);
  });

  it('keeps two current children with the same version and different times read-only', async () => {
    const { transport, commands } = replay({ current: managementWithTwoChildren() });
    const snapshot = await readConsent(transport, context);
    expect(snapshot.view.records).toEqual([
      { status: 'CURRENT_VALID', version: 1, decidedAt: date, noticeVersion: 'v1', canRevoke: false },
      { status: 'CURRENT_VALID', version: 1, decidedAt: '2026-12-10T00:00:01Z', noticeVersion: 'v1', canRevoke: false },
    ]);
    expect(snapshot.targets).toEqual([undefined, undefined]);
    expect(JSON.stringify(snapshot.view)).not.toContain(secondChild);
    expect(commands).toEqual([]);
  });

  it('withdraws a single-record confirmation when pre-submit refresh finds a second child', async () => {
    const initial = await readConsent(replay().transport, context);
    expect(initial.targets[0]).toBeDefined();
    const { transport, commands } = replay({ current: managementWithTwoChildren() });
    const result = await revokeDisplayedConsent(transport, context, initial.targets[0], key);
    expect(result.outcome).toBe('changed');
    expect(result.snapshot.view.records.map(record => record.canRevoke)).toEqual([false, false]);
    expect(commands).toEqual([]);
  });

  it('blocks a stale confirmation without posting and keeps an unconfirmed post outcome unknown', async () => {
    const initial = await readConsent(replay().transport, context);
    const stale = replay({ record: revoked, status: 'REVOKED' });
    expect(await revokeDisplayedConsent(stale.transport, context, initial.targets[0], key))
      .toMatchObject({ outcome: 'revoked' });
    expect(stale.commands).toEqual([]);
    const unconfirmed = replay({ afterRead: false });
    expect(await revokeDisplayedConsent(unconfirmed.transport, context, initial.targets[0], key))
      .toMatchObject({ outcome: 'unknown' });
  });
});

it.each(['', 'a'.repeat(55), 'a'.repeat(56), '告知 🌱\n'.repeat(100)])(
  'matches SHA-256 over UTF-8 for padding and multi-block inputs %#',
  text => expect(noticeHash(text)).toBe(hash(text)),
);

it('does not access consent features for an expired or unverified session', async () => {
  const { transport, calls } = replay({ identity: [401, { code: 'UNAUTHENTICATED', message: 'fixture' }] });
  expect((await readConsent(transport, context)).view).toEqual({ notice: null, records: null });
  expect(calls).toHaveLength(1);
});

afterEach(() => vi.unstubAllGlobals());

it('writes from the native confirmation only, then shows the refreshed state', async () => {
  let definition;
  vi.stubGlobal('Component', candidate => { definition = candidate; });
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(170).buffer }),
  });
  await import('../../apps/miniprogram/pages/guardian-consent/index');
  const page = {
    ...definition.methods,
    data: { ...definition.data },
    setData(update) { Object.assign(this.data, update); },
  };
  const { transport, commands } = replay();
  page.configure(transport, context);
  await page.openConsent();
  const rowTap = { currentTarget: { dataset: { index: 0 } } };
  page.reviewRevocation(rowTap);
  expect(page.data.confirmation.revocationText).toBe(revocationText);
  page.cancelRevocation();
  await page.confirmRevocation();
  expect(commands).toHaveLength(0);

  page.reviewRevocation(rowTap);
  await Promise.all([page.confirmRevocation(), page.confirmRevocation()]);
  expect(commands).toHaveLength(1);
  expect(page.data.feedback).toContain('已撤回');
  expect(page.data.view.records[0]).toMatchObject({ status: 'REVOKED', canRevoke: false });
  definition.pageLifetimes.hide.call(page);
  expect(page.data.view).toBeNull();
});


it('retries the same intent with its original key after uncertainty and never reissues after exact readback', async () => {
  let registration;
  let generatedKeys = 0;
  vi.resetModules();
  vi.stubGlobal('Component', candidate => { registration = candidate; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) =>
    success({ randomValues: new Uint8Array(16).fill(++generatedKeys).buffer }) });
  await import('../../apps/miniprogram/pages/guardian-consent/index');
  const page = { ...registration.methods, data: structuredClone(registration.data),
    setData(update) { this.data = { ...this.data, ...update }; } };
  const unreachable = replay({ afterRead: false });
  const recovered = replay();
  let service = unreachable;
  const transport = { request(...args) { return service.transport.request(...args); } };
  page.configure(transport, context);
  await page.openConsent();
  const rowTap = { currentTarget: { dataset: { index: 0 } } };
  page.reviewRevocation(rowTap);
  await page.confirmRevocation();
  expect(page.data.feedback).toContain('暂时无法确认');
  expect(unreachable.commands).toHaveLength(1);
  registration.pageLifetimes.hide.call(page);
  service = recovered;
  page.configure(transport, context);
  await page.openConsent();
  page.reviewRevocation(rowTap);
  expect(page.data.confirmation.retry).toBe(true);
  await page.confirmRevocation();
  expect(recovered.commands).toEqual(unreachable.commands);
  expect(generatedKeys).toBe(1);
  expect(page.data.view.records[0]).toMatchObject({ status: 'REVOKED', canRevoke: false });
  page.reviewRevocation(rowTap);
  await page.confirmRevocation();
  expect(recovered.commands).toHaveLength(1);
});

const requestId = 'f0000000-0000-4000-8000-000000000031';
const reconsentedId = 'f0000000-0000-4000-8000-000000000032';

it('reauthorizes only the displayed revoked subject and recovers an unknown grant with the original keys', async () => {
  vi.resetModules();
  let registration;
  let generatedKeys = 0;
  vi.stubGlobal('Component', definition => { registration = definition; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) =>
    success({ randomValues: new Uint8Array(16).fill(++generatedKeys).buffer }) });
  await import('../../apps/miniprogram/pages/guardian-consent/index');
  const page = { ...registration.methods, data: structuredClone(registration.data),
    setData(update) { Object.assign(this.data, update); } };
  const currentRevoked = { ...revoked, boundAt: date };
  const currentGranted = { ...currentRevoked, id: reconsentedId, decision: 'GRANTED',
    version: 3, onboardingRequestId: requestId, supersedesId: successor };
  const replies = {
    '/api/v1/families/current': [200, { id: family, isManager: true, createdAt: date, memberCount: 2 }],
    '/api/v1/compliance/notices': [200, { notices: [notice] }],
    '/api/v1/consents': [200, management(currentRevoked, 'REVOKED')],
  };
  const writes = [];
  const transport = { async request(path, method, options) {
    if (method !== 'post') return scenario(replies).transport.request(path, method, options);
    writes.push([path, options.body, options.header['Idempotency-Key']]);
    if (path.endsWith('/requests')) return { kind: 'data', status: 201, data: {
      requestId, status: 'PENDING', declaredAgeBand: 'UNDER_14', noticeVersion: notice.version,
      noticeHash: notice.hash, expiresAt: '2099-01-01T00:00:00Z',
    } };
    expect(path).toBe('/api/v1/compliance/guardian-consents');
    if (writes.length === 2) return { kind: 'network' };
    replies['/api/v1/consents'] = [200, management(currentGranted)];
    return { kind: 'data', status: 201, data: currentGranted };
  } };
  page.configure(transport, context);
  await page.openConsent();
  expect(page.data.view.records[0]).toMatchObject({ status: 'REVOKED', canReconsent: true });
  const tap = { currentTarget: { dataset: { index: 0 } } };
  page.reviewReconsent(tap);
  await page.confirmReconsent();
  expect(writes).toEqual([]);
  page.acceptReconsent({ detail: { value: ['accepted'] } });
  page.cancelReconsent();
  await page.confirmReconsent();
  expect(writes).toEqual([]);

  page.reviewReconsent(tap);
  page.acceptReconsent({ detail: { value: ['accepted'] } });
  await page.confirmReconsent();
  expect(writes).toEqual([
    ['/api/v1/compliance/guardian-consents/requests',
      { existingSubjectPersonId: child, declaredAgeBand: 'UNDER_14', noticeVersion: 'v1', channel: 'MINIPROGRAM' }, '01'.repeat(16)],
    ['/api/v1/compliance/guardian-consents',
      { onboardingRequestId: requestId, noticeVersion: 'v1', accepted: true }, '02'.repeat(16)],
  ]);
  expect(page.data.feedback).toContain('暂时无法确认');
  page.reviewReconsent(tap);
  expect(page.data.reconsent).toEqual({ accepted: false, retry: true });
  page.acceptReconsent({ detail: { value: ['accepted'] } });
  await page.confirmReconsent();
  expect(writes).toHaveLength(3);
  expect(writes[2]).toEqual(writes[1]);
  expect(generatedKeys).toBe(2);
  expect(page.data.view.records[0]).toMatchObject({ status: 'CURRENT_VALID', version: 3 });
  expect(page.data.feedback).toContain('重新生效');
});

it('keeps a revoked subject read-only when the ordinary guardian cannot distinguish the child', async () => {
  const { transport } = replay({ record: { ...revoked, boundAt: date }, status: 'REVOKED', memberCount: 3 });
  const snapshot = await readConsent(transport, context);
  expect(snapshot.view.records[0].status).toBe('REVOKED');
  expect(snapshot.reconsentTargets).toEqual([undefined]);
});


it('requires the same permitted notice and revoked record before sending a new application', async () => {
  const currentRevoked = { ...revoked, boundAt: date };
  const first = replay({ record: currentRevoked, status: 'REVOKED' });
  const snapshot = await readConsent(first.transport, context);
  const intent = { target: snapshot.reconsentTargets[0], requestKey: key, grantKey: 'b'.repeat(32) };
  expect(intent.target.personId).toBe(child);
  const changed = replay({ record: currentRevoked, status: 'REVOKED',
    catalog: [{ ...notice, acceptanceText: '不同接受声明', acceptanceHash: hash('不同接受声明') }] });
  expect(await reconsentDisplayedTarget(changed.transport, context, intent)).toMatchObject({ outcome: 'changed' });
  expect(changed.commands).toEqual([]);
  expect(await reconsentDisplayedTarget(first.transport, { ...context, readOnly: true }, intent))
    .toMatchObject({ outcome: 'changed' });
  expect(first.commands).toEqual([]);
});
