import { afterEach, expect, it, vi } from 'vitest';
import { setOperationsAccountSession } from '../../apps/operations/account-session-host';
import { operationsStaffSessions, readCurrentAssignments, readCurrentReferrals } from '../../apps/operations/staff-session';

it('hands a bound session to the application store and clears it on host revocation', () => {
  expect(operationsStaffSessions.getSnapshot().session).toBeNull();
  setOperationsAccountSession({
    accountId: '11111111-1111-4111-8111-111111111111',
    personId: '22222222-2222-4222-8222-222222222222',
    bearerToken: 'synthetic',
  });
  expect(operationsStaffSessions.getSnapshot().session).not.toBeNull();
  setOperationsAccountSession(null);
  expect(operationsStaffSessions.getSnapshot().session).toBeNull();
});

it('clears the previous binding when the host sends an invalid replacement', () => {
  const session = {
    accountId: '11111111-1111-4111-8111-111111111111',
    personId: '22222222-2222-4222-8222-222222222222',
    bearerToken: 'synthetic',
  };
  setOperationsAccountSession(session);
  expect(() => setOperationsAccountSession({ ...session, bearerToken: '' })).toThrow(TypeError);
  expect(operationsStaffSessions.getSnapshot().session).toBeNull();
});

const prior = {
  accountId: '11111111-1111-4111-8111-111111111111',
  personId: '22222222-2222-4222-8222-222222222222', bearerToken: 'synthetic-old',
};
const current = {
  accountId: '33333333-3333-4333-8333-333333333333',
  personId: '44444444-4444-4444-8444-444444444444', bearerToken: 'synthetic-new',
};
const priorAssignment = {
  id: '55555555-5555-4555-8555-555555555555', capability: 'SAFETY_REVIEW', scope: 'GLOBAL',
  familyId: null, caseId: null, parentGrantId: null,
};
const ready = { kind: 'ready', assignments: [] };
const read = publish => readCurrentAssignments(operationsStaffSessions, operationsStaffSessions.getSnapshot(), publish);

afterEach(() => {
  setOperationsAccountSession(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('drops an in-flight result when the real Account host changes and adopts the new Account response', async () => {
  const response = Promise.withResolvers();
  const currentAssignment = { ...priorAssignment, id: '66666666-6666-4666-8666-666666666666', capability: 'QUALITY_REVIEW' };
  const fetch = vi.fn().mockImplementationOnce(() => response.promise).mockResolvedValueOnce(
    Response.json({ staffPrincipal: { accountId: current.accountId, personId: current.personId },
      assignments: [currentAssignment] }),
  );
  vi.stubGlobal('fetch', fetch);
  const publishPrior = vi.fn();
  const publishCurrent = vi.fn();
  expect(read(publishPrior)).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
  setOperationsAccountSession(prior);
  const priorSnapshot = operationsStaffSessions.getSnapshot();
  const priorRead = vi.spyOn(priorSnapshot.session, 'readAssignments');
  const stopPrior = read(publishPrior);
  setOperationsAccountSession(current);
  const stopCurrent = read(publishCurrent);
  response.resolve(Response.json({ staffPrincipal: { accountId: prior.accountId, personId: prior.personId },
    assignments: [priorAssignment] }));
  await expect(priorRead.mock.results[0].value).resolves.toEqual({ kind: 'ready', assignments: [priorAssignment] });
  await vi.waitFor(() => expect(publishCurrent).toHaveBeenCalledExactlyOnceWith({ kind: 'ready', assignments: [currentAssignment] }));
  expect(publishPrior).not.toHaveBeenCalled();
  expect(readCurrentAssignments(operationsStaffSessions, priorSnapshot, publishPrior)).toBeUndefined();
  expect(priorRead).toHaveBeenCalledOnce();
  expect(fetch.mock.calls.map(([, options]) => options.headers.Authorization)).toEqual(['Bearer synthetic-old', 'Bearer synthetic-new']);
  stopPrior?.();
  stopCurrent?.();
});

it.each(['switch', 'exit', 'invalid binding'])('drops a settled result changed before adoption (%s)', async change => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ staffPrincipal: null, assignments: [] })));
  setOperationsAccountSession(prior);
  const priorRead = Promise.withResolvers();
  vi.spyOn(operationsStaffSessions.getSnapshot().session, 'readAssignments').mockReturnValue(priorRead.promise);
  const publishPrior = vi.fn();
  const stopPrior = read(publishPrior);
  priorRead.resolve({ kind: 'ready', assignments: [priorAssignment] });
  if (change === 'switch') setOperationsAccountSession(current);
  else if (change === 'exit') setOperationsAccountSession(null);
  else expect(() => setOperationsAccountSession({ ...current, bearerToken: '' })).toThrow(TypeError);
  await priorRead.promise;
  expect(publishPrior).not.toHaveBeenCalled();
  const publishCurrent = vi.fn();
  const stopCurrent = read(publishCurrent);
  if (change === 'switch') await vi.waitFor(() => expect(publishCurrent).toHaveBeenCalledExactlyOnceWith(ready));
  else expect(stopCurrent).toBeUndefined();
  stopPrior?.();
  stopCurrent?.();
});


