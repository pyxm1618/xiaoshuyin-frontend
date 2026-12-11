import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { neutralShareCard } from './share-card';
import type { ParentInviteShareContent } from './share-card';

export type ParentInviteContext = AuthorisedReadContext;
export type NewChildReceipt = { familyId: string; personId: string; ageBand: string };

type Stage = 'hidden' | 'loading' | 'ready' | 'submitting' | 'generated' | 'unavailable' | 'unconfirmed' | 'retry' | 'existing';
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
};

const bindings = new WeakMap<object, Binding>();

async function readCurrentInviteCase(binding: Binding, owner: RequestOwner): Promise<string | undefined> {
  const { transport, context } = binding;
  const options = { bearerToken: context.bearerToken, signal: owner.signal };
  const me = await transport.request('/api/v1/me', 'get', options);
  if (!owner.active || me.kind !== 'data' || me.data.account.status !== 'ACTIVE'
    || me.data.account.id !== context.accountId || me.data.person.id !== context.personId
    || me.data.person.profile?.ageBand !== 'ADULT' || me.data.person.profile.minorMode) return;

  const family = await transport.request('/api/v1/families/current', 'get', options);
  if (!owner.active || family.kind !== 'data' || family.data.id !== context.familyId || !family.data.isManager) return;

  const list = await transport.request('/api/v1/cases', 'get', options);
  if (!owner.active || list.kind !== 'data') return;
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

    async checkCurrent(binding: Binding, owner: RequestOwner): Promise<void> {
      const caseId = await readCurrentInviteCase(binding, owner);
      if (!owner.active) return;
      if (caseId) binding.caseId = caseId;
      this.setData({ stage: caseId ? 'ready' : 'unavailable' });
    },

    async createInvite(): Promise<void> {
      const binding = bindings.get(this);
      const caseId = binding?.caseId;
      if (!binding || !caseId || (this.data.stage !== 'ready' && this.data.stage !== 'retry')) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ stage: 'submitting' });
      const current = await readCurrentInviteCase(binding, owner);
      if (!owner.active) return;
      if (current !== caseId || binding.context.readOnly) {
        this.setData({ stage: 'unavailable' });
        return;
      }
      const key = binding.commandKey ?? await createKey();
      if (!owner.active) return;
      if (!key) {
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
      if (created.kind === 'data' && created.status === 201) {
        const { state, inviteToken, participationId } = created.data;
        const expiresAt = Date.parse(created.data.expiresAt);
        const createdAt = Date.parse(created.data.createdAt);
        if (state === 'PENDING' && created.data.caseId === caseId && created.data.personId === personId
          && Number.isFinite(expiresAt) && Number.isFinite(createdAt) && expiresAt > Date.now() && expiresAt > createdAt
          && /^[\x21-\x7e]{1,256}$/.test(inviteToken)) {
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
        const retry = created.kind === 'network' || created.kind === 'timeout' || (created.kind === 'http' && created.status === 500);
        this.setData({ stage: retry ? 'retry' : 'unconfirmed' });
      }
    },

    shareInvitation(event: WechatMiniprogram.Page.IShareAppMessageOption): ParentInviteShareContent {
      const binding = bindings.get(this);
      const invitation = binding?.invitation;
      if (event.from !== 'button' || event.target?.dataset?.sharePurpose !== 'child-participation-invite'
        || !binding || !invitation || this.data.stage !== 'generated' || binding.context.readOnly) return neutralShareCard;
      if (Date.now() >= invitation.expiresAt) {
        this.setData({ stage: 'unconfirmed', shareFeedback: '' });
        delete binding.invitation;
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
