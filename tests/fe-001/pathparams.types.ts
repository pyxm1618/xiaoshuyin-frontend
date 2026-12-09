import type { Transport } from '../../apps/miniprogram/transport/index';

declare const transport: Transport;

async function supportedParameterizedPath(): Promise<void> {
  await transport.request('/api/v1/cases/{id}', 'get', { pathParams: { id: 'case-id' } });
}

async function missingPathParameters(): Promise<void> {
  // @ts-expect-error a parameterized operation requires pathParams
  await transport.request('/api/v1/cases/{id}', 'get');
}

async function wrongPathParameterName(): Promise<void> {
  // @ts-expect-error pathParams must match the contract path parameter names
  await transport.request('/api/v1/cases/{id}', 'get', { pathParams: { nope: 'x' } });
}

async function pathParametersOnNonParameterizedOperation(): Promise<void> {
  // @ts-expect-error getMe declares no path parameters
  await transport.request('/api/v1/me', 'get', { pathParams: { id: 'x' } });
}

void supportedParameterizedPath;
void missingPathParameters;
void wrongPathParameterName;
async function pathLevelParametersAndQueryContract(): Promise<void> {
  await transport.request('/api/v1/cases/{id}/tasks', 'get', {
    pathParams: { id: 'case-id' },
    query: { planVersionId: 'plan-id' },
  });
  await transport.request('/api/v1/cases/{id}/reviews', 'get', {
    pathParams: { id: 'case-id' },
    query: { planVersionId: 'plan-id' },
  });
  // @ts-expect-error /api/v1/cases/{id}/tasks requires path-level pathParams and query
  await transport.request('/api/v1/cases/{id}/tasks', 'get', { pathParams: { id: 'case-id' } });
}

void pathParametersOnNonParameterizedOperation;
void pathLevelParametersAndQueryContract;
