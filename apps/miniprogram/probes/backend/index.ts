import { createTransport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';

interface Line {
  label: string;
  value: string;
}

interface ProbeData {
  baseUrl: string;
  running: boolean;
  lines: Line[];
}

interface CaseResult {
  name: string;
  pass: boolean;
  detail: string;
}

function normalizeBase(input: string): string {
  let base = input.trim().replace(/\/+$/, '');
  if (base && base.indexOf('://') < 0) base = `http://${base}`;
  return base;
}

function statusOf(result: object): string {
  const status = 'status' in result ? result.status : undefined;
  return typeof status === 'number' ? String(status) : '-';
}

Page({
  data: {
    baseUrl: 'http://192.168.2.135:8788',
    running: false,
    lines: [],
  } as ProbeData,
  owner: undefined as RequestOwner | undefined,

  onUnload(): void {
    this.owner?.cancel();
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
    const base = normalizeBase(this.data.baseUrl);
    if (!base) {
      this.push('FAIL', 'base URL is empty');
      return;
    }
    this.setData({ running: true, lines: [] });
    const results: CaseResult[] = [];
    const owner = createRequestOwner();
    this.owner = owner;
    const { signal } = owner;
    try {
      const transport = createTransport({ baseUrl: base });

      const login = await transport.request('/api/v1/auth/wechat', 'post', {
        body: { code: 'fe001-t010-synthetic' },
        signal,
      });
      if (!owner.active) return;
      const identity = login.kind === 'data' && login.status === 200 && login.data.sessionToken.trim().length > 0
        ? login.data
        : undefined;
      results.push(
        this.record(
          'login with synthetic account',
          identity !== undefined,
          `kind=${login.kind} status=${statusOf(login)} credential=${identity ? 'issued' : 'unavailable'}`,
        ),
      );

      if (identity) {
        const me = await transport.request('/api/v1/me', 'get', { bearerToken: identity.sessionToken, signal });
        if (!owner.active) return;
        if (me.kind === 'data' && me.status === 200) {
          const accountMatches = me.data.account.id === identity.accountId;
          const personMatches = me.data.person.id === identity.person.id;
          const ok = accountMatches && personMatches && me.data.account.status === 'ACTIVE';
          results.push(
            this.record(
              'GET /api/v1/me with credential',
              ok,
              `kind=data status=200 account=…${me.data.account.id.slice(-8)} accountStatus=${me.data.account.status} accountMatches=${accountMatches} personMatches=${personMatches}`,
            ),
          );
        } else {
          results.push(
            this.record('GET /api/v1/me with credential', false, `kind=${me.kind} status=${statusOf(me)}`),
          );
        }
      } else {
        results.push(this.record('GET /api/v1/me with credential', false, 'no contract-validated credential issued'));
      }

      const anonymous = await transport.request('/api/v1/me', 'get', { signal });
      if (!owner.active) return;
      const anonymousOk =
        anonymous.kind === 'http' &&
        anonymous.status === 401 &&
        anonymous.error.code === 'UNAUTHENTICATED';
      results.push(
        this.record(
          'GET /api/v1/me without credential',
          anonymousOk,
          `kind=${anonymous.kind} status=${statusOf(anonymous)}${
            anonymous.kind === 'http' ? ` unauthenticated=${anonymous.error.code === 'UNAUTHENTICATED'}` : ''
          }`,
        ),
      );

      const info = wx.getAppBaseInfo();
      const summary = {
        sdk: info.SDKVersion,
        platform: wx.getDeviceInfo().platform,
        model: wx.getDeviceInfo().model,
        baseUrl: base,
        passed: results.filter((r) => r.pass).length,
        total: results.length,
        results,
      };
      this.push('summary', JSON.stringify(summary));
    } catch {
      if (owner.active) this.push('FAIL', 'identity probe could not complete');
    } finally {
      if (owner.active) this.setData({ running: false });
      this.owner = undefined;
      owner.cancel();
    }
  },
});
