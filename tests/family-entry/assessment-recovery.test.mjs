import { afterEach, expect, it, vi } from 'vitest';
import { caseId, scenario, testReadContext } from './fixtures.mjs';
import { assessmentNode, assessmentResponses, assessmentScene } from './assessment-fixtures.mjs';
import { createEntryScreen } from '../../apps/miniprogram/pages/family-entry/entry-screen.ts';

const context = { ...testReadContext, assessmentRead: true };
const scenePath = '/api/v1/cases/' + caseId + '/scene';
const targetPath = scenePath + '/nodes/01002';
const recovery = {
  reasonCode: 'INTEGRATED_TRIAGE_INSUFFICIENT',
  missingRequirements: [{
    nodeCode: '01002', evidenceCode: '01002.emotion', evidenceFamily: 'EMOTION',
    missingState: 'NOT_COLLECTED', reasonCode: 'INTEGRATED_TRIAGE_INSUFFICIENT',
  }, {
    nodeCode: 'A1001', evidenceCode: 'a1001.impact.sleep', evidenceFamily: 'SLEEP',
    missingState: 'UNKNOWN', reasonCode: 'INTEGRATED_TRIAGE_INSUFFICIENT',
  }],
  correctionTargetNodeCode: '01002',
};
const impactReason = 'DIRECT_IMPACT_MISSING_FAMILY';
const deviceRecovery = { reasonCode: impactReason, correctionTargetNodeCode: 'A1001',
  missingRequirements: [{ ...recovery.missingRequirements[1], reasonCode: impactReason }] };
const deviceReachable = [{ ...assessmentScene.reachableNodes[0], reasonCode: impactReason }];
const target = { ...assessmentNode.node, nodeCode: '01002', sourceNodeCode: '01002', status: 'COMPLETED' };
const reachableNodes = [...assessmentScene.reachableNodes, {
  ...assessmentScene.reachableNodes[0], nodeCode: '01002', sourceNodeCode: '01002',
}];
const scene = { ...assessmentScene, recovery, nodes: [...assessmentScene.nodes, target], reachableNodes };
const targetDetail = {
  ...assessmentNode, recovery, node: target, reachableNodes,
  content: { ...assessmentNode.content, nodeCode: '01002' },
};

async function assessmentScreen(overrides = {}, onSessionUnavailable) {
  const responses = { ...assessmentResponses, [scenePath]: [200, scene], [targetPath]: [200, targetDetail], ...overrides };
  const { journey, calls, transport } = scenario(responses);
  const views = [];
  const screen = createEntryScreen(journey, view => views.push(view), context, undefined, onSessionUnavailable);
  await screen.refresh();
  await screen.open();
  await screen.readAssessment();
  return { screen, views, calls, responses, transport };
}

it('presents the reported missing requirements and opens only the correction node on request', async () => {
  const { screen, views, calls } = await assessmentScreen();
  expect(views.at(-1)).toMatchObject({
    kind: 'assessment-recovery', canOpen: true, opening: 'ready',
    requirements: [{ family: '情绪', state: '尚未收集' }, { family: '睡眠', state: '情况不清楚' }],
  });
  expect(calls.at(-1)[0]).toBe(scenePath);
  await screen.openAssessmentCorrection();
  expect(calls.at(-1).slice(0, 2)).toEqual([targetPath, 'GET']);
  expect(calls).not.toContainEqual(expect.arrayContaining([scenePath + '/nodes/A1001']));
  expect(views.at(-1)).toMatchObject({ kind: 'assessment-recovery', opening: 'unavailable-content', body: null });
});

it('shows missing requirements without probing a target absent from reachability', async () => {
  const { screen, views, calls } = await assessmentScreen({
    [scenePath]: [200, { ...scene, reachableNodes: assessmentScene.reachableNodes }],
  });
  expect(views.at(-1)).toMatchObject({ kind: 'assessment-recovery', canOpen: false, opening: 'unreachable' });
  await screen.openAssessmentCorrection();
  expect(calls.at(-1)[0]).toBe(scenePath);
});

it('clears the recovery view when the returned node belongs to a newer Case version', async () => {
  const { screen, views } = await assessmentScreen({
    [targetPath]: [200, { ...targetDetail, caseVersion: scene.caseVersion + 1 }],
  });
  await screen.openAssessmentCorrection();
  expect(views.at(-1)).toEqual({ kind: 'unknown' });
});

