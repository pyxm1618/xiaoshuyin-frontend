import { expect, it } from 'vitest';
import { caseId, overview, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { assessmentNode, assessmentScene } from '../family-entry/assessment-fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { readPreparationTool, submitPreparationTool, toolResponse } from '../../apps/miniprogram/pages/phone-contract-preparation/tools';

const locator = { caseId, version: overview.version };
const context = { ...testReadContext, phoneContractPreparation: { ...locator, accountId: testReadContext.accountId,
  personId: testReadContext.personId, familyId: testReadContext.familyId } };
const signal = createRequestOwner().signal;
const key = async () => 'synthetic-command-key';

it('records explicit choices and parent-attributed input across the published preparation tools', () => {
  expect(toolResponse('A4004', 'DURATION', '', '')).toEqual({ tool: 'DURATION' });
  expect(toolResponse('A4005', 'PARENT_REPORT_OF_CHILD_VIEW', '家长转述', '')).toEqual({
    duration: { state: 'VALUE', value: '家长转述' }, sourceRefs: [], reportedPerspective: 'PARENT_REPORT_OF_CHILD_VIEW',
  });
  expect(toolResponse('A4006', 'CONFIGURE', '监督措施', '')).toEqual({ action: 'CONFIGURE', measures: ['监督措施'], sourceRefs: [] });
  expect(toolResponse('A4006', 'LOG', '执行情况', '')).toEqual({ action: 'LOG', note: '执行情况', sourceRefs: [] });
  expect(toolResponse('A4007', '', '激励', '')).toEqual({ incentive: { state: 'VALUE', value: '激励' }, sourceRefs: [] });
  expect(toolResponse('A4008', '', '责任', '')).toEqual({ responsibility: { state: 'VALUE', value: '责任' }, sourceRefs: [] });
  expect(toolResponse('A4009', '', '承诺', '方法')).toEqual({ commitments: ['承诺'], methods: ['方法'], sourceRefs: [] });
  expect(toolResponse('A4005', '', '未选来源', '')).toBeUndefined();
  expect(toolResponse('A4009', '', '缺方法', '')).toBeUndefined();
});

it.each(['A4002', 'A4004', 'A4005', 'A4006', 'A4007', 'A4008', 'A4009'])(
  'posts %s only with its verified snapshot and reads the server completion', async code => {
    const { transport: actor } = scenario({ '/api/v1/cases': [200, { items: [{ ...overview, status: 'OPEN' }] }] });
    let node = { ...assessmentNode.node, nodeCode: code, sourceNodeCode: code };
    const posts = [];
    const contract = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
      request(options) {
        const write = options.method === 'POST';
        if (write) {
          posts.push(JSON.parse(options.data));
          node = { ...node, status: 'COMPLETED', revision: node.revision + 1 };
        }
        const payload = write ? { ...assessmentScene, currentNode: node, nodes: [node] } : { ...assessmentNode, node };
        queueMicrotask(() => options.success({ statusCode: 200, data: JSON.stringify(payload),
          header: { 'content-type': 'application/json' } }));
        return { abort() {} };
      },
    } });
    const transport = { request(path, method, options) {
      return (path.includes('/scene/nodes/') ? contract : actor).request(path, method, options);
    } };
    const tool = await readPreparationTool(transport, context, locator, code, signal);
    expect(tool.kind).toBe('ready');
    const responses = {
      A4002: { action: 'ACKNOWLEDGE_TEMPLATE', contentVersion: 'phone-use-contract-v1' },
      A4004: toolResponse('A4004', 'DURATION', '', ''),
      A4005: toolResponse('A4005', 'PARENT_INPUT', '本人拟稿', ''),
      A4006: toolResponse('A4006', 'LOG', '执行情况', ''),
      A4007: toolResponse('A4007', '', '激励', ''),
      A4008: toolResponse('A4008', '', '责任', ''),
      A4009: toolResponse('A4009', '', '承诺', '方法'),
    };
    expect(await submitPreparationTool(transport, { ...testReadContext, phoneContractRead: true, readOnly: true },
      locator, tool, responses[code], key, signal)).toBe('changed');
    expect(posts).toEqual([]);
    expect(await submitPreparationTool(transport, context, locator, tool, responses[code], key, signal)).toBe('saved');
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ expectedCaseVersion: locator.version, expectedNodeRevision: 1,
      expectedScenePackageVersion: 'v1', targetPersonId: assessmentNode.targetPersonId, response: responses[code] });
  },
);

it('shows the adult’s own saved supervision note and keeps unavailable guidance out of the view', async () => {
  const noteId = 'f0000000-0000-4000-8000-000000000020';
  const otherId = 'f0000000-0000-4000-8000-000000000021';
  const note = { id: noteId, type: 'PHONE_USE_SUPERVISION_LOG', sourceNodeCode: 'A4006', schemaVersion: 'v1',
    revision: 1, sourceRefs: [], createdAt: overview.updatedAt,
    data: { provenance: 'AUTHENTICATED_ACTOR_INPUT', actorPersonId: context.personId, note: '家长记录的执行情况。' } };
  const { transport } = scenario({
    '/api/v1/cases': [200, { items: [{ ...overview, status: 'OPEN' }] }],
    ['/api/v1/cases/' + caseId + '/scene/nodes/A4006']: [200, { ...assessmentNode,
      node: { ...assessmentNode.node, nodeCode: 'A4006', sourceNodeCode: 'A4006', status: 'COMPLETED',
        outputRefs: [noteId, otherId].map(id => ({ type: 'SCENE_ARTIFACT', id })) },
      content: { ...assessmentNode.content, nodeCode: 'A4006', body: '未正式发布的示意。' },
      artifacts: [note, { ...note, id: otherId, data: { ...note.data, actorPersonId: otherId, note: '他人的执行日志。' } }],
    }],
  });
  expect(await readPreparationTool(transport, context, locator, 'A4006', signal)).toMatchObject({
    guidance: null, saved: true, savedNotes: [{ id: noteId, text: '家长记录的执行情况。' }],
  });
});
