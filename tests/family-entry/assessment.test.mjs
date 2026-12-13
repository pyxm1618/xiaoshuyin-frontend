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

import { readFileSync } from 'node:fs';
import { vi, afterEach } from 'vitest';
import { intakeFixture } from './assessment-fixtures.mjs';
import { answerAssessment } from '../../apps/miniprogram/pages/assessment-response/command';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';

const authority = readFileSync('Docs/V1产品需求.md', 'utf8');
const key = 'a'.repeat(32);
async function intake(code, next = '01005', status = 'COMPLETED') {
  const fixture = intakeFixture(authority, code);
  const { transport, journey, calls } = scenario(fixture.responses);
  const { prompt } = await journey.readAuthorisedAssessment(testReadContext, locator);
  expect(prompt?.kind).toBe('intake');
  const writes = [];
  const client = { request(route, method, options) {
    if (method === 'post') {
      writes.push(options);
      fixture.commit(next, status);
    }
    return transport.request(route, method, options);
  } };
  const submit = answers => answerAssessment(client, testReadContext, prompt, { answers }, key, createRequestOwner().signal);
  return { ...fixture, calls, prompt, client, writes, submit };
}

it.each([
  ['01002', ['A','B'], '01003'], ['01002', ['A','F'], '01005'],
  ['01003', ['F'], '01006'], ['01003', ['A'], 'A2003'],
])('binds the exact %s publication and follows the service route %j', async (code, answers, next) => {
  const f = await intake(code, next);
  f.detail.content.intakePublicationRef = 'b'.repeat(64);
  expect(await f.submit(answers)).toEqual({ kind: 'recorded', hasNext: true });
  expect(f.writes).toHaveLength(1);
  expect(f.writes[0].body).toEqual({ expectedCaseVersion: locator.version, expectedNodeRevision: 1,
    expectedScenePackageVersion: 'v1', targetPersonId: f.detail.targetPersonId, expectedIntakePublicationRef: 'a'.repeat(64),
    response: { state: 'KNOWN', ...(code === '01002' ? { selections: answers } : { selection: answers[0] }) } });
  expect(f.calls.slice(-3).map(call => call[0])).toEqual([f.url + '/responses', scenePath, f.url]);
});

it('rejects empty, repeated, excessive, unknown and mixed values without a write', async () => {
  for (const code of ['01002','01003']) {
    const f = await intake(code);
    for (const values of [[], ['A','A'], ['A','B','F'], ['G'], ['UNKNOWN','A'], ...(code === '01003' ? [['A','B']] : [])]) {
      expect((await f.submit(values)).kind).toBe('denied');
    }
    expect(f.writes).toHaveLength(0);
  }
});

it.each(['version','wording','authority','revoked','target','readOnly','selection','revision'])(
  'stops on changed %s before posting', async change => {
    const f = await intake('01002');
    if (change === 'version') f.detail.content.contentVersion = '2.0.0';
    if (change === 'wording') f.detail.content.question.options[0].label += '!';
    if (change === 'authority') f.detail.content.authorityKind = 'PRODUCT_FROZEN';
    if (change === 'revoked') f.responses[f.url] = [503, { code: 'DEPENDENCY_UNAVAILABLE', message: 'fixture' }];
    if (change === 'target') f.scene.targetPersonId = f.detail.targetPersonId = caseId;
    if (change === 'readOnly') f.responses['/api/v1/me'] = [401, { code: 'UNAUTHENTICATED', message: 'fixture' }];
    if (change === 'selection') f.scene.targetSelectionRevision = f.detail.targetSelectionRevision = 2;
    if (change === 'revision') f.detail.node.revision++;
    expect((await f.submit(['A'])).kind).not.toBe('recorded');
    expect(f.writes).toHaveLength(0);
  });

it('keeps the server conflict stop even with F on the second question', async () => {
  const f = await intake('01003', '01006', 'BLOCKED');
  expect((await f.submit(['F'])).kind).toBe('conflict');
});

