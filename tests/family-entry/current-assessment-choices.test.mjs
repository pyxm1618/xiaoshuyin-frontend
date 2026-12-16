import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, caseId, date, family, overview, person, returnSummary, service } from './fixtures.mjs';
import { assessmentNode, assessmentScene } from './assessment-fixtures.mjs';

const childId = 'c0000000-0000-4000-8000-000000000005';
const sourceId = 'c0000000-0000-4000-8000-000000000006';
const otherId = 'c0000000-0000-4000-8000-000000000007';
const assessmentRoute = '/api/v1/cases/' + caseId + '/assessments';
const memberRoute = '/api/v1/families/' + family + '/members/' + childId;
const app = '../../apps/miniprogram/';
const markup = page => readFileSync(new URL(app + 'pages/' + page + '/index.wxml', import.meta.url), 'utf8');
const currentInclude = 'CURRENT_ASSESSMENT_TARGET_CHOICES';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function mount({ rejectName = false, noOriginal = false, selectedId = childId, unnamed = false, switched = false, mismatchRead = false, fresh = false, uncertainFirstStart = false } = {}) {
  const calls = [];
  let version = switched ? 2 : 3;
  let statement = fresh ? undefined : sourceId;
  let active = caseId;
  let subjectName = unnamed ? '' : '家里的一号孩子';
  let started = false;
  let startCount = 0;
  let manager = true;
  let revokeOnSummary = false;
  let viewer = person;
  let primary = !noOriginal;
  let choiceOverride;
  let issued = 0;
  let writeKey = 0;
  const closed = { ...overview, id: otherId, status: 'CLOSED', phase: 'CLOSED', primary: false };
  const current = () => ({ ...overview, id: active, version, primary, status: 'OPEN', phase: started ? 'ASSESSMENT' : 'INTAKE' });
  const authenticated = () => ({ account: { id: account, status: 'ACTIVE', createdAt: date },
    person: { id: viewer, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } });
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const url = new URL(options.url);
      const path = url.pathname;
      const include = url.searchParams.get('include');
      const body = options.data && JSON.parse(options.data);
      calls.push({ path, include, method: options.method, body, header: options.header });
      let reply;
      if (path === '/api/v1/service-entry') reply = [200, service];
      if (path === '/api/v1/auth/wechat') reply = [200, { accountId: account, person: { id: person, createdAt: date },
        sessionToken: 'synthetic-issued-' + ++issued, expiresAt: '2099-01-01T00:00:00Z' }];
      if (path === '/api/v1/auth/logout') reply = [204];
      if (path === '/api/v1/me') reply = [200, authenticated()];
      if (path === '/api/v1/families/current') reply = [200, { id: family, createdAt: date, isManager: manager }];
      if (path === '/api/v1/cases') reply = [200, { items: switched ? [closed, current()] : [current()] }];
      if (path === '/api/v1/cases/' + active) reply = [200, current()];
      if (path.endsWith('/return-summary') && revokeOnSummary) manager = false;
      if (path.endsWith('/return-summary') && !include) reply = [200, { ...returnSummary(current()),
        ...(statement ? {} : { actions: { state: 'VERIFIED', items: [{
          actionCode: 'CASE_WRITE_INITIAL_PROBLEM_STATEMENT', decision: 'ALLOWED',
          target: { operationId: 'createCaseMessage', parameters: { id: active, mode: 'INITIAL_PROBLEM_STATEMENT' }, expectedCaseVersion: version },
        }] } }),
      }];
      if (path.endsWith('/messages') && options.method === 'POST') {
        expect(body).toMatchObject({ mode: 'INITIAL_PROBLEM_STATEMENT', content: '合成首述', expectedCaseVersion: version });
        statement = sourceId;
        reply = [201, { caseId: active, id: statement, recordedAt: date }];
      }
      if (path === '/api/v1/compliance/profile') reply = [200, {
        personId: person, ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT', effectiveAt: date,
      }];
      if (path === '/api/v1/families/' + family + '/members' && options.method === 'POST') reply = [201, {
        personId: childId, familyId: family, accountBound: false, values: [],
        profile: { ageBand: 'MINOR_14_17', minorMode: true, verifiedSource: 'GUARDIAN_OBSERVATION' },
      }];
      if (path.endsWith('/return-summary') && include === currentInclude) {
        const base = { ...returnSummary(current()), actions: { state: 'UNKNOWN' } };
        reply = [200, choiceOverride ?? (!statement || !subjectName ? { ...base,
          assessmentTargetChoices: { state: statement ? 'IDENTIFICATION_REQUIRED' : 'UNAVAILABLE' } }
          : { ...base, initialStatementId: statement, assessmentTargetChoices: {
            state: 'AVAILABLE', items: [{ displayName: subjectName, targetPersonId: childId }], hasUnidentifiedChoices: false,
          } })];
      }
      if (path === memberRoute && options.method === 'PATCH' && rejectName) {
        reply = [422, { code: 'VALIDATION_ERROR', message: 'synthetic rejected name' }];
      } else if (path === memberRoute && options.method === 'PATCH') {
        subjectName = body.values[0].value;
        reply = [200, { personId: childId, familyId: family, accountBound: false,
          profile: { ageBand: 'MINOR_14_17', minorMode: true, verifiedSource: 'GUARDIAN_OBSERVATION' },
          values: [{ ...body.values[0], id: otherId, status: 'RECORDED', recordedAt: date, observedAt: null,
            providedByPersonId: person, supersedesId: null }] }];
      }
      if (path === assessmentRoute) {
        expect(body).toEqual({ mode: 'INITIAL_PROBLEM_STATEMENT', initialStatementId: statement,
          expectedCaseVersion: version, targetPersonId: selectedId });
        startCount++;
        if (uncertainFirstStart && startCount === 1) reply = [500, { code: 'INTERNAL_ERROR', message: 'synthetic unknown outcome' }];
        else {
          started = true;
          version++;
          reply = [200, { ...assessmentScene, targetPersonId: selectedId, caseVersion: version }];
        }
      }
      if (path.endsWith('/scene')) reply = [200, { ...assessmentScene, targetPersonId: selectedId, caseVersion: version }];
      if (path.endsWith('/scene/nodes/A1001')) reply = [200, { ...assessmentNode, targetPersonId: mismatchRead ? otherId : selectedId, caseVersion: version }];
      queueMicrotask(() => reply
        ? options.success({ statusCode: reply[0], ...(reply[1] ? { data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json' } } : {}) })
        : options.fail({ errMsg: 'unexpected fixture route: ' + path }));
      return { abort() {} };
    },
  } });
  let component;
  let pageMethods;
  const wx = { login({ success }) { success({ code: 'synthetic-short-lived-code' }); },
    getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(++writeKey).buffer }); } };
  vi.stubGlobal('wx', wx);
  vi.stubGlobal('Page', result => { pageMethods = result; });
  vi.stubGlobal('Component', result => { component = result; });
  await import('../../apps/miniprogram/pages/initial-assessment-start/index');
  const assessment = component;
  await import('../../apps/miniprogram/pages/initial-statement/index');
  const statementComponent = component;
  await import('../../apps/miniprogram/pages/child-profile/index');
  const profile = component;
  await import('../../apps/miniprogram/pages/family-entry/index');
  const setData = function (fields, done) { this.data = { ...this.data, ...fields }; done?.(); };
  const child = { ...assessment.methods, data: assessment.data, setData, triggerEvent(name) { if (name === 'checkprogress') page.refreshEntry(); } };
  const statementPanel = { ...statementComponent.methods, data: statementComponent.data, setData, triggerEvent() {} };
  const profilePanel = { ...profile.methods, data: profile.data, setData(fields, done) {
    setData.call(this, fields, done);
    if ('stage' in fields) profile.observers.stage.call(this, fields.stage);
  }, triggerEvent(name, detail) {
    if (name === 'panelstate') page.minePanelChanged({ currentTarget: { dataset: { panel: 'child' } }, detail });
    if (name === 'childprofilecreated') page.childProfileCreated({ detail });
    if (name === 'childprofilecleared') page.childProfileCleared();
  } };
  const plan = { configure: vi.fn(), clear: vi.fn() };
  const invite = { configure: vi.fn(), clear: vi.fn(), data: { stage: 'ready' } };
  const pairing = { configure: vi.fn(), clear: vi.fn(), data: { stage: 'closed' } };
  const page = { ...pageMethods, data: pageMethods.data, setData,
    selectComponent: id => ({ '#initial-assessment-start': child, '#initial-statement': statementPanel,
      '#caregiver-plan': plan, '#parent-invite': invite, '#binding-confirmation': pairing, '#child-profile': profilePanel })[id] };
  const ready = async () => {
    page.offerApprovedWechatEntry(transport, { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' });
    await page.beginWechatSignIn();
    if (noOriginal) {
      await vi.waitFor(() => expect(page.data.entry.kind).toBe('no-current'));
      primary = true;
      return;
    }
    await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
    const homeMethod = markup('family-entry').match(/bindtap="(\w+)">\{\{entry.homeActionLabel/)[1];
    page[homeMethod]();
    await vi.waitFor(() => expect(child.data.stage).toBe('ready'));
  };
  return { child, page, ready, calls, statementPanel, profilePanel, plan, invite, pairing,
    switchViewer() { viewer = otherId; }, revokeDuringDetail() { revokeOnSummary = true; },
    losePrimary() { primary = false; }, enterAssessment() { started = true; },
    bumpVersion() { version++; }, editStatement(next) { statement = next; },
    switchAway() { active = otherId; }, revoke() { manager = false; }, overrideChoices(next) { choiceOverride = next; } };
}

const assessmentMarkup = markup('initial-assessment-start');
function tap(child, name, event) {
  expect(assessmentMarkup).toContain('bindtap="' + name + '"');
  return child[name](event);
}
const chooseFirst = child => tap(child, 'chooseChild', { currentTarget: { dataset: { index: 0 } } });
const projections = calls => calls.filter(call => call.include === currentInclude);
const starts = calls => calls.filter(call => call.path === assessmentRoute);

it.each([
  ['normal same-session', false, false],
  ['normal relogin', false, true],
  ['switched recurrence same-session', true, false],
  ['switched recurrence relogin', true, true],
])('selects an existing child from the real registered controls after %s', async (_label, switched, relogin) => {
  const { child, page, ready, calls, statementPanel } = await mount({ switched, fresh: true });
  try {
    await ready();
    const formerSession = page.connectedContext.bearerToken;
    await vi.waitFor(() => expect(statementPanel.data.view.kind).toBe('draft'));
    expect(markup('initial-statement')).toContain('bindinput="updateStatement"');
    expect(markup('initial-statement')).toContain('bindtap="submitStatement"');
    statementPanel.updateStatement({ detail: { value: '合成首述' } });
    statementPanel.submitStatement();
    await vi.waitFor(() => expect(statementPanel.data.view.kind).toBe('recorded'));
    if (relogin) {
      await page.logOut();
      await vi.waitFor(() => expect(page.data.mayLogOut).toBe(false));
      await ready();
      expect(page.connectedContext.bearerToken).not.toBe(formerSession);
    }
    await tap(child, 'loadChoices');
    expect(child.data).toMatchObject({ stage: 'choices', names: ['家里的一号孩子'] });
    expect(page.initialAssessmentChild).toBeUndefined();
    expect(JSON.stringify(child.data)).not.toContain(sourceId);
    chooseFirst(child);
    expect(starts(calls)).toHaveLength(0);
    await tap(child, 'confirmStart');
    expect(child.data.stage).toBe('started');
    expect(projections(calls)).toHaveLength(2);
    expect(starts(calls)[0].header['Idempotency-Key']).toMatch(/^[0-9a-f]{32}$/);
    const statements = calls.filter(call => call.path.includes('/messages'));
    expect(statements.map(call => call.method)).toEqual(['POST']);
    expect(statements[0].header['Idempotency-Key']).not.toBe(starts(calls)[0].header['Idempotency-Key']);
    if (relogin) expect(starts(calls)[0].header.Authorization).not.toBe(statements[0].header.Authorization);
    expect(calls.slice(-2).map(call => call.path)).toEqual([
      '/api/v1/cases/' + caseId + '/scene', '/api/v1/cases/' + caseId + '/scene/nodes/A1001',
    ]);
  } finally { page.onUnload(); }
});

async function submitTeenProfile(flow) {
  const { page, profilePanel } = flow;
  await flow.ready();
  const mine = markup('family-entry').match(/data-section="mine" bindtap="(\w+)"/)[1];
  page[mine]({ currentTarget: { dataset: { section: 'mine' } } });
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('mine'));
  await profilePanel[markup('child-profile').match(/bindtap="(\w+)">建立孩子档案/)[1]]();
  await profilePanel.chooseAge({ currentTarget: { dataset: { band: 'MINOR_14_17' } } });
  profilePanel.confirmObservation({ detail: { value: ['observed'] } });
  await profilePanel[markup('child-profile').match(/bindtap="(\w+)">确认建立档案/)[1]]();
  expect(profilePanel.data.stage).toBe('created');
}

async function createTeenProfile(flow) {
  const { page } = flow;
  await submitTeenProfile(flow);
  await vi.waitFor(() => expect(page.data).toMatchObject({
    returnToIntake: 'ready', minePanel: 'child',
    entry: { kind: 'mine', canCreateChildProfile: true, canInviteNewChild: true, canConfirmNewChildBinding: true },
  }));
  expect(page.initialAssessmentChild?.targetPersonId).toBe(childId);
  flow.plan.configure.mockClear();
  const host = markup('family-entry');
  expect(host).toContain("minePanel === 'child' && returnToIntake");
  const handler = host.match(/bindtap="(\w+)">回到这次问题<\/button>/)[1];
  return () => page[handler]();
}

async function returnToStory(flow, go) {
  const { page, child, calls, plan } = flow;
  const before = calls.length;
  await go();
  await vi.waitFor(() => expect(child.data.stage).toBe('ready'));
  expect(page.data).toMatchObject({ chapter: 'story', minePanel: '',
    entry: { kind: 'detail', section: 'progress', canCheckPriorAssessment: true } });
  expect(page.data.entry.focusUnderstanding).toBeFalsy();
  expect(markup('family-entry')).toMatch(/hidden="{{chapter !== 'story'}}">[\s\S]*?<initial-assessment-start wx:if="{{entry.canCheckPriorAssessment}}"/);
  expect(calls.slice(before).every(call => call.method === 'GET')).toBe(true);
  expect(calls.slice(before).map(call => call.path)).toEqual(expect.arrayContaining([
    '/api/v1/me', '/api/v1/families/current', '/api/v1/cases', '/api/v1/cases/' + caseId, '/api/v1/cases/' + caseId + '/return-summary',
  ]));
  expect(plan.configure).not.toHaveBeenCalled();
  expect(projections(calls)).toHaveLength(0);
}

it('does not infer an original issue from a primary Case first seen after sign-in', async () => {
  const flow = await mount({ noOriginal: true });
  try {
    await submitTeenProfile(flow);
    await new Promise(resolve => setImmediate(resolve));
    expect(flow.page.data.returnToIntake).toBe('');
    expect(flow.page.initialAssessmentChild).toBeUndefined();
    expect(flow.page.data.entry.canInviteNewChild).toBe(true);
    expect(starts(flow.calls)).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it('returns to the visible story and lets the parent choose explicitly among named children', async () => {
  const flow = await mount({ selectedId: otherId });
  try {
    const go = await createTeenProfile(flow);
    await returnToStory(flow, go);
    flow.overrideChoices({ ...returnSummary({ ...overview, version: 3, phase: 'INTAKE', status: 'OPEN' }),
      initialStatementId: sourceId, assessmentTargetChoices: { state: 'AVAILABLE', hasUnidentifiedChoices: false, items: [
        { targetPersonId: childId, displayName: '刚建档的孩子' }, { targetPersonId: otherId, displayName: '另一位孩子' },
      ] } });
    await tap(flow.child, 'loadChoices');
    expect(flow.child.data).toMatchObject({ stage: 'choices', names: ['刚建档的孩子', '另一位孩子'], name: '' });
    tap(flow.child, 'chooseChild', { currentTarget: { dataset: { index: 1 } } });
    expect(starts(flow.calls)).toHaveLength(0);
    await tap(flow.child, 'confirmStart');
    expect(flow.child.data.stage).toBe('started');
  } finally { flow.page.onUnload(); }
});

it('returns from the shortcut to normal progress only on the parent’s back action', async () => {
  const flow = await mount();
  try {
    await returnToStory(flow, await createTeenProfile(flow));
    const back = markup('family-entry').match(/aria-label="返回全部进展" data-chapter="" bindtap="(\w+)"/)[1];
    flow.page[back]({ currentTarget: { dataset: { chapter: '' } } });
    await vi.waitFor(() => expect(flow.plan.configure).toHaveBeenCalledTimes(1));
    expect(flow.page.data).toMatchObject({ chapter: '', entry: { kind: 'detail', section: 'progress' } });
    expect(starts(flow.calls)).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it.each([
  ['case switch', flow => flow.switchAway()],
  ['version change', flow => flow.bumpVersion()],
  ['loss of management', flow => flow.revoke()],
  ['loss of management during return summary', flow => flow.revokeDuringDetail()],
  ['person change', flow => flow.switchViewer()],
  ['no primary', flow => flow.losePrimary()],
  ['assessment already started', flow => flow.enterAssessment()],
  ['hide during check', () => {}, true],
])('drops the shortcut on %s without writing', async (_label, change, hide) => {
  const flow = await mount();
  try {
    const go = await createTeenProfile(flow);
    change(flow);
    const before = flow.calls.length;
    const pending = go();
    if (hide) flow.page.onHide();
    await pending;
    expect(flow.page.data.chapter).toBe('');
    expect(flow.page.data.returnToIntake).toBe('');
    expect(flow.page.initialAssessmentChild).toBeUndefined();
    expect(flow.calls.slice(before).every(call => call.method === 'GET')).toBe(true);
    expect(projections(flow.calls)).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it('keeps the family panel and draft, unresolved writes and another profile in place', async () => {
  const flow = await mount();
  try {
    const go = await createTeenProfile(flow);
    const { page, profilePanel, invite, pairing } = flow;
    const before = flow.calls.length;
    profilePanel.openChildName();
    profilePanel.editChildName({ detail: { value: '未保存的称呼' } });
    await go();
    expect(profilePanel.data.draftName).toBe('未保存的称呼');
    profilePanel.closeChildName();
    const pending = go();
    profilePanel.openChildName();
    profilePanel.editChildName({ detail: { value: '核实期间输入' } });
    await pending;
    expect(profilePanel.data.draftName).toBe('核实期间输入');
    expect(page.data.minePanel).toBe('child');
    profilePanel.closeChildName();
    const afterRead = flow.calls.length;
    expect(flow.calls.slice(before).every(call => call.method === 'GET')).toBe(true);
    for (const [panel, stage] of [[invite, 'submitting'], [invite, 'retry'], [pairing, 'review'], [pairing, 'unconfirmed']]) {
      const previous = panel.data.stage;
      panel.data.stage = stage;
      await go();
      expect(page.data).toMatchObject({ minePanel: 'child', returnToIntake: 'busy' });
      panel.data.stage = previous;
    }
    expect(flow.calls).toHaveLength(afterRead);
    profilePanel.startAnother();
    await go();
    expect(page.data.returnToIntake).toBe('');
    await vi.waitFor(() => expect(profilePanel.data.stage).toBe('choose'));
    profilePanel.closeProfile();
    expect(page.data.minePanel).toBe('');
    page.selectSection({ currentTarget: { dataset: { section: 'progress' } } });
    await vi.waitFor(() => expect(flow.child.data.stage).toBe('ready'));
    expect(page.data.chapter).toBe('');
  } finally { flow.page.onUnload(); }
});

it('returns to the same intake after a 422 without reusing or resending the rejected name', async () => {
  const flow = await mount({ unnamed: true, rejectName: true });
  try {
    const go = await createTeenProfile(flow);
    const { profilePanel, child, calls } = flow;
    const profile = markup('child-profile');
    profilePanel[profile.match(/bindtap="(\w+)">\{\{observedName/)[1]]();
    profilePanel.editChildName({ detail: { value: '未保存的称呼' } });
    await profilePanel[profile.match(/bindtap="(\w+)"[^>]*>保存这个称呼/)[1]]();
    expect(profilePanel.data).toMatchObject({ nameStage: 'unavailable', draftName: '', observedName: '' });
    await returnToStory(flow, go);
    await tap(child, 'loadChoices');
    expect(child.data).toMatchObject({ stage: 'identification', canNameNewChild: true, names: [], newChildName: '' });
    expect(calls.filter(call => call.path === memberRoute)).toHaveLength(1);
    expect(starts(calls)).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it('records a guardian-observed name for a just-created child and only uses the next official choice', async () => {
  const flow = await mount({ unnamed: true });
  const { child, page, calls } = flow;
  try {
    await returnToStory(flow, await createTeenProfile(flow));
    await tap(child, 'loadChoices');
    expect(child.data).toMatchObject({ stage: 'identification', canNameNewChild: true, names: [] });
    tap(child, 'openNewChildName');
    child.editNewChildName({ detail: { value: '家长记录的新称呼' } });
    await tap(child, 'saveNewChildName');
    expect(child.data).toMatchObject({ stage: 'choices', names: ['家长记录的新称呼'] });
    expect(calls.find(call => call.path === memberRoute)).toMatchObject({ method: 'PATCH',
      body: { values: [{ attribute: 'DISPLAY_NAME', value: '家长记录的新称呼', source: 'GUARDIAN_OBSERVATION' }] } });
    expect(starts(calls)).toHaveLength(0);
    chooseFirst(child);
    await tap(child, 'confirmStart');
    expect(child.data.stage).toBe('started');
    expect(starts(calls)[0].header['Idempotency-Key']).not.toBe(calls.find(call => call.path === memberRoute).header['Idempotency-Key']);
  } finally { page.onUnload(); }
});

it.each([
  ['new statement', flow => flow.editStatement(otherId), 'changed'],
  ['different Case', flow => flow.switchAway(), 'changed'],
  ['lost management authority', flow => flow.revoke(), 'denied'],
])('does not send the old selection after %s', async (_label, change, stage) => {
  const flow = await mount();
  try {
    await flow.ready();
    await tap(flow.child, 'loadChoices');
    chooseFirst(flow.child);
    change(flow);
    await tap(flow.child, 'confirmStart');
    expect(flow.child.data).toMatchObject({ stage, name: '', names: [] });
    expect(starts(flow.calls)).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it('does not offer a naming shortcut for existing children with indistinguishable names', async () => {
  const flow = await mount();
  try {
    await flow.ready();
    flow.overrideChoices({ ...returnSummary({ ...overview, version: 3, phase: 'INTAKE', status: 'OPEN' }),
      initialStatementId: sourceId, assessmentTargetChoices: { state: 'AVAILABLE', hasUnidentifiedChoices: true, items: [
        { targetPersonId: childId, displayName: '名字' }, { targetPersonId: otherId, displayName: ' 名字 ' },
      ] } });
    await tap(flow.child, 'loadChoices');
    expect(flow.child.data).toMatchObject({ stage: 'identification', canNameNewChild: false, names: [] });
    tap(flow.child, 'openNewChildName');
    await tap(flow.child, 'confirmStart');
    expect(starts(flow.calls)).toHaveLength(0);
    expect(flow.calls.filter(call => call.method === 'PATCH')).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it('does not report success when the A1001 node is returned for another person', async () => {
  const flow = await mount({ mismatchRead: true });
  try {
    await flow.ready();
    await tap(flow.child, 'loadChoices');
    chooseFirst(flow.child);
    await tap(flow.child, 'confirmStart');
    expect(flow.child.data).toMatchObject({ stage: 'uncertain', name: '', names: [] });
    expect(starts(flow.calls)).toHaveLength(1);
  } finally { flow.page.onUnload(); }
});

it.each([false, true])('blocks a projected mismatched statement in the same session (after selection: %s)', async afterSelection => {
  const flow = await mount({ fresh: true });
  try {
    await flow.ready();
    await vi.waitFor(() => expect(flow.statementPanel.data.view.kind).toBe('draft'));
    flow.statementPanel.updateStatement({ detail: { value: '合成首述' } });
    flow.statementPanel.submitStatement();
    await vi.waitFor(() => expect(flow.statementPanel.data.view.kind).toBe('recorded'));
    if (afterSelection) {
      await tap(flow.child, 'loadChoices');
      chooseFirst(flow.child);
    }
    flow.editStatement(otherId);
    await tap(flow.child, afterSelection ? 'confirmStart' : 'loadChoices');
    expect(flow.child.data).toMatchObject({ stage: 'changed', name: '', names: [] });
    expect(starts(flow.calls)).toHaveLength(0);
  } finally { flow.page.onUnload(); }
});

it('only reuses the unresolved start key after re-entry and another explicit confirmation of the same request', async () => {
  const flow = await mount({ uncertainFirstStart: true });
  try {
    await flow.ready();
    await tap(flow.child, 'loadChoices');
    chooseFirst(flow.child);
    await tap(flow.child, 'confirmStart');
    expect(flow.child.data.stage).toBe('uncertain');
    tap(flow.child, 'checkProgress');
    await vi.waitFor(() => expect(flow.child.data.stage).toBe('ready'));
    await tap(flow.child, 'loadChoices');
    chooseFirst(flow.child);
    expect(starts(flow.calls)).toHaveLength(1);
    await tap(flow.child, 'confirmStart');
    expect(flow.child.data.stage).toBe('started');
    const [first, second] = starts(flow.calls);
    expect(second.body).toEqual(first.body);
    expect(second.header['Idempotency-Key']).toBe(first.header['Idempotency-Key']);
  } finally { flow.page.onUnload(); }
});
