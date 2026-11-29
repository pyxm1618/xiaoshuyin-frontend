import { describe, expect, test } from 'vitest';
import { createProbeSettlement } from '../../apps/miniprogram/probes/runtime/settlement';

describe('probe settlement guard', () => {
  test('the first terminal is accepted and there is exactly one settlement', () => {
    const guard = createProbeSettlement();
    expect(guard.settledCount).toBe(0);
    const decision = guard.settle({ kind: 'success', status: 200, body: { ok: true } });
    expect(decision).toEqual({ accepted: true, late: false, settled: { kind: 'success', status: 200, body: { ok: true } } });
    expect(guard.settledCount).toBe(1);
    expect(guard.lateTerminals).toEqual([]);
  });

  test('a late success after a settled success cannot alter the settled result', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'success', status: 200, body: { first: true } });
    const decision = guard.settle({ kind: 'success', status: 200, body: { second: true } });
    expect(decision.accepted).toBe(false);
    expect(decision.late).toBe(true);
    expect(decision.settled).toEqual({ kind: 'success', status: 200, body: { first: true } });
    expect(guard.settledCount).toBe(1);
    expect(guard.lateTerminals).toHaveLength(1);
  });

  test('a late failure after a settled success cannot alter the settled result', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'success', status: 200, body: { first: true } });
    const decision = guard.settle({ kind: 'fail', errMsg: 'request:fail abort' });
    expect(decision.accepted).toBe(false);
    expect(decision.late).toBe(true);
    expect(decision.settled).toEqual({ kind: 'success', status: 200, body: { first: true } });
    expect(guard.lateTerminals).toEqual([{ kind: 'fail', errMsg: 'request:fail abort' }]);
  });

  test('a late success after a settled failure cannot alter the settled result', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'fail', errMsg: 'request:fail timeout' });
    const decision = guard.settle({ kind: 'success', status: 200, body: { late: true } });
    expect(decision.accepted).toBe(false);
    expect(decision.settled).toEqual({ kind: 'fail', errMsg: 'request:fail timeout' });
    expect(guard.settledCount).toBe(1);
  });

  test('repeated terminal callbacks keep a single settlement and record every late terminal', () => {
    const guard = createProbeSettlement();
    guard.settle({ kind: 'success', status: 200, body: {} });
    guard.settle({ kind: 'success', status: 200, body: {} });
    guard.settle({ kind: 'fail', errMsg: 'request:fail' });
    guard.settle({ kind: 'success', status: 500, body: undefined });
    expect(guard.settledCount).toBe(1);
    expect(guard.lateTerminals).toHaveLength(3);
    expect(guard.settled).toEqual({ kind: 'success', status: 200, body: {} });
  });
});
