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
    if (keyword === 'items' || keyword === 'propertyNames' || keyword === 'contains' || (keyword === 'additionalProperties' && typeof value === 'number')) {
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
      if (['parameters', 'summary', 'description', 'servers'].includes(method)) continue;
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
    operationCount: 104, jsonCount: 623, contentlessCount: 2,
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
  invalidReference.paths['/api/v1/me'].get.responses[200].content['application/json'].schema.anyOf[0].$ref =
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

describe('OpenAPI parameters, number, contains and numeric enum/const compatibility', () => {
  const jsonHeaders = { 'Content-Type': 'application/json' };
  const uuid1 = '00000000-0000-4000-8000-000000000001';
  const uuid2 = '00000000-0000-4000-8000-000000000002';
  const uuid3 = '00000000-0000-4000-8000-000000000003';
  const uuid4 = '00000000-0000-4000-8000-000000000004';
  const now = '2026-12-07T08:00:00Z';

  function validReviewOpenView() {
    return {
      id: uuid1,
      version: 1,
      caseId: uuid2,
      caseVersion: 3,
      planVersionId: uuid3,
      review_scope: 'CASE_OVERALL',
      goal: {
        goal: { id: uuid4, version: 1 },
        formulation: { id: uuid1, version: 2 },
        baselineRefs: [{ type: 'ASSERTION', id: uuid2 }],
        targetDescription: 'Goal target',
        observationMethod: 'Observation method',
        observationWindow: '7d',
        protectiveConditions: ['Guardrail A'],
        reviewPoint: 'End of week 1',
        reviewState: 'CURRENT',
      },
      goalParentActions: ['Action A'],
      formulationSnapshot: {
        id: uuid1,
        caseId: uuid2,
        version: 2,
        status: 'CONFIRMED',
        reviewState: 'CURRENT',
        primaryProblem: { text: 'Problem', evidenceRefs: [{ type: 'ASSERTION', id: uuid3 }] },
        keyFactors: [],
        evidenceRefs: [{ type: 'ASSERTION', id: uuid3 }],
        unknowns: [],
        conflicts: [],
        sceneFit: 'FIT',
        alternativeExplanations: [],
        reassessmentConditions: [],
        exitConditions: [],
        userResponse: { kind: 'CONFIRM', actorPersonId: uuid4, respondedAt: now },
        confirmedBy: uuid4,
        confirmedAt: now,
        dependencyRefs: [],
        supersedesVersion: null,
        createdAt: now,
        updatedAt: now,
      },
      planSnapshot: {
        id: uuid3,
        version: 1,
        contentHash: 'a'.repeat(64),
        caseId: uuid2,
        ownerPersonId: uuid4,
        planFormat: 'ACTION_PLAN',
        rationale: 'Rationale',
        tasks: [],
        reviewAt: now,
        reviewConditions: [],
        adjustConditions: [],
        pauseConditions: [],
        safetyConditions: [],
        release: { definitionId: uuid1, definitionVersion: 1, contentHash: 'b'.repeat(64) },
        interventionInstanceId: uuid4,
        interventionRationale: 'Intervention rationale',
        confirmation: { actorPersonId: uuid4, confirmedAt: now },
      },
      executionSnapshot: { planVersionId: uuid3, items: [], checkins: [] },
      sourceIndex: [],
      checkinRefs: [{ type: 'CHECKIN', id: uuid1 }],
      executionState: 'IN_PROGRESS',
      benefits: [],
      adverseObservations: [],
      protectiveConditionObservations: [],
      uncertainty: ['ADDITIONAL_NOTE', 'NOT_ASSESSED'],
      nextAction: null,
      completionBasis: null,
      reviewerSource: uuid4,
      openedAt: now,
      trigger: 'MANUAL',
      assessmentStatus: 'NOT_ASSESSED',
    };
  }

  test('generator handles path-level metadata and numeric constraints cleanly while rejecting unknown path keys', () => {
    const withMeta = structuredClone(document);
    withMeta.paths['/api/v1/me'].summary = 'Path summary';
    withMeta.paths['/api/v1/me'].description = 'Path description';
    withMeta.paths['/api/v1/me'].servers = [{ url: 'https://api.example.invalid' }];
    withMeta.paths['/api/v1/me'].get.responses['200'] = {
      description: 'synthetic numeric constraint probe',
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['ratio', 'step'],
            properties: {
              ratio: { type: 'number', minimum: 0.5, maximum: 1.5, enum: [0.5, 1, 1.5] },
              step: { type: 'integer', const: 2 },
            },
          },
        },
      },
    };
    const generated = generateTransportContract(withMeta);
    expect(generated.responses['/api/v1/cases/{id}/tasks'].get['200']).toBeTypeOf('number');
    expect(generated.responses['/api/v1/cases/{id}/reviews'].post['200']).toBeTypeOf('number');
    expect(generated.schemas[generated.responses['/api/v1/me'].get['200']]).toContain('"ratio":');

    const badPathKey = structuredClone(document);
    badPathKey.paths['/api/v1/me']['x-unexpected'] = true;
    expect(() => generateTransportContract(badPathKey)).toThrow(/Unsupported path item: \/api\/v1\/me x-unexpected/);
  });

  test('validates number const, contains, numeric constraints, and rejects invalid payloads', () => {
    const review = validReviewOpenView();
    const ok = decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify(review), jsonHeaders);
    expect(ok).toEqual({ kind: 'data', status: 200, data: review, error: undefined });

    const listPayload = { planVersionId: uuid3, items: [review] };
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'get', 200, JSON.stringify(listPayload), jsonHeaders))
      .toEqual({ kind: 'data', status: 200, data: listPayload, error: undefined });

    // 负例：numeric const 不匹配、非数值、非有限数、integer caseVersion 小数
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify({ ...review, version: 2 }), jsonHeaders))
      .toEqual({ kind: 'invalid' });
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify({ ...review, version: '1' }), jsonHeaders))
      .toEqual({ kind: 'invalid' });
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, { ...review, version: Number.NaN }, jsonHeaders))
      .toEqual({ kind: 'invalid' });
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify({ ...review, caseVersion: 1.5 }), jsonHeaders))
      .toEqual({ kind: 'invalid' });

    // 负例：contains 缺少 NOT_ASSESSED、空数组（minItems）、包含非字符串元素
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify({ ...review, uncertainty: ['OTHER'] }), jsonHeaders))
      .toEqual({ kind: 'invalid' });
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify({ ...review, uncertainty: [] }), jsonHeaders))
      .toEqual({ kind: 'invalid' });
    expect(decodeResponse('/api/v1/cases/{id}/reviews', 'post', 200, JSON.stringify({ ...review, uncertainty: ['NOT_ASSESSED', 42] }), jsonHeaders))
      .toEqual({ kind: 'invalid' });
  });
});


test('keeps Plan-ID follow-up history distinct from the current-return projection', () => {
  const path = '/api/v1/cases/{id}/followups';
  const headers = { 'Content-Type': 'application/json' };
  const history = { planVersionId: '00000000-0000-4000-8000-000000000001', items: [] };
  const current = { view: 'CURRENT_CONFIRMED_RETURN', state: 'UNAVAILABLE' };
  const exactUrl = 'https://api.test.invalid/api/v1/cases/1/followups?planVersionId=00000000-0000-4000-8000-000000000001';
  const currentUrl = 'https://api.test.invalid/api/v1/cases/1/followups?view=CURRENT_CONFIRMED_RETURN';
  expect(decodeResponse(path, 'get', 200, history, headers, exactUrl)).toMatchObject({ kind: 'data', data: history });
  expect(decodeResponse(path, 'get', 200, current, headers, exactUrl)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, current, headers, currentUrl)).toMatchObject({ kind: 'data', data: current });
});


test('decodes only the identity or receipt shape selected by the GET /me query', () => {
  const path = '/api/v1/me';
  const headers = { 'Content-Type': 'application/json' };
  const identity = {
    account: { id: '00000000-0000-4000-8000-000000000001', status: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' },
    person: { id: '00000000-0000-4000-8000-000000000002', createdAt: '2026-01-01T00:00:00Z' },
  };
  const receipts = { ...identity, dataRequestReceipts: { items: [], nextCursor: null } };
  const ordinaryUrl = 'https://api.test.invalid/api/v1/me';
  const receiptsUrl = 'https://api.test.invalid/api/v1/me?view=DATA_REQUEST_RECEIPTS&cursor=opaque%26more';
  const error = { code: 'INTERNAL_ERROR', message: 'isolated' };
  expect(decodeResponse(path, 'get', 200, identity, headers, ordinaryUrl)).toMatchObject({ kind: 'data', data: identity });
  expect(decodeResponse(path, 'get', 200, receipts, headers, ordinaryUrl)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, identity, headers, receiptsUrl)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, receipts, headers, receiptsUrl)).toMatchObject({ kind: 'data', data: receipts });
  expect(decodeResponse(path, 'get', 500, error, headers, ordinaryUrl)).toMatchObject({ kind: 'http', status: 500, error });
});

test('keeps the published task and follow-up projections bound to their requested view', () => {
  const headers = { 'Content-Type': 'application/json' };
  const planVersionId = '00000000-0000-4000-8000-000000000001';
  const tasks = '/api/v1/cases/{id}/tasks';
  const plan = { view: 'CURRENT_CAREGIVER_PLAN', state: 'UNAVAILABLE' };
  const exact = { planVersionId, items: [], checkins: [] };
  const taskUrl = 'https://api.test.invalid/api/v1/cases/1/tasks';
  expect(decodeResponse(tasks, 'get', 200, plan, headers, taskUrl + '?view=CURRENT_CAREGIVER_PLAN')).toMatchObject({ kind: 'data', data: plan });
  expect(decodeResponse(tasks, 'get', 200, plan, headers, taskUrl + '?planVersionId=' + planVersionId)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(tasks, 'get', 200, exact, headers, taskUrl + '?planVersionId=' + planVersionId)).toMatchObject({ kind: 'data', data: exact });
  expect(decodeResponse(tasks, 'get', 200, exact, headers, taskUrl + '?view=CURRENT_CAREGIVER_PLAN')).toEqual({ kind: 'invalid' });

  const followups = '/api/v1/cases/{id}/followups';
  const ret = { view: 'CURRENT_CONFIRMED_RETURN', state: 'UNAVAILABLE' };
  const review = { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'UNAVAILABLE' };
  const followupUrl = 'https://api.test.invalid/api/v1/cases/1/followups?view=';
  expect(decodeResponse(followups, 'get', 200, review, headers, followupUrl + review.view)).toMatchObject({ kind: 'data', data: review });
  expect(decodeResponse(followups, 'get', 200, review, headers, followupUrl + ret.view)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(followups, 'get', 200, ret, headers, followupUrl + review.view)).toEqual({ kind: 'invalid' });
});

