import { readFileSync } from 'node:fs';
import { readMaintenance } from '../../apps/miniprogram/pages/action-feedback/maintenance';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { bindCaregiverPlanReceipt, clearCaregiverPlanReceipt } from '../../apps/miniprogram/pages/action-feedback/draft-receipt';
import { readPlanning, writeDraft } from '../../apps/miniprogram/pages/action-feedback/planning';
import { readVoluntaryReview, submitVoluntaryDecision } from '../../apps/miniprogram/pages/action-feedback/voluntary-review';
import { projectReviewWait, readReviewWait, recordedWaitResult, resumedObservationSources, reviewWaitCommand } from '../../apps/miniprogram/pages/action-feedback/review-wait';
import { completePlanReview, localDateTime, openPlanReview, readPlanReview } from '../../apps/miniprogram/pages/action-feedback/plan-review';
import { caseId, date, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';

const context = testReadContext;
const locator = { caseId, version: overview.version };
const key = 'd'.repeat(32);
const uid = tail => 'a0000000-0000-4000-8000-00000000000' + tail;
const receipt = { id: uid(1), version: 2, contentHash: 'a'.repeat(64) };
const confirmation = { actorPersonId: person, confirmedAt: date };
const release = { definitionId: uid(2), definitionVersion: 1, contentHash: 'b'.repeat(64) };
const goal = {
  goal: { id: uid(3), version: 1 }, formulation: { id: uid(4), version: 1 },
  baselineRefs: [{ type: 'DIALOGUE_MESSAGE', id: uid(5) }], targetDescription: '合成目标',
  observationMethod: '合成观察方式', observationWindow: '合成观察时段', protectiveConditions: ['合成保护条件'],
  reviewPoint: '合成回顾时机', reviewState: 'CURRENT',
};
const tasks = [{ ownerPersonId: person, action: '合成家长行动', triggerOrCadence: '合成时机',
  observationMethod: '合成观察方式', supportOrBarrierPlan: '合成支持', requiredCollaboratorPersonIds: [] }];
const safeguards = { reviewConditions: [], adjustConditions: [], pauseConditions: [], safetyConditions: [] };
const sharedPlan = { ...receipt, caseId, ownerPersonId: person, planFormat: 'ACTION_PLAN',
  rationale: '合成理由', reviewAt: date, tasks, ...safeguards, confirmation };
const plan = {
  ...sharedPlan, caseVersion: locator.version, predecessorPlanVersionId: null, status: 'ACTIVE', reviewState: 'CURRENT',
  intervention: { caseId, caseVersion: locator.version, interventionInstanceId: uid(7), release, goal: goal.goal,
    rationale: '合成理由', reviewState: 'CURRENT' },
  goal, followup: null,
};
const openReview = {
  id: uid(6), version: 1, caseId, caseVersion: locator.version + 1, planVersionId: receipt.id,
  review_scope: 'CASE_OVERALL', goal, goalParentActions: ['合成家长行动'],
  formulationSnapshot: {
    id: goal.formulation.id, caseId, version: goal.formulation.version, status: 'CONFIRMED', reviewState: 'CURRENT',
    primaryProblem: { text: '合成理解', evidenceRefs: goal.baselineRefs }, keyFactors: [],
    evidenceRefs: goal.baselineRefs, unknowns: [], conflicts: [], sceneFit: '合成场景', alternativeExplanations: [],
    reassessmentConditions: [], exitConditions: [], userResponse: null, confirmedBy: person, confirmedAt: date,
    dependencyRefs: [], supersedesVersion: null, createdAt: date, updatedAt: date,
  },
  planSnapshot: { ...sharedPlan, release, interventionInstanceId: uid(7), interventionRationale: '合成理由' },
  executionSnapshot: { planVersionId: receipt.id, items: [], checkins: [] },
  sourceIndex: [], checkinRefs: [], executionState: 'UNKNOWN', benefits: [], adverseObservations: [],
  protectiveConditionObservations: [], uncertainty: ['NOT_ASSESSED'], nextAction: null, completionBasis: null,
  reviewerSource: person, openedAt: date, trigger: 'MANUAL', assessmentStatus: 'NOT_ASSESSED',
};

function replay(options = {}) {
  const calls = [];
  let reviews = options.items ?? [];
  let phase = options.phase ?? (reviews.length ? 'REVIEW' : 'EXECUTION');
  let version = options.version ?? (reviews.length ? locator.version + 1 : locator.version);
  let planStatus = options.plan?.status ?? 'ACTIVE';
  let pause, resume, resumeCommand;
  let caseStatus = 'OPEN';
  const record = () => ({ ...overview, status: caseStatus, phase, version });
  const reviewRef = { id: openReview.id, version: 2 };
  const nextVoluntaryRead = () => ({
    view: 'VOLUNTARY_PAUSE', state: 'AVAILABLE', review_scope: 'CASE_OVERALL', plan: receipt,
    planStatus, target: phase !== 'REVIEW' ? null : planStatus === 'PAUSED'
      ? { operation: 'RESUME_PLAN', review: reviewRef }
      : { operation: 'PAUSE_PLAN', review: { ...reviewRef, version: 1 } },
    history: pause ? [{ pause, resume: resume ?? null }] : [],
  });
  function voluntaryReply(method, url, body, header) {
    if (!options.voluntary || !url.pathname.endsWith('/reviews')) return;
    if (method === 'GET' && url.searchParams.get('view') === 'VOLUNTARY_PAUSE') return [200, nextVoluntaryRead()];
    if (body?.operation !== 'PAUSE_PLAN' && body?.operation !== 'RESUME_PLAN') return;
    const command = { body, header };
    if (body.operation === 'RESUME_PLAN' && resumeCommand) {
      return JSON.stringify(command) === JSON.stringify(resumeCommand) ? [200, resume]
        : [409, { code: 'PLAN_NOT_CURRENT', message: 'synthetic changed command' }];
    }
    if (options.rejection) return [options.rejection, { code: options.rejection === 401 ? 'UNAUTHENTICATED' : 'PLAN_NOT_CURRENT', message: 'synthetic' }];
    version++;
    const saved = { operation: body.operation, caseId, caseVersion: version, plan: receipt, review: reviewRef,
      review_scope: 'CASE_OVERALL', actorPersonId: person, decidedAt: date };
    if (body.operation === 'PAUSE_PLAN') {
      planStatus = 'PAUSED';
      pause = { ...saved, nextAction: 'PAUSE', basis: 'CAREGIVER_CHOICE', planStatus };
      return [200, pause];
    }
    phase = 'EXECUTION';
    planStatus = 'ACTIVE';
    resume = { ...saved, planStatus, nextReview: { ...body.nextReview, id: uid(8), revision: 2,
      dueAt: new Date(body.nextReview.dueAt).toISOString().replace(/(\.\d{3})Z$/, '$1000Z') } };
    resumeCommand = command;
    return options.loseResumeReceipt ? [500, { code: 'INTERNAL_ERROR', message: 'synthetic lost receipt' }] : [200, resume];
  }
  const store = (item = openReview) => {
    phase = item.version === 1 ? 'REVIEW' : { CONTINUE: 'EXECUTION', REASSESS: 'ASSESSMENT', ADJUST_PLAN: 'PLANNING' }[item.nextAction];
    version++;
    reviews = item.version === 1 ? [item] : [...reviews, item];
  };
  const network = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(request) {
      const url = new URL(request.url);
      calls.push({ url: request.url, path: url.pathname, planVersionId: url.searchParams.get('planVersionId'), view: url.searchParams.get('view'), method: request.method,
        header: request.header, body: request.data && JSON.parse(request.data) });
      const reply = options.routes?.[request.method + ' ' + url.pathname + url.search]
        ?? options.routes?.[request.method + ' ' + url.pathname]
        ?? (url.pathname.endsWith('/reviews') ? options.reviewWait?.(calls.at(-1), version, status => {
          caseStatus = status;
          version++;
        }) : undefined)
        ?? voluntaryReply(request.method, url, calls.at(-1).body, request.header) ?? (url.pathname.startsWith('/api/v1/plans/')
        ? [200, { ...plan, status: planStatus, caseVersion: version, ...(reviews.length && !resume ? { reviewState: 'NEEDS_REVIEW' } : {}),
          intervention: { ...plan.intervention, caseVersion: version }, ...options.plan }]
        : request.method === 'GET' ? [200, { planVersionId: receipt.id, items: reviews }]
          : options.write?.(store) ?? (store(), [200, openReview]));
      queueMicrotask(() => request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]),
        header: { 'content-type': 'application/json', ...reply[2] } }));
      return { abort() {} };
    },
  } });
  return { calls, transport: {
    request(path, method, request) {
      if (path === '/api/v1/plans/{id}' || path.endsWith('/reviews') || ['/tasks', '/goals/current', '/interventions', '/plans/propose', '/select', '/followups', '/plans/current-draft'].some(suffix => path.endsWith(suffix))) return network.request(path, method, request);
      return scenario({
        '/api/v1/cases': [200, { items: [record()] }],
        ['/api/v1/cases/' + caseId]: [200, record()],
      }).transport.request(path, method, request);
    },
  } };
}

const signal = () => createRequestOwner().signal;

const caseEtag = '"case-v' + locator.version + '"';

it.each([
  [500, { code: 'INTERNAL_ERROR', message: 'Synthetic failure' }],
  [200, { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'SCHEDULED' }, { ETag: caseEtag }],
])('allows a new explicit attempt when final review-entry verification fails (%j)', async (...failure) => {
  const target = { planVersionId: receipt.id, caseEtag, dueAt: '2099-01-02T09:00:00.000000Z', timezone: 'Asia/Shanghai' };
  const request = 'GET /api/v1/cases/' + caseId + '/followups';
  const routes = { [request]: failure };
  const { transport, calls } = replay({ routes });
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/action-feedback/plan-review-panel');
  const panel = { ...definition.methods, data: { ...definition.data },
    setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); } };
  const slot = bindCaregiverPlanReceipt(context, locator);
  slot.save(receipt);
  panel.configure(transport, context, locator, slot, undefined, target);
  await panel.loadReview();
  panel.reviewOpen();
  await panel.submitOpen();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  expect(panel.data).toMatchObject({ view: { canOpen: true }, reviewing: false, notice: expect.stringMatching(/无法核实/) });

  routes[request] = [200, { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'SCHEDULED',
    planVersionId: receipt.id, dueAt: target.dueAt, timezone: target.timezone,
    trackingMode: 'USER_INITIATED_RETURN' }, { ETag: caseEtag }];
  await panel.submitOpen();
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  panel.reviewOpen();
  await panel.submitOpen();
  expect(calls.filter(call => call.method === 'POST')).toEqual([expect.objectContaining({
    header: expect.objectContaining({ 'If-Match': caseEtag }),
    body: { operation: 'OPEN', planVersionId: receipt.id },
  })]);
  expect(panel.data.notice).toBe('已开始回顾，可查看这次的回顾记录。');
  panel.clear();
});

it.each(['matched', 'cancelled', 'changed', 'already open', 'expired', 'scope lost'])('starts an explicitly requested followup review only with a fresh exact ETag (%s)', async variant => {
  const target = { planVersionId: receipt.id, caseEtag, dueAt: '2099-01-02T09:00:00.000000Z', timezone: 'Asia/Shanghai' };
  const page = variant === 'already open' ? { items: [openReview] } : {};
  const followup = variant === 'expired' ? [401, { code: 'UNAUTHENTICATED', message: 'Expired' }]
    : variant === 'scope lost' ? [404, { code: 'NOT_FOUND', message: 'Unavailable' }]
      : [200, variant === 'cancelled'
      ? { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'UNAVAILABLE' }
      : { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'SCHEDULED',
        planVersionId: receipt.id, dueAt: variant === 'changed' ? '2099-01-03T09:00:00.000000Z' : target.dueAt,
        timezone: target.timezone, trackingMode: 'USER_INITIATED_RETURN' }, { ETag: caseEtag }];
  const { transport, calls } = replay({ ...page, routes: {
    ['GET /api/v1/cases/' + caseId + '/followups']: followup,
  } });
  const result = await openPlanReview(transport, context, locator, receipt, locator.version, key, signal(), () => true, target);
  const writes = calls.filter(call => call.method === 'POST');
  if (variant === 'matched') {
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ header: { 'If-Match': caseEtag, 'Idempotency-Key': key },
      body: { operation: 'OPEN', planVersionId: receipt.id } });
    expect(result.notice).toBe('已开始回顾，可查看这次的回顾记录。');
  } else {
    expect(writes).toHaveLength(0);
    if (variant === 'expired' || variant === 'scope lost') expect(result.view).toEqual({ kind: 'unavailable' });
  }
});

