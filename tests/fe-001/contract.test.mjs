import { afterEach, describe, expect, test, vi } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ts from 'typescript';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { operationResponses, responseSchemas } from '../../apps/miniprogram/transport/contract-statuses';
import { generateTransportContract, renderTransportContract } from './generate-transport-contract.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const fixture = join(here, 'contract.types.ts');
const execCompiler = promisify(execFile);

afterEach(() => vi.useRealTimers());

function compilerOptions(overrides = {}) {
  const config = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  if (parsed.errors.length) {
    throw new Error(parsed.errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
  }
  return { ...parsed.options, ...overrides };
}

async function diagnosticsFor(rootNames, negativeFixtureSource) {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), 'xsy-fe001-tsc-'));
  try {
    const files = [...rootNames];
    if (negativeFixtureSource !== undefined) {
      const negativeFixture = join(temporaryDirectory, 'contract.negative.types.ts');
      writeFileSync(negativeFixture, negativeFixtureSource);
      files.push(negativeFixture);
    }
    const project = join(temporaryDirectory, 'tsconfig.json');
    writeFileSync(project, JSON.stringify({
      extends: join(root, 'tsconfig.json'),
      compilerOptions: { skipLibCheck: false },
      include: [],
      files,
    }));
    const { stdout } = await execCompiler(process.execPath, [
      join(root, 'node_modules/typescript/bin/tsc'), '--project', project, '--pretty', 'false',
    ]);
    return stdout;
  } catch (error) {
    if ((error.code === 1 || error.code === 2) && error.stdout) return error.stdout;
    throw error;
  } finally {
    rmSync(temporaryDirectory, { recursive: true });
  }
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function platform(outcomes) {
  const calls = [];
  return {
    calls,
    request(options) {
      const call = { options, aborted: false };
      calls.push(call);
      const outcome = outcomes.shift();
      queueMicrotask(() => {
        if (!outcome) throw new Error('unexpected request');
        if (call.aborted) return;
        if (outcome.kind === 'success') {
          options.success({ statusCode: outcome.status, data: JSON.stringify(outcome.body), header: outcome.header ?? { 'Content-Type': 'application/json; charset=utf-8' } });
        } else {
          options.fail({ errMsg: outcome.errMsg });
        }
      });
      return {
        abort() {
          call.aborted = true;
        },
      };
    },
  };
}

const me = {
  account: { id: '00000000-0000-4000-8000-000000000001', createdAt: '2026-01-01T00:00:00Z', status: 'ACTIVE' },
  person: { id: '00000000-0000-4000-8000-000000000002', createdAt: '2026-01-01T00:00:00Z' },
};

describe('frozen dependencies', () => {
  test('exact dependency versions and application test entry are declared without openapi-fetch', () => {
    const manifest = readJson(join(root, 'package.json'));
    expect(manifest.devDependencies.typescript).toBe('5.9.3');
    expect(manifest.devDependencies['miniprogram-api-typings']).toBe('5.3.1');
    expect(manifest.devDependencies.vitest).toBe('3.2.7');
    expect(manifest.devDependencies['openapi-fetch']).toBeUndefined();
    expect(manifest.scripts['test:app']).toBe('vitest run tests/fe-001');
    expect(readJson(join(root, 'node_modules/typescript/package.json')).version).toBe('5.9.3');
    expect(readJson(join(root, 'node_modules/miniprogram-api-typings/package.json')).version).toBe('5.3.1');
    expect(readJson(join(root, 'node_modules/vitest/package.json')).version).toBe('3.2.7');
    expect(existsSync(join(root, 'node_modules/openapi-fetch'))).toBe(false);
  });
});

