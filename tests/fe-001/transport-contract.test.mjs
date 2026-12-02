import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { operationResponses, responseSchemas } from '../../apps/miniprogram/transport/contract-statuses';
import { decodeResponse } from '../../apps/miniprogram/transport/response-contract';
import { generateTransportContract } from './generate-transport-contract.mjs';

const document = JSON.parse(readFileSync(new URL('../../packages/generated/openapi.json', import.meta.url), 'utf8'));

function dereference(value) {
  if (Array.isArray(value)) return value.map(dereference);
  if (value === null || typeof value !== 'object') return value;
  if ('$ref' in value) return dereference(document.components.schemas[value.$ref.split('/').at(-1)]);
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, dereference(child)]));
}

function expandMetadata(index) {
  const schema = responseSchemas[index];
  return Object.fromEntries(Object.entries(schema).map(([keyword, value]) => {
    if (keyword === 'properties') {
      return [keyword, Object.fromEntries(Object.entries(value).map(([key, child]) => [key, expandMetadata(child)]))];
    }
    if (keyword === 'items' || keyword === 'propertyNames' || (keyword === 'additionalProperties' && typeof value === 'number')) {
      return [keyword, expandMetadata(value)];
    }
    if (['anyOf', 'allOf', 'oneOf'].includes(keyword)) return [keyword, value.map(expandMetadata)];
    return [keyword, value];
  }));
}

test('every declared response preserves the full reachable OpenAPI schema and rejects the wrong media', () => {
  let operationCount = 0;
  let jsonCount = 0;
  let contentlessCount = 0;
  for (const [path, operations] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      operationCount += 1;
      for (const [statusText, response] of Object.entries(operation.responses)) {
        const status = Number(statusText);
        const label = `${method.toUpperCase()} ${path} ${status}`;
        const metadata = operationResponses[path][method][status];
        if (response.content === undefined) {
          contentlessCount += 1;
          expect(metadata, label).toBeNull();
          expect(decodeResponse(path, method, status, ''), label).toEqual({
            kind: 'data', status, data: undefined, error: undefined,
          });
          expect(decodeResponse(path, method, status, '{}'), label).toEqual({ kind: 'invalid' });
        } else {
          jsonCount += 1;
          const original = dereference(response.content['application/json'].schema);
          expect(expandMetadata(metadata), label).toEqual(original);
          expect(decodeResponse(path, method, status, '{}', { 'Content-Type': 'text/plain' }), label)
            .toEqual({ kind: 'invalid' });
        }
      }
    }
  }
  expect({ operationCount, jsonCount, contentlessCount }).toEqual({
    operationCount: 66, jsonCount: 364, contentlessCount: 1,
  });
});

test('generation fails on newly unsupported response schema keywords and media', () => {
  const invalidSchema = structuredClone(document);
  invalidSchema.components.schemas.MeResponse.dependentRequired = { account: ['person'] };
  expect(() => generateTransportContract(invalidSchema)).toThrow(/unsupported response schema keyword dependentRequired/);
  const invalidMedia = structuredClone(document);
  invalidMedia.paths['/api/v1/me'].get.responses[200].content['text/plain'] = { schema: { type: 'string' } };
  expect(() => generateTransportContract(invalidMedia)).toThrow(/unsupported response media application\/json, text\/plain/);
});

test('generation rejects unrecognized formats, unresolved references and absent JSON schemas', () => {
  const invalidFormat = structuredClone(document);
  invalidFormat.components.schemas.MeResponse.properties.account.properties.createdAt.format = 'made-up';
  expect(() => generateTransportContract(invalidFormat)).toThrow(/GET \/api\/v1\/me 200.*unsupported response format made-up/);

  const invalidReference = structuredClone(document);
  invalidReference.paths['/api/v1/me'].get.responses[200].content['application/json'].schema.$ref =
    '#/components/schemas/UnknownResponse';
  expect(() => generateTransportContract(invalidReference)).toThrow(/GET \/api\/v1\/me 200.*UnknownResponse.*unsupported response schema/);

  const missingSchema = structuredClone(document);
  delete missingSchema.paths['/api/v1/me'].get.responses[200].content['application/json'].schema;
  expect(() => generateTransportContract(missingSchema)).toThrow(/GET \/api\/v1\/me 200.*unsupported response schema/);
});

