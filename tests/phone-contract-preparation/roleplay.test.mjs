import { expect, it, vi } from 'vitest';
import { caseId, date, family, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { assessmentNode } from '../family-entry/assessment-fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { createRoleplay } from '../../apps/miniprogram/pages/phone-contract-preparation/roleplay';

const sessionId = 'f0000000-0000-4000-8000-000000000010';
const firstTurnId = 'f0000000-0000-4000-8000-000000000011';
const secondTurnId = 'f0000000-0000-4000-8000-000000000012';
const referenceId = 'f0000000-0000-4000-8000-000000000013';
const professionalContentVersion = 'authorized-synthetic-v1';
const context = { ...testReadContext, phoneContractRead: true, phoneContractRoleplay: { professionalContentVersion } };
const locator = { caseId, version: overview.version };
const basePath = '/api/v1/cases/' + caseId + '/digital-use/roleplays';
const session = { id: sessionId, caseId, familyId: family, actorPersonId: person, status: 'OPEN',
  simulationRole: 'ADULT_PLAYS_CHILD_AI_SIMULATES_PARENT', scenePackageVersion: 'v1', professionalContentVersion,
  compliancePolicyRef: 'synthetic', adapterRef: 'synthetic', selectedTurnId: null, revision: 1,
  createdAt: date, completedAt: null };

function fixture({ approved = true, hold = false, turnResults = [], roleplayContext, entryOverride, actorOverrides = {}, readFault, selectOutcome, nodeOverride, selectReceiptOverride, writeFault, selectWire, selectNativeFailure, selectPending, selectNativeThrow, localSelectFailure, independentHistoryAfterLocalReject, selectNoCommit, otherWriteWire, afterBusiness, commits=[], initialRevision=1, concurrentProgress, preReadProgress, commandHoldReason, turnSource, turnIdForRound } = {}) {
  const { transport: actor } = scenario({ '/api/v1/cases': [200, { items: [{ ...overview, status: 'OPEN' }] }], ...actorOverrides });
  let nodeStatus = 'IN_PROGRESS';
  let nodeRevision = initialRevision;
  const calls = [];
  const selections = [];
  let selected;
  let releaseSelect;
  let selectAborts = 0;
  const entryReads = [];
  const turns = [];
  const views = [];
  let turnRequest = 0;
  const roleplay = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      let statusCode = 200;
      let payload;
      let responseHeaders;
      if (options.method === 'GET') {
        if(preReadProgress?.(path,nodeRevision))nodeRevision++;
        const completed = nodeStatus === 'COMPLETED';
        if (path === basePath + '/entry') {
          const url = new URL(options.url);
          const knownSession = url.searchParams.get('sessionId');
          entryReads.push({ sessionId: knownSession, method: options.method, body: options.data, authorization: options.header.Authorization });
          const common = { caseId, caseVersion: locator.version, nodeCode: 'A4003', scenePackageVersion: 'v1', nodeRevision };
          if (completed) payload = { ...common, kind: 'HISTORY', reference: { artifactId: referenceId, revision: 1, roundNumber: selected.roundNumber, professionalContentVersion } };
          else if (roleplayContext && !roleplayContext.phoneContractRoleplay) { statusCode = 409; payload = { code: 'PHONE_USE_CONTRACT_PACKAGE_DRIFT', message: 'synthetic authority changed' }; }
          else if (!approved) payload = { ...common, kind: 'HOLD', reasonCode: 'PROFESSIONAL_CONTENT_UNAVAILABLE' };
          else payload = knownSession ? { ...common, kind: 'READY', mode: 'RESUME', professionalContentVersion, session: { id: knownSession, revision: 1 } }
            : { ...common, kind: 'READY', mode: 'START', professionalContentVersion };
          if (entryOverride) {
            const override = entryOverride({ statusCode, payload, knownSession, reads: entryReads.length, writes: calls.length });
            ({ statusCode, payload, header: responseHeaders } = override);
            if (override.failure) {
              queueMicrotask(() => options.fail({ errMsg: override.failure }));
              return { abort() {} };
            }
          }
        } else payload = { ...assessmentNode, node: { ...assessmentNode.node, nodeCode: 'A4003', sourceNodeCode: 'A4003',
          status: nodeStatus, revision: nodeRevision, outputRefs: completed ? [{ type: 'SCENE_ARTIFACT', id: referenceId }] : [] }, artifacts: completed ? [{
          id: referenceId, type: 'PHONE_USE_ROLEPLAY_SELECTION', schemaVersion: 'v1', sourceNodeCode: 'A4003',
          revision: 1, data: { actorPersonId: person, provenance: 'SIMULATION', professionalContentVersion,
            roleplaySessionId: sessionId, selectedTurnId: selected.id, roundNumber: selected.roundNumber },
          sourceRefs: [], createdAt: date,
        }] : [] };
        if (path !== basePath + '/entry' && nodeOverride) payload = nodeOverride(payload);
      } else {
        const body = JSON.parse(options.data);
        if(concurrentProgress?.(path,body)) nodeRevision++;
        calls.push([path, body, options.header['Idempotency-Key']]);
        const wire = otherWriteWire?.(path, body);
        if(wire){queueMicrotask(()=>options.success(wire));return{abort(){}};}
        const fault = writeFault?.(path, body);
        if (fault) {
          queueMicrotask(() => options.fail({ errMsg: fault }));
          return { abort() {} };
        }
        if (path === basePath && (typeof hold === 'function' ? hold() : hold && calls.length === 1)) {
          payload = { kind: 'HOLD', nodeCode: 'A4003', status: 'IN_PROGRESS', nodeRevision: ++nodeRevision, reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' };
        } else if (path === basePath) {
          statusCode = 201;
          payload = session;
        } else if (path.endsWith('/turns')) {
          const outcome = turnResults[turnRequest++] ?? 'ok';
          if (outcome === 'network') {
            queueMicrotask(() => options.fail({ errMsg: 'request:fail synthetic disconnect' }));
            return { abort() {} };
          }
          if (outcome === 'hold') {
            payload = { kind: 'HOLD', nodeCode: 'A4003', status: 'IN_PROGRESS', nodeRevision: ++nodeRevision, reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' };
          } else {
            statusCode = 201;
            payload = {
              id: turnIdForRound?.(turns.length+1) ?? (turns.length ? secondTurnId : firstTurnId), sessionId, roundNumber: turns.length + 1,
              simulatedChildInput: body.simulatedChildInput, simulatedParentOutput: '合成服务端回复 ' + (turns.length + 1),
              provenance: 'SIMULATION', modelRef: 'synthetic-model', promptVersionRef: 'synthetic-prompt',
              ...turnSource?.(turns.length+1),
              userRating: null, createdAt: date,
            };
            turns.push(payload);
          }
        } else if (path.endsWith('/rate')) {
          const i = turns.findIndex(turn=>turn.id===body.turnId);
          turns[i] = { ...turns[i], userRating: body.rating };
          payload = turns[i];
        } else {
          if (selectOutcome === 'drop-uncommitted') {
            queueMicrotask(() => options.fail({ errMsg: 'request:fail synthetic response drop' }));
            return { abort() {} };
          }
          if (selectOutcome === 'hold' && calls.filter(call=>call[0].endsWith('/select')).length===1) {
            payload = {kind:'HOLD',nodeCode:'A4003',status:'IN_PROGRESS',nodeRevision:++nodeRevision,reasonCode:commandHoldReason??'DOWNSTREAM_AI_UNAVAILABLE'};
            queueMicrotask(() => options.success({statusCode:200,data:JSON.stringify(payload),header:{'content-type':'application/json'}}));
            return {abort(){}};
          }
          if (!selectNoCommit) {
            selected = turns.find(turn=>turn.id===body.turnId);
            nodeStatus = 'COMPLETED'; nodeRevision++;
          }
          payload = { session: { ...session, status: 'COMPLETED', completedAt: date, selectedTurnId: body.turnId,
            revision: 2 }, selectedTurn: turns.find(turn=>turn.id===body.turnId) };
          if (selectReceiptOverride) payload = selectReceiptOverride(payload);
          if (selectOutcome === 'server-error') {
            statusCode=500;payload={code:'INTERNAL_ERROR',message:'synthetic response error'};
          }
          if (selectOutcome === 'drop') {
            queueMicrotask(() => options.fail({ errMsg: 'request:fail synthetic response drop' }));
            return { abort() {} };
          }
          if (selectNativeThrow) throw new Error('synthetic platform handoff exception');
          if (selectNativeFailure) {
            queueMicrotask(()=>options.fail({errMsg:selectNativeFailure}));
            return {abort(){}};
          }
          if (selectWire || selectPending) {
            const wire=selectWire?.(payload) ?? {statusCode,data:JSON.stringify(payload),header:{'content-type':'application/json'}};
            if (selectPending) releaseSelect=()=>options.success(wire);
            else queueMicrotask(()=>options.success(wire));
            return {abort(){selectAborts++;}};
          }
        }
      }
      if (options.method === 'POST') {
        commits.push({path:path.split('/').at(-1),statusCode,round:payload?.roundNumber,branch:payload?.kind??payload?.status??null,nodeRevision});
        const override=afterBusiness?.({path:path.split('/').at(-1),statusCode,payload,nodeRevision,commit:commits.length});
        if(override){queueMicrotask(()=>options.success(override));return{abort(){}};}
      }
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(payload),
        header: responseHeaders ?? { 'content-type': 'application/json', ...(path === basePath + '/entry' ? { 'Cache-Control': 'private, no-store' } : {}) } }));
      return { abort() {} };
    },
  } });
  const readRequests = [];
  const transport = { request(path, method, options) {
    if (method === 'get') {
      readRequests.push([path, options.query?.sessionId ?? null]);
      const fault = readFault?.(path, options);
      if (fault) return createTransport({ baseUrl:'https://fixture.invalid', platform:{ request(native) {
        queueMicrotask(() => fault.failure ? native.fail({errMsg:fault.failure}) : native.success({statusCode:fault.statusCode,data:JSON.stringify(fault.payload),header:fault.header??{'content-type':'application/json','Cache-Control':'private, no-store'}}));
        return {abort(){}};
      }}}).request(path, method, options);
    }
    if (method==='post' && path.endsWith('/select')) {
      // This is a test observer of the real public Transport boundary; never
      // inject a TransportResult. Preserve/forward the controller's callback.
      const callback=options.onWriteDispatch, before=calls.filter(c=>c[0].endsWith('/select')).length;
      const observed={controllerObserver:typeof callback==='function',handoff:0,native:0};
      const params=localSelectFailure==='invalid'?{id:caseId}:options.pathParams;
      const cancelled=localSelectFailure==='cancelled'?createRequestOwner():undefined;
      cancelled?.cancel();
      return roleplay.request(path,method,{...options,pathParams:params,
        ...(cancelled?{signal:cancelled.signal}:{}),
        ...(selectPending==='timeout'?{timeoutMs:8}:{}),
        onWriteDispatch:()=>{observed.handoff++;callback?.();}
      }).then(result=>{
        observed.kind=result.kind;observed.status=result.status;
        observed.native=calls.filter(c=>c[0].endsWith('/select')).length-before;selections.push(observed);
        // A separate current authorized reference can become visible even
        // though the attempted local SELECT never reached the platform.
        if (localSelectFailure && independentHistoryAfterLocalReject) {
          selected=turns.find(turn=>turn.id===options.body.turnId);nodeStatus='COMPLETED';nodeRevision++;
        }
        return result;
      });
    }
    return (path.includes('/scene/nodes/') || path.includes('/digital-use/roleplays') ? roleplay : actor)
      .request(path, method, options);
  } };
  const owner = createRequestOwner();
  const current = roleplayContext ?? (approved ? context : { ...testReadContext, phoneContractRead: true });
  const build = requestOwner => createRoleplay(transport, current, locator, view => views.push(view),
    async () => 'synthetic-key-' + calls.length, requestOwner.signal);
  return { actions: build(owner), reopen: () => build(createRequestOwner()).open(), calls, views, owner, transport, entryReads, readRequests, selections, releaseSelect:()=>releaseSelect?.(), selectAborts:()=>selectAborts };
}

it('starts, sends two simulated turns, rates a server reply and saves the selected simulation', async () => {
  const { actions, calls, views, reopen } = fixture();
  await actions.open();
  expect(views.at(-1)).toEqual({ kind: 'ready' });
  expect(calls).toHaveLength(0);
  await actions.act({ kind: 'start' });
  await actions.act({ kind: 'turn', text: '合成第一轮' });
  await actions.act({ kind: 'turn', text: '合成第二轮' });
  await actions.act({ kind: 'rate', turnId: firstTurnId, rating: 4 });
  expect(views.at(-1)).toMatchObject({ kind: 'open', turns: [{ userRating: 4 }, { userRating: null }] });
  await actions.act({ kind: 'select', turnId: firstTurnId });
  expect(calls.map(([path]) => path.split('/').at(-1))).toEqual(['roleplays', 'turns', 'turns', 'rate', 'select']);
  expect(calls[0][1]).toEqual({ expectedCaseVersion: locator.version, professionalContentVersion });
  expect(views.at(-1)).toMatchObject({ kind: 'saved', selected: { id: firstTurnId, simulatedParentOutput: '合成服务端回复 1' } });
  await reopen();
  expect(views.at(-1)).toEqual({ kind: 'saved-reference', version: professionalContentVersion, round: 1 });
  expect(calls).toHaveLength(5);
});

it('shows a recoverable service HOLD and does not create sessions of its own without professional approval', async () => {
  const ready = fixture({ hold: true });
  await ready.actions.open();
  await ready.actions.act({ kind: 'start' });
  expect(ready.views.at(-1)).toEqual({ kind: 'hold', reason: 'DOWNSTREAM_AI_UNAVAILABLE', canResume: true, pendingLabel:'待重试：开始本次模拟练习。' });
  await ready.actions.retry();
  expect(ready.views.at(-1)).toMatchObject({ kind: 'open', turns: [] });
  ready.owner.cancel();
  await ready.actions.act({ kind: 'turn', text: '离开之后' });
  expect(ready.calls).toHaveLength(2);
  const unavailable = fixture({ approved: false });
  await unavailable.actions.open();
  await unavailable.actions.act({ kind: 'start' });
  await unavailable.actions.retry();
  expect(unavailable.views.at(-1)).toEqual({ kind: 'hold', reason: 'PROFESSIONAL_CONTENT_UNAVAILABLE', canResume: false });
  expect(unavailable.calls).toEqual([]);
});

async function mountPanel(transport, panelContext = context) {
  vi.resetModules();
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues: options => options.success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/phone-contract-preparation/index');
  const panel = {
    ...registration.methods,
    data: structuredClone(registration.data),
    setData(update) { Object.assign(this.data, update); },
  };
  panel.configure(transport, panelContext, locator);
  return panel;
}

