import { afterEach, describe, expect, test, vi } from 'vitest';

const credential = 'synthetic-fe001-credential';
const accountId = '00000000-0000-4000-8000-000000000001';
const personId = '00000000-0000-4000-8000-000000000002';
const anotherId = '00000000-0000-4000-8000-000000000003';
const createdAt = '2026-01-01T00:00:00Z';
const login = { accountId, person: { id: personId, createdAt }, sessionToken: credential, expiresAt: createdAt };
const me = { account: { id: accountId, status: 'ACTIVE', createdAt }, person: login.person };
const unauthenticated = { code: 'UNAUTHENTICATED', message: 'synthetic unauthorized response' };

function response(statusCode, body, media = 'application/json') {
  return { statusCode, data: JSON.stringify(body), header: { 'content-type': media } };
}

async function runProbe(meResponse, anonymousResponse, loginResponse = response(200, login)) {
  let page;
  const requests = [];
  vi.resetModules();
  vi.stubGlobal('Page', (definition) => {
    page = {
      ...definition,
      setData(changes) {
        Object.assign(this.data, changes);
      },
    };
  });
  vi.stubGlobal('wx', {
    request(options) {
      requests.push(options);
      const result = options.method === 'POST'
        ? loginResponse
        : options.header.Authorization ? meResponse : anonymousResponse;
      options.success(result);
      return { abort: vi.fn() };
    },
    getAppBaseInfo: () => ({ SDKVersion: 'test' }),
    getDeviceInfo: () => ({ platform: 'test', model: 'test' }),
  });
  await import('../../apps/miniprogram/probes/backend/index');
  await page.onRun();
  const lines = page.data.lines;
  const summary = JSON.parse(lines.find(({ label }) => label === 'summary').value);
  expect(page.data.running).toBe(false);
  expect(JSON.stringify(lines)).not.toContain(credential);
  expect(JSON.stringify(lines)).not.toContain('account=undefined');
  return { summary, requests };
}

afterEach(() => vi.unstubAllGlobals());

describe('backend probe through the typed transport', () => {
  test('checks login identity, authenticated response and anonymous error', async () => {
    const { summary, requests } = await runProbe(response(200, me), response(401, unauthenticated));
    expect(summary.passed).toBe(3);
    expect(summary.results[1].detail).toContain('account=…00000001');
    expect(summary.results[1].detail).not.toContain(accountId);
    expect(requests.map(({ method, header }) => [method, header.Authorization])).toEqual([
      ['POST', undefined], ['GET', 'Bearer ' + credential], ['GET', undefined],
    ]);
  });

  test.each([
    ['missing identity fields', response(200, { account: { status: 'ACTIVE' }, person: { id: personId } })],
    ['empty identity object', response(200, {})],
    ['wrong success media', response(200, me, 'text/plain')],
    ['different login account', response(200, { ...me, account: { ...me.account, id: anotherId } })],
    ['different login person', response(200, { ...me, person: { ...me.person, id: anotherId } })],
    ['disabled account', response(200, { ...me, account: { ...me.account, status: 'DISABLED' } })],
  ])('fails the identity check for %s', async (_label, meResponse) => {
    const { summary } = await runProbe(meResponse, response(401, unauthenticated));
    expect(summary.passed).toBe(2);
    expect(summary.results[1].pass).toBe(false);
  });

  test.each([
    ['missing error field', response(401, { code: 'UNAUTHENTICATED' })],
    ['wrong error code', response(401, { ...unauthenticated, code: 'FORBIDDEN' })],
    ['wrong error media', response(401, unauthenticated, 'text/plain')],
    ['malformed error JSON', { ...response(401, unauthenticated), data: '{' }],
    ['HTTP 200', response(200, me)],
  ])('fails the anonymous check for %s', async (_label, anonymousResponse) => {
    const { summary } = await runProbe(response(200, me), anonymousResponse);
    expect(summary.passed).toBe(2);
    expect(summary.results[2].pass).toBe(false);
  });

  test('rejects an invalid synthetic login without sending a credential', async () => {
    const { summary, requests } = await runProbe(response(200, me), response(401, unauthenticated),
      response(200, { sessionToken: credential, accountId }));
    expect(summary.passed).toBe(1);
    expect(requests).toHaveLength(2);
    expect(requests.every(({ header }) => header.Authorization === undefined)).toBe(true);
  });
});
