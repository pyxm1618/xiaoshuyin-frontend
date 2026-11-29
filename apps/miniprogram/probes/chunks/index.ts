import { chunkFixture } from './fixture';
import { isBuffered, isIncremental, startStream, validatesNetworkChange } from './stream';
import type { StreamResult } from './stream';

interface Line {
  label: string;
  value: string;
}

interface ProbeData {
  probeVersion: string;
  baseUrl: string;
  running: boolean;
  lines: Line[];
}

interface CaseResult {
  name: string;
  pass: boolean;
  detail: string;
}

type Stream = ReturnType<typeof startStream>;

interface ProbeRun {
  active?: Stream;
  observeBackground: boolean;
  hideAt: number;
  showAt: number;
}

function normalizeBase(input: string): string {
  let base = input.trim().replace(/\/+$/, '');
  if (base && base.indexOf('://') < 0) base = `http://${base}`;
  return base;
}

function diagnostic(result: StreamResult): string {
  const { report, expectedBytes, payloadMatches, terminal } = result;
  return JSON.stringify({
    requestId: result.requestId,
    chunks: report.chunks.length,
    bytes: report.totalBytes,
    expectedBytes,
    responseBytes: result.responseBytes,
    payloadMatches,
    firstMs: report.firstArrivalMs,
    lastMs: report.lastArrivalMs,
    terminalMs: result.endedAtMs,
    terminal,
  });
}

Page({
  data: {
    baseUrl: '',
    running: false,
    lines: [],
    probeVersion: chunkFixture,
  } as ProbeData,
  run: undefined as ProbeRun | undefined,

  onBaseUrlInput(event: WechatMiniprogram.Input): void {
    this.setData({ baseUrl: event.detail.value });
  },

  push(label: string, value: string): void {
    this.setData({ lines: this.data.lines.concat([{ label, value }]) });
  },

  record(name: string, pass: boolean, result: StreamResult, extra = ''): CaseResult {
    const detail = diagnostic(result) + extra;
    this.push(name, (pass ? 'PASS ' : 'FAIL ') + detail);
    return { name, pass, detail };
  },

  onHide(): void {
    if (this.run?.observeBackground && this.run.hideAt === 0) this.run.hideAt = Date.now();
  },

  onShow(): void {
    if (this.run?.observeBackground && this.run.hideAt > 0 && this.run.showAt === 0) this.run.showAt = Date.now();
  },

  onUnload(): void {
    this.run?.active?.close();
    this.run = undefined;
  },

  async onRun(): Promise<void> {
    if (this.run) return;
    const base = normalizeBase(this.data.baseUrl);
    if (!base) {
      this.push('FAIL', 'base URL is empty');
      return;
    }
    this.setData({ running: true, lines: [] });
    const run: ProbeRun = { observeBackground: false, hideAt: 0, showAt: 0 };
    this.run = run;
    const results: CaseResult[] = [];
    const stream = (options: Parameters<typeof startStream>[1]): Promise<StreamResult> => {
      run.active = startStream(base, options);
      return run.active.result;
    };

    try {
      const chunked = await stream({ route: 'chunks', count: 6, interval: 400, waitMs: 8000 });
      if (this.run !== run) return;
      results.push(this.record('chunked stream', chunked.payloadMatches && isIncremental(chunked), chunked));

      const count = 6;
      const interval = 400;
      const buffered = await stream({ route: 'buffered', count, interval, waitMs: 8000 });
      if (this.run !== run) return;
      results.push(this.record('buffered control', isBuffered(buffered, count * interval), buffered));

      const cancelled = await stream({ route: 'chunks', count: 20, interval: 500, waitMs: 6000, abortAfterMs: 1200 });
      if (this.run !== run) return;
      results.push(this.record('cancel mid-stream',
        cancelled.terminal.kind === 'cancelled' && cancelled.partialMatches, cancelled));

      const interrupted = await stream({ route: 'chunks', count: 6, interval: 400, waitMs: 8000, disconnectAfter: 2 });
      if (this.run !== run) return;
      results.push(this.record('controlled disconnect',
        interrupted.terminal.kind === 'failure' && interrupted.terminal.reason === 'other' &&
        interrupted.partialMatches, interrupted));

      const background = await stream({
        route: 'chunks', count: 40, interval: 500, waitMs: 30000,
        onDelivery: () => {
          run.observeBackground = true;
          this.push('background switch', 'place the app in background for about 3 seconds now, then return');
        },
      });
      if (this.run !== run) return;
      run.observeBackground = false;
      const hideMs = run.hideAt - background.startedAt;
      const showMs = run.showAt - background.startedAt;
      const hiddenAndResumed = run.hideAt > 0 && run.showAt > 0 && background.report.firstArrivalMs !== null &&
        background.report.firstArrivalMs <= hideMs && hideMs < showMs && showMs <= background.endedAtMs;
      const afterResume = hiddenAndResumed && background.report.chunks.some(({ arrivedAtMs }) => arrivedAtMs > showMs);
      results.push(this.record('background switch',
        hiddenAndResumed && ((afterResume && background.payloadMatches) ||
          (background.terminal.kind === 'failure' && background.terminal.reason === 'offline')),
        background, ` hideMs=${run.hideAt ? hideMs : '-'} showMs=${run.showAt ? showMs : '-'} deliveredAfterResume=${afterResume}`));

      const network = await stream({
        route: 'chunks', count: 40, interval: 500, waitMs: 30000, observeNetwork: true,
        onDelivery: () => this.push('network switch', 'turn Wi-Fi off now, then turn it back on after about 3 seconds'),
      });
      if (this.run !== run) return;
      const change = network.networkChange;
      const deliveredAfterChange = change !== undefined &&
        network.report.chunks.some(({ arrivedAtMs }) => arrivedAtMs > change.atMs);
      results.push(this.record('network switch', validatesNetworkChange(network), network,
        ` initialNetwork=${network.initialNetwork ?? '-'} change=${change ? JSON.stringify(change) : '-'} deliveredAfterChange=${deliveredAfterChange}`));

      const info = wx.getAppBaseInfo();
      const summary = {
        fixture: chunkFixture,
        sdk: info.SDKVersion,
        platform: wx.getDeviceInfo().platform,
        model: wx.getDeviceInfo().model,
        baseUrl: base,
        passed: results.filter((result) => result.pass).length,
        total: results.length,
        results,
      };
      this.push('summary', JSON.stringify(summary));
      wx.request({
        url: `${base}/results`,
        method: 'POST',
        data: JSON.stringify(summary),
        header: { 'content-type': 'application/json' },
        timeout: 8000,
        success: (response) => {
          if (this.run !== run) return;
          this.push('results upload', response.statusCode === 200 ? 'sent' : `HTTP ${response.statusCode}`);
        },
        fail: () => {
          if (this.run === run) this.push('results upload', 'request failed');
        },
        complete: () => this.finishRun(run),
      });
    } catch {
      if (this.run === run) this.push('FAIL', 'chunk probe could not complete');
      this.finishRun(run);
    }
  },

  finishRun(run: ProbeRun): void {
    if (this.run !== run) return;
    this.run = undefined;
    this.setData({ running: false });
  },
});
