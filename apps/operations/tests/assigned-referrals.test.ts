import { expect, it, vi } from 'vitest';
import { createRequestOwner } from '../../miniprogram/transport/lifecycle';
import { createBrowserStaffSession, type StaffAssignment } from '../staff-session';

const accountId = '11111111-1111-4111-8111-111111111111';
const personId = '22222222-2222-4222-8222-222222222222';
const grantId = '33333333-3333-4333-8333-333333333333';
const familyId = '44444444-4444-4444-8444-444444444444';
const caseId = '55555555-5555-4555-8555-555555555555';
const assignmentId = '66666666-6666-4666-8666-666666666666';
const grant = { id: grantId, capability: 'EXCEPTION_SUPPORT', scope: 'GLOBAL', familyId: null,
  caseId: null, parentGrantId: null } satisfies StaffAssignment;
const assignment = { ...grant, id: assignmentId, scope: 'CASE', familyId, caseId,
  parentGrantId: grantId } satisfies StaffAssignment;
const item = { referralId: '77777777-7777-4777-8777-777777777777', status: 'ACCEPTED', version: 2,
  recordedAt: '2026-12-10T14:21:00.000Z' };

// Another legal projection of the same GET must not be shown as the default list.
const serviceItem = { referralId: item.referralId, status: 'ACCEPTED', version: 2, serviceLabel: 'Service B',
  contactEvents: [{ occurredAt: item.recordedAt, description: 'Fixture attempt',
    evidenceRef: { sourceId: 'fixture', recordId: 'contact-2', recordVersion: '1' } }] };
const contactedItem = { ...item, referralId: '88888888-8888-4888-8888-888888888888', status: 'CONTACTED' };

function setup(assignments: StaffAssignment[], result: Response) {
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ staffPrincipal: { accountId, personId }, assignments }))
    .mockResolvedValueOnce(result);
  const session = createBrowserStaffSession({ accountId, personId, bearerToken: 'synthetic', request });
  return { request, read: () => session.readAssignedReferrals(caseId, createRequestOwner().signal) };
}

it.each([
  [200, { caseId, items: [item] }, { kind: 'ready', items: [item] }],
  [200, { caseId, items: [item, contactedItem] }, { kind: 'ready', items: [item, contactedItem] }],
  [200, { caseId, items: [serviceItem] }, { kind: 'error' }],
  [200, { caseId, items: [contactedItem, serviceItem] }, { kind: 'error' }],
  [200, { caseId, items: [{ ...serviceItem, recordedAt: item.recordedAt }] }, { kind: 'error' }],
  [200, { caseId, items: [] }, { kind: 'ready', items: [] }],
  [200, { caseId: familyId, items: [] }, { kind: 'error' }],
  [200, { caseId, items: [item, item] }, { kind: 'error' }],
  [200, { caseId, items: [{ ...item, contactName: 'unexpected' }] }, { kind: 'error' }],
  [401, {}, { kind: 'unauthenticated' }],
  [404, {}, { kind: 'forbidden' }],
  [503, {}, { kind: 'error' }],
])('checks the precise assigned Case GET and handles HTTP %i without a write', async (status, body, expected) => {
  const { read, request } = setup([grant, assignment], Response.json(body, { status }));
  await expect(read()).resolves.toEqual(expected);
  expect(request.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
    ['/api/v1/staff/me', 'GET'], ['/api/v1/staff/cases/' + caseId + '/referrals', 'GET'],
  ]);
  expect(request.mock.calls[1]?.[1]).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' });
});

it.each([
  [grant], [assignment], [grant, { ...assignment, capability: 'SAFETY_REVIEW' as const }],
  [grant, assignment, { ...assignment, id: familyId }],
])('opens no referral request without a unique current same-capability Case assignment under its grant', async (...assignments) => {
  const { read, request } = setup(assignments, Response.json({ caseId, items: [] }));
  await expect(read()).resolves.toEqual({ kind: 'forbidden' });
  expect(request).toHaveBeenCalledTimes(1);
});
