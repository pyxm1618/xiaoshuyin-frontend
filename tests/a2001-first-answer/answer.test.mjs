import { readFileSync } from 'node:fs';
import { createKey } from '../../apps/miniprogram/pages/action-feedback/command-key';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { describe, expect, it, vi } from 'vitest';
import { createFirstAnswerScreen } from '../../apps/miniprogram/pages/a2001-first-answer/answer';
import { assessmentNode, openAssessment } from '../family-entry/assessment-fixtures.mjs';
import { caseId, date, scenario, testReadContext } from '../family-entry/fixtures.mjs';

const nodePath = '/api/v1/cases/' + caseId + '/scene/nodes/A2001';
const casePath = '/api/v1/cases/' + caseId;
const deletionPath = '/api/v1/data-requests';
const deletionReceipt = {
  id: '33333333-3333-4333-8333-333333333333', type: 'DELETE', scopeKind: 'OWN_DIALOGUE_MESSAGE',
  submittedAt: date, statusAtSubmission: 'PENDING',
};
const target = { ...assessmentNode.node, nodeCode: 'A2001', sourceNodeCode: 'A2001' };
const contentVersion = 'synthetic-a2001-v1';
const oldChallenge = 'synthetic-current-challenge';
const release = {
  ...assessmentNode, node: target, activeNodes: [target],
  reachableNodes: [{ ...assessmentNode.reachableNodes[0], nodeCode: 'A2001', sourceNodeCode: 'A2001' }],
  content: {
    ...assessmentNode.content, nodeCode: 'A2001', body: '合成说明', availability: 'AVAILABLE',
    contentVersion, authorityKind: 'PRODUCT_FROZEN',
    provenance: {
      authorityDocument: 'Docs/V1产品需求.md', authorityDocumentVersion: 'synthetic',
      sectionHeading: '原始需求正文镜像 / A2001', sourceBlob: 'a'.repeat(40), contentVersion,
    },
    question: {
      text: '合成问题', selection: 'SINGLE', submissionKind: 'CHOICE', minSelections: 1, maxSelections: 1,
      options: [{ value: 'GENERAL_ADVICE', label: '合成建议选项' }],
    },
    missing: [{ contentKind: 'CLARIFICATION_STATE_UNAVAILABLE', authorityRef: '合成引用', reason: '合成原因' }],
    firstAnswerChallenge: oldChallenge,
  },
};
const receipt = {
  message_id: '11111111-1111-4111-8111-111111111111', run_id: '22222222-2222-4222-8222-222222222222',
  persisted: true, state: 'FAILED', error_code: 'DIALOGUE_RUNTIME_UNAVAILABLE',
};
const conflict = { kind: 'http', status: 409, error: { code: 'A2001_FIRST_ANSWER_UNAVAILABLE' } };

function harness(reply = { kind: 'data', status: 201, data: receipt }, response = release, deletion) {
  const responses = { '/api/v1/cases': [200, { items: [openAssessment] }], [casePath]: [200, openAssessment],
    [nodePath]: [200, response], [deletionPath]: [201, deletionReceipt] };
  const { transport, calls } = scenario(responses);
  const request = transport.request.bind(transport);
  const submit = vi.fn(async () => reply);
  const deleteRequest = vi.fn((path, method, options) => deletion
    ? deletion(path, method, options) : request(path, method, options));
  vi.spyOn(transport, 'request').mockImplementation((path, method, options) => {
    if (path === deletionPath) return deleteRequest(path, method, options);
    return method === 'post' ? submit(path, method, options) : request(path, method, options);
  });
  const views = [];
  const createKey = vi.fn().mockResolvedValueOnce('synthetic-key-1').mockResolvedValueOnce('synthetic-key-2');
  const screen = createFirstAnswerScreen(transport, { ...testReadContext, assessmentRead: true },
    { caseId, version: openAssessment.version }, view => views.push(view), createKey);
  return { screen, views, submit, responses, calls, deleteRequest };
}

it('offers the exact approved option and sends an explicit first answer as dialogue', async () => {
  const { screen, views, submit } = harness();
  await screen.open();
  expect(views.at(-1)).toMatchObject({ kind: 'answer', option: '合成建议选项', question: '合成问题' });
  expect(JSON.stringify(views)).not.toContain(oldChallenge);
  screen.chooseOption();
  expect(submit).not.toHaveBeenCalled();
  await screen.submit();
  expect(submit).toHaveBeenCalledWith('/api/v1/cases/{id}/messages', 'post', expect.objectContaining({
    pathParams: { id: caseId }, header: { 'Idempotency-Key': 'synthetic-key-1' },
    body: { mode: 'DIALOGUE', content: '合成建议选项', firstAnswerChallenge: oldChallenge },
  }));
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'available' });
});

