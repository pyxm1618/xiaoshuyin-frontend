import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { answerAssessment, answerAssessmentChoice, projectChoicePrompt } from '../../apps/miniprogram/pages/assessment-response/command';
import { projectAssessmentPrompt, projectSummaryPrompt } from '../../apps/miniprogram/pages/assessment-response/prompt';
import { createEntryScreen } from '../../apps/miniprogram/pages/family-entry/entry-screen';
import { createJourney } from '../../apps/miniprogram/pages/family-entry/journey';
import { assessmentNode, assessmentResponses, assessmentScene, openAssessment } from './assessment-fixtures.mjs';
import { account, caseId, date, family, overview, person, scenario, testReadContext, token } from './fixtures.mjs';

const context = { ...testReadContext, assessmentRead: true };
const locator = { caseId, version: openAssessment.version };
const path = '/api/v1/cases/' + caseId + '/scene';
const code = 'A2002';
const targetPersonId = 'c0000000-0000-4000-8000-000000000005';
const node = { ...assessmentNode.node, nodeCode: code, sourceNodeCode: code };
const reachable = { ...assessmentScene.reachableNodes[0], nodeCode: code, sourceNodeCode: code };
const basisScene = { targetPersonId, activeNodes: [node], reachableNodes: [reachable] };
const scene = { ...assessmentScene, ...basisScene, currentNode: node, nodes: [node] };
const detail = { ...assessmentNode, ...basisScene, node, content: {
  ...assessmentNode.content, nodeCode: code, availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
  provenance: { authorityDocument: 'Docs/V1产品需求.md', authorityDocumentVersion: 'synthetic',
    sourceBlob: 'a'.repeat(40), sectionHeading: '原始需求正文镜像 / A2002', contentVersion: 'isolated-replay' },
  question: { text: '合成 A2002 问题', selection: 'SINGLE', submissionKind: 'CHOICE', minSelections: 1, maxSelections: 1,
    options: [{ value: 'FURTHER_ASSESSMENT', label: '合成愿意进一步评估' },
      { value: 'OTHER_CONTENT', label: '合成了解其他内容' },
      { value: 'CONTINUE_DIGITAL_USE', label: '合成坚持当前问题' }] },
} };
const consumed = { ...node, revision: node.revision + 1, status: 'COMPLETED' };
const next = { ...node, nodeCode: '01004', sourceNodeCode: '01004', status: 'AVAILABLE' };
const progressed = { ...scene, nodes: [consumed, next], reachableNodes: [{ ...reachable, nodeCode: '01004', sourceNodeCode: '01004' }],
  currentNode: next, activeNodes: [next] };
const otherContentCompletedNode = { ...consumed, branchReasonCodes: ['USER_WANTS_OTHER_CONTENT'] };
const otherContentCompleted = { ...scene, routeReasonCode: 'USER_WANTS_OTHER_CONTENT',
  nodes: [otherContentCompletedNode], reachableNodes: [], currentNode: otherContentCompletedNode, activeNodes: [] };
const key = 'a'.repeat(32);