it('keeps verified turns and pending input across a second-turn HOLD and resumes the same round only on explicit retry', async () => {
  try {
    const { transport, calls } = fixture({ turnResults: ['ok', 'hold', 'hold', 'ok'] });
    const panel = await mountPanel(transport);
    await panel.openRoleplay();
    expect(panel.data.practice).toEqual({ kind: 'ready' });

    panel.startPractice();
    await vi.waitFor(() => expect(panel.data.practice.kind).toBe('open'));
    expect(calls.map(([path]) => path.split('/').at(-1))).toEqual(['roleplays']);

    panel.updatePracticeInput({ detail: { value: '合成第一轮' } });
    await panel.submitPracticeTurn();
    expect(panel.data.practice.turns.map(turn => ({ id: turn.id, roundNumber: turn.roundNumber,
      simulatedChildInput: turn.simulatedChildInput, simulatedParentOutput: turn.simulatedParentOutput,
      provenance: turn.provenance }))).toEqual([{
      id: firstTurnId, roundNumber: 1, simulatedChildInput: '合成第一轮',
      simulatedParentOutput: '合成服务端回复 1', provenance: 'SIMULATION',
    }]);
    expect(panel.data.practiceInput).toBe('');

    panel.updatePracticeInput({ detail: { value: '合成第二轮' } });
    await panel.submitPracticeTurn();
    expect(panel.data.practice).toMatchObject({
      kind: 'hold', reason: 'DOWNSTREAM_AI_UNAVAILABLE', canResume: true,
      version: professionalContentVersion, pending: '合成第二轮',
    });
    expect(panel.data.practice.turns).toHaveLength(1);
    expect(panel.data.practice.turns[0]).toMatchObject({ id: firstTurnId, roundNumber: 1,
      simulatedParentOutput: '合成服务端回复 1', provenance: 'SIMULATION' });
    expect(panel.data.practiceInput).toBe('合成第二轮');
    expect(calls).toHaveLength(3);
    expect(calls[2][1]).toEqual({ expectedCaseVersion: locator.version,
      expectedSessionRevision: 1, simulatedChildInput: '合成第二轮' });
    await Promise.resolve();
    expect(calls).toHaveLength(3);

    await panel.retryPractice();
    expect(panel.data.practice).toMatchObject({ kind: 'hold', reason: 'DOWNSTREAM_AI_UNAVAILABLE',
      canResume: true, pending: '合成第二轮' });
    expect(panel.data.practice.turns).toHaveLength(1);
    expect(panel.data.practiceInput).toBe('合成第二轮');
    expect(calls).toHaveLength(4);
    expect(calls[3][1]).toEqual({ expectedCaseVersion: locator.version,
      expectedSessionRevision: 1, simulatedChildInput: '合成第二轮' });

    await Promise.all([panel.retryPractice(), panel.retryPractice()]);
    expect(panel.data.practice).toMatchObject({ kind: 'open', version: professionalContentVersion });
    expect(panel.data.practice.turns.map(turn => ({ id: turn.id, roundNumber: turn.roundNumber,
      simulatedChildInput: turn.simulatedChildInput, simulatedParentOutput: turn.simulatedParentOutput,
      provenance: turn.provenance }))).toEqual([
      { id: firstTurnId, roundNumber: 1, simulatedChildInput: '合成第一轮',
        simulatedParentOutput: '合成服务端回复 1', provenance: 'SIMULATION' },
      { id: secondTurnId, roundNumber: 2, simulatedChildInput: '合成第二轮',
        simulatedParentOutput: '合成服务端回复 2', provenance: 'SIMULATION' },
    ]);
    expect(panel.data.practiceInput).toBe('');
    expect(calls).toHaveLength(5);
    expect(calls[4][1]).toEqual({ expectedCaseVersion: locator.version,
      expectedSessionRevision: 1, simulatedChildInput: '合成第二轮' });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps an unresolved retry unconfirmed without resending or clearing the pending input', async () => {
  try {
    const { transport, calls } = fixture({ turnResults: ['ok', 'hold', 'network'] });
    const panel = await mountPanel(transport);
    await panel.openRoleplay();
    panel.startPractice();
    await vi.waitFor(() => expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({ detail: { value: '合成第一轮' } });
    await panel.submitPracticeTurn();
    panel.updatePracticeInput({ detail: { value: '合成第二轮' } });
    await panel.submitPracticeTurn();
    expect(panel.data.practice).toMatchObject({ kind: 'hold', pending: '合成第二轮' });
    expect(panel.data.practiceInput).toBe('合成第二轮');

    await panel.retryPractice();
    expect(panel.data.practice).toEqual({ kind: 'unconfirmed' });
    expect(panel.data.practiceInput).toBe('合成第二轮');
    expect(calls).toHaveLength(4);
    await panel.retryPractice();
    expect(panel.data.practice).toEqual({ kind: 'unconfirmed' });
    expect(panel.data.practiceInput).toBe('合成第二轮');
    expect(calls).toHaveLength(4);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('sends no held-turn retry after the approved roleplay version is withdrawn', async () => {
  const mutableContext = { ...testReadContext, phoneContractRead: true,
    phoneContractRoleplay: { professionalContentVersion } };
  const { actions, calls, views } = fixture({
    turnResults: ['ok', 'hold'], roleplayContext: mutableContext,
  });
  await actions.open();
  await actions.act({ kind: 'start' });
  await actions.act({ kind: 'turn', text: '合成第一轮' });
  await actions.act({ kind: 'turn', text: '合成第二轮' });
  expect(views.at(-1)).toMatchObject({ kind: 'hold', pending: '合成第二轮' });
  mutableContext.phoneContractRoleplay = undefined;
  await actions.retry();
  expect(views.at(-1)).toEqual({ kind: 'unavailable' });
  await actions.retry();
  expect(calls).toHaveLength(3);
});

it('does not let a late old-practice receipt clear a new practice draft or replace its view', async () => {
  try {
    const base = fixture();
    let deferNextTurn = false;
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const transport = {
      request(path, method, options) {
        if (deferNextTurn && path.endsWith('/turns')) {
          deferNextTurn = false;
          const pending = base.transport.request(path, method, { ...options, signal: undefined });
          return held.then(() => pending);
        }
        return base.transport.request(path, method, options);
      },
    };
    const panel = await mountPanel(transport);
    await panel.openRoleplay();
    panel.startPractice();
    await vi.waitFor(() => expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({ detail: { value: '旧练习第一轮' } });
    await panel.submitPracticeTurn();
    panel.updatePracticeInput({ detail: { value: '旧练习第二轮' } });
    deferNextTurn = true;
    const oldSend = panel.submitPracticeTurn();
    await vi.waitFor(() => expect(base.calls).toHaveLength(3));

    panel.closePreparation();
    expect(panel.data).toMatchObject({ view: { kind: 'ready' },
      practice: { kind: 'unavailable' }, practiceInput: '' });
    await panel.openRoleplay();
    panel.startPractice();
    await vi.waitFor(() => expect(panel.data.practice.kind).toBe('open'));
    expect(panel.data.practice.turns).toEqual([]);
    panel.updatePracticeInput({ detail: { value: '新练习草稿' } });

    release();
    await oldSend;
    expect(panel.data.practice).toMatchObject({ kind: 'open', turns: [] });
    expect(panel.data.practiceInput).toBe('新练习草稿');
    expect(base.calls).toHaveLength(4);
    expect(base.calls[2][1].simulatedChildInput).toBe('旧练习第二轮');
    expect(base.calls[3][1]).toEqual({ expectedCaseVersion: locator.version,
      professionalContentVersion });
  } finally {
    vi.unstubAllGlobals();
  }
});

// T105: the ordinary host passes no approved version or session. An explicit
// server START must be used, and entering the panel itself writes nothing.
it('T105 ordinary parent opens the registered A4003 panel without an injected version, then explicitly starts', async () => {
  try {
    const { transport, calls, entryReads } = fixture();
    const panel = await mountPanel(transport, { ...testReadContext });
    await panel.openRoleplay();
    expect(panel.data.practice).toEqual({ kind: 'ready' });
    expect(calls).toEqual([]);
    expect(entryReads).toEqual([{ sessionId: null, method: 'GET', body: undefined, authorization: 'Bearer ' + testReadContext.bearerToken }]);
    panel.startPractice();
    await vi.waitFor(() => expect(panel.data.practice.kind).toBe('open'));
    expect(entryReads).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0][1]).toEqual({ expectedCaseVersion: locator.version, professionalContentVersion });
    expect(calls[0][2]).toBeTruthy();
  } finally { vi.unstubAllGlobals(); }
});

const ordinaryContext = { ...testReadContext };
function changedEntry(change) { return ({ statusCode, payload }) => ({ statusCode, payload: change(payload) }); }

it.each(['PROFESSIONAL_CONTENT_UNAVAILABLE','DOWNSTREAM_AI_UNAVAILABLE'])('T105 initial %s is read-only HOLD; checking again never starts a session', async reasonCode => {
  try {
    let ready = false;
    const actual = fixture({ entryOverride: ({ statusCode, payload }) => ({ statusCode, payload: ready ? payload : {
      caseId, caseVersion: locator.version, nodeCode: 'A4003', scenePackageVersion: 'v1', nodeRevision: payload.nodeRevision, kind: 'HOLD', reasonCode,
    } }) });
    const panel = await mountPanel(actual.transport, ordinaryContext);
    await panel.openRoleplay();
    expect(panel.data.practice).toEqual({ kind: 'hold', reason: reasonCode, canResume: false });
    panel.startPractice(); await panel.retryPractice(); await panel.refreshPractice();
    expect(actual.calls).toHaveLength(0);
    ready = true;
    await panel.refreshPractice();
    expect(panel.data.practice).toEqual({ kind: 'ready' });
    expect(actual.calls).toHaveLength(0);
  } finally { vi.unstubAllGlobals(); }
});

it.each([
  ['different Case', p => ({ ...p, caseId: 'f0000000-0000-4000-8000-000000000099' })],
  ['different case version', p => ({ ...p, caseVersion: p.caseVersion + 1 })],
  ['different node revision', p => ({ ...p, nodeRevision: p.nodeRevision + 1 })],
  ['wrong package', p => ({ ...p, scenePackageVersion: 'other' })],
  ['unknown open session pointer', p => ({ ...p, mode: 'RESUME', session: { id: sessionId, revision: 1 } })],
])('T105 initial %s refuses all practice writes', async (_name, change) => {
  try {
    const actual = fixture({ entryOverride: changedEntry(change) });
    const panel = await mountPanel(actual.transport, ordinaryContext);
    await panel.openRoleplay();
    expect(panel.data.practice).toEqual({ kind: 'unavailable' });
    panel.startPractice(); await panel.retryPractice(); await panel.resumePractice();
    expect(actual.calls).toHaveLength(0);
  } finally { vi.unstubAllGlobals(); }
});

it.each([401,403,404,409,422,500])('T105 actual declared HTTP %i does not expose a start or convert error to HOLD', async statusCode => {
  try {
    const actual = fixture({ entryOverride: () => ({ statusCode, payload: { code: ({401:'UNAUTHENTICATED',403:'FORBIDDEN',404:'CASE_NOT_FOUND',409:'STALE_CASE_VERSION',422:'VALIDATION_ERROR',500:'INTERNAL_ERROR'})[statusCode], message: 'synthetic service response' } }) });
    const panel = await mountPanel(actual.transport, ordinaryContext);
    await panel.openRoleplay();
    expect(panel.data.practice).toEqual({ kind: 'unavailable' });
    panel.startPractice(); await panel.retryPractice();
    expect(actual.calls).toHaveLength(0);
  } finally { vi.unstubAllGlobals(); }
});

it('T105 minor or a different signed-in person never queries adult capability', async () => {
  try {
    for (const profile of [{ ageBand:'MINOR', minorMode:true },{ ageBand:'ADULT', minorMode:false }]) {
      const actual = fixture({ actorOverrides: { '/api/v1/me': [200, { account: { id: testReadContext.accountId, createdAt: date, status:'ACTIVE' }, person: {
        id: profile.minorMode ? person : 'f0000000-0000-4000-8000-000000000099', createdAt: date,
        profile: { ...profile, verifiedSource:'SELF_STATEMENT' },
      } }] } });
      const panel = await mountPanel(actual.transport, ordinaryContext);
      await panel.openRoleplay();
      expect(panel.data.practice).toEqual({kind:'unavailable'});
      panel.startPractice(); await panel.retryPractice();
      expect(actual.entryReads).toHaveLength(0); expect(actual.calls).toHaveLength(0);
      panel.clear();
    }
  } finally { vi.unstubAllGlobals(); }
});

it('T105 a published version change between reading START and clicking it cannot dispatch the previous version', async () => {
  try {
    const actual = fixture({ entryOverride: ({ statusCode, payload, reads }) => ({ statusCode, payload: reads === 1 ? payload : { ...payload, professionalContentVersion:'authorized-synthetic-v2' } }) });
    const panel = await mountPanel(actual.transport, ordinaryContext);
    await panel.openRoleplay(); expect(panel.data.practice.kind).toBe('ready');
    panel.startPractice(); await vi.waitFor(() => expect(panel.data.practice.kind).toBe('unavailable'));
    expect(actual.calls).toHaveLength(0); expect(actual.entryReads).toHaveLength(2);
  } finally { vi.unstubAllGlobals(); }
});

it('T105 ordinary parent uses the same verified session on hot continue; cold completed HISTORY is a read-only reference', async () => {
  try {
    const actual = fixture();
    const panel = await mountPanel(actual.transport, ordinaryContext);
    await panel.openRoleplay(); panel.startPractice(); await vi.waitFor(() => expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({ detail:{value:'合成第一轮'} }); await panel.submitPracticeTurn();
    panel.updatePracticeInput({ detail:{value:'合成未发送第二轮'} });
    const before = actual.calls.length;
    await panel.openRoleplay(); // visible same-panel menu must not create or discard the current session
    expect(panel.data.practice).toMatchObject({kind:'resume',turns:[{id:firstTurnId,roundNumber:1}]});
    await panel.resumePractice();
    await panel.refreshPractice();
    expect(panel.data.practice).toMatchObject({kind:'resume',turns:[{id:firstTurnId,roundNumber:1}]});
    expect(panel.data.practiceInput).toBe('合成未发送第二轮');
    await panel.resumePractice();
    expect(panel.data.practice).toMatchObject({kind:'open',turns:[{id:firstTurnId,roundNumber:1}]});
    expect(actual.calls).toHaveLength(before);
    await panel.submitPracticeTurn();
    expect(panel.data.practiceInput).toBe('');
    panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});
    await vi.waitFor(() => expect(panel.data.practice.turns[0].userRating).toBe(4));
    panel.selectPractice({currentTarget:{dataset:{turnId:firstTurnId}}});
    await vi.waitFor(() => expect(panel.data.practice.kind).toBe('saved'));
    expect(actual.calls.map(([path])=>path.split('/').at(-1))).toEqual(['roleplays','turns','turns','rate','select']);
    expect(actual.entryReads.slice(0,2).every(read=>read.sessionId===null)).toBe(true);
    expect(actual.entryReads.slice(2).every(read=>read.sessionId===sessionId)).toBe(true);
    panel.clear();
    const cold = await mountPanel(actual.transport, ordinaryContext);
    await cold.openRoleplay();
    expect(cold.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
    cold.startPractice(); await cold.resumePractice(); await cold.retryPractice();
    expect(actual.calls).toHaveLength(5); expect(actual.entryReads.at(-1).sessionId).toBe(null);
  } finally { vi.unstubAllGlobals(); }
});

it.each([
  ['wrong session', p=>({...p,session:{...p.session,id:'f0000000-0000-4000-8000-000000000099'}})],
  ['wrong revision', p=>({...p,session:{...p.session,revision:p.session.revision+1}})],
  ['wrong version', p=>({...p,professionalContentVersion:'authorized-synthetic-v2'})],
  ['returned START to known-session query', p=>{const {session,...rest}=p;return {...rest,mode:'START'};}],
])('T105 known session with %s cannot send or reopen; old private draft disappears',async (_name,change)=>{
  try {
    let changed=false;
    const actual=fixture({entryOverride:({statusCode,payload,knownSession})=>({statusCode,payload:changed&&knownSession?change(payload):payload})});
    const panel=await mountPanel(actual.transport,ordinaryContext);
    await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({detail:{value:'合成第一轮'}});await panel.submitPracticeTurn();
    panel.updatePracticeInput({detail:{value:'不应继续发送的本人旧草稿'}});changed=true;
    await panel.submitPracticeTurn();
    expect(panel.data.practice).toEqual({kind:'unavailable'});expect(panel.data.practiceInput).toBe('');
    expect(actual.calls).toHaveLength(2);
  } finally {vi.unstubAllGlobals();}
});

it('T105 preflight HOLD retains the exact round and expression without dispatch; repeat HOLD remains read-only until explicit recovery',async()=>{
  try {
    let hold=false;
    const actual=fixture({entryOverride:({statusCode,payload,knownSession})=>{
      if(!hold||!knownSession)return {statusCode,payload};
      const {kind,mode,session,professionalContentVersion,...common}=payload;
      return {statusCode,payload:{...common,kind:'HOLD',reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'}};
    }});
    const panel=await mountPanel(actual.transport,ordinaryContext);
    await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({detail:{value:'合成第一轮'}});await panel.submitPracticeTurn();
    panel.updatePracticeInput({detail:{value:'合成第二轮'}});hold=true;await panel.submitPracticeTurn();
    expect(panel.data.practice).toMatchObject({kind:'hold',canResume:true,pending:'合成第二轮',turns:[{id:firstTurnId}]});
    expect(actual.calls).toHaveLength(2);
    await panel.retryPractice();expect(actual.calls).toHaveLength(2);expect(panel.data.practice.turns).toHaveLength(1);
    hold=false;await panel.retryPractice();expect(actual.calls).toHaveLength(3);
    expect(panel.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,2]);expect(panel.data.practiceInput).toBe('');
  } finally{vi.unstubAllGlobals();}
});

it.each([
  ['artifact mismatch',r=>({...r,artifactId:'f0000000-0000-4000-8000-000000000099'})],
  ['artifact revision mismatch',r=>({...r,revision:r.revision+1})],
  ['round mismatch',r=>({...r,roundNumber:r.roundNumber+1})],
  ['professional version mismatch',r=>({...r,professionalContentVersion:'authorized-synthetic-v2'})],
])('T105 %s cannot convert selection or cold reentry into saved history',async(_name,change)=>{
  try {
    const actual=fixture({entryOverride:({statusCode,payload})=>({statusCode,payload:payload.kind==='HISTORY'?{...payload,reference:change(payload.reference)}:payload})});
    const panel=await mountPanel(actual.transport,ordinaryContext);
    await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    for(const text of ['合成第一轮','合成第二轮']){panel.updatePracticeInput({detail:{value:text}});await panel.submitPracticeTurn();}
    panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});await vi.waitFor(()=>expect(panel.data.practice.turns[0].userRating).toBe(4));
    panel.selectPractice({currentTarget:{dataset:{turnId:firstTurnId}}});await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unconfirmed'));
    expect(actual.calls).toHaveLength(5); panel.clear();
    const cold=await mountPanel(actual.transport,ordinaryContext);await cold.openRoleplay();
    expect(cold.data.practice.kind).toBe('unavailable');cold.startPractice();await cold.retryPractice();expect(actual.calls).toHaveLength(5);
  } finally{vi.unstubAllGlobals();}
});

// Audit 2: a preflight that never dispatched a write is distinct from an
// explicit service HOLD and from an uncertain outcome after a write.
const readFailure500 = {statusCode:500,payload:{code:'INTERNAL_ERROR',message:'synthetic transient read only'}};
const readFailureTimeout = {failure:'request:fail timeout'};
const entryRoute = '/api/v1/cases/{id}/digital-use/roleplays/entry';
async function auditFirstRound(actual, panelContext = ordinaryContext) {
  const panel = await mountPanel(actual.transport,panelContext);
  await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
  panel.updatePracticeInput({detail:{value:'第一轮合成'}});await panel.submitPracticeTurn();
  expect(panel.data.practice.turns).toMatchObject([{id:firstTurnId,roundNumber:1,provenance:'SIMULATION'}]);
  return panel;
}
function auditUnverifiedRead(panel, actual, expectedInput, writeCount) {
  expect(panel.data.practice).toEqual({kind:'read-pending'});
  expect(panel.data.practiceInput).toBe(expectedInput);
  expect(actual.calls).toHaveLength(writeCount);
}
it('A2-01 HOT_READ_500 preserves the precise hot session and unsent second expression across a read-only refresh',async()=>{
  try {
    let fail=false;
    const actual=fixture({entryOverride:o=>{if(fail&&o.knownSession){fail=false;return readFailure500;}return o;}});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'合成待输入二'}});
    fail=true;await panel.refreshPractice();auditUnverifiedRead(panel,actual,'合成待输入二',2);
    await panel.openRoleplay();expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    expect(panel.data.practice).toMatchObject({kind:'resume',turns:[{id:firstTurnId,roundNumber:1}]});
    expect(panel.data.practiceInput).toBe('合成待输入二');expect(actual.calls).toHaveLength(2);
    await panel.resumePractice();expect(panel.data.practice.kind).toBe('open');expect(actual.calls).toHaveLength(2);
    await panel.submitPracticeTurn();expect(panel.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,2]);expect(panel.data.practiceInput).toBe('');
  } finally{vi.unstubAllGlobals();}
});
it('A2-02 HOLD_EXPLICIT_VIEW rechecks the changed formal reason without dispatch, and recovered permission needs explicit retry',async()=>{
  try {
    let changed=false;
    const actual=fixture({turnResults:['ok','hold','ok'],entryOverride:o=>{
      if(!changed||!o.knownSession)return o;
      const {session,kind,mode,professionalContentVersion,...common}=o.payload;
      return {statusCode:200,payload:{...common,kind:'HOLD',reasonCode:'PROFESSIONAL_CONTENT_UNAVAILABLE'}};
    }});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'第二轮已获明确等待'}});await panel.submitPracticeTurn();
    const reads=actual.entryReads.length;changed=true;await panel.openRoleplay();
    expect(actual.entryReads).toHaveLength(reads+1);expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);expect(actual.calls).toHaveLength(3);
    expect(panel.data.practice).toMatchObject({kind:'hold',reason:'PROFESSIONAL_CONTENT_UNAVAILABLE',pending:'第二轮已获明确等待',turns:[{id:firstTurnId}],canResume:true});
    changed=false;await panel.openRoleplay();
    expect(panel.data.practice).toMatchObject({kind:'resume',pending:'第二轮已获明确等待',canRetry:true,turns:[{id:firstTurnId}]});expect(actual.calls).toHaveLength(3);
    await panel.retryPractice();expect(actual.calls).toHaveLength(4);expect(panel.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,2]);expect(panel.data.practiceInput).toBe('');
  }finally{vi.unstubAllGlobals();}
});
it('A2-01 HELD_RETRY_PREFLIGHT_500 preserves the pending expression and verified round, without repeating POST on mere read',async()=>{
  try{
    let fail=false;const actual=fixture({turnResults:['ok','hold','ok'],entryOverride:o=>{if(fail&&o.knownSession){fail=false;return readFailure500;}return o;}});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'第二轮已获明确等待'}});await panel.submitPracticeTurn();
    expect(panel.data.practice.kind).toBe('hold');fail=true;await panel.retryPractice();auditUnverifiedRead(panel,actual,'第二轮已获明确等待',3);
    await panel.retryPractice();expect(actual.calls).toHaveLength(3);
    await panel.openRoleplay();expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    expect(panel.data.practice).toMatchObject({kind:'resume',pending:'第二轮已获明确等待',canRetry:true,turns:[{id:firstTurnId}]});expect(actual.calls).toHaveLength(3);
    await panel.retryPractice();expect(actual.calls).toHaveLength(4);expect(panel.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,2]);
  }finally{vi.unstubAllGlobals();}
});

it.each([
  ['/api/v1/me',readFailure500], ['/api/v1/families/current',readFailureTimeout], ['/api/v1/cases',readFailure500],
  ['/api/v1/cases/{id}/scene/nodes/{nodeCode}',readFailureTimeout], ['/api/v1/cases/{id}/scene/nodes/{nodeCode}',{statusCode:200,payload:{}}], [entryRoute,readFailure500], [entryRoute,readFailureTimeout],
])('A2 scope: same-session pre-dispatch failure at %s preserves a private unsent round but never releases it before recheck',async(path,failure)=>{
  try{
    let armed=false;const actual=fixture({readFault:route=>{if(armed&&route===path){armed=false;return failure;}}});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'本人未发送的第二轮'}});
    armed=true;await panel.submitPracticeTurn();auditUnverifiedRead(panel,actual,'本人未发送的第二轮',2);
    await panel.refreshPractice();expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true,pending:'本人未发送的第二轮',turns:[{id:firstTurnId}]});
    expect(actual.calls).toHaveLength(2);await panel.retryPractice();expect(actual.calls).toHaveLength(3);
    expect(panel.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,2]);expect(panel.data.practiceInput).toBe('');
  }finally{vi.unstubAllGlobals();}
});
it.each(['refresh','open','resume','held-retry'])('A2 scope: actual invalid private response header during %s hides old private text and preserves the original recovery pointer',async(action)=>{
  try{
    let armed=false;const actual=fixture({turnResults:action==='held-retry'?['ok','hold','ok']:['ok','ok'],entryOverride:o=>{
      if(armed&&o.knownSession){armed=false;return {...o,header:{'content-type':'application/json'}};}return o;
    }});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'保存原有表达'}});
    if(action==='resume')await panel.refreshPractice();
    if(action==='held-retry')await panel.submitPracticeTurn();
    const before=actual.calls.length;armed=true;
    if(action==='resume')await panel.resumePractice();else if(action==='open')await panel.openRoleplay();else if(action==='held-retry')await panel.retryPractice();else await panel.refreshPractice();
    auditUnverifiedRead(panel,actual,'保存原有表达',before);
    await panel.refreshPractice();expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);expect(panel.data.practice).toMatchObject({kind:'resume',turns:[{id:firstTurnId}]});expect(actual.calls).toHaveLength(before);
    if(action==='held-retry'){expect(panel.data.practice.pending).toBe('保存原有表达');await panel.retryPractice();}
    else {await panel.resumePractice();expect(panel.data.practiceInput).toBe('保存原有表达');await panel.submitPracticeTurn();}
    expect(actual.calls).toHaveLength(before+1);expect(panel.data.practice.turns).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it.each([[401,'UNAUTHENTICATED'],[403,'FORBIDDEN'],[404,'CASE_NOT_FOUND'],[409,'STALE_CASE_VERSION'],[422,'VALIDATION_ERROR']])('A2 scope: genuine same-session HTTP %i rejection clears data instead of deferring an unauthorized retry',async(statusCode,code)=>{
  try{
    let armed=false;const actual=fixture({readFault:route=>armed&&route===entryRoute?{statusCode,payload:{code,message:'synthetic denial'}}:undefined});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'不再允许的旧表达'}});armed=true;
    await panel.submitPracticeTurn();expect(panel.data.practice).toEqual({kind:'unavailable'});expect(panel.data.practiceInput).toBe('');expect(actual.calls).toHaveLength(2);
    armed=false;await panel.openRoleplay();expect(actual.entryReads.at(-1).sessionId).toBe(null);expect(panel.data.practice.kind).toBe('ready');expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it.each([
  ['/api/v1/me',{statusCode:200,payload:{account:{id:testReadContext.accountId,createdAt:date,status:'ACTIVE'},person:{id:family,createdAt:date,profile:{ageBand:'ADULT',minorMode:false,verifiedSource:'SELF_STATEMENT'}}}}],
  ['/api/v1/families/current',{statusCode:200,payload:{id:person,createdAt:date,isManager:true}}],
  ['/api/v1/cases',{statusCode:200,payload:{items:[{...overview,status:'OPEN',version:locator.version+1}]}}],
  ['/api/v1/cases',{statusCode:200,payload:{items:[{...overview,status:'OPEN'},{...overview,id:family,status:'OPEN'}]}}],
])('A2 scope: authoritative mismatched or ambiguous subject at %s cannot retain old private progress',async(path,fault)=>{
  try{
    let armed=false;const actual=fixture({readFault:route=>armed&&route===path?fault:undefined});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'旧人旧案私有输入'}});armed=true;
    await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'unavailable'});expect(panel.data.practiceInput).toBe('');expect(actual.calls).toHaveLength(2);
    armed=false;await panel.openRoleplay();expect(actual.entryReads.at(-1).sessionId).toBe(null);expect(panel.data.practice.kind).toBe('ready');expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it.each(['callback','throw'])('A2 scope: local key generation %s failure before dispatch, recovers exactly the retained session by read and explicit retry',async(failure)=>{
  try{
    const actual=fixture();const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'尚未发送的原表达'}});
    let fail=true;vi.stubGlobal('wx',{getRandomValues:o=>{if(fail){if(failure==='throw')throw Error('synthetic local generator unavailable');o.fail();}else o.success({randomValues:new Uint8Array(16).buffer});}});
    await panel.submitPracticeTurn();auditUnverifiedRead(panel,actual,'尚未发送的原表达',2);
    fail=false;await panel.refreshPractice();expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true,pending:'尚未发送的原表达'});expect(actual.calls).toHaveLength(2);
    await panel.retryPractice();expect(actual.calls).toHaveLength(3);expect(panel.data.practiceInput).toBe('');
  }finally{vi.unstubAllGlobals();}
});
it('A2 scope: start command read failure before any session can only be restored to an explicitly available start',async()=>{
  try{
    let armed=false;const actual=fixture({entryOverride:o=>armed?readFailure500:o});const panel=await mountPanel(actual.transport,ordinaryContext);
    await panel.openRoleplay();expect(panel.data.practice.kind).toBe('ready');armed=true;panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('read-pending'));expect(actual.calls).toHaveLength(0);
    armed=false;await panel.refreshPractice();expect(panel.data.practice.kind).toBe('ready');expect(actual.calls).toHaveLength(0);panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));expect(actual.calls).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it.each(['rate','select'])('A2 scope: before %s, read failure retains known rounds and never dispatches that action without explicit retry',async(which)=>{
  try{
    let armed=false;const actual=fixture({entryOverride:o=>armed?readFailure500:o});const panel=await auditFirstRound(actual);
    panel.updatePracticeInput({detail:{value:'第二轮合成'}});await panel.submitPracticeTurn();
    if(which==='select'){panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});await vi.waitFor(()=>expect(panel.data.practice.turns[0].userRating).toBe(4));}
    const before=actual.calls.length;armed=true;
    if(which==='select')panel.selectPractice({currentTarget:{dataset:{turnId:firstTurnId}}});else panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('read-pending'));expect(actual.calls).toHaveLength(before);
    armed=false;await panel.refreshPractice();expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true,turns:[{id:firstTurnId},{id:secondTurnId}],pendingLabel:which==='select'?'待重试：保存第 1 轮作为模拟参考。':'待重试：第 1 轮评分 4 分。'});expect(actual.calls).toHaveLength(before);
    await panel.retryPractice();expect(actual.calls).toHaveLength(before+1);expect(actual.calls.at(-1)[0].split('/').at(-1)).toBe(which);expect(panel.data.practice.kind).toBe(which==='select'?'saved':'open');
  }finally{vi.unstubAllGlobals();}
});
it('A2 scope: after a dispatched uncertain turn, even a failed read and recovery cannot resurrect a retry',async()=>{
  try{
    const actual=fixture({turnResults:['ok','network'],entryOverride:o=>o.writes===3?readFailure500:o});const panel=await auditFirstRound(actual);
    panel.updatePracticeInput({detail:{value:'写后不确定的表达'}});await panel.submitPracticeTurn();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(panel.data.practiceInput).toBe('写后不确定的表达');const count=actual.calls.length;
    await panel.openRoleplay();await panel.refreshPractice();await panel.retryPractice();await panel.resumePractice();expect(actual.calls).toHaveLength(count);expect(panel.data.practice).toEqual({kind:'unconfirmed'});
  }finally{vi.unstubAllGlobals();}
});
it('A2 scope: switching local authority while preflight is suspended clears draft and never replays its old session',async()=>{
  try{
    const mutable={...ordinaryContext};let armed=false;const actual=fixture({readFault:route=>armed&&route===entryRoute?readFailure500:undefined});const panel=await auditFirstRound(actual,mutable);panel.updatePracticeInput({detail:{value:'旧范围草稿'}});
    armed=true;await panel.refreshPractice();auditUnverifiedRead(panel,actual,'旧范围草稿',2);mutable.personId=family;armed=false;
    await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'unavailable'});expect(panel.data.practiceInput).toBe('');expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});


