import { expect, it, vi } from 'vitest';
import { createFirstDraft, firstDraftTerms, readFirstDraftBasis } from '../../apps/miniprogram/pages/phone-contract-preparation/first-draft';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { caseId, overview, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { assessmentNode, assessmentScene } from '../family-entry/assessment-fixtures.mjs';
import { readContractPreparation } from '../../apps/miniprogram/pages/phone-contract-preparation/reader';

const nodePath = '/api/v1/cases/' + caseId + '/scene/nodes/A4001';
const templatePath = '/api/v1/cases/' + caseId + '/digital-use/contract/template';
const context = { ...testReadContext, phoneContractRead: true };
const locator = { caseId, version: overview.version };
const cases = '/api/v1/cases';
const openCase = { ...overview, status: 'OPEN', phase: 'GOALS' };
const names = { nodeCode: 'A4001', sourceNodeCode: 'A4001' };
const node = {
  ...assessmentNode, node: { ...assessmentNode.node, ...names },
  content: {
    ...assessmentNode.content, nodeCode: 'A4001', contentVersion: 'isolated-quiz-v1',
    availability: 'AVAILABLE', authorityKind: 'PRODUCT_FROZEN',
    provenance: {
      authorityDocument: 'isolated', authorityDocumentVersion: 'v1', sourceBlob: '0123456789012345678901234567890123456789',
      sectionHeading: '合成来源', contentVersion: 'isolated-quiz-v1',
    },
    body: '合成准备说明',
    quiz: {
      preparationSectionHeading: '合成题目标题',
      items: Array.from({ length: 5 }, (_, index) => ({ id: 'Q' + (index + 1), statement: '题面 ' + (index + 1) })),
      options: [{ value: true, label: '合成正项' }, { value: false, label: '合成反项' }],
    },
  },
};
const template = {
  meta: { contentVersion: 'isolated-template-v1', sourceBlob: '0123456789012345678901234567890123456789', approved: true },
  sections: ['CONTRACT_PARTIES', 'PURPOSE', 'PHONE_USE_RULES', 'EXECUTION_PERIOD', 'PARENT_SUPPORT_MEASURES',
    'SUPERVISION_MEASURES', 'INCENTIVES', 'BREACH_RESPONSIBILITIES'],
  sourceText: '合约双方：\n孩子姓名\n家长姓名\n制订合约的\n目的：\n手机使用细\n则：具体内容：\n执行周期：\n'
    + '家长的配合\n措施：\n监督措施：监督人：<PARSED TEXT FOR PAGE: 2 / 18>监督方式：\n激励措施：奖励内容：\n违约责任：',
};

function setup(templateReply = [200, template], nodeReply = [200, node]) {
  const replies = { [cases]: [200, { items: [openCase] }], [nodePath]: nodeReply, [templatePath]: templateReply };
  return { replies, ...scenario(replies) };
}

it('reads only the authorized A4001 version, questions and labels even when A4002 is unreachable', async () => {
  const { transport, calls } = setup([409, { code: 'SCENE_NODE_UNREACHABLE', message: 'isolated' }]);
  const view = await readContractPreparation(transport, context, locator, 'understanding');
  expect(view).toEqual({
    kind: 'understanding', completed: false, version: 'isolated-quiz-v1', heading: '合成题目标题',
    body: '合成准备说明', questions: node.content.quiz.items, options: ['合成正项', '合成反项'],
  });
  expect(calls.map(([path]) => path)).toContain(nodePath);
  expect(calls.map(([path]) => path)).not.toContain(templatePath);
  expect(await readContractPreparation(transport, context, locator, 'template')).toEqual({ kind: 'not-reached' });
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
});

it('reads the authorized A4002 template independently and preserves exact source text for each known item', async () => {
  const { transport, calls } = setup();
  const view = await readContractPreparation(transport, context, locator, 'template');
  expect(view).toMatchObject({ kind: 'template', version: 'isolated-template-v1' });
  expect(view.sections).toHaveLength(8);
  expect(view.sections[1]).toMatchObject({ code: 'PURPOSE', body: '' });
  expect(view.sections[5]).toMatchObject({ code: 'SUPERVISION_MEASURES', body: '监督人：\n监督方式：' });
  expect(calls.map(([path]) => path)).toContain(templatePath);
  expect(calls.map(([path]) => path)).not.toContain(nodePath);
});

it('suppresses protected content on unauthorized, stale, and mismatched reads', async () => {
  const { transport, calls, replies } = setup();
  expect(await readContractPreparation(transport, { ...testReadContext, readOnly: true }, locator, 'understanding')).toEqual({ kind: 'unavailable' });
  expect(calls).toHaveLength(0);
  replies[nodePath] = [200, { ...node, caseVersion: locator.version + 1 }];
  expect(await readContractPreparation(transport, context, locator, 'understanding')).toEqual({ kind: 'unavailable' });
  replies[templatePath] = [403, { code: 'NOT_FAMILY_MANAGER', message: 'isolated' }];
  expect(await readContractPreparation(transport, context, locator, 'template')).toEqual({ kind: 'unavailable' });
  replies[cases] = [200, { items: [{ ...openCase, status: 'SAFETY_HOLD' }] }];
  const count = calls.filter(([path]) => path === templatePath).length;
  expect(await readContractPreparation(transport, context, locator, 'template')).toEqual({ kind: 'unavailable' });
  expect(calls.filter(([path]) => path === templatePath)).toHaveLength(count);
});

it('expands a template item locally and clears in-flight and displayed content on hide or reconfiguration', async () => {
  const { transport, calls } = setup();
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  try {
    await import('../../apps/miniprogram/pages/phone-contract-preparation/index');
    const panel = {
      ...registration.methods,
      data: registration.data,
      setData(update) { this.data = { ...this.data, ...update }; },
    };
    const tap = dataset => ({ currentTarget: { dataset } });
    panel.configure(transport, context, locator);
    await panel.openPreparation(tap({ step: 'template' }));
    const count = calls.length;
    panel.toggleSection(tap({ section: 'SUPERVISION_MEASURES' }));
    expect(panel.data.section).toBe('SUPERVISION_MEASURES');
    expect(calls).toHaveLength(count);
    const pending = panel.openPreparation(tap({ step: 'understanding' }));
    registration.pageLifetimes.hide.call(panel);
    await pending;
    expect(panel.data).toMatchObject({ view: { kind: 'hidden' }, section: '', sourceOpen: false, answers: [], quizStatus: '', practice: { kind: 'unavailable' }, practiceInput: '' });
    panel.configure(transport, context, locator);
    await panel.openPreparation(tap({ step: 'understanding' }));
    expect(panel.data.view.kind).toBe('understanding');
    panel.configure(transport, { ...testReadContext, readOnly: true }, locator);
    expect(panel.data.view).toEqual({ kind: 'hidden' });
  } finally {
    vi.unstubAllGlobals();
  }
});

it('reads each of the four approved examples without reaching any write or advancing the scene', async () => {
  const examplesPath = '/api/v1/cases/' + caseId + '/digital-use/contract/examples';
  const examples = Array.from({ length: 4 }, (_, index) => ({
    id: 'E' + index, title: '合成示范 ' + index, sourceText: '完整合成示范正文 ' + index,
  }));
  const replies = { [cases]: [200, { items: [openCase] }], [examplesPath]: [200, { meta: template.meta, examples }] };
  const { transport, calls } = scenario(replies);
  expect(await readContractPreparation(transport, context, locator, 'examples'))
    .toEqual({ kind: 'examples', version: template.meta.contentVersion, examples });
  expect(calls.some(([path]) => path === examplesPath)).toBe(true);
  expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  replies[examplesPath] = [409, { code: 'PHONE_USE_CONTRACT_CONTENT_STALE', message: 'synthetic' }];
  expect(await readContractPreparation(transport, context, locator, 'examples')).toEqual({ kind: 'unavailable' });
});

it('posts five selected answers, displays only the server’s own current wrong answers, and accepts a new attempt', async () => {
  vi.resetModules();
  let registration;
  vi.stubGlobal('Component', options => { registration = options; });
  vi.stubGlobal('wx', { getRandomValues: options => options.success({ randomValues: new Uint8Array(16).buffer }) });
  try {
    await import('../../apps/miniprogram/pages/phone-contract-preparation/index');
    const { transport: actorTransport } = setup();
    const artifactId = 'f0000000-0000-4000-8000-00000000000a';
    const open = { ...node, content: { ...node.content, contentVersion: 'phone-use-contract-v1',
      provenance: { ...node.content.provenance, contentVersion: 'phone-use-contract-v1' } } };
    let detail = open;
    const posts = [];
    const platform = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
      request(options) {
        const send = data => queueMicrotask(() => options.success({ statusCode: 200,
          data: JSON.stringify(data), header: { 'content-type': 'application/json' } }));
        if (options.method === 'GET') send(detail);
        else {
          const body = JSON.parse(options.data);
          posts.push(body);
          const correct = posts.length === 2;
          const summary = { ...detail.node, revision: detail.node.revision + 1, status: correct ? 'COMPLETED' : 'IN_PROGRESS',
            outputRefs: [{ type: 'SCENE_ARTIFACT', id: artifactId }] };
          const data = { actorAccountId: context.accountId, actorPersonId: context.personId,
            provenance: 'AUTHENTICATED_ACTOR_INPUT', contentVersion: 'phone-use-contract-v1',
            results: open.content.quiz.items.map((item, index) => ({
              questionId: item.id, correct: correct || index !== 1, explanation: '服务端解释 ' + item.id,
            })) };
          detail = { ...open, node: summary, activeNodes: [summary], artifacts: [{
            id: artifactId, type: 'PHONE_USE_CONTRACT_QUIZ_ATTEMPT', schemaVersion: 'v1', sourceNodeCode: 'A4001',
            revision: posts.length, data, sourceRefs: [], createdAt: overview.updatedAt,
          }] };
          send({ ...assessmentScene, currentNode: summary, nodes: [summary], activeNodes: [summary], artifacts: detail.artifacts });
        }
        return { abort() {} };
      },
    } });
    const transport = { request(path, method, options) {
      return (path.includes('/scene/nodes/') ? platform : actorTransport).request(path, method, options);
    } };
    const panel = { ...registration.methods, data: registration.data,
      setData(update) { this.data = { ...this.data, ...update }; } };
    const tap = dataset => ({ currentTarget: { dataset } });
    panel.configure(transport, { ...context, phoneContractPreparation: { ...locator, accountId: context.accountId,
      personId: context.personId, familyId: context.familyId } }, locator);
    await panel.openPreparation(tap({ step: 'understanding' }));
    await panel.submitAnswers();
    expect(posts).toHaveLength(0);
    for (let question = 0; question < 5; question++) panel.chooseAnswer(tap({ question, option: 0 }));
    await panel.submitAnswers();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ expectedCaseVersion: locator.version, expectedNodeRevision: open.node.revision,
      expectedScenePackageVersion: 'v1', response: { contentVersion: 'phone-use-contract-v1', answers: [true, true, true, true, true] } });
    expect(panel.data.view.quiz.feedback).toEqual([{ id: 'Q2', explanation: '服务端解释 Q2' }]);
    expect(panel.data.view.completed).toBe(false);
    panel.closePreparation();
    await panel.openPreparation(tap({ step: 'understanding' }));
    expect(panel.data.view.quiz.feedback).toEqual([{ id: 'Q2', explanation: '服务端解释 Q2' }]);
    for (let question = 0; question < 5; question++) panel.chooseAnswer(tap({ question, option: question ? 1 : 0 }));
    await panel.submitAnswers();
    expect(posts).toHaveLength(2);
    expect(posts[1]).toMatchObject({ expectedNodeRevision: open.node.revision + 1,
      response: { contentVersion: 'phone-use-contract-v1', answers: [true, false, false, false, false] } });
    expect(panel.data.view.completed).toBe(true);
    expect(panel.data.view.quiz.feedback).toEqual([]);
  } finally { vi.unstubAllGlobals(); }
});

