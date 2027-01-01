import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { account, date, family, person, token } from '../family-entry/fixtures.mjs';

const admission = { accountId: account, familyId: family, personId: person, bearerToken: token };
const child = '00000000-0000-4000-8000-000000000021';
const requestId = '00000000-0000-4000-8000-000000000022';
const otherRequestId = '00000000-0000-4000-8000-000000000024';
const otherConsentId = '00000000-0000-4000-8000-000000000025';
const consentId = '00000000-0000-4000-8000-000000000023';
const digest = str => createHash('sha256').update(str).digest('hex');
const notice = {
  purpose: 'UNDER_14_GUARDIAN_CONSENT', version: 'v1', title: '合成告知', effectiveAt: date,
  body: '合成正文', acceptanceText: '合成接受声明', revocationText: '合成撤回声明',
  hash: digest('合成正文'), acceptanceHash: digest('合成接受声明'), revocationHash: digest('合成撤回声明'),
};
const grant = {
  id: consentId, purpose: notice.purpose, decision: 'GRANTED', version: 1, guardianPersonId: person,
  onboardingRequestId: requestId, boundPersonId: null, boundAt: null, supersedesId: null,
  noticeVersion: notice.version, noticeHash: notice.hash, policyVersion: 'v1', decidedAt: date,
};

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

async function scenario({ manager = true, profile = 'ADULT', lost = false, catalog = notice, readback = true, consentReceipt = grant, lostGrant = false, memberForbidden = false, nameReplies = [] } = {}) {
  let definition;
  let keyCount = 0;
  vi.stubGlobal('Component', value => { definition = value; });
  vi.stubGlobal('wx', {
    getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keyCount).buffer }),
  });
  await import('../../apps/miniprogram/pages/child-profile/index');
  const writes = [];
  const requestKeys = new Set();
  let noticeReads = 0;
  let previousName;
  let nameWrites = 0;
  function response(path, options) {
    if (path === '/api/v1/me') return [200, {
      account: { id: account, status: 'ACTIVE', createdAt: date },
      person: { id: person, createdAt: date, profile: {
        ageBand: profile, minorMode: profile !== 'ADULT', verifiedSource: 'SELF_STATEMENT',
      } },
    }];
    if (path === '/api/v1/families/current') return [200, { id: family, isManager: manager, createdAt: date }];
    if (path === '/api/v1/compliance/notices') {
      noticeReads++;
      return [200, { notices: [catalog] }];
    }
    if (path === '/api/v1/consents') return readback ? [200, {
      items: [{ ...grant, boundPersonId: child, boundAt: date }],
      consentAdministrationRecovery: {
        scope: 'GUARDIAN_CONSENT_ADMINISTRATION', completeness: 'NOT_A_FAMILY_ROSTER',
        subjects: [{ consentId, personId: child, consentVersion: 1, status: 'CURRENT_VALID' }],
      },
    }] : [0];

    const body = JSON.parse(options.data);
    writes.push([path, body, options.header['Idempotency-Key']]);
    if (options.method === 'PATCH') {
      const action = nameReplies.shift();
      if (action === 'lost') return [0];
      if (action === 'denied') return [403, { code: 'FORBIDDEN', message: 'synthetic' }];
      const id = '00000000-0000-4000-8000-00000000003' + ++nameWrites;
      const current = {
        ...body.values[0], id, status: 'RECORDED', recordedAt: date, observedAt: null,
        providedByPersonId: action === 'other-provider' ? requestId : person,
        supersedesId: previousName?.id ?? null,
      };
      const values = previousName ? [{ ...previousName, status: 'SUPERSEDED' }, current] : [current];
      previousName = current;
      return [200, {
        personId: action === 'other-target' ? requestId : child,
        familyId: family, accountBound: false, values,
        profile: { ageBand: 'MINOR_14_17', minorMode: true, verifiedSource: 'GUARDIAN_OBSERVATION' },
      }];
    }
    if (path.endsWith('/requests')) {
      requestKeys.add(options.header['Idempotency-Key']);
      return [201, {
        requestId: requestKeys.size === 1 ? requestId : otherRequestId,
        status: 'PENDING', declaredAgeBand: 'UNDER_14', noticeVersion: 'v1', noticeHash: notice.hash,
        expiresAt: '2099-01-01T00:00:00.000Z',
      }];
    }
    if (path.endsWith('/guardian-consents')) {
      if (lostGrant) { lostGrant = false; return [0]; }
      return [201, body.onboardingRequestId === otherRequestId
        ? { ...consentReceipt, id: otherConsentId, onboardingRequestId: otherRequestId }
        : consentReceipt];
    }
    if (lost) { lost = false; return [0]; }
    expect(path).toBe('/api/v1/families/' + family + '/members');
    if (memberForbidden) return [403, { code: 'FORBIDDEN', message: 'synthetic member rejection' }];
    return [201, {
      personId: child, familyId: family, accountBound: false, values: [],
      profile: { ageBand: body.ageBand, minorMode: true, verifiedSource: 'GUARDIAN_OBSERVATION',
        guardianPersonId: body.guardianConsentId ? person : null,
        guardianConsentVersion: body.guardianConsentId ? 1 : null },
    }];
  }
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const [statusCode, body] = response(new URL(options.url).pathname, options);
      queueMicrotask(() => {
        if (statusCode) {
          options.success({ statusCode, data: JSON.stringify(body), header: { 'content-type': 'application/json' } });
        } else {
          options.fail({ errMsg: 'request:fail synthetic unavailable' });
        }
      });
      return { abort() {} };
    },
  } });
  function mount(context = admission) {
    const component = {
      ...definition.methods, data: { ...definition.data },
      setData(update) { Object.assign(this.data, update); },
      triggerEvent: vi.fn(),
    };
    component.configure(transport, context);
    return component;
  }
  return { mount, writes, loseManager: () => { manager = false; }, get noticeReads() { return noticeReads; } };
}

const button = band => ({ currentTarget: { dataset: { band } } });
const choice = value => ({ detail: { value } });