it('requires a non-restricted session and reopens the persisted review through GET without creating it again', async () => {
  const { transport, calls } = replay();
  expect((await readPlanReview(transport, { ...testReadContext, readOnly: true }, locator, receipt, signal())).view)
    .toMatchObject({ kind: 'empty', canOpen: false });
  const prior = await readPlanReview(transport, context, locator, receipt, signal());
  expect(prior.view).toMatchObject({ kind: 'empty', canOpen: true });
  expect((await openPlanReview(transport, { ...context, readOnly: true }, locator, receipt, prior.caseVersion, key, signal())).view)
    .toMatchObject({ kind: 'unavailable' });
  expect(calls.some(call => call.method === 'POST')).toBe(false);
  const result = await openPlanReview(transport, context, locator, receipt, prior.caseVersion, key, signal());
  expect(result).toMatchObject({ notice: '已开始回顾，可查看这次的回顾记录。', view: {
    kind: 'history', items: [{ planVersion: 2, goal: '合成目标', feedbackCount: 0 }],
  } });
  expect(JSON.stringify(result.view)).not.toContain(receipt.id);
  const existing = await openPlanReview(transport, context, locator, receipt, prior.caseVersion, key, signal());
  expect(existing.notice).toBe('这版计划已经有回顾记录。');
  const posts = calls.filter(call => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].header).toMatchObject({ 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': key });
  expect(posts[0].body).toEqual({ operation: 'OPEN', planVersionId: receipt.id });
  expect(calls.at(-1)).toMatchObject({ method: 'GET', planVersionId: receipt.id });
});

it('shows caregiver observations as their own feedback and preserves unknown execution state', async () => {
  const report = {
    id: uid(1), clientSubmissionId: uid(2), caseId, planVersionId: receipt.id,
    taskId: null, submittedByPersonId: person, submittedAt: date, executionState: 'PARTIAL',
    barriers: ['时间不够'], observedChanges: ['手机使用时长减少'], newConcerns: ['睡得更差', '冲突更多'], sourceRefs: [],
  };
  const item = { ...openReview, executionSnapshot: { ...openReview.executionSnapshot, checkins: [
    report, { ...report, id: uid(8), clientSubmissionId: uid(4), submittedByPersonId: uid(9), barriers: ['其他成员的原话'] },
  ] } };
  const { transport, calls } = replay({ items: [item] });
  const result = await readPlanReview(transport, context, locator, receipt, signal());
  expect(result.view).toMatchObject({ kind: 'history', items: [{ state: '暂不确定', feedbackCount: 1,
    feedback: [{ state: '完成一部分', barriers: report.barriers, observedChanges: report.observedChanges, newConcerns: report.newConcerns }],
  }] });
  expect(JSON.stringify(result.view)).not.toContain('其他成员的原话');
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

const oldReviewExecutionLabels = [
  ['UNKNOWN', '暂不确定'], ['IN_PROGRESS', '正在做'], ['PARTIAL', '完成一部分'],
  ['COMPLETED', '已完成'], ['NOT_EXECUTED', '未执行'],
];

it('retains the exact five review labels and predeclares only the dormant refusal label', () => {
  const text = readFileSync(new URL('../../apps/miniprogram/pages/action-feedback/plan-review.ts', import.meta.url), 'utf8');
  const dictionary = text.match(/const executionLabels\s*=\s*\{([^}]+)\}/);
  expect(dictionary).not.toBeNull();
  expect(Object.fromEntries([...dictionary[1].matchAll(/\b([A-Z_]+):\s*'([^']+)'/g)].map(([, key, value]) => [key, value])))
    .toEqual(Object.fromEntries([...oldReviewExecutionLabels, ['DECLINED', '不愿回答']]));
});

it.each(oldReviewExecutionLabels)('keeps the existing review summary and own feedback display distinct for %s', async (executionState, label) => {
  const index = oldReviewExecutionLabels.findIndex(([state]) => state === executionState);
  const [feedbackState, feedbackLabel] = oldReviewExecutionLabels[(index + 1) % oldReviewExecutionLabels.length];
  const report = {
    id: uid(1), clientSubmissionId: uid(2), caseId, planVersionId: receipt.id,
    taskId: null, submittedByPersonId: person, submittedAt: date, executionState: feedbackState,
    barriers: ['实际困难'], observedChanges: ['实际观察'], newConcerns: ['实际担忧'], sourceRefs: [],
  };
  const item = { ...openReview, executionState, executionSnapshot: { ...openReview.executionSnapshot, checkins: [report] } };
  const { transport, calls } = replay({ items: [item] });
  const result = await readPlanReview(transport, context, locator, receipt, signal());
  expect(result.view).toMatchObject({ kind: 'history', items: [{ state: label, feedbackCount: 1,
    feedback: [{ state: feedbackLabel, barriers: report.barriers, observedChanges: report.observedChanges, newConcerns: report.newConcerns }],
  }] });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it.each(['summary', 'feedback'])('rejects an unrecognized execution state in review %s through the original decoder', async field => {
  const unsupported = 'UNRECOGNIZED_EXECUTION_STATE';
  const report = {
    id: uid(1), clientSubmissionId: uid(2), caseId, planVersionId: receipt.id,
    taskId: null, submittedByPersonId: person, submittedAt: date,
    executionState: field === 'feedback' ? unsupported : 'PARTIAL',
    barriers: ['不应显示'], observedChanges: ['不应显示'], newConcerns: [], sourceRefs: [],
  };
  const item = { ...openReview, executionState: field === 'summary' ? unsupported : 'UNKNOWN',
    executionSnapshot: { ...openReview.executionSnapshot, checkins: [report] } };
  const { transport, calls } = replay({ items: [item] });
  const result = await readPlanReview(transport, context, locator, receipt, signal());
  expect(result.view.kind).not.toBe('history');
  expect(JSON.stringify(result.view)).not.toContain('不应显示');
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('never creates a review of a plan confirmed by a different person', async () => {
  const { transport, calls } = replay({ plan: { confirmation: { ...confirmation, actorPersonId: uid(9) } } });
  expect((await openPlanReview(transport, context, locator, receipt, locator.version, key, signal())).view)
    .toEqual({ kind: 'unavailable' });
  expect(calls).toHaveLength(1);
  expect(calls[0].path).toContain('/plans/');
});

it('rereads a competing OPEN after a 409 without claiming to have opened it', async () => {
  const { transport, calls } = replay({ write: store => {
    store();
    return [409, { code: 'REVIEW_ALREADY_OPEN', message: 'synthetic' }];
  } });
  const result = await openPlanReview(transport, context, locator, receipt, locator.version, key, signal());
  expect(result).toMatchObject({ notice: '计划或回顾状态已变化，请核对当前记录。', view: { kind: 'history' } });
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
  expect(calls.at(-1).method).toBe('GET');
});

it('does not report a mismatched receipt or retain a view on access loss', async () => {
  for (const [write, notice] of [
    [store => { store(); return [200, { ...openReview, planSnapshot: { ...openReview.planSnapshot, version: 3 } }]; },
      '暂时无法核实回顾是否已开始。'],
    [() => [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }], '暂时无法开始计划回顾。'],
  ]) {
    const { transport } = replay({ write });
    expect((await openPlanReview(transport, context, locator, receipt, locator.version, key, signal())).notice).toBe(notice);
  }
});

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); clearCaregiverPlanReceipt(); });

it('uses the trusted active-plan slot and requires two explicit taps in the native panel', async () => {
  let registration;
  vi.stubGlobal('Component', definition => { registration = definition; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/action-feedback/plan-review-panel');
  const child = {
    ...registration.methods, data: { ...registration.data }, triggerEvent: vi.fn(),
    setData(fields) { this.data = { ...this.data, ...fields }; },
  };
  const slot = bindCaregiverPlanReceipt(context, locator);
  slot.save(receipt);
  const { transport, calls } = replay();
  child.configure(transport, context, locator, slot);
  await child.loadReview();
  await child.submitOpen();
  child.reviewOpen();
  expect(calls.some(call => call.method === 'POST')).toBe(false);
  await child.submitOpen();
  expect(child.data).toMatchObject({ view: { kind: 'history' }, notice: '已开始回顾，可查看这次的回顾记录。' });
  child.returnToPlan();
  expect(child.triggerEvent).toHaveBeenCalledWith('reviewreturn', {
    planId: receipt.id, planVersion: receipt.version, contentHash: receipt.contentHash, caseVersion: locator.version + 1,
  });
  child.clear();
  child.configure(transport, context, locator, slot);
  await child.loadReview();
  expect(child.data.view.kind).toBe('history');
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});

it('mounts the review entry on the existing confirmed plan panel', async () => {
  let registration;
  vi.stubGlobal('Component', definition => { registration = definition; });
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const review = { configure: vi.fn(), clear: vi.fn() };
  const parent = {
    ...registration.methods, data: { ...registration.data },
    selectComponent: id => id === '#plan-review' ? review : undefined,
    setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); },
  };
  const slotModule = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const slot = slotModule.bindCaregiverPlanReceipt(context, locator);
  slot.save(receipt);
  const { transport, calls } = replay();
  parent.configure(transport, context, locator);
  await vi.waitFor(() => expect(review.configure).toHaveBeenCalledOnce());
  expect(review.configure).toHaveBeenCalledWith(transport, context, locator, expect.objectContaining({ receipt }));
  expect(calls.some(call => call.method === 'POST')).toBe(false);
  parent.clear();
  expect(review.clear).toHaveBeenCalled();
  slotModule.clearCaregiverPlanReceipt();
});

it('returns from the opened review to the unchanged plan and saved feedback using the new Case version', async () => {
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const execution = { configure: vi.fn(), clear: vi.fn(), openTasks: vi.fn() };
  const panel = { ...definition.methods, data: { ...definition.data },
    selectComponent: id => id === '#plan-execution' ? execution : undefined,
    setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } };
  const slotModule = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  slotModule.bindCaregiverPlanReceipt(context, locator).save(receipt);
  const { transport, calls } = replay();
  panel.configure(transport, context, locator);
  await vi.waitFor(() => expect(execution.configure).toHaveBeenCalledOnce());
  await openPlanReview(transport, context, locator, receipt, locator.version, key, signal());
  const checkinId = uid(8);
  await panel.returnFromReview({ detail: { planId: receipt.id, planVersion: receipt.version,
    contentHash: receipt.contentHash, caseVersion: locator.version + 1, checkinId } });
  expect(panel.data.view).toMatchObject({ kind: 'known-plan', status: 'ACTIVE', version: receipt.version });
  expect(execution.configure).toHaveBeenLastCalledWith(transport, context, { ...locator, version: locator.version + 1 },
    expect.objectContaining({ receipt }));
  expect(execution.openTasks).toHaveBeenCalledWith(undefined, checkinId);
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});

it('shows a future planned time without inventing a prohibition on explicitly permitted early review', async () => {
  const { transport } = replay({ plan: { reviewAt: '2037-03-03T00:00:00Z' } });
  expect((await readPlanReview(transport, context, locator, receipt, signal())).view)
    .toMatchObject({ kind: 'empty', canOpen: true, beforePlannedDate: true, plannedAt: expect.any(String) });
});

const ownFeedback = {
  id: uid(8), clientSubmissionId: uid(9), caseId, planVersionId: receipt.id,
  submittedByPersonId: person, submittedAt: date, taskId: null, executionState: 'PARTIAL',
  barriers: [], observedChanges: ['手机时长减少'], newConcerns: ['睡眠恶化', '冲突增加'], sourceRefs: [],
};
const basis = { rationale: '手机时长减少，但睡眠恶化、冲突增加，仍需观察。', sourceRefs: [{ type: 'CHECKIN', id: ownFeedback.id }] };
const readyReview = { ...openReview, checkinRefs: basis.sourceRefs,
  executionSnapshot: { ...openReview.executionSnapshot, checkins: [ownFeedback] } };
function completedReview(action) {
  const { assessmentStatus: _, ...snapshot } = readyReview;
  return { ...snapshot, version: 2, caseVersion: locator.version + 2, completedAt: date, nextAction: action,
    completionBasis: basis, uncertainty: ['变化原因仍不确定'] };
}

it('marks only the disclosed feedback used in a completed review while retaining other observations', async () => {
  const completed = completedReview('ADJUST_PLAN');
  const otherFeedback = { ...ownFeedback, id: uid(2), observedChanges: ['另一条开始时的观察'] };
  const unavailableSource = { type: 'CHECKIN', id: uid(3) };
  const { transport, calls } = replay({ items: [{
    ...completed, caseVersion: locator.version + 1,
    completionBasis: { ...basis, sourceRefs: [...basis.sourceRefs, unavailableSource] },
    executionSnapshot: { ...completed.executionSnapshot, checkins: [otherFeedback, ownFeedback] },
  }] });
  const { view } = await readPlanReview(transport, context, locator, receipt, signal());
  expect(view).toMatchObject({ kind: 'history', items: [{ feedbackCount: 2, feedback: [
    { observedChanges: otherFeedback.observedChanges, usedInCompletion: false },
    { observedChanges: ownFeedback.observedChanges, usedInCompletion: true },
  ] }] });
  expect(JSON.stringify(view)).not.toContain(unavailableSource.id);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it.each(['CONTINUE', 'ADJUST_PLAN', 'REASSESS'])('submits exact %s, reads back its persisted action and retains both observations', async action => {
  const completed = completedReview(action);
  const { transport, calls } = replay({ items: [readyReview], write: store => { store(completed); return [200, completed]; } });
  const prior = await readPlanReview(transport, context, locator, receipt, signal());
  expect(prior.view.items[0]).toMatchObject({ canComplete: true,
    feedback: [{ selectable: true, observedChanges: ownFeedback.observedChanges, newConcerns: ownFeedback.newConcerns }] });
  const nextReview = { dueAt: '2037-03-03T23:00:00.000Z', timezone: 'Asia/Shanghai' };
  const input = { action, rationale: basis.rationale, feedbackIds: [ownFeedback.id], ...(action === 'CONTINUE' ? { nextReview } : {}) };
  const result = await completePlanReview(transport, context, locator, receipt, prior, input, key, signal(), () => true);
  expect(result).toMatchObject({ notice: '已完成这次回顾。', view: { canOpen: action === 'CONTINUE', items: [
    { canComplete: false, completion: { action, rationale: basis.rationale, uncertainty: completed.uncertainty } },
  ] } });
  const posts = calls.filter(call => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ header: { 'If-Match': '"case-v' + (locator.version + 1) + '"', 'Idempotency-Key': key } });
  expect(posts[0].body).toEqual({ operation: 'COMPLETE', review: { id: readyReview.id, version: 1 },
    planVersionId: receipt.id, ...basis, requestedNextAction: action, ...(action === 'CONTINUE' ? { nextReview } : {}) });
  expect(calls.at(-1)).toMatchObject({ method: 'GET', view: 'FULL_HISTORY' });
});

it('fails closed for a read-only session, wrong source or changed open review', async () => {
  const { transport, calls } = replay({ items: [readyReview] });
  const prior = await readPlanReview(transport, context, locator, receipt, signal());
  const input = { action: 'ADJUST_PLAN', rationale: basis.rationale, feedbackIds: [ownFeedback.id] };
  const submit = (actor, displayed, choice) => completePlanReview(transport, actor, locator, receipt, displayed, choice, key, signal(), () => true);
  const restricted = { ...context, readOnly: true };
  expect((await readPlanReview(transport, restricted, locator, receipt, signal())).openReview).toBeUndefined();
  await submit(restricted, prior, input);
  await submit(context, prior, { ...input, feedbackIds: [uid(3)] });
  await submit(context, { ...prior, openReview: { ...prior.openReview, id: uid(1) } }, input);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('recovers the completed revision after a lost response without repeating the write', async () => {
  const complete = completedReview('ADJUST_PLAN');
  const { transport, calls } = replay({ items: [readyReview], write: store => {
    store(complete); return [500, { code: 'INTERNAL_ERROR', message: 'synthetic' }];
  } });
  const prior = await readPlanReview(transport, context, locator, receipt, signal());
  const result = await completePlanReview(transport, context, locator, receipt, prior,
    { action: 'ADJUST_PLAN', rationale: basis.rationale, feedbackIds: [ownFeedback.id] }, key, signal(), () => true);
  expect(result).toMatchObject({ notice: '已读到这次回顾的完成记录，请核对其中的下一步。',
    view: { items: [{ completion: { action: 'ADJUST_PLAN' } }] } });
  const reread = await readPlanReview(transport, context, locator, receipt, signal());
  expect(reread.openReview).toBeUndefined();
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});

const successorLocator = { caseId, version: locator.version + 2 };
const adjustment = { predecessor: receipt, reviewId: openReview.id };
const adjustOption = { ...release, interventionCode: 'PARENT_SELF_REGULATION', rationale: '本案当前正式目录返回的理由' };
const bound = { state: 'AVAILABLE', formulationId: goal.formulation.id, formulationVersion: goal.formulation.version };
const { goal: _goal, formulation: _formulation, reviewState: _reviewState, ...target } = goal;
const currentGoal = {
  caseId, caseVersion: successorLocator.version, currentFormulation: { ...bound, status: 'CONFIRMED', reviewState: 'CURRENT' },
  goal: { state: 'PRESENT', goalId: goal.goal.id, goalVersion: goal.goal.version, lifecycleStatus: 'ACTIVE',
    confirmationState: 'CONFIRMED', reviewState: 'CURRENT', boundFormulation: bound,
    content: { state: 'AVAILABLE', value: { ...target, parentActions: ['合成家长行动'],
      baselineRefs: { state: 'MASKED' }, dependencyRefs: { state: 'MASKED' }, participantResponsibilities: { state: 'MASKED' } } },
    confirmation: { state: 'UNAVAILABLE' } },
  save: { decision: 'UNKNOWN' }, confirm: { decision: 'UNKNOWN' },
};
const casePath = '/api/v1/cases/' + caseId;
const proposalPath = casePath + '/plans/propose';
const nextDraft = { ...plan, id: uid(9), version: receipt.version + 1, caseVersion: successorLocator.version,
  status: 'DRAFT', confirmation: null, predecessorPlanVersionId: receipt.id, contentHash: 'c'.repeat(64),
  reviewState: 'NEEDS_REVIEW', intervention: { ...plan.intervention, caseVersion: successorLocator.version, reviewState: 'NEEDS_REVIEW' } };
const catalog = { caseId, caseVersion: successorLocator.version, goal: goal.goal, reasonCode: null,
  availability: 'AVAILABLE', options: [adjustOption] };
const intent = { caseVersion: successorLocator.version, goal: goal.goal, option: adjustOption, adjustment,
  execution: { triggerOrCadence: '晚饭后', burden: '一分钟', barrierPlan: '暂停后另约时间' },
  reviewAt: '2037-03-03T19:30:00Z', selectKey: key + '-select', proposeKey: key + '-propose' };
function adjustReplay({ routes, ...overrides } = {}) {
  return replay({ items: [readyReview, completedReview('ADJUST_PLAN')], phase: 'PLANNING',
    version: successorLocator.version, plan: { status: 'PAUSED', reviewState: 'NEEDS_REVIEW' },
    routes: { ['GET ' + casePath + '/goals/current']: [200, currentGoal, { 'Cache-Control': 'no-store' }],
      ['GET ' + casePath + '/interventions']: [200, catalog], ['POST ' + proposalPath]: [201, nextDraft],
      ...routes }, ...overrides,
  });
}

it('uses the paused review lineage, exact confirmed goal and current release to create one successor proposal without reselection', async () => {
  const { transport, calls } = adjustReplay();
  const current = await readPlanReview(transport, context, successorLocator, receipt, signal());
  expect(current.view.items[0].canPrepareSuccessor).toBe(true);
  expect(await readPlanning(transport, context, successorLocator, signal(), adjustment)).toMatchObject({ catalog: {kind: 'available'} });
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  const result = await writeDraft(transport, context, successorLocator, { ...intent }, signal());
  expect(result).toMatchObject({ kind: 'created', receipt: { id: nextDraft.id, version: nextDraft.version } });
  expect(calls.filter(call => call.method === 'POST')).toMatchObject([{ path: proposalPath,
    header: { 'If-Match': '"case-v' + successorLocator.version + '"' },
    body: { predecessorPlanVersionId: receipt.id, interventionInstanceId: plan.intervention.interventionInstanceId,
      goal: intent.goal, caregiverExecution: intent.execution, reviewAt: intent.reviewAt } }]);
});

it('blocks successor writes on a changed goal, stale lineage, withdrawn catalog release or read-only scope', async () => {
  for (const [overrides, actor] of [
    [{ routes: { ['GET ' + casePath + '/goals/current']: [200, { ...currentGoal, goal: { ...currentGoal.goal, goalVersion: 3 } }, { 'Cache-Control': 'no-store' }] } }, context],
    [{ version: successorLocator.version + 1 }, context],
    [{ routes: { ['GET ' + casePath + '/interventions']: [200, { ...catalog,
      options: [{ ...adjustOption, definitionVersion: 3 }] }] } }, context],
    [{}, { ...context, readOnly: true }],
  ]) {
    const { transport, calls } = adjustReplay(overrides);
    expect(await writeDraft(transport, actor, successorLocator, { ...intent }, signal())).toEqual({ kind: 'unavailable' });
    expect(calls.every(call => call.method === 'GET')).toBe(true);
  }
});

it('opens the paused predecessor’s full review history without replacing the current draft or writing', async () => {
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  await import('../../apps/miniprogram/pages/action-feedback/plan-review-panel');
  const review = { ...definition.methods, data: { ...definition.data }, triggerEvent: vi.fn(),
    setData(update) { this.data = { ...this.data, ...update }; } };
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const panel = { ...definition.methods, data: { ...definition.data },
    selectComponent: id => id === '#plan-review' ? review : undefined,
    setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } };
  const slotModule = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const slot = slotModule.bindCaregiverPlanReceipt(context, successorLocator);
  const successorReceipt = { id: nextDraft.id, version: nextDraft.version, contentHash: nextDraft.contentHash };
  slot.save(successorReceipt);
  const draftPath = '/api/v1/plans/' + nextDraft.id;
  const draftLocatorPath = casePath + '/plans/current-draft';
  const noStore = { 'Cache-Control': 'no-store' };
  const { transport, calls } = adjustReplay({ routes: {
    ['GET ' + draftPath]: [200, nextDraft],
    ['GET ' + draftLocatorPath]: [200, { state: 'AVAILABLE', caseId, ...successorReceipt },
      { ...noStore, ETag: '"case-v' + successorLocator.version + '"' }],
    ['GET ' + draftPath + '?view=CURRENT_DRAFT']: [200, nextDraft, noStore],
  } });
  const expectCurrentDraftReads = start => {
    const reads = calls.slice(start).filter(call => call.path === draftPath || call.path === draftLocatorPath);
    expect(reads).toMatchObject([draftPath, draftLocatorPath, draftPath + '?view=CURRENT_DRAFT'].map(path => ({
      url: 'https://fixture.invalid' + path, method: 'GET', body: undefined,
      header: { Authorization: 'Bearer ' + context.bearerToken },
    })));
  };

  panel.configure(transport, context, successorLocator);
  await vi.waitFor(() => expect(panel.data.canReadPredecessor).toBe(true));
  expectCurrentDraftReads(0);
  await panel.readPredecessor();
  expect(panel.data.view).toMatchObject({ kind: 'known-plan', status: 'PAUSED', version: receipt.version });
  expect(review.data).toMatchObject({ historical: true, view: { kind: 'ready' } });
  await review.loadReview();
  expect(review.data.view).toMatchObject({ kind: 'history', canOpen: false, items: [{
    completion: { action: 'ADJUST_PLAN', rationale: basis.rationale },
    feedback: [{ usedInCompletion: true }], canComplete: false, canPrepareSuccessor: false,
  }] });
  expect(calls.at(-1)).toMatchObject({ method: 'GET', planVersionId: receipt.id, view: 'FULL_HISTORY' });
  review.reviewOpen();
  review.beginCompletion();
  await review.submitOpen();
  await review.submitCompletion();
  expect(calls.every(call => call.method === 'GET')).toBe(true);

  review.returnToPlan();
  expect(review.triggerEvent).not.toHaveBeenCalled();
  const returnStart = calls.length;
  await panel.loadPlan();
  expect(panel.data).toMatchObject({ historical: false, view: { kind: 'draft', version: nextDraft.version } });
  expect(slot.receipt).toEqual(successorReceipt);
  expect(review.data.view.kind).toBe('hidden');
  expectCurrentDraftReads(returnStart);
  expect(calls.every(call => call.method === 'GET')).toBe(true);
  panel.clear();
});

it('pauses the exact review, rediscovers it without a receipt, and resumes the same plan for the chosen time', async () => {
  const { transport, calls } = replay({ items: [openReview], voluntary: true });
  const original = await readVoluntaryReview(transport, context, locator, signal(), receipt);
  expect(original).toMatchObject({ kind: 'available', projection: { target: {
    operation: 'PAUSE_PLAN', review: { id: openReview.id, version: 1 },
  } } });
  const paused = await submitVoluntaryDecision(transport, context, locator, original, original.projection.target,
    undefined, key, signal(), () => true);
  expect(paused).toMatchObject({ notice: '已暂停这版计划。', snapshot: { projection: { planStatus: 'PAUSED' } } });
  const { bearerToken: _old, ...subject } = context;
  const freshSession = { ...subject, bearerToken: 'reentered-synthetic' };
  const rediscovered = await readVoluntaryReview(transport, freshSession, locator, signal());
  expect(calls.findLast(call => call.view === 'VOLUNTARY_PAUSE').planVersionId).toBeNull();
  expect(rediscovered).toMatchObject({ kind: 'available', projection: { target: {
    operation: 'RESUME_PLAN', review: { id: openReview.id, version: 2 },
  } } });
  const blocked = await readVoluntaryReview(transport, { ...freshSession, readOnly: true }, locator, signal());
  expect(blocked).toMatchObject({ kind: 'available', projection: { target: null } });
  const nextReview = { dueAt: '2099-01-02T17:00:00.000Z', timezone: 'Asia/Shanghai' };
  const resumed = await submitVoluntaryDecision(transport, freshSession, locator, rediscovered, rediscovered.projection.target,
    nextReview, 'e'.repeat(32), signal(), () => true);
  expect(resumed).toMatchObject({ notice: '已恢复同一版计划，并记录新的回顾时间。', snapshot: {
    phase: 'EXECUTION', projection: { plan: receipt, planStatus: 'ACTIVE', history: [
      { pause: { plan: receipt }, resume: { plan: receipt, nextReview: { timezone: 'Asia/Shanghai' } } },
    ] },
  } });
  expect(calls.filter(call => call.method === 'POST').map(({ body, header }) => [body, header['If-Match']])).toEqual([
    [{ operation: 'PAUSE_PLAN', planVersionId: receipt.id, review: { id: openReview.id, version: 1 } }, '"case-v' + original.caseVersion + '"'],
    [{ operation: 'RESUME_PLAN', planVersionId: receipt.id, review: { id: openReview.id, version: 2 }, nextReview }, '"case-v' + rediscovered.caseVersion + '"'],
  ]);
  const reviewed = await readPlanReview(transport, freshSession, locator, receipt, signal());
  expect(reviewed.view).toMatchObject({ kind: 'history', canOpen: true, items: [{ voluntaryPauseRecorded: true }] });
});

it('returns from scheduled review through pause and confirmed resume to the same tasks and feedback', async () => {
  const target = { planVersionId: receipt.id, caseEtag, dueAt: '2099-01-02T09:00:00.000000Z', timezone: 'Asia/Shanghai' };
  const followupsPath = '/api/v1/cases/' + caseId + '/followups';
  const task = { ...tasks[0], id: uid(8), state: 'PENDING', reviewState: 'CURRENT' };
  delete task.requiredCollaboratorPersonIds;
  const feedback = { id: uid(9), clientSubmissionId: uid(5), caseId, planVersionId: receipt.id,
    taskId: task.id, submittedByPersonId: person, submittedAt: date, executionState: 'PARTIAL',
    barriers: ['合成反馈'], observedChanges: [], newConcerns: [], sourceRefs: [] };
  const routes = {
    ['GET ' + followupsPath]: [200, { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'SCHEDULED',
      planVersionId: receipt.id, dueAt: target.dueAt, timezone: target.timezone,
      trackingMode: 'USER_INITIATED_RETURN' }, { ETag: caseEtag }],
    ['GET /api/v1/cases/' + caseId + '/tasks']: [200, { planVersionId: receipt.id, items: [task], checkins: [feedback] }],
  };
  const { transport, calls } = replay({ routes, voluntary: true });
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const mount = () => ({ ...definition.methods, data: { ...definition.data },
    setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); } });
  let handoff;
  await import('../../apps/miniprogram/pages/action-feedback/plan-voluntary');
  const voluntary = { ...mount(), triggerEvent: (_name, detail) => review.voluntaryChanged({ detail }) };
  await import('../../apps/miniprogram/pages/action-feedback/plan-review-panel');
  const review = { ...mount(), selectComponent: () => voluntary,
    triggerEvent: (_name, detail) => { handoff = parent.applyVoluntaryStatus({ detail }); } };
  await import('../../apps/miniprogram/pages/action-feedback/execution');
  const execution = mount();
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const parent = { ...mount(), selectComponent: id => ({ '#plan-review': review, '#plan-execution': execution })[id] };
  parent.configure(transport, context, locator, undefined, target);
  await vi.waitFor(() => expect(review.data.view).toMatchObject({ kind: 'empty', canOpen: true }));
  review.reviewOpen();
  await review.submitOpen();
  expect(review.data.notice).toBe('已开始回顾，可查看这次的回顾记录。');

  await voluntary.loadVoluntary();
  voluntary.beginVoluntary();
  await voluntary.confirmVoluntary();
  await handoff;
  expect(parent.data.view).toMatchObject({ kind: 'known-plan', status: 'PAUSED' });
  expect(execution.data.view.kind).toBe('hidden');

  voluntary.beginVoluntary();
  voluntary.enterVoluntaryDate({ detail: { value: '2099-01-03' } });
  voluntary.enterVoluntaryTime({ detail: { value: '17:00' } });
  routes['GET ' + followupsPath] = [200, { ...routes['GET ' + followupsPath][1],
    dueAt: '2099-01-03T09:00:00.000000Z' }, { ETag: '"case-v' + (locator.version + 3) + '"' }];
  const readsBeforeResume = calls.filter(call => call.path === followupsPath).length;
  await voluntary.confirmVoluntary();
  await handoff;
  expect(parent.data.view).toMatchObject({ kind: 'known-plan', status: 'ACTIVE', version: receipt.version });
  await execution.openTasks();
  expect(execution.data.view).toMatchObject({ kind: 'tasks', items: [{
    id: task.id, action: task.action, records: [{ id: feedback.id, barriers: feedback.barriers }],
  }] });
  await review.submitOpen();
  expect(calls.filter(call => call.path === followupsPath)).toHaveLength(readsBeforeResume);
  expect(calls.filter(call => call.method === 'POST').map(call => call.body.operation)).toEqual(['OPEN', 'PAUSE_PLAN', 'RESUME_PLAN']);
  parent.clear();
});

it.each([401, 409])('does not report success or repeat a voluntary write after a %s', async rejection => {
  const { transport, calls } = replay({ items: [openReview], voluntary: true, rejection });
  const original = await readVoluntaryReview(transport, context, locator, signal(), receipt);
  const result = await submitVoluntaryDecision(transport, context, locator, original, original.projection.target,
    undefined, key, signal(), () => true);
  expect(result.notice).toBe(rejection === 401 ? '当前无法提交这版计划的操作。' : '计划或回顾状态已变化，请核对后再决定。');
  expect(result.snapshot.kind).toBe(rejection === 401 ? 'unavailable' : 'available');
  expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
});


it('recovers the original resume receipt and restores execution after relogin without a cached receipt', async () => {
  const { transport, calls } = replay({ items: [openReview], voluntary: true, loseResumeReceipt: true });
  const original = await readVoluntaryReview(transport, context, locator, signal(), receipt);
  await submitVoluntaryDecision(transport, context, locator, original, original.projection.target,
    undefined, key, signal(), () => true);

  const { bearerToken: _old, ...subject } = context;
  const freshSession = { ...subject, bearerToken: 'reentered-synthetic' };
  let definition;
  const keySource = vi.fn(({ success }) => success({ randomValues: new Uint8Array(16).buffer }));
  vi.stubGlobal('wx', { getRandomValues: keySource });
  vi.stubGlobal('Component', options => { definition = options; });
  await import('../../apps/miniprogram/pages/action-feedback/plan-voluntary');
  const mount = () => ({ ...definition.methods, data: { ...definition.data },
    setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); } });
  let handoff;
  const child = { ...mount(), triggerEvent: vi.fn((_name, detail) => { handoff = parent.applyVoluntaryStatus({ detail }); }) };
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const execution = { configure: vi.fn(), clear: vi.fn() };
  const parent = { ...mount(), selectComponent: id => id === '#case-voluntary-review' ? child
    : id === '#plan-execution' ? execution : undefined };
  parent.configure(transport, freshSession, locator);
  const slots = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const slot = slots.bindCaregiverPlanReceipt(freshSession, locator);
  expect(slot.receipt).toBeUndefined();
  await child.loadVoluntary();
  expect(child.data.view).toMatchObject({ kind: 'available', action: 'RESUME_PLAN' });
  child.beginVoluntary();
  child.enterVoluntaryDate({ detail: { value: '2099-01-02' } });
  child.enterVoluntaryTime({ detail: { value: '17:00' } });
  await child.confirmVoluntary();

  expect(child.data.view.kind).toBe('resume-retry');
  expect(child.triggerEvent).not.toHaveBeenCalled();
  expect(execution.configure).not.toHaveBeenCalled();
  await child.retryVoluntary();
  await handoff;

  expect(keySource).toHaveBeenCalledTimes(1);
  const writes = calls.filter(call => call.method === 'POST' && call.body?.operation === 'RESUME_PLAN');
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
  expect(slot.receipt).toEqual(receipt);
  expect(child.triggerEvent).toHaveBeenCalledWith('voluntarychange', expect.objectContaining({
    plan: receipt, status: 'ACTIVE', confirmedResume: true,
  }));
  expect(execution.configure).toHaveBeenCalledWith(transport, freshSession,
    { caseId, version: original.caseVersion + 2 }, expect.objectContaining({ receipt }));
  parent.clear();
});

it.each(['confirmed', 'open review', 'empty', 'another person', 'superseded'])(
  'reopens the active plan after relogin only with confirmed personal history or a current review target (%s)', async history => {
    const routes = {};
    const { transport, calls } = replay({ items: [openReview], voluntary: true, routes });
    const original = await readVoluntaryReview(transport, context, locator, signal(), receipt);
    let beforeRelogin = original;
    if (history !== 'open review') {
      const paused = await submitVoluntaryDecision(transport, context, locator, original, original.projection.target,
        undefined, key, signal(), () => true);
      const resumed = await submitVoluntaryDecision(transport, context, locator, paused.snapshot, paused.snapshot.projection.target,
        { dueAt: '2099-01-02T09:00:00.000Z', timezone: 'Asia/Shanghai' }, 'r'.repeat(32), signal(), () => true);
      expect(resumed.confirmedResume).toBe(true);
      beforeRelogin = resumed.snapshot;
    }

    const canReopen = history === 'confirmed' || history === 'open review';
    if (!canReopen) {
      const projection = structuredClone(beforeRelogin.projection);
      if (history === 'empty') projection.history = [];
      if (history === 'another person') projection.history[0].resume.actorPersonId = uid(9);
      if (history === 'superseded') projection.planStatus = 'SUPERSEDED';
      routes['GET /api/v1/cases/' + caseId + '/reviews'] = [200, projection];
    }
    calls.length = 0;
    const newSession = { ...context, bearerToken: 'reentered-synthetic' };
    const current = { caseId, version: beforeRelogin.caseVersion };
    const slot = bindCaregiverPlanReceipt(newSession, current);
    expect(slot.receipt).toBeUndefined();
    let definition;
    vi.stubGlobal('Component', options => { definition = options; });
    await import('../../apps/miniprogram/pages/action-feedback/plan');
    const execution = { configure: vi.fn(), clear: vi.fn() };
    const review = { configure: vi.fn(), clear: vi.fn() };
    const panel = { ...definition.methods, data: { ...definition.data },
      setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); },
      selectComponent(id) { return id === '#plan-execution' ? execution : id === '#plan-review' ? review : undefined; } };
    panel.configure(transport, newSession, current);
    expect(calls).toHaveLength(0);
    await panel.loadPlan();

    expect(panel.data.voluntaryNotice).toBe('');
    expect(calls).toContainEqual(expect.objectContaining({ method: 'GET', view: 'VOLUNTARY_PAUSE', planVersionId: null }));
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    if (canReopen) {
      expect(panel.data.view).toMatchObject({ status: 'ACTIVE', version: receipt.version });
      expect(execution.configure).toHaveBeenCalledWith(transport, newSession, current, expect.objectContaining({ receipt }));
      expect(review.configure).toHaveBeenCalledWith(transport, newSession, current, expect.objectContaining({ receipt }));
    } else {
      expect(slot.receipt).toBeUndefined();
      expect(execution.configure).not.toHaveBeenCalled();
      expect(review.configure).not.toHaveBeenCalled();
    }
    panel.clear();
  },
);

