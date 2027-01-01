import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { readUnderstandingGoal, saveRevisedGoal } from '../../apps/miniprogram/pages/understanding-goal/goal';
import { caseId, overview, scenario, testReadContext } from '../family-entry/fixtures.mjs';

const locator = { caseId, version: overview.version };
const context = testReadContext;
const formulationId = 'c0000000-0000-4000-8000-000000000005';
const goalId = 'c0000000-0000-4000-8000-000000000006';
const evidence = { type: 'OBSERVATION', id: 'c0000000-0000-4000-8000-000000000007' };
const key = 'a'.repeat(32);
const fields = {
  targetDescription: '合成目标变化', observationMethod: '合成观察办法', observationWindow: '合成一周',
  parentActions: ['合成家长行动'], protectiveConditions: ['合成保护条件'], reviewPoint: '合成周末',
};
const nextFields = { ...fields, parentActions: ['本人修改后的合成行动'] };
function replay({ absent = false, conflict = false, masked = false } = {}) {
  const requests = [];
  let version = locator.version;
  let goalVersion = 1;
  let contents = fields;
  const formulation = { state: 'AVAILABLE', formulationId, formulationVersion: 1 };
  const projection = () => ({
    caseId, caseVersion: version, currentFormulation: { ...formulation, status: 'CONFIRMED', reviewState: 'CURRENT' },
    goal: absent ? { state: 'ABSENT' } : {
      state: 'PRESENT', goalId, goalVersion, lifecycleStatus: 'ACTIVE', confirmationState: 'UNCONFIRMED',
      reviewState: 'CURRENT', boundFormulation: formulation,
      content: { state: 'AVAILABLE', value: { ...contents,
        baselineRefs: masked ? { state: 'MASKED' } : { state: 'AVAILABLE', value: [evidence] },
        dependencyRefs: { state: 'AVAILABLE', value: [{ type: 'EVIDENCE', evidence }] },
        participantResponsibilities: { state: 'AVAILABLE', value: [] },
      } }, confirmation: { state: 'UNAVAILABLE' },
    },
    save: { decision: 'ALLOWED', basis: { caseVersion: version, formulationId, formulationVersion: 1 } },
    confirm: { decision: 'BLOCKED' },
  });
  const server = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(request) {
      requests.push(request);
      let reply;
      if (request.method === 'GET') reply = [200, projection()];
      else if (conflict) reply = [409, { code: 'STALE_CASE_VERSION', message: 'synthetic' }];
      else {
        version++; goalVersion++; contents = nextFields;
        reply = [201, { operation: 'SAVE', goalId, goalVersion, caseVersion: version, phase: 'GOALS', confirmationState: 'UNCONFIRMED' }];
      }
      queueMicrotask(() => request.success({ statusCode: reply[0], data: JSON.stringify(reply[1]),
        header: { 'content-type': 'application/json', ...(request.method==='GET' && new URL(request.url).pathname.endsWith('/goals/current') && reply[0]===200 ? {'Cache-Control':'no-store'} : {}) } }));
      return { abort() {} };
    },
  } });
  return { requests, transport: { request(path, method, options) {
    const current = { ...overview, status: 'OPEN', phase: 'GOALS', version };
    return path.endsWith('/goals') || path.endsWith('/goals/current') ? server.request(path, method, options)
      : scenario({ '/api/v1/cases': [200, { items: [current] }] }).transport.request(path, method, options);
  } } };
}
const signal = () => createRequestOwner().signal;