it('blocks unapproved, non-manager and minor actors before any write', async () => {
  const unapproved = await scenario();
  expect(unapproved.mount({ ...admission, readOnly: true }).data.stage).toBe('hidden');
  expect(unapproved.writes).toEqual([]);
  vi.resetModules();
  const nonManager = await scenario({ manager: false });
  const managerPanel = nonManager.mount();
  await managerPanel.openProfile();
  expect(managerPanel.data.stage).toBe('unavailable');
  expect(nonManager.writes).toEqual([]);
  vi.resetModules();
  const minor = await scenario({ profile: 'MINOR_14_17' });
  const minorPanel = minor.mount();
  await minorPanel.openProfile();
  expect(minorPanel.data.stage).toBe('unavailable');
  expect(minor.writes).toEqual([]);
});

it('preserves the same teen profile command through loss and re-entry', async () => {
  const { mount, writes } = await scenario({ lost: true });
  const first = mount();
  await first.openProfile();
  await first.chooseAge(button('ADULT'));
  await first.createProfile();
  expect(writes).toEqual([]);
  await first.chooseAge(button('MINOR_14_17'));
  first.confirmObservation(choice(['observed']));
  await Promise.all([first.createProfile(), first.createProfile()]);
  expect(first.data.stage).toBe('pending');
  first.clear();
  const reentered = mount();
  await reentered.openProfile();
  expect(reentered.data.stage).toBe('pending');
  await reentered.createProfile();
  expect(reentered.data.stage).toBe('created');
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[1][1]).toEqual({ ageBand: 'MINOR_14_17', ageBandSource: 'GUARDIAN_OBSERVATION' });
});

it('lets an ordinary manager grant first consent and then create through separate native controls', async () => {
  const { mount, writes } = await scenario();
  const panel = mount();
  const markup = readFileSync(new URL('../../apps/miniprogram/pages/child-profile/index.wxml', import.meta.url), 'utf8');
  const open = markup.match(/bindtap="(\w+)">建立孩子档案</)?.[1];
  const age = markup.match(/data-band="UNDER_14" bindtap="(\w+)">不满 14 周岁</)?.[1];
  const observe = markup.match(/bindchange="(\w+)">\s*<label><checkbox value="observed"/)?.[1];
  const accept = markup.match(/bindchange="(\w+)">\s*<label><checkbox value="accepted"/)?.[1];
  const grant = markup.match(/bindtap="(\w+)">确认本人同意</)?.[1];
  const create = markup.match(/<button bindtap="(\w+)">确认建立档案</)?.[1];
  expect([open, age, observe, accept, grant, create].every(name => typeof panel[name] === 'function')).toBe(true);
  await panel[open]();
  expect(panel.data.stage).toBe('choose');
  await panel[age](button('UNDER_14'));
  expect(panel.data.notice).toMatchObject({ body: notice.body, acceptanceText: notice.acceptanceText });
  await panel[grant]();
  await panel[create]();
  expect(writes).toEqual([]);
  panel[observe](choice(['observed']));
  panel[accept](choice(['accepted']));
  await panel[grant]();
  expect(panel.data.stage).toBe('consented');
  expect(writes.map(([path]) => path)).toEqual([
    '/api/v1/compliance/guardian-consents/requests', '/api/v1/compliance/guardian-consents',
  ]);
  expect(writes.map(write => write[1])).toEqual([
    { declaredAgeBand: 'UNDER_14', noticeVersion: 'v1', channel: 'MINIPROGRAM' },
    { onboardingRequestId: requestId, noticeVersion: 'v1', accepted: true },
  ]);
  await panel[create]();
  expect(writes[2][1]).toEqual({ ageBand: 'UNDER_14', ageBandSource: 'GUARDIAN_OBSERVATION', guardianConsentId: consentId });
  expect(panel.data).toMatchObject({ stage: 'created', consentReadback: true });
  expect(panel.triggerEvent).not.toHaveBeenCalled();
});

it('blocks an unverifiable notice', async () => {
  const { mount, writes } = await scenario({ catalog: { ...notice, body: '不匹配的告知' } });
  const panel = mount();
  await panel.openProfile();
  await panel.chooseAge(button('UNDER_14'));
  expect(panel.data.notice).toBeNull();
  panel.confirmObservation(choice(['observed']));
  panel.confirmAcceptance(choice(['accepted']));
  await panel.grantConsent();
  await panel.createProfile();
  expect(writes).toEqual([]);
});

it('replays only the original consent grant after loss and keeps its readback separate from creation', async () => {
  const { mount, writes } = await scenario({ lostGrant: true, readback: false });
  const first = mount();
  await first.openProfile();
  await first.chooseAge(button('UNDER_14'));
  first.confirmObservation(choice(['observed']));
  first.confirmAcceptance(choice(['accepted']));
  await first.grantConsent();
  expect(first.data.stage).toBe('notice');
  first.clear();
  const second = mount();
  await second.openProfile();
  await second.grantConsent();
  expect(writes).toHaveLength(2);
  await second.resumeConsent();
  second.confirmObservation(choice(['observed']));
  second.confirmAcceptance(choice(['accepted']));
  await second.grantConsent();
  expect(writes[2]).toEqual(writes[1]);
  await second.createProfile();
  expect(second.data).toMatchObject({ stage: 'created', consentReadback: false });
});

it('keeps a consent already bound to a different child out of the create request', async () => {
  const { mount, writes } = await scenario({ consentReceipt: { ...grant, boundPersonId: child, boundAt: date } });
  const panel = mount();
  await panel.openProfile();
  await panel.chooseAge(button('UNDER_14'));
  panel.confirmObservation(choice(['observed']));
  panel.confirmAcceptance(choice(['accepted']));
  await panel.grantConsent();
  await panel.createProfile();
  expect(panel.data.stage).toBe('notice');
  expect(writes).toHaveLength(2);
});