const waitView = 'WAIT_FOR_OWN_OBSERVATION';
const waitPlan = { planVersionId: receipt.id, review: { id: openReview.id, version: 1 } };
const waitPair = { taskId: uid(1), checkinId: uid(2), observationMethod: tasks[0].observationMethod };
const waitBasis = { ...openReview, executionSnapshot: {
  ...openReview.executionSnapshot,
  items: [{ ...tasks[0], id: waitPair.taskId, state: 'PARTIAL', reviewState: 'CURRENT' }],
  checkins: [{ id: waitPair.checkinId, taskId: waitPair.taskId, planVersionId: receipt.id, caseId, submittedByPersonId: person,
    submittedAt: date, executionState: 'PARTIAL', observedChanges: ['合成变化'], barriers: [], newConcerns: [] }],
} };

it.each(['valid', 'missing etag', 'stale etag', 'duplicate etag', 'unavailable'])(
  'reads the exact Case-only waiting view and original checkin choice (%s)', async variant => {
    const etag = '"case-v' + locator.version + '"';
    const data = variant === 'unavailable' ? { view: waitView, state: 'UNAVAILABLE' } : {
      view: waitView, state: 'AVAILABLE', review_scope: 'CASE_OVERALL', history: [],
      target: { operation: 'WAIT', ...waitPlan, items: [waitPair] },
    };
    const headers = variant === 'missing etag' ? {} : variant === 'stale etag' ? { ETag: '"case-v1"' }
      : variant === 'duplicate etag' ? { ETag: etag, etag } : { ETag: etag };
    const { transport, calls } = replay({ phase: 'REVIEW', routes: { ['GET /api/v1/cases/' + caseId + '/reviews']: [200, data, headers] } });
    const snapshot = await readReviewWait(transport, context, locator, signal());
    expect(calls[0]).toMatchObject({ method: 'GET', view: waitView, planVersionId: null });
    expect(calls.every(call => call.method === 'GET')).toBe(true);
    expect(snapshot.kind).toBe(variant === 'valid' ? 'available' : variant === 'unavailable' ? 'unavailable' : 'failed');
    if (snapshot.kind !== 'available') return;
    const action = projectReviewWait(snapshot, waitBasis).action;
    expect(action).toMatchObject({ operation: 'WAIT', choices: [{ observationMethod: waitPair.observationMethod }] });
    expect(action.choices[0]).not.toHaveProperty('taskId');
    expect(reviewWaitCommand(snapshot.projection.target, { operation: 'WAIT', choiceKey: action.choices[0].key, reason: ' 需要补报 ' }, waitBasis))
      .toEqual({ operation: 'WAIT', ...waitPlan, taskId: waitPair.taskId, checkinId: waitPair.checkinId, reason: '需要补报' });
    expect(projectReviewWait(snapshot, { ...waitBasis, id: uid(9) }).action).toBeUndefined();
  },
);

