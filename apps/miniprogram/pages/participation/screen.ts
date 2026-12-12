import type { components } from '../../../../packages/generated/openapi';
import type { Transport, TransportSignal } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import { confirmChildPhoneAgreement, matchingSignature, readChildPhoneAgreement, sameSignableRevision } from './phone-agreement';
import type { ChildAgreement, ChildAgreementSnapshot, SignableRevision, SignatureIdentity } from './phone-agreement';
import { isPrivateReplyContent, recordPrivateReply } from './private-reply';
import type { PrivateReplyView } from './private-reply';

type Notice = components['schemas']['ParticipationNotice'];
type Participation = components['schemas']['ParticipationResource'];
export type ParticipationDecision = 'accept' | 'decline' | 'withdraw';

export interface ParticipationEntry {
  inviteToken?: string;
  participationId?: string;
  // Only an independently bound child session supplied by the trusted entry.
  session?: { accountId: string; personId: string; bearerToken: string };
  activeReentry?: {
    onSessionLost(): void;
    verifyParticipationSelection(id: string, signal?: TransportSignal): Promise<'current' | 'changed' | 'unknown'>;
  };
}

type AgreementStatus = 'ready' | 'confirm' | 'submitting' | 'changed' | 'retry-confirm' | 'rejected' | 'not-submitted';
export type ParticipationView =
  | { kind: 'loading' | 'submitting' | 'unavailable' | 'unknown' | 'unconfirmed' | 'hidden' }
  | { kind: 'preview'; notice: Notice }
  | { kind: 'state'; state: Participation['state']; actions: ParticipationDecision[]; notice?: Notice; agreement?: ChildAgreement; agreementStatus?: AgreementStatus; canSignAgreement?: true; canOpenPrivateReply?: true }
  | { kind: 'agreement-recovery'; pendingSignature: boolean }
  | { kind: 'confirm'; decision: ParticipationDecision }
  | { kind: 'private-reply'; reply: PrivateReplyView };

interface OwnParticipation {
  record: Participation;
  notice?: Notice;
  verifiedTeen?: true;
}

const invitePath = '/api/v1/participation-invites/{token}';
const participationPath = '/api/v1/participations/{id}';

function allowedDecisions(own: OwnParticipation): ParticipationDecision[] {
  if (own.record.state === 'ACTIVE') return ['withdraw'];
  if (own.record.state === 'PENDING' && own.notice) return ['accept', 'decline'];
  return [];
}