test('an array response validates each record and cannot stand in for another operation', () => {
  const path = '/api/v1/identity-bindings/pending';
  const headers = { 'Content-Type': 'application/json' };
  const attempt = {
    attemptId: '00000000-0000-4000-8000-000000000001',
    createdAt: '2026-11-29T01:02:03Z',
    expiresAt: '2026-11-29T03:02:03Z',
  };
  const body = { attempts: [attempt] };
  expect(decodeResponse(path, 'get', 200, JSON.stringify(body), headers)).toEqual({
    kind: 'data', status: 200, data: body, error: undefined,
  });
  for (const attempts of [attempt, [attempt, {}], [{ ...attempt, expiresAt: '2026-02-30T01:02:03Z' }]]) {
    expect(decodeResponse(path, 'get', 200, JSON.stringify({ attempts }), headers)).toEqual({ kind: 'invalid' });
  }
  expect(decodeResponse('/api/v1/me', 'get', 200, JSON.stringify(body), headers)).toEqual({ kind: 'invalid' });
});

test.each([
  ['/api/v1/cases/{id}', 404, 'CASE_NOT_FOUND'],
  ['/api/v1/cases/{id}/scene', 401, 'UNAUTHENTICATED'],
])('enforces the declared union branches at %s %s', (path, status, code) => {
  const headers = { 'Content-Type': 'application/json' };
  const error = { code, message: 'synthetic' };
  expect(decodeResponse(path, 'get', status, JSON.stringify(error), headers)).toEqual({
    kind: 'http', status, data: undefined, error,
  });
  expect(decodeResponse(path, 'get', status, JSON.stringify({ ...error, code: 'UNKNOWN' }), headers))
    .toEqual({ kind: 'invalid' });
});

test.each([' ', '\n', 'null', '{}', null])('a contentless response rejects present body %j', (body) => {
  expect(decodeResponse('/api/v1/auth/logout', 'post', 204, body)).toEqual({ kind: 'invalid' });
});

test.each([
  'application/json; charset=utf-8, text/plain',
  'application/json; =broken',
  'application/json; charset="utf-8',
  'application/json; charset=utf-8\n',
])('rejects a malformed Content-Type for a declared JSON error %j', (contentType) => {
  const body = JSON.stringify({ code: 'UNAUTHENTICATED', message: 'synthetic' });
  expect(decodeResponse('/api/v1/me', 'get', 401, body, { 'Content-Type': contentType }))
    .toEqual({ kind: 'invalid' });
});

test('accepts mixed case and quoted media parameters containing delimiters and escaped quotes', () => {
  const error = { code: 'UNAUTHENTICATED', message: 'synthetic' };
  const headers = { 'CONTENT-TYPE': String.raw`Application/JSON; charset="utf-8"; note="comma, semicolon; and quote \""` };
  expect(decodeResponse('/api/v1/me', 'get', 401, JSON.stringify(error), headers))
    .toEqual({ kind: 'http', status: 401, data: undefined, error });
});

test.each([
  ['1972-06-30T15:59:60-08:00', 'data'],
  ['2016-12-31T23:59:60Z', 'data'],
  ['2017-01-01T07:59:60.2+08:00', 'data'],
  ['2026-11-29T09:02:59+08:00', 'data'],
  ['2026-11-29T01:02:60Z', 'invalid'],
  ['2016-12-30T23:59:60Z', 'invalid'],
  ['2017-01-01T08:59:60+08:00', 'invalid'],
  ['2015-12-31T23:59:60Z', 'invalid'],
  ['2020-11-30T23:59:60Z', 'invalid'],
])('validates Goal confirmation date-time %s at the UTC leap-second boundary', (confirmedAt, kind) => {
  const body = JSON.stringify({
    operation: 'CONFIRM',
    goalId: '00000000-0000-4000-8000-000000000001',
    goalVersion: 1,
    caseVersion: 1,
    phase: 'PLANNING',
    confirmationState: 'CONFIRMED',
    confirmedBy: '00000000-0000-4000-8000-000000000002',
    confirmedAt,
  });
  const headers = { 'Content-Type': 'application/json' };
  expect(decodeResponse('/api/v1/cases/{id}/goals', 'post', 200, body, headers).kind).toBe(kind);
});

