import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { noticeHash as tokenFingerprint } from '../guardian-consent/notice-hash';
import { createKey } from '../action-feedback/command-key';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { neutralShareCard } from './share-card';
import type { ParentInviteShareContent } from './share-card';

export type ParentInviteContext = AuthorisedReadContext;
export type NewChildReceipt = { familyId: string; personId: string; ageBand: string };

type Stage = 'hidden' | 'loading' | 'ready' | 'submitting' | 'generated' | 'unavailable' | 'unconfirmed' | 'retry' | 'existing'
  | 'checkLink' | 'checking' | 'notShareable' | 'expiredConfirmed';
type Invitation = { participationId: string; token: string; expiresAt: number };
type Binding = {
  transport: Transport;
  context: ParentInviteContext;
  target: NewChildReceipt;
  owner?: RequestOwner;
  shareOwner?: RequestOwner;
  caseId?: string;
  commandKey?: string;
  invitation?: Invitation;
  prior?: { participationId: string; tokenFingerprint: string; expiresAt: number; commandKey?: string };
  expireSession?: () => void;
};

const bindings = new WeakMap<object, Binding>();

function currentUnauthorized(binding: Binding, owner: RequestOwner, reply: {kind: string; status?: number}): boolean {
  if (!owner.active || reply.kind !== 'http' || reply.status !== 401) return false;
  // Only protected requests from this still-live binding may expire the host.
  delete binding.invitation;
  delete binding.prior;
  binding.expireSession?.();
  return true;
}

async function readOldExpiry(binding: Binding, owner: RequestOwner): Promise<boolean> {
  const prior = binding.prior;
  if (!prior || !binding.caseId || binding.context.readOnly) return false;
  const result = await binding.transport.request('/api/v1/participations/{id}', 'get', {
    bearerToken: binding.context.bearerToken, pathParams: {id: prior.participationId}, signal: owner.signal,
  });
  if (currentUnauthorized(binding, owner, result) || !owner.active || result.kind !== 'data' || result.status !== 200) return false;
  const row = result.data;
  const expired = row.expiredAt ? Date.parse(row.expiredAt) : NaN;
  return row.id === prior.participationId && row.caseId === binding.caseId && row.personId === binding.target.personId
    && row.state === 'EXPIRED' && Number.isFinite(expired) && expired >= prior.expiresAt
    && Number.isFinite(Date.parse(row.createdAt)) && Date.parse(row.createdAt) < prior.expiresAt
    && row.acceptedAt == null && row.declinedAt == null && row.withdrawnAt == null;
}

function beginRead(b: Binding): RequestOwner {
  b.shareOwner?.cancel();
  delete b.shareOwner;
  b.owner?.cancel();
  return b.owner = createRequestOwner();
}