it('A2 scope: losing write capability on a still-readable mounted binding clears the previous live private practice',async()=>{
  try{
    const mutable={...ordinaryContext,phoneContractRead:true};const actual=fixture();const panel=await auditFirstRound(actual,mutable);panel.updatePracticeInput({detail:{value:'本人原有私有草稿'}});mutable.readOnly=true;
    await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'unavailable'});expect(panel.data.practiceInput).toBe('');expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});

// F01: an actual SELECT and a lost acknowledgement are not the same
// receipt. Exact, presently lawful HISTORY may settle this reference only.
async function f01Rated(actual, panelContext = ordinaryContext) {
  const panel = await auditFirstRound(actual, panelContext);
  panel.updatePracticeInput({detail:{value:'第二轮合成'}});await panel.submitPracticeTurn();
  panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});
  await vi.waitFor(()=>expect(panel.data.practice.turns[0].userRating).toBe(4));
  return panel;
}
function f01Select(panel) { panel.selectPractice({currentTarget:{dataset:{turnId:firstTurnId}}}); }
it('F01 received SELECT is confirmed by the exact second HISTORY read after first eligibility read fails',async()=>{
  try{
    let historyAttempts=0;
    const actual=fixture({entryOverride:o=>o.payload.kind==='HISTORY'&&++historyAttempts===1?readFailure500:o});
    const panel=await f01Rated(actual);
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));
    expect(panel.data.practice.selected.id).toBe(firstTurnId);expect(historyAttempts).toBe(2);
    expect(actual.calls).toHaveLength(5);await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
    expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F01 lost SELECT response can settle ONLY the exact independently readable HISTORY reference',async()=>{
  try{
    const actual=fixture({selectOutcome:'drop'}),panel=await f01Rated(actual);
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1}));
    expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([['received','saved'],['drop','saved-reference']])('F01 %s SELECT needs actual same-panel read after history remains temporarily unavailable',async(outcome,expected)=>{
  try{
    let fault=true;
    const actual=fixture({selectOutcome:outcome,entryOverride:o=>fault&&o.payload.kind==='HISTORY'?readFailure500:o});
    const panel=await f01Rated(actual);panel.updatePracticeInput({detail:{value:'不应显示的旧草稿'}});
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    const count=actual.entryReads.length;await panel.refreshPractice();expect(actual.entryReads.length).toBe(count+1);expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true});
    fault=false;await panel.refreshPractice();expect(panel.data.practice.kind).toBe(expected);
    expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);expect(panel.data.practiceInput).toBe('');
    expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});

it.each([
  ['wrong selected session',a=>({...a,data:{...a.data,roleplaySessionId:referenceId}})],
  ['wrong selected turn',a=>({...a,data:{...a.data,selectedTurnId:secondTurnId}})],
  ['wrong actor',a=>({...a,data:{...a.data,actorPersonId:family}})],
  ['wrong provenance',a=>({...a,data:{...a.data,provenance:'SELF_STATEMENT'}})],
  ['wrong artifact revision',a=>({...a,revision:a.revision+1})],
  ['wrong round',a=>({...a,data:{...a.data,roundNumber:2}})],
  ['wrong professional version',a=>({...a,data:{...a.data,professionalContentVersion:'authorized-synthetic-v2'}})],
])('F01 %s in current authoritative node cannot settle a lost selection receipt',async(_label,wrong)=>{
  try{
    let corrupt=true;
    const actual=fixture({selectOutcome:'drop',nodeOverride:p=>corrupt&&p.artifacts.length?{...p,artifacts:p.artifacts.map(wrong)}:p});
    const panel=await f01Rated(actual);f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    const reads=actual.entryReads.length;
    await panel.refreshPractice();expect(actual.entryReads.length).toBe(reads+1);expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true});
    expect(actual.calls).toHaveLength(5);
    corrupt=false;await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
    expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([-1,1])('F01 different completion node revision (delta %s) cannot establish the earlier selection, even with matched reference',async(delta)=>{
  try{
    const actual=fixture({selectOutcome:'drop',
      nodeOverride:p=>p.artifacts.length?{...p,node:{...p.node,revision:p.node.revision+delta}}:p,
      entryOverride:o=>o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+delta}}:o});
    const panel=await f01Rated(actual);f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unconfirmed'));
    await panel.openRoleplay();expect(panel.data.practice.kind).toBe('unconfirmed');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['wrong selected turn',p=>({...p,session:{...p.session,selectedTurnId:secondTurnId}})],
 ['wrong receipt session',p=>({...p,session:{...p.session,id:referenceId}})],
 ['wrong receipt version',p=>({...p,session:{...p.session,professionalContentVersion:'authorized-synthetic-v2'}})],
 ['wrong receipt revision',p=>({...p,session:{...p.session,revision:p.session.revision+1}})],
 ['wrong receipt actor',p=>({...p,session:{...p.session,actorPersonId:family}})],
 ['missing selected rating',p=>({...p,selectedTurn:{...p.selectedTurn,userRating:null}})],
 ['wrong receipt adapter',p=>({...p,session:{...p.session,adapterRef:'other-adapter'}})],
])('F01 %s is not disregarded even when an independently readable history exists',async(_label,wrong)=>{
  try{
    const actual=fixture({selectReceiptOverride:wrong}),panel=await f01Rated(actual);
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    const reads=actual.entryReads.length;await panel.openRoleplay();await panel.refreshPractice();await panel.retryPractice();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(actual.entryReads.length).toBe(reads);expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F01 lost uncommitted SELECT with genuine READY never becomes saved or actionable',async()=>{
  try{
    const actual=fixture({selectOutcome:'drop-uncommitted'}),panel=await f01Rated(actual);
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    const reads=actual.entryReads.length;await panel.refreshPractice();expect(actual.entryReads.length).toBe(reads+1);
    expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true});
    panel.startPractice();await panel.resumePractice();await panel.retryPractice();f01Select(panel);expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each(['401','403','404','409','422','identity','family','token','read-only'])('F01 loses retained selector evidence on definite %s at explicit recheck',async(which)=>{
  try{
    let fail=true;let denied=false;const mutable={...ordinaryContext};const status=Number(which);
    const codes={401:'UNAUTHORIZED',403:'FORBIDDEN',404:'NOT_FOUND',409:'PHONE_USE_CONTRACT_STALE_REVISION',422:'VALIDATION_ERROR'};
    const actual=fixture({selectOutcome:'drop',entryOverride:o=>o.payload.kind==='HISTORY'&&fail?readFailure500:
      denied&&Number.isInteger(status)?{statusCode:status,payload:{code:codes[status],message:'synthetic denied'}}:o});
    const panel=await f01Rated(actual,mutable);panel.updatePracticeInput({detail:{value:'旧私有草稿'}});
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    fail=false;denied=true;
    if(which==='identity')mutable.personId=family;
    if(which==='family')mutable.familyId=person;
    if(which==='token')mutable.bearerToken='changed-synthetic-binding';
    if(which==='read-only')mutable.readOnly=true;
    await panel.refreshPractice();expect(panel.data.practice.kind).toBe('unavailable');expect(panel.data.practiceInput).toBe('');
    await panel.retryPractice();await panel.resumePractice();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F01 late HISTORY after the component exits never restores old practice or dispatches another SELECT',async()=>{
  try{
    let fail=true,wait=false,release,started;
    const suspended=new Promise(resolve=>{started=resolve;});
    const actual=fixture({selectOutcome:'drop',entryOverride:o=>o.payload.kind==='HISTORY'&&fail?readFailure500:o});
    const wrapped={request:async(...args)=>{
      const value=await actual.transport.request(...args);
      if(wait&&args[0]===entryRoute){started();await new Promise(resolve=>{release=resolve;});}
      return value;
    }};
    const panel=await f01Rated({...actual,transport:wrapped});
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unconfirmed'));
    fail=false;wait=true;const pending=panel.refreshPractice();await suspended;panel.closePreparation();release();await pending;
    expect(panel.data.view.kind).not.toBe('roleplay');expect(panel.data.practice.kind).toBe('unavailable');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each(['start','rate'])('F01 unrelated %s outcome unknown has no selection-history recovery or automatic write',async(action)=>{
  try{
    let fail=false;
    const actual=fixture({writeFault:path=>fail&&(action==='start'?path===basePath:path.endsWith('/rate'))?'request:fail synthetic disconnect':undefined});
    const panel=action==='start'?await mountPanel(actual.transport,ordinaryContext):await auditFirstRound(actual);
    if(action==='start')await panel.openRoleplay();
    fail=true;
    if(action==='start')panel.startPractice();else panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    const reads=actual.entryReads.length,calls=actual.calls.length;await panel.openRoleplay();await panel.refreshPractice();await panel.retryPractice();
    expect(actual.entryReads.length).toBe(reads);expect(actual.calls).toHaveLength(calls);expect(panel.data.practice).toEqual({kind:'unconfirmed'});
  }finally{vi.unstubAllGlobals();}
});

it.each(['wrong case','wrong current node revision','wrong current scene package'])('F01 valid but mismatched %s on eligibility read clears selector authority',async(which)=>{
  try{
    const actual=fixture({selectOutcome:'drop',entryOverride:o=>o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,
      ...(which==='wrong case'?{caseId:family}:which==='wrong current node revision'?{nodeRevision:o.payload.nodeRevision+1}:{scenePackageVersion:'v2'})}}:o});
    const panel=await f01Rated(actual);f01Select(panel);
    if(which==='wrong current scene package'){
      // An invalid decoder result is an untrusted read, not a different valid scope.
      await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unconfirmed'));
    }else{
      await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    }
    await panel.retryPractice();await panel.resumePractice();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F01 invalid private eligibility header after selection is not evidence; only newly trusted same session HISTORY settles it',async()=>{
  try{
    let bad=true;
    const actual=fixture({selectOutcome:'drop',entryOverride:o=>bad&&o.payload.kind==='HISTORY'?{...o,header:{'content-type':'application/json','Cache-Control':'public'}}:o});
    const panel=await f01Rated(actual);f01Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    await panel.refreshPractice();expect(panel.data.practice.kind).toBe('unconfirmed');bad=false;
    await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F01 after actual SELECT 500, exact current same-session history confirms reference but not missing receipt',async()=>{
  try{
    const actual=fixture({selectOutcome:'server-error'}),panel=await f01Rated(actual);
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1}));expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F01 actual explicit SELECT HOLD stays ordinarily recoverable, never conflated with lost write settlement',async()=>{
  try{
    const actual=fixture({selectOutcome:'hold'}),panel=await f01Rated(actual);
    f01Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toMatchObject({kind:'hold',canResume:true,pendingLabel:'待重试：保存第 1 轮作为模拟参考。'}));
    expect(actual.calls).toHaveLength(5);await panel.openRoleplay();
    expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true,pendingLabel:'待重试：保存第 1 轮作为模拟参考。'});expect(actual.calls).toHaveLength(5);
    await panel.retryPractice();expect(panel.data.practice.kind).toBe('saved');expect(actual.calls).toHaveLength(6);
  }finally{vi.unstubAllGlobals();}
});

// F02: the client must classify results by actual handoff and trustworthiness,
// not by one particular gateway status or by assuming every invalid was sent.
const f02Json={'content-type':'application/json'};
const f02Media={'content-type':'text/plain'};
const f02Wire=(statusCode,data,header=f02Json)=>()=>({statusCode,data,header});
async function f02SecondRated(actual,panelContext=ordinaryContext){
  const panel=await auditFirstRound(actual,panelContext);
  panel.updatePracticeInput({detail:{value:'F02本人第二轮'}});await panel.submitPracticeTurn();
  panel.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:5}}});
  await vi.waitFor(()=>expect(panel.data.practice.turns[1].userRating).toBe(5));
  return panel;
}
function f02Select(panel){panel.selectPractice({currentTarget:{dataset:{turnId:secondTurnId}}});}
it.each([
 ['gateway HTML',f02Wire(502,'<html>Bad Gateway</html>',{'content-type':'text/html'})],
 ['empty 200',f02Wire(200,'')],
 ['truncated JSON',f02Wire(200,'{"session":')],
 ['invalid formal schema',f02Wire(200,JSON.stringify({session:'synthetic-incomplete'}))],
 ['untrusted media despite original body',payload=>({statusCode:200,data:JSON.stringify(payload),header:f02Media})],
 ['unregistered server response',f02Wire(503,JSON.stringify({code:'INTERNAL_ERROR',message:'synthetic unavailable'}))],
])('F02 actual dispatched %s can only confirm current independently authorized exact reference',async(_name,selectWire)=>{
  try{
    const actual=fixture({selectWire}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'invalid',status:undefined}]);
    expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);expect(panel.data.practice.selected).toBeUndefined();
    expect(actual.calls).toHaveLength(5);await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});

