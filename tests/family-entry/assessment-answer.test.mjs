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
import { caseId, scenario, testReadContext } from './fixtures.mjs';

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
    options: [{ value: 'FURTHER_ASSESSMENT', label: '合成愿意进一步评估' }, { value: 'OTHER_CONTENT', label: '合成了解其他内容' }] },
} };
const consumed = { ...node, revision: node.revision + 1, status: 'COMPLETED' };
const next = { ...node, nodeCode: '01004', sourceNodeCode: '01004', status: 'AVAILABLE' };
const progressed = { ...scene, nodes: [consumed, next], reachableNodes: [{ ...reachable, nodeCode: '01004', sourceNodeCode: '01004' }],
  currentNode: next, activeNodes: [next] };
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
