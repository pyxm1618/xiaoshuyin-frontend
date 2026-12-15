import { createModelPurpose, discoverDecisions, type DecisionLabel, type PurposeView } from '../a2001-first-answer/model-purpose';
import { createHistoryA2001Sources } from './a2001-sources';
import type { SourceView } from './a2001-sources';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { eligibleSwitch, readSwitchPair, submitPrimarySwitch } from './primary-switch';
import type { CaseHistoryContext, SwitchOutcome } from './primary-switch';
import { projectRecord, readCaseHistory } from './reader';
import type { CaseHistory, CaseRecord, RecordSummary } from './reader';
import { openNewRound, readNewRound, readRoundSource } from './recurrence';
import type { RoundAttempt } from './recurrence';
import { projectWithdrawal } from './withdrawal';
import type { WithdrawalView } from './withdrawal';

type View =
  | { kind: 'hidden' | 'ready' | 'loading' | 'switch-submitting' | 'round-submitting' }
  | { kind: 'return-information' | 'confirm-round' | 'round-unknown' | 'round-stopped'; record: RecordSummary }
  | { kind: 'round-ready'; record: RecordSummary; current: RecordSummary; primary: boolean; closed: boolean }
  | { kind: 'confirm-switch'; previous: RecordSummary; target: RecordSummary }
  | Exclude<CaseHistory, { kind: 'detail' }>
  | (Extract<CaseHistory, { kind: 'detail' }> & { withdrawal?: WithdrawalView })
  | SwitchOutcome;
type Binding = {
  transport: Transport;
  context: CaseHistoryContext;
  owner?: RequestOwner;
  discovery?: RequestOwner;
  decisions?: NonNullable<Awaited<ReturnType<typeof discoverDecisions>>>;
  model?: ReturnType<typeof createModelPurpose>;
  sources?: ReturnType<typeof createHistoryA2001Sources>;
  switchAttempted: boolean;
  rounds: Map<string, RoundAttempt>;
  sessionExpired?: () => void;
  reviewedRound?: CaseRecord;
  reviewedSwitch?: { previous: CaseRecord; target: CaseRecord };
};

const bindings = new WeakMap<object, Binding>();
// Retain a submitted command only while its trusted foreground session
// context remains alive. No credentials, results or IDs enter device storage.
const sessionRounds = new WeakMap<CaseHistoryContext, {
  transport: Transport;
  accountId: string;
  personId: string;
  familyId: string;
  bearerToken: string;
  attempts: Map<string, RoundAttempt>;
}>();


