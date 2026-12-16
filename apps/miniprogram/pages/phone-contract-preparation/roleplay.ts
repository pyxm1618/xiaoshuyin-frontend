import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import { canReadPhoneContracts } from '../phone-contract/reader';
import type { PhoneContractContext } from '../phone-contract/reader';

type Session = components['schemas']['PhoneUseRoleplaySessionDto'];
type Turn = components['schemas']['PhoneUseRoleplayTurnDto'];
type Hold = components['schemas']['PhoneUseRoleplayHoldResponse']['reasonCode'];
type Action = { kind: 'start' } | { kind: 'turn'; text: string }
  | { kind: 'rate'; turnId: string; rating: number } | { kind: 'select'; turnId: string };
export type RoleplayState =
  | { kind: 'ready' | 'loading' | 'unavailable' | 'unconfirmed' }
  | { kind: 'hold'; reason: Hold | 'PROFESSIONAL_CONTENT_NOT_VERIFIED'; canResume: boolean;
      version?: string; turns?: Turn[]; pending?: string }
  | { kind: 'open'; version: string; turns: Turn[] }
  | { kind: 'saved-reference'; version: string; round: number }
  | { kind: 'saved'; version: string; selected: Turn };

export function createRoleplay(transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  render: (state: RoleplayState) => void, makeKey: () => Promise<string | undefined>, signal: TransportSignal) {
  let session: Session | undefined;
  let turns: Turn[] = [];
  let busy = false;
  let held: Action | undefined;
  const approvedVersion = context.phoneContractRoleplay?.professionalContentVersion;

  function show(state: RoleplayState): void {
    if (!signal.cancelled) render(state);
  }

  async function recheckNode() {
    if (!approvedVersion || context.phoneContractRoleplay?.professionalContentVersion !== approvedVersion
      || !canReadPhoneContracts(context, locator) || signal.cancelled) return undefined;
    const current = await createJourney(transport).readAuthorisedCurrent(context, signal);
    if (current.kind !== 'current' || current.status !== 'OPEN' || current.caseId !== locator.caseId
      || current.version !== locator.version) return undefined;
    const response = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
      bearerToken: context.bearerToken, signal, pathParams: { id: locator.caseId, nodeCode: 'A4003' },
    });
    if (response.kind === 'data' && response.status === 200 && response.data.caseId === locator.caseId
      && response.data.caseVersion === locator.version && response.data.node.nodeCode === 'A4003'
      && response.data.node.sourceNodeCode === 'A4003') return response.data;
    return undefined;
  }

  const isAvailable = (node: Awaited<ReturnType<typeof recheckNode>>) =>
    node?.node.status === 'AVAILABLE' || node?.node.status === 'IN_PROGRESS';

  async function open(): Promise<void> {
    if (!approvedVersion) {
      show({ kind: 'hold', reason: 'PROFESSIONAL_CONTENT_NOT_VERIFIED', canResume: false });
      return;
    }
    show({ kind: 'loading' });
    const current = await recheckNode();
    if (current?.node.status === 'COMPLETED' && approvedVersion) {
      const matching = current.artifacts.filter(artifact => artifact.type === 'PHONE_USE_ROLEPLAY_SELECTION'
        && artifact.sourceNodeCode === 'A4003' && artifact.schemaVersion === 'v1'
        && current.node.outputRefs.some(ref => ref.type === 'SCENE_ARTIFACT' && ref.id === artifact.id)
        && artifact.data.provenance === 'SIMULATION' && artifact.data.actorPersonId === context.personId
        && artifact.data.professionalContentVersion === approvedVersion
        && typeof artifact.data.roleplaySessionId === 'string' && typeof artifact.data.selectedTurnId === 'string');
      const round = matching.length === 1 ? matching[0]?.data.roundNumber : undefined;
      if (typeof round === 'number' && Number.isInteger(round) && round > 0) {
        show({ kind: 'saved-reference', version: approvedVersion, round });
        return;
      }
    }
    show({ kind: isAvailable(current) ? 'ready' : 'unavailable' });
  }

  function matchesSession(data: Session): boolean {
    return data.actorPersonId === context.personId && data.familyId === context.familyId && data.caseId === locator.caseId
      && data.professionalContentVersion === approvedVersion && data.simulationRole === 'ADULT_PLAYS_CHILD_AI_SIMULATES_PARENT';
  }

  function updateTurn(turn: Turn): void {
    turns = turns.map(existing => existing.id === turn.id ? turn : existing);
  }

  function hold(action: Action, reason: Hold): void {
    held = action;
    if (action.kind === 'turn' && approvedVersion) {
      show({ kind: 'hold', reason, canResume: true, version: approvedVersion,
        turns: [...turns], pending: action.text.trim() });
      return;
    }
    show({ kind: 'hold', reason, canResume: true });
  }

  async function act(action: Action): Promise<string | undefined> {
    if (busy || signal.cancelled || !approvedVersion || (action.kind === 'start' ? !!session : !session)) return;
    const active = session;
    const chosen = action.kind === 'rate' || action.kind === 'select' ? turns.find(turn => turn.id === action.turnId) : undefined;
    if (action.kind === 'rate' && (!chosen || !Number.isInteger(action.rating) || action.rating < 1 || action.rating > 5)) return;
    if (action.kind === 'select' && (!chosen?.userRating || turns.length < 2)) return;
    if (action.kind === 'turn' && (!action.text.trim() || action.text.length > 8000)) return;

    busy = true;
    held = undefined;
    show({ kind: 'loading' });
    let verifiedTurnText: string | undefined;
    try {
      const node = await recheckNode();
      if (!node || !isAvailable(node)) { show({ kind: 'unavailable' }); return; }
      const key = await makeKey();
      if (signal.cancelled) return;
      if (!key || context.phoneContractRoleplay?.professionalContentVersion !== approvedVersion) {
        show({ kind: 'unavailable' }); return;
      }
      const options = { bearerToken: context.bearerToken, signal, header: { 'Idempotency-Key': key } };
      const expectedCaseVersion = locator.version;
      if (action.kind === 'start') {
        const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays', 'post', {
          ...options, pathParams: { id: locator.caseId }, body: { expectedCaseVersion, professionalContentVersion: approvedVersion },
        });
        if (result.kind === 'data' && result.status === 200) { hold(action, result.data.reasonCode); return; }
        if (result.kind !== 'data' || result.status !== 201 || !matchesSession(result.data)
          || result.data.status !== 'OPEN' || result.data.selectedTurnId) { show({ kind: 'unconfirmed' }); return; }
        session = result.data;
      } else if (active) {
        const pathParams = { id: locator.caseId, sessionId: active.id };
        if (action.kind === 'turn') {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, expectedSessionRevision: active.revision,
              simulatedChildInput: action.text.trim() },
          });
          if (result.kind === 'data' && result.status === 200) { hold(action, result.data.reasonCode); return; }
          if (result.kind !== 'data' || result.status !== 201 || result.data.sessionId !== active.id
            || result.data.simulatedChildInput !== action.text.trim() || !result.data.simulatedParentOutput.trim()
            || result.data.roundNumber !== turns.length + 1) { show({ kind: 'unconfirmed' }); return; }
          turns = [...turns, result.data];
          verifiedTurnText = result.data.simulatedChildInput;
        } else if (action.kind === 'rate') {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, turnId: action.turnId, rating: action.rating },
          });
          if (result.kind !== 'data' || result.status !== 200 || result.data.sessionId !== active.id
            || result.data.id !== action.turnId || result.data.userRating !== action.rating
            || result.data.simulatedParentOutput !== chosen?.simulatedParentOutput) {
            show({ kind: 'unconfirmed' }); return;
          }
          updateTurn(result.data);
        } else {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, expectedSessionRevision: active.revision,
              expectedNodeRevision: node.node.revision, turnId: action.turnId },
          });
          if (result.kind !== 'data' || result.status !== 200) { show({ kind: 'unconfirmed' }); return; }
          const receipt = result.data;
          if ('kind' in receipt) { hold(action, receipt.reasonCode); return; }
          const { session: completed, selectedTurn } = receipt;
          if (!matchesSession(completed) || completed.id !== active.id || completed.status !== 'COMPLETED'
            || completed.selectedTurnId !== action.turnId || selectedTurn.id !== action.turnId
            || selectedTurn.sessionId !== active.id || !selectedTurn.userRating
            || selectedTurn.simulatedParentOutput !== chosen?.simulatedParentOutput
            || (await recheckNode())?.node.status !== 'COMPLETED') { show({ kind: 'unconfirmed' }); return; }
          session = completed;
          show({ kind: 'saved', version: approvedVersion, selected: selectedTurn });
          return;
        }
      }
      show({ kind: 'open', version: approvedVersion, turns });
      return verifiedTurnText;
    } finally {
      busy = false;
    }
  }

  return { open, act, retry: async () => (held ? act(held) : undefined) };
}
