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

  it('keeps a path switch and page hide from rendering cancelled reads', async () => {
    let registration;
    vi.stubGlobal('Component', options => { registration = options; });
    try {
      await import('../../apps/miniprogram/pages/family-review/index');
      const { transport } = scenario({
        [endpoint('A5001')]: reply('A5001', [artifact('A5001', alliance, 1)]),
        [endpoint('A5002')]: reply('A5002', [artifact('A5002', contract, 1)]),
      });
      const panel = { ...registration.methods, data: registration.data, triggerEvent: vi.fn(),
        setData(update) { this.data = { ...this.data, ...update }; } };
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
