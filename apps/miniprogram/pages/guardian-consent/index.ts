import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import {
  readConsent, reconsentDisplayedTarget, revokeDisplayedConsent, sameReconsentTarget, verifyReconsent, verifyRevocation,
} from './consent';
import { createKey } from '../action-feedback/command-key';
import type { ConsentSnapshot, GuardianConsentContext, ReconsentIntent, ReconsentTarget } from './consent';

type Binding = {
  transport: Transport;
  context: GuardianConsentContext;
  owner?: RequestOwner;
  snapshot?: ConsentSnapshot;
  target?: NonNullable<ConsentSnapshot['targets'][number]>;
  reconsentTarget?: ReconsentTarget;
  submitting: boolean;
};

const bindings = new WeakMap<object, Binding>();

type RevocationIntent = { target: NonNullable<Binding['target']>; key: string };
const pendingReconsents = new WeakMap<GuardianConsentContext, ReconsentIntent>();
const pendingRevocations = new WeakMap<GuardianConsentContext, RevocationIntent>();

function originalIntent(context: GuardianConsentContext, target: RevocationIntent['target']): RevocationIntent | undefined {
  const pending = pendingRevocations.get(context);
  return pending?.target.id === target.id && pending.target.personId === target.personId
    && pending.target.version === target.version && pending.target.noticeHash === target.noticeHash ? pending : undefined;
}