it('emits a fresh teen receipt only to its parent and clears it on leaving', async () => {
  const { mount } = await scenario();
  const panel = mount();
  await panel.openProfile();
  await panel.chooseAge(button('MINOR_14_17'));
  panel.confirmObservation(choice(['observed']));
  await panel.createProfile();
  expect(panel.triggerEvent.mock.calls).toEqual([
    ['childprofilecreated', { familyId: family, personId: child, ageBand: 'MINOR_14_17' }],
  ]);
  expect(JSON.stringify(panel.data)).not.toContain(child);
  panel.closeProfile();
  expect(panel.triggerEvent.mock.calls.at(-1)).toEqual(['childprofilecleared']);
  const reentered = mount();
  await reentered.openProfile();
  expect(reentered.data.stage).toBe('created');
  expect(reentered.triggerEvent).not.toHaveBeenCalled();
});

async function grantWithoutCreating(panel) {
  await panel.openProfile();
  await panel.chooseAge(button('UNDER_14'));
  panel.confirmObservation(choice(['observed']));
  panel.confirmAcceptance(choice(['accepted']));
  await panel.grantConsent();
  expect(panel.data.stage).toBe('consented');
}

it('reuses the consent and original member command after an uncertain creation result', async () => {
  const { mount, writes } = await scenario({ lost: true });
  const panel = mount();
  await grantWithoutCreating(panel);
  await panel.createProfile();
  expect(panel.data.stage).toBe('pending');
  panel.closeProfile();
  await panel.openProfile();
  expect(writes).toHaveLength(3);
  await panel.createProfile();
  expect(panel.data).toMatchObject({ stage: 'created', consentReadback: true });
  expect(writes).toHaveLength(4);
  expect(writes[3]).toEqual(writes[2]);
  expect(writes[3][1].guardianConsentId).toBe(consentId);
});

it('does not build a profile when management authority is lost or the parent leaves after consent', async () => {
  const { mount, writes, loseManager } = await scenario();
  const panel = mount();
  await grantWithoutCreating(panel);
  panel.closeProfile();
  await panel.createProfile();
  expect(panel.data.stage).toBe('closed');
  await panel.openProfile();
  await panel.resumeConsent();
  expect(panel.data.stage).toBe('consented');
  loseManager();
  await panel.createProfile();
  expect(panel.data.stage).toBe('unavailable');
  expect(writes).toHaveLength(2);
});

it('requires explicit confirmation to resume the prior child before using an unbound grant', async () => {
  const { mount, writes } = await scenario();
  const first = mount();
  await grantWithoutCreating(first);
  first.clear();

  const reentered = mount();
  await reentered.openProfile();
  expect(reentered.data.stage).toBe('resume-consent');
  await reentered.createProfile();
  expect(writes).toHaveLength(2);
  await reentered.resumeConsent();
  await reentered.createProfile();
  expect(reentered.data.stage).toBe('created');
  expect(writes[2][1].guardianConsentId).toBe(consentId);
});

it('rereads the official notice and requires a new grant for another child', async () => {
  const fixture = await scenario();
  const first = fixture.mount();
  await grantWithoutCreating(first);
  first.closeProfile();

  await first.openProfile();
  const priorNoticeReads = fixture.noticeReads;
  await first.startSeparateConsent();
  expect(fixture.noticeReads).toBe(priorNoticeReads + 1);
  expect(first.data).toMatchObject({ stage: 'notice', observed: false, accepted: false });
  await first.grantConsent();
  await first.createProfile();
  expect(fixture.writes).toHaveLength(2);

  first.confirmObservation(choice(['observed']));
  first.confirmAcceptance(choice(['accepted']));
  await first.grantConsent();
  await first.createProfile();
  const { writes } = fixture;
  expect(writes[2][2]).not.toBe(writes[0][2]);
  expect(writes[3][2]).not.toBe(writes[1][2]);
  expect(writes[3][1].onboardingRequestId).toBe(otherRequestId);
  expect(writes[4][1].guardianConsentId).toBe(otherConsentId);
});

it('clears consent material and prevents write retries after an explicit member 403 even on re-entry', async () => {
  const { mount, writes } = await scenario({ memberForbidden: true });
  const panel = mount();
  await grantWithoutCreating(panel);
  await panel.createProfile();
  expect(panel.data).toMatchObject({ stage: 'forbidden', ageBand: null, notice: null, accepted: false, observed: false });
  await panel.createProfile();
  panel.clear();

  const reentered = mount();
  await reentered.openProfile();
  expect(reentered.data.stage).toBe('forbidden');
  await reentered.chooseAge(button('MINOR_14_17'));
  await reentered.createProfile();
  expect(writes).toHaveLength(3);
});

async function newTeen(panel) {
  await panel.openProfile();
  await panel.chooseAge(button('MINOR_14_17'));
  panel.confirmObservation(choice(['observed']));
  await panel.createProfile();
}

it('opens the actual newly-created child WXML control and records or updates only the guardian-observed name', async () => {
  const { mount, writes } = await scenario();
  const panel = mount();
  const template = readFileSync(new URL('../../apps/miniprogram/pages/child-profile/index.wxml', import.meta.url), 'utf8');
  const open = template.match(/<button[^>]+bindtap="([^"]+)">{{observedName \? '更新称呼' : '填写称呼'}}<\/button>/)?.[1];
  const input = template.match(/<input[^>]+bindinput="([^"]+)"/)?.[1];
  const save = template.match(/<button bindtap="([^"]+)"[^>]*>保存这个称呼<\/button>/)?.[1];
  expect(template).toContain('<block wx:if="{{canEditChildName}}">');
  expect(panel.data.canEditChildName).toBe(false);
  await newTeen(panel);
  expect(panel.data.canEditChildName).toBe(true);
  expect(panel.data.observedName).toBe('');
  expect(writes[0][1]).not.toHaveProperty('values');
  for (const name of [' 合成称呼甲 ', '合成称呼乙']) {
    panel[open]();
    panel[input](choice(name));
    expect(panel.data.nameStage).toBe('editing');
    await panel[save]();
    expect(panel.data.nameStage).toBe('recorded');
    expect(panel.data.observedName).toBe(name.trim());
    expect(writes.at(-1)).toEqual(['/api/v1/families/' + family + '/members/' + child, {
      values: [{ attribute: 'DISPLAY_NAME', value: name.trim(), source: 'GUARDIAN_OBSERVATION' }],
    }, expect.stringMatching(/^[a-f0-9]{32}$/)]);
  }
  expect(writes).toHaveLength(3);
  expect(panel.triggerEvent).toHaveBeenCalledExactlyOnceWith('childprofilecreated', { familyId: family, personId: child, ageBand: 'MINOR_14_17' });
});

