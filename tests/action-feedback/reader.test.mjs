import { describe, expect, it, vi } from 'vitest';
import { caseId, date, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { readAllianceActions } from '../../apps/miniprogram/pages/action-feedback/reader';

const openAssessment = { ...overview, status: 'OPEN' };
const availableNode = {
  nodeCode: 'A1001', sourceNodeCode: 'A1001', status: 'IN_PROGRESS', revision: 1,
  branchReasonCodes: [], inputRefs: [], outputRefs: [], enteredAt: overview.updatedAt, completedAt: null,
};
const subject = {
  targetPersonId: person, caseId, caseVersion: overview.version, sceneCode: 'DIGITAL_USE',
  scenePackageVersion: 'v1', activeNodes: [availableNode], artifacts: [],
  reachableNodes: [{ nodeCode: 'A1001', sourceNodeCode: 'A1001', entryModes: ['ROUTED'],
    interactionRefs: [], outputRefs: [], helpOrReentryRefs: [], reasonCode: 'ISOLATED_REPLAY' }],
  targetSelectionRevision: 1, targets: [], routeReasonCode: null, recovery: null,
  downstream: { routeIntent: null, available: false, reasonCode: null },
};

const assessmentScene = { ...subject, currentNode: availableNode, nodes: [availableNode] };

const locator = { caseId, version: openAssessment.version };
const casePath = '/api/v1/cases/' + caseId;
const scenePath = casePath + '/scene';
const currentCase = { ...openAssessment, phase: 'EXECUTION' };
const unknown = { state: 'UNKNOWN' };
const row = {
  needMatch: unknown, motivationMatch: { state: 'DECLINED' }, abilityMatch: unknown, challengeResistance: unknown,
};
const stored = {
  kind: 'GENERAL_MATRIX', taskPlan: { state: 'KNOWN', text: '只尝试了一晚。' }, communication: row,
  childFeedback: row, userObservation: { ...row, challengeResistance: { state: 'KNOWN', text: '回家太晚。' } },
  otherFamilyFeedback: row, modifyTarget: 'NOT_DECIDED',
};
const action = {
  id: 'f0000000-0000-4000-8000-000000000005', targetCode: 'SLEEP', selected: true,
  selectionRevision: 2, revision: 3, concreteTargetText: '睡前一起收拾书桌。', progress: stored, feasibility: null,
  progressEvidenceRefs: [], helpHistoryRefs: [], sourceRefs: [], createdAt: date,
};
const scene = { ...assessmentScene, targetSelectionRevision: 2, targets: [action] };

function open(overrides = {}) {
  return scenario({
    '/api/v1/cases': [200, { items: [currentCase] }],
    [casePath]: [200, currentCase],
    [scenePath]: [200, scene],
    ...overrides,
  });
}

describe('existing family alliance actions and stored feedback', () => {
  it('reads only current selected actions and preserves the meaning of personal feedback', async () => {
    const { transport, calls } = open({
      [scenePath]: [200, { ...scene, targets: [action,
        { ...action, id: 'f0000000-0000-4000-8000-000000000006', targetCode: 'CHORES', selected: false },
        { ...action, id: 'f0000000-0000-4000-8000-000000000007', targetCode: 'EXERCISE', selectionRevision: 1 },
      ] }],
    });
    const view = await readAllianceActions(transport, testReadContext, locator);
    expect(view).toMatchObject({ kind: 'available', actions: [{ title: '睡眠与作息', text: '睡前一起收拾书桌。' }] });
    expect(view.actions[0].feedback.map(field => field.value)).toEqual(expect.arrayContaining([
      '只尝试了一晚。', '回家太晚。', '不知道', '不愿回答',
    ]));
    expect(calls.at(-1)).toEqual([scenePath, 'GET', 'Bearer ' + testReadContext.bearerToken]);
    expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  });

  it('reads the authorised ordinary Scene, not a different projected view', async () => {
    const { transport, calls } = open({ [scenePath]: [200, { status: 'UNAVAILABLE' }] });
    const sceneRequests = [];
    const observed = { request(route, method, ...args) {
      if (route === '/api/v1/cases/{id}/scene') sceneRequests.push({ method, query: args[0]?.query });
      return transport.request(route, method, ...args);
    } };
    expect(await readAllianceActions(observed, testReadContext, locator)).toEqual({ kind: 'unavailable' });
    expect(sceneRequests).toEqual([{ method: 'get', query: undefined }]);
    expect(calls.filter(([url]) => url.startsWith(scenePath)).map(([url, method]) => [url, method]))
      .toEqual([[scenePath, 'GET']]);
    expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  });

  it.each([
    [200, { ...scene, caseVersion: locator.version + 1 }],
    [404, { code: 'CASE_NOT_FOUND', message: 'isolated' }],
  ])('keeps prior feedback out of the view when the fresh response cannot authorize it (%i)', async (status, result) => {
    const { transport } = open({ [scenePath]: [status, result] });
    expect(await readAllianceActions(transport, testReadContext, locator)).toEqual({ kind: 'unavailable' });
  });

  it('does not request the scene after a Safety HOLD', async () => {
    const hold = { ...currentCase, status: 'SAFETY_HOLD' };
    const { transport, calls } = open({ '/api/v1/cases': [200, { items: [hold] }], [casePath]: [200, hold] });
    expect(await readAllianceActions(transport, testReadContext, locator)).toEqual({ kind: 'unavailable' });
    expect(calls.some(([path]) => path === scenePath)).toBe(false);
  });

  it('refreshes on request and cancels when leaving the current case', async () => {
    let registration;
    vi.stubGlobal('Component', options => { registration = options; });
    try {
      await import('../../apps/miniprogram/pages/action-feedback/index');
      const { transport } = open();
      const panel = {
        ...registration.methods,
        data: registration.data,
        setData(update) { this.data = { ...this.data, ...update }; },
      };
      panel.configure(transport, testReadContext, locator);
      await panel.loadActions();
      expect(panel.data.view.kind).toBe('available');
      const reading = panel.loadActions();
      registration.pageLifetimes.hide.call(panel);
      await reading;
      expect(panel.data).toEqual({ view: { kind: 'hidden' } });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