test('exposes one strong Case ETag only from the two new explicitly selected views', () => {
  const headers = { 'Content-Type': 'application/json' };
  const caseEtag = '"case-v15"';
  for (const [path, view] of [
    ['/api/v1/cases/{id}/tasks', 'CURRENT_CAREGIVER_PLAN'],
    ['/api/v1/cases/{id}/followups', 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY'],
  ]) {
    const body = { view, state: 'UNAVAILABLE' };
    const url = 'https://api.test.invalid' + path;
    const selectedUrl = url + '?view=' + view;
    expect(decodeResponse(path, 'get', 200, body, { ...headers, eTaG: caseEtag }, selectedUrl)).toMatchObject({ kind: 'data', caseEtag });
    expect(decodeResponse(path, 'get', 200, body, { ...headers, ETag: caseEtag }, url)).toEqual({ kind: 'invalid' });
    for (const etagHeaders of [
      headers,
      { ...headers, ETag: 'W/' + caseEtag },
      { ...headers, ETag: caseEtag, etag: caseEtag },
      { ...headers, ETag: caseEtag + ', ' + caseEtag },
    ]) {
      expect(decodeResponse(path, 'get', 200, body, etagHeaders, selectedUrl))
        .toEqual({ kind: 'data', status: 200, data: body, error: undefined });
    }
  }
  const path = '/api/v1/cases/{id}/followups';
  const view = 'CURRENT_CONFIRMED_RETURN';
  const body = { view, state: 'UNAVAILABLE' };
  expect(decodeResponse(path, 'get', 200, body, { ...headers, ETag: caseEtag }, 'https://api.test.invalid' + path + '?view=' + view))
    .toEqual({ kind: 'data', status: 200, data: body, error: undefined });
});

test('decodes only the own receipt shape selected by its claim view', () => {
  const path = '/api/v1/data-requests/{id}';
  const headers = { 'Content-Type': 'application/json' };
  const url = 'https://api.test.invalid/api/v1/data-requests/00000000-0000-4000-8000-000000000001';
  const claimUrl = url + '?view=SCOPE_REVIEW_CLAIM';
  const receipt = {
    id: '00000000-0000-4000-8000-000000000001',
    type: 'DELETE',
    scopeKind: 'OWN_DIALOGUE_MESSAGE',
    submittedAt: '2026-12-12T01:00:00Z',
    status: 'PENDING',
  };
  expect(decodeResponse(path, 'get', 200, receipt, headers, url)).toMatchObject({ kind: 'data', data: receipt });
  expect(decodeResponse(path, 'get', 200, receipt, headers, claimUrl)).toEqual({ kind: 'invalid' });
  for (const scopeReviewClaim of [null, { claimedAt: '2026-12-12T01:10:00Z' }]) {
    const claimed = { ...receipt, scopeReviewClaim };
    expect(decodeResponse(path, 'get', 200, claimed, headers, url)).toEqual({ kind: 'invalid' });
    expect(decodeResponse(path, 'get', 200, claimed, headers, claimUrl)).toMatchObject({ kind: 'data', data: claimed });
  }
  const staffDetails = { ...receipt, scopeReviewClaim: { claimedAt: '2026-12-12T01:10:00Z', staffId: receipt.id } };
  expect(decodeResponse(path, 'get', 200, staffDetails, headers, claimUrl)).toEqual({ kind: 'invalid' });
});

test('binds the wait observation response and strong Case ETag to its explicit review query', () => {
  const path = '/api/v1/cases/{id}/reviews';
  const url = 'https://api.test.invalid/api/v1/cases/1/reviews';
  const query = url + '?view=WAIT_FOR_OWN_OBSERVATION';
  const wait = { view: 'WAIT_FOR_OWN_OBSERVATION', state: 'UNAVAILABLE' };
  const ordinary = { planVersionId: '00000000-0000-4000-8000-000000000001', items: [] };
  const headers = { 'Content-Type': 'application/json', ETag: '"case-v15"' };
  expect(decodeResponse(path, 'get', 200, wait, headers, query)).toMatchObject({ kind: 'data', caseEtag: '"case-v15"' });
  expect(decodeResponse(path, 'get', 200, wait, headers, url)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, ordinary, headers, query)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, ordinary, headers, url)).toMatchObject({ kind: 'data', data: ordinary });
  expect(decodeResponse(path, 'get', 200, wait, { ...headers, etag: '"case-v15"' }, query)).not.toHaveProperty('caseEtag');
  expect(decodeResponse(path, 'get', 200, wait, { ...headers, ETag: 'W/"case-v15"' }, query)).not.toHaveProperty('caseEtag');
});

test('only an explicit A2001 source choice query can return its projection', () => {
  const path = '/api/v1/me';
  const url = 'https://api.test.invalid/api/v1/me';
  const id = '00000000-0000-4000-8000-000000000001';
  const selected = url + '?view=DATA_REQUEST_A2001_SOURCE_CHOICES&caseId=' + id;
  const identity = { account: { id, status: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' },
    person: { id, createdAt: '2026-01-01T00:00:00Z' } };
  const projection = { ...identity, dataRequestSourceChoices: { items: [], hasUnavailableSource: false, nextCursor: null } };
  const headers = { 'Content-Type': 'application/json' };
  expect(decodeResponse(path, 'get', 200, projection, headers, selected)).toMatchObject({ kind: 'data', data: projection });
  expect(decodeResponse(path, 'get', 200, projection, headers, url)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, projection, headers, url + '?view=DATA_REQUEST_RECEIPTS')).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, identity, headers, selected)).toEqual({ kind: 'invalid' });
});

test('pairs the submitted data request with its own receipt on creation and replay', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const at = '2026-12-13T05:00:00.000Z';
  const deletion = { type: 'DELETE', scope: { kind: 'OWN_DIALOGUE_MESSAGE', caseId: id, messageId: id } };
  const download = { type: 'EXPORT', scope: { kind: 'OWN_CONFIRMED_RETURN', caseId: id,
    expectedCaseVersion: 4, confirmedReturn: { state: 'SCHEDULED', dueAt: at, timezone: 'Asia/Shanghai' } } };
  const pending = { id, type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE', submittedAt: at, statusAtSubmission: 'PENDING' };
  const ready = { id, type: 'EXPORT', scopeKind: 'OWN_CONFIRMED_RETURN', status: 'READY', expiresAt: at };
  for (const statusCode of [200, 201]) {
    for (const body of [deletion, download]) {
      for (const receipt of [pending, ready]) {
        const result = decodeResponse('/api/v1/data-requests', 'post', statusCode, JSON.stringify(receipt),
          { 'content-type': 'application/json' }, undefined, JSON.stringify(body));
        if (body.type === receipt.type) expect(result).toMatchObject({ kind: 'data', status: statusCode, data: receipt });
        else expect(result).toEqual({ kind: 'invalid' });
      }
    }
  }
});

test('A4011 private feedback requires its exact node, view, version and private response', () => {
  const path = '/api/v1/cases/{id}/scene/nodes/{nodeCode}';
  const id = '12345678-1234-4567-8123-123456789abc';
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' };
  const base = '/api/v1/cases/' + id + '/scene/nodes/A4011';
  const url = base + '?view=OWN_EXECUTION_FEEDBACK&contractVersionId=' + id + '&contractVersion=1';
  const body = { contractVersionId: id, contractVersion: 1, items: [] };
  expect(decodeResponse(path, 'get', 200, body, headers, url)).toMatchObject({ kind: 'data', data: body });
  for (const wrong of [base, url.replace('A4011', 'A4012'), url + '&contractVersion=1',
    url.replace('OWN_EXECUTION_FEEDBACK', 'OTHER'), url.replace('Id=1', 'Id=2'), url.replace('Version=1', 'Version=2')]) {
    expect(decodeResponse(path, 'get', 200, body, headers, wrong)).toEqual({ kind: 'invalid' });
  }
  expect(decodeResponse(path, 'get', 200, body, { 'Content-Type': 'application/json' }, url)).toEqual({ kind: 'invalid' });
  expect(decodeResponse(path, 'get', 200, { ...body, contractVersion: 0 }, headers,
    url.replace('Version=1', 'Version=0'))).toEqual({ kind: 'invalid' });
});

test('verified deletion progress stays separate from pending receipts and claim projection', () => {
  const path = '/api/v1/data-requests/{id}';
  const headers = { 'Content-Type': 'application/json' };
  const time = '2026-12-14T00:00:00.000000Z';
  const body = { id: '12345678-1234-4567-8123-123456789abc', type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE',
    submittedAt: time, verifiedAt: time, onlineDueAt: '2026-12-15T00:00:00.000000Z', pendingCategories: ['SOURCE'] };
  const url = '/api/v1/data-requests/' + body.id;
  const selected = url + '?view=SCOPE_REVIEW_CLAIM';
  for (const status of ['IN_PROGRESS', 'PARTIAL', 'FAILED']) {
    const progress = { ...body, status };
    const claimed = { ...progress, scopeReviewClaim: { claimedAt: time } };
    expect(decodeResponse(path, 'get', 200, progress, headers, url)).toMatchObject({ kind: 'progress', data: progress });
    expect(decodeResponse(path, 'get', 200, claimed, headers, selected)).toMatchObject({ kind: 'progress', data: claimed });
    expect(decodeResponse(path, 'get', 200, claimed, headers, url)).toEqual({ kind: 'invalid' });
    expect(decodeResponse(path, 'get', 200, progress, headers, selected)).toEqual({ kind: 'invalid' });
  }
});

test('separates maintenance discovery and exact detail with independent strong ETags', () => {
  const path = '/api/v1/cases/{id}/reviews';
  const url = 'https://api.test.invalid/api/v1/cases/1/reviews?view=';
  const planVersionId = '00000000-0000-4000-8000-000000000001';
  const id = '00000000-0000-4000-8000-000000000002';
  const date = '2026-12-10T01:02:03.123456Z';
  const history = { planVersionId, items: [{ id, version: 2, completedAt: date, state: 'COMPLETED_BASIS_EXPIRED' }] };
  const record = { id, version: 1, review: { id, version: 2 }, planVersionId, caseVersion: 16, enteredAt: date,
    stableConditions: ['稳定情况'], retainedPractices: ['保留做法'], checkpoints: [date],
    relapseSignals: ['再次出现'], reentryConditions: ['重新联系'] };
  const discover = url + 'FULL_HISTORY';
  const detail = url + 'MAINTENANCE&planVersionId=' + planVersionId;
  const headers = { 'Content-Type': 'application/json' };
  for (const [body, query, tag] of [[history, discover, '"case-v15"'], [record, detail, '"case-v16"']]) {
    expect(decodeResponse(path, 'get', 200, body, { ...headers, ETag: tag }, query)).toMatchObject({ kind: 'data', caseEtag: tag, data: body });
    for (const tags of [{}, { ETag: 'W/' + tag }, { ETag: tag, etag: tag }]) {
      expect(decodeResponse(path, 'get', 200, body, { ...headers, ...tags }, query)).not.toHaveProperty('caseEtag');
    }
  }
  expect(decodeResponse(path, 'get', 200, history, { ...headers, ETag: '"case-v15"' }, discover + '&planVersionId=' + planVersionId)).not.toHaveProperty('caseEtag');
  for (const [body, query] of [[history, detail], [record, discover], [record, url + 'MAINTENANCE'],
    [record, detail + '&planVersionId=' + id], [{ ...record, planVersionId: id }, detail]]) {
    expect(decodeResponse(path, 'get', 200, body, headers, query)).toEqual({ kind: 'invalid' });
  }
});

test('protection observations only disclose the requested case with a strong version and the exact view', () => {
  const path = '/api/v1/cases/{id}/reviews';
  const caseId = '00000000-0000-4000-8000-000000000001';
  const planVersionId = '00000000-0000-4000-8000-000000000002';
  const view = 'REVIEW_PROTECTION_OBSERVATIONS';
  const url = 'https://api.test.invalid/api/v1/cases/' + caseId + '/reviews?view=' + view;
  const headers = { 'Content-Type': 'application/json', ETag: '"case-v16"' };
  const data = { view, state: 'AVAILABLE', caseId, caseVersion: 16, planVersionId,
    review: { id: '00000000-0000-4000-8000-000000000003', version: 1 },
    goal: { id: '00000000-0000-4000-8000-000000000004', version: 2 },
    conditions: [{ conditionIndex: 0, definitionRef: 'a'.repeat(64), condition: '条件', observationMethod: '记录',
      input: { valueType: 'BOOLEAN', valueStates: ['KNOWN', 'UNKNOWN'], occurredTimeStates: ['KNOWN', 'UNKNOWN'] },
      choices: [] }] };
  for (const body of [data, { view, state: 'UNAVAILABLE' }]) {
    expect(decodeResponse(path, 'get', 200, body, headers, url)).toMatchObject({ kind: 'data', data: body, caseEtag: headers.ETag });
    for (const ETag of [undefined, 'W/"case-v16"']) {
      expect(decodeResponse(path, 'get', 200, body, { ...headers, ETag }, url)).toEqual({ kind: 'invalid' });
    }
  }
  for (const body of [{ ...data, caseId: planVersionId }, { ...data, caseVersion: 17 }, { ...data, conditions: [] },
    { ...data, state: 'UNAVAILABLE' }, { planVersionId, items: [] }]) {
    expect(decodeResponse(path, 'get', 200, body, headers, url)).toEqual({ kind: 'invalid' });
  }
  expect(decodeResponse(path, 'get', 200, data, headers, url + '&planVersionId=' + planVersionId)).toEqual({ kind: 'invalid' });
});

test('recording a protection observation binds the original condition and leaves the case version unchanged', () => {
  const path = '/api/v1/cases/{id}/reviews';
  const caseId = '00000000-0000-4000-8000-000000000001';
  const url = 'https://api.test.invalid/api/v1/cases/' + caseId + '/reviews';
  const headers = { 'Content-Type': 'application/json', ETag: '"case-v16"' };
  const target = { operation: 'RECORD_REVIEW_PROTECTION_OBSERVATION', planVersionId: '00000000-0000-4000-8000-000000000002',
    review: { id: '00000000-0000-4000-8000-000000000003', version: 1 },
    goal: { id: '00000000-0000-4000-8000-000000000004', version: 2 }, conditionIndex: 0, definitionRef: 'a'.repeat(64) };
  const sent = JSON.stringify({ ...target, occurredTimeState: 'UNKNOWN', occurredAt: null, value: { state: 'UNKNOWN' } });
  const receipt = { ...target, caseId, caseVersion: 16, recordedAt: '2026-12-10T01:02:03.123456Z',
    sourceRef: { type: 'OBSERVATION', id: '00000000-0000-4000-8000-000000000005' } };
  expect(decodeResponse(path, 'post', 200, receipt, headers, url, sent, false, headers.ETag))
    .toMatchObject({ kind: 'data', data: receipt, caseEtag: headers.ETag });
  for (const mismatch of [{ conditionIndex: 1 }, { definitionRef: 'b'.repeat(64) }, { goal: { ...target.goal, version: 3 } },
    { sourceRef: { ...receipt.sourceRef, type: 'ASSERTION' } }]) {
    expect(decodeResponse(path, 'post', 200, { ...receipt, ...mismatch }, headers, url, sent, false, headers.ETag))
      .toEqual({ kind: 'invalid' });
  }
  expect(decodeResponse(path, 'post', 200, receipt, headers, url, sent, false, '"case-v15"')).toEqual({ kind: 'invalid' });
});