export function createParticipationScreen(
  transport: Transport,
  entry: ParticipationEntry,
  render: (view: ParticipationView) => void,
  onLeave: () => void,
  newKey: () => Promise<string | undefined>,
) {
  const owner = createRequestOwner();
  const { inviteToken, session, activeReentry } = entry;
  const token = inviteToken && inviteToken.length <= 256 ? inviteToken : undefined;
  let participationId = entry.participationId;
  let own: OwnParticipation | undefined;
  let requested: ParticipationDecision | undefined;
  const pending: Partial<Record<ParticipationDecision, string>> = {};
  let busy = false;
  let reply: PrivateReplyView | undefined;
  let replyDraft = '';
  let displayedAgreement: ChildAgreementSnapshot | undefined;
  let selectedAgreement: SignableRevision | undefined;
  let pendingAgreement: { revision: SignatureIdentity; key: string } | undefined;
  let retryReady = false;
  let pendingReply: { content: string; key: string } | undefined;

  function resetAgreement(): void {
    displayedAgreement = undefined;
    selectedAgreement = undefined;
    pendingAgreement = undefined;
    retryReady = false;
  }

  function showAgreement(snapshot: ChildAgreementSnapshot, subject: OwnParticipation, status: AgreementStatus = 'ready'): void {
    displayedAgreement = snapshot;
    show({ ...projectParticipation(subject), agreement: snapshot.view, agreementStatus: status,
      ...(snapshot.candidate ? { canSignAgreement: true } : {}) });
  }

  function show(view: ParticipationView): void {
    if (owner.active) render(view);
  }

  async function readOwn(id: string, signal: TransportSignal): Promise<OwnParticipation | 'unknown' | undefined> {
    if (!session) return undefined;
    const options = { bearerToken: session.bearerToken, signal };
    const me = await transport.request('/api/v1/me', 'get', options);
    if (me.kind !== 'data') {
      if (owner.active && me.kind === 'http' && me.status === 401) activeReentry?.onSessionLost();
      return me.kind === 'http' && [401, 403, 404].includes(me.status) ? undefined : 'unknown';
    }
    if (me.data.account.status !== 'ACTIVE' || me.data.account.id !== session.accountId || me.data.person.id !== session.personId
      || (me.data.person.profile?.ageBand !== 'UNDER_14'
        && me.data.person.profile?.ageBand !== 'MINOR_14_17')) {
      if (owner.active) activeReentry?.onSessionLost();
      return undefined;
    }
    if (activeReentry && (me.data.person.profile.ageBand !== 'MINOR_14_17' || !me.data.person.profile.minorMode)) {
      if (owner.active) activeReentry.onSessionLost();
      return undefined;
    }

    const result = await transport.request(participationPath, 'get', { ...options, pathParams: { id } });
    if (result.kind !== 'data') {
      if (owner.active && result.kind === 'http' && result.status === 401) activeReentry?.onSessionLost();
      return result.kind === 'http' && [401, 403, 404].includes(result.status) ? undefined : 'unknown';
    }
    if (result.data.id !== id || result.data.personId !== session.personId) return undefined;
    const profile = me.data.person.profile;
    return { record: result.data, ...(profile.ageBand === 'MINOR_14_17' && profile.minorMode
      ? { verifiedTeen: true } : {}) };
  }

  async function load(): Promise<{ view: ParticipationView; participation?: OwnParticipation }> {
    const preview = token
      ? await transport.request(invitePath, 'get', { pathParams: { token }, signal: owner.signal })
      : undefined;
    let notice: Notice | undefined;
    if (preview?.kind === 'data') {
      if (participationId && participationId !== preview.data.participationId) return { view: { kind: 'unavailable' } };
      participationId = preview.data.participationId;
      notice = preview.data.notice;
    }
    const current = participationId && await readOwn(participationId, owner.signal);
    if (activeReentry && current && current !== 'unknown' && current.record.state !== 'ACTIVE') {
      return { view: { kind: 'unavailable' } };
    }
    if (current && current !== 'unknown') {
      const participation = current.record.state === 'PENDING' && notice ? { ...current, notice } : current;
      return { view: projectParticipation(participation), participation };
    }
    if (notice) return { view: { kind: 'preview', notice } };
    if (current === 'unknown') return { view: { kind: 'unknown' } };
    const unavailable = preview === undefined || preview.kind === 'http' && preview.status === 404;
    return { view: { kind: unavailable ? 'unavailable' : 'unknown' } };
  }

  function projectParticipation(participation: OwnParticipation): Extract<ParticipationView, { kind: 'state' }> {
    return {
      kind: 'state',
      state: participation.record.state,
      actions: allowedDecisions(participation),
      ...(participation.record.state === 'ACTIVE' && participation.verifiedTeen
        ? { canOpenPrivateReply: true } : {}),
      ...(participation.notice ? { notice: participation.notice } : {}),
    };
  }

  async function refresh(): Promise<void> {
    if (busy || !owner.active) return;
    busy = true;
    own = undefined;
    requested = undefined;
    resetAgreement();
    reply = undefined;
    replyDraft = '';
    show({ kind: 'loading' });
    try {
      const result = await load();
      own = result.participation;
      if (activeReentry || (result.view.kind !== 'unknown' && (own?.record.state !== 'ACTIVE' || !own.verifiedTeen))) {
        pendingReply = undefined;
      }
      show(result.view);
    } finally {
      busy = false;
    }
  }

  async function readScopedAgreement(previous: Participation) {
    if (!session) return undefined;
    if (activeReentry) {
      const selection = await activeReentry.verifyParticipationSelection(previous.id);
      if (!owner.active || selection === 'changed') return undefined;
      if (selection === 'unknown') return 'unknown' as const;
    }
    const fresh = await readOwn(previous.id, owner.signal);
    if (!owner.active || !fresh) return undefined;
    if (fresh === 'unknown') return 'unknown' as const;
    if (fresh.record.caseId !== previous.caseId || fresh.record.state !== 'ACTIVE') return undefined;
    const snapshot = await readChildPhoneAgreement(transport, session, fresh.record, fresh.verifiedTeen === true, owner.signal);
    if (!owner.active) return undefined;
    const current = await readOwn(fresh.record.id, owner.signal);
    if (!owner.active || !current) return undefined;
    if (current === 'unknown') return 'unknown' as const;
    if (current.record.caseId !== fresh.record.caseId || current.record.state !== 'ACTIVE'
      || !!fresh.verifiedTeen !== !!current.verifiedTeen) return undefined;
    if (activeReentry) {
      const selection = await activeReentry.verifyParticipationSelection(current.record.id);
      if (!owner.active || selection === 'changed') return undefined;
      if (selection === 'unknown') return 'unknown' as const;
    }
    if (snapshot.temporarilyUnknown) return 'unknown' as const;
    return { current, snapshot };
  }

  function showAgreementRecovery(): void {
    displayedAgreement = undefined;
    selectedAgreement = undefined;
    retryReady = false;
    show({ kind: 'agreement-recovery', pendingSignature: !!pendingAgreement });
  }

  function hideUnavailableAgreement(): void {
    resetAgreement();
    own = undefined;
    show({ kind: 'unavailable' });
  }

  async function openAgreement(): Promise<void> {
    if (busy || requested || reply || !owner.active || !session || own?.record.state !== 'ACTIVE') return;
    const previous = own.record;
    if (pendingAgreement) return;
    resetAgreement();
    busy = true;
    show({ kind: 'state', state: 'ACTIVE', actions: [], agreement: { kind: 'loading' } });
    try {
      const result = await readScopedAgreement(previous);
      if (!owner.active) return;
      if (result === 'unknown') { showAgreementRecovery(); return; }
      if (!result) { hideUnavailableAgreement(); return; }
      own = result.current;
      showAgreement(result.snapshot, own);
    } finally {
      busy = false;
    }
  }

  function closeAgreement(): void {
    if (!busy && !requested && !reply && own?.record.state === 'ACTIVE') {
      if (pendingAgreement) { showAgreementRecovery(); return; }
      resetAgreement();
      show(projectParticipation(own));
    }
  }

  function chooseAgreementSignature(): void {
    if (busy || requested || reply || !owner.active || pendingAgreement || !own?.verifiedTeen
      || own.record.state !== 'ACTIVE' || !displayedAgreement?.candidate) return;
    selectedAgreement = displayedAgreement.candidate;
    showAgreement(displayedAgreement, own, 'confirm');
  }

  function cancelAgreementSignature(): void {
    if (busy || !own || !displayedAgreement || pendingAgreement) return;
    selectedAgreement = undefined;
    showAgreement(displayedAgreement, own);
  }

  async function recheckAgreementSignature(): Promise<void> {
    if (busy || requested || reply || !owner.active || !session || own?.record.state !== 'ACTIVE') return;
    const attempt = pendingAgreement;
    if (!attempt) { await openAgreement(); return; }
    busy = true;
    showAgreementRecovery();
    try {
      const result = await readScopedAgreement(own.record);
      if (!owner.active) return;
      if (result === 'unknown') return;
      if (!result) { hideUnavailableAgreement(); return; }
      own = result.current;
      if (matchingSignature(result.snapshot, attempt.revision, session, own.record)) {
        pendingAgreement = undefined;
        showAgreement(result.snapshot, own);
        return;
      }
      if (!own.verifiedTeen || !sameSignableRevision(result.snapshot.candidate, attempt.revision)) {
        pendingAgreement = undefined;
        showAgreement(result.snapshot, own, 'changed');
        return;
      }
      retryReady = true;
      showAgreement(result.snapshot, own, 'retry-confirm');
    } finally {
      busy = false;
    }
  }

  function cancelAgreementRetry(): void {
    if (busy || !own || !displayedAgreement || !retryReady) return;
    showAgreementRecovery();
  }

  async function submitAgreementSignature(): Promise<void> {
    if (busy || requested || reply || !owner.active || !session || !own?.verifiedTeen || own.record.state !== 'ACTIVE') return;
    if (pendingAgreement && !retryReady) return;
    const selected = pendingAgreement?.revision ?? selectedAgreement;
    retryReady = false;
    if (!selected) return;
    const retry = pendingAgreement;
    const previous = own.record;
    selectedAgreement = undefined;
    busy = true;
    show({ kind: 'state', state: 'ACTIVE', actions: [], agreement: { kind: 'loading' }, agreementStatus: 'submitting' });
    try {
      const before = await readScopedAgreement(previous);
      if (!owner.active) return;
      if (before === 'unknown') { showAgreementRecovery(); return; }
      if (!before) { hideUnavailableAgreement(); return; }
      own = before.current;
      if (retry && matchingSignature(before.snapshot, selected, session, own.record)) {
        pendingAgreement = undefined;
        showAgreement(before.snapshot, own);
        return;
      }
      if (!own.verifiedTeen || !sameSignableRevision(before.snapshot.candidate, selected)) {
        pendingAgreement = undefined;
        showAgreement(before.snapshot, own, 'changed');
        return;
      }
      const key = retry?.key ?? await newKey();
      if (!owner.active) return;
      if (!key || key.length < 8 || key.length > 128) {
        showAgreement(before.snapshot, own, 'not-submitted');
        return;
      }
      if (activeReentry) {
        const selection = await activeReentry.verifyParticipationSelection(own.record.id);
        if (!owner.active) return;
        if (selection === 'unknown') { showAgreementRecovery(); return; }
        if (selection !== 'current') { hideUnavailableAgreement(); return; }
      }
      const { id, familyId, caseId, version, draftRevision, expectedCaseVersion } = selected;
      pendingAgreement = { revision: { id, familyId, caseId, version, draftRevision, expectedCaseVersion }, key };
      const outcome = await confirmChildPhoneAgreement(transport, session, own.record, selected, key, owner.signal);
      if (!owner.active) return;
      if (outcome === 'changed' || outcome === 'rejected') pendingAgreement = undefined;
      const after = await readScopedAgreement(own.record);
      if (!owner.active) return;
      if (after === 'unknown') { showAgreementRecovery(); return; }
      if (!after) { hideUnavailableAgreement(); return; }
      own = after.current;
      if (after.snapshot.denied) {
        pendingAgreement = undefined;
        showAgreement(after.snapshot, own, 'rejected');
      } else if (outcome === 'changed' || outcome === 'rejected') {
        showAgreement(after.snapshot, own, outcome);
      } else if (matchingSignature(after.snapshot, selected, session, own.record)) {
        pendingAgreement = undefined;
        showAgreement(after.snapshot, own);
      } else {
        showAgreementRecovery();
      }
    } finally {
      busy = false;
    }
  }

  function choose(decision: ParticipationDecision): void {
    if (busy || requested || reply || !owner.active || !own || !allowedDecisions(own).includes(decision)) return;
    resetAgreement();
    requested = decision;
    show({ kind: 'confirm', decision });
  }

  async function confirm(): Promise<void> {
    if (busy || !owner.active || !session || !requested || !own) return;
    const decision = requested;
    const previous = own;
    requested = undefined;
    own = undefined;
    busy = true;
    show({ kind: 'loading' });
    try {
      const key = pending[decision] ?? await newKey();
      if (!key || key.length < 8 || key.length > 128) {
        show({ kind: 'unknown' });
        return;
      }
      const { view, participation: fresh } = await load();
      if (!owner.active) return;
      if (activeReentry && fresh && fresh.record.caseId !== previous.record.caseId) {
        show({ kind: 'unavailable' });
        return;
      }
      if (!fresh || fresh.record.id !== previous.record.id || !allowedDecisions(fresh).includes(decision)
        || fresh.notice?.version !== previous.notice?.version) {
        own = fresh;
        show(view);
        return;
      }
      pending[decision] = key;
      show({ kind: 'submitting' });
      const options = { bearerToken: session.bearerToken, signal: owner.signal, body: { idempotencyKey: key } };
      const pathParams = { id: fresh.record.id };
      const response = decision === 'accept' && token
        ? await transport.request('/api/v1/participation-invites/{token}/accept', 'post', { ...options, pathParams: { token } })
        : decision === 'decline'
          ? await transport.request('/api/v1/participations/{id}/decline', 'post', { ...options, pathParams })
          : decision === 'withdraw'
            ? await transport.request('/api/v1/participations/{id}/withdraw', 'post', { ...options, pathParams })
            : undefined;
      const expected = decision === 'accept' ? 'ACTIVE' : decision === 'decline' ? 'DECLINED' : 'WITHDRAWN';
      if (!owner.active) return;
      if (response?.kind === 'data' && response.data.id === fresh.record.id
        && response.data.personId === session.personId && response.data.caseId === fresh.record.caseId
        && response.data.state === expected) {
        delete pending[decision];
        own = { record: response.data, ...(fresh.verifiedTeen ? { verifiedTeen: true } : {}) };
        if (response.data.state !== 'ACTIVE') pendingReply = undefined;
        show(projectParticipation(own));
      } else if (activeReentry && response?.kind === 'http' && response.status === 401) {
        activeReentry.onSessionLost();
      } else if (activeReentry && response?.kind === 'http' && [403, 404, 409].includes(response.status)) {
        delete pending[decision];
        show({ kind: 'unavailable' });
      } else {
        show({ kind: 'unconfirmed' });
      }
    } finally {
      busy = false;
    }
  }

  function showReply(next: PrivateReplyView): void {
    if (!owner.active) return;
    reply = next;
    show({ kind: 'private-reply', reply: next });
  }

  async function refreshReplyScope(previous: Participation, receiptRecorded = false): Promise<Participation | undefined> {
    const unknownView = receiptRecorded ? 'receipt-check' : pendingReply ? 'retry' : 'unavailable';
    const fresh = await readOwn(previous.id, owner.signal);
    if (!owner.active) return undefined;
    if (fresh === 'unknown') {
      replyDraft = '';
      showReply({ kind: unknownView });
      return undefined;
    }
    if (!fresh || fresh.record.caseId !== previous.caseId || fresh.record.state !== 'ACTIVE' || !fresh.verifiedTeen) {
      own = fresh;
      pendingReply = undefined;
      replyDraft = '';
      showReply({ kind: 'unavailable' });
      return undefined;
    }
    if (activeReentry) {
      const selection = await activeReentry.verifyParticipationSelection(fresh.record.id, owner.signal);
      if (!owner.active) return undefined;
      if (selection !== 'current') {
        if (selection === 'changed') pendingReply = undefined;
        replyDraft = '';
        showReply({ kind: selection === 'unknown' ? unknownView : 'unavailable' });
        return undefined;
      }
    }
    own = fresh;
    return fresh.record;
  }

  async function openPrivateReply(): Promise<void> {
    const previous = own?.record;
    if (busy || requested || reply || (activeReentry && (displayedAgreement || pendingAgreement))
      || !owner.active || !session || previous?.state !== 'ACTIVE'
      || !own?.verifiedTeen) return;
    busy = true;
    showReply({ kind: 'checking' });
    try {
      if (await refreshReplyScope(previous)) showReply({ kind: pendingReply ? 'retry' : 'notice' });
    } finally {
      busy = false;
    }
  }

  function startPrivateReply(): void {
    if (!busy && reply?.kind === 'notice') showReply({ kind: 'writing', canSubmit: false });
  }

  function editPrivateReply(content: string): void {
    if (busy || reply?.kind !== 'writing') return;
    replyDraft = content;
    const canSubmit = isPrivateReplyContent(replyDraft);
    if (canSubmit !== reply.canSubmit) showReply({ kind: 'writing', canSubmit });
  }

  async function submitPrivateReply(): Promise<void> {
    const previous = own?.record;
    const retry = reply?.kind === 'retry';
    const content = retry ? pendingReply?.content : replyDraft;
    if (busy || !owner.active || !session || previous?.state !== 'ACTIVE' || !content
      || (!retry && reply?.kind !== 'writing') || !isPrivateReplyContent(content)) return;

    busy = true;
    showReply({ kind: 'submitting' });
    try {
      const key = pendingReply?.key ?? await newKey();
      if (!owner.active) return;
      if (!key || key.length < 8 || key.length > 128) {
        replyDraft = '';
        showReply({ kind: 'unavailable' });
        return;
      }
      const fresh = await refreshReplyScope(previous);
      if (!fresh || !owner.active) return;
      pendingReply = { content, key };
      replyDraft = '';
      const outcome = await recordPrivateReply(transport, fresh, session.bearerToken, content, key, owner.signal);
      if (!owner.active) return;
      if (outcome === 'session-lost' && activeReentry) {
        pendingReply = undefined;
        activeReentry.onSessionLost();
        return;
      }
      if (outcome !== 'retry') pendingReply = undefined;
      if (activeReentry && !await refreshReplyScope(fresh, outcome === 'recorded')) return;
      showReply({ kind: outcome === 'session-lost' ? 'unavailable' : outcome });
    } finally {
      busy = false;
    }
  }

  async function recheckPrivateReplyReceipt(): Promise<void> {
    if (busy || !owner.active || reply?.kind !== 'receipt-check' || !own) return;
    busy = true;
    showReply({ kind: 'checking' });
    try {
      if (await refreshReplyScope(own.record, true)) showReply({ kind: 'recorded' });
    } finally {
      busy = false;
    }
  }

  function closePrivateReply(returnToParticipation = refresh): void {
    if (busy || !reply) return;
    if (activeReentry) {
      pendingReply = undefined;
      replyDraft = '';
    }
    void returnToParticipation();
  }

  function clear(): void {
    owner.cancel();
    own = undefined;
    requested = undefined;
    resetAgreement();
    reply = undefined;
    replyDraft = '';
    pendingReply = undefined;
    render({ kind: 'hidden' });
  }

  function leave(): void {
    if (!owner.active) return;
    clear();
    onLeave();
  }

  return { refresh, choose, confirm, openAgreement, closeAgreement, chooseAgreementSignature,
    cancelAgreementSignature, recheckAgreementSignature, cancelAgreementRetry, submitAgreementSignature, openPrivateReply,
    startPrivateReply, editPrivateReply, submitPrivateReply, recheckPrivateReplyReceipt, closePrivateReply, clear, leave };
}
