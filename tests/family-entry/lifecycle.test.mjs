import { afterEach, expect, it, vi } from 'vitest';
import { createEntryScreen } from '../../apps/miniprogram/pages/family-entry/entry-screen';
import { caseId, date, overview, person, returnSummary, scenario, service, testReadContext } from './fixtures.mjs';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('the registered native page reads the server on show and clears the actual page on hide', async () => {
  let registration;
  const requests = [];
  vi.stubGlobal('Page', methods => { registration = methods; });
  vi.stubGlobal('wx', {
    getExtConfig: ({ success }) => success({ extConfig: { xiaoshuyinApiOrigin: 'https://fixture.invalid' } }),
    request: options => {
      requests.push(options);
      return { abort() {} };
    },
  });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = {
    ...registration,
    selectComponent() { return undefined; },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const finish = (request, statusCode, data) =>
    request.success({ statusCode, data: JSON.stringify(data), header: { 'content-type': 'application/json' } });

  page.onShow();
  expect(requests[0].url).toBe('https://fixture.invalid/api/v1/service-entry');
  expect(requests[0].method).toBe('GET');
  finish(requests[0], 200, service);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  expect(page.data.entry.aiDisclosure).toBe(service.aiDisclosure);

  page.refreshEntry();
  page.onHide();
  finish(requests[1], 200, service);
  await Promise.resolve();
  expect(page.data.entry).toEqual({ kind: 'loading' });

  page.onShow();
  finish(requests[2], 500, { code: 'INTERNAL_ERROR', message: 'synthetic' });
  await vi.waitFor(() => expect(page.data.entry).toEqual({ kind: 'unknown' }));
});

it('reveals a server-authorised safety projection before ordinary actions', async () => {
  const hold = { ...overview, status: 'SAFETY_HOLD' };
  const { journey } = scenario({
    '/api/v1/cases': [200, { items: [hold] }],
    ['/api/v1/cases/' + caseId]: [200, hold],
    ['/api/v1/cases/' + caseId + '/return-summary']: [200, {
      ...returnSummary(hold), safety: { state: 'AVAILABLE', value: { publicReason: '合成安全原因' } },
      support: { state: 'AVAILABLE', value: { resources: [{ label: '合成支持', contact: '合成联系信息' }] } },
    }],
  });
  const render = vi.fn();
  const screen = createEntryScreen(journey, render, { ...testReadContext, assessmentRead: true });
  await screen.refresh();
  expect(render.mock.lastCall).toEqual([
    { kind: 'safety', canReadReferral: true, publicReason: '合成安全原因', supportText: '合成支持 合成联系信息' },
    { caseId, version: hold.version },
  ]);
  await screen.open();
  await screen.readAssessment();
  expect(render).toHaveBeenCalledTimes(2);
  screen.clear();
  expect(render.mock.lastCall).toEqual([{ kind: 'loading' }]);
});

it('retains an independently verified Safety hold through a temporary summary failure but removes it on refusal', async () => {
  const hold = { ...overview, status: 'SAFETY_HOLD' };
  const summary = '/api/v1/cases/' + caseId + '/return-summary';
  const overrides = {
    '/api/v1/cases': [200, { items: [hold] }],
    ['/api/v1/cases/' + caseId]: [200, hold],
    [summary]: [500, { code: 'INTERNAL_ERROR', message: 'synthetic temporary failure' }],
  };
  const { journey } = scenario(overrides);
  const render = vi.fn();
  const screen = createEntryScreen(journey, render, testReadContext);
  await screen.refresh();
  expect(render.mock.lastCall).toEqual([{ kind: 'safety', publicReason: null, supportText: '' }]);

  overrides[summary] = [404, { code: 'CASE_NOT_FOUND', message: 'synthetic refusal' }];
  await screen.refresh();
  expect(render.mock.lastCall).toEqual([{ kind: 'unknown' }]);
});

it('clears a verified private view after a non-disclosing server refusal', async () => {
  const summary = '/api/v1/cases/' + caseId + '/return-summary';
  const overrides = { [summary]: [200, returnSummary(overview)] };
  const { journey } = scenario(overrides);
  const render = vi.fn();
  const screen = createEntryScreen(journey, render, testReadContext);
  await screen.refresh();
  await screen.open();
  expect(render.mock.lastCall[0].kind).toBe('detail');
  overrides[summary] = [404, { code: 'CASE_NOT_FOUND', message: 'synthetic' }];
  await screen.refresh();
  await screen.open();
  expect(render.mock.lastCall).toEqual([{ kind: 'unknown' }]);
});

it('passes the scoped session to the mounted statement component only in memory and invalidates its admission on exit', async () => {
  let registration;
  const component = { clear: vi.fn(), configure: vi.fn(), forgetReceipt: vi.fn() };
  vi.stubGlobal('Page', methods => { registration = methods; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = {
    ...registration,
    selectComponent(id) { return id === '#initial-statement' ? component : undefined; },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const { transport } = scenario();
  page.connectJourney(transport, testReadContext);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.openCurrent();
  await vi.waitFor(() => expect(component.configure).toHaveBeenCalledOnce());
  const [receivedTransport, receivedContext, locator, checkAdmission] = component.configure.mock.lastCall;
  expect(receivedTransport).toBe(transport);
  expect(receivedContext).toBe(testReadContext);
  expect(locator).toEqual({ caseId, version: overview.version });
  expect(JSON.stringify(page.data)).not.toContain(testReadContext.bearerToken);
  page.onHide();
  expect(await checkAdmission(receivedContext, locator)).toBe(false);
  expect(page.data.entry).toEqual({ kind: 'loading' });
  expect(component.clear).toHaveBeenCalled();
  expect(component.forgetReceipt).not.toHaveBeenCalled();
  page.connectJourney(transport, { ...testReadContext, accountId: caseId });
  expect(component.forgetReceipt).toHaveBeenCalledOnce();
  await vi.waitFor(() => expect(page.data.entry).toEqual({
    kind: 'unavailable', serviceScope: service.serviceScope, aiDisclosure: service.aiDisclosure,
  }));
});

it('keeps Home, Progress, and Me separate, and switches to public entry when the adult session expires', async () => {
  let registration;
  const feedback = { clear: vi.fn(), configure: vi.fn() };
  const plan = { clear: vi.fn(), configure: vi.fn() };
  const understanding = { clear: vi.fn(), configure: vi.fn() };
  const review = { clear: vi.fn(), configure: vi.fn() };
  const history = { clear: vi.fn(), configure: vi.fn(), loadHistory: vi.fn() };
  const binding = { clear: vi.fn(), configure: vi.fn() };
  const invite = { clear: vi.fn(), configure: vi.fn(), shareInvitation: vi.fn() };
  const childProfile = { clear: vi.fn(), configure: vi.fn() };
  const consent = { clear: vi.fn(), configure: vi.fn(), openConsent: vi.fn() };
  const rights = { clear: vi.fn(), configure: vi.fn() };
  const preparation = { clear: vi.fn(), configure: vi.fn() };
  vi.stubGlobal('Page', options => { registration = options; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const profilePath = '/api/v1/compliance/profile';
  const replies = {
    [profilePath]: [200, { personId: person, ageBand: 'ADULT', minorMode: false,
      verifiedSource: 'SELF_STATEMENT', effectiveAt: date }],
  };
  const { transport, calls } = scenario(replies);
  const page = {
    ...registration,
    selectComponent(id) {
      if (id === '#action-feedback') return feedback;
      if (id === '#caregiver-plan') return plan;
      if (id === '#understanding-goal') return understanding;
      if (id === '#family-review') return review;
      if (id === '#case-history') return history;
      if (id === '#binding-confirmation') return binding;
      if (id === '#parent-invite') return invite;
      if (id === '#child-profile') return childProfile;
      if (id === '#guardian-consent') return consent;
      if (id === '#parent-data-rights') return rights;
      if (id === '#phone-contract-preparation') return preparation;
      return undefined;
    },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const nav = section => page.selectSection({ currentTarget: { dataset: { section } } });
  const ownContext = { ...testReadContext, childProfileCreate: true, participationInviteCreate: true };
  page.connectJourney(transport, ownContext);
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'current', section: 'home' }));
  expect(feedback.configure).not.toHaveBeenCalled();
  expect(plan.configure).not.toHaveBeenCalled();
  expect(understanding.configure).not.toHaveBeenCalled();
  expect(review.configure).not.toHaveBeenCalled();
  expect(history.configure).not.toHaveBeenCalled();
  expect(childProfile.configure).not.toHaveBeenCalled();
  expect(consent.configure).not.toHaveBeenCalled();
  expect(preparation.configure).not.toHaveBeenCalled();

  nav('progress');
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
  expect(feedback.configure.mock.lastCall[2]).toEqual({ caseId, version: overview.version });
  expect(plan.configure.mock.lastCall).toEqual([transport, ownContext, { caseId, version: overview.version }]);
  expect(understanding.configure.mock.lastCall).toEqual([transport, ownContext, { caseId, version: overview.version }]);
  expect(review.configure.mock.lastCall).toEqual([transport, ownContext, { caseId, version: overview.version }]);
  expect(preparation.configure.mock.lastCall).toEqual([transport, ownContext, { caseId, version: overview.version }]);
  expect(calls.map(([path]) => path)).not.toContain('/api/v1/cases/' + caseId + '/goals/current');
  const receiptSlot = bindCaregiverPlanReceipt(ownContext, { caseId, version: overview.version });
  const receipt = { id: caseId, version: 1, contentHash: 'a'.repeat(64) };
  receiptSlot.save(receipt);
  nav('mine');
  await vi.waitFor(() => expect(page.data.entry).toEqual({
    kind: 'mine', section: 'mine', profileConfirmed: true, canCreateChildProfile: true,
  }));
  expect(feedback.clear).toHaveBeenCalled();
  expect(plan.clear).toHaveBeenCalled();
  expect(understanding.clear).toHaveBeenCalled();
  expect(review.clear).toHaveBeenCalled();
  expect(preparation.clear).toHaveBeenCalled();
  expect(receiptSlot.receipt).toEqual(receipt);
  expect(history.configure.mock.lastCall).toEqual([transport, ownContext]);
  expect(childProfile.configure.mock.lastCall).toEqual([transport, ownContext]);
  expect(consent.configure.mock.lastCall).toEqual([transport, ownContext]);
  expect(rights.configure.mock.lastCall).toEqual([transport, ownContext]);
  page.openDataRightsUnit({ detail: { unit: 'history' } });
  page.openDataRightsUnit({ detail: { unit: 'consent' } });
  expect(history.loadHistory).toHaveBeenCalledTimes(1);
  expect(consent.openConsent).toHaveBeenCalledTimes(1);
  expect(calls.map(([path]) => path)).not.toContain('/api/v1/consents');
  const target = { familyId: ownContext.familyId, personId: 'f0000000-0000-4000-8000-000000000007', ageBand: 'MINOR_14_17' };
  page.childProfileCreated({ detail: { ...target, ageBand: 'UNDER_14' } });
  expect(invite.configure).not.toHaveBeenCalled();
  page.childProfileCreated({ detail: target });
  expect(invite.configure.mock.lastCall).toEqual([transport, ownContext, target]);
  expect(binding.configure).toHaveBeenCalledExactlyOnceWith(transport, ownContext,
    { familyId: target.familyId, personId: target.personId, label: '刚刚为其建档的这位孩子' });
  expect(JSON.stringify(page.data)).not.toContain(target.personId);
  const share = { from: 'button', target: { dataset: { sharePurpose: 'child-participation-invite' } } };
  page.onShareAppMessage(share);
  expect(invite.shareInvitation).toHaveBeenCalledExactlyOnceWith(share);
  page.childProfileCleared();
  expect(page.data.entry.canInviteNewChild).toBeUndefined();
  expect(page.onShareAppMessage(share).path).toBe('/pages/family-entry/index');
  expect(JSON.stringify(page.data)).not.toContain(caseId);
  expect(JSON.stringify(page.data)).not.toContain(person);
  const clearsBeforeLeavingMine = childProfile.clear.mock.calls.length;
  page.returnCurrentProblem();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
  expect(feedback.configure.mock.lastCall[2]).toEqual({ caseId, version: overview.version });

  expect(childProfile.clear.mock.calls.length).toBeGreaterThan(clearsBeforeLeavingMine);
  const clearsBeforeExit = history.clear.mock.calls.length;
  const consentClearsBeforeExit = consent.clear.mock.calls.length;
  nav('home');
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'current', section: 'home' }));
  expect(history.clear.mock.calls.length).toBeGreaterThan(clearsBeforeExit);
  expect(consent.clear.mock.calls.length).toBeGreaterThan(consentClearsBeforeExit);
  page.openCurrent();
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
  expect(feedback.configure.mock.lastCall[2]).toEqual({ caseId, version: overview.version });

  replies[profilePath] = [401, { code: 'UNAUTHENTICATED', message: 'synthetic' }];
  nav('mine');
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'unavailable', serviceScope: service.serviceScope }));
  expect(page.data.entry.section).toBeUndefined();
  expect(receiptSlot.receipt).toBeUndefined();
  expect(history.configure).toHaveBeenCalledTimes(1);
  expect(calls.at(-1)).toEqual(['/api/v1/service-entry', 'GET', undefined]);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);

  replies[profilePath] = [200, { personId: person, ageBand: 'ADULT', minorMode: false,
    verifiedSource: 'SELF_STATEMENT', effectiveAt: date }];
  const ordinaryContext = { ...testReadContext };
  page.connectJourney(transport, ordinaryContext);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  nav('mine');
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('mine'));
  page.childProfileCreated({ detail: target });
  expect(binding.configure).toHaveBeenLastCalledWith(transport, ordinaryContext,
    { familyId: target.familyId, personId: target.personId, label: '刚刚为其建档的这位孩子' });
  expect(invite.configure).toHaveBeenCalledTimes(2);
  page.onHide();
  expect(page.data.entry.canConfirmNewChildBinding).toBeUndefined();
});

