import type { Checkin } from './task-feedback';

export const options: { value: Checkin['executionState']; label: string }[] = [
  { value: 'COMPLETED', label: '做完了' }, { value: 'PARTIAL', label: '只做了一部分' },
  { value: 'IN_PROGRESS', label: '正在做' }, { value: 'NOT_EXECUTED', label: '还没尝试' },
  { value: 'UNKNOWN', label: '不确定' },
];
export const recordLabels = Object.fromEntries(options.map(({ value, label }) => [value, label]));
