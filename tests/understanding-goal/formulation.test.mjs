import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { correctDisplayedField, disputeDisplayedFormulation, readProblemFormulation, respondToDisplayedFormulation } from '../../apps/miniprogram/pages/understanding-goal/formulation';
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
      const reply = request.method === 'GET' ? [200, { caseVersion, current }] : overrides.post?.(update) ?? [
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
      if (path.includes('/problem-formulations')) return network.request(path, method, options);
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
