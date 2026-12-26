import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { AuthorisedReadContext } from '../family-entry/journey';
import { createKey } from '../action-feedback/command-key';
import { correctOwnName, readOwnDataForReview, readPurposeAvailability } from './reader';
import type { OwnDataView, PurposeView } from './reader';
import { createOwnReceiptReads } from './receipt-reader';
import type { ReceiptReads } from './receipt-reader';

type Section = 'menu' | 'profile' | 'purposes' | 'rights';
type Binding = {
  transport: Transport;
  context: AuthorisedReadContext;
  owner?: RequestOwner;
  basis?: NonNullable<Awaited<ReturnType<typeof readOwnDataForReview>>['basis']>;
  submitted: boolean;
  onReturnSessionExpired?: () => void;
};
const bindings = new WeakMap<object, Binding>();

Component({
  data: {
    section: 'menu' as Section, loading: false, profile: null as OwnDataView | null,
    purposes: null as PurposeView | null, draftName: '', editing: false, reviewing: false, submitting: false, feedback: '',
  },

  observers: {
    'section'(value: Section) {
      this.triggerEvent('panelstate', { open: value !== 'menu' });
    },
  },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext): void {
      const current = bindings.get(this);
      if (current?.transport === transport && current.context === context) return;
      this.clear();
      bindings.set(this, { transport, context, submitted: false });
    },

    bindSessionExpiry(onReturnSessionExpired: () => void): void {
      const binding = bindings.get(this);
      if (binding) binding.onReturnSessionExpired = onReturnSessionExpired;
    },

    selectSection(section: Section): Binding | undefined {
      const binding = bindings.get(this);
      if (!binding || this.data.submitting) return undefined;
      binding.owner?.cancel();
      delete binding.basis;
      this.setData({
        section, loading: false, profile: null, purposes: null, draftName: '',
        editing: false, reviewing: false, feedback: '',
      });
      return binding;
    },

    async openProfile(): Promise<void> {
      const binding = this.selectSection('profile');
      if (!binding) return;
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ loading: true });
      const snapshot = await readOwnDataForReview(binding.transport, binding.context, owner.signal);
      if (!owner.active) return;
      if (snapshot.basis && !binding.submitted) binding.basis = snapshot.basis;
      const profile = snapshot.view.kind === 'ready'
        ? { ...snapshot.view, canCorrectName: Boolean(binding.basis) } : snapshot.view;
      this.setData({ loading: false, profile });
    },

    async openPurposes(): Promise<void> {
      const binding = this.selectSection('purposes');
      if (!binding) return;
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ loading: true });
      const purposes = await readPurposeAvailability(binding.transport, binding.context, owner.signal);
      if (owner.active) this.setData({ loading: false, purposes });
    },

    openRights(): void { this.selectSection('rights'); },
    configureReceipts(): void {
      const binding = bindings.get(this);
      if (!binding || binding.context.readOnly || this.data.section !== 'rights') return;
      const panel = this.selectComponent('#own-request-receipts') as { configure(reads: ReceiptReads): void } | null;
      panel?.configure(createOwnReceiptReads(binding.transport, binding.context, () => {
        if (bindings.get(this) !== binding) return;
        this.clear();
        binding.onReturnSessionExpired?.();
      }));
    },
    back(): void { this.selectSection('menu'); },

    openHistory(): void {
      if (bindings.has(this) && !this.data.submitting) this.triggerEvent('openunit', { unit: 'history' });
    },

    openConsent(): void {
      if (bindings.has(this) && !this.data.submitting) this.triggerEvent('openunit', { unit: 'consent' });
    },

    editName(): void {
      if (!bindings.get(this)?.basis || this.data.submitting || this.data.section !== 'profile') return;
      const view = this.data.profile;
      const existing = view?.kind === 'ready' ? view.names.find(name => name.source === '本人陈述') : undefined;
      this.setData({ editing: true, reviewing: false, draftName: existing?.text ?? '', feedback: '' });
    },

    updateDraft(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (this.data.editing && !this.data.reviewing) this.setData({ draftName: event.detail.value });
    },

    reviewName(): void {
      if (!bindings.get(this)?.basis || !this.data.editing || this.data.submitting) return;
      const draftName = this.data.draftName.trim();
      if (draftName && draftName.length <= 120) this.setData({ reviewing: true, draftName });
      else this.setData({ feedback: '请输入 1 到 120 个字符的称呼。' });
    },

    cancelName(): void {
      if (!this.data.submitting) this.setData({ editing: false, reviewing: false, draftName: '', feedback: '' });
    },

    async confirmName(): Promise<void> {
      const binding = bindings.get(this);
      const basis = binding?.basis;
      if (!binding || !basis || binding.submitted || !this.data.reviewing || this.data.submitting) return;
      const name = this.data.draftName;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ submitting: true, feedback: '' });
      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ submitting: false, feedback: '当前无法提交，请稍后再试。' });
        return;
      }
      const result = await correctOwnName(binding.transport, binding.context, basis, name, key, owner.signal);
      if (!owner.active) return;
      binding.submitted = result.outcome === 'unknown';
      delete binding.basis;
      const feedback = {
        confirmed: '已从本人资料读回更正后的称呼。',
        changed: '当前资料或权限已变化，请重新核对再更正。',
        unknown: '暂时无法确认更正结果，请刷新查看本人资料。',
      }[result.outcome];
      const profile = result.view.kind === 'ready' ? { ...result.view, canCorrectName: false } : result.view;
      this.setData({ profile, feedback, submitting: false, editing: false, reviewing: false, draftName: '' });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({
        section: 'menu', loading: false, profile: null, purposes: null, draftName: '',
        editing: false, reviewing: false, submitting: false, feedback: '',
      });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