test('maintenance receipt binds review v2 and advances exactly one version from the original If-Match', () => {
  const path = '/api/v1/cases/{id}/reviews';
  const url = 'https://api.test.invalid/api/v1/cases/00000000-0000-4000-8000-000000000001/reviews';
  const planVersionId = '00000000-0000-4000-8000-000000000002';
  const review = { id: '00000000-0000-4000-8000-000000000003', version: 1 };
  const sent = JSON.stringify({ operation: 'ENTER_MAINTENANCE', planVersionId, review,
    sourceRefs: [{ type: 'OBSERVATION', id: '00000000-0000-4000-8000-000000000005' }] });
  const enteredAt = '2026-12-10T01:02:03.123456Z';
  const receipt = { id: '00000000-0000-4000-8000-000000000006', version: 1, review: { id: review.id, version: 2 },
    planVersionId, caseVersion: 17, enteredAt, stableConditions: ['稳定情况'], retainedPractices: ['保留做法'],
    checkpoints: [enteredAt], relapseSignals: ['再次出现'], reentryConditions: ['重新联系'] };
  const headers = { 'Content-Type': 'application/json', ETag: '"case-v17"' };
  expect(decodeResponse(path, 'post', 200, receipt, headers, url, sent, false, '"case-v16"'))
    .toMatchObject({ kind: 'data', data: receipt, caseEtag: headers.ETag });
  for (const prior of ['"case-v15"', '"case-v17"', '"case-v18"']) {
    expect(decodeResponse(path, 'post', 200, receipt, headers, url, sent, false, prior)).toEqual({ kind: 'invalid' });
  }
  expect(decodeResponse(path, 'post', 200, { ...receipt, review }, headers, url, sent, false, '"case-v16"'))
    .toEqual({ kind: 'invalid' });
});

test('A2001 model consent is separate from guardian consent', () => {
  const path = '/api/v1/consents';
  const revoke = '/api/v1/consents/{id}/revoke';
  const purpose = 'A2001_MODEL_PROCESSING';
  const caseId = '00000000-0000-4000-8000-000000000001';
  const decisionId = '00000000-0000-4000-8000-000000000002';
  const nodeId = '00000000-0000-4000-8000-000000000003';
  const visitId = '00000000-0000-4000-8000-000000000004';
  const scope = { purpose, caseId, caseVersion: 7, nodeId, visitId, questionVersion: 'q1', scenePackageVersion: 's1' };
  const basis = { noticeVersion: 'n1', noticeHash: 'a'.repeat(64), policyVersion: 'p1' };
  const decidedAt = '2026-12-15T02:00:00Z';
  const notice = { ...basis, noticeText: '告知', purposeText: '本次用途', category: 'OWN_SINGLE_FIRST_ANSWER',
    processor: '处理者', destination: '去向', withdrawalPath: '撤回入口', withdrawalEffect: '撤回影响',
    validFrom: '2026-12-01T02:00:00Z', validUntil: '2027-01-01T02:00:00Z' };
  const record = { ...scope, ...basis, decision: 'GRANTED', decisionId, version: 1, decidedAt };
  const model = { scope, familyId: '00000000-0000-4000-8000-000000000005',
    accountId: '00000000-0000-4000-8000-000000000006', personId: '00000000-0000-4000-8000-000000000007',
    notice, record, canChoose: true, canRevoke: true, revoked: false, effective: true };
  const management = { items: [], consentAdministrationRecovery: { scope: 'GUARDIAN_CONSENT_ADMINISTRATION',
    completeness: 'NOT_A_FAMILY_ROSTER', subjects: [] } };
  const url = 'https://api.test.invalid' + path;
  const current = url + '?purpose=' + purpose + '&caseId=' + caseId;
  const history = current + '&view=OWN_A2001_DECISIONS';
  const headers = { 'Content-Type': 'application/json' };
  const item = { caseId, caseVersion: scope.caseVersion, nodeId, visitId, questionVersion: scope.questionVersion,
    scenePackageVersion: scope.scenePackageVersion, decisionId, version: 1, decision: 'GRANTED', decidedAt: '2026-12-15T02:00:00.123456Z',
    noticeVersion: basis.noticeVersion, policyVersion: basis.policyVersion, isChainHead: false, revokedBySuccessor: true };
  for (const [target, data] of [[url, management], [current, model], [current + '&decisionId=' + decisionId, model],
    [history, { items: [] }], [history, { items: [item] }]]) {
    expect(decodeResponse(path, 'get', 200, data, headers, target)).toMatchObject({ kind: 'data', data });
  }
  for (const [target, data] of [[url, { items: [] }], [current, { items: [] }], [history, management],
    [history, model], [history, { items: [{ ...item, caseId: nodeId }] }], [history, { items: [{ ...item, decidedAt }] }],
    [current, { ...model, record: { ...record, visitId: nodeId } }]]) {
    expect(decodeResponse(path, 'get', 200, data, headers, target)).toEqual({ kind: 'invalid' });
  }
  for (const decision of ['GRANTED', 'DECLINED']) {
    const body = JSON.stringify({ ...scope, ...basis, decision, expectedDecisionId: null, expectedVersion: null });
    const receipt = { ...record, decision };
    expect(decodeResponse(path, 'post', 201, receipt, headers, url, body)).toMatchObject({ kind: 'data', data: receipt });
    for (const mismatch of [{ caseVersion: 8 }, { visitId: nodeId }, { policyVersion: 'p2' },
      { noticeHash: 'b'.repeat(64) }, { scenePackageVersion: 's2' }, { decision: decision === 'GRANTED' ? 'DECLINED' : 'GRANTED' }]) {
      expect(decodeResponse(path, 'post', 201, { ...receipt, ...mismatch }, headers, url, body)).toEqual({ kind: 'invalid' });
    }
  }
  const revoked = { ...record, decision: 'REVOKED', version: 2 };
  const withdrawal = JSON.stringify({ purpose, caseId, expectedVersion: 1 });
  expect(decodeResponse(revoke, 'post', 200, revoked, headers, url + '/' + decisionId + '/revoke', withdrawal))
    .toMatchObject({ kind: 'data', data: revoked });
});

describe('published integration projections bind real response shapes to their requested read', () => {
  test('035 keeps both legal empty lists while distinguishing nonempty rows on the same case',()=>{
    const id='12345678-1234-4567-8123-123456789abc', stamp='2026-12-26T01:02:03.123456Z',
      h={'content-type':'application/json','cache-control':'private, no-store'},
      unsafe={'content-type':'application/json','cache-control':'public, no-store'},
      source='https://fixture.invalid/api/v1';
    const other='22345678-1234-4567-8123-123456789abc';
    const staff='/api/v1/staff/cases/{id}/referrals', ordinaryStaff=source+'/staff/cases/'+id+'/referrals';
  const service={referralId:id,status:'ACCEPTED',version:1,serviceLabel:'Service B',
    contactEvents:[{occurredAt:stamp,description:'synthetic',evidenceRef:{sourceId:'S',recordId:'R',recordVersion:'1'}}]};
  const ordinary={referralId:id,status:'ACCEPTED',version:1,recordedAt:stamp};
    const select=ordinaryStaff+'?view=CONTACT_SELECTION';
    for(const [url,items,result] of [[ordinaryStaff,[ordinary],'data'],[select,[service],'data'],[ordinaryStaff,[service],'invalid'],
      [select,[ordinary],'invalid'],[ordinaryStaff,[],'data'],[select,[],'data'],[select,[service,ordinary],'invalid']]) {
      expect(decodeResponse(staff,'get',200,{caseId:id,items},h,url).kind).toBe(result);
    }
    expect(decodeResponse(staff,'get',200,{caseId:other,items:[]},h,select).kind).toBe('invalid');
    expect(decodeResponse(staff,'get',200,{caseId:id,items:[]},h,select+'&view=CONTACT_SELECTION').kind).toBe('invalid');
    expect(decodeResponse(staff,'get',200,{caseId:id,items:[]},unsafe,select).kind).toBe('invalid');
  });
  test('owner export history and original receipt exclude legacy identity, foreign ids and false readiness',()=>{
    const id='12345678-1234-4567-8123-123456789abc', stamp='2026-12-26T01:02:03.123456Z',
      h={'content-type':'application/json','cache-control':'private, no-store'},
      unsafe={'content-type':'application/json','cache-control':'public, no-store'},
      source='https://fixture.invalid/api/v1';
    const other='22345678-1234-4567-8123-123456789abc';
    const detail='/api/v1/data-requests/{id}', me='/api/v1/me', history=source+'/data-requests/'+id+'?scopeKind=OWN_CONFIRMED_RETURN',
      receiptList=source+'/me?view=DATA_REQUEST_RECEIPTS', list=receiptList+'&scopeKind=OWN_CONFIRMED_RETURN';
    const item={id,type:'EXPORT',scopeKind:'OWN_CONFIRMED_RETURN',submittedAt:stamp};
    const show={dataRequestReceipts:{items:[item],nextCursor:null}};
    expect(decodeResponse(me,'get',200,show,h,list).kind).toBe('data');
    expect(decodeResponse(me,'get',200,show,h,receiptList).kind).toBe('invalid');
    expect(decodeResponse(me,'get',200,show,h,list+'&cursor=one%26two').kind).toBe('data');
    expect(decodeResponse(me,'get',200,show,h,list+'&scopeKind=OWN_CONFIRMED_RETURN').kind).toBe('invalid');
    expect(decodeResponse(me,'get',200,show,unsafe,list).kind).toBe('invalid');
    const ready={...item,availability:'READY',expiresAt:stamp}, unavailable={...item,availability:'UNAVAILABLE'};
    expect(decodeResponse(detail,'get',200,ready,h,history).kind).toBe('data');
    expect(decodeResponse(detail,'get',200,{...item,availability:'READY'},h,history).kind).toBe('invalid');
    expect(decodeResponse(detail,'get',200,unavailable,h,history).kind).toBe('data');
    expect(decodeResponse(detail,'get',200,{...unavailable,expiresAt:stamp},h,history).kind).toBe('invalid');
    expect(decodeResponse(detail,'get',200,{...unavailable,id:other},h,history).kind).toBe('invalid');
    expect(decodeResponse(detail,'get',200,unavailable,h,source+'/data-requests/'+id).kind).toBe('invalid');
    expect(decodeResponse(detail,'get',200,unavailable,h,history+'&view=SCOPE_REVIEW_CLAIM').kind).toBe('invalid');
    expect(decodeResponse(detail,'get',401,{code:'UNAUTHENTICATED',message:'expired'},h,history).kind).toBe('http');
  });
  test('historical problem, after-advice and resumed schedules are not ordinary projections',()=>{
    const id='12345678-1234-4567-8123-123456789abc', stamp='2026-12-26T01:02:03.123456Z',
      h={'content-type':'application/json','cache-control':'private, no-store'},
      unsafe={'content-type':'application/json','cache-control':'public, no-store'},
      source='https://fixture.invalid/api/v1';
    const formulation='/api/v1/cases/{id}/problem-formulations/current',scene='/api/v1/cases/{id}/scene',
      follow='/api/v1/cases/{id}/followups', hidden={sourceDisclosure:'HIDDEN'}, stopped={status:'UNAVAILABLE'};
    for(const [path,suffix,view,body] of [[formulation,'/problem-formulations/current','HISTORICAL_PRIMARY',hidden],[scene,'/scene','A2001_AFTER_ADVICE',stopped],
      [follow,'/followups','CURRENT_RESUMED_RETURN',{view:'CURRENT_RESUMED_RETURN',state:'SCHEDULED',dueAt:stamp,
        timezone:'Asia/Kathmandu',trackingMode:'USER_INITIATED_RETURN'}]]) {
      const url=source+'/cases/'+id+suffix, q='?view='+view;
      expect(decodeResponse(path,'get',200,body,h,url+q).kind).toBe('data');
      expect(decodeResponse(path,'get',200,body,h,url).kind).toBe('invalid');
      expect(decodeResponse(path,'get',200,body,h,url+q+'&view='+view).kind).toBe('invalid');
      expect(decodeResponse(path,'get',200,body,unsafe,url+q).kind).toBe('invalid');
    }
    expect(decodeResponse(formulation,'get',200,{caseVersion:1,current:null},h,source+'/cases/'+id+'/problem-formulations/current?view=HISTORICAL_PRIMARY').kind).toBe('invalid');
    expect(decodeResponse(follow,'get',200,{view:'CURRENT_CONFIRMED_RETURN',state:'UNAVAILABLE'},h,source+'/cases/'+id+'/followups?view=CURRENT_RESUMED_RETURN').kind).toBe('invalid');
  });
});

