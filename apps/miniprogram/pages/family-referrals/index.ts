import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { canDecide, referralTitle, readReferrals, recordedTimeLabel, referralLabels, submitReferralDecision } from './referrals';
import type { Decision, Referral, ReferralSnapshot } from './referrals';

type Detail = { name: string; status: string; recordedAt: string; contact: string; canAccept: boolean; canDecline: boolean };
type View =
  | { kind: 'hidden' | 'ready' | 'loading' | 'empty' | 'unknown' | 'unavailable' | 'failed' }
  | { kind: 'records'; items: { index: number; name: string; status: string; recordedAt: string }[]; detail: Detail | null };

type Binding = {
  transport: Transport;
  context: AuthorisedReadContext;
  locator: CaseLocator;
  owner?: RequestOwner;
  snapshot?: Exclude<ReferralSnapshot, { kind: 'session-expired' }>;
  expireSession?: () => void;
  selectedId?: string | undefined;
  pending?: { decision: Decision; target: Referral };
  retry?: { decision: Decision; id: string; version: number; key: string };
  busy: boolean;
};

const bindings = new WeakMap<object, Binding>();

function project(binding: Binding): View {
  const snapshot = binding.snapshot;
  if (!snapshot) return { kind: 'ready' };
  if (snapshot.kind !== 'records') return { kind: snapshot.kind };
  const selected = snapshot.items.find(item => item.id === binding.selectedId);
  const detail = selected ? {
    name: referralTitle(selected),
    status: referralLabels[selected.status],
    recordedAt: recordedTimeLabel(selected.recordedAt),
    contact: selected.resource.availability === 'CURRENT' ? selected.resource.contactPath : '',
    canAccept: !binding.context.readOnly && canDecide(snapshot.items, selected, 'accept'),
    canDecline: !binding.context.readOnly && canDecide(snapshot.items, selected, 'decline'),
  } : null;
  return {
    kind: 'records', detail,
    items: snapshot.items.map((item, index) => ({
      index,
      name: referralTitle(item),
      status: referralLabels[item.status],
      recordedAt: recordedTimeLabel(item.recordedAt),
    })),
  };
}

Component({
  data: { view: { kind: 'hidden' } as View, notice: '', confirmation: '', submitting: false },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator): void {
      this.clear();
      bindings.set(this, { transport, context, locator, busy: false });
      this.setData({ view: { kind: 'ready' } });
    },
    bindSessionExpiry(expireSession: () => void): void {
      const binding = bindings.get(this);
      if (binding) binding.expireSession = expireSession;
    },
    async refresh(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.busy) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.pending;
      delete binding.snapshot;
      this.setData({ view: { kind: 'loading' }, confirmation: '', notice: '' });
      const snapshot = await readReferrals(binding.transport, binding.context, binding.locator, owner.signal);
      if (!owner.active || bindings.get(this) !== binding || binding.owner !== owner) return;
      if (snapshot.kind === 'session-expired') {
        const expireSession = binding.expireSession;
        this.clear();
        expireSession?.();
        return;
      }
      binding.snapshot = snapshot;
      this.setData({ view: project(binding) });
    },
    selectReferral(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      if (!binding || binding.busy || binding.snapshot?.kind !== 'records') return;
      const index = event.currentTarget.dataset.index;
      if (typeof index !== 'number' || !Number.isSafeInteger(index)) return;
      const item = binding.snapshot.items[index];
      if (!item) return;
      binding.selectedId = item.id;
      delete binding.pending;
      this.setData({ view: project(binding), confirmation: '', notice: '' });
    },
    chooseDecision(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      if (!binding || binding.context.readOnly || binding.busy || binding.snapshot?.kind !== 'records') return;
      const decision = event.currentTarget.dataset.decision;
      if (decision !== 'accept' && decision !== 'decline') return;
      const target = binding.snapshot.items.find(item => item.id === binding.selectedId);
      if (!target || !canDecide(binding.snapshot.items, target, decision)) return;
      binding.pending = { decision, target };
      const name = referralTitle(target);
      this.setData({ confirmation: decision === 'accept'
        ? `确认愿意尝试「${name}」的转介？系统会记录你的选择。`
        : `确认拒绝这条转介？${name} · ${recordedTimeLabel(target.recordedAt)}。系统会记录你的选择。`, notice: '' });
    },
    cancelDecision(): void {
      const binding = bindings.get(this);
      if (!binding || binding.busy) return;
      delete binding.pending;
      this.setData({ confirmation: '' });
    },
    async confirmDecision(): Promise<void> {
      const binding = bindings.get(this);
      const pending = binding?.pending;
      if (!binding || !pending || binding.busy) return;
      binding.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.pending;
      this.setData({ confirmation: '', submitting: true, notice: '' });
      const { decision, target } = pending;
      const retry = binding.retry;
      const key = retry?.id === target.id && retry.version === target.version && retry.decision === decision
        ? retry.key : await createKey();
      if (!owner.active || bindings.get(this) !== binding || binding.owner !== owner) return;
      if (!key || !/^[a-f0-9]{32}$/.test(key)) {
        binding.busy = false;
        this.setData({ submitting: false, notice: '暂时无法安全提交，请稍后重试。' });
        return;
      }
      const result = await submitReferralDecision(
        binding.transport, binding.context, binding.locator, target, decision, key, owner.signal);
      if (!owner.active || bindings.get(this) !== binding || binding.owner !== owner) return;
      if (result.snapshot.kind === 'session-expired') {
        const expireSession = binding.expireSession;
        this.clear();
        expireSession?.();
        return;
      }
      binding.busy = false;
      binding.snapshot = result.snapshot;
      delete binding.retry;
      if (result.retry) binding.retry = { decision, id: target.id, version: target.version, key };
      this.setData({ view: project(binding), submitting: false, notice: result.notice });
    },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, confirmation: '', notice: '', submitting: false });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