it('reloads on 409, preserves same-prompt input and requires an explicit new submission', async () => {
  const { screen, views, submit, responses, calls } = harness(conflict);
  await screen.open();
  screen.setDraft('家长的合成输入');
  responses[nodePath] = [200, { ...release, content: { ...release.content, firstAnswerChallenge: 'new-visit' } }];
  await screen.submit();
  expect(views.at(-1)).toMatchObject({ kind: 'answer', review: true, draft: '家长的合成输入' });
  expect(calls.filter(([path]) => path === nodePath)).toHaveLength(2);
  expect(submit).toHaveBeenCalledTimes(1);
  submit.mockResolvedValueOnce({ kind: 'data', status: 201, data: receipt });
  await screen.submit();
  expect(submit).toHaveBeenLastCalledWith('/api/v1/cases/{id}/messages', 'post', expect.objectContaining({
    header: { 'Idempotency-Key': 'synthetic-key-2' },
    body: { mode: 'DIALOGUE', content: '家长的合成输入', firstAnswerChallenge: 'new-visit' },
  }));
});

it('removes the draft and capability on loss of authorisation', async () => {
  const { screen, views, submit } = harness({ kind: 'http', status: 401 });
  await screen.open();
  screen.setDraft('合成私有输入');
  await screen.submit();
  expect(views.at(-1)).toEqual({ kind: 'blocked' });
  await screen.submit();
  expect(submit).toHaveBeenCalledTimes(1);
});

it('fails closed when the node is historical, unavailable, or has no challenge', async () => {
  for (const response of [
    { ...release, activeNodes: [] },
    { ...release, reachableNodes: [] },
    { ...release, content: { ...release.content, firstAnswerChallenge: undefined } },
    { ...release, content: { ...release.content, availability: 'UNAVAILABLE' } },
  ]) {
    const { screen, views, submit } = harness(undefined, response);
    await screen.open();
    expect(views.at(-1)).toEqual({ kind: 'hidden' });
    screen.setDraft('合成私有输入');
    await screen.submit();
    expect(submit).not.toHaveBeenCalled();
  }
});

it('drops previous input when a newly acquired prompt belongs to a different assessment subject', async () => {
  const { screen, views, submit, responses } = harness(conflict);
  await screen.open();
  screen.setDraft('合成私有输入');
  responses[nodePath] = [200, { ...release, targetPersonId: '43333333-3333-4333-8333-333333333333' }];
  await screen.submit();
  expect(views.at(-1)).toEqual({ kind: 'blocked' });
  await screen.submit();
  expect(submit).toHaveBeenCalledTimes(1);
});

it('retries an uncertain submission only by explicit request with the same challenge, body and key', async () => {
  const { screen, views, submit } = harness({ kind: 'network' });
  await screen.open();
  screen.setDraft('原始合成回答');
  await screen.submit();
  expect(views.at(-1)).toMatchObject({ kind: 'answer', status: 'unconfirmed' });
  expect(submit).toHaveBeenCalledTimes(1);
  screen.setDraft('尝试更改回答');
  submit.mockResolvedValueOnce({ kind: 'data', status: 201, data: receipt });
  await screen.submit();
  expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0]);
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'available' });
});

it('uses only the just-recorded message and Case for a separately confirmed request', async () => {
  const deletion = vi.fn().mockResolvedValue({ kind: 'network' });
  const { screen, views } = harness(undefined, release, deletion);
  await screen.open();
  screen.setDraft('这是刚提交的合成回答');
  await screen.submit();
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'available' });
  expect(JSON.stringify(views.at(-1))).not.toContain(receipt.message_id);
  expect(JSON.stringify(views.at(-1))).not.toContain('合成回答');
  await screen.submitDeletion();
  screen.chooseDeletion();
  screen.cancelDeletion();
  await screen.submitDeletion();
  expect(deletion).not.toHaveBeenCalled();
  screen.chooseDeletion();
  await screen.submitDeletion();
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'unknown' });
  expect(deletion).toHaveBeenCalledWith(deletionPath, 'post', expect.objectContaining({
    bearerToken: testReadContext.bearerToken, header: { 'Idempotency-Key': 'synthetic-key-2' },
    body: { type: 'DELETE', scope: { kind: 'OWN_DIALOGUE_MESSAGE', caseId, messageId: receipt.message_id } },
  }));
  await screen.submitDeletion();
  expect(deletion.mock.calls[1]).toEqual(deletion.mock.calls[0]);
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'unknown' });
});