it('mounts family establishment only for a trusted pre-family session and clears it on exit', async () => {
  let registration;
  const child = { configure: vi.fn(), clear: vi.fn(), refreshFamily: vi.fn().mockResolvedValue(undefined) };
  vi.stubGlobal('Page', methods => { registration = methods; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = {
    ...registration,
    selectComponent(id) { return id === '#family-establishment' ? child : undefined; },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const { transport } = scenario();
  const { familyId, ...identity } = testReadContext;

  page.connectJourney(transport);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  expect(page.data.entry.canEstablishFamily).toBeUndefined();
  page.connectJourney(transport, { ...identity, readOnly: true });
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  expect(child.configure).not.toHaveBeenCalled();

  const trustedSetup = identity;
  page.connectJourney(transport, trustedSetup);
  await vi.waitFor(() => expect(child.configure).toHaveBeenCalledWith(transport, trustedSetup));
  expect(page.data.entry.canEstablishFamily).toBe(true);
  expect(page.data.entry).not.toHaveProperty('bearerToken');
  const clearsBeforeRefresh = child.clear.mock.calls.length;
  page.refreshEntry();
  expect(child.refreshFamily).toHaveBeenCalledTimes(1);
  expect(child.configure).toHaveBeenCalledTimes(1);
  expect(child.clear).toHaveBeenCalledTimes(clearsBeforeRefresh);
  expect(page.data.entry.canEstablishFamily).toBe(true);
  page.onHide();
  expect(page.data.entry.canEstablishFamily).toBeUndefined();
  expect(child.clear).toHaveBeenCalled();

  child.configure.mockClear();
  page.connectJourney(transport, { ...trustedSetup, familyId });
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  expect(child.configure).not.toHaveBeenCalled();
});

it('opens My and preserves the first problem after a verified same-session family handoff', async () => {
  let registration;
  const firstProblem = { configure: vi.fn(), clear: vi.fn(), refresh: vi.fn() };
  const childProfile = { configure: vi.fn(), clear: vi.fn() };
  vi.stubGlobal('Page', methods => { registration = methods; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = {
    ...registration,
    selectComponent(id) { return id === '#first-problem' ? firstProblem : id === '#child-profile' ? childProfile : undefined; },
    setData(update, finished) {
      this.data = { ...this.data, ...update };
      finished?.();
    },
  };
  const items = [];
  const { transport, calls } = scenario({ '/api/v1/cases': [200, { items }],
    '/api/v1/compliance/profile': [404, { code: 'PROFILE_NOT_FOUND', message: 'synthetic' }],
  });
  const { familyId, ...identity } = testReadContext;
  page.connectJourney(transport, identity);
  await vi.waitFor(() => expect(page.data.entry.canEstablishFamily).toBe(true));
  expect(childProfile.configure).not.toHaveBeenCalled();
  page.familyConfirmed({ detail: { familyId } });
  page.familyConfirmed({ detail: { familyId } });
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'no-current', section: 'home', canStartProblem: true }));
  expect(firstProblem.configure).toHaveBeenCalledTimes(1);
  expect(firstProblem.configure.mock.lastCall[1]).toMatchObject({ familyId });
  expect(page.data.entry).not.toHaveProperty('familyId');

  page.selectSection({ currentTarget: { dataset: { section: 'mine' } } });
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'mine', section: 'mine', canCreateChildProfile: true }));
  expect(childProfile.configure).toHaveBeenCalledWith(transport, testReadContext);
  page.selectSection({ currentTarget: { dataset: { section: 'home' } } });
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'no-current', section: 'home', canStartProblem: true }));
  items.push(overview);
  page.openVerifiedCurrent({ detail: { caseId, version: overview.version } });
  await vi.waitFor(() => expect(page.data.entry).toMatchObject({ kind: 'detail', section: 'progress' }));
  expect(calls).toContainEqual(['/api/v1/cases/' + caseId + '/return-summary', 'GET', 'Bearer ' + testReadContext.bearerToken]);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it('keeps ordinary entry anonymous until independently admitted, then logs out with zero retained projection', async () => {
  let definition;
  const login = vi.fn(({ success }) => success({ code: 'synthetic-once' }));
  vi.stubGlobal('Page', methods => { definition = methods; });
  vi.stubGlobal('wx', { login });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const page = {
    ...definition,
    selectComponent() { return undefined; },
    setData(update, finished) { this.data = { ...this.data, ...update }; finished?.(); },
  };
  const { transport, calls } = scenario({
    '/api/v1/auth/wechat': [200, { accountId: testReadContext.accountId, person: { id: person, createdAt: date },
      sessionToken: testReadContext.bearerToken, expiresAt: '2099-01-01T00:00:00Z' }],
    '/api/v1/auth/logout': [204, undefined],
  });

  page.connectJourney(transport);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  await page.beginWechatSignIn();
  expect(login).not.toHaveBeenCalled();
  expect(calls).toEqual([['/api/v1/service-entry', 'GET', undefined]]);

  page.offerApprovedWechatEntry(transport, { ordinaryWechatLogin: 'APPROVED_ACCOUNT_CREATION_OR_REUSE' });
  expect(page.data.wechatEntry).toBe('available');
  await page.beginWechatSignIn();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  expect(login).toHaveBeenCalledTimes(1);
  expect(calls).toContainEqual(['/api/v1/auth/wechat', 'POST', undefined]);
  expect(page.data.mayLogOut).toBe(true);
  expect(page.connectedContext).toEqual(testReadContext);
  const callsBeforeReturn = calls.length;
  page.onHide();
  page.onShow();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  expect(calls.slice(callsBeforeReturn).map(([path, method]) => [path, method])).toEqual([
    ['/api/v1/me', 'GET'], ['/api/v1/families/current', 'GET'], ['/api/v1/cases', 'GET'],
  ]);
  const previousCount = calls.length;
  const signedOut = page.logOut();
  expect(page.connectedContext).toBeUndefined();
  expect(page.data.entry.kind).toBe('loading');
  await signedOut;
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  expect(page.data.sessionNotice).toBe('当前账号已退出。');
  expect(calls.slice(previousCount)).toEqual([
    ['/api/v1/service-entry', 'GET', undefined],
    ['/api/v1/auth/logout', 'POST', 'Bearer ' + testReadContext.bearerToken],
  ]);
  page.onShow();
  await vi.waitFor(() => expect(calls.at(-1)).toEqual(['/api/v1/service-entry', 'GET', undefined]));
  expect(login).toHaveBeenCalledTimes(1);
  page.onUnload();
});

