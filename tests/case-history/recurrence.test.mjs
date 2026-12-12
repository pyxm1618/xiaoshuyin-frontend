import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, date, family, overview, person, testReadContext } from '../family-entry/fixtures.mjs';

const app = '../../apps/miniprogram/';
const closed = { ...overview, id: 'f0000000-0000-4000-8000-000000000009', version: 6,
  status: 'CLOSED', phase: 'CLOSED', primary: false };
const newCase = { ...overview, id: 'f0000000-0000-4000-8000-000000000010', version: 1,
  primary: true, status: 'OPEN', phase: 'INTAKE' };
const oldPrimary = { ...overview, version: 4, primary: true };
const listPath = '/api/v1/cases';
const command = listPath + '/' + closed.id + '/recurrences';
const switchPath = listPath + '/' + newCase.id + '/switch-primary';
const casePath = id => listPath + '/' + id;
const template = readFileSync(new URL(app + 'pages/case-history/index.wxml', import.meta.url), 'utf8');

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function mount({ candidate = false, mode = 'normal', switching = false, readOnly = false } = {}) {
  let definition;
  let created = false;
  let switched = false;
  let source = closed;
  let posts = 0;
  let canReadNew = true;
  let manager = true;
  const requests = [];
  const context = { ...testReadContext, ...(readOnly ? { readOnly: true } : {}) };
  const currentNew = () => ({ ...newCase, primary: switched || !candidate, version: switched ? 2 : 1 });
  const currentPrevious = () => ({ ...oldPrimary, primary: !switched, version: switched ? 5 : 4 });
  function response(path) {
    if (path === '/api/v1/me') return [200, { account: { id: account, status: 'ACTIVE', createdAt: date },
      person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } }];
    if (path === '/api/v1/families/current') return [200, { id: family, createdAt: date, isManager: manager }];
    if (path === listPath) return [200, { items: [source, ...(candidate ? [currentPrevious()] : []), ...(created ? [currentNew()] : [])] }];
    if (path === casePath(source.id)) return [200, source];
    if (path === casePath(source.id) + '/closure') return [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
    if (path === casePath(oldPrimary.id)) return [200, currentPrevious()];
    if (path === casePath(newCase.id)) return canReadNew ? [200, currentNew()] : [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
    if (path === command) {
      posts++;
      if (mode === 'denied') return [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
      created = true;
      if (mode === 'lost' && posts === 1) return [0];
      return [201, { sourceCaseId: mode === 'wrong-receipt' ? oldPrimary.id : source.id,
        caseId: newCase.id, caseVersionAtCreation: 1, primaryAtCreation: true }];
    }
    if (path === switchPath && switching) {
      switched = true;
      return [200, { primary: currentNew(), previousPrimary: currentPrevious(), switchedAt: date }];
    }
    throw new Error('Unexpected path ' + path);
  }
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      requests.push({ path, method: options.method, header: options.header, body: options.data && JSON.parse(options.data) });
      const [statusCode, body] = response(path);
      queueMicrotask(() => {
        if (statusCode) options.success({ statusCode, data: JSON.stringify(body), header: { 'content-type': 'application/json' } });
        else options.fail({ errMsg: 'synthetic:fail response lost' });
      });
      return { abort() {} };
    },
  } });
  vi.stubGlobal('Component', value => { definition = value; });
  vi.stubGlobal('wx', { getRandomValues: opts => opts.success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/case-history/index');
  const panel = {
    ...definition.methods, data: structuredClone(definition.data),
    setData(update) { Object.assign(this.data, update); },
    triggerEvent: vi.fn(),
  };
  panel.configure(transport, context);
  function tap(label, event) {
    const element = template.match(new RegExp('<button ([^>]+)>' + label + '</button>'));
    if (!element) throw new Error('Missing control ' + label);
    const name = element[1].match(/bindtap="([^"]+)"/)?.[1];
    return panel[name](event);
  }
  async function chooseClosed() {
    await tap('过往问题');
    expect(panel.data.view.closed).toMatchObject([{ id: closed.id }]);
    const row = template.match(/<template name="caseRow">\s*<button[^>]*bindtap="([^"]+)"/)?.[1];
    await panel[row]({ currentTarget: { dataset: { id: closed.id } } });
  }
  return { panel, tap, requests, chooseClosed, post: () => requests.filter(r => r.method === 'POST'),
    hide: () => definition.pageLifetimes.hide.call(panel), reenter: () => panel.configure(transport, context),
    changeSource: () => { source = { ...closed, version: 7 }; },
    loseAuthority: () => { manager = false; },
    hideNew: () => { canReadNew = false; }, releaseNew: () => { canReadNew = true; },
  };
}