it.each([
 ['network',{selectOutcome:'drop'},'network',undefined],
 ['native timeout callback',{selectNativeFailure:'request:fail timeout'},'timeout',undefined],
 ['owned deadline after actual handoff',{selectPending:'timeout'},'timeout',undefined],
 ['native handoff synchronous failure',{selectNativeThrow:true},'network',undefined],
 ['typed server error',{selectOutcome:'server-error'},'http',500],
])('F02 %s is the same missing-receipt class after a real handoff',async(_name,options,kind,status)=>{
  try{
    const actual=fixture(options),panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind,status}]);expect(actual.calls).toHaveLength(5);
    if(options.selectPending){expect(actual.selectAborts()).toBeGreaterThan(0);actual.releaseSelect();await Promise.resolve();expect(panel.data.practice.kind).toBe('saved-reference');}
  }finally{vi.unstubAllGlobals();}
});
it.each([false,true])('F02 local invalid with independent history %s never obtains prior selection recovery',async(external)=>{
  try{
    const actual=fixture({localSelectFailure:'invalid',independentHistoryAfterLocalReject:external}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:0,native:0,kind:'invalid',status:undefined}]);expect(actual.calls).toHaveLength(4);
    const n=actual.entryReads.length;await panel.refreshPractice();await panel.openRoleplay();await panel.retryPractice();
    expect(actual.entryReads.length).toBe(n);expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(actual.calls).toHaveLength(4);
    if(external){panel.closePreparation();await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});}
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['pre-handoff cancellation',{localSelectFailure:'cancelled',independentHistoryAfterLocalReject:true},0],
 ['native cancellation after handoff',{selectNativeFailure:'request:fail abort'},1],
])('F02 %s cannot reconcile cancelled selection to a current reference',async(_name,options,native)=>{
  try{
    const actual=fixture(options),panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:native,native,kind:'cancelled',status:undefined}]);
    expect(actual.calls).toHaveLength(4+native);await panel.retryPractice();expect(actual.calls).toHaveLength(4+native);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 [401,'UNAUTHENTICATED'],[403,'FORBIDDEN'],[404,'PHONE_USE_CONTRACT_NOT_FOUND'],
 [409,'PHONE_USE_CONTRACT_STALE_REVISION'],[422,'VALIDATION_ERROR']
])('F02 trustworthy %s rejection must not be recovered even when independent current history exists',async(status,code)=>{
  try{
    // Deliberately place an independent exact synthetic current artifact behind
    // a trusted rejection; it cannot become the previous command's outcome.
    const actual=fixture({selectWire:f02Wire(status,JSON.stringify({code,message:'synthetic rejection'}))}),panel=await f02SecondRated(actual);
    const n=actual.entryReads.length;f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'http',status}]);
    expect(actual.entryReads.length).toBe(n+1);expect(actual.calls).toHaveLength(5);
    await panel.retryPractice();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['wrong selected turn',p=>({...p,session:{...p.session,selectedTurnId:firstTurnId}})],
 ['wrong received revision',p=>({...p,session:{...p.session,revision:3}})],
 ['wrong HOLD revision',()=>({kind:'HOLD',nodeCode:'A4003',status:'IN_PROGRESS',nodeRevision:7,reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'})],
])('F02 trustworthy structurally valid but contradictory %s is not missing evidence',async(_name,selectReceiptOverride)=>{
  try{
    const actual=fixture({selectReceiptOverride}),panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'data',status:200}]);
    const n=actual.entryReads.length;await panel.openRoleplay();await panel.refreshPractice();await panel.retryPractice();
    expect(actual.entryReads.length).toBe(n);expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F02 normal exact received data remains saved, and actual 200 HOLD still requires the same explicit retry',async()=>{
  try{
    const actual=fixture({selectOutcome:'hold'}),panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice).toMatchObject({kind:'hold',canResume:true,pendingLabel:'待重试：保存第 2 轮作为模拟参考。'}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'data',status:200}]);
    await panel.openRoleplay();expect(actual.calls).toHaveLength(5);await panel.retryPractice();
    expect(panel.data.practice).toMatchObject({kind:'saved',selected:{id:secondTurnId,roundNumber:2,userRating:5}});
    expect(actual.selections).toHaveLength(2);expect(actual.selections.every(x=>x.controllerObserver&&x.handoff===1&&x.native===1&&x.kind==='data')).toBe(true);expect(actual.calls).toHaveLength(6);
  }finally{vi.unstubAllGlobals();}
});
it('F02 uncommitted gateway response and still READY permit only actual read-only recheck, never reselect',async()=>{
  try{
    const actual=fixture({selectNoCommit:true,selectWire:f02Wire(502,'Bad Gateway',f02Media)}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'invalid',status:undefined}]);
    const n=actual.entryReads.length;await panel.refreshPractice();await panel.openRoleplay();expect(actual.entryReads.length).toBe(n+2);
    expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true});f02Select(panel);await panel.retryPractice();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F02 mixed invalid write / repeated invalid and 500 reads can recover only after exact current lawful read',async()=>{
  try{
    let fault='bad-header';
    const actual=fixture({selectWire:f02Wire(200,''),entryOverride:o=>o.payload.kind!=='HISTORY'?o:
      fault==='bad-header'?{...o,header:{'content-type':'application/json','Cache-Control':'public'}}:
      fault==='500'?readFailure500:o});
    const panel=await f02SecondRated(actual);panel.updatePracticeInput({detail:{value:'旧私有草稿'}});
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'invalid',status:undefined}]);
    fault='500';await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true});expect(actual.calls).toHaveLength(5);
    fault='clear';await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});expect(actual.calls).toHaveLength(5);expect(panel.data.practiceInput).toBe('');
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['session',a=>({...a,data:{...a.data,roleplaySessionId:referenceId}})],
 ['turn',a=>({...a,data:{...a.data,selectedTurnId:firstTurnId}})],
 ['person',a=>({...a,data:{...a.data,actorPersonId:family}})],
 ['version',a=>({...a,data:{...a.data,professionalContentVersion:'wrong-synthetic'}})],
 ['revision',a=>({...a,revision:a.revision+1})],
])('F02 untrusted dispatched response cannot claim a %s-mismatched current artifact',async(_name,change)=>{
  try{
    const actual=fixture({selectWire:f02Wire(200,''),nodeOverride:p=>p.artifacts.length?{...p,artifacts:p.artifacts.map(change)}:p}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F02 dispatched bad response whose current read has changed node revision cannot take ownership of later correction',async()=>{
  try{
    const actual=fixture({selectWire:f02Wire(502,'other',f02Media),nodeOverride:p=>p.artifacts.length?{...p,node:{...p.node,revision:p.node.revision+1}}:p,
    entryOverride:o=>o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unconfirmed'));
    await panel.refreshPractice();expect(panel.data.practice.kind).toBe('unconfirmed');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F02 after missing receipt, actual owner exit before callback blocks late data from restoring the panel',async()=>{
  try{
    const actual=fixture({selectPending:'manual'}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(actual.calls).toHaveLength(5));panel.closePreparation();actual.releaseSelect();
    await vi.waitFor(()=>expect(actual.selections).toHaveLength(1));
    expect(actual.selections[0]).toMatchObject({controllerObserver:true,handoff:1,native:1,kind:'cancelled'});
    expect(panel.data.view.kind).not.toBe('roleplay');expect(panel.data.practice.kind).toBe('unavailable');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each(['start','turn','rate'])('F02 untrusted native %s result does not get the selector recovery behavior',async(which)=>{
  try{
    let fail=false;
    const actual=fixture({otherWriteWire:path=>fail&&(which==='start'?path===basePath:path.endsWith('/'+(which==='turn'?'turns':'rate')))?{statusCode:200,data:'',header:f02Json}:undefined});
    const panel=which==='start'?await mountPanel(actual.transport,ordinaryContext):await auditFirstRound(actual);
    if(which==='start')await panel.openRoleplay();
    fail=true;
    if(which==='start')panel.startPractice();
    else if(which==='turn'){panel.updatePracticeInput({detail:{value:'合成不确定'} });await panel.submitPracticeTurn();}
    else panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:5}}});
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    const writes=actual.calls.length,n=actual.entryReads.length;await panel.openRoleplay();await panel.refreshPractice();await panel.retryPractice();
    expect(actual.calls).toHaveLength(writes);expect(actual.entryReads.length).toBe(n);expect(actual.selections).toHaveLength(0);
  }finally{vi.unstubAllGlobals();}
});
it('F02 actual handed-off invalid receipt with authoritative current denial clears the old private selection',async()=>{
  try{
    const actual=fixture({selectWire:f02Wire(200,''),entryOverride:o=>o.payload.kind==='HISTORY'?{statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic scope revoked'}}:o});
    const panel=await f02SecondRated(actual);panel.updatePracticeInput({detail:{value:'旧私有草稿'}});
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'invalid',status:undefined}]);
    expect(panel.data.practiceInput).toBe('');await panel.retryPractice();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F02 lost authority while actual selection response is pending prevents recovery or disclosure',async()=>{
  try{
    const mutable={...ordinaryContext};
    const actual=fixture({selectPending:'manual',selectWire:f02Wire(502,'other',f02Media)}),panel=await f02SecondRated(actual,mutable);
    panel.updatePracticeInput({detail:{value:'旧私有草稿'}});
    f02Select(panel);await vi.waitFor(()=>expect(actual.calls).toHaveLength(5));
    mutable.accountId=family;actual.releaseSelect();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'invalid',status:undefined}]);
    expect(panel.data.practiceInput).toBe('');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});

// F03-F05 unified command receipt contract: actual HTTP decoder, original
// registered component, source-aware distinction from ordinary read HOLD.
const f03Response=(statusCode,payload)=>({statusCode,data:JSON.stringify(payload),header:{'content-type':'application/json'}});
const f03Hold=nodeRevision=>f03Response(200,{kind:'HOLD',nodeCode:'A4003',status:'IN_PROGRESS',nodeRevision,reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'});
it.each([['roleplays',7],['roleplays',6],['turns',7],['turns',6]])('F03 credible-looking %s nonadvancing HOLD revision %s cannot authorize repeat write',async(op,revision)=>{
  try{
    let once=true;const commits=[];
    const actual=fixture({initialRevision:7,commits,afterBusiness:o=>once&&o.path===op?(once=false,f03Hold(revision)):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();
    if(op==='turns'){await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));panel.updatePracticeInput({detail:{value:'同一段受控模拟'}});await panel.submitPracticeTurn();}
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    await panel.openRoleplay();await panel.retryPractice();await panel.resumePractice();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(commits.filter(x=>x.path===op)).toHaveLength(1);
    expect(commits.filter(x=>x.path===op)[0].statusCode).toBe(201);
  }finally{vi.unstubAllGlobals();}
});
it('F04 fresh CREATE 201 cannot open a misleading editor if its OPEN revision contradicts INSERT',async()=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='roleplays'?f03Response(o.statusCode,{...o.payload,revision:2}):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    panel.updatePracticeInput({detail:{value:'不得开放假性输入'}});await panel.submitPracticeTurn();await panel.openRoleplay();panel.startPractice();
    expect(panel.data.practiceInput).toBe('');expect(actual.calls).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it('F05 rating receipt cannot replace immutable turn creation time or enable a selection',async()=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='rate'?f03Response(200,{...o.payload,createdAt:'2027-01-03T00:00:00.000Z'}):undefined});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'第二轮模拟'}});await panel.submitPracticeTurn();
    panel.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:4}}});await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    panel.selectPractice({currentTarget:{dataset:{turnId:secondTurnId}}});await panel.openRoleplay();await panel.retryPractice();
    expect(actual.calls.filter(x=>x[0].endsWith('/rate'))).toHaveLength(1);expect(actual.calls.filter(x=>x[0].endsWith('/select'))).toHaveLength(0);
  }finally{vi.unstubAllGlobals();}
});
it.each([['roleplays',false],['roleplays',true],['turns',false],['turns',true]])('F03 legitimate %s write HOLD with concurrent progress %s advances safely and requires explicit recovery',async(op,concurrent)=>{
  try{
    const commits=[];let once=true;
    const actual=fixture({initialRevision:7,commits,...(op==='roleplays'?{hold:true}:{turnResults:['hold','ok']}),
      concurrentProgress:path=>concurrent&&once&&path.split('/').at(-1)===op?(once=false,true):false});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();
    if(op==='turns'){await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));panel.updatePracticeInput({detail:{value:'保留这轮真实待表达'}});await panel.submitPracticeTurn();}
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('hold'));
    expect(commits.find(c=>c.branch==='HOLD').nodeRevision).toBe(concurrent?9:8);
    const n=actual.calls.length;
    if(op==='turns'){expect(panel.data.practice.pending).toBe('保留这轮真实待表达');expect(panel.data.practiceInput).toBe('保留这轮真实待表达');}
    await panel.openRoleplay();expect(actual.calls).toHaveLength(n);
    if(op==='roleplays'){expect(panel.data.practice.kind).toBe('ready');panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));}
    else{expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true});await panel.retryPractice();expect(panel.data.practice.kind).toBe('open');}
    expect(actual.calls).toHaveLength(n+1);
  }finally{vi.unstubAllGlobals();}
});
it.each([0,-1,2147483648,Number.MAX_SAFE_INTEGER+1,7.5])('F03 decoder-invalid or impossible HOLD nodeRevision %s never becomes a recoverable command',async(revision)=>{
  try{
    const actual=fixture({initialRevision:7,afterBusiness:o=>o.path==='turns'?f03Hold(revision):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({detail:{value:'本次正式表达'}});await panel.submitPracticeTurn();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});await panel.retryPractice();expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it.each([7,6,9])('F03 SELECT alone binds expectedNodeRevision; typed HOLD %s cannot be accepted relative to 7 unless +1',async(revision)=>{
  try{
    const actual=fixture({initialRevision:7,selectReceiptOverride:()=>({kind:'HOLD',nodeCode:'A4003',status:'IN_PROGRESS',nodeRevision:revision,reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'})});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    await panel.retryPractice();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F03 true SELECT 7→8 HOLD still uses same selection and explicit retry',async()=>{
  try{
    const actual=fixture({initialRevision:7,selectOutcome:'hold'}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toMatchObject({kind:'hold',canResume:true,pendingLabel:'待重试：保存第 2 轮作为模拟参考。'}));
    const n=actual.calls.length;await panel.openRoleplay();expect(actual.calls).toHaveLength(n);
    await panel.retryPractice();expect(panel.data.practice).toMatchObject({kind:'saved',selected:{id:secondTurnId}});expect(actual.calls).toHaveLength(n+1);
  }finally{vi.unstubAllGlobals();}
});
it('F03 unchanged same-revision read-only HOLD remains a genuine read and cannot consume a write',async()=>{
  try{
    const actual=fixture({approved:false,initialRevision:7}),panel=await mountPanel(actual.transport,ordinaryContext);
    await panel.openRoleplay();expect(panel.data.practice).toMatchObject({kind:'hold',canResume:false});
    await panel.refreshPractice();expect(panel.data.practice).toMatchObject({kind:'hold',canResume:false});expect(actual.calls).toHaveLength(0);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['wrong family',p=>({...p,familyId:person})],
 ['wrong case',p=>({...p,caseId:family})],
 ['wrong actor',p=>({...p,actorPersonId:family})],
 ['wrong scene',p=>({...p,scenePackageVersion:'v2'})],
 ['wrong source version',p=>({...p,professionalContentVersion:'synthetic-v2'})],
 ['completed rather than fresh OPEN',p=>({...p,status:'COMPLETED',selectedTurnId:firstTurnId,completedAt:date})],
 ['OPEN with selected reference',p=>({...p,selectedTurnId:firstTurnId})],
 ['OPEN with completedAt',p=>({...p,completedAt:date})],
 ['empty compliance provenance',p=>({...p,compliancePolicyRef:''})],
 ['empty adapter provenance',p=>({...p,adapterRef:''})],
])('F04 fresh CREATE receipt %s cannot open the editing surface',async(_name,change)=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='roleplays'?f03Response(201,change(o.payload)):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    panel.updatePracticeInput({detail:{value:'不能被接受的输入'}});await panel.submitPracticeTurn();await panel.openRoleplay();
    expect(actual.calls).toHaveLength(1);expect(panel.data.practiceInput).toBe('');
  }finally{vi.unstubAllGlobals();}
});
it('F04 fresh rev1 supports nonempty supplied technical refs without guessing their specific values',async()=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='roleplays'?f03Response(201,{...o.payload,adapterRef:'  合法合成🧩  ',compliancePolicyRef:'合成-责任:01'}):undefined});
    const panel=await auditFirstRound(actual);expect(panel.data.practice.kind).toBe('open');expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['different session',p=>({...p,sessionId:referenceId})],
 ['outside stored integer round range',p=>({...p,roundNumber:2147483648})],
 ['wrong actual input',p=>({...p,simulatedChildInput:'not-the-entered-text'})],
 ['empty response',p=>({...p,simulatedParentOutput:' '})],
 ['premature rating',p=>({...p,userRating:4})],
 ['null model reference',p=>({...p,modelRef:null})],
 ['empty model reference',p=>({...p,modelRef:' '})],
 ['null prompt version',p=>({...p,promptVersionRef:null})],
 ['empty prompt version',p=>({...p,promptVersionRef:' '})],
])('F04/F05 uniform fresh TURN receipt provenance: %s cannot be counted as a verified round',async(_name,change)=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='turns'?f03Response(201,change(o.payload)):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({detail:{value:'真实输入待核'}});await panel.submitPracticeTurn();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(panel.data.practiceInput).toBe('真实输入待核');await panel.retryPractice();expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it('F04/F05 current TURN can have new nonempty model/prompt identifiers; no guessed equality across separately created rounds',async()=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='turns'?f03Response(201,{...o.payload,modelRef:'合成模型-'+o.payload.roundNumber,promptVersionRef:'合法版本-'+o.payload.roundNumber}):undefined});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'真实第二轮'}});await panel.submitPracticeTurn();
    expect(panel.data.practice.kind).toBe('open');expect(panel.data.practice.turns.map(t=>t.modelRef)).toEqual(['合成模型-1','合成模型-2']);expect(actual.calls).toHaveLength(3);
  }finally{vi.unstubAllGlobals();}
});
const immutableTurnChanges=[
 ['id',p=>({...p,id:referenceId})],['sessionId',p=>({...p,sessionId:referenceId})],['roundNumber',p=>({...p,roundNumber:p.roundNumber+1})],
 ['simulatedChildInput',p=>({...p,simulatedChildInput:p.simulatedChildInput+'x'})],['simulatedParentOutput',p=>({...p,simulatedParentOutput:p.simulatedParentOutput+'x'})],
 ['modelRef',p=>({...p,modelRef:'other-synthetic-model'})],['promptVersionRef',p=>({...p,promptVersionRef:'other-synthetic-prompt'})],
 ['createdAt',p=>({...p,createdAt:new Date(Date.parse(p.createdAt)+86400000).toISOString()})],
];
it.each([...immutableTurnChanges,['rating itself',p=>({...p,userRating:3})]])('F05 RATE rejects changed owned %s instead of authorizing a subsequent SELECT',async(_name,change)=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='rate'?f03Response(200,change(o.payload)):undefined});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'合成第二轮'}});await panel.submitPracticeTurn();
    panel.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:5}}});await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    f02Select(panel);await panel.openRoleplay();await panel.retryPractice();expect(actual.calls).toHaveLength(4);expect(actual.selections).toHaveLength(0);
  }finally{vi.unstubAllGlobals();}
});
it.each(immutableTurnChanges)('F05 SELECT uses the same owned turn comparator for %s; does not conceal a credible contradiction behind a correct HISTORY',async(_name,change)=>{
  try{
    const actual=fixture({selectReceiptOverride:p=>({...p,selectedTurn:change(p.selectedTurn)})});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    await panel.refreshPractice();await panel.openRoleplay();expect(panel.data.practice.kind).toBe('unconfirmed');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F05 if SELECT decoder cannot trust provenance and actual handoff occurred, F02 only allows exact authorized reference, not the malformed receipt',async()=>{
  try{
    const actual=fixture({selectReceiptOverride:p=>({...p,selectedTurn:{...p.selectedTurn,provenance:'SELF_STATEMENT'}})}),panel=await f02SecondRated(actual);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2}));
    expect(actual.selections).toEqual([{controllerObserver:true,handoff:1,native:1,kind:'invalid',status:undefined}]);expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F05 rating updates only the selected owned score, preserves every other public field, and real selection returns the unchanged rated turn',async()=>{
  try{
    const actual=fixture(),panel=await auditFirstRound(actual);
    panel.updatePracticeInput({detail:{value:'合成第二轮'}});await panel.submitPracticeTurn();const before=structuredClone(panel.data.practice.turns);
    panel.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:5}}});await vi.waitFor(()=>expect(panel.data.practice.turns[1].userRating).toBe(5));
    expect(panel.data.practice.turns).toEqual([before[0],{...before[1],userRating:5}]);
    f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved',version:professionalContentVersion,selected:{...before[1],userRating:5}}));expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