it.each(['valid', 'not reported', 'wrong person', 'wrong case', 'wrong wait', 'wrong plan', 'wrong review',
  'before wait', 'after current version'])('validates disclosed resume identity when a historic observation is unavailable (%s)', async variant => {
  const waitId = uid(2);
  const version = locator.version + 4;
  const priorReview = { id: uid(7), version: 1 };
  const wait = { ...waitPlan, review: priorReview, ...waitPair, operation: 'WAIT', caseId, waitId, caseVersion: version - 2,
    actorPersonId: person, recordedAt: date, reason: '需要再观察', nextAction: 'WAIT',
    expectedInformation: 'CAREGIVER_OBSERVATION_REPORT', reentryCondition: 'CAREGIVER_REPORT_AND_CONFIRM_RESUME' };
  const resume = { ...waitPlan, review: priorReview, operation: 'RESUME_AFTER_INFORMATION', caseId, waitId, caseVersion: version,
    actorPersonId: person, recordedAt: date, reportId: uid(3),
    ...({
      'wrong person': { actorPersonId: uid(9) }, 'wrong case': { caseId: uid(9) }, 'wrong wait': { waitId: uid(9) },
      'wrong plan': { planVersionId: uid(9) }, 'wrong review': { review: { id: uid(9), version: 1 } },
      'before wait': { caseVersion: wait.caseVersion }, 'after current version': { caseVersion: version + 1 },
    }[variant] ?? {}),
  };
  const report = { state: variant === 'not reported' ? 'NOT_REPORTED' : 'UNAVAILABLE' };
  const target = { operation: 'WAIT', ...waitPlan, items: [waitPair] };
  const { transport, calls } = replay({ phase: 'REVIEW', version, routes: {
    ['GET /api/v1/cases/' + caseId + '/reviews']: [200, {
      view: waitView, state: 'AVAILABLE', review_scope: 'CASE_OVERALL', history: [{ wait, report, resume }], target,
    }, { ETag: '"case-v' + version + '"' }],
  } });
  const snapshot = await readReviewWait(transport, context, locator, signal());
  if (variant === 'valid') {
    expect(snapshot).toMatchObject({ kind: 'available', projection: { target, history: [{ report, resume }] } });
    expect(projectReviewWait(snapshot, waitBasis)).toMatchObject({
      history: [{ reportState: 'UNAVAILABLE', resumed: true }], action: { operation: 'WAIT' },
    });
    expect(projectReviewWait(snapshot, waitBasis).history[0]).not.toHaveProperty('statement');
    expect(resumedObservationSources(snapshot, { ...waitBasis, id: priorReview.id })).toEqual([]);
  } else {
    expect(snapshot).toEqual({ kind: 'failed' });
  }
  expect(calls.every(call => call.method === 'GET')).toBe(true);
});

it('uses only the same resumed review’s disclosed assertion as optional completion evidence', () => {
  const waitId = uid(2);
  const reportId = uid(3);
  const sourceRef = { type: 'ASSERTION', id: uid(4) };
  const wait = { ...waitPlan, caseId, actorPersonId: person, waitId, caseVersion: 3 };
  const report = { state: 'REPORTED', receipt: { actorPersonId: person, caseId, waitId, reportId, caseVersion: 4,
    result: { state: 'OBSERVED_CHANGE', statement: '合成观察', sourceRef } } };
  const resume = { ...waitPlan, caseId, actorPersonId: person, waitId, reportId, caseVersion: 5 };
  const projection = { view: waitView, state: 'AVAILABLE', history: [{ wait, report, resume }], target: null };
  const snapshot = { kind: 'available', caseVersion: 5, caseEtag: '"case-v5"', projection };
  expect(resumedObservationSources(snapshot, waitBasis)).toEqual([{ id: sourceRef.id, statement: '合成观察' }]);
  expect(resumedObservationSources(snapshot, { ...waitBasis, id: uid(9) })).toEqual([]);
  expect(resumedObservationSources({ ...snapshot, projection: { ...projection, history: [{ wait, report: { state: 'UNAVAILABLE' }, resume: null }] } }, waitBasis)).toEqual([]);
  const previous = { ...snapshot, caseVersion: 4, caseEtag: '"case-v4"', projection: { ...projection,
    target: { operation: 'RESUME_AFTER_INFORMATION', ...waitPlan, waitId, reportId }, history: [{ wait, report, resume: null }] } };
  expect(recordedWaitResult(snapshot, previous, { operation: 'RESUME_AFTER_INFORMATION', waitId, reportId })).toEqual({ wait, report, resume });
  expect(recordedWaitResult(snapshot, previous, { operation: 'RESUME_AFTER_INFORMATION', waitId, reportId: uid(9) })).toBeUndefined();
});

it('keeps the scheduled review on the same page through wait, report and explicit resume', async () => {
  const target = { planVersionId: receipt.id, caseEtag, dueAt: '2099-01-02T09:00:00.000000Z', timezone: 'Asia/Shanghai' };
  const followupsPath = '/api/v1/cases/' + caseId + '/followups';
  const checkin = {
    ...waitBasis.executionSnapshot.checkins[0], clientSubmissionId: uid(4), sourceRefs: [],
  };
  const { requiredCollaboratorPersonIds: _collaborators, ...task } = waitBasis.executionSnapshot.items[0];
  const reviewOpened = {
    ...openReview, checkinRefs: [{ type: 'CHECKIN', id: checkin.id }],
    executionSnapshot: { ...openReview.executionSnapshot, items: [task], checkins: [checkin] },
  };
  let wait, report, resumed;
  const reportId = uid(8);
  const waitId = uid(9);
  const routes = {
    ['GET ' + followupsPath]: [200, { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'SCHEDULED',
      planVersionId: receipt.id, dueAt: target.dueAt, timezone: target.timezone,
      trackingMode: 'USER_INITIATED_RETURN' }, { ETag: caseEtag }],
    ['GET /api/v1/cases/' + caseId + '/tasks']: [200, {
      planVersionId: receipt.id, items: [task], checkins: [checkin],
    }],
  };
  const { transport, calls } = replay({
    routes,
    write(store) { store(reviewOpened); return [200, reviewOpened]; },
    reviewWait(call, version, transition) {
      if (call.method === 'GET' && call.view === waitView) {
        const target = resumed ? null : report ? { operation: 'RESUME_AFTER_INFORMATION', ...waitPlan, waitId, reportId }
          : wait ? { operation: 'REPORT_WAIT_OBSERVATION', ...waitPlan, waitId, taskId: task.id, observationMethod: task.observationMethod }
            : { operation: 'WAIT', ...waitPlan, items: [waitPair] };
        const history = wait ? [{ wait, report: report ? { state: 'REPORTED', receipt: report } : { state: 'NOT_REPORTED' },
          resume: resumed ?? null }] : [];
        return [200, { view: waitView, state: 'AVAILABLE', review_scope: 'CASE_OVERALL', target, history },
          { ETag: '"case-v' + version + '"' }];
      }
      if (call.method !== 'POST' || !['WAIT', 'REPORT_WAIT_OBSERVATION', 'RESUME_AFTER_INFORMATION'].includes(call.body?.operation)) return;
      expect(call.header['If-Match']).toBe('"case-v' + version + '"');
      const fact = { caseId, caseVersion: version + 1, actorPersonId: person, waitId, recordedAt: date };
      if (call.body.operation === 'WAIT') {
        transition('WAITING');
        wait = { ...fact, ...waitPlan, ...waitPair, operation: 'WAIT', reason: call.body.reason,
          nextAction: 'WAIT', expectedInformation: 'CAREGIVER_OBSERVATION_REPORT', reentryCondition: 'CAREGIVER_REPORT_AND_CONFIRM_RESUME' };
        return [200, wait];
      }
      if (call.body.operation === 'REPORT_WAIT_OBSERVATION') {
        transition('WAITING');
        report = { ...fact, operation: 'REPORT_WAIT_OBSERVATION', reportId, result: { state: 'NO_CHANGE' } };
        return [200, report];
      }
      transition('OPEN');
      resumed = { ...fact, ...waitPlan, operation: 'RESUME_AFTER_INFORMATION', reportId };
      return [200, resumed];
    },
  });
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  const mount = () => ({ ...definition.methods, data: { ...definition.data },
    setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); } });
  let handoff;
  const waitForm = { show: vi.fn(), clear: vi.fn() };
  await import('../../apps/miniprogram/pages/action-feedback/plan-review-panel');
  const review = { ...mount(), selectComponent: id => id === '#review-wait-form' ? waitForm : undefined,
    triggerEvent: (_name, detail) => { handoff = parent.reopenWaitReview({ detail }); } };
  await import('../../apps/miniprogram/pages/action-feedback/execution');
  const execution = mount();
  await import('../../apps/miniprogram/pages/action-feedback/plan');
  const parent = { ...mount(), selectComponent: id => ({ '#plan-review': review, '#plan-execution': execution })[id] };
  parent.configure(transport, context, locator, undefined, target);
  await vi.waitFor(() => expect(review.data.view).toMatchObject({ kind: 'empty', canOpen: true }));
  review.reviewOpen();
  await review.submitOpen();
  expect(review.data.view).toMatchObject({ kind: 'history', canOpen: false });
  await review.loadWait();
  const [shown] = waitForm.show.mock.lastCall;
  expect(shown.action).toMatchObject({ operation: 'WAIT', choices: [{ observationMethod: task.observationMethod }] });
  await review.submitWaitDecision({ detail: { operation: 'WAIT', choiceKey: shown.action.choices[0].key, reason: '继续观察一次' } });
  expect(waitForm.show.mock.lastCall[0].action).toMatchObject({ operation: 'REPORT_WAIT_OBSERVATION' });
  await review.submitWaitDecision({ detail: { operation: 'REPORT_WAIT_OBSERVATION', answer: { state: 'NO_CHANGE' } } });
  expect(waitForm.show.mock.lastCall[0].action).toMatchObject({ operation: 'RESUME_AFTER_INFORMATION' });
  expect(handoff).toBeUndefined();

  const oldAppointmentReads = calls.filter(call => call.path === followupsPath).length;
  routes['GET ' + followupsPath] = [200, { view: 'CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY', state: 'UNAVAILABLE' }];
  await review.submitWaitDecision({ detail: { operation: 'RESUME_AFTER_INFORMATION' } });
  await handoff;
  await vi.waitFor(() => expect(review.data.view).toMatchObject({ kind: 'history', phase: 'REVIEW', canOpen: false }));
  expect(parent.data).toMatchObject({ voluntaryNotice: '已回到同一次回顾。', view: { status: 'ACTIVE', version: receipt.version } });
  expect(resumed.review).toEqual(waitPlan.review);
  await execution.openTasks();
  expect(execution.data.view).toMatchObject({ kind: 'tasks', items: [{ id: task.id, records: [{ id: checkin.id }] }] });
  await review.submitOpen();
  expect(calls.filter(call => call.path === followupsPath)).toHaveLength(oldAppointmentReads);
  expect(calls.filter(call => call.method === 'POST').map(call => call.body.operation))
    .toEqual(['OPEN', 'WAIT', 'REPORT_WAIT_OBSERVATION', 'RESUME_AFTER_INFORMATION']);
  parent.clear();
});