describe('synchronized entry and compliance responses', () => {
  const json = { 'Content-Type': 'application/json; charset=utf-8' };

  test('service entry requires both unavailable statuses and their documented reasons', () => {
    const entry = {
      contentVersion: 'synthetic-v1',
      serviceScope: 'Synthetic service scope',
      aiDisclosure: 'Synthetic AI disclosure',
      availability: { status: 'UNAVAILABLE', reason: 'SERVICE_OPENING_NOT_VERIFIED' },
      necessaryAuthorization: { status: 'UNAVAILABLE', reason: 'ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED' },
    };
    const response = (body) => decodeResponse('/api/v1/service-entry', 'get', 200, JSON.stringify(body), json);
    expect(response(entry)).toEqual({ kind: 'data', status: 200, data: entry, error: undefined });
    for (const key of Object.keys(entry)) {
      const incompleteEntry = { ...entry };
      delete incompleteEntry[key];
      expect(response(incompleteEntry), key).toEqual({ kind: 'invalid' });
    }
    for (const key of ['availability', 'necessaryAuthorization']) {
      expect(response({ ...entry, [key]: { ...entry[key], status: 'AVAILABLE' } })).toEqual({ kind: 'invalid' });
      expect(response({ ...entry, [key]: { ...entry[key], reason: 'WRONG_REASON' } })).toEqual({ kind: 'invalid' });
    }
  });

  test('consent list requires the bounded consent administration recovery payload', () => {
    const recovery = {
      scope: 'GUARDIAN_CONSENT_ADMINISTRATION',
      completeness: 'NOT_A_FAMILY_ROSTER',
      subjects: [],
    };
    const body = { items: [], consentAdministrationRecovery: recovery };
    const response = (payload) => decodeResponse('/api/v1/consents', 'get', 200, JSON.stringify(payload), json);
    expect(response(body)).toEqual({ kind: 'data', status: 200, data: body, error: undefined });
    expect(response({ items: [] })).toEqual({ kind: 'invalid' });
    for (const key of ['scope', 'completeness']) {
      expect(response({ ...body, consentAdministrationRecovery: { ...recovery, [key]: 'UNKNOWN' } }))
        .toEqual({ kind: 'invalid' });
    }
  });

  test('notice list requires the five added fields and rejects obsolete and unknown fields', () => {
    const oldNotice = {
      version: 'synthetic-v1',
      hash: 'synthetic',
      title: 'Synthetic notice',
      purpose: 'UNDER_14_GUARDIAN_CONSENT',
      effectiveAt: '2026-11-29T01:02:03Z',
    };
    const requiredFields = {
      body: 'Synthetic notice body',
      acceptanceText: 'Synthetic acceptance text',
      acceptanceHash: 'a'.repeat(64),
      revocationText: 'Synthetic revocation text',
      revocationHash: 'b'.repeat(64),
    };
    const notice = { ...oldNotice, ...requiredFields };
    const response = (value) => decodeResponse('/api/v1/compliance/notices', 'get', 200, JSON.stringify({ notices: [value] }), json);
    expect(response(notice)).toEqual({ kind: 'data', status: 200, data: { notices: [notice] }, error: undefined });
    expect(response(oldNotice)).toEqual({ kind: 'invalid' });
    expect(response({ ...notice, unknownField: true })).toEqual({ kind: 'invalid' });
    for (const key of Object.keys(requiredFields)) {
      const incompleteNotice = { ...notice };
      delete incompleteNotice[key];
      expect(response(incompleteNotice), key).toEqual({ kind: 'invalid' });
    }
    for (const key of ['body', 'acceptanceText', 'revocationText']) {
      expect(response({ ...notice, [key]: '' }), key).toEqual({ kind: 'invalid' });
    }
    for (const key of ['acceptanceHash', 'revocationHash']) {
      expect(response({ ...notice, [key]: 'z'.repeat(64) }), key).toEqual({ kind: 'invalid' });
    }
  });

  test.each([
    ['/api/v1/service-entry', 'get', 500, 'INTERNAL_ERROR'],
    ['/api/v1/auth/wechat', 'post', 401, 'UNAUTHENTICATED'],
    ['/api/v1/auth/wechat', 'post', 401, 'WECHAT_AUTH_FAILED'],
    ['/api/v1/auth/wechat', 'post', 500, 'INTERNAL_ERROR'],
    ['/api/v1/auth/wechat', 'post', 503, 'DEPENDENCY_UNAVAILABLE'],
    ['/api/v1/consents', 'get', 500, 'INTERNAL_ERROR'],
    ['/api/v1/compliance/notices', 'get', 500, 'INTERNAL_ERROR'],
  ])('%s %s %s returns the validated Error body (%s)', (path, method, status, code) => {
    const error = { code, message: 'synthetic' };
    expect(decodeResponse(path, method, status, JSON.stringify(error), json))
      .toEqual({ kind: 'http', status, data: undefined, error });
    expect(decodeResponse(path, method, status, JSON.stringify({ code }), json)).toEqual({ kind: 'invalid' });
  });
});
