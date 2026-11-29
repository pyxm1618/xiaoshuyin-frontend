import { createTransport } from '../../transport/index';
import type { Platform, TransportResult } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';

interface Line {
  label: string;
  value: string;
}

interface ProbeData {
  baseUrl: string;
  running: boolean;
  canCancel: boolean;
  lines: Line[];
}

interface CaseResult {
  name: string;
  pass: boolean;
  detail: string;
  unobserved: string[];
}

interface ProbeRun {
  owner?: RequestOwner;
  cancel?: () => void;
  upload?: WechatMiniprogram.RequestTask;
}

type MeResult = TransportResult<'/api/v1/me', 'get'>;

const cases = [
  { name: 'transport data 200', mode: 'ok', expected: 'data', native: 'native-http-200' },
  { name: 'transport http 401', mode: 'unauthorized', expected: 'http', native: 'native-http-401' },
  { name: 'protocol invalid response', mode: 'invalid', expected: 'invalid', native: 'native-http-200' },
  { name: 'transport network', mode: 'disconnect', expected: 'network', native: 'native-network-error' },
  { name: 'native timeout first', mode: 'slow', expected: 'timeout', native: 'native-timeout', nativeTimeoutMs: 700 },
  { name: 'local timeout first', mode: 'slow', expected: 'timeout', localTimeoutMs: 700, nativeTimeoutMs: 5000 },
  { name: 'explicit cancel', mode: 'slow', expected: 'cancelled', manualCancel: true },
  { name: 'owner invalidation', mode: 'slow-unauthorized', expected: 'cancelled', endOwner: true },
] as const satisfies readonly LifecycleCase[];

interface LifecycleCase {
  name: string;
  mode?: string;
  expected: MeResult['kind'];
  native?: string;
  nativeTimeoutMs?: number;
  localTimeoutMs?: number;
  manualCancel?: boolean;
  endOwner?: boolean;
}

const delayedResponseMs = 2600;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function failureLabel(message: string): string {
  const reason = message.replace(/^request:fail\s*/i, '').trim();
  if (/^timeout(?:$|[\s:])/i.test(reason)) return 'native-timeout';
  if (/^abort(?:$|[\s:])/i.test(reason)) return 'native-abort';
  return 'native-network-error';
}

function observePlatform(nativeTimeoutMs: number | undefined) {
  const startedAt = Date.now();
  const events: { atMs: number; kind: string }[] = [];
  const add = (kind: string): void => { events.push({ atMs: Date.now() - startedAt, kind }); };
  let settled = false;
  let aborting = false;
  let delivered = false;
  const native = (kind: string): void => {
    add(settled || aborting || delivered ? `late-${kind}` : kind);
    delivered = true;
  };
  const platform: Platform = {
    request(options) {
      const init: WechatMiniprogram.RequestOption = {
        url: options.url,
        method: options.method as NonNullable<WechatMiniprogram.RequestOption['method']>,
        header: options.header,
        dataType: 'text',
        responseType: 'text',
        success(result) {
          native(`native-http-${result.statusCode}`);
          options.success(result);
        },
        fail(error) {
          native(failureLabel(error.errMsg));
          options.fail(error);
        },
        complete() { add('native-complete'); },
      };
      const timeout = nativeTimeoutMs ?? options.timeout;
      if (timeout !== undefined) init.timeout = timeout;
      if (options.data !== undefined) init.data = options.data;
      add('request-started');
      const task = wx.request(init);
      return {
        abort() {
          aborting = true;
          add('abort-requested');
          task.abort();
          add('abort-returned');
        },
      };
    },
  };
  return {
    platform, events, add,
    settle(result: MeResult) {
      settled = true;
      add(`settled-${result.kind}`);
    },
  };
}

function controlMode(base: string, mode: string, delayMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${base}/probe-mode?mode=${encodeURIComponent(mode)}&ms=${delayMs}`,
      method: 'GET',
      timeout: 5000,
      success: ({ statusCode }) => {
        if (statusCode === 200) resolve();
        else reject(new Error(`fixture setup ${mode} returned HTTP ${statusCode}`));
      },
      fail: () => reject(new Error(`fixture setup ${mode} request failed`)),
    });
  });
}

function normalizeBase(input: string): string {
  let base = input.trim().replace(/\/+$/, '');
  if (base && base.indexOf('://') < 0) base = `http://${base}`;
  return base;
}