// Source-017: only verify the shape of a *returned persisted row*. Existing
// storage constraints are not new frontend request/eligibility restrictions.
it.each([
 ['adapter over 256 code points',p=>({...p,adapterRef:'适'.repeat(257)})],
 ['compliance over 256 code points',p=>({...p,compliancePolicyRef:'合'.repeat(257)})],
 ['adapter NUL',p=>({...p,adapterRef:'synthetic\u0000adapter'})],
 ['compliance unpaired surrogate',p=>({...p,compliancePolicyRef:'synthetic\ud800'})],
])('F03-05 persisted CREATE shape %s does not give a fake editor',async(_name,change)=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='roleplays'?f03Response(201,change(o.payload)):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));expect(actual.calls).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 ['output beyond stored range',p=>({...p,simulatedParentOutput:'🧩'.repeat(16001)})],
 ['ASCII space outside stored output',p=>({...p,simulatedParentOutput:' '+p.simulatedParentOutput})],
 ['stored output NUL',p=>({...p,simulatedParentOutput:p.simulatedParentOutput+'\u0000'})],
 ['model identity unpaired surrogate',p=>({...p,modelRef:'synthetic\ud800'})],
 ['prompt identity NUL',p=>({...p,promptVersionRef:'synthetic\u0000'})]
])('F03-05 persisted new TURN shape %s cannot be counted as an actual confirmed turn',async(_name,change)=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='turns'?f03Response(201,change(o.payload)):undefined});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({detail:{value:'合成实际表达'}});await panel.submitPracticeTurn();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it('F03-05 source017 real Unicode scalar bounds preserve valid new rows and do not invent model identifier caps',async()=>{
  try{
    const actual=fixture({afterBusiness:o=>o.path==='roleplays'?f03Response(201,{...o.payload,adapterRef:'🧩'.repeat(256),compliancePolicyRef:'合'.repeat(256)}):
      o.path==='turns'?f03Response(201,{...o.payload,simulatedParentOutput:'🧩'.repeat(16000),modelRef:'合'.repeat(300),promptVersionRef:'合法版本'}):undefined});
    const panel=await auditFirstRound(actual);expect(Array.from(panel.data.practice.turns[0].simulatedParentOutput)).toHaveLength(16000);
    expect(panel.data.practice.turns[0].modelRef).toBe('合'.repeat(300));expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it('F03-05 impossible persisted returned input is not reclassified as a new frontend input rule or confirmed round',async()=>{
  try{
    const actual=fixture(),panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    panel.updatePracticeInput({detail:{value:'合成\u0000表达'}});await panel.submitPracticeTurn();
    expect(actual.calls).toHaveLength(2);expect(actual.calls[1][1].simulatedChildInput).toBe('合成\u0000表达');expect(panel.data.practice).toEqual({kind:'unconfirmed'});
  }finally{vi.unstubAllGlobals();}
});

// F06–08: real current paired reads, current write receipt, and exact own
// selected row's declared provenance. All outcomes go through real Transport.
const f06Hold=(rev,reason='DOWNSTREAM_AI_UNAVAILABLE')=>f03Response(200,{kind:'HOLD',nodeCode:'A4003',status:'IN_PROGRESS',nodeRevision:rev,reasonCode:reason});
function f06Fixture(op,options={}) {
  return fixture({initialRevision:7,...(op==='roleplays'?{hold:true}:op==='turns'?{turnResults:['hold','ok']}:{selectOutcome:'hold'}),...options});
}
async function f06FirstCommand(actual,op){
  if(op==='select'){const panel=await f02SecondRated(actual);f02Select(panel);return panel;}
  const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();panel.startPractice();
  if(op==='turns'){await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));panel.updatePracticeInput({detail:{value:'本人原未确定表达'}});await panel.submitPracticeTurn();}
  return panel;
}
it.each(['roleplays','turns'])('F06 %s credible HOLD 8 then both GET 7 must never dispatch a second key',async(op)=>{
  try {
    let once=true;const commits=[];
    const actual=fixture({initialRevision:7,commits,afterBusiness:o=>once&&o.path===op?(once=false,f06Hold(8)):undefined});
    const panel=await f06FirstCommand(actual,op);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('hold'));
    const n=actual.calls.length;await panel.retryPractice();
    expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(n);
    expect(commits.filter(x=>x.path===op)).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it.each(['roleplays','turns','select'])('F06 actual %s HOLD 8 then stale paired 7 is read-only blocked',async(op)=>{
  try {
    let stale=false;
    const actual=f06Fixture(op,{nodeOverride:p=>stale?{...p,node:{...p.node,revision:7}}:p,entryOverride:o=>stale?{...o,payload:{...o.payload,nodeRevision:7}}:o});
    const panel=await f06FirstCommand(actual,op);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('hold'));stale=true;
    const n=actual.calls.length;await panel.retryPractice();expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(n);
    await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(n);
    stale=false;await panel.refreshPractice();expect(panel.data.practice.kind).toBe(op==='roleplays'?'ready':'resume');expect(actual.calls).toHaveLength(n);
    if(op==='roleplays'){panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));}
    else{await panel.retryPractice();expect(panel.data.practice.kind).toBe(op==='select'?'saved':'open');}
    expect(actual.calls).toHaveLength(n+1);
  }finally{vi.unstubAllGlobals();}
});
it.each([['received','modelRef'],['received','promptVersionRef'],['drop','modelRef'],['drop','promptVersionRef']])('F07 %s SELECT with explicit wrong current %s cannot display confirmed reference',async(outcome,field)=>{
  try{
    const actual=fixture({initialRevision:7,selectOutcome:outcome,nodeOverride:p=>p.artifacts.length?{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt',[field]:'other-authority'}}))}:p});
    const panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    await panel.refreshPractice();expect(panel.data.practice.kind).toBe('unconfirmed');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each(['turns','select'])('F08 %s impossible professional-content write HOLD cannot become an explicit new write',async(op)=>{
  try{
    const actual=f06Fixture(op,{commandHoldReason:'PROFESSIONAL_CONTENT_UNAVAILABLE',
      afterBusiness:o=>op==='turns'&&o.path==='turns'&&o.payload.kind==='HOLD'?f06Hold(8,'PROFESSIONAL_CONTENT_UNAVAILABLE'):undefined});
    const panel=await f06FirstCommand(actual,op);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    const n=actual.calls.length;await panel.openRoleplay();await panel.retryPractice();expect(actual.calls).toHaveLength(n);
  }finally{vi.unstubAllGlobals();}
});
it('F08 impossible TURN professional write HOLD even with actual consistent current 8 cannot resend prior expression',async()=>{
  try {
    let once=true,first=true;const commits=[];
    const actual=fixture({initialRevision:7,commits,concurrentProgress:path=>first&&path.endsWith('/turns')?(first=false,true):false,
      afterBusiness:o=>once&&o.path==='turns'?(once=false,f06Hold(8,'PROFESSIONAL_CONTENT_UNAVAILABLE')):undefined});
    const panel=await f06FirstCommand(actual,'turns');await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    const n=actual.calls.length;await panel.retryPractice();expect(actual.calls).toHaveLength(n);expect(commits.filter(x=>x.path==='turns')).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it('F06 a plain paired START read is monotonic even before the first command',async()=>{
  try{
    let stale=false;const actual=fixture({initialRevision:7,nodeOverride:p=>stale?{...p,node:{...p.node,revision:6}}:p,entryOverride:o=>stale?{...o,payload:{...o.payload,nodeRevision:6}}:o});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();expect(panel.data.practice.kind).toBe('ready');
    stale=true;panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'read-pending'}));expect(actual.calls).toHaveLength(0);
    stale=false;await panel.refreshPractice();expect(panel.data.practice.kind).toBe('ready');expect(actual.calls).toHaveLength(0);
    panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));expect(actual.calls).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it('F06 a genuine newer paired hot RESUME read raises the floor before any further write',async()=>{
  try{
    let advance=false,stale=false;
    const actual=fixture({initialRevision:7,preReadProgress:(path,rev)=>advance&&rev===7&&path.includes('/scene/nodes/')?(advance=false,true):false,
      nodeOverride:p=>stale?{...p,node:{...p.node,revision:7}}:p,entryOverride:o=>stale?{...o,payload:{...o.payload,nodeRevision:7}}:o});
    const panel=await auditFirstRound(actual);advance=true;await panel.refreshPractice();expect(panel.data.practice.kind).toBe('resume');await panel.resumePractice();
    panel.updatePracticeInput({detail:{value:'保留本人第二轮'}});stale=true;await panel.submitPracticeTurn();expect(panel.data.practice).toEqual({kind:'read-pending'});
    expect(panel.data.practiceInput).toBe('保留本人第二轮');expect(actual.calls).toHaveLength(2);
    stale=false;await panel.refreshPractice();expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true,pending:'保留本人第二轮'});
    expect(actual.calls).toHaveLength(2);await panel.retryPractice();expect(panel.data.practice.kind).toBe('open');expect(actual.calls).toHaveLength(3);
  }finally{vi.unstubAllGlobals();}
});
it('F06 paired read-only HOLD may keep the same revision but never restore an older snapshot',async()=>{
  try{
    let stale=false;const actual=fixture({approved:false,initialRevision:7,nodeOverride:p=>stale?{...p,node:{...p.node,revision:6}}:p,entryOverride:o=>stale?{...o,payload:{...o.payload,nodeRevision:6}}:o});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();expect(panel.data.practice).toMatchObject({kind:'hold',canResume:false});
    await panel.refreshPractice();expect(panel.data.practice).toMatchObject({kind:'hold',canResume:false});
    stale=true;await panel.openRoleplay();expect(panel.data.practice.kind).not.toBe('hold');expect(actual.calls).toHaveLength(0);
    stale=false;await panel.openRoleplay();expect(panel.data.practice).toMatchObject({kind:'hold',canResume:false});expect(actual.calls).toHaveLength(0);
  }finally{vi.unstubAllGlobals();}
});
it.each(['case','package','professional','different-node','wrong-session'])('F06 a higher %s-mismatched current read must not poison a real lower valid paired revision',async(which)=>{
  try{
    let corrupt=false;
    const actual=fixture({initialRevision:7,nodeOverride:p=>corrupt?{...p,node:{...p.node,revision:90,...(which==='different-node'?{sourceNodeCode:'A4004'}:{})}}:p,
      entryOverride:o=>corrupt?{...o,payload:{...o.payload,nodeRevision:90,
        ...(which==='case'?{caseId:family}:which==='package'?{scenePackageVersion:'v2'}:which==='professional'?{professionalContentVersion:'other-version'}:which==='wrong-session'?{mode:'RESUME',session:{id:referenceId,revision:1}}:{})}}:o});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();expect(panel.data.practice.kind).toBe('ready');
    corrupt=true;await panel.openRoleplay();expect(panel.data.practice.kind).not.toBe('ready');expect(actual.calls).toHaveLength(0);
    corrupt=false;await panel.openRoleplay();expect(panel.data.practice.kind).toBe('ready');panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    expect(actual.calls).toHaveLength(1);
  }finally{vi.unstubAllGlobals();}
});
it('F06 same already-known stored revision cannot present two conflicting node statuses',async()=>{
  try{
    let contradiction=false;const actual=fixture({initialRevision:7,nodeOverride:p=>contradiction?{...p,node:{...p.node,status:'AVAILABLE'}}:p});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'旧本人草稿'}});contradiction=true;
    await panel.submitPracticeTurn();expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(2);expect(panel.data.practiceInput).toBe('旧本人草稿');
    contradiction=false;await panel.refreshPractice();expect(panel.data.practice).toMatchObject({kind:'resume',canRetry:true});await panel.retryPractice();expect(actual.calls).toHaveLength(3);
  }finally{vi.unstubAllGlobals();}
});
it('F06 real concurrent write HOLD 7 to 9 raises floor to 9, not merely previous+1',async()=>{
  try{
    let once=true,stale=false;const actual=fixture({initialRevision:7,hold:true,concurrentProgress:path=>once&&path===basePath?(once=false,true):false,
      nodeOverride:p=>stale?{...p,node:{...p.node,revision:8}}:p,entryOverride:o=>stale?{...o,payload:{...o.payload,nodeRevision:8}}:o});
    const panel=await f06FirstCommand(actual,'roleplays');await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('hold'));stale=true;
    await panel.retryPractice();expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(1);
    stale=false;await panel.refreshPractice();expect(panel.data.practice.kind).toBe('ready');panel.startPractice();await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('open'));
    expect(actual.calls).toHaveLength(2);
  }finally{vi.unstubAllGlobals();}
});
it.each(['lower','higher-wrong-ready'])('F06 verified completed receipt cannot be superseded by a %s inappropriate READY pair before exact history',async(which)=>{
  try{
    let bad=true;const fake=which==='lower'?7:99;
    const actual=fixture({initialRevision:7,nodeOverride:p=>bad&&p.artifacts.length?{...p,node:{...p.node,status:'IN_PROGRESS',revision:fake,outputRefs:[]},artifacts:[]}:p,
      entryOverride:o=>bad&&o.payload.kind==='HISTORY'?{...o,payload:{caseId,caseVersion:locator.version,nodeCode:'A4003',scenePackageVersion:'v1',nodeRevision:fake,kind:'READY',mode:'RESUME',professionalContentVersion,session:{id:sessionId,revision:1}}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    expect(actual.calls).toHaveLength(5);bad=false;await panel.refreshPractice();expect(panel.data.practice).toMatchObject({kind:'saved',selected:{id:secondTurnId}});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([['received','modelRef'],['received','promptVersionRef'],['drop','modelRef'],['drop','promptVersionRef']])('F07 %s authoritative correct same-turn source after explicit %s contradiction can settle only the reference',async(outcome,field)=>{
  try{
    let bad=true;
    const actual=fixture({initialRevision:7,selectOutcome:outcome,nodeOverride:p=>p.artifacts.length?{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt',...(bad?{[field]:'wrong-version'}:{})}}))}:p});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed',canCheckSelection:true}));
    const n=actual.calls.length;bad=false;await panel.refreshPractice();expect(panel.data.practice.kind).toBe(outcome==='drop'?'saved-reference':'saved');expect(actual.calls).toHaveLength(n);
  }finally{vi.unstubAllGlobals();}
});
it.each(['received','drop'])('F07 already verified %s hot reference retains minimal selected-source proof for later explicitly conflicting history',async(outcome)=>{
  try{
    let bad=false;
    const actual=fixture({selectOutcome:outcome,nodeOverride:p=>p.artifacts.length?{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:bad?'other-model':'synthetic-model',promptVersionRef:'synthetic-prompt'}}))}:p});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe(outcome==='drop'?'saved-reference':'saved'));
    bad=true;await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'read-pending'});await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(5);
    bad=false;await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([
 [undefined,undefined],[null,null],['synthetic-model',null],[undefined,'synthetic-prompt']
])('F07 missing/null current disclosed source %s/%s is not a contradiction to known selection',async(modelRef,promptVersionRef)=>{
  try{
    const actual=fixture({nodeOverride:p=>p.artifacts.length?{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,...(modelRef===undefined?{}:{modelRef}),...(promptVersionRef===undefined?{}:{promptVersionRef})}}))}:p});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));
    await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each(['received','drop'])('F06/F07 incorrect artificial higher HISTORY during %s reconciliation cannot raise verified floor over the correct history',async(outcome)=>{
  try{
    let corrupt=true;
    const actual=fixture({initialRevision:7,selectOutcome:outcome,
      nodeOverride:p=>corrupt&&p.artifacts.length?{...p,node:{...p.node,revision:99},artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:'wrong-model'}}))}:p,
      entryOverride:o=>corrupt&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,nodeRevision:99}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unconfirmed'));corrupt=false;
    await panel.refreshPractice();expect(panel.data.practice.kind).toBe(outcome==='drop'?'saved-reference':'saved');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F07 authorized different rounds may use different known model/prompt, only selected second matches its artifact',async()=>{
  try{
    const actual=fixture({turnSource:round=>({modelRef:'synthetic-model-'+round,promptVersionRef:'synthetic-prompt-'+round}),
      nodeOverride:p=>({...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:'synthetic-model-2',promptVersionRef:'synthetic-prompt-2'}}))})});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));expect(panel.data.practice.selected.modelRef).toBe('synthetic-model-2');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F08 legitimate read-only professional HOLD for known OPEN session has no write until genuine READY and explicit retry',async()=>{
  try{
    let waiting=false;const actual=fixture({initialRevision:7,entryOverride:o=>waiting&&o.knownSession?{...o,payload:{caseId,caseVersion:locator.version,nodeCode:'A4003',scenePackageVersion:'v1',nodeRevision:o.payload.nodeRevision,kind:'HOLD',reasonCode:'PROFESSIONAL_CONTENT_UNAVAILABLE'}}:o});
    const panel=await auditFirstRound(actual);panel.updatePracticeInput({detail:{value:'仍待本人表达'}});waiting=true;await panel.submitPracticeTurn();
    expect(panel.data.practice).toMatchObject({kind:'hold',reason:'PROFESSIONAL_CONTENT_UNAVAILABLE',canResume:true,pending:'仍待本人表达'});expect(actual.calls).toHaveLength(2);
    await panel.retryPractice();expect(actual.calls).toHaveLength(2);waiting=false;await panel.openRoleplay();expect(actual.calls).toHaveLength(2);
    await panel.retryPractice();expect(panel.data.practice.kind).toBe('open');expect(actual.calls).toHaveLength(3);
  }finally{vi.unstubAllGlobals();}
});
it('F08 RATE does not have any command HOLD output; raw impossible response cannot authorize repeat or select',async()=>{
  try{
    const actual=fixture({initialRevision:7,afterBusiness:o=>o.path==='rate'?f06Hold(8,'DOWNSTREAM_AI_UNAVAILABLE'):undefined});
    const panel=await auditFirstRound(actual);panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'unconfirmed'}));
    await panel.retryPractice();expect(actual.calls).toHaveLength(3);expect(actual.selections).toHaveLength(0);
  }finally{vi.unstubAllGlobals();}
});
it.each(['   ','synthetic\u0000version','synthetic\ud800version'])('F06 untrustworthy current START version %s must not grant new creation or poison floor',async(version)=>{
  try{
    let bad=true;const actual=fixture({initialRevision:7,nodeOverride:p=>bad?{...p,node:{...p.node,revision:99}}:p,
      entryOverride:o=>bad?{...o,payload:{...o.payload,nodeRevision:99,professionalContentVersion:version}}:o});
    const panel=await mountPanel(actual.transport,ordinaryContext);await panel.openRoleplay();expect(panel.data.practice.kind).not.toBe('ready');
    panel.startPractice();expect(actual.calls).toHaveLength(0);bad=false;await panel.openRoleplay();expect(panel.data.practice.kind).toBe('ready');
  }finally{vi.unstubAllGlobals();}
});
it.each(['round','professional'])('F07 a later hot history with the same known session and turn cannot claim changed %s identity',async(field)=>{
  try{
    let bad=false;
    const actual=fixture({nodeOverride:p=>bad&&p.artifacts.length?{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,...(field==='round'?{roundNumber:1}:{professionalContentVersion:'other-professional'})}}))}:p,
      entryOverride:o=>bad&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,reference:{...o.payload.reference,...(field==='round'?{roundNumber:1}:{professionalContentVersion:'other-professional'})}}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));
    await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');
    bad=true;await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'read-pending'});await panel.refreshPractice();expect(panel.data.practice.kind).toBe('read-pending');
    bad=false;await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',round:2,version:professionalContentVersion});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each(['roleplaySessionId','selectedTurnId'])('F07 cold legal reference still needs its existing well-formed persisted %s identity',async(field)=>{
  try{
    let cold=false;const actual=fixture({nodeOverride:p=>cold&&p.artifacts.length?{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,[field]:'not-a-persisted-uuid'}}))}:p});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));panel.closePreparation();cold=true;
    await panel.openRoleplay();expect(panel.data.practice.kind).toBe('unavailable');expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F06/F07 an established completed node revision cannot present a different current artifact at the same revision',async()=>{
  try{
    let changed=false;const replacement='f0000000-0000-4000-8000-000000000099';
    const actual=fixture({initialRevision:7,
      nodeOverride:p=>changed&&p.artifacts.length?{...p,node:{...p.node,outputRefs:[{type:'SCENE_ARTIFACT',id:replacement}]},artifacts:p.artifacts.map(a=>({...a,id:replacement,revision:a.revision+1}))}:p,
      entryOverride:o=>changed&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,reference:{...o.payload.reference,artifactId:replacement,revision:o.payload.reference.revision+1}}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');
    changed=true;await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'read-pending'});await panel.refreshPractice();expect(panel.data.practice.kind).toBe('read-pending');
    changed=false;await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',round:2,version:professionalContentVersion});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it('F06/F07 a genuinely higher consistent current corrected reference remains read-only, and the earlier selected ref then becomes stale',async()=>{
  try{
    let corrected=false;const replacement='f0000000-0000-4000-8000-000000000099';
    const actual=fixture({initialRevision:7,turnSource:round=>round===1?{modelRef:'older-turn-actual-model',promptVersionRef:'older-turn-actual-prompt'}:{},
      nodeOverride:p=>corrected&&p.artifacts.length?{...p,node:{...p.node,revision:p.node.revision+1,branchReasonCodes:['SIMULATION_SELECTION_CORRECTED'],outputRefs:[{type:'SCENE_ARTIFACT',id:replacement}]},artifacts:p.artifacts.map(a=>({...a,id:replacement,revision:a.revision+1,data:{...a.data,selectedTurnId:firstTurnId,roundNumber:1,modelRef:'older-turn-actual-model',promptVersionRef:'older-turn-actual-prompt'}}))}:p,
      entryOverride:o=>corrected&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1,reference:{...o.payload.reference,artifactId:replacement,revision:o.payload.reference.revision+1,roundNumber:1}}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('saved'));
    corrected=true;await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',round:1,version:professionalContentVersion});
    corrected=false;await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'read-pending'});expect(actual.calls).toHaveLength(5);
    corrected=true;await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',round:1,version:professionalContentVersion});expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});

// F07-R1: verified selected-turn provenance is a private fact of this
// authorized mounting, independent of whether a reference can be shown now.
const f07r1Failures = ['missing-artifact','unlinked-artifact','wrong-artifact-revision',
  'duplicate-artifact','mismatched-node-revision','mismatched-node-status',
  'entry-500','entry-timeout','entry-invalid-header','entry-invalid-body',
  'node-wrong-case','node-wrong-case-version','node-wrong-source','entry-wrong-case','entry-wrong-case-version','ambiguous-current'];
it.each(['received','drop'].flatMap(outcome=>f07r1Failures.map(failure=>[outcome,failure])))(
  'F07-R1 %s retains only verified selected provenance through repeated %s before recovering correct history',async(outcome,failure)=>{
    try{
      let mode='normal';
      const alternateCase='f0000000-0000-4000-8000-000000000099';
      const actual=fixture({initialRevision:7,selectOutcome:outcome,readFault:path=>mode==='failure'&&failure==='ambiguous-current'&&path==='/api/v1/cases'
        ?{statusCode:200,payload:{items:[{...overview,status:'OPEN'},{...overview,id:alternateCase,status:'OPEN'}]}}:undefined,nodeOverride:p=>{
        if(!p.artifacts.length)return p;
        if(mode==='failure'){
          if(failure==='node-wrong-case')return {...p,caseId:alternateCase};
          if(failure==='node-wrong-case-version')return {...p,caseVersion:p.caseVersion+1};
          if(failure==='node-wrong-source')return {...p,node:{...p.node,sourceNodeCode:'A4004'}};
          if(failure==='missing-artifact')return {...p,artifacts:[]};
          if(failure==='unlinked-artifact')return {...p,node:{...p.node,outputRefs:[]}};
          if(failure==='wrong-artifact-revision')return {...p,artifacts:p.artifacts.map(a=>({...a,revision:a.revision+1}))};
          if(failure==='duplicate-artifact')return {...p,artifacts:[...p.artifacts,...p.artifacts]};
          if(failure==='mismatched-node-status')return {...p,node:{...p.node,status:'IN_PROGRESS'}};
        }
        return {...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,
          modelRef:mode==='wrong-model'?'other-model':mode==='absent'?null:'synthetic-model',
          promptVersionRef:mode==='wrong-prompt'?'other-prompt':mode==='absent'?null:'synthetic-prompt'}}))};
      },entryOverride:o=>{
        if(o.payload.kind!=='HISTORY'||mode!=='failure')return o;
        if(failure==='entry-wrong-case')return {...o,payload:{...o.payload,caseId:alternateCase}};
        if(failure==='entry-wrong-case-version')return {...o,payload:{...o.payload,caseVersion:o.payload.caseVersion+1}};
        if(failure==='mismatched-node-revision')return {...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}};
        if(failure==='entry-500')return {statusCode:500,payload:{code:'INTERNAL_ERROR',message:'synthetic read outage'}};
        if(failure==='entry-timeout')return {...o,failure:'request:fail timeout'};
        if(failure==='entry-invalid-header')return {...o,header:{'content-type':'application/json'}};
        if(failure==='entry-invalid-body')return {...o,payload:{}};
        return o;
      }});
      const panel=await f02SecondRated(actual);f02Select(panel);
      await vi.waitFor(()=>expect(panel.data.practice.kind).toBe(outcome==='received'?'saved':'saved-reference'));
      const writes=actual.calls.length;
      for(const next of ['failure','failure','wrong-model','wrong-prompt','failure','wrong-model']){
        mode=next;await panel.openRoleplay();
        expect(['unavailable','read-pending']).toContain(panel.data.practice.kind);
        expect(panel.data.practice.selected).toBeUndefined();expect(panel.data.practice.turns).toBeUndefined();
        expect(panel.data.practiceInput).toBe('');
        await panel.retryPractice();expect(actual.calls).toHaveLength(writes);
      }
      // Historical absent/null sources make no conflicting assertion; they
      // also cannot erase the already verified source on a later hot read.
      mode='absent';await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');
      mode='wrong-prompt';await panel.openRoleplay();expect(panel.data.practice.kind).toBe('read-pending');
      mode='normal';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      expect(actual.calls).toHaveLength(writes);
    }finally{vi.unstubAllGlobals();}
  });
it.each(['received','drop'].flatMap(outcome=>['denied','changed-current'].map(boundary=>[outcome,boundary])))(
  'F07-R1 %s actual %s discards retained source even while the panel remains mounted',async(outcome,boundary)=>{
  try{
    let mode='normal';const actual=fixture({selectOutcome:outcome,readFault:path=>mode==='changed-current'&&path==='/api/v1/cases'
      ?{statusCode:200,payload:{items:[{...overview,id:'f0000000-0000-4000-8000-000000000099',status:'OPEN'}]}}:undefined,
      entryOverride:o=>mode==='denied'&&o.payload.kind==='HISTORY'
      ?{statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic definite denial'}}:o,
      nodeOverride:p=>({...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:mode==='new-read'?'historical-no-local-proof':'synthetic-model'}}))})});
    const panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe(outcome==='received'?'saved':'saved-reference'));
    mode=boundary;await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'unavailable'});
    mode='new-read';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});

// F09: the actual dispatched SELECT has a distinct pending identity before
// any independently verified HISTORY. A bad initial read must not make it
// an unrelated cold history or destroy its already known selected source.
const f09FirstFailures=['pair','wrong-node-status','wrong-node-case','wrong-entry-case',
  'ambiguous-current','missing-artifact','unlinked-artifact','wrong-artifact-revision',
  'duplicate-artifact','entry-500','entry-timeout','entry-invalid-header','entry-invalid-body'];
it.each(['received','drop'].flatMap(outcome=>f09FirstFailures.map(first=>[outcome,first])))(
  'F09 %s first %s preserves exact pending selection and source through repeated untrustworthy reads',async(outcome,first)=>{
    try{
      let mode='first';const otherCase='f0000000-0000-4000-8000-000000000099';
      const actual=fixture({initialRevision:7,selectOutcome:outcome,
        readFault:path=>mode==='first'&&first==='ambiguous-current'&&path==='/api/v1/cases'
          &&actual.calls.some(c=>c[0].endsWith('/select'))?{statusCode:200,payload:{items:[{...overview,status:'OPEN'},{...overview,id:otherCase,status:'OPEN'}]}}:undefined,
        nodeOverride:p=>{
          if(!p.artifacts.length)return p;
          if(mode==='first'){
            if(first==='wrong-node-status')return {...p,node:{...p.node,status:'IN_PROGRESS'}};
            if(first==='wrong-node-case')return {...p,caseId:otherCase};
            if(first==='missing-artifact')return {...p,artifacts:[]};
            if(first==='unlinked-artifact')return {...p,node:{...p.node,outputRefs:[]}};
            if(first==='wrong-artifact-revision')return {...p,artifacts:p.artifacts.map(a=>({...a,revision:a.revision+1}))};
            if(first==='duplicate-artifact')return {...p,artifacts:[...p.artifacts,...p.artifacts]};
          }
          return {...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,
            ...(mode==='wrong-turn'?{selectedTurnId:firstTurnId,roundNumber:1}:{}),
            modelRef:mode==='wrong-model'?'other-model':mode==='missing-sources'?null:'synthetic-model',
            promptVersionRef:mode==='wrong-prompt'?'other-prompt':mode==='missing-sources'?null:'synthetic-prompt'}}))};
        },
        entryOverride:o=>{
          if(o.payload.kind!=='HISTORY')return o;
          if(mode==='first'){
            if(first==='pair')return {...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}};
            if(first==='wrong-entry-case')return {...o,payload:{...o.payload,caseId:otherCase}};
            if(first==='entry-500')return readFailure500;
            if(first==='entry-timeout')return {...o,failure:'request:fail timeout'};
            if(first==='entry-invalid-header')return {...o,header:{'content-type':'application/json'}};
            if(first==='entry-invalid-body')return {...o,payload:{}};
          }
          if(mode==='wrong-turn')return {...o,payload:{...o.payload,reference:{...o.payload.reference,roundNumber:1}}};
          return o;
        }});
      const panel=await f02SecondRated(actual);f02Select(panel);
      await vi.waitFor(()=>expect(['unavailable','unconfirmed']).toContain(panel.data.practice.kind));
      const initial=panel.data.practice.kind,n=actual.calls.length;
      expect(n).toBe(5);expect(actual.selections[0]).toMatchObject({handoff:1,native:1});
      for(const next of ['first','wrong-model','wrong-prompt','wrong-turn','first','wrong-turn']){
        mode=next;await panel.openRoleplay();
        expect(['unavailable','unconfirmed','read-pending']).toContain(panel.data.practice.kind);
        expect(panel.data.practice.selected).toBeUndefined();expect(panel.data.practice.turns).toBeUndefined();
        await panel.retryPractice();await panel.resumePractice();f02Select(panel);expect(actual.calls).toHaveLength(n);
      }
      mode='missing-sources';await panel.openRoleplay();
      expect(panel.data.practice.kind).toBe(initial==='unavailable'||outcome==='drop'?'saved-reference':'saved');
      expect(panel.data.practice.kind==='saved'?panel.data.practice.selected.roundNumber:panel.data.practice.round).toBe(2);
      mode='wrong-model';await panel.openRoleplay();expect(panel.data.practice.kind).toBe('read-pending');
      mode='normal';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      expect(actual.calls).toHaveLength(n);
    }finally{vi.unstubAllGlobals();}
  });