test('the newly published recurrence source read requires its exact selector, response shape and no-store on every declared status', () => {
  const path='/api/v1/cases/{id}/recurrences', base='https://api.test.invalid/api/v1/cases/12345678-1234-4567-8123-123456789abc/recurrences',
    target=base+'?view=SOURCE', body={view:'SOURCE',sourceCaseId:'12345678-1234-4567-8123-123456789abd'},
    h={'content-type':'application/json','cache-control':'no-store'};
  expect(decodeResponse(path,'get',200,body,h,target)).toMatchObject({kind:'data',data:body});
  for(const url of [base,base+'?view=',base+'?view=OTHER',base+'?view=SOURCE&view=SOURCE',
    base+'?view=SOURCE&caseId=other',base+'?view=SOURCE#unexpected']) {
    expect(decodeResponse(path,'get',200,body,h,url)).toEqual({kind:'invalid'});
  }
  for(const payload of [{view:'OTHER',sourceCaseId:body.sourceCaseId},{view:'SOURCE'},
    {...body,caseId:body.sourceCaseId},{...body,sourceCaseId:'not-a-uuid'}]) {
    expect(decodeResponse(path,'get',200,payload,h,target)).toEqual({kind:'invalid'});
  }
  for (const headers of [{'content-type':'application/json'}, {...h,'cache-control':'public'},
    {...h,'Cache-Control':'no-store'}, {...h,'cache-control':'private, no-store'}]) {
    expect(decodeResponse(path,'get',200,body,headers,target)).toEqual({kind:'invalid'});
  }
  for(const status of [401,404,409,422,500,503]) {
    const error={code:status===404?'CASE_NOT_FOUND':'ERROR',message:'Unavailable'};
    expect(decodeResponse(path,'get',status,error,h,target)).toMatchObject({kind:'http',status,error});
    expect(decodeResponse(path,'get',status,error,{'content-type':'application/json'},target)).toEqual({kind:'invalid'});
  }
  expect(decodeResponse(path,'get',404,{code:'OTHER',message:'x'},h,target)).toEqual({kind:'invalid'});
  expect(decodeResponse(path,'get',201,body,h,target)).toEqual({kind:'invalid'});
});


describe('current own draft strict response and request contract', () => {
  function draftContractFixture() {
    const caseId = 'f0000000-0000-4000-8000-000000000004';
    const id = 'f0000000-0000-4000-8000-000000000009';
    const person = 'f0000000-0000-4000-8000-000000000002';
    const goal = { id: 'f0000000-0000-4000-8000-000000000005', version: 2 };
    const date = '2026-12-10T00:00:00Z';
    const formId = 'f0000000-0000-4000-8000-000000000006';
    const hash = 'b'.repeat(64);
    const draft = { caseId, caseVersion: 2, id, version: 1, contentHash: hash, predecessorPlanVersionId: null,
      planFormat: 'ACTION_PLAN', status: 'DRAFT', reviewState: 'NEEDS_REVIEW', ownerPersonId: person,
      intervention: { caseId, caseVersion: 2, goal, release: { definitionId: 'f0000000-0000-4000-8000-000000000007', definitionVersion: 1, contentHash: 'a'.repeat(64) },
        interventionInstanceId: 'f0000000-0000-4000-8000-000000000008', rationale: 'isolated rationale', reviewState: 'NEEDS_REVIEW' },
      goal: { goal, formulation: { id: formId, version: 1 }, baselineRefs: [], targetDescription: 'isolated goal', observationMethod: 'observe', observationWindow: 'window',
        protectiveConditions: ['isolated protection'], reviewPoint: 'review', reviewState: 'NEEDS_REVIEW' },
      rationale: 'isolated rationale', reviewAt: date, tasks: [{ ownerPersonId: person, action: 'isolated action', triggerOrCadence: 'at a time', observationMethod: 'observe', supportOrBarrierPlan: 'support', requiredCollaboratorPersonIds: [] }],
      followup: null, reviewConditions: [], adjustConditions: [], pauseConditions: [], safetyConditions: [], confirmation: null };
    const available = {state: 'AVAILABLE', caseId, id, version: 1, contentHash: hash};
    const unavailable = {state: 'UNAVAILABLE'};
    const locatorRoute = '/api/v1/cases/{id}/plans/current-draft';
    const detailRoute = '/api/v1/plans/{id}';
    const locatorUrl = 'https://api.test.invalid/api/v1/cases/' + caseId + '/plans/current-draft';
    const detailUrl = 'https://api.test.invalid/api/v1/plans/' + id;
    const strictUrl = detailUrl + '?view=CURRENT_DRAFT';
    const goodTag = '"case-v2"';
    const successHeaders = { 'Content-Type':'application/json', 'Cache-Control':'no-store' };
    return { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders };
  }
  test('both exact locator states expose the original strong Case ETag', () => {
    const { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders } = draftContractFixture();
    for (const body of [available,unavailable]) {
      expect(decodeResponse(locatorRoute,'get',200,body,{'Content-Type':'application/json','cAcHe-CoNtRoL':'no-store',eTaG:goodTag},locatorUrl))
        .toEqual({kind:'data',status:200,data:body,error:undefined,caseEtag:goodTag});
      for (const headers of [successHeaders,{...successHeaders,ETag:'W/'+goodTag},{...successHeaders,ETag:'"case-v0"'},
        {...successHeaders,ETag:goodTag+', '+goodTag},{...successHeaders,ETag:goodTag,etag:goodTag}]) {
        expect(decodeResponse(locatorRoute,'get',200,body,headers,locatorUrl)).toEqual({kind:'invalid'});
      }
    }
  });
  test('locator strict two-state union, Case resource correlation and no query', () => {
    const { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders } = draftContractFixture();
    for (const body of [{...available,caseId:person},{...unavailable,id},{...available,mayCreate:true},{state:'NO_HISTORY'},{...available,contentHash:'bad'}]) {
      expect(decodeResponse(locatorRoute,'get',200,body,{...successHeaders,ETag:goodTag},locatorUrl)).toEqual({kind:'invalid'});
    }
    expect(decodeResponse(locatorRoute,'get',200,{...available,caseId:caseId.toUpperCase()},{...successHeaders,ETag:goodTag},locatorUrl)).toMatchObject({kind:'data',caseEtag:goodTag});
    expect(decodeResponse(locatorRoute,'get',200,unavailable,{...successHeaders,ETag:goodTag},locatorUrl+'?view=CURRENT_DRAFT')).toEqual({kind:'invalid'});
  });
  test('strict detail preserves original DRAFT/NEEDS_REVIEW DTO and optional feasibility without ETag', () => {
    const { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders } = draftContractFixture();
    const feasibility={version:1,contentHash:hash,answer:'CAN_EXECUTE',outcome:'READY_TO_CONFIRM',reasonCodes:[],checkedAt:date};
    for (const body of [draft,{...draft,feasibility}]) {
      expect(decodeResponse(detailRoute,'get',200,body,successHeaders,strictUrl)).toEqual({kind:'data',status:200,data:body,error:undefined});
    }
    for (const body of [{...draft,id:person},{...draft,status:'ACTIVE'},{...draft,status:'PENDING_CONFIRMATION'},{...draft,confirmation:{actorPersonId:person,confirmedAt:date}}]) {
      expect(decodeResponse(detailRoute,'get',200,body,successHeaders,strictUrl)).toEqual({kind:'invalid'});
    }
  });
  test('only the explicit new reads enforce a single exact no-store header, preserving default history', () => {
    const { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders } = draftContractFixture();
    for (const headers of [{}, {'Cache-Control':'public,no-store'},{'Cache-Control':'no-cache'}, {'Cache-Control':'private, no-store'}, {'Cache-Control':'no-store','CACHE-CONTROL':'no-store'}]) {
      for (const [route,url,body] of [[locatorRoute,locatorUrl,available],[locatorRoute,locatorUrl,unavailable],[detailRoute,strictUrl,draft]]) {
        expect(decodeResponse(route,'get',200,body,{'Content-Type':'application/json',ETag:goodTag,...headers},url)).toEqual({kind:'invalid'});
      }
    }
    const historical={...draft,status:'SUPERSEDED'};
    expect(decodeResponse(detailRoute,'get',200,historical,{'Content-Type':'application/json'},detailUrl+'?legacy=unchanged')).toEqual({kind:'data',status:200,data:historical,error:undefined});
  });
  test('strict URL decoding rejects malformed, duplicate and mixed view instead of default fallback', () => {
    const { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders } = draftContractFixture();
    for (const suffix of ['?view=OTHER','?view=','?view','?view=%xx','?view=CURRENT_DRAFT&view=CURRENT_DRAFT','?view=CURRENT_DRAFT&other=one','?view=CURRENT_DRAFT#fragment']) {
      expect(decodeResponse(detailRoute,'get',200,draft,successHeaders,detailUrl+suffix)).toEqual({kind:'invalid'});
    }
    expect(decodeResponse(detailRoute,'get',200,draft,successHeaders,detailUrl+'?%76iew=CURRENT_DRAFT')).toMatchObject({kind:'data'});
    expect(decodeResponse(detailRoute,'get',200,draft,successHeaders,strictUrl,'{}')).toEqual({kind:'invalid'});
  });
  test('real HTTP errors are not UNAVAILABLE and never expose an error ETag', () => {
    const { caseId, id, person, hash, date, draft, available, unavailable, locatorRoute, detailRoute, locatorUrl, detailUrl, strictUrl, goodTag, successHeaders } = draftContractFixture();
    for (const [status,code] of [[401,'UNAUTHENTICATED'],[404,'CASE_NOT_FOUND'],[409,'STALE_CASE_VERSION'],[422,'VALIDATION_ERROR'],[500,'INTERNAL_ERROR']]) {
      for (const [route,url] of [[locatorRoute,locatorUrl],[detailRoute,strictUrl]]) {
        const body={code,message:'synthetic failure'};
        expect(decodeResponse(route,'get',status,body,{'Content-Type':'application/json',ETag:goodTag},url)).toEqual({kind:'http',status,data:undefined,error:body});
      }
    }
  });
});