it.each(['switch', 'exit'])('discards old Case referrals on %s and only applies current authenticated GETs', async action => {
  const caseId = '77777777-7777-4777-8777-777777777777';
  const grant = { ...priorAssignment, capability: 'EXCEPTION_SUPPORT' };
  const assignment = { ...grant, id: '88888888-8888-4888-8888-888888888888',
    familyId: '99999999-9999-4999-8999-999999999999', caseId, scope: 'CASE', parentGrantId: grant.id };
  const item = { referralId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', status: 'ACCEPTED', version: 1,
    recordedAt: '2026-12-10T14:21:00.000Z' };
  const refPath = '/api/v1/staff/cases/' + caseId + '/referrals';
  const respondPrior = Promise.withResolvers();
  const fetch = vi.fn((url, options) => {
    const isPrior = options.headers.Authorization === 'Bearer synthetic-old';
    if (url === '/api/v1/staff/me') {
      const { accountId, personId } = isPrior ? prior : current;
      return Promise.resolve(Response.json({ staffPrincipal: { accountId, personId }, assignments: [grant, assignment] }));
    }
    expect(url).toBe(refPath);
    return isPrior ? respondPrior.promise : Promise.resolve(Response.json({ caseId, items: [] }));
  });
  vi.stubGlobal('fetch', fetch);

  setOperationsAccountSession(prior);
  const priorSnapshot = operationsStaffSessions.getSnapshot();
  const priorRead = vi.spyOn(priorSnapshot.session, 'readAssignedReferrals');
  const publishPrior = vi.fn();
  const publishCurrent = vi.fn();
  const stopPrior = readCurrentReferrals(operationsStaffSessions, priorSnapshot, caseId, publishPrior);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  setOperationsAccountSession(action === 'switch' ? current : null);
  const currentSnapshot = operationsStaffSessions.getSnapshot();
  const stopCurrent = readCurrentReferrals(operationsStaffSessions, currentSnapshot, caseId, publishCurrent);
  respondPrior.resolve(Response.json({ caseId, items: [item] }));

  await expect(priorRead.mock.results[0].value).resolves.toEqual({ kind: 'ready', items: [item] });
  expect(publishPrior).not.toHaveBeenCalled();
  if (action === 'switch') {
    await vi.waitFor(() => expect(publishCurrent).toHaveBeenCalledExactlyOnceWith({ kind: 'ready', items: [] }));
  } else {
    expect(stopCurrent).toBeUndefined();
    expect(publishCurrent).not.toHaveBeenCalled();
  }
  const priorCalls = [['/api/v1/staff/me', 'GET', 'Bearer synthetic-old'], [refPath, 'GET', 'Bearer synthetic-old']];
  const currentCalls = [['/api/v1/staff/me', 'GET', 'Bearer synthetic-new'], [refPath, 'GET', 'Bearer synthetic-new']];
  expect(fetch.mock.calls.map(([url, options]) => [url, options.method, options.headers.Authorization]))
    .toEqual(action === 'switch' ? [...priorCalls, ...currentCalls] : priorCalls);
  stopPrior?.();
  stopCurrent?.();
});