function replay(opts = {}) {
  const calls = [];
  let current = opts.scene ?? scene;
  const committed = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(req) {
      calls.push(req);
      const reply = req.method === 'GET' ? [200, current] : opts.write ?? [200, opts.progressed ?? progressed];
      if (req.method === 'POST' && reply[0] === 200) current = opts.readback ?? opts.progressed ?? progressed;
      queueMicrotask(() => req.success({ statusCode: reply[0], data: JSON.stringify(reply[1]),
        header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const basic = scenario({ ...assessmentResponses, [path + '/nodes/A2002']: [200, detail], ...opts.identity,
    ...(opts.detail ? { [path + '/nodes/' + opts.detail.node.nodeCode]: [200, opts.detail] } : {}),
  });
  const transport = { request(route, method, ...args) {
    return route === '/api/v1/cases/{id}/scene' || route.endsWith('/responses')
      ? committed.request(route, method, ...args) : basic.transport.request(route, method, ...args);
  } };
  return { transport, calls };
}

it('reads the authorised A2002 question from the existing parent assessment action', async () => {
  const { transport, calls } = replay();
  const views = [];
  const screen = createEntryScreen(createJourney(transport), (view, _locator, prompt) => views.push({ view, prompt }), context);
  await screen.open(locator);
  await screen.readAssessment();
  expect(views.at(-1)).toMatchObject({ view: { kind: 'assessment', hasPrompt: true }, prompt: {
    targetPersonId, question: '合成 A2002 问题', nodeCode: code,
  } });
  expect(JSON.stringify(views.at(-1).view)).not.toContain(targetPersonId);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('posts only the chosen released option against current Case, target and revisions, and rereads the next node', async () => {
  const { transport, calls } = replay();
  const prompt = projectChoicePrompt(detail);
  const outcome = await answerAssessmentChoice(transport, context, prompt, 0, key, createRequestOwner().signal);
  expect(outcome).toEqual({ kind: 'recorded', hasNext: true });
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
  expect(new URL(calls[1].url).pathname + new URL(calls[1].url).search).toBe(path);
  expect(new URL(calls[0].url).pathname).toBe(path + '/nodes/A2002/responses');
  expect(JSON.parse(calls[0].data)).toEqual({
    targetPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: node.revision,
    expectedScenePackageVersion: 'v1', response: { choice: 'FURTHER_ASSESSMENT' },
  });
});

it('does not turn stale answers, lost access or a different readback target into a recorded result', async () => {
  for (const [options, kind] of [
    [{ write: [409, { code: 'STALE_NODE_REVISION', message: 'synthetic' }] }, 'changed'],
    [{ write: [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }] }, 'denied'],
    [{ readback: { ...progressed, targetPersonId: testReadContext.personId } }, 'uncertain'],
  ]) {
    const { transport, calls } = replay(options);
    const result = await answerAssessmentChoice(transport, context, projectChoicePrompt(detail), 0, key, createRequestOwner().signal);
    expect(result).toEqual({ kind });
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  }
  expect(projectChoicePrompt({ ...detail, activeNodes: [] })).toBeUndefined();
  expect(projectChoicePrompt({ ...detail, content: { ...detail.content, availability: 'UNAVAILABLE' } })).toBeUndefined();
});

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
it('requires a separate explicit submission in the native assessment component', async () => {
  let registration;
  vi.stubGlobal('Component', value => { registration = value; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/assessment-response/index');
  const panel = { ...registration.methods, data: { ...registration.data },
    setData(fields) { this.data = { ...this.data, ...fields }; },
  };
  const { transport, calls } = replay();
  panel.configure(transport, context, projectChoicePrompt(detail));
  await panel.submit();
  panel.choose({ currentTarget: { dataset: { index: 0 } } });
  expect(calls).toHaveLength(0);
  await panel.submit();
  expect(panel.data.view).toEqual({ kind: 'recorded', hasNext: true });
});

const interviewNode = { ...node, nodeCode: 'A2003', sourceNodeCode: 'A2003' };
const interviewReachable = { ...reachable, nodeCode: 'A2003', sourceNodeCode: 'A2003' };
const interviewScene = { ...scene, currentNode: interviewNode, nodes: [interviewNode], activeNodes: [interviewNode],
  reachableNodes: [interviewReachable] };
const questionKeys = ['expectedDuration', 'reason', 'priorMethods', 'observedEffect', 'difficulties'];
const interviewDetail = { ...detail, node: interviewNode, activeNodes: [interviewNode], reachableNodes: [interviewReachable],
  content: {
    ...detail.content, nodeCode: 'A2003', provenance: { ...detail.content.provenance, sectionHeading: '原始需求正文镜像 / A2003' },
    body: '合成家长期待说明', question: null, interview: {
      fields: questionKeys.map((key, index) => ({ key, label: '合成问题 ' + key,
        kind: index === 0 ? 'DURATION_MINUTES_PER_DAY' : 'TEXT' })),
      unresolvedStates: ['UNKNOWN', 'NOT_COLLECTED', 'DECLINED', 'NOT_APPLICABLE'],
    },
  },
};
const formulationCase = { ...openAssessment, phase: 'PROBLEM_FORMULATION' };
const interviewIdentity = {
  '/api/v1/cases': [200, { items: [formulationCase] }], ['/api/v1/cases/' + caseId]: [200, formulationCase],
  ['/api/v1/cases/' + caseId + '/return-summary']: [200, {
    ...assessmentResponses['/api/v1/cases/' + caseId + '/return-summary'][1], case: formulationCase,
    scene: { state: 'AVAILABLE', value: { sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1',
      currentNodeCode: 'A2003', activeNodeCodes: ['A2003'] } },
  }],
};
const interviewProgressed = {
  ...interviewScene, nodes: [{ ...interviewNode, status: 'COMPLETED', revision: 2 }], activeNodes: [], currentNode: null,
};

it('offers the published A2003 interview on the existing formulation-phase assessment entry', async () => {
  const { transport } = replay({ scene: interviewScene, detail: interviewDetail, identity: interviewIdentity });
  const views = [];
  const screen = createEntryScreen(createJourney(transport), (view, _locator, prompt) => views.push({ view, prompt }), context);
  await screen.open(locator);
  await screen.readAssessment();
  expect(views.at(-1)).toMatchObject({ view: { kind: 'assessment', hasPrompt: true },
    prompt: { kind: 'interview', interview: { fields: interviewDetail.content.interview.fields } } });
});

it('sends the A2003 interview with reported duration and explicitly unresolved answers', async () => {
  const { transport, calls } = replay({ identity: interviewIdentity, progressed: interviewProgressed });
  const input = [
    { state: 'KNOWN', value: '45', certainty: 'ESTIMATE' },
    { state: 'KNOWN', value: '合成本人理由', certainty: '' },
    { state: 'UNKNOWN', value: '', certainty: '' },
    { state: 'NOT_COLLECTED', value: '', certainty: '' },
    { state: 'DECLINED', value: '', certainty: '' },
  ];
  const prompt = projectAssessmentPrompt(interviewDetail);
  expect(await answerAssessment(transport, context, prompt, [], key, createRequestOwner().signal)).toEqual({ kind: 'denied' });
  expect(calls).toHaveLength(0);
  expect(await answerAssessment(transport, context, prompt, input, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: false });
  expect(JSON.parse(calls[0].data).response).toEqual({
    expectedDuration: { state: 'KNOWN', minutesPerDay: 45, certainty: 'ESTIMATE' },
    reason: { state: 'KNOWN', text: '合成本人理由' },
    priorMethods: { state: 'UNKNOWN' }, observedEffect: { state: 'NOT_COLLECTED' }, difficulties: { state: 'DECLINED' },
  });
});

const a1001ContentVersion = 'digital-use-a1001-product-facts-v1';
const a1001 = { ...assessmentNode, content: {
  ...assessmentNode.content, availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
  contentVersion: a1001ContentVersion, body: '合成设备使用说明',
  provenance: { ...detail.content.provenance, sectionHeading: '原始需求正文镜像 / A1001', contentVersion: a1001ContentVersion },
} };
const a1001Recorded = { ...assessmentScene, nodes: [{ ...assessmentNode.node, revision: 2, status: 'COMPLETED' }],
  activeNodes: [], currentNode: null };
const a1001Input = { devices: ['PHONE', 'COMPUTER'], age: '', fields: [
  { state: 'KNOWN', value: '80', certainty: 'ESTIMATE' },
  { state: 'UNKNOWN', value: '', certainty: '' },
  { state: 'DECLINED', value: '', certainty: '' },
  { state: 'KNOWN', value: 'NO', certainty: '' },
  { state: 'NOT_COLLECTED', value: '', certainty: '' },
  { state: 'NOT_APPLICABLE', value: '', certainty: '' },
] };

it('saves first A1001 device use, purpose durations and real impacts against the current assessment subject', async () => {
  const { transport, calls } = replay({ scene: assessmentScene, progressed: a1001Recorded });
  const prompt = projectAssessmentPrompt(a1001);
  expect(prompt).toMatchObject({ kind: 'facts', targetPersonId: assessmentNode.targetPersonId });
  expect(await answerAssessment(transport, context, prompt, { ...a1001Input, devices: [] }, key, createRequestOwner().signal))
    .toEqual({ kind: 'denied' });
  expect(calls).toHaveLength(0);
  expect(await answerAssessment(transport, context, prompt, a1001Input, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: false });
  expect(JSON.parse(calls[0].data).response).toEqual({
    devices: ['PHONE', 'COMPUTER'],
    purposeDurations: {
      learningResearchHomework: { state: 'KNOWN', minutesPerDay: 80, certainty: 'ESTIMATE' },
      necessaryContact: { state: 'UNKNOWN' },
      entertainmentGamingVideoSocialNonLearning: { state: 'DECLINED' },
    },
    functionalImpact: {
      sleep: { state: 'KNOWN', impacted: false },
      studyOrNecessaryAffairs: { state: 'NOT_COLLECTED' },
      realWorldActivityDisplacement: { state: 'NOT_APPLICABLE' },
    },
  });
});

async function factsCorrection(unknownSleep = false) {
  const noImpact = { state: 'KNOWN', value: 'NO', certainty: '' };
  const correctionInput = { ...a1001Input, fields: [...a1001Input.fields.slice(0, 3),
    unknownSleep ? { state: 'UNKNOWN', value: '', certainty: '' } : noImpact, noImpact, noImpact] };
  const reasonCode = 'DIRECT_IMPACT_MISSING_FAMILY';
  const recovery = { reasonCode, correctionTargetNodeCode: 'A1001',
    missingRequirements: [{ evidenceCode: 'a1001.impact.sleep', evidenceFamily: 'SLEEP',
      missingState: 'UNKNOWN', nodeCode: 'A1001', reasonCode }] };
  const completed = a1001Recorded.nodes[0];
  const before = { ...a1001Recorded, reachableNodes: [{ ...assessmentScene.reachableNodes[0], reasonCode }], recovery };
  const reopened = { ...a1001, node: completed, activeNodes: [], reachableNodes: before.reachableNodes, recovery };
  const held = { ...assessmentNode.node, nodeCode: '01003', sourceNodeCode: '01003',
    branchReasonCodes: ['INTEGRATED_TRIAGE_INSUFFICIENT'] };
  before.nodes = [completed, held];
  before.currentNode = held;
  before.activeNodes = reopened.activeNodes = [held];
  const available = { ...next, nodeCode: 'A2001', sourceNodeCode: 'A2001' };
  const after = { ...a1001Recorded, nodes: [{ ...completed, revision: 3 },
    { ...held, revision: 2, status: 'COMPLETED', branchReasonCodes: [] }, available],
    currentNode: available, activeNodes: [available],
    reachableNodes: [{ ...reachable, nodeCode: 'A2001', sourceNodeCode: 'A2001' }] };
  const refreshed = { ...reopened, node: after.nodes[0], recovery: null, activeNodes: after.activeNodes, reachableNodes: after.reachableNodes };
  const url = path + '/nodes/A1001';
  const responses = { ...assessmentResponses, [path]: [200, before], [url]: [200, reopened],
    [url + '/responses']: [200, after] };
  const { transport, journey, calls } = scenario(responses);
  const first = await journey.readAuthorisedAssessment(context, locator);
  const { prompt } = await journey.readAuthorisedAssessment(context, locator, undefined, first.correction);
  expect(prompt).toMatchObject({ recoveryCorrection: true, nodeRevision: 2 });
  const writes = [];
  const client = { async request(route, method, options) {
    if (method === 'post') {
      writes.push(options);
      responses[path] = [200, after];
      responses[url] = [200, refreshed];
    }
    return transport.request(route, method, options);
  } };
  const submit = (viewer = context, signal = createRequestOwner().signal) =>
    answerAssessment(client, viewer, prompt, correctionInput, key, signal);
  return { before, reopened, after, refreshed, submit, writes, calls, responses, url, journey, first };
}

it('opens and sends the A1001 supplement only for the current server-selected completed node', async () => {
  const f = await factsCorrection();
  expect(f.writes).toHaveLength(0);
  expect(await f.submit()).toEqual({ kind: 'recorded', hasNext: true });
  expect(f.writes).toHaveLength(1);
  expect(f.writes[0].header['Idempotency-Key']).toBe(key);
  expect(f.writes[0].body).toMatchObject({ expectedNodeRevision: 2, targetPersonId: assessmentNode.targetPersonId,
    expectedCaseVersion: locator.version, expectedScenePackageVersion: assessmentNode.scenePackageVersion,
    response: { devices: a1001Input.devices, purposeDurations: expect.any(Object), functionalImpact: {
      sleep: { state: 'KNOWN', impacted: false }, studyOrNecessaryAffairs: { state: 'KNOWN', impacted: false },
      realWorldActivityDisplacement: { state: 'KNOWN', impacted: false },
    } } });
  expect(f.calls.slice(-5).map(([route]) => route)).toEqual([path, f.url, f.url + '/responses', path, f.url]);
  const relogin = scenario({ ...f.responses, [path + '/nodes/A2001']: [200, {
    ...assessmentNode, node: f.after.currentNode, activeNodes: f.after.activeNodes, reachableNodes: f.after.reachableNodes,
    content: { ...assessmentNode.content, nodeCode: 'A2001' },
  }] });
  const returned = await relogin.journey.readAuthorisedAssessment(context, locator);
  expect(returned.kind).toBe('assessment');
  expect(returned.correction).toBeUndefined();
  expect(returned.prompt).toBeUndefined();
  expect(relogin.calls.every(([, method]) => method === 'GET')).toBe(true);
  expect((await f.submit()).kind).toBe('changed');
  expect(f.writes).toHaveLength(1);
});

it.each(['pause', 'family', 'field', 'state', 'mixed', 'scene', 'detail', 'reason', 'revision', 'selection', 'target', 'revoked'])(
  'stops an A1001 correction before writing on invalid %s', async change => {
    const f = await factsCorrection();
    const item = f.before.recovery.missingRequirements[0];
    if (change === 'pause') f.before.recovery.reasonCode = 'INTEGRATED_TRIAGE_INSUFFICIENT';
    if (change === 'family') item.evidenceFamily = 'STUDY_OR_NECESSARY_AFFAIRS';
    if (change === 'field') item.evidenceCode = 'a1001.impact.unknown';
    if (change === 'state') item.missingState = 'NO_RECORD';
    if (change === 'mixed') f.before.recovery.missingRequirements.push({ ...item, nodeCode: '01002' });
    if (change === 'scene') f.before.reachableNodes = [];
    if (change === 'detail') f.reopened.reachableNodes = [];
    if (change === 'reason') f.reopened.reachableNodes = [{ ...f.before.reachableNodes[0], reasonCode: 'OTHER' }];
    if (change === 'revision') f.reopened.node = { ...f.reopened.node, revision: 4 };
    if (change === 'selection') f.before.targetSelectionRevision++;
    if (change === 'target') f.before.recovery.correctionTargetNodeCode = '01003';
    if (change === 'revoked') f.responses[f.url] = [403, { code: 'CASE_FORBIDDEN', message: 'fixture' }];
    if (['pause', 'family', 'field', 'state', 'mixed', 'scene'].includes(change)) {
      expect((await f.journey.readAuthorisedAssessment(context, locator)).correction).toBeUndefined();
    }
    expect((await f.submit()).kind).not.toBe('recorded');
    expect(f.writes).toHaveLength(0);
  });

it('does not submit a read-only, switched or cancelled A1001 correction', async () => {
  const f = await factsCorrection();
  expect((await f.submit({ ...context, readOnly: true })).kind).toBe('denied');
  expect((await f.submit({ ...context, personId: targetPersonId })).kind).toBe('denied');
  const owner = createRequestOwner();
  const pending = f.submit(context, owner.signal);
  owner.cancel();
  expect((await pending).kind).toBe('denied');
  expect(f.writes).toHaveLength(0);
});

it('keeps still-missing A1001 evidence on hold and never confirms a stale readback or retries a conflict', async () => {
  const held = await factsCorrection(true);
  held.after.currentNode = held.before.currentNode;
  held.after.nodes = [held.after.nodes[0], held.before.currentNode];
  for (const view of [held.after, held.refreshed]) {
    view.activeNodes = held.before.activeNodes;
    view.recovery = held.before.recovery;
    view.reachableNodes = held.before.reachableNodes;
  }
  expect((await held.submit()).kind).toBe('incomplete');
  expect(held.writes[0].body.response.functionalImpact).toEqual({
    sleep: { state: 'UNKNOWN' }, studyOrNecessaryAffairs: { state: 'KNOWN', impacted: false },
    realWorldActivityDisplacement: { state: 'KNOWN', impacted: false },
  });
  const stale = await factsCorrection();
  stale.refreshed.node = stale.reopened.node;
  expect((await stale.submit()).kind).toBe('uncertain');
  const conflict = await factsCorrection();
  conflict.responses[conflict.url + '/responses'] = [409, { code: 'STALE_NODE_REVISION', message: 'fixture' }];
  expect((await conflict.submit()).kind).toBe('changed');
  expect(conflict.writes).toHaveLength(1);
});

it('keeps the A1001 collection closed to unavailable or history-only content', async () => {
  expect(projectAssessmentPrompt(assessmentNode)).toBeUndefined();
  expect(projectAssessmentPrompt({ ...a1001, node: { ...a1001.node, status: 'COMPLETED' } })).toBeUndefined();
});

const explicitNode = { ...node, nodeCode: 'A2001', sourceNodeCode: 'A2001' };
const explicitReachable = { ...reachable, nodeCode: 'A2001', sourceNodeCode: 'A2001' };
const explicitDetail = { ...detail, node: explicitNode, activeNodes: [explicitNode], reachableNodes: [explicitReachable],
  content: {
    ...detail.content, nodeCode: 'A2001',
    provenance: { ...detail.content.provenance, sectionHeading: '原始需求正文镜像 / A2001' },
    firstAnswerChallenge: 'synthetic-independent-first-answer',
    explicitIntentSubmission: { when: 'USER_EXPLICITLY_STATES_INTENT', field: 'choice',
      acceptedValues: ['GENERAL_ADVICE', 'OTHER_CONTENT', 'CONTINUE_DIGITAL_USE'] },
    missing: [{ contentKind: 'CLARIFICATION_STATE_UNAVAILABLE', authorityRef: 'synthetic', reason: 'synthetic' }],
    question: { ...detail.content.question, options: [
      { value: 'GENERAL_ADVICE', label: '合成明确选择建议' }, { value: 'OTHER_CONTENT', label: '合成后续澄清项' },
    ] },
  },
};

it('makes only the two authorised standalone A2001 choice writable without treating it as a conversational first answer', async () => {
  const prompt = projectAssessmentPrompt(explicitDetail);
  expect(prompt.options).toEqual([{ value: 'GENERAL_ADVICE', label: '合成明确选择建议' },
    { value: 'CONTINUE_DIGITAL_USE', label: '我还是想继续解决手机使用问题' }]);
  expect(JSON.stringify(prompt)).not.toContain('firstAnswerChallenge');
  const resultScene = { ...progressed, nodes: [{ ...explicitNode, revision: 2, status: 'COMPLETED' }] };
  const { transport, calls } = replay({ progressed: resultScene });
  expect(await answerAssessment(transport, context, prompt, 2, key, createRequestOwner().signal)).toEqual({ kind: 'denied' });
  expect(calls).toHaveLength(0);
  expect(await answerAssessment(transport, context, prompt, 0, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: true });
  expect(JSON.parse(calls[0].data).response).toEqual({ choice: 'GENERAL_ADVICE' });
  expect(calls[0].url).toContain('/scene/nodes/A2001/responses');
  expect(projectAssessmentPrompt({ ...explicitDetail, content: { ...explicitDetail.content, explicitIntentSubmission: undefined } }).options)
    .toEqual([]);
  expect(projectAssessmentPrompt({ ...explicitDetail, content: { ...explicitDetail.content,
    firstAnswerChallenge: undefined, explicitIntentSubmission: undefined } })).toBeUndefined();
});

const disclosureSection = readFileSync(new URL('../../Docs/V1产品需求.md', import.meta.url), 'utf8')
  .split('### 01004 Supplemental Assessment Disclosure V1（产品冻结 Authority）')[1];
const disclosureBody = disclosureSection.split('```text\n').at(2).split('\n```')[0];
const disclosure = {
  reference: 'digital-use-01004-supplemental-assessment-disclosure', version: 'v1',
  hash: '45a4edce1d9b160265ac425facacd1ddbc0a33c7f2b35d76c5257d98301371d7',
};
const supplemental = { ...node, nodeCode: '01004', sourceNodeCode: '01004' };
const supplementalDetail = { ...detail, node: supplemental, activeNodes: [supplemental], content: {
  ...detail.content, nodeCode: '01004', body: disclosureBody, disclosure, question: null, contentVersion: 'digital-use-node-content-v1',
  provenance: { ...detail.content.provenance, contentVersion: 'v1',
    sectionHeading: '### 01004 Supplemental Assessment Disclosure V1（产品冻结 Authority）' },
} };

it('submits the explicit 01004 decision with the exact displayed statement hash and reads a documented decline back', async () => {
  const progressed = { ...scene, nodes: [{ ...supplemental, revision: 2, status: 'COMPLETED',
    branchReasonCodes: ['CONSENT_DECLINED'] }], activeNodes: [], currentNode: null };
  const { transport, calls } = replay({ progressed });
  const prompt = projectAssessmentPrompt(supplementalDetail);
  expect(prompt).toMatchObject({ question: disclosureBody, options: [
    { value: 'GRANTED', label: '我同意进行补充测评' }, { value: 'DECLINED', label: '我不同意进行补充测评' },
  ] });
  expect(await answerAssessment(transport, context, prompt, 1, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: false, returnsHome: true });
  expect(JSON.parse(calls[0].data).response).toEqual({
    decision: 'DECLINED', confirmationStatementHash: createHash('sha256').update(prompt.options[1].label, 'utf8').digest('hex'),
  });
  expect(projectAssessmentPrompt({ ...supplementalDetail, content: {
    ...supplementalDetail.content, body: '与原披露不同的内容',
  } })).toBeUndefined();
});

it.each([
  [0, ['CONSENT_ACCEPTED'], ['CONSENT_ACCEPTED'], 'recorded'],
  [0, ['CONSENT_ACCEPTED'], ['CONSENT_DECLINED'], 'uncertain'],
  [1, ['CONSENT_ACCEPTED'], ['CONSENT_DECLINED'], 'uncertain'],
  [1, ['CONSENT_DECLINED'], ['CONSENT_ACCEPTED'], 'uncertain'],
  [1, ['CONSENT_DECLINED'], [], 'uncertain'],
  [0, ['CONSENT_ACCEPTED', 'CONSENT_DECLINED'], ['CONSENT_ACCEPTED'], 'uncertain'],
])('verifies a 01004 selection %s against both receipts (%j / %j)', async (index, written, latest, kind) => {
  const completed = branchReasonCodes => ({ ...scene, nodes: [{ ...supplemental,
    revision: 2, status: 'COMPLETED', branchReasonCodes }], activeNodes: [], currentNode: null });
  const { transport, calls } = replay({ progressed: completed(written), readback: completed(latest) });
  const prompt = projectAssessmentPrompt(supplementalDetail);
  const result = await answerAssessment(transport, context, prompt, index, key, createRequestOwner().signal);
  expect(result.kind).toBe(kind);
  expect(result.returnsHome).toBeUndefined();
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
});

function preparationNode(code, heading) {
  const currentNode = { ...node, nodeCode: code, sourceNodeCode: code };
  return {
    ...detail, node: currentNode, activeNodes: [currentNode],
    content: { ...detail.content, nodeCode: code, body: '合成准备正文', question: null,
      contentVersion: 'digital-use-node-content-v1',
      provenance: { ...detail.content.provenance, sectionHeading: heading, contentVersion: 'digital-use-node-content-v1' } },
  };
}

it.each([
  ['A2004', '## 原始需求正文镜像', 'YES'],
  ['A2005', '## 原始需求正文镜像', 'WILLING'],
  ['A2006', '## 内在动机', 'WILLING'],
  ['A2008', '## 原始需求正文镜像', 'AGREE'],
  ['A2009', '## 亲子关系潜在问题', 'AGREE'],
])('renders and submits the published preparation response for %s in GOALS', async (code, heading, decision) => {
  const projection = preparationNode(code, heading);
  const prompt = projectAssessmentPrompt(projection);
  expect(prompt.options[0].value).toBe(decision);
  expect(projectAssessmentPrompt({ ...projection, content: { ...projection.content, body: null } })).toBeUndefined();
  const { transport, calls } = replay({
    identity: { '/api/v1/cases': [200, { items: [{ ...formulationCase, phase: 'GOALS' }] }] },
    progressed: { ...progressed, nodes: [{ ...projection.node, revision: 2, status: 'COMPLETED' }] },
  });
  expect(await answerAssessment(transport, context, prompt, 0, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: true });
  expect(JSON.parse(calls[0].data).response).toEqual({ decision });
});

it('records the unresolved decision while respecting the server hold and readiness to resume', async () => {
  const projection = preparationNode('A2004', '## 原始需求正文镜像');
  const prompt = projectAssessmentPrompt(projection);
  const held = { ...projection.node, revision: 2, status: 'IN_PROGRESS', branchReasonCodes: ['A2004_DISCUSS_WITH_CHILD'] };
  const { transport, calls } = replay({ identity: interviewIdentity,
    progressed: { ...scene, nodes: [held], currentNode: held, activeNodes: [held],
      reachableNodes: [{ ...reachable, nodeCode: 'A2004', sourceNodeCode: 'A2004' }] },
  });
  const index = prompt.options.findIndex(option => option.value === 'UNKNOWN');
  const outcome = await answerAssessment(transport, context, prompt, index, key, createRequestOwner().signal);
  expect(outcome).toEqual({ kind: 'recorded', hasNext: true });
  expect(JSON.parse(calls[0].data).response).toEqual({ decision: 'UNKNOWN' });
});

it('saves user dates or task durations in the A2007 timeline and checks the persisted facts', async () => {
  const step = preparationNode('A2007', '## 时间线');
  const prompt = projectAssessmentPrompt(step);
  const timeline = { reviewDate: '2026-12-12', allianceCommunicationDays: 6 };
  const artifactId = 'c0000000-0000-4000-8000-000000000006';
  const captured = { ...progressed, nodes: [{ ...step.node, revision: 2, status: 'COMPLETED',
    outputRefs: [{ type: 'SCENE_ARTIFACT', id: artifactId }] }], artifacts: [{
    id: artifactId, type: 'TIMELINE', sourceNodeCode: 'A2007', schemaVersion: 'v1', revision: 1,
    data: { timeline }, sourceRefs: [], createdAt: openAssessment.updatedAt,
  }] };
  const { transport, calls } = replay({ identity: interviewIdentity, progressed: captured });
  expect(await answerAssessment(transport, context, prompt, { date: '', tasks: [] }, key, createRequestOwner().signal))
    .toEqual({ kind: 'denied' });
  expect(calls).toHaveLength(0);
  expect(await answerAssessment(transport, context, prompt, {
    date: timeline.reviewDate, tasks: [{ key: 'allianceCommunicationDays', days: '6' }],
  }, key, createRequestOwner().signal)).toEqual({ kind: 'recorded', hasNext: true });
  expect(JSON.parse(calls[0].data).response).toEqual({ timeline });
});

const timelineId = 'c0000000-0000-4000-8000-000000000006';
const summaryId = 'c0000000-0000-4000-8000-000000000007';
const summaryNode = { ...node, nodeCode: 'A2010', sourceNodeCode: 'A 2010',
  inputRefs: [{ type: 'SCENE_ARTIFACT', id: timelineId }] };
const timelineArtifact = { id: timelineId, type: 'TIMELINE', sourceNodeCode: 'A2007', schemaVersion: 'v1',
  revision: 1, data: { timeline: { reviewDate: '2026-12-15' } }, sourceRefs: [], createdAt: openAssessment.updatedAt };
const summaryScene = { ...scene, nodes: [summaryNode], currentNode: summaryNode, activeNodes: [summaryNode],
  reachableNodes: [{ ...reachable, nodeCode: 'A2010', sourceNodeCode: 'A 2010' }], artifacts: [timelineArtifact] };
const summaryDetail = { ...detail, node: summaryNode, activeNodes: [summaryNode], reachableNodes: summaryScene.reachableNodes,
  content: { ...assessmentNode.content, nodeCode: 'A2010' } };
const summaryCase = { ...formulationCase, phase: 'GOALS' };
const confirmedUnderstanding = {
  id: 'c0000000-0000-4000-8000-000000000008', caseId, version: 1, status: 'CONFIRMED', reviewState: 'CURRENT',
  primaryProblem: { text: '合成理解', evidenceRefs: [{ type: 'DIALOGUE_MESSAGE', id: timelineId }] },
  keyFactors: [], evidenceRefs: [{ type: 'DIALOGUE_MESSAGE', id: timelineId }], unknowns: [], conflicts: [], sceneFit: '合成场景',
  alternativeExplanations: [], reassessmentConditions: [], exitConditions: [],
  userResponse: null, confirmedBy: testReadContext.personId, confirmedAt: openAssessment.updatedAt,
  dependencyRefs: [], supersedesVersion: null, createdAt: openAssessment.updatedAt, updatedAt: openAssessment.updatedAt,
};
const goalsScope = {
  '/api/v1/cases': [200, { items: [summaryCase] }], ['/api/v1/cases/' + caseId]: [200, summaryCase],
  ['/api/v1/cases/' + caseId + '/return-summary']: [200, {
    ...interviewIdentity['/api/v1/cases/' + caseId + '/return-summary'][1], case: summaryCase,
    scene: { state: 'AVAILABLE', value: { sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1', currentNodeCode: 'A2010', activeNodeCodes: ['A2010'] } },
  }],
  ['/api/v1/cases/' + caseId + '/problem-formulations/current']: [200, { caseVersion: locator.version, current: confirmedUnderstanding }],
};

it('opens A2010 generation only with the tied timeline and currently confirmed formulation', async () => {
  for (const [current, expected] of [[confirmedUnderstanding, true], [null, false]]) {
    const identity = { ...goalsScope, ['/api/v1/cases/' + caseId + '/problem-formulations/current']: [200, { caseVersion: locator.version, current }] };
    const { transport } = replay({ scene: summaryScene, detail: summaryDetail, identity });
    const views = [];
    const screen = createEntryScreen(createJourney(transport), (view, _locator, prompt) => views.push({ view, prompt }), context);
    await screen.open(locator);
    await screen.readAssessment();
    expect(views.at(-1).prompt?.kind === 'summary').toBe(expected);
  }
  expect(projectSummaryPrompt(summaryDetail, { ...summaryScene, artifacts: [] })).toBeUndefined();
});

it('generates and returns only the exact persisted A2010 document bound to the timeline', async () => {
  const document = { title: '合成方案总结', introduction: '合成说明', timing: [{ label: '回顾日期', time: '2026-12-15' }],
    nextSteps: [{ nodeCode: 'A3000', title: '合成下一步', description: '合成说明' }], reminderNote: '系统尚未安排提醒。' };
  const stored = { ...summaryNode, revision: 2, status: 'COMPLETED', outputRefs: [{ type: 'SCENE_ARTIFACT', id: summaryId }] };
  const artifact = { ...timelineArtifact, id: summaryId, type: 'SOLUTION_SUMMARY', sourceNodeCode: 'A2010',
    data: { derivedFromTimelineArtifactId: timelineId, document } };
  const progressed = { ...summaryScene, nodes: [stored], activeNodes: [], currentNode: null,
    artifacts: [timelineArtifact, artifact] };
  const prompt = projectSummaryPrompt(summaryDetail, summaryScene);
  const { transport, calls } = replay({ identity: goalsScope, progressed });
  const result = await answerAssessment(transport, context, prompt, 'generate', key, createRequestOwner().signal);
  expect(result).toMatchObject({ kind: 'recorded', document: { title: document.title, timing: document.timing,
    reminderNote: document.reminderNote } });
  expect(JSON.stringify(result)).not.toContain('A3000');
  expect(JSON.parse(calls[0].data).response).toEqual({ action: 'GENERATE_SUMMARY' });
});

it.each([
  ['01005', 'EXIT', 'PRIORITY_EMOTION_EXIT'],
  ['01006', 'EXIT', 'PRIORITY_CONFLICT_EXIT'],
  ['A1000', 'RETURN_MAIN', 'RETURN_MAIN'],
])('uses only the documented, explicitly chosen exit for %s', async (code, action, reason) => {
  const currentNode = { ...node, nodeCode: code, sourceNodeCode: code };
  const projection = projectAssessmentPrompt({ ...assessmentNode, targetPersonId, node: currentNode, activeNodes: [currentNode],
    content: { ...assessmentNode.content, nodeCode: code } });
  expect(projection.options).toEqual([{ value: action, label: '结束这个分支，返回首页' }]);
  const closedBranch = { ...scene, nodes: [{ ...currentNode, revision: 2, status: 'COMPLETED', branchReasonCodes: [reason] }],
    currentNode: null, activeNodes: [] };
  const { transport, calls } = replay({ progressed: closedBranch });
  expect(await answerAssessment(transport, context, projection, 0, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: false, returnsHome: true });
  expect(JSON.parse(calls[0].data).response).toEqual({ action });
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
});

it('the native disclosure buttons cannot show a successful or return-home state on the opposite readback', async () => {
  let component;
  vi.stubGlobal('Component', registration => { component = registration; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/assessment-response/index');
  const view = { ...component.methods, data: component.data, triggerEvent: vi.fn(),
    setData(fields) { this.data = { ...this.data, ...fields }; } };
  const markup = readFileSync(new URL('../../apps/miniprogram/pages/assessment-response/index.wxml', import.meta.url), 'utf8');
  const choose = markup.match(/data-index="\{\{index\}\}" bindtap="(\w+)"/)[1];
  const submit = markup.match(/disabled="\{\{view.selected < 0\}\}" bindtap="(\w+)"/)[1];
  const finish = branchReasonCodes => ({ ...scene, nodes: [{ ...supplemental, revision: 2,
    status: 'COMPLETED', branchReasonCodes }], activeNodes: [], currentNode: null });
  const { transport, calls } = replay({ progressed: finish(['CONSENT_DECLINED']), readback: finish(['CONSENT_ACCEPTED']) });
  view.configure(transport, context, projectAssessmentPrompt(supplementalDetail));
  view[choose]({ currentTarget: { dataset: { index: 1 } } });
  expect(calls).toHaveLength(0);
  await view[submit]();
  expect(view.data.view).toEqual({ kind: 'uncertain' });
  view.reopen();
  expect(view.triggerEvent).toHaveBeenCalledWith('continueassessment');
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
});

it.each([true, false])('offers explicit continuation independently of the challenge (%s)', async challenge => {
  const content = { ...explicitDetail.content, question: { ...explicitDetail.content.question,
    options: [explicitDetail.content.question.options[0]] } };
  if (!challenge) delete content.firstAnswerChallenge;
  const current = { ...scene, currentNode: explicitNode, nodes: [explicitNode], activeNodes: [explicitNode],
    reachableNodes: [explicitReachable] };
  const interview = { ...next, nodeCode: 'A2003', sourceNodeCode: 'A2003' };
  const result = { ...progressed, currentNode: interview, activeNodes: [interview],
    reachableNodes: [{ ...reachable, nodeCode: 'A2003', sourceNodeCode: 'A2003' }],
    nodes: [{ ...explicitNode, revision: 2, status: 'COMPLETED' }, interview] };
  const { transport, calls } = replay({ scene: current, progressed: result, detail: { ...explicitDetail, content } });
  const views = [];
  const screen = createEntryScreen(createJourney(transport), (view, _locator, prompt) => views.push({ view, prompt }), context);
  await screen.open(locator);
  await screen.readAssessment();
  const { prompt } = views.at(-1);
  expect(prompt?.options.map(item => item.value)).toEqual(['GENERAL_ADVICE', 'CONTINUE_DIGITAL_USE']);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  expect(await answerAssessment(transport, context, prompt, 1, key, createRequestOwner().signal))
    .toEqual({ kind: 'recorded', hasNext: true });
  expect(calls.map(call => call.method)).toEqual(['GET', 'POST', 'GET']);
  expect(JSON.parse(calls[1].data)).toEqual({ expectedCaseVersion: locator.version, targetPersonId,
    expectedScenePackageVersion: 'v1', expectedNodeRevision: explicitNode.revision, response: { choice: 'CONTINUE_DIGITAL_USE' } });
});

const a2001Scene = { ...scene, currentNode: explicitNode, nodes: [explicitNode], activeNodes: [explicitNode],
  reachableNodes: [explicitReachable] };
const a2001Progressed = {
  ...progressed, currentNode: interviewNode, activeNodes: [interviewNode], reachableNodes: [interviewReachable],
  nodes: [{ ...explicitNode, revision: 2, status: 'COMPLETED' }, interviewNode],
};
const a2001DialogueReceipt = {
  message_id: '11111111-1111-4111-8111-111111111111', run_id: '22222222-2222-4222-8222-222222222222',
  persisted: true, state: 'FAILED', error_code: 'DIALOGUE_RUNTIME_UNAVAILABLE',
};

function a2001Detail(challenge = true) {
  const content = {
    ...explicitDetail.content, body: '合成 A2001 说明',
    question: { ...explicitDetail.content.question, options: [explicitDetail.content.question.options[0]] },
  };
  if (!challenge) delete content.firstAnswerChallenge;
  return { ...explicitDetail, content };
}

async function mountFamilyEntryHost(detailCheck = 'readAssessment', assessmentCheck = 'continueAssessment') {
  let pageDef;
  let componentDef;
  let nonce = 0;
  vi.stubGlobal('Page', definition => { pageDef = definition; });
  vi.stubGlobal('Component', definition => { componentDef = definition; });
  vi.stubGlobal('wx', {
    getRandomValues({ success }) {
      success({ randomValues: new Uint8Array(16).fill((++nonce & 255) || 1).buffer });
    },
  });
  await import('../../apps/miniprogram/pages/family-entry/index');
  await import('../../apps/miniprogram/pages/a2001-first-answer/index');
  const firstAnswerDef = componentDef;
  await import('../../apps/miniprogram/pages/assessment-response/index');
  const responseDef = componentDef;

  const makeComponent = (def, onEvent) => ({
    ...def.methods,
    data: structuredClone(def.data),
    setData(update) { this.data = { ...this.data, ...update }; },
    triggerEvent: vi.fn((name, detail) => onEvent?.(name, detail)),
  });

  const page = {
    ...pageDef,
    data: structuredClone(pageDef.data),
    selectComponent(id) {
      if (id === '#a2001-first-answer') {
        if (this.data.entry.kind === 'detail' && this.data.entry.canReadAssessment) return storyAnswer;
        if (this.data.entry.kind === 'assessment' && this.data.entry.firstAnswer) return assessmentAnswer;
      }
      if (id === '#assessment-response' && this.data.entry.kind === 'assessment' && this.data.entry.hasPrompt) {
        return responsePanel;
      }
      return undefined;
    },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const storyAnswer = makeComponent(firstAnswerDef, name => {
    if (name === 'checkassessment') page[detailCheck]();
  });
  const assessmentAnswer = makeComponent(firstAnswerDef, name => {
    if (name === 'checkassessment') page[assessmentCheck]();
  });
  const responsePanel = makeComponent(responseDef, name => {
    if (name === 'continueassessment') page.continueAssessment();
    if (name === 'assessmenthome') page.assessmentHome();
    if (name === 'assessmentprogress') page.assessmentProgress();
  });
  const storyConfigure = vi.spyOn(storyAnswer, 'configure');
  const assessmentConfigure = vi.spyOn(assessmentAnswer, 'configure');
  return { page, storyAnswer, assessmentAnswer, responsePanel, storyConfigure, assessmentConfigure };
}

it.each([true, false])('wires the registered family-entry page and A2001 components for explicit continuation (%s)', async challenge => {
  const { page, storyAnswer, assessmentAnswer, responsePanel, storyConfigure, assessmentConfigure } = await mountFamilyEntryHost();
  const { transport, calls } = replay({
    scene: a2001Scene, progressed: a2001Progressed, detail: a2001Detail(challenge),
    identity: { [path + '/nodes/A2003']: [200, interviewDetail] },
  });
  const transportSpy = vi.spyOn(transport, 'request');

  page.connectJourney(transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.entry.canReadAssessment).toBe(true);
  expect(storyConfigure).toHaveBeenCalledWith(transport, context, locator);
  if (challenge) await vi.waitFor(() => expect(storyAnswer.data.view.kind).toBe('answer'));
  else {
    await vi.waitFor(() => expect(transportSpy).toHaveBeenCalledWith(
      '/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', expect.objectContaining({ pathParams: { id: caseId, nodeCode: 'A2001' } }),
    ));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(storyAnswer.data.view).toEqual({ kind: 'hidden' });
  }
  expect(JSON.stringify(page.data)).not.toMatch(/firstAnswerChallenge|synthetic-independent-first-answer/);

  page.readAssessment();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'assessment', hasPrompt: true, firstAnswer: true }));
  expect(storyAnswer.data.view).toEqual({ kind: 'hidden' });
  expect(assessmentConfigure).toHaveBeenCalledWith(
    transport, context, { caseId, version: locator.version },
    expect.objectContaining({
      caseId, caseVersion: locator.version, targetPersonId, nodeCode: 'A2001',
      nodeRevision: explicitNode.revision, scenePackageVersion: 'v1',
    }),
  );
  expect(JSON.stringify(page.data)).not.toMatch(/firstAnswerChallenge|synthetic-independent-first-answer/);
  expect(responsePanel.data.view).toMatchObject({
    kind: 'question', selected: -1, explicitIntent: true,
    options: ['合成明确选择建议', '我还是想继续解决手机使用问题'],
  });
  expect(transportSpy.mock.calls.filter(([, method]) => method === 'post')).toHaveLength(0);

  if (challenge) {
    await vi.waitFor(() => expect(assessmentAnswer.data.view.kind).toBe('answer'));
    assessmentAnswer.updateAnswer({ detail: { value: '待提交的合成原话' } });
    responsePanel.choose({ currentTarget: { dataset: { index: 1 } } });
    expect(transportSpy.mock.calls.filter(([, method]) => method === 'post')).toHaveLength(0);
    await responsePanel.submit();
    expect(responsePanel.data.view).toMatchObject({ kind: 'question', selected: 1, notice: expect.stringContaining('原话') });
    expect(assessmentAnswer.data.view).toMatchObject({ kind: 'answer', draft: '待提交的合成原话' });
    expect(transportSpy.mock.calls.filter(([, method]) => method === 'post')).toHaveLength(0);
    assessmentAnswer.updateAnswer({ detail: { value: '' } });
    expect(assessmentAnswer.data.view).toMatchObject({ kind: 'answer', draft: '' });
    await responsePanel.submit();
    expect(assessmentAnswer.data.view).toEqual({ kind: 'hidden' });
  } else {
    await vi.waitFor(() => expect(
      transportSpy.mock.calls.filter(([route]) => route === '/api/v1/cases/{id}/scene/nodes/{nodeCode}').length,
    ).toBeGreaterThanOrEqual(3));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(assessmentAnswer.data.view).toEqual({ kind: 'hidden' });
    responsePanel.choose({ currentTarget: { dataset: { index: 1 } } });
    expect(transportSpy.mock.calls.filter(([, method]) => method === 'post')).toHaveLength(0);
    await responsePanel.submit();
  }

  expect(responsePanel.data.view).toEqual({ kind: 'recorded', hasNext: true });
  const posts = transportSpy.mock.calls.filter(([, method]) => method === 'post');
  expect(posts).toHaveLength(1);
  expect(posts[0][0]).toBe('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses');
  expect(calls.map(call => call.method)).toEqual(['GET', 'POST', 'GET']);
  expect(JSON.parse(calls[1].data)).toEqual({
    expectedCaseVersion: locator.version, targetPersonId,
    expectedScenePackageVersion: 'v1', expectedNodeRevision: explicitNode.revision,
    response: { choice: 'CONTINUE_DIGITAL_USE' },
  });
  responsePanel.reopen();
  await vi.waitFor(() => expect(responsePanel.data.view.kind).toBe('interview'));
  expect(page.data.entry.firstAnswer).toBeUndefined();
  page.onHide();
});

it('binds detail and assessment receipts to readAssessment and continueAssessment while guarding pending deletion', async () => {
  const pageMarkup = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  const detailHandler = pageMarkup.match(/<a2001-first-answer[^>]*entry\.kind === 'detail' && entry\.canReadAssessment[^>]*bind:checkassessment="(\w+)"/)?.[1];
  const assessmentHandler = pageMarkup.match(/<a2001-first-answer[^>]*entry\.firstAnswer[^>]*bind:checkassessment="(\w+)"/)?.[1];
  expect(detailHandler).toBe('readAssessment');
  expect(assessmentHandler).toBe('continueAssessment');

  const { page, storyAnswer, assessmentAnswer, responsePanel, assessmentConfigure } = await mountFamilyEntryHost(detailHandler, assessmentHandler);
  const { transport, calls } = replay({
    scene: a2001Scene, detail: a2001Detail(true),
    identity: { ['/api/v1/cases/' + caseId + '/messages']: [201, a2001DialogueReceipt] },
  });
  const transportSpy = vi.spyOn(transport, 'request');

  page.connectJourney(transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  await vi.waitFor(() => expect(storyAnswer.data.view.kind).toBe('answer'));

  storyAnswer.updateAnswer({ detail: { value: '故事页合成原话' } });
  storyAnswer.submitAnswer();
  await vi.waitFor(() => expect(storyAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'available' }));
  storyAnswer.chooseDeletion();
  expect(storyAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'confirm' });
  storyAnswer.checkAssessment();
  page.readAssessment();
  expect(page.data.entry.kind).toBe('detail');
  expect(storyAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'confirm' });
  expect(calls).toHaveLength(0);

  storyAnswer.cancelDeletion();
  storyAnswer.checkAssessment();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'assessment', hasPrompt: true, firstAnswer: true }));
  expect(calls.filter(call => call.method === 'GET')).toHaveLength(1);
  await vi.waitFor(() => expect(assessmentAnswer.data.view.kind).toBe('answer'));

  assessmentAnswer.updateAnswer({ detail: { value: '评估页合成原话' } });
  assessmentAnswer.submitAnswer();
  await vi.waitFor(() => expect(assessmentAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'available' }));

  responsePanel.choose({ currentTarget: { dataset: { index: 1 } } });
  await responsePanel.submit();
  expect(responsePanel.data.view).toMatchObject({ kind: 'question', selected: 1, notice: expect.stringContaining('回执') });
  expect(assessmentAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'available' });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(0);

  assessmentAnswer.chooseDeletion();
  expect(assessmentAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'confirm' });
  assessmentAnswer.checkAssessment();
  expect(assessmentAnswer.data.view).toEqual({ kind: 'recorded', deletion: 'confirm' });
  expect(calls.filter(call => call.method === 'GET')).toHaveLength(1);
  expect(assessmentConfigure).toHaveBeenCalledTimes(1);

  assessmentAnswer.cancelDeletion();
  assessmentAnswer.checkAssessment();
  await vi.waitFor(() => expect(assessmentConfigure).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('assessment'));
  await vi.waitFor(() => expect(assessmentAnswer.data.view.kind).toBe('answer'));
  expect(calls.filter(call => call.method === 'GET')).toHaveLength(2);
  expect(transportSpy.mock.calls.filter(([, method]) => method === 'post').map(([route]) => route))
    .toEqual(['/api/v1/cases/{id}/messages', '/api/v1/cases/{id}/messages']);
  expect(transportSpy.mock.calls.some(([route]) => route.startsWith('/api/v1/consents'))).toBe(false);
  page.onHide();
});

it('withholds A2001 continuation and advice options when explicit intent metadata is wrong or incomplete', () => {
  const withIntent = (explicitIntentSubmission, challenge = true) => projectAssessmentPrompt({
    ...explicitDetail,
    content: {
      ...explicitDetail.content,
      explicitIntentSubmission,
      ...(challenge ? {} : { firstAnswerChallenge: undefined }),
    },
  });
  for (const badIntent of [
    { ...explicitDetail.content.explicitIntentSubmission, when: 'IMPLICIT' },
    { ...explicitDetail.content.explicitIntentSubmission, field: 'action' },
    { ...explicitDetail.content.explicitIntentSubmission, acceptedValues: ['OTHER_CONTENT'] },
    undefined,
  ]) {
    expect(withIntent(badIntent, true)?.options).toEqual([]);
    expect(withIntent(badIntent, false)).toBeUndefined();
  }
  expect(withIntent({ ...explicitDetail.content.explicitIntentSubmission, acceptedValues: ['GENERAL_ADVICE'] }, false)?.options)
    .toEqual([{ value: 'GENERAL_ADVICE', label: '合成明确选择建议' }]);
  expect(withIntent({ ...explicitDetail.content.explicitIntentSubmission, acceptedValues: ['CONTINUE_DIGITAL_USE'] }, false)?.options)
    .toEqual([{ value: 'CONTINUE_DIGITAL_USE', label: '我还是想继续解决手机使用问题' }]);
});

const savedSummaryDocument = {
  title: '合成已保存方案总结', introduction: '合成已保存说明',
  timing: [{ label: '回顾日期', time: '2026-12-15' }],
  nextSteps: [{ nodeCode: 'A3000', title: '合成下一步', description: '合成已保存说明' }],
  reminderNote: '系统尚未安排提醒。',
};
const publicSavedSummary = {
  title: savedSummaryDocument.title, introduction: savedSummaryDocument.introduction,
  timing: savedSummaryDocument.timing,
  nextSteps: [{ title: '合成下一步', description: '合成已保存说明' }],
  reminderNote: savedSummaryDocument.reminderNote,
};
const completedSummaryNode = { ...summaryNode, revision: 2, status: 'COMPLETED',
  outputRefs: [{ type: 'SCENE_ARTIFACT', id: summaryId }] };
const storedSummaryArtifact = { ...timelineArtifact, id: summaryId, type: 'SOLUTION_SUMMARY', sourceNodeCode: 'A2010',
  sourceRefs: [{ type: 'SCENE_ARTIFACT', id: timelineId }],
  data: { derivedFromTimelineArtifactId: timelineId, document: savedSummaryDocument } };
const a3000Node = { ...assessmentNode.node, nodeCode: 'A3000', sourceNodeCode: 'A3000', status: 'AVAILABLE',
  revision: 1, branchReasonCodes: [], inputRefs: [], outputRefs: [] };
const a4001Node = { ...a3000Node, nodeCode: 'A4001', sourceNodeCode: 'A4001' };

function completedSummarySceneFor(caseVersion = 4) {
  return structuredClone({
    ...summaryScene, caseVersion, currentNode: a3000Node,
    nodes: [completedSummaryNode, a3000Node, a4001Node], activeNodes: [a3000Node, a4001Node],
    reachableNodes: [{ ...reachable, nodeCode: 'A3000', sourceNodeCode: 'A3000' }],
    artifacts: [timelineArtifact, storedSummaryArtifact],
  });
}

const summaryPath = '/api/v1/cases/' + caseId;
const formulationPath = summaryPath + '/problem-formulations/current';
function savedSummaryScope(phase = 'GOALS', version = 4) {
  const record = { ...summaryCase, phase, version };
  return {
    '/api/v1/cases': [200, { items: [record] }],
    [summaryPath]: [200, record],
    [summaryPath + '/return-summary']: [200, {
      ...goalsScope[summaryPath + '/return-summary'][1], case: record,
      scene: { state: 'AVAILABLE', value: { sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1',
        currentNodeCode: 'A3000', activeNodeCodes: ['A3000', 'A4001'] } },
      understanding: { state: 'AVAILABLE', value: { formulationId: confirmedUnderstanding.id,
        formulationVersion: confirmedUnderstanding.version, status: 'CONFIRMED', reviewState: 'CURRENT' } },
    }],
    [formulationPath]: [200, { caseVersion: version, current: confirmedUnderstanding }],
    [path]: [200, completedSummarySceneFor(version)],
  };
}

async function openProgressHost(responses) {
  const { page } = await mountFamilyEntryHost();
  const raw = scenario(responses);
  page.connectJourney(raw.transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.entry.canCheckSummary).toBe(true);
  return { page, raw };
}

it.each(['GOALS', 'PLANNING'])('reopens the exact saved A2010 summary from progress on demand in %s with read-only requests', async phase => {
  const responses = savedSummaryScope(phase);
  const { page, raw } = await openProgressHost(responses);
  const markup = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  const openAction = markup.match(/bindtap="(\w+)">查看方案总结</)?.[1];
  expect(openAction).toBe('openSavedSummary');
  const before = raw.calls.length;
  expect(raw.calls.slice(0, before).some(([route]) => route === path
    || route === '/api/v1/cases/' + caseId + '/problem-formulations/current')).toBe(false);
  const sequence = page.viewSequence;
  await page[openAction]();
  expect(page.viewSequence).toBe(sequence);
  expect(page.data.entry.kind).toBe('detail');
  expect(page.data.savedSummary).toEqual({ kind: 'document', document: publicSavedSummary });
  const serialized = JSON.stringify(page.data.savedSummary);
  expect(serialized).not.toMatch(/A3000|A 2010|A2007|A2010/);
  expect(serialized).not.toContain(timelineId);
  expect(serialized).not.toContain(summaryId);
  expect(serialized).not.toContain(caseId);
  expect(serialized).not.toContain(testReadContext.bearerToken);
  expect(raw.calls.slice(before).map(([route]) => route)).toEqual(expect.arrayContaining([
    '/api/v1/cases/' + caseId + '/problem-formulations/current',
    '/api/v1/cases/' + caseId + '/scene',
  ]));
  expect(raw.calls.every(([, method]) => method === 'GET')).toBe(true);
});

it.each(['cancel', 'chapter', 'hide'])('discards a late saved summary after %s', async reason => {
  const { page, raw } = await openProgressHost(savedSummaryScope());
  const original = raw.transport.request.bind(raw.transport);
  const gate = Promise.withResolvers();
  const started = Promise.withResolvers();
  vi.spyOn(raw.transport, 'request').mockImplementation(async (...args) => {
    const result = await original(...args);
    if (args[0] === '/api/v1/cases/{id}/scene') {
      started.resolve();
      await gate.promise;
    }
    return result;
  });
  const pending = page.openSavedSummary();
  await started.promise;
  expect(page.data.savedSummary).toEqual({ kind: 'loading' });
  if (reason === 'cancel') page.closeSavedSummary();
  else if (reason === 'chapter') page.showChapter({ currentTarget: { dataset: { chapter: 'goal' } } });
  else page.onHide();
  expect(page.data.savedSummary).toBeNull();
  gate.resolve();
  await pending;
  expect(page.data.savedSummary).toBeNull();
});

it('clears the private view when only the final Scene read reports an expired session', async () => {
  const responses = savedSummaryScope();
  const { page } = await openProgressHost(responses);
  await page.openSavedSummary();
  expect(page.data.savedSummary.kind).toBe('document');
  responses[path] = [401, { code: 'UNAUTHENTICATED', message: 'expired' }];
  await page.openSavedSummary();
  expect(page.data.savedSummary).toBeNull();
  expect(page.data.entry.kind).toBe('unavailable');
  expect(page.connectedContext).toBeUndefined();
});

it('clears the old saved summary on mismatched references, a switched case and lost access', async () => {
  const responses = savedSummaryScope();
  const { page, raw } = await openProgressHost(responses);
  await page.openSavedSummary();
  expect(page.data.savedSummary).toEqual({ kind: 'document', document: publicSavedSummary });
  const wrongScene = structuredClone(responses[path][1]);
  const summaryArtifact = wrongScene.artifacts.find(artifact => artifact.type === 'SOLUTION_SUMMARY');
  summaryArtifact.sourceRefs = [];
  responses[path] = [200, wrongScene];
  await page.openSavedSummary();
  expect(page.data.savedSummary).toMatchObject({ kind: 'unavailable' });
  expect(JSON.stringify(page.data.savedSummary)).not.toContain(publicSavedSummary.title);
  expect(page.data.entry.kind).toBe('detail');
  responses['/api/v1/cases'] = [200, { items: [{ ...responses['/api/v1/cases'][1].items[0], id: timelineId }] }];
  await page.openSavedSummary();
  expect(page.data.savedSummary).toMatchObject({ kind: 'unavailable' });
  expect(JSON.stringify(page.data.savedSummary)).not.toContain(publicSavedSummary.title);
  expect(page.data.entry.kind).toBe('detail');
  responses['/api/v1/families/current'] = [200, { id: timelineId, createdAt: openAssessment.updatedAt, isManager: true }];
  await page.openSavedSummary();
  expect(page.data.savedSummary).toBeNull();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  expect(JSON.stringify(page.data)).not.toContain(publicSavedSummary.title);
  expect(raw.calls.every(([, method]) => method === 'GET')).toBe(true);
});

it.each([
  ['with no completed A2010', scene => scene.nodes.shift()],
  ['with duplicate A2010 nodes', scene => scene.nodes.push(scene.nodes[0])],
  ['with a timeline from another node', scene => { scene.artifacts[0].sourceNodeCode = 'A2008'; }],
  ['with an unsupported timeline schema', scene => { scene.artifacts[0].schemaVersion = 'v2'; }],
  ['with non-object timeline data', scene => { scene.artifacts[0].data = { timeline: [] }; }],
  ['with an extra input', scene => scene.nodes[0].inputRefs.push({ type: 'SCENE_ARTIFACT', id: summaryId })],
  ['with a mismatched output', scene => { scene.nodes[0].outputRefs[0].id = timelineId; }],
  ['with duplicate summary artifacts', scene => scene.artifacts.push(scene.artifacts[1])],
  ['with ambiguous sources', scene => scene.artifacts[1].sourceRefs.push({ type: 'SCENE_ARTIFACT', id: summaryId })],
  ['with a different derived timeline', scene => { scene.artifacts[1].data.derivedFromTimelineArtifactId = caseId; }],
  ['with an unsupported summary schema', scene => { scene.artifacts[1].schemaVersion = 'v2'; }],
  ['with an invalid title', scene => { scene.artifacts[1].data.document.title = 42; }],
  ['with a mismatched scene version', scene => { scene.caseVersion = 5; }],
  ['with a mismatched scene case', scene => { scene.caseId = timelineId; }],
  ['with a mismatched formulation version', (_, result) => { result.caseVersion = 5; }],
  ['with a presented understanding', (_, result) => { result.current = { ...confirmedUnderstanding, status: 'PRESENTED' }; }],
  ['with a stale understanding', (_, result) => { result.current = { ...confirmedUnderstanding, reviewState: 'NEEDS_REVIEW' }; }],
  ['with a closed case', (_, __, record) => { record.status = 'CLOSED'; }],
  ['with a newer case version', (_, __, record) => { record.version++; }],
])('refuses a saved summary read %s', async (_name, mutate) => {
  const responses = savedSummaryScope();
  mutate(responses[path][1], responses[formulationPath][1], responses[summaryPath][1]);
  const { journey, calls } = scenario(responses);
  expect(await journey.readAuthorisedSavedSummary(context, { caseId, version: 4 })).toEqual({ kind: 'unavailable' });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it('returns session-unavailable for a saved summary read when the current family is no longer authorised', async () => {
  const responses = savedSummaryScope();
  responses['/api/v1/families/current'] = [200, { id: timelineId, createdAt: openAssessment.updatedAt, isManager: true }];
  const { journey, calls } = scenario(responses);
  expect(await journey.readAuthorisedSavedSummary(context, { caseId, version: 4 })).toEqual({ kind: 'session-unavailable' });
  expect(calls.map(([route]) => route)).toEqual(['/api/v1/me', '/api/v1/families/current']);
});

it('returns A2010 summary progress to the same case latest progress without treating A3000 as a question', async () => {
  const { page, responsePanel } = await mountFamilyEntryHost();
  const pageMarkup = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  expect(pageMarkup.match(/<assessment-response[^>]*bind:assessmentprogress="(\w+)"/)?.[1]).toBe('assessmentProgress');

  const progressed = completedSummarySceneFor(3);
  const initial = { ...goalsScope };
  initial[path] = [200, summaryScene];
  initial[path + '/nodes/A2010'] = [200, summaryDetail];
  initial[path + '/nodes/A2010/responses'] = [200, progressed];
  const raw = scenario(initial);
  const transport = { request(route, method, options) {
    if (method === 'post' && route === '/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses') {
      Object.assign(initial, savedSummaryScope('GOALS', 3));
    }
    return raw.transport.request(route, method, options);
  } };
  page.connectJourney(transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  page.readAssessment();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'assessment', hasPrompt: true }));
  expect(responsePanel.data.view).toEqual({ kind: 'summary', notice: '' });

  await responsePanel.submit();
  expect(responsePanel.data.view).toEqual({ kind: 'recorded', document: publicSavedSummary,
    hasNext: false });
  expect(JSON.stringify(responsePanel.data.view)).not.toMatch(/A3000|A4001/);

  const beforeReturn = raw.calls.length;
  responsePanel.reopen();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.entry).toMatchObject({ kind: 'detail', statusLabel: '处理中', phaseLabel: '确定目标' });
  expect(page.data.entry.focusUnderstanding).toBeFalsy();
  expect(page.data.entry.canReadAssessment).toBe(false);
  expect(page.data.chapter).toBe('');
  expect(responsePanel.data.view.kind).toBe('hidden');
  expect(raw.calls.slice(beforeReturn).every(([, method]) => method === 'GET')).toBe(true);
  expect(raw.calls.slice(beforeReturn).map(([route]) => route)).toEqual(expect.arrayContaining([
    '/api/v1/me', '/api/v1/families/current', '/api/v1/cases',
    '/api/v1/cases/' + caseId, '/api/v1/cases/' + caseId + '/return-summary',
  ]));
  expect(raw.calls.every(([route, method]) => !route.includes('/nodes/A3000')
    && (method === 'GET' || route.endsWith('/scene/nodes/A2010/responses')))).toBe(true);
  expect(raw.calls.filter(([, method]) => method === 'POST')).toHaveLength(1);
  page.onHide();
});