it.each([
  { kind: 'data', status: 200, data: receipt },
  { kind: 'data', status: 201, data: { ...receipt, persisted: false } },
  { kind: 'data', status: 201, data: { ...receipt, message_id: 'invalid' } },
  { kind: 'network' },
])('does not infer a selectable message without the exact persisted receipt', async reply => {
  const deletion = vi.fn();
  const { screen, views } = harness(reply, release, deletion);
  await screen.open();
  screen.setDraft('合成答案');
  await screen.submit();
  screen.chooseDeletion();
  await screen.submitDeletion();
  expect(views.at(-1).deletion).toBeUndefined();
  expect(deletion).not.toHaveBeenCalled();
});

it.each(['expired-session', 'another-account', 'another-case', 'leave'])('retires the receipt before submitting after %s', async change => {
  const deletion = vi.fn();
  const { screen, views, responses } = harness(undefined, release, deletion);
  await screen.open();
  screen.setDraft('合成答案');
  await screen.submit();
  screen.chooseDeletion();
  if (change === 'expired-session') responses['/api/v1/me'] = [401, { code: 'UNAUTHENTICATED', message: 'expired' }];
  if (change === 'another-account') responses['/api/v1/me'] = [200, {
    account: { id: receipt.run_id, createdAt: date, status: 'ACTIVE' },
    person: { id: receipt.message_id, createdAt: date, profile: {
      ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT',
    } },
  }];
  if (change === 'another-case') responses['/api/v1/cases'] = [200, { items: [{ ...openAssessment, id: receipt.message_id }] }];
  if (change === 'leave') screen.clear();
  await screen.submitDeletion();
  expect(views.at(-1)).toEqual({ kind: change === 'expired-session' || change === 'another-account' ? 'session-unavailable' : 'hidden' });
  expect(deletion).not.toHaveBeenCalled();
});

it('ignores a delayed deletion request response after leaving and does not carry the old reference into re-entry', async () => {
  let finish;
  const deletion = vi.fn(() => new Promise(resolve => { finish = resolve; }));
  const { screen, views } = harness(undefined, release, deletion);
  await screen.open();
  screen.setDraft('合成答案');
  await screen.submit();
  screen.chooseDeletion();
  const inFlight = screen.submitDeletion();
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  screen.clear();
  finish({ kind: 'network' });
  await inFlight;
  expect(views.at(-1)).toEqual({ kind: 'hidden' });
  await screen.open();
  screen.chooseDeletion();
  await screen.submitDeletion();
  expect(deletion).toHaveBeenCalledTimes(1);
});

it.each([200, 201])('shows the exact pending intake time only after a valid HTTP %i receipt', async status => {
  const { screen, views, responses, deleteRequest } = harness();
  responses[deletionPath] = [status, deletionReceipt];
  await screen.open();
  screen.setDraft('合成本人回答');
  await screen.submit();
  screen.chooseDeletion();
  expect(deleteRequest).not.toHaveBeenCalled();
  await screen.submitDeletion();
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'received', submittedAt: deletionReceipt.submittedAt });
  expect(JSON.stringify(views.at(-1))).not.toContain(deletionReceipt.id);
  await screen.submitDeletion();
  expect(deleteRequest).toHaveBeenCalledTimes(1);
});

it('keeps a malformed success response uncertain and reuses the same key for a valid pending receipt', async () => {
  const { screen, views, responses, deleteRequest } = harness();
  responses[deletionPath] = [201, { ...deletionReceipt, statusAtSubmission: 'DELETED' }];
  await screen.open();
  screen.setDraft('合成本人回答');
  await screen.submit();
  screen.chooseDeletion();
  await screen.submitDeletion();
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'unknown' });
  responses[deletionPath] = [200, deletionReceipt];
  await screen.submitDeletion();
  expect(deleteRequest.mock.calls[1]).toEqual(deleteRequest.mock.calls[0]);
  expect(views.at(-1)).toEqual({ kind: 'recorded', deletion: 'received', submittedAt: deletionReceipt.submittedAt });
});

it('clears the selection and receipt when the intake endpoint rejects the session', async () => {
  const { screen, views, responses, deleteRequest } = harness();
  responses[deletionPath] = [401, { code: 'UNAUTHENTICATED', message: 'isolated expired session' }];
  await screen.open();
  screen.setDraft('合成本人回答');
  await screen.submit();
  screen.chooseDeletion();
  await screen.submitDeletion();
  expect(views.at(-1)).toEqual({ kind: 'session-unavailable' });
  await screen.submitDeletion();
  expect(deleteRequest).toHaveBeenCalledTimes(1);
});