Page({
  data: {
    baseUrl: 'http://192.168.2.135:8791',
    running: false,
    canCancel: false,
    lines: [],
  } as ProbeData,
  run: undefined as ProbeRun | undefined,

  onUnload(): void {
    const run = this.run;
    this.run = undefined;
    run?.owner?.cancel();
    run?.upload?.abort();
  },

  onBaseUrlInput(event: WechatMiniprogram.Input): void {
    this.setData({ baseUrl: event.detail.value });
  },

  onCancel(): void {
    this.run?.cancel?.();
  },

  push(label: string, value: string): void {
    this.setData({ lines: this.data.lines.concat([{ label, value }]) });
  },

  async onRun(): Promise<void> {
    if (this.run) return;
    const base = normalizeBase(this.data.baseUrl);
    if (!base) {
      this.push('FAIL', 'base URL is empty');
      return;
    }
    const run: ProbeRun = {};
    this.run = run;
    this.setData({ running: true, lines: [] });
    const results: CaseResult[] = [];
    try {
      for (const scenario of cases) {
        const result = await this.observeCase(run, base, scenario);
        if (this.run !== run || !result) return;
        results.push(result);
        this.push(result.name, `${result.pass ? 'PASS' : 'FAIL'} ${result.detail}`);
      }
    } catch (error) {
      if (this.run !== run) return;
      this.push('probe error', error instanceof Error ? error.message : 'lifecycle probe could not complete');
    }
    if (this.run !== run) return;
    const sdk = wx.getAppBaseInfo();
    const device = wx.getDeviceInfo();
    const summary = {
      sdk: sdk.SDKVersion,
      platform: device.platform,
      model: device.model,
      baseUrl: base,
      passed: results.filter((result) => result.pass).length,
      total: cases.length,
      unobserved: [
        ...results.flatMap((result) => result.unobserved),
        ...cases.slice(results.length).map((scenario) => `${scenario.name}: case not completed`),
      ],
      results,
    };
    this.push('summary', JSON.stringify(summary));
    run.upload = wx.request({
      url: `${base}/results`,
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: JSON.stringify(summary),
      timeout: 5000,
      success: ({ statusCode }) => {
        if (this.run === run) this.push('results upload', statusCode === 200 ? 'sent' : `HTTP ${statusCode}`);
      },
      fail: () => {
        if (this.run === run) this.push('results upload', 'request failed');
      },
      complete: () => {
        if (this.run !== run) return;
        this.run = undefined;
        this.setData({ running: false, canCancel: false });
      },
    });
  },

  async observeCase(run: ProbeRun, base: string, scenario: LifecycleCase): Promise<CaseResult | undefined> {
    const responseDelay = scenario.manualCancel ? 9000 : delayedResponseMs;
    if (scenario.mode) await controlMode(base, scenario.mode, responseDelay);
    if (this.run !== run) return undefined;
    const observation = observePlatform(scenario.nativeTimeoutMs);
    const transport = createTransport({
      baseUrl: base,
      platform: observation.platform,
    });
    const owner = createRequestOwner();
    run.owner = owner;
    const pending = transport.request('/api/v1/me', 'get', {
      signal: owner.signal,
      ...(scenario.name === 'transport data 200' ? { bearerToken: 'probe-synthetic-token' } : {}),
      timeoutMs: scenario.localTimeoutMs ?? (scenario.manualCancel ? 10000 : 5000),
    });
    const invalidate = (source: string): void => {
      if (!owner.active) return;
      observation.add(source);
      owner.cancel();
    };
    if (scenario.manualCancel) {
      run.cancel = () => invalidate('cancel-pressed');
      this.push(scenario.name, 'Press Cancel active request while the slow request is pending.');
      this.setData({ canCancel: true });
    }
    const ownerTimer = scenario.endOwner ? setTimeout(() => invalidate('owner-ended'), 300) : undefined;
    const result = await pending.then((terminal) => {
      observation.settle(terminal);
      return terminal;
    });
    if (ownerTimer !== undefined) clearTimeout(ownerTimer);
    delete run.cancel;
    delete run.owner;
    owner.cancel();
    if (this.run !== run) return undefined;
    if (scenario.manualCancel) this.setData({ canCancel: false });
    const elapsed = observation.events[observation.events.length - 1]?.atMs ?? 0;
    await wait(scenario.mode?.startsWith('slow') ? Math.max(300, responseDelay + 300 - elapsed) : 300);
    const kinds = observation.events.map(({ kind }) => kind);
    const settledAt = kinds.indexOf(`settled-${result.kind}`);
    const abortAt = kinds.indexOf('abort-requested');
    const lateSuccess = kinds.some((kind) => kind.startsWith('late-native-http-'));
    const lateFail = kinds.some((kind) => /^late-native-(timeout|network-error)$/.test(kind));
    const abortCallback = kinds.includes('late-native-abort');
    const observedExpected = scenario.native === undefined
      ? abortAt >= 0 && abortAt < settledAt && kinds.includes('abort-returned') &&
        kinds.filter((kind) => kind === 'abort-requested').length === 1
      : abortAt === -1 && kinds.includes(scenario.native) && kinds.indexOf(scenario.native) < settledAt;
    const expectedResult = result.kind === scenario.expected &&
      (result.kind !== 'http' || (result.status === 401 && result.error.code === 'UNAUTHENTICATED'));
    const pass = expectedResult && observedExpected &&
      (!scenario.manualCancel || kinds.includes('cancel-pressed')) &&
      (!scenario.endOwner || kinds.includes('owner-ended'));
    const events = observation.events.map(({ atMs, kind }) => `${atMs}ms:${kind}`).join(',');
    return {
      name: scenario.name,
      pass,
      detail: `kind=${result.kind} lateSuccess=${lateSuccess ? 'observed' : 'unobserved'} lateFail=${lateFail ? 'observed' : 'unobserved'} abortCallback=${abortCallback ? 'observed' : 'unobserved'} events=${events}`,
      unobserved: scenario.mode?.startsWith('slow') ? [
        ...(!lateSuccess ? [`${scenario.name}: late success`] : []),
        ...(!lateFail ? [`${scenario.name}: late failure`] : []),
      ] : [],
    };
  },
});