async function readCurrentInviteCase(binding: Binding, owner: RequestOwner): Promise<string | undefined> {
  const { transport, context } = binding;
  const options = { bearerToken: context.bearerToken, signal: owner.signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (currentUnauthorized(binding, owner, me) || !owner.active || me.kind !== 'data' || me.data.account.status !== 'ACTIVE'
    || me.data.account.id !== context.accountId || me.data.person.id !== context.personId
    || me.data.person.profile?.ageBand !== 'ADULT' || me.data.person.profile.minorMode) return;

  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (currentUnauthorized(binding, owner, family) || !owner.active || family.kind !== 'data' || family.data.id !== context.familyId || !family.data.isManager) return;

  const list = await transport.request('/api/v1/cases', 'get', options);
  if (currentUnauthorized(binding, owner, list) || !owner.active || list.kind !== 'data') return;
  const current = list.data.items.filter(record => record.primary && record.status !== 'CLOSED');
  return current.length === 1 && current[0]?.status !== 'SAFETY_HOLD' ? current[0]?.id : undefined;
}

async function prepareShare(binding: Binding, invitation: Invitation, owner: RequestOwner) {
  const caseId = await readCurrentInviteCase(binding, owner);
  if (!caseId || caseId !== binding.caseId || !owner.active || Date.now() >= invitation.expiresAt) return neutralShareCard;
  const pending = await binding.transport.request('/api/v1/participation-invites/{token}', 'get', {
    pathParams: { token: invitation.token }, signal: owner.signal,
  });
  if (!owner.active || pending.kind !== 'data' || pending.status !== 200 || pending.data.state !== 'PENDING'
    || pending.data.participationId !== invitation.participationId
    || Date.parse(pending.data.expiresAt) !== invitation.expiresAt || Date.now() >= invitation.expiresAt) return neutralShareCard;
  return {
    ...neutralShareCard,
    path: '/pages/participation-invite/index?inviteToken=' + encodeURIComponent(invitation.token),
  };
}

Component({
  data: { stage: 'hidden' as Stage, shareFeedback: '' },
  methods: {
    configure(transport: Transport, context: ParentInviteContext, target: NewChildReceipt): void {
      const previous = bindings.get(this);
      if (previous?.transport === transport && previous.context === context && previous.target === target
        && !context.readOnly) return;
      this.clear();
      if (context.readOnly || context.familyId !== target.familyId
        || target.ageBand !== 'MINOR_14_17' || !target.personId || target.personId === context.personId) return;
      const owner = createRequestOwner();
      const binding: Binding = { transport, context, target, owner };
      bindings.set(this, binding);
      this.setData({ stage: 'loading' });
      void this.checkCurrent(binding, owner);
    },

    bindSessionExpiry(expireSession: () => void): void {
      const b = bindings.get(this);
      if (b) b.expireSession = expireSession;
    },

    async checkCurrent(binding: Binding, owner: RequestOwner): Promise<void> {
      const caseId = await readCurrentInviteCase(binding, owner);
      if (!owner.active) return;
      if (caseId) binding.caseId = caseId;
      this.setData({ stage: caseId ? 'ready' : 'unavailable' });
    },

    async recheckInvitation(): Promise<void> {
      const b = bindings.get(this), card = b?.invitation;
      if (!b || !card || !['generated', 'checkLink'].includes(this.data.stage)) return;
      const owner = beginRead(b);
      this.setData({stage:'checking', shareFeedback:''});
      const current = await readCurrentInviteCase(b, owner);
      if (!owner.active) return;
      if (current !== b.caseId || !current || b.context.readOnly || b.invitation !== card) {
        delete b.invitation; this.setData({stage:'unavailable'}); return;
      }
      const r = await b.transport.request('/api/v1/participation-invites/{token}', 'get', {
        pathParams:{token:card.token}, signal:owner.signal,
      });
      if (!owner.active) return;
      if (r.kind === 'http' && r.status === 404 && r.error.code === 'INVITATION_NOT_AVAILABLE') {
        const fingerprint = tokenFingerprint(card.token);
        delete b.invitation;
        if (!fingerprint) { this.setData({stage:'unavailable'}); return; }
        b.prior = {participationId:card.participationId, tokenFingerprint:fingerprint, expiresAt:card.expiresAt, ...(b.commandKey && {commandKey:b.commandKey})};
        this.setData({stage:'notShareable'}); return;
      }
      const pending = r.kind === 'data' && r.status === 200 && r.data.state === 'PENDING'
        && r.data.participationId === card.participationId && Date.parse(r.data.expiresAt) === card.expiresAt;
      this.setData({stage:pending && Date.now() < card.expiresAt ? 'generated':'checkLink',
        shareFeedback:pending && Date.now() < card.expiresAt ? '':'暂时不能分享这条邀请。'});
    },

    async checkRenewal(): Promise<void> {
      const b = bindings.get(this);
      if (!b?.prior || this.data.stage !== 'notShareable') return;
      const owner = beginRead(b); this.setData({stage:'checking',shareFeedback:''});
      const current = await readCurrentInviteCase(b, owner);
      if (!owner.active) return;
      if (!current || current !== b.caseId || b.context.readOnly) {
        delete b.prior; this.setData({stage:'unavailable'}); return;
      }
      const expired = await readOldExpiry(b, owner);
      if (owner.active) this.setData({stage:expired?'expiredConfirmed':b.prior?'notShareable':'unavailable',
        shareFeedback:expired?'':'现在不能重新生成邀请。'});
    },

    async renewInvitation(): Promise<void> {
      const b = bindings.get(this);
      if (!b?.prior || this.data.stage !== 'expiredConfirmed') return;
      delete b.commandKey;
      await this.createInvite();
    },

    async createInvite(): Promise<void> {
      const binding = bindings.get(this);
      const caseId = binding?.caseId;
      if (!binding || !caseId || !['ready','retry','expiredConfirmed'].includes(this.data.stage)) return;
      const unknownRenewal = this.data.stage === 'retry' && Boolean(binding.prior && binding.commandKey);
      const owner = beginRead(binding);
      this.setData({ stage: 'submitting' });
      const current = await readCurrentInviteCase(binding, owner);
      if (!owner.active) return;
      if (current !== caseId || binding.context.readOnly) {
        this.setData({ stage: unknownRenewal && binding.prior ? 'retry' : 'unavailable' });
        return;
      }
      const prior = binding.prior;
      if (prior) {
        const expired = await readOldExpiry(binding, owner);
        if (!owner.active) return;
        if (!expired) { this.setData({stage:unknownRenewal && binding.prior ? 'retry' : 'unavailable'}); return; }
      }
      const key = binding.commandKey ?? await createKey();
      if (!owner.active) return;
      if (!key || (prior && key === prior.commandKey)) {
        this.setData({ stage: 'retry' });
        return;
      }
      binding.commandKey = key;
      const { personId } = binding.target;
      const created = await binding.transport.request('/api/v1/cases/{id}/participation-invites', 'post', {
        pathParams: { id: caseId },
        bearerToken: binding.context.bearerToken,
        body: { personId, idempotencyKey: key },
        signal: owner.signal,
      });
      if (!owner.active) return;
      if (currentUnauthorized(binding, owner, created)) {
        if (owner.active) this.setData({stage:'unavailable'});
        return;
      }
      if (created.kind === 'data' && created.status === 201) {
        const { state, inviteToken, participationId } = created.data;
        const expiresAt = Date.parse(created.data.expiresAt);
        const createdAt = Date.parse(created.data.createdAt);
        if (state === 'PENDING' && created.data.caseId === caseId && created.data.personId === personId
          && Number.isFinite(expiresAt) && Number.isFinite(createdAt) && expiresAt > Date.now() && expiresAt > createdAt
          && typeof participationId === 'string' && participationId.length > 0
          && (!prior || (participationId !== prior.participationId && tokenFingerprint(inviteToken) !== prior.tokenFingerprint))
          && /^[\x21-\x7e]{1,256}$/.test(inviteToken)) {
          delete binding.prior;
          binding.invitation = { token: inviteToken, participationId, expiresAt };
          this.setData({ stage: 'generated' });
          return;
        }
      }
      if (created.kind === 'http' && created.status === 409 && created.error.code === 'PARTICIPATION_ALREADY_EXISTS') {
        this.setData({ stage: 'existing' });
      } else if (created.kind === 'http' && (created.status === 401 || created.status === 403 || created.status === 404)) {
        this.setData({ stage: 'unavailable' });
      } else {
        const retry = created.kind === 'network' || created.kind === 'timeout' || (created.kind === 'http' && created.status === 500)
          || (prior !== undefined && created.kind === 'invalid');
        this.setData({ stage: retry ? 'retry' : 'unconfirmed' });
      }
    },

    shareInvitation(event: WechatMiniprogram.Page.IShareAppMessageOption): ParentInviteShareContent {
      const binding = bindings.get(this);
      const invitation = binding?.invitation;
      if (event.from !== 'button' || event.target?.dataset?.sharePurpose !== 'child-participation-invite'
        || !binding || !invitation || this.data.stage !== 'generated' || binding.context.readOnly) return neutralShareCard;
      if (Date.now() >= invitation.expiresAt) {
        this.setData({ stage: 'checkLink', shareFeedback: '' });
        return neutralShareCard;
      }

      this.setData({ shareFeedback: '' });
      binding.shareOwner?.cancel();
      const owner = createRequestOwner();
      binding.shareOwner = owner;
      const expires = setTimeout(() => owner.cancel(), 2500);
      const promise = prepareShare(binding, invitation, owner).then(card => {
        if (bindings.get(this) !== binding || binding.shareOwner !== owner) return neutralShareCard;
        if (card === neutralShareCard) this.setData({ shareFeedback: '这次无法附上邀请，请稍后重新核对。' });
        return card;
      }).finally(() => clearTimeout(expires));
      return { ...neutralShareCard, promise };
    },

    clear(): void {
      const binding = bindings.get(this);
      binding?.owner?.cancel();
      binding?.shareOwner?.cancel();
      bindings.delete(this);
      this.setData({ stage: 'hidden', shareFeedback: '' });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