it.each(['received','drop'].flatMap(outcome=>['denial','changed-current','exit','reconfigure'].map(boundary=>[outcome,boundary])))(
  'F09 %s pending exact choice cannot carry source or target into a real %s boundary',async(outcome,boundary)=>{
    try{
      let mode='first';const nextCase='f0000000-0000-4000-8000-000000000099';
      const actual=fixture({initialRevision:7,selectOutcome:outcome,
        readFault:path=>mode==='boundary'&&boundary==='changed-current'&&path==='/api/v1/cases'?{statusCode:200,payload:{items:[{...overview,id:nextCase,status:'OPEN'}]}}:undefined,
        entryOverride:o=>o.payload.kind!=='HISTORY'?o:mode==='first'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}}
          :mode==='boundary'&&boundary==='denial'?{statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic denial'}}
          :mode==='cold'?{...o,payload:{...o.payload,reference:{...o.payload.reference,roundNumber:1}}}:o,
        nodeOverride:p=>({...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,
          ...(mode==='cold'?{selectedTurnId:firstTurnId,roundNumber:1,modelRef:null,promptVersionRef:null}:{modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt'})}}))})});
      const panel=await f02SecondRated(actual);f02Select(panel);
      await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
      const n=actual.calls.length;
      mode='boundary';
      if(boundary==='exit')panel.closePreparation();
      else if(boundary==='reconfigure')panel.configure(actual.transport,ordinaryContext,locator);
      else {await panel.openRoleplay();expect(panel.data.practice.kind).toBe('unavailable');}
      mode='cold';await panel.openRoleplay();
      expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
      expect(actual.calls).toHaveLength(n);expect(panel.data.practiceInput).toBe('');
    }finally{vi.unstubAllGlobals();}
  });
it.each(['received','drop'])('F09 %s pending selection distinguishes authentic later correction from a naked higher revision or wrong known slot',async(outcome)=>{
  try{
    let mode='first';const replacement='f0000000-0000-4000-8000-000000000099';
    const changed=()=>['high-unexplained','higher-wrong-session','higher-wrong-slot','higher-wrong-source','corrected'].includes(mode);
    const actual=fixture({initialRevision:7,selectOutcome:outcome,nodeOverride:p=>{
      if(!p.artifacts.length)return p;
      if(!changed())return {...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt'}}))};
      const correction=mode!=='high-unexplained';
      return {...p,node:{...p.node,revision:p.node.revision+1,branchReasonCodes:correction?['SIMULATION_SELECTION_CORRECTED']:[],
        outputRefs:[{type:'SCENE_ARTIFACT',id:replacement}]},artifacts:p.artifacts.map(a=>({...a,id:replacement,revision:a.revision+1,data:{...a.data,
        ...(mode==='higher-wrong-session'?{roleplaySessionId:replacement}:{}),
        selectedTurnId:mode==='higher-wrong-source'?secondTurnId:firstTurnId,
        roundNumber:['higher-wrong-slot','higher-wrong-source'].includes(mode)?2:1,
        modelRef:mode==='higher-wrong-source'?'contradictory-known-source':null,promptVersionRef:null}}))};
    },entryOverride:o=>{
      if(o.payload.kind!=='HISTORY')return o;
      if(mode==='first')return {...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}};
      if(changed())return {...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1,
        reference:{...o.payload.reference,artifactId:replacement,revision:o.payload.reference.revision+1,
          roundNumber:['higher-wrong-slot','higher-wrong-source'].includes(mode)?2:1}}};
      return o;
    }});
    const panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    const n=actual.calls.length;
    for(const next of ['high-unexplained','higher-wrong-session','higher-wrong-slot','higher-wrong-source']){
      mode=next;await panel.openRoleplay();expect(['unavailable','unconfirmed','read-pending']).toContain(panel.data.practice.kind);expect(actual.calls).toHaveLength(n);
    }
    mode='corrected';await panel.openRoleplay();
    expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
    mode='normal';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'read-pending'});
    mode='corrected';await panel.refreshPractice();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
    expect(actual.calls).toHaveLength(n);
  }finally{vi.unstubAllGlobals();}
});
it.each(['trusted-contradiction','undispatched-invalid'])('F09 %s stays nonrecoverable after an inconsistent first post-command read',async(outcome)=>{
  try{
    let bad=true;
    const actual=fixture({...(outcome==='trusted-contradiction'?{selectReceiptOverride:p=>({...p,selectedTurn:{...p.selectedTurn,simulatedParentOutput:p.selectedTurn.simulatedParentOutput+'x'}})}:
      {localSelectFailure:'invalid',independentHistoryAfterLocalReject:true}),
      entryOverride:o=>bad&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}}:o});
    const panel=await f02SecondRated(actual);f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    expect(actual.selections[0]).toMatchObject(outcome==='trusted-contradiction'?{handoff:1,native:1,kind:'data'}:{handoff:0,native:0,kind:'invalid'});
    const n=actual.calls.length,reads=actual.entryReads.length;bad=false;
    await panel.openRoleplay();await panel.refreshPractice();await panel.retryPractice();f02Select(panel);
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});
    expect(actual.entryReads.length).toBe(reads);expect(actual.calls).toHaveLength(n);
    panel.closePreparation();await panel.openRoleplay();
    // Only a deliberate new mounting can view the independently authorized
    // current reference, never a receipt for the earlier unsafe command.
    expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls).toHaveLength(n);
  }finally{vi.unstubAllGlobals();}
});
it.each(['start','turn','rate'])('F09 nonrecoverable %s outcome cannot become an actionable cold START after a malformed post-command read',async(action)=>{
  try{
    let armed=false,fail=true,bad=true;
    const actual=fixture({writeFault:path=>{
      if(!armed||!fail)return;
      if((action==='start'&&path===basePath)||path.endsWith('/'+(action==='turn'?'turns':'rate'))){fail=false;return 'request:fail synthetic unknown';}
    },entryOverride:o=>armed&&!fail&&bad?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}}:o});
    const panel=action==='start'?await mountPanel(actual.transport,ordinaryContext):await auditFirstRound(actual);
    if(action==='start')await panel.openRoleplay();
    armed=true;if(action==='start')panel.startPractice();
    else if(action==='turn'){panel.updatePracticeInput({detail:{value:'未核实合成表达'}});await panel.submitPracticeTurn();}
    else panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:4}}});
    await vi.waitFor(()=>expect(panel.data.practice.kind).toBe('unavailable'));
    const n=actual.calls.length,reads=actual.entryReads.length;bad=false;
    await panel.openRoleplay();panel.startPractice();await panel.retryPractice();await panel.resumePractice();
    expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(actual.entryReads.length).toBe(reads);expect(actual.calls).toHaveLength(n);
    panel.closePreparation();await panel.openRoleplay();
    // The actual new mount is assessed from ordinary current authority.
    expect(panel.data.practice).toEqual({kind:'ready'});
    expect(actual.calls).toHaveLength(n);
  }finally{vi.unstubAllGlobals();}
});

// F10: a node revision cannot make an already verified INSERT-only artifact
// mutable. Compare only publicly disclosed immutable row facts in this mount.
const f10B='a0000000-0000-4000-8000-000000000001',f10C='a0000000-0000-4000-8000-000000000002';
const f10Src={type:'SCENE_ARTIFACT',id:'a0000000-0000-4000-8000-000000000097'};
const f10Meta={z:[1,{beta:true,alpha:'合成'}],a:null}; // generic JSON comparator fixture only
const f10Original=a=>({...a,sourceRefs:[f10Src],data:{...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt',
  modelAuthorityRef:'model-authority-synthetic',promptAuthorityRef:'prompt-authority-synthetic',technicalMeta:f10Meta}});
const f10RowFields=['createdAt','sourceRefs','modelAuthorityRef','promptAuthorityRef','nested-data','array-order',
  'new-data-key','missing-data-key','actor','provenance','type','schema','source-node','duplicate-same-id-other-rev','duplicate-revision-other-id'];
it.each(['received','drop'].flatMap(outcome=>f10RowFields.map(field=>[outcome,field])))(
  'F10 %s cannot alter already confirmed public artifact %s or poison the current node floor',async(outcome,field)=>{
    try{
      let phase='normal';
      const actual=fixture({initialRevision:7,selectOutcome:outcome,nodeOverride:n=>{
        if(!n.artifacts.length)return n;const a=f10Original(n.artifacts[0]);
        if(phase==='reordered'){const {modelRef,promptVersionRef,technicalMeta,...rest}=a.data;
          return {...n,artifacts:[{...a,sourceRefs:[{id:f10Src.id,type:f10Src.type}],data:{technicalMeta:{a:null,z:[1,{alpha:'合成',beta:true}]},...rest,promptVersionRef,modelRef}}]};}
        if(phase!=='bad')return {...n,artifacts:[a]};
        let altered=a,extra=[];
        switch(field){
          case 'createdAt':altered={...a,createdAt:'2026-01-01T00:00:00.000Z'};break;
          case 'sourceRefs':altered={...a,sourceRefs:[{...f10Src,id:f10C}]};break;
          case 'modelAuthorityRef':case 'promptAuthorityRef':altered={...a,data:{...a.data,[field]:'other-synthetic-authority'}};break;
          case 'nested-data':altered={...a,data:{...a.data,technicalMeta:{...f10Meta,z:[1,{beta:false,alpha:'合成'}]}}};break;
          case 'array-order':altered={...a,data:{...a.data,technicalMeta:{...f10Meta,z:[{beta:true,alpha:'合成'},1]}}};break;
          case 'new-data-key':altered={...a,data:{...a.data,technicalAdded:0}};break;
          case 'missing-data-key':{const {technicalMeta,...rest}=a.data;altered={...a,data:rest};break;}
          case 'actor':altered={...a,data:{...a.data,actorPersonId:family}};break;
          case 'provenance':altered={...a,data:{...a.data,provenance:'SELF_STATEMENT'}};break;
          case 'type':altered={...a,type:'SOLUTION_SUMMARY'};break;
          case 'schema':altered={...a,schemaVersion:'v2'};break;
          case 'source-node':altered={...a,sourceNodeCode:'A4004'};break;
          case 'duplicate-same-id-other-rev':extra=[{...a,revision:a.revision+1}];break;
          case 'duplicate-revision-other-id':extra=[{...a,id:f10C}];break;
        }
        return {...n,node:{...n.node,revision:10},artifacts:[altered,...extra]};
      },entryOverride:o=>phase==='bad'&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,nodeRevision:10}}:o});
      const panel=await f02SecondRated(actual);f02Select(panel);
      await vi.waitFor(()=>expect(panel.data.practice.kind).toBe(outcome==='received'?'saved':'saved-reference'));
      const n=actual.calls.length;
      phase='reordered';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      phase='bad';await panel.openRoleplay();expect(['read-pending','unavailable']).toContain(panel.data.practice.kind);
      expect(panel.data.practice.selected).toBeUndefined();expect(panel.data.practice.turns).toBeUndefined();
      phase='normal';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      await panel.retryPractice();expect(actual.calls).toHaveLength(n);
    }finally{vi.unstubAllGlobals();}
  });
const f10ChainCases=['same-ref-high','same-id-changed-turn','same-id-new-rev','other-id-same-rev','no-correction',
  'prior-id-reused','new-id-rev-regressed','impossible-gap','corrected-model','corrected-prompt','old-row-rewritten','high-ready','high-hold'];
it.each(['received','drop'].flatMap(outcome=>f10ChainCases.map(which=>[outcome,which])))(
  'F10 %s exact current artifact chain rejects %s while retaining authentic read',async(outcome,which)=>{
    try{
      let phase='initial';
      const secondGeneration=['prior-id-reused','new-id-rev-regressed','corrected-model','corrected-prompt','old-row-rewritten'].includes(which);
      const shape=()=>{
        if(phase==='initial')return {rev:8,id:referenceId,ar:1,round:2,branch:'SIMULATION_COMPLETE'};
        if(phase==='same-high')return {rev:10,id:referenceId,ar:1,round:2,branch:'SIMULATION_COMPLETE'};
        if(['corrected','corrected-null'].includes(phase))return {rev:9,id:f10B,ar:2,round:1,branch:'SIMULATION_SELECTION_CORRECTED'};
        if(phase==='true-second')return {rev:10,id:f10C,ar:3,round:2,branch:'SIMULATION_SELECTION_CORRECTED'};
        return {...({ 'same-id-changed-turn':{rev:10,id:referenceId,ar:1,round:1},'same-id-new-rev':{rev:10,id:referenceId,ar:2,round:1},
          'other-id-same-rev':{rev:10,id:f10B,ar:1,round:1},'no-correction':{rev:10,id:f10B,ar:2,round:1,branch:'SIMULATION_COMPLETE'},
          'prior-id-reused':{rev:10,id:referenceId,ar:3,round:2},'new-id-rev-regressed':{rev:11,id:f10C,ar:1,round:2},
          'impossible-gap':{rev:9,id:f10C,ar:3,round:1},'corrected-model':{rev:11,id:f10B,ar:2,round:1},
          'corrected-prompt':{rev:11,id:f10B,ar:2,round:1},'old-row-rewritten':{rev:10,id:f10C,ar:3,round:2},
          'high-ready':{rev:10,id:referenceId,ar:1,round:2},'high-hold':{rev:10,id:referenceId,ar:1,round:2} }[which]),...(!(which==='no-correction')?{branch:'SIMULATION_SELECTION_CORRECTED'}:{})};
      };
      const actual=fixture({initialRevision:7,selectOutcome:outcome,turnSource:round=>round===1?{modelRef:'first-round-model',promptVersionRef:'first-round-prompt'}:{},nodeOverride:n=>{
        if(!n.artifacts.length)return n;
        const a=f10Original(n.artifacts[0]),q=shape();
        if(phase==='bad'&&['high-ready','high-hold'].includes(which))return {...n,node:{...n.node,revision:q.rev,status:'IN_PROGRESS',outputRefs:[]},artifacts:[]};
        const artifact={...a,id:q.id,revision:q.ar,data:{...a.data,selectedTurnId:q.round===2?secondTurnId:firstTurnId,roundNumber:q.round,
          modelRef:q.round===1?'first-round-model':'synthetic-model',promptVersionRef:q.round===1?'first-round-prompt':'synthetic-prompt'}};
        if(phase==='corrected-null'){artifact.data.modelRef=null;artifact.data.promptVersionRef=null;}
        if(phase==='bad'&&which==='corrected-model')artifact.data.modelRef='other-model';
        if(phase==='bad'&&which==='corrected-prompt')artifact.data.promptVersionRef='other-prompt';
        const extras=phase==='bad'&&which==='old-row-rewritten'?[{...a,data:{...a.data,modelAuthorityRef:'altered'}}]:[];
        return {...n,node:{...n.node,revision:q.rev,branchReasonCodes:[q.branch],outputRefs:[{type:'SCENE_ARTIFACT',id:q.id}]},artifacts:[artifact,...extras]};
      },entryOverride:o=>{
        if(o.payload.kind!=='HISTORY')return o;const q=shape();
        if(phase==='bad'&&['high-ready','high-hold'].includes(which)){
          const {reference,...common}=o.payload;return {...o,payload:which==='high-ready'?{...common,kind:'READY',nodeRevision:q.rev,mode:'START',professionalContentVersion}
            :{...common,kind:'HOLD',nodeRevision:q.rev,reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'}};
        }
        return {...o,payload:{...o.payload,nodeRevision:q.rev,reference:{...o.payload.reference,artifactId:q.id,revision:q.ar,roundNumber:q.round}}};
      }});
      const panel=await f02SecondRated(actual);f02Select(panel);await vi.waitFor(()=>expect(panel.data.practice.kind).toBe(outcome==='received'?'saved':'saved-reference'));
      await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');const n=actual.calls.length;
      if(secondGeneration){phase='corrected';await panel.openRoleplay();expect(panel.data.practice.round).toBe(1);}
      if(['corrected-model','corrected-prompt'].includes(which)){phase='corrected-null';await panel.openRoleplay();expect(panel.data.practice.round).toBe(1);}
      phase=which==='same-ref-high'?'same-high':'bad';await panel.openRoleplay();
      if(which==='same-ref-high')expect(panel.data.practice.round).toBe(2);else expect(['read-pending','unavailable']).toContain(panel.data.practice.kind);
      phase=secondGeneration?'corrected':'initial';await panel.openRoleplay();
      expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:secondGeneration?1:2});
      phase='true-second';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      await panel.retryPractice();expect(actual.calls).toHaveLength(n);
    }finally{vi.unstubAllGlobals();}
  });
it.each(['received','drop','cold'].flatMap(origin=>['model','prompt','same-round-other-id','same-turn-other-round','professional-version'].map(wrong=>[origin,wrong])))(
  'F10 %s observed immutable turn in a new artifact still rejects conflicting %s',async(origin,wrong)=>{
    try{
      let mode='initial';const cold=origin==='cold',other='a0000000-0000-4000-8000-000000000096';
      const actual=fixture({initialRevision:7,selectOutcome:cold?'drop':origin,turnSource:round=>round===1?{modelRef:'other-legitimate-first-model',promptVersionRef:'other-legitimate-first-prompt'}:{},nodeOverride:n=>{
        if(!n.artifacts.length)return n;
        const a=n.artifacts[0],base={...a,data:{...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt'}};
        if(mode==='initial')return {...n,artifacts:[base]};
        const newer=mode==='bad',rev=cold?9:newer?10:9,id=cold?f10B:newer?f10C:f10B,ar=cold?2:newer?3:2;
        const data={...base.data,selectedTurnId:cold?secondTurnId:firstTurnId,roundNumber:cold?2:1,
          modelRef:cold?'synthetic-model':'other-legitimate-first-model',promptVersionRef:cold?'synthetic-prompt':'other-legitimate-first-prompt'};
        if(mode==='null'){data.modelRef=null;data.promptVersionRef=null;}
        if(newer){
          if(wrong==='model')data.modelRef='different-explicit-model';
          if(wrong==='prompt')data.promptVersionRef='different-explicit-prompt';
          if(wrong==='same-round-other-id')data.selectedTurnId=other;
          if(wrong==='same-turn-other-round')data.roundNumber=3;
          if(wrong==='professional-version')data.professionalContentVersion='changed-professional-version';
        }
        return {...n,node:{...n.node,revision:rev,branchReasonCodes:['SIMULATION_SELECTION_CORRECTED'],outputRefs:[{type:'SCENE_ARTIFACT',id}]},artifacts:[{...base,id,revision:ar,data}]};
      },entryOverride:o=>{
        if(o.payload.kind!=='HISTORY'||mode==='initial')return o;
        const newer=mode==='bad';return {...o,payload:{...o.payload,nodeRevision:cold?9:newer?10:9,
          reference:{...o.payload.reference,artifactId:cold?f10B:newer?f10C:f10B,revision:cold?2:newer?3:2,
            roundNumber:newer&&wrong==='same-turn-other-round'?3:cold?2:1,
            professionalContentVersion:newer&&wrong==='professional-version'?'changed-professional-version':professionalContentVersion}}};
      }});
      const panel=await f02SecondRated(actual);f02Select(panel);
      await vi.waitFor(()=>expect(panel.data.practice.kind).toBe(origin==='received'?'saved':'saved-reference'));
      const n=actual.calls.length;
      if(cold){panel.closePreparation();await panel.openRoleplay();expect(panel.data.practice.kind).toBe('saved-reference');}
      else {await panel.openRoleplay();mode='known';await panel.openRoleplay();expect(panel.data.practice.round).toBe(1);mode='null';await panel.openRoleplay();expect(panel.data.practice.round).toBe(1);}
      mode='bad';await panel.openRoleplay();expect(['read-pending','unavailable']).toContain(panel.data.practice.kind);
      mode=cold?'initial':'known';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:cold?2:1});
      expect(actual.calls).toHaveLength(n);
    }finally{vi.unstubAllGlobals();}
  });