const modelPath = '/api/v1/consents';
const purpose = 'A2001_MODEL_PROCESSING';
const scope = { purpose, caseId, caseVersion: openAssessment.version, nodeId: '55555555-5555-4555-8555-555555555555',
  visitId: '66666666-6666-4666-8666-666666666666',
  questionVersion: 'q1', scenePackageVersion: release.scenePackageVersion };
const basis = { noticeVersion: 'n1', noticeHash: 'a'.repeat(64), policyVersion: 'p1' };
const notice = { ...basis, noticeText: '合成告知', purposeText: '合成用途', category: 'OWN_SINGLE_FIRST_ANSWER',
  processor: '合成处理者', destination: '合成去向', withdrawalPath: '合成撤回方式', withdrawalEffect: '合成撤回影响',
  validFrom: '2026-12-01T02:00:00Z', validUntil: '2027-01-01T02:00:00Z' };
const decisionId = '44444444-4444-4444-8444-444444444444';
const declinedId = '77777777-7777-4777-8777-777777777777';
const grant = { ...scope, ...basis, decisionId, decision: 'GRANTED', version: 2, decidedAt: date };

async function modelFixture() {
  const state = { scope, notice, record: null, canChoose: true, canRevoke: false, revoked: false, effective: false };
  const requests = [];
  const { transport: ordinary } = scenario({ '/api/v1/cases': [200, { items: [openAssessment] }], [nodePath]: [200, release] });
  const platform = { request(options) {
    const url = new URL(options.url);
    const body = options.data && JSON.parse(options.data);
    const call = { path: url.pathname, query: Object.fromEntries(url.searchParams),
      method: options.method, body, key: options.header['Idempotency-Key'] };
    requests.push(call);
    const respond = (statusCode, data) => queueMicrotask(() => options.success({
      data: JSON.stringify(data), statusCode, header: { 'content-type': 'application/json' },
    }));
    if (call.method === 'GET') {
      const answer = { ...testReadContext, ...state };
      delete answer.bearerToken;
      if (platform.offline) options.fail({ errMsg: 'request:fail' });
      else if (platform.hold) platform.release = () => respond(200, answer);
      else if (platform.denied) respond(404, { code: 'CONSENT_NOT_FOUND', message: 'unavailable' });
      else if (platform.unavailable) respond(500, { code: 'INTERNAL_ERROR', message: 'unavailable' });
      else respond(200, answer);
    } else if (call.path === modelPath) {
      if (platform.disconnect) platform.offline = true;
      if (platform.lost) options.fail({ errMsg: 'request:fail' });
      else {
        state.record = { ...grant, decision: body.decision, decisionId: body.decision === 'DECLINED' ? declinedId : decisionId,
          version: (state.record?.version ?? 0) + 1 };
        state.canRevoke = state.effective = body.decision === 'GRANTED';
        respond(201, state.record);
      }
    } else if (call.path.endsWith('/revoke')) {
      state.record = null;
      state.canRevoke = state.effective = false;
      state.revoked = true;
      respond(200, { ...grant, decision: 'REVOKED', version: 3, decisionId: deletionReceipt.id });
    } else if (call.path === casePath + '/messages') {
      state.canChoose = state.effective = false;
      respond(201, receipt);
    } else throw new Error('Unexpected operation ' + call.path);
    return { abort() {} };
  } };
  const isolated = createTransport({ baseUrl: 'https://fixture.invalid', platform });
  const transport = { request(path, method, options) {
    return (path.startsWith(modelPath) || method === 'post' ? isolated : ordinary).request(path, method, options);
  } };
  let registration;
  let counter = 0;
  vi.resetModules();
  vi.stubGlobal('Component', definition => { registration = definition; });
  vi.stubGlobal('wx', { getRandomValues({ success }) { success({ randomValues: new Uint8Array(16).fill(++counter).buffer }); } });
  await import('../../apps/miniprogram/pages/a2001-first-answer/index');
  async function login() {
    const data = {};
    const screen = createFirstAnswerScreen(transport, { ...testReadContext, bearerToken: 'synthetic-session-' + ++counter },
      { caseId, version: openAssessment.version }, view => { data.view = view; }, createKey,
      purpose => { data.purpose = purpose; });
    await screen.open();
    return { data, chooseAnswerOption: screen.chooseOption, submitAnswer: screen.submit, hide: screen.clear,
      openPurpose: screen.model.open, confirmPurpose: screen.model.confirm,
      allowPurpose: () => screen.model.select('GRANTED'), declinePurpose: () => screen.model.select('DECLINED'),
      revokePurpose: () => screen.model.select('REVOKED') };
  }
  async function mountAnswer() {
    const panel = { ...registration.methods, data: structuredClone(registration.data),
      setData(update) { Object.assign(this.data, update); } };
    panel.configure(transport, { ...testReadContext, bearerToken: 'synthetic-session-' + ++counter }, { caseId, version: openAssessment.version });
    await vi.waitFor(() => expect(panel.data.view.kind).toBe('answer'));
    return panel;
  }
  return { login, mountAnswer, state, platform, requests, hide: panel => panel.hide(),
    writes: () => requests.filter(c => c.method === 'POST') };
}

