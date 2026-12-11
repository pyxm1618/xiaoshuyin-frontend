import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';

export interface FamilyEstablishmentContext {
  accountId: string;
  personId: string;
  bearerToken: string;
  readOnly?: true;
}

type FamilyStatus =
  | { stage: 'ready' | 'denied' | 'ambiguous' | 'unknown' }
  | { stage: 'existing'; id: string; isManager: boolean; displayName: string };

type Stage = FamilyStatus['stage'] | 'hidden' | 'loading' | 'submitting' | 'created' | 'unconfirmed';
type Binding = {
  transport: Transport;
  context: FamilyEstablishmentContext;
  owner?: RequestOwner;
  expectedFamilyId?: string;
  command?: { displayName: string; key: string };
};

const bindings = new WeakMap<object, Binding>();

async function readCurrentFamily(binding: Binding, owner: RequestOwner): Promise<FamilyStatus> {
  const result = await binding.transport.request('/api/v1/families/current', 'get', {
    bearerToken: binding.context.bearerToken, signal: owner.signal,
  });
  if (result.kind === 'data' && result.status === 200) {
    const { id, isManager, displayName } = result.data;
    return { stage: 'existing', id, isManager, displayName: displayName ?? '' };
  }
  if (result.kind === 'http') {
    if (result.status === 404 && result.error.code === 'CURRENT_FAMILY_NOT_FOUND') return { stage: 'ready' };
    if (result.status === 401 || result.status === 403) return { stage: 'denied' };
    if (result.status === 409 && result.error.code === 'CURRENT_FAMILY_AMBIGUOUS') return { stage: 'ambiguous' };
  }
  return { stage: 'unknown' };
}

async function verifyFamilyContext(binding: Binding, owner: RequestOwner): Promise<FamilyStatus> {
  const { accountId, personId, bearerToken } = binding.context;
  const result = await binding.transport.request('/api/v1/me', 'get', { bearerToken, signal: owner.signal });
  if (result.kind !== 'data') {
    return { stage: result.kind === 'http' && result.status === 401 ? 'denied' : 'unknown' };
  }
  const { account, person } = result.data;
  // First WeChat sign-in creates an account and person before the first family records age.
  if (account.id !== accountId || account.status !== 'ACTIVE' || person.id !== personId
    || (person.profile && (person.profile.ageBand !== 'ADULT' || person.profile.minorMode))) {
    return { stage: 'denied' };
  }
  if (!owner.active) return { stage: 'unknown' };
  return readCurrentFamily(binding, owner);
}

Component({
  data: { stage: 'hidden' as Stage, familyName: '', adultConfirmed: false, displayName: '', feedback: '' },
  methods: {
    configure(transport: Transport, context: FamilyEstablishmentContext): void {
      const existing = bindings.get(this);
      if (existing?.transport === transport && !context.readOnly
        && existing.context.accountId === context.accountId && existing.context.personId === context.personId
        && existing.context.bearerToken === context.bearerToken) {
        return;
      }
      this.clear();
      if (context.readOnly) return;
      bindings.set(this, { transport, context });
      void this.refreshFamily();
    },

    async refreshFamily(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage === 'submitting') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ stage: 'loading', displayName: '', feedback: '' });
      const result = await verifyFamilyContext(binding, owner);
      if (!owner.active) return;
      this.showFamilyStatus(binding, result);
    },

    showFamilyStatus(binding: Binding, result: FamilyStatus): void {
      if (result.stage === 'denied') {
        this.deny();
        return;
      }
      if (result.stage === 'ambiguous' || (result.stage === 'existing'
        && (!result.isManager || (binding.expectedFamilyId && binding.expectedFamilyId !== result.id)))) {
        this.triggerEvent('familyunconfirmed');
      }
      if (binding.expectedFamilyId) {
        if (result.stage === 'existing' && result.id === binding.expectedFamilyId && result.isManager) {
          this.setData({ stage: 'created', displayName: result.displayName });
          this.triggerEvent('familyconfirmed', { familyId: result.id });
        } else {
          this.setData({ stage: 'unconfirmed', displayName: '' });
        }
        return;
      }
      this.setData({ stage: result.stage, displayName: result.stage === 'existing' ? result.displayName : '' });
      if (result.stage === 'existing' && result.isManager) {
        this.triggerEvent('familyconfirmed', { familyId: result.id });
      }
    },

    enterName(event: WechatMiniprogram.Input): void {
      if (this.data.stage === 'ready') this.setData({ familyName: event.detail.value });
    },

    confirmAdult(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.stage === 'ready') this.setData({ adultConfirmed: event.detail.value.includes('adult') });
    },

    async createFamily(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'ready' || !this.data.adultConfirmed) return;
      const displayName = this.data.familyName.trim();
      if (displayName.length > 60) {
        this.setData({ feedback: '家庭称呼最多 60 个字符。' });
        return;
      }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ stage: 'submitting', feedback: '' });
      const key = binding.command?.displayName === displayName ? binding.command.key : await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ stage: 'ready', feedback: '暂时无法提交，请稍后重试。' });
        return;
      }
      const before = await verifyFamilyContext(binding, owner);
      if (!owner.active) return;
      if (before.stage !== 'ready') {
        this.showFamilyStatus(binding, before);
        return;
      }

      binding.command = { displayName, key };
      const result = await binding.transport.request('/api/v1/families', 'post', {
        bearerToken: binding.context.bearerToken,
        signal: owner.signal,
        header: { 'Idempotency-Key': key },
        body: {
          ...(displayName ? { displayName } : {}),
          creator: { ageBand: 'ADULT', ageBandSource: 'SELF_STATEMENT' },
        },
      });
      if (!owner.active) return;
      if (result.kind === 'http' && (result.status === 401 || result.status === 403)) {
        this.deny();
        return;
      }
      if (result.kind === 'data' && result.status === 201) binding.expectedFamilyId = result.data.id;
      const after = await readCurrentFamily(binding, owner);
      if (!owner.active) return;
      if (!binding.expectedFamilyId && after.stage !== 'existing' && after.stage !== 'denied') {
        this.setData({ stage: 'unconfirmed' });
        return;
      }
      this.showFamilyStatus(binding, after);
    },

    deny(): void {
      this.clear();
      this.setData({ stage: 'denied' });
      this.triggerEvent('familyunconfirmed');
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ stage: 'hidden', familyName: '', adultConfirmed: false, displayName: '', feedback: '' });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
