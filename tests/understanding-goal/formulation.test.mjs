import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { recordOwnFactorSource,adoptOwnFactor,correctDisplayedField, disputeDisplayedFormulation, readProblemFormulation, respondToDisplayedFormulation } from '../../apps/miniprogram/pages/understanding-goal/formulation';
import { caseId, date, family, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';

const locator = { caseId, version: overview.version };
const context = testReadContext;
const formulationId = 'c0000000-0000-4000-8000-000000000005';
const ref = { type: 'DIALOGUE_MESSAGE', id: 'b0000000-0000-4000-8000-000000000005' };
const presented = {
  id: formulationId, caseId, version: 3, status: 'PRESENTED', reviewState: 'CURRENT',
  primaryProblem: { text: '合成当前理解', evidenceRefs: [ref] }, keyFactors: [{ text: '合成因素', evidenceRefs: [ref] }],
  evidenceRefs: [ref], unknowns: [], conflicts: [], sceneFit: '合成评估适配',
  alternativeExplanations: [], reassessmentConditions: [], exitConditions: [],
  userResponse: null, confirmedBy: null, confirmedAt: null, dependencyRefs: [], supersedesVersion: null,
  createdAt: date, updatedAt: date,
};

function replay(initial = presented, overrides = {}) {
  const requests = [];
  let caseVersion = locator.version;
  let current = initial;
  let phase = 'PROBLEM_FORMULATION';
  const update = (next, nextPhase = phase) => {
    caseVersion++;
    current = next;
    phase = nextPhase;
    return { caseVersion, current };
  };
  const network = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(request) {
      requests.push(request);
      const reply = request.method === 'GET' ? [200, { caseVersion, current }] : overrides.post?.(update,request) ?? [
        200, update({
          ...presented, status: 'DISPUTED',
          userResponse: { kind: 'DISPUTE', actorPersonId: person, respondedAt: date, note: '合成异议' },
        }),
      ];
      queueMicrotask(() => request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]), header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  return { requests, transport: {
    request(path, method, options) {
      if (path.includes('/problem-formulations')||path.endsWith('/messages')) return network.request(path, method, options);
      const record = { ...overview, version: caseVersion, status: 'OPEN', phase };
      return scenario({ '/api/v1/cases': [200, { items: [record] }], ...overrides.identity }).transport.request(path, method, options);
    },
  } };
}

it('shows formal text and labels evidence references without quoting or exposing their identifiers', async () => {
  const { transport } = replay();
  const snapshot = await readProblemFormulation(transport, context, locator, createRequestOwner().signal);
  expect(snapshot.view).toMatchObject({ kind: 'present', primaryProblem: '合成当前理解',
    fields: [{ label: '关键因素', text: '合成因素' }, { label: '适用情况', text: '合成评估适配' }],
    evidenceTypes: '对话记录', canDispute: true });
  expect(JSON.stringify(snapshot.view)).not.toContain(ref.id);
});

it('shows the formal unknown and conflicting topics without source IDs before a dispute', async () => {
  const conflictGroupId = 'd0000000-0000-4000-8000-000000000005';
  const { transport, requests } = replay({
    ...presented,
    unknowns: [{ topic: '合成未知主题', state: 'NOT_COLLECTED', evidenceRefs: [ref] }],
    conflicts: [{ topic: '合成资料不一致主题', conflictGroupId, evidenceRefs: [ref] }],
  });
  const snapshot = await readProblemFormulation(transport, context, locator, createRequestOwner().signal);
  expect(snapshot.view).toMatchObject({ kind: 'present', canDispute: true, fields: expect.arrayContaining([
    expect.objectContaining({ label: '资料状态', text: '合成未知主题：尚未收集' }),
    expect.objectContaining({ label: '资料不一致', text: '合成资料不一致主题' }),
  ]) });
  expect(JSON.stringify(snapshot.view)).not.toContain(conflictGroupId);
  expect(JSON.stringify(snapshot.view)).not.toContain(ref.id);
  expect(requests.map(request => request.method)).toEqual(['GET']);
});

it('treats masked or absent summaries neutrally and keeps Goal write separate', async () => {
  const signal = createRequestOwner().signal;
  expect((await readProblemFormulation(replay(null).transport, context, locator, signal)).view).toEqual({ kind: 'unavailable' });
  const readOnly = { ...context, readOnly: true };
  expect((await readProblemFormulation(replay().transport, readOnly, locator, signal)).view).toMatchObject({
    kind: 'present', canDispute: false,
  });
});

it('submits against the exact displayed version and verifies this caregiver’s response', async () => {
  const { transport, requests } = replay();
  const signal = createRequestOwner().signal;
  const { basis } = await readProblemFormulation(transport, context, locator, signal);
  const result = await disputeDisplayedFormulation(transport, context, locator, basis, '合成异议', 'a'.repeat(32), signal);
  expect(result).toMatchObject({ view: { status: '已提出异议', canDispute: false }, notice: '已记录你对第 3 版提出的异议。' });
  expect(requests.map(r => r.method)).toEqual(['GET', 'GET', 'POST', 'GET']);
  expect(requests[2].url).toContain('/problem-formulations/3/dispute');
  expect(requests[2].header).toMatchObject({ 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': 'a'.repeat(32) });
  expect(JSON.parse(requests[2].data)).toEqual({ note: '合成异议' });
});

it('rereads a competing version on 409 without resending or claiming success', async () => {
  const { transport, requests } = replay(presented, { post: update => {
    update({ ...presented, version: 4 });
    return [409, { code: 'STALE_CASE_VERSION', message: 'synthetic' }];
  } });
  const signal = createRequestOwner().signal;
  const { basis } = await readProblemFormulation(transport, context, locator, signal);
  const result = await disputeDisplayedFormulation(transport, context, locator, basis, '', 'a'.repeat(32), signal);
  expect(result).toMatchObject({ view: { version: 4, canDispute: true }, notice: '问题理解已变化，请核对当前版本。' });
  expect(requests.map(r => r.method)).toEqual(['GET', 'GET', 'POST', 'GET']);
});

it('clears private content on a non-disclosing permission failure', async () => {
  const { transport } = replay(presented, { post: () => [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }] });
  const signal = createRequestOwner().signal;
  const { basis } = await readProblemFormulation(transport, context, locator, signal);
  const result = await disputeDisplayedFormulation(transport, context, locator, basis, '', 'a'.repeat(32), signal);
  expect(result).toEqual({ view: { kind: 'unavailable' }, notice: '暂时无法查看或提交这版理解。' });
});

it('requires the authoritative reread to identify this person’s recorded reply', async () => {
  const { transport } = replay(presented, { post: update => {
    const own = { ...presented, status: 'DISPUTED',
      userResponse: { kind: 'DISPUTE', actorPersonId: person, respondedAt: date } };
    const result = update(own);
    update({ ...own, userResponse: { ...own.userResponse, actorPersonId: formulationId } });
    return [200, result];
  } });
  const signal = createRequestOwner().signal;
  const { basis } = await readProblemFormulation(transport, context, locator, signal);
  const result = await disputeDisplayedFormulation(transport, context, locator, basis, '', 'a'.repeat(32), signal);
  expect(result.notice).toBe('暂时无法核实异议是否已记录。');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('loads the formulation from the existing understanding-and-goal action and requires an explicit dispute tap', async () => {
  let definition;
  vi.stubGlobal('Component', component => { definition = component; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  function instance(component) {
    return {
      ...component.methods, data: { ...component.data },
      setData(fields) { this.data = { ...this.data, ...fields }; },
    };
  }
  const child = instance(definition);
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const parent = { ...instance(definition), selectComponent: id => id === '#formulation-panel' ? child : undefined };
  const { transport, requests } = replay();
  const goalAwareTransport = {
    request(path, method, options) {
      return path.endsWith('/goals/current') ? Promise.resolve({ kind: 'network' }) : transport.request(path, method, options);
    },
  };
  parent.configure(goalAwareTransport, context, locator);
  await parent.loadGoal();
  await vi.waitFor(() => expect(child.data.view.kind).toBe('present'));
  await child.submitDispute();
  child.reviewDispute();
  child.updateNote({ detail: { value: '合成异议' } });
  expect(requests.some(r => r.method === 'POST')).toBe(false);
  await child.submitDispute();
  expect(child.data.notice).toBe('已记录你对第 3 版提出的异议。');
  parent.clear();
  expect(child.data.view).toEqual({ kind: 'hidden' });
  expect(child.data.note).toBe('');
});

const confirmContext = context;
const confirmed = {
  ...presented, status: 'CONFIRMED', confirmedBy: person, confirmedAt: date,
  userResponse: { kind: 'CONFIRM', actorPersonId: person, respondedAt: date },
};
const confirmedReplay = () => replay(presented, { post: update => [200, update(confirmed, 'GOALS')] });

it('blocks confirmation in a read-only session and disallows duplicate confirmation', async () => {
  const { transport, requests } = confirmedReplay();
  const signal = createRequestOwner().signal;
  const readOnly = { ...context, readOnly: true };
  const old = await readProblemFormulation(transport, context, locator, signal);
  expect(old.view).toMatchObject({ canConfirm: true, canDispute: true });
  await respondToDisplayedFormulation('confirm', transport, readOnly, locator, old.basis, '', 'c'.repeat(32), signal);
  expect(requests.map(r => r.method)).toEqual(['GET']);
  const first = await respondToDisplayedFormulation('confirm', transport, confirmContext, locator, old.basis, '', 'c'.repeat(32), signal);
  expect(first).toMatchObject({ goalsReady: true, view: { status: '已确认', canConfirm: false } });
  const duplicate = await respondToDisplayedFormulation('confirm', transport, confirmContext, locator, old.basis, '', 'c'.repeat(32), signal);
  expect(duplicate).not.toHaveProperty('goalsReady');
  expect(requests.map(r => r.method)).toEqual(['GET', 'GET', 'POST', 'GET', 'GET']);
  expect(requests[2].url).toContain('/problem-formulations/3/confirm');
  expect(requests[2].header).toMatchObject({ 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': 'c'.repeat(32) });
  expect(JSON.parse(requests[2].data)).toEqual({});
});

it.each([
  [() => [409, { code: 'STALE_CASE_VERSION', message: 'synthetic' }], '问题理解已变化，请核对当前版本。', 4],
  [update => [200, update(confirmed)], '暂时无法核实确认及目标阶段是否已更新。', 4],
  [update => [200, update({ ...confirmed, confirmedBy: formulationId }, 'GOALS')], '暂时无法核实确认及目标阶段是否已更新。', 4],
  [() => [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }], '暂时无法查看或提交这版理解。', 3],
])('only offers the Goal transition after a verified confirmation and GOALS readback', async (post, notice, requestCount) => {
  const { transport, requests } = replay(presented, { post });
  const signal = createRequestOwner().signal;
  const { basis } = await readProblemFormulation(transport, confirmContext, locator, signal);
  const result = await respondToDisplayedFormulation('confirm', transport, confirmContext, locator, basis, '', 'c'.repeat(32), signal);
  expect(result.notice).toBe(notice);
  expect(result).not.toHaveProperty('goalsReady');
  expect(requests).toHaveLength(requestCount);
  expect(requests.filter(r => r.method === 'POST')).toHaveLength(1);
});

it('uses an explicit confirmation and refreshes the existing Goal panel without clearing the receipt', async () => {
  let definition;
  vi.stubGlobal('Component', component => { definition = component; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  function instance(component) {
    return {
      ...component.methods, data: { ...component.data },
      setData(fields) { this.data = { ...this.data, ...fields }; },
    };
  }
  const child = instance(definition);
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const parent = { ...instance(definition), selectComponent: () => child };
  child.triggerEvent = vi.fn(() => parent.loadGoalOnly());
  const { transport, requests } = confirmedReplay();
  const readGoal = vi.fn(() => Promise.resolve({ kind: 'network' }));
  parent.configure({
    request(path, method, options) {
      return path.endsWith('/goals/current') ? readGoal() : transport.request(path, method, options);
    },
  }, confirmContext, locator);
  await parent.loadGoal();
  await vi.waitFor(() => expect(child.data.view.canConfirm).toBe(true));
  await child.submitConfirmation();
  child.reviewConfirmation();
  expect(requests.some(r => r.method === 'POST')).toBe(false);
  await child.submitConfirmation();
  expect(child.data.goalsReady).toBe(true);
  expect(child.data.notice).toBe('已确认第 3 版理解，当前已进入目标阶段。');
  expect(readGoal).toHaveBeenCalledTimes(1);
  child.openGoal();
  await vi.waitFor(() => expect(readGoal).toHaveBeenCalledTimes(2));
  expect(child.triggerEvent).toHaveBeenCalledWith('opengoal');
  expect(child.data.goalsReady).toBe(true);
  expect(requests.filter(r => r.method === 'POST')).toHaveLength(1);
});

const correctContext = context;
const withExplanations = {
  ...presented, alternativeExplanations: [{ text: '合成原解释' }, { text: '合成第二条解释' }],
};
const corrected = {
  ...withExplanations, id: 'e0000000-0000-4000-8000-000000000005', version: 4, supersedesVersion: 3,
  userResponse: { kind: 'CORRECTION', actorPersonId: person, respondedAt: date },
  alternativeExplanations: [{ text: '本人填写的合成解释' }, { text: '合成第二条解释' }],
};
const correctionKey = 'f'.repeat(32);

it('edits one existing explanation without altering any other text or evidence refs', async () => {
  const { transport, requests } = replay(withExplanations, { post: update => [201, update(corrected)] });
  const signal = createRequestOwner().signal;
  const snapshot = await readProblemFormulation(transport, correctContext, locator, signal);
  expect(snapshot.view).toMatchObject({ version: 3,
    correctableItems: expect.arrayContaining([{ position: 0, label: '可能的解释', text: '合成原解释' },
      { position: 1, label: '可能的解释', text: '合成第二条解释' }]),
  });
  const result = await correctDisplayedField(transport, correctContext, locator, snapshot.correction, 0,
    '本人填写的合成解释', correctionKey, signal);
  expect(result).toMatchObject({ view: { version: 4 }, notice: '已记录你对第 3 版的更正。请核对第 4 版理解。' });
  expect(requests.map(r => r.method)).toEqual(['GET', 'GET', 'POST', 'GET']);
  expect(requests[2].url).toContain('/problem-formulations/3/corrections');
  expect(requests[2].header).toMatchObject({ 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': correctionKey });
  expect(JSON.parse(requests[2].data)).toEqual({ changes: { alternativeExplanations: corrected.alternativeExplanations } });
});

it('requires caregiver write scope, a real existing item, and changed text', async () => {
  const { transport, requests } = replay({ ...withExplanations, status: 'DISPUTED' });
  const signal = createRequestOwner().signal;
  const without = await readProblemFormulation(transport, { ...context, readOnly: true }, locator, signal);
  expect(without).not.toHaveProperty('correction');
  const snapshot = await readProblemFormulation(transport, correctContext, locator, signal);
  expect(snapshot.view).toMatchObject({ status: '已提出异议', correctableItems: expect.any(Array) });
  for (const [index, text] of [[0, ' 合成原解释 '], [50, '合成替换'], [0, '   ']]) {
    const result = await correctDisplayedField(transport, correctContext, locator, snapshot.correction,
      index, text, correctionKey, signal);
    expect(result.notice).toBe('请填写与原文字不同的内容。');
  }
  expect(requests.every(r => r.method === 'GET')).toBe(true);
});

it.each([
  [update => { update(corrected); return [409, { code: 'STALE_CASE_VERSION', message: 'synthetic' }]; },
    '问题理解已变化，请核对当前版本。', 4],
  [update => [201, update({ ...corrected, supersedesVersion: 2 })], '暂时无法核实更正是否已记录。', 4],
  [update => [201, update({ ...corrected, userResponse: { ...corrected.userResponse, actorPersonId: formulationId } })],
    '暂时无法核实更正是否已记录。', 4],
  [() => [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }], '暂时无法查看或提交这版理解。', 3],
])('does not claim a saved correction on conflict, incorrect provenance or access loss', async (post, notice, total) => {
  const { transport, requests } = replay(withExplanations, { post });
  const signal = createRequestOwner().signal;
  const { correction } = await readProblemFormulation(transport, correctContext, locator, signal);
  const result = await correctDisplayedField(transport, correctContext, locator, correction, 0,
    '本人填写的合成解释', correctionKey, signal);
  expect(result.notice).toBe(notice);
  expect(requests).toHaveLength(total);
  expect(requests.filter(r => r.method === 'POST')).toHaveLength(1);
});

it('uses the native formulation panel to review the old statement and explicitly submit the replacement', async () => {
  let definition;
  vi.stubGlobal('Component', component => { definition = component; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const child = {
    ...definition.methods, data: { ...definition.data },
    setData(fields) { this.data = { ...this.data, ...fields }; },
  };
  const { transport, requests } = replay(withExplanations, { post: update => [201, update(corrected)] });
  await child.load(transport, correctContext, locator);
  await child.submitCorrection();
  child.reviewCorrection({ currentTarget: { dataset: { index: 0 } } });
  expect(child.data).toMatchObject({ original: '合成原解释', note: '合成原解释' });
  child.updateNote({ detail: { value: '本人填写的合成解释' } });
  expect(requests.some(r => r.method === 'POST')).toBe(false);
  await child.submitCorrection();
  expect(child.data).toMatchObject({ view: { version: 4 }, notice: '已记录你对第 3 版的更正。请核对第 4 版理解。' });
  child.clear();
  expect(child.data).toMatchObject({ view: { kind: 'hidden' }, note: '', original: '' });
});

it('corrects the current scene description without claiming a new evidence source', async () => {
  const updated = { ...corrected, alternativeExplanations: withExplanations.alternativeExplanations, sceneFit: '合成新适用情况' };
  const { transport, requests } = replay(withExplanations, { post: update => [201, update(updated)] });
  const signal = createRequestOwner().signal;
  const { correction, view } = await readProblemFormulation(transport, correctContext, locator, signal);
  const item = view.correctableItems.find(item => item.label === '适用情况');
  const result = await correctDisplayedField(transport, correctContext, locator, correction, item.position, updated.sceneFit, correctionKey, signal);
  expect(result.notice).toBe('已记录你对第 3 版的更正。请核对第 4 版理解。');
  expect(JSON.parse(requests.find(request => request.method === 'POST').data)).toEqual({ changes: { sceneFit: updated.sceneFit } });
});

it('requires the ordinary adult to be the verified family manager on this Case route', async () => {
  const { transport, requests } = replay(presented, {
    identity: { '/api/v1/families/current': [200, { id: family, createdAt: date, isManager: false }] },
  });
  expect((await readProblemFormulation(transport, context, locator, createRequestOwner().signal)).view).toEqual({ kind: 'unavailable' });
  expect(requests).toHaveLength(0);
});

const readPath = '/api/v1/cases/{id}/problem-formulations/current';
const authorisedRound = ['/api/v1/me', '/api/v1/families/current', '/api/v1/cases', readPath];

async function openInterruptedPanel(exact, failure, next, failAt = readPath) {
  let definition;
  vi.stubGlobal('Component', component => { definition = component; });
  const instance = component => ({
    ...component.methods, data: { ...component.data },
    setData(fields, rendered) { Object.assign(this.data, fields); rendered?.(); },
  });
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const panel = instance(definition);
  const lifecycle = { hide: definition.pageLifetimes.hide, detach: definition.lifetimes.detached };
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const parent = { ...instance(definition), selectComponent: () => panel };
  const paths = [];
  const normal = replay().transport;
  let interrupted = false;
  let panelSignal;
  const transport = {
    async request(path, method, options) {
      paths.push(method === 'get' ? path : method + ' ' + path);
      if (path.endsWith('/goals/current')) return { kind: 'network' };
      // The ordinary host starts the panel before its independent goal read.
      panelSignal ??= options.signal;
      if (options.signal !== panelSignal) return normal.request(path, method, options);
      if (!interrupted && path === failAt) {
        interrupted = true;
        if (failure.status === 500) {
          return scenario({ [readPath.replace('{id}', caseId)]: [500, failure.data] }).transport.request(path, method, options);
        }
        return failure;
      }
      const result = await normal.request(path, method, options);
      return interrupted && next ? next(path, result) : result;
    },
  };
  parent.configure(transport, { ...context, sourceDisclosure: {
    caseId, caseVersion: locator.version, formulationId, formulationVersion: 3, aiFragments: { primary: 'AI_GENERATED' },
  } }, locator);
  if (exact) await parent.loadPresentedUnderstanding({ kind: 'presented', id: formulationId, version: 3 });
  else await parent.loadGoal();
  await vi.waitFor(() => expect(panel.data.view.kind).not.toBe('loading'));
  paths.length = 0;
  return { panel, paths, lifecycle, parent, transport };
}

for (const exact of [false, true]) {
  it.each([
    [{ kind: 'network' }, '/api/v1/me'],
    [{ kind: 'timeout' }, '/api/v1/families/current'],
    [{ kind: 'http', status: 500, data: { code: 'INTERNAL_ERROR', message: 'synthetic' } }, readPath],
  ])('recovers only by hand with one authorised round (presented=' + exact + ') %j', async (failure, path) => {
    const { panel, paths } = await openInterruptedPanel(exact, failure, undefined, path);
    expect(panel.data.view.kind).toBe('temporary');
    await Promise.all([panel.retryRead(), panel.retryRead()]);
    expect(paths).toEqual(authorisedRound);
    expect(panel.data.view).toMatchObject({ kind: 'present', version: 3, primaryAiGenerated: true,
      evidenceTypes: '对话记录', canConfirm: true, canDispute: true });
    panel.deferConfirmation();
    expect(panel.data.deferred).toBe(true);
    await panel.retryRead();
    expect(paths).toEqual(authorisedRound);
  });
}

it.each([{ kind: 'cancelled' }, { kind: 'invalid' }, ...[401, 404, 409].map(status => ({ kind: 'http', status }))])(
  'does not offer recovery for %j', async failure => {
    const { panel, paths } = await openInterruptedPanel(true, failure);
    await panel.retryRead();
    expect(paths).toEqual([]);
    expect(panel.data.view).toEqual({ kind: 'unavailable' });
  });

it.each([
  [false, '/api/v1/cases', { items: [{ ...overview, status: 'OPEN', version: locator.version + 1 }] }],
  [true, '/api/v1/families/current', { id: family, isManager: false }],
  [true, '/api/v1/me', { account: { id: person }, person: { id: person } }],
  [true, readPath, { current: null }],
  [true, readPath, { current: { ...presented, version: 4 } }],
  [true, readPath, { current: { ...presented, id: ref.id } }],
  [true, readPath, { current: { ...presented, reviewState: 'NEEDS_REVIEW' } }],
])('stops when the recovered binding differs at %s %s', async (exact, changedPath, fields) => {
  const { panel, paths } = await openInterruptedPanel(exact, { kind: 'network' }, (path, result) =>
    path === changedPath ? { ...result, data: { ...result.data, ...fields } } : result);
  await panel.retryRead();
  await panel.retryRead();
  expect(paths).toEqual(authorisedRound.slice(0, authorisedRound.indexOf(changedPath) + 1));
  expect(panel.data.view).toEqual({ kind: 'unavailable' });
});

it.each(['hide', 'detach', 'rebind'])('ignores a late recovery after %s', async action => {
  const waiting = Promise.withResolvers();
  const { panel, paths, lifecycle, parent, transport } = await openInterruptedPanel(true, { kind: 'network' },
    (path, result) => path === readPath ? waiting.promise.then(() => result) : result);
  const pending = panel.retryRead();
  await vi.waitFor(() => expect(paths).toEqual(authorisedRound));
  if (action === 'rebind') parent.configure(transport, { ...context, bearerToken: 'new-session' }, locator);
  else lifecycle[action].call(panel);
  waiting.resolve();
  await pending;
  expect(panel.data.view).toEqual({ kind: 'hidden' });
});

it('renews recovery only after another transient failure and stops on a denial', async () => {
  const failures = [{ kind: 'timeout' }, { kind: 'http', status: 404 }];
  const { panel, paths } = await openInterruptedPanel(true, { kind: 'network' },
    (path, result) => path === readPath ? failures.shift() : result);
  await panel.retryRead();
  expect(panel.data.view.kind).toBe('temporary');
  await panel.retryRead();
  expect(panel.data.view.kind).toBe('unavailable');
  await panel.retryRead();
  expect(paths).toEqual([...authorisedRound, ...authorisedRound]);
});

it('does not convert a command readback failure into initial load recovery', async () => {
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).buffer }); } });
  const { panel, transport, paths } = await openInterruptedPanel(true, { kind: 'network' });
  await panel.retryRead();
  const confirmed = confirmedReplay().transport;
  let submitted = false;
  transport.request = (path, method, options) => {
    paths.push(method);
    if (method === 'post') submitted = true;
    else if (submitted && path === readPath) return Promise.resolve({ kind: 'network' });
    return confirmed.request(path, method, options);
  };
  panel.reviewConfirmation();
  await panel.submitConfirmation();
  expect(submitted).toBe(true);
  expect(panel.data.view.kind).not.toBe('temporary');
  paths.length = 0;
  await panel.retryRead();
  expect(paths).toEqual([]);
});

it.each([['primaryProblem','主要问题'],['keyFactors','关键因素']])('corrects %s with explicit same-source acknowledgment, not new attribution', async (field,label) => {
  const text='本人核对原材料后的新表述'; const item={text,evidenceRefs:[ref]};
  const resultVersion={...presented,id:corrected.id,version:4,supersedesVersion:3,userResponse:corrected.userResponse,
    [field]:field==='primaryProblem'?item:[item]};
  const {transport,requests}=replay(presented,{post:update=>[201,update(resultVersion)]});
  const signal=createRequestOwner().signal;
  const snap=await readProblemFormulation(transport,context,locator,signal);
  const target=snap.view.correctableItems.find(item=>item.label===label);
  expect(target).toBeDefined();
  await correctDisplayedField(transport,context,locator,snap.correction,target.position,text,correctionKey,signal);
  expect(requests.some(req=>req.method==='POST')).toBe(false);
  const result=await correctDisplayedField(transport,context,locator,snap.correction,target.position,text,correctionKey,signal,true);
  expect(result.notice).toContain('已记录');
  expect(JSON.parse(requests.find(req=>req.method==='POST').data).changes).toEqual({[field]:resultVersion[field]});
});

it('renders scene and known source keys in family language without changing arbitrary family text', async () => {
  const {transport}=replay({...presented,sceneFit:'DIGITAL_USE',
    unknowns:[{topic:'a1001.impact.sleep',state:'UNKNOWN',evidenceRefs:[]}],
    conflicts:[{topic:'家庭原话质疑睡眠',conflictGroupId:'d0000000-0000-4000-8000-000000000005',evidenceRefs:[ref]}]});
  const {view}=await readProblemFormulation(transport,context,locator,createRequestOwner().signal);
  expect(JSON.stringify(view)).not.toMatch(/DIGITAL_USE|a1001\.impact\.sleep/);
  expect(view.fields).toEqual(expect.arrayContaining([expect.objectContaining({text:'睡眠受到的影响：情况不明'}),expect.objectContaining({text:'家庭原话质疑睡眠'})]));
});

it('records a plain own statement only, then applies it only on a separate action with the genuine receipt and unchanged F',async()=>{
  const text='晚饭时我看到计时器还在走。',id='bb000000-0000-4000-8000-000000000088',k='b'.repeat(32),sig=createRequestOwner().signal;
  const {transport,requests}=replay(presented,{post(update,req){
    const input=JSON.parse(req.data);
    if(req.url.endsWith('/messages')){expect(input).toEqual({content:text});return [201,{id,caseId,recordedAt:date}];}
    const {changes}=input;return [201,update({...presented,...changes,id:'dc000000-0000-4000-8000-000000000088',version:4,supersedesVersion:3,
      userResponse:{kind:'CORRECTION',actorPersonId:person,respondedAt:date}})];
  }});
  const snap=await readProblemFormulation(transport,context,locator,sig);
  const recorded=await recordOwnFactorSource(transport,context,locator,snap.correction,text,k,sig);
  expect(recorded.receipt?.id).toBe(id);expect(Object.isFrozen(recorded.receipt)).toBe(true);expect(Object.isFrozen(recorded.receipt.basis)).toBe(true);expect(requests.filter(r=>r.method==='POST')).toHaveLength(1);
  await adoptOwnFactor(transport,{...context},locator,recorded.receipt,k,sig);
  await adoptOwnFactor(transport,context,locator,{...recorded.receipt},k,sig);
  await adoptOwnFactor(transport,context,locator,recorded.receipt,k,createRequestOwner().signal);
  expect(requests.filter(r=>r.method==='POST')).toHaveLength(1);
  const done=await adoptOwnFactor(transport,context,locator,recorded.receipt,'c'.repeat(32),sig);
  expect(done.view).toMatchObject({kind:'present',version:4,status:'待家长查看'});
  const calls=requests.filter(r=>r.method==='POST');expect(calls).toHaveLength(2);
  const edits=JSON.parse(calls[1].data).changes;
  expect(edits.evidenceRefs).toContainEqual({id,type:'DIALOGUE_MESSAGE'});
  expect(edits.keyFactors.at(-1)).toEqual({text:'本人陈述（待核）：'+text,evidenceRefs:[{id,type:'DIALOGUE_MESSAGE'}]});
  expect(edits.dependencyRefs).toContainEqual({type:'EVIDENCE',evidence:{id,type:'DIALOGUE_MESSAGE'}});
});

it('the family panel makes recording and adoption separate, preserves the same request key on uncertain recording, and never turns cancellation into correction',async()=>{
  vi.resetModules();let registration;
  vi.stubGlobal('Component',cfg=>registration=cfg);let serial=0;
  vi.stubGlobal('wx',{getRandomValues:({success})=>success({randomValues:new Uint8Array(16).fill(++serial).buffer})});
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const panel={...registration.methods,data:{...registration.data},setData(data){Object.assign(this.data,data);}};
  const id='f0000000-0000-4000-b000-000000000031';
  let posts=0;
  const {transport,requests}=replay(presented,{post(_,request){
    expect(request.url.endsWith('/messages')).toBe(true);
    return (++posts===1)?[503,{code:'INTERNAL_ERROR',message:'Uncertain'}]:[201,{id,caseId,recordedAt:date}];
  }});
  await panel.load(transport,context,locator);panel.beginOwnFactor();
  panel.updateNote({detail:{value:'本人合成原话'}});await panel.submitFactorStep();
  expect(panel.data.reviewing).toBe('factorRecord');await panel.submitFactorStep();
  expect(panel.data.reviewing).toBe('factorAdopt');
  const writes=requests.filter(r=>r.method==='POST');expect(writes).toHaveLength(2);
  expect(writes[0].header['Idempotency-Key']).toBe(writes[1].header['Idempotency-Key']);
  panel.cancelResponse();await panel.submitFactorStep();
  expect(requests.filter(r=>r.method==='POST')).toHaveLength(2);expect(panel.data.note).toBe('');
});

it('admits the explicit native recheck reader independently from the ordinary presented reader', async () => {
  const { readRecheckFormulation } = await import('../../apps/miniprogram/pages/understanding-goal/formulation');
  expect(typeof readRecheckFormulation).toBe('function');
  const source = await import('node:fs/promises');
  const template = await source.readFile('apps/miniprogram/pages/understanding-goal/formulation-panel.wxml','utf8');
  expect(template).toContain('bindtap="submitRecheck"');
});

import { assessmentScene } from '../family-entry/assessment-fixtures.mjs';
import { readRecheckFormulation, submitRecheckFormulation } from '../../apps/miniprogram/pages/understanding-goal/formulation';

function recheckServer(manualReview='AUTOMATIC_ONLY', options={}) {
  let f={...presented,status:'CONFIRMED',reviewState:'NEEDS_REVIEW'}, ver=locator.version, phase='GOALS';
  let status='AVAILABLE';
  const network=[],target='bb000000-0000-4000-8000-000000000045';
  const row={...assessmentScene.nodes[0],nodeCode:'01003',sourceNodeCode:'01003',revision:4,status:'COMPLETED'};
  const manual=()=>manualReview==='AUTOMATIC_ONLY'?[]:[
    {kind:manualReview==='PRESERVABLE_APPEND'?'RETAINED_APPEND':'SEPARATE_REVIEW',attribution:'SELF',text:'我当时看见孩子把手机放在玄关。',originalRecordedAt:date},
    {kind:'UNAVAILABLE'},{kind:'REMOVED'}];
  const scene=()=>({...assessmentScene,nodes:[row],currentNode:null,activeNodes:[],targetPersonId:target,caseVersion:ver});
  const special=()=>options.view?.()??({status,caseId,caseVersion:ver,targetPersonId:target,scenePackageVersion:'v1',
    nodeRevision:4,formulationId:f.id,formulationVersion:f.version,manualReview,items:manual(),...(status==='AVAILABLE'?{
      currentBasis:{primaryProblem:options.problem?.()??'新的睡前情况',alternativeExplanations:['需要再询问']},allowedActions:['RECHECK_PROBLEM_FORMULATION']}:{}),...options.override?.()});
  const transport=createTransport({baseUrl:'https://fixture.invalid',platform:{request(request){
    const url=new URL(request.url);const path=url.pathname;
    network.push({path,query:url.search,method:request.method,body:request.data&&JSON.parse(request.data),key:request.header['Idempotency-Key']});
    let code=200, data, headers={'content-type':'application/json'};
    const record={...overview,status:'OPEN',phase,version:ver};
    if(path==='/api/v1/me')data={account:{id:context.accountId,createdAt:date,status:'ACTIVE'},person:{id:person,createdAt:date,profile:{ageBand:'ADULT',minorMode:false,verifiedSource:'SELF_STATEMENT'}}};
    else if(path==='/api/v1/families/current')data={id:family,createdAt:date,isManager:options.manager!==false};
    else if(path==='/api/v1/cases')data={items:[record]};
    else if(path.endsWith('/problem-formulations/current'))data={caseVersion:ver,current:options.hiddenF?.()?null:f};
    else if(path.endsWith('/scene')&&url.search) {
      headers['Cache-Control']='private, no-store'; data=special();
      if(options.failRead?.()){queueMicrotask(()=>request.fail({errMsg:'request:fail timeout'}));return {abort(){}};}
    }else if(path.endsWith('/scene'))data=scene();
    else if(path.endsWith('/responses')){
      headers['Cache-Control']='private, no-store';
      if(options.lost?.()){queueMicrotask(()=>request.fail({errMsg:'request:fail timeout'}));return {abort(){}};}
      const reply=options.writeReceipt?.();
      if(reply){queueMicrotask(()=>request.success({statusCode:reply[0],data:JSON.stringify(reply[1]),header:headers}));return {abort(){}};}
      status='PRESENTED_RECHECK';phase='PROBLEM_FORMULATION';ver++;
      f={...presented,id:'cc000000-0000-4000-8000-000000000045',version:presented.version+1,supersedesVersion:presented.version};data=scene();
    }else if(path.endsWith('/confirm')){
      f={...f,status:'CONFIRMED',confirmedBy:person,confirmedAt:date,userResponse:{kind:'CONFIRM',actorPersonId:person,respondedAt:date}};ver++;phase='GOALS';data={caseVersion:ver,current:f};
    }else throw new Error('Unexpected fixture request: '+path);
    const step=path==='/api/v1/me'?'me':path==='/api/v1/families/current'?'family':path==='/api/v1/cases'?'case'
      :path.endsWith('/problem-formulations/current')?'formulation':path.endsWith('/scene')?(url.search?'special':'scene'):undefined;
    const fault=request.method==='GET'&&options.readFault?.(step);
    if(fault==='timeout'){queueMicrotask(()=>request.fail({errMsg:'request:fail timeout'}));return {abort(){}};}
    if(fault==='bad200')data={};
    if([401,403,404,409,500,503].includes(fault)){code=fault;data={code:fault===500?'INTERNAL_ERROR':fault===401?'UNAUTHORIZED':fault===403?'FORBIDDEN':fault===404?'CASE_NOT_FOUND':fault===409?'STALE_CASE_VERSION':'INTERNAL_ERROR',message:'synthetic'};}
    queueMicrotask(()=>request.success({statusCode:code,data:JSON.stringify(data),header:headers}));return {abort(){}};
  }}});
  return {transport,network,target};
}
async function recheckPanel(transport) {
  vi.resetModules();let registration;let n=0;
  vi.stubGlobal('Component',component=>registration=component);
  vi.stubGlobal('wx',{getRandomValues({success}){success({randomValues:new Uint8Array(16).fill(++n).buffer});}});
  await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
  const panel={...registration.methods,data:{...registration.data},setData(fields){Object.assign(this.data,fields);}};
  await panel.loadRecheck(transport,context,locator);return panel;
}
it.each(['AUTOMATIC_ONLY','PRESERVABLE_APPEND','SEPARATE_REVIEW_REQUIRED'])('reflects actual %s materials; opens, pauses, rechecks and separately confirms',async mode=>{
  const {transport,network,target}=recheckServer(mode);const panel=await recheckPanel(transport);
  expect(panel.data.view).toMatchObject({kind:'recheck',version:3,primary:'新的睡前情况'});
  expect(panel.data.view.material.items).toHaveLength(mode==='AUTOMATIC_ONLY'?0:1);
  if(mode!=='AUTOMATIC_ONLY') expect(panel.data.view.material).toMatchObject({limited:true,items:[{text:'我当时看见孩子把手机放在玄关。',recordedAt:date}]});
  const writes=()=>network.filter(x=>x.method==='POST');
  expect(writes()).toHaveLength(0); panel.pauseRecheck(); await panel.submitRecheck(); expect(writes()).toHaveLength(0);await panel.resumeRecheck();
  await Promise.all([panel.submitRecheck(),panel.submitRecheck()]);
  expect(writes()).toHaveLength(1);expect(writes()[0].body).toEqual({targetPersonId:target,expectedCaseVersion:2,expectedNodeRevision:4,
    expectedScenePackageVersion:'v1',response:{action:'RECHECK_PROBLEM_FORMULATION',expectedFormulationId:formulationId,
    expectedFormulationVersion:3,manualReviewAction:mode==='SEPARATE_REVIEW_REQUIRED'?'REVIEW_SEPARATELY':'RECHECK_CURRENT_BASIS'}});
  expect(panel.data.view).toMatchObject({kind:'present',version:4,canConfirm:true,needsReview:false});expect(panel.data.goalsReady).toBe(false);
  await panel.submitRecheck();expect(writes()).toHaveLength(1);
  panel.reviewConfirmation();await panel.submitConfirmation();expect(writes()).toHaveLength(2);expect(panel.data.goalsReady).toBe(true);
  expect(writes()[1].key).not.toBe(writes()[0].key);
});
it('holds changed cues or unavailable authority, never treating them as a recheck write/confirmation',async()=>{
  let wording='最初线索',nowUnavailable=false;
  const {transport,network}=recheckServer('PRESERVABLE_APPEND',{problem:()=>wording,view:()=>nowUnavailable?{status:'UNAVAILABLE'}:undefined});
  const panel=await recheckPanel(transport);wording='本人需要重新核对的新线索';
  await panel.submitRecheck();expect(panel.data.view.primary).toBe(wording);expect(network.filter(x=>x.method==='POST')).toHaveLength(0);
  nowUnavailable=true;await panel.submitRecheck();expect(panel.data.view).toEqual({kind:'unavailable'});expect(panel.data.notice).not.toContain('原话');
  expect(JSON.stringify(panel.data)).not.toContain('玄关');expect(network.filter(x=>x.method==='POST')).toHaveLength(0);
});
it('keeps the exact key after a lost reply and never retries until the person asks',async()=>{
  let lost=true;const {transport,network}=recheckServer('AUTOMATIC_ONLY',{lost:()=>lost});
  const panel=await recheckPanel(transport);await panel.submitRecheck();const first=network.filter(x=>x.method==='POST');
  expect(first).toHaveLength(1);expect(panel.data.view.kind).toBe('recheck');lost=false;
  await panel.submitRecheck();expect(network.filter(x=>x.method==='POST')[1]).toEqual(first[0]);expect(panel.data.view.canConfirm).toBe(true);
});
it.each(['target','node','f','available-source','wrong-mode','not-manager'])('does not offer a write for inconsistent evidence: %s',async change=>{
  const {transport,network}=recheckServer('AUTOMATIC_ONLY',{manager:change!=='not-manager',override:()=>({
    target:{targetPersonId:person},node:{nodeRevision:8},f:{formulationVersion:8},
    'available-source':{items:[{kind:'REMOVED'}]},'wrong-mode':{manualReview:'PRESERVABLE_APPEND',items:[{kind:'SEPARATE_REVIEW',text:'旧话',attribution:'SELF',originalRecordedAt:date}]},
  }[change])});const panel=await recheckPanel(transport);await panel.submitRecheck();expect(panel.data.view.kind).toBe(change==='available-source'?'temporary':'unavailable');
  if(change==='available-source'){await panel.retryRead();expect(panel.data.view).toEqual({kind:'temporary'});await panel.submitRecheck();}
  expect(network.filter(x=>x.method==='POST')).toHaveLength(0);
});

it('never reconstructs masked whole text; shows only the surviving specialised items, without confirmation',async()=>{
  let masked=false;const {transport,network}=recheckServer('SEPARATE_REVIEW_REQUIRED',{hiddenF:()=>masked});
  const panel=await recheckPanel(transport);masked=true;await panel.submitRecheck();
  expect(panel.data.view).toMatchObject({kind:'recheck-readonly',recheckMaterial:{items:[{text:'我当时看见孩子把手机放在玄关。'}]}});
  expect(JSON.stringify(panel.data)).not.toContain(presented.primaryProblem.text);
  panel.reviewConfirmation();await panel.submitConfirmation();expect(network.filter(x=>x.method==='POST')).toHaveLength(1);
});
it('requires the specialised material still to be readable before the independent new-F confirmation',async()=>{
  let withheld=false;const {transport,network}=recheckServer('PRESERVABLE_APPEND',{view:()=>withheld?{status:'UNAVAILABLE'}:undefined});
  const panel=await recheckPanel(transport);await panel.submitRecheck();panel.reviewConfirmation();withheld=true;await panel.submitConfirmation();
  expect(panel.data.view.kind).toBe('unavailable');expect(panel.data.goalsReady).toBe(false);
  expect(network.filter(x=>x.method==='POST')).toHaveLength(1);expect(JSON.stringify(panel.data)).not.toContain('玄关');
});
it('a retired specialised read never reappears after the component is cleared',async()=>{
  const {transport}=recheckServer('PRESERVABLE_APPEND');const panel=await recheckPanel(transport);
  let release;const delayed={request:async(path,method,opts)=>{
    const answer=await transport.request(path,method,opts);
    if(opts.query?.view==='PROBLEM_FORMULATION_RECHECK')await new Promise(resolve=>release=resolve);
    return answer;
  }};
  const pending=panel.loadRecheck(delayed,context,locator);
  await vi.waitFor(()=>expect(release).toBeTypeOf('function'));panel.clear();release();await pending;
  expect(panel.data.view).toEqual({kind:'hidden'});expect(JSON.stringify(panel.data)).not.toContain('玄关');
});


const m1ReviewModes=['AUTOMATIC_ONLY','PRESERVABLE_APPEND','SEPARATE_REVIEW_REQUIRED'];
const m1ReadSteps=['me','family','case','formulation','scene','special'];
it.each(m1ReviewModes.flatMap(manual=>m1ReadSteps.flatMap(step=>['timeout',500,503,'bad200'].flatMap(fault=>[false,true].map(prior=>[manual,step,fault,prior])))))(
  'keeps exactly authorised recheck intent through %s %s %s (previously dispatched=%s)',async(manual,step,fault,prior)=>{
  let lost=prior, unavailable=false;
  const {transport,network}=recheckServer(manual,{lost:()=>lost,readFault:p=>unavailable&&step===p?fault:undefined});
  const panel=await recheckPanel(transport),writes=()=>network.filter(x=>x.method==='POST');
  if(prior){await panel.submitRecheck();expect(panel.data.view.actionLabel).toBe('核对同一次提交');}
  const original=writes()[0];lost=false;unavailable=true;
  await panel.submitRecheck();
  expect(writes()).toHaveLength(prior?1:0);expect(panel.data.view).toEqual({kind:'temporary'});
  expect(JSON.stringify(panel.data)).not.toContain('玄关');
  expect(panel.data.notice).not.toContain('已变化');
  expect(panel.data.notice).toContain(prior?'没有再次发送':'没有发送');
  // Another failed verification still cannot expose old material or write.
  await panel.retryRead();expect(panel.data.view.kind).toBe('temporary');expect(writes()).toHaveLength(prior?1:0);
  unavailable=false;await panel.retryRead();
  expect(panel.data.view.kind).toBe('recheck');expect(writes()).toHaveLength(prior?1:0);
  expect(panel.data.view.actionLabel==='核对同一次提交').toBe(prior);
  await panel.submitRecheck();expect(panel.data.view).toMatchObject({kind:'present',canConfirm:true});
  expect(writes()).toHaveLength(prior?2:1);if(prior)expect(writes()[1]).toEqual(original);
  expect(panel.data.goalsReady).toBe(false);
});
it.each(m1ReviewModes.flatMap(manual=>[401,403,404,409,'UNAVAILABLE','changed'].map(fault=>[manual,fault])))(
 'retires old command on the true %s %s authority/version boundary',async(manual,fault)=>{
  let lost=true,stale=false;const {transport,network}=recheckServer(manual,{
    lost:()=>lost,readFault:step=>stale&&step==='special'&&typeof fault==='number'?fault:undefined,
    view:()=>stale&&fault==='UNAVAILABLE'?{status:'UNAVAILABLE'}:undefined,
    problem:()=>stale&&fault==='changed'?'确实新的现实线索':'原来的现实线索'});
  const p=await recheckPanel(transport),writes=()=>network.filter(x=>x.method==='POST');
  await p.submitRecheck();const old=writes()[0];stale=true;lost=false;await p.submitRecheck();
  expect(writes()).toHaveLength(1);expect(p.data.goalsReady).toBe(false);
  if(fault==='changed'){
    expect(p.data.view).toMatchObject({kind:'recheck',primary:'确实新的现实线索'});
    expect(p.data.view.actionLabel).not.toBe('核对同一次提交');
    await p.submitRecheck();expect(writes()).toHaveLength(2);expect(writes()[1].key).not.toBe(old.key);
  }else{
    expect(p.data.view.kind).toBe('unavailable');expect(JSON.stringify(p.data)).not.toContain('玄关');
    stale=false;await p.retryRead();await p.submitRecheck();expect(writes()).toHaveLength(1);
  }
});
it.each([['bad-success',[200,{}]],['bad-gateway',[502,{}]],['definite-input',[422,{code:'VALIDATION_ERROR',message:'synthetic'}]],['definite-conflict',[409,{code:'STALE_CASE_VERSION',message:'synthetic'}]]])(
 'distinguishes malformed and declared rejected recheck receipts: %s',async(kind,receipt)=>{
  let first=true;const {transport,network}=recheckServer('PRESERVABLE_APPEND',{writeReceipt:()=>first?receipt:undefined});
  const p=await recheckPanel(transport),writes=()=>network.filter(x=>x.method==='POST');
  await p.submitRecheck();expect(writes()).toHaveLength(1);expect(p.data.view.kind).toBe('recheck');
  const pending=kind.startsWith('bad-');expect(p.data.view.actionLabel==='核对同一次提交').toBe(pending);
  first=false;await p.submitRecheck();expect(writes()).toHaveLength(2);
  expect(writes()[0].key===writes()[1].key).toBe(pending);
  expect(writes()[0].body).toEqual(writes()[1].body);
});
it.each([false,true])('never treats a local non-dispatched write as an unknown new command (previous=%s)',async prior=>{
 let lost=prior,local=false;const {transport,network}=recheckServer('PRESERVABLE_APPEND',{lost:()=>lost});
 const wrapper={request:(path,method,options)=>local&&method==='post'?Promise.resolve({kind:'invalid'}):transport.request(path,method,options)};
 const p=await recheckPanel(wrapper),writes=()=>network.filter(x=>x.method==='POST');
 if(prior)await p.submitRecheck();const old=writes()[0];local=true;lost=false;await p.submitRecheck();
 expect(writes()).toHaveLength(prior?1:0);expect(p.data.view.actionLabel==='核对同一次提交').toBe(prior);
 local=false;await p.submitRecheck();expect(writes()).toHaveLength(prior?2:1);
 if(prior)expect(writes()[1]).toEqual(old);
});
it('a real accepted successor after unknown receives no automatic or duplicate write',async()=>{
 let sent=false,fault=false;
 const {transport,network}=recheckServer('PRESERVABLE_APPEND',{readFault:step=>sent&&fault&&step==='special'?'bad200':undefined});
 const wrapper={request:async(path,method,options)=>{
   const r=await transport.request(path,method,options);
   if(method==='post'){sent=true;return {kind:'invalid'};}return r;
 }};
 const p=await recheckPanel(wrapper);fault=true;await p.submitRecheck();
 expect(p.data.view.kind).toBe('temporary');expect(network.filter(x=>x.method==='POST')).toHaveLength(1);
 await p.retryRead();expect(p.data.view.kind).toBe('temporary');
 fault=false;await p.retryRead();expect(p.data.view).toMatchObject({kind:'present',canConfirm:true});
 expect(p.data.goalsReady).toBe(false);expect(p.data.notice).toContain('这不是确认');
 await p.submitRecheck();expect(network.filter(x=>x.method==='POST')).toHaveLength(1);
});
it('deferring a previously sent recheck retains the same command only after fresh authorization',async()=>{
 let lost=true;const {transport,network}=recheckServer('PRESERVABLE_APPEND',{lost:()=>lost});
 const p=await recheckPanel(transport),writes=()=>network.filter(x=>x.method==='POST');
 await p.submitRecheck();p.pauseRecheck();await p.resumeRecheck();
 expect(writes()).toHaveLength(1);expect(p.data.view.actionLabel).toBe('核对同一次提交');
 lost=false;await p.submitRecheck();expect(writes()[1]).toEqual(writes()[0]);
});

const factorText='家长本人观察：昨晚放下书后再拿起。';
const factorID='bb000000-0000-4000-8000-000000000098';
const factorReadPaths=['/api/v1/me','/api/v1/families/current','/api/v1/cases','/api/v1/cases/{id}/problem-formulations/current'];
async function factorPanelFixture(){
 vi.resetModules();let registered,serial=0,number=0,failRead,replaceRead,postFault,correctionFault,localReject,denied=false;
 vi.stubGlobal('Component',cfg=>registered=cfg);
 vi.stubGlobal('wx',{getRandomValues:({success})=>success({randomValues:new Uint8Array(16).fill(++serial).buffer})});
 await import('../../apps/miniprogram/pages/understanding-goal/formulation-panel');
 const {transport,requests}=replay(presented,{post(update,request){
  const input=JSON.parse(request.data);
  if(request.url.endsWith('/messages')){
   const fault=postFault;postFault=undefined;
   if(fault)return fault;
   return [201,{id:factorID,caseId,recordedAt:date}];
  }
  const fault=correctionFault;correctionFault=undefined;
  if(fault)return fault;
  return [201,update({...presented,...input.changes,id:'dc000000-0000-4000-8000-000000000098',version:4,supersedesVersion:3,userResponse:{kind:'CORRECTION',actorPersonId:person,respondedAt:date}})];
 }});
 const wire={request(path,method,options){
   if(method==='get'){
     if(replaceRead?.path===path)return Promise.resolve(replaceRead.result);
     const fault=failRead?.(path);
     if(fault)return Promise.resolve(fault);
   }else if(localReject){return Promise.resolve({kind:'invalid'});}
   return transport.request(path,method,options);
 }};
 const panel={...registered.methods,data:{...registered.data},setData(fields){Object.assign(this.data,fields);}};
 const writes=(suffix='/messages')=>requests.filter(r=>r.method==='POST'&&r.url.endsWith(suffix));
 await panel.load(wire,context,locator);
 const enter=async()=>{await panel.beginOwnFactor();panel.updateNote({detail:{value:factorText}});};
 return {panel,wire,writes,enter,setRead:x=>failRead=x,setReadResult:x=>replaceRead=x,setPost:x=>postFault=x,setCorrection:x=>correctionFault=x,localReject:x=>localReject=x};
}
const factorFaults=[{kind:'timeout'},{kind:'network'},{kind:'http',status:500},{kind:'invalid',readFailureStatus:503},{kind:'invalid'}];
it.each(factorReadPaths.flatMap(path=>factorFaults.flatMap(fault=>['never-dispatched','unknown-dispatched','actual-201','adoption-preflight'].map(mode=>[path,fault,mode]))))(
  'retains the exact owned recording through %s %j %s',async(path,fault,mode)=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();
 if(mode==='unknown-dispatched'){f.setPost([502,{}]);await p.submitFactorStep();expect(p.data.factorPending).toBe(true);}
 if(mode==='adoption-preflight'){await p.submitFactorStep();expect(p.data.reviewing).toBe('factorAdopt');}
 const first=f.writes()[0];f.setRead(x=>x===path&&(mode!=='actual-201'||f.writes().length===1)?fault:undefined);
 await p.submitFactorStep();
 expect(f.writes()).toHaveLength(mode==='never-dispatched'?0:1);expect(p.data.view).toEqual({kind:'temporary'});expect(p.data.note).toBe('');
 expect(JSON.stringify(p.data)).not.toContain(factorText);
 expect(p.data.notice).not.toContain('已变化');
 expect(p.data.notice).toContain(mode==='never-dispatched'?'没有发送':mode==='unknown-dispatched'?'没有再次发送':'陈述已记录');
 await p.retryRead();expect(p.data.view.kind).toBe('temporary');expect(f.writes()).toHaveLength(mode==='never-dispatched'?0:1);
 f.setRead(undefined);await p.retryRead();expect(p.data.view.kind).toBe('present');expect(p.data.note).toBe(factorText);
 if(mode==='actual-201'||mode==='adoption-preflight'){expect(p.data.reviewing).toBe('factorAdopt');}
 else{
  expect(p.data.reviewing).toBe('factorRecord');expect(p.data.factorPending).toBe(mode==='unknown-dispatched');
  if(mode==='unknown-dispatched'){p.updateNote({detail:{value:'不能更换旧命令的正文'}});expect(p.data.note).toBe(factorText);}
  await p.submitFactorStep();expect(p.data.reviewing).toBe('factorAdopt');
 }
 const rows=f.writes();expect(rows).toHaveLength(mode==='unknown-dispatched'?2:1);
 if(mode==='unknown-dispatched'){expect(rows[1].header['Idempotency-Key']).toBe(first.header['Idempotency-Key']);expect(rows[1].data).toBe(first.data);}
 expect(f.writes('/corrections')).toHaveLength(0);await p.submitFactorStep();
 expect(f.writes('/corrections')).toHaveLength(1);
 expect(JSON.parse(f.writes('/corrections')[0].data).changes.evidenceRefs).toContainEqual({type:'DIALOGUE_MESSAGE',id:factorID});
 expect(f.writes()).toHaveLength(rows.length);
});
it.each(['draft','unknown','recorded','adoption-pending'].flatMap(mode=>[401,403,404,409,'masked','changed'].map(fault=>[mode,fault])))(
 'never releases old private source across definitive %s %s boundary',async(mode,fault)=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();
 if(mode==='unknown')f.setPost([502,{}]);
 if(mode!=='draft')await p.submitFactorStep();
 if(mode==='adoption-pending'){f.setCorrection([502,{}]);await p.submitFactorStep();}
 const before=f.writes().length,adoptBefore=f.writes('/corrections').length;
 f.setReadResult({path:factorReadPaths[3],result:typeof fault==='number'?{kind:'invalid',readFailureStatus:fault}
  :{kind:'data',status:200,data:{caseVersion:locator.version,current:fault==='masked'?null:{...presented,id:'dd000000-0000-4000-8000-000000000098',version:4}}}});
 await p.submitFactorStep();
 expect(p.data.factorPending).toBe(false);expect(p.data.factorAdoptionPending).toBe(false);expect(p.data.reviewing).toBe('');expect(p.data.note).toBe('');
 expect(JSON.stringify(p.data)).not.toContain(factorText);
 expect(f.writes()).toHaveLength(before);expect(f.writes('/corrections')).toHaveLength(adoptBefore);
});
it.each([[201,{}],[502,{}],[201,{id:factorID,caseId:'dd000000-0000-4000-8000-000000000099',recordedAt:date}]])(
 'never adopts an unverified 201/transport receipt %s %j',async(status,data)=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();f.setPost([status,data]);await p.submitFactorStep();
 expect(p.data.reviewing).toBe('factorRecord');expect(p.data.factorPending).toBe(true);
 await p.submitFactorStep();expect(p.data.reviewing).toBe('factorAdopt');expect(f.writes()).toHaveLength(2);
 expect(f.writes()[0].data).toBe(f.writes()[1].data);expect(f.writes()[0].header['Idempotency-Key']).toBe(f.writes()[1].header['Idempotency-Key']);expect(f.writes('/corrections')).toHaveLength(0);
});
it('explicitly keeping a genuinely recorded source is not a global prose deduplicator for a new independent observation',async()=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();await Promise.all([p.submitFactorStep(),p.submitFactorStep()]);
 expect(f.writes()).toHaveLength(1);expect(p.data.reviewing).toBe('factorAdopt');
 p.cancelResponse();await f.enter();await p.submitFactorStep();expect(f.writes()).toHaveLength(2);
 expect(f.writes()[0].header['Idempotency-Key']).not.toBe(f.writes()[1].header['Idempotency-Key']);
 expect(f.writes()[0].data).toBe(f.writes()[1].data);expect(f.writes('/corrections')).toHaveLength(0);
});
it('a paused unknown recording resumes the same immutable pending operation, not a second draft',async()=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();f.setPost([502,{}]);await p.submitFactorStep();
 p.cancelResponse();expect(p.data.note).toBe('');expect(p.data.reviewing).toBe('');expect(p.data.factorPending).toBe(true);
 await p.beginOwnFactor();expect(p.data.note).toBe(factorText);expect(p.data.factorPending).toBe(true);
 await p.submitFactorStep();expect(p.data.reviewing).toBe('factorAdopt');expect(f.writes()).toHaveLength(2);
 expect(f.writes()[1].header['Idempotency-Key']).toBe(f.writes()[0].header['Idempotency-Key']);expect(f.writes()[1].data).toBe(f.writes()[0].data);
});
it('a locally rejected adapter request never becomes an unknown recording and remains editable',async()=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();f.localReject(true);await p.submitFactorStep();
 expect(p.data.reviewing).toBe('factorRecord');expect(p.data.factorPending).toBe(false);expect(f.writes()).toHaveLength(0);
 p.updateNote({detail:{value:'修订本人实际记录'}});f.localReject(false);await p.submitFactorStep();
 expect(JSON.parse(f.writes()[0].data).content).toBe('修订本人实际记录');expect(p.data.reviewing).toBe('factorAdopt');
});
it.each([false,true])('preserves the actual source and same pending adoption command across a read failure (unknown=%s)',async unknown=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();await p.submitFactorStep();
 if(unknown){f.setCorrection([502,{}]);await p.submitFactorStep();expect(p.data.factorAdoptionPending).toBe(true);}
 const old=f.writes('/corrections')[0];
 f.setRead(x=>x===factorReadPaths[3]?{kind:'timeout'}:undefined);await p.submitFactorStep();
 expect(p.data.view.kind).toBe('temporary');expect(p.data.note).toBe('');expect(f.writes()).toHaveLength(1);
 expect(f.writes('/corrections')).toHaveLength(unknown?1:0);
 f.setRead(undefined);await p.retryRead();expect(p.data.reviewing).toBe('factorAdopt');expect(p.data.factorAdoptionPending).toBe(unknown);
 await p.submitFactorStep();expect(p.data.view.version).toBe(4);expect(f.writes()).toHaveLength(1);
 const rows=f.writes('/corrections');expect(rows).toHaveLength(unknown?2:1);
 if(unknown){expect(rows[1].header['Idempotency-Key']).toBe(old.header['Idempotency-Key']);expect(rows[1].data).toBe(old.data);}
});
it('late factor read recovery cannot repopulate a retired owner or write another observation',async()=>{
 const f=await factorPanelFixture(),p=f.panel;await f.enter();f.setPost([502,{}]);await p.submitFactorStep();
 f.setRead(x=>x===factorReadPaths[3]?{kind:'timeout'}:undefined);await p.submitFactorStep();
 expect(p.data.view.kind).toBe('temporary');
 let release;const prior=f.wire.request;f.setRead(undefined);
 f.wire.request=async(path,method,opts)=>{if(path===factorReadPaths[3])await new Promise(r=>release=r);return prior(path,method,opts);};
 const pending=p.retryRead();await vi.waitFor(()=>expect(release).toBeTypeOf('function'));p.clear();release();await pending;
 expect(p.data.view).toEqual({kind:'hidden'});expect(p.data.note).toBe('');expect(p.data.factorPending).toBe(false);expect(f.writes()).toHaveLength(1);
});