it('mounts ordinary and resumed answers without model actions or consent traffic', async () => {
  const { mountAnswer, requests } = await modelFixture();
  try {
    const template = readFileSync(new URL('../../apps/miniprogram/pages/a2001-first-answer/index.wxml', import.meta.url), 'utf8');
    expect(template).not.toMatch(/模型|purpose/i);
    const first = await mountAnswer();
    first.clear();
    const resumed = await mountAnswer();
    expect(Object.keys(resumed).filter(key => /purpose/i.test(key))).toEqual([]);
    expect(resumed.data).not.toHaveProperty('purpose');
    resumed.triggerEvent = vi.fn();
    resumed.updateAnswer({ detail: { value: ' 原话 ' } });
    expect(resumed.mayLeave(true)).toBe(false);
    resumed.chooseAnswerOption();
    const token = resumed.data.view.replacement;
    expect(resumed.data.view.draft).toBe(' 原话 ');
    resumed.resolveReplacement({ currentTarget: { dataset: { token } } });
    expect(resumed.data.view.draft).toBe(' 原话 ');
    resumed.chooseAnswerOption();
    resumed.updateAnswer({ detail: { value: '新输入' } });
    resumed.resolveReplacement({ currentTarget: { dataset: { token, action: 'replace' } } });
    expect(resumed.data.view.draft).toBe('新输入');
    resumed.chooseAnswerOption();
    resumed.resolveReplacement({ currentTarget: { dataset: { token: resumed.data.view.replacement, action: 'replace' } } });
    expect(resumed.data.view.draft).toBe('合成建议选项');
    expect(requests).toEqual([]);
    resumed.submitAnswer();
    await vi.waitFor(() => expect(resumed.data.view.kind).toBe('recorded'));
    expect(resumed.data.view.deletion).toBe('available');
    resumed.chooseDeletion();
    resumed.checkAssessment();
    expect(resumed.triggerEvent).not.toHaveBeenCalled();
    resumed.cancelDeletion();
    resumed.checkAssessment();
    expect(resumed.triggerEvent).toHaveBeenCalledWith('checkassessment');
    expect(resumed.data).not.toHaveProperty('purpose');
    expect(requests.map(call => call.path)).toEqual([casePath + '/messages']);
  } finally { vi.unstubAllGlobals(); }
});

it('keeps model decisions separate from the answer and withdraws by the original grant after saving', async () => {
  const { login, requests, writes, hide } = await modelFixture();
  try {
    const first = await login();
    first.chooseAnswerOption();
    await first.openPurpose();
    expect(first.data.purpose).toMatchObject({ state: '尚未选择', choose: true, notice });
    first.declinePurpose();
    expect(writes()).toEqual([]);
    await first.confirmPurpose();
    expect(writes()[0].body).toEqual({ ...scope, ...basis, decision: 'DECLINED', expectedDecisionId: null, expectedVersion: null });
    expect(first.data.purpose.state).toBe('已拒绝');
    first.allowPurpose();
    await Promise.all([first.confirmPurpose(), first.confirmPurpose()]);
    expect(writes()[1].body).toEqual({ ...scope, ...basis, decision: 'GRANTED', expectedDecisionId: declinedId, expectedVersion: 1 });
    expect(first.data.view.draft).toBe('合成建议选项');
    hide(first);
    expect(first.data.purpose).toBeNull();
    const second = await login();
    await second.openPurpose();
    expect(second.data.purpose).toMatchObject({ state: '已允许', effective: true });
    second.chooseAnswerOption();
    second.submitAnswer();
    await vi.waitFor(() => expect(second.data.view.kind).toBe('recorded'));
    expect(writes()[2].body).toEqual({ mode: 'DIALOGUE', content: '合成建议选项', firstAnswerChallenge: oldChallenge });
    await second.openPurpose();
    expect(second.data.purpose).toMatchObject({ effective: false, choose: false, revoke: true });
    second.revokePurpose();
    await second.confirmPurpose();
    expect(writes()[3]).toMatchObject({ path: modelPath + '/' + decisionId + '/revoke', body: { purpose, caseId, expectedVersion: 2 } });
    expect(requests.at(-1).query).toEqual({ purpose, caseId, decisionId });
    expect(second.data.purpose).toMatchObject({ revoked: true, effective: false, revoke: false });
    expect(new Set(writes().map(c => c.key)).size).toBe(4);
    expect(second.data.view.deletion).toBe('available');
  } finally { vi.unstubAllGlobals(); }
});

