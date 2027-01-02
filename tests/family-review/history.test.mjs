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

const entryUrl = path => '/api/v1/cases/' + caseId + '/digital-use/review-entry/' + path;
const formFields = [
  { key: 'choice', label: '合成 < 选择 →', required: true, kind: 'SINGLE_CHOICE', options: [
    { value: 'UNCERTAIN', label: '不知道' }, { value: 'NO_ANSWER', label: '不愿回答' },
  ] },
  { key: 'note', label: '合成 备注', required: false, kind: 'TEXT', maxLength: 40 },
];
function currentEntry(path) {
  return { kind: 'READY', caseId, expectedCaseVersion: locator.version, expectedNodeRevision: 0,
    expectedScenePackageVersion: 'v1', actorPersonId: person, targetPersonId: uuid(6),
    professionalPackage: { packageId: 'synthetic:' + path, packageVersion: 'controlled-v1', contentHash: 'sha256:' + 'a'.repeat(64) },
    fields: structuredClone(formFields), nodeCode: path,
    ...(path === 'A5001' ? { stream: 'FAMILY_ALLIANCE_REVIEW', expectedSelectionRevision: 2, subject: {
      selectionRevision: 2, selectedTargets: [{ targetId: uuid(30), targetCode: 'SLEEP', targetRevision: 4 }],
    } } : { stream: 'PHONE_USE_CONTRACT_REVIEW', subject: {
      contractId: uuid(20), contractVersion: 1, contractRevision: 3, contractStatus: 'ACTIVE',
    } }) };
}
async function currentScenario(handler) {
  const { createTransport } = await import('../../apps/miniprogram/transport/index');
  const common = {
    '/api/v1/me': { account: { id: account, createdAt: date, status: 'ACTIVE' },
      person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } },
    '/api/v1/families/current': { id: family, createdAt: date, isManager: true },
    '/api/v1/cases': { items: [overview] }, ['/api/v1/cases/' + caseId]: overview,
  };
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const url = new URL(options.url).pathname;
      calls.push({ url, method: options.method, data: options.data, headers: options.header });
      const answer = handler(url, options) ?? (common[url] ? [200, common[url]] : [409, { code: 'SCENE_NODE_UNREACHABLE', message: 'isolated' }]);
      Promise.resolve(answer).then(([statusCode, data]) => {
        if (statusCode === 0) return options.fail({errMsg:'request:fail timeout'});
        options.success({ statusCode, data: JSON.stringify(data), header: { 'content-type': 'application/json',
          ...(url.includes('/review-entry/') ? { 'Cache-Control': 'private, no-store' } : {}) } });
      });
      return { abort() {} };
    },
  } });
  return { calls, transport };
}
describe('T117 current independent review from the ordinary family panel', () => {
  it.each(['A5001','A5002'])('%s: first-time current questions survive no previous review, without preselected answers', async path => {
    const { panel } = await createPanel();
    try {
      const { transport, calls } = await currentScenario(url => url === entryUrl(path) ? [200, currentEntry(path)] : undefined);
      panel.configure(transport, context, locator);
      await panel.loadHistory(path);
      expect(panel.data.view.kind).toBe('unreachable'); // Old 409 is not current eligibility.
      expect(panel.data.view.form).toMatchObject({ state:'editing', fields:formFields.map(f=>({key:f.key,label:f.label,value:''})), canSubmit:false });
      expect(calls.filter(c=>c.url===entryUrl(path))).toHaveLength(1);
      expect(calls.some(c=>c.method==='POST')).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });
  it('preserves legitimate history but not a current question when its package is unavailable', async () => {
    const { panel } = await createPanel();
    try {
      const path='A5002';
      const { transport }=await currentScenario(url=>url===entryUrl(path)?[503,{code:'DEPENDENCY_UNAVAILABLE',message:'isolated'}]:
        url===endpoint(path)?reply(path,[artifact(path,contract,1)]):undefined);
      panel.configure(transport,context,locator); await panel.loadHistory(path);
      expect(panel.data.view).toMatchObject({kind:'history',records:[{id:uuid(51)}],form:{state:'unavailable'}});
      expect(JSON.stringify(panel.data)).not.toMatch(/合成私密答复|合成 < 选择/);
    } finally {vi.unstubAllGlobals();}
  });
});

function writeFixture(override = () => undefined) {
  const entries = Object.fromEntries(['A5001','A5002'].map(p=>[p,currentEntry(p)]));
  const saved = new Map();
  const handler=(url,options)=>{
    const replacement=override(url,options,entries,saved);
    if(replacement) return replacement;
    for (const path of ['A5001','A5002']) {
      if(url===entryUrl(path)) return [200,entries[path]];
      if(url===endpoint(path) && saved.has(path)) return [200,saved.get(path)];
      if(url!==endpoint(path)+'/responses') continue;
      const index=path==='A5001'?1:2;
      const rec=artifact(path,path==='A5001'?alliance:contract,index,{professionalPackage:{...entries[path].professionalPackage, approvalProofRef:'synthetic:private'}});
      const detail=scene(path,[rec]); detail.node.outputRefs=[{type:'SCENE_ARTIFACT',id:rec.id}];
      const {node,targetCatalog,content,...common}=detail;
      saved.set(path,detail);
      entries[path]={...entries[path],expectedNodeRevision:node.revision};
      return [200,{...common,currentNode:node,nodes:[node]}];
    }
  };
  return {handler,entries,saved};
}
const tapField=(panel,key,value,kind)=>panel.editAnswer({currentTarget:{dataset:{key,kind,formId:panel.data.view.form?.formId}},detail:{value}});
const confirm=panel=>panel.confirmReview({currentTarget:{dataset:{formId:panel.data.view.form?.formId}}});
function withRandomKey(){
  let sequence=1; vi.stubGlobal('wx',{getRandomValues:({success})=>success({randomValues:new Uint8Array(16).fill(sequence++).buffer})});
}
it.each([['A5001','A5002'],['A5002','A5001']])('T117 full %s then %s: exact user-authored bodies, no neighbour writes, read back the linked artifact',async(first,second)=>{
  const {panel}=await createPanel(); withRandomKey();
  try {
    const fixture=writeFixture();
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator);
    for (const [i,path] of [first,second].entries()){
      const before=calls.length;
      const choice=i===0?'UNCERTAIN':'NO_ANSWER';
      await panel.loadHistory(path);
      await confirm(panel);
      expect(calls.slice(before).some(c=>c.method==='POST')).toBe(false);
      tapField(panel,'choice',choice,'SINGLE_CHOICE');
      if(i)tapField(panel,'note',' 我自己的记录 ','TEXT');
      const a=confirm(panel),b=confirm(panel);
      await Promise.all([a,b]);
      const actual=calls.slice(before).filter(c=>c.method==='POST');
      expect(actual).toHaveLength(1); expect(actual[0].url).toBe(endpoint(path)+'/responses');
      const expected=currentEntry(path);
      const body=typeof actual[0].data==='string'?JSON.parse(actual[0].data):actual[0].data;
      expect(body).toEqual({targetPersonId:expected.targetPersonId,expectedCaseVersion:locator.version,
        expectedScenePackageVersion:'v1',expectedNodeRevision:0,...(path==='A5001'?{expectedSelectionRevision:2}:{}),
        response:{kind:expected.stream,subject:expected.subject,professionalPackage:expected.professionalPackage,
          packageResponse:{choice,...(i?{note:' 我自己的记录 '}:{})},evidenceRefs:[],provenance:[]}});
      expect(actual[0].headers['Idempotency-Key']).toMatch(/^[a-f\d]{32}$/);
      expect(panel.data.view.form.state).toBe('confirmed');
      expect(panel.data.view.records[0]).toMatchObject({id:fixture.saved.get(path).artifacts[0].id});
      expect(JSON.stringify(panel.data)).not.toMatch(/合成私密答复|synthetic:private/);
      if(!i) expect(fixture.saved.has(second)).toBe(false);
    }
  } finally {vi.unstubAllGlobals();}
});