it.each([
  [0, 'FURTHER_ASSESSMENT', '01004'],
  [2, 'CONTINUE_DIGITAL_USE', 'A2003'],
])('leaves the A2002 %s choice to its approved next node %s', async (index, choice, nextCode) => {
  const nextNode = { ...next, nodeCode: nextCode, sourceNodeCode: nextCode };
  const nextReachable = { ...reachable, nodeCode: nextCode, sourceNodeCode: nextCode };
  const progressedScene = { ...scene, nodes: [consumed, nextNode], reachableNodes: [nextReachable],
    currentNode: nextNode, activeNodes: [nextNode] };
  const { transport, calls } = replay({ progressed: progressedScene });
  const outcome = await answerAssessmentChoice(transport, context, projectChoicePrompt(detail), index, key, createRequestOwner().signal);
  expect(outcome).toEqual({ kind: 'recorded', hasNext: true });
  expect(outcome.returnsHome).toBeUndefined();
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
  expect(JSON.parse(calls[0].data)).toEqual({
    targetPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: node.revision,
    expectedScenePackageVersion: 'v1', response: { choice },
  });
});

function otherContentRecovery() {
  return {
    reasonCode: 'DIRECT_IMPACT_MISSING_FAMILY', correctionTargetNodeCode: 'A1001',
    missingRequirements: [{ evidenceCode: 'a1001.impact.sleep', evidenceFamily: 'SLEEP',
      missingState: 'UNKNOWN', nodeCode: 'A1001', reasonCode: 'DIRECT_IMPACT_MISSING_FAMILY' }],
  };
}

