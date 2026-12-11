import { expect, it } from 'vitest';
import { caseId, date, family, overview, person, scenario, testReadContext } from '../family-entry/fixtures.mjs';
import { assessmentNode } from '../family-entry/assessment-fixtures.mjs';
import { createTransport } from '../../apps/miniprogram/transport/index';
import { createRequestOwner } from '../../apps/miniprogram/transport/lifecycle';
import { createRoleplay } from '../../apps/miniprogram/pages/phone-contract-preparation/roleplay';

const sessionId = 'f0000000-0000-4000-8000-000000000010';
const firstTurnId = 'f0000000-0000-4000-8000-000000000011';
const secondTurnId = 'f0000000-0000-4000-8000-000000000012';
const referenceId = 'f0000000-0000-4000-8000-000000000013';
const professionalContentVersion = 'authorized-synthetic-v1';
const context = { ...testReadContext, phoneContractRead: true, phoneContractRoleplay: { professionalContentVersion } };
const locator = { caseId, version: overview.version };
const basePath = '/api/v1/cases/' + caseId + '/digital-use/roleplays';
const session = { id: sessionId, caseId, familyId: family, actorPersonId: person, status: 'OPEN',
  simulationRole: 'ADULT_PLAYS_CHILD_AI_SIMULATES_PARENT', scenePackageVersion: 'v1', professionalContentVersion,
  compliancePolicyRef: 'synthetic', adapterRef: 'synthetic', selectedTurnId: null, revision: 1,
  createdAt: date, completedAt: null };

function fixture({ approved = true, hold = false } = {}) {
  const { transport: actor } = scenario({ '/api/v1/cases': [200, { items: [{ ...overview, status: 'OPEN' }] }] });
  let nodeStatus = 'IN_PROGRESS';
  const calls = [];
  const turns = [];
  const views = [];
  const roleplay = createTransport({ baseUrl: 'https://fixture.invalid', platform: {
    request(options) {
      const path = new URL(options.url).pathname;
      let statusCode = 200;
      let payload;
      if (options.method === 'GET') {
        const completed = nodeStatus === 'COMPLETED';
        payload = { ...assessmentNode, node: { ...assessmentNode.node, nodeCode: 'A4003', sourceNodeCode: 'A4003',
          status: nodeStatus, outputRefs: completed ? [{ type: 'SCENE_ARTIFACT', id: referenceId }] : [] }, artifacts: completed ? [{
          id: referenceId, type: 'PHONE_USE_ROLEPLAY_SELECTION', schemaVersion: 'v1', sourceNodeCode: 'A4003',
          revision: 1, data: { actorPersonId: person, provenance: 'SIMULATION', professionalContentVersion,
            roleplaySessionId: sessionId, selectedTurnId: firstTurnId, roundNumber: 1 },
          sourceRefs: [], createdAt: date,
        }] : [] };
      } else {
        const body = JSON.parse(options.data);
        calls.push([path, body, options.header['Idempotency-Key']]);
        if (path === basePath && hold && calls.length === 1) {
          payload = { kind: 'HOLD', nodeCode: 'A4003', status: 'IN_PROGRESS', nodeRevision: 2, reasonCode: 'DOWNSTREAM_AI_UNAVAILABLE' };
        } else if (path === basePath) {
          statusCode = 201;
          payload = session;
        } else if (path.endsWith('/turns')) {
          statusCode = 201;
          payload = {
            id: turns.length ? secondTurnId : firstTurnId, sessionId, roundNumber: turns.length + 1,
            simulatedChildInput: body.simulatedChildInput, simulatedParentOutput: '合成服务端回复 ' + (turns.length + 1),
            provenance: 'SIMULATION', modelRef: 'synthetic-model', promptVersionRef: 'synthetic-prompt',
            userRating: null, createdAt: date,
          };
          turns.push(payload);
        } else if (path.endsWith('/rate')) {
          turns[0] = { ...turns[0], userRating: body.rating };
          payload = turns[0];
        } else {
          nodeStatus = 'COMPLETED';
          payload = { session: { ...session, status: 'COMPLETED', completedAt: date, selectedTurnId: firstTurnId,
            revision: 2 }, selectedTurn: turns[0] };
        }
      }
      queueMicrotask(() => options.success({ statusCode, data: JSON.stringify(payload),
        header: { 'content-type': 'application/json' } }));
      return { abort() {} };
    },
  } });
  const transport = { request(path, method, options) {
    return (path.includes('/scene/nodes/') || path.includes('/digital-use/roleplays') ? roleplay : actor)
      .request(path, method, options);
  } };
  const owner = createRequestOwner();
  const current = approved ? context : { ...testReadContext, phoneContractRead: true };
  const build = requestOwner => createRoleplay(transport, current, locator, view => views.push(view),
    async () => 'synthetic-key-' + calls.length, requestOwner.signal);
  return { actions: build(owner), reopen: () => build(createRequestOwner()).open(), calls, views, owner };
}

it('starts, sends two simulated turns, rates a server reply and saves the selected simulation', async () => {
  const { actions, calls, views, reopen } = fixture();
  await actions.open();
  expect(views.at(-1)).toEqual({ kind: 'ready' });
  expect(calls).toHaveLength(0);
  await actions.act({ kind: 'start' });
  await actions.act({ kind: 'turn', text: '合成第一轮' });
  await actions.act({ kind: 'turn', text: '合成第二轮' });
  await actions.act({ kind: 'rate', turnId: firstTurnId, rating: 4 });
  expect(views.at(-1)).toMatchObject({ kind: 'open', turns: [{ userRating: 4 }, { userRating: null }] });
  await actions.act({ kind: 'select', turnId: firstTurnId });
  expect(calls.map(([path]) => path.split('/').at(-1))).toEqual(['roleplays', 'turns', 'turns', 'rate', 'select']);
  expect(calls[0][1]).toEqual({ expectedCaseVersion: locator.version, professionalContentVersion });
  expect(views.at(-1)).toMatchObject({ kind: 'saved', selected: { id: firstTurnId, simulatedParentOutput: '合成服务端回复 1' } });
  await reopen();
  expect(views.at(-1)).toEqual({ kind: 'saved-reference', version: professionalContentVersion, round: 1 });
  expect(calls).toHaveLength(5);
});

it('shows a recoverable service HOLD and does not create sessions of its own without professional approval', async () => {
  const ready = fixture({ hold: true });
  await ready.actions.open();
  await ready.actions.act({ kind: 'start' });
  expect(ready.views.at(-1)).toEqual({ kind: 'hold', reason: 'DOWNSTREAM_AI_UNAVAILABLE', canResume: true });
  await ready.actions.retry();
  expect(ready.views.at(-1)).toMatchObject({ kind: 'open', turns: [] });
  ready.owner.cancel();
  await ready.actions.act({ kind: 'turn', text: '离开之后' });
  expect(ready.calls).toHaveLength(2);
  const unavailable = fixture({ approved: false });
  await unavailable.actions.open();
  await unavailable.actions.act({ kind: 'start' });
  await unavailable.actions.retry();
  expect(unavailable.views.at(-1)).toEqual({ kind: 'hold', reason: 'PROFESSIONAL_CONTENT_NOT_VERIFIED', canResume: false });
  expect(unavailable.calls).toEqual([]);
});
