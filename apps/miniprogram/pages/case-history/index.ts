import { createHistoryA2001Sources } from './a2001-sources';
import type { SourceView } from './a2001-sources';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { eligibleSwitch, readSwitchPair, submitPrimarySwitch } from './primary-switch';
import type { CaseHistoryContext, SwitchOutcome } from './primary-switch';
import { projectRecord, readCaseHistory, readOwnHistoricalFeedback, readOwnHistoricalReview } from './reader';
import type { CaseHistory, CaseRecord, OwnHistoricalFeedback, OwnHistoricalReview, RecordSummary } from './reader';
import { lookupPrevious, openNewRound, readNewRound, readRoundSource } from './recurrence';
import type { PreviousRound, RoundAttempt } from './recurrence';
import { projectWithdrawal } from './withdrawal';
import type { WithdrawalView } from './withdrawal';

type HistoricalPrimary = { kind: 'direct'; text: string } | { kind: 'hidden' | 'retry' };

type View =
  | { kind: 'hidden' | 'ready' | 'loading' | 'switch-submitting' | 'round-submitting' }
  | { kind: 'return-information' | 'confirm-round' | 'round-unknown' | 'round-stopped'; record: RecordSummary }
  | { kind: 'round-ready'; record: RecordSummary; current: RecordSummary; primary: boolean; closed: boolean }
  | { kind: 'confirm-switch'; previous: RecordSummary; target: RecordSummary }
  | Exclude<CaseHistory, { kind: 'detail' }>
  | (Extract<CaseHistory, { kind: 'detail' }> & { withdrawal?: WithdrawalView; historicalPrimary?: HistoricalPrimary; executionFeedback?: OwnHistoricalFeedback | { kind: 'loading' } })
  | SwitchOutcome;