it.each([
  ['missing receipt branch', values => { values.receipt.nodes[0].branchReasonCodes = []; }],
  ['missing readback branch', values => { values.readback.nodes[0].branchReasonCodes = []; }],
  ['different readback branch', values => { values.readback.nodes[0].branchReasonCodes = ['USER_WANTS_FURTHER_ASSESSMENT']; }],
  ['mixed receipt branch', values => { values.receipt.nodes[0].branchReasonCodes.push('SERVICE_DECISION'); }],
  ['missing receipt route reason', values => { values.receipt.routeReasonCode = null; }],
  ['wrong readback route reason', values => { values.readback.routeReasonCode = 'USER_WANTS_FURTHER_ASSESSMENT'; }],
  ['active receipt follow-up', values => { values.receipt.activeNodes = [{ ...next }]; }],
  ['active readback follow-up', values => { values.readback.activeNodes = [{ ...next }]; }],
  ['receipt recovery', values => { values.receipt.recovery = otherContentRecovery(); }],
  ['readback recovery', values => { values.readback.recovery = otherContentRecovery(); }],
  ['wrong receipt case', values => { values.receipt.caseId = caseId + '-other'; }],
  ['wrong readback target', values => { values.readback.targetPersonId = testReadContext.personId; }],
  ['wrong readback package', values => { values.readback.scenePackageVersion = 'v2'; }],
  ['stale readback revision', values => { values.readback.nodes[0].revision = node.revision; }],
  ['different readback revision', values => { values.readback.nodes[0].revision = values.receipt.nodes[0].revision + 1; }],
])('does not report the A2002 other-content return on %s', async (_name, mutate) => {
  const receipt = structuredClone(otherContentCompleted);
  const readback = structuredClone(otherContentCompleted);
  mutate({ receipt, readback });
  const { transport, calls } = replay({ write: [200, receipt], readback });
  const outcome = await answerAssessmentChoice(transport, context, projectChoicePrompt(detail), 1, key, createRequestOwner().signal);
  expect(outcome).toEqual({ kind: 'uncertain' });
  expect(calls[0].method).toBe('POST');
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  expect(calls.slice(1).every(call => call.method === 'GET')).toBe(true);
});