describe('C3 current staff authority targets exact read contract', () => {
  function targetReadFixture() {
    const route = '/api/v1/staff/capability-grants/targets';
    const url = 'https://api.test.invalid' + route;
    const headers = {'Content-Type':'application/json', 'Cache-Control':'private, no-store'};
    const grant = {action:'GRANT',displayLabel:'合成岗位',grant:{accountId:'a0000000-0000-4000-8000-000000000001',personId:'a0000000-0000-4000-8000-000000000002',capability:'QUALITY_REVIEW',scope:'GLOBAL',validFrom:'2026-12-27T00:00:00Z',validUntil:null}};
    const revoke = {action:'REVOKE',displayLabel:'合成撤回项',grantId:'a0000000-0000-4000-8000-000000000003',capability:'PROFESSIONAL_REVIEW',scope:'CASE'};
    return {route,url,headers,grant,revoke};
  }
  test('strict authorized empty, grant and revoke choices accept only the exact semantic cache policy', () => {
    const {route,url,headers,grant,revoke} = targetReadFixture();
    for (const body of [{items:[]},{items:[grant,revoke]}]) {
      for (const field of ['private, no-store','no-store, private','PRIVATE,NO-STORE','\tNo-StOrE \t,\t PrIvAtE\t']) {
        expect(decodeResponse(route,'get',200,body,{'Content-Type':'application/json','cAcHe-CoNtRoL':field},url)).toEqual({kind:'data',status:200,data:body,error:undefined});
      }
    }
    const badHeaders = [{ 'Content-Type':'application/json' }, {...headers,'cache-control':'private, no-store'},
      {...headers,'Cache-Control':'private'}, {...headers,'Cache-Control':'no-store'}, {...headers,'Cache-Control':'private, no-store, public'},
      {...headers,'Cache-Control':'private, no-store, no-store'}, {...headers,'Cache-Control':'private="Set-Cookie", no-store'},
      {...headers,'Cache-Control':'private, no-store='}, {...headers,'Cache-Control':'private,,no-store'}, {...headers,'Cache-Control':'private,\u00a0no-store'},
      {...headers,'Cache-Control':'private,\nno-store'}, {...headers,'Cache-Control':'private, no-store, private, no-store'}];
    for (const invalid of badHeaders) {
      for (const body of [{items:[]},{items:[grant,revoke]}]) {
        expect(decodeResponse(route,'get',200,body,invalid,url)).toEqual({kind:'invalid'});
      }
    }
  });
  test('all six declared C3 failures remain actual HTTP errors with valid cache policy; bad cache is invalid', () => {
    const {route,url,headers} = targetReadFixture();
    for (const [status,code] of [[400,'VALIDATION_ERROR'],[401,'UNAUTHENTICATED'],[403,'FORBIDDEN'],[422,'VALIDATION_ERROR'],[500,'INTERNAL_ERROR'],[503,'DEPENDENCY_UNAVAILABLE']]) {
      const error={code,message:'synthetic failure'};
      expect(decodeResponse(route,'get',status,error,headers,url)).toEqual({kind:'http',status,data:undefined,error});
      expect(decodeResponse(route,'get',status,error,{'Content-Type':'application/json'},url)).toEqual({kind:'invalid'});
      expect(decodeResponse(route,'get',status,error,{...headers,'Cache-Control':'public,no-store'},url)).toEqual({kind:'invalid'});
    }
    expect(decodeResponse(route,'get',404,{code:'FORBIDDEN',message:'synthetic'},headers,url)).toEqual({kind:'invalid'});
  });
  test('C3 route receives exactly the authorized response schema and no query, fragment or body', () => {
    const {route,url,headers,grant,revoke} = targetReadFixture();
    for (const body of [{items:[],total:0},{items:[{...grant,displayLabel:'invalid\u202e'}]},{items:[{...revoke,unknown:true}]},{items:[revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke,revoke]}]) {
      expect(decodeResponse(route,'get',200,body,headers,url)).toEqual({kind:'invalid'});
    }
    expect(decodeResponse(route,'get',200,{items:[]},{'Content-Type':'text/plain','Cache-Control':'private, no-store'},url)).toEqual({kind:'invalid'});
    for (const malformed of [url+'?',url+'?after=x',url+'#x',url+'/', 'https://api.test.invalid/prefix'+route]) {
      expect(decodeResponse(route,'get',200,{items:[]},headers,malformed)).toEqual({kind:'invalid'});
    }
    expect(decodeResponse(route,'get',200,{items:[]},headers,url,'{}')).toEqual({kind:'invalid'});
  });
});

describe('038 staff work list response is selected by explicit request context',()=>{
  function verifiedListFixture(){return {
    route:'/api/v1/staff/cases/{caseId}/data-requests',
    url:'https://api.test.invalid/api/v1/staff/cases/29c54563-8ec1-4a8d-8577-fa3b43007412/data-requests',
    headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'},
    oldRow:{requestId:'021e3cab-54d5-45d0-a147-0dc45a06cd23',type:'DELETE',scopeKind:'OWN_DIALOGUE_MESSAGE',submittedAt:'2026-12-01T00:00:00.000001Z'},
    newRow:{requestId:'021e3cab-54d5-45d0-a147-0dc45a06cd23',status:'IN_PROGRESS',verifiedAt:'2026-12-01T00:00:00.000001Z',onlineDueAt:'2026-12-08T00:00:00.000001Z',pendingCategories:['SOURCE','EVIDENCE']},
  };}
  test('old default and claimed read keep the original exact legacy item, same cursor contract and cache behavior',()=>{
    const {route,url,oldRow}=verifiedListFixture();const body={items:[oldRow],nextCursor:'opaque-legacy'};
    for(const query of ['','?view=MY_CLAIMED_PENDING_SCOPE&cursor=opaque%2Flegacy','?cursor=old']){
      expect(decodeResponse(route,'get',200,body,{'Content-Type':'application/json'},url+query)).toEqual({kind:'data',status:200,data:body,error:undefined});
    }
  });
  test('new verified read retains true five fields, exact status and real six-decimal timestamps',()=>{
    const {route,url,headers,newRow}=verifiedListFixture();
    for(const status of ['IN_PROGRESS','PARTIAL','FAILED']){
      const body={items:[{...newRow,status}],nextCursor:'vp1.a1_2-B'};
      expect(decodeResponse(route,'get',200,body,headers,url+'?view=MY_VERIFIED_PENDING_PROCESSING&cursor=vp1.boundary')).toEqual({kind:'data',status:200,data:body,error:undefined});
    }
  });
  test('all three empty views work, but new empty page cannot borrow legacy cursor schema',()=>{
    const {route,url,headers}=verifiedListFixture();const body={items:[],nextCursor:null};
    for(const suffix of ['','?view=MY_CLAIMED_PENDING_SCOPE','?view=MY_VERIFIED_PENDING_PROCESSING'])
      expect(decodeResponse(route,'get',200,body,headers,url+suffix)).toEqual({kind:'data',status:200,data:body,error:undefined});
    const legacyEmpty={items:[],nextCursor:'legacy-cursor'};
    expect(decodeResponse(route,'get',200,legacyEmpty,headers,url)).toEqual({kind:'data',status:200,data:legacyEmpty,error:undefined});
    expect(decodeResponse(route,'get',200,legacyEmpty,headers,url+'?view=MY_VERIFIED_PENDING_PROCESSING')).toEqual({kind:'invalid'});
  });
  test('legacy and verified nonempty and mixed pages cannot substitute for one another',()=>{
    const {route,url,headers,oldRow,newRow}=verifiedListFixture();
    for(const suffix of ['','?view=MY_CLAIMED_PENDING_SCOPE'])
      expect(decodeResponse(route,'get',200,{items:[newRow],nextCursor:null},headers,url+suffix)).toEqual({kind:'invalid'});
    expect(decodeResponse(route,'get',200,{items:[oldRow],nextCursor:null},headers,url+'?view=MY_VERIFIED_PENDING_PROCESSING')).toEqual({kind:'invalid'});
    for(const suffix of ['','?view=MY_CLAIMED_PENDING_SCOPE','?view=MY_VERIFIED_PENDING_PROCESSING'])
      expect(decodeResponse(route,'get',200,{items:[oldRow,newRow],nextCursor:null},headers,url+suffix)).toEqual({kind:'invalid'});
  });
  test('new exact response rejects inappropriate fields, wrong status/time/case, category order, duplicate row and bad cursor',()=>{
    const {route,url,headers,newRow}=verifiedListFixture();
    const invalid=[
      {items:[{...newRow,caseId:'wrong'}],nextCursor:null},
      {items:[{...newRow,body:'no'}],nextCursor:null},
      {items:[{...newRow,status:'COMPLETE'}],nextCursor:null},
      {items:[{...newRow,requestId:'not-a-uuid'}],nextCursor:null},
      {items:[{...newRow,verifiedAt:'2026-12-01T00:00:00.001Z'}],nextCursor:null},
      {items:[{...newRow,onlineDueAt:'2026-02-30T00:00:00.000001Z'}],nextCursor:null},
      {items:[{...newRow,pendingCategories:[]}],nextCursor:null},
      {items:[{...newRow,pendingCategories:['SOURCE','SOURCE']}],nextCursor:null},
      {items:[{...newRow,pendingCategories:['EVIDENCE','SOURCE']}],nextCursor:null},
      {items:[{...newRow,pendingCategories:['INVALID']}],nextCursor:null},
      {items:[newRow,newRow],nextCursor:null},
      {items:[newRow],nextCursor:'old-not-vp1'},
      {items:[newRow],nextCursor:'vp1.a='},
      {items:[newRow],nextCursor:'vp1.a\n'},
      {items:[newRow],nextCursor:null,type:'DELETE'},
    ];
    for(const body of invalid) expect(decodeResponse(route,'get',200,body,headers,url+'?view=MY_VERIFIED_PENDING_PROCESSING')).toEqual({kind:'invalid'});
  });
  test('exact private/no-store is scoped to the new view for every declared status',()=>{
    const {route,url,newRow}=verifiedListFixture();
    for(const status of [200,401,404,422,500,503]){
      const body=status===200?{items:[newRow],nextCursor:null}:{code:'SYNTHETIC',message:'Synthetic error'};
      const expected=status===200?{kind:'data',status,data:body,error:undefined}:{kind:'http',status,data:undefined,error:body};
      for(const cache of ['private, no-store',' No-Store,\tPRIVATE '])
        expect(decodeResponse(route,'get',status,body,{'Content-Type':'application/json','Cache-Control':cache},url+'?view=MY_VERIFIED_PENDING_PROCESSING')).toEqual(expected);
      for(const invalid of [{'Content-Type':'application/json'},{'Content-Type':'application/json','Cache-Control':'private,no-store,public'},{'Content-Type':'application/json','Cache-Control':'private,no-store,no-store'},{'Content-Type':'application/json','Cache-Control':'private,no-store=1'},{'Content-Type':'application/json','Cache-Control':'private,no-store','cache-control':'private,no-store'}])
        expect(decodeResponse(route,'get',status,body,invalid,url+'?view=MY_VERIFIED_PENDING_PROCESSING')).toEqual({kind:'invalid'});
    }
  });
  test('new decoder rejects wrong Case route UUID, repeated or unknown selector/query, fragment, or data body',()=>{
    const {route,url,headers,newRow}=verifiedListFixture();const body={items:[newRow],nextCursor:null};
    for(const invalid of [url+'?view=MY_VERIFIED_PENDING_PROCESSING&view=MY_VERIFIED_PENDING_PROCESSING',url+'?view=MY_VERIFIED_PENDING_PROCESSING&status=FAILED',url+'?view=MY_VERIFIED_PENDING_PROCESSING#x',url+'?view=MY_VERIFIED_PENDING_PROCESSING&cursor=old', url+'/wrong?view=MY_VERIFIED_PENDING_PROCESSING','https://api.test.invalid/api/v1/staff/cases/29c54563-8ec1-0a8d-8577-fa3b43007412/data-requests?view=MY_VERIFIED_PENDING_PROCESSING','https://api.test.invalid/api/v1/staff/cases/FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF/data-requests?view=MY_VERIFIED_PENDING_PROCESSING','https://api.test.invalid/api/v1/staff/cases/fFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF/data-requests?view=MY_VERIFIED_PENDING_PROCESSING'])
      expect(decodeResponse(route,'get',200,body,headers,invalid)).toEqual({kind:'invalid'});
    expect(decodeResponse(route,'get',200,body,headers,url+'?view=MY_VERIFIED_PENDING_PROCESSING','{}')).toEqual({kind:'invalid'});
  });
});


