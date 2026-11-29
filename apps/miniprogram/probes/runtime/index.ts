// T005 isolated native wx.request probe. It deliberately does not import the
// transport adapter under test so the platform gate stays independent of T007.
import { createProbeSettlement } from './settlement';

interface Line {
  label: string;
  value: string;
}

interface ProbeData {
  baseUrl: string;
  running: boolean;
  lines: Line[];
}

type NativeFailure = 'connection' | 'timeout' | 'abort' | 'platform-restriction' | 'unclassified';

let nextPatchProbe = 0;

interface Outcome {
  name: string;
  settled: number;
  callbacks: string[];
  status: number | null;
  bodyText: string;
  responseProbe: string | null;
  failure: NativeFailure | null;
  lateSuccess: boolean;
  lateFail: boolean;
  durationMs: number;
}

interface CaseResult {
  name: string;
  pass: boolean;
  detail: string;
}

function text(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    const encoded = JSON.stringify(value);
    return encoded === undefined ? String(value) : encoded;
  } catch (error) {
    return String(value);
  }
}

function field(value: unknown, key: string): unknown {
  if (typeof value === 'object' && value !== null && Object.prototype.hasOwnProperty.call(value, key)) {
    return (value as Record<string, unknown>)[key];
  }
  return undefined;
}

function bodyText(value: unknown): string {
  if (typeof value === 'string') return value;
  return text(value);
}

function asObject(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'object' && value !== null) return value as Record<string, unknown>;
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (typeof parsed === 'object' && parsed !== null) return parsed as Record<string, unknown>;
    } catch (error) {
      return undefined;
    }
  }
  return undefined;
}

function probeRequest(
  name: string,
  options: WechatMiniprogram.RequestOption,
  abortAfterMs?: number,
  observeMs?: number,
): Promise<Outcome> {
  return new Promise((resolve) => {
    const started = Date.now();
    const callbacks: string[] = [];
    const observation = observeMs === undefined ? 1200 : observeMs;
    const settlement = createProbeSettlement();
    let status: number | null = null;
    let body: unknown = undefined;
    let responseProbe: string | null = null;
    let failure: NativeFailure | null = null;
    let lateSuccess = false;
    let lateFail = false;
    let finished = false;

    function finish(): void {
      if (finished) return;
      finished = true;
      setTimeout(() => {
        resolve({
          name,
          settled: settlement.settledCount,
          callbacks,
          status,
          bodyText: bodyText(body),
          responseProbe,
          failure,
          lateSuccess,
          lateFail,
          durationMs: Date.now() - started,
        });
      }, observation);
    }

    const requestInit: WechatMiniprogram.RequestOption = {
      url: options.url,
      responseType: 'text',
      success(result: WechatMiniprogram.RequestSuccessCallbackResult) {
        callbacks.push('success');
        const decision = settlement.settle({ kind: 'success', status: result.statusCode, body: result.data });
        if (!decision.accepted) {
          lateSuccess = true;
          callbacks.push('late-success');
          return;
        }
        status = result.statusCode;
        body = result.data;
        const headers = result.header as Record<string, unknown>;
        const rawProbe = headers['x-probe'] !== undefined ? headers['x-probe'] : headers['X-Probe'];
        if (rawProbe === 'ok') responseProbe = rawProbe;
        finish();
      },
      fail(error: WechatMiniprogram.GeneralCallbackResult) {
        const reason = classifyFailure(error.errMsg);
        callbacks.push('fail:' + reason);
        const decision = settlement.settle({ kind: 'fail', errMsg: reason });
        if (!decision.accepted) {
          lateFail = true;
          callbacks.push('late-fail');
          return;
        }
        failure = reason;
        finish();
      },
      complete() {
        callbacks.push('complete');
        if (settlement.settledCount === 0) callbacks.push('complete-before-terminal');
      },
    };
    if (options.method !== undefined) requestInit.method = options.method;
    if (options.header !== undefined) requestInit.header = options.header;
    if (options.data !== undefined) requestInit.data = options.data;
    if (options.timeout !== undefined) requestInit.timeout = options.timeout;

    const task = wx.request(requestInit);

    if (abortAfterMs !== undefined) {
      setTimeout(() => {
        callbacks.push('abort-called');
        task.abort();
      }, abortAfterMs);
    }
  });
}