it('does not report the A2002 other-content return after lost access or a late cancellation', async () => {
  const forbidden = replay({ write: [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }] });
  expect(await answerAssessmentChoice(forbidden.transport, context, projectChoicePrompt(detail), 1, key, createRequestOwner().signal))
    .toEqual({ kind: 'denied' });
  expect(forbidden.calls.filter(call => call.method === 'POST')).toHaveLength(1);
  expect(forbidden.calls.some(call => call.method === 'GET')).toBe(false);

  const owner = createRequestOwner();
  const { transport } = replay({ progressed: otherContentCompleted });
  const base = transport.request.bind(transport);
  const late = { request(route, method, ...args) {
    const pending = base(route, method, ...args);
    if (method === 'post') owner.cancel();
    return pending;
  } };
  expect(await answerAssessmentChoice(late, context, projectChoicePrompt(detail), 1, key, owner.signal))
    .toEqual({ kind: 'denied' });
});

it('records the explicit A2002 other-content choice, returns home through the original button and does not open another question', async () => {
  const { page, responsePanel } = await mountFamilyEntryHost();
  const { transport, calls } = replay({ progressed: otherContentCompleted });
  const transportSpy = vi.spyOn(transport, 'request');
  page.connectJourney(transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  page.readAssessment();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'assessment', hasPrompt: true }));
  await vi.waitFor(() => expect(responsePanel.data.view.kind).toBe('question'));
  expect(responsePanel.data.view).toMatchObject({
    kind: 'question', selected: -1,
    options: ['合成愿意进一步评估', '合成了解其他内容', '合成坚持当前问题'],
  });
  responsePanel.choose({ currentTarget: { dataset: { index: 1 } } });
  expect(responsePanel.data.view).toMatchObject({ kind: 'question', selected: 1 });
  expect(transportSpy.mock.calls.filter(([, method]) => method === 'post')).toHaveLength(0);
  await responsePanel.submit();
  expect(responsePanel.data.view).toEqual({ kind: 'recorded', hasNext: false, returnsHome: true });
  expect(calls.map(call => call.method)).toEqual(['GET', 'POST', 'GET']);
  const posts = transportSpy.mock.calls.filter(([, method]) => method === 'post');
  expect(posts).toHaveLength(1);
  expect(posts[0][0]).toBe('/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses');
  expect(JSON.parse(calls[1].data)).toEqual({
    targetPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: node.revision,
    expectedScenePackageVersion: 'v1', response: { choice: 'OTHER_CONTENT' },
  });
  const beforeReturn = transportSpy.mock.calls.length;
  responsePanel.reopen();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  const afterReturn = transportSpy.mock.calls.slice(beforeReturn);
  expect(afterReturn.length).toBeGreaterThan(0);
  expect(afterReturn.every(([, method]) => method === 'get')).toBe(true);
  expect(afterReturn.map(([route]) => route)).toEqual(expect.arrayContaining([
    '/api/v1/me', '/api/v1/families/current', '/api/v1/cases',
  ]));
  expect(afterReturn.some(([route]) => route === '/api/v1/cases/{id}/scene'
    || route === '/api/v1/cases/{id}/scene/nodes/{nodeCode}')).toBe(false);
  expect(calls.map(call => call.method)).toEqual(['GET', 'POST', 'GET']);
  page.onHide();
});