it.each(['lost', 'other-provider', 'other-target'])('does not report an uncertain or mismatched name receipt and retries the exact operation (%s)', async problem => {
  const { mount, writes } = await scenario({ nameReplies: [problem, 'match'] });
  const panel = mount();
  await newTeen(panel);
  panel.openChildName();
  panel.editChildName(choice('合成称呼'));
  await panel.saveChildName();
  expect(panel.data.nameStage).toBe('unknown');
  expect(panel.data.observedName).toBe('');
  await panel.saveChildName();
  expect(writes[2]).toEqual(writes[1]);
  expect(panel.data.nameStage).toBe('recorded');
});

it('clears the same-screen target on leaving and revalidates manager authority before name submission', async () => {
  const { mount, writes, loseManager } = await scenario();
  const panel = mount();
  await newTeen(panel);
  panel.openChildName();
  panel.editChildName(choice('未发送的合成称呼'));
  panel.closeProfile();
  await panel.openProfile();
  expect(panel.data.stage).toBe('created');
  expect(panel.data.canEditChildName).toBe(false);
  panel.openChildName();
  await panel.saveChildName();
  expect(writes).toHaveLength(1);

  await panel.startAnother();
  await vi.waitFor(() => expect(panel.data.stage).toBe('choose'));
  await panel.chooseAge(button('MINOR_14_17'));
  panel.confirmObservation(choice(['observed']));
  await panel.createProfile();
  panel.openChildName();
  panel.editChildName(choice('另一个未发送称呼'));
  loseManager();
  await panel.saveChildName();
  expect(panel.data.nameStage).toBe('unavailable');
  expect(panel.data.canEditChildName).toBe(false);
  expect(writes).toHaveLength(2);
});

const ownNamesPath = '/api/v1/families/' + family + '/own-observed-member-names';
const nameTarget = '/api/v1/families/' + family + '/members/' + child;
const nameRow = (personId = child, valueId = requestId, displayName = '合成·纸鸢', recordedAt = '2026-12-27T01:02:03.456789Z') =>
  ({ personId, valueId, displayName, recordedAt, source: 'GUARDIAN_OBSERVATION' });
const ownPage = (items = [nameRow()], nextAfter = null) => ({ state: 'AVAILABLE', items, nextAfter });
const unavailableOwn = { state: 'UNAVAILABLE' };
const ownHeaders = { 'cache-control': 'private, no-store', 'content-type': 'application/json' };
const expectedTag = '"ppv-' + requestId + '"';
const clickIndex = (index,panel) => ({ currentTarget: { dataset: { index, generation: panel.data.ownNamesGeneration } } });
async function ownScenario(respond) {
  let definition, keyCount = 0;
  const calls = [], expiry = vi.fn();
  vi.stubGlobal('Component', v => { definition = v; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keyCount).buffer }) });
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: { request(options) {
    const u = new URL(options.url);
    const request = { method: options.method, path: u.pathname, query: u.search, header: options.header, data: options.data };
    calls.push(request);
    Promise.resolve(respond(request, calls)).then(reply => {
      if (reply === null) options.fail({ errMsg: 'request:fail simulated loss' });
      else {
        const [statusCode, body, header = ownHeaders] = reply;
        options.success({ statusCode, data: body === undefined ? '' : JSON.stringify(body), header });
      }
    });
    return { abort() {} };
  } } });
  await import('../../apps/miniprogram/pages/child-profile/index');
  const panel = { ...definition.methods, data: structuredClone(definition.data), setData(update) { Object.assign(this.data, update); }, triggerEvent: vi.fn() };
  panel.configure(transport, admission);
  panel.bindSessionExpiry(expiry);
  return { panel, calls, expiry, transport };
}

it('opens independent recovery; same exact CAS after lost 204; presents only verified refreshed name/time and never IDs', async () => {
  const newer = nameRow(child, otherRequestId, '合成·新称呼', '2026-12-27T02:02:03.456789Z');
  let reads = 0, writes = 0;
  const { panel, calls } = await ownScenario(c => c.method === 'GET'
    ? [200, ownPage([++reads === 1 ? nameRow() : newer])]
    : ++writes === 1 ? null : [204, undefined]);
  const template = readFileSync(new URL('../../apps/miniprogram/pages/child-profile/index.wxml', import.meta.url), 'utf8');
  expect(template).toContain('bindtap="openOwnObservedNames"');
  expect(template).toContain('bindtap="openProfile"');
  await panel.openOwnObservedNames();
  expect(panel.data.ownNamesStage).toBe('ready');
  expect(panel.data.ownNames).toEqual([{ displayName: nameRow().displayName, recordedAt: nameRow().recordedAt, canEdit: true, displayIndex: 0 }]);
  expect(JSON.stringify(panel.data)).not.toContain(child);
  expect(JSON.stringify(panel.data)).not.toContain(requestId);
  expect(calls).toHaveLength(1);
  expect(template).toContain('bindtap="chooseOwnObservedName"');
  panel.chooseOwnObservedName(clickIndex(0,panel));
  panel.editOwnObservedName(choice(' 合成·新称呼 '));
  await panel.saveOwnObservedName();
  expect(panel.data.ownNameEditStage).toBe('unknown');
  expect(panel.data.ownNames).toEqual([]);
  await panel.saveOwnObservedName(); // cannot turn an unknown into another submission
  expect(calls).toHaveLength(2);
  expect(template).toContain('bindtap="retryOwnObservedName"');
  await panel.retryOwnObservedName();
  expect(panel.data.ownNamesStage).toBe('ready');
  expect(panel.data.ownNames).toEqual([{displayName: newer.displayName, recordedAt: newer.recordedAt, canEdit: true, displayIndex: 0}]);
  const patches = calls.filter(c => c.method === 'PATCH');
  expect(patches).toHaveLength(2);
  expect(patches[1]).toEqual(patches[0]);
  expect(patches[0].path).toBe(nameTarget);
  expect(patches[0].header['If-Match']).toBe(expectedTag);
  expect(patches[0].header['Idempotency-Key']).toMatch(/^[a-f0-9]{32}$/);
  expect(JSON.parse(patches[0].data)).toEqual({values:[{attribute:'DISPLAY_NAME',value:'合成·新称呼',source:'GUARDIAN_OBSERVATION'}]});
  expect(JSON.stringify(panel.data)).not.toContain(otherRequestId);
  expect(panel.triggerEvent.mock.calls.some(c=>c[0]==='childprofilecreated')).toBe(false);
});

