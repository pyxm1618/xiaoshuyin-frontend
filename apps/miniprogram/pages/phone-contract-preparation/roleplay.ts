import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney, currentReadIssue } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import { canReadPhoneContracts } from '../phone-contract/reader';
import type { PhoneContractContext } from '../phone-contract/reader';

type Session = components['schemas']['PhoneUseRoleplaySessionDto'];
type Turn = components['schemas']['PhoneUseRoleplayTurnDto'];
type Entry = components['schemas']['PhoneUseRoleplayEntryResponse'];
type Reference = Extract<Entry, {kind: 'HISTORY'}>['reference'];
type Hold = components['schemas']['PhoneUseRoleplayHoldResponse']['reasonCode'];
type Action = { kind: 'start' } | { kind: 'turn'; text: string }
  | { kind: 'rate'; turnId: string; rating: number } | { kind: 'select'; turnId: string };
export type RoleplayState =
  | { kind: 'ready' | 'loading' | 'unavailable' | 'unconfirmed' }
  | { kind: 'hold'; reason: Hold; canResume: boolean;
      version?: string; turns?: Turn[]; pending?: string }
  | { kind: 'resume' | 'open'; version: string; turns: Turn[] }
  | { kind: 'saved-reference'; version: string; round: number }
  | { kind: 'saved'; version: string; selected: Turn };

const entryPath = '/api/v1/cases/{id}/digital-use/roleplays/entry';
const nodePath = '/api/v1/cases/{id}/scene/nodes/{nodeCode}';