it.each(['409','503','staleNode','staleEvidence','late'])('never repeats the write on %s', async failure => {
  const f = await intake('01003');
  const owner = createRequestOwner();
  const client = { async request(route, method, options) {
    const reply = await f.client.request(route, method, options);
    if (method === 'post') {
      if (failure === '409' || failure === '503') return { kind: 'http', status: Number(failure) };
      if (failure === 'late') owner.cancel();
      if (failure === 'staleNode') f.responses[f.url][1].node.revision++;
      if (failure === 'staleEvidence') f.responses[scenePath][1].nodes[0].outputRefs = [];
    }
    return reply;
  } };
  const outcome = await answerAssessment(client, testReadContext, f.prompt, { answers: ['F'] }, key, owner.signal);
  expect(outcome.kind).toBe(failure === '409' ? 'changed' : failure === 'late' ? 'denied' : 'uncertain');
  expect(f.writes).toHaveLength(1);
});

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
it('requires explicit confirmation, prevents truncation and clears the panel across nodes and hide', async () => {
  let component;
  vi.stubGlobal('Component', value => { component = value; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/assessment-response/index');
  const panel = { ...component.methods, data: { ...component.data }, setData(update) { Object.assign(this.data, update); } };
  const toggle = index => panel.toggleIntake({ currentTarget: { dataset: { index } } });
  const f = await intake('01002');
  panel.configure(f.client, testReadContext, f.prompt);
  toggle(0); toggle(5); toggle(2);
  expect(panel.data.view.notice).toContain('最多');
  await panel.submit();
  expect(f.writes).toHaveLength(0);
  toggle(2);
  await Promise.all([panel.submit(), panel.submit()]);
  expect(f.writes.map(write => write.body.response.selections)).toEqual([['A','F']]);
  const g = await intake('01003');
  panel.configure(g.client, testReadContext, g.prompt);
  expect(panel.data.view.canSubmit).toBe(false);
  toggle(0); toggle(5);
  expect(panel.data.view.options.filter(x => x.selected).map(x => x.value)).toEqual(['F']);
  component.pageLifetimes.hide.call(panel);
  await panel.submit();
  expect(g.writes).toHaveLength(0);
  expect(panel.data.view.kind).toBe('hidden');
});

it('respects a stale 01002 priority block at 01003 even with F on both histories', async () => {
  const f = intakeFixture(authority, '01003');
  const prior = { ...f.detail.node, nodeCode: '01002', sourceNodeCode: '01002', status: 'COMPLETED',
    branchReasonCodes: ['EMOTION_SEVERE_F'], outputRefs: [{ type: 'ASSERTION', id: caseId }] };
  f.scene.nodes.unshift(prior);
  const { journey, transport } = scenario(f.responses);
  const { prompt } = await journey.readAuthorisedAssessment(testReadContext, locator);
  const client = { request(route, method, options) {
    if (method === 'post') {
      expect(options.body.response.selection).toBe('F');
      const updated = f.commit(null, 'BLOCKED');
      updated.currentNode.branchReasonCodes = ['01002_PRIORITY_ROUTE_STALE_AT_01003'];
      updated.nodes.unshift(prior);
    }
    return transport.request(route, method, options);
  } };
  expect(await answerAssessment(client, testReadContext, prompt, { answers: ['F'] }, key, createRequestOwner().signal))
    .toEqual({ kind: 'conflict' });
});

it.each([false,true])('checks an already settled original-key reply against independent reads, stale=%s', async stale => {
  const f = intakeFixture(authority, '01002');
  const { journey, transport } = scenario(f.responses);
  const { prompt } = await journey.readAuthorisedAssessment(testReadContext, locator);
  const original = { header: { 'Idempotency-Key': key }, body: { expectedIntakePublicationRef: prompt.publication,
    targetPersonId: prompt.targetPersonId, expectedCaseVersion: prompt.caseVersion, expectedNodeRevision: prompt.nodeRevision,
    expectedScenePackageVersion: 'v1', response: { state: 'KNOWN', selections: ['B'] } } };
  const settled = intakeFixture(authority, '01002').commit('01003');
  let posts = 0;
  const client = { request(route, method, options) {
    if (method !== 'post') return transport.request(route, method, options);
    posts++;
    expect(options).toMatchObject(original);
    const latest = f.commit('01003');
    if (stale) latest.nodes[0].revision++;
    return { kind: 'data', status: 200, data: settled };
  } };
  const result = await answerAssessment(client, testReadContext, prompt, { answers: ['B'] }, key, createRequestOwner().signal);
  expect(result.kind).toBe(stale ? 'uncertain' : 'recorded');
  expect(posts).toBe(1);
});