it('shows the recorded A2002 other-content stop message on a fresh read without node detail or prompt', async () => {
  for (const currentNode of [otherContentCompleted.currentNode, null]) {
    const { journey, calls } = scenario({ ...assessmentResponses,
      [path]: [200, { ...otherContentCompleted, currentNode }] });
    const result = await journey.readAuthorisedAssessment(context, locator);
    expect(result).toMatchObject({ kind: 'assessment', body: null,
      stopMessage: expect.stringMatching(/已记录.*首页/) });
    expect(result.hasPrompt).toBeUndefined();
    expect(result.prompt).toBeUndefined();
    expect(calls.every(([, method]) => method === 'GET')).toBe(true);
    expect(calls.some(([route]) => route.includes('/scene/nodes/'))).toBe(false);
  }
});

it('shows the recorded A2002 other-content message on a fresh relogin page with only GET requests', async () => {
  const { page, responsePanel } = await mountFamilyEntryHost();
  const { transport, calls } = replay({ scene: otherContentCompleted });
  const transportSpy = vi.spyOn(transport, 'request');
  const configurePanel = vi.spyOn(responsePanel, 'configure');
  page.connectJourney(transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  page.readAssessment();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('assessment'));
  expect(page.data.entry).toMatchObject({ kind: 'assessment', body: null,
    stopMessage: expect.stringMatching(/已记录.*首页/) });
  expect(page.data.entry.hasPrompt).toBeUndefined();
  expect(page.data.entry.prompt).toBeUndefined();
  expect(configurePanel).not.toHaveBeenCalled();
  expect(calls.map(call => call.method)).toEqual(['GET']);
  expect(transportSpy.mock.calls.every(([, method]) => method === 'get')).toBe(true);
  expect(transportSpy.mock.calls.some(([route, , options]) => route === '/api/v1/cases/{id}/scene/nodes/{nodeCode}'
    && options?.pathParams?.nodeCode === 'A2002')).toBe(false);
  page.onHide();
});

it.each([
  ['scene case mismatch', value => { value.caseId = timelineId; }],
  ['scene version mismatch', value => { value.caseVersion++; }],
  ['missing completed evidence', value => { value.nodes = []; value.currentNode = null; }],
  ['wrong source node', value => { value.nodes[0].sourceNodeCode = 'A2001'; }],
  ['not completed', value => { value.nodes[0].status = 'IN_PROGRESS'; }],
  ['missing branch reason', value => { value.nodes[0].branchReasonCodes = []; }],
  ['wrong branch reason', value => { value.nodes[0].branchReasonCodes = ['USER_WANTS_FURTHER_ASSESSMENT']; }],
  ['mixed branch reason', value => { value.nodes[0].branchReasonCodes = ['USER_WANTS_OTHER_CONTENT', 'SERVICE_DECISION']; }],
  ['missing route reason', value => { value.routeReasonCode = null; }],
  ['wrong route reason', value => { value.routeReasonCode = 'USER_WANTS_FURTHER_ASSESSMENT'; }],
  ['active follow-up', value => { value.activeNodes = [{ ...next }]; }],
  ['duplicate A2002', value => { value.nodes.push(structuredClone(value.nodes[0])); }],
])('keeps the fresh A2002 read unknown on %s', async (_name, mutate) => {
  const sceneValue = structuredClone(otherContentCompleted);
  mutate(sceneValue);
  const { journey, calls } = scenario({ ...assessmentResponses, [path]: [200, sceneValue] });
  expect(await journey.readAuthorisedAssessment(context, locator)).toEqual({ kind: 'unknown' });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  expect(calls.some(([route]) => route.includes('/scene/nodes/'))).toBe(false);
});

it('keeps A2002 recovery requirements and other active assessment nodes on their existing paths', async () => {
  const recoveryScene = structuredClone(otherContentCompleted);
  recoveryScene.recovery = otherContentRecovery();
  const recovery = scenario({ ...assessmentResponses, [path]: [200, recoveryScene] });
  const recoveryResult = await recovery.journey.readAuthorisedAssessment(context, locator);
  expect(recoveryResult).toMatchObject({ kind: 'assessment-recovery' });
  expect(recoveryResult.stopMessage).toBeUndefined();
  expect(recovery.calls.some(([route]) => route.includes('/scene/nodes/'))).toBe(false);

  const activeScene = { ...scene, nodes: [otherContentCompletedNode, interviewNode], activeNodes: [interviewNode],
    reachableNodes: [interviewReachable], currentNode: interviewNode };
  const active = scenario({ ...assessmentResponses, [path]: [200, activeScene],
    [path + '/nodes/A2003']: [200, interviewDetail] });
  const activeResult = await active.journey.readAuthorisedAssessment(context, locator);
  expect(activeResult).toMatchObject({ kind: 'assessment', prompt: { kind: 'interview', nodeCode: 'A2003' } });
  expect(activeResult.stopMessage).toBeUndefined();
  expect(active.calls.some(([route]) => route === path + '/nodes/A2003')).toBe(true);
});

it('keeps the existing session-unavailable result on an expired fresh A2002 read without writing', async () => {
  const { journey, calls } = scenario({ ...assessmentResponses,
    [path]: [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }] });
  expect(await journey.readAuthorisedAssessment(context, locator)).toEqual({ kind: 'session-unavailable' });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  expect(calls.some(([route]) => route.includes('/scene/nodes/'))).toBe(false);
});

