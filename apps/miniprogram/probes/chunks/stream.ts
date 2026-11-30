import { createChunkProbe } from '../chunk';
import type { ChunkReport } from '../chunk';
import { chunkFixture, fixtureBody } from './fixture';

type NetworkType = WechatMiniprogram.GetNetworkTypeSuccessCallbackResult['networkType'];
type NetworkChange = { atMs: number; from: NetworkType; to: NetworkType; sampledFromMs?: number };
type Terminal =
  | { kind: 'response'; status: number }
  | { kind: 'failure'; reason: 'offline' | 'timeout' | 'abort' | 'other' }
  | { kind: 'cancelled' | 'timeout' | 'closed' | 'start-failed' };

interface StreamOptions {
  route: 'chunks' | 'buffered';
  count: number;
  interval: number;
  waitMs: number;
  abortAfterMs?: number;
  onDelivery?: () => void;
  observeNetwork?: boolean;
  disconnectAfter?: number;
}

export interface StreamResult {
  requestId: string;
  startedAt: number;
  endedAtMs: number;
  report: ChunkReport;
  terminal: Terminal;
  expectedBytes: number;
  responseBytes: number | undefined;
  partialMatches: boolean;
  payloadMatches: boolean;
  initialNetwork: NetworkType | undefined;
  networkChange: NetworkChange | undefined;
}

let nextRequest = 0;

// The isolated fixture is ASCII. Reject all other bytes and cap the temporary probe buffer.
function ascii(value: unknown, limit: number): string | undefined {
  if (typeof value === 'string') {
    return value.length <= limit && /^[\x00-\x7f]*$/.test(value) ? value : undefined;
  }
  if (!(value instanceof ArrayBuffer) || value.byteLength > limit) return undefined;
  let text = '';
  for (const byte of new Uint8Array(value)) {
    if (byte > 127) return undefined;
    text += String.fromCharCode(byte);
  }
  return text;
}

function failureReason(message: string): 'offline' | 'timeout' | 'abort' | 'other' {
  const reason = message.replace(/^request:fail\s*/i, '').trim().toLowerCase();
  if (/^timeout(?:$|[\s:])/.test(reason)) return 'timeout';
  if (/^abort(?:$|[\s:])/.test(reason)) return 'abort';
  if (/network (?:changed|is unreachable|is down|is unavailable|(?:is )?disconnected)|internet connection appears to be offline|err_(?:network_changed|internet_disconnected)/.test(reason)) return 'offline';
  return 'other';
}

