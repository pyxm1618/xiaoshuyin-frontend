import { describe, expect, it } from 'vitest';
import { projectWithdrawal } from '../../apps/miniprogram/pages/case-history/withdrawal';

const closed = { id: '3f000000-0000-4000-8000-000000000003', status: 'CLOSED' };
const receipt = { caseId: closed.id, closureReason: 'USER_WITHDREW', closedAt: '2026-12-11T19:53:04.327Z' };
const ok = data => ({ kind: 'data', status: 200, data });

describe('the selected original Case withdrawal detail', () => {
  it('keeps the original UTC time exactly and describes only the evidenced decision', () => {
    expect(projectWithdrawal(closed, ok(receipt))).toEqual({
      kind: 'recorded', decision: '你主动结束了这个问题', closedAt: '2026-12-11 19:53:04.327 UTC',
    });
  });

  it('does not attribute withdrawal to a closed record with no disclosed receipt or to a new round', () => {
    expect(projectWithdrawal(closed, { kind: 'http', status: 404 })).toEqual({ kind: 'hidden' });
    expect(projectWithdrawal({ ...closed, status: 'OPEN' }, ok(receipt))).toEqual({ kind: 'hidden' });
    expect(projectWithdrawal({ ...closed, id: '3f000000-0000-4000-8000-000000000004' }, ok(receipt))).toEqual({ kind: 'retry' });
  });

  it('distinguishes expired authority from a failure of the optional withdrawal lookup', () => {
    expect(projectWithdrawal(closed, { kind: 'http', status: 401 })).toEqual({ kind: 'session-unavailable' });
    for (const failure of [{ kind: 'http', status: 500 }, { kind: 'timeout' }, { kind: 'network' }]) {
      expect(projectWithdrawal(closed, failure)).toEqual({ kind: 'retry' });
    }
  });

  it('does not substitute another reason, a date-only value, or a normalized invalid date', () => {
    for (const invalid of [
      { ...receipt, closureReason: 'CLOSED' },
      { ...receipt, closedAt: '2026-12-11' },
      { ...receipt, closedAt: '2026-02-30T10:11:12.000Z' },
    ]) expect(projectWithdrawal(closed, ok(invalid))).toEqual({ kind: 'retry' });
  });
});