it('opens a real local draft for a confirmed understanding without claiming a first SAVE has a baseline', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  await import('../../apps/miniprogram/pages/understanding-goal/index');
  const panel = {
    ...registration.methods, data: { ...registration.data }, selectComponent: () => undefined,
    setData(fields) { this.data = { ...this.data, ...fields }; },
  };
  const { transport, requests } = replay({ absent: true });
  panel.configure(transport, context, locator);
  await panel.loadGoalOnly();
  panel.openDraft();
  panel.data.draft.fields.forEach((field,index)=>{
    const value='本人合成填写 '+field.key;
    if(field.key==='protectiveConditions'){panel.addProtectionRow();panel.updateProtectionRow({detail:{value},currentTarget:{dataset:{id:panel.data.draft.conditionRows.at(-1).id}}});}
    else if(field.key==='parentActions'){panel.addActionRow();panel.updateActionRow({detail:{value},currentTarget:{dataset:{id:panel.data.draft.actionRows.at(-1).id}}});}
    else panel.updateDraft({detail:{value},currentTarget:{dataset:{index}}});
  });
  expect(panel.data.draft.answers).toMatchObject({intent:'',reduction:'',observableChange:'',protections:{}});
  const choose = (field,value,key) => panel.clarifyGoal({currentTarget:{dataset:{field,key}},detail:{value}});
  choose('intent','OBSERVABLE_CHANGE');panel.considerDraft();expect(panel.data.draft.stage).toBe('considering');panel.openDraft();expect(panel.data.draft.answers.intent).toBe('OBSERVABLE_CHANGE');
  choose('reduction','YES'); choose('condition','0','sleep');choose('na','','familyConflict');
  choose('reason','本人已说明的原因','familyConflict');expect(panel.data.draft.answers.protections.sleep).toEqual({kind:'CONDITION',index:0});
  panel.updateProtectionRow({currentTarget:{dataset:{id:panel.data.draft.conditionRows[0].id}},detail:{value:'变化后的保护条件'}});
  expect(panel.data.draft.answers.protections).toEqual({familyConflict:{kind:'NOT_APPLICABLE',reason:'本人已说明的原因'}});
  choose('reduction','NO');choose('observableChange','晚饭时一家人坐下谈当天的事');
  panel.considerDraft();
  expect(panel.data.draft).toMatchObject({ stage: 'considering', revision: false });
  await panel.saveDraftRevision();
  expect(requests.every(request => request.method === 'GET')).toBe(true);
  panel.deferDraft();
  panel.openDraft();
  expect(panel.data.draft.fields[0].value).toContain('本人合成填写');
  panel.clear();
  expect(panel.data.draft).toBeNull();
});

it('formally saves only the edited actions against a fully disclosed existing baseline and reads back the unconfirmed version', async () => {
  const { transport, requests } = replay();
  const { draft } = await readUnderstandingGoal(transport, context, locator, signal());
  const result = await saveRevisedGoal(transport, context, locator, draft, nextFields, key, signal());
  expect(result).toMatchObject({ view: { goal: { version: 2, status: '待确认' } }, notice: '已保存第 2 版目标，仍待你另行确认。' });
  const post = requests.find(request => request.method === 'POST');
  expect(post.header).toMatchObject({ 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': key });
  expect(JSON.parse(post.data)).toMatchObject({
    operation: 'SAVE', targetDescription: fields.targetDescription, baselineRefs: [evidence],
    dependencyRefs: [{ type: 'EVIDENCE', evidence }], parentActions: nextFields.parentActions,
  });
  expect(requests.map(request => request.method)).toEqual(['GET', 'GET', 'POST', 'GET']);
});

it('never invents a masked baseline, rewrites the meaning of a baseline, or repeats a conflicting SAVE', async () => {
  const masked = replay({ masked: true });
  expect((await readUnderstandingGoal(masked.transport, context, locator, signal())).draft).toBeUndefined();
  const { transport, requests } = replay({ conflict: true });
  const { draft } = await readUnderstandingGoal(transport, context, locator, signal());
  await saveRevisedGoal(transport, context, locator, draft, { ...nextFields, targetDescription: '不同目标' }, key, signal());
  expect(requests.every(request => request.method === 'GET')).toBe(true);
  const result = await saveRevisedGoal(transport, context, locator, draft, nextFields, key, signal());
  expect(result.notice).toBe('目标或基线已变化，请重新核对。');
  expect(requests.filter(request => request.method === 'POST')).toHaveLength(1);
});
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('preserves read access for an explicitly restricted session without offering or accepting SAVE', async () => {
  const { transport, requests } = replay();
  const { draft } = await readUnderstandingGoal(transport, context, locator, signal());
  expect(draft).toMatchObject({ kind: 'revision' });
  const readOnly = { ...context, readOnly: true };
  const restricted = await readUnderstandingGoal(transport, readOnly, locator, signal());
  expect(restricted.view).toMatchObject({ kind: 'available', canConfirm: false });
  expect(restricted.draft).toBeUndefined();
  await saveRevisedGoal(transport, readOnly, locator, draft, nextFields, key, signal());
  expect(requests.every(request => request.method === 'GET')).toBe(true);
});