export function createRoleplay(transport: Transport, context: PhoneContractContext, locator: CaseLocator,
  render: (state: RoleplayState) => void, makeKey: () => Promise<string | undefined>, signal: TransportSignal) {
  let session: Session | undefined;
  let turns: Turn[] = [];
  let busy = false;
  let held: Action | undefined;
  let startVersion: string | undefined;
  let state: RoleplayState['kind'] = 'unavailable';
  let readDenied = false;
  // A mounted practice is scoped to the original ordinary authority, never an injected content version.
  const binding = { accountId: context.accountId, personId: context.personId, familyId: context.familyId,
    bearerToken: context.bearerToken, caseId: locator.caseId, version: locator.version };
  const sameBinding = () => !signal.cancelled && context.accountId === binding.accountId
    && context.personId === binding.personId && context.familyId === binding.familyId
    && context.bearerToken === binding.bearerToken && locator.caseId === binding.caseId && locator.version === binding.version
    && canReadPhoneContracts(context, locator);
  const writable = () => sameBinding() && !context.readOnly;

  function show(view: RoleplayState): void {
    if (!signal.cancelled) { state = view.kind; render(view); }
  }
  function unavailable(): void {
    session = undefined; turns = []; held = undefined; startVersion = undefined;
    show({ kind: 'unavailable' });
  }
  async function recheckNode() {
    readDenied = false;
    if (!sameBinding()) { readDenied = true; return undefined; }
    const current = await createJourney(transport).readAuthorisedCurrent(context, signal, false, issue => {
      if (issue === 'denied' || issue === 'conflict') readDenied = true;
    });
    if (!sameBinding() || current.kind !== 'current' || current.status !== 'OPEN' || current.caseId !== binding.caseId
      || current.version !== binding.version) {
      if (!sameBinding() || current.kind !== 'unknown') readDenied = true;
      return undefined;
    }
    const response = await transport.request(nodePath, 'get', {
      bearerToken: binding.bearerToken, signal, classifyReadFailure: true, pathParams: { id: binding.caseId, nodeCode: 'A4003' },
    });
    if (sameBinding() && response.kind === 'data' && response.status === 200 && response.data.caseId === binding.caseId
      && response.data.caseVersion === binding.version && response.data.scenePackageVersion === 'v1'
      && response.data.node.nodeCode === 'A4003' && response.data.node.sourceNodeCode === 'A4003') return response.data;
    if (response.kind === 'data' || ['denied', 'conflict'].includes(currentReadIssue(response))) readDenied = true;
    return undefined;
  }
  type Node = NonNullable<Awaited<ReturnType<typeof recheckNode>>>;
  const isAvailable = (node: Node) => node.node.status === 'AVAILABLE' || node.node.status === 'IN_PROGRESS';

  async function currentEntry(active = session): Promise<{ entry: Entry; node: Node } | undefined> {
    const node = await recheckNode();
    if (!node || !sameBinding()) return undefined;
    const result = await transport.request(entryPath, 'get', { bearerToken: binding.bearerToken, signal, classifyReadFailure: true,
      pathParams: { id: binding.caseId }, ...(active ? { query: { sessionId: active.id } } : {}) });
    if (!sameBinding() || result.kind !== 'data' || result.status !== 200) {
      if (!sameBinding() || ['denied', 'conflict'].includes(currentReadIssue(result))) readDenied = true;
      return undefined;
    }
    const entry = result.data;
    if (entry.caseId !== binding.caseId || entry.caseVersion !== binding.version || entry.nodeCode !== 'A4003'
      || entry.scenePackageVersion !== 'v1' || entry.nodeRevision !== node.node.revision
      || !Number.isSafeInteger(entry.nodeRevision) || entry.nodeRevision < 1
      || (entry.kind === 'HISTORY' ? node.node.status !== 'COMPLETED' : !isAvailable(node))) { readDenied = true; return undefined; }
    return { entry, node };
  }
  function history(node: Node, ref: Reference, exact?: { session: Session; turn: Turn }) {
    if (!Number.isSafeInteger(ref.revision) || ref.revision < 1) return false;
    const matching = node.artifacts.filter(artifact => artifact.id === ref.artifactId && artifact.revision === ref.revision
      && artifact.type === 'PHONE_USE_ROLEPLAY_SELECTION' && artifact.sourceNodeCode === 'A4003' && artifact.schemaVersion === 'v1'
      && node.node.outputRefs.some(output => output.type === 'SCENE_ARTIFACT' && output.id === artifact.id)
      && artifact.data.provenance === 'SIMULATION' && artifact.data.actorPersonId === binding.personId
      && artifact.data.professionalContentVersion === ref.professionalContentVersion
      && artifact.data.roundNumber === ref.roundNumber && Number.isSafeInteger(ref.roundNumber) && ref.roundNumber > 0
      && typeof artifact.data.roleplaySessionId === 'string' && typeof artifact.data.selectedTurnId === 'string'
      && (!session || artifact.data.roleplaySessionId === session.id)
      && (!exact || (artifact.data.roleplaySessionId === exact.session.id && artifact.data.selectedTurnId === exact.turn.id
        && ref.roundNumber === exact.turn.roundNumber && ref.professionalContentVersion === exact.session.professionalContentVersion)));
    return matching.length === 1;
  }
  function matchesResume(entry: Entry, active: Session): boolean {
    return entry.kind === 'READY' && entry.mode === 'RESUME' && entry.session.id === active.id
      && entry.session.revision === active.revision && entry.professionalContentVersion === active.professionalContentVersion
      && active.status === 'OPEN' && writable();
  }
  function matchesSession(data: Session, version: string): boolean {
    return data.actorPersonId === binding.personId && data.familyId === binding.familyId && data.caseId === binding.caseId
      && data.scenePackageVersion === 'v1' && data.professionalContentVersion === version
      && data.simulationRole === 'ADULT_PLAYS_CHILD_AI_SIMULATES_PARENT'
      && Number.isSafeInteger(data.revision) && data.revision > 0;
  }
  function waiting(reason: Hold, action?: Action): void {
    held = action;
    const version = session?.professionalContentVersion;
    show({ kind: 'hold', reason, canResume: !!action,
      ...(version ? { version, turns: [...turns] } : {}),
      ...(action?.kind === 'turn' && version ? { pending: action.text.trim() } : {}) });
  }
  async function open(): Promise<void> {
    if (busy || signal.cancelled || state === 'unconfirmed') return;
    // A pending HOLD is retried only by the explicit retry action, not by a read.
    if (held) return;
    busy = true;
    show({ kind: 'loading' });
    try {
      const current = await currentEntry();
      if (!current) { unavailable(); return; }
      const { entry, node } = current;
      if (entry.kind === 'HISTORY') {
        if (!history(node, entry.reference)) { unavailable(); return; }
        const { professionalContentVersion, roundNumber } = entry.reference;
        session = undefined; turns = []; startVersion = undefined;
        show({ kind: 'saved-reference', version: professionalContentVersion, round: roundNumber });
      } else if (entry.kind === 'HOLD') waiting(entry.reasonCode);
      else if (!writable()) unavailable();
      else if (session && matchesResume(entry, session)) show({ kind: 'resume', version: session.professionalContentVersion, turns: [...turns] });
      else if (!session && entry.mode === 'START') { startVersion = entry.professionalContentVersion; show({ kind: 'ready' }); }
      else unavailable();
    } finally { busy = false; }
  }
  async function resume(): Promise<void> {
    if (busy || state !== 'resume' || !session || !writable()) return;
    busy = true;
    const active = session;
    show({ kind: 'loading' });
    try {
      const current = await currentEntry(active);
      if (current?.entry.kind === 'HOLD') waiting(current.entry.reasonCode);
      else if (current && matchesResume(current.entry, active)) show({ kind: 'open', version: active.professionalContentVersion, turns: [...turns] });
      else unavailable();
    } finally { busy = false; }
  }
  async function uncertain(active?: Session): Promise<void> {
    held = undefined;
    // No result or subsequent READY pointer is a receipt for a missing write.
    // Re-check the authority, never dispatch another command from this state.
    const current = await currentEntry(active);
    if (!sameBinding() || !writable() || readDenied) { unavailable(); return; }
    if (current && current.entry.kind === 'READY' && active && !matchesResume(current.entry, active)) { unavailable(); return; }
    show({ kind: 'unconfirmed' });
  }
  function ownTurn(turn: Turn, chosen: Turn): boolean {
    return turn.id === chosen.id && turn.sessionId === chosen.sessionId && turn.roundNumber === chosen.roundNumber
      && turn.simulatedChildInput === chosen.simulatedChildInput && turn.simulatedParentOutput === chosen.simulatedParentOutput
      && turn.provenance === 'SIMULATION' && turn.modelRef === chosen.modelRef && turn.promptVersionRef === chosen.promptVersionRef;
  }
  async function act(action: Action, retry = false): Promise<string | undefined> {
    if (busy || !writable() || (retry ? state !== 'hold' || held !== action
      : action.kind === 'start' ? state !== 'ready' : state !== 'open')) return;
    const active = session;
    const version = active?.professionalContentVersion ?? startVersion;
    if (!version || (action.kind === 'start' ? !!active : !active)) return;
    const chosen = action.kind === 'rate' || action.kind === 'select' ? turns.find(turn => turn.id === action.turnId) : undefined;
    if (action.kind === 'rate' && (!chosen || !Number.isInteger(action.rating) || action.rating < 1 || action.rating > 5)) return;
    if (action.kind === 'select' && (!chosen?.userRating || turns.length < 2)) return;
    if (action.kind === 'turn' && (!action.text.trim() || action.text.length > 8000)) return;
    busy = true; held = undefined;
    show({ kind: 'loading' });
    let verifiedTurnText: string | undefined;
    try {
      const current = await currentEntry(active);
      if (!current || !writable()) { unavailable(); return; }
      const { entry } = current;
      if (entry.kind === 'HOLD') { waiting(entry.reasonCode, action); return; }
      if (action.kind === 'start' ? entry.kind !== 'READY' || entry.mode !== 'START' || entry.professionalContentVersion !== version
        : !active || !matchesResume(entry, active)) { unavailable(); return; }
      const key = await makeKey();
      if (!writable()) { unavailable(); return; }
      if (!key) { unavailable(); return; }
      const options = { bearerToken: binding.bearerToken, signal, header: { 'Idempotency-Key': key } };
      const expectedCaseVersion = binding.version;
      const denied = (result: {kind: string; status?: number}) => result.kind === 'http' && [401, 403, 404, 409, 422].includes(result.status ?? 0);
      if (action.kind === 'start') {
        const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays', 'post', {
          ...options, pathParams: { id: binding.caseId }, body: { expectedCaseVersion, professionalContentVersion: version },
        });
        if (!writable() || denied(result)) { unavailable(); return; }
        if (result.kind === 'data' && result.status === 200) { waiting(result.data.reasonCode, action); return; }
        if (result.kind !== 'data' || result.status !== 201 || !matchesSession(result.data, version)
          || result.data.status !== 'OPEN' || result.data.selectedTurnId !== null || result.data.completedAt !== null) { await uncertain(active); return; }
        session = result.data;
      } else if (active) {
        const pathParams = { id: binding.caseId, sessionId: active.id };
        if (action.kind === 'turn') {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, expectedSessionRevision: active.revision,
              simulatedChildInput: action.text.trim() },
          });
          if (!writable() || denied(result)) { unavailable(); return; }
          if (result.kind === 'data' && result.status === 200) { waiting(result.data.reasonCode, action); return; }
          if (result.kind !== 'data' || result.status !== 201 || result.data.sessionId !== active.id
            || result.data.simulatedChildInput !== action.text.trim() || !result.data.simulatedParentOutput.trim()
            || result.data.roundNumber !== turns.length + 1 || turns.some(turn => turn.id === result.data.id)
            || result.data.provenance !== 'SIMULATION' || result.data.userRating !== null) { await uncertain(active); return; }
          turns = [...turns, result.data];
          verifiedTurnText = result.data.simulatedChildInput;
        } else if (action.kind === 'rate') {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, turnId: action.turnId, rating: action.rating },
          });
          if (!writable() || denied(result)) { unavailable(); return; }
          if (result.kind !== 'data' || result.status !== 200 || !chosen || !ownTurn(result.data, chosen) || result.data.userRating !== action.rating) {
            await uncertain(active); return;
          }
          turns = turns.map(turn => turn.id === action.turnId ? result.data : turn);
        } else {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, expectedSessionRevision: active.revision,
              expectedNodeRevision: entry.nodeRevision, turnId: action.turnId },
          });
          if (!writable() || denied(result)) { unavailable(); return; }
          if (result.kind !== 'data' || result.status !== 200) { await uncertain(active); return; }
          const receipt = result.data;
          if ('kind' in receipt) { waiting(receipt.reasonCode, action); return; }
          const { session: completed, selectedTurn } = receipt;
          if (!matchesSession(completed, version) || completed.id !== active.id || completed.status !== 'COMPLETED'
            || completed.selectedTurnId !== action.turnId || completed.revision <= active.revision || !completed.completedAt
            || !chosen || !ownTurn(selectedTurn, chosen) || selectedTurn.userRating !== chosen.userRating) { await uncertain(active); return; }
          const after = await currentEntry(completed);
          if (!writable() || !after || after.entry.kind !== 'HISTORY'
            || !history(after.node, after.entry.reference, { session: completed, turn: selectedTurn })) { await uncertain(active); return; }
          session = completed;
          show({ kind: 'saved', version, selected: selectedTurn });
          return;
        }
      }
      show({ kind: 'open', version, turns: [...turns] });
      return verifiedTurnText;
    } finally { busy = false; }
  }
  return { open, resume, act, retry: async () => (held ? act(held, true) : undefined) };
}