it.each(['A5001','A5002'])('T117 %s: shows the current subject, not the historic subject, before answering', async path => {
  const {panel}=await createPanel();
  try {
    const {transport}=await currentScenario(writeFixture().handler);
    panel.configure(transport,context,locator); await panel.loadHistory(path);
    expect(panel.data.view.form.subjectLabel).toBe(path==='A5001'?'本次复盘：睡眠（选择修订 2）':'本次复盘：第 1 版手机使用约定（修订 3）');
  } finally {vi.unstubAllGlobals();}
});
it.each(['actor','target','case','node-version','source-hash','package-id','option-order','selection','field-text','contract-version','rights','safety'])(
  'T117 %s changes between typing and confirmation: nothing submitted and no stale answers/new questions shown',async which=>{
  const path=which==='contract-version'?'A5002':'A5001', {panel}=await createPanel(); withRandomKey();
  try {
    let change=false;
    const fixture=writeFixture((url,_,entries)=>{
      if (!change || url!==entryUrl(path))return;
      const e=structuredClone(entries[path]);
      if(which==='rights')return [401,{code:'UNAUTHENTICATED',message:'isolated'}];
      if(which==='safety')return [409,{code:'SAFETY_HOLD_BLOCKED',message:'isolated'}];
      if(which==='actor') e.actorPersonId=uuid(901);
      if(which==='target')e.targetPersonId=uuid(902);
      if(which==='case') e.caseId=uuid(903);
      if(which==='node-version')e.expectedNodeRevision++;
      if(which==='source-hash')e.professionalPackage.contentHash='sha256:'+'9'.repeat(64);
      if(which==='package-id')e.professionalPackage.packageId+='-different';
      if(which==='option-order')e.fields[0].options.reverse();
      if(which==='field-text')e.fields[0].label='new-private-question';
      if(which==='selection')e.subject.selectedTargets[0].targetRevision++;
      if(which==='contract-version')e.subject.contractVersion++;
      return [200,e];
    });
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator); await panel.loadHistory(path);
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE'); tapField(panel,'note','private-draft','TEXT');
    change=true; await confirm(panel);
    expect(calls.filter(c=>c.method==='POST')).toHaveLength(0);
    expect(JSON.stringify(panel.data)).not.toMatch(/private-draft|new-private-question|合成 < 选择|合成私密答复/);
    expect(panel.data.view.form.state).not.toBe('confirmed');
  } finally {vi.unstubAllGlobals();}
});
it.each(['timeout','other-id','different-package','other-actor','wrong-revision','wrong-output','other-subject'])(
  'T117 %s: no success claimed and no automatic resend when exact receipt cannot be recovered',async mode=>{
  const path='A5002', {panel}=await createPanel(); withRandomKey();
  try {
    const fixture=writeFixture((url,_,entries,saved)=>{
      if(mode==='timeout' && url.endsWith('/responses')) return [0];
      if(url!==endpoint(path)||!saved.has(path))return;
      const s=structuredClone(saved.get(path)), a=s.artifacts[0];
      if(mode==='other-id') a.id=uuid(74);
      if(mode==='different-package')a.data.professionalPackage.contentHash='sha256:'+'9'.repeat(64);
      if(mode==='other-actor')a.data.submittedBy.personId=uuid(75);
      if(mode==='wrong-revision')a.revision++;
      if(mode==='wrong-output')s.node.outputRefs=[];
      if(mode==='other-subject')a.data.subject.contractVersion++;
      return [200,s];
    });
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator); await panel.loadHistory(path);
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE'); await confirm(panel); await confirm(panel);
    expect(panel.data.view.form.state).toBe('unconfirmed');
    await panel.loadHistory(path); expect(calls.filter(c=>c.method==='POST')).toHaveLength(1);
  } finally {vi.unstubAllGlobals();}
});
it('T117 restricted reader: permitted old record cannot fetch the current package or submit',async()=>{
  const {panel}=await createPanel();
  try {
    const path='A5002';
    const {transport,calls}=await currentScenario(url=>url===endpoint(path)?reply(path,[artifact(path,contract,1)]):undefined);
    panel.configure(transport,{...context,readOnly:true,familyReviewRead:true},locator); await panel.loadHistory(path);
    expect(panel.data.view).toMatchObject({kind:'history',records:[{id:uuid(51)}],form:{state:'read-only'}});
    await confirm(panel); expect(calls.some(c=>c.method==='POST'||c.url===entryUrl(path))).toBe(false);
  } finally {vi.unstubAllGlobals();}
});
it('T117 removing rights before a current read withholds old private receipts and the current questions',async()=>{
  const {panel}=await createPanel();
  try {
    const path='A5002';
    const {transport}=await currentScenario(url=>url===endpoint(path)?reply(path,[artifact(path,contract,1)]):
      url===entryUrl(path)?[409,{code:'CONSENT_BLOCKED',message:'isolated'}]:undefined);
    panel.configure(transport,context,locator); await panel.loadHistory(path);
    expect(panel.data.view.kind).toBe('unavailable');expect(panel.data.view.records).toBeUndefined();
    expect(panel.data.view.form.fields).toBeUndefined();
  }finally{vi.unstubAllGlobals();}
});
it.each(['leave','switch','replace-person'])('T117 %s during preflight never dispatches the old answers or renders a late response',async how=>{
  const {panel,registration}=await createPanel(); withRandomKey();
  try{
    let seen,release,delay=false;const requested=new Promise(ok=>{seen=ok;});
    const first='A5001',second='A5002';
    const fixture=writeFixture((url,_,entries)=>{
      if(delay&&url===entryUrl(first)){seen();return new Promise(ok=>{release=()=>ok([200,entries[first]]);});}
    });
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator);await panel.loadHistory(first);
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');tapField(panel,'note','private-draft','TEXT');
    delay=true;const pending=confirm(panel);await requested;
    if(how==='leave')registration.pageLifetimes.hide.call(panel);
    if(how==='replace-person')panel.configure(transport,{...context,personId:uuid(702)},locator);
    if(how==='switch')await panel.loadHistory(second);
    release();await pending;
    expect(calls.some(c=>c.method==='POST')).toBe(false);
    expect(JSON.stringify(panel.data)).not.toContain('private-draft');
    expect(panel.data.path).toBe(how==='switch'?second:'');
  }finally{vi.unstubAllGlobals();}
});

