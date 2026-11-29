import { expect, test } from 'vitest';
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
  for (const [path, operations] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
      for (const [statusText, response] of Object.entries(operation.responses)) {
        const status = Number(statusText);
        const label = `${method.toUpperCase()} ${path} ${status}`;
        const metadata = operationResponses[path][method][status];
        if (response.content === undefined) {
          expect(metadata, label).toBeNull();
          expect(decodeResponse(path, method, status, ''), label).toEqual({
            kind: 'data', status, data: undefined, error: undefined,
          });
          expect(decodeResponse(path, method, status, '{}'), label).toEqual({ kind: 'invalid' });
        } else {
          const original = dereference(response.content['application/json'].schema);
          expect(expandMetadata(metadata), label).toEqual(original);
          expect(decodeResponse(path, method, status, '{}', { 'Content-Type': 'text/plain' }), label)
            .toEqual({ kind: 'invalid' });
        }
      }
    }
  }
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
