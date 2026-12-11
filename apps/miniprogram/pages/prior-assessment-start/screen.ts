import type { components } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

export type PriorAssessmentContext = AuthorisedReadContext;
type Summary = components['schemas']['CaseReturnSummaryResponse'];
type Choice = Extract<NonNullable<Summary['assessmentTargetChoices']>, { state: 'AVAILABLE' }>['items'][number];
export type PriorAssessmentView =
  | { kind: 'hidden' | 'ready' | 'loading' | 'identification' | 'unavailable' | 'denied' | 'invalid' | 'changed' | 'assessment-current' | 'source-unavailable' | 'closed' | 'started' | 'uncertain' }
  | { kind: 'choices'; names: string[]; unidentified: boolean; changed: boolean }
  | { kind: 'confirm'; name: string; keyUnavailable?: true };

const include = 'ASSESSMENT_START_CONFIRMATION' as const;
const mode = 'CONFIRMED_PRIOR_INITIAL_PROBLEM_STATEMENT' as const;

function distinguishable(items: Choice[]): Choice[] {
  const key = (choice: Choice) => choice.displayName.trim().normalize('NFKC').toLowerCase();
  return items.filter(item => key(item) && items.filter(other => key(other) === key(item)).length === 1
    && items.filter(other => other.targetPersonId === item.targetPersonId).length === 1);
}

function exactIntake(summary: Summary, locator: CaseLocator): boolean {
  return summary.case.id === locator.caseId && summary.case.version === locator.version
    && summary.case.primary && summary.case.status === 'OPEN' && summary.case.phase === 'INTAKE'
    && summary.safety.state !== 'AVAILABLE';
}

function exactAllowedAction(summary: Summary, locator: CaseLocator): boolean {
  const actions = summary.actions;
  if (actions.state !== 'VERIFIED') return false;
  const candidates = actions.items.filter(action => action.actionCode === 'CASE_START_ASSESSMENT');
  if (candidates.length !== 1) return false;
  const [candidate] = candidates;
  return candidate?.decision === 'ALLOWED' && candidate.target.operationId === 'startDigitalUseAssessment'
    && candidate.target.parameters.id === locator.caseId
    && Object.keys(candidate.target.parameters).length === 1
    && candidate.target.expectedCaseVersion === locator.version;
}

export async function verifyStarted(
  transport: Transport, context: AuthorisedReadContext, request: RequestOwner, scope: CaseLocator, targetPersonId: string,
) {
  const options = { bearerToken: context.bearerToken, signal: request.signal };
  const scene = await transport.request('/api/v1/cases/{id}/scene', 'get', {
    ...options, pathParams: { id: scope.caseId },
  });
  if (!request.active || scene.kind !== 'data' || scene.data.caseId !== scope.caseId
    || scene.data.caseVersion !== scope.version || scene.data.targetPersonId !== targetPersonId
    || scene.data.recovery !== null || scene.data.currentNode?.nodeCode !== 'A1001'
    || !scene.data.reachableNodes.some(node => node.nodeCode === 'A1001' && node.sourceNodeCode === 'A1001')) return false;
  const initial = scene.data.currentNode;
  const node = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
    ...options, pathParams: { id: scope.caseId, nodeCode: 'A1001' },
  });
  return request.active && node.kind === 'data' && node.data.caseId === scope.caseId
    && node.data.caseVersion === scope.version && node.data.targetPersonId === targetPersonId
    && node.data.node.nodeCode === 'A1001' && node.data.node.sourceNodeCode === 'A1001'
    && node.data.content.nodeCode === 'A1001' && node.data.node.revision === initial.revision && node.data.node.status === initial.status
    && (initial.status === 'AVAILABLE' || initial.status === 'IN_PROGRESS')
    && node.data.sceneCode === scene.data.sceneCode && node.data.scenePackageVersion === scene.data.scenePackageVersion
    && node.data.targetSelectionRevision === scene.data.targetSelectionRevision && node.data.recovery === null
    && node.data.reachableNodes.some(item => item.nodeCode === 'A1001' && item.sourceNodeCode === 'A1001');
}