describe('U07 explicit first-goal baseline original receipt', () => {
  function baselineFixture() {
    const caseId='29c54563-8ec1-4a8d-8577-fa3b43007412', formId='021e3cab-54d5-45d0-a147-0dc45a06cd23',
      messageId='6677d2be-6e5e-43c5-9ded-6ae860fceec2', date='2026-12-01T00:00:00.000001Z', content='  合成原话  ';
    const read='/api/v1/cases/{id}/messages/first-goal-baseline-receipt',write='/api/v1/cases/{id}/messages';
    const writeUrl='https://api.test.invalid/api/v1/cases/'+caseId+'/messages';
    const readUrl=writeUrl+'/first-goal-baseline-receipt';
    const available={state:'AVAILABLE',caseId,caseVersion:5,formulationId:formId,formulationVersion:3,messageId,recordedAt:date,content};
    const unavailable={state:'UNAVAILABLE'}, record={id:messageId,caseId,recordedAt:date};
    const marked={mode:'FIRST_GOAL_BASELINE',expectedCaseVersion:5,formulationId:formId,formulationVersion:3,content};
    const dialogue={message_id:messageId,run_id:formId,persisted:true,state:'FAILED',error_code:'DIALOGUE_RUNTIME_UNAVAILABLE'};
    const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
    return {caseId,formId,read,write,readUrl,writeUrl,available,unavailable,record,marked,dialogue,headers};
  }
  test('new receipt retains two exact responses and the unedited original content', () => {
    const {read,readUrl,available,unavailable,headers}=baselineFixture();
    for (const data of [available,unavailable,{...available,caseId:available.caseId.toUpperCase()}]) {
      expect(decodeResponse(read,'get',200,data,headers,readUrl)).toEqual({kind:'data',status:200,data,error:undefined});
    }
  });
  test('receipt must correspond to requested Case and exact available or unavailable state', () => {
    const {read,readUrl,available,unavailable,formId,headers}=baselineFixture();
    for (const data of [{...available,caseId:formId},{...unavailable,content:'合成'},{...available,caseVersion:0},
      {...available,formulationVersion:2147483648},{...available,content:'  '},{...available,content:'文'.repeat(8001)}]) {
      expect(decodeResponse(read,'get',200,data,headers,readUrl)).toEqual({kind:'invalid'});
    }
    expect(decodeResponse(read,'get',200,unavailable,headers,readUrl+'?view=other')).toEqual({kind:'invalid'});
  });
  test('both receipt states require no-store without a Case ETag', () => {
    const {read,readUrl,available,unavailable,headers}=baselineFixture();
    for (const data of [available,unavailable]) {
      for (const invalid of [{'Content-Type':'application/json'},{...headers,'Cache-Control':'private, no-store'},
        {...headers,'Cache-Control':'no-cache'},{...headers,ETag:'"case-v5"'}]) {
        expect(decodeResponse(read,'get',200,data,invalid,readUrl)).toEqual({kind:'invalid'});
      }
      expect(decodeResponse(read,'get',200,data,{'Content-Type':'application/json','CaChE-CoNtRoL':' 	NO-STORE	'},readUrl)).toMatchObject({kind:'data'});
    }
  });
  test('actual declared receipt errors are not unavailable, and malformed case retains a real 404', () => {
    const {read,readUrl,caseId,headers}=baselineFixture();
    for (const [status,code] of [[401,'UNAUTHENTICATED'],[404,'CASE_NOT_FOUND'],[409,'CASE_PHASE_CONFLICT'],[422,'VALIDATION_ERROR'],[500,'INTERNAL_ERROR']]) {
      const error={code,message:'synthetic failure'};
      expect(decodeResponse(read,'get',status,error,headers,readUrl)).toEqual({kind:'http',status,data:undefined,error});
    }
    const error={code:'CASE_NOT_FOUND',message:'synthetic failure'};
    expect(decodeResponse(read,'get',404,error,headers,readUrl.replace(caseId,'unknown-case'))).toEqual({kind:'http',status:404,data:undefined,error});
  });
  test('marked POST success is the exact original record, not a dialogue receipt or another Case', () => {
    const {write,writeUrl,record,marked,formId,dialogue,headers}=baselineFixture();
    const sent=JSON.stringify(marked);
    expect(decodeResponse(write,'post',201,record,headers,writeUrl,sent)).toEqual({kind:'data',status:201,data:record,error:undefined});
    for (const data of [dialogue,{...record,caseId:formId},{...record,content:marked.content}]) {
      expect(decodeResponse(write,'post',201,data,headers,writeUrl,sent)).toEqual({kind:'invalid'});
    }
    for (const wrong of [{'Content-Type':'application/json'},{...headers,Location:'/api/v1/ai-runs/'+formId}]) {
      expect(decodeResponse(write,'post',201,record,wrong,writeUrl,sent)).toEqual({kind:'invalid'});
    }
  });
  test('ordinary messages preserve both original receipt shapes and existing declared error semantics', () => {
    const {write,writeUrl,record,dialogue,marked,formId}=baselineFixture();
    const plain={'Content-Type':'application/json'};
    for (const mode of [{content:'合成'},{mode:'INITIAL_PROBLEM_STATEMENT',content:'合成',expectedCaseVersion:1,source:'SELF_STATEMENT',submission:{kind:'CASE_SCOPED'}},
      {mode:'DIALOGUE',content:'合成'}]) {
      const data=mode.mode==='DIALOGUE'?dialogue:record;
      expect(decodeResponse(write,'post',201,data,plain,writeUrl,JSON.stringify(mode))).toEqual({kind:'data',status:201,data,error:undefined});
    }
    const error={code:'CASE_PHASE_CONFLICT',message:'synthetic failure'};
    expect(decodeResponse(write,'post',409,error,plain,writeUrl,JSON.stringify(marked))).toEqual({kind:'http',status:409,data:undefined,error});
  });
});


describe('staff historically released versions exact read', () => {
  const route='/api/v1/staff/professional-knowledge/released-versions';
  const headers={'Content-Type':'application/json','Cache-Control':'private, no-store'};
  const empty={reviewEligibility:'NOT_ASSESSED',items:[],nextAfter:null};
  const row={versionId:'00000000-0000-4000-8000-000000000001',semanticVersion:'1.2.3',revision:1,lifecycleStatus:'SUPERSEDED',
    reviewState:'NEEDS_REVIEW',validityState:'UNKNOWN',releasedAt:'2026-12-01T12:00:00.000Z',updatedAt:'2026-12-27T08:00:00.000Z'};
  test('accepts actual first and following metadata pages through generated schema', () => {
    expect(decodeResponse(route,'get',200,empty,headers,route)).toEqual({kind:'data',status:200,data:empty,error:undefined});
    const next={...empty,items:[row]};
    expect(decodeResponse(route,'get',200,next,headers,route+'?after=00000000-0000-4000-8000-000000000000'))
      .toEqual({kind:'data',status:200,data:next,error:undefined});
  });
  test('keeps generated metadata shape and rejects a response from a different contract', () => {
    for (const body of [{...empty,reviewEligibility:'APPROVED'},{...empty,items:[{...row,knowledgeId:'00000000-0000-4000-8000-000000000001'}]},
      {...empty,items:[{...row,revision:0}]},{...empty,items:[{...row,releasedAt:'2026-12-01T12:00:00Z'}]}])
      expect(decodeResponse(route,'get',200,body,headers,route)).toEqual({kind:'invalid'});
  });
  test('requires non-caching contract metadata and preserves every declared HTTP outcome', () => {
    for (const [status,code] of [[200,''],[401,'UNAUTHENTICATED'],[403,'FORBIDDEN'],[422,'VALIDATION_ERROR'],[500,'INTERNAL_ERROR']]) {
      const body=status===200?empty:{code,message:'synthetic error'};
      const expected=status===200?{kind:'data',status,data:body,error:undefined}:{kind:'http',status,data:undefined,error:body};
      expect(decodeResponse(route,'get',status,body,headers,route)).toEqual(expected);
      expect(decodeResponse(route,'get',status,body,{'Content-Type':'application/json','cache-control':' NO-STORE, PRIVATE '},route))
        .toEqual(expected);
      expect(decodeResponse(route,'get',status,body,{'Content-Type':'application/json'},route)).toEqual({kind:'invalid'});
      expect(decodeResponse(route,'get',status,body,{...headers,'Cache-Control':'private'},route)).toEqual({kind:'invalid'});
      expect(decodeResponse(route,'get',status,body,{...headers,ETag:'"v1"'},route)).toEqual({kind:'invalid'});
    }
  });
});

describe('staff current registered safety hold exact read', () => {
  const route='/api/v1/staff/cases/{caseId}/safety/current-hold';
  const url='/api/v1/staff/cases/00000000-0000-4000-8000-000000000001/safety/current-hold';
  const headers={'Content-Type':'application/json','Cache-Control':'private, no-store'};
  test('preserves all three generated administrative receipt states and exact original UTC6 timestamp', () => {
    for (const body of [{state:'REGISTERED',recordedAt:'2026-12-01T12:00:00.123456Z'},
      {state:'NOT_REGISTERED'},{state:'UNAVAILABLE'}]) {
      expect(decodeResponse(route,'get',200,body,headers,url)).toEqual({kind:'data',status:200,data:body,error:undefined});
    }
  });
  test('does not turn incomplete registration or an unrelated status into a receipt', () => {
    for (const body of [{state:'REGISTERED'},{state:'REGISTERED',recordedAt:'2026-12-01T12:00:00.123Z'},
      {state:'NOT_REGISTERED',recordedAt:'2026-12-01T12:00:00.123456Z'},{state:'UNAVAILABLE',status:'CLOSED'}])
      expect(decodeResponse(route,'get',200,body,headers,url)).toEqual({kind:'invalid'});
  });
  test('requires non-caching receipt headers on every declared status, preserving real HTTP errors', () => {
    for (const [status,code] of [[200,''],[400,'VALIDATION_ERROR'],[401,'UNAUTHENTICATED'],[403,'FORBIDDEN'],[422,'VALIDATION_ERROR'],[500,'INTERNAL_ERROR'],[503,'SERVICE_UNAVAILABLE']]) {
      const body=status===200?{state:'NOT_REGISTERED'}:{code,message:'synthetic error'};
      const expected=status===200?{kind:'data',status,data:body,error:undefined}:{kind:'http',status,data:undefined,error:body};
      expect(decodeResponse(route,'get',status,body,headers,url)).toEqual(expected);
      expect(decodeResponse(route,'get',status,body,{'Content-Type':'application/json','cache-control':' NO-STORE, PRIVATE '},url)).toEqual(expected);
      expect(decodeResponse(route,'get',status,body,{'Content-Type':'application/json'},url)).toEqual({kind:'invalid'});
      expect(decodeResponse(route,'get',status,body,{...headers,ETag:'"v1"'},url)).toEqual({kind:'invalid'});
    }
  });
});