function afterAdviceReplay({ lost = false, alter = value => value, cache = 'private, no-store', hold = false, viewStatus = 200,
  alterReceipt = value => value, alterReadback = value => value, rejectBeforeDispatch = false } = {}) {
  const priorChoice = { ...assessmentNode.node, nodeCode: 'A2001', sourceNodeCode: 'A2001',
    status: 'COMPLETED', revision: 3, branchReasonCodes: ['USER_WANTS_GENERAL_ADVICE'], completedAt: openAssessment.updatedAt };
  const priorAdvice = { ...priorChoice, nodeCode: 'A1000', sourceNodeCode: 'A1000', revision: 4, branchReasonCodes: ['RETURN_MAIN'] };
  const before = { ...assessmentScene, targetPersonId, nodes: [priorChoice, priorAdvice],
    currentNode: null, activeNodes: [], reachableNodes: [], recovery: null, routeReasonCode: 'RETURN_MAIN' };
  const offered = { status: 'AVAILABLE', caseId, targetPersonId, caseVersion: locator.version, scenePackageVersion: 'v1',
    a2001NodeRevision: priorChoice.revision, a1000NodeRevision: priorAdvice.revision, allowedChoices: ['CONTINUE_DIGITAL_USE'] };
  const next = { ...assessmentNode.node, nodeCode: 'A2003', sourceNodeCode: 'A2003', status: 'AVAILABLE',
    revision: 1, completedAt: null, branchReasonCodes: [] };
  const after = { ...before, caseVersion: before.caseVersion + 1, currentNode: next, activeNodes: [next],
    nodes: [{ ...priorChoice, revision: priorChoice.revision + 1, branchReasonCodes: ['USER_CONTINUES_DIGITAL_USE'] }, priorAdvice, next],
    reachableNodes: [{ ...reachable, nodeCode: 'A2003', sourceNodeCode: 'A2003' }], routeReasonCode: 'USER_CONTINUES_DIGITAL_USE' };
  const initial = { ...assessmentResponses, [summaryPath + '/return-summary']: [200, {
    ...assessmentResponses[summaryPath + '/return-summary'][1], scene: { state: 'AVAILABLE', value: {
      sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1', currentNodeCode: null, activeNodeCodes: [] } },
  }] };
  const basic = scenario(initial);
  let committed = false, attempt = 0, applied = 0, deliver;
  const calls = [];
  const special = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(req) {
      const url = new URL(req.url);
      const selected = url.searchParams.get('view') === 'A2001_AFTER_ADVICE';
      calls.push({ request: req, selected });
      const reply = (statusCode, value, extra = {}) => req.success({ statusCode, data: JSON.stringify(value),
        header: { 'content-type': 'application/json', ...extra } });
      if (selected) {
        const errors = { 401: 'UNAUTHENTICATED', 403: 'COMPLIANCE_BLOCKED', 404: 'CASE_NOT_FOUND', 503: 'DEPENDENCY_UNAVAILABLE' };
        const value = viewStatus !== 200 ? { code: errors[viewStatus], message: 'synthetic' }
          : committed ? { status: 'UNAVAILABLE' } : alter(structuredClone(offered), calls.filter(x => x.selected).length);
        const send = () => reply(viewStatus, value, { 'Cache-Control': cache });
        if (hold) deliver = send;
        else queueMicrotask(send);
      } else if (req.method === 'POST') {
        ++attempt;
        if (!committed) {
          committed = true; ++applied;
          const record = { ...openAssessment, version: after.caseVersion, phase: 'PROBLEM_FORMULATION' };
          initial['/api/v1/cases'] = [200, { items: [record] }]; initial[summaryPath] = [200, record];
          initial[summaryPath + '/return-summary'] = [200, { ...initial[summaryPath + '/return-summary'][1], case: record }];
          initial[formulationPath] = [200, { caseVersion: after.caseVersion, current: { ...confirmedUnderstanding,
            status: 'PRESENTED', confirmedBy: null, confirmedAt: null } }];
        }
        if (lost && attempt === 1) queueMicrotask(() => req.fail({ errMsg: 'request:fail timeout' }));
        else queueMicrotask(() => reply(200, alterReceipt(structuredClone(after))));
      } else queueMicrotask(() => reply(200, committed ? alterReadback(structuredClone(after)) : before));
      return { abort() {} };
    },
  } });
  const transport = { request(route, method, options) {
    return route === '/api/v1/cases/{id}/scene' || route.endsWith('/responses')
      ? special.request(route, method, rejectBeforeDispatch && method === 'post' ? { ...options, timeoutMs: 0 } : options)
      : basic.transport.request(route, method, options);
  } };
  return { transport, calls, offered, applied: () => applied, deliver: () => deliver?.(), hasHeld: () => Boolean(deliver) };
}
async function openAfterAdviceHost(fixture) {
  const { page } = await mountFamilyEntryHost();
  page.connectJourney(fixture.transport, context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'detail', canCheckAfterAdvice: true }));
  expect(fixture.calls).toHaveLength(0);
  return page;
}
const afterAdvicePosts = fixture => fixture.calls.filter(x => x.request.method === 'POST').map(x => x.request);

it.each([false, true])('uses the existing native host for an explicit new after-advice choice (lost reply %s)', async lost => {
  const fixture = afterAdviceReplay({ lost });
  const page = await openAfterAdviceHost(fixture);
  const markup = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  expect(markup).toContain('bindtap="readAfterAdvice">核对是否可以继续解决');
  expect(markup).toContain('bindtap="chooseAfterAdvice"'); expect(markup).toContain('bindtap="confirmAfterAdvice"');
  page.readAfterAdvice();
  await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('available'));
  expect(JSON.stringify(page.data.entry)).not.toContain(targetPersonId);
  expect(page.data.entry.firstAnswer).toBeFalsy(); expect(page.data.entry.hasPrompt).toBeFalsy();
  page.confirmAfterAdvice(); expect(afterAdvicePosts(fixture)).toHaveLength(0);
  page.chooseAfterAdvice(); expect(page.data.entry.afterAdvice.stage).toBe('selected');
  expect(afterAdvicePosts(fixture)).toHaveLength(0);
  page.confirmAfterAdvice(); page.confirmAfterAdvice();
  await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe(lost ? 'uncertain' : 'recorded'));
  if (lost) { expect(afterAdvicePosts(fixture)).toHaveLength(1); page.confirmAfterAdvice();
    await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('recorded')); }
  const posts = afterAdvicePosts(fixture);
  expect(posts).toHaveLength(lost ? 2 : 1); expect(fixture.applied()).toBe(1); // synthetic counter only
  const expected = { targetPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: 3,
    expectedScenePackageVersion: 'v1', response: { action: 'CONTINUE_AFTER_ADVICE', choice: 'CONTINUE_DIGITAL_USE', expectedAdviceRevision: 4 } };
  const requestKey = req => Object.entries(req.header).find(([name]) => name.toLowerCase() === 'idempotency-key')?.[1];
  for (const post of posts) { expect(new URL(post.url).pathname).toBe(path + '/nodes/A2001/responses');
    expect(JSON.parse(post.data)).toEqual(expected); expect(requestKey(post)).toBe(requestKey(posts[0])); }
  expect(requestKey(posts[0])).toMatch(/^[a-f0-9]{32}$/);
  expect(fixture.calls.filter(x => x.selected).length).toBeGreaterThanOrEqual(2);
  expect(JSON.stringify(page.data.entry)).not.toContain(requestKey(posts[0]));
  page.goBack(); await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.entry.afterAdvice).toBeUndefined(); expect(page.data.entry.canCheckAfterAdvice).toBeFalsy();
  page.onHide();
});

it.each([
  { alter: () => ({ status: 'UNAVAILABLE' }) },
  { alter: v => ({ ...v, a1000NodeRevision: v.a1000NodeRevision + 1 }) },
  { alter: v => ({ ...v, caseId: targetPersonId }) },
  { alter: ({ a2001NodeRevision, a1000NodeRevision, allowedChoices, ...rest }) => rest },
  { alter: ({ a2001NodeRevision, ...rest }) => rest },
  { alter: ({ a1000NodeRevision, ...rest }) => rest },
  { alter: ({ allowedChoices, ...rest }) => rest },
  { cache: 'public, no-store' },
])('does not render an action for an unavailable or malformed after-advice offer', async options => {
  const fixture = afterAdviceReplay(options), page = await openAfterAdviceHost(fixture);
  page.readAfterAdvice(); await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('unavailable'));
  page.chooseAfterAdvice(); page.confirmAfterAdvice(); expect(afterAdvicePosts(fixture)).toHaveLength(0); page.onHide();
});

it('requires the same freshly authorised pair after confirmation and never opens an unissued replay', async () => {
  const fixture = afterAdviceReplay({ alter: (v, count) => count === 1 ? v : { status: 'UNAVAILABLE' } });
  const page = await openAfterAdviceHost(fixture); page.readAfterAdvice();
  await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('available'));
  page.chooseAfterAdvice(); page.confirmAfterAdvice();
  await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('unavailable'));
  page.confirmAfterAdvice(); expect(afterAdvicePosts(fixture)).toHaveLength(0); page.onHide();
});

it('expires the actual current session on true after-advice 401', async () => {
  const fixture = afterAdviceReplay({ viewStatus: 401 }), page = await openAfterAdviceHost(fixture);
  page.readAfterAdvice(); await vi.waitFor(() => expect(page.connectedContext).toBeUndefined());
  expect(page.data.entry.afterAdvice).toBeUndefined(); expect(afterAdvicePosts(fixture)).toHaveLength(0); page.onHide();
});

it.each([403, 404, 503])('does not turn after-advice refusal/failure %s into a recorded result or logout', async viewStatus => {
  const fixture = afterAdviceReplay({ viewStatus }), page = await openAfterAdviceHost(fixture);
  page.readAfterAdvice(); await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('unavailable'));
  expect(page.connectedContext).toBe(context); expect(afterAdvicePosts(fixture)).toHaveLength(0); page.onHide();
});

it.each([
  { alterReceipt: v => { v.nodes[0].revision++; return v; } },
  { alterReadback: v => ({ ...v, targetPersonId: testReadContext.personId }) },
  { alterReadback: v => { v.nodes[1].revision++; return v; } },
  { alterReceipt: v => ({ ...v, routeReasonCode: 'USER_WANTS_GENERAL_ADVICE' }) },
  { alterReadback: v => ({ ...v, routeReasonCode: 'USER_WANTS_GENERAL_ADVICE' }) },
  { alterReceipt: v => ({ ...v, activeNodes: [...v.activeNodes, { ...v.activeNodes[0] }] }) },
  { alterReadback: v => ({ ...v, activeNodes: [{ ...v.activeNodes[0], revision: v.activeNodes[0].revision + 1 }] }) },
  { alterReceipt: v => ({ ...v, nodes: v.nodes.filter(n => n.nodeCode !== 'A2003') }) },
  { alterReadback: v => ({ ...v, nodes: [...v.nodes, { ...v.currentNode }] }) },
  { alterReceipt: v => ({ ...v, nodes: v.nodes.map(n => n.nodeCode === 'A2003' ? { ...n, status: 'IN_PROGRESS' } : n) }) },
])('does not report success from wrong post receipt or independent readback', async options => {
  const fixture = afterAdviceReplay(options), page = await openAfterAdviceHost(fixture);
  page.readAfterAdvice(); await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('available'));
  page.chooseAfterAdvice(); page.confirmAfterAdvice();
  await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('uncertain'));
  expect(afterAdvicePosts(fixture)).toHaveLength(1); page.onHide();
});

it.each([
  [{ rejectBeforeDispatch: true }, 0],
  [{ alterReceipt: () => ({ malformed: true }) }, 1],
])('does not grant same-key replay on pre-dispatch or decoded invalid', async (options, sent) => {
  // First variant actually hits the existing transport's invalid timeout
  // guard before platform.request; second reaches platform and decoder.
  // Both expose the same kind:'invalid' to the command, which must not
  // infer dispatch or present a replay action on that ambiguous result.
  const fixture = afterAdviceReplay(options), page = await openAfterAdviceHost(fixture);
  page.readAfterAdvice(); await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('available'));
  page.chooseAfterAdvice(); page.confirmAfterAdvice();
  await vi.waitFor(() => expect(page.data.entry.afterAdvice.stage).toBe('unavailable'));
  expect(afterAdvicePosts(fixture)).toHaveLength(sent);
  page.confirmAfterAdvice();
  expect(afterAdvicePosts(fixture)).toHaveLength(sent);
  page.goBack(); await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.entry.afterAdvice).toBeUndefined();
  expect(afterAdvicePosts(fixture)).toHaveLength(sent); page.onHide();
});

it('does not allow a delayed 401 from a retired after-advice owner to clear a newer session', async () => {
  const fixture = afterAdviceReplay({ hold: true, viewStatus: 401 });
  const page = await openAfterAdviceHost(fixture); page.readAfterAdvice();
  await vi.waitFor(() => expect(fixture.hasHeld()).toBe(true));
  const nextSession = { ...context, bearerToken: 'synthetic-new-session' };
  page.connectJourney(fixture.transport, nextSession);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  fixture.deliver(); await Promise.resolve(); await Promise.resolve();
  expect(page.connectedContext).toBe(nextSession); expect(page.data.entry.afterAdvice).toBeUndefined();
  expect(afterAdvicePosts(fixture)).toHaveLength(0); page.onHide();
});