// F11: each successful GET is an independent snapshot. A real peer HOLD
// between them is neither lost authority nor permission to send our draft.
it.each(['view','send','resume','rate','select','retry','start'])('F11 actual same-adult peer CREATE/HOLD during %s preserves only legitimate local pending progress',async(intent)=>{
  try{
    let holdNow=false;const actual=fixture({hold:()=>holdNow,initialRevision:8,...(intent==='retry'?{turnResults:['ok','hold','ok']}:{})});
    const p=await mountPanel(actual.transport,ordinaryContext);await p.openRoleplay();
    if(intent!=='start'){
      p.startPractice();await vi.waitFor(()=>expect(p.data.practice.kind).toBe('open'));
      p.updatePracticeInput({detail:{value:'已核热态轮'}});await p.submitPracticeTurn();
      if(intent==='rate'||intent==='select'){
        p.updatePracticeInput({detail:{value:'第二轮热态'}});await p.submitPracticeTurn();
        if(intent==='select'){p.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:5}}});await vi.waitFor(()=>expect(p.data.practice.turns[1].userRating).toBe(5));}
      }
      p.updatePracticeInput({detail:{value:'未派热草稿'}});
      if(intent==='retry'){await p.submitPracticeTurn();expect(p.data.practice.kind).toBe('hold');}
      if(intent==='resume'){await p.refreshPractice();expect(p.data.practice.kind).toBe('resume');}
    }
    const peer=await mountPanel(actual.transport,ordinaryContext);await peer.openRoleplay();expect(peer.data.practice.kind).toBe('ready');
    let armed=true;const before=actual.calls.length,request=actual.transport.request.bind(actual.transport);
    actual.transport.request=async(path,method,options)=>{
      if(armed&&method==='get'&&path.endsWith('/roleplays/entry')&&(intent==='start'||options.query?.sessionId)){
        armed=false;holdNow=true;peer.startPractice();await vi.waitFor(()=>expect(peer.data.practice.kind).toBe('hold'));holdNow=false;
      }
      return request(path,method,options);
    };
    if(intent==='view')await p.refreshPractice();
    else if(intent==='send')await p.submitPracticeTurn();
    else if(intent==='resume')await p.resumePractice();
    else if(intent==='rate'){p.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:4}}});}
    else if(intent==='select')f02Select(p);
    else if(intent==='retry')await p.retryPractice();
    else p.startPractice();
    await vi.waitFor(()=>expect(p.data.practice.kind).toBe('read-pending'));
    expect(p.data.practice.turns).toBeUndefined();expect(actual.calls.length).toBe(before+1);
    if(intent!=='start')expect(p.data.practiceInput).toBe('未派热草稿');
    await p.openRoleplay();
    expect(p.data.practice.kind).toBe(intent==='start'?'ready':'resume');
    if(intent!=='start'){
      expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
      expect(p.data.practice.turns).toHaveLength(['rate','select'].includes(intent)?2:1);
      expect(p.data.practiceInput).toBe('未派热草稿');
    }
    expect(actual.calls.length).toBe(before+1);
    if(intent==='view'||intent==='resume')await p.resumePractice();
    else if(intent==='start'){p.startPractice();await vi.waitFor(()=>expect(p.data.practice.kind).toBe('open'));}
    else await p.retryPractice();
    expect(actual.calls.length).toBe(before+(['view','resume'].includes(intent)?1:2));
    expect(p.data.practice.kind).toBe(intent==='select'?'saved':'open');
  }finally{vi.unstubAllGlobals();}
});
const f11PairCases=['gap-ready','gap-hold','gap-older','gap-high-unproven','gap-wrong-session','gap-wrong-session-rev',
  'gap-wrong-professional','gap-wrong-case','gap-wrong-node','same-rev-impossible-status','completed-and-later-ready',
  'same-session-newer-revision-paired','current-revision-403','current-case-changed'];
it.each(f11PairCases)('F11 %s distinguishes a potentially valid unpaired read from an invalid pointer',async(branch)=>{
  try{
    let phase='normal';const actual=fixture({initialRevision:8,nodeOverride:p=>{
      if(phase!=='test')return p;
      if(branch==='gap-wrong-node')return {...p,node:{...p.node,sourceNodeCode:'A4004'}};
      if(['same-rev-impossible-status','completed-and-later-ready'].includes(branch))return {...p,node:{...p.node,status:'COMPLETED'}};
      if(['gap-older','same-session-newer-revision-paired'].includes(branch))return {...p,node:{...p.node,revision:9}};
      return p;
    },entryOverride:o=>{
      if(phase!=='test'||!o.knownSession)return o;
      if(branch==='current-revision-403')return {statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic refusal'}};
      if(['same-rev-impossible-status','gap-older','gap-wrong-node'].includes(branch))return o;
      if(branch==='gap-hold'){const {mode,professionalContentVersion,session,...p}=o.payload;return {...o,payload:{...p,kind:'HOLD',nodeRevision:9,reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'}};}
      const p={...o.payload,nodeRevision:branch==='gap-high-unproven'?99:9};
      if(branch==='gap-wrong-session')p.session={...p.session,id:referenceId};
      if(['gap-wrong-session-rev','same-session-newer-revision-paired'].includes(branch))p.session={...p.session,revision:p.session.revision+1};
      if(branch==='gap-wrong-professional')p.professionalContentVersion='other-synthetic-version';
      if(branch==='gap-wrong-case')p.caseId=referenceId;
      return {...o,payload:p};
    },readFault:path=>phase==='test'&&branch==='current-case-changed'&&path==='/api/v1/cases'?{statusCode:200,payload:{items:[]}}:undefined});
    const p=await auditFirstRound(actual);p.updatePracticeInput({detail:{value:'未派热草稿'}});
    const n=actual.calls.length;phase='test';await p.submitPracticeTurn();
    const retain=['gap-ready','gap-hold','gap-older','gap-high-unproven'].includes(branch);
    expect(p.data.practice.kind).toBe(retain?'read-pending':'unavailable');expect(p.data.practice.turns).toBeUndefined();expect(actual.calls.length).toBe(n);
    phase='normal';await p.openRoleplay();expect(p.data.practice.kind).toBe(retain?'resume':'ready');
    expect(p.data.practiceInput).toBe(retain?'未派热草稿':'');expect(actual.entryReads.at(-1).sessionId).toBe(retain?sessionId:null);
    if(retain)expect(p.data.practice.turns).toHaveLength(1);
    expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});
it.each(['view','send'])('F11 actual independent completed selection during %s ends old draft only from a consistent same-session HISTORY',async(intent)=>{
  try{
    const actual=fixture({initialRevision:8}),p=await f02SecondRated(actual);
    p.updatePracticeInput({detail:{value:'完成前本人待交原稿'}});
    const n=actual.calls.length;let fired=false;const request=actual.transport.request.bind(actual.transport);
    actual.transport.request=async(path,method,options)=>{
      if(!fired&&method==='get'&&path.endsWith('/roleplays/entry')&&options.query?.sessionId){
        fired=true;
        const r=await request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select','post',{
          bearerToken:options.bearerToken,pathParams:{id:locator.caseId,sessionId:options.query.sessionId},
          header:{'Idempotency-Key':'11111111-1111-4111-8111-111111111111'},body:{expectedCaseVersion:locator.version,expectedSessionRevision:1,expectedNodeRevision:8,turnId:secondTurnId}});
        expect(r.kind).toBe('data');expect(r.status).toBe(200);
      }
      return request(path,method,options);
    };
    if(intent==='view')await p.refreshPractice();else await p.submitPracticeTurn();
    expect(p.data.practice.kind).toBe('read-pending');expect(p.data.practiceInput).toBe('完成前本人待交原稿');expect(p.data.practice.turns).toBeUndefined();
    await p.openRoleplay();expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(p.data.practiceInput).toBe('');expect(actual.calls.length).toBe(n+1);
  }finally{vi.unstubAllGlobals();}
});


// F12: SELECT binds a rated turn, not a stale numerical score. RATE alone
// requires an exact echo of the requested value. Preserve old F01/F05/F09
// synthetic inputs; a legitimate changed 1..5 may establish only an
// independently verified reference, never a guessed score or transcript.
it.each([
  ['F01',1,2],['F05',2,3],['F09',2,2],['lower edge',2,1],['upper edge',1,5],
])('F12 %s valid alternate rating on the same SELECT may only display exact current reference',async(_name,round,rating)=>{
  try {
    const actual=fixture({selectReceiptOverride:p=>({...p,selectedTurn:{...p.selectedTurn,userRating:rating}})});
    const panel=round===1?await f01Rated(actual):await f02SecondRated(actual);
    if(round===1)f01Select(panel);else f02Select(panel);
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round}));
    expect(actual.selections[0]).toMatchObject({handoff:1,native:1,kind:'data',status:200});
    expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round});
    expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([0,6,1.5])('F12 out-of-schema rating %s is not accepted as a selection receipt',async(rating)=>{
  try {
    const actual=fixture({selectReceiptOverride:p=>({...p,selectedTurn:{...p.selectedTurn,userRating:rating}})});
    const panel=await f02SecondRated(actual);f02Select(panel);
    // Existing F02: actual dispatch + invalid decoder may independently
    // establish its exact reference, not the malformed selected turn.
    await vi.waitFor(()=>expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2}));
    expect(actual.selections[0]).toMatchObject({handoff:1,native:1,kind:'invalid'});
    expect(panel.data.practice.selected).toBeUndefined();expect(actual.calls).toHaveLength(5);
  }finally{vi.unstubAllGlobals();}
});
it.each([
  ['before',1],['before',3],['presend',2],['presend',4],['presend',5],
  ['drop',3],['temporary',3],['split',3],['wrong-source',3],['wrong-turn',3],['wrong-revision',3],
  ['denied',3],['immutable-conflict',3],['null',3],
])('F12 same adult public RATE -> SELECT %s (%s) preserves independently verified identity',async(mode,score)=>{
  try {
    let phase=mode, peerSent=false, peerReceipt, selectionReceipt;
    const actual=fixture({
      initialRevision:8,
      ...(mode==='drop'?{selectOutcome:'drop'}:{}),
      ...(mode==='immutable-conflict'?{selectReceiptOverride:p=>({...p,selectedTurn:{...p.selectedTurn,
        createdAt:new Date(Date.parse(p.selectedTurn.createdAt)+86400000).toISOString()}})}:
        mode==='null'?{selectReceiptOverride:p=>({...p,selectedTurn:{...p.selectedTurn,userRating:null}})}:{}),
      entryOverride:o=>o.payload.kind!=='HISTORY'?o:
        phase==='temporary'?readFailure500:phase==='denied'?{statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic denial'}}:
        phase==='split'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}}:o,
      nodeOverride:p=>!p.artifacts.length?p:{...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,
        modelRef:phase==='wrong-source'?'other-synthetic-model':'synthetic-model',promptVersionRef:'synthetic-prompt',
        ...(phase==='wrong-turn'?{selectedTurnId:firstTurnId}:{}),
        }})).map(a=>phase==='wrong-revision'?{...a,revision:a.revision+1}:a)},
    });
    const panel=await f02SecondRated(actual);const send=actual.transport.request.bind(actual.transport);
    const peerRate=async()=>{
      peerSent=true;peerReceipt=await send('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate','post',{
        bearerToken:ordinaryContext.bearerToken,pathParams:{id:caseId,sessionId},
        header:{'Idempotency-Key':crypto.randomUUID()},body:{expectedCaseVersion:locator.version,turnId:secondTurnId,rating:score}});
      expect(peerReceipt).toMatchObject({kind:'data',status:200,data:{id:secondTurnId,sessionId,userRating:score}});
    };
    actual.transport.request=async(path,method,options)=>{
      const choosing=method==='post'&&path.endsWith('/select');
      if(choosing&&!peerSent)await peerRate();
      const result=await send(path,method,options);
      if(choosing)selectionReceipt=result;
      return result;
    };
    if(mode==='before')await peerRate();
    f02Select(panel);
    await vi.waitFor(()=>expect(selectionReceipt).toBeDefined());
    await vi.waitFor(()=>expect(panel.data.practice.kind).not.toBe('loading'));
    expect(actual.calls).toHaveLength(6);
    expect(actual.calls.at(-1)[1]).toMatchObject({turnId:secondTurnId,expectedNodeRevision:8,expectedSessionRevision:1});
    expect(actual.selections[0]).toMatchObject({native:1,handoff:1});
    if(['immutable-conflict','null'].includes(mode)){
      expect(panel.data.practice).toEqual({kind:'unconfirmed'});const n=actual.entryReads.length;
      await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'unconfirmed'});expect(actual.entryReads.length).toBe(n);
    }else if(mode==='denied'){
      expect(panel.data.practice).toEqual({kind:'unavailable'});
      phase='healthy';await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      expect(actual.entryReads.at(-1).sessionId).toBeNull(); // separately authorized current read, not earlier receipt
    }else{
      if(['temporary','split','wrong-source','wrong-turn','wrong-revision'].includes(mode)){
        expect(['unconfirmed','unavailable','read-pending']).toContain(panel.data.practice.kind);
        phase='healthy';await panel.openRoleplay();
      }
      const expected=score===5?'saved':'saved-reference';
      expect(panel.data.practice.kind).toBe(expected);
      if(expected==='saved-reference')expect(panel.data.practice).toEqual({kind:expected,version:professionalContentVersion,round:2});
      else expect(panel.data.practice.selected.userRating).toBe(5);
      expect(actual.entryReads.at(-1).sessionId).toBe(sessionId);
    }
    expect(actual.calls).toHaveLength(6);
    panel.closePreparation();await panel.openRoleplay();
    expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls).toHaveLength(6);
  }finally{vi.unstubAllGlobals();}
});

// F13: A has not issued the newly requested command. Another authorized
// context for the same adult may have completed its real session first. A
// valid current HISTORY is a read-only reference, never A's command receipt.
async function f13PeerCommand(actual,operation,body){
  const result=await actual.transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/'+operation,'post',{
    bearerToken:ordinaryContext.bearerToken,pathParams:{id:caseId,sessionId},
    header:{'Idempotency-Key':crypto.randomUUID()},body:{expectedCaseVersion:locator.version,...body}});
  expect(result).toMatchObject({kind:'data',status:operation==='turns'?201:200});return result;
}
async function f13PeerPractice(actual){
  const result=await actual.transport.request('/api/v1/cases/{id}/digital-use/roleplays','post',{
    bearerToken:ordinaryContext.bearerToken,pathParams:{id:caseId},header:{'Idempotency-Key':crypto.randomUUID()},
    body:{expectedCaseVersion:locator.version,professionalContentVersion}});
  expect(result).toMatchObject({kind:'data',status:201,data:{id:sessionId,revision:1}});
  for(const text of ['先商量','再讨论'])await f13PeerCommand(actual,'turns',{expectedSessionRevision:1,simulatedChildInput:text});
  await f13PeerCommand(actual,'rate',{turnId:secondTurnId,rating:5});
}
async function f13ChoosePeer(actual,turnId=secondTurnId,expectedNodeRevision=8){
  const r=await f13PeerCommand(actual,'select',{turnId,expectedSessionRevision:1,expectedNodeRevision});
  expect(r.data.session).toMatchObject({id:sessionId,status:'COMPLETED',revision:2,selectedTurnId:turnId});
}
async function f13Invoke(panel,intent){
  if(intent==='view')await panel.refreshPractice();
  else if(intent==='resume')await panel.resumePractice();
  else if(intent==='start')panel.startPractice();
  else if(intent==='turn')await panel.submitPracticeTurn();
  else if(intent==='rate')panel.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:2}}});
  else if(intent==='select')f02Select(panel);
  else await panel.retryPractice();
  await vi.waitFor(()=>expect(panel.data.practice.kind).not.toBe('loading'));
}
it.each(['view','resume','start','turn','rate','select','retry-start','retry-turn','retry-rate','retry-select'])
('F13 unissued %s ends only the old intention when a directly verified current HISTORY is already available',async(intent)=>{
  try{
    let hold=false;
    const actual=fixture({initialRevision:8,entryOverride:o=>{
      if(!hold||o.payload.kind!=='READY')return o;
      const {mode,professionalContentVersion,session,...entry}=o.payload;
      return {...o,payload:{...entry,kind:'HOLD',reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'}};
    }});
    const cold=['start','retry-start'].includes(intent);
    const panel=cold?await mountPanel(actual.transport,ordinaryContext):await f02SecondRated(actual);
    if(cold)await panel.openRoleplay();
    else panel.updatePracticeInput({detail:{value:'本人尚未发送的草稿'}});
    if(intent==='resume')await panel.refreshPractice();
    if(intent.startsWith('retry-')){
      hold=true;const n=actual.calls.length;
      await f13Invoke(panel,intent.slice(6));expect(panel.data.practice.kind).toBe('hold');expect(actual.calls.length).toBe(n);hold=false;
    }
    if(cold)await f13PeerPractice(actual);
    await f13ChoosePeer(actual);
    const before=actual.calls.length;
    await f13Invoke(panel,intent);
    expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(panel.data.practiceInput).toBe('');expect(actual.calls.length).toBe(before);
    expect(actual.entryReads.at(-1).sessionId).toBe(cold?null:sessionId);
    await panel.openRoleplay();expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls.length).toBe(before);
  }finally{vi.unstubAllGlobals();}
});
it.each(['scope-denied','wrong-actor','wrong-session','wrong-source','wrong-professional','no-output-ref','no-artifact','wrong-version','stale-paired','split','timeout'])
('F13 unissued TURN %s cannot present an unverified HISTORY or dispatch the draft',async(reason)=>{
  try{
    let fault=false;
    const actual=fixture({initialRevision:8,
      entryOverride:o=>{
        if(!fault||o.payload.kind!=='HISTORY')return o;
        if(reason==='scope-denied')return {statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic denial'}};
        if(reason==='timeout')return {...o,failure:'request:fail timeout'};
        return {...o,payload:{...o.payload,...(reason==='stale-paired'?{nodeRevision:7}:reason==='split'?{nodeRevision:10}:{})}};
      },
      nodeOverride:p=>{
        if(!fault||!p.artifacts.length)return p;
        if(reason==='no-artifact')return {...p,artifacts:[]};
        if(reason==='no-output-ref')return {...p,node:{...p.node,outputRefs:[]}};
        if(reason==='stale-paired')return {...p,node:{...p.node,revision:7}};
        const change= a=>({...a,
          ...(reason==='wrong-version'?{revision:a.revision+1}:{}),
          data:{...a.data,...(reason==='wrong-actor'?{actorPersonId:family}:reason==='wrong-session'?{roleplaySessionId:referenceId}:
            reason==='wrong-source'?{modelRef:'other-synthetic-model'}:reason==='wrong-professional'?{professionalContentVersion:'other-synthetic-version'}:{})}});
        return {...p,artifacts:p.artifacts.map(change)};
      }});
    const panel=await f02SecondRated(actual);panel.updatePracticeInput({detail:{value:'不能误发的草稿'}});
    await f13ChoosePeer(actual);
    fault=true;const before=actual.calls.length;
    await panel.submitPracticeTurn();
    expect(['unavailable','read-pending']).toContain(panel.data.practice.kind);
    expect(panel.data.practice.selected).toBeUndefined();expect(panel.data.practice.turns).toBeUndefined();
    expect(actual.calls.length).toBe(before);
    fault=false;await panel.openRoleplay();
    expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(panel.data.practiceInput).toBe('');expect(actual.calls.length).toBe(before);
  }finally{vi.unstubAllGlobals();}
});
it.each(['turn','select'])('F13 already-issued unknown %s must not use the unissued-current-read shortcut',async(intent)=>{
  try{
    let lost=false,armed=false;
    const actual=fixture({initialRevision:8,writeFault:path=>{
      if(armed&&!lost&&path.endsWith(intent==='turn'?'/turns':'/select')){lost=true;return 'request:fail synthetic unknown';}
    }});
    const panel=await f02SecondRated(actual);
    panel.ratePractice({currentTarget:{dataset:{turnId:firstTurnId,rating:3}}});
    await vi.waitFor(()=>expect(panel.data.practice.turns[0].userRating).toBe(3));
    panel.updatePracticeInput({detail:{value:'已派但未核本人原话'}});
    const raw=actual.transport.request.bind(actual.transport);
    actual.transport.request=async(path,method,options)=>{
      const peerAfterIssue=armed&&!lost&&method==='post'&&path.endsWith(intent==='turn'?'/turns':'/select');
      const result=await raw(path,method,options);
      if(peerAfterIssue)await f13ChoosePeer(actual,firstTurnId);
      return result;
    };
    armed=true;const before=actual.calls.length;await f13Invoke(panel,intent);
    expect(['unconfirmed','unavailable']).toContain(panel.data.practice.kind);
    expect(panel.data.practice.selected).toBeUndefined();expect(actual.calls.length).toBe(before+2);
    const n=actual.calls.length;
    await panel.openRoleplay();expect(['unconfirmed','unavailable']).toContain(panel.data.practice.kind);
    expect(actual.calls.length).toBe(n);
    panel.closePreparation();await panel.openRoleplay();
    expect(panel.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:1});
    expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});

// F13-R1: a same-binding result that explicitly contradicts an already
// verified TURN cannot become a cold, unknown-source read after display
// clearing. Keep its technical identity only, never another transcript.
it.each(['view','resume','turn','rate','select','retry-turn','retry-rate','retry-select'].flatMap(
 intent=>['modelRef','promptVersionRef'].map(field=>[intent,field])))
('F13-R1 %s with conflicting known %s stays private through repeated reads and structural clearing',async(intent,field)=>{
  try{
    let phase='normal',hold=false;
    const actual=fixture({initialRevision:8,entryOverride:o=>{
      if(hold&&o.payload.kind==='READY'){
        const {mode,professionalContentVersion,session,...p}=o.payload;
        return {...o,payload:{...p,kind:'HOLD',reasonCode:'DOWNSTREAM_AI_UNAVAILABLE'}};
      }
      return o;
    },nodeOverride:p=>{
      if(!p.artifacts.length)return p;
      if(phase==='missing')return {...p,artifacts:[]};
      return {...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,
        modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt',
        ...(phase==='bad'?{[field]:'other-synthetic-source'}:{})}}))};
    }});
    const p=await f02SecondRated(actual);p.updatePracticeInput({detail:{value:'隐藏的合成草稿'}});
    if(intent==='resume')await p.refreshPractice();
    if(intent.startsWith('retry-')){hold=true;await f13Invoke(p,intent.slice(6));expect(p.data.practice.kind).toBe('hold');hold=false;}
    await f13ChoosePeer(actual);
    const n=actual.calls.length;
    const notSaved=()=>{expect(['read-pending','unavailable']).toContain(p.data.practice.kind);expect(p.data.practice.turns).toBeUndefined();expect(p.data.practice.selected).toBeUndefined();expect(actual.calls.length).toBe(n);};
    phase='bad';await f13Invoke(p,intent);notSaved();
    await p.openRoleplay();notSaved();
    expect(actual.entryReads.at(-1).sessionId).toBe(sessionId); // same genuine unissued scope
    phase='missing';await p.openRoleplay();notSaved(); // private display may be cleared
    phase='bad';await p.openRoleplay();notSaved(); // must not have erased known provenance
    phase='normal';await p.openRoleplay();
    expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(p.data.practiceInput).toBe('');expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});