Component({
  data: {
    opened: false,
    loading: false,
    submitting: false,
    view: null as ConsentSnapshot['view'] | null,
    confirmation: null as (Pick<NonNullable<Binding['target']>, 'decidedAt' | 'version' | 'noticeVersion' | 'revocationText'> & { retry: boolean }) | null,
    reconsent: null as { retry: boolean; accepted: boolean } | null,
    feedback: '',
  },
  observers: {
    'opened'(value: boolean) {
      this.triggerEvent('panelstate', { open: value });
    },
  },
  methods: {
    configure(transport: Transport, context: GuardianConsentContext): void {
      const existing = bindings.get(this);
      if (existing?.transport === transport && existing.context === context) return;
      this.clear();
      bindings.set(this, { transport, context, submitting: false });
    },

    async openConsent(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.target;
      delete binding.reconsentTarget;
      delete binding.snapshot;
      this.setData({ opened: true, loading: true, view: null, confirmation: null, reconsent: null, feedback: '' });
      const snapshot = await readConsent(binding.transport, binding.context, owner.signal);
      if (!owner.active) return;
      this.showSnapshot(binding, snapshot);
    },

    showSnapshot(binding: Binding, snapshot: ConsentSnapshot, feedback = ''): void {
      const pending = pendingRevocations.get(binding.context);
      if (pending && verifyRevocation(snapshot, pending.target)) {
        pendingRevocations.delete(binding.context);
        feedback = '已从服务端确认该条同意已撤回。';
      }
      const pendingReconsent = pendingReconsents.get(binding.context);
      if (pendingReconsent && verifyReconsent(snapshot, pendingReconsent)) {
        pendingReconsents.delete(binding.context);
        feedback = '已从服务端核实同一位孩子的监护同意已重新生效。';
      }
      binding.snapshot = snapshot;
      const records = snapshot.view.records?.map((record, index) => ({
        ...record,
        rowIndex: index,
      })) ?? null;
      this.setData({
        view: { ...snapshot.view, records },
        loading: false,
        submitting: false,
        confirmation: null,
        reconsent: null,
        feedback,
      });
    },

    reviewRevocation(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      const index: unknown = event.currentTarget.dataset.index;
      if (!binding || binding.submitting || binding.reconsentTarget || typeof index !== 'number' || !Number.isInteger(index)) return;
      const target = binding.snapshot?.targets[index];
      if (!target) return;
      binding.target = target;
      const { decidedAt, version, noticeVersion, revocationText } = target;
      this.setData({ confirmation: { decidedAt, version, noticeVersion, revocationText, retry: !!originalIntent(binding.context, target) }, feedback: '' });
    },

    cancelRevocation(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      delete binding.target;
      this.setData({ confirmation: null });
    },

    async confirmRevocation(): Promise<void> {
      const binding = bindings.get(this);
      const target = binding?.target;
      if (!binding || !target || binding.submitting) return;
      binding.submitting = true;
      delete binding.target;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ submitting: true, confirmation: null, feedback: '' });

      const key = originalIntent(binding.context, target)?.key ?? await createKey();
      if (!owner.active) return;
      if (!key) {
        binding.submitting = false;
        this.setData({ submitting: false, feedback: '当前无法提交撤回。请重新查看记录后再试。' });
        return;
      }

      pendingRevocations.set(binding.context, { target, key });
      const result = await revokeDisplayedConsent(binding.transport, binding.context, target, key, owner.signal);
      if (!owner.active) return;
      binding.submitting = false;
      if (result.outcome === 'revoked') pendingRevocations.delete(binding.context);
      const feedback = {
        revoked: '已从服务端确认该条同意已撤回。',
        changed: '当前记录发生变化或暂时无法核实，请查看最新状态。',
        unknown: '暂时无法确认撤回结果。可以刷新状态，或重新打开说明来核对同一次撤回。',
      }[result.outcome];
      this.showSnapshot(binding, result.snapshot, feedback);
    },

    reviewReconsent(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      const index: unknown = event.currentTarget.dataset.index;
      if (!binding || binding.submitting || binding.target || typeof index !== 'number' || !Number.isInteger(index)) return;
      const target = binding.snapshot?.reconsentTargets[index];
      if (!target) return;
      binding.reconsentTarget = target;
      const pending = pendingReconsents.get(binding.context);
      this.setData({ reconsent: { accepted: false, retry: !!pending && sameReconsentTarget(pending.target, target) }, feedback: '' });
    },

    acceptReconsent(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.reconsent && !this.data.submitting) {
        this.setData({ reconsent: { ...this.data.reconsent, accepted: event.detail.value.includes('accepted') } });
      }
    },

    cancelReconsent(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      delete binding.reconsentTarget;
      this.setData({ reconsent: null });
    },

    async confirmReconsent(): Promise<void> {
      const binding = bindings.get(this);
      const target = binding?.reconsentTarget;
      if (!binding || !target || binding.submitting || !this.data.reconsent?.accepted) return;
      binding.submitting = true;
      delete binding.reconsentTarget;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ submitting: true, reconsent: null, feedback: '' });

      let intent = pendingReconsents.get(binding.context);
      if (!intent || !sameReconsentTarget(intent.target, target)) {
        const requestKey = await createKey();
        const grantKey = await createKey();
        if (!owner.active) return;
        if (!requestKey || !grantKey) {
          binding.submitting = false;
          this.setData({ submitting: false, feedback: '暂时无法发起。请重新查看告知后再试。' });
          return;
        }
        intent = { target, requestKey, grantKey };
        pendingReconsents.set(binding.context, intent);
      }

      const result = await reconsentDisplayedTarget(binding.transport, binding.context, intent, owner.signal);
      if (!owner.active) return;
      binding.submitting = false;
      if (result.outcome === 'granted' || result.outcome === 'expired') pendingReconsents.delete(binding.context);
      const feedback = {
        granted: '已从服务端核实同一位孩子的监护同意已重新生效。',
        changed: '当前记录、权限或告知无法再次核实，请查看最新状态。',
        expired: '这次申请已过期，请重新阅读告知后再确认。',
        unknown: '暂时无法确认重新同意的结果。可以刷新状态，或确认核实同一次操作。',
      }[result.outcome];
      this.showSnapshot(binding, result.snapshot, feedback);
    },

    closeConsent(): void {
      const binding = bindings.get(this);
      if (!binding || binding.submitting) return;
      binding.owner?.cancel();
      delete binding.target;
      delete binding.reconsentTarget;
      delete binding.snapshot;
      this.setData({ opened: false, loading: false, confirmation: null, reconsent: null, feedback: '', view: null });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ opened: false, loading: false, submitting: false, confirmation: null, reconsent: null, feedback: '', view: null });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