it('T117 ignores queued input and confirmation events from a previous card even when both field definitions match',async()=>{
  const {panel}=await createPanel();withRandomKey();
  try{
    const {transport,calls}=await currentScenario(writeFixture().handler);
    panel.configure(transport,context,locator);await panel.loadHistory('A5001');
    const obsolete=panel.data.view.form.formId;
    await panel.loadHistory('A5002');
    panel.editAnswer({currentTarget:{dataset:{key:'note',kind:'TEXT',formId:obsolete}},detail:{value:'stale private answer'}});
    expect(JSON.stringify(panel.data.view)).not.toContain('stale private answer');
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');
    await panel.confirmReview({currentTarget:{dataset:{formId:obsolete}}});
    expect(calls.some(c=>c.method==='POST')).toBe(false);
    expect(panel.data.view.form.state).toBe('editing');
  }finally{vi.unstubAllGlobals();}
});

it('T117 bounded host diagnostic: ordinary top Back during preflight must cancel as surely as the panel Back',async()=>{
 const {panel}=await createPanel(); withRandomKey();
 try{
  let registration;vi.stubGlobal('Page',o=>{registration=o;});
  await import('../../apps/miniprogram/pages/family-entry/index');
  let seen,release,delay=false;const requested=new Promise(ok=>{seen=ok;});
  const path='A5001';
  const fixture=writeFixture((url,_,entries)=>{if(delay&&url===entryUrl(path)) {seen();return new Promise(ok=>{release=()=>{delay=false;ok([200,entries[path]]);};});}});
  const {transport,calls}=await currentScenario(fixture.handler);
  const page={...registration,data:{...registration.data,chapter:'review',entry:{kind:'detail'},reviewVisible:true},closeSavedSummary(){},
    selectComponent:id=>id==='#family-review'?panel:null,setData(patch,done){this.data={...this.data,...patch};done?.();}};
  panel.configure(transport,context,locator);await panel.loadHistory(path);tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');
  delay=true;const pending=confirm(panel);await requested;
  page.showChapter({currentTarget:{dataset:{chapter:''}}});
  expect(page.data.chapter).toBe('');
  release();await pending;
  expect(calls.filter(c=>c.method==='POST')).toHaveLength(0);
 }finally{vi.unstubAllGlobals();}
});

