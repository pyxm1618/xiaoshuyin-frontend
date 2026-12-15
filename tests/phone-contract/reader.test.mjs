import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { readContractSupervision } from '../../apps/miniprogram/pages/phone-contract-preparation/tools';
import { readPhoneContractFaq } from '../../apps/miniprogram/pages/phone-contract/faq';
import { assessmentNode, assessmentScene } from '../family-entry/assessment-fixtures.mjs';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { caseId, date, family, overview, person, scenario, testReadContext, token } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { readPhoneContractVersions } from '../../apps/miniprogram/pages/phone-contract/reader';

const versionsPath = '/api/v1/cases/' + caseId + '/digital-use/contract/current/versions';
const locator = { caseId, version: overview.version };
const context = testReadContext;
const readOnlyContext = { ...context, readOnly: true, phoneContractRead: true };
const pending = { state: 'PENDING' };
const version = {
  id: 'f0000000-0000-4000-8000-000000000008', familyId: family, caseId,
  version: 1, draftRevision: 2, status: 'ACTIVE', reviewState: 'CURRENT',
  adultPartyPersonId: person, childPartyPersonId: 'f0000000-0000-4000-8000-000000000005',
  childParticipationId: null, sourceTemplateVersion: 'synthetic', dependencyRefs: [],
  parentConfirmation: null, childConfirmation: null, supersedesId: null,
  updateReason: null, updateTrigger: null, createdByPersonId: person, createdAt: date, updatedAt: date,
  activatedAt: date, supersededAt: null, pausedAt: null,
  terms: { purpose: pending, phoneUseRules: { state: 'VALUE', value: '演练正文，第一版' }, executionPeriod: pending,
    parentSupportMeasures: pending, supervisionMeasures: pending, incentives: pending, breachResponsibilities: pending },
};
const draft = { ...version, id: 'f0000000-0000-4000-8000-000000000009', version: 2, draftRevision: 1,
  status: 'PENDING_CONFIRMATION', activatedAt: null,
  terms: { ...version.terms, phoneUseRules: { state: 'VALUE', value: '演练正文，第二版' } } };
const get = async response => {
  const { transport, calls } = scenario({ [versionsPath]: response });
  const result = await readPhoneContractVersions(transport, context, locator);
  expect(calls.map(([, method]) => method)).toEqual(['GET', 'GET', 'GET', 'GET']);
  return result;
};

describe('read-only phone contract return', () => {
  it('keeps the effective version and pending revision separately readable, observing current execution', async () => {
    const result = await get([200, {
      activeVersion: { contract: version, execution: { status: 'BLOCKED', reasonCode: 'CASE_NOT_OPEN' } },
      openRevision: draft,
    }]);
    expect(result).toMatchObject({ kind: 'available', active: { version: 1, revision: 2, blocked: true },
      open: { version: 2, revision: 1, pendingConfirmation: true } });
    expect(result.active.terms).toContainEqual({ label: '手机使用细则', value: '演练正文，第一版' });
    expect(result.open.terms).toContainEqual({ label: '手机使用细则', value: '演练正文，第二版' });
  });

  it('keeps no effective version distinct from a pending first version', async () => {
    expect(await get([200, { activeVersion: null, openRevision: draft }]))
      .toMatchObject({ kind: 'available', active: null, open: { version: 2 } });
    expect(await get([200, { activeVersion: null, openRevision: null }]))
      .toEqual({ kind: 'available', active: null, open: null });
  });

  it.each([[403, 'NOT_FAMILY_MANAGER'], [404, 'PHONE_USE_CONTRACT_NOT_FOUND']])(
    'suppresses details when the server returns %i', async (status, code) => {
      expect(await get([status, { code, message: 'synthetic' }])).toEqual({ kind: 'unavailable' });
    },
  );

  it('does not contact the contract endpoint in an explicitly limited session', async () => {
    const { transport, calls } = scenario();
    expect(await readPhoneContractVersions(transport, { ...testReadContext, readOnly: true }, locator)).toEqual({ kind: 'unavailable' });
    expect(calls).toEqual([]);
  });
});

it('rechecks the selected version, clears on hide, and returns from another surface without writes', async () => {
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  try {
    await import('../../apps/miniprogram/pages/phone-contract/index');
    const replies = { [versionsPath]: [200, {
      activeVersion: { contract: version, execution: { status: 'EXECUTABLE' } }, openRevision: draft,
    }] };
    const { transport, calls } = scenario(replies);
    const panel = {
      ...registration.methods,
      data: registration.data,
      setData(update) { this.data = { ...this.data, ...update }; },
    };
    panel.configure(transport, context, locator);
    await panel.loadVersions();
    await panel.loadVersions({ slot: 'active', version: 1, revision: 2 });
    expect(panel.data.expanded).toBe('active');
    registration.pageLifetimes.hide.call(panel);
    expect(panel.data).toMatchObject({ view: { kind: 'hidden' }, expanded: '', reviewStatus: '', signStatus: '' });

    panel.configure(transport, context, locator);
    replies[versionsPath] = [404, { code: 'PHONE_USE_CONTRACT_NOT_FOUND', message: 'isolated' }];
    await panel.loadVersions();
    expect(panel.data).toMatchObject({ view: { kind: 'unavailable' }, expanded: '', reviewStatus: '', signStatus: '' });
    expect(calls.filter(([path]) => path === versionsPath)).toHaveLength(3);
    expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

const needsReview = { ...version, reviewState: 'NEEDS_REVIEW', updatedAt: '2026-12-10T00:00:00.000Z' };
const executionBlocked = { status: 'BLOCKED', reasonCode: 'PHONE_USE_CONTRACT_STALE_REVISION' };
const reviewPath = '/api/v1/cases/' + caseId + '/digital-use/contract/1/review';

async function mountReviewPanel({ initial = needsReview, before = initial, after = version,
  receipt = version, connectionLost = false, readOnly = false } = {}) {
  let registration;
  vi.resetModules();
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/phone-contract/index');
  const { transport: fallback } = scenario({ '/api/v1/cases': [200, {
    items: [{ ...overview, status: 'OPEN', phase: 'REVIEW' }],
  }] });
  let reads = 0;
  const posts = [];
  const contractTransport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      queueMicrotask(() => {
        if (path === reviewPath && connectionLost) {
          posts.push(options);
          options.fail({ errMsg: 'request:fail connection lost' });
          return;
        }
        const contract = [initial, initial, before, after][reads] ?? after;
        const payload = path === reviewPath ? receipt : {
          activeVersion: { contract, execution: contract.reviewState === 'CURRENT'
            ? { status: 'EXECUTABLE' } : executionBlocked }, openRevision: draft,
        };
        if (path === reviewPath) posts.push(options);
        else if (path === versionsPath) reads++;
        else throw new Error(path);
        options.success({ statusCode: 200, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } });
      });
      return { abort() {} };
    },
  } });
  const transport = { request(path, method, options) {
    const selected = path.includes('/digital-use/contract/') ? contractTransport : fallback;
    return selected.request(path, method, options);
  } };
  const panel = {
    ...registration.methods, data: registration.data,
    setData(update) { this.data = { ...this.data, ...update }; },
  };
  panel.configure(transport, readOnly ? readOnlyContext : context, locator);
  await panel.loadVersions();
  await panel.loadVersions({ slot: 'active', version: 1, revision: 2 });
  return { panel, posts };
}

