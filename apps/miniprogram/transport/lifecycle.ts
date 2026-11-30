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