it('opens the first draft from the exact child target and creates an unsigned draft that is then read back', async () => {
  const id = 'f0000000-0000-4000-8000-000000000008';
  const childPersonId = 'f0000000-0000-4000-8000-000000000009';
  const firstContext = testReadContext;
  const choiceId = 'f0000000-0000-4000-8000-000000000011';
  const choice = { id: choiceId, type: 'PHONE_USE_CONTRACT_TOOL_SELECTION', schemaVersion: 'v1', sourceNodeCode: 'A4004',
    revision: 1, createdAt: overview.updatedAt, sourceRefs: [],
    data: { actorPersonId: context.personId, provenance: 'AUTHENTICATED_ACTOR_INPUT', tool: 'DURATION' } };
  const categoryPath = '/api/v1/cases/' + caseId + '/scene/nodes/A4004';
  const versionsPath = '/api/v1/cases/' + caseId + '/digital-use/contract/current/versions';
  const postPath = '/api/v1/cases/' + caseId + '/digital-use/contract/drafts';
  const replies = {
    '/api/v1/cases': [200, { items: [openCase] }], [templatePath]: [200, template],
    [categoryPath]: [200, { ...node, targetPersonId: childPersonId, artifacts: [choice],
      node: { ...node.node, nodeCode: 'A4004', sourceNodeCode: 'A4004', status: 'COMPLETED',
        outputRefs: [{ id: choiceId, type: 'SCENE_ARTIFACT' }] } }],
  };
  const { transport: actor } = scenario(replies);
  const commands = [];
  const terms = firstDraftTerms({ phoneUseRules: '只填写本人提出的讨论条款。' });
  let saved = null;
  const contract = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      let statusCode;
      let payload;
      if (path === postPath) {
        const request = JSON.parse(options.data);
        commands.push(request);
        statusCode = 201;
        saved = { id, familyId: context.familyId, caseId, version: 1, draftRevision: 1, status: 'DRAFT', reviewState: 'CURRENT',
          adultPartyPersonId: context.personId, childPartyPersonId: childPersonId, childParticipationId: null,
          sourceTemplateVersion: template.meta.contentVersion, dependencyRefs: [], parentConfirmation: null, childConfirmation: null,
          supersedesId: null, updateReason: null, updateTrigger: null, createdByPersonId: context.personId,
          createdAt: overview.updatedAt, updatedAt: overview.updatedAt, activatedAt: null, supersededAt: null, pausedAt: null, terms };
        payload = saved;
      } else {
        statusCode = saved ? 200 : 404;
        payload = saved ? { activeVersion: null, openRevision: saved }
          : { code: 'PHONE_USE_CONTRACT_NOT_FOUND', message: 'isolated' };
      }
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(payload),
        header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const transport = { request(path, method, options) {
    return (path.includes('/digital-use/contract/') && !path.endsWith('/template') ? contract : actor)
      .request(path, method, options);
  } };
  const owner = createRequestOwner();
  expect(await readFirstDraftBasis(transport, { ...context, readOnly: true }, locator, owner.signal)).toEqual({ kind: 'unavailable' });
  const verifiedCategory = replies[categoryPath];
  replies[categoryPath] = [200, { ...verifiedCategory[1], artifacts: [
    { ...choice, data: { ...choice.data, actorPersonId: childPersonId } },
  ] }];
  expect(await readFirstDraftBasis(transport, firstContext, locator, owner.signal)).toEqual({ kind: 'unavailable' });
  replies[categoryPath] = verifiedCategory;
  expect(firstDraftTerms({ purpose: '只有目的' })).toBeUndefined();
  const basis = await readFirstDraftBasis(transport, firstContext, locator, owner.signal);
  expect(basis).toMatchObject({ kind: 'ready', childPersonId, templateVersion: template.meta.contentVersion });
  expect(commands).toHaveLength(0);
  expect(await createFirstDraft(transport, firstContext, locator, basis, terms, async () => 'isolated-key', owner.signal))
    .toEqual({ kind: 'saved', version: 1, revision: 1 });
  expect(commands).toEqual([{ expectedCaseVersion: locator.version, adultPartyPersonId: context.personId,
    childPartyPersonId: childPersonId, sourceTemplateVersion: template.meta.contentVersion, dependencyRefs: [], terms }]);
  expect(await readFirstDraftBasis(transport, firstContext, locator, owner.signal)).toEqual({ kind: 'unavailable' });
});