it('requires true explicit continuation and refuses to distinguish same visible name/time across pages', async () => {
  const a = nameRow('00000000-0000-4000-8000-000000000001',requestId);
  const middle = Array.from({length:19},(_,i)=>nameRow('10000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),
    '20000001-0000-4000-8000-'+String(i+1).padStart(12,'0'),'合成-'+i));
  const b = nameRow('30000000-0000-4000-8000-000000000001',otherConsentId);
  const last = middle.at(-1).personId;
  const {panel,calls} = await ownScenario(c => [200, c.query ? ownPage([b]) : ownPage([a,...middle],last)]);
  await panel.openOwnObservedNames();
  expect(panel.data.ownNamesStage).toBe('ready');
  expect(panel.data.ownNameCanEdit).toBe(false);
  panel.chooseOwnObservedName(clickIndex(0,panel));
  expect(panel.data.ownNameEditStage).not.toBe('editing');
  expect(calls).toHaveLength(1);
  await panel.loadMoreOwnObservedNames();
  expect(calls[1].query).toBe('?after='+last);
  expect(panel.data.ownNames).toHaveLength(21);
  expect(panel.data.ownNames[0].canEdit).toBe(false);
  expect(panel.data.ownNames[20].canEdit).toBe(false);
  panel.chooseOwnObservedName(clickIndex(20,panel));
  await panel.saveOwnObservedName();
  expect(calls.every(c=>c.method==='GET')).toBe(true);
});

it.each([ [200, unavailableOwn], [403,{code:'FORBIDDEN',message:'synthetic'}], [503,{code:'SERVICE_UNAVAILABLE',message:'synthetic'}],
  [200,ownPage(),{'content-type':'application/json'}], [200,ownPage([nameRow(),nameRow()])] ])(
  'conceals all unverified data and never makes a business write (%s)', async (...reply)=>{
    const {panel,calls,expiry}=await ownScenario(()=>reply);
    await panel.openOwnObservedNames();
    expect(panel.data.ownNames).toEqual([]);
    expect(panel.data.ownNamesStage).toBe('unavailable');
    expect(panel.data.ownNameCanEdit).toBe(false);
    panel.chooseOwnObservedName(clickIndex(0,panel));await panel.saveOwnObservedName();
    expect(calls).toHaveLength(1);expect(expiry).not.toHaveBeenCalled();
  });

it('409 invalidates the old expected record and rereads without a second business write', async()=>{
 const replacement = nameRow(child,otherRequestId,'合成·另一有效值');
 let reads=0;
 const {panel,calls}=await ownScenario(c=>c.method==='GET'?[200,ownPage([++reads===1?nameRow():replacement])]:[409,{code:'CONFLICT',message:'synthetic'}]);
 await panel.openOwnObservedNames();panel.chooseOwnObservedName(clickIndex(0,panel));panel.editOwnObservedName(choice('不应强行覆盖'));
 await panel.saveOwnObservedName();expect(panel.data.ownNames[0].displayName).toBe(replacement.displayName);
 await panel.retryOwnObservedName();expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
 expect(panel.data.ownNameEditStage).toBe('closed');
});

it('current GET 401 clears and calls session expiry only for the exact current binding',async()=>{
 const {panel,calls,expiry}=await ownScenario(()=>[401,{code:'UNAUTHENTICATED',message:'synthetic'}]);
 await panel.openOwnObservedNames();expect(expiry).toHaveBeenCalledOnce();
 expect(panel.data.ownNames).toEqual([]);expect(panel.data.stage).toBe('hidden');
 await panel.openOwnObservedNames();expect(calls).toHaveLength(1);
});

it('late read 401 cannot clear a newly configured session; previous display is not inherited',async()=>{
 let release;const pending=new Promise(ok=>release=ok);
 const {panel,expiry,transport}=await ownScenario(()=>pending);
 const waiting=panel.openOwnObservedNames();
 panel.configure(transport,{...admission,bearerToken:'fresh-synthetic'});
 const fresh=vi.fn();panel.bindSessionExpiry(fresh);
 release([401,{code:'UNAUTHENTICATED',message:'synthetic'}]);await waiting;
 expect(expiry).not.toHaveBeenCalled();expect(fresh).not.toHaveBeenCalled();expect(panel.data.stage).toBe('closed');
 expect(panel.data.ownNames).toEqual([]);
});

it('a current conditional write 401 abandons the old command and clears the actual session', async()=>{
  const {panel,calls,expiry}=await ownScenario(c=>c.method==='GET'?[200,ownPage()]:[401,{code:'UNAUTHENTICATED',message:'synthetic'}]);
  await panel.openOwnObservedNames();panel.chooseOwnObservedName(clickIndex(0,panel));panel.editOwnObservedName(choice('合成测试'));
  await panel.saveOwnObservedName();expect(expiry).toHaveBeenCalledOnce();expect(panel.data.ownNames).toEqual([]);
  expect(panel.data.stage).toBe('hidden');await panel.retryOwnObservedName();expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
});