it.each(['current', 'expired', 'denied', 'other-review', 'other-version', 'expired-after', 'changed', 'wrong-review', 'missing-open', 'duplicate', 'expired-extra', 'revoked'])(
  'reads maintenance without a local plan receipt and closes stale reads (%s)', async mode => {
    clearCaregiverPlanReceipt();
    const version = locator.version + 2;
    const header = { ETag: '"case-v' + version + '"' };
    const completed = { ...completedReview('MAINTENANCE'), completionBasis: null };
    const expired = { id: completed.id, version: 2, completedAt: date, state: 'COMPLETED_BASIS_EXPIRED' };
    const record = { id: uid(2), version: 1, planVersionId: receipt.id, caseVersion: version,
      review: { id: mode === 'wrong-review' ? uid(3) : completed.id, version: 2 }, enteredAt: date,
      stableConditions: ['稳定情况'], retainedPractices: ['保留做法'], checkpoints: [date],
      relapseSignals: ['再次出现'], reentryConditions: ['重新联系'] };
    const items = mode === 'expired' ? [readyReview, expired] : mode === 'missing-open' ? [completed]
      : mode === 'duplicate' ? [readyReview, completed, completed]
        : mode === 'expired-extra' ? [readyReview, { ...expired, caseId }] : [readyReview, completed];
    const detailMissing = ['denied', 'other-review', 'other-version', 'expired-after'].includes(mode);
    let reread = false;
    const { transport, calls } = replay({ version, phase: 'MAINTENANCE', reviewWait(call, _, change) {
      if (reread) {
        if (mode === 'denied') return [404, { code: 'CASE_NOT_FOUND', message: 'unavailable' }];
        const pair = mode === 'other-review' ? [readyReview, completed].map(row => ({ ...row, id: uid(77) }))
          : mode === 'other-version' ? [{ ...readyReview, caseVersion: locator.version }, completed]
          : [readyReview, expired];
        return [200, { planVersionId: receipt.id, items: pair }, header];
      }
      if (call.view === 'FULL_HISTORY') return [200, { planVersionId: receipt.id, items }, header];
      if (detailMissing) {
        reread = true;
        return [404, { code: 'CASE_NOT_FOUND', message: 'unavailable' }];
      }
      if (mode === 'revoked') change('CLOSED');
      return [200, record, mode === 'changed' ? { ETag: caseEtag } : header];
    } });
    const result = await readMaintenance(transport, context, { caseId, version }, signal());
    expect(result.kind).toBe(mode === 'expired-after' ? 'expired' : ['current', 'expired'].includes(mode) ? mode : 'unavailable');
    if (mode === 'current') expect(result.sections.flatMap(section => section.lines)).toEqual(['稳定情况','保留做法',expect.stringMatching(/^2026-12-/),'再次出现','重新联系']);
    else expect(result).not.toHaveProperty('sections');
    expect(calls.map(call => [call.method, call.view, call.planVersionId])).toEqual([
      ['GET', 'FULL_HISTORY', null], ...(['expired', 'missing-open', 'duplicate', 'expired-extra'].includes(mode)
        ? [] : [['GET', 'MAINTENANCE', receipt.id]]),
      ...(detailMissing ? [['GET', 'FULL_HISTORY', null]] : []),
    ]);
  });

it.each(['withdrawn', 'completed', 'cold'])('rechecks the adult home history once after a maintenance 404 (%s)', async mode => {
  clearCaregiverPlanReceipt();
  let registration;
  vi.stubGlobal('Page', page => { registration = page; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = { ...registration, selectComponent() { return undefined; },
    setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } };
  const version = locator.version + 2;
  const headers = { ETag: '"case-v' + version + '"' };
  const completed = { ...completedReview('MAINTENANCE'), completionBasis: null };
  const expired = { id: completed.id, version: 2, completedAt: date, state: 'COMPLETED_BASIS_EXPIRED' };
  const refreshed = { ...completed, completedAt: '2026-12-28T10:15:00.000Z' };
  let received404 = false;
  let stage = mode === 'cold' ? 'unavailable' : 'current';
  const { transport, calls } = replay({ version, phase: 'MAINTENANCE', reviewWait(call) {
    if (stage === 'unavailable' && (call.view === 'MAINTENANCE' || mode === 'withdrawn' && received404)) {
      received404 = true;
      return [404, { code: 'CASE_NOT_FOUND', message: 'unavailable' }];
    }
    if (call.view === 'FULL_HISTORY') return [200, { planVersionId: receipt.id,
      items: [readyReview, stage === 'expired' ? expired : received404 ? refreshed : completed] }, headers];
    return [200, { id: uid(5), version: 1, planVersionId: receipt.id, caseVersion: version,
      review: { id: completed.id, version: 2 }, enteredAt: date, stableConditions: ['稳定情况'],
      retainedPractices: ['保留做法'], checkpoints: [date], relapseSignals: ['再次出现'], reentryConditions: ['重新联系'] }, headers];
  } });
  page.connectJourney(transport, context);
  const expected = ['FULL_HISTORY', 'MAINTENANCE', 'FULL_HISTORY'];
  if (mode !== 'cold') {
    await vi.waitFor(() => expect(page.data.maintenance?.kind).toBe('current'));
    expect(JSON.stringify(page.data)).toContain('保留做法');
    stage = 'unavailable';
    page.refreshEntry();
    expect(JSON.stringify(page.data)).not.toContain('保留做法');
    expected.unshift('FULL_HISTORY', 'MAINTENANCE');
  }
  await vi.waitFor(() => expect(page.data.maintenance?.kind).toBe(mode === 'withdrawn' ? 'unavailable' : 'completed'));
  expect(JSON.stringify(page.data)).not.toContain('保留做法');
  if (mode !== 'withdrawn') expect(page.data.maintenance).toEqual({ kind: 'completed', completedAt: localDateTime(refreshed.completedAt) });
  expect(calls.map(call => call.view)).toEqual(expected);
  stage = 'expired';
  page.refreshEntry();
  await vi.waitFor(() => expect(page.data.maintenance?.kind).toBe('expired'));
  expect(calls.map(call => call.view)).toEqual([...expected, 'FULL_HISTORY']);
  page.onHide();
  expect(page.data.maintenance).toBeNull();
});

it('keeps old completed decisions and pairs expired completion with its open row without reopening it', async () => {
  const expired = { id: readyReview.id, version: 2, completedAt: date, state: 'COMPLETED_BASIS_EXPIRED' };
  const other = { ...completedReview('CONTINUE'), id: uid(5) };
  const { transport } = replay({ items: [other, readyReview, expired], version: locator.version + 3, phase: 'MAINTENANCE' });
  const snapshot = await readPlanReview(transport, context, locator, receipt, signal());
  expect(snapshot.view).toMatchObject({ kind: 'history', canOpen: false, items: [
    { completion: { action: 'CONTINUE' } }, { canComplete: false, completion: { label: '已完成，相关观察已过有效期' } },
  ] });
  expect(snapshot.openReview).toBeUndefined();
});

it.each(['CONTINUE', 'ADJUST_PLAN', 'REASSESS'])('keeps %s visible without legacy writes alongside maintenance or expired history', async action => {
  const older = { ...completedReview(action), id: uid(5), caseVersion: locator.version + 3 };
  const maintenance = { ...completedReview('MAINTENANCE'), completionBasis: null };
  const expired = { id: readyReview.id, version: 2, completedAt: date, state: 'COMPLETED_BASIS_EXPIRED' };
  for (const completion of [maintenance, expired]) {
    for (const phase of ['EXECUTION', 'PLANNING']) {
      const { transport, calls } = replay({ items: [readyReview, completion, older], version: older.caseVersion,
        phase, plan: { status: phase === 'PLANNING' ? 'PAUSED' : 'ACTIVE' } });
      const snapshot = await readPlanReview(transport, context, locator, receipt, signal());
      expect(snapshot.view).toMatchObject({ kind: 'history', canOpen: false, items: [
        { canComplete: false, completion: { label: completion === expired ? '已完成，相关观察已过有效期' : '已完成，进入维持阶段' } },
        { canPrepareSuccessor: false, completion: { action } },
      ] });
      expect(snapshot.openReview).toBeUndefined();
      expect(snapshot.adjustReview).toBeUndefined();
      expect(calls.every(call => call.method === 'GET')).toBe(true);
    }
  }
});

const protectionMode = 'REVIEW_PROTECTION_OBSERVATIONS';
const protectionEvent = (index, field, code, position) => ({ currentTarget: { dataset: { index, field, code, position } }, detail: {} });
const protectionChoice = (id, text, recordedAt) => ({
  sourceRef: { type: 'OBSERVATION', id }, recordedAt, occurredTimeState: 'UNKNOWN', occurredAt: null,
  value: { state: 'KNOWN', type: 'TEXT', valueText: text },
});

async function protectionHome(settings = {}) {
  clearCaregiverPlanReceipt();
  let definition;
  let keyNumber = 0;
  vi.stubGlobal('Page', page => { definition = page; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keyNumber).buffer }) });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = { ...definition, selectComponent() { return undefined; },
    setData(update, done) { this.data = { ...this.data, ...update }; done?.(); } };
  const version = openReview.caseVersion;
  const headers = { ETag: '"case-v' + version + '"' };
  const advanced = { ETag: '"case-v' + (version + 1) + '"' };
  const target = { caseId, caseVersion: version, planVersionId: receipt.id, review: { id: openReview.id, version: 1 }, goal: goal.goal };
  const condition = { conditionIndex: 3, definitionRef: 'c'.repeat(64), condition: '合成保护条件', observationMethod: '本人观察',
    input: { valueType: 'TEXT', valueStates: ['KNOWN', 'DECLINED'], occurredTimeStates: ['KNOWN', 'UNKNOWN'] },
    choices: settings.empty ? [] : [protectionChoice(uid(8), '较早记录', '2026-12-01T08:10:00.123456Z')] };
  const conditions = [condition, ...(settings.extra ?? [])];
  const maintenance = { id: uid(2), version: 1, planVersionId: receipt.id, caseVersion: version + 1,
    review: { id: openReview.id, version: 2 }, enteredAt: date, stableConditions: ['稳定情况'], retainedPractices: ['保留做法'],
    checkpoints: [date], relapseSignals: ['再次出现'], reentryConditions: ['重新联系'] };
  let entered = false;
  const before = replay({ phase: 'REVIEW', version, reviewWait(call) {
    if (call.method === 'GET') {
      if (settings.fail) return settings.fail;
      return [200, { view: protectionMode, state: 'AVAILABLE', ...target, conditions }, headers];
    }
    if (settings.disconnectAfterPost) settings.offline = true;
    if (settings.failAfterPost) settings.fail = settings.failAfterPost;
    if (settings.reject) return settings.reject;
    if (call.body.operation === 'ENTER_MAINTENANCE') {
      entered = true;
      return [200, maintenance, advanced];
    }
    const { operation, conditionIndex, definitionRef, value } = call.body;
    const recordedAt = '2026-12-02T08:10:00.123457Z';
    if (value.state === 'KNOWN') condition.choices.unshift(protectionChoice(uid(9), value.valueText, recordedAt));
    return [200, { operation, ...target, conditionIndex, definitionRef, recordedAt, sourceRef: { type: 'OBSERVATION', id: uid(9) } }, headers];
  } });
  const after = replay({ phase: 'MAINTENANCE', version: version + 1, reviewWait(call) {
    const completed = { ...completedReview('MAINTENANCE'), completionBasis: null, checkinRefs: [], executionSnapshot: openReview.executionSnapshot };
    return [200, call.view === 'FULL_HISTORY' ? { planVersionId: receipt.id, items: [openReview, completed] } : maintenance, advanced];
  } });
  const transport = { request(...args) {
    if (settings.offline && args[0] === '/api/v1/me') return Promise.resolve({ kind: 'network' });
    return (entered ? after : before).transport.request(...args);
  } };
  page.connectJourney(transport, settings.context ?? context);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  return { page, condition, calls: before.calls, after: after.calls, posts: () => before.calls.filter(c => c.method === 'POST') };
}

function protectionInput(page, text) {
  page.editProtectionObservation(protectionEvent(3, 'state', 'KNOWN'));
  page.editProtectionObservation(protectionEvent(3, 'text', text));
  page.editProtectionObservation(protectionEvent(3, 'time', 'UNKNOWN'));
}

it('uses the review home without cached receipts or checkins, saves then chooses an older observation and reopens maintenance', async () => {
  const { page, calls, posts, after } = await protectionHome();
  expect(calls).toEqual([]);
  await page.openProtectionObservations();
  expect(calls.map(c => [c.view, c.planVersionId])).toEqual([[protectionMode, null]]);
  expect(page.data.protection.rows[0].choices[0].label).toContain('2026-12-01T08:10:00.123456Z');
  protectionInput(page, '第二次观察');
  await Promise.all([page.recordProtectionObservation(protectionEvent(3)), page.recordProtectionObservation(protectionEvent(3))]);
  expect(posts()).toHaveLength(1);
  expect(posts()[0].body).toEqual({ operation: 'RECORD_REVIEW_PROTECTION_OBSERVATION', planVersionId: receipt.id,
    review: { id: openReview.id, version: 1 }, goal: goal.goal, conditionIndex: 3, definitionRef: 'c'.repeat(64),
    occurredTimeState: 'UNKNOWN', occurredAt: null, value: { state: 'KNOWN', type: 'TEXT', valueText: '第二次观察' } });
  expect(calls.at(-1).view).toBe(protectionMode);
  expect(page.data.protection.rows[0].choices).toHaveLength(2);
  await page.enterMaintenance();
  expect(posts()).toHaveLength(1);
  page.selectProtectionObservation(protectionEvent(3, null, null, 1));
  expect(page.data.protection.rows[0].chosen).toContain('较早记录');
  await Promise.all([page.enterMaintenance(), page.enterMaintenance()]);
  expect(posts()).toHaveLength(2);
  expect(posts()[1].body).toEqual({ operation: 'ENTER_MAINTENANCE', planVersionId: receipt.id,
    review: { id: openReview.id, version: 1 }, sourceRefs: [{ type: 'OBSERVATION', id: uid(8) }] });
  expect(posts().map(c => c.header['If-Match'])).toEqual(Array(2).fill('"case-v' + openReview.caseVersion + '"'));
  expect(new Set(posts().map(c => c.header['Idempotency-Key'])).size).toBe(2);
  await vi.waitFor(() => expect(page.data.maintenance?.kind).toBe('current'));
  expect(after.map(c => c.view)).toEqual(['FULL_HISTORY', 'MAINTENANCE']);
  expect(page.data.protection).toBeNull();
  expect(JSON.stringify(page.data.maintenance)).toContain('保留做法');
});

it.each(['expired', 'changed', 'forbidden', 'unavailable', 'ambiguous'])('clears an invalid protection choice before entering (%s)', async mode => {
  const settings = {};
  const { page, condition, posts } = await protectionHome(settings);
  await page.openProtectionObservations();
  page.selectProtectionObservation(protectionEvent(3, null, null, 0));
  expect(page.data.protection.ready).toBe(true);
  if (mode === 'expired') condition.choices = [protectionChoice(uid(9), '另一条记录', date)];
  if (mode === 'changed') condition.definitionRef = 'a'.repeat(64);
  if (mode === 'ambiguous') condition.choices.push({ ...condition.choices[0], sourceRef: { type: 'OBSERVATION', id: uid(9) } });
  if (mode === 'forbidden') settings.fail = [404, { code: 'CASE_NOT_FOUND', message: 'unavailable' }];
  if (mode === 'unavailable') settings.fail = [200, { view: protectionMode, state: 'UNAVAILABLE' },
    { ETag: '"case-v' + openReview.caseVersion + '"' }];
  await page.enterMaintenance();
  expect(posts()).toEqual([]);
  expect(page.data.protection.ready).toBe(false);
  if (mode === 'expired' || settings.fail) expect(JSON.stringify(page.data)).not.toContain('较早记录');
  await page.enterMaintenance();
  expect(posts()).toEqual([]);
});