it.each([
  ['existing', 200, { items: [overview] }],
  ['unknown', 500, { code: 'INTERNAL_ERROR', message: 'synthetic' }],
])('M1 T024 does not promise entry while the separately refreshed child is %s', async (stage, status, body) => {
  let pageRegistration, childRegistration, reads = 0;
  const writes = [];
  vi.stubGlobal('Page', value => { pageRegistration = value; });
  vi.stubGlobal('Component', value => { childRegistration = value; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  await import('../../apps/miniprogram/pages/first-problem/index');
  const child = {
    ...childRegistration.methods,
    data: structuredClone(childRegistration.data),
    setData(patch, done) { this.data = { ...this.data, ...patch }; done?.(); },
    triggerEvent: vi.fn(),
  };
  const parent = {
    ...pageRegistration,
    data: structuredClone(pageRegistration.data),
    selectComponent(id) { return id === '#first-problem' ? child : null; },
    setData(patch, done) { this.data = { ...this.data, ...patch }; done?.(); },
  };
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      if (options.method !== 'GET') writes.push(path);
      const response = path === '/api/v1/me'
        ? [200, { account: { id: account, createdAt: date, status: 'ACTIVE' },
          person: { id: person, createdAt: date, profile: {
            ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT',
          } } }]
        : path === '/api/v1/families/current' ? [200, { id: family, createdAt: date, isManager: true }]
          : path === '/api/v1/cases' ? (++reads === 1 ? [200, { items: [] }] : [status, body]) : null;
      if (!response) throw new Error('Unexpected fixture request ' + options.method + ' ' + path);
      queueMicrotask(() => options.success({ statusCode: response[0], data: JSON.stringify(response[1]),
        header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  parent.connectJourney(transport, { accountId: account, personId: person, familyId: family, bearerToken: token });
  await vi.waitFor(() => expect(child.data.stage).toBe(stage));
  expect(parent.data.entry).toMatchObject({ kind: 'no-current', canStartProblem: true });
  expect(reads).toBe(2);
  // Even a direct attempt to invoke the unavailable action cannot write or create another read.
  await child.startProblem();
  expect(writes).toEqual([]);
  expect(reads).toBe(2);
  expect(child.triggerEvent).not.toHaveBeenCalled();

  const familyTemplate = readFileSync(new URL('../../apps/miniprogram/pages/family-entry/index.wxml', import.meta.url), 'utf8');
  const card = familyTemplate.slice(familyTemplate.indexOf('<view class="focus-note new-concern">'),
    familyTemplate.indexOf('<image class="phone-sprout"'));
  expect(card).toContain('<view class="x-title">孩子的数字使用</view>');
  expect(card).not.toContain('class="scope-tag x-kicker"');
  expect(card).not.toContain('当前开放');
  expect(card).not.toContain('本次可以开始');
  expect(familyTemplate).toContain('<first-problem wx:if="{{entry.canStartProblem}}" id="first-problem" bind:opencurrent="openVerifiedCurrent">');

  const childTemplate = readFileSync(new URL('../../apps/miniprogram/pages/first-problem/index.wxml', import.meta.url), 'utf8');
  const startTag = childTemplate.match(/<button\b[^>]*bindtap="startProblem"[^>]*>/s)?.[0];
  expect(startTag).toContain('wx:if="{{stage === \'ready\' || stage === \'submitting\'}}"');
  expect(['ready', 'submitting']).not.toContain(child.data.stage);
  if (stage === 'existing') {
    expect(childTemplate).toContain('你已有一件正在处理的问题。');
    expect(childTemplate).toContain('bindtap="openCurrent"');
  } else {
    expect(childTemplate).toContain('暂时无法核对当前问题。');
    expect(childTemplate).toContain('bindtap="refresh"');
  }
});

it.each([
  ['01005', 'PRIORITY_EMOTION_EXIT', '先关注孩子的情绪。你可以结束这次评估，返回首页。'],
  ['01006', 'PRIORITY_CONFLICT_EXIT', '这次先关注如何缓和亲子冲突。你可以结束这次评估，返回首页。'],
])('M1 T024 renders the distinct native exit %s, requiring explicit choice, receipt, and return', async (exitCode, reason, question) => {
  const currentNode = { ...node, nodeCode: exitCode, sourceNodeCode: exitCode };
  const exitDetail = { ...assessmentNode, targetPersonId, node: currentNode, activeNodes: [currentNode],
    content: { ...assessmentNode.content, nodeCode: exitCode } };
  expect(exitDetail.content.availability).toBe('UNAVAILABLE');
  const prompt = projectAssessmentPrompt(exitDetail);
  expect(prompt.question).toBe(question);
  expect(prompt.options).toEqual([{ value: 'EXIT', label: '结束这个分支，返回首页' }]);
  for (const invalid of [
    { ...exitDetail, activeNodes: [] },
    { ...exitDetail, activeNodes: [{ ...currentNode, revision: currentNode.revision + 1 }] },
    { ...exitDetail, activeNodes: [{ ...currentNode, status: currentNode.status === 'IN_PROGRESS' ? 'AVAILABLE' : 'IN_PROGRESS' }] },
    { ...exitDetail, node: { ...currentNode, sourceNodeCode: 'A1000' } },
    { ...exitDetail, content: { ...exitDetail.content, nodeCode: 'A1000' } },
  ]) expect(projectAssessmentPrompt(invalid)).toBeUndefined();

  const closed = { ...scene, nodes: [{ ...currentNode, revision: 2, status: 'COMPLETED', branchReasonCodes: [reason] }],
    currentNode: null, activeNodes: [] };
  const denied = replay({ progressed: closed });
  expect(await answerAssessment(denied.transport, { ...context, readOnly: true }, prompt, 0, key, createRequestOwner().signal))
    .toEqual({ kind: 'denied' });
  expect(await answerAssessment(denied.transport, context, { ...prompt, caseId: person }, 0, key, createRequestOwner().signal))
    .toEqual({ kind: 'denied' });
  expect(await answerAssessment(denied.transport, context, { ...prompt, caseVersion: locator.version + 1 }, 0, key, createRequestOwner().signal))
    .toEqual({ kind: 'changed' });
  expect(denied.calls.every(call => call.method === 'GET')).toBe(true);

  let registration;
  vi.stubGlobal('Component', value => { registration = value; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/assessment-response/index');
  const component = { ...registration.methods, data: structuredClone(registration.data), triggerEvent: vi.fn(),
    setData(fields) { this.data = { ...this.data, ...fields }; } };
  const template = readFileSync(new URL('../../apps/miniprogram/pages/assessment-response/index.wxml', import.meta.url), 'utf8');
  expect(template).toContain('{{view.question}}');
  const choose = template.match(/data-index="\{\{index\}\}" bindtap="(\w+)"/)[1];
  const submit = template.match(/disabled="\{\{view.selected < 0\}\}" bindtap="(\w+)"/)[1];
  const reopen = template.match(/bindtap="(\w+)">\{\{view.kind === 'recorded' && view.returnsHome \? '返回首页'/)[1];
  const { transport, calls } = replay({ progressed: closed });
  component.configure(transport, context, prompt);
  expect(component.data.view).toMatchObject({ kind: 'question', question, selected: -1 });
  await component[submit]();
  expect(calls).toHaveLength(0);
  component[choose]({ currentTarget: { dataset: { index: 0 } } });
  expect(calls).toHaveLength(0);
  await component[submit]();
  expect(component.data.view).toEqual({ kind: 'recorded', hasNext: false, returnsHome: true });
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
  expect(JSON.parse(calls[0].data)).toMatchObject({ expectedCaseVersion: locator.version, targetPersonId,
    expectedNodeRevision: currentNode.revision, expectedScenePackageVersion: 'v1', response: { action: 'EXIT' } });
  expect(component.triggerEvent).not.toHaveBeenCalled();
  component[reopen]();
  expect(component.triggerEvent).toHaveBeenCalledWith('assessmenthome');
  expect(calls.map(call => call.method)).toEqual(['POST', 'GET']);
});

import { intakeFixture } from './assessment-fixtures.mjs';
import { returnSummary as m1Summary } from './fixtures.mjs';
it.each(['B','UNKNOWN','DECLINED'])('opens the seen 01003 from the actual case page, selects and explicitly posts %s without rechecking F',async choice=>{
  let pageDef,panelDef;
  vi.stubGlobal('Page',def=>pageDef=def);vi.stubGlobal('Component',def=>panelDef=def);
  vi.stubGlobal('wx',{getRandomValues({success}){success({randomValues:new Uint8Array(16).fill(91).buffer});}});
  await import('../../apps/miniprogram/pages/family-entry/index');
  await import('../../apps/miniprogram/pages/assessment-response/index');
  const f=intakeFixture(readFileSync('Docs/V1产品需求.md','utf8'),'01003'), initial=f.commit('A2003'), response=[],caseUrl='/api/v1/cases/'+caseId;
  initial.reachableNodes.push(f.scene.reachableNodes[0]);
  const record={...openAssessment,phase:'GOALS'};
  Object.assign(f.responses,{ '/api/v1/cases':[200,{items:[record]}],[caseUrl]:[200,record],[caseUrl+'/return-summary']:[200,m1Summary(record)] });
  const {transport:original}=scenario(f.responses);
  const transport={request(path,method,args,...rest){
    if(method==='post'){
      response.push(args);const saved={...initial.nodes[0],revision:3,branchReasonCodes:['SERVICE_DECISION']};
      const after={...initial,nodes:[saved,initial.currentNode]};f.responses[f.path]=[200,after];
      f.responses[f.url]=[200,{...f.responses[f.url][1],node:saved}];f.responses[f.url+'/responses']=[200,after];
    }
    return original.request(path,method,args,...rest);
  }};
  const panel={...panelDef.methods,data:{...panelDef.data},setData(change){Object.assign(this.data,change);},triggerEvent:vi.fn()};
  const page={...pageDef,data:{...pageDef.data},selectComponent(selector){return this.data.entry?.hasPrompt&&selector==='#assessment-response'?panel:null;},
    setData(change,rendered){Object.assign(this.data,change);rendered?.();}};
  page.connectJourney(transport,context);await vi.waitFor(()=>expect(page.data.entry.kind).toBe('current'));page.openCurrent();
  await vi.waitFor(()=>expect(page.data.entry.canLocatePrevious).toBe(true));
  const familyWxml=readFileSync('apps/miniprogram/pages/family-entry/index.wxml','utf8');
  const action=familyWxml.match(/wx:if="{{entry.canLocatePrevious}}" bindtap="(\w+)"/)[1];page[action]();
  await vi.waitFor(()=>expect(panel.data.view.kind).toBe('intake'));expect(panel.data.view.correcting).toBe(true);
  expect(panel.data.view.options.every(item=>!item.selected)).toBe(true);expect(response).toHaveLength(0);
  panel.toggleIntake({currentTarget:{dataset:{index:panel.data.view.options.findIndex(item=>item.value===choice)}}});
  expect(response).toHaveLength(0);await Promise.all([panel.submit(),panel.submit()]);
  expect(response).toHaveLength(1);expect(response[0].body).toEqual({targetPersonId:f.scene.targetPersonId,expectedCaseVersion:record.version,
    expectedNodeRevision:2,expectedScenePackageVersion:'v1',expectedIntakePublicationRef:f.detail.content.intakePublicationRef,
    response:choice==='B'?{state:'KNOWN',selection:'B'}:{state:choice}});
  expect(panel.data.view.kind).toBe('recorded');panel.reopen();expect(panel.triggerEvent).toHaveBeenCalledWith('assessmentprogress');
});

it('replaces the family-entry screen with one render, cancelling old authorised work before new loading',async()=>{
  vi.resetModules();let definition;vi.stubGlobal('Page',value=>definition=value);
  await import('../../apps/miniprogram/pages/family-entry/index');
  const {transport,calls}=scenario({...assessmentResponses,'/api/v1/cases':[200,{items:[openAssessment]}]});
  const rendered=[];const page={...definition,data:structuredClone(definition.data),selectComponent(){return null;},
    setData(change,done){if(change.entry)rendered.push(change.entry.kind);Object.assign(this.data,change);done?.();}};
  page.connectJourney(transport,context);await vi.waitFor(()=>expect(page.data.entry.kind).toBe('current'));
  const old=page.screen,offset=rendered.length;
  page.connectJourney(transport,{...context});await vi.waitFor(()=>expect(page.data.entry.kind).toBe('current'));
  expect(rendered.slice(offset)).toEqual(['loading','current']);expect(page.screen).not.toBe(old);
  expect(calls.every(c=>c[1]==='GET')).toBe(true);
});

it('disposes a replaced entry screen without a second repaint, cancels a late read and does not resurrect it; normal clear still renders',async()=>{
  let resume,signal,reads=0;const views=[],nav=[];
  const journey={readAuthorisedCurrent(_context,cancel){reads++;signal=cancel;return new Promise(resolve=>{resume=resolve;});}};
  const screen=createEntryScreen(journey,view=>views.push(view.kind),context,(_section,visible)=>nav.push(visible));
  const pending=screen.refresh();expect(views).toEqual(['loading']);
  screen.dispose();expect(signal.cancelled).toBe(true);expect(nav).toEqual([false]);expect(views).toEqual(['loading']);
  resume({kind:'no-current'});await pending;await screen.refresh();expect(reads).toBe(1);expect(views).toEqual(['loading']);
  const ordinary=createEntryScreen(journey,view=>views.push(view.kind),context);
  ordinary.clear();expect(views).toEqual(['loading','loading']);
});