it('offers a retry after a transient node read failure', async () => {
  const { screen, views, calls, responses } = await assessmentScreen({
    [targetPath]: [500, { code: 'INTERNAL_ERROR', message: 'synthetic failure' }],
  });
  await screen.openAssessmentCorrection();
  expect(views.at(-1)).toMatchObject({ kind: 'assessment-recovery', opening: 'retry', body: null });
  responses[targetPath] = [200, targetDetail];
  await screen.openAssessmentCorrection();
  expect(calls.filter(([path]) => path === targetPath)).toHaveLength(2);
  expect(views.at(-1)).toMatchObject({ kind: 'assessment-recovery', opening: 'unavailable-content' });
});

it('requires another tap if a fresh Scene changes the correction target', async () => {
  const { screen, views, calls, responses } = await assessmentScreen();
  const updated = { ...scene, recovery: deviceRecovery, activeNodes: [], reachableNodes: deviceReachable,
    nodes: [{ ...assessmentNode.node, status: 'COMPLETED' }] };
  responses[scenePath] = [200, updated];
  await screen.openAssessmentCorrection();
  expect(calls.at(-1)[0]).toBe(scenePath);
  expect(views.at(-1)).toMatchObject({
    kind: 'assessment-recovery', correctionLabel: '数字设备使用情况', opening: 'ready',
  });
});

it('clears private recovery facts when node access is revoked', async () => {
  const invalidated = vi.fn();
  const { screen, views } = await assessmentScreen({
    [targetPath]: [401, { code: 'UNAUTHENTICATED', message: 'synthetic expiry' }],
  }, invalidated);
  await screen.openAssessmentCorrection();
  expect(views.at(-1).kind).toBe('unavailable');
  expect(invalidated).toHaveBeenCalledOnce();
});

it('discards a late correction response after leaving the page', async () => {
  const { screen, views, transport } = await assessmentScreen();
  const request = transport.request.bind(transport);
  let deliverNode;
  vi.spyOn(transport, 'request').mockImplementation((path, ...args) => {
    if (path !== '/api/v1/cases/{id}/scene/nodes/{nodeCode}') return request(path, ...args);
    return new Promise(resolve => {
      deliverNode = () => resolve({ kind: 'data', status: 200, data: targetDetail });
    });
  });
  const pending = screen.openAssessmentCorrection();
  await vi.waitFor(() => expect(deliverNode).toBeTypeOf('function'));
  screen.clear();
  deliverNode();
  await pending;
  expect(views.at(-1)).toEqual({ kind: 'loading' });
});