it.each(['after POST', 'before retry', 'offline after POST', 'offline before retry', 'changed definition', 'lost access'])('protects an unresolved observation when verification fails %s', async mode => {
  const failure = [500, { code: 'INTERNAL_ERROR', message: 'synthetic' }];
  const settings = { reject: failure, disconnectAfterPost: mode === 'offline after POST', failAfterPost: mode === 'after POST' ? failure : undefined };
  const { page, posts, condition } = await protectionHome(settings);
  await page.openProtectionObservations();
  protectionInput(page, '待核记录');
  await page.recordProtectionObservation(protectionEvent(3));
  if (!mode.endsWith('after POST')) {
    if (mode === 'offline before retry') settings.offline = true;
    else settings.fail = failure;
    await page.retryProtectionObservation();
  }
  expect(posts()).toHaveLength(1);
  expect(page.data.protection.rows).toEqual([]);
  expect(JSON.stringify(page.data)).not.toContain('待核记录');
  settings.offline = settings.disconnectAfterPost = false;
  settings.failAfterPost = settings.reject = undefined;
  settings.fail = mode === 'lost access' ? [404, { code: 'CASE_NOT_FOUND', message: 'unavailable' }] : undefined;
  if (mode === 'changed definition') condition.definitionRef = 'a'.repeat(64);
  await page.openProtectionObservations();
  expect(posts()).toHaveLength(1);
  const allowed = mode.endsWith('after POST') || mode.endsWith('before retry');
  expect(page.data.protection.retry).toBe(allowed);
  await page.retryProtectionObservation();
  expect(posts()).toHaveLength(allowed ? 2 : 1);
  if (allowed) {
    expect(posts()[1].body).toEqual(posts()[0].body);
    expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);
  }
});

it('protects the first observation, declines, numeric units and unknown outcome retries without an automatic selection', async () => {
  const settings = { empty: true, reject: [500, { code: 'INTERNAL_ERROR', message: 'synthetic' }] };
  const { page, condition, posts } = await protectionHome(settings);
  condition.input = { ...condition.input, valueType: 'NUMBER', unit: '次' };
  await page.openProtectionObservations();
  protectionInput(page, '  ');
  await page.recordProtectionObservation(protectionEvent(3));
  expect(posts()).toHaveLength(0);
  protectionInput(page, '0');
  await page.recordProtectionObservation(protectionEvent(3));
  expect(posts()).toHaveLength(1);
  expect(posts()[0].body.value).toEqual({ state: 'KNOWN', type: 'NUMBER', valueNumber: 0, unit: '次' });
  expect(page.data.protection.retry).toBe(true);
  page.editProtectionObservation(protectionEvent(3, 'text', '2'));
  settings.reject = [409, { code: 'PLAN_NOT_CURRENT', message: 'synthetic' }];
  await page.retryProtectionObservation();
  expect(posts()[1].body).toEqual(posts()[0].body);
  expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);
  expect(page.data.protection.retry).toBe(false);
  settings.reject = undefined;
  page.editProtectionObservation(protectionEvent(3, 'state', 'DECLINED'));
  await page.recordProtectionObservation(protectionEvent(3));
  expect(posts()[2].body.value).toEqual({ state: 'DECLINED' });
  expect(page.data.protection.rows[0].choices).toEqual([]);
  expect(page.data.protection.ready).toBe(false);
});

it('keeps a rejected time editable and never treats a false observation as blank', async () => {
  const { page, condition, posts } = await protectionHome({ empty: true, reject: [422, { code: 'VALIDATION_ERROR', message: 'synthetic' }] });
  condition.input.valueType = 'BOOLEAN';
  await page.openProtectionObservations();
  for (const [field, value] of Object.entries({ state: 'KNOWN', boolean: 'no', time: 'KNOWN', date: '2099-01-01', clock: '14:35' })) {
    page.editProtectionObservation(protectionEvent(3, field, value));
  }
  await page.recordProtectionObservation(protectionEvent(3));
  expect(posts()[0].body).toMatchObject({ occurredAt: new Date('2099-01-01T14:35:00').toISOString(),
    value: { state: 'KNOWN', type: 'BOOLEAN', valueBoolean: false } });
  expect(page.data.protection.rows[0].draft).toMatchObject({ date: '2099-01-01', clock: '14:35', boolean: 'no' });
  expect(page.data.protection.retry).toBe(false);
});

it('requires a separate choice per original condition and ignores late results on hide', async () => {
  const extra = { conditionIndex: 7, definitionRef: 'd'.repeat(64), condition: '另一项', observationMethod: '第二项本人观察',
    input: { valueType: 'TEXT', valueStates: ['KNOWN'], occurredTimeStates: ['UNKNOWN'] },
    choices: [protectionChoice(uid(7), '第二项记录', date)] };
  const { page, posts } = await protectionHome({ extra: [extra] });
  await page.openProtectionObservations();
  page.selectProtectionObservation(protectionEvent(3, null, null, 0));
  await page.enterMaintenance();
  expect(posts()).toEqual([]);
  page.selectProtectionObservation(protectionEvent(7, null, null, 0));
  expect(page.data.protection.ready).toBe(true);
  const late = page.enterMaintenance();
  page.onHide();
  await late;
  expect(posts()).toEqual([]);
  expect(page.data.protection).toBeNull();
  expect(JSON.stringify(page.data)).not.toContain('第二项记录');
});

it('does not expose protection actions in a restricted session', async () => {
  const { page, calls } = await protectionHome({ context: { ...context, readOnly: true } });
  await page.openProtectionObservations();
  expect(page.data.canReadProtection).toBe(false);
  expect(calls).toEqual([]);
});

describe('review protection observations and maintenance entry', () => {
  const path = '/api/v1/cases/{id}/reviews';
  const id = caseId;
  const planVersionId = openReview.planVersionId;
  const review = { id: openReview.id, version: 1 };
  const goal = { id: uid(4), version: 2 };
  const sourceRef = { type: 'OBSERVATION', id: uid(5) };
  const conditionIndex = 0;
  const definitionRef = 'a'.repeat(64);
  const recordedAt = '2026-12-10T01:02:03.123456Z';
  const known = { occurredTimeState: 'KNOWN', occurredAt: recordedAt, value: { state: 'KNOWN', type: 'BOOLEAN', valueBoolean: false } };
  const target = { caseId: id, caseVersion: 16, planVersionId, review, goal };
  const query = { view: protectionMode };
  const condition = { conditionIndex, definitionRef, condition: '条件', observationMethod: '记录',
    input: { valueType: 'BOOLEAN', valueStates: ['KNOWN', 'UNKNOWN'], occurredTimeStates: ['KNOWN', 'UNKNOWN'] },
    choices: [{ sourceRef, recordedAt, ...known }] };
  const projection = { ...query, state: 'AVAILABLE', ...target, conditions: [condition] };
  const operation = 'RECORD_REVIEW_PROTECTION_OBSERVATION';
  const command = { operation, planVersionId, review, goal, conditionIndex, definitionRef, ...known };
  const receipt = { operation, ...target, conditionIndex, definitionRef, sourceRef, recordedAt };
  const tag = '"case-v16"';
  const header = { 'If-Match': tag, 'Idempotency-Key': 'record-key' };
  const pathParams = { id };
  const entry = { operation: 'ENTER_MAINTENANCE', planVersionId, review, sourceRefs: [sourceRef] };
  const result = { id: goal.id, version: 1, review: { id: review.id, version: 2 }, planVersionId, caseVersion: 17,
    enteredAt: recordedAt, stableConditions: ['稳定情况'], retainedPractices: ['保留做法'], checkpoints: [recordedAt],
    relapseSignals: ['再次出现'], reentryConditions: ['重新联系'] };

  function client(data, tags = { ETag: tag }) {
    const { calls: sent, transport } = replay({ reviewWait: () => [200, data, tags] });
    return { sent, read: (params = query) => transport.request(path, 'get', { pathParams, query: params }),
      write: (body, headers = header) => transport.request(path, 'post', { pathParams, header: headers, body }) };
  }

  it('only the pure view reads conditions for the current case and strong version', async () => {
    for (const data of [projection, { ...query, state: 'UNAVAILABLE' }]) {
      const { sent, read } = client(data);
      expect(await read()).toMatchObject({ kind: 'data', data, caseEtag: tag });
      expect(sent[0].url).toBe('https://fixture.invalid/api/v1/cases/' + id + '/reviews?view=' + query.view);
      for (const tags of [{}, { ETag: 'W/' + tag }, { ETag: tag, etag: tag }]) {
        expect(await client(data, tags).read()).toEqual({ kind: 'invalid' });
      }
    }
    for (const data of [{ ...projection, caseId: goal.id }, { ...projection, caseVersion: 17 },
      { ...projection, state: 'UNAVAILABLE' }, { ...projection, conditions: [] }, { planVersionId, items: [] }]) {
      expect(await client(data).read()).toEqual({ kind: 'invalid' });
    }
    expect(await client(projection).read({ view: 'WAIT_FOR_OWN_OBSERVATION' })).toEqual({ kind: 'invalid' });
    const { sent, read } = client(projection);
    for (const extra of [{ planVersionId }, { cursor: 'other' }]) {
      expect(await read({ ...query, ...extra })).toEqual({ kind: 'invalid' });
    }
    expect(sent).toHaveLength(0);
  });

  it('sends known and unknown time without coercion and binds the precise observation receipt', async () => {
    for (const body of [command, { ...command, occurredTimeState: 'UNKNOWN', occurredAt: null, value: { state: 'UNKNOWN' } },
      { ...command, value: { state: 'KNOWN', type: 'NUMBER', valueNumber: 0, unit: '次' } },
      { ...command, value: { state: 'KNOWN', type: 'TEXT', valueText: '记录' } }]) {
      const { sent, write } = client(receipt);
      expect(await write(body)).toMatchObject({ kind: 'data', data: receipt, caseEtag: tag });
      expect(sent[0].body).toEqual(body);
      expect(sent[0].header).toMatchObject(header);
    }
    for (const mismatch of [{ caseId: goal.id }, { caseVersion: 17 }, { review: { id, version: 1 } },
      { goal: { ...goal, version: 3 } }, { planVersionId: id }, { conditionIndex: 1 }, { definitionRef: 'b'.repeat(64) },
      { sourceRef: { ...sourceRef, type: 'ASSERTION' } }]) {
      expect(await client({ ...receipt, ...mismatch }).write(command)).toEqual({ kind: 'invalid' });
    }
    expect(await client(receipt, {}).write(command)).toEqual({ kind: 'invalid' });
    expect(await client(receipt).write(command, { ...header, 'If-Match': '"case-v15"' })).toEqual({ kind: 'invalid' });
    expect(await client(receipt).write({ operation: 'OPEN', planVersionId })).toEqual({ kind: 'invalid' });
  });

  it('invalid observation or maintenance commands never reach the adapter', async () => {
    const { sent, write } = client(receipt);
    for (const invalid of [{ occurredAt: null }, { occurredTimeState: 'UNKNOWN' }, { occurredAt: '2026-02-29T12:00:00Z' },
      { value: { state: 'UNKNOWN', valueText: 'extra' } }, { conditionIndex: -1 }, { definitionRef: 'unbound' },
      { review: { ...review, version: 2 } }, { caseVersion: 16 }]) {
      expect(await write({ ...command, ...invalid })).toEqual({ kind: 'invalid' });
    }
    expect(await write(command, { ...header, 'If-Match': 'W/' + tag })).toEqual({ kind: 'invalid' });
    expect(await write(command, { 'If-Match': tag })).toEqual({ kind: 'invalid' });
    expect(await write({ ...entry, sourceRefs: [sourceRef, sourceRef] })).toEqual({ kind: 'invalid' });
    expect(sent).toHaveLength(0);
  });

  it('entry advances exactly once from the original If-Match, including a same-key replay', async () => {
    const headers = { ...header, 'Idempotency-Key': 'same-enter-key' };
    const accepted = client(result, { ETag: '"case-v17"' });
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(await accepted.write(entry, headers)).toMatchObject({ kind: 'data', data: result, caseEtag: '"case-v17"' });
      expect(accepted.sent[attempt].header).toMatchObject(headers);
    }
    for (const caseVersion of [15, 16, 18]) {
      const response = client({ ...result, caseVersion }, { ETag: '"case-v' + caseVersion + '"' });
      expect(await response.write(entry, headers)).toEqual({ kind: 'invalid' });
    }
  });

  it('entry binds the v2 review and returned version, independently of the recorded observation', async () => {
    const next = '"case-v17"';
    const headers = { ...header, 'Idempotency-Key': 'new-enter-key' };
    expect(await client(result, { ETag: next }).write(entry, headers)).toMatchObject({ kind: 'data', data: result, caseEtag: next });
    expect(await client(result).write(entry, headers)).toEqual({ kind: 'invalid' });
    expect(await client(result, { ETag: next }).write(command)).toEqual({ kind: 'invalid' });
    expect(await client(receipt).write(entry, headers)).toEqual({ kind: 'invalid' });
    expect(await client(result, { ETag: next }).write({ ...entry, review: { ...review, id } }, headers)).toEqual({ kind: 'invalid' });
  });
});

