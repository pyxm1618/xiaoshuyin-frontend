import { describe, expect, it, vi } from 'vitest';
import { account, caseId, date, family, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { readReviewHistory } from '../../apps/miniprogram/pages/family-review/reader';

const context = testReadContext;
const locator = { caseId, version: overview.version };
const endpoint = path => '/api/v1/cases/' + caseId + '/scene/nodes/' + path;
const uuid = number => 'f0000000-0000-4000-8000-' + String(number).padStart(12, '0');
const subject = { familyId: family, caseId, scenePackageVersion: 'v1' };
const contract = { ...subject, contractId: uuid(20), contractVersion: 1, contractRevision: 3, contractStatus: 'ACTIVE' };
const alliance = {
  ...subject,
  familyAllianceSubject: { selectionRevision: 2 },
  selectedTargets: [{ id: uuid(30), targetCode: 'SLEEP', selectionRevision: 2, revision: 4 }],
};
function artifact(path, snapshot, revision, overrides = {}) {
  return {
    id: uuid(50 + revision),
    type: 'DIGITAL_USE_' + path + '_EFFECT_EVALUATION',
    sourceNodeCode: path, schemaVersion: 'v1', createdAt: date, sourceRefs: [], revision,
    data: {
      subject: snapshot, nodeCode: path, completion: 'REVIEW_COMPLETE',
      stream: path === 'A5001' ? 'FAMILY_ALLIANCE_REVIEW' : 'PHONE_USE_CONTRACT_REVIEW',
      submittedBy: { accountId: account, personId: person, provenance: 'AUTHENTICATED_ACTOR' },
      normalizedResponse: { material: '合成私密答复' },
      ...overrides,
    },
  };
}
function scene(path, artifacts) {
  return {
    targetPersonId: uuid(6), caseId, caseVersion: overview.version, sceneCode: 'DIGITAL_USE', scenePackageVersion: 'v1',
    node: { nodeCode: path, sourceNodeCode: path, status: 'COMPLETED', revision: 3,
      branchReasonCodes: [], inputRefs: [], outputRefs: [], enteredAt: date, completedAt: date },
    activeNodes: [], reachableNodes: [], artifacts, targetSelectionRevision: 10, targets: [], routeReasonCode: null, recovery: null,
    downstream: { routeIntent: 'A4012', available: true, reasonCode: null },
    content: { nodeCode: path, contentVersion: 'v1', availability: 'UNAVAILABLE',
      authorityKind: null, provenance: null, body: null, question: null, missing: [] },
    targetCatalog: null,
  };
}
const reply = (path, records) => [200, scene(path, records)];

async function createPanel() {
  let registration;
  vi.resetModules();
  vi.stubGlobal('Component', options => { registration = options; });
  await import('../../apps/miniprogram/pages/family-review/index');
  const panel = { ...registration.methods, data: registration.data, triggerEvent: vi.fn(),
    setData(update) { this.data = { ...this.data, ...update }; } };
  return { panel, registration };
}

describe('two path review history', () => {
  it('reads each path on demand and preserves historical subject versions using the real JSON transport', async () => {
    const { transport, calls } = scenario({
      [endpoint('A5001')]: reply('A5001', [artifact('A5001', alliance, 1)]),
      [endpoint('A5002')]: reply('A5002', [
        artifact('A5002', contract, 1),
        artifact('A5002', { ...contract, contractId: uuid(21), contractVersion: 2, contractRevision: 1 }, 2),
      ]),
    });
    const familyHistory = await readReviewHistory(transport, context, locator, 'A5001');
    expect(familyHistory).toMatchObject({ kind: 'history', records: [
      { path: 'A5001', selectionRevision: 2, targets: [{ id: uuid(30), label: '睡眠', revision: 4 }] },
    ] });
    expect(calls.map(call => call[0]).filter(path => path.includes('/scene/nodes/'))).toEqual([endpoint('A5001')]);
    expect(await readReviewHistory(transport, context, locator, 'A5002')).toMatchObject({ kind: 'history', records: [
      { path: 'A5002', contractId: uuid(21), version: 2, contractRevision: 1 },
      { path: 'A5002', contractId: uuid(20), version: 1, contractRevision: 3 },
    ] });
    expect(calls.every(([, method, authorization]) => method === 'GET' && authorization === 'Bearer ' + context.bearerToken)).toBe(true);
    expect(JSON.stringify(familyHistory)).not.toMatch(/A4012|合成私密答复/);
  });

  it('uses the same empty view for no history and history outside the current audience, path or version scope', async () => {
    const path = 'A5002';
    const otherAuthor = artifact(path, contract, 1, {
      submittedBy: { accountId: account, personId: uuid(9), provenance: 'AUTHENTICATED_ACTOR' },
    });
    const read = async records => {
      const { transport } = scenario({ [endpoint(path)]: reply(path, records) });
      return readReviewHistory(transport, context, locator, path);
    };
    const empty = await read([]);
    expect(empty).toEqual({ kind: 'history', records: [] });
    for (const record of [
      otherAuthor,
      artifact('A5001', alliance, 2),
      artifact(path, { ...contract, caseId: uuid(9) }, 3),
      artifact(path, { ...contract, contractRevision: '3' }, 4),
    ]) {
      expect(await read([record])).toEqual(empty);
    }
  });

  it.each([
    [401, 'UNAUTHENTICATED', 'unavailable'],
    [404, 'CASE_NOT_FOUND', 'unavailable'],
    [422, 'SCENE_NODE_UNREACHABLE', 'unreachable'],
    [409, 'STALE_SCENE_PACKAGE', 'stale'],
    [409, 'SAFETY_HOLD_BLOCKED', 'safety'],
  ])('reads HTTP %i %s as %s', async (status, code, kind) => {
    const path = 'A5001';
    const { transport } = scenario({ [endpoint(path)]: [status, { code, message: 'isolated' }] });
    expect(await readReviewHistory(transport, context, locator, path)).toEqual({ kind });
  });

  it('does not read a node before explicit authority, active case binding and the safety check', async () => {
    const noPermission = scenario();
    expect(await readReviewHistory(noPermission.transport, { ...testReadContext, readOnly: true }, locator, 'A5002')).toEqual({ kind: 'unavailable' });
    expect(noPermission.calls).toEqual([]);
    const wrongFamily = scenario();
    expect(await readReviewHistory(wrongFamily.transport, { ...context, familyId: uuid(8) }, locator, 'A5002'))
      .toEqual({ kind: 'unavailable' });
    expect(wrongFamily.calls).toHaveLength(2);
    const safety = scenario({ '/api/v1/cases': [200, { items: [{ ...overview, status: 'SAFETY_HOLD' }] }] });
    expect(await readReviewHistory(safety.transport, context, locator, 'A5002')).toEqual({ kind: 'safety' });
    expect(safety.calls).toHaveLength(3);
  });

  it('withholds a mismatched case, version or path even on a successful response', async () => {
    const path = 'A5001';
    const input = scene(path, [artifact(path, alliance, 1)]);
    for (const [overrides, kind] of [
      [{ caseId: uuid(9) }, 'unavailable'],
      [{ caseVersion: locator.version + 1 }, 'stale'],
      [{ node: { ...input.node, nodeCode: 'A5002' } }, 'unavailable'],
    ]) {
      const { transport } = scenario({ [endpoint(path)]: [200, { ...input, ...overrides }] });
      expect(await readReviewHistory(transport, context, locator, path)).toEqual({ kind });
    }
  });

  it('distinguishes both emotion regulation skills in history and returns through the family page to each exact current feedback', async () => {
    const path = 'A5001';
    const skills = [
      { code: 'EMOTION_REGULATION_1', label: '情绪调节技能 1', currentId: uuid(31), oldId: uuid(41),
        node: 'A3082', field: 'listening' },
      { code: 'EMOTION_REGULATION_2', label: '情绪调节技能 2', currentId: uuid(32), oldId: uuid(42),
        node: 'A3112', field: 'entry.childEmotion' },
    ];
    const snapshot = { ...alliance, selectedTargets: skills.map(skill => ({
      id: skill.oldId, targetCode: skill.code, revision: 4, selectionRevision: 2,
    })) };
    const detail = scene(path, [artifact(path, snapshot, 1)]);
    detail.targets = [...skills].reverse().map(skill => ({
      id: skill.currentId, targetCode: skill.code, selected: true, revision: 4,
      selectionRevision: detail.targetSelectionRevision, concreteTargetText: '合成目标：' + skill.label, feasibility: null,
      progress: null, progressEvidenceRefs: [], helpHistoryRefs: [], sourceRefs: [], createdAt: date,
    }));
    const feedbackNodes = skills.map(skill => {
      const feedback = scene(skill.node, []);
      feedback.node = { ...feedback.node, status: 'AVAILABLE', completedAt: null };
      feedback.activeNodes = [feedback.node];
      feedback.reachableNodes = [{ nodeCode: skill.node, sourceNodeCode: skill.node, entryModes: ['USER_INITIATED'],
        interactionRefs: [], outputRefs: [], helpOrReentryRefs: [], reasonCode: 'ISOLATED_REPLAY' }];
      feedback.content.missing = [{ contentKind: 'NODE_CONTENT_NOT_REGISTERED', authorityRef: 'synthetic', reason: '合成测试' }];
      feedback.targets = detail.targets.map(target => ({ ...target }));
      return feedback;
    });
    const { node, targetCatalog, content, ...common } = detail;
    const actions = { ...common, currentNode: feedbackNodes[0].node, nodes: feedbackNodes.map(item => item.node),
      activeNodes: feedbackNodes.map(item => item.node), reachableNodes: feedbackNodes.flatMap(item => item.reachableNodes),
      artifacts: [], targets: detail.targets.map(target => ({ ...target })) };
    const current = { ...overview, status: 'OPEN', phase: 'EXECUTION' };
    const { transport, calls } = scenario({
      '/api/v1/cases': [200, { items: [current] }], ['/api/v1/cases/' + caseId]: [200, current],
      [endpoint(path)]: [200, detail], ['/api/v1/cases/' + caseId + '/scene']: [200, actions],
      ...Object.fromEntries(feedbackNodes.map(item => [endpoint(item.node.nodeCode), [200, item]])),
    });
    const { panel } = await createPanel();
    try {
      let componentRegistration, pageRegistration;
      vi.stubGlobal('Component', options => { componentRegistration = options; });
      vi.stubGlobal('Page', options => { pageRegistration = options; });
      vi.stubGlobal('wx', { pageScrollTo: vi.fn() });
      const mount = (definition, components = {}) => ({
        ...definition.methods, data: definition.data, triggerEvent: vi.fn(),
        selectComponent(id) { return components[id]; },
        setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
      });
      await import('../../apps/miniprogram/pages/action-feedback/target-actions');
      const target = mount(componentRegistration);
      const openTarget = vi.spyOn(target, 'openTarget');
      await import('../../apps/miniprogram/pages/action-feedback/index');
      const actionPanel = mount(componentRegistration, { '#alliance-target': target });
      await import('../../apps/miniprogram/pages/family-entry/index');
      const page = {
        ...pageRegistration,
        data: { ...pageRegistration.data, entry: { kind: 'detail', section: 'progress' } },
        connectedContext: context,
        selectComponent: id => id === '#action-feedback' ? actionPanel : undefined,
        setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
      };
      let navigation;
      panel.triggerEvent = vi.fn((name, detail) => {
        expect(name).toBe('returntoreviewsubject');
        navigation = page.returnToReviewSubject({ detail });
      });
      panel.configure(transport, context, locator);
      actionPanel.configure(transport, context, locator);
      const tap = async skill => {
        page.setData({ chapter: 'review' });
        await panel.loadHistory(path);
        const view = panel.data.view;
        expect(view.records[0]).toMatchObject({ selectionRevision: 2 });
        expect(view.records[0].targets).toEqual(skills.map(item => ({ id: item.oldId, label: item.label, revision: 4 })));
        expect(view.targets.map(item => item.label).sort()).toEqual(skills.map(item => item.label));
        const button = view.targets.find(item => item.label === skill.label);
        panel.returnToSubject({ currentTarget: { dataset: { id: button.id } } });
        expect(panel.triggerEvent).toHaveBeenLastCalledWith('returntoreviewsubject', { path, target: {
          id: skill.currentId, code: skill.code, label: skill.label, revision: 4, selectionRevision: 10,
        } });
        expect(panel.data.view.kind).toBe('ready');
        await navigation;
        expect(page.data.chapter).toBe('alliance');
      };
      for (const skill of skills) {
        const start = calls.length;
        await tap(skill);
        await openTarget.mock.results.at(-1).value; // openTarget runs asynchronously behind the page event.
        expect(actionPanel.data.view.panel).toBe('target');
        expect(target.data.view).toMatchObject({
          kind: 'step', code: skill.code, stage: 'feedback', nodeCode: skill.node,
          targetId: skill.currentId, targetRevision: 4, selectionRevision: 10, maySubmit: true,
        });
        expect(target.data.text).toBe('合成目标：' + skill.label);
        expect(target.data.fields.map(field => field.key)).toContain(skill.field);
        expect(calls.slice(start).filter(([url]) => url.includes('/scene/nodes/')).map(([url]) => url))
          .toEqual([endpoint(path), endpoint(skill.node)]);
      }

      // Target changes between the review read and the fresh action list.
      actions.targets.find(item => item.id === skills[0].currentId).revision += 1;
      openTarget.mockClear();
      await tap(skills[0]);
      expect(actionPanel.data.view.panel).toBe('actions');
      expect(openTarget).not.toHaveBeenCalled();

      // A change during the subsequent precise node read also cannot open an outdated feedback form.
      actions.targets.find(item => item.id === skills[0].currentId).revision = 4;
      feedbackNodes[0].targets.find(item => item.id === skills[0].currentId).revision += 1;
      await tap(skills[0]);
      expect(openTarget).toHaveBeenCalledOnce();
      await openTarget.mock.results.at(-1).value;
      expect(target.data.view).toEqual({ kind: 'changed' });
      expect(target.data.fields).toEqual([]);
      expect(calls.every(([, method, authorization]) => method === 'GET' && authorization === 'Bearer ' + context.bearerToken)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps a path switch and page hide from rendering cancelled reads', async () => {
    const { panel, registration } = await createPanel();
    try {
      const { transport } = scenario({
        [endpoint('A5001')]: reply('A5001', [artifact('A5001', alliance, 1)]),
        [endpoint('A5002')]: reply('A5002', [artifact('A5002', contract, 1)]),
      });
      panel.configure(transport, context, locator);
      const allianceLoad = panel.loadHistory('A5001');
      const contractLoad = panel.loadHistory('A5002');
      await Promise.all([allianceLoad, contractLoad]);
      expect(panel.data).toMatchObject({ path: 'A5002', view: { kind: 'history', records: [{ path: 'A5002' }] } });
      panel.returnToSubject({ currentTarget: { dataset: {} } });
      expect(panel.triggerEvent).toHaveBeenCalledWith('returntoreviewsubject', { path: 'A5002' });
      expect(panel.data.view.kind).toBe('ready');
      const hiddenLoad = panel.loadHistory('A5001');
      registration.pageLifetimes.hide.call(panel);
      await hiddenLoad;
      expect(panel.data).toEqual({ path: '', view: { kind: 'hidden' } });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it('distinguishes the current selected target from old history and a not-released professional resource', async () => {
  const path = 'A5001';
  const currentId = uuid(31);
  const detail = scene(path, [artifact(path, alliance, 1)]);
  detail.targets = [{
    id: currentId, targetCode: 'EXERCISE', selectionRevision: detail.targetSelectionRevision, revision: 4, selected: true,
    concreteTargetText: null, feasibility: null, progress: null, progressEvidenceRefs: [], helpHistoryRefs: [], sourceRefs: [], createdAt: date,
  }];
  detail.content.missing = [{ contentKind: 'PROFESSIONAL_APPROVED_CONTENT', authorityRef: 'synthetic', reason: '待发布' }];
  const { transport, calls } = scenario({ [endpoint(path)]: [200, detail] });
  const readBack = await readReviewHistory(transport, context, locator, path);
  expect(readBack).toMatchObject({ kind: 'history', contentPending: true,
    targets: [{ id: currentId, code: 'EXERCISE', revision: 4, selectionRevision: 10 }],
    records: [{ targets: [{ id: uuid(30), label: '睡眠' }] }],
  });
  expect(calls.filter(([url]) => url.includes('/scene/nodes/'))).toEqual([[endpoint(path), 'GET', 'Bearer ' + context.bearerToken]]);
});

it('returns toward the current effective agreement when A5002 is unreached and does not select the open draft', async () => {
  const emptyTerm = { state: 'PENDING' };
  const version = {
    id: uuid(20), familyId: family, caseId, version: 1, draftRevision: 3, status: 'ACTIVE', reviewState: 'CURRENT',
    adultPartyPersonId: person, childPartyPersonId: uuid(6), childParticipationId: null,
    sourceTemplateVersion: 'isolated', dependencyRefs: [], parentConfirmation: null, childConfirmation: null,
    supersedesId: null, updateReason: null, updateTrigger: null, createdByPersonId: person,
    createdAt: date, updatedAt: date, activatedAt: date, supersededAt: null, pausedAt: null,
    terms: { purpose: emptyTerm, phoneUseRules: emptyTerm, executionPeriod: emptyTerm, parentSupportMeasures: emptyTerm,
      supervisionMeasures: emptyTerm, incentives: emptyTerm, breachResponsibilities: emptyTerm },
  };
  const { transport, calls } = scenario({
    [endpoint('A5002')]: [409, { code: 'SCENE_NODE_UNREACHABLE', message: 'isolated' }],
    ['/api/v1/cases/' + caseId + '/digital-use/contract/current/versions']: [200, {
      activeVersion: { contract: version, execution: { status: 'EXECUTABLE' } },
      openRevision: { ...version, id: uuid(21), version: 2, status: 'PENDING_CONFIRMATION', activatedAt: null },
    }],
  });
  const result = await readReviewHistory(transport, { ...context, phoneContractRead: true }, locator, 'A5002');
  expect(result).toEqual({ kind: 'unreachable', contract: { id: version.id, version: 1, revision: 3 } });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  expect(calls.filter(([path]) => path.includes('/scene/nodes/')).map(([path]) => path)).toEqual([endpoint('A5002')]);
});
