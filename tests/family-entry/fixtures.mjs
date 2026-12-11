import { createJourney } from '../../apps/miniprogram/pages/family-entry/journey';
import { createTransport } from '../../apps/miniprogram/transport/index';

const account = 'f0000000-0000-4000-8000-000000000001';
const person = 'f0000000-0000-4000-8000-000000000002';
const family = 'f0000000-0000-4000-8000-000000000003';
const caseId = 'f0000000-0000-4000-8000-000000000004';
const date = '2026-12-10T00:00:00Z';
const token = 'isolated-test-session';
const overview = { id: caseId, status: 'WAITING', phase: 'ASSESSMENT', primary: true, version: 2, createdAt: date, updatedAt: date };
const service = {
  contentVersion: 'isolated-replay',
  serviceScope: '合成演练范围',
  aiDisclosure: '合成演练的服务说明',
  availability: { status: 'UNAVAILABLE', reason: 'SERVICE_OPENING_NOT_VERIFIED' },
  necessaryAuthorization: { status: 'UNAVAILABLE', reason: 'ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED' },
};

export function scenario(overrides = {}) {
  const defaults = {
    '/api/v1/service-entry': [200, service],
    '/api/v1/me': [200, { account: { id: account, createdAt: date, status: 'ACTIVE' }, person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }],
    '/api/v1/families/current': [200, { id: family, createdAt: date, isManager: true }],
    '/api/v1/cases': [200, { items: [overview] }],
    ['/api/v1/cases/' + caseId]: [200, overview],
    ['/api/v1/cases/' + caseId + '/return-summary']: [200, returnSummary(overview)],
  };
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      calls.push([path, options.method, options.header.Authorization]);
      const [statusCode, payload] = { ...defaults, ...overrides }[path];
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const journey = createJourney(transport);
  return { journey, calls, transport };
}

export function returnSummary(record) {
  return {
    case: record, understanding: { state: 'UNAVAILABLE' }, scene: { state: 'UNAVAILABLE' },
    comparison: { state: 'UNKNOWN' }, actions: { state: 'UNKNOWN' }, safety: { state: 'UNAVAILABLE' },
    support: { state: 'UNAVAILABLE' },
  };
}

export const testReadContext = { accountId: account, personId: person, familyId: family, bearerToken: token };

export { account, caseId, date, family, overview, person, service, token };