describe('T111 review feedback selection and expandable snapshot basis', () => {
  const tuid = n => 'b0000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const minuteFirst = '2026-12-10T08:15:05.000Z';
  const minuteSecond = '2026-12-10T08:15:42.000Z';
  const makeCheckin = (id, overrides = {}) => ({
    id, clientSubmissionId: tuid(Number(id.slice(-4)) + 500), caseId, planVersionId: receipt.id,
    taskId: null, submittedByPersonId: person, submittedAt: minuteFirst, executionState: 'PARTIAL',
    barriers: [], observedChanges: [], newConcerns: [], sourceRefs: [], ...overrides,
  });
  const makeTask = (id, action, ownerPersonId = person) => ({
    id, ownerPersonId, action, triggerOrCadence: '晚饭后', observationMethod: '家长记录',
    supportOrBarrierPlan: '提前提醒', state: 'PARTIAL', reviewState: 'CURRENT',
  });
  const makeSourceEntry = (ref, sourceKind, overrides = {}) => ({
    ref, sourcePersonId: person, subjectPersonId: person, sourceKind,
    occurredTimeState: 'KNOWN', occurredAt: date, recordedAt: date,
    validFrom: null, validUntil: null, confirmationStatus: 'UNCONFIRMED',
    conflictGroupId: null, assertionKind: 'STATEMENT', observationValueState: 'KNOWN', ...overrides,
  });

  let panelDefinition;
  afterEach(() => { panelDefinition = undefined; });

  async function mountPanel() {
    vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(0xab).buffer }) });
    if (!panelDefinition) {
      vi.stubGlobal('Component', options => { panelDefinition = options; });
      await import('../../apps/miniprogram/pages/action-feedback/plan-review-panel');
    }
    const definition = panelDefinition;
    const panel = {
      ...definition.methods,
      data: structuredClone(definition.data),
      triggerEvent: vi.fn(),
      selectComponent: () => undefined,
      setData(fields, done) { this.data = { ...this.data, ...fields }; done?.(); },
    };
    return { panel, definition };
  }

  async function loadedPanel(transport, historicalReceipt) {
    const mounted = await mountPanel();
    const slot = bindCaregiverPlanReceipt(context, locator);
    slot.save(receipt);
    mounted.panel.configure(transport, context, locator, slot, historicalReceipt);
    await mounted.panel.loadReview();
    return { ...mounted, slot };
  }

  it('baseline-replayable: submits only the second same-minute barrier-only feedback on explicit confirmation with unchanged schedule', async () => {
    const first = makeCheckin(tuid(101), { submittedAt: minuteFirst, barriers: ['第一条困难：晚饭后时间太赶'] });
    const second = makeCheckin(tuid(102), { submittedAt: minuteSecond, barriers: ['第二条困难：临时加班没来得及'] });
    const reviewV1 = {
      ...openReview,
      checkinRefs: [{ type: 'CHECKIN', id: first.id }, { type: 'CHECKIN', id: second.id }],
      executionSnapshot: { ...openReview.executionSnapshot, checkins: [first, second] },
    };
    const rationale = '两条反馈时间相同，以第二条加班阻碍为依据继续观察。';
    const { assessmentStatus: _, ...baseSnapshot } = reviewV1;
    const completedV2 = {
      ...baseSnapshot, version: 2, caseVersion: locator.version + 2, completedAt: date,
      nextAction: 'CONTINUE',
      completionBasis: { rationale, sourceRefs: [{ type: 'CHECKIN', id: second.id }] },
      uncertainty: ['加班安排仍可能变动'],
    };
    const { transport, calls } = replay({
      items: [reviewV1],
      write: store => { store(completedV2); return [200, completedV2]; },
    });
    const { panel } = await loadedPanel(transport);

    expect(panel.data.view.kind).toBe('history');
    const [row] = panel.data.view.items;
    expect(row.feedback).toHaveLength(2);
    expect(row.feedback[0].time).toBe(row.feedback[1].time);
    expect(row.feedback[0].state).toBe(row.feedback[1].state);
    expect(row.feedback[0].observedChanges).toEqual([]);
    expect(row.feedback[0].newConcerns).toEqual([]);
    expect(row.feedback[1].observedChanges).toEqual([]);
    expect(row.feedback[1].newConcerns).toEqual([]);
    expect(row.feedback[0].barriers).toEqual(['第一条困难：晚饭后时间太赶']);
    expect(row.feedback[1].barriers).toEqual(['第二条困难：临时加班没来得及']);
    expect(row.feedback.every(item => item.selectable)).toBe(true);

    panel.beginCompletion();
    panel.selectFeedback({ detail: { value: [second.id] } });
    panel.selectAction({ detail: { value: 'CONTINUE' } });
    panel.enterRationale({ detail: { value: rationale } });
    panel.enterReviewDate({ detail: { value: '2037-03-03' } });
    panel.enterReviewTime({ detail: { value: '19:30' } });
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(0);

    const expectedDueAt = new Date('2037-03-03T19:30').toISOString();
    const expectedTimezone = panel.data.timezone;
    await panel.submitCompletion();

    const posts = calls.filter(call => call.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0].header).toMatchObject({ 'If-Match': '"case-v' + (locator.version + 1) + '"' });
    expect(posts[0].body).toEqual({
      operation: 'COMPLETE', planVersionId: receipt.id, review: { id: reviewV1.id, version: 1 },
      rationale, sourceRefs: [{ type: 'CHECKIN', id: second.id }], requestedNextAction: 'CONTINUE',
      nextReview: { dueAt: expectedDueAt, timezone: expectedTimezone },
    });
    expect(posts[0].body.sourceRefs.some(ref => ref.id === first.id)).toBe(false);
    expect(calls.map(call => [call.method, call.path.endsWith('/reviews') ? call.view ?? call.body?.operation : 'PLAN'])).toEqual([
      ['GET', 'PLAN'], ['GET', 'FULL_HISTORY'],
      ['GET', 'PLAN'], ['GET', 'FULL_HISTORY'],
      ['POST', 'COMPLETE'],
      ['GET', 'PLAN'], ['GET', 'FULL_HISTORY'],
    ]);
    expect(panel.data).toMatchObject({
      notice: '已完成这次回顾。',
      view: { kind: 'history', canOpen: true, items: [{ completion: { action: 'CONTINUE', rationale } }] },
    });
    panel.clear();
  });

  it('distinguishes same-minute barrier-only feedback in checkbox WXML bindings and attaches only unique own task action', async () => {
    const template = readFileSync(new URL('../../apps/miniprogram/pages/action-feedback/plan-review-panel.wxml', import.meta.url), 'utf8');
    const checkboxSection = template.slice(
      template.indexOf('<checkbox-group bindchange="selectFeedback">'),
      template.indexOf('</checkbox-group>') + '</checkbox-group>'.length,
    );
    expect(checkboxSection).not.toContain('checked=');
    for (const token of [
      'value="{{source.id}}"', 'wx:for="{{source.barriers}}"', 'wx:for="{{source.observedChanges}}"',
      'wx:for="{{source.newConcerns}}"', 'wx:if="{{source.taskAction}}"', 'wx:if="{{source.sources}}"',
    ]) expect(checkboxSection).toContain(token);
    for (const token of [
      'wx:if="{{item.basis}}"', 'bindtap="toggleBasis"', 'data-key="{{item.key}}"',
      'wx:if="{{expandedBasis[item.key]}}"', '{{item.basis.primaryProblem}}', '{{item.basis.primaryProblemSources}}',
      '{{item.basis.goalSources}}', 'wx:for="{{item.basis.plannedActions}}"', 'wx:for="{{item.basis.unknowns}}"',
      'wx:for="{{item.basis.conflicts}}"', 'data-task="{{record.taskId}}"', 'data-checkin="{{record.id}}"',
    ]) expect(template).toContain(token);

    const ownTaskId = tuid(201);
    const otherOwnerTaskId = tuid(202);
    const duplicateTaskId = tuid(203);
    const missingTaskId = tuid(204);
    const otherPersonId = tuid(209);
    const cUnique = makeCheckin(tuid(211), { taskId: ownTaskId, barriers: ['困难一：睡前收手机容易拖延'] });
    const cPlanLevel = makeCheckin(tuid(212), { taskId: null, submittedAt: minuteSecond, barriers: ['困难二：计划级整体阻力'] });
    const cOtherTask = makeCheckin(tuid(213), { taskId: otherOwnerTaskId, barriers: ['困难三：绑定他人任务'] });
    const cDupTask = makeCheckin(tuid(214), { taskId: duplicateTaskId, barriers: ['困难四：重复任务标识'] });
    const cMissingTask = makeCheckin(tuid(215), { taskId: missingTaskId, barriers: ['困难五：快照无此任务'] });
    const cOtherMember = makeCheckin(tuid(216), { submittedByPersonId: otherPersonId, barriers: ['他人反馈不可见'] });

    const reviewV1 = {
      ...openReview,
      goalParentActions: ['目标级家长原计划动作'],
      checkinRefs: [cUnique, cPlanLevel, cOtherTask, cDupTask, cMissingTask, cOtherMember].map(c => ({ type: 'CHECKIN', id: c.id })),
      executionSnapshot: {
        planVersionId: receipt.id,
        items: [
          makeTask(ownTaskId, '晚饭后一起收起设备'),
          makeTask(otherOwnerTaskId, '他人名下任务文字', otherPersonId),
          makeTask(duplicateTaskId, '重复任务文字一'),
          makeTask(duplicateTaskId, '重复任务文字二'),
        ],
        checkins: [cUnique, cPlanLevel, cOtherTask, cDupTask, cMissingTask, cOtherMember],
      },
    };
    const result = await readPlanReview(replay({ items: [reviewV1] }).transport, context, locator, receipt, signal());
    expect(result.view.kind).toBe('history');
    const [row] = result.view.items;
    expect(row.feedback.map(f => f.id)).toEqual([cUnique.id, cPlanLevel.id, cOtherTask.id, cDupTask.id, cMissingTask.id]);
    expect(row.feedback[0].taskAction).toBe('晚饭后一起收起设备');
    expect(row.feedback[1].taskId).toBeNull();
    for (const i of [1, 2, 3, 4]) expect(row.feedback[i]).not.toHaveProperty('taskAction');
    for (const hidden of ['他人反馈不可见', '他人名下任务文字', '重复任务文字一']) expect(JSON.stringify(row)).not.toContain(hidden);
    expect(row.basis.plannedActions).toEqual(['目标级家长原计划动作']);
  });

  it('selects exact second checkin across reversed order, mixed resumed observation, single item, no selectable, defer and reenter', async () => {
    const first = makeCheckin(tuid(301), { submittedAt: minuteFirst, barriers: ['第一条困难'] });
    const second = makeCheckin(tuid(302), { submittedAt: minuteSecond, barriers: ['第二条困难'] });
    const waitId = tuid(303);
    const reportId = tuid(304);
    const obsRef = { type: 'ASSERTION', id: tuid(305) };
    const waitVersion = locator.version + 4;
    const waitHeaders = { ETag: '"case-v' + waitVersion + '"' };
    const waitHistoryEntry = {
      wait: {
        ...waitPlan, ...waitPair, operation: 'WAIT', caseId, waitId, caseVersion: waitVersion - 2,
        actorPersonId: person, recordedAt: date, reason: '等待补充观察', nextAction: 'WAIT',
        expectedInformation: 'CAREGIVER_OBSERVATION_REPORT', reentryCondition: 'CAREGIVER_REPORT_AND_CONFIRM_RESUME',
      },
      report: {
        state: 'REPORTED',
        receipt: {
          operation: 'REPORT_WAIT_OBSERVATION', caseId, caseVersion: waitVersion - 1,
          actorPersonId: person, waitId, reportId, recordedAt: date,
          result: { state: 'OBSERVED_CHANGE', statement: '补报观察：睡前冲突有所缓和', sourceRef: obsRef },
        },
      },
      resume: {
        ...waitPlan, operation: 'RESUME_AFTER_INFORMATION', caseId, waitId, reportId,
        caseVersion: waitVersion, actorPersonId: person, recordedAt: date,
      },
    };

    const reversedV1 = {
      ...openReview,
      caseVersion: locator.version + 1,
      checkinRefs: [{ type: 'CHECKIN', id: second.id }, { type: 'CHECKIN', id: first.id }],
      executionSnapshot: { ...openReview.executionSnapshot, checkins: [second, first] },
    };
    const { assessmentStatus: _, ...revBase } = reversedV1;
    const mixedCompleted = {
      ...revBase, version: 2, caseVersion: waitVersion + 1, completedAt: date, nextAction: 'ADJUST_PLAN',
      completionBasis: { rationale: '结合第二条反馈和补报结果微调方案', sourceRefs: [{ type: 'CHECKIN', id: second.id }, obsRef] },
      uncertainty: [],
    };
    const { transport, calls } = replay({
      items: [reversedV1],
      version: waitVersion,
      phase: 'REVIEW',
      reviewWait(call) {
        if (call.method === 'GET' && call.view === waitView) {
          return [200, { view: waitView, state: 'AVAILABLE', review_scope: 'CASE_OVERALL', target: null, history: [waitHistoryEntry] }, waitHeaders];
        }
      },
      write: store => { store(mixedCompleted); return [200, mixedCompleted]; },
    });
    const { panel } = await loadedPanel(transport);
    await panel.loadWait();
    expect(panel.data.observationSources).toEqual([{ id: obsRef.id, statement: '补报观察：睡前冲突有所缓和' }]);

    panel.beginCompletion();
    panel.selectFeedback({ detail: { value: [first.id] } });
    panel.selectAction({ detail: { value: 'REASSESS' } });
    panel.enterRationale({ detail: { value: '暂不提交的草稿' } });
    panel.deferCompletion();
    expect(panel.data).toMatchObject({ completing: false, feedbackIds: [], observationIds: [], action: '', rationale: '' });
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(0);

    panel.beginCompletion();
    expect(panel.data.feedbackIds).toEqual([]);
    expect(panel.data.observationIds).toEqual([]);
    panel.selectFeedback({ detail: { value: [second.id] } });
    panel.selectObservation({ detail: { value: [obsRef.id] } });
    panel.selectAction({ detail: { value: 'ADJUST_PLAN' } });
    panel.enterRationale({ detail: { value: '结合第二条反馈和补报结果微调方案' } });
    await panel.submitCompletion();

    const posts = calls.filter(call => call.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0].body.sourceRefs.filter(ref => ref.type === 'CHECKIN')).toEqual([{ type: 'CHECKIN', id: second.id }]);
    expect(posts[0].body.sourceRefs.filter(ref => ref.type === 'ASSERTION')).toEqual([obsRef]);
    panel.clear();

    const singleV1 = { ...openReview, checkinRefs: [{ type: 'CHECKIN', id: first.id }], executionSnapshot: { ...openReview.executionSnapshot, checkins: [first] } };
    const singleRead = await readPlanReview(replay({ items: [singleV1] }).transport, context, locator, receipt, signal());
    expect(singleRead.view.items[0]).toMatchObject({ canComplete: true, noSelectableFeedback: false, feedbackCount: 1 });
    expect(singleRead.view.items[0].feedback[0]).toMatchObject({ id: first.id, selectable: true });

    const noneSelectableV1 = { ...openReview, checkinRefs: [], executionSnapshot: { ...openReview.executionSnapshot, checkins: [first] } };
    const { transport: noneTransport, calls: noneCalls } = replay({ items: [noneSelectableV1] });
    const { panel: nonePanel } = await loadedPanel(noneTransport);
    expect(nonePanel.data.view.items[0]).toMatchObject({ canComplete: false, noSelectableFeedback: true });
    nonePanel.beginCompletion();
    expect(nonePanel.data.completing).toBe(false);
    expect(noneCalls.every(call => call.method === 'GET')).toBe(true);
    nonePanel.clear();
  });

  it('keeps review incomplete with no new schedule on 409 REVIEW_EVIDENCE_UNVERIFIED and drops stale or revoked state', async () => {
    const first = makeCheckin(tuid(401), { barriers: ['困难一'] });
    const second = makeCheckin(tuid(402), { submittedAt: minuteSecond, barriers: ['困难二'] });
    const reviewV1 = {
      ...openReview,
      checkinRefs: [{ type: 'CHECKIN', id: first.id }, { type: 'CHECKIN', id: second.id }],
      executionSnapshot: { ...openReview.executionSnapshot, checkins: [first, second] },
    };
    let revoked = false;
    const { transport, calls } = replay({
      items: [reviewV1],
      reviewWait(call) {
        if (revoked && call.method === 'GET' && call.view === 'FULL_HISTORY') {
          return [401, { code: 'UNAUTHENTICATED', message: 'revoked' }];
        }
      },
      write: () => [409, { code: 'REVIEW_EVIDENCE_UNVERIFIED', message: 'synthetic unverified' }],
    });
    const { panel, definition, slot } = await loadedPanel(transport);

    panel.toggleBasis({ currentTarget: { dataset: { key: 0 } } });
    expect(panel.data.expandedBasis[0]).toBe(true);

    panel.beginCompletion();
    panel.selectFeedback({ detail: { value: [second.id] } });
    panel.selectAction({ detail: { value: 'CONTINUE' } });
    panel.enterRationale({ detail: { value: '尝试继续计划' } });
    panel.enterReviewDate({ detail: { value: '2037-03-03' } });
    panel.enterReviewTime({ detail: { value: '19:30' } });
    await panel.submitCompletion();

    expect(panel.data.notice).toBe('暂时无法核实这项下一步所需的依据。');
    expect(panel.data.completing).toBe(false);
    expect(panel.data.expandedBasis).toEqual({});
    expect(panel.data.view).toMatchObject({ kind: 'history', canOpen: false, phase: 'REVIEW' });
    expect(panel.data.view.items[0].completion).toBeUndefined();
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1);
    expect(calls.some(call => call.path.endsWith('/followups'))).toBe(false);

    panel.toggleBasis({ currentTarget: { dataset: { key: 0 } } });
    expect(panel.data.expandedBasis[0]).toBe(true);
    revoked = true;
    await panel.loadReview();
    expect(panel.data.view).toEqual({ kind: 'unavailable' });
    expect(panel.data.expandedBasis).toEqual({});

    // Deterministic late response: confirm /reviews read actually dispatched before hide, then deliver late 200 payload
    let markReviewsDispatched;
    const reviewsDispatched = new Promise(resolve => { markReviewsDispatched = resolve; });
    let releaseReviews;
    const holdReviews = new Promise(resolve => { releaseReviews = resolve; });
    let lateReviewsReturned = false;
    const base = replay({ items: [reviewV1] }).transport;
    const slowTransport = {
      async request(path, method, req) {
        if (path === '/api/v1/cases/{id}/reviews') {
          const response = await base.request(path, method, { ...req, signal: undefined });
          markReviewsDispatched();
          await holdReviews;
          lateReviewsReturned = true;
          return response;
        }
        return base.request(path, method, req);
      },
    };
    panel.configure(slowTransport, context, locator, slot);
    const pendingLoad = panel.loadReview();
    await reviewsDispatched;
    definition.pageLifetimes.hide.call(panel);
    releaseReviews();
    await pendingLoad;
    expect(lateReviewsReturned).toBe(true);
    expect(panel.data.view).toEqual({ kind: 'hidden' });
    expect(panel.data.expandedBasis).toEqual({});
    expect(JSON.stringify(panel.data)).not.toContain('困难一');
  });

  it('projects expandable snapshot basis with exact sourceIndex matching, four unknown states, conflicts, and goalParentActions without leaking IDs or enums into visible text', async () => {
    const [refA, refB, refC, refD, refE, refDup, refUnrelated] = [
      { type: 'OBSERVATION', id: tuid(501) }, { type: 'ASSERTION', id: tuid(502) },
      { type: 'DIALOGUE_MESSAGE', id: tuid(503) }, { type: 'OBSERVATION', id: tuid(504) },
      { type: 'ASSERTION', id: tuid(505) }, { type: 'OBSERVATION', id: tuid(506) },
      { type: 'OBSERVATION', id: tuid(507) },
    ];
    const feedbackOwn = makeCheckin(tuid(508), {
      observedChanges: ['手机使用时长下降'], newConcerns: ['睡眠变差'], barriers: ['睡前交接容易起急'],
    });
    const feedbackWrongSourcePerson = makeCheckin(tuid(509), { submittedAt: minuteSecond, barriers: ['第二条反馈来源主体不符'] });

    const richReview = {
      ...openReview,
      goal: { ...goal, baselineRefs: [refC] },
      goalParentActions: ['睡前提前十五分钟一起收手机', '睡前提前十五分钟一起收手机'],
      planSnapshot: { ...openReview.planSnapshot, tasks: [{ ...tasks[0], action: '计划表里的另一句任务文案' }] },
      formulationSnapshot: {
        ...openReview.formulationSnapshot,
        primaryProblem: { text: '晚间手机时长拉长且睡前情绪波动', evidenceRefs: [refA, refB, refDup] },
        unknowns: [
          { topic: '周末在外时的手机使用', state: 'NOT_COLLECTED', evidenceRefs: [] },
          { topic: '白天的作业专注情况', state: 'UNKNOWN', evidenceRefs: [refD] },
          { topic: '家庭内部沟通频率', state: 'DECLINED', evidenceRefs: [] },
          { topic: '寄宿学校作息安排', state: 'NOT_APPLICABLE', evidenceRefs: [] },
        ],
        conflicts: [
          { topic: '睡前是否按约定放下手机', conflictGroupId: tuid(510), evidenceRefs: [refB, refE] },
          { topic: '周末时长上限是否达成一致', conflictGroupId: tuid(511) },
        ],
      },
      executionSnapshot: { planVersionId: receipt.id, items: [], checkins: [feedbackOwn, feedbackWrongSourcePerson] },
      checkinRefs: [{ type: 'CHECKIN', id: feedbackOwn.id }],
      sourceIndex: [
        makeSourceEntry(refA, 'GUARDIAN_OBSERVATION'),
        makeSourceEntry(refB, 'GUARDIAN_RELAY', { confirmationStatus: 'UNCONFIRMED' }),
        makeSourceEntry(refC, 'SELF_STATEMENT'),
        makeSourceEntry(refD, 'SOURCE_CONFIRMED'),
        makeSourceEntry(refE, 'OTHER_MEMBER_RELAY'),
        makeSourceEntry(refDup, 'STAFF_RECORD'),
        makeSourceEntry(refDup, 'MANUAL_DEVICE_DATA'),
        makeSourceEntry(refUnrelated, 'AI_HYPOTHESIS'),
        makeSourceEntry({ type: 'CHECKIN', id: feedbackOwn.id }, 'GUARDIAN_OBSERVATION', { sourcePersonId: person }),
        makeSourceEntry({ type: 'CHECKIN', id: feedbackWrongSourcePerson.id }, 'GUARDIAN_OBSERVATION', { sourcePersonId: tuid(599) }),
      ],
    };

    const snapshot = await readPlanReview(replay({ items: [richReview] }).transport, context, locator, receipt, signal());
    expect(snapshot.view.kind).toBe('history');
    expect(snapshot.view.phase).toBe('REVIEW');
    const [row] = snapshot.view.items;
    expect(row.feedback[0].id).toBe(feedbackOwn.id);
    expect(row.feedback[0].taskId).toBeNull();
    expect(row.basis).toEqual({
      primaryProblem: '晚间手机时长拉长且睡前情绪波动',
      primaryProblemSources: '监护人观察、监护人转述',
      goalSources: '本人陈述',
      plannedActions: ['睡前提前十五分钟一起收手机'],
      unknowns: [
        { key: 0, topic: '周末在外时的手机使用', state: '未采集' },
        { key: 1, topic: '白天的作业专注情况', state: '未知' },
        { key: 2, topic: '家庭内部沟通频率', state: '不愿回答' },
        { key: 3, topic: '寄宿学校作息安排', state: '不适用' },
      ],
      conflicts: [
        { key: 0, topic: '睡前是否按约定放下手机', sources: '监护人转述、其他成员转述' },
        { key: 1, topic: '周末时长上限是否达成一致' },
      ],
    });
    expect(row.feedback[0].sources).toBe('监护人观察');
    expect(row.feedback[1]).not.toHaveProperty('sources');
    expect(row.feedback[0].observedChanges).toEqual(['手机使用时长下降']);
    expect(row.feedback[0].newConcerns).toEqual(['睡眠变差']);

    const visibleText = JSON.stringify({
      goal: row.goal, baselineTypes: row.baselineTypes, basis: row.basis,
      feedbackDisplay: row.feedback.map(({ time, state, taskAction, sources, barriers, observedChanges, newConcerns }) => ({
        time, state, taskAction, sources, barriers, observedChanges, newConcerns,
      })),
    });
    expect(visibleText).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/i);
    for (const forbidden of [
      'SELF_STATEMENT', 'GUARDIAN_OBSERVATION', 'GUARDIAN_RELAY', 'OTHER_MEMBER_RELAY',
      'MANUAL_DEVICE_DATA', 'STAFF_RECORD', 'AI_HYPOTHESIS', 'SOURCE_CONFIRMED',
      'NOT_COLLECTED', 'UNKNOWN', 'DECLINED', 'NOT_APPLICABLE', 'NOT_ASSESSED', 'CASE_OVERALL',
      'AI 假设', '工作人员记录', '手动记录的设备数据', '计划表里的另一句任务文案', '有效', '当事人确认', '来源已确认',
    ]) expect(visibleText).not.toContain(forbidden);

    const noActionsView = (await readPlanReview(replay({ items: [{ ...richReview, goalParentActions: [] }] }).transport, context, locator, receipt, signal())).view;
    expect(noActionsView.items[0].basis).not.toHaveProperty('plannedActions');
  });

  it('keeps historical snapshot basis immutable when current case problem changes, toggles expand with zero requests, and excludes expired and maintenance rows', async () => {
    const v1Text = '历史快照当时的核心问题';
    const v1Snapshot = {
      ...openReview,
      formulationSnapshot: { ...openReview.formulationSnapshot, primaryProblem: { text: v1Text, evidenceRefs: goal.baselineRefs } },
      goalParentActions: ['历史快照原准备行动'],
    };
    const { assessmentStatus: _, ...v1Base } = v1Snapshot;
    const v2Completed = {
      ...v1Base, version: 2, caseVersion: locator.version + 2, completedAt: date,
      nextAction: 'CONTINUE', completionBasis: basis, uncertainty: ['仍需核实假期规律'],
    };

    const v1Only = await readPlanReview(replay({ items: [v1Snapshot] }).transport, context, locator, receipt, signal());
    expect(v1Only.view).toMatchObject({
      kind: 'history',
      items: [{ feedbackCount: 0, basis: { primaryProblem: v1Text, plannedActions: ['历史快照原准备行动'] } }],
    });
    expect(v1Only.view.items[0].completion).toBeUndefined();
    expect(JSON.stringify(v1Only.view)).not.toContain('NOT_ASSESSED');

    // Intercept at transport boundary so any read of /problem-formulations/current would be recorded and return updated text
    const { transport: rawTransport } = replay({ items: [v1Snapshot, v2Completed], version: locator.version + 2, phase: 'EXECUTION' });
    const requestedPaths = [];
    const transport = {
      request(path, method, req) {
        requestedPaths.push(`${method.toUpperCase()} ${path}`);
        if (path.includes('problem-formulations')) {
          return Promise.resolve({
            kind: 'data', status: 200,
            data: { caseVersion: locator.version + 2, current: { ...v1Snapshot.formulationSnapshot, version: 2, primaryProblem: { text: '后来已修改的新问题', evidenceRefs: [] } } },
          });
        }
        return rawTransport.request(path, method, req);
      },
    };
    const { panel, slot } = await loadedPanel(transport);

    expect(requestedPaths).toEqual([
      'GET /api/v1/me', 'GET /api/v1/families/current', 'GET /api/v1/cases',
      'GET /api/v1/plans/{id}', 'GET /api/v1/cases/{id}/reviews',
    ]);
    expect(requestedPaths.some(entry => entry.includes('problem-formulations'))).toBe(false);
    expect(panel.data.view.items[0].basis.primaryProblem).toBe(v1Text);
    expect(panel.data.view.items[0].completion).toMatchObject({ action: 'CONTINUE', rationale: basis.rationale, uncertainty: ['仍需核实假期规律'] });
    expect(JSON.stringify(panel.data.view)).not.toContain('后来已修改的新问题');

    const requestsAfterLoad = requestedPaths.length;
    panel.toggleBasis({ currentTarget: { dataset: { key: 0 } } });
    expect(panel.data.expandedBasis[0]).toBe(true);
    panel.toggleBasis({ currentTarget: { dataset: { key: '0' } } });
    expect(panel.data.expandedBasis[0]).toBe(false);
    expect(requestedPaths).toHaveLength(requestsAfterLoad);

    panel.toggleBasis({ currentTarget: { dataset: { key: 0 } } });
    panel.returnToPlan();
    expect(panel.data.expandedBasis).toEqual({});

    panel.configure(transport, context, locator, slot, receipt);
    await panel.loadReview();
    const requestsBeforeHistoricalToggle = requestedPaths.length;
    expect(panel.data.historical).toBe(true);
    expect(panel.data.view.items[0].basis.primaryProblem).toBe(v1Text);
    panel.toggleBasis({ currentTarget: { dataset: { key: 0 } } });
    expect(panel.data.expandedBasis[0]).toBe(true);
    expect(requestedPaths).toHaveLength(requestsBeforeHistoricalToggle);
    expect(requestedPaths.every(entry => entry.startsWith('GET '))).toBe(true);
    panel.clear();

    const expiredRow = { id: v1Snapshot.id, version: 2, completedAt: date, state: 'COMPLETED_BASIS_EXPIRED' };
    const maintenanceRow = { ...v2Completed, nextAction: 'MAINTENANCE', completionBasis: null };
    for (const pair of [[v1Snapshot, expiredRow], [v1Snapshot, maintenanceRow]]) {
      const { transport: sepTransport } = replay({ items: pair, version: locator.version + 2, phase: 'MAINTENANCE' });
      const { panel: sepPanel } = await loadedPanel(sepTransport);
      expect(sepPanel.data.view.kind).toBe('history');
      expect(sepPanel.data.view.items[0]).not.toHaveProperty('basis');
      sepPanel.toggleBasis({ currentTarget: { dataset: { key: 0 } } });
      expect(sepPanel.data.expandedBasis).toEqual({});
      sepPanel.clear();
    }

    const safetyTransport = scenario({
      '/api/v1/cases': [200, { items: [{ ...overview, status: 'SAFETY_HOLD', version: locator.version + 1 }] }],
      ['/api/v1/cases/' + caseId]: [200, { ...overview, status: 'SAFETY_HOLD', version: locator.version + 1 }],
    }).transport;
    const otherCaseId = tuid(888);
    const switchedCaseTransport = scenario({
      '/api/v1/cases': [200, { items: [{ ...overview, id: otherCaseId, status: 'OPEN', version: locator.version + 1 }] }],
      ['/api/v1/cases/' + otherCaseId]: [200, { ...overview, id: otherCaseId, status: 'OPEN', version: locator.version + 1 }],
    }).transport;
    for (const [badTransport, badContext] of [
      [replay({ items: [v1Snapshot], plan: { version: receipt.version + 1 } }).transport, context],
      [replay({ items: [v1Snapshot] }).transport, { ...context, personId: tuid(999) }],
      [safetyTransport, context],
      [switchedCaseTransport, context],
    ]) {
      const res = await readPlanReview(badTransport, badContext, locator, receipt, signal());
      expect(res.view).toEqual({ kind: 'unavailable' });
    }
  });
});