it('returns from formal examples to the same authorized tool and its unsent input', async () => {
  vi.resetModules();
  let definition;
  vi.stubGlobal('Component', options => { definition = options; });
  try {
    await import('../../apps/miniprogram/pages/phone-contract-preparation/index');
    const examplesPath = '/api/v1/cases/' + caseId + '/digital-use/contract/examples';
    const nodeCode = 'A4007';
    const toolPath = '/api/v1/cases/' + caseId + '/scene/nodes/' + nodeCode;
    const tool = { ...node, node: { ...node.node, nodeCode, sourceNodeCode: nodeCode } };
    const examples = Array.from({ length: 4 }, (_, i) => ({ id: 'E' + i, title: '合成示范 ' + i, sourceText: '合成正文。' }));
    const replies = {
      [cases]: [200, { items: [openCase] }], [toolPath]: [200, tool], [examplesPath]: [200, { meta: template.meta, examples }],
    };
    const { transport, calls } = scenario(replies);
    const panel = { ...definition.methods, data: { ...definition.data }, setData(update) { this.data = { ...this.data, ...update }; } };
    const tap = dataset => ({ currentTarget: { dataset } });
    panel.configure(transport, { ...context, phoneContractPreparation: {
      ...locator, accountId: context.accountId, personId: context.personId, familyId: context.familyId,
    } }, locator);
    await panel.openTool(tap({ code: nodeCode }));
    panel.writeToolText({ detail: { value: '本次尚未提交的拟稿' } });
    await panel.openPreparation(tap({ step: 'examples' }));
    expect(panel.data).toMatchObject({ view: { kind: 'examples' }, hasToolReturn: true, toolText: '' });
    await panel.returnToTool();
    expect(panel.data).toMatchObject({ view: { kind: 'tools' }, toolView: { code: nodeCode }, toolText: '本次尚未提交的拟稿' });
    await panel.openPreparation(tap({ step: 'examples' }));
    replies[toolPath] = [200, { ...tool, node: { ...tool.node, revision: tool.node.revision + 1 } }];
    await panel.returnToTool();
    expect(panel.data.toolText).toBe('');
    expect(calls.every(([, method]) => method === 'GET')).toBe(true);
  } finally { vi.unstubAllGlobals(); }
});