it('follows the registered app Mine/history controls, confirms the original Case and reads the live new primary', async () => {
  const appConfig = JSON.parse(readFileSync(new URL(app + 'app.json', import.meta.url), 'utf8'));
  const familyConfig = JSON.parse(readFileSync(new URL(app + 'pages/family-entry/index.json', import.meta.url), 'utf8'));
  const familyPage = readFileSync(new URL(app + 'pages/family-entry/index.wxml', import.meta.url), 'utf8');
  expect(appConfig.pages).toContain('pages/family-entry/index');
  expect(familyConfig.usingComponents['case-history']).toBe('/pages/case-history/index');
  expect(familyPage).toContain('<case-history id="case-history" bind:returncurrent="returnCurrentProblem">');
  const flow = await mount();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  expect(flow.panel.data.view.kind).toBe('confirm-round');
  flow.tap('取消并返回原记录');
  await vi.waitFor(() => expect(flow.panel.data.view.record?.id).toBe(closed.id));
  expect(flow.post()).toHaveLength(0);
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view).toMatchObject({ kind: 'round-ready', primary: true, current: { id: newCase.id } });
  expect(flow.post()).toEqual([{ path: command, method: 'POST', header: expect.objectContaining({
    Authorization: 'Bearer ' + testReadContext.bearerToken, 'If-Match': '"case-v6"', 'Idempotency-Key': '0'.repeat(32),
  }), body: { intent: 'CREATE_RECURRENCE' } }]);
  expect(flow.requests.findIndex(request => request.path === casePath(newCase.id))).toBeGreaterThan(flow.requests.findIndex(request => request.path === command));
  flow.tap('查看当前进展');
  expect(flow.panel.triggerEvent).toHaveBeenCalledWith('returncurrent');
  flow.tap('返回原记录');
  await vi.waitFor(() => expect(flow.panel.data.view).toMatchObject({ kind: 'detail', record: { id: closed.id } }));
  expect(flow.post()).toHaveLength(1);
});

it('uses current candidate state even when the 201 says primary at creation, and the ordinary manager has to confirm the independent switch', async () => {
  const flow = await mount({ candidate: true, switching: true });
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view).toMatchObject({ kind: 'round-ready', primary: false, current: { id: newCase.id } });
  flow.tap('查看新一轮记录');
  await vi.waitFor(() => expect(flow.panel.data.view).toMatchObject({ kind: 'detail', canSwitch: true, record: { id: newCase.id } }));
  expect(flow.post().map(item => item.path)).toEqual([command]);
  await flow.tap('设为主要问题');
  flow.panel.editSwitchReason({ detail: { value: '合成：优先这轮新问题' } });
  await flow.tap('确认切换');
  expect(flow.panel.data.view).toMatchObject({ kind: 'switch-confirmed', record: { id: newCase.id } });
  expect(flow.post().map(item => item.path)).toEqual([command, switchPath]);
});

it.each(['changed', 'lost access'])('stops before a POST if the reviewed source or manager authority changes (%s)', async reason => {
  const flow = await mount();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  if (reason === 'changed') flow.changeSource();
  else flow.loseAuthority();
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view.kind).toBe('round-stopped');
  expect(flow.post()).toHaveLength(0);
});

it('uses the same command and key after a lost receipt across same foreground history re-entry', async () => {
  const flow = await mount({ mode: 'lost' });
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view.kind).toBe('round-unknown');
  flow.hide();
  flow.reenter();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  expect(flow.post()).toHaveLength(1);
  await flow.tap('核实同一次申请');
  expect(flow.post()).toHaveLength(2);
  expect(flow.post()[1]).toEqual(flow.post()[0]);
  expect(flow.panel.data.view.kind).toBe('round-ready');
});

it('retries read-only if a valid receipt exists but the new Case read fails', async () => {
  const flow = await mount();
  flow.hideNew();
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  expect(flow.panel.data.view.kind).toBe('round-unknown');
  flow.releaseNew();
  await flow.tap('核实同一次申请');
  expect(flow.panel.data.view.kind).toBe('round-ready');
  expect(flow.post()).toHaveLength(1);
});

it('does not allow a read-only context or adopt a 201 for a different source', async () => {
  const readOnly = await mount({ readOnly: true });
  await readOnly.chooseClosed();
  expect(readOnly.panel.data.recurrenceEnabled).toBe(false);
  await readOnly.tap('开新一轮');
  expect(readOnly.post()).toHaveLength(0);
  vi.resetModules();
  const mismatch = await mount({ mode: 'wrong-receipt' });
  await mismatch.chooseClosed();
  await mismatch.tap('开新一轮');
  await mismatch.tap('确认开新一轮');
  expect(mismatch.panel.data.view.kind).toBe('round-unknown');
  expect(mismatch.requests.some(item => item.path === casePath(newCase.id))).toBe(false);
});

it('stops an already reviewed recurrence switch when current manager authority is lost', async () => {
  const flow = await mount({ candidate: true, switching: true });
  await flow.chooseClosed();
  await flow.tap('开新一轮');
  await flow.tap('确认开新一轮');
  flow.tap('查看新一轮记录');
  await vi.waitFor(() => expect(flow.panel.data.view).toMatchObject({ kind: 'detail', canSwitch: true }));
  await flow.tap('设为主要问题');
  expect(flow.panel.data.view.kind).toBe('confirm-switch');
  flow.panel.editSwitchReason({ detail: { value: '合成：优先这轮新问题' } });
  flow.loseAuthority();
  await flow.tap('确认切换');
  expect(flow.panel.data.view.kind).toBe('switch-stopped');
  expect(flow.post().map(item => item.path)).toEqual([command]);
});