it('a 204 followed by current readback 401 clears rather than showing a locally invented name',async()=>{
  let read=0;
  const {panel,expiry}=await ownScenario(c=>c.method==='PATCH'?[204,undefined]:++read===1?[200,ownPage()]:[401,{code:'UNAUTHENTICATED',message:'synthetic'}]);
  await panel.openOwnObservedNames();panel.chooseOwnObservedName(clickIndex(0,panel));panel.editOwnObservedName(choice('合成测试'));
  await panel.saveOwnObservedName();expect(expiry).toHaveBeenCalledOnce();expect(panel.data.stage).toBe('hidden');
  expect(panel.data.ownNames).toEqual([]);
});

it('late conditional write 401 cannot expire a replacement binding or carry its pending command over',async()=>{
  let release;const pending=new Promise(ok=>release=ok);
  const {panel,transport,calls,expiry}=await ownScenario(c=>c.method==='GET'?[200,ownPage()]:pending);
  await panel.openOwnObservedNames();panel.chooseOwnObservedName(clickIndex(0,panel));panel.editOwnObservedName(choice('合成测试'));
  const saving=panel.saveOwnObservedName();await vi.waitFor(()=>expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1));
  panel.configure(transport,{...admission,bearerToken:'fresh-synthetic'});const fresh=vi.fn();panel.bindSessionExpiry(fresh);
  release([401,{code:'UNAUTHENTICATED',message:'synthetic'}]);await saving;
  expect(expiry).not.toHaveBeenCalled();expect(fresh).not.toHaveBeenCalled();expect(panel.data.ownNames).toEqual([]);
  await panel.retryOwnObservedName();expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
});

it('an explicit conditional 403 closes the restored editing path without logging out or replaying',async()=>{
 const {panel,calls,expiry}=await ownScenario(c=>c.method==='GET'?[200,ownPage()]:[403,{code:'FORBIDDEN',message:'synthetic'}]);
 await panel.openOwnObservedNames();panel.chooseOwnObservedName(clickIndex(0,panel));panel.editOwnObservedName(choice('合成测试'));
 await panel.saveOwnObservedName();expect(panel.data.ownNamesStage).toBe('unavailable');
 expect(panel.data.ownNames).toEqual([]);expect(expiry).not.toHaveBeenCalled();await panel.retryOwnObservedName();
 expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
});

it('an unverified or changed tail page clears the preceding projection, without making it a roster or enabling a write',async()=>{
 const rows=Array.from({length:20},(_,i)=>nameRow('10000000-0000-4000-8000-'+String(i).padStart(12,'0'),
    '20000001-0000-4000-8000-'+String(i).padStart(12,'0'),'合成-'+i));
 const {panel,calls}=await ownScenario(c=>[200,c.query?unavailableOwn:ownPage(rows,rows.at(-1).personId)]);
 await panel.openOwnObservedNames();expect(panel.data.ownNames).toHaveLength(20);expect(panel.data.ownNameCanEdit).toBe(false);
 await panel.loadMoreOwnObservedNames();expect(panel.data.ownNamesStage).toBe('unavailable');expect(panel.data.ownNames).toEqual([]);
 expect(calls).toHaveLength(2);expect(calls.every(c=>c.method==='GET')).toBe(true);
});

it('a stale visible-row event cannot select a different newly recovered record by its old list index', async()=>{
 let reads=0;const {panel,calls}=await ownScenario(()=>[200,ownPage([++reads===1?nameRow():nameRow(otherRequestId,otherConsentId,'合成·另一个称呼')])]);
 await panel.openOwnObservedNames();const stale=clickIndex(0,panel);await panel.reloadOwnObservedNames();
 panel.chooseOwnObservedName(stale);await panel.saveOwnObservedName();expect(panel.data.ownNameEditStage).toBe('closed');
 expect(calls).toHaveLength(2);panel.chooseOwnObservedName(clickIndex(0,panel));expect(panel.data.ownNameEditStage).toBe('editing');
 expect(panel.data.ownNameSelection.displayName).toBe('合成·另一个称呼');
});

it.each(['\u200B','\u2060','\uFEFF'])('blocks raster-equivalent own names with invisible separators (%s) while preserving distinct choices and raw input', async separator => {
  // These three zero-width separators render identically in the audited label pair.
  const at = '2026-12-27T01:02:03.456Z';
  const id = n => '23000000-0000-4000-8000-' + String(n).padStart(12,'0');
  const rows = [
    nameRow(id(1),id(11),'朵朵',at),
    nameRow(id(2),id(12),'朵'+separator+'朵',at),
    nameRow(id(3),id(13),'果'+separator+'果',at),
    nameRow(id(4),id(14),'朵朵','2026-12-27T01:02:04.456Z'),
  ];
  const {panel,calls} = await ownScenario(c => c.method === 'GET'
    ? [200,ownPage(rows)] : [403,{code:'FORBIDDEN',message:'synthetic'}]);
  await panel.openOwnObservedNames();
  expect(panel.data.ownNamesStage).toBe('ready');
  expect(panel.data.ownNames.map(r=>[r.displayName,r.recordedAt,r.canEdit])).toEqual(rows.map((r,i)=>
    [r.displayName,r.recordedAt,i>=2]));
  for (const index of [0,1]) {
    panel.chooseOwnObservedName(clickIndex(index,panel));
    expect(panel.data.ownNameEditStage).toBe('closed');
    expect(panel.data.ownNameSelection).toBeNull();
    panel.editOwnObservedName(choice('不应修改'));
    await panel.saveOwnObservedName();
  }
  expect(calls.map(c=>c.method)).toEqual(['GET']);
  panel.chooseOwnObservedName(clickIndex(3,panel));
  expect(panel.data.ownNameSelection.recordedAt).toBe(rows[3].recordedAt);
  panel.cancelOwnObservedName();
  panel.chooseOwnObservedName(clickIndex(2,panel));
  expect(panel.data.ownNameDraft).toBe(rows[2].displayName);
  const raw = '果'+separator+'果呀';
  panel.editOwnObservedName(choice(raw));await panel.saveOwnObservedName();
  const patch=calls.filter(c=>c.method==='PATCH');
  expect(patch).toHaveLength(1);
  expect(patch[0].path).toBe('/api/v1/families/'+family+'/members/'+id(3));
  expect(patch[0].header['If-Match']).toBe('"ppv-'+id(13)+'"');
  expect(patch[0].header['Idempotency-Key']).toMatch(/^[a-f0-9]{32}$/);
  expect(JSON.parse(patch[0].data)).toEqual({values:[{attribute:'DISPLAY_NAME',value:raw,source:'GUARDIAN_OBSERVATION'}]});
});