it.each(['unselected', 'declined', 'missing-notice', 'read-failed'])('preserves the original message path when %s', async mode => {
  const { login, state, platform, writes } = await modelFixture();
  try {
    const panel = await login();
    if (mode === 'missing-notice') state.notice = null;
    if (mode === 'read-failed') platform.unavailable = true;
    await panel.openPurpose();
    if (mode === 'declined') {
      panel.declinePurpose();
      await panel.confirmPurpose();
    }
    if (mode === 'read-failed' || mode === 'missing-notice') expect(panel.data.purpose.choose).toBe(false);
    panel.chooseAnswerOption();
    panel.submitAnswer();
    await vi.waitFor(() => expect(panel.data.view.kind).toBe('recorded'));
    expect(writes().map(w => w.path)).toEqual([...(mode === 'declined' ? [modelPath] : []), casePath + '/messages']);
    expect(writes().at(-1).body).toEqual({ mode: 'DIALOGUE', content: '合成建议选项', firstAnswerChallenge: oldChallenge });
  } finally { vi.unstubAllGlobals(); }
});

it.each(['notice', 'visit', 'record', 'identity', 'denied', 'hidden'])('does not write a stale model choice after %s changes', async mode => {
  const { login, platform, hide, state, writes } = await modelFixture();
  try {
    const panel = await login();
    panel.chooseAnswerOption();
    await panel.openPurpose();
    panel.allowPurpose();
    if (mode === 'notice') state.notice = { ...notice, noticeVersion: 'n2' };
    if (mode === 'visit') state.scope = { ...scope, visitId: grant.decisionId };
    if (mode === 'record') state.record = grant;
    if (mode === 'identity') state.personId = grant.decisionId;
    if (mode === 'denied') platform.denied = true;
    if (mode === 'hidden') platform.hold = true;
    const result = panel.confirmPurpose();
    if (mode === 'hidden') { hide(panel); platform.release(); }
    await result;
    expect(writes()).toEqual([]);
    if (['hidden', 'identity', 'denied'].includes(mode)) {
      expect(panel.data.purpose).toBeNull();
      expect(panel.data.view.kind).toBe(mode === 'hidden' ? 'hidden' : 'session-unavailable');
    } else expect(panel.data.purpose.confirmation).toBe('');
  } finally { vi.unstubAllGlobals(); }
});

it('reads an unknown outcome before allowing an explicit unchanged retry with the same key', async () => {
  const { login, platform, requests, writes } = await modelFixture();
  try {
    const panel = await login();
    await panel.openPurpose();
    panel.allowPurpose();
    platform.lost = true;
    await panel.confirmPurpose();
    expect(panel.data.purpose.retry).toBe(true);
    expect(requests.at(-1).method).toBe('GET');
    expect(writes()).toHaveLength(1);
    platform.lost = false;
    await panel.confirmPurpose();
    expect(writes()[1]).toEqual(writes()[0]);
    expect(panel.data.purpose.effective).toBe(true);
  } finally { vi.unstubAllGlobals(); }
});

