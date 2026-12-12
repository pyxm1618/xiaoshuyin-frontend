import { afterEach, expect, it, vi } from 'vitest';

async function component() {
  let registered;
  vi.stubGlobal('Component', definition => { registered = definition; });
  await import('../../apps/miniprogram/pages/action-feedback/review-wait-form');
  return {
    ...registered.methods,
    data: structuredClone(registered.data),
    setData(update) { Object.assign(this.data, update); },
    triggerEvent: vi.fn(),
  };
}

const value = entry => ({ detail: { value: entry } });
const task = index => ({ currentTarget: { dataset: { index } } });
const waitChoice = { key: 'provided-choice', label: '睡前一起商量收屏 · 一条已提交反馈', observationMethod: '记下收屏后是否发生争执。' };
const reportAction = { operation: 'REPORT_WAIT_OBSERVATION', observationMethod: waitChoice.observationMethod };
const resumeAction = { operation: 'RESUME_AFTER_INFORMATION' };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('requires an explicit supplied feedback choice and a reason before emitting one wait decision', async () => {
  const form = await component();
  form.show({ kind: 'available', history: [], action: { operation: 'WAIT', choices: [waitChoice] } });
  form.enterReason(value('  想再观察两天  '));
  form.chooseTask(task(6));
  form.submitWait();
  expect(form.triggerEvent).not.toHaveBeenCalled();
  form.chooseTask(task(0));
  form.enterReason(value('   '));
  form.submitWait();
  expect(form.triggerEvent).not.toHaveBeenCalled();
  form.enterReason(value('  想再观察两天  '));
  form.submitWait();
  form.submitWait();
  expect(form.triggerEvent.mock.calls).toEqual([['decision', {
    operation: 'WAIT', choiceKey: waitChoice.key, reason: '想再观察两天',
  }]]);
});

it('displays distinct actual report states without implying that an absent report is an observation', async () => {
  const form = await component();
  const row = { reason: '想再观察', observationMethod: waitChoice.observationMethod, resumed: false };
  form.show({ kind: 'available', history: [
    { ...row, reportState: 'NOT_REPORTED' },
    { ...row, reportState: 'UNAVAILABLE' },
    { ...row, reportState: 'OBSERVED_CHANGE', statement: '一起决定了时间。', resumed: true },
    { ...row, reportState: 'NO_CHANGE' },
    { ...row, reportState: 'UNKNOWN' },
    { ...row, reportState: 'NOT_OBSERVED' },
  ] });
  expect(form.data.view.history.map(entry => entry.reportLabel)).toEqual([
    '还没有补报观察', '暂时无法查看补报状态', '观察到了变化', '观察了，没有变化', '暂时无法判断', '这次没有观察',
  ]);
  expect(form.data.view.history[2]).toMatchObject({
    reason: row.reason, observationMethod: row.observationMethod, statement: '一起决定了时间。', resumed: true,
  });
  form.submitWait();
  form.submitObservation();
  form.reviewResume();
  form.submitResume();
  expect(form.triggerEvent).not.toHaveBeenCalled();
});

it('does not submit an unselected observation and requires text when the caregiver observed a change', async () => {
  const form = await component();
  form.show({ kind: 'available', history: [], action: reportAction });
  form.chooseObservation(value('NOT_REPORTED'));
  form.submitObservation();
  expect(form.triggerEvent).not.toHaveBeenCalled();
  form.chooseObservation(value('OBSERVED_CHANGE'));
  form.enterObservation(value('   '));
  form.submitObservation();
  expect(form.triggerEvent).not.toHaveBeenCalled();
  expect(form.data.notice).toBe('请写下你观察到的变化。');
  form.enterObservation(value('  睡前争执少了一次。  '));
  form.submitObservation();
  expect(form.triggerEvent.mock.calls).toEqual([['decision', {
    operation: 'REPORT_WAIT_OBSERVATION', answer: { state: 'OBSERVED_CHANGE', statement: '睡前争执少了一次。' },
  }]]);
});

it.each(['NO_CHANGE', 'UNKNOWN', 'NOT_OBSERVED'])('can explicitly report %s without supplying text', async state => {
  const form = await component();
  form.show({ kind: 'available', history: [], action: reportAction });
  form.chooseObservation(value(state));
  form.submitObservation();
  expect(form.triggerEvent.mock.calls).toEqual([['decision', {
    operation: 'REPORT_WAIT_OBSERVATION', answer: { state },
  }]]);
  form.show({ kind: 'available', history: [], action: reportAction });
  form.chooseObservation(value(state));
  form.enterObservation(value('  家长补充说明  '));
  form.submitObservation();
  expect(form.triggerEvent.mock.calls.at(-1)).toEqual(['decision', {
    operation: 'REPORT_WAIT_OBSERVATION', answer: { state, statement: '家长补充说明' },
  }]);
});

it('requires a separate confirmation for resuming and discards an old confirmation after reprojection', async () => {
  const form = await component();
  const ready = { kind: 'available', history: [], action: resumeAction };
  form.show(ready);
  form.submitResume();
  form.reviewResume();
  form.cancelResume();
  form.submitResume();
  form.reviewResume();
  form.clear();
  form.show(ready);
  form.submitResume();
  expect(form.triggerEvent).not.toHaveBeenCalled();
  form.reviewResume();
  form.submitResume();
  form.submitResume();
  expect(form.triggerEvent.mock.calls).toEqual([['decision', { operation: 'RESUME_AFTER_INFORMATION' }]]);
});

it('offers only a read retry after a failed read and clears the previous form state', async () => {
  const form = await component();
  form.show({ kind: 'available', history: [], action: reportAction });
  form.chooseObservation(value('OBSERVED_CHANGE'));
  form.enterObservation(value('本次合成观察'));
  form.show({ kind: 'failed' });
  form.submitObservation();
  expect(form.data.statement).toBe('');
  form.retryRead();
  form.show({ kind: 'unavailable' });
  form.retryRead();
  expect(form.triggerEvent.mock.calls).toEqual([['retryread']]);
});
