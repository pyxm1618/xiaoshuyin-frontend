import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createJourney, currentReadIssue } from '../family-entry/journey';
import type { CaseLocator } from '../family-entry/journey';
import { canReadPhoneContracts } from '../phone-contract/reader';
import type { PhoneContractContext } from '../phone-contract/reader';
import { noticeHash as artifactFingerprint } from '../guardian-consent/notice-hash';

type Session = components['schemas']['PhoneUseRoleplaySessionDto'];
type Turn = components['schemas']['PhoneUseRoleplayTurnDto'];
type Entry = components['schemas']['PhoneUseRoleplayEntryResponse'];
type Reference = Extract<Entry, {kind: 'HISTORY'}>['reference'];
type CommandHold = components['schemas']['PhoneUseRoleplayHoldResponse'];
type Hold = CommandHold['reasonCode'];
type SessionPointer = Pick<Session, 'id' | 'revision' | 'status' | 'professionalContentVersion'>;
type TurnSource = Pick<Turn, 'id' | 'sessionId' | 'roundNumber' | 'modelRef' | 'promptVersionRef'>
  & { professionalContentVersion: string };
// Only a SELECT that reached the command boundary has this pending identity.
// It carries no transcript, retry action or idempotency key. The known turn,
// the pending command and the independently verified reference are distinct.
type SelectionCheck = { session: SessionPointer; source: TurnSource; beforeNodeRevision: number; received: boolean };
// The actual trusted receipt may be shown only after reference reconciliation.
// Unlike minimal evidence, this private display material is lost on clear.
type SelectionReceipt = { session: Session; turn: Turn };
// Confirmed C records the existing INSERT-only row, separately from the
// node CAS and from the known selected turn. Only ephemeral digests are
// retained, never the displayed artifact body or a private transcript.
type ArtifactEvidence = { id: string; revision: number; fingerprint: string;
  sessionId: string; turnId: string; round: number; professionalFingerprint: string;
  modelFingerprint: string | undefined; promptFingerprint: string | undefined };
type TurnSlot = Pick<ArtifactEvidence, 'turnId' | 'sessionId' | 'round'>;
type TurnIdentity = TurnSlot & Pick<ArtifactEvidence, 'professionalFingerprint' | 'modelFingerprint' | 'promptFingerprint'>;
type Action = { kind: 'start' } | { kind: 'turn'; text: string }
  | { kind: 'rate'; turnId: string; rating: number } | { kind: 'select'; turnId: string };