function classifyFailure(message: string): NativeFailure {
  const reason = message.replace(/^request:fail\s*/i, '').trim();
  if (/^timeout(?:$|[\s:])/i.test(reason)) return 'timeout';
  if (/^abort(?:$|[\s:])/i.test(reason)) return 'abort';
  if (/ERR_UNSAFE_PORT|url not in domain list/i.test(reason)) return 'platform-restriction';
  if (/ERR_(?:EMPTY_RESPONSE|CONNECTION_(?:CLOSED|RESET|REFUSED|ABORTED|FAILED)|NETWORK_CHANGED|INTERNET_DISCONNECTED|ADDRESS_UNREACHABLE)|connection (?:closed|reset|refused|lost)|could not connect|failed to connect|network is unreachable|NSURLErrorDomain.*-100[459]\b/i.test(reason)) return 'connection';
  return 'unclassified';
}

function payloadOf(outcome: Outcome): Record<string, unknown> {
  const parsed = asObject(outcome.bodyText);
  return parsed === undefined ? {} : parsed;
}

Page({
  data: {
    baseUrl: 'http://192.168.2.135:8791',
    running: false,
    lines: [],
  } as ProbeData,

  onLoad(): void {
    const base = wx.getAppBaseInfo();
    const device = wx.getDeviceInfo();
    const lines: Line[] = [];
    lines.push({ label: 'runtime', value: 'SDK ' + base.SDKVersion + ' / ' + device.platform + ' / ' + device.model });
    lines.push({ label: 'wechat', value: 'version ' + base.version });
    this.setData({ lines });
  },

  onBaseUrlInput(event: WechatMiniprogram.Input): void {
    this.setData({ baseUrl: event.detail.value });
  },

  push(label: string, value: string): void {
    this.setData({ lines: this.data.lines.concat([{ label, value }]) });
  },

  record(name: string, pass: boolean, detail: string): CaseResult {
    this.push(name, (pass ? 'PASS ' : 'FAIL ') + detail);
    return { name, pass, detail };
  },

  async onRun(): Promise<void> {
    if (this.data.running) return;
    let base = this.data.baseUrl.trim().replace(/\/+$/, '');
    if (base && base.indexOf('://') < 0) base = 'http://' + base;
    if (!base) {
      this.push('FAIL', 'base URL is empty');
      return;
    }
    this.setData({ running: true, lines: this.data.lines.slice(0, 2) });
    const results: CaseResult[] = [];
    try {
      const ordinary = await this.runOrdinary(base);
      results.push(...ordinary);
      const failures = await this.runFailureModes(base);
      results.push(...failures);
      const patch = await this.runPatch(base);
      results.push(...patch);
    } catch {
      this.push('probe error', 'native probe could not complete');
    }
    const passed = results.filter((result) => result.pass).length;
    const summary = {
      sdk: wx.getAppBaseInfo().SDKVersion,
      platform: wx.getDeviceInfo().platform,
      model: wx.getDeviceInfo().model,
      baseUrl: base,
      passed,
      total: results.length,
      results,
    };
    this.push('summary', text(summary));
    this.setData({ running: false });
    wx.request({
      url: base + '/results',
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: text(summary),
      success: () => this.push('results upload', 'sent'),
      fail: () => this.push('results upload', 'request failed'),
    });
  },

  async runOrdinary(base: string): Promise<CaseResult[]> {
    const results: CaseResult[] = [];

    const ok = await probeRequest('GET /ok', {
      url: base + '/ok',
      method: 'GET',
      header: { 'X-Probe-Header': 'fe-001' },
    });
    const okPayload = payloadOf(ok);
    results.push(this.record('GET /ok', ok.settled === 1 && ok.status === 200 && okPayload.probe === true && ok.responseProbe === 'ok',
      'settled=' + ok.settled + ' status=' + text(ok.status) + ' callbacks=' + ok.callbacks.join('|') + ' header=' + text(ok.responseProbe) + ' ' + ok.durationMs + 'ms'));

    const echo = await probeRequest('GET /echo', {
      url: base + '/echo?a=1&b=two',
      method: 'GET',
      header: { 'X-Probe-Header': 'fe-001' },
    });
    const echoPayload = payloadOf(echo);
    const methodMatches = echoPayload.method === 'GET';
    const headerMatches = echoPayload.probeHeader === 'fe-001';
    const queryMatches = field(echoPayload.query, 'a') === '1' && field(echoPayload.query, 'b') === 'two';
    results.push(this.record('GET /echo', echo.status === 200 && methodMatches && headerMatches && queryMatches,
      `status=${text(echo.status)} methodMatches=${methodMatches} headerMatches=${headerMatches} queryMatches=${queryMatches}`));

    const unauthorized = await probeRequest('GET /unauthorized', { url: base + '/unauthorized', method: 'GET' });
    const unauthorizedPayload = payloadOf(unauthorized);
    results.push(this.record('GET /unauthorized', unauthorized.settled === 1 && unauthorized.status === 401 && unauthorizedPayload.code === 'UNAUTHENTICATED',
      'settled=' + unauthorized.settled + ' status=' + text(unauthorized.status) + ' code=' + text(unauthorizedPayload.code === 'UNAUTHENTICATED' ? 'UNAUTHENTICATED' : 'unexpected') + ' callbacks=' + unauthorized.callbacks.join('|')));

    const missing = await probeRequest('GET /missing', { url: base + '/missing', method: 'GET' });
    const missingPayload = payloadOf(missing);
    results.push(this.record('GET /missing', missing.settled === 1 && missing.status === 404 && missingPayload.code === 'NOT_FOUND',
      'settled=' + missing.settled + ' status=' + text(missing.status) + ' code=' + text(missingPayload.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'unexpected')));

    return results;
  },

  async runFailureModes(base: string): Promise<CaseResult[]> {
    const results: CaseResult[] = [];

    const network = await probeRequest('GET /disconnect', { url: base + '/disconnect', method: 'GET', timeout: 5000 }, undefined, 300);
    results.push(this.record('network error', network.settled === 1 && network.status === null && network.failure === 'connection' && !network.lateSuccess,
      'settled=' + network.settled + ' fail=' + text(network.failure) + ' callbacks=' + network.callbacks.join('|') + ' lateSuccess=' + text(network.lateSuccess)));

    const timeout = await probeRequest('GET /slow timeout', { url: base + '/slow?ms=2200', method: 'GET', timeout: 800 }, undefined, 2200);
    results.push(this.record('bounded timeout', timeout.settled === 1 && timeout.status === null &&
      timeout.failure === 'timeout' &&
      timeout.callbacks.indexOf('complete') >= 0 && !timeout.lateSuccess,
      'settled=' + timeout.settled + ' fail=' + text(timeout.failure) + ' callbacks=' + timeout.callbacks.join('|') + ' lateSuccess=' + text(timeout.lateSuccess)));

    const abort = await probeRequest('GET /slow abort', { url: base + '/slow?ms=2200', method: 'GET' }, 300, 2400);
    results.push(this.record('explicit abort', abort.settled === 1 && abort.status === null && abort.failure === 'abort' &&
      abort.callbacks.includes('abort-called') && abort.callbacks.indexOf('complete') >= 0 && !abort.lateSuccess,
      'settled=' + abort.settled + ' fail=' + text(abort.failure) + ' callbacks=' + abort.callbacks.join('|') + ' lateSuccess=' + text(abort.lateSuccess) + ' lateFail=' + text(abort.lateFail)));

    const multi = await probeRequest('GET /ok settlement', { url: base + '/ok', method: 'GET' }, undefined, 600);
    const nativeTerminals = multi.callbacks.filter((name) => name === 'success' || name.startsWith('fail:')).length;
    results.push(this.record('single settlement', multi.settled === 1 && nativeTerminals === 1,
      'settled=' + multi.settled + ' nativeTerminals=' + nativeTerminals + ' callbacks=' + multi.callbacks.join('|')));

    return results;
  },

  async runPatch(base: string): Promise<CaseResult[]> {
    const results: CaseResult[] = [];
    // Official miniprogram-api-typings 5.3.1 omits PATCH from RequestOption.method.
    // This isolated diagnostic cast exists only in the T005 probe, never in the formal transport.
    const patchMethod = 'PATCH' as unknown as NonNullable<WechatMiniprogram.RequestOption['method']>;
    const nonce = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
    const probeId = `${Date.now()}-${++nextPatchProbe}-${nonce}`;
    const patch = await probeRequest('PATCH /method', {
      url: `${base}/method?probeId=${probeId}`,
      method: patchMethod,
    }, undefined, 600);
    const patchPayload = payloadOf(patch);
    const clientObserved = patchPayload.observedMethod === 'PATCH' &&
      patchPayload.path === '/method' && patchPayload.probeId === probeId;
    results.push(this.record('PATCH client callback', patch.status === 200 && clientObserved,
      `status=${text(patch.status)} probeId=${probeId} matchingPatch=${clientObserved} callbacks=${patch.callbacks.join('|')} fail=${text(patch.failure)}`));

    const observed = await probeRequest('GET /observed', { url: `${base}/observed?probeId=${probeId}`, method: 'GET' }, undefined, 400);
    const observation = payloadOf(observed).observation;
    const serverSawPatch = observed.status === 200 && field(observation, 'probeId') === probeId &&
      field(observation, 'method') === 'PATCH' && field(observation, 'path') === '/method';
    results.push(this.record('PATCH server observation', serverSawPatch,
      `probeId=${probeId} method=${serverSawPatch ? 'PATCH' : '-'} path=/method lookupStatus=${text(observed.status)}`));
    return results;
  },
});