describe('T118 ordinary progress host: only a lawful review exit notifies the mounted review component',()=>{
  async function host(chapter, options={}){
    let pageDefinition;
    vi.stubGlobal('Page',p=>{pageDefinition=p;});
    await import('../../apps/miniprogram/pages/family-entry/index');
    const events=[];
    const mounted={configure(){},clear(){},returnToReviewChoices:vi.fn(()=>events.push('review-exit'))};
    const goal={configure(){},clear(){},leaveGoalChapter:vi.fn(()=>events.push('goal-exit')),
      takeConfirmedReturn:vi.fn(()=>options.goalTarget)};
    const view={...pageDefinition,data:{...pageDefinition.data,chapter,entry:options.entry??{kind:'detail'},
      reviewVisible:options.reviewVisible!==false,contractVisible:options.contractVisible!==false},
      focusedStory:options.focusedStory,lastConfirmedCase:caseId,
      screen:{select:vi.fn(()=>events.push('focus-progress')),open:vi.fn(()=>events.push('goal-return'))},
      selectComponent:vi.fn(id=>id==='#family-review'?options.unmounted?undefined:mounted:
        id==='#understanding-goal'?goal:undefined),
      closeSavedSummary(){events.push('close-summary');},
      setData(patch,done){events.push('navigate:'+patch.chapter);this.data={...this.data,...patch};done?.();}
    };
    const go=value=>view.showChapter({currentTarget:{dataset:{chapter:value}}});
    return {view,events,mounted,goal,go};
  }
  it.each(['','story','goal','plan','alliance','contract'])('review to %j: notify exactly once before navigation',async next=>{
    const f=await host('review');f.go(next);
    expect(f.events).toEqual(['review-exit','close-summary','navigate:'+next]);
    expect(f.mounted.returnToReviewChoices).toHaveBeenCalledTimes(1);
    expect(f.view.data.chapter).toBe(next);
  });
  it('notifies before existing focusedStory early navigation',async()=>{
    const f=await host('review',{focusedStory:true});f.go('');
    expect(f.events).toEqual(['review-exit','close-summary','focus-progress']);
    expect(f.mounted.returnToReviewChoices).toHaveBeenCalledTimes(1);
    expect(f.view.screen.select).toHaveBeenCalledWith('progress');
  });
  it.each(['review','__proto__','toString','forbidden',undefined,3])('staying or invalid target %j does not withdraw review',async next=>{
    const f=await host('review');f.go(next);
    expect(f.mounted.returnToReviewChoices).not.toHaveBeenCalled();
    expect(f.events).toEqual(next==='review'?['close-summary','navigate:review']:[]);
    expect(f.view.data.chapter).toBe('review');
  });
  it.each([
    {next:'contract',options:{contractVisible:false}},
    {next:'review',options:{reviewVisible:false}},
    {next:'',options:{entry:{kind:'current'}}},
    {next:'',options:{entry:{kind:'detail',focusUnderstanding:true}}},
  ])('does not notify or navigate for original invalid/hidden/non-detail target %#',async({next,options})=>{
    const f=await host('review',options);f.go(next);
    expect(f.mounted.returnToReviewChoices).not.toHaveBeenCalled();
    expect(f.view.selectComponent).not.toHaveBeenCalled();expect(f.events).toEqual([]);
    expect(f.view.data.chapter).toBe('review');
  });
  it.each(['story','alliance','contract','plan',''])('normal exit of different chapter %j does not notify review',async current=>{
    const f=await host(current);f.go('review');
    expect(f.mounted.returnToReviewChoices).not.toHaveBeenCalled();
    expect(f.events).toEqual(['close-summary','navigate:review']);
  });
  it('preserves old goal notification, confirmed return, and missing review mount navigation',async()=>{
    const target={caseId,version:locator.version};
    const f=await host('goal',{goalTarget:target});f.go('');
    expect(f.events).toEqual(['goal-exit','close-summary','goal-return']);
    expect(f.goal.leaveGoalChapter).toHaveBeenCalledTimes(1);expect(f.goal.takeConfirmedReturn).toHaveBeenCalledTimes(1);
    expect(f.view.screen.open).toHaveBeenCalledWith(target);expect(f.mounted.returnToReviewChoices).not.toHaveBeenCalled();
    vi.resetModules();
    const missing=await host('review',{unmounted:true});missing.go('');
    expect(missing.events).toEqual(['close-summary','navigate:']);
    expect(missing.view.data.chapter).toBe('');expect(missing.mounted.returnToReviewChoices).not.toHaveBeenCalled();
  });
});