it('shows admitted support separately from referrals and clears it when the main case changes', async () => {
  let registered;
  vi.stubGlobal('Page', methods => { registered = methods; });
  await import('../../apps/miniprogram/pages/family-entry/index');
  const referrals = { configure: vi.fn(), clear: vi.fn() };
  const page = {
    ...registered, selectComponent(id) { return id === '#family-referrals' ? referrals : undefined; },
    setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
  };
  const second = { ...overview, id: 'f0000000-0000-4000-8000-000000000020' };
  const replies = {
    ['/api/v1/cases/' + caseId + '/return-summary']: [200, { ...returnSummary(overview),
      support: { state: 'AVAILABLE', value: { resources: [{ label: '合成联系支持', contact: '合成联系说明' }] } },
    }],
    ['/api/v1/cases/' + caseId + '/referrals']: [200, { resultKind: 'COMPLETE', items: [] }],
    ['/api/v1/cases/' + second.id]: [200, second],
    ['/api/v1/cases/' + second.id + '/return-summary']: [200, returnSummary(second)],
  };
  const { transport } = scenario(replies);
  page.connectJourney(transport, testReadContext);
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  page.returnCurrentProblem();
  await vi.waitFor(() => expect(page.data.entry.supportText).toBe('合成联系支持 合成联系说明'));
  const { readReferrals } = await import('../../apps/miniprogram/pages/family-referrals/referrals');
  const { createRequestOwner } = await import('../../apps/miniprogram/transport/lifecycle');
  expect(await readReferrals(transport, testReadContext, { caseId, version: overview.version },
    createRequestOwner().signal)).toEqual({ kind: 'empty' });
  expect(page.data.entry.supportText).toBe('合成联系支持 合成联系说明');

  replies['/api/v1/cases'] = [200, { items: [second] }];
  page.returnCurrentProblem();
  expect(page.data.entry.supportText).toBeUndefined();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('detail'));
  expect(page.data.entry.supportText).toBeUndefined();
  expect(referrals.configure.mock.lastCall).toEqual([transport, testReadContext, { caseId: second.id, version: second.version }]);
});