type Binding = {
  transport: Transport;
  context: CaseHistoryContext;
  owner?: RequestOwner;
  previousOwner?: RequestOwner;
  feedbackOwner?: RequestOwner;
  historicalReviewOwner?: RequestOwner;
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
    previousRound: null as PreviousRound | null, followedPreviousLink: false,
    historicalReview: null as OwnHistoricalReview | { kind: 'loading' } | null,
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
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      this.closeA2001Sources();
      binding.owner?.cancel();
      delete binding.reviewedRound;
      delete binding.reviewedSwitch;
      this.setData({ view: { kind: 'ready' }, switchReason: '', reasonReady: false });
    },

    closeOwnExecutionFeedback(): void {
      const binding = bindings.get(this);
      binding?.feedbackOwner?.cancel();
      if (binding) delete binding.feedbackOwner;
      const view = this.data.view;
      if (view.kind === 'detail' && view.executionFeedback) {
        const { executionFeedback: _discard, ...rest } = view;
        this.setData({ view: rest });
      }
    },

    async openOwnExecutionFeedback(): Promise<void> {
      const binding = bindings.get(this);
      const view = this.data.view;
      if (!binding || binding.context.readOnly || this.data.sourceView || view.kind !== 'detail'
        || view.record.status !== 'CLOSED' || view.record.phase !== 'CLOSED') return;
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      const owner = createRequestOwner();
      binding.feedbackOwner = owner;
      const hostOwner = binding.owner;
      this.setData({ view: { ...view, executionFeedback: { kind: 'loading' } } });
      const result = await readOwnHistoricalFeedback(binding.transport, binding.context, owner.signal, view.record);
      const latest = this.data.view;
      if (!owner.active || bindings.get(this) !== binding || binding.feedbackOwner !== owner
        || binding.owner !== hostOwner || this.data.sourceView || latest.kind !== 'detail'
        || latest.record.id !== view.record.id || latest.record.version !== view.record.version
        || latest.record.status !== 'CLOSED') return;
      if (result.kind === 'expired') {
        binding.rounds.clear();
        this.clear();
        this.setData({ view: { kind: 'unavailable' } });
        binding.sessionExpired?.();
        return;
      }
      this.setData({ view: { ...latest, executionFeedback: result } });
    },


    closeOwnHistoricalReview(): void {
      const binding = bindings.get(this);
      binding?.historicalReviewOwner?.cancel();
      if (binding) delete binding.historicalReviewOwner;
      this.setData({ historicalReview: null });
    },

    async openOwnHistoricalReview(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.context.readOnly || this.data.sourceView || view.kind !== 'detail'
        || view.record.status !== 'CLOSED' || view.record.phase !== 'CLOSED') return;
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      const owner = createRequestOwner();
      binding.historicalReviewOwner = owner;
      const hostOwner = binding.owner;
      this.setData({ historicalReview: { kind: 'loading' } });
      const result = await readOwnHistoricalReview(binding.transport, binding.context, owner.signal, view.record);
      const latest = this.data.view;
      if (!owner.active || bindings.get(this) !== binding || binding.historicalReviewOwner !== owner
        || binding.owner !== hostOwner || this.data.sourceView || latest.kind !== 'detail'
        || latest.record.id !== view.record.id || latest.record.version !== view.record.version
        || latest.record.status !== 'CLOSED' || latest.record.phase !== 'CLOSED') return;
      if (result.kind === 'expired') {
        binding.rounds.clear();
        this.clear();
        this.setData({ view: { kind: 'unavailable' } });
        binding.sessionExpired?.();
        return;
      }
      this.setData({ historicalReview: result });
    },

    clearPreviousRound(): void {
      const b = bindings.get(this);
      b?.previousOwner?.cancel();
      if (b) delete b.previousOwner;
      this.setData({ previousRound: null });
    },

    async lookupPreviousRound(): Promise<void> { await this.checkPreviousRound(false); },

    async openPreviousRound(): Promise<void> { await this.checkPreviousRound(true); },

    async checkPreviousRound(open: boolean): Promise<void> {
      const b = bindings.get(this);
      const view = this.data.view;
      const id = view.kind === 'history' ? view.currentRoundId : view.kind === 'detail' ? view.record.id : undefined;
      const previous = this.data.previousRound;
      if (!b || b.context.readOnly || !id || this.data.sourceView || this.data.followedPreviousLink || (open && previous?.kind !== 'found')) return;
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      const owner = createRequestOwner();
      b.previousOwner = owner;
      const hostOwner = b.owner;
      this.setData({ previousRound: { kind: 'loading' } });
      const answer = await lookupPrevious(b.transport, b.context, owner.signal, id, view.kind === 'history');
      const now = this.data.view;
      if (!owner.active || bindings.get(this) !== b || b.previousOwner !== owner || b.owner !== hostOwner
        || this.data.sourceView || now.kind !== view.kind
        || (now.kind === 'detail' ? now.record.id : now.kind === 'history' ? now.currentRoundId : undefined) !== id) return;
      if (answer.kind === 'expired') {
        b.rounds.clear(); this.clear();
        this.setData({ view: { kind: 'unavailable' } });
        b.sessionExpired?.();
      } else if (open && answer.kind === 'found' && previous?.kind === 'found') {
        if (answer.record.id !== previous.record.id) { this.setData({ previousRound: { kind: 'unavailable' } }); return; }
        await this.readHistory(answer.record.id, true);
      } else {
        this.setData({ previousRound: answer });
      }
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

    async readHistory(selectedId?: string, followedPreviousLink = false): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || ['switch-submitting', 'round-submitting'].includes(this.data.view.kind)) return;
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      this.closeA2001Sources();
      delete binding.reviewedRound;
      delete binding.reviewedSwitch;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, switchReason: '', reasonReady: false, followedPreviousLink });
      const view = await readCaseHistory(binding.transport, binding.context, owner.signal, selectedId,
        (records, target) => !binding.switchAttempted && !!eligibleSwitch(binding.context, records, target),
        { includeRoundLookup: true, ...(followedPreviousLink ? { onUnauthenticated: () => {
          if (!owner.active || bindings.get(this) !== binding || binding.owner !== owner) return;
          binding.rounds.clear(); this.clear();
          this.setData({ view: { kind: 'unavailable' } });
          binding.sessionExpired?.();
        } } : {}) });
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

      // The ordinary current-formulation view is deliberately not a fallback for an old case.
      const primary = await binding.transport.request('/api/v1/cases/{id}/problem-formulations/current', 'get', {
        query: { view: 'HISTORICAL_PRIMARY' }, bearerToken: binding.context.bearerToken,
        pathParams: { id: view.record.id }, signal: owner.signal,
      });
      const current = this.data.view;
      if (!owner.active || bindings.get(this) !== binding || binding.owner !== owner
        || current.kind !== 'detail' || current.record.status !== 'CLOSED'
        || current.record.id !== view.record.id || current.record.version !== view.record.version) return;
      if (primary.kind === 'http' && primary.status === 401) {
        binding.rounds.clear();
        this.clear();
        this.setData({ view: { kind: 'unavailable' } });
        binding.sessionExpired?.();
        return;
      }
      let historicalPrimary: HistoricalPrimary;
      if (primary.kind === 'data' && primary.status === 200) {
        historicalPrimary = primary.data.sourceDisclosure === 'DIRECT'
          ? { kind: 'direct', text: primary.data.primaryProblem } : { kind: 'hidden' };
      } else if (primary.kind === 'http' && (primary.status === 404 || primary.status === 409)) {
        historicalPrimary = { kind: 'hidden' };
      } else {
        historicalPrimary = { kind: 'retry' };
      }
      this.setData({ view: { ...current, historicalPrimary } });
    },

    retryWithdrawal(): void {
      const view = this.data.view;
      if (view.kind === 'detail' && view.withdrawal?.kind === 'retry') void this.readHistory(view.record.id);
    },
    async openA2001Sources(): Promise<void> {
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.context.readOnly || view.kind !== 'detail' || binding.sources) return;
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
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
      if (!binding || binding.switchAttempted || view.kind !== 'detail' || !view.canSwitch) return;
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' } });
      this.clearPreviousRound();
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
        this.closeOwnExecutionFeedback();
        this.closeOwnHistoricalReview();
        this.setData({ view: { kind: 'return-information', record: view.record } });
      }
    },

    async reviewNewRound(): Promise<void> {
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      const binding = bindings.get(this);
      const { view } = this.data;
      if (!binding || binding.context.readOnly || view.kind !== 'detail' || view.record.statusLabel !== '已结束') return;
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
        this.closeOwnExecutionFeedback();
        this.closeOwnHistoricalReview();
        this.clearPreviousRound();
        bindings.get(this)?.owner?.cancel();
        this.closeA2001Sources();
        if (this.data.view.kind === 'detail' && this.data.view.historicalPrimary) {
          const { historicalPrimary: _discard, ...withoutPrimary } = this.data.view;
          this.setData({ view: withoutPrimary });
        }
        this.triggerEvent('returncurrent');
      }
    },

    clear(): void {
      this.closeOwnExecutionFeedback();
      this.closeOwnHistoricalReview();
      this.clearPreviousRound();
      this.closeA2001Sources();
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, switchReason: '', reasonReady: false, recurrenceEnabled: false });
    },
  },

  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