const coldId = n => '00000000-0000-4000-8000-' + n.toString(16).padStart(12,'0');
const createdRow = (personId,creationRef,createdAt) => ({personId,creationRef,createdAt,ageBand:'MINOR_14_17'});
const createdPage = (items,nextAfter=null) => ({state:'OWN_CREATED_UNNAMED',items,nextAfter});
const coldChoice = createdRow(coldId(500),coldId(502),'2026-12-27T02:04:05.123456Z');
const coldOther = createdRow(coldId(400),coldId(501),'2026-12-27T01:04:05.123456Z');
const coldName = '合成·新称呼';
const coldNamed = nameRow(coldChoice.personId,coldId(600),coldName,'2026-12-27T03:04:05.123456Z');

it('M1 T108 opens a distinct unfilled-record entry, selects the actual nondefault record and independently finds its new name on a later normal page',async()=>{
  const otherNames = Array.from({length:20},(_,i)=>nameRow(coldId(100+i),coldId(700+i),i===0?coldName:'合成·另一个',date));
  const {panel,calls}=await ownScenario(c=>{
    if(c.method==='PATCH') return [204,undefined];
    if(c.query.includes('view=OWN_CREATED_UNNAMED')) return [200,createdPage([coldOther,coldChoice])];
    return c.query ? [200,ownPage([coldNamed])] : [200,ownPage(otherNames,otherNames.at(-1).personId)];
  });
  const template=readFileSync(new URL('../../apps/miniprogram/pages/child-profile/index.wxml',import.meta.url),'utf8');
  expect(template).toContain('bindtap="openOwnCreatedUnnamed"');
  await panel.openOwnCreatedUnnamed();
  expect(panel.data.ownNamesStage).toBe('ready');
  expect(panel.data.ownNames).toHaveLength(2);
  expect(panel.data.ownNameSelection).toBeNull();
  expect(JSON.stringify(panel.data)).not.toContain(coldChoice.creationRef);
  expect(JSON.stringify(panel.data)).not.toContain(coldChoice.personId);
  panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
  expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(0);
  panel.chooseOwnObservedName(clickIndex(1,panel));
  expect(panel.data.ownNameDraft).toBe('');
  panel.editOwnObservedName(choice(coldName));
  await panel.saveOwnObservedName();
  const writes=calls.filter(c=>c.method==='PATCH');
  expect(writes).toHaveLength(1);expect(writes[0].path).toBe('/api/v1/families/'+family+'/members/'+coldChoice.personId);
  expect(writes[0].header['If-Match']).toBe('"created-'+coldChoice.creationRef+'"');
  expect(JSON.parse(writes[0].data)).toEqual({values:[{attribute:'DISPLAY_NAME',value:coldName,source:'GUARDIAN_OBSERVATION'}]});
  const normalReads=calls.filter(c=>c.method==='GET'&&!c.query.includes('view='));
  expect(normalReads).toHaveLength(2);expect(normalReads[0].query).toBe('');
  expect(normalReads[1].query).toBe('?after='+otherNames.at(-1).personId);
  expect(panel.data.ownNameFeedback).toContain('已核对');
  expect(panel.data.ownVerifiedName).toEqual({displayName:coldName,recordedAt:coldNamed.recordedAt});
  expect(JSON.stringify(panel.data)).not.toContain(coldNamed.valueId);
});

it('M1 T108 accepted empty 204 with only a different person of the same name is not verified; explicit reread never writes again',async()=>{
  let selectedAvailable=false;
  const {panel,calls}=await ownScenario(c=>{
    if(c.method==='PATCH') return [204,undefined];
    if(c.query.includes('view=OWN_CREATED_UNNAMED')) return [200,createdPage([coldOther,coldChoice])];
    return [200,ownPage(selectedAvailable?[coldNamed]:[nameRow(coldOther.personId,coldId(601),coldName,date)])];
  });
  await panel.openOwnCreatedUnnamed();panel.chooseOwnObservedName(clickIndex(1,panel));panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
  expect(panel.data.ownVerifiedName).toBeNull();
  expect(panel.data.ownNameFeedback).toContain('已提交，暂未核对到结果');
  selectedAvailable=true;await panel.recheckCreatedName();
  expect(panel.data.ownVerifiedName).toEqual({displayName:coldName,recordedAt:coldNamed.recordedAt});
  expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
});

it('M1 T108 does not select two creation rows whose displayed creation times are the same despite distinct fractional seconds',async()=>{
 const same=createdRow(coldChoice.personId,coldChoice.creationRef,'2026-12-27T01:04:05.987654Z');
 const {panel,calls}=await ownScenario(()=>[200,createdPage([coldOther,same])]);
 await panel.openOwnCreatedUnnamed();
 expect(panel.data.ownNames).toHaveLength(2);
 expect(panel.data.ownNames.map(r=>r.canEdit)).toEqual([false,false]);
 expect(panel.data.ownNames[0].recordedAt).toBe(panel.data.ownNames[1].recordedAt);
 panel.chooseOwnObservedName(clickIndex(1,panel));panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
 expect(calls).toHaveLength(1);
});

