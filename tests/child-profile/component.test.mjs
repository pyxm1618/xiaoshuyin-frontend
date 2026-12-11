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