export type RoleplayState =
  | { kind: 'ready' | 'loading' | 'unavailable' | 'read-pending' }
  | { kind: 'unconfirmed'; canCheckSelection?: true }
  | { kind: 'hold'; reason: Hold; canResume: boolean;
      version?: string; turns?: Turn[]; pending?: string; pendingLabel?: string }
  | { kind: 'resume'; version: string; turns: Turn[]; pending?: string; pendingLabel?: string; canRetry?: true }
  | { kind: 'open'; version: string; turns: Turn[]; canSelect?: true }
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
  let readScopeLost = false;
  let selectionCheck: SelectionCheck | undefined;
  let selectionReceipt: SelectionReceipt | undefined;
  // Nonrecoverable command uncertainty cannot be promoted into a fresh
  // practice or an inferred selection merely by clearing the visible panel.
  let blockedAfterUncertainCommand = false;
  // This evidence belongs only to this controller's authenticated binding.
  // NODE and ENTRY agreeing with each other are insufficient if both lag a
  // previously established node. The node status itself is CAS-versioned;
  // readiness and HOLD reason can change without a node write.
  let verifiedNode: { revision: number; status: string; historyKey?: string } | undefined;
  let verifiedArtifact: ArtifactEvidence | undefined;
  const observedArtifacts = new Map<string, ArtifactEvidence>();
  const observedArtifactVersions = new Map<number, string>();
  let selectionSource: TurnSource | undefined;
  // Source identity of an already verified TURN is not proof that it was
  // selected. It must survive clearing the private display on an untrusted
  // read within the same binding, without retaining the original text/rating.
  const knownPracticeSources = new Map<string, TurnSource>();
  // A mounted practice is scoped to the original ordinary authority, never an injected content version.
  const binding = { accountId: context.accountId, personId: context.personId, familyId: context.familyId,
    bearerToken: context.bearerToken, caseId: locator.caseId, version: locator.version };
  const sameBinding = () => !signal.cancelled && sameStoredUuid(context.accountId, binding.accountId)
    && sameStoredUuid(context.personId, binding.personId) && sameStoredUuid(context.familyId, binding.familyId)
    && context.bearerToken === binding.bearerToken && sameStoredUuid(locator.caseId, binding.caseId) && locator.version === binding.version
    && canReadPhoneContracts(context, locator);
  const writable = () => sameBinding() && !context.readOnly;

  function show(view: RoleplayState): void {
    if (!signal.cancelled) { state = view.kind; render(view); }
  }
  function unavailable(forgetReference = false): void {
    // A reference that is temporarily unverifiable must not be shown, and
    // private practice content must be discarded. Its already verified minimal
    // provenance and versioned identity, however, belong to this read binding,
    // not the current display. Forget both only when that scope actually ends.
    if (forgetReference || readScopeLost || !sameBinding()) {
      if (verifiedNode) delete verifiedNode.historyKey;
      verifiedArtifact = undefined; observedArtifacts.clear(); observedArtifactVersions.clear();
      selectionSource = undefined; knownPracticeSources.clear();
      selectionCheck = undefined;
      blockedAfterUncertainCommand = false;
    }
    // Losing write authority also ends pending command reconciliation. A
    // separately still-authorized reader can retain only its source fact.
    if (!writable()) { selectionCheck = undefined; blockedAfterUncertainCommand = false; }
    selectionReceipt = undefined;
    session = undefined; turns = []; held = undefined; startVersion = undefined;
    show({ kind: 'unavailable' });
  }
  // A read that returned no authoritative result is not a changed authority.
  // Never expose retained private progress while this binding is unverified.
  // A real changed/denied scope, on the other hand, discards it immediately.
  function readPending(action = held): void {
    if (readDenied || !sameBinding() || !writable() || (!session && !startVersion && !action && !selectionSource && !verifiedArtifact)) { unavailable(); return; }
    held = action;
    show({ kind: 'read-pending' });
  }
  function deniedRead(result: { kind: string; status?: number; readFailureStatus?: number }): boolean {
    const issue = currentReadIssue(result);
    return issue === 'denied' || issue === 'conflict'
      || (result.kind === 'http' ? result.status : result.readFailureStatus) === 422;
  }
  // Definite scope loss discards reference evidence. A structurally
  // inconsistent read can deny an active operation without ending its reader.
  function denyReadScope(): void {
    readDenied = true;
    readScopeLost = true;
  }
  async function recheckNode() {
    readDenied = false;
    readScopeLost = false;
    if (!sameBinding()) { denyReadScope(); return undefined; }
    let sawReadFailure = false;
    const current = await createJourney(transport).readAuthorisedCurrent(context, signal, false, issue => {
      sawReadFailure = true;
      if (issue === 'denied' || issue === 'conflict') denyReadScope();
    });
    if (!sameBinding() || current.kind !== 'current' || current.status !== 'OPEN' || !sameStoredUuid(current.caseId, binding.caseId)
      || current.version !== binding.version) {
      if (!sameBinding() || current.kind !== 'unknown') denyReadScope();
      else if (!sawReadFailure) readDenied = true;
      return undefined;
    }
    const response = await transport.request(nodePath, 'get', {
      bearerToken: binding.bearerToken, signal, classifyReadFailure: true, pathParams: { id: binding.caseId, nodeCode: 'A4003' },
    });
    if (sameBinding() && response.kind === 'data' && response.status === 200 && sameStoredUuid(response.data.caseId, binding.caseId)
      && response.data.caseVersion === binding.version && response.data.scenePackageVersion === 'v1'
      && response.data.node.nodeCode === 'A4003' && response.data.node.sourceNodeCode === 'A4003') return response.data;
    if (!sameBinding() || deniedRead(response)) denyReadScope();
    else if (response.kind === 'data') readDenied = true;
    return undefined;
  }
  type Node = NonNullable<Awaited<ReturnType<typeof recheckNode>>>;
  const isAvailable = (node: Node) => node.node.status === 'AVAILABLE' || node.node.status === 'IN_PROGRESS';

  // NODE and ENTRY are independent requests. A legitimate HOLD or completion
  // can advance the first snapshot before the second. Only an already known,
  // still-bound, not-dispatched intent may survive such an unpaired read.
  // This is permission to *retain privately for rechecking*, never to render,
  // advance either revision floor, adopt a session or send any command.
  function canRecheckUnissuedPair(active: SessionPointer | undefined, node: Node, entry: Entry): boolean {
    if (!writable() || selectionCheck || blockedAfterUncertainCommand || verifiedArtifact) return false;
    const first = node.node.revision, second = entry.nodeRevision;
    if (!Number.isSafeInteger(first) || first < 1 || !Number.isSafeInteger(second) || second < 1 || first === second) return false;
    const nodeCompleted = node.node.status === 'COMPLETED', entryCompleted = entry.kind === 'HISTORY';
    if (!nodeCompleted && !isAvailable(node)) return false;
    // Across the two versioned snapshots, active can reach COMPLETED, not
    // the reverse in this same binding. Either response may be a stale view;
    // do not treat even a plausible ordering as a verified paired result.
    if (nodeCompleted !== entryCompleted && (nodeCompleted ? first <= second : second <= first)) return false;
    if (session) {
      if (!active || session.status !== 'OPEN' || active.status !== 'OPEN' || !sameStoredUuid(active.id, session.id)
        || active.revision !== session.revision || active.professionalContentVersion !== session.professionalContentVersion) return false;
      if (entry.kind === 'READY') return matchesResume(entry, active);
      // Read-only HOLD is scoped by the exact sessionId query. A completion
      // pointer is not evidence of its stored artifact until the next paired
      // NODE/ENTRY verifies the actual session, source and reference.
      if (entry.kind === 'HOLD') return true;
      return entry.reference.professionalContentVersion === active.professionalContentVersion
        && Number.isSafeInteger(entry.reference.revision) && entry.reference.revision > 0
        && Number.isSafeInteger(entry.reference.roundNumber) && entry.reference.roundNumber > 0;
    }
    if (active || !startVersion) return false;
    return entry.kind === 'HOLD' || matchesStart(entry);
  }

  function credibleNodeRevision(revision: number, status: string, historyKey?: string): boolean {
    return Number.isSafeInteger(revision) && revision > 0 && (!verifiedNode
      || revision > verifiedNode.revision
      || (revision === verifiedNode.revision && status === verifiedNode.status
        && (historyKey === undefined || verifiedNode.historyKey === undefined || historyKey === verifiedNode.historyKey)));
  }
  function rememberNode(revision: number, status: string, historyKey?: string): void {
    if (!credibleNodeRevision(revision, status, historyKey)) return;
    if (!verifiedNode || revision !== verifiedNode.revision) verifiedNode = { revision, status };
    // The chosen artifact is an output reference of the same versioned
    // stored node. A different reference at that same revision is not another
    // valid current result. Higher revisions can have a legitimate correction.
    if (historyKey !== undefined) verifiedNode.historyKey = historyKey;
  }
  type CurrentRead = { entry: Entry; history?: CurrentHistoryProof | undefined };
  async function currentEntry(active: SessionPointer | undefined = session): Promise<CurrentRead | undefined> {
    // This boundary is read-only, even if the platform unexpectedly rejects
    // rather than returning its ordinary typed failure. No command was sent here.
    try { return await readEntry(active); }
    catch { if (!sameBinding()) denyReadScope(); return undefined; }
  }
  async function readEntry(active: SessionPointer | undefined): Promise<CurrentRead | undefined> {
    const node = await recheckNode();
    if (!node || !sameBinding()) return undefined;
    const result = await transport.request(entryPath, 'get', { bearerToken: binding.bearerToken, signal, classifyReadFailure: true,
      pathParams: { id: binding.caseId }, ...(active ? { query: { sessionId: active.id } } : {}) });
    if (!sameBinding() || result.kind !== 'data' || result.status !== 200) {
      if (!sameBinding() || deniedRead(result)) denyReadScope();
      return undefined;
    }
    const entry = result.data;
    if (!sameStoredUuid(entry.caseId, binding.caseId) || entry.caseVersion !== binding.version || entry.nodeCode !== 'A4003'
      || entry.scenePackageVersion !== 'v1'
      || !Number.isSafeInteger(entry.nodeRevision) || entry.nodeRevision < 1) {
      // A contradictory scope claim must never release old private practice
      // content; only existing minimal verified reference evidence survives.
      readDenied = true;
      return undefined;
    }
    if (entry.nodeRevision !== node.node.revision
      || (entry.kind === 'HISTORY' ? node.node.status !== 'COMPLETED' : !isAvailable(node))) {
      // No action is authorized by an unpaired result. Distinguish a
      // plausible versioned transition for an existing local unissued
      // session/intent from a false identity or impossible scoped state.
      if (!canRecheckUnissuedPair(active, node, entry)) readDenied = true;
      return undefined;
    }
    // A stale or contradictory snapshot is not a revoked binding. Keep any
    // retained intent/progress private while the user checks again, and do not
    // send a command or raise the floor from this read.
    if (!credibleNodeRevision(entry.nodeRevision, node.node.status)) return undefined;
    if ((active?.status === 'COMPLETED' || verifiedArtifact) && entry.kind !== 'HISTORY') return undefined;
    if (selectionCheck?.received && (entry.nodeRevision < selectionCheck.beforeNodeRevision + 1
      || (entry.nodeRevision === selectionCheck.beforeNodeRevision + 1 && entry.kind !== 'HISTORY'))) return undefined;

    // Advance only from a genuinely usable pair for this known session or
    // authorized history; a mismatched ID, version, artifact or incomplete
    // read is never new monotonic evidence. A completed receipt waiting for
    // its independent HISTORY is not permission to open a new practice.
    if (entry.kind === 'HISTORY') {
      const candidate = currentHistory(node, entry);
      if (candidate?.proof.kind === 'verified') {
        if (!credibleNodeRevision(entry.nodeRevision, node.node.status, candidate.proof.historyKey)) return undefined;
        if (candidate.advanceNode) {
          rememberArtifact(candidate.proof.artifact);
          rememberNode(entry.nodeRevision, node.node.status, candidate.proof.historyKey);
        }
      }
      // Use the exact proof just checked against the *prior* C in the
      // presentation/reconciliation path, not a second weaker validator.
      return { entry, history: candidate };
    }
    if (entry.kind === 'HOLD' || (active ? matchesResume(entry, active) : matchesStart(entry))) {
      rememberNode(entry.nodeRevision, node.node.status);
    }
    return { entry };
  }
  type Artifact = Node['artifacts'][number];
  type HistoryProof = { kind: 'verified'; historyKey: string; artifact: ArtifactEvidence; known?: TurnSource }
    | { kind: 'source-conflict' | 'mismatch' };
  type CurrentHistoryProof = { kind: 'selected' | 'current'; proof: HistoryProof; advanceNode: boolean };
  // The transport supplies JSON, not object insertion order. Keep arrays
  // ordered (as PostgreSQL JSONB does), distinguish types and absent keys,
  // and reuse the existing mini-program runtime SHA-256 implementation.
  function canonicalJson(value: unknown): string | undefined {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
    if (typeof value === 'number') return Number.isFinite(value) ? JSON.stringify(value) : undefined;
    if (typeof value !== 'object') return undefined;
    const parts: string[] = [];
    if (Array.isArray(value)) {
      for (const element of value) {
        const encoded = canonicalJson(element);
        if (encoded === undefined) return undefined;
        parts.push(encoded);
      }
      return '[' + parts.join(',') + ']';
    }
    const row = value as Record<string, unknown>;
    for (const key of Object.keys(row).sort()) {
      const encoded = canonicalJson(row[key]);
      if (encoded === undefined) return undefined;
      parts.push(JSON.stringify(key) + ':' + encoded);
    }
    return '{' + parts.join(',') + '}';
  }
  function sourceFingerprint(value: unknown): { fingerprint?: string } | undefined {
    // Existing historical model/Prompt absence makes no explicit claim.
    // Do not force a missing/null source to a particular current value.
    if (value === undefined || value === null) return {};
    if (typeof value !== 'string') return undefined;
    const fingerprint = artifactFingerprint(JSON.stringify(value));
    return fingerprint === undefined ? undefined : { fingerprint };
  }
  function comparableSourceRef(ref: Artifact['sourceRefs'][number]) {
    // The generated union assigns UUIDs to the six ordinary reference
    // types and the RECORD_MARKER evidence entries. Keep type, order,
    // markerCode and all other fields exact; never normalize arbitrary JSON.
    return ref.type === 'RECORD_MARKER'
      ? { ...ref, evidenceRefs: ref.evidenceRefs.map(evidence => ({ ...evidence, id: uuidKey(evidence.id) })) }
      : { ...ref, id: uuidKey(ref.id) };
  }
  function artifactEvidence(artifact: Artifact): ArtifactEvidence | undefined {
    const { modelRef, promptVersionRef, ...data } = artifact.data;
    const { roleplaySessionId: sessionId, selectedTurnId: turnId, actorPersonId, roundNumber: round, professionalContentVersion: version } = data;
    if (!storedArtifactId(sessionId) || !storedArtifactId(turnId) || !storedArtifactId(actorPersonId) || typeof round !== 'number'
      || !Number.isSafeInteger(round) || round < 1 || typeof version !== 'string') return undefined;
    // The SELECT artifact explicitly stores these three UUID identities.
    // Normalize only that immutable comparison projection, not mutable UI
    // data, opaque model/Prompt/version, arbitrary strings or outbound IDs.
    const canonical = canonicalJson({ ...artifact, id: uuidKey(artifact.id),
      sourceRefs: artifact.sourceRefs.map(comparableSourceRef),
      data: { ...data, roleplaySessionId: uuidKey(sessionId), selectedTurnId: uuidKey(turnId), actorPersonId: uuidKey(actorPersonId) } });
    const fingerprint = canonical === undefined ? undefined : artifactFingerprint(canonical);
    const professionalFingerprint = artifactFingerprint(JSON.stringify(version));
    const model = sourceFingerprint(modelRef), prompt = sourceFingerprint(promptVersionRef);
    if (fingerprint === undefined || professionalFingerprint === undefined || !model || !prompt) return undefined;
    return { id: uuidKey(artifact.id), revision: artifact.revision, fingerprint, sessionId: uuidKey(sessionId), turnId: uuidKey(turnId), round, professionalFingerprint,
      modelFingerprint: model.fingerprint, promptFingerprint: prompt.fingerprint };
  }
  function compatibleSources(old: TurnIdentity, next: TurnIdentity): boolean {
    const compatible = (before: string | undefined, after: string | undefined) =>
      before === undefined || after === undefined || before === after;
    return compatible(old.modelFingerprint, next.modelFingerprint) && compatible(old.promptFingerprint, next.promptFingerprint);
  }
  function compatibleArtifact(old: ArtifactEvidence, next: ArtifactEvidence): boolean {
    return old.id === next.id && old.revision === next.revision && old.fingerprint === next.fingerprint
      && compatibleSources(old, next);
  }
  // PostgreSQL UUID equality is independent of textual hexadecimal case.
  // Migration 017 makes turn.id global and (session_id, round_number)
  // unique. An observed ID and its slot can never be reassigned.
  function uuidKey(value: string): string { return value.toLowerCase(); }
  function sameStoredUuid(left: unknown, right: unknown): boolean {
    return storedArtifactId(left) && storedArtifactId(right) && uuidKey(left) === uuidKey(right);
  }
  const sameTurnSlot = (left: TurnSlot, right: TurnSlot) =>
    sameStoredUuid(left.sessionId, right.sessionId) && left.round === right.round;
  const sourceSlot = (source: TurnSource): TurnSlot =>
    ({ sessionId: source.sessionId, turnId: source.id, round: source.roundNumber });
  function identityFromSource(source: TurnSource): TurnIdentity | undefined {
    const professionalFingerprint = artifactFingerprint(JSON.stringify(source.professionalContentVersion));
    const model = sourceFingerprint(source.modelRef), prompt = sourceFingerprint(source.promptVersionRef);
    if (professionalFingerprint === undefined || !model || !prompt) return undefined;
    return { ...sourceSlot(source), professionalFingerprint,
      modelFingerprint: model.fingerprint, promptFingerprint: prompt.fingerprint };
  }
  function consistentTurnIdentity(old: TurnIdentity, next: TurnIdentity): boolean {
    const sameId = sameStoredUuid(old.turnId, next.turnId);
    return sameId === sameTurnSlot(old, next)
      && (!sameStoredUuid(old.sessionId, next.sessionId) || old.professionalFingerprint === next.professionalFingerprint)
      && (!sameId || compatibleSources(old, next));
  }
  function consistentObservedTurn(next: ArtifactEvidence, exact?: TurnSource): boolean {
    // Use the same identity relation for actually accepted TURN rows (A),
    // an exact known selection (B), and independently confirmed artifacts
    // (C). A genuinely unknown row or cold reader still has no prior claim.
    for (const old of observedArtifacts.values()) {
      if (!consistentTurnIdentity(old, next)) return false;
    }
    for (const source of knownPracticeSources.values()) {
      const old = identityFromSource(source);
      if (!old || !consistentTurnIdentity(old, next)) return false;
    }
    for (const source of [selectionSource, exact]) {
      if (!source) continue;
      const old = identityFromSource(source);
      if (!old || !consistentTurnIdentity(old, next)) return false;
    }
    return true;
  }
  function unusedTurnSlot(next: TurnSlot): boolean {
    // A newly issued successful TURN must be a fresh INSERT. Neither the
    // global ID nor the session/round slot of an already verified row is
    // available for a new receipt, even after the private display was lost.
    const unused = (old: TurnSlot) => !sameStoredUuid(old.turnId, next.turnId) && !sameTurnSlot(old, next);
    return [...knownPracticeSources.values()].every(source => unused(sourceSlot(source)))
      && [...observedArtifacts.values()].every(unused)
      && (!selectionSource || unused(sourceSlot(selectionSource)));
  }
  function consistentArtifactRows(node: Node, ref: Reference): boolean {
    // Migration 015's primary key and selection scope/version uniqueness
    // apply to the current row and any already observed rows present again.
    // Do not require omitted older rows, inspect undisclosed fields or learn
    // immutable evidence from unrelated/unconfirmed artifacts in this list.
    const ids = new Set<string>(), revisions = new Set<number>();
    for (const row of node.artifacts) {
      const id = uuidKey(row.id);
      const old = observedArtifacts.get(id);
      const selection = row.type === 'PHONE_USE_ROLEPLAY_SELECTION' && row.sourceNodeCode === 'A4003';
      if (selection || old !== undefined || sameStoredUuid(row.id, ref.artifactId)) {
        if (ids.has(id)) return false;
        ids.add(id);
      }
      if (selection) {
        const knownId = observedArtifactVersions.get(row.revision);
        if (revisions.has(row.revision) || (knownId !== undefined && knownId !== id)) return false;
        revisions.add(row.revision);
      }
      if (old) {
        const current = artifactEvidence(row);
        if (!current || !compatibleArtifact(old, current)) return false;
      }
    }
    return true;
  }
  function rememberArtifact(artifact: ArtifactEvidence): void {
    const old = observedArtifacts.get(artifact.id);
    const merged = { ...artifact,
      modelFingerprint: artifact.modelFingerprint ?? old?.modelFingerprint,
      promptFingerprint: artifact.promptFingerprint ?? old?.promptFingerprint };
    observedArtifacts.set(artifact.id, merged);
    observedArtifactVersions.set(artifact.revision, artifact.id);
    verifiedArtifact = merged;
  }
  function turnSourceOf(owner: Session, turn: Turn): TurnSource {
    return { id: turn.id, sessionId: turn.sessionId, roundNumber: turn.roundNumber,
      modelRef: turn.modelRef, promptVersionRef: turn.promptVersionRef, professionalContentVersion: owner.professionalContentVersion };
  }
  function rememberPracticeSource(owner: Session, turn: Turn): void {
    // Called only for a verified fresh persisted turn. Key by its global
    // identity, not by the session a later response happens to claim.
    knownPracticeSources.set(uuidKey(turn.id), turnSourceOf(owner, turn));
  }
  function sourceFor(data: Artifact['data'], exact?: TurnSource): TurnSource | undefined {
    if (exact) return exact;
    const retained = storedArtifactId(data.selectedTurnId)
      ? knownPracticeSources.get(uuidKey(data.selectedTurnId)) : undefined;
    if (retained) return retained;
    const sameTurn = (source: Pick<Turn, 'sessionId' | 'id'>) =>
      sameStoredUuid(source.sessionId, data.roleplaySessionId) && sameStoredUuid(source.id, data.selectedTurnId);
    const local = turns.find(sameTurn);
    return local && session && sameStoredUuid(session.id, local.sessionId) ? turnSourceOf(session, local)
      : selectionSource && sameTurn(selectionSource) ? selectionSource : undefined;
  }
  function rememberSelectionSource(known?: TurnSource): void {
    // Retain only the verified selected row's source identity, not its private
    // text. An unrelated turn or a truly cold binding has no local comparator.
    if (known) selectionSource = known;
  }
  function storedArtifactId(value: unknown): value is string {
    // Typed UUIDs and the selection artifact's known storage identifiers
    // use the same hyphenated hexadecimal representation. Do not treat
    // malformed generic data or arbitrary opaque strings as UUID identity.
    return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  }
  function history(node: Node, ref: Reference, exact?: TurnSource, requiredSession: SessionPointer | undefined = session): HistoryProof {
    if (!Number.isSafeInteger(ref.revision) || ref.revision < 1 || !ref.professionalContentVersion.trim()) return { kind: 'mismatch' };
    const matching = node.artifacts.filter(artifact => sameStoredUuid(artifact.id, ref.artifactId) && artifact.revision === ref.revision
      && artifact.type === 'PHONE_USE_ROLEPLAY_SELECTION' && artifact.sourceNodeCode === 'A4003' && artifact.schemaVersion === 'v1'
      && node.node.outputRefs.some(output => output.type === 'SCENE_ARTIFACT' && sameStoredUuid(output.id, artifact.id))
      && artifact.data.provenance === 'SIMULATION' && sameStoredUuid(artifact.data.actorPersonId, binding.personId)
      && artifact.data.professionalContentVersion === ref.professionalContentVersion
      && artifact.data.roundNumber === ref.roundNumber && Number.isSafeInteger(ref.roundNumber) && ref.roundNumber > 0
      && storedArtifactId(artifact.data.roleplaySessionId) && storedArtifactId(artifact.data.selectedTurnId)
      && (!requiredSession || sameStoredUuid(artifact.data.roleplaySessionId, requiredSession.id))
      && (!exact || (sameStoredUuid(artifact.data.roleplaySessionId, exact.sessionId) && sameStoredUuid(artifact.data.selectedTurnId, exact.id)
        && ref.roundNumber === exact.roundNumber && ref.professionalContentVersion === exact.professionalContentVersion)));
    const artifact = matching.length === 1 ? matching[0] : undefined;
    if (!artifact) return { kind: 'mismatch' };
    const known = sourceFor(artifact.data, exact);
    if (requiredSession && ref.professionalContentVersion !== requiredSession.professionalContentVersion)
      return { kind: 'source-conflict' };
    const evidence = artifactEvidence(artifact);
    if (!evidence || !consistentArtifactRows(node, ref) || !consistentObservedTurn(evidence, known))
      return { kind: 'source-conflict' };
    const historyKey = JSON.stringify([uuidKey(ref.artifactId), ref.revision, ref.roundNumber, ref.professionalContentVersion,
      evidence.sessionId, evidence.turnId]);
    return { kind: 'verified', historyKey, artifact: evidence, ...(known ? { known } : {}) };
  }
  function currentHistory(node: Node, entry: Extract<Entry, {kind: 'HISTORY'}>): CurrentHistoryProof | undefined {
    const check = selectionCheck;
    const correction = node.node.branchReasonCodes.includes('SIMULATION_SELECTION_CORRECTED');
    let kind: CurrentHistoryProof['kind'] = 'current';
    let proof: HistoryProof;
    if (!check) proof = history(node, entry.reference);
    else if (entry.nodeRevision === check.beforeNodeRevision + 1) {
      // Exactly this dispatched SELECT owns only its expected +1 transition.
      kind = 'selected';
      proof = history(node, entry.reference, check.source, check.session);
    } else if (entry.nodeRevision > check.beforeNodeRevision + 1 && entry.reference.revision > 1 && correction) {
      // A genuine later correction is independent current history, not
      // this earlier command's receipt.
      proof = history(node, entry.reference, undefined, check.session);
    } else return undefined;
    if (proof.kind !== 'verified' || !verifiedArtifact) return { kind, proof, advanceNode: true };
    const before = verifiedArtifact, next = proof.artifact;
    const previousNode = verifiedNode?.revision;
    if (next.id === before.id && next.revision === before.revision) {
      // A still-valid unchanged reference is readable. A naked higher node
      // number with no new artifact is not new completed-node evidence.
      return { kind, proof, advanceNode: entry.nodeRevision === previousNode };
    }
    // 015 INSERT-only rows/version chain and the existing actual SELECT
    // correction: a new row, higher artifact version, genuine node CAS.
    // Observed versions may jump; never allow more artifact increments than
    // the accompanying node CAS increments, or a reuse of an observed ID.
    if (!correction || previousNode === undefined || next.revision <= before.revision
      || observedArtifacts.has(next.id) || entry.nodeRevision <= previousNode
      || next.revision - before.revision > entry.nodeRevision - previousNode) {
      return { kind, proof: { kind: 'source-conflict' }, advanceNode: false };
    }
    return { kind, proof, advanceNode: true };
  }
  function matchesStart(entry: Entry): entry is Extract<Entry, {kind: 'READY'; mode: 'START'}> {
    return entry.kind === 'READY' && entry.mode === 'START' && !!entry.professionalContentVersion.trim()
      && entry.professionalContentVersion.length <= 128 && storedReceiptText(entry.professionalContentVersion)
      && (!startVersion || entry.professionalContentVersion === startVersion);
  }
  function matchesResume(entry: Entry, active: SessionPointer): boolean {
    return entry.kind === 'READY' && entry.mode === 'RESUME' && sameStoredUuid(entry.session.id, active.id)
      && entry.session.revision === active.revision && entry.professionalContentVersion === active.professionalContentVersion
      && active.status === 'OPEN' && writable();
  }
  function matchesSession(data: Session, version: string): boolean {
    return sameStoredUuid(data.actorPersonId, binding.personId) && sameStoredUuid(data.familyId, binding.familyId) && sameStoredUuid(data.caseId, binding.caseId)
      && data.scenePackageVersion === 'v1' && data.professionalContentVersion === version
      && data.simulationRole === 'ADULT_PLAYS_CHILD_AI_SIMULATES_PARENT'
      && Number.isSafeInteger(data.revision) && data.revision > 0;
  }
  // Only for already persisted success receipts. Migration 017's actual text
  // storage counts Unicode scalars, not JS UTF16 units; PostgreSQL UTF8 cannot
  // store NUL or lone surrogates. This is not a frontend request/eligibility
  // rule, nor a guess about model identifiers or private authority values.
  function storedReceiptText(value: string, maximum?: number): boolean {
    let length = 0;
    for (const character of value) {
      const point = character.codePointAt(0);
      if (point === undefined || point === 0 || (point >= 0xd800 && point <= 0xdfff)) return false;
      length++;
      if (maximum !== undefined && length > maximum) return false;
    }
    return length > 0;
  }
  function storedTurnText(value: string, maximum: number): boolean {
    // The existing database btrim check trims ASCII spaces (not general JS
    // whitespace). Preserve original text and do not normalize a receipt.
    return storedReceiptText(value, maximum) && !value.startsWith(' ') && !value.endsWith(' ');
  }
  function currentTurnSource(ref: string | null): boolean {
    return ref !== null && !!ref.trim() && storedReceiptText(ref);
  }
  function matchesNewSession(data: Session, version: string): boolean {
    // INSERT creates the initial OPEN row. A general positive revision is not
    // proof of a new session; only selection may advance its revision.
    return matchesSession(data, version) && data.revision === 1 && data.status === 'OPEN'
      && data.selectedTurnId === null && data.completedAt === null
      && storedReceiptText(data.compliancePolicyRef, 256) && storedReceiptText(data.adapterRef, 256);
  }
  function highestKnownRound(active: SessionPointer): number {
    // Storage assigns MAX(round_number)+1 for this session, independent of
    // the number of rows this page has received. Only real previously
    // verified identities establish a lower bound; do not fill gaps.
    let highest = 0;
    const include = (slot: TurnSlot) => {
      if (sameStoredUuid(slot.sessionId, active.id)) highest = Math.max(highest, slot.round);
    };
    for (const known of knownPracticeSources.values()) include(sourceSlot(known));
    for (const artifact of observedArtifacts.values()) include(artifact);
    if (selectionSource) include(sourceSlot(selectionSource));
    if (selectionCheck) include(sourceSlot(selectionCheck.source));
    return highest;
  }
  function hasOtherKnownPracticeRound(active: SessionPointer, chosen: Turn): boolean {
    // A high allocated number does not disclose another eligible turn. Use
    // only previously received, verified SIMULATION source rows for this
    // exact session, as evidence for offering the explicit selection command.
    return [...knownPracticeSources.values()].some(known =>
      sameStoredUuid(known.sessionId, active.id) && known.professionalContentVersion === active.professionalContentVersion
      && !sameStoredUuid(known.id, chosen.id) && known.roundNumber !== chosen.roundNumber
      && currentTurnSource(known.modelRef) && currentTurnSource(known.promptVersionRef));
  }
  function showOpenPractice(active: Session): void {
    show({ kind: 'open', version: active.professionalContentVersion, turns: [...turns],
      ...(turns.some(turn => hasOtherKnownPracticeRound(active, turn)) ? { canSelect: true as const } : {}) });
  }
  function matchesNewTurn(turn: Turn, active: Session, text: string): boolean {
    // The fresh TURN command uses approved model/prompt identity and inserts
    // that exact provenance. A nullable historical DTO does not make missing
    // provenance a valid new generated-turn receipt. Do not guess its values.
    return sameStoredUuid(turn.sessionId, active.id) && turn.simulatedChildInput === text.trim()
      && storedTurnText(turn.simulatedChildInput, 8000) && storedTurnText(turn.simulatedParentOutput, 16000)
      // Migration 017 persists round_number as a positive PostgreSQL integer;
      // the real 201 is a new stored row, not a predicted local next index.
      && !!turn.simulatedParentOutput.trim() && Number.isSafeInteger(turn.roundNumber) && turn.roundNumber <= 2147483647
      && turn.roundNumber > highestKnownRound(active)
      && !turns.some(previous => sameStoredUuid(previous.id, turn.id))
      && unusedTurnSlot({ sessionId: turn.sessionId, turnId: turn.id, round: turn.roundNumber })
      && turn.provenance === 'SIMULATION'
      && turn.userRating === null && currentTurnSource(turn.modelRef) && currentTurnSource(turn.promptVersionRef);
  }
  // An explicit retry for a rating or selection also names the retained
  // command, rather than letting a generic button silently choose a result.
  function pendingLabel(action?: Action): string | undefined {
    if (!action || action.kind === 'turn') return undefined;
    if (action.kind === 'start') return '待重试：开始本次模拟练习。';
    const round = turns.find(turn => sameStoredUuid(turn.id, action.turnId))?.roundNumber;
    if (!round) return undefined;
    return action.kind === 'rate' ? `待重试：第 ${round} 轮评分 ${action.rating} 分。` : `待重试：保存第 ${round} 轮作为模拟参考。`;
  }
  function waiting(reason: Hold, action?: Action): void {
    held = action;
    const version = session?.professionalContentVersion;
    const label = pendingLabel(action);
    show({ kind: 'hold', reason, canResume: !!action,
      ...(version ? { version, turns: [...turns] } : {}),
      ...(action?.kind === 'turn' && version ? { pending: action.text.trim() } : {}),
      ...(label ? { pendingLabel: label } : {}) });
  }
  async function acceptCommandHold(receipt: CommandHold, action: Extract<Action, { kind: 'start' | 'turn' | 'select' }>,
    before: number, active?: Session): Promise<void> {
    // A write HOLD records one node CAS, unlike a read-only HOLD. CREATE and
    // TURN do not send expectedNodeRevision: concurrent legitimate progress
    // may have advanced the node before this transaction. SELECT binds that
    // exact revision, so only it requires precisely one increment.
    // An already-bound TURN/SELECT must pass assertRoleplaySessionCurrent;
    // missing professional authority is a refusal, not their write HOLD.
    // CREATE and the read-only GET can still report either formal reason.
    if (!credibleNodeRevision(receipt.nodeRevision, receipt.status) || receipt.nodeRevision <= before
      || (action.kind !== 'start' && receipt.reasonCode !== 'DOWNSTREAM_AI_UNAVAILABLE')
      || (action.kind === 'select' && receipt.nodeRevision !== before + 1)) {
      await uncertain(active); return;
    }
    rememberNode(receipt.nodeRevision, receipt.status);
    waiting(receipt.reasonCode, action);
  }
  // The same verified, independent current reference is available from a
  // simple read and from an operation's read-only preflight. An external
  // completion ends an unissued intention; it is not the receipt for that
  // intention. Already-dispatched selection/uncertain-command paths keep
  // their separate exact reconciliation rules.
  function consumeCurrentHistory(current: CurrentRead): boolean {
    const { entry, history } = current;
    if (entry.kind !== 'HISTORY') return false;
    if (!sameBinding() || selectionCheck || blockedAfterUncertainCommand || history?.kind !== 'current') {
      unavailable(); return true;
    }
    // All read-only/preflight callers consume the same proof, including its
    // negative result. Do not display private progress or discard evidence
    // just because the same known stored source is temporarily contradicted.
    if (history.proof.kind === 'source-conflict') { readPending(); return true; }
    if (history.proof.kind !== 'verified') { unavailable(); return true; }
    rememberSelectionSource(history.proof.known);
    const { professionalContentVersion, roundNumber } = entry.reference;
    session = undefined; turns = []; startVersion = undefined; held = undefined;
    show({ kind: 'saved-reference', version: professionalContentVersion, round: roundNumber });
    return true;
  }
  async function open(): Promise<void> {
    if (busy || signal.cancelled) return;
    if (!sameBinding() || ((session || startVersion || held) && !writable())) { unavailable(); return; }
    if (blockedAfterUncertainCommand) { show({ kind: 'unconfirmed' }); return; }
    if (state === 'unconfirmed' && !selectionCheck) return;
    if (selectionCheck) {
      busy = true; show({ kind: 'loading' });
      try { await checkSelection(); } finally { busy = false; }
      return;
    }
    // Reopening always reads the actual current conditions, including with a
    // pending expression; it never dispatches that retained action.
    busy = true;
    show({ kind: 'loading' });
    try {
      const current = await currentEntry();
      if (!current) { readPending(); return; }
      if ((session || startVersion || held) && !writable()) { unavailable(); return; }
      if (consumeCurrentHistory(current)) return;
      const { entry } = current;
      if (entry.kind === 'HOLD') waiting(entry.reasonCode, held);
      else if (!writable()) unavailable();
      else if (session && matchesResume(entry, session)) {
        const label = pendingLabel(held);
        show({ kind: 'resume', version: session.professionalContentVersion, turns: [...turns],
          ...(held ? { canRetry: true } : {}), ...(held?.kind === 'turn' ? { pending: held.text.trim() } : {}),
          ...(label ? { pendingLabel: label } : {}) });
      }
      else if (!session && matchesStart(entry)) {
        startVersion = entry.professionalContentVersion; held = undefined; show({ kind: 'ready' });
      }
      else unavailable();
    } finally { busy = false; }
  }
  async function resume(): Promise<void> {
    if (busy || signal.cancelled) return;
    if (!writable()) { unavailable(); return; }
    if (state !== 'resume' || !session || held) return;
    busy = true;
    const active = session;
    show({ kind: 'loading' });
    try {
      const current = await currentEntry(active);
      if (!current) { readPending(); return; }
      if (!writable()) { unavailable(); return; }
      if (consumeCurrentHistory(current)) return;
      if (current.entry.kind === 'HOLD') waiting(current.entry.reasonCode);
      else if (matchesResume(current.entry, active)) showOpenPractice(active);
      else unavailable();
    } finally { busy = false; }
  }
  async function uncertain(active?: Session): Promise<void> {
    held = undefined; selectionCheck = undefined; selectionReceipt = undefined;
    blockedAfterUncertainCommand = true;
    // No result or subsequent READY pointer is a receipt for a missing write.
    // Re-check the authority, never dispatch another command from this state.
    const current = await currentEntry(active);
    if (!sameBinding() || !writable() || readDenied) { unavailable(); return; }
    if (current && current.entry.kind === 'READY' && active && !matchesResume(current.entry, active)) { unavailable(); return; }
    show({ kind: 'unconfirmed' });
  }
  function beginSelectionCheck(owner: Session, turn: Turn, beforeNodeRevision: number, receipt?: SelectionReceipt,
    displayReceipt = true): void {
    // Called only after actual dispatch and a response eligible for read-only
    // reconciliation. The already verified chosen row is not the completion.
    const source = turnSourceOf(owner, turn);
    rememberSelectionSource(source);
    const { id, revision, status, professionalContentVersion } = receipt?.session ?? owner;
    selectionCheck = { session: { id, revision, status, professionalContentVersion },
      source, beforeNodeRevision, received: receipt !== undefined };
    selectionReceipt = displayReceipt ? receipt : undefined;
    session = undefined; turns = []; held = undefined; startVersion = undefined;
  }
  // This is always read-only recovery of the single earlier selection.
  // The authorized first selection's CAS advances the A4003 node revision by
  // exactly one. A later correction or an older artifact must not be presented
  // as that earlier selection, even if the same round number appears.
  async function checkSelection(recheckOnce = false): Promise<void> {
    const check = selectionCheck;
    if (!check) return;
    let current = await currentEntry(check.session);
    if (recheckOnce && !current && !readDenied && writable()) current = await currentEntry(check.session);
    if (!sameBinding() || !writable() || readDenied) { unavailable(); return; }
    if (current?.entry.kind === 'READY' && !matchesResume(current.entry, check.session)) { unavailable(); return; }
    if (current?.entry.kind === 'HISTORY') {
      const candidate = current.history;
      if (candidate?.proof.kind === 'verified') {
        const { professionalContentVersion: version, roundNumber: round } = current.entry.reference;
        rememberSelectionSource(candidate.proof.known);
        const receipt = selectionReceipt;
        selectionCheck = undefined; selectionReceipt = undefined; held = undefined; startVersion = undefined; turns = [];
        if (candidate.kind === 'selected' && check.received && receipt) {
          session = receipt.session;
          show({ kind: 'saved', version, selected: receipt.turn });
        } else {
          // No invented receipt or restored transcript after prior clearing.
          // A later genuine correction is only its own current reference.
          session = undefined;
          show({ kind: 'saved-reference', version, round });
        }
        return;
      }
    }
    // A missing or conflicting history never becomes permission to write, nor
    // evidence that the original command succeeded. Another click is read-only.
    show({ kind: 'unconfirmed', canCheckSelection: true });
  }
  function ownTurn(turn: Turn, chosen: Turn): boolean {
    return sameStoredUuid(turn.id, chosen.id) && sameStoredUuid(turn.sessionId, chosen.sessionId) && turn.roundNumber === chosen.roundNumber
      && turn.simulatedChildInput === chosen.simulatedChildInput && turn.simulatedParentOutput === chosen.simulatedParentOutput
      && turn.provenance === 'SIMULATION' && turn.modelRef === chosen.modelRef && turn.promptVersionRef === chosen.promptVersionRef
      && turn.createdAt === chosen.createdAt;
  }
  function validRating(rating: number | null): rating is number {
    return rating !== null && Number.isInteger(rating) && rating >= 1 && rating <= 5;
  }
  async function act(action: Action, retry = false): Promise<string | undefined> {
    if (busy || signal.cancelled || blockedAfterUncertainCommand) return;
    if (!writable()) { unavailable(); return; }
    if (retry ? (state !== 'hold' && state !== 'resume') || held !== action
      : action.kind === 'start' ? state !== 'ready' : state !== 'open') return;
    const active = session;
    const version = active?.professionalContentVersion ?? startVersion;
    if (!version || (action.kind === 'start' ? !!active : !active)) return;
    const chosen = action.kind === 'rate' || action.kind === 'select' ? turns.find(turn => sameStoredUuid(turn.id, action.turnId)) : undefined;
    if (action.kind === 'rate' && (!chosen || !validRating(action.rating))) return;
    if (action.kind === 'select' && (!active || !chosen || !validRating(chosen.userRating) || !hasOtherKnownPracticeRound(active, chosen))) return;
    if (action.kind === 'turn' && (!action.text.trim() || action.text.length > 8000)) return;
    busy = true; held = undefined;
    show({ kind: 'loading' });
    let verifiedTurnText: string | undefined;
    try {
      const current = await currentEntry(active);
      if (!current) { readPending(action); return; }
      if (!writable()) { unavailable(); return; }
      if (consumeCurrentHistory(current)) return;
      const { entry } = current;
      if (entry.kind === 'HOLD') { waiting(entry.reasonCode, action); return; }
      if (action.kind === 'start' ? !matchesStart(entry) || entry.professionalContentVersion !== version
        : !active || !matchesResume(entry, active)) { unavailable(); return; }
      let key: string | undefined;
      try { key = await makeKey(); } catch { /* This action has not reached the transport. */ }
      if (!writable()) { unavailable(); return; }
      if (!key) { readPending(action); return; }
      const options = { bearerToken: binding.bearerToken, signal, header: { 'Idempotency-Key': key } };
      const expectedCaseVersion = binding.version;
      const denied = (result: {kind: string; status?: number}) => result.kind === 'http' && [401, 403, 404, 409, 422].includes(result.status ?? 0);
      if (action.kind === 'start') {
        const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays', 'post', {
          ...options, pathParams: { id: binding.caseId }, body: { expectedCaseVersion, professionalContentVersion: version },
        });
        if (!writable() || denied(result)) { unavailable(true); return; }
        if (result.kind === 'data' && result.status === 200) { await acceptCommandHold(result.data, action, entry.nodeRevision, active); return; }
        if (result.kind !== 'data' || result.status !== 201 || !matchesNewSession(result.data, version)) { await uncertain(active); return; }
        session = result.data;
      } else if (active) {
        const pathParams = { id: binding.caseId, sessionId: active.id };
        if (action.kind === 'turn') {
          let dispatched = false;
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns', 'post', {
            ...options, pathParams, onWriteDispatch: () => { dispatched = true; },
            body: { expectedCaseVersion, expectedSessionRevision: active.revision,
              simulatedChildInput: action.text.trim() },
          });
          if (!writable() || denied(result)) { unavailable(true); return; }
          if (!dispatched) { await uncertain(active); return; }
          if (result.kind === 'data' && result.status === 200) { await acceptCommandHold(result.data, action, entry.nodeRevision, active); return; }
          if (result.kind !== 'data' || result.status !== 201 || !matchesNewTurn(result.data, active, action.text)) { await uncertain(active); return; }
          rememberPracticeSource(active, result.data);
          turns = [...turns, result.data];
          verifiedTurnText = result.data.simulatedChildInput;
        } else if (action.kind === 'rate') {
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate', 'post', {
            ...options, pathParams, body: { expectedCaseVersion, turnId: action.turnId, rating: action.rating },
          });
          if (!writable() || denied(result)) { unavailable(true); return; }
          if (result.kind !== 'data' || result.status !== 200 || !chosen || !ownTurn(result.data, chosen) || result.data.userRating !== action.rating) {
            await uncertain(active); return;
          }
          turns = turns.map(turn => sameStoredUuid(turn.id, action.turnId) ? result.data : turn);
        } else {
          let dispatched = false;
          const result = await transport.request('/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select', 'post', {
            ...options, pathParams, onWriteDispatch: () => { dispatched = true; },
            body: { expectedCaseVersion, expectedSessionRevision: active.revision,
              expectedNodeRevision: entry.nodeRevision, turnId: action.turnId },
          });
          // The already existing Transport observer runs only at the platform
          // handoff attempt: it is neither an HTTP receipt nor proof of a write.
          // Cancellation or a trusted client-error response cannot be recovered
          // as this selection, even if another authorized reference now exists.
          if (!writable() || result.kind === 'cancelled'
            || (result.kind === 'http' && result.status < 500)) { unavailable(true); return; }
          if (!dispatched) { await uncertain(active); return; }
          if (result.kind !== 'data') {
            // After a real handoff, every unavailable/untrusted response
            // (network, timeout, invalid decoder result or server error) is
            // missing evidence, not a contradictory authoritative receipt.
            // Only the exact independent HISTORY may settle the reference.
            if (chosen) {
              beginSelectionCheck(active, chosen, entry.nodeRevision);
              await checkSelection();
            } else await uncertain(active);
            return;
          }
          if (result.status !== 200) { await uncertain(active); return; }
          const receipt = result.data;
          if ('kind' in receipt) { await acceptCommandHold(receipt, action, entry.nodeRevision, active); return; }
          const { session: completed, selectedTurn } = receipt;
          if (!matchesSession(completed, version) || !sameStoredUuid(completed.id, active.id) || completed.status !== 'COMPLETED'
            || !sameStoredUuid(completed.selectedTurnId, action.turnId) || completed.revision !== active.revision + 1 || !completed.completedAt
            || completed.createdAt !== active.createdAt || completed.adapterRef !== active.adapterRef
            || completed.compliancePolicyRef !== active.compliancePolicyRef || !chosen || !ownTurn(selectedTurn, chosen)
            || !validRating(selectedTurn.userRating)) { await uncertain(active); return; }
          // RATE is the only mutable field of an existing turn (migration 017).
          // SELECT binds the turn, session and node revisions, not an earlier
          // numerical rating. A same-owner RATE can legitimately occur after
          // our preflight. Keep the checked completed pointer for HISTORY,
          // but do not retain/display a changed-score transcript receipt:
          // the independently stored artifact does not attest a score.
          beginSelectionCheck(active, chosen, entry.nodeRevision, { session: completed, turn: selectedTurn },
            selectedTurn.userRating === chosen.userRating);
          await checkSelection(true);
          return;
        }
      }
      if (session) showOpenPractice(session);
      return verifiedTurnText;
    } finally { busy = false; }
  }
  return { open, resume, act, retry: async () => (held ? act(held, true) : undefined) };
}