describe('A2001 model consent is separate from guardian consent', () => {
  const path = modelPath;
  const revoke = '/api/v1/consents/{id}/revoke';
  const { nodeId, visitId } = scope;
  const record = { ...grant, version: 1 };
  const { decidedAt } = record;
  const { accountId, personId, familyId } = testReadContext;
  const model = { scope, familyId, accountId, personId,
    notice, record, canChoose: true, canRevoke: true, revoked: false, effective: true };
  const management = { items: [], consentAdministrationRecovery: { scope: 'GUARDIAN_CONSENT_ADMINISTRATION',
    completeness: 'NOT_A_FAMILY_ROSTER', subjects: [] } };
  const guardian = { id: nodeId, purpose: 'UNDER_14_GUARDIAN_CONSENT', decision: 'REVOKED', decidedAt, version: 2 };
  const query = { purpose, caseId };
  const key = { 'Idempotency-Key': 'choice-key' };
  const choice = { ...scope, ...basis, decision: 'GRANTED', expectedDecisionId: null, expectedVersion: null };
  const withdrawal = { pathParams: { id: decisionId }, header: { 'Idempotency-Key': 'withdrawal-key' },
    body: { purpose, caseId, expectedVersion: 1 } };
  const revoked = { ...record, decision: 'REVOKED', version: 2 };

  function client(data, statusCode = 200) {
    const sent = [];
    const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
      request(options) {
        sent.push(options);
        options.success({ statusCode, data: JSON.stringify(data), header: { 'Content-Type': 'application/json' } });
        return { abort() {} };
      },
    } });
    return { sent, request: transport.request };
  }

  it('default, current and precise reads cannot substitute one another', async () => {
    expect(await client(management).request(path, 'get')).toMatchObject({ kind: 'data', data: management });
    expect(await client(model).request(path, 'get')).toEqual({ kind: 'invalid' });
    expect(await client(management).request(path, 'get', { query })).toEqual({ kind: 'invalid' });
    const pending = { ...model, notice: null, record: null, effective: false, canChoose: false, canRevoke: false };
    expect(await client(pending).request(path, 'get', { query })).toMatchObject({ kind: 'data', data: pending });
    const { sent, request } = client(model);
    expect(await request(path, 'get', { query })).toMatchObject({ kind: 'data', data: model });
    expect(await request(path, 'get', { query: { ...query, decisionId } })).toMatchObject({ kind: 'data', data: model });
    expect(sent[1].url).toBe('https://fixture.invalid/api/v1/consents?purpose=' + purpose + '&caseId=' + caseId + '&decisionId=' + decisionId);
    expect(await request(path, 'get', { query: { purpose, caseId: nodeId } })).toEqual({ kind: 'invalid' });
    expect(await client({ ...model, record: { ...record, visitId: nodeId } }).request(path, 'get', { query }))
      .toEqual({ kind: 'invalid' });
  });

  it('own decision history and the guardian list remain distinct even when empty', async () => {
    const discovery = { ...query, view: 'OWN_A2001_DECISIONS' };
    const item = { caseId, caseVersion: scope.caseVersion, nodeId, visitId, questionVersion: scope.questionVersion,
      scenePackageVersion: scope.scenePackageVersion, decisionId, version: 1, decision: 'GRANTED', decidedAt: '2026-12-15T02:00:00.123456Z',
      noticeVersion: basis.noticeVersion, policyVersion: basis.policyVersion, isChainHead: false, revokedBySuccessor: true };
    for (const data of [{ items: [] }, { items: [item] }]) {
      const { sent, request } = client(data);
      expect(await request(path, 'get', { query: discovery })).toMatchObject({ kind: 'data', data });
      expect(sent[0].url).toBe('https://fixture.invalid/api/v1/consents?purpose=' + purpose + '&caseId=' + caseId
        + '&view=OWN_A2001_DECISIONS');
      expect(await request(path, 'get')).toEqual({ kind: 'invalid' });
      expect(await request(path, 'get', { query })).toEqual({ kind: 'invalid' });
      expect(await request(path, 'get', { query: { ...query, decisionId } })).toEqual({ kind: 'invalid' });
    }
    for (const data of [management, model, { items: [{ ...item, caseId: nodeId }] },
      { items: [{ ...item, decidedAt }] }, { items: [{ ...item, isChainHead: undefined }] },
      { items: [{ ...item, content: 'unexpected' }] }]) {
      expect(await client(data).request(path, 'get', { query: discovery })).toEqual({ kind: 'invalid' });
    }
  });

  it('rejects mixed, incomplete and repeated decision history parameters before dispatch', async () => {
    const { request, sent } = client({ items: [] });
    const view = 'OWN_A2001_DECISIONS';
    for (const invalid of [{ view }, { caseId, view }, { purpose, view }, { ...query, view, decisionId },
      { ...query, view: [view, view] }, { ...query, view: 'OTHER' }, { ...query, view, cursor: 'unrequested' }]) {
      expect(await request(path, 'get', { query: invalid })).toEqual({ kind: 'invalid' });
    }
    expect(sent).toHaveLength(0);
  });

  it('initial decisions and changes use the exact scope, notice and explicit decision', async () => {
    for (const decision of ['GRANTED', 'DECLINED']) {
      const body = { ...choice, decision };
      const { sent, request } = client({ ...record, decision }, 201);
      expect(await request(path, 'post', { header: key, body })).toMatchObject({ kind: 'data', status: 201, data: { decision } });
      expect(JSON.parse(sent[0].data)).toEqual(body);
      expect(sent[0].header).toMatchObject(key);
    }
    const successor = { ...choice, decision: 'DECLINED', expectedDecisionId: decisionId, expectedVersion: 1 };
    const changed = { ...record, decision: 'DECLINED', decisionId: visitId, version: 2 };
    expect(await client(changed, 201).request(path, 'post', { header: key, body: successor }))
      .toMatchObject({ kind: 'data', data: changed });
    for (const mismatch of [{ decision: 'DECLINED' }, { caseVersion: scope.caseVersion + 1 }, { visitId: nodeId }, { policyVersion: 'p2' },
      { noticeHash: 'b'.repeat(64) }, { scenePackageVersion: scope.scenePackageVersion + '-other' }]) {
      expect(await client({ ...record, ...mismatch }, 201).request(path, 'post', { header: key, body: choice }))
        .toEqual({ kind: 'invalid' });
    }
  });

  it('withdrawal sends the original decision and a separate key, preserving the original guardian branch', async () => {
    const { sent, request } = client(revoked);
    expect(await request(revoke, 'post', withdrawal)).toMatchObject({ kind: 'data', data: { decision: 'REVOKED' } });
    expect(sent[0].url).toBe('https://fixture.invalid/api/v1/consents/' + decisionId + '/revoke');
    expect(sent[0].header).toMatchObject(withdrawal.header);
    expect(JSON.parse(sent[0].data)).toEqual(withdrawal.body);
    const historical = { ...model, record: null, notice: null, canChoose: false, canRevoke: false, revoked: true, effective: false };
    expect(await client(historical).request(path, 'get', { query: { ...query, decisionId } }))
      .toMatchObject({ kind: 'data', data: historical });
    const original = { pathParams: { id: nodeId }, header: key, body: {} };
    expect(await client(guardian).request(revoke, 'post', original)).toMatchObject({ kind: 'data', data: guardian });
    expect(await client(revoked).request(revoke, 'post', original)).toEqual({ kind: 'invalid' });
    for (const other of [guardian, record, { ...revoked, caseId: nodeId }]) {
      expect(await client(other).request(revoke, 'post', withdrawal)).toEqual({ kind: 'invalid' });
    }
  });

  it('incomplete or mixed model commands never reach the adapter', async () => {
    const { sent, request } = client(model);
    for (const invalid of [{ purpose }, { caseId }, { decisionId }, { ...query, decisionId: '' }, { ...query, visitId }]) {
      expect(await request(path, 'get', { query: invalid })).toEqual({ kind: 'invalid' });
    }
    for (const invalid of [{ expectedVersion: 1 }, { expectedDecisionId: decisionId }, { decision: 'REVOKED' },
      { noticeHash: 'bad' }, { content: 'unexpected' }, { nodeId: '' }, { decision: undefined }]) {
      expect(await request(path, 'post', { header: key, body: { ...choice, ...invalid } })).toEqual({ kind: 'invalid' });
    }
    expect(await request(path, 'post', { body: choice })).toEqual({ kind: 'invalid' });
    expect(await request(revoke, 'post', { ...withdrawal, body: { ...withdrawal.body, reason: 'mixed' } })).toEqual({ kind: 'invalid' });
    expect(await request(revoke, 'post', { ...withdrawal, body: { purpose, caseId } })).toEqual({ kind: 'invalid' });
    expect(sent).toHaveLength(0);
  });
});