describe('T025 request-bound projections on the actual platform adapter', () => {
  const id='12111111-1111-4111-8111-111111111111', person='22111111-1111-4111-8111-111111111111',
    form='32111111-1111-4111-8111-111111111111', goal='42111111-1111-4111-8111-111111111111',
    msg='52111111-1111-4111-8111-111111111111', at='2026-12-30T22:00:00Z';
  const members='/api/v1/families/{id}/own-observed-member-names',member='/api/v1/families/{id}/members/{personId}',
    scene='/api/v1/cases/{id}/scene',node=scene+'/nodes/{nodeCode}/responses',
    goals='/api/v1/cases/{id}/goals/current',messages='/api/v1/cases/{id}/messages';
  const bare={'content-type':'application/json'},priv={...bare,'cache-control':'private, no-store'},nostore={...bare,'cache-control':'no-store'};
  const params={pathParams:{id}}, key={'Idempotency-Key':'test-independent-key'};
  const nope={state:'UNAVAILABLE'}, opaque={status:'UNAVAILABLE'};
  async function perform(path,method,opt,data,header=priv,status=200,local) {
    const {createTransport}=await import('../../apps/miniprogram/transport/index');
    const calls=[];
    const transport=createTransport({baseUrl:'https://api.test.invalid',platform:{request(init){
      calls.push(init);init.success({statusCode:status,data:data===undefined?'':JSON.stringify(data),header});return {abort(){}};
    }}});
    const result=await transport.request(path,method,opt,...(local?[local]:[]));
    return {result,calls};
  }
  const get=(route,query,data,header=priv,status=200)=>perform(route,'get',{...params,...(query===undefined?{}:{query})},data,header,status);
  const state=async(call,kind,dispatched=true)=>{
    const {result,calls}=await call;expect(result).toMatchObject({kind});expect(calls).toHaveLength(dispatched?1:0);
  };
  test('default and created member pages keep branch-specific records and continuation, including identical unavailable',async()=>{
    const obs={state:'AVAILABLE',items:[{personId:person,valueId:msg,displayName:'我的称呼',source:'GUARDIAN_OBSERVATION',recordedAt:at}],nextAfter:person};
    const created={state:'OWN_CREATED_UNNAMED',items:[{personId:person,creationRef:msg,createdAt:at,ageBand:'MINOR_14_17'}],nextAfter:msg};
    const q={view:'OWN_CREATED_UNNAMED',after:form};
    for(const [query,good,wrong] of [[{after:form},obs,created],[q,created,obs]]){
      await state(get(members,query,good),'data');await state(get(members,query,nope),'data');
      await state(get(members,query,wrong),'invalid');
      await state(get(members,query,{...good,nextAfter:goal}),'invalid');
      await state(get(members,query,nope,nostore),'invalid');
    }
    for(const query of [{view:null},{view:['OWN_CREATED_UNNAMED']},{after:['x']},{view:'OWN_CREATED_UNNAMED',other:undefined}])
      await state(get(members,query,nope),'invalid',false);
  });
  test('cold created PATCH stays out of warm 200 and requires one exact strong tag',async()=>{
    const opt={pathParams:{id,personId:person},header:{...key,'If-Match':'"created-'+msg+'"'},body:{values:[{attribute:'DISPLAY_NAME',value:'小禾',source:'GUARDIAN_OBSERVATION'}]}};
    const mode={ownObservedMemberName:true};
    await state(perform(member,'patch',opt,undefined,priv,204,mode),'data');
    await state(perform(member,'patch',opt,undefined,priv,204),'invalid',false);
    for(const tag of ['W/"created-'+msg+'"','*','"created-'+msg+'", "ppv-'+form+'"'])
      await state(perform(member,'patch',{...opt,header:{...key,'If-Match':tag}},undefined,priv,204,mode),'invalid',false);
  });
  const advice={status:'AVAILABLE',caseId:id,targetPersonId:person,caseVersion:5,scenePackageVersion:'v1',a2001NodeRevision:2,a1000NodeRevision:3,allowedChoices:['CONTINUE_DIGITAL_USE']};
  const shared={caseId:id,targetPersonId:person,caseVersion:5,scenePackageVersion:'v1',nodeRevision:0,formulationId:form,formulationVersion:2,manualReview:'AUTOMATIC_ONLY',items:[]};
  const recheck={...shared,status:'AVAILABLE',allowedActions:['RECHECK_PROBLEM_FORMULATION'],currentBasis:{primaryProblem:'合成',alternativeExplanations:['其它可能']}},
    presented={...shared,status:'PRESENTED_RECHECK'};
  const rq={view:'PROBLEM_FORMULATION_RECHECK'},aq={view:'A2001_AFTER_ADVICE'};
  test('scene projections with shared AVAILABLE or UNAVAILABLE never switch read owners',async()=>{
    for(const [query,ok,bad] of [[rq,recheck,advice],[rq,presented,advice],[aq,advice,recheck]]){
      await state(get(scene,query,ok),'data');await state(get(scene,query,bad),'invalid');
      await state(get(scene,query,opaque),'data');await state(get(scene,undefined,ok),'invalid');
      await state(get(scene,query,{...ok,caseId:msg}),'invalid');await state(get(scene,query,opaque,nostore),'invalid');
      await state(get(scene,query,{code:'UNAUTHENTICATED',message:'test'},priv,401),'http');
      await state(get(scene,query,{code:'UNAUTHENTICATED',message:'test'},bare,401),'invalid');
    }
    for(const payload of [{...presented,currentBasis:recheck.currentBasis},{...recheck,items:[{kind:'REMOVED'}]},
      {...recheck,manualReview:'SEPARATE_REVIEW_REQUIRED',items:[{kind:'REMOVED',text:'secret'}]}]) await state(get(scene,rq,payload),'invalid');
    for(const query of [{view:[rq.view]},{...rq,other:undefined},{view:null}]) await state(get(scene,query,opaque),'invalid',false);
  });
  const action={targetPersonId:person,expectedCaseVersion:5,expectedNodeRevision:0,expectedScenePackageVersion:'v1',
    response:{action:'RECHECK_PROBLEM_FORMULATION',expectedFormulationId:form,expectedFormulationVersion:2,manualReviewAction:'RECHECK_CURRENT_BASIS'}};
  test('01003 alone admits the exact recheck action; reserved fields and wrong actions never become ordinary answers',async()=>{
    const send=(code,body,h=priv)=>perform(node,'post',{pathParams:{id,nodeCode:code},header:key,body},{code:'UNAUTHENTICATED',message:'test'},h,401);
    await state(send('01003',action),'http');await state(send('01003',action,bare),'http'); // auth may precede private parse
    for(const [code,body] of [['01002',action],['01003',{...action,expectedIntakePublicationRef:'challenge'}],
      ['01003',{...action,response:{...action.response,answer:'yes'}}],['01003',{...action,response:{...action.response,action:'different'}}],
      ['01003',{...action,response:{action:'different'}}],['01001',{...action,response:{manualReviewAction:'REVIEW_SEPARATELY'}}]])
      await state(send(code,body),'invalid',false);
    await state(send('01003',{...action,response:{answers:['A']}} ,bare),'http');
  });
  const goalBase={caseId:id,caseVersion:5,currentFormulation:nope,goal:{state:'ABSENT'},save:{decision:'BLOCKED'},confirm:{decision:'BLOCKED'}};
  const bq={baselineForGoalId:goal,baselineForGoalVersion:4},oq={observationForGoalId:goal,observationForGoalVersion:4,observationKind:'PENDING'};
  test('default goal, baseline and observation projections require their own block and only single no-store',async()=>{
    for(const [query,body] of [[undefined,goalBase],[bq,{...goalBase,ownOriginalBaseline:nope}],[oq,{...goalBase,ownCurrentObservation:nope}]]){
      await state(get(goals,query,body,nostore),'data');await state(get(goals,query,body,priv),'invalid');
      await state(get(goals,query,{...body,caseId:person},nostore),'invalid');
      await state(get(goals,query,{...body,ownOriginalBaseline:nope,ownCurrentObservation:nope},nostore),'invalid');
      if(query) await state(get(goals,query,goalBase,nostore),'invalid');
    }
    for(const q of [{...oq,...bq},{observationForGoalId:goal},{...oq,observationKind:['PENDING']},{...bq,baselineForGoalVersion:'4'},
      {...bq,extra:undefined},{...bq,baselineForGoalVersion:2147483648}]) await state(get(goals,q,goalBase,nostore),'invalid',false);
  });
  const marked={mode:'CURRENT_GOAL_OBSERVATION',content:'本人填写的现况',expectedCaseVersion:5,formulationId:form,formulationVersion:2,
    goalId:goal,goalVersion:4,selection:{action:'RECORD_IF_NONE'}};
  const receipt={id:msg,caseId:id,recordedAt:at},local={currentGoalObservation:true},tag={...key,'If-Match':'"case-v5"'};
  test('dedicated current-observation local mode and strong version keep selection and no-Location receipt separate from FIRST and dialogue',async()=>{
    const send=(body,header=tag,mode=local,data=receipt,h=nostore)=>perform(messages,'post',{...params,header,body},data,h,201,mode);
    for(const selection of [marked.selection,{action:'REPLACE_PENDING',expectedSelectionToken:msg}]){
      const {result,calls}=await send({...marked,selection});expect(result).toMatchObject({kind:'data',data:receipt});
      expect(JSON.parse(calls[0].data)).toEqual({...marked,selection});expect(calls[0].url).toBe('https://api.test.invalid/api/v1/cases/'+id+'/messages');
    }
    for(const [body,header,mode] of [[marked,tag,null],[marked,tag,{firstGoalBaseline:true}],[marked,key,local],[marked,{...key,'If-Match':'"case-v4"'},local],
      [{...marked,selection:{action:'REPLACE_PENDING'}},tag,local],[{...marked,selection:{action:'RECORD_IF_NONE',expectedSelectionToken:msg}},tag,local],
      [{mode:'DIALOGUE',content:'合成'},tag,local]]) await state(send(body,header,mode),'invalid',false);
    for(const [body,h] of [[{...receipt,caseId:person},nostore],[receipt,priv],[receipt,{...nostore,location:'/api/v1/ai-runs/'+form}],
      [{message_id:msg,run_id:form,persisted:true,state:'FAILED',error_code:'DIALOGUE_RUNTIME_UNAVAILABLE'},nostore]])
      await state(send(marked,tag,local,body,h),'invalid');
  });
  test('ordinary scene envelope, both manual recheck classes and exact node receipt remain distinct',async()=>{
    const normal={targetPersonId:person,caseId:id,caseVersion:6,sceneCode:'DIGITAL_USE',scenePackageVersion:'v1',
      currentNode:null,activeNodes:[],reachableNodes:[],nodes:[],artifacts:[],targetSelectionRevision:0,targets:[],
      routeReasonCode:null,recovery:null,downstream:{routeIntent:null,available:false,reasonCode:null}};
    await state(get(scene,undefined,normal,bare),'data');await state(get(scene,rq,normal),'invalid');
    for(const [manualReview,items] of [['PRESERVABLE_APPEND',[{kind:'RETAINED_APPEND',text:'保留本人补充',originalRecordedAt:at,attribution:'SELF'}]],
      ['SEPARATE_REVIEW_REQUIRED',[{kind:'SEPARATE_REVIEW',text:'另行核对',originalRecordedAt:at,attribution:'SELF'},{kind:'REMOVED'},{kind:'UNAVAILABLE'}]]]){
      await state(get(scene,rq,{...recheck,manualReview,items}),'data');
      await state(get(scene,rq,{...presented,manualReview,items}),'data');
    }
    const opt={pathParams:{id,nodeCode:'01003'},header:key,body:action};
    await state(perform(node,'post',opt,normal),'data');
    for(const data of [recheck,presented,{...normal,targetPersonId:form},{...normal,caseId:goal},{...normal,caseVersion:4}]) await state(perform(node,'post',opt,data),'invalid');
    await state(perform(node,'post',opt,normal,bare),'invalid');
    const err={code:'CASE_PHASE_CONFLICT',message:'test'};
    await state(perform(node,'post',opt,err,priv,409),'http');
    await state(perform(node,'post',opt,err,bare,409),'invalid');
  });
  test('available private goal blocks join the actual case, goal, and formulation; a successor is the preceding adopted version only',async()=>{
    const binding={state:'AVAILABLE',formulationId:form,formulationVersion:2};
    const full={...goalBase,currentFormulation:{...binding,status:'CONFIRMED',reviewState:'CURRENT'},
      goal:{state:'PRESENT',goalId:goal,goalVersion:4,lifecycleStatus:'ACTIVE',confirmationState:'UNCONFIRMED',reviewState:'CURRENT',
        boundFormulation:binding,confirmation:{state:'UNAVAILABLE'},content:{state:'AVAILABLE',value:{
          targetDescription:'合成描述',observationMethod:'写下观察',observationWindow:'一周',reviewPoint:'周末',
          protectiveConditions:['保留休息'],parentActions:['家长主动记录'],
          baselineRefs:{state:'AVAILABLE',value:[{type:'DIALOGUE_MESSAGE',id:msg}]},dependencyRefs:{state:'AVAILABLE',value:[{type:'EVIDENCE',evidence:{type:'DIALOGUE_MESSAGE',id:msg}}]},
          participantResponsibilities:{state:'AVAILABLE',value:[]}}}},
      save:{decision:'ALLOWED',basis:{caseVersion:5,formulationId:form,formulationVersion:2}}};
    const src={...binding,caseId:id,caseVersion:5,goalId:goal,goalVersion:4,messageId:msg,recordedAt:at,content:'昨日亲自记录'};
    const direct={kind:'DIRECT',selectionToken:msg},succ={kind:'RESPONSIBILITY_SUCCESSOR',adoptedGoalVersion:3};
    const obs=(kind,proof,over={})=>({...full,ownCurrentObservation:{...src,kind,proof,...over}});
    const ad={...oq,observationKind:'ADOPTED'};
    await state(get(goals,bq,{...full,ownOriginalBaseline:src},nostore),'data');
    await state(get(goals,oq,obs('PENDING',direct),nostore),'data');
    for(const proof of [direct,succ]) await state(get(goals,ad,obs('ADOPTED',proof),nostore),'data');
    for(const over of [{caseId:person},{caseVersion:6},{goalId:person},{goalVersion:3},{formulationId:person},{formulationVersion:1}])
      await state(get(goals,oq,obs('PENDING',direct,over),nostore),'invalid');
    for(const [q,body] of [[oq,obs('PENDING',succ)],[oq,obs('ADOPTED',direct)],[ad,obs('ADOPTED',{...succ,adoptedGoalVersion:4})],
      [ad,obs('ADOPTED',{...succ,selectionToken:msg})],[ad,obs('ADOPTED',{...direct,adoptedGoalVersion:3})],
      [ad,{...obs('ADOPTED',succ),goal:{...full.goal,boundFormulation:{...binding,formulationVersion:1}}}],
      [oq,{...obs('PENDING',direct),currentFormulation:nope}],[bq,obs('PENDING',direct)],[oq,{...full,ownOriginalBaseline:src}]])
      await state(get(goals,q,body,nostore),'invalid');
  });
  test('raw selector and actual wire cannot disagree; sent requests, conditional headers and late private response remain owner-bound',async()=>{
    const {createTransport}=await import('../../apps/miniprogram/transport/index');
    const {createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
    const trap={get view(){return 'PROBLEM_FORMULATION_RECHECK';}};
    await state(get(scene,trap,opaque),'invalid',false);
    for(const opt of [
      {...params,header:{...tag,'if-match':'"case-v5"'},body:marked},
      {...params,header:{...tag,'idempotency-key':'another-key'},body:marked},
      {...params,header:tag,body:{...marked,selection:{toJSON:()=>({action:'RECORD_IF_NONE'}),action:'RECORD_IF_NONE'}}},
      {...params,header:tag,body:{...marked,selection:{get action(){return 'RECORD_IF_NONE';}}}},
      {...params,header:tag,body:marked,currentGoalObservation:true}])
      await state(perform(messages,'post',opt,receipt,nostore,201,local),'invalid',false);
    const calls=[];
    const client=createTransport({baseUrl:'https://api.test.invalid',platform:{request(init){calls.push(init);return {abort(){}};}}});
    const old=createRequestOwner(),fresh=createRequestOwner();
    const p=client.request(scene,'get',{...params,query:rq,signal:old.signal});
    const p2=client.request(scene,'get',{...params,query:aq,signal:fresh.signal});
    old.cancel();calls[1].success({statusCode:200,data:JSON.stringify(advice),header:priv});
    calls[0].success({statusCode:200,data:JSON.stringify(recheck),header:priv});
    expect(await p).toEqual({kind:'cancelled'});expect(await p2).toMatchObject({kind:'data',data:advice});
    expect(calls.map(x=>x.url)).toEqual([rq,aq].map(x=>'https://api.test.invalid/api/v1/cases/'+id+'/scene?view='+x.view));
  });
});

test('opted-in GET failure status retains no invalid body or authorization and does not alter default transport results',async()=>{
 const {createTransport}=await import('../../apps/miniprogram/transport/index');
 const statusCases=[500,502,503,401,403,404,409,200];
 for(const status of statusCases){
   let sent;
   const transport=createTransport({baseUrl:'https://api.test.invalid',platform:{request(init){
     sent=init;queueMicrotask(()=>init.success({statusCode:status,data:'not a valid route response',header:{'Content-Type':'text/html'}}));return {abort(){}};
   }}});
   const path='/api/v1/cases/{id}/messages/first-goal-baseline-receipt',params={pathParams:{id:'00000000-0000-4000-8000-000000000001'},bearerToken:'isolated'};
   expect(await transport.request(path,'get',params)).toEqual({kind:'invalid'});
   const result=await transport.request(path,'get',{...params,classifyReadFailure:true});
   expect(result).toEqual(status>=400?{kind:'invalid',readFailureStatus:status}:{kind:'invalid'});
   expect(sent.url).toBe('https://api.test.invalid/api/v1/cases/00000000-0000-4000-8000-000000000001/messages/first-goal-baseline-receipt');
   expect(sent.data).toBeUndefined();expect(sent.header.classifyReadFailure).toBeUndefined();
 }
});

test('write-dispatch observer fires at actual local platform handoff only, never on invalid or canceled request or in the wire payload',async()=>{
 const {createTransport}=await import('../../apps/miniprogram/transport/index');
 const {createRequestOwner}=await import('../../apps/miniprogram/transport/lifecycle');
 const id='00000000-0000-4000-8000-000000000001',f='00000000-0000-4000-8000-000000000002';
 let actual=0,observed=0,sent;
 const transport=createTransport({baseUrl:'https://api.test.invalid',platform:{request(init){
   expect(observed).toBe(1);actual++;sent=init;
   queueMicrotask(()=>init.fail({errMsg:'request:fail timeout'}));return {abort(){}};
 }}});
 const path='/api/v1/cases/{id}/messages',options={pathParams:{id},bearerToken:'isolated',
   header:{'Idempotency-Key':'4'.repeat(32)},body:{mode:'FIRST_GOAL_BASELINE',expectedCaseVersion:2,formulationId:f,formulationVersion:1,content:'自己记录的实际变化'},onWriteDispatch:()=>observed++};
 const mode={firstGoalBaseline:true};
 expect(await transport.request(path,'post',{...options,body:{...options.body,content:''}},mode)).toEqual({kind:'invalid'});
 const owner=createRequestOwner();owner.cancel();
 expect(await transport.request(path,'post',{...options,signal:owner.signal},mode)).toEqual({kind:'cancelled'});
 expect(actual).toBe(0);expect(observed).toBe(0);
 expect(await transport.request(path,'post',options,mode)).toEqual({kind:'timeout'});
 expect(actual).toBe(1);expect(observed).toBe(1);
 expect(JSON.parse(sent.data)).toEqual(options.body);expect(sent.onWriteDispatch).toBeUndefined();
 expect(sent.header.onWriteDispatch).toBeUndefined();
});

// Only the two official #531 reads have this new response-head requirement.
// Exercise their actual shared decoder directly; the existing adapter tests
// still verify its native request dispatch and typed outcome delivery.
describe('official private A4003 / A5001 / A5002 entries', () => {
  const good = [
    { 'Cache-Control': 'private, no-store' }, { 'cache-control': 'no-store, private' },
    { 'CACHE-CONTROL': 'PRIVATE,NO-STORE' }, { 'cAcHe-CoNtRoL': '\tNo-StOrE \t,\t PrIvAtE\t' },
  ];
  const bad = [
    {}, { 'Cache-Control': 'private' }, { 'Cache-Control': 'no-store' }, { 'Cache-Control': 'public, no-store' },
    { 'Cache-Control': 'private, no-store', 'cache-control': 'private, no-store' },
    { 'Cache-Control': 'private, no-store, public' }, { 'Cache-Control': 'private, no-store, no-store' },
    { 'Cache-Control': 'private="Set-Cookie", no-store' }, { 'Cache-Control': 'private, no-store=' },
    { 'Cache-Control': 'private,,no-store' }, { 'Cache-Control': 'private,\u00a0no-store' },
    { 'Cache-Control': 'private,\nno-store' }, { 'Cache-Control': 'private, no-store, private, no-store' },
    { 'Cache-Control': ['private, no-store'] },
  ];
  const adultPath = '/api/v1/cases/{id}/digital-use/roleplays/entry';
  const reviewPath = '/api/v1/cases/{id}/digital-use/review-entry/{nodeCode}';
  const caseId = '00000000-0000-4000-8000-000000000031';
  const actorId = '00000000-0000-4000-8000-000000000032';
  const objectId = '00000000-0000-4000-8000-000000000033';
  const version = 'synthetic-technical-v1';
  const json = { 'Content-Type': 'application/json; charset=utf-8' };
  test('the two exact protected operation/status inventories require private, no-store on every formal response', () => {
    const roleResponses = document.paths['/api/v1/cases/{id}/digital-use/roleplays/entry'].get.responses;
    const reviewResponses = document.paths['/api/v1/cases/{id}/digital-use/review-entry/{nodeCode}'].get.responses;
    expect(Object.keys(roleResponses)).toEqual(['200','401','403','404','409','422','500']);
    expect(Object.keys(reviewResponses)).toEqual(['200','401','404','409','422','500','503']);
    for (const status of ['200','401','403','404','409','422','500']) expect(roleResponses[status].headers['Cache-Control'].schema).toEqual({ type: 'string', const: 'private, no-store' });
    for (const status of ['200','401','404','409','422','500','503']) expect(reviewResponses[status].headers['Cache-Control'].schema).toEqual({ type: 'string', const: 'private, no-store' });
  });
  test.each(['START','RESUME','HOLD','HISTORY','A5001','A5002'])('%s accepts the existing directive syntax and rejects absent or ambiguous protection', branch => {
    const path = branch === 'A5001' || branch === 'A5002' ? reviewPath : adultPath;
    const adult = { caseId, caseVersion: 2, nodeCode: 'A4003', scenePackageVersion: 'v1', nodeRevision: 1 };
    const review = { kind: 'READY', caseId, expectedCaseVersion: 2, expectedScenePackageVersion: 'v1', expectedNodeRevision: 1,
      targetPersonId: objectId, actorPersonId: actorId, professionalPackage: { packageId: 'synthetic-test', packageVersion: version,
        contentHash: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
      fields: [{ key: 'testChoice', label: 'Synthetic technical fixture', required: true, kind: 'SINGLE_CHOICE', options: [{ value: 'one', label: 'One' }] },
        { key: 'testText', label: 'Synthetic technical text', required: false, kind: 'TEXT', maxLength: 80 }] };
    const body = branch === 'START' ? { ...adult, kind: 'READY', mode: 'START', professionalContentVersion: version }
      : branch === 'RESUME' ? { ...adult, kind: 'READY', mode: 'RESUME', professionalContentVersion: version, session: { id: objectId, revision: 1 } }
      : branch === 'HOLD' ? { ...adult, kind: 'HOLD', reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' }
      : branch === 'HISTORY' ? { ...adult, kind: 'HISTORY', reference: { artifactId: objectId, revision: 1, roundNumber: 1, professionalContentVersion: version } }
      : branch === 'A5001' ? { ...review, nodeCode: 'A5001', stream: 'FAMILY_ALLIANCE_REVIEW', expectedSelectionRevision: 1,
        subject: { selectionRevision: 1, selectedTargets: [{ targetId: objectId, targetCode: 'SLEEP', targetRevision: 1 }] } }
      : { ...review, nodeCode: 'A5002', stream: 'PHONE_USE_CONTRACT_REVIEW', subject: { contractId: objectId, contractVersion: 1, contractRevision: 1, contractStatus: 'ACTIVE' } };
    const requested = 'https://api.test.invalid/api/v1/cases/' + caseId + '/digital-use/'
      + (path === adultPath ? 'roleplays/entry' + (branch === 'RESUME' ? '?sessionId=' + objectId : '') : 'review-entry/' + branch);
    for (const headers of good) expect(decodeResponse(path, 'get', 200, body, { ...json, ...headers }, requested)).toEqual({ kind: 'data', status: 200, data: body, error: undefined });
    for (const headers of bad) expect(decodeResponse(path, 'get', 200, body, { ...json, ...headers }, requested)).toEqual({ kind: 'invalid' });
  });
  test.each([
    ['A4003',401,'UNAUTHENTICATED'],['A4003',403,'FORBIDDEN'],['A4003',404,'CASE_NOT_FOUND'],['A4003',409,'STALE_CASE_VERSION'],['A4003',422,'VALIDATION_ERROR'],['A4003',500,'INTERNAL_ERROR'],
    ['A5001',401,'UNAUTHENTICATED'],['A5001',404,'CASE_NOT_FOUND'],['A5001',409,'STALE_NODE_REVISION'],['A5001',422,'VALIDATION_ERROR'],['A5001',500,'INTERNAL_ERROR'],['A5001',503,'DEPENDENCY_UNAVAILABLE'],
    ['A5002',401,'UNAUTHENTICATED'],['A5002',404,'CASE_NOT_FOUND'],['A5002',409,'STALE_NODE_REVISION'],['A5002',422,'VALIDATION_ERROR'],['A5002',500,'INTERNAL_ERROR'],['A5002',503,'DEPENDENCY_UNAVAILABLE'],
  ])('%s HTTP %i keeps its declared error body only with valid protection', (node, status, code) => {
    const path = node === 'A4003' ? adultPath : reviewPath;
    const body = { code, message: 'Synthetic service error' };
    const requested = 'https://api.test.invalid/api/v1/cases/' + caseId + '/digital-use/' + (node === 'A4003' ? 'roleplays/entry' : 'review-entry/' + node);
    for (const headers of good) expect(decodeResponse(path, 'get', status, body, { ...json, ...headers }, requested)).toEqual({ kind: 'http', status, data: undefined, error: body });
    for (const headers of bad) expect(decodeResponse(path, 'get', status, body, { ...json, ...headers }, requested)).toEqual({ kind: 'invalid' });
  });
  test.each(['A4003','A5001','A5002'])('%s still rejects unknown status, malformed body or wrong media even with exact protection', node => {
    const path = node === 'A4003' ? adultPath : reviewPath;
    const requested = 'https://api.test.invalid/api/v1/cases/' + caseId + '/digital-use/' + (node === 'A4003' ? 'roleplays/entry' : 'review-entry/' + node);
    const header = { ...json, 'Cache-Control': 'private, no-store' };
    const body = { code: 'INTERNAL_ERROR', message: 'Synthetic service error' };
    expect(decodeResponse(path, 'get', 418, body, header, requested)).toEqual({ kind: 'invalid' });
    expect(decodeResponse(path, 'get', 200, {}, header, requested)).toEqual({ kind: 'invalid' });
    expect(decodeResponse(path, 'get', 500, {}, header, requested)).toEqual({ kind: 'invalid' });
    expect(decodeResponse(path, 'get', 500, body, { ...header, 'Content-Type': 'text/plain' }, requested)).toEqual({ kind: 'invalid' });
  });
  test('adjacent existing template GET and roleplay POST retain their original declared response requirements', () => {
    const template = { meta: { contentVersion: version, sourceBlob: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', approved: true }, sections: ['Synthetic'], sourceText: 'Synthetic technical fixture' };
    const hold = { kind: 'HOLD', nodeCode: 'A4003', status: 'IN_PROGRESS', nodeRevision: 2, reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' };
    const error = { code: 'PHONE_USE_CONTRACT_CONTENT_STALE', message: 'Synthetic service error' };
    const templatePath = '/api/v1/cases/{id}/digital-use/contract/template';
    const createPath = '/api/v1/cases/{id}/digital-use/roleplays';
    expect(decodeResponse(templatePath, 'get', 200, template, json, 'https://api.test.invalid/api/v1/cases/00000000-0000-4000-8000-000000000031/digital-use/contract/template')).toEqual({ kind:'data',status:200,data:template,error:undefined });
    expect(decodeResponse(templatePath, 'get', 409, error, json, 'https://api.test.invalid/api/v1/cases/00000000-0000-4000-8000-000000000031/digital-use/contract/template')).toEqual({ kind:'http',status:409,error,data:undefined });
    expect(decodeResponse(createPath, 'post', 200, hold, json, 'https://api.test.invalid/api/v1/cases/00000000-0000-4000-8000-000000000031/digital-use/roleplays')).toEqual({ kind:'data',status:200,data:hold,error:undefined });
    expect(decodeResponse(createPath, 'post', 409, error, json, 'https://api.test.invalid/api/v1/cases/00000000-0000-4000-8000-000000000031/digital-use/roleplays')).toEqual({ kind:'http',status:409,error,data:undefined });
  });
});