it.each(['exit','exit-reenter','stay','after-dispatch'])('T117/T118 real ordinary host and real review component: %s',async how=>{
 const {panel}=await createPanel(); withRandomKey();
 try{
  let registration;vi.stubGlobal('Page',o=>{registration=o;});
  vi.resetModules();
  await import('../../apps/miniprogram/pages/family-entry/index');
  let seen,release,delay=false;const requested=new Promise(ok=>{seen=ok;});
  const path='A5001';
  const fixture=writeFixture();
  const {transport,calls}=await currentScenario((url,options)=>{
    const response=fixture.handler(url,options);
    if(delay&&url===(how==='after-dispatch'?endpoint(path)+'/responses':entryUrl(path))){
      delay=false;seen();return new Promise(ok=>{release=()=>ok(response);});
    }
    return response;
  });
  const page={...registration,data:{...registration.data,chapter:'review',entry:{kind:'detail'},reviewVisible:true},closeSavedSummary(){},
    selectComponent:id=>id==='#family-review'?panel:null,setData(patch,done){this.data={...this.data,...patch};done?.();}};
  panel.configure(transport,context,locator);await panel.loadHistory(path);tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');
  tapField(panel,'note','old-private-draft','TEXT');
  delay=true;const pending=confirm(panel);await requested;
  const go=chapter=>page.showChapter({currentTarget:{dataset:{chapter}}});
  go(how==='stay'?'review':'');
  expect(page.data.chapter).toBe(how==='stay'?'review':'');
  if(how!=='stay')expect(panel.data).toMatchObject({path:'',view:{kind:'ready'}});
  if(how==='exit-reenter'||how==='after-dispatch'){
    go('review');await panel.loadHistory(path);
    const newView=structuredClone(panel.data);
    release();await pending;expect(panel.data).toEqual(newView);
    expect(panel.data.view.form).toMatchObject({state:'editing',canSubmit:false});
    expect(JSON.stringify(panel.data)).not.toMatch(/old-private-draft|合成私密答复/);
    if(how==='after-dispatch')expect(panel.data.view.records[0]).toMatchObject({
      id:fixture.saved.get(path).artifacts[0].id, revision:fixture.saved.get(path).artifacts[0].revision,
    });
  }else { release();await pending; }
  expect(calls.filter(c=>c.method==='POST')).toHaveLength(['stay','after-dispatch'].includes(how)?1:0);
  expect(fixture.saved.has('A5002')).toBe(false);
  if(how==='stay')expect(panel.data.view.form.state).toBe('confirmed');
 }finally{vi.unstubAllGlobals();}
});