it.each(['retry', 'applied', 'changed', 'denied'])('rechecks a lost write after offline reads: %s', async mode => {
  const { login, platform, state, writes } = await modelFixture();
  try {
    const panel = await login();
    await panel.openPurpose();
    panel.allowPurpose();
    platform.lost = platform.disconnect = true;
    await panel.confirmPurpose();
    expect(panel.data.purpose).toMatchObject({ retry: true, notice: null, state: '' });
    await panel.openPurpose();
    expect(panel.data.purpose.retry).toBe(true);
    platform.offline = platform.lost = platform.disconnect = false;
    if (mode === 'applied') Object.assign(state, { record: grant, effective: true, canRevoke: true });
    if (mode === 'changed') state.scope = { ...scope, visitId: grant.decisionId };
    if (mode === 'denied') platform.denied = true;
    await panel.openPurpose();
    expect(writes()).toHaveLength(1);
    if (mode === 'retry') {
      expect(panel.data.purpose.notice).toEqual(notice);
      platform.unavailable = true;
      await panel.confirmPurpose();
      expect(panel.data.purpose).toMatchObject({ retry: true, notice: null, state: '' });
      platform.unavailable = false;
      await panel.openPurpose();
      expect(writes()).toHaveLength(1);
      await panel.confirmPurpose();
      expect(writes()[1]).toEqual(writes()[0]);
    } else {
      if (mode === 'denied') expect(panel.data.purpose).toBeNull();
      else expect(panel.data.purpose).toMatchObject({ retry: false, effective: mode === 'applied' });
      await panel.confirmPurpose();
      expect(writes()).toHaveLength(1);
    }
  } finally { vi.unstubAllGlobals(); }
});