export function startStream(base: string, options: StreamOptions): {
  result: Promise<StreamResult>;
  close(): void;
} {
  const expected = fixtureBody(options.count);
  const runStartedAt = Date.now();
  const requestId = `${runStartedAt}-${++nextRequest}`;
  let startedAt = runStartedAt;
  let task: WechatMiniprogram.RequestTask | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let cancelTimer: ReturnType<typeof setTimeout> | undefined;
  let listening = false;
  let settled = false;
  let requestStarted = false;
  let chunkBody: string | undefined = '';
  let initialNetwork: NetworkType | undefined;
  let currentNetwork: NetworkType | undefined;
  let networkEventObserved = false;
  let networkChange: NetworkChange | undefined;
  let sampleTimer: ReturnType<typeof setTimeout> | undefined;
  let nativeNetworkRevision = 0;
  let firstDeliveryMs: number | undefined;
  const elapsed = () => Date.now() - startedAt;
  const probe = createChunkProbe(elapsed);

  const observeNetworkType = (next: NetworkType, atMs: number, sampledFromMs?: number): void => {
    const previous = currentNetwork;
    currentNetwork = next === 'unknown' ? undefined : next;
    if (!networkChange && initialNetwork && initialNetwork !== 'unknown' &&
        firstDeliveryMs !== undefined && firstDeliveryMs < atMs &&
        previous && currentNetwork && previous !== currentNetwork) {
      networkChange = { atMs, from: previous, to: currentNetwork, ...(sampledFromMs === undefined ? {} : { sampledFromMs }) };
    }
  };

  // Only one native query can be in flight. The existing request deadline bounds polling.
  const scheduleNetworkSample = (): void => {
    if (settled || networkChange) return;
    sampleTimer = setTimeout(() => {
      if (settled || networkChange) return;
      const queriedAtMs = elapsed();
      const revision = nativeNetworkRevision;
      wx.getNetworkType({
        success: ({ networkType }) => {
          if (settled || networkChange || revision !== nativeNetworkRevision ||
              elapsed() - queriedAtMs > 500 || networkType === 'unknown') return;
          observeNetworkType(networkType, elapsed(), queriedAtMs);
        },
        complete: scheduleNetworkSample,
      });
    }, 250);
  };

  // The official off-listener type also accepts a general callback result.
  const onNetwork = (event: WechatMiniprogram.GeneralCallbackResult |
    WechatMiniprogram.OnNetworkStatusChangeListenerResult): void => {
    if (settled || !('isConnected' in event) || !('networkType' in event)) return;
    networkEventObserved = true;
    nativeNetworkRevision += 1;
    const next = event.isConnected && event.networkType === 'none' ? 'unknown' : event.networkType;
    observeNetworkType(event.isConnected ? next : 'none', elapsed());
  };

  const onChunk = ({ data }: { data: ArrayBuffer }): void => {
    if (settled || data.byteLength === 0) return;
    probe.onChunk(data);
    const text = ascii(data, expected.length);
    if (text === undefined || chunkBody === undefined || chunkBody.length + text.length > expected.length) {
      chunkBody = undefined;
    } else {
      chunkBody += text;
    }
    if (firstDeliveryMs === undefined) {
      firstDeliveryMs = elapsed();
      if (options.observeNetwork) scheduleNetworkSample();
      options.onDelivery?.();
    }
  };

  let resolveResult!: (result: StreamResult) => void;
  const result = new Promise<StreamResult>((resolve) => { resolveResult = resolve; });

  const finish = (terminal: Terminal, finalData?: unknown): void => {
    if (settled) return;
    settled = true;
    const endedAtMs = elapsed();
    if (timeout !== undefined) clearTimeout(timeout);
    if (cancelTimer !== undefined) clearTimeout(cancelTimer);
    if (sampleTimer !== undefined) clearTimeout(sampleTimer);
    if (listening) wx.offNetworkStatusChange(onNetwork);
    task?.offChunkReceived?.(onChunk);

    const report = terminal.kind === 'response' ? probe.complete() : probe.cancel();
    const responseBody = terminal.kind === 'response'
      ? finalData === undefined ? '' : ascii(finalData, expected.length)
      : undefined;
    const payloadMatches = terminal.kind === 'response' && terminal.status === 200 &&
      chunkBody !== undefined && responseBody !== undefined &&
      (chunkBody === expected || responseBody === expected) &&
      (chunkBody === '' || chunkBody === expected) &&
      (responseBody === '' || responseBody === expected);
    resolveResult({
      requestId, startedAt, endedAtMs, report, terminal, initialNetwork, networkChange, payloadMatches,
      expectedBytes: expected.length,
      responseBytes: responseBody?.length,
      partialMatches: chunkBody !== undefined && chunkBody.length > 0 &&
        chunkBody.length < expected.length && expected.startsWith(chunkBody),
    });
  };

  const abort = (kind: 'cancelled' | 'timeout' | 'closed'): void => {
    if (settled) return;
    finish({ kind });
    task?.abort();
  };

  const request = (): void => {
    if (settled || requestStarted) return;
    requestStarted = true;
    startedAt = Date.now();
    try {
      const disconnect = options.disconnectAfter === undefined ? '' : `&disconnectAfter=${options.disconnectAfter}`;
      task = wx.request<string>({
        url: `${base}/${options.route}?count=${options.count}&interval=${options.interval}&fixture=${chunkFixture}&probeId=${requestId}${disconnect}`,
        method: 'GET',
        enableChunked: true,
        dataType: 'other',
        responseType: 'text',
        timeout: options.waitMs + 10000,
        success: (response) => finish({ kind: 'response', status: response.statusCode }, response.data),
        fail: ({ errMsg }) => finish({ kind: 'failure', reason: failureReason(errMsg) }),
      });
      if (settled) return;
      task.onChunkReceived(onChunk);
      if (!settled && options.abortAfterMs !== undefined) {
        cancelTimer = setTimeout(() => abort('cancelled'), options.abortAfterMs);
      }
    } catch {
      finish({ kind: 'start-failed' });
      task?.abort();
    }
  };

  timeout = setTimeout(() => abort('timeout'), options.waitMs);
  if (options.observeNetwork) {
    try {
      wx.onNetworkStatusChange(onNetwork);
      listening = true;
      wx.getNetworkType({
        success: ({ networkType }) => {
          if (settled || requestStarted) return;
          initialNetwork = networkType;
          if (!networkEventObserved && networkType !== 'unknown') currentNetwork = networkType;
          request();
        },
        fail: request,
      });
    } catch {
      finish({ kind: 'start-failed' });
      task?.abort();
    }
  } else {
    request();
  }

  return { result, close: () => abort('closed') };
}

export function isIncremental({ report, endedAtMs }: StreamResult): boolean {
  const { firstArrivalMs, lastArrivalMs } = report;
  return firstArrivalMs !== null && lastArrivalMs !== null &&
    lastArrivalMs - firstArrivalMs >= 800 && firstArrivalMs < endedAtMs;
}

export function isBuffered(result: StreamResult, readyAtMs: number): boolean {
  const { firstArrivalMs, lastArrivalMs } = result.report;
  return result.payloadMatches && result.endedAtMs >= readyAtMs &&
    (firstArrivalMs === null ||
      (lastArrivalMs !== null && firstArrivalMs >= readyAtMs && lastArrivalMs - firstArrivalMs <= 600));
}

export function validatesNetworkChange(result: StreamResult): boolean {
  const change = result.networkChange;
  if (!change || change.atMs >= result.endedAtMs) return false;
  return (result.payloadMatches && result.report.chunks.some((chunk) => chunk.arrivedAtMs > change.atMs)) ||
    (result.terminal.kind === 'failure' && result.terminal.reason === 'offline' && result.partialMatches);
}
