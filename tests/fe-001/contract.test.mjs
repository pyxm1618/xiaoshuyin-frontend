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

test('pairs the submitted data request with its own receipt on creation and replay', async () => {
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
        const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
          request(req) {
            req.success({ statusCode, data: JSON.stringify(receipt), header: { 'content-type': 'application/json' } });
            return { abort() {} };
          },
        } });
        const result = await transport.request('/api/v1/data-requests', 'post', {
          body, header: { 'Idempotency-Key': 'fixture-request' },
        });
        if (body.type === receipt.type) expect(result).toMatchObject({ kind: 'data', status: statusCode, data: receipt });
        else expect(result).toEqual({ kind: 'invalid' });
      }
    }
  }
});