Component({
  data: {
    decisionList: null as null | { items: DecisionLabel[]; message: string },
    selectedDecision: '', purpose: null as PurposeView | null,
    view: { kind: 'hidden' } as View, switchReason: '', reasonReady: false, recurrenceEnabled: false, sourceView: null as SourceView | null },

  observers: {
    'view.kind'(value: string) {
      this.triggerEvent('panelstate', { open: value !== 'ready' && value !== 'hidden' }, { bubbles: true });
    },
  },
  methods: {
    configure(transport: Transport, context: CaseHistoryContext): void {
      this.clear();
      const resumed = sessionRounds.get(context);
      const { accountId, personId, familyId, bearerToken } = context;
      const rounds = resumed?.transport === transport && resumed.accountId === accountId
        && resumed.personId === personId && resumed.familyId === familyId && resumed.bearerToken === bearerToken
        ? resumed.attempts : new Map<string, RoundAttempt>();
      sessionRounds.set(context, { transport, accountId, personId, familyId, bearerToken, attempts: rounds });
      bindings.set(this, { transport, switchAttempted: false, rounds, context: { ...context } });
      this.setData({ view: { kind: 'ready' }, recurrenceEnabled: !context.readOnly });
    },

    bindSessionExpiry(sessionExpired: () => void): void {
      const binding = bindings.get(this);
      if (binding) binding.sessionExpired = sessionExpired;
    },

    closeHistory(): void {
      const binding = bindings.get(this);
      const { view, sourceView } = this.data;
      if (!binding || view.kind === 'switch-submitting' || view.kind === 'round-submitting'
        || (sourceView?.kind === 'selected' && sourceView.action.status === 'submitting')) return;
      this.closeModelHistory();
      this.closeA2001Sources();
      binding.owner?.cancel();
      delete binding.reviewedRound;
      delete binding.reviewedSwitch;
      this.setData({ view: { kind: 'ready' }, switchReason: '', reasonReady: false });
    },

    async loadHistory(): Promise<void> {
      await this.readHistory();
    },

    async openRecord(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const id: unknown = event.currentTarget.dataset.id;
      const { view } = this.data;
      if (typeof id !== 'string' || view.kind !== 'history'
        || ![...view.closed, ...view.other].some(record => record.id === id)) return;
      await this.readHistory(id);
    },

    async readHistory(selectedId?: string): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || ['switch-submitting', 'round-submitting'].includes(this.data.view.kind)) return;
      this.closeModelHistory();
      this.closeA2001Sources();
      delete binding.reviewedRound;
      delete binding.reviewedSwitch;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, switchReason: '', reasonReady: false });
      const view = await readCaseHistory(binding.transport, binding.context, owner.signal, selectedId,
        (records, target) => !binding.switchAttempted && !!eligibleSwitch(binding.context, records, target),
        { includeCurrentPurposeCase: true });
      if (!owner.active) return;
      this.setData({ view });
      if (view.kind !== 'detail' || view.record.status !== 'CLOSED' || binding.context.readOnly) return;
      const result = await binding.transport.request('/api/v1/cases/{id}/closure', 'get', {
        bearerToken: binding.context.bearerToken, pathParams: { id: view.record.id }, signal: owner.signal,
      });
      const selected = this.data.view;
      if (!owner.active || selected.kind !== 'detail' || selected.record.id !== view.record.id
        || selected.record.version !== view.record.version) return;
      const withdrawal = projectWithdrawal(view.record, result);
      if (withdrawal.kind === 'session-unavailable') {
        binding.rounds.clear();
        this.clear();
        this.setData({ view: { kind: 'unavailable' } });
        binding.sessionExpired?.();
        return;
      }
      this.setData({ view: { ...selected, withdrawal } });
    },

    retryWithdrawal(): void {
      const view = this.data.view;
      if (view.kind === 'detail' && view.withdrawal?.kind === 'retry') void this.readHistory(view.record.id);
    },

    async openModelHistory(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      const caseId = view.kind === 'history' ? view.currentPurposeCaseId : view.kind === 'detail' ? view.record.id : undefined;
      if (!caseId || !binding || binding.context.readOnly || binding.sources || binding.model?.writing()) return;
      this.closeModelHistory();
      const owner = createRequestOwner();
      binding.discovery = owner;
      const loseAccess = () => {
        if (!owner.active) return;
        this.clear();
        binding.sessionExpired?.();
      };
      this.setData({ decisionList: { items: [], message: '正在查看本案的本人决定…' } });
      const decisions = await discoverDecisions(binding.transport, binding.context, caseId, owner, loseAccess);
      if (!owner.active) return;
      if (!decisions) {
        this.setData({ decisionList: { items: [], message: '暂时无法核对本案决定。' } });
        return;
      }
      binding.decisions = decisions;
      binding.model = createModelPurpose(binding.transport, binding.context, caseId,
        purpose => { if (owner.active) this.setData({ purpose }); }, createKey, loseAccess);
      this.setData({ decisionList: { items: decisions.items, message: decisions.items.length ? '' : '本案没有可查看的本人模型决定。' } });
    },

    selectModelDecision(event: WechatMiniprogram.BaseEvent) {
      const binding = bindings.get(this);
      const index = event.currentTarget.dataset.index;
      const row = binding?.decisions?.selected(index);
      if (!row || !binding?.model || this.data.selectedDecision) return;
      this.setData({ selectedDecision: this.data.decisionList?.items[index]?.text ?? '' });
      return binding.model.inspect(row);
    },

    openPurpose() { return bindings.get(this)?.model?.open(); },
    revokePurpose() { bindings.get(this)?.model?.select('REVOKED'); },
    confirmPurpose() { return bindings.get(this)?.model?.confirm(); },
    cancelPurpose() { bindings.get(this)?.model?.cancel(); },
    closePurpose() { return this.openModelHistory(); },

    closeModelHistory() {
      const binding = bindings.get(this);
      binding?.discovery?.cancel();
      binding?.model?.reset();
      if (binding) {
        delete binding.discovery;
        delete binding.model;
        delete binding.decisions;
      }
      if (this.data.decisionList) this.setData({ decisionList: null, selectedDecision: '', purpose: null });
    },

    async openA2001Sources(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.context.readOnly || view.kind !== 'detail' || binding.sources || binding.discovery) return;
      const sources = createHistoryA2001Sources(binding.transport, binding.context, view.record.id,
        sourceView => this.setData({ sourceView }), () => {
          this.clear();
          binding.sessionExpired?.();
        });
      binding.sources = sources;
      await sources.load();
    },

    closeA2001Sources(): void {
      const binding = bindings.get(this);
      binding?.sources?.clear();
      if (binding) delete binding.sources;
      this.setData({ sourceView: null });
    },

    selectA2001Source(event: WechatMiniprogram.BaseEvent): void {
      if (this.data.sourceView?.kind === 'choices') {
        bindings.get(this)?.sources?.select(event.currentTarget.dataset.index);
      }
    },

    async nextA2001Sources(): Promise<void> {
      if (this.data.sourceView?.kind === 'choices') await bindings.get(this)?.sources?.next();
    },

    async retryA2001Sources(): Promise<void> {
      if (this.data.sourceView?.kind === 'retry' || this.data.sourceView?.kind === 'blocked'
        || this.data.sourceView?.kind === 'selected') {
        await bindings.get(this)?.sources?.retry();
      }
    },

    async submitA2001SourceRequest(): Promise<void> {
      await bindings.get(this)?.sources?.submit();
    },

    async reviewPrimarySwitch(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.discovery || binding.switchAttempted || view.kind !== 'detail' || !view.canSwitch) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' } });
      const pair = await readSwitchPair(binding.transport, binding.context, owner.signal, view.record.id);
      if (!owner.active) return;
      if (pair) binding.reviewedSwitch = pair;
      this.setData({
        view: pair ? {
          kind: 'confirm-switch', previous: projectRecord(pair.previous), target: projectRecord(pair.target),
        } : { kind: 'switch-stopped', safety: false },
        switchReason: '',
        reasonReady: false,
      });
    },

    editSwitchReason(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (this.data.view.kind !== 'confirm-switch' || typeof event.detail.value !== 'string') return;
      const reason = event.detail.value;
      this.setData({ switchReason: reason, reasonReady: reason.trim().length > 0 && reason.trim().length <= 500 });
    },

    async confirmPrimarySwitch(): Promise<void> {
      const binding = bindings.get(this);
      const { view, reasonReady, switchReason } = this.data;
      const reviewed = binding?.reviewedSwitch;
      if (!binding || !reviewed || binding.switchAttempted || view.kind !== 'confirm-switch' || !reasonReady) return;
      delete binding.reviewedSwitch;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'switch-submitting' }, switchReason: '', reasonReady: false });

      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ view: { kind: 'switch-stopped', safety: false } });
        return;
      }
      binding.switchAttempted = true;
      const outcome = await submitPrimarySwitch(
        binding.transport, binding.context, owner.signal, switchReason.trim(), key, reviewed,
      );
      if (!owner.active) return;
      if (outcome.kind === 'switch-confirmed') binding.switchAttempted = false;
      this.setData({ view: outcome });
    },

    explainNewRound(): void {
      const { view } = this.data;
      if (view.kind === 'detail' && view.record.statusLabel === '已结束') {
        this.setData({ view: { kind: 'return-information', record: view.record } });
      }
    },

    async reviewNewRound(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.discovery || binding.context.readOnly || view.kind !== 'detail' || view.record.statusLabel !== '已结束') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' } });
      const existing = binding.rounds.get(view.record.id);
      if (existing) {
        await this.resolveRound(binding, owner, existing, false);
        return;
      }
      const source = await readRoundSource(binding.transport, binding.context, owner.signal, view.record.id);
      if (!owner.active) return;
      if (!source) {
        this.setData({ view: { kind: 'round-stopped', record: view.record } });
        return;
      }
      binding.reviewedRound = source;
      this.setData({ view: { kind: 'confirm-round', record: projectRecord(source) } });
    },

    async confirmNewRound(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.context.readOnly || (view.kind !== 'confirm-round' && view.kind !== 'round-unknown')) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'round-submitting' } });
      let attempt = binding.rounds.get(view.record.id);
      const source = binding.reviewedRound;
      delete binding.reviewedRound;
      if (!attempt && source?.id === view.record.id) {
        const key = await createKey();
        if (!owner.active) return;
        if (key) {
          attempt = { source, key };
          binding.rounds.set(source.id, attempt);
        }
      }
      if (!attempt) {
        this.setData({ view: { kind: 'round-stopped', record: view.record } });
        return;
      }
      await this.resolveRound(binding, owner, attempt, true);
    },

    async resolveRound(binding: Binding, owner: RequestOwner, attempt: RoundAttempt, canSubmit: boolean): Promise<void> {
      const record = projectRecord(attempt.source);
      const outcome = canSubmit ? await openNewRound(binding.transport, binding.context, owner.signal, attempt)
        : attempt.stopped ? 'stopped' : attempt.receipt ? 'receipt' : 'unknown';
      if (!owner.active) return;
      if (outcome !== 'receipt') {
        this.setData({ view: { kind: outcome === 'stopped' ? 'round-stopped' : 'round-unknown', record } });
        return;
      }
      const fresh = await readNewRound(binding.transport, binding.context, owner.signal, attempt);
      if (!owner.active) return;
      this.setData({ view: fresh ? { kind: 'round-ready', record, current: projectRecord(fresh),
        primary: fresh.primary, closed: fresh.status === 'CLOSED' } : { kind: 'round-unknown', record } });
    },

    openRoundCandidate(): void {
      const { view } = this.data;
      if (view.kind === 'round-ready' && !view.primary && !view.closed) void this.readHistory(view.current.id);
    },

    returnToSelected(): void {
      const { view } = this.data;
      if (view.kind === 'return-information' || view.kind === 'confirm-round' || view.kind === 'round-ready'
        || view.kind === 'round-stopped' || view.kind === 'round-unknown') void this.readHistory(view.record.id);
      if (view.kind === 'confirm-switch') void this.readHistory(view.target.id);
    },

    returnToCurrent(): void {
      if (this.data.view.kind === 'switch-confirmed' || this.data.view.kind === 'switch-unknown'
        || this.data.view.kind === 'detail' || this.data.view.kind === 'history'
        || (this.data.view.kind === 'round-ready' && this.data.view.primary && !this.data.view.closed)) {
        bindings.get(this)?.owner?.cancel();
        this.closeModelHistory();
        this.closeA2001Sources();
        this.triggerEvent('returncurrent');
      }
    },

    clear(): void {
      this.closeModelHistory();
      this.closeA2001Sources();
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, switchReason: '', reasonReady: false, recurrenceEnabled: false });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