it.each(['before-dispatch','after-dispatch'])('T117 panel Back %s: fresh choices, no late repaint, no repeat, only actual saved history on re-entry',async when=>{
  const {panel}=await createPanel();withRandomKey();
  try {
    const path='A5002', other='A5001', fixture=writeFixture();
    let block=false,notify,release; const reached=new Promise(resolve=>{notify=resolve;});
    const {transport,calls}=await currentScenario((url,opts)=>{
      // A completed adapter-side write precedes its delayed callback; an aborted callback is not an undo.
      const responded=fixture.handler(url,opts);
      if(block&&url===(when==='before-dispatch'?entryUrl(path):endpoint(path)+'/responses')){
        block=false;notify();return new Promise(resolve=>{release=()=>resolve(responded);});
      }
      return responded;
    });
    panel.configure(transport,context,locator);await panel.loadHistory(path);
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');tapField(panel,'note','abandoned-input','TEXT');
    block=true;const inflight=confirm(panel);await reached;panel.returnToReviewChoices();
    expect(panel.data).toMatchObject({path:'',view:{kind:'ready'}});
    // Rapid return to the same topic must not let the first generation reappear.
    await panel.loadHistory(path);const current=structuredClone(panel.data);
    release();await inflight;
    expect(panel.data).toEqual(current);
    expect(JSON.stringify(panel.data)).not.toMatch(/abandoned-input|合成私密答复/);
    expect(panel.data.view.form).toMatchObject({state:'editing',canSubmit:false});
    expect(fixture.saved.has(other)).toBe(false);
    expect(calls.filter(r=>r.method==='POST')).toHaveLength(when==='before-dispatch'?0:1);
    const expected=when==='after-dispatch'?fixture.saved.get(path).artifacts.map(a=>({id:a.id,revision:a.revision})):[];
    // A separate ordinary component instance re-reads service facts; no draft, no automatic resubmission.
    const {panel:cold}=await createPanel();cold.configure(transport,context,locator);await cold.loadHistory(path);
    expect((cold.data.view.records??[]).map(r=>({id:r.id,revision:r.revision}))).toEqual(expected);
    expect(cold.data.view.form).toMatchObject({state:'editing',canSubmit:false});
    expect(calls.filter(r=>r.method==='POST')).toHaveLength(when==='before-dispatch'?0:1);
  }finally{vi.unstubAllGlobals();}
});