it('consumes only the actual App host handoff on page launch and warm re-entry', async () => {
  let app, definition;
  const calls = [];
  let familyMissing = false;
  vi.stubGlobal('App', value => { app = value; });
  vi.stubGlobal('Page', value => { definition = value; });
  vi.stubGlobal('getApp', () => app);
  const origin = 'https://fixture.invalid';
  const me = { account: { id: testReadContext.accountId, createdAt: date, status: 'ACTIVE' },
    person: { id: person, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } } };
  vi.stubGlobal('wx', {
    getExtConfigSync: () => ({ xiaoshuyinApiOrigin: origin }),
    request(options) {
      const path = new URL(options.url).pathname;
      calls.push([path, options.method, options.header.Authorization]);
      const body = {
        '/api/v1/service-entry': service,
        '/api/v1/me': me,
        '/api/v1/families/current': { id: testReadContext.familyId, isManager: true, createdAt: date },
        '/api/v1/cases': { items: [overview] },
      }[path];
      const missing = familyMissing && path === '/api/v1/families/current';
      queueMicrotask(() => options.success({ statusCode: missing ? 404 : 200, data: JSON.stringify(missing
        ? { code: 'CURRENT_FAMILY_NOT_FOUND', message: 'synthetic' } : body),
        header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  });
  await import('../../apps/miniprogram/app');
  await import('../../apps/miniprogram/pages/family-entry/index');
  const makePage = () => ({
    ...definition, data: structuredClone(definition.data), selectComponent() { return undefined; },
    setData(update, done) { this.data = { ...this.data, ...update }; done?.(); },
  });
  const anonymous = makePage();
  anonymous.onShow();
  await vi.waitFor(() => expect(anonymous.data.entry.kind).toBe('unavailable'));
  expect(calls).toEqual([['/api/v1/service-entry', 'GET', undefined]]);
  anonymous.onUnload();

  const entry = { kind: 'session', source: 'ordinary', apiOrigin: origin, context: testReadContext, expiresAt: Date.now() + 60_000 };
  app.provideFamilyEntry({ ...entry, source: undefined });
  app.provideFamilyEntry({ ...entry, source: 'restricted' });
  expect(app.readFamilyEntry()).toBeUndefined();
  app.provideFamilyEntry(entry);
  const page = makePage();
  page.onShow();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  expect(page.connectedContext).toBe(testReadContext);
  const beforeReturn = calls.length;
  page.onHide();
  page.onShow();
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('current'));
  expect(calls.slice(beforeReturn).map(([path]) => path)).toEqual(['/api/v1/me', '/api/v1/families/current', '/api/v1/cases']);
  expect(JSON.stringify(page.data)).not.toContain(testReadContext.bearerToken);

  familyMissing = true;
  const beforeRemoval = calls.length;
  page.refreshEntry();
  await vi.waitFor(() => expect(page.data.sessionNotice).toBe('已核对本人。当前没有关联的家庭。'));
  expect(page.data.entry.canEstablishFamily).toBe(true);
  expect(app.readFamilyEntry().context).not.toHaveProperty('familyId');
  expect(calls.slice(beforeRemoval).filter(([path]) => path === '/api/v1/cases')).toHaveLength(0);

  app.provideFamilyEntry({ ...entry, apiOrigin: 'https://different.invalid' });
  await vi.waitFor(() => expect(page.data.entry.kind).toBe('unavailable'));
  expect(page.connectedContext).toBeUndefined();
  expect(app.readFamilyEntry()).toBeUndefined();
  page.onUnload();

  const discarded = makePage();
  const completeConfiguration = vi.fn();
  delete wx.getExtConfigSync;
  wx.getExtConfig = completeConfiguration;
  app.provideFamilyEntry(entry);
  discarded.onShow();
  expect(completeConfiguration).toHaveBeenCalledTimes(1);
  const readsBeforeUnload = calls.length;
  discarded.onUnload();
  completeConfiguration.mock.lastCall[0].success({ extConfig: { xiaoshuyinApiOrigin: origin } });
  app.provideFamilyEntry({ ...entry, expiresAt: entry.expiresAt + 1000 });
  expect(completeConfiguration).toHaveBeenCalledTimes(1);
  expect(calls).toHaveLength(readsBeforeUnload);
  expect(discarded.connectedContext).toBeUndefined();
  expect(discarded.sessionTimer).toBeUndefined();
});

async function progressPage(components = {}) {
  let registration;
  vi.stubGlobal('Page', definition => { registration = definition; });
  vi.stubGlobal('wx', { pageScrollTo: vi.fn() });
  await import('../../apps/miniprogram/pages/family-entry/index');
  return {
    ...registration,
    data: { ...registration.data, entry: { kind: 'detail', section: 'progress' } },
    connectedContext: { familyId: 'visual-test-family' },
    selectComponent(id) { return components[id]; },
    setData(values, done) {
      this.data = { ...this.data, ...values };
      done?.();
    },
  };
}
const action = chapter => ({ currentTarget: { dataset: { chapter } } });

it('respects the native capsule and returns to the start of an available chapter', async () => {
  const page = await progressPage();
  wx.getMenuButtonBoundingClientRect = () => ({ top: 46, height: 33 });
  page.positionHeader();
  expect(page.data).toMatchObject({ capsuleTop: 46, capsuleHeight: 33 });
  page.showChapter(action('story'));
  expect(page.data.chapter).toBe('story');
  expect(wx.pageScrollTo).toHaveBeenLastCalledWith({ scrollTop: 0, duration: 0 });
  page.showChapter(action(''));
  expect(page.data.chapter).toBe('');
  wx.getWindowInfo = () => ({ statusBarHeight: 41 });
  wx.getMenuButtonBoundingClientRect = () => ({ top: 0, height: 0 });
  page.onResize();
  expect(page.data).toMatchObject({ capsuleTop: 49, capsuleHeight: 32 });
});

it('does not open hidden panels from the menu or from a cross-chapter review return', async () => {
  const panel = { configure: vi.fn(), clear: vi.fn(), openReviewContract: vi.fn() };
  const page = await progressPage({ '#phone-contract': panel });
  for (const choice of ['review', 'contract', 'unknown', 'toString', 3]) page.showChapter(action(choice));
  expect(page.data.chapter).toBe('');
  page.setData({ reviewVisible: true });
  page.showChapter(action('review'));
  await page.returnToReviewSubject({ detail: { path: 'A5002' } });
  expect(page.data.chapter).toBe('review');
  expect(panel.openReviewContract).not.toHaveBeenCalled();
  page.setData({ contractVisible: true });
  await page.returnToReviewSubject({ detail: { path: 'A5002' } });
  expect(page.data.chapter).toBe('contract');
  expect(panel.openReviewContract).toHaveBeenCalledOnce();
  for (const entry of [{ kind: 'safety' }, { kind: 'detail', focusUnderstanding: true }]) {
    page.setData({ entry, chapter: '' });
    page.showChapter(action('goal'));
    page.scrollToSection('#caregiver-plan');
    expect(page.data.chapter).toBe('');
  }
});

it('a delayed review read cannot take the user away from a newer selection', async () => {
  const pending = Promise.withResolvers();
  const panel = { configure: vi.fn(), clear: vi.fn(), openReviewTarget: () => pending.promise };
  const page = await progressPage({ '#action-feedback': panel });
  page.setData({ chapter: 'review', reviewVisible: true });
  const navigation = page.returnToReviewSubject({ detail: { path: 'A5001' } });
  expect(page.data.chapter).toBe('alliance');
  page.showChapter(action(''));
  page.showChapter(action('plan'));
  pending.resolve();
  await navigation;
  expect(page.data.chapter).toBe('plan');
});

it('only promotes one reportable action and drops late home content when its receipt changes', async ({ onTestFinished }) => {
  onTestFinished(() => vi.restoreAllMocks());
  const execution = await import('../../apps/miniprogram/pages/action-feedback/task-feedback');
  const { bindCaregiverPlanReceipt } = await import('../../apps/miniprogram/pages/action-feedback/draft-receipt');
  const page = await progressPage();
  const entry = { kind: 'current', section: 'home', statusLabel: '处理中', phaseLabel: '尝试方案' };
  page.setData({ entry });
  const context = page.connectedContext;
  const locator = { caseId: 'visual-test-case', version: 2 };
  const slot = bindCaregiverPlanReceipt(context, locator);
  const receipt = { id: 'plan-a' };
  const read = vi.spyOn(execution, 'readExecutionTasks');
  const home = () => page.readHomePlan({}, context, locator, page.viewSequence);
  await home();
  expect(read).not.toHaveBeenCalled();
  slot.save(receipt);
  const task = { id: 'one', state: 'PENDING', mayReport: true, action: '听一下想法', triggerOrCadence: '饭后', observationMethod: '记录回应' };
  const result = {
    kind: 'tasks', planStatus: 'ACTIVE', items: [task, { ...task, id: 'other', mayReport: false }],
    recent: [{ time: '昨天', state: 'PARTIAL', action: '问候', id: 'private-id' }],
  };
  read.mockResolvedValueOnce(result);
  await home();
  expect(page.data.entry).toMatchObject({
    homeActionText: task.action, timing: task.triggerOrCadence, observation: task.observationMethod,
    lastReport: { time: '昨天', label: '只做了一部分', action: '问候' },
  });
  expect(page.data.entry.lastReport).not.toHaveProperty('id');
  expect(page.homePlan).toEqual({ locator, taskId: task.id });
  page.setData({ entry });
  read.mockResolvedValueOnce({ ...result, items: [task, { ...task, id: 'two' }], recent: [] });
  await home();
  expect(page.data.entry.homeActionText).toBeUndefined();
  expect(page.homePlan).toEqual({ locator });
  page.setData({ entry });
  const pending = Promise.withResolvers();
  read.mockReturnValueOnce(pending.promise);
  const waiting = home();
  slot.forget(receipt);
  pending.resolve(result);
  await waiting;
  expect(page.data.entry).toEqual(entry);
});

it('the top bar restores the originating data panel and a child form cannot be closed mid-save', async () => {
  const child = { configure: vi.fn(), clear: vi.fn(), closeProfile: vi.fn(), data: { stage: 'created', nameStage: 'saving' } };
  const page = await progressPage({ '#child-profile': child });
  const notify = (panel, open) => page.minePanelChanged({ currentTarget: { dataset: { panel } }, detail: { open } });
  notify('history', true);
  expect(page.data.minePanel).toBe('');
  page.setData({ entry: { kind: 'mine' } });
  notify('rights', true);
  notify('history', true);
  notify('history', true);
  expect(page.data.minePanel).toBe('history');
  notify('history', false);
  expect(page.data.minePanel).toBe('rights');
  notify('rights', false);
  expect(page.data.minePanel).toBe('');
  notify('child', true);
  page.closeMinePanel();
  expect(child.closeProfile).not.toHaveBeenCalled();
  child.data.nameStage = 'closed';
  page.closeMinePanel();
  expect(child.closeProfile).toHaveBeenCalledOnce();
});

it('returns one level from the alliance selection without leaving the alliance chapter', async () => {
  const panel = { configure: vi.fn(), clear: vi.fn(), returnToAlliance: vi.fn() };
  const page = await progressPage({ '#action-feedback': panel });
  page.showChapter(action('alliance'));
  page.alliancePanelChanged({ detail: { panel: 'selection' } });
  expect(page.data.allianceTitle).toBe('目标清单');
  page.backToAlliance();
  expect(panel.returnToAlliance).toHaveBeenCalledOnce();
  page.alliancePanelChanged({ detail: { panel: 'menu' } });
  expect(page.data).toMatchObject({ chapter: 'alliance', allianceTitle: '' });
  page.showChapter(action(''));
  page.backToAlliance();
  expect(panel.returnToAlliance).toHaveBeenCalledOnce();
});

// FE002 owns the real Page callback seam; FE016 owns which live request
// reports HTTP401. Keep case/render and trusted host identity independent.
async function mountReferralExpiry({source='ordinary',approved=true}={}) {
  const {createFamilyEntryHost}=await import('../../apps/miniprogram/family-entry-host');
  const host=createFamilyEntryHost();
  vi.stubGlobal('getApp',()=>host);
  let definition;vi.stubGlobal('Page',v=>definition=v);
  await import('../../apps/miniprogram/pages/family-entry/index');
  const callbacks=[];
  const referrals={configure:vi.fn(),clear:vi.fn(),bindSessionExpiry:vi.fn(cb=>callbacks.push(cb))};
  const page={...definition,data:structuredClone(definition.data),selectComponent(id){return id==='#family-referrals'?referrals:undefined;},
    setData(delta,done){Object.assign(this.data,delta);done?.();}};
  const ctx=source==='restricted'?{...testReadContext,readOnly:true}:{...testReadContext};
  const approval={ordinaryWechatLogin:'APPROVED_ACCOUNT_CREATION_OR_REUSE'};
  const entry={kind:'session',source,context:ctx,apiOrigin:'https://fixture.invalid',expiresAt:Date.now()+60000,
    ...(source==='ordinary'&&approved?{reentryApproval:approval}:{})};
  host.provideFamilyEntry(entry);page.runtimeEntry=entry;
  const second={...overview,id:'f0000000-0000-4000-8000-000000000020'};
  const answers={
    ['/api/v1/cases/'+second.id]:[200,second],
    ['/api/v1/cases/'+second.id+'/return-summary']:[200,returnSummary(second)],
  };
  const {transport,calls}=scenario(answers);
  const open=async(context=ctx)=>{
    page.connectJourney(transport,context);
    await vi.waitFor(()=>expect(page.data.entry.kind).toBe('current'));
    page.returnCurrentProblem();
    await vi.waitFor(()=>expect(page.data.entry.kind).toBe('detail'));
  };
  await open();
  return{page,host,entry,ctx,approval,answers,calls,referrals,callbacks,second,transport,open};
}

it('FE002 U19 preserves three configure args; a stale referral case/render or old session callback cannot invalidate the new session',async()=>{
  const h=await mountReferralExpiry();
  const {page,host,ctx,entry,referrals,callbacks,transport,second,answers,approval}=h;
  expect(referrals.configure.mock.lastCall).toEqual([transport,ctx,{caseId,version:overview.version}]);
  expect(referrals.bindSessionExpiry).toHaveBeenCalled();const oldCase=callbacks.at(-1);
  answers['/api/v1/cases']=[200,{items:[second]}];
  page.returnCurrentProblem();
  await vi.waitFor(()=>expect(referrals.configure.mock.lastCall).toEqual([transport,ctx,{caseId:second.id,version:second.version}]));
  const secondCase=callbacks.at(-1);expect(secondCase).not.toBe(oldCase);
  oldCase();expect(host.readFamilyEntry()).toBe(entry);expect(page.connectedContext).toBe(ctx);
  // Changing a view or account must never carry the previous callback forward.
  const freshContext={...ctx,bearerToken:'fresh-synthetic'};
  const freshEntry={...entry,context:freshContext};
  host.provideFamilyEntry(freshEntry);page.runtimeEntry=freshEntry;
  await h.open(freshContext);const current=callbacks.at(-1);
  secondCase();expect(host.readFamilyEntry()).toBe(freshEntry);expect(page.connectedContext).toBe(freshContext);
  current();
  expect(host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:entry.apiOrigin,approval});
  expect(page.connectedContext).toBeUndefined();
  expect(page.data.sessionNotice).toBe('当前会话已失效，请重新登录。');
  expect(h.calls.every(([,method])=>method==='GET')).toBe(true);
  page.onHide();
});

it.each([{source:'restricted',approved:false},{source:'ordinary',approved:false}])('FE002 U19 expiry does not create unapproved login rights %j',async options=>{
  const h=await mountReferralExpiry(options);
  expect(h.callbacks.length).toBeGreaterThan(0);
  h.callbacks.at(-1)();
  expect(h.host.readFamilyEntry()).toBeUndefined();
  expect(h.page.connectedContext).toBeUndefined();
  expect(h.page.data.wechatEntry).not.toBe('available');
  expect(h.calls.every(([,method])=>method==='GET')).toBe(true);
  h.page.onHide();
});

// Test the real family-entry handoff and child-profile component together; the
// old callback is saved only to verify a stale response cannot withdraw the new entry.
it('child-name recovery expiry withdraws only its actual ordinary host session and restores approved sign-in', async () => {
  const {createFamilyEntryHost}=await import('../../apps/miniprogram/family-entry-host');
  const {createTransport}=await import('../../apps/miniprogram/transport/index');
  const {account,family,token}=await import('./fixtures.mjs');
  const host=createFamilyEntryHost();vi.stubGlobal('getApp',()=>host);
  let panelDef,hostDef;
  vi.stubGlobal('Component',v=>panelDef=v);
  await import('../../apps/miniprogram/pages/child-profile/index');
  vi.stubGlobal('Page',v=>hostDef=v);
  await import('../../apps/miniprogram/pages/family-entry/index');
  let page;
  const callbacks=[], calls=[];
  const panel={...panelDef.methods,data:structuredClone(panelDef.data),setData(delta){const previous=this.data.stage;Object.assign(this.data,delta);
    if(previous!==this.data.stage)panelDef.observers.stage.call(this,this.data.stage);},
    triggerEvent(name,detail){if(name==='panelstate')page.minePanelChanged({currentTarget:{dataset:{panel:'child'}},detail});},
    bindSessionExpiry(callback){callbacks.push(callback);panelDef.methods.bindSessionExpiry.call(this,callback);}
  };
  page={...hostDef,data:structuredClone(hostDef.data),selectComponent(id){return id==='#child-profile'?panel:undefined;},
    setData(delta,done){Object.assign(this.data,delta);done?.();}};
  const transport=createTransport({baseUrl:'https://fixture.invalid',platform:{request(options){
    const p=new URL(options.url).pathname;
    calls.push({path:p,bearer:options.header.Authorization});
    const [statusCode,data]=p==='/api/v1/service-entry'?[200,service]
      :p==='/api/v1/me'?[200,{account:{id:account,createdAt:date,status:'ACTIVE'},person:{id:person,createdAt:date,profile:{ageBand:'ADULT',minorMode:false,verifiedSource:'SELF_STATEMENT'}}}]
      :p==='/api/v1/families/current'?[200,{id:family,createdAt:date,isManager:true}]
      :p==='/api/v1/cases'?[200,{items:[]}]
      :p==='/api/v1/compliance/profile'?[200,{personId:person,ageBand:'ADULT',minorMode:false,verifiedSource:'SELF_STATEMENT',effectiveAt:date}]
      :p.endsWith('/own-observed-member-names')?[401,{code:'UNAUTHENTICATED',message:'synthetic'}]
      :[404,{code:'NOT_FOUND',message:'synthetic'}];
    queueMicrotask(()=>options.success({statusCode,data:JSON.stringify(data),header:{'content-type':'application/json','cache-control':'private, no-store'}}));
    return{abort(){}};
  }}});
  const approval={ordinaryWechatLogin:'APPROVED_ACCOUNT_CREATION_OR_REUSE'};
  const old={kind:'session',source:'ordinary',apiOrigin:'https://fixture.invalid',
    context:{...testReadContext},expiresAt:Date.now()+60000,reentryApproval:approval};
  host.provideFamilyEntry(old);page.runtimeEntry=old;
  page.connectJourney(transport,old.context);await vi.waitFor(()=>expect(page.data.entry.kind).toBe('no-current'));
  page.selectSection({currentTarget:{dataset:{section:'mine'}}});await vi.waitFor(()=>expect(panel.data.stage).toBe('closed'));
  expect(callbacks.length).toBeGreaterThan(0);
  const oldExpiry=callbacks.at(-1);
  await panel.openOwnObservedNames();
  expect(host.readFamilyEntry()).toEqual({kind:'sign-in',apiOrigin:old.apiOrigin,approval});
  expect(page.connectedContext).toBeUndefined();expect(panel.data.ownNames).toEqual([]);
  const next={...old,context:{...old.context,bearerToken:'fresh-synthetic'}};
  host.provideFamilyEntry(next);page.runtimeEntry=next;
  page.connectJourney(transport,next.context);await vi.waitFor(()=>expect(page.data.entry.kind).toBe('no-current'));
  oldExpiry();expect(host.readFamilyEntry()).toBe(next);
  expect(page.connectedContext).toBe(next.context);
  expect(calls.filter(x=>x.path.endsWith('/own-observed-member-names'))).toEqual([{path:'/api/v1/families/'+family+'/own-observed-member-names',bearer:'Bearer '+token}]);
  page.onHide();
});