describe('typed transport contract', () => {
  test('contract and path parameter fixtures compile under the frozen strict options', async () => {
    const pathFixture = join(here, 'pathparams.types.ts');
    expect(existsSync(fixture)).toBe(true);
    expect(existsSync(pathFixture)).toBe(true);
    expect(await diagnosticsFor([fixture, pathFixture])).toBe('');
  }, 60_000);

  test('the root tsconfig keeps ES2020-only and the frozen strict flags', () => {
    const options = compilerOptions();
    expect(options.strict).toBe(true);
    expect(options.exactOptionalPropertyTypes).toBe(true);
    expect(options.noUncheckedIndexedAccess).toBe(true);
    expect(options.noEmit).toBe(true);
    expect(options.types).toEqual([]);
    expect(options.skipLibCheck).toBe(false);
    expect(options.lib).toEqual(['lib.es2020.d.ts']);
  });

  test('every @ts-expect-error directive is meaningful', async () => {
    const lines = readFileSync(fixture, 'utf8').split('\n');
    const expectedLines = lines.flatMap((line, index) =>
      line.trim().startsWith('// @ts-expect-error') ? [index + 2] : [],
    );
    expect(expectedLines.length).toBeGreaterThan(0);
    const negativeSource = lines.map((line) => line
      .replace(/^\s*\/\/ @ts-expect-error.*$/, '')
      // Keep line numbers while resolving imports from the original fixture location.
      .replace(/(from\s+)(['"])(\.[^'"]+)\2/, (_, from, quote, specifier) =>
        from + JSON.stringify(resolve(here, specifier).split(sep).join('/')),
      )).join('\n');
    const diagnostics = await diagnosticsFor([], negativeSource);
    const fileDiagnostics = diagnostics.split('\n').filter((line) => /error TS[0-9]+/.test(line));
    expect(fileDiagnostics.every((line) => line.includes('contract.negative.types.ts('))).toBe(true);
    const actualLines = fileDiagnostics.map((line) => Number(/contract\.negative\.types\.ts\(([0-9]+),/.exec(line)?.[1]));
    expect([...new Set(actualLines)].sort((a, b) => a - b)).toEqual(expectedLines);
  }, 60_000);

  test('getMe is the only operation on /api/v1/me and maps 200/401 to MeResponse/Error', () => {
    const document = readJson(join(root, 'packages/generated/openapi.json'));
    const pathItem = document.paths['/api/v1/me'];
    const operations = Object.keys(pathItem).filter((key) => !['parameters', 'summary', 'description', 'servers'].includes(key));
    expect(operations).toEqual(['get']);
    expect(pathItem.parameters).toBeUndefined();
    const operation = pathItem.get;
    expect(operation.operationId).toBe('getMe');
    expect(operation.requestBody).toBeUndefined();
    expect(operation.parameters).toEqual([
      { name: 'scopeKind', in: 'query', required: false, description: 'Only for DATA_REQUEST_RECEIPTS; absent selects the existing deletion receipts.', schema: { type: 'string', const: 'OWN_CONFIRMED_RETURN' } },
      { name: 'view', in: 'query', required: false, schema: { anyOf: [
        { type: 'string', const: 'DATA_REQUEST_RECEIPTS' },
        { type: 'string', const: 'DATA_REQUEST_A2001_SOURCE_CHOICES' },
      ] } },
      { name: 'caseId', in: 'query', required: false, schema: expect.objectContaining({ type: 'string', format: 'uuid' }) },
      { name: 'cursor', in: 'query', required: false, schema: { type: 'string', minLength: 1, maxLength: 128 } },
    ]);
    expect(operation.security).toEqual([{ bearerAuth: [] }]);
    expect(operation.responses['200'].content['application/json'].schema.anyOf).toEqual([
      { $ref: '#/components/schemas/MeResponse' },
      { $ref: '#/components/schemas/MeWithDataRequestReceiptsResponse' },
      { $ref: '#/components/schemas/MeWithDataRequestSourceChoicesResponse' },
      { $ref: '#/components/schemas/OwnReturnHistoryResponse' },
    ]);
    expect(operation.responses['401'].content['application/json'].schema.$ref).toBe('#/components/schemas/Error');
  });
});

describe('transport HTTP semantics', () => {
  test('200 resolves typed data, preserves status and sends bearer authorization', async () => {
    const fake = platform([{ kind: 'success', status: 200, body: me }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const result = await transport.request('/api/v1/me', 'get', { bearerToken: 'synthetic-token' });
    expect(result).toEqual({ kind: 'data', status: 200, data: me, error: undefined });
    expect(fake.calls).toHaveLength(1);
    const request = fake.calls[0].options;
    expect(request.method).toBe('GET');
    expect(request.url).toBe('https://api.test.invalid/api/v1/me');
    expect(request.responseType).toBe('text');
    expect(request.header.Authorization).toBe('Bearer synthetic-token');
  });

  test('401 resolves http error with the generated Error body', async () => {
    const unauthenticated = { code: 'UNAUTHENTICATED', message: 'not signed in' };
    const fake = platform([{ kind: 'success', status: 401, body: unauthenticated }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const result = await transport.request('/api/v1/me', 'get');
    expect(result).toEqual({ kind: 'http', status: 401, error: unauthenticated, data: undefined });
  });

  test('native timeout wins before the local deadline and ignores late HTTP responses', async () => {
    vi.useFakeTimers();
    let request;
    const abort = vi.fn();
    const transport = createTransport({
      baseUrl: 'https://api.test.invalid',
      platform: { request(options) { request = options; return { abort }; } },
    });
    const pending = transport.request('/api/v1/me', 'get', { timeoutMs: 250 });
    await vi.advanceTimersByTimeAsync(100);
    request.fail({ errMsg: 'request:fail timeout' });
    request.success({ statusCode: 200, data: me, header: { 'content-type': 'application/json' } });
    await expect(pending).resolves.toEqual({ kind: 'timeout' });
    expect(vi.getTimerCount()).toBe(0);
    expect(abort).not.toHaveBeenCalled();
  });

  test.each([
    [200, {}],
    [200, { ...me, account: { ...me.account, id: 'not-a-uuid' } }],
    [200, { ...me, account: { ...me.account, status: 'UNKNOWN' } }],
    [200, { ...me, extra: 'unexpected' }],
    [200, null],
    [401, {}],
    [401, { code: 'UNAUTHENTICATED', message: 4 }],
  ])('declared status %s rejects invalid OpenAPI body %j', async (status, body) => {
    const fake = platform([{ kind: 'success', status, body }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });
  });

  test.each([{}, { 'content-type': 'text/plain' }])('requires declared media type for a JSON body', async (header) => {
    const fake = platform([{ kind: 'success', status: 200, body: me, header }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });
  });

  test('declared 204 is successful with no response body', async () => {
    const transport = createTransport({
      baseUrl: 'https://api.test.invalid',
      platform: {
        request(options) {
          options.success({ statusCode: 204, data: '', header: {} });
          return { abort() {} };
        },
      },
    });
    await expect(transport.request('/api/v1/auth/logout', 'post')).resolves.toEqual({
      kind: 'data', status: 204, data: undefined, error: undefined,
    });
  });

  test.each([
    ['request:fail abort', 'cancelled'],
    ['request:fail -102 network offline', 'network'],
    ['request:fail DNS lookup timeout', 'network'],
  ])('classifies native failure %s as %s', async (errMsg, kind) => {
    const fake = platform([{ kind: 'fail', errMsg }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind });
  });

  test('the local deadline settles timeout, aborts once and ignores abort callbacks', async () => {
    vi.useFakeTimers();
    let request;
    const abort = vi.fn(() => request.fail({ errMsg: 'request:fail abort' }));
    const transport = createTransport({
      baseUrl: 'https://api.test.invalid',
      platform: { request(options) { request = options; return { abort }; } },
    });
    const pending = transport.request('/api/v1/me', 'get', { timeoutMs: 250 });
    expect(request.timeout).toBe(250);
    await vi.advanceTimersByTimeAsync(250);
    request.success({ statusCode: 200, data: me, header: { 'content-type': 'application/json' } });
    await expect(pending).resolves.toEqual({ kind: 'timeout' });
    expect(abort).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('cancellation during synchronous adapter request aborts the returned task once', async () => {
    let cancel;
    const signal = {
      cancelled: false,
      subscribe(listener) { cancel = listener; return () => {}; },
    };
    const abort = vi.fn();
    const transport = createTransport({
      baseUrl: 'https://api.test.invalid',
      platform: {
        request(options) {
          cancel(true);
          options.success({ statusCode: 200, data: me, header: { 'CONTENT-TYPE': 'Application/JSON; Charset=UTF-8' } });
          return { abort };
        },
      },
    });
    await expect(transport.request('/api/v1/me', 'get', { signal })).resolves.toEqual({ kind: 'cancelled' });
    expect(abort).toHaveBeenCalledTimes(1);
  });

  test('synchronous success wins over a later failure or throw in the adapter', async () => {
    const transport = createTransport({
      baseUrl: 'https://api.test.invalid',
      platform: {
        request(options) {
          options.success({ statusCode: 200, data: me, header: { 'content-type': 'application/json' } });
          options.fail({ errMsg: 'request:fail timeout' });
          throw new Error('adapter raised after settlement');
        },
      },
    });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({
      kind: 'data', status: 200, data: me, error: undefined,
    });
  });

  test('synchronous adapter throw before callbacks settles network and removes the timer', async () => {
    vi.useFakeTimers();
    const transport = createTransport({
      baseUrl: 'https://api.test.invalid',
      platform: { request() { throw new Error('synchronous adapter failure'); } },
    });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'network' });
    expect(vi.getTimerCount()).toBe(0);
  });

  test('2xx with an unparsable body is invalid, never success', async () => {
    const fake = platform([{ kind: 'success', status: 200, body: undefined }]);
    fake.request = (options) => {
      queueMicrotask(() => options.success({ statusCode: 200, data: 'not json', header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    };
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const result = await transport.request('/api/v1/me', 'get');
    expect(result).toEqual({ kind: 'invalid' });
  });

  test('a signal that is already cancelled settles cancelled without dispatching a platform request', async () => {
    const fake = platform([{ kind: 'success', status: 200, body: me }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const signal = { cancelled: true, subscribe() { return () => {}; } };
    const pending = transport.request('/api/v1/me', 'get', { signal });
    await expect(pending).resolves.toEqual({ kind: 'cancelled' });
    expect(fake.calls).toHaveLength(0);
  });

  test('a pre-cancelled write request never reaches the platform', async () => {
    const fake = platform([{ kind: 'success', status: 201, body: {} }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const signal = { cancelled: true, subscribe() { return () => {}; } };
    const pending = transport.request('/api/v1/cases', 'post', {
      signal,
      header: { 'Idempotency-Key': 'synthetic' },
      body: { title: 'synthetic' },
    });
    await expect(pending).resolves.toEqual({ kind: 'cancelled' });
    expect(fake.calls).toHaveLength(0);
  });

  test('an in-flight request that is cancelled after dispatch aborts the task exactly once', async () => {
    const calls = [];
    let listener;
    const fake = {
      request(options) {
        const call = { options, aborted: 0 };
        calls.push(call);
        return { abort() { call.aborted += 1; } };
      },
    };
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const signal = {
      cancelled: false,
      subscribe(fn) { listener = fn; return () => { listener = undefined; }; },
    };
    const pending = transport.request('/api/v1/me', 'get', { signal, timeoutMs: 10000 });
    listener(true);
    await expect(pending).resolves.toEqual({ kind: 'cancelled' });
    expect(calls).toHaveLength(1);
    expect(calls[0].aborted).toBe(1);
  });

  test('only one terminal result is delivered even if the platform calls success then fail', async () => {
    const calls = [];
    const fake = {
      request(options) {
        calls.push(options);
        queueMicrotask(() => {
          options.success({ statusCode: 200, data: JSON.stringify(me), header: { 'content-type': 'application/json' } });
          options.fail({ errMsg: 'late failure' });
        });
        return { abort() {} };
      },
    };
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const result = await transport.request('/api/v1/me', 'get');
    expect(result.kind).toBe('data');
    expect(calls).toHaveLength(1);
  });
});

describe('generated response metadata', () => {
  test('the committed runtime metadata rebuilds exactly from OpenAPI', () => {
    const document = readJson(join(root, 'packages/generated/openapi.json'));
    const rebuilt = renderTransportContract(generateTransportContract(document));
    expect(readFileSync(join(root, 'apps/miniprogram/transport/contract-statuses.ts'), 'utf8')).toBe(rebuilt);
  });

  test('every declared operation, status and media has an exact runtime entry', () => {
    const document = readJson(join(root, 'packages/generated/openapi.json'));
    expect(Object.keys(operationResponses)).toEqual(Object.keys(document.paths));
    for (const [path, operations] of Object.entries(document.paths)) {
      const methodsOnly = Object.entries(operations).filter(([key]) => !['parameters', 'summary', 'description', 'servers'].includes(key));
      expect(Object.keys(operationResponses[path])).toEqual(methodsOnly.map(([key]) => key));
      for (const [method, operation] of methodsOnly) {
        const statuses = operationResponses[path][method];
        expect(Object.keys(statuses)).toEqual(Object.keys(operation.responses));
        for (const [status, response] of Object.entries(operation.responses)) {
          if (response.content === undefined) {
            expect(statuses[status]).toBeNull();
          } else {
            expect(Object.keys(response.content)).toEqual(['application/json']);
            expect(responseSchemas[statuses[status]]).toBeDefined();
          }
        }
      }
    }
  });
});

describe('path parameters', () => {
  test('a legal parameterized path is interpolated and percent-encoded', async () => {
    const error = { code: 'CASE_NOT_FOUND', message: 'synthetic' };
    const fake = platform([{ kind: 'success', status: 404, body: error }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const result = await transport.request('/api/v1/cases/{id}', 'get', {
      pathParams: { id: 'a/b c' },
    });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0].options.url).toBe('https://api.test.invalid/api/v1/cases/a%2Fb%20c');
    expect(fake.calls[0].options.url.includes('{')).toBe(false);
    expect(result).toEqual({ kind: 'http', status: 404, data: undefined, error });
  });

  test('an unresolved path template is never dispatched', async () => {
    const fake = platform([{ kind: 'success', status: 200, body: {} }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const result = await transport.request('/api/v1/cases/{id}', 'get', {});
    expect(result).toEqual({ kind: 'invalid' });
    expect(fake.calls).toHaveLength(0);
  });
});

describe('response status contract', () => {
  test('a contract-undeclared 2xx status is invalid, never a declared success', async () => {
    const fake = platform([{ kind: 'success', status: 201, body: me }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });
  });

  test('a contract-undeclared error status is invalid, never a declared error', async () => {
    const fake = platform([{ kind: 'success', status: 502, body: { code: 'INTERNAL', message: 'x' } }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });
  });

  test('an empty 200 response body is invalid', async () => {
    const fake = {
      request(options) {
        queueMicrotask(() => options.success({ statusCode: 200, data: '', header: { 'content-type': 'application/json' } }));
        return { abort() {} };
      },
    };
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    await expect(transport.request('/api/v1/me', 'get')).resolves.toEqual({ kind: 'invalid' });
  });
});

// The two official #531 reads carry the same private/no-store response contract
// on every declared status. Verify the real platform adapter and generated body
// decoder together, not a locally defined surrogate response parser.
const adultEntryPath = '/api/v1/cases/{id}/digital-use/roleplays/entry';
const reviewEntryPath = '/api/v1/cases/{id}/digital-use/review-entry/{nodeCode}';
const privateEntryCase = '00000000-0000-4000-8000-000000000031';
const privateEntryActor = '00000000-0000-4000-8000-000000000032';
const privateEntryObject = '00000000-0000-4000-8000-000000000033';
const adultEntryCommon = { caseId: privateEntryCase, caseVersion: 2, nodeCode: 'A4003', scenePackageVersion: 'v1', nodeRevision: 1 };
const entryVersion = 'synthetic-technical-v1';
const reviewEntryCommon = { kind: 'READY', caseId: privateEntryCase, expectedCaseVersion: 2, expectedScenePackageVersion: 'v1',
  expectedNodeRevision: 1, targetPersonId: privateEntryObject, actorPersonId: privateEntryActor,
  professionalPackage: { packageId: 'synthetic-test', packageVersion: entryVersion, contentHash: 'sha256:' + 'a'.repeat(64) },
  fields: [{ key: 'testChoice', label: 'Synthetic technical fixture', required: true, kind: 'SINGLE_CHOICE', options: [{ value: 'one', label: 'One' }] },
    { key: 'testText', label: 'Synthetic technical text', required: false, kind: 'TEXT', maxLength: 80 }] };
const adultEntry = { path: adultEntryPath, pathParams: { id: privateEntryCase } };
const allianceEntry = { path: reviewEntryPath, pathParams: { id: privateEntryCase, nodeCode: 'A5001' } };
const contractEntry = { path: reviewEntryPath, pathParams: { id: privateEntryCase, nodeCode: 'A5002' } };
const entrySuccesses = [
  ['adult START', adultEntry, { ...adultEntryCommon, kind: 'READY', mode: 'START', professionalContentVersion: entryVersion }],
  ['adult known-session RESUME', { ...adultEntry, query: { sessionId: privateEntryObject } }, { ...adultEntryCommon, kind: 'READY', mode: 'RESUME', professionalContentVersion: entryVersion, session: { id: privateEntryObject, revision: 1 } }],
  ['adult HOLD', adultEntry, { ...adultEntryCommon, kind: 'HOLD', reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' }],
  ['adult HISTORY', adultEntry, { ...adultEntryCommon, kind: 'HISTORY', reference: { artifactId: privateEntryObject, revision: 1, roundNumber: 1, professionalContentVersion: entryVersion } }],
  ['A5001 review', allianceEntry, { ...reviewEntryCommon, nodeCode: 'A5001', stream: 'FAMILY_ALLIANCE_REVIEW', expectedSelectionRevision: 1, subject: { selectionRevision: 1, selectedTargets: [{ targetId: privateEntryObject, targetCode: 'SLEEP', targetRevision: 1 }] } }],
  ['A5002 review', contractEntry, { ...reviewEntryCommon, nodeCode: 'A5002', stream: 'PHONE_USE_CONTRACT_REVIEW', subject: { contractId: privateEntryObject, contractVersion: 1, contractRevision: 1, contractStatus: 'ACTIVE' } }],
];
const entryErrors = [
  ...[[401, 'UNAUTHENTICATED'], [403, 'FORBIDDEN'], [404, 'CASE_NOT_FOUND'], [409, 'STALE_CASE_VERSION'], [422, 'VALIDATION_ERROR'], [500, 'INTERNAL_ERROR']]
    .map(([status, code]) => [`adult HTTP ${status}`, adultEntry, status, code]),
  ...[allianceEntry, contractEntry].flatMap(endpoint => [[401, 'UNAUTHENTICATED'], [404, 'CASE_NOT_FOUND'], [409, 'STALE_NODE_REVISION'], [422, 'VALIDATION_ERROR'], [500, 'INTERNAL_ERROR'], [503, 'DEPENDENCY_UNAVAILABLE']]
    .map(([status, code]) => [`${endpoint.pathParams.nodeCode} HTTP ${status}`, endpoint, status, code])),
];
const entryJson = { 'Content-Type': 'application/json; charset=utf-8' };
const validPrivateHeaders = [
  { 'Cache-Control': 'private, no-store' }, { 'cache-control': 'no-store, private' },
  { 'CACHE-CONTROL': 'PRIVATE,NO-STORE' }, { 'cAcHe-CoNtRoL': '\tNo-StOrE \t,\t PrIvAtE\t' },
];
const invalidPrivateHeaders = [
  {}, { 'Cache-Control': 'private' }, { 'Cache-Control': 'no-store' }, { 'Cache-Control': 'public, no-store' },
  { 'Cache-Control': 'private, no-store', 'cache-control': 'private, no-store' },
  { 'Cache-Control': 'private, no-store, public' }, { 'Cache-Control': 'private, no-store, no-store' },
  { 'Cache-Control': 'private="Set-Cookie", no-store' }, { 'Cache-Control': 'private, no-store=' },
  { 'Cache-Control': 'private,,no-store' }, { 'Cache-Control': 'private,\u00a0no-store' },
  { 'Cache-Control': 'private,\nno-store' }, { 'Cache-Control': 'private, no-store, private, no-store' },
  { 'Cache-Control': ['private, no-store'] },
];
async function requestPrivateEntry(endpoint, status, body, header, classifyReadFailure = false) {
  const { path, ...options } = endpoint;
  const native = platform([{ kind: 'success', status, body, header }]);
  const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: native });
  const result = await transport.request(path, 'get', { ...options, bearerToken: 'synthetic-test-session', ...(classifyReadFailure ? { classifyReadFailure: true } : {}) });
  expect(native.calls).toHaveLength(1);
  const sent = native.calls[0].options;
  expect(sent.method).toBe('GET'); expect(sent.data).toBeUndefined();
  expect(sent.header.Authorization).toBe('Bearer synthetic-test-session');
  const url = new URL(sent.url);
  expect(url.pathname).toBe(path.replace('{id}', privateEntryCase).replace('{nodeCode}', options.pathParams.nodeCode ?? ''));
  expect(url.searchParams.get('sessionId')).toBe(options.query?.sessionId ?? null);
  return result;
}

describe('official private A4003 / A5001 / A5002 entries', () => {
  test('exact protected operation/status inventory has private, no-store on every formal response', () => {
    const contract = readJson(join(root, 'packages/generated/openapi.json'));
    for (const [path, statuses] of [[adultEntryPath, [200,401,403,404,409,422,500]], [reviewEntryPath, [200,401,404,409,422,500,503]]]) {
      const responses = contract.paths[path].get.responses;
      expect(Object.keys(responses).map(Number)).toEqual(statuses);
      for (const status of statuses) expect(responses[status].headers['Cache-Control'].schema).toEqual({ type: 'string', const: 'private, no-store' });
    }
  });
  test.each(entrySuccesses)('%s accepts the existing directive syntax and rejects absent or ambiguous protection', async (_name, endpoint, body) => {
    for (const header of validPrivateHeaders) expect(await requestPrivateEntry(endpoint, 200, body, { ...entryJson, ...header })).toEqual({ kind: 'data', status: 200, data: body, error: undefined });
    for (const header of invalidPrivateHeaders) expect(await requestPrivateEntry(endpoint, 200, body, { ...entryJson, ...header })).toEqual({ kind: 'invalid' });
  });
  test.each(entryErrors)('%s keeps declared error body only with valid protection', async (_name, endpoint, status, code) => {
    const body = { code, message: 'Synthetic service error' };
    for (const header of validPrivateHeaders) {
      expect(await requestPrivateEntry(endpoint, status, body, { ...entryJson, ...header }, true)).toEqual({ kind: 'http', status, error: body, data: undefined });
    }
    for (const header of invalidPrivateHeaders) {
      expect(await requestPrivateEntry(endpoint, status, body, { ...entryJson, ...header })).toEqual({ kind: 'invalid' });
      expect(await requestPrivateEntry(endpoint, status, body, { ...entryJson, ...header }, true)).toEqual({ kind: 'invalid', readFailureStatus: status });
    }
  });
  test.each([adultEntry, allianceEntry, contractEntry])('unknown status, invalid body/media and network failure keep their original meaning', async endpoint => {
    const body = { code: 'INTERNAL_ERROR', message: 'Synthetic service error' };
    const header = { ...entryJson, ...validPrivateHeaders[0] };
    expect(await requestPrivateEntry(endpoint, 418, body, header)).toEqual({ kind: 'invalid' });
    expect(await requestPrivateEntry(endpoint, 200, {}, header)).toEqual({ kind: 'invalid' });
    expect(await requestPrivateEntry(endpoint, 500, {}, header)).toEqual({ kind: 'invalid' });
    expect(await requestPrivateEntry(endpoint, 500, body, { ...header, 'Content-Type': 'text/plain' })).toEqual({ kind: 'invalid' });
    const { path, ...options } = endpoint;
    const fake = platform([{ kind:'failure',errMsg:'request:fail synthetic disconnect' }, { kind:'failure',errMsg:'request:fail timeout' }]);
    const transport = createTransport({ baseUrl:'https://api.test.invalid',platform:fake });
    await expect(transport.request(path,'get',options)).resolves.toEqual({kind:'network'});
    await expect(transport.request(path,'get',options)).resolves.toEqual({kind:'timeout'});
  });
  test('adjacent existing template GET and roleplay POST retain their original declared response requirements', async () => {
    const template = { meta: { contentVersion: entryVersion, sourceBlob: 'a'.repeat(40), approved: true }, sections: ['Synthetic'], sourceText: 'Synthetic technical fixture' };
    const hold = { kind: 'HOLD', nodeCode: 'A4003', status: 'IN_PROGRESS', nodeRevision: 2, reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' };
    const error = { code: 'PHONE_USE_CONTRACT_CONTENT_STALE', message: 'Synthetic service error' };
    const fake = platform([{ kind: 'success', status: 200, body: template, header: entryJson },
      { kind: 'success', status: 409, body: error, header: entryJson }, { kind: 'success', status: 200, body: hold, header: entryJson },
      { kind: 'success', status: 409, body: error, header: entryJson }]);
    const transport = createTransport({ baseUrl: 'https://api.test.invalid', platform: fake });
    const pathParams = { id: privateEntryCase };
    const templatePath = '/api/v1/cases/{id}/digital-use/contract/template';
    const createPath = '/api/v1/cases/{id}/digital-use/roleplays';
    const command = { pathParams, header: { 'Idempotency-Key': 'synthetic-command-key' }, body: { expectedCaseVersion: 2, professionalContentVersion: entryVersion } };
    await expect(transport.request(templatePath,'get',{ pathParams })).resolves.toEqual({ kind:'data',status:200,data:template,error:undefined });
    await expect(transport.request(templatePath,'get',{ pathParams })).resolves.toEqual({ kind:'http',status:409,error,data:undefined });
    await expect(transport.request(createPath,'post',command)).resolves.toEqual({ kind:'data',status:200,data:hold,error:undefined });
    await expect(transport.request(createPath,'post',command)).resolves.toEqual({ kind:'http',status:409,error,data:undefined });
  });
});