it('displays approved body from the requested node while keeping the operation read-only', async () => {
  const contentVersion = 'synthetic-approved';
  const { screen, views, calls } = await assessmentScreen({
    [targetPath]: [200, {
      ...targetDetail,
      content: {
        ...targetDetail.content, availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN', contentVersion,
        provenance: {
          authorityDocument: 'synthetic', authorityDocumentVersion: 'synthetic',
          sourceBlob: 'a'.repeat(40), sectionHeading: 'synthetic', contentVersion,
        },
        body: '合成测试资料',
      },
    }],
  });
  await screen.openAssessmentCorrection();
  expect(views.at(-1)).toMatchObject({ opening: 'available', body: '合成测试资料' });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('connects the registered page action without exposing the internal correction snapshot', async () => {
  let registration;
  vi.stubGlobal('Page', definition => { registration = definition; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = {
    ...registration,
    selectComponent() { return undefined; },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const { transport, calls } = scenario({
    ...assessmentResponses, [scenePath]: [200, scene], [targetPath]: [200, targetDetail],
  });
  page.connectJourney(transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  page.readAssessment();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('assessment-recovery'));
  expect(page.data.entry).not.toHaveProperty('correction');
  page.openAssessmentCorrection();
  await vi.waitFor(() => expect(page.data.entry.opening).toBe('unavailable-content'));
  expect(calls.at(-1).slice(0, 2)).toEqual([targetPath, 'GET']);
  page.onHide();
  expect(page.data.entry).toEqual({ kind: 'loading' });
});

it('opens the published device-use form through the existing recovery action for an admitted completed A1001', async () => {
  const a1001Path = scenePath + '/nodes/A1001';
  const a1001 = { ...assessmentNode.node, status: 'COMPLETED', revision: 2 };
  const version = 'digital-use-a1001-product-facts-v1';
  const { journey, calls } = scenario({ ...assessmentResponses,
    [scenePath]: [200, { ...assessmentScene, nodes: [a1001], currentNode: null, activeNodes: [], reachableNodes: deviceReachable, recovery: deviceRecovery }],
    [a1001Path]: [200, { ...assessmentNode, node: a1001, activeNodes: [], reachableNodes: deviceReachable, recovery: deviceRecovery,
      content: { ...assessmentNode.content, contentVersion: version, availability: 'AVAILABLE',
        authorityKind: 'PRODUCT_FROZEN', body: '合成设备使用说明', missing: [], provenance: {
          authorityDocument: 'Docs/V1产品需求.md', authorityDocumentVersion: 'synthetic',
          sourceBlob: 'a'.repeat(40), sectionHeading: '原始需求正文镜像 / A1001', contentVersion: version,
        } } }],
  });
  const views = [];
  const screen = createEntryScreen(journey, (view, _locator, prompt) => views.push({ view, prompt }), context);
  await screen.refresh();
  await screen.open();
  await screen.readAssessment();
  expect(views.at(-1)).toMatchObject({ view: { kind: 'assessment-recovery', opening: 'ready', canOpen: true } });
  expect(calls.some(([route]) => route === a1001Path)).toBe(false);
  await screen.openAssessmentCorrection();
  expect(views.at(-1)).toMatchObject({ view: { kind: 'assessment', hasPrompt: true },
    prompt: { kind: 'facts', recoveryCorrection: true, nodeRevision: 2 } });
  expect(calls.at(-1).slice(0, 2)).toEqual([a1001Path, 'GET']);
});

import { readFileSync } from 'node:fs';
import { intakeFixture } from './assessment-fixtures.mjs';
import { answerAssessment } from '../../apps/miniprogram/pages/assessment-response/command';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';

const authority = readFileSync('Docs/V1产品需求.md', 'utf8');
const locator = { caseId, version: assessmentScene.caseVersion };
const key = 'a'.repeat(32);

async function correctionFixture(code) {
  const reasonCode = code + '_MISSING_FAMILY';
  const held = { reasonCode, correctionTargetNodeCode: code, missingRequirements: [{
    ...recovery.missingRequirements[0], nodeCode: code, reasonCode,
    ...(code === '01003' ? { evidenceCode: '01003.family_relationship', evidenceFamily: 'FAMILY_RELATIONSHIP' } : {}),
  }] };
  const fixture = intakeFixture(authority, code, held);
  const { transport, journey, calls } = scenario(fixture.responses);
  const first = await journey.readAuthorisedAssessment(context, locator);
  expect(first.kind).toBe('assessment-recovery');
  expect(calls.at(-1)[0]).toBe(scenePath);
  const opened = await journey.readAuthorisedAssessment(context, locator, undefined, first.correction);
  expect(opened.prompt).toMatchObject({ kind: 'intake', nodeCode: code, correction: first.correction });
  const writes = [];
  const client = { request(route, method, options) {
    if (method === 'post') {
      writes.push(options);
      fixture.commit(code === '01002' ? '01003' : 'A2003');
    }
    return transport.request(route, method, options);
  } };
  const submit = () => answerAssessment(client, context, opened.prompt, { answers: ['B'] }, key, createRequestOwner().signal);
  return { ...fixture, submit, writes, calls, journey, first, held };
}

it.each(['01002', '01003'])('requires an explicit recovery open for %s and rechecks before one write', async code => {
  const f = await correctionFixture(code);
  expect(f.writes).toHaveLength(0);
  expect((await f.submit()).kind).toBe('recorded');
  expect(f.writes[0].header['Idempotency-Key']).toBe(key);
  expect(f.writes[0].body.response).toEqual(code === '01002' ? { state: 'KNOWN', selections: ['B'] }
    : { state: 'KNOWN', selection: 'B' });
  expect((await f.submit()).kind).not.toBe('recorded');
  expect(f.writes).toHaveLength(1);
});

it.each(['reason', 'target', 'reachability', 'revision', 'missing', 'revoked'])(
  'rejects a changed correction %s without posting', async change => {
    const f = await correctionFixture('01003');
    if (change === 'reason') f.held.reasonCode = 'OTHER';
    if (change === 'target') f.held.correctionTargetNodeCode = '01002';
    if (change === 'reachability') f.scene.reachableNodes = [];
    if (change === 'revision') f.scene.currentNode.revision++;
    if (change === 'missing') f.held.missingRequirements[0].missingState = 'DECLINED';
    if (change === 'revoked') f.responses[f.url] = [403, { code: 'CASE_FORBIDDEN', message: 'fixture' }];
    expect((await f.submit()).kind).not.toBe('recorded');
    expect(f.writes).toHaveLength(0);
  });

it('keeps 01000 unavailable without a response or substitute form', async () => {
  const node = { ...target, nodeCode: '01000', sourceNodeCode: '01000', status: 'AVAILABLE' };
  const shared = { activeNodes: [node], reachableNodes: [{ ...reachableNodes[0], nodeCode: '01000', sourceNodeCode: '01000' }] };
  const { journey, calls } = scenario({ ...assessmentResponses,
    [scenePath]: [200, { ...assessmentScene, ...shared, currentNode: node, nodes: [node] }],
    [scenePath + '/nodes/01000']: [200, { ...assessmentNode, ...shared, node, content: {
      ...assessmentNode.content, nodeCode: '01000', missing: [{ contentKind: 'PROFESSIONAL_APPROVED_CONTENT',
        authorityRef: 'fixture', reason: 'UNAVAILABLE' }],
    } }],
  });
  expect(await journey.readAuthorisedAssessment(context, locator)).toEqual({
    kind: 'assessment', body: null, stopMessage: '当前没有已批准并可用的补充测评内容。',
  });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it.each(['UNKNOWN','NOT_COLLECTED','DECLINED','NOT_APPLICABLE'])(
  'preserves %s through a hold and requires a fresh correction action after re-entry', async state => {
    const f = intakeFixture(authority, '01002');
    const { journey, transport } = scenario(f.responses);
    const { prompt } = await journey.readAuthorisedAssessment(context, locator);
    const reasonCode = '01002_MISSING_FAMILY';
    const pending = { ...recovery, reasonCode, missingRequirements: [{ ...recovery.missingRequirements[0], reasonCode, missingState: state }] };
    let count = 0;
    const client = { request(route, method, options) {
      if (method === 'post') {
        count++;
        expect(options.body.response).toEqual({ state });
        f.commit(null, 'IN_PROGRESS', pending);
      }
      return transport.request(route, method, options);
    } };
    expect(await answerAssessment(client, context, prompt, { answers: [state] }, key, createRequestOwner().signal))
      .toEqual({ kind: 'incomplete' });
    const next = scenario(f.responses);
    const held = await next.journey.readAuthorisedAssessment(context, locator);
    expect(held.kind).toBe('assessment-recovery');
    expect(held.prompt).toBeUndefined();
    const opened = await next.journey.readAuthorisedAssessment(context, locator, undefined, held.correction);
    expect(opened.prompt.kind).toBe('intake');
    expect(count).toBe(1);
    expect(next.calls.every(([, method]) => method === 'GET')).toBe(true);
  });

it('recognizes the direct-impact hold after 01003 without opening another intake form', async () => {
  const f = intakeFixture(authority, '01003');
  const { journey, transport } = scenario(f.responses);
  const { prompt } = await journey.readAuthorisedAssessment(context, locator);
  const reasonCode = 'DIRECT_IMPACT_MISSING_FAMILY';
  const pending = { reasonCode, correctionTargetNodeCode: 'A1001',
    missingRequirements: [{ ...recovery.missingRequirements[1], reasonCode }] };
  const client = { request(route, method, options) {
    if (method === 'post') f.commit(null, 'IN_PROGRESS', pending);
    return transport.request(route, method, options);
  } };
  expect(await answerAssessment(client, context, prompt, { answers: ['A'] }, key, createRequestOwner().signal))
    .toEqual({ kind: 'incomplete' });
  expect(await journey.readAuthorisedAssessment(context, locator)).toMatchObject({
    kind: 'assessment-recovery', correctionLabel: '数字设备使用情况',
  });
});

it.each(['evidenceCode','reasonCode','evidenceFamily'])('refuses mismatched recovery %s on a fresh open', async field => {
  const f = await correctionFixture('01003');
  f.held.missingRequirements[0][field] = recovery.missingRequirements[0][field];
  const latest = await f.journey.readAuthorisedAssessment(context, locator);
  const opened = await f.journey.readAuthorisedAssessment(context, locator, undefined, latest.correction);
  expect(opened.prompt).toBeUndefined();
  expect(f.writes).toHaveLength(0);
});