it.each(['default', 'empty', 'selection', 'mixed'])('adopts only the original default referral view through the current host (%s)', async projection => {
  const caseId = '77777777-7777-4777-8777-777777777777';
  const grant = { ...priorAssignment, capability: 'EXCEPTION_SUPPORT' };
  const assignment = { ...grant, id: '88888888-8888-4888-8888-888888888888',
    familyId: '99999999-9999-4999-8999-999999999999', caseId, scope: 'CASE', parentGrantId: grant.id };
  const defaultItem = { referralId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', status: 'CONTACTED', version: 3,
    recordedAt: '2026-12-10T14:21:00.000Z' };
  const selectionItem = { referralId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', status: 'ACCEPTED', version: 2,
    serviceLabel: 'Synthetic service', contactEvents: [{ occurredAt: defaultItem.recordedAt,
      description: 'Synthetic attempt', evidenceRef: { sourceId: 'fixture', recordId: 'contact-2', recordVersion: '1' } }] };
  const items = { default: [defaultItem], empty: [], selection: [selectionItem],
    mixed: [defaultItem, selectionItem] }[projection];
  const refPath = '/api/v1/staff/cases/' + caseId + '/referrals';
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ staffPrincipal: { accountId: current.accountId, personId: current.personId },
      assignments: [grant, assignment] }))
    .mockResolvedValueOnce(Response.json({ caseId, items }));
  vi.stubGlobal('fetch', fetch);
  setOperationsAccountSession(current);
  const publish = vi.fn();
  const stop = readCurrentReferrals(operationsStaffSessions, operationsStaffSessions.getSnapshot(), caseId, publish);
  try {
    const result = projection === 'default' || projection === 'empty' ? { kind: 'ready', items } : { kind: 'error' };
    await vi.waitFor(() => expect(publish).toHaveBeenCalledExactlyOnceWith(result));
    expect(fetch.mock.calls.map(([url, options]) => [url, options.method, options.headers.Authorization]))
      .toEqual([['/api/v1/staff/me', 'GET', 'Bearer synthetic-new'], [refPath, 'GET', 'Bearer synthetic-new']]);
  } finally {
    stop?.();
  }
});

it('retires the previous document session’s contact intent on account switch, even if caller keeps the session handle',async()=>{
  const {createBrowserStaffSession}=await import('../../apps/operations/staff-session');
  const parent='55555555-5555-4555-8555-555555555555',caseId='66666666-6666-4666-8666-666666666666';
  const grant={id:parent,capability:'EXCEPTION_SUPPORT',scope:'GLOBAL',familyId:null,caseId:null,parentGrantId:null};
  const a={...grant,id:current.accountId,scope:'CASE',caseId,familyId:current.personId,parentGrantId:parent};
  const read=vi.fn().mockResolvedValue({kind:'ready',items:[{title:'授权的服务',detail:'一次尝试',when:'2026-12-10T14:00:00Z',
    referral:prior.accountId,revision:2,evidence:{sourceId:'source',recordId:'record',recordVersion:'v1'}}]});
  const request=vi.fn().mockResolvedValue(Response.json({staffPrincipal:{accountId:prior.accountId,personId:prior.personId},assignments:[grant,a]}));
  const session=createBrowserStaffSession({...prior,request},read);
  operationsStaffSessions.replace(session);
  const sig={cancelled:false,subscribe:()=>()=>{}};
  const work=session.openReferralContact(a),list=await work.read(sig);
  expect(list.kind).toBe('ready'); expect(work.confirm(list.items[0])).toBe(true);
  setOperationsAccountSession(current);
  await expect(work.submit(sig)).resolves.toEqual({kind:'stale'});
  expect(session.openReferralContact(a)).toBeNull();expect(request).toHaveBeenCalledTimes(1);
});
