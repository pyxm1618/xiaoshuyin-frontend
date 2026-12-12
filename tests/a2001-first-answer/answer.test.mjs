import { expect, it, vi } from 'vitest';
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