// Owner #531's required TEXT presence uses ECMAScript whitespace UNION Unicode
// White_Space. Enumerate the finite set independently of the implementation.
// These are presence checks only; neither optional answers nor actual text
// should be changed to make the client agree with the owner's grammar.
const declaredBlankCodePoints = [
  0x0009,0x000a,0x000b,0x000c,0x000d,0x0020,0x0085,0x00a0,0x1680,
  0x2000,0x2001,0x2002,0x2003,0x2004,0x2005,0x2006,0x2007,0x2008,0x2009,0x200a,
  0x2028,0x2029,0x202f,0x205f,0x3000,0xfeff,
];
const declaredBlankSamples = [
  ...declaredBlankCodePoints.map(cp=>['U+'+cp.toString(16).toUpperCase().padStart(4,'0'),String.fromCodePoint(cp)]),
  ['empty',''],['ordinary mixture',' \t\u3000'],['owner NEL+BOM','\u0085\ufeff'],
  ['full whitespace union',String.fromCodePoint(...declaredBlankCodePoints)],
];
const reviewTopics=['A5001','A5002'];
const blankControls=reviewTopics.flatMap(topic=>declaredBlankSamples.map(([title,raw])=>[topic,title,raw]));
it.each(blankControls)('T117 required TEXT %s %s cannot confirm or dispatch; editing persists',async(topic,_title,raw)=>{
  const {panel}=await createPanel();withRandomKey();
  try{
    const fixture=writeFixture();fixture.entries[topic].fields.find(f=>f.key==='note').required=true;
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator);await panel.loadHistory(topic);
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');tapField(panel,'note','我本人的原话','TEXT');
    expect(panel.data.view.form.canSubmit).toBe(true);
    tapField(panel,'note',raw,'TEXT');const view=structuredClone(panel.data.view);
    await confirm(panel);
    expect(calls.filter(c=>c.method==='POST')).toHaveLength(0);
    expect(view.form).toMatchObject({state:'editing',canSubmit:false});
    expect(view.form.fields.find(f=>f.key==='note').value).toBe(raw);
    expect(panel.data.view).toEqual(view);expect(fixture.saved.has(topic)).toBe(false);
  }finally{vi.unstubAllGlobals();}
});
const authoredControls=reviewTopics.flatMap(topic=>[
  ...declaredBlankCodePoints.map(cp=>[topic,'wrapped U+'+cp.toString(16).toUpperCase(),String.fromCodePoint(cp)+'不知道'+String.fromCodePoint(cp)]),
  [topic,'actual words with NEL/BOM',' 我不知道 \u0085\ufeff '],
  [topic,'not owner whitespace U+200B','\u200b'],
]);
it.each(authoredControls)('T117 required TEXT %s %s reaches service unchanged',async(topic,_title,raw)=>{
  const {panel}=await createPanel();withRandomKey();
  try{
    const fixture=writeFixture();fixture.entries[topic].fields.find(f=>f.key==='note').required=true;
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator);await panel.loadHistory(topic);
    tapField(panel,'choice','UNCERTAIN','SINGLE_CHOICE');tapField(panel,'note',raw,'TEXT');
    expect(panel.data.view.form.canSubmit).toBe(true);
    await confirm(panel);
    const sent=calls.filter(c=>c.method==='POST');expect(sent).toHaveLength(1);
    const data=typeof sent[0].data==='string'?JSON.parse(sent[0].data):sent[0].data;
    expect(data.response.packageResponse).toEqual({choice:'UNCERTAIN',note:raw});
    expect(panel.data.view.form.state).toBe('confirmed');
    expect(panel.data.view.records[0].id).toBe(fixture.saved.get(topic).artifacts[0].id);
  }finally{vi.unstubAllGlobals();}
});
it.each(reviewTopics)('T117 optional TEXT %s preserves a supplied blank without inventing a required answer',async topic=>{
  const {panel}=await createPanel();withRandomKey();
  try{
    const fixture=writeFixture();
    const {transport,calls}=await currentScenario(fixture.handler);
    panel.configure(transport,context,locator);await panel.loadHistory(topic);
    tapField(panel,'choice','NO_ANSWER','SINGLE_CHOICE');
    expect(panel.data.view.form.canSubmit).toBe(true);
    const raw='\u0085\ufeff';tapField(panel,'note',raw,'TEXT');
    expect(panel.data.view.form.canSubmit).toBe(true);await confirm(panel);
    const sent=calls.filter(c=>c.method==='POST');expect(sent).toHaveLength(1);
    const data=typeof sent[0].data==='string'?JSON.parse(sent[0].data):sent[0].data;
    expect(data.response.packageResponse).toEqual({choice:'NO_ANSWER',note:raw});
    expect(panel.data.view.form.state).toBe('confirmed');
  }finally{vi.unstubAllGlobals();}
});
