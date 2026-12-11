import { expect, it } from 'vitest';
import { caseId, scenario, testReadContext } from './fixtures.mjs';
import { assessmentNode, assessmentResponses, assessmentScene, openAssessment } from './assessment-fixtures.mjs';

const assessmentContext = testReadContext;
const locator = { caseId, version: openAssessment.version };
const scenePath = '/api/v1/cases/' + caseId + '/scene';

it('reads the service-selected reachable assessment node and preserves unavailable content', async () => {
  const { journey, calls } = scenario(assessmentResponses);
  expect(await journey.readAuthorisedAssessment(assessmentContext, locator)).toEqual({ kind: 'assessment', body: null });
  expect(calls.map(([path, method]) => [path, method])).toEqual([
    ['/api/v1/me', 'GET'],
    ['/api/v1/families/current', 'GET'],
    ['/api/v1/cases', 'GET'],
    ['/api/v1/cases/' + caseId, 'GET'],
    [scenePath, 'GET'],
    [scenePath + '/nodes/A1001', 'GET'],
  ]);
});

it('stops before a node read when the scene no longer grants access to its representative node', async () => {
  const { journey, calls } = scenario({
    ...assessmentResponses, [scenePath]: [200, { ...assessmentScene, reachableNodes: [] }],
  });
  expect(await journey.readAuthorisedAssessment(assessmentContext, locator)).toEqual({ kind: 'unknown' });
  expect(calls.at(-1)[0]).toEqual(scenePath);
});

it('rejects a stale node revision even if the node read succeeds', async () => {
  const { journey } = scenario({
    ...assessmentResponses,
    [scenePath + '/nodes/A1001']: [200, { ...assessmentNode, node: { ...assessmentNode.node, revision: 2 } }],
  });
  expect(await journey.readAuthorisedAssessment(assessmentContext, locator)).toEqual({ kind: 'unknown' });
});

it('honors a denied assessment scene in the ordinary session', async () => {
  const { journey, calls } = scenario({ ...assessmentResponses,
    [scenePath]: [403, { code: 'CASE_FORBIDDEN', message: 'synthetic' }],
  });
  expect(await journey.readAuthorisedAssessment(testReadContext, locator)).toEqual({ kind: 'unknown' });
  expect(calls.at(-1)[0]).toBe(scenePath);
});

it('does not probe the scene of a safety hold', async () => {
  const hold = { ...openAssessment, status: 'SAFETY_HOLD' };
  const { journey, calls } = scenario({
    ...assessmentResponses,
    '/api/v1/cases': [200, { items: [hold] }],
    ['/api/v1/cases/' + caseId]: [200, hold],
  });
  expect(await journey.readAuthorisedAssessment(assessmentContext, locator)).toEqual({ kind: 'unknown' });
  expect(calls.at(-1)[0]).toEqual('/api/v1/cases/' + caseId);
});