describe('same-version phone agreement review', () => {
  it('reads the exact original terms without offering or writing a review using read-only permission', async () => {
    try {
      const { panel, posts } = await mountReviewPanel({ readOnly: true });
      expect(panel.data.view.active).toMatchObject({ version: 1, revision: 2, needsReview: true,
        reviewUpdatedAt: null, terms: expect.arrayContaining([{ label: '手机使用细则', value: '演练正文，第一版' }]) });
      panel.openReview();
      expect(panel.data.reviewStatus).toBe('');
      await panel.submitReview();
      expect(posts).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('requires an explicit confirmation and writes only the displayed revision and timestamp', async () => {
    try {
      const { panel, posts } = await mountReviewPanel();
      await panel.submitReview();
      expect(posts).toHaveLength(0);
      panel.openReview();
      expect(panel.data.reviewStatus).toBe('confirm');
      await Promise.all([panel.submitReview(), panel.submitReview()]);
      expect(posts).toHaveLength(1);
      expect(posts[0].header).toMatchObject({ Authorization: 'Bearer ' + token, 'Idempotency-Key': '0'.repeat(32) });
      expect(JSON.parse(posts[0].data)).toEqual({
        expectedCaseVersion: locator.version, expectedDraftRevision: 2,
        expectedUpdatedAt: needsReview.updatedAt, outcome: 'NO_MATERIAL_CHANGE',
      });
      expect(panel.data.reviewStatus).toBe('verified');
      expect(panel.data.view).toMatchObject({ active: { version: 1, needsReview: false }, open: { version: 2 } });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('does not let the current adult review another adult’s contract', async () => {
    try {
      const { panel, posts } = await mountReviewPanel({
        initial: { ...needsReview, adultPartyPersonId: version.childPartyPersonId },
      });
      panel.openReview();
      await panel.submitReview();
      expect(panel.data.reviewStatus).not.toBe('confirm');
      expect(posts).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('requires a new confirmation if the same revision changed after being displayed', async () => {
    try {
      const { panel, posts } = await mountReviewPanel({
        before: { ...needsReview, updatedAt: '2026-12-10T00:01:00Z' },
      });
      panel.openReview();
      await panel.submitReview();
      expect(posts).toHaveLength(0);
      expect(panel.data.reviewStatus).toBe('changed');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reads the server’s current status after losing the receipt without attributing the change', async () => {
    try {
      const { panel, posts } = await mountReviewPanel({ connectionLost: true });
      panel.openReview();
      await panel.submitReview();
      expect(posts).toHaveLength(1);
      expect(panel.data.reviewStatus).toBe('unconfirmed');
      expect(panel.data.view.active.needsReview).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

const editPath = '/api/v1/cases/' + caseId + '/digital-use/contract/drafts/2';
const signPath = '/api/v1/cases/' + caseId + '/digital-use/contract/2/confirm';
const unsigned = { ...draft, status: 'DRAFT' };
const adultSigned = { ...draft, parentConfirmation: {
  kind: 'ADULT', accountId: context.accountId, personId: person, draftRevision: draft.draftRevision,
  confirmedAt: date, authorizationAction: 'CASE_RESPOND_ASSESSMENT_SCENE',
} };
const childSigned = {
  ...draft, childParticipationId: 'f0000000-0000-4000-8000-00000000000a',
  childConfirmation: {
    kind: 'CHILD', accountId: 'f0000000-0000-4000-8000-00000000000b',
    personId: draft.childPartyPersonId, draftRevision: draft.draftRevision, confirmedAt: date,
    authorizationAction: 'PHONE_USE_CONTRACT_CONFIRM_SELF', participationId: 'f0000000-0000-4000-8000-00000000000a',
  },
};
const signedActive = { ...childSigned, parentConfirmation: adultSigned.parentConfirmation, status: 'ACTIVE', activatedAt: date };
async function mountSignPanel({ initial = unsigned, before = initial, after = adultSigned, receipt = after,
  readOnly = false, isManager = true, caseVersion = locator.version, extraReplies = {}, caseStatus = 'OPEN', connectionLost = false,
  active = version } = {}) {
  let registration;
  vi.resetModules();
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/phone-contract/index');
  const { transport: fallback } = scenario({ ...extraReplies, '/api/v1/cases': [200, {
    items: [{ ...overview, version: caseVersion, status: caseStatus, phase: 'REVIEW' }],
  }], '/api/v1/families/current': [200, { id: family, isManager, createdAt: date }] });
  let reads = 0;
  const posts = [];
  const contractTransport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      if (options.method !== 'GET') posts.push([path, options]);
      queueMicrotask(() => {
        if (path === signPath && connectionLost) {
          options.fail({ errMsg: 'request:fail connection lost' });
          return;
        }
        const current = [initial, initial, before, after][reads] ?? after;
        const activeContract = current.status === 'ACTIVE' ? current : active;
        const payload = path === signPath || options.method === 'PATCH' ? receipt : {
          activeVersion: activeContract ? { contract: activeContract, execution: { status: 'EXECUTABLE' } } : null,
          openRevision: current.status === 'ACTIVE' ? null : current,
        };
        if (path === versionsPath) reads++;
        options.success({ statusCode: 200, data: JSON.stringify(payload), header: { 'content-type': 'application/json' } });
      });
      return { abort() {} };
    },
  } });
  const panel = {
    ...registration.methods, data: registration.data, triggerEvent: vi.fn(),
    setData(update) { this.data = { ...this.data, ...update }; },
  };
  panel.configure({ request(path, method, options) {
    const selected = path.includes('/digital-use/contract/') ? contractTransport : fallback;
    return selected.request(path, method, options);
  } }, readOnly ? readOnlyContext : context, locator);
  await panel.loadVersions();
  return { panel, posts, hide: () => registration.pageLifetimes.hide.call(panel) };
}
const openDraft = panel => panel.loadVersions({ slot: 'open', version: draft.version, revision: draft.draftRevision });

describe('adult signs only their exact open phone agreement', () => {
  it('requires reading and explicit assent, then records only the adult signature', async () => {
    try {
      const { panel, posts } = await mountSignPanel();
      panel.openSign();
      await panel.submitSign();
      expect(posts).toHaveLength(0);
      await openDraft(panel);
      panel.openSign();
      expect(panel.data.signStatus).toBe('confirm');
      await Promise.all([panel.submitSign(), panel.submitSign()]);
      expect(posts).toHaveLength(1);
      const [[path, post]] = posts;
      expect(path).toBe(signPath);
      expect(post.header).toMatchObject({ Authorization: 'Bearer ' + token, 'Idempotency-Key': '0'.repeat(32) });
      expect(JSON.parse(post.data)).toEqual({ expectedCaseVersion: locator.version, expectedDraftRevision: 1 });
      expect(panel.data.signStatus).toBe('verified');
      expect(panel.data.view).toMatchObject({ active: { version: 1 }, open: { version: 2, signature: 'waiting' } });
    } finally { vi.unstubAllGlobals(); }
  });

  it('shows activation only from a current ACTIVE readback with both exact signatures', async () => {
    try {
      const { panel, posts } = await mountSignPanel({ initial: childSigned, after: signedActive });
      await openDraft(panel);
      panel.openSign();
      await panel.submitSign();
      expect(posts).toHaveLength(1);
      expect(panel.data.signStatus).toBe('verified');
      expect(panel.data.view).toMatchObject({ active: { version: 2, signature: 'active' }, open: null });
    } finally { vi.unstubAllGlobals(); }
  });

  it.each([
    ['read-only', { readOnly: true }],
    ['non-party', { initial: { ...unsigned, adultPartyPersonId: draft.childPartyPersonId } }],
    ['safety hold', { caseStatus: 'SAFETY_HOLD' }],
    ['stale Case', { caseVersion: locator.version + 1 }],
    ['loss of family manager role', { isManager: false }],
    ['no concrete action', { initial: { ...unsigned, terms: { ...unsigned.terms, phoneUseRules: pending } } }],
    ['already signed', { initial: adultSigned }],
    ['needs review', { initial: { ...unsigned, reviewState: 'NEEDS_REVIEW' } }],
  ])('does not write for %s', async (_condition, input) => {
    try {
      const { panel, posts } = await mountSignPanel(input);
      await openDraft(panel);
      panel.openSign();
      await panel.submitSign();
      expect(panel.data.signStatus).toBe('');
      expect(posts).toHaveLength(0);
    } finally { vi.unstubAllGlobals(); }
  });

  it('requires reading the fresh revision and a new assent after the presented terms change', async () => {
    try {
      const { panel, posts } = await mountSignPanel({ before: { ...unsigned, draftRevision: 2 } });
      await openDraft(panel);
      panel.openSign();
      await panel.submitSign();
      expect(posts).toHaveLength(0);
      expect(panel.data.signStatus).toBe('changed');
      expect(panel.data.view.open).toMatchObject({ revision: 2, signature: 'available' });
    } finally { vi.unstubAllGlobals(); }
  });

  it('stops before POST when the page closes during revalidation', async () => {
    try {
      const { panel, posts, hide } = await mountSignPanel();
      await openDraft(panel);
      panel.openSign();
      const submission = panel.submitSign();
      hide();
      await submission;
      expect(posts).toHaveLength(0);
      expect(panel.data.view.kind).toBe('hidden');
    } finally { vi.unstubAllGlobals(); }
  });

  it('reads back the current status after a lost response and never sends after hide', async () => {
    try {
      const { panel, posts, hide } = await mountSignPanel({ connectionLost: true });
      await openDraft(panel);
      panel.openSign();
      await panel.submitSign();
      expect(posts).toHaveLength(1);
      expect(panel.data.signStatus).toBe('unconfirmed');
      expect(panel.data.view.open.signature).toBe('waiting');
      hide();
      panel.openSign();
      await panel.submitSign();
      expect(posts).toHaveLength(1);
      expect(panel.data.signStatus).toBe('');
    } finally { vi.unstubAllGlobals(); }
  });
});

const revisePath = '/api/v1/cases/' + caseId + '/digital-use/contract/1/revise';
const proposed = {
  ...unsigned, supersedesId: version.id, terms: version.terms,
  updateTrigger: 'NEW_PROBLEM', updateReason: '周末使用方式需要商量。',
};

async function mountRevisePanel({ readOnly = false, competingDraft = false, after = proposed } = {}) {
  let registration;
  vi.resetModules();
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).buffer }) });
  await import('../../apps/miniprogram/pages/phone-contract/index');
  const { transport: fallback } = scenario({ '/api/v1/cases': [200, {
    items: [{ ...overview, status: 'OPEN', phase: 'EXECUTION' }],
  }] });
  let reads = 0;
  const posts = [];
  const contractTransport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      const write = options.method === 'POST';
      if (write) posts.push([path, options]);
      else reads++;
      const openRevision = reads > 3 ? after : reads === 3 && competingDraft ? proposed : null;
      queueMicrotask(() => options.success({
        statusCode: write ? 201 : 200,
        data: JSON.stringify(write ? proposed : {
          activeVersion: { contract: version, execution: { status: 'EXECUTABLE' } }, openRevision,
        }),
        header: { 'content-type': 'application/json' },
      }));
      return { abort() {} };
    },
  } });
  const transport = { request(path, method, options) {
    return (path.includes('/digital-use/contract/') ? contractTransport : fallback).request(path, method, options);
  } };
  const panel = {
    ...registration.methods, data: registration.data,
    setData(update) { this.data = { ...this.data, ...update }; },
  };
  panel.configure(transport, readOnly ? readOnlyContext : context, locator);
  await panel.loadVersions();
  await panel.loadVersions({ slot: 'active', version: 1, revision: 2 });
  return { panel, posts };
}
function fillRevision(panel) {
  panel.openRevise();
  panel.selectRevisionTrigger({ currentTarget: { dataset: { trigger: 'NEW_PROBLEM' } } });
  panel.writeRevisionReason({ detail: { value: proposed.updateReason } });
}

describe('propose a replacement phone agreement without changing the current version', () => {
  it('requires a real reason and reads back the original active and its new unsigned draft', async () => {
    try {
      const { panel, posts } = await mountRevisePanel();
      panel.openRevise();
      await panel.submitRevision();
      expect(posts).toHaveLength(0);
      fillRevision(panel);
      await Promise.all([panel.submitRevision(), panel.submitRevision()]);
      expect(posts).toHaveLength(1);
      const [[path, post]] = posts;
      expect(path).toBe(revisePath);
      expect(post.header).toMatchObject({ Authorization: 'Bearer ' + token, 'Idempotency-Key': '0'.repeat(32) });
      expect(JSON.parse(post.data)).toEqual({
        expectedCaseVersion: locator.version, expectedActiveDraftRevision: version.draftRevision,
        updateTrigger: 'NEW_PROBLEM', updateReason: proposed.updateReason,
      });
      expect(panel.data.revisionStatus).toBe('verified');
      expect(panel.data.view).toMatchObject({ active: { version: 1 }, open: { version: 2, pendingConfirmation: false } });
    } finally { vi.unstubAllGlobals(); }
  });

  it.each([
    ['read-only', { readOnly: true }, ''],
    ['a newer open draft', { competingDraft: true }, 'changed'],
  ])('writes nothing with %s', async (_condition, input, status) => {
    try {
      const { panel, posts } = await mountRevisePanel(input);
      fillRevision(panel);
      await panel.submitRevision();
      expect(posts).toHaveLength(0);
      expect(panel.data.revisionStatus).toBe(status);
    } finally { vi.unstubAllGlobals(); }
  });

  it('keeps the result unconfirmed if the readback draft does not match the receipt', async () => {
    try {
      const { panel, posts } = await mountRevisePanel({ after: { ...proposed, id: childSigned.childParticipationId } });
      fillRevision(panel);
      await panel.submitRevision();
      expect(posts).toHaveLength(1);
      expect(panel.data.revisionStatus).toBe('unconfirmed');
    } finally { vi.unstubAllGlobals(); }
  });
});

const editInput = '吃饭时我也把手机放在客厅。';
const editInitial = { ...unsigned, dependencyRefs: [{ type: 'CONSENT', id: childSigned.childParticipationId }] };
const edited = {
  ...editInitial, draftRevision: 2,
  terms: { ...editInitial.terms, parentSupportMeasures: { state: 'VALUE', value: editInput } },
};

describe('edit the adult’s support measure in the current authorized draft', () => {
  it('keeps all other terms and dependencies and displays the new unsigned revision after reading it back', async () => {
    try {
      const { panel, posts } = await mountSignPanel({ initial: editInitial, after: edited });
      await openDraft(panel);
      panel.openTermEdit();
      expect(panel.data.editStatus).toBe('confirm');
      await panel.saveTerm();
      expect(posts).toHaveLength(0);
      panel.chooseTermState({ detail: { value: 'VALUE' } });
      panel.writeTermInput({ detail: { value: editInput } });
      await panel.saveTerm();
      expect(posts).toHaveLength(1);
      const [[path, patch]] = posts;
      expect(path).toBe(editPath);
      expect(patch.method).toBe('PATCH');
      expect(patch.header).toMatchObject({ Authorization: 'Bearer ' + token, 'Idempotency-Key': '0'.repeat(32) });
      expect(JSON.parse(patch.data)).toEqual({
        expectedCaseVersion: locator.version, expectedDraftRevision: 1,
        dependencyRefs: editInitial.dependencyRefs, terms: edited.terms,
      });
      expect(panel.data.editStatus).toBe('verified');
      expect(panel.data.view.open).toMatchObject({ version: 2, revision: 2, signature: 'available' });
      expect(panel.data.view.open.terms).toContainEqual({ label: '家长配合措施', value: editInput });
    } finally { vi.unstubAllGlobals(); }
  });

  it.each([
    ['read-only', { readOnly: true }, ''],
    ['a pending signature', { initial: childSigned }, ''],
    ['an intervening update', { before: edited }, 'changed'],
  ])('sends no update with %s', async (_condition, options, status) => {
    try {
      const { panel, posts } = await mountSignPanel({ initial: editInitial, ...options });
      await openDraft(panel);
      panel.openTermEdit();
      panel.chooseTermState({ detail: { value: 'VALUE' } });
      panel.writeTermInput({ detail: { value: editInput } });
      await panel.saveTerm();
      expect(panel.data.editStatus).toBe(status);
      expect(posts).toHaveLength(0);
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('set the disposition of a term in an unsigned draft', () => {
  const notApplicable = { state: 'NOT_APPLICABLE', reason: '先不单独约定这项。' };
  const value = { state: 'VALUE', value: '晚饭后再一起使用手机。' };
  const rule = { currentTarget: { dataset: { field: 'phoneUseRules' } } };
  it.each([
    [2, value, notApplicable, '不适用：先不单独约定这项。', null],
    [2, notApplicable, pending, '待填写', null],
    [1, pending, value, value.value, 'available'],
  ])('preserves the other terms while editing a version %s draft from %j to %j', async (draftVersion, previous, next, label, signature) => {
    const initial = { ...editInitial, version: draftVersion, terms: { ...editInitial.terms,
      purpose: { state: 'VALUE', value: '共同讨论' },
      executionPeriod: { state: 'NOT_APPLICABLE', reason: '执行周期待双方另议' },
      phoneUseRules: previous,
    } };
    const after = { ...initial, draftRevision: initial.draftRevision + 1, terms: { ...initial.terms, phoneUseRules: next } };
    try {
      const { panel, posts } = await mountSignPanel({ initial, after, active: draftVersion === 1 ? null : version });
      await panel.loadVersions({ slot: 'open', version: draftVersion, revision: initial.draftRevision });
      panel.openTermEdit(rule);
      expect(panel.data.draftTermState).toBe(previous.state);
      expect(panel.data.draftTermReason).toBe(previous.state === 'NOT_APPLICABLE' ? previous.reason : '');
      await panel.saveTerm();
      expect(posts).toHaveLength(0);
      panel.chooseTermState({ detail: { value: next.state } });
      if (next.state === 'NOT_APPLICABLE') {
        panel.writeTermInput({ detail: { value: '   ' } });
        await panel.saveTerm();
        expect(posts).toHaveLength(0);
        panel.writeTermInput({ detail: { value: '甲'.repeat(2001) } });
        expect(panel.data.draftTermCanSave).toBe(false);
        await panel.saveTerm();
        expect(posts).toHaveLength(0);
        panel.writeTermInput({ detail: { value: ' ' + next.reason + ' ' } });
      }
      if (next.state === 'VALUE') panel.writeTermInput({ detail: { value: next.value } });
      await panel.saveTerm();
      expect(posts).toHaveLength(1);
      const [[path, patch]] = posts;
      expect(path).toBe(editPath.replace(/2$/, String(draftVersion)));
      expect(patch.method).toBe('PATCH');
      expect(JSON.parse(patch.data)).toEqual({ expectedCaseVersion: locator.version, expectedDraftRevision: initial.draftRevision,
        dependencyRefs: initial.dependencyRefs, terms: after.terms });
      expect(panel.data.editStatus).toBe('verified');
      expect(panel.data.view.open).toMatchObject({ version: draftVersion, revision: after.draftRevision, signature,
        pendingConfirmation: false });
      expect(panel.data.view.open.terms).toContainEqual({ label: '手机使用细则', value: label });
      expect(panel.data.view.active?.revision ?? null).toBe(draftVersion === 1 ? null : version.draftRevision);
    } finally { vi.unstubAllGlobals(); }
  });

  it('does not attribute the edit to this save if the receipt contains a different reason', async () => {
    const after = { ...editInitial, draftRevision: 2, terms: { ...editInitial.terms, phoneUseRules: notApplicable } };
    const receipt = { ...after, terms: { ...after.terms, phoneUseRules: { ...notApplicable, reason: '不同理由' } } };
    try {
      const { panel, posts } = await mountSignPanel({ initial: editInitial, after, receipt });
      await openDraft(panel);
      panel.openTermEdit(rule);
      panel.chooseTermState({ detail: { value: 'NOT_APPLICABLE' } });
      panel.writeTermInput({ detail: { value: notApplicable.reason } });
      await panel.saveTerm();
      expect(posts).toHaveLength(1);
      expect(panel.data.editStatus).toBe('unconfirmed');
    } finally { vi.unstubAllGlobals(); }
  });
});

it('displays approved FAQ only for the same current active version and with a read-only sequence', async () => {
  const faqPath = '/api/v1/cases/' + caseId + '/digital-use/contract/faq';
  const result = {
    meta: { approved: true, contentVersion: 'faq-synthetic-v1', sourceBlob: '0123456789012345678901234567890123456789' },
    contract: { id: version.id, version: version.version, status: 'ACTIVE' },
    topics: ['在家执行'], sourceText: '整段合成帮助正文。',
  };
  const replies = { [faqPath]: [200, result], [versionsPath]: [200, {
    activeVersion: { contract: version, execution: { status: 'EXECUTABLE' } }, openRevision: draft,
  }] };
  const { transport, calls } = scenario(replies);
  const signal = createRequestOwner().signal;
  const selected = { id: version.id, version: version.version, revision: version.draftRevision };
  expect(await readPhoneContractFaq(transport, context, locator, selected, signal)).toEqual({
    kind: 'available', version: result.meta.contentVersion, topics: result.topics, sourceText: result.sourceText,
  });
  expect(calls.filter(([path]) => path === faqPath)).toHaveLength(1);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  replies[faqPath] = [200, { ...result, contract: { ...result.contract, id: draft.id } }];
  expect(await readPhoneContractFaq(transport, context, locator, selected, signal)).toEqual({ kind: 'unavailable' });
});

it('edits a shared draft rule as the current adult party while the explicit read-only session cannot write', async () => {
  const next = { ...editInitial, draftRevision: 2, terms: { ...editInitial.terms,
    phoneUseRules: { state: 'VALUE', value: '共同待确认的草案调整。' } } };
  const chooseRule = { currentTarget: { dataset: { field: 'phoneUseRules' } } };
  try {
    const limited = await mountSignPanel({ readOnly: true, initial: editInitial });
    await openDraft(limited.panel);
    limited.panel.openTermEdit(chooseRule);
    await limited.panel.saveTerm();
    expect(limited.posts).toHaveLength(0);
    const joint = await mountSignPanel({ initial: editInitial, after: next });
    await openDraft(joint.panel);
    expect(joint.panel.data.view.open.editableTerms).toHaveLength(7);
    joint.panel.openTermEdit(chooseRule);
    joint.panel.writeTermInput({ detail: { value: next.terms.phoneUseRules.value } });
    await joint.panel.saveTerm();
    expect(joint.posts).toHaveLength(1);
    expect(JSON.parse(joint.posts[0][1].data).terms).toEqual(next.terms);
    expect(joint.panel.data.editStatus).toBe('verified');
    expect(joint.panel.data.view.open).toMatchObject({ revision: 2, signature: 'available', editableTerms: Array(7).fill(expect.any(Object)) });
  } finally { vi.unstubAllGlobals(); }
});

it('explicitly defers a signature and uses the in-scope alliance navigation without writing', async () => {
  const names = { nodeCode: 'A4010', sourceNodeCode: 'A4010' };
  const { panel, posts } = await mountSignPanel({ extraReplies: {
    ['/api/v1/cases/' + caseId + '/scene/nodes/A4010']: [200, { ...assessmentNode,
      node: { ...assessmentNode.node, ...names },
      content: { ...assessmentNode.content, nodeCode: 'A4010', navigation: {
        nodeCode: 'A3000', label: '继续家庭使用手机联盟',
      } },
      activeNodes: [{ ...assessmentNode.node, nodeCode: 'A3000', sourceNodeCode: 'A3000' }],
    }],
  } });
  try {
    await openDraft(panel);
    panel.openSign();
    await panel.deferSign();
    expect(posts).toHaveLength(0);
    expect(panel.triggerEvent).toHaveBeenCalledWith('returntoalliance');
    expect(panel.data.expanded).toBe('');
    expect(panel.data.view.open).toMatchObject({ version: 2, signature: 'available' });
  } finally { vi.unstubAllGlobals(); }
});


it('requires the exact active agreement and a reachable A4006 for its subject', async () => {
  const nodeCode = 'A4006';
  const nodePath = '/api/v1/cases/' + caseId + '/scene/nodes/' + nodeCode;
  const current = { ...overview, status: 'OPEN', phase: 'EXECUTION' };
  const node = { ...assessmentNode, caseId, caseVersion: locator.version, targetPersonId: version.childPartyPersonId,
    node: { ...assessmentNode.node, nodeCode, sourceNodeCode: nodeCode, status: 'AVAILABLE' },
    reachableNodes: [{ ...assessmentNode.reachableNodes[0], nodeCode, sourceNodeCode: nodeCode }],
  };
  const selected = { id: version.id, version: version.version, revision: version.draftRevision };
  const replies = {
    '/api/v1/cases': [200, { items: [current] }],
    [versionsPath]: [200, { activeVersion: { contract: version, execution: { status: 'EXECUTABLE' } }, openRevision: null }],
    [nodePath]: [200, node],
  };
  const { transport, calls } = scenario(replies);
  const read = () => readContractSupervision(transport, context, locator, selected, createRequestOwner().signal);
  expect(await read()).toMatchObject({ kind: 'ready', code: nodeCode });
  replies[nodePath] = [200, { ...node, reachableNodes: [] }];
  expect(await read()).toEqual({ kind: 'unavailable' });
  replies[versionsPath][1].activeVersion.contract = { ...version, id: draft.id };
  const start = calls.length;
  expect(await read()).toEqual({ kind: 'unavailable' });
  expect(calls.slice(start).some(([path]) => path === nodePath)).toBe(false);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

const feedbackCode = 'A4011';
const feedbackRoute = '/api/v1/cases/' + caseId + '/scene/nodes/A4011';
const feedbackRef = { contractVersionId: signedActive.id, contractVersion: signedActive.version };
const feedbackItem = { id: version.id, note: '一起试了一次', recordedAt: date };
async function mountFeedback(settings = {}) {
  let registration;
  vi.resetModules();
  vi.stubGlobal('Component', options => { registration = options; });
  let keyNumber = 0;
  vi.stubGlobal('wx', { getRandomValues: ({ success }) => success({ randomValues: new Uint8Array(16).fill(++keyNumber).buffer }) });
  await import('../../apps/miniprogram/pages/phone-contract/index');
  const state = { active: signedActive, items: [], ...settings };
  const node = { ...assessmentNode.node, nodeCode: feedbackCode, sourceNodeCode: feedbackCode };
  const shared = { targetPersonId: signedActive.childPartyPersonId, activeNodes: [node],
    reachableNodes: [{ ...assessmentNode.reachableNodes[0], nodeCode: feedbackCode, sourceNodeCode: feedbackCode }] };
  const calls = [];
  const transport = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const url = new URL(options.url);
      calls.push(options);
      queueMicrotask(() => {
        const respond = (data, statusCode = 200, header = {}) => options.success({
          data: JSON.stringify(data), statusCode, header: { 'content-type': 'application/json', ...header } });
        if (url.pathname === versionsPath) {
          if (state.versionsOffline) return options.fail({ errMsg: 'request:fail connection lost' });
          respond({ activeVersion: { contract: state.active, execution: { status: 'EXECUTABLE' } }, openRevision: state.open ?? null });
        } else if (url.pathname === feedbackRoute && url.search) {
          const complete = () => respond({ ...feedbackRef, items: state.items }, 200,
            { 'Cache-Control': state.unsafe ? 'public' : 'private, no-store' });
          if (state.offline) options.fail({ errMsg: 'request:fail connection lost' });
          else if (state.delay) state.complete = complete;
          else complete();
        } else if (url.pathname === feedbackRoute) {
          respond({ ...assessmentNode, ...shared, node: { ...node, revision: state.revision ?? 1 },
            targetPersonId: state.target ?? shared.targetPersonId, content: { ...assessmentNode.content, nodeCode: feedbackCode } });
        } else if (url.pathname === feedbackRoute + '/responses') {
          state.items = [feedbackItem];
          if (state.disconnectAfterPost) state.versionsOffline = true;
          if (state.lost) options.fail({ errMsg: 'request:fail connection lost' });
          else if (state.conflict) respond({ code: 'STALE_NODE_REVISION', message: 'changed' }, 409);
          else respond({ ...assessmentScene, ...shared, currentNode: node, nodes: [node] });
        } else throw new Error(url.pathname);
      });
      return { abort() {} };
    },
  } });
  const replies = { '/api/v1/cases': [200, { items: [{ ...overview, status: 'OPEN', phase: 'EXECUTION' }] }],
    ['/api/v1/cases/' + caseId + '/scene/nodes/A4006']: [200, assessmentNode] };
  const { transport: fallback } = scenario(replies);
  const panel = { ...registration.methods, data: registration.data, setData(update) { this.data = { ...this.data, ...update }; } };
  async function enter() {
    panel.configure({ request(path, method, options) {
      return (path.includes('/contract/') || options.pathParams?.nodeCode === feedbackCode ? transport : fallback)
        .request(path, method, options);
    } }, settings.readOnly ? readOnlyContext : context, locator);
    panel.openVersions();
    await vi.waitFor(() => expect(panel.data.view.kind).toBe('available'));
    panel.openVersion({ currentTarget: { dataset: { slot: 'active' } } });
    await vi.waitFor(() => expect(panel.data.expanded).toBe('active'));
    await panel.openFeedback();
  }
  await enter();
  return { panel, calls, state, replies, enter, hide: () => registration.pageLifetimes.hide.call(panel),
    edit: (value = feedbackItem.note) => panel.editFeedback({ detail: { value } }),
    posts: () => calls.filter(call => call.method === 'POST') };
}

describe('A4011 signed adult feedback on the current version', () => {
  it('lets the adult just read or close and enables saving only after writing a note', async () => {
    const template = readFileSync(new URL('../../apps/miniprogram/pages/phone-contract/index.wxml', import.meta.url), 'utf8');
    const form = template.match(/<block wx:if="{{feedbackWritable}}">([\s\S]*?)<\/block>/)?.[1];
    expect(form).toContain('可以只查看，不用记录。想保存时，请写下内容，最多 4000 字。');
    expect(form).not.toContain('选填');
    expect(form).toMatch(/<textarea class="x-area [^"]*"[^>]*bindinput="editFeedback"/);
    expect(form).toMatch(/<button class="x-primary [^"]*x-disabled[^"]*" disabled="{{!feedbackValid}}" bindtap="submitFeedback"/);
    const { panel, edit, posts } = await mountFeedback();
    expect(panel.data.feedbackValid).toBe(false);
    edit('  ');
    expect(panel.data.feedbackValid).toBe(false);
    await panel.submitFeedback();
    edit('今天一起试了试');
    expect(panel.data.feedbackValid).toBe(true);
    panel.closeFeedback();
    expect(panel.data.history).toBe('closed');
    expect(posts()).toHaveLength(0);
  });

  it('opens voluntarily, keeps a parallel draft separate, verifies the receipt and reads back after reentry', async () => {
    const { panel, state, calls, edit, posts, enter, hide } = await mountFeedback({
      open: { ...draft, id: version.id, version: 3 } });
    expect(panel.data).toMatchObject({ history: 'ready', feedbackItems: [], feedbackWritable: true });
    expect(posts()).toHaveLength(0);
    expect(Object.fromEntries(new URL(calls.at(-1).url).searchParams)).toEqual({
      view: 'OWN_EXECUTION_FEEDBACK', contractVersionId: signedActive.id, contractVersion: '2' });
    for (const note of [' ', '字'.repeat(4001)]) {
      edit(note);
      await panel.submitFeedback();
      expect(posts()).toHaveLength(0);
    }
    edit('字'.repeat(4000));
    expect(panel.data.feedbackValid).toBe(true);
    edit();
    await Promise.all([panel.submitFeedback(), panel.submitFeedback()]);
    expect(posts()).toHaveLength(1);
    expect(JSON.parse(posts()[0].data)).toEqual({
      targetPersonId: state.active.childPartyPersonId, expectedCaseVersion: locator.version, expectedNodeRevision: 1,
      expectedScenePackageVersion: 'v1', response: { action: 'EXECUTION_FEEDBACK', ...feedbackRef, note: feedbackItem.note } });
    expect(panel.data).toMatchObject({ feedbackStatus: 'verified', feedbackItems: [feedbackItem], feedbackNote: '' });
    hide();
    expect(panel.data.feedbackItems).toEqual([]);
    await enter();
    expect(panel.data.feedbackItems).toEqual([feedbackItem]);
    expect(posts()).toHaveLength(1);
  });

  it('does not infer success from identical text, retries explicitly with the same key and exact body', async () => {
    const { panel, state, edit, posts } = await mountFeedback({ lost: true });
    edit();
    await panel.submitFeedback();
    expect(panel.data).toMatchObject({ feedbackStatus: 'unconfirmed', feedbackItems: [feedbackItem] });
    expect(posts()).toHaveLength(1);
    state.lost = false;
    edit('不能替换');
    await panel.submitFeedback();
    expect(posts()[0].header['Idempotency-Key']).toBeTruthy();
    expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);
    expect(posts()[1].data).toEqual(posts()[0].data);
    expect(panel.data.feedbackStatus).toBe('verified');
  });

  it('clears private content and stops after target change, lost signature or changed version', async () => {
    for (const change of [{ target: person }, { active: { ...signedActive, parentConfirmation: null } },
      { active: { ...signedActive, version: 3 } }]) {
      const { panel, state, edit, posts } = await mountFeedback({ items: [feedbackItem] });
      edit();
      Object.assign(state, change);
      await panel.submitFeedback();
      expect(posts()).toHaveLength(0);
      expect(panel.data).toMatchObject({ feedbackStatus: 'changed', feedbackItems: [], feedbackNote: '' });
    }
  });

  it('separates private read failure, read-only history and delayed responses after leaving', async () => {
    const { panel, state, posts, hide, edit } = await mountFeedback({ readOnly: true, items: [feedbackItem] });
    expect(panel.data).toMatchObject({ feedbackItems: [feedbackItem], feedbackWritable: false });
    edit();
    await panel.submitFeedback();
    expect(posts()).toHaveLength(0);
    state.unsafe = true;
    await panel.openFeedback();
    expect(panel.data).toMatchObject({ history: 'failed', feedbackItems: [] });
    state.unsafe = false;
    state.delay = true;
    const pendingRead = panel.openFeedback();
    await vi.waitFor(() => expect(state.complete).toBeTypeOf('function'));
    hide();
    state.complete();
    await pendingRead;
    expect(panel.data).toMatchObject({ history: 'closed', feedbackItems: [], feedbackNote: '' });
  });
});

it('rereads after a 409 and never retries an unknown A4011 write against a different node revision', async () => {
  const { panel, edit, state, posts, calls } = await mountFeedback({ conflict: true });
  edit();
  await panel.submitFeedback();
  expect(panel.data).toMatchObject({ feedbackStatus: 'changed', feedbackItems: [], feedbackNote: '' });
  expect(new URL(calls.at(-1).url).pathname).toBe(versionsPath);
  state.conflict = false;
  state.lost = true;
  await panel.openFeedback();
  edit();
  await panel.submitFeedback();
  state.revision = 2;
  await panel.submitFeedback();
  expect(panel.data.feedbackStatus).toBe('changed');
  expect(posts()).toHaveLength(2);
});

it('does not open a private view for an unsigned adult, and keeps receipt success separate from read failure', async () => {
  const other = await mountFeedback({ active: version });
  expect(other.calls.every(call => new URL(call.url).pathname === versionsPath)).toBe(true);
  expect(other.panel.data.history).toBe('closed');
  const { panel, edit, state, posts } = await mountFeedback();
  edit();
  state.unsafe = true;
  await panel.submitFeedback();
  expect(panel.data).toMatchObject({ feedbackStatus: 'verified', history: 'failed', feedbackItems: [], feedbackNote: '' });
  state.unsafe = false;
  await panel.openFeedback();
  expect(panel.data.feedbackItems).toEqual([feedbackItem]);
  expect(posts()).toHaveLength(1);
});

it('retains an unknown intent privately across a failed history request and rechecks before explicit retry', async () => {
  const { panel, state, edit, posts } = await mountFeedback({ lost: true });
  edit();
  state.offline = true;
  await panel.submitFeedback();
  expect(panel.data).toMatchObject({ history: 'failed', feedbackStatus: 'unconfirmed', feedbackNote: '' });
  state.offline = state.lost = false;
  await panel.openFeedback();
  expect(panel.data).toMatchObject({ history: 'ready', feedbackStatus: 'unconfirmed', feedbackNote: feedbackItem.note });
  expect(posts()).toHaveLength(1);
  await panel.submitFeedback();
  expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);
  expect(posts()[1].data).toEqual(posts()[0].data);
  expect(panel.data.feedbackStatus).toBe('verified');
});

it('keeps the original A4011 intent when the POST response and subsequent versions read are lost', async () => {
  const { panel, state, edit, posts } = await mountFeedback({ lost: true, disconnectAfterPost: true });
  edit();
  await panel.submitFeedback();
  expect(panel.data).toMatchObject({ history: 'failed', feedbackStatus: 'unconfirmed', feedbackNote: '', feedbackItems: [] });
  await panel.openFeedback();
  expect(panel.data.feedbackStatus).toBe('unconfirmed');
  state.versionsOffline = state.disconnectAfterPost = state.lost = false;
  await panel.openFeedback();
  expect(panel.data).toMatchObject({ history: 'ready', feedbackStatus: 'unconfirmed', feedbackNote: feedbackItem.note });
  expect(posts()).toHaveLength(1);
  state.versionsOffline = true;
  await panel.submitFeedback();
  expect(panel.data.feedbackStatus).toBe('unconfirmed');
  state.versionsOffline = false;
  await panel.openFeedback();
  await panel.submitFeedback();
  expect(posts()).toHaveLength(2);
  expect(posts()[1].header['Idempotency-Key']).toBe(posts()[0].header['Idempotency-Key']);
  expect(posts()[1].data).toBe(posts()[0].data);
  expect(panel.data.feedbackStatus).toBe('verified');
});

it('drops a pending A4011 intent after a lost signature, changed version or session reentry', async () => {
  for (const boundary of ['signature', 'version', 'session', 'case', 'manager', 'person']) {
    const { panel, state, replies, edit, posts, enter, hide } = await mountFeedback({ lost: true, disconnectAfterPost: true });
    edit();
    await panel.submitFeedback();
    state.versionsOffline = state.disconnectAfterPost = state.lost = false;
    if (boundary === 'session') {
      hide();
      await enter();
    } else {
      if (boundary === 'version') state.active = { ...signedActive, version: 3 };
      if (boundary === 'signature') state.active = { ...signedActive, parentConfirmation: null };
      if (boundary === 'case') replies['/api/v1/cases'][1].items[0].id = version.id;
      if (boundary === 'manager') replies['/api/v1/families/current'] = [200, { id: family, createdAt: date, isManager: false }];
      if (boundary === 'person') replies['/api/v1/me'] = [200, {
        account: { id: context.accountId, createdAt: date, status: 'ACTIVE' },
        person: { id: version.id, createdAt: date, profile: { ageBand: 'ADULT', minorMode: false, verifiedSource: 'SELF_STATEMENT' } },
      }];
      await panel.openFeedback();
      expect(panel.data).toMatchObject({ history: 'failed', feedbackNote: '', feedbackItems: [] });
      state.active = signedActive;
      replies['/api/v1/cases'][1].items[0].id = caseId;
      delete replies['/api/v1/families/current'];
      delete replies['/api/v1/me'];
      await panel.openFeedback();
    }
    expect(panel.data).toMatchObject({ feedbackNote: '', feedbackStatus: '' });
    await panel.submitFeedback();
    expect(posts()).toHaveLength(1);
  }
});

it.each([
  ['/api/v1/me', 403, false], ['/api/v1/me', 404, false], ['/api/v1/cases', 404, false],
  ['/api/v1/me', 500, true], ['/api/v1/cases', 500, true],
])('distinguishes a temporary authority read from denied access at %s %i', async (path, status, retain) => {
  const { panel, state, replies, edit, posts } = await mountFeedback({ lost: true, disconnectAfterPost: true });
  edit();
  await panel.submitFeedback();
  state.versionsOffline = state.disconnectAfterPost = state.lost = false;
  const previous = replies[path];
  replies[path] = [status, { code: 'CASE_FORBIDDEN', message: 'synthetic' }];
  await panel.openFeedback();
  expect(panel.data).toMatchObject({ history: 'failed', feedbackNote: '', feedbackItems: [] });
  if (previous) replies[path] = previous;
  else delete replies[path];
  await panel.openFeedback();
  expect(panel.data.feedbackNote).toBe(retain ? feedbackItem.note : '');
  expect(panel.data.feedbackStatus).toBe(retain ? 'unconfirmed' : '');
  expect(posts()).toHaveLength(1);
  edit();
  await panel.submitFeedback();
  expect(posts()).toHaveLength(2);
  expect(posts()[1].header['Idempotency-Key'] === posts()[0].header['Idempotency-Key']).toBe(retain);
});