it.each(['missing-artifact','missing-output','wrong-scope','repeated-shape'])
('F13-R1 same scope with %s first must keep known technical provenance even without visible hot session',async(failure)=>{
  try{
    let phase='normal';
    const actual=fixture({initialRevision:8,
      entryOverride:o=>phase==='shape'&&failure==='wrong-scope'&&o.payload.kind==='HISTORY'?{...o,payload:{...o.payload,caseId:referenceId}}:o,
      nodeOverride:p=>{
        if(!p.artifacts.length)return p;
        if(phase==='shape'&&failure==='missing-artifact')return {...p,artifacts:[]};
        if(phase==='shape'&&failure==='missing-output')return {...p,node:{...p.node,outputRefs:[]}};
        if(phase==='shape'&&failure==='repeated-shape')return {...p,artifacts:p.artifacts.map(a=>({...a,revision:a.revision+1}))};
        return {...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,modelRef:phase==='bad'?'other-synthetic-model':'synthetic-model',promptVersionRef:'synthetic-prompt'}}))};
      }});
    const p=await f02SecondRated(actual);await f13ChoosePeer(actual);
    const n=actual.calls.length;
    phase='shape';await f13Invoke(p,'rate');
    expect(['unavailable','read-pending']).toContain(p.data.practice.kind);
    if(failure==='repeated-shape')await p.openRoleplay();
    phase='bad';await p.openRoleplay();expect(['unavailable','read-pending']).toContain(p.data.practice.kind);
    expect(p.data.practice.selected).toBeUndefined();expect(p.data.practice.turns).toBeUndefined();
    phase='normal';await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});
it.each(['omitted','null','scope-denial','exit'])
('F13-R1 retained known source does not invent authority for %s',async(kind)=>{
  try{
    let phase='normal';
    const actual=fixture({initialRevision:8,
      entryOverride:o=>phase==='denied'&&o.payload.kind==='HISTORY'?{statusCode:403,payload:{code:'FORBIDDEN',message:'synthetic refusal'}}:o,
      nodeOverride:p=>!p.artifacts.length?p:{...p,artifacts:p.artifacts.map(a=>{
        const data={...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt'};
        if(phase==='missing')return {...a,revision:a.revision+1,data};
        if(phase==='bad')data.modelRef='other-synthetic-model';
        if(phase==='omitted')delete data.modelRef;
        if(phase==='null')data.modelRef=null;
        return {...a,data};
      })}});
    const p=await f02SecondRated(actual);await f13ChoosePeer(actual);const n=actual.calls.length;
    phase='bad';await p.refreshPractice();expect(['read-pending','unavailable']).toContain(p.data.practice.kind);
    if(kind==='scope-denial'){phase='denied';await p.openRoleplay();expect(p.data.practice.kind).toBe('unavailable');phase='normal';}
    else if(kind==='exit'){p.closePreparation();phase='normal';}
    else{phase='missing';await p.openRoleplay();expect(['read-pending','unavailable']).toContain(p.data.practice.kind);phase=kind;}
    await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls.length).toBe(n);expect(p.data.practiceInput).toBe('');
    if(kind==='scope-denial'||kind==='exit')expect(actual.entryReads.at(-1).sessionId).toBeNull();
  }finally{vi.unstubAllGlobals();}
});

// F13-R2: the persisted UUID is global. A bad artifact's claimed session
// cannot hide an already verified turn's immutable origin after display loss.
it.each([
 ['first','missing'],['second','missing'],['second','direct'],['second','scope'],['first','split'],
 ['second','equivalent-uuid'],['second','same-slot'],['second','same-id-other-round'],['third','unknown'],
])('F13-R2 observed identity %s with %s is reconciled only with real current authority',async(which,fault)=>{
  try{
    let phase='normal';
    const third='f0000000-0000-4000-8000-000000000098',other='a0000000-0000-4000-8000-000000000097';
    const actual=fixture({initialRevision:8,turnIdForRound:n=>n===1?firstTurnId:n===2?secondTurnId:third,
      entryOverride:o=>o.payload.kind!=='HISTORY'?o:
        phase==='scope'?{...o,payload:{...o.payload,caseId:referenceId}}:
        phase==='split'?{...o,payload:{...o.payload,nodeRevision:o.payload.nodeRevision+1}}:
        phase==='bad'&&fault==='same-id-other-round'?{...o,payload:{...o.payload,reference:{...o.payload.reference,roundNumber:3}}}:o,
      nodeOverride:p=>{
        if(!p.artifacts.length)return p;
        if(phase==='missing')return {...p,artifacts:[]};
        return {...p,artifacts:p.artifacts.map(a=>({...a,data:{...a.data,
          modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt',
          ...(phase==='bad'?fault==='same-slot'?{selectedTurnId:other}:fault==='same-id-other-round'?{roundNumber:3}:
            {roleplaySessionId:other,...(fault==='equivalent-uuid'?{selectedTurnId:a.data.selectedTurnId.toUpperCase()}:{} )}:{})}}))};
      }});
    const p=await f02SecondRated(actual);p.updatePracticeInput({detail:{value:'尚未派的本人草稿'}});
    const selected=which==='first'?firstTurnId:which==='third'?third:secondTurnId;
    if(which==='third')await f13PeerCommand(actual,'turns',{expectedSessionRevision:1,simulatedChildInput:'A从未观察的第三轮'});
    await f13PeerCommand(actual,'rate',{turnId:selected,rating:3});await f13ChoosePeer(actual,selected);
    const n=actual.calls.length;
    phase=fault==='direct'?'bad':fault==='scope'?'scope':fault==='split'?'split':'missing';
    await p.submitPracticeTurn();expect(['unavailable','read-pending']).toContain(p.data.practice.kind);expect(actual.calls.length).toBe(n);
    if(which!=='third'){
      phase='bad';await p.openRoleplay();expect(['unavailable','read-pending']).toContain(p.data.practice.kind);
      await p.openRoleplay();expect(['unavailable','read-pending']).toContain(p.data.practice.kind);
    }
    phase='normal';await p.openRoleplay();
    expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:which==='first'?1:which==='third'?3:2});
    expect(p.data.practiceInput).toBe('');expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});

// C-UUID-01: the generated UUID contract admits either hexadecimal case.
// Only declared UUID identity fields are equivalent; all opaque data stays exact.
const cUuidShape=p=>({
  ...p,id:p.id.toUpperCase(),
  data:{...p.data,actorPersonId:p.data.actorPersonId.toUpperCase(),
    roleplaySessionId:p.data.roleplaySessionId.toUpperCase(),selectedTurnId:p.data.selectedTurnId.toUpperCase()},
});
const cUuidRef='a0000000-0000-4000-8000-000000000097';
it.each(['row-only','output-only','entry-only','all-identities','typed-source-refs','higher-same-id','cold'])(
  'C-UUID-01 same stored UUID is continuous for %s',async(mode)=>{
    try{
      let upper=false;
      const refs=[{type:'SCENE_ARTIFACT',id:cUuidRef},{type:'RECORD_MARKER',markerCode:'A200401',evidenceRefs:[{type:'ASSERTION',id:cUuidRef}]}];
      const actual=fixture({initialRevision:8,nodeOverride:n=>{
        if(!n.artifacts.length)return n;
        const artifacts=n.artifacts.map(a=>{
          let row={...a,data:{...a.data,modelRef:'synthetic-model',promptVersionRef:'synthetic-prompt'},sourceRefs:refs};
          if(!upper)return row;
          if(['row-only','higher-same-id','cold'].includes(mode))row={...row,id:row.id.toUpperCase()};
          if(mode==='all-identities')row=cUuidShape(row);
          if(mode==='typed-source-refs')row={...row,sourceRefs:refs.map(r=>r.type==='RECORD_MARKER'?{...r,evidenceRefs:r.evidenceRefs.map(q=>({...q,id:q.id.toUpperCase()}))}:{...r,id:r.id.toUpperCase()})};
          return row;
        });
        const node={...n.node,revision:upper&&mode==='higher-same-id'?n.node.revision+2:n.node.revision,
          outputRefs:upper&&['output-only','all-identities'].includes(mode)?n.node.outputRefs.map(r=>({...r,id:r.id.toUpperCase()})):n.node.outputRefs};
        return {...n,caseId:upper&&mode==='all-identities'?n.caseId.toUpperCase():n.caseId,node,artifacts};
      },entryOverride:o=>o.payload.kind==='HISTORY'&&upper?{...o,payload:{...o.payload,
        caseId:mode==='all-identities'?o.payload.caseId.toUpperCase():o.payload.caseId,
        nodeRevision:mode==='higher-same-id'?o.payload.nodeRevision+2:o.payload.nodeRevision,
        reference:{...o.payload.reference,artifactId:['entry-only','all-identities','cold'].includes(mode)?o.payload.reference.artifactId.toUpperCase():o.payload.reference.artifactId}}}:o});
      const p=await f02SecondRated(actual);f02Select(p);await vi.waitFor(()=>expect(p.data.practice.kind).toBe('saved'));
      const n=actual.calls.length;await p.openRoleplay();expect(p.data.practice.kind).toBe('saved-reference');
      if(mode==='cold')p.closePreparation();
      upper=true;await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      upper=false;await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      expect(actual.calls.length).toBe(n);
    }finally{vi.unstubAllGlobals();}
});
it.each(['opaque','model','prompt','professional','duplicate-uuid','new-id-same-revision','old-id-new-revision','different-session','different-actor','malformed','ref-type','ref-order'])(
  'C-UUID-01 %s is not a representation-only change',async(mode)=>{
    try{
      let corrupt=false;
      const actual=fixture({initialRevision:8,turnSource:()=>({modelRef:cUuidRef,promptVersionRef:cUuidRef}),
        nodeOverride:n=>{
          if(!n.artifacts.length)return n;
          const a=n.artifacts[0],base={...a,data:{...a.data,modelRef:cUuidRef,promptVersionRef:cUuidRef,opaqueUuid:cUuidRef},
            sourceRefs:[{type:'SCENE_ARTIFACT',id:cUuidRef},{type:'ASSERTION',id:referenceId}]};
          if(!corrupt)return {...n,artifacts:[base]};
          if(mode==='duplicate-uuid')return {...n,artifacts:[base,{...base,id:base.id.toUpperCase(),revision:base.revision+1}]};
          if(mode==='new-id-same-revision')return {...n,node:{...n.node,outputRefs:[{type:'SCENE_ARTIFACT',id:cUuidRef}]},artifacts:[{...base,id:cUuidRef}]};
          if(mode==='old-id-new-revision')return {...n,node:{...n.node,revision:n.node.revision+1,branchReasonCodes:['SIMULATION_SELECTION_CORRECTED'],outputRefs:[{type:'SCENE_ARTIFACT',id:base.id.toUpperCase()}]},artifacts:[{...base,id:base.id.toUpperCase(),revision:base.revision+1}]};
          const row=cUuidShape(base);
          if(mode==='opaque')row.data.opaqueUuid=cUuidRef.toUpperCase();
          if(mode==='model')row.data.modelRef=cUuidRef.toUpperCase();
          if(mode==='prompt')row.data.promptVersionRef=cUuidRef.toUpperCase();
          if(mode==='professional')row.data.professionalContentVersion=professionalContentVersion.toUpperCase();
          if(mode==='different-session')row.data.roleplaySessionId=cUuidRef;
          if(mode==='different-actor')row.data.actorPersonId=family;
          if(mode==='malformed')row.data.roleplaySessionId='not-a-uuid';
          if(mode==='ref-type')row.sourceRefs=[{...base.sourceRefs[0],type:'ASSERTION'},base.sourceRefs[1]];
          if(mode==='ref-order')row.sourceRefs=[...base.sourceRefs].reverse();
          return {...n,artifacts:[row]};
        },entryOverride:o=>!corrupt||o.payload.kind!=='HISTORY'?o:{...o,payload:{...o.payload,
          nodeRevision:mode==='old-id-new-revision'?o.payload.nodeRevision+1:o.payload.nodeRevision,
          reference:{...o.payload.reference,
            artifactId:mode==='new-id-same-revision'?cUuidRef:mode==='old-id-new-revision'?o.payload.reference.artifactId.toUpperCase():o.payload.reference.artifactId,
            revision:mode==='old-id-new-revision'?o.payload.reference.revision+1:o.payload.reference.revision,
            professionalContentVersion:mode==='professional'?professionalContentVersion.toUpperCase():professionalContentVersion}}}});
      const p=await f02SecondRated(actual);f02Select(p);await vi.waitFor(()=>expect(p.data.practice.kind).toBe('saved'));
      const n=actual.calls.length;await p.openRoleplay();expect(p.data.practice.kind).toBe('saved-reference');
      corrupt=true;await p.openRoleplay();expect(['unavailable','read-pending']).toContain(p.data.practice.kind);
      corrupt=false;await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
      expect(actual.calls.length).toBe(n);
    }finally{vi.unstubAllGlobals();}
});
it('C-UUID-01 actual CREATE/TURN/RATE/SELECT typed response identity is equal without changing opaque text',async()=>{
  try{
    const actual=fixture({initialRevision:8,afterBusiness:o=>{
      const p=o.payload;
      if(o.path==='roleplays')return f03Response(o.statusCode,{...p,id:p.id.toUpperCase(),actorPersonId:p.actorPersonId.toUpperCase(),caseId:p.caseId.toUpperCase(),familyId:p.familyId.toUpperCase()});
      if(o.path==='turns'||o.path==='rate')return f03Response(o.statusCode,{...p,id:p.id.toUpperCase(),sessionId:p.sessionId.toUpperCase()});
    },entryOverride:o=>({...o,payload:{...o.payload,caseId:o.payload.caseId.toUpperCase(),
      ...(o.payload.kind==='READY'&&o.payload.mode==='RESUME'?{session:{...o.payload.session,id:o.payload.session.id.toLowerCase()}}:{})}}),
    nodeOverride:n=>({...n,caseId:n.caseId.toUpperCase()}),selectReceiptOverride:p=>({...p,session:{...p.session,id:p.session.id.toLowerCase(),selectedTurnId:p.session.selectedTurnId.toUpperCase()},
      selectedTurn:{...p.selectedTurn,id:p.selectedTurn.id.toLowerCase(),sessionId:p.selectedTurn.sessionId.toLowerCase()}})});
    const p=await mountPanel(actual.transport,ordinaryContext);
    await p.openRoleplay();p.startPractice();await vi.waitFor(()=>expect(p.data.practice.kind).toBe('open'));
    for(const text of ['第一轮合成','第二轮合成']){p.updatePracticeInput({detail:{value:text}});await p.submitPracticeTurn();expect(p.data.practice.kind).toBe('open');}
    expect(p.data.practice.turns.map(t=>t.id)).toEqual([firstTurnId.toUpperCase(),secondTurnId.toUpperCase()]);
    p.ratePractice({currentTarget:{dataset:{turnId:secondTurnId,rating:5}}});await vi.waitFor(()=>expect(p.data.practice.turns[1].userRating).toBe(5));
    f02Select(p);await vi.waitFor(()=>expect(p.data.practice.kind).toBe('saved'));
    expect(p.data.practice.selected.id).toBe(secondTurnId);
    await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:2});
    expect(actual.calls.length).toBe(5);
  }finally{vi.unstubAllGlobals();}
});

// F-ROUND-GAP-01: actual TURN is allocated under the server session lock,
// not a client expected round. The page may know only some stored rounds.
const gapIds=[firstTurnId,secondTurnId,'f0000000-0000-4000-8000-000000000091','f0000000-0000-4000-8000-000000000092','f0000000-0000-4000-8000-000000000093'];
async function gapStart(actual){
  const p=await mountPanel(actual.transport,ordinaryContext);await p.openRoleplay();p.startPractice();
  await vi.waitFor(()=>expect(p.data.practice.kind).toBe('open'));return p;
}
async function sendGap(p,text){p.updatePracticeInput({detail:{value:text}});await p.submitPracticeTurn();}
it.each(['peer-first','peer-between','two-gaps','explicit-hold-retry'])
('F-ROUND-GAP-01 real same-session peer TURN advances server sequence while only true local receipts are displayed: %s',async(mode)=>{
  try{
    const actual=fixture({initialRevision:8,turnIdForRound:n=>gapIds[n-1],...(mode==='explicit-hold-retry'?{turnResults:['ok','ok','hold','ok']}:{})});
    const p=await gapStart(actual);
    if(mode!=='peer-first')await sendGap(p,'A真实第一轮');
    const r=await f13PeerCommand(actual,'turns',{expectedSessionRevision:1,simulatedChildInput:'B本页未观察的合法表达'});
    expect(r.data.roundNumber).toBe(mode==='peer-first'?1:2);
    await sendGap(p,'A真实新表达');
    if(mode==='explicit-hold-retry'){
      expect(p.data.practice).toMatchObject({kind:'hold',pending:'A真实新表达',turns:[{roundNumber:1}]});
      const n=actual.calls.length;await p.openRoleplay();expect(p.data.practice.kind).toBe('resume');expect(actual.calls.length).toBe(n);
      await p.retryPractice();expect(actual.calls.length).toBe(n+1);
    }
    const rounds=mode==='peer-first'?[2]:[1,3];
    expect(p.data.practice.kind).toBe('open');expect(p.data.practice.turns.map(t=>t.roundNumber)).toEqual(rounds);
    expect(p.data.practice.turns.some(t=>t.simulatedChildInput==='B本页未观察的合法表达')).toBe(false);
    expect(p.data.practiceInput).toBe('');
    if(mode==='two-gaps'){
      const again=await f13PeerCommand(actual,'turns',{expectedSessionRevision:1,simulatedChildInput:'B另条合法表达'});
      expect(again.data.roundNumber).toBe(4);await sendGap(p,'A随后第5轮');
      expect(p.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,3,5]);
    }
    const own=p.data.practice.turns.at(-1);
    p.ratePractice({currentTarget:{dataset:{turnId:own.id,rating:4}}});await vi.waitFor(()=>expect(p.data.practice.turns.at(-1).userRating).toBe(4));
    const n=actual.calls.length;
    p.selectPractice({currentTarget:{dataset:{turnId:own.id}}});
    if(mode==='peer-first'){
      await vi.waitFor(()=>expect(p.data.practice.kind).toBe('open'));expect(actual.calls.length).toBe(n);
      // A real additional local row, not the numeric gap, establishes another known source.
      await sendGap(p,'A本页另一已核轮');expect(p.data.practice.turns.map(t=>t.roundNumber)).toEqual([2,3]);
      p.selectPractice({currentTarget:{dataset:{turnId:own.id}}});
    }
    await vi.waitFor(()=>expect(p.data.practice.kind).toBe('saved'));
    expect(p.data.practice.selected.roundNumber).toBe(own.roundNumber);
    await p.openRoleplay();expect(p.data.practice).toEqual({kind:'saved-reference',version:professionalContentVersion,round:own.roundNumber});
  }finally{vi.unstubAllGlobals();}
});
it.each(['lower-unseen-slot','same-slot','old-global-id','outside-pg-integer','zero','wrong-echo','wrong-source','wrong-session'])
('F-ROUND-GAP-01 actual write but %s does not establish a new verified round or allow resending',async(mode)=>{
  try{
    let corrupt=false;
    const actual=fixture({initialRevision:8,turnIdForRound:n=>gapIds[n-1],
      afterBusiness:o=>{
        if(o.path!=='turns'||!corrupt)return;
        const t=o.payload;
        return f03Response(201,{...t,...(mode==='lower-unseen-slot'?{roundNumber:2}:mode==='same-slot'?{roundNumber:3}:
          mode==='old-global-id'?{id:firstTurnId.toUpperCase()}:mode==='outside-pg-integer'?{roundNumber:2147483648}:mode==='zero'?{roundNumber:0}:
          mode==='wrong-echo'?{simulatedChildInput:'不是这次表达'}:mode==='wrong-source'?{promptVersionRef:null}:{sessionId:referenceId})});
      }});
    const p=await gapStart(actual);await sendGap(p,'本人第一轮');
    await f13PeerCommand(actual,'turns',{expectedSessionRevision:1,simulatedChildInput:'未观察第二轮'});
    await sendGap(p,'本人第三轮');expect(p.data.practice.turns.map(t=>t.roundNumber)).toEqual([1,3]);
    corrupt=true;await sendGap(p,'本人第四轮');expect(p.data.practice).toEqual({kind:'unconfirmed'});
    const n=actual.calls.length;await p.openRoleplay();await p.retryPractice();
    expect(p.data.practice.kind).toBe('unconfirmed');expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});
it('F-ROUND-GAP-01 an actual peer 201 is not this local action receipt without actual local dispatch',async()=>{
  try{
    const actual=fixture({initialRevision:8,turnIdForRound:n=>gapIds[n-1]});
    const p=await gapStart(actual);await sendGap(p,'本人真实第一轮');
    const peer=await f13PeerCommand(actual,'turns',{expectedSessionRevision:1,simulatedChildInput:'相同文字但另一真实操作'});
    const raw=actual.transport.request.bind(actual.transport);let replaced=false;
    actual.transport.request=async(path,method,options)=>{
      if(!replaced&&method==='post'&&path.endsWith('/turns')){replaced=true;return peer;}
      return raw(path,method,options);
    };
    const n=actual.calls.length;await sendGap(p,'相同文字但另一真实操作');
    expect(p.data.practice).toEqual({kind:'unconfirmed'});expect(actual.calls.length).toBe(n);
    await p.openRoleplay();await p.retryPractice();expect(actual.calls.length).toBe(n);
  }finally{vi.unstubAllGlobals();}
});