export function createPriorAssessmentScreen(
  transport: Transport, context: PriorAssessmentContext, locator: CaseLocator,
  render: (view: PriorAssessmentView) => void, createKey: () => Promise<string | undefined>,
) {
  const journey = createJourney(transport);
  let owner: RequestOwner | undefined;
  let choices: { locator: CaseLocator; items: Choice[] } | undefined;
  let selected: { locator: CaseLocator; choice: Choice } | undefined;
  let stage: PriorAssessmentView['kind'] = 'hidden';
  let operation: 'reading' | 'writing' | undefined;

  function show(view: PriorAssessmentView): void {
    stage = view.kind;
    render(view);
  }

  function invalidate(): void {
    owner?.cancel();
    choices = undefined;
    selected = undefined;
    operation = undefined;
  }

  function configure(): void {
    invalidate();
    show({ kind: 'ready' });
  }

  function begin(kind: NonNullable<typeof operation>): RequestOwner {
    owner?.cancel();
    const request = createRequestOwner();
    owner = request;
    operation = kind;
    show({ kind: 'loading' });
    return request;
  }

  function readSummary(request: RequestOwner, scope: CaseLocator, targetPersonId?: string) {
    return transport.request('/api/v1/cases/{id}/return-summary', 'get', {
      bearerToken: context.bearerToken, signal: request.signal, pathParams: { id: scope.caseId },
      query: { include, ...(targetPersonId === undefined ? {} : { targetPersonId }) },
    });
  }

  async function loadChoices(recovery?: 'conflict' | 'source'): Promise<void> {
    if (operation || stage === 'hidden' || stage === 'invalid'
      || stage === 'started' || stage === 'closed' || stage === 'uncertain') return;
    choices = undefined;
    selected = undefined;
    const request = begin('reading');
    const current = await journey.readAuthorisedCurrent(context, request.signal);
    if (!request.active) return;
    if (recovery && current.kind === 'current' && current.caseId === locator.caseId
      && current.version >= locator.version && current.status === 'CLOSED') {
      operation = undefined;
      show({ kind: 'closed' });
      return;
    }
    if (current.kind !== 'current' || current.caseId !== locator.caseId || current.version < locator.version
      || current.status !== 'OPEN') {
      operation = undefined;
      show({ kind: recovery ? 'changed' : 'unavailable' });
      return;
    }
    const scope = { caseId: current.caseId, version: current.version };
    if (recovery && current.phase === 'ASSESSMENT') {
      const scene = await transport.request('/api/v1/cases/{id}/scene', 'get', {
        bearerToken: context.bearerToken, signal: request.signal, pathParams: { id: scope.caseId },
      });
      if (!request.active) return;
      operation = undefined;
      const readable = scene.kind === 'data' && scene.data.caseId === scope.caseId && scene.data.caseVersion === scope.version;
      show({ kind: readable ? 'assessment-current' : 'changed' });
      return;
    }
    if (current.phase !== 'INTAKE') {
      operation = undefined;
      show({ kind: recovery ? 'changed' : 'unavailable' });
      return;
    }
    const response = await readSummary(request, scope);
    if (!request.active) return;
    operation = undefined;
    if (response.kind === 'http' && response.status === 422) { show({ kind: 'invalid' }); return; }
    if (response.kind !== 'data' || !exactIntake(response.data, scope)) {
      show({ kind: recovery ? 'changed' : 'unavailable' });
      return;
    }
    const options = response.data.assessmentTargetChoices;
    if (options?.state === 'AVAILABLE') {
      const items = distinguishable(options.items);
      const unidentified = options.hasUnidentifiedChoices || items.length !== options.items.length;
      if (items.length) {
        choices = { locator: scope, items };
        show({ kind: 'choices', names: items.map(item => item.displayName), unidentified, changed: recovery !== undefined });
      } else show({ kind: unidentified ? 'identification' : recovery === 'source' ? 'source-unavailable' : 'unavailable' });
    } else {
      show({ kind: options?.state === 'IDENTIFICATION_REQUIRED' ? 'identification'
        : recovery === 'source' ? 'source-unavailable' : 'unavailable' });
    }
  }

  async function choose(index: number): Promise<void> {
    if (stage !== 'choices' || operation || !choices || !Number.isInteger(index)) return;
    const choice = choices.items[index];
    if (!choice) return;
    const scope = choices.locator;
    choices = undefined;
    const request = begin('reading');
    const result = await readSummary(request, scope, choice.targetPersonId);
    if (!request.active) return;
    operation = undefined;
    if (result.kind === 'http' && result.status === 422) { show({ kind: 'invalid' }); return; }
    if (result.kind === 'http' && result.status === 409) { await loadChoices('conflict'); return; }
    if (result.kind !== 'data' || !exactIntake(result.data, scope) || !exactAllowedAction(result.data, scope)) {
      show({ kind: 'denied' });
      return;
    }
    selected = { locator: scope, choice };
    show({ kind: 'confirm', name: choice.displayName });
  }


  async function confirm(): Promise<void> {
    if (context.readOnly || stage !== 'confirm' || operation || !selected) return;
    const { locator: scope, choice } = selected;
    selected = undefined;
    const request = begin('writing');
    const key = await createKey();
    if (!request.active) return;
    if (!key) {
      operation = undefined;
      selected = { locator: scope, choice };
      show({ kind: 'confirm', name: choice.displayName, keyUnavailable: true });
      return;
    }
    const result = await transport.request('/api/v1/cases/{id}/assessments', 'post', {
      bearerToken: context.bearerToken, signal: request.signal, pathParams: { id: scope.caseId },
      header: { 'Idempotency-Key': key },
      body: { mode, targetPersonId: choice.targetPersonId, expectedCaseVersion: scope.version },
    });
    if (!request.active) return;
    if (result.kind === 'data' && result.data.caseId === scope.caseId && result.data.caseVersion === scope.version + 1
      && result.data.targetPersonId === choice.targetPersonId && result.data.currentNode?.nodeCode === 'A1001') {
      const verified = await verifyStarted(transport, context, request, { caseId: scope.caseId, version: result.data.caseVersion }, choice.targetPersonId);
      if (!request.active) return;
      operation = undefined;
      show({ kind: verified ? 'started' : 'uncertain' });
      return;
    }
    operation = undefined;
    if (result.kind === 'http' && result.status === 409) { await loadChoices('conflict'); return; }
    if (result.kind === 'http' && result.status === 422) {
      if (result.error.code === 'TRACEABLE_PROBLEM_STATEMENT_REQUIRED') await loadChoices('source');
      else show({ kind: 'invalid' });
      return;
    }
    if (result.kind === 'http' && (result.status === 403 || result.status === 401 || result.status === 404)) {
      show({ kind: result.status === 403 ? 'denied' : 'unavailable' });
      return;
    }
    show({ kind: 'uncertain' });
  }

  function clear(): void { invalidate(); show({ kind: 'hidden' }); }
  return { configure, loadChoices, choose, confirm, clear };
}
