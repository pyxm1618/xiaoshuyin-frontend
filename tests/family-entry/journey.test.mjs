import { describe, expect, it } from 'vitest';
import { account, caseId, date, overview, returnSummary, scenario, service, testReadContext, token } from './fixtures.mjs';

describe('adult family entry', () => {
  it('displays contract-checked public facts without attempting login, family or case reads', async () => {
    const { journey, calls } = scenario();
    expect(await journey.readPublicEntry()).toEqual({ kind: 'unavailable', serviceScope: service.serviceScope, aiDisclosure: service.aiDisclosure });
    expect(calls).toEqual([['/api/v1/service-entry', 'GET', undefined]]);
  });

  it('treats undeclared positive responses as unknown', async () => {
    const { journey, calls } = scenario({ '/api/v1/service-entry': [200, { ...service, availability: { status: 'AVAILABLE' } }] });
    expect(await journey.readPublicEntry()).toEqual({ kind: 'unknown' });
    expect(calls).toHaveLength(1);
  });

  it('opens exactly the current authorised issue and rechecks the identity, family and list before the detail read', async () => {
    const { journey, calls } = scenario();
    const current = await journey.readAuthorisedCurrent(testReadContext);
    expect(current).toEqual({ kind: 'current', caseId, version: 2, status: 'WAITING', phase: 'ASSESSMENT' });
    expect(await journey.openAuthorisedCurrent(testReadContext, current)).toEqual(current);
    expect(calls.slice(3)).toEqual([
      ['/api/v1/me', 'GET', 'Bearer ' + token],
      ['/api/v1/families/current', 'GET', 'Bearer ' + token],
      ['/api/v1/cases', 'GET', 'Bearer ' + token],
      ['/api/v1/cases/' + caseId, 'GET', 'Bearer ' + token],
    ]);
  });

  it('uses the ordinary manager path when actions are unknown and respects verified action scope', async () => {
    const intake = { ...overview, status: 'OPEN', phase: 'INTAKE' };
    const summaryPath = '/api/v1/cases/' + caseId + '/return-summary';
    const replies = {
      '/api/v1/cases': [200, { items: [intake] }],
      ['/api/v1/cases/' + caseId]: [200, intake],
      [summaryPath]: [200, returnSummary(intake)],
    };
    const { journey } = scenario(replies);
    const locator = { caseId, version: intake.version };

    expect(await journey.readAuthorisedReturn(testReadContext, locator))
      .toMatchObject({ kind: 'return-detail', initialStatementAllowed: true, understanding: null });
    const target = {
      operationId: 'createCaseMessage', parameters: { id: caseId, mode: 'DIALOGUE' },
      expectedCaseVersion: intake.version,
    };
    replies[summaryPath][1].actions = {
      state: 'VERIFIED', items: [{ actionCode: 'synthetic-action', decision: 'ALLOWED', target }],
    };
    expect(await journey.readAuthorisedReturn(testReadContext, locator))
      .toMatchObject({ kind: 'return-detail', initialStatementAllowed: false });
    target.parameters.mode = 'INITIAL_PROBLEM_STATEMENT';
    expect(await journey.readAuthorisedReturn(testReadContext, locator))
      .toMatchObject({ kind: 'return-detail', initialStatementAllowed: true });
    replies[summaryPath][1].actions.items.push({ actionCode: 'CASE_CONTINUE_INTAKE', decision: 'BLOCKED' });
    expect(await journey.readAuthorisedReturn(testReadContext, locator))
      .toMatchObject({ kind: 'return-detail', initialStatementAllowed: false });
    replies[summaryPath][1].actions.items.pop();
    target.expectedCaseVersion -= 1;
    expect(await journey.readAuthorisedReturn(testReadContext, locator))
      .toMatchObject({ kind: 'return-detail', initialStatementAllowed: false });
  });

  it('does not open an old issue if the current family has changed', async () => {
    const { journey, calls } = scenario({ '/api/v1/families/current': [200, { id: account, createdAt: date, isManager: true }] });
    expect(await journey.openAuthorisedCurrent(testReadContext, { caseId, version: 2 })).toEqual({ kind: 'session-unavailable' });
    expect(calls.map(([path]) => path)).toEqual(['/api/v1/me', '/api/v1/families/current']);
  });

  it('fails closed on more than one open primary or a detail version mismatch', async () => {
    const duplicate = scenario({ '/api/v1/cases': [200, { items: [overview, { ...overview, id: account }] }] });
    expect(await duplicate.journey.readAuthorisedCurrent(testReadContext)).toEqual({ kind: 'unknown' });
    const mismatch = scenario({ ['/api/v1/cases/' + caseId]: [200, { ...overview, version: 3 }] });
    expect(await mismatch.journey.openAuthorisedCurrent(testReadContext, { caseId, version: 2 })).toEqual({ kind: 'unknown' });
  });
});
