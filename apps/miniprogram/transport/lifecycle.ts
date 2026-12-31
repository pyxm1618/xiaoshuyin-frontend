/// <reference types="miniprogram-api-typings" />

export interface CancellationSignal {
  readonly cancelled: boolean;
  subscribe(listener: (cancelled: boolean) => void): () => void;
}

export interface RequestOwner {
  readonly signal: CancellationSignal;
  readonly active: boolean;
  cancel(): void;
}

type OwnershipFailure = { kind: 'network' } | { kind: 'timeout' } | { kind: 'cancelled' };

interface RunOwnedRequestOptions<Result> {
  owner: RequestOwner;
  timeoutMs: number;
  execute: (signal: CancellationSignal) => Promise<Result>;
}

// Local, engineering-only diagnostics. The original RequestOwner signal is
// the capability: there is no global query, persistence, network or raw error.
export type RequestDiagnosticCode = 'data' | 'progress' | 'http' | 'network' | 'timeout' | 'cancelled' | 'invalid';
export type RequestDiagnostic =
  | { readonly requestId: string; readonly event: 'START'; readonly elapsedMs: 0 }
  | { readonly requestId: string; readonly event: 'TERMINAL'; readonly code: RequestDiagnosticCode; readonly elapsedMs: number };

interface DiagnosticEntry {
  startedTick: number;
  terminal?: Extract<RequestDiagnostic, {event: 'TERMINAL'}>;
}
const diagnosticWindowMs = 60_000;
const diagnosticRequestLimit = 32;

// If the runtime offers the standard monotonic Performance.now clock, its
// values are relative to its time origin, not wall-clock timestamps. The
// WeChat getPerformance() observer is not a clock. Never fall back to Date.now.
interface DiagnosticSample { clockToken: symbol; tick: number }
const clockIdentities = new WeakMap<object, WeakMap<object, symbol>>();
interface DiagnosticScope {
  nextId: number;
  entries: Map<number, DiagnosticEntry>;
  clockToken: symbol;
  lastTick: number;
}
const diagnostics = new WeakMap<CancellationSignal, DiagnosticScope | null>();

function diagnosticSample(): DiagnosticSample {
  const source = (globalThis as {performance?: unknown}).performance;
  if (!source || typeof source !== 'object') throw new Error('Diagnostic clock unavailable');
  const reader = (source as {now?: unknown}).now;
  if (typeof reader !== 'function') throw new Error('Diagnostic clock unavailable');
  const tick: unknown = Reflect.apply(reader, source, []);
  if (typeof tick !== 'number' || !Number.isFinite(tick) || tick < 0 || tick > Number.MAX_SAFE_INTEGER) {
    throw new Error('Diagnostic clock unavailable');
  }
  let readers = clockIdentities.get(source);
  if (!readers) { readers = new WeakMap<object, symbol>(); clockIdentities.set(source, readers); }
  let clockToken = readers.get(reader);
  if (clockToken === undefined) { clockToken = Symbol(); readers.set(reader, clockToken); }
  return { clockToken, tick };
}

function currentDiagnosticScope(signal: CancellationSignal, sample: DiagnosticSample): DiagnosticScope | null | undefined {
  const scope = diagnostics.get(signal);
  if (scope) {
    if (scope.clockToken !== sample.clockToken || sample.tick < scope.lastTick) {
      throw new Error('Diagnostic clock changed');
    }
    scope.lastTick = sample.tick;
    for (const [id, entry] of scope.entries) {
      const age = sample.tick - entry.startedTick;
      if (age >= diagnosticWindowMs) scope.entries.delete(id);
    }
  }
  return scope;
}

export function beginRequestDiagnostic(signal?: CancellationSignal): ((code: RequestDiagnosticCode) => void) | undefined {
  try {
    if (!signal || !diagnostics.has(signal) || signal.cancelled) return;
    const sample = diagnosticSample();
    const scope = currentDiagnosticScope(signal, sample) ?? { nextId: 0, entries: new Map<number, DiagnosticEntry>(),
      clockToken: sample.clockToken, lastTick: sample.tick };
    if (scope.nextId === Number.MAX_SAFE_INTEGER) return;
    diagnostics.set(signal, scope);
    // Scope-local IDs reveal no activity of other owners.
    const id = ++scope.nextId;
    scope.entries.set(id, { startedTick: sample.tick });
    if (scope.entries.size > diagnosticRequestLimit) scope.entries.delete(scope.entries.keys().next().value!);
    return (code) => {
      try {
        if (!signal || signal.cancelled) return;
        if (!diagnostics.has(signal)) return;
        const sample = diagnosticSample();
        const entry = currentDiagnosticScope(signal, sample)?.entries.get(id);
        if (!entry || entry.terminal) return;
        // Runtime allow-list is intentionally independent of all remote error strings.
        switch (code) {
          case 'data': case 'progress': case 'http': case 'network': case 'timeout': case 'cancelled': case 'invalid':
            entry.terminal = { requestId: `request-${id}`, event: 'TERMINAL', code, elapsedMs: Math.floor(sample.tick - entry.startedTick) };
        }
      } catch {
        // No trustworthy elapsed window for this owner: fail closed for the
        // complete diagnostic scope, including any old entries or callbacks.
        diagnostics.delete(signal);
      }
    };
  } catch {
    if (signal) diagnostics.delete(signal);
    return undefined;
  }
}

export function readRequestDiagnostics(signal: CancellationSignal): readonly RequestDiagnostic[] {
  try {
    if (!diagnostics.has(signal) || signal.cancelled) return [];
    const entries = currentDiagnosticScope(signal, diagnosticSample())?.entries;
    const result: RequestDiagnostic[] = [];
    if (entries) for (const [id, entry] of entries) {
      result.push({ requestId: `request-${id}`, event: 'START', elapsedMs: 0 });
      if (entry.terminal) result.push({ ...entry.terminal });
    }
    return result;
  } catch {
    diagnostics.delete(signal);
    return [];
  }
}

export function createRequestOwner(): RequestOwner {
  let active = true;
  const listeners = new Set<(cancelled: boolean) => void>();
  const signal: CancellationSignal = {
    get cancelled() {
      return !active;
    },
    subscribe(listener) {
      if (!active) return () => {};
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  // Register only the authentic owner signal; create no history until used.
  diagnostics.set(signal, null);
  return {
    get signal() {
      return signal;
    },
    get active() {
      return active;
    },
    cancel() {
      if (!active) return;
      active = false;
      diagnostics.delete(signal);
      const pending = [...listeners];
      listeners.clear();
      for (const listener of pending) listener(true);
    },
  };
}

export function runOwnedRequest<Result>(
  options: RunOwnedRequestOptions<Result>,
): Promise<Result | OwnershipFailure> {
  const { owner, timeoutMs, execute } = options;
  if (!owner.active) return Promise.resolve({ kind: 'cancelled' });

  return new Promise<Result | OwnershipFailure>((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: () => void = () => {};

    const finish = (result: Result | OwnershipFailure): void => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      unsubscribe();
      resolve(result);
      owner.cancel();
    };

    unsubscribe = owner.signal.subscribe((cancelled) => {
      if (cancelled) finish({ kind: 'cancelled' });
    });

    timer = setTimeout(() => finish({ kind: 'timeout' }), timeoutMs);

    let execution: Promise<Result>;
    try {
      execution = execute(owner.signal);
    } catch {
      finish({ kind: 'network' });
      return;
    }

    execution.then(finish, () => finish({ kind: 'network' }));
  });
}
