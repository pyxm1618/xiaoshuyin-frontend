import { expect, it } from 'vitest';
import { readProblemFormulation } from '../../apps/miniprogram/pages/understanding-goal/formulation';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { createEntryScreen } from '../../apps/miniprogram/pages/family-entry/entry-screen';
import { assessmentNode, assessmentResponses, assessmentScene, openAssessment } from './assessment-fixtures.mjs';
import { caseId, date, returnSummary, scenario, testReadContext } from './fixtures.mjs';

const casePath = '/api/v1/cases/' + caseId;
const formulationPath = casePath + '/problem-formulations/current';
const record = { ...openAssessment, phase: 'PROBLEM_FORMULATION', version: 3 };
const node = { ...assessmentScene.currentNode, nodeCode: 'A2003', sourceNodeCode: 'A2003' };
const reachable = { ...assessmentScene.reachableNodes[0], nodeCode: 'A2003', sourceNodeCode: 'A2003' };
const formulationId = 'f0000000-0000-4000-8000-000000000005';
const evidence = { type: 'ASSERTION', id: 'f0000000-0000-4000-8000-000000000006' };
const formulation = { id: formulationId, caseId, version: 1, status: 'PRESENTED', reviewState: 'CURRENT',
  primaryProblem: { text: '同案合成首版理解', evidenceRefs: [evidence] }, keyFactors: [], evidenceRefs: [evidence],
  unknowns: [], conflicts: [], sceneFit: 'DIGITAL_USE', alternativeExplanations: [], reassessmentConditions: [],
  exitConditions: [], dependencyRefs: [], userResponse: null, confirmedBy: null, confirmedAt: null,
  supersedesVersion: null, createdAt: date, updatedAt: date };

async function openAssessmentScreen() {
  const responses = { ...assessmentResponses };
  const { journey, calls } = scenario(responses);
  const views = [];
  const screen = createEntryScreen(journey, view => views.push(view), { ...testReadContext, assessmentRead: true });
  await screen.refresh();
  await screen.open();
  await screen.readAssessment();
  return { screen, responses, calls, views };
}

function setPresented(responses, current = formulation) {
  responses['/api/v1/cases'] = [200, { items: [record] }];
  responses[casePath] = [200, record];
  responses[casePath + '/return-summary'] = [200, {
    ...returnSummary(record),
    understanding: { state: 'AVAILABLE', value: { formulationId, formulationVersion: 1,
      status: 'PRESENTED', reviewState: 'CURRENT' } },
  }];
  responses[casePath + '/scene'] = [200, { ...assessmentScene, caseVersion: 3, currentNode: node,
    nodes: [node], activeNodes: [node], reachableNodes: [reachable] }];
  responses[casePath + '/scene/nodes/A2003'] = [200, { ...assessmentNode, caseVersion: 3, node,
    reachableNodes: [reachable], content: { ...assessmentNode.content, nodeCode: 'A2003' } }];
  responses[formulationPath] = [200, { caseVersion: 3, current }];
}

it('opens the same case detail from the assessment after the first understanding is presented', async () => {
  const { screen, responses, calls, views } = await openAssessmentScreen();
  expect(views.at(-1).canOpenUnderstanding).toBeUndefined();
  setPresented(responses);
  await screen.continueAssessment();
  expect(views.at(-1)).toMatchObject({ kind: 'assessment', canOpenUnderstanding: true });
  expect(await screen.openAssessmentUnderstanding()).toBe('opened');
  expect(views.at(-1)).toMatchObject({ kind: 'detail', understandingLabel: '', focusUnderstanding: true });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it('keeps the assessment when the understanding is absent or changes before opening', async () => {
  const { screen, responses, views } = await openAssessmentScreen();
  setPresented(responses, null);
  await screen.continueAssessment();
  expect(views.at(-1)).toMatchObject({ kind: 'assessment' });
  expect(views.at(-1).canOpenUnderstanding).toBeUndefined();

  setPresented(responses);
  await screen.continueAssessment();
  expect(views.at(-1)).toMatchObject({ kind: 'assessment', canOpenUnderstanding: true });
  responses[formulationPath] = [200, { caseVersion: 3, current: { ...formulation, version: 2 } }];
  expect(await screen.openAssessmentUnderstanding()).toBe('unavailable');
  expect(views.at(-1)).toMatchObject({ kind: 'assessment' });
});

it('does not open another case if the primary case changes after offering the shortcut', async () => {
  const { screen, responses, calls, views } = await openAssessmentScreen();
  setPresented(responses);
  await screen.continueAssessment();
  responses['/api/v1/cases'] = [200, { items: [{ ...record, id: formulationId }] }];
  expect(await screen.openAssessmentUnderstanding()).toBe('unavailable');
  expect(views.at(-1)).toMatchObject({ kind: 'assessment' });
  expect(calls.at(-1).slice(0, 2)).toEqual(['/api/v1/cases', 'GET']);
});

it('clears the prior assessment when the understanding recheck returns an expired session', async () => {
  const { screen, responses, calls, views } = await openAssessmentScreen();
  setPresented(responses);
  await screen.continueAssessment();
  responses[formulationPath] = [401, { code: 'UNAUTHENTICATED', message: 'isolated expired session' }];
  expect(await screen.openAssessmentUnderstanding()).toBeUndefined();
  expect(views.at(-1).kind).toBe('unavailable');
  expect(calls.at(-1).slice(0, 2)).toEqual(['/api/v1/service-entry', 'GET']);
});

it('rechecks the pinned understanding at the panel and leaves the regular current read available', async () => {
  const responses = {};
  setPresented(responses);
  const { transport } = scenario(responses);
  const signal = createRequestOwner().signal;
  const locator = { caseId, version: record.version };
  const offered = { kind: 'presented', id: formulationId, version: 1 };
  const opened = await readProblemFormulation(transport, testReadContext, locator, signal, offered);
  expect(opened.view).toMatchObject({ kind: 'present', version: 1, canConfirm: true });
  responses[formulationPath] = [200, { caseVersion: 3, current: { ...formulation, id: evidence.id } }];
  const wrongRow = await readProblemFormulation(transport, testReadContext, locator, signal, offered);
  expect(wrongRow.view).toEqual({ kind: 'unavailable' });
  expect(wrongRow.basis).toBeUndefined();
  responses['/api/v1/cases'] = [200, { items: [{ ...record, version: 4 }] }];
  responses[formulationPath] = [200, { caseVersion: 4, current: { ...formulation, version: 2 } }];
  const changed = await readProblemFormulation(transport, testReadContext, locator, signal, offered);
  expect(changed.view).toEqual({ kind: 'unavailable' });
  expect(changed.basis).toBeUndefined();
  const ordinary = await readProblemFormulation(transport, testReadContext, locator, signal);
  expect(ordinary.view).toMatchObject({ kind: 'present', version: 2, canConfirm: true });
});
