// Minimal result-settlement guard used by the T005 native wx.request probe.
// It accepts exactly one terminal callback and records any later callback as a
// late terminal without altering the settled result. This is the probe's own
// result-isolation logic; it is deliberately independent of the formal transport.
export type ProbeTerminal =
  | { readonly kind: 'success'; readonly status: number; readonly body: unknown }
  | { readonly kind: 'fail'; readonly errMsg: string };

export interface SettlementDecision {
  readonly accepted: boolean;
  readonly late: boolean;
  readonly settled: ProbeTerminal | undefined;
}

export interface ProbeSettlement {
  readonly settled: ProbeTerminal | undefined;
  readonly settledCount: number;
  readonly lateTerminals: readonly ProbeTerminal[];
  settle(terminal: ProbeTerminal): SettlementDecision;
}

export function createProbeSettlement(): ProbeSettlement {
  let settled: ProbeTerminal | undefined;
  const late: ProbeTerminal[] = [];
  return {
    get settled() {
      return settled;
    },
    get settledCount() {
      return settled === undefined ? 0 : 1;
    },
    get lateTerminals() {
      return late.slice();
    },
    settle(terminal) {
      if (settled !== undefined) {
        late.push(terminal);
        return { accepted: false, late: true, settled };
      }
      settled = terminal;
      return { accepted: true, late: false, settled };
    },
  };
}