it('M1 T108 incomplete pages and duplicate person across distinct creationRefs never become selectable',async()=>{
 const rows=Array.from({length:20},(_,i)=>createdRow(coldId(100+i),coldId(200+i),'2026-12-27T01:04:'+String(i).padStart(2,'0')+'.123456Z'));
 const duplicate=createdRow(rows[0].personId,coldId(999),'2026-12-27T02:04:05.123456Z');
 const {panel,calls}=await ownScenario(c=>[200,c.query.includes('after=')?createdPage([duplicate]):createdPage(rows,rows.at(-1).creationRef)]);
 await panel.openOwnCreatedUnnamed();
 expect(panel.data.ownNameCanEdit).toBe(false);panel.chooseOwnObservedName(clickIndex(0,panel));
 expect(panel.data.ownNameSelection).toBeNull();
 await panel.loadMoreOwnObservedNames();
 expect(panel.data.ownNamesStage).toBe('unavailable');expect(panel.data.ownNames).toEqual([]);
 expect(calls).toHaveLength(2);expect(calls[1].query).toContain(rows.at(-1).creationRef);
});

it('M1 T108 real 409 invalidates the selected created row and does not automatically submit a replacement',async()=>{
 let reads=0;const {panel,calls}=await ownScenario(c=>{
    if(c.method==='PATCH')return [409,{code:'CONFLICT',message:'synthetic'}];
    return [200,createdPage(++reads===1?[coldOther,coldChoice]:[coldOther])];
 });
 await panel.openOwnCreatedUnnamed();panel.chooseOwnObservedName(clickIndex(1,panel));panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
 expect(panel.data.ownCreatedMode).toBe(true);expect(panel.data.ownNameSelection).toBeNull();
 await panel.retryOwnObservedName();expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
 expect(calls.filter(c=>c.method==='GET').every(c=>c.query.includes('view=OWN_CREATED_UNNAMED'))).toBe(true);
});

it('M1 T108 uses the creation cursor to complete pages before selection; unknown write retries precisely the same creation condition',async()=>{
 const rows=Array.from({length:20},(_,i)=>createdRow(coldId(100+i),coldId(200+i),'2026-12-27T01:04:'+String(i).padStart(2,'0')+'.123456Z'));
 const last=createdRow(coldChoice.personId,coldChoice.creationRef,coldChoice.createdAt);
 let writes=0;
 const {panel,calls}=await ownScenario(c=>{
  if(c.method==='PATCH') return ++writes===1?null:[204,undefined];
  if(c.query.includes('view=OWN_CREATED_UNNAMED'))
   return c.query.includes('after=')?[200,createdPage([last])]:[200,createdPage(rows,rows.at(-1).creationRef)];
  return [200,ownPage([coldNamed])];
 });
 await panel.openOwnCreatedUnnamed();
 const stale=clickIndex(0,panel);expect(panel.data.ownNameCanEdit).toBe(false);
 await panel.loadMoreOwnObservedNames();expect(panel.data.ownNames).toHaveLength(21);
 panel.chooseOwnObservedName(stale);expect(panel.data.ownNameSelection).toBeNull();
 panel.chooseOwnObservedName(clickIndex(20,panel));panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
 expect(panel.data.ownNameEditStage).toBe('unknown');expect(panel.data.ownNames).toEqual([]);
 await panel.saveOwnObservedName();await panel.retryOwnObservedName();
 const patch=calls.filter(c=>c.method==='PATCH');
 expect(patch).toHaveLength(2);expect(patch[0]).toEqual(patch[1]);
 expect(patch[1].header['If-Match']).toBe('"created-'+coldChoice.creationRef+'"');
 expect(panel.data.ownVerifiedName).toEqual({displayName:coldName,recordedAt:coldNamed.recordedAt});
});

it.each([403,503])('M1 T108 real %s on the creation projection stops without inferred logout or a write',async status=>{
 const error=status===403?'FORBIDDEN':'SERVICE_UNAVAILABLE';
 const {panel,calls,expiry}=await ownScenario(()=>[status,{code:error,message:'synthetic'}]);
 await panel.openOwnCreatedUnnamed();
 expect(panel.data.ownNamesStage).toBe('unavailable');expect(panel.data.ownNames).toEqual([]);
 panel.chooseOwnObservedName(clickIndex(0,panel));panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
 expect(calls).toHaveLength(1);expect(expiry).not.toHaveBeenCalled();
});

it('M1 T108 accepted write followed by the same person with a different value or old record time stays unverified',async()=>{
 let old=true;
 const {panel,calls}=await ownScenario(c=>{
  if(c.method==='PATCH')return [204,undefined];
  if(c.query.includes('view=OWN_CREATED_UNNAMED'))return [200,createdPage([coldOther,coldChoice])];
  return [200,ownPage([old?nameRow(coldChoice.personId,coldId(602),coldName,'2026-12-26T00:00:00.000Z'):nameRow(coldChoice.personId,coldId(602),'合成·其他名字',coldNamed.recordedAt)])];
 });
 await panel.openOwnCreatedUnnamed();panel.chooseOwnObservedName(clickIndex(1,panel));panel.editOwnObservedName(choice(coldName));await panel.saveOwnObservedName();
 expect(panel.data.ownVerifiedName).toBeNull();expect(panel.data.ownReadbackReady).toBe(true);
 old=false;await panel.recheckCreatedName();expect(panel.data.ownVerifiedName).toBeNull();expect(panel.data.ownReadbackReady).toBe(true);
 expect(calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
});

it('M1 T108 deferred unauthorized old response after a new session cannot clear new access or restore old child state',async()=>{
 let resolve;const pending=new Promise(r=>{resolve=r;});
 const {panel,calls,expiry,transport}=await ownScenario(()=>pending);
 const waiting=panel.openOwnCreatedUnnamed();
 await vi.waitFor(()=>expect(calls).toHaveLength(1));
 const fresh=vi.fn();panel.configure(transport,{...admission,bearerToken:token+'new'});panel.bindSessionExpiry(fresh);
 resolve([401,{code:'UNAUTHENTICATED',message:'synthetic'}]);await waiting;
 expect(expiry).not.toHaveBeenCalled();expect(fresh).not.toHaveBeenCalled();expect(panel.data.stage).toBe('closed');
 expect(panel.data.ownNames).toEqual([]);expect(panel.data.ownNameSelection).toBeNull();expect(panel.data.ownVerifiedName).toBeNull();
});