it('an actual factor receipt cannot be used again after a genuinely denied or retired live owner',async()=>{
 const text='合法记录一次本人所见',id='bb000000-0000-4000-8000-000000000099';
 const owner=createRequestOwner(),{transport,requests}=replay(presented,{post(_,req){expect(req.url.endsWith('/messages')).toBe(true);return [201,{id,caseId,recordedAt:date}];}});
 const snap=await readProblemFormulation(transport,context,locator,owner.signal);
 const receipt=(await recordOwnFactorSource(transport,context,locator,snap.correction,text,'a'.repeat(32),owner.signal)).receipt;
 expect(receipt?.id).toBe(id);let revoke=true;
 const wrapped={request:(path,method,options)=>revoke&&path==='/api/v1/families/current'?Promise.resolve({kind:'http',status:403}):transport.request(path,method,options)};
 await adoptOwnFactor(wrapped,context,locator,receipt,'b'.repeat(32),owner.signal);
 revoke=false;await adoptOwnFactor(wrapped,context,locator,receipt,'c'.repeat(32),owner.signal);
 owner.cancel();await adoptOwnFactor(wrapped,context,locator,receipt,'d'.repeat(32),createRequestOwner().signal);
 expect(requests.filter(r=>r.method==='POST')).toHaveLength(1);
});
