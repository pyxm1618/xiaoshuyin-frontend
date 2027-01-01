import { expect, it, vi } from 'vitest';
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
  expect(views.at(-1).canCheckSummary).toBeUndefined();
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

it.each([
  ['deferred', 'PROBLEM_FORMULATION', 3],
  ['confirmed', 'GOALS', 4],
  ['goal saved', 'GOALS', 5],
])('returns from the focused understanding to the latest same-case progress when %s', async (_, phase, version) => {
  const { screen, responses, views, calls } = await openAssessmentScreen();
  setPresented(responses);
  await screen.continueAssessment();
  expect(await screen.openAssessmentUnderstanding()).toBe('opened');

  const latest = { ...record, phase, version };
  responses['/api/v1/cases'] = [200, { items: [latest] }];
  responses[casePath] = [200, latest];
  const summary = responses[casePath + '/return-summary'][1];
  summary.case = latest;
  summary.scene = { state: 'AVAILABLE', value: { sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1',
    currentNodeCode: 'A2003', activeNodeCodes: ['A2003'] } };
  if (phase === 'GOALS') summary.understanding.value.status = 'CONFIRMED';
  responses[casePath + '/scene'][1].caseVersion = version;
  responses[casePath + '/scene/nodes/A2003'][1].caseVersion = version;
  const before = calls.length;
  await screen.back();
  expect(views.at(-1)).toMatchObject({ kind: 'detail', canReadAssessment: true,
    phaseLabel: phase === 'GOALS' ? '确定目标' : '理解问题' });
  expect(views.at(-1).focusUnderstanding).toBeUndefined();
  expect(calls.slice(before).at(-1)[0]).toBe(casePath + '/return-summary');
  await screen.readAssessment();
  expect(views.at(-1).kind).toBe('assessment');
  expect(calls.slice(before).some(([path]) => path === casePath + '/scene/nodes/A2003')).toBe(true);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it('does not follow a new primary case on return from the focused understanding', async () => {
  const { screen, responses, views, calls } = await openAssessmentScreen();
  setPresented(responses);
  await screen.continueAssessment();
  expect(await screen.openAssessmentUnderstanding()).toBe('opened');
  responses['/api/v1/cases'] = [200, { items: [{ ...record, id: formulationId }] }];
  await screen.back();
  expect(views.at(-1)).toEqual({ kind: 'unknown' });
  expect(calls.at(-1)[0]).toBe('/api/v1/cases');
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

async function mountDelayedUnderstanding() {
  const definitions = [];
  vi.resetModules();
  vi.stubGlobal('Component', definition => definitions.push(definition));
  try {
    await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
    await import('../../apps/miniprogram/pages/understanding-goal/index');
  } finally {
    vi.unstubAllGlobals();
  }

  const [formulationDefinition, understandingDefinition] = definitions;
  const formulationPanel = { ...formulationDefinition.methods, data: structuredClone(formulationDefinition.data),
    setData(update) { Object.assign(this.data, update); } };
  let rendered = false;
  const pendingRenders = [];
  const panel = { ...understandingDefinition.methods, data: structuredClone(understandingDefinition.data),
    selectComponent(selector) { return rendered && selector === '#formulation-panel' ? formulationPanel : null; },
    setData(update, done) {
      Object.assign(this.data, update);
      pendingRenders.push(() => {
        rendered = this.data.view.kind !== 'hidden';
        done?.();
      });
    },
  };
  const responses = {};
  setPresented(responses);
  const { calls, transport } = scenario(responses);
  const locator = { caseId, version: record.version };
  const offered = { kind: 'presented', id: formulationId, version: 1 };
  panel.configure(transport, testReadContext, locator);
  const opening = panel.loadPresentedUnderstanding(offered);
  function render() {
    for (const complete of pendingRenders.splice(0)) complete();
  }
  return { panel, understandingDefinition, formulationPanel, transport, opening, render, calls, locator };
}

it('loads the exact understanding when the registered formulation panel mounts after the first render', async () => {
  const { formulationPanel, opening, render, calls } = await mountDelayedUnderstanding();
  expect(calls).toEqual([]);
  render();
  await opening;
  expect(formulationPanel.data.view).toMatchObject({ kind: 'present', version: 1, canConfirm: true });
  expect(calls.filter(([path, method]) => path === formulationPath && method === 'GET')).toHaveLength(1);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it.each(['session-cleared', 'case-rebound'])('drops the pending opening before render when %s', async change => {
  const { panel, understandingDefinition, transport, opening, render, calls, formulationPanel, locator } =
    await mountDelayedUnderstanding();
  if (change === 'session-cleared') understandingDefinition.pageLifetimes.hide.call(panel);
  else panel.configure(transport, testReadContext, { ...locator, caseId: evidence.id });
  render();
  await opening;
  expect(calls).toEqual([]);
  expect(formulationPanel.data.view).toEqual({ kind: 'hidden' });
});

it('returns from the original case to the separate recheck host after a cold read, without handing over stale F or writing',async()=>{
  vi.resetModules();let def;vi.stubGlobal('Page',v=>def=v);await import('../../apps/miniprogram/pages/family-entry/index');
  const r={...record,phase:'GOALS'},resp={...assessmentResponses,'/api/v1/cases':[200,{items:[r]}],[casePath]:[200,r],
    [casePath+'/return-summary']:[200,{...returnSummary(r),understanding:{state:'AVAILABLE',value:{formulationId,formulationVersion:1,status:'CONFIRMED',reviewState:'NEEDS_REVIEW'}}}]};
  const {transport,calls}=scenario(resp),log=[];
  const host={clear(){},configure(t,c,l){log.push(['configure',l]);},loadRecheckUnderstanding(...args){log.push(['recheck',...args]);},loadPresentedUnderstanding(){throw Error('stale F');}};
  const page={...def,data:{...def.data},selectComponent(selector){return this.data.entry.kind==='detail'&&selector==='#understanding-goal'?host:null;},
    setData(change,done){Object.assign(this.data,change);done?.();}};
  page.connectJourney(transport,testReadContext);await vi.waitFor(()=>expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();await vi.waitFor(()=>expect(page.data.entry.canCheckRecheck).toBe(true));
  page.openRecheckUnderstanding();await vi.waitFor(()=>expect(log.at(-1)).toEqual(['recheck']));
  expect(log.at(-2)).toEqual(['configure',{caseId,version:r.version}]);
  expect(page.data.entry).toMatchObject({focusUnderstanding:true,focusRecheck:true});
  expect(calls.every(call=>call[1]==='GET')).toBe(true);
});
