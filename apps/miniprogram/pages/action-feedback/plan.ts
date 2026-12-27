import { createKey } from './command-key';
import { currentFamilyEntryHost } from '../../family-entry-host';
import type { FamilyEntryHost, FamilyEntryHandoff } from '../../family-entry-host';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { PlanReviewReturn } from './plan-review-panel';
import type { WaitReviewResume } from './plan-review-panel';
import { readPlanReview } from './plan-review';
import type { Transport } from '../../transport/index';
import { createCurrentScope } from './current-scope';
import type { CaseLocator } from './current-scope';
import { prepareDraftRevision, readDraft, readExactPlan, readKnownPredecessor, readPlanning, writeDraft, submitPlanDecision } from './planning';
import { bindCaregiverPlanReceipt } from './draft-receipt';
import { readVoluntaryReview } from './voluntary-review';
import { readActiveReturnPlan, readCurrentCaregiverPlan, readCurrentOwnDraft, readCurrentOwnPendingConfirmation } from './current-plan-return';
import { readConfirmedReturnReviewTarget, sameConfirmedReturn } from '../plan-followups/reader';
import type { ConfirmedReturnReviewTarget } from '../plan-followups/reader';
import type { DraftIntent, DraftRead, DraftReceipt, DraftResult, PlanDecision, PlanDecisionResult, Planning, PlanningContext, Execution, PlanAdjustment } from './planning';

type SavedAttempt = {
  scope: string; intent?: DraftIntent; decision?: PlanDecision; busy?: boolean; conflict?: boolean; pendingConfirmAttempted?: true;
  selection?: NonNullable<DraftIntent['selection']> & { optionCode: string };
};
type PanelView = Planning | Omit<Extract<DraftRead, { status: string }>, 'predecessorId' | 'historicalReceipt'> | DraftResult | {
  kind: 'hidden' | 'ready' | 'loading' | 'draft-unavailable' | 'retry' | 'decision-retry' | 'decision-conflict' | 'decision-blocked'
    | 'current-plan-unknown' | 'current-plan-unavailable' | 'draft-session-expired' | 'current-draft-unavailable' | 'current-draft-unknown'
    | 'current-pending-unavailable' | 'current-pending-unknown';
};
type OrdinaryHandoff = { host: FamilyEntryHost; entry: Extract<FamilyEntryHandoff, { source: 'ordinary' }> };
type Binding = {
  transport: Transport; context: PlanningContext; locator: CaseLocator; attempt: SavedAttempt; owner?: RequestOwner;
  predecessorId?: string;
  adjustmentBasis?: PlanAdjustment;
  receiptSlot: ReturnType<typeof bindCaregiverPlanReceipt>;
  focusTask?: string;
  focusCheckin?: string;
  reviewTarget?: ConfirmedReturnReviewTarget;
  focusReview?: true;
  planningEntryOwner?: RequestOwner;
  ordinaryHandoff?: OrdinaryHandoff;
};
interface VoluntaryReviewComponent {
  configure(transport: Transport, context: PlanningContext, locator: CaseLocator, receipt: undefined, isCurrent: () => boolean): void;
  clear(): void;
}
interface CaseWaitReviewComponent {
  configureWaiting(transport: Transport, context: PlanningContext, locator: CaseLocator, isCurrent: () => boolean): void;
  clear(): void;
}

interface FollowupsComponent {
  configure(transport: Transport, context: PlanningContext, locator: CaseLocator, receiptSlot: Binding['receiptSlot'],
    historicalReceipt?: DraftReceipt, reviewTarget?: ConfirmedReturnReviewTarget): void;
  clear(): void;
  openTasks?(focusTask?: string, focusCheckin?: string): Promise<void>;
  loadReview?(): Promise<void>;
  loadWait?(): Promise<void>;
}

const bindings = new WeakMap<object, Binding>();
const attempts = new WeakMap<object, SavedAttempt>();
// The receipt object belongs to the existing in-memory, current-session slot.
// Mark its strictly restored origin, not another persisted source or identity.
const strictPendingReceipts = new WeakSet<DraftReceipt>();

function captureOrdinaryHandoff(context: PlanningContext): OrdinaryHandoff | undefined {
  const host = currentFamilyEntryHost();
  const entry = host?.readFamilyEntry();
  if (host && entry?.kind === 'session' && entry.source === 'ordinary' && entry.context === context) return { host, entry };
  return undefined;
}

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

type AdjustmentNotes = Execution & { reviewAt: string };
const initial = { mayOpenPlanning: false, planningSuccessor: false, picked: -1, reviewDate: '', reviewTime: '', formMessage: '', mayCreate: false, mayDecide: false, constraintNote: '', canReadPredecessor: false, historical: false, optionMessage: '' };

Component({
  data: { view: { kind: 'hidden' } as PanelView, mayReadCasePause: false, voluntaryNotice: '', ...initial, adjustment: null as AdjustmentNotes | null, editingAdjustment: false },
  methods: {
    configure(transport: Transport, context: PlanningContext, locator: CaseLocator, focusTask?: string, reviewTarget?: ConfirmedReturnReviewTarget): void {
      this.clear();
      const scope = JSON.stringify([context.accountId, context.personId, context.familyId, locator.caseId, locator.version]);
      const previous = attempts.get(this);
      const attempt = previous?.scope === scope ? previous : { scope };
      if (context.readOnly) {
        delete attempt.intent;
        delete attempt.selection;
        delete attempt.decision;
      }
      attempts.set(this, attempt);
      const receiptSlot = bindCaregiverPlanReceipt(context, locator);
      const ordinaryHandoff = context.readOnly ? undefined : captureOrdinaryHandoff(context);
      bindings.set(this, { transport, context, locator, attempt, receiptSlot, ...(ordinaryHandoff ? { ordinaryHandoff } : {}), ...(focusTask ? { focusTask } : {}), ...(reviewTarget ? { reviewTarget } : {}) });
      this.setData({ view: { kind: 'ready' }, mayReadCasePause: !receiptSlot.receipt }, () => {
        if (bindings.get(this)?.receiptSlot !== receiptSlot || !receiptSlot.current || receiptSlot.receipt) return;
        this.caseVoluntaryReview()?.configure(transport, context, locator, undefined, () => receiptSlot.current && !receiptSlot.receipt);
        this.caseWaitReview()?.configureWaiting(transport, context, locator, () => receiptSlot.current && !receiptSlot.receipt);
        if (!context.readOnly && !reviewTarget) void this.offerPlanningEntry();
      });
      if (receiptSlot.receipt || reviewTarget) void this.loadPlan();
    },
    expireDraftSession(binding: Binding, owner: RequestOwner): void {
      if (bindings.get(this) !== binding || (binding.owner !== owner && binding.planningEntryOwner !== owner) || !owner.active || !binding.receiptSlot.current) return;
      const captured = binding.ordinaryHandoff;
      const original = binding.receiptSlot.receipt;
      if (original) binding.receiptSlot.forget(original);
      attempts.delete(this);
      this.clear();
      this.setData({ view: { kind: 'draft-session-expired' } });
      if (!captured || currentFamilyEntryHost() !== captured.host
        || captured.host.readFamilyEntry() !== captured.entry || captured.entry.context !== binding.context) return;
      captured.host.withdrawFamilyEntry(captured.entry);
      // Only the original ordinary handoff may carry a previously authorised reentry.
      if (captured.entry.reentryApproval && currentFamilyEntryHost() === captured.host
        && captured.host.readFamilyEntry() === undefined) {
        captured.host.provideFamilyEntry({ kind: 'sign-in', apiOrigin: captured.entry.apiOrigin, approval: captured.entry.reentryApproval });
      }
    },
    async offerPlanningEntry(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.context.readOnly || binding.receiptSlot.receipt || !binding.receiptSlot.current
        || binding.reviewTarget || this.data.view.kind !== 'ready') return;
      binding.planningEntryOwner?.cancel();
      const owner = createRequestOwner();
      binding.planningEntryOwner = owner;
      const { transport, context, locator, receiptSlot } = binding;
      const current = await createCurrentScope(transport, () => this.expireDraftSession(binding, owner)).openAuthorisedCurrent(context, locator, owner.signal);
      if (bindings.get(this) !== binding || !owner.active || !receiptSlot.current || receiptSlot.receipt || this.data.view.kind !== 'ready') return;
      this.setData({ mayOpenPlanning: current.kind === 'current' && current.status === 'OPEN' && current.phase === 'PLANNING' });
    },
    returnToPlanEntry(): void {
      const binding = bindings.get(this);
      if (!binding || !binding.receiptSlot.current || binding.attempt.busy || binding.attempt.intent
        || binding.attempt.decision || binding.receiptSlot.receipt || binding.reviewTarget || binding.adjustmentBasis) return;
      if (this.data.view.kind === 'current-pending-unavailable' || this.data.view.kind === 'current-pending-unknown') {
        this.configure(binding.transport, binding.context, binding.locator);
        return;
      }
      binding.owner?.cancel();
      this.setData({ view: { kind: 'ready' }, ...initial, adjustment: null, editingAdjustment: false });
      void this.offerPlanningEntry();
    },
    async beginPlanning(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.context.readOnly || binding.attempt.busy || binding.attempt.intent || binding.attempt.decision
        || !binding.receiptSlot.current || binding.receiptSlot.receipt || binding.adjustmentBasis || binding.reviewTarget
        || this.data.view.kind !== 'ready' || !this.data.mayOpenPlanning) return;
      binding.planningEntryOwner?.cancel();
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, ...initial, adjustment: null, editingAdjustment: false });
      const { transport, context, locator, receiptSlot } = binding;
      const on401 = () => this.expireDraftSession(binding, owner);
      const current = await createCurrentScope(transport, on401).openAuthorisedCurrent(context, locator, owner.signal);
      if (!owner.active || bindings.get(this) !== binding || !receiptSlot.current) return;
      if (current.kind !== 'current' || current.status !== 'OPEN' || current.phase !== 'PLANNING') {
        this.setData({ view: { kind: 'draft-unavailable' } });
        return;
      }
      const view = await readPlanning(transport, context, locator, owner.signal, undefined, on401);
      if (owner.active && receiptSlot.current && bindings.get(this) === binding && !receiptSlot.receipt) {
        this.setData({ view, mayCreate: view.kind === 'goal' && view.catalog.kind === 'available' });
      }
    },
    async openPendingConfirmation(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.context.readOnly || !binding.receiptSlot.current || binding.receiptSlot.receipt
        || binding.attempt.busy || binding.attempt.intent || binding.attempt.decision || binding.adjustmentBasis || binding.reviewTarget
        || this.data.view.kind !== 'ready' || !this.data.mayOpenPlanning) return;
      binding.planningEntryOwner?.cancel();
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.planChild('#plan-followups')?.clear();
      this.planChild('#plan-execution')?.clear();
      this.planChild('#plan-review')?.clear();
      this.caseVoluntaryReview()?.clear();
      this.caseWaitReview()?.clear();
      this.setData({ view: { kind: 'loading' }, ...initial, mayReadCasePause: false, adjustment: null, editingAdjustment: false });
      await this.loadPendingConfirmation(binding, owner);
    },
    async loadPendingConfirmation(binding: Binding, owner: RequestOwner, expected?: DraftReceipt): Promise<void> {
      const { transport, context, locator, receiptSlot } = binding;
      const located = await readCurrentOwnPendingConfirmation(transport, context, locator, owner.signal,
        () => this.expireDraftSession(binding, owner), expected);
      if (!owner.active || bindings.get(this) !== binding || !receiptSlot.current || receiptSlot.receipt !== expected) return;
      if (located.kind !== 'available') {
        if (expected) {
          strictPendingReceipts.delete(expected);
          receiptSlot.forget(expected);
        }
        this.setData({ view: { kind: located.kind === 'unavailable' ? 'current-pending-unavailable' : 'current-pending-unknown' } });
        return;
      }
      const receipt = expected ?? located.receipt;
      strictPendingReceipts.add(receipt);
      if (!expected) receiptSlot.save(receipt);
      const { predecessorId: _predecessor, ...view } = located.draft;
      delete binding.predecessorId;
      this.caseVoluntaryReview()?.clear();
      this.caseWaitReview()?.clear();
      this.setData({ view, mayReadCasePause: false, canReadPredecessor: false, mayDecide: true });
    },
    async loadPlan(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.receiptSlot.current || binding.attempt.busy) return;
      binding.planningEntryOwner?.cancel();
      this.planChild('#plan-followups')?.clear();
      this.planChild('#plan-execution')?.clear();
      this.planChild('#plan-review')?.clear();
      if (binding.attempt.conflict) {
        this.setData({ view: { kind: 'PLAN_VERSION_CONFLICT' } });
        return;
      }
      if (binding.attempt.decision) {
        this.setData({ view: { kind: 'decision-retry' } });
        return;
      }
      if (binding.attempt.intent) {
        this.setData({ view: { kind: 'retry' } });
        return;
      }
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, ...initial, adjustment: null, editingAdjustment: false });
      const { transport, context, locator, receiptSlot } = binding;
      const on401 = () => this.expireDraftSession(binding, owner);
      let receipt = receiptSlot.receipt;
      if (receipt && strictPendingReceipts.has(receipt) && !binding.reviewTarget && !binding.adjustmentBasis) {
        await this.loadPendingConfirmation(binding, owner, receipt);
        return;
      }
      let discoveredActivePlan = false;
      let currentDraft: Extract<DraftRead, { status: string }> | undefined;
      if (binding.reviewTarget) {
        const review = await readConfirmedReturnReviewTarget(transport, context, locator, owner.signal);
        if (review.kind !== 'available' || !sameConfirmedReturn(binding.reviewTarget, review.target)) {
          if (owner.active && receiptSlot.current) this.setData({ view: { kind: 'draft-unavailable' } });
          return;
        }
        receipt = await readActiveReturnPlan(transport, context, locator, review.target.planVersionId, owner.signal);
        if (!owner.active || !receiptSlot.current) return;
        if (!receipt) {
          this.setData({ view: { kind: 'draft-unavailable' } });
          return;
        }
        discoveredActivePlan = true;
      } else if (!receipt && !binding.adjustmentBasis && !context.readOnly) {
        // First classify the ordinary current Case with real 401 tracking. PLANNING
        // reads its own current draft, not the previous ACTIVE/review seam.
        const initialCurrent = await createCurrentScope(transport, on401).readAuthorisedCurrent(context, owner.signal);
        if (!owner.active || !receiptSlot.current) return;
        if (initialCurrent.kind !== 'current') {
          this.setData({ view: { kind: initialCurrent.kind === 'unknown' ? 'current-plan-unknown' : 'draft-unavailable' } });
          return;
        }
        if (initialCurrent.caseId !== locator.caseId || initialCurrent.version !== locator.version) {
          this.setData({ view: { kind: 'current-plan-unknown' } });
          return;
        }
        if (initialCurrent.status === 'OPEN' && initialCurrent.phase === 'PLANNING') {
          const located = await readCurrentOwnDraft(transport, context, locator, owner.signal, on401);
          if (!owner.active || !receiptSlot.current || bindings.get(this) !== binding) return;
          if (located.kind !== 'available') {
            this.setData({ view: { kind: located.kind === 'unavailable' ? 'current-draft-unavailable' : 'current-draft-unknown' } });
            return;
          }
          receipt = located.receipt;
          currentDraft = located.draft;
          receiptSlot.save(receipt);
        } else {
          const review = await readVoluntaryReview(transport, context, locator, owner.signal);
          if (!owner.active || !receiptSlot.current) return;
          if (review.kind === 'available' && review.caseStatus === 'OPEN' && review.caseVersion === locator.version
            && review.projection.planStatus === 'ACTIVE' && (review.projection.target?.operation === 'PAUSE_PLAN'
              || review.projection.history.some(({ resume }) => resume))) {
            receipt = review.projection.plan;
            discoveredActivePlan = true;
          }
          if (!receipt) {
            const current = await createCurrentScope(transport, on401).readAuthorisedCurrent(context, owner.signal);
            if (!owner.active || !receiptSlot.current) return;
            if (current.kind !== 'current') {
              this.setData({ view: { kind: current.kind === 'unknown' ? 'current-plan-unknown' : 'draft-unavailable' } });
              return;
            }
            if (current.caseId !== locator.caseId || current.version !== locator.version) {
              this.setData({ view: { kind: 'current-plan-unknown' } });
              return;
            }
            if (current.status === 'OPEN' && current.phase === 'EXECUTION') {
              const plan = await readCurrentCaregiverPlan(transport, context, locator, owner.signal);
              if (!owner.active || !receiptSlot.current) return;
              if (plan.kind !== 'available') {
                this.setData({ view: { kind: plan.kind === 'failed' ? 'current-plan-unknown'
                  : plan.kind === 'unavailable' ? 'current-plan-unavailable' : 'draft-unavailable' } });
                return;
              }
              receipt = plan.receipt;
              discoveredActivePlan = true;
            }
          }
        }
      }
      if (receipt && !binding.adjustmentBasis) {
        let draft = currentDraft ?? await readDraft(transport, context, locator, receipt, owner.signal, context.readOnly ? undefined : on401);
        if (!owner.active || !receiptSlot.current || bindings.get(this) !== binding) return;
        if (!currentDraft && !context.readOnly && draft.kind === 'draft' && draft.canReportFeasibility) {
          const located = await readCurrentOwnDraft(transport, context, locator, owner.signal, on401, receipt);
          if (!owner.active || !receiptSlot.current || bindings.get(this) !== binding) return;
          if (located.kind !== 'available') {
            receiptSlot.forget(receipt);
            this.setData({ view: { kind: located.kind === 'unavailable' ? 'current-draft-unavailable' : 'current-draft-unknown' } });
            return;
          }
          draft = located.draft;
        }
        if (!('status' in draft) || (discoveredActivePlan && draft.status !== 'ACTIVE')) {
          if (draft.kind === 'unavailable') receiptSlot.forget(receipt);
          this.setData({ view: { kind: 'draft-unavailable' } });
          return;
        }
        if (discoveredActivePlan) receiptSlot.save(receipt);
        const { predecessorId, ...view } = draft;
        if (predecessorId) binding.predecessorId = predecessorId;
        else delete binding.predecessorId;
        this.caseVoluntaryReview()?.clear();
        this.caseWaitReview()?.clear();
        this.setData({ view, mayReadCasePause: false, canReadPredecessor: !!predecessorId, mayDecide: !context.readOnly }, () => {
          if (owner.active && receiptSlot.current && receiptSlot.receipt === receipt) {
            if (draft.status !== 'SUPERSEDED') this.planChild('#plan-followups')?.configure(transport, context, locator, receiptSlot);
            if ('status' in draft && (draft.status === 'ACTIVE' || draft.status === 'PAUSED')) {
              const execution = this.planChild('#plan-execution');
              execution?.configure(transport, context, locator, receiptSlot);
              if (binding.focusTask || binding.focusCheckin) {
                const focusTask = binding.focusTask;
                const focusCheckin = binding.focusCheckin;
                delete binding.focusTask;
                delete binding.focusCheckin;
                void execution?.openTasks?.(focusTask, focusCheckin);
              }
              const reviewPanel = this.planChild('#plan-review');
              if (binding.reviewTarget) {
                reviewPanel?.configure(transport, context, locator, receiptSlot, undefined, binding.reviewTarget);
              } else {
                reviewPanel?.configure(transport, context, locator, receiptSlot);
              }
              if (binding.focusReview) {
                delete binding.focusReview;
                void reviewPanel?.loadReview?.().then(() => reviewPanel.loadWait?.());
              } else if (binding.reviewTarget) {
                void reviewPanel?.loadReview?.();
              }
            }
          }
        });
        return;
      }
      const view = await readPlanning(transport, context, locator, owner.signal, binding.adjustmentBasis);
      if (owner.active && receiptSlot.current) this.setData({
        view, planningSuccessor: !!binding.adjustmentBasis, mayCreate: !context.readOnly && view.kind === 'goal' && view.catalog.kind === 'available',
      });
    },
    async reopenWaitReview(event: WechatMiniprogram.CustomEvent<WaitReviewResume>): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.context.readOnly || !binding.receiptSlot.current) return;
      const { caseVersion, planId, reviewId } = event.detail;
      if (!Number.isSafeInteger(caseVersion) || caseVersion <= binding.locator.version) return;
      const { transport, context, receiptSlot } = binding;
      const existing = receiptSlot.receipt;
      if (existing && existing.id !== planId) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      const locator = { caseId: binding.locator.caseId, version: caseVersion };
      const result = await transport.request('/api/v1/plans/{id}', 'get', {
        bearerToken: context.bearerToken, signal: owner.signal, pathParams: { id: planId },
      });
      if (!owner.active || !receiptSlot.current) return;
      if (result.kind !== 'data' || result.data.id !== planId || result.data.caseId !== locator.caseId
        || result.data.caseVersion !== caseVersion || result.data.ownerPersonId !== context.personId
        || result.data.confirmation?.actorPersonId !== context.personId || result.data.status !== 'ACTIVE') {
        this.setData({ voluntaryNotice: '暂时无法核实恢复后的计划。请重新查看。' });
        return;
      }
      const receipt = { id: planId, version: result.data.version, contentHash: result.data.contentHash };
      if (existing && (existing.version !== receipt.version || existing.contentHash !== receipt.contentHash)) return;
      const review = await readPlanReview(transport, context, locator, receipt, owner.signal, true);
      if (!owner.active || !receiptSlot.current) return;
      if (review.caseVersion !== caseVersion || review.phase !== 'REVIEW'
        || review.openReview?.id !== reviewId || review.openReview.version !== 1) {
        this.setData({ voluntaryNotice: '暂时无法核实恢复后的回顾。请重新查看。' });
        return;
      }
      binding.locator = locator;
      delete binding.reviewTarget;
      receiptSlot.save(receipt);
      binding.focusReview = true;
      this.setData({ voluntaryNotice: '已回到同一次回顾。' });
      await this.loadPlan();
    },
    async applyVoluntaryStatus(event: WechatMiniprogram.CustomEvent<{
      plan: DraftReceipt; status: 'ACTIVE' | 'PAUSED' | 'SUPERSEDED'; caseVersion: number; confirmedResume: boolean;
    }>): Promise<void> {
      const binding = bindings.get(this);
      const receipt = binding?.receiptSlot.receipt;
      const { plan, status, caseVersion, confirmedResume } = event.detail;
      if (!binding || binding.context.readOnly || !binding.receiptSlot.current
        || !Number.isSafeInteger(caseVersion) || caseVersion < binding.locator.version
        || (receipt && (receipt.id !== plan.id || receipt.version !== plan.version || receipt.contentHash !== plan.contentHash))) return;
      if (status === 'ACTIVE' && confirmedResume) {
        binding.locator = { ...binding.locator, version: caseVersion };
        if (!receipt) binding.receiptSlot.save(plan);
        delete binding.reviewTarget;
        this.setData({ voluntaryNotice: '已恢复同一版计划，并记录新的回顾时间。' });
        await this.loadPlan();
        return;
      }

      const view = this.data.view;
      if (!receipt || !('status' in view) || !('version' in view)) return;
      binding.locator = { ...binding.locator, version: caseVersion };
      this.planChild('#plan-execution')?.clear();
      this.planChild('#plan-followups')?.clear();
      this.setData({ view: { ...view, status }, mayDecide: false, voluntaryNotice: '' });
    },

    async returnFromReview(event: WechatMiniprogram.CustomEvent<PlanReviewReturn>): Promise<void> {
      const binding = bindings.get(this);
      const receipt = binding?.receiptSlot.receipt;
      const detail = event.detail;
      if (!binding || !receipt || !binding.receiptSlot.current || detail.planId !== receipt.id
        || detail.planVersion !== receipt.version || detail.contentHash !== receipt.contentHash
        || !Number.isSafeInteger(detail.caseVersion) || detail.caseVersion < binding.locator.version) return;
      binding.locator = { ...binding.locator, version: detail.caseVersion };
      delete binding.reviewTarget;
      if (detail.adjustReviewId && !binding.context.readOnly) {
        binding.adjustmentBasis = { predecessor: receipt, reviewId: detail.adjustReviewId };
      } else delete binding.adjustmentBasis;
      if (detail.taskId) binding.focusTask = detail.taskId;
      else delete binding.focusTask;
      if (detail.checkinId) binding.focusCheckin = detail.checkinId;
      else delete binding.focusCheckin;
      await this.loadPlan();
    },

    async returnToPausedPlan(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.adjustmentBasis || binding.attempt.busy || binding.attempt.intent) return;
      delete binding.adjustmentBasis;
      delete binding.attempt.selection;
      delete binding.attempt.conflict;
      await this.loadPlan();
    },
    async readPredecessor(): Promise<void> {
      const binding = bindings.get(this);
      const receipt = binding?.receiptSlot.receipt;
      if (!binding || !receipt || !binding.predecessorId || binding.attempt.busy || this.data.historical) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.planChild('#plan-followups')?.clear();
      this.planChild('#plan-execution')?.clear();
      this.planChild('#plan-review')?.clear();
      this.setData({ view: { kind: 'loading' }, ...initial, historical: true });
      const predecessor = await readKnownPredecessor(binding.transport, binding.context, binding.locator, receipt,
        binding.predecessorId, owner.signal);
      if (!owner.active || binding.receiptSlot.receipt !== receipt) return;
      if (predecessor.kind === 'known-plan' || predecessor.kind === 'draft') {
        const { predecessorId: _previous, historicalReceipt, ...view } = predecessor;
        this.setData({ view }, () => {
          if (historicalReceipt && owner.active && binding.receiptSlot.current && binding.receiptSlot.receipt === receipt) {
            this.planChild('#plan-review')?.configure(binding.transport, binding.context, binding.locator, binding.receiptSlot, historicalReceipt);
          }
        });
      } else this.setData({ view: { kind: 'draft-unavailable' } });
    },
    deferOption(): void {
      if (this.data.view.kind === 'goal') this.setData({ picked: -1, reviewDate: '', reviewTime: '', formMessage: '',
        optionMessage: '可以稍后回来查看照护建议。' });
    },
    skipOption(): void {
      if (this.data.view.kind === 'goal') this.setData({ picked: -1, reviewDate: '', reviewTime: '', formMessage: '',
        optionMessage: '你可以重新查看建议，或返回当前问题。' });
    },
    choose(event: WechatMiniprogram.BaseEvent): void {
      const picked: unknown = event.currentTarget.dataset.index;
      const view = this.data.view;
      if (!this.data.mayCreate || view.kind !== 'goal' || view.catalog.kind !== 'available'
        || typeof picked !== 'number' || !view.catalog.options[picked]) return;
      this.setData({ picked, formMessage: '', optionMessage: '' });
    },
    setDate(event: WechatMiniprogram.PickerChange): void {
      this.setData({ reviewDate: trimmed(event.detail.value) });
    },
    setTime(event: WechatMiniprogram.PickerChange): void {
      this.setData({ reviewTime: trimmed(event.detail.value) });
    },
    async submitDraft(event: WechatMiniprogram.CustomEvent<{ value: Record<string, unknown> }>): Promise<void> {
      const binding = bindings.get(this);
      const { picked, reviewDate, reviewTime, view } = this.data;
      if (!binding || !binding.receiptSlot.current || binding.context.readOnly || binding.attempt.busy
        || binding.attempt.intent
        || binding.receiptSlot.receipt !== binding.adjustmentBasis?.predecessor || view.kind !== 'goal' || view.catalog.kind !== 'available') return;
      const option = view.catalog.options[picked];
      const input = event.detail.value;
      const execution = {
        triggerOrCadence: trimmed(input.triggerOrCadence), burden: trimmed(input.burden), barrierPlan: trimmed(input.barrierPlan),
      };
      const review = new Date(reviewDate + 'T' + reviewTime + ':00');
      if (!option || Object.values(execution).some(value => !value) || !Number.isFinite(review.getTime()) || review.getTime() <= Date.now()) {
        this.setData({ formMessage: '请选择建议，填写执行安排，并选择未来的回顾日期和时间。' });
        return;
      }
      binding.attempt.busy = true;
      const key = await createKey();
      binding.attempt.busy = false;
      if (bindings.get(this) !== binding) return;
      if (!key) {
        this.setData({ formMessage: '当前设备无法安全发起创建，请稍后重试。' });
        return;
      }
      const previous = binding.attempt.selection;
      const selection = previous?.optionCode === option.interventionCode && previous.goal.id === view.goal.id
        && previous.goal.version === view.goal.version && previous.release.definitionId === option.definitionId
        && previous.release.definitionVersion === option.definitionVersion && previous.release.contentHash === option.contentHash
        ? previous : undefined;
      binding.attempt.intent = {
        caseVersion: binding.locator.version, goal: view.goal, option, execution, reviewAt: review.toISOString(),
        selectKey: key + '-select', proposeKey: key + '-propose', ...(selection ? { selection } : {}), ...(binding.adjustmentBasis ? { adjustment: binding.adjustmentBasis } : {}),
      };
      await this.runDraft();
    },
    async runDraft(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.receiptSlot.current || binding.attempt.busy || binding.context.readOnly) return;
      const { transport, context, locator, attempt, receiptSlot } = binding;
      const intent = attempt.intent;
      if (!intent) return;
      attempt.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, ...initial, adjustment: null, editingAdjustment: false });
      const result = await writeDraft(transport, context, locator, intent, owner.signal);
      attempt.busy = false;
      if (result.kind === 'created' && (!(intent.draftPredecessor ?? intent.adjustment?.predecessor)
        || receiptSlot.receipt === (intent.draftPredecessor ?? intent.adjustment?.predecessor))) {
        delete attempt.intent;
        delete attempt.selection;
        delete binding.adjustmentBasis;
        receiptSlot.save(result.receipt);
        if (owner.active) await this.loadPlan();
      } else if (owner.active && receiptSlot.current) {
        if (result.kind === 'PLAN_VERSION_CONFLICT') attempt.conflict = true;
        if (result.kind === 'PLAN_REVIEW_WINDOW_INVALID' && intent.selection) {
          attempt.selection = { ...intent.selection, optionCode: intent.option.interventionCode };
        }
        if (result.kind !== 'uncertain') delete attempt.intent;
        this.setData({ view: result, planningSuccessor: !!binding.adjustmentBasis });
      }
    },
    beginAdjustment(): void {
      const { view, adjustment } = this.data;
      const binding = bindings.get(this);
      if (!binding?.receiptSlot.current || !binding.receiptSlot.receipt || !this.data.mayDecide
        || this.data.historical || (view.kind !== 'draft' && view.kind !== 'known-plan')
        || !view.canReportFeasibility || view.feasibility !== 'NEEDS_ADJUSTMENT') return;
      const first = view.tasks[0];
      const cadence = first && view.tasks.every(task => task.triggerOrCadence === first.triggerOrCadence)
        ? first.triggerOrCadence : '';
      this.setData({ editingAdjustment: true, adjustment: adjustment ?? {
        triggerOrCadence: cadence, burden: '', barrierPlan: '', reviewAt: view.reviewAt,
      } });
    },
    updateAdjustment(event: WechatMiniprogram.Input): void {
      const { adjustment, editingAdjustment } = this.data;
      const field = event.currentTarget.dataset.field;
      if (!adjustment || !editingAdjustment
        || (field !== 'triggerOrCadence' && field !== 'burden' && field !== 'barrierPlan' && field !== 'reviewAt')) return;
      this.setData({ adjustment: { ...adjustment, [field]: event.detail.value } });
    },
    async saveDraftAdjustment(): Promise<void> {
      const binding = bindings.get(this);
      const { view, adjustment, editingAdjustment } = this.data;
      const receipt = binding?.receiptSlot.receipt;
      if (!binding || !receipt || !adjustment || !editingAdjustment || binding.context.readOnly
        || binding.attempt.busy || binding.attempt.intent || view.kind !== 'draft'
        || view.status !== 'DRAFT' || view.feasibility !== 'NEEDS_ADJUSTMENT' || this.data.historical) return;
      const execution = { triggerOrCadence: adjustment.triggerOrCadence.trim(), burden: adjustment.burden.trim(),
        barrierPlan: adjustment.barrierPlan.trim() };
      const stamp = adjustment.reviewAt.trim();
      const date = new Date(stamp.replace(' ', 'T'));
      const expected = stamp.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
      const actual = [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()];
      if (!Object.values(execution).every(Boolean) || !expected
        || expected.slice(1).some((part, index) => Number(part) !== actual[index]) || date.getTime() <= Date.now()) {
        this.setData({ formMessage: '请填完整安排，并用年-月-日 时:分填写未来的回顾时间。' });
        return;
      }
      binding.attempt.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      const key = await createKey();
      const intent = key && owner.active ? await prepareDraftRevision(binding.transport, binding.context, binding.locator,
        receipt, execution, date.toISOString(), key, owner.signal) : undefined;
      binding.attempt.busy = false;
      if (!owner.active || !binding.receiptSlot.current || binding.receiptSlot.receipt !== receipt) return;
      if (!intent) { this.setData({ formMessage: '暂时无法核对原草稿、当前目标或照护建议。请重新查看。' }); return; }
      binding.attempt.intent = intent;
      await this.runDraft();
    },
    returnFromAdjustment(): void {
      this.setData({ editingAdjustment: false });
    },
    discardAdjustment(): void {
      this.setData({ editingAdjustment: false, adjustment: null });
    },
    setConstraint(event: WechatMiniprogram.Input): void {
      this.setData({ constraintNote: trimmed(event.detail.value) });
    },
    reportFeasibility(event: WechatMiniprogram.BaseEvent): void {
      const answer: unknown = event.currentTarget.dataset.answer;
      if (answer !== 'CAN_EXECUTE' && answer !== 'NEEDS_ADJUSTMENT' && answer !== 'UNSURE') return;
      void this.startDecision(answer);
    },
    confirmPlan(): void { void this.startDecision('confirm'); },
    async startDecision(answer: 'CAN_EXECUTE' | 'NEEDS_ADJUSTMENT' | 'UNSURE' | 'confirm'): Promise<void> {
      const binding = bindings.get(this);
      const { view, constraintNote } = this.data;
      if (!binding || !binding.receiptSlot.receipt || binding.attempt.busy
        || binding.context.readOnly || (view.kind !== 'draft' && view.kind !== 'known-plan')
        || (view.recoveredPending
          ? !strictPendingReceipts.has(binding.receiptSlot.receipt) || answer !== 'confirm' || !view.canConfirm
          : !view.canReportFeasibility || (answer === 'confirm' && !view.canConfirm))) return;
      binding.attempt.busy = true;
      const key = await createKey();
      binding.attempt.busy = false;
      if (bindings.get(this) !== binding || !binding.receiptSlot.current) return;
      if (!key) {
        this.setData({ formMessage: '当前设备无法安全提交，请稍后重试。' });
        return;
      }
      const caseVersion = binding.locator.version;
      binding.attempt.decision = answer === 'confirm' ? { kind: 'confirm', key, caseVersion }
        : { kind: 'feasibility', answer, key, caseVersion, ...(constraintNote ? { constraintNote } : {}) };
      await this.runPlanDecision();
    },
    async runPlanDecision(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !binding.receiptSlot.current || binding.context.readOnly
        || binding.attempt.busy || !binding.attempt.decision || !binding.receiptSlot.receipt) return;
      const { transport, context, attempt, receiptSlot, locator } = binding;
      const decision = attempt.decision;
      const receipt = receiptSlot.receipt;
      if (!decision || !receipt) return;
      attempt.busy = true;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.planChild('#plan-followups')?.clear();
      this.planChild('#plan-execution')?.clear();
      this.planChild('#plan-review')?.clear();
      this.setData({ view: { kind: 'loading' }, ...initial, adjustment: null, editingAdjustment: false });
      if (strictPendingReceipts.has(receipt)) {
        await this.runRestoredPendingDecision(binding, owner, receipt, decision);
        return;
      }
      let result = await submitPlanDecision(transport, context, locator, receipt, decision, owner.signal);
      if (owner.active && receiptSlot.current && decision.kind === 'confirm' && result.kind !== 'recorded') {
        const current = await createCurrentScope(transport).readAuthorisedCurrent(context, owner.signal);
        if (current.kind === 'current' && current.caseId === locator.caseId && current.version > locator.version) {
          const currentLocator = { caseId: current.caseId, version: current.version };
          const latest = await readDraft(transport, context, currentLocator, receipt, owner.signal);
          if (latest.kind === 'known-plan' && latest.status === 'ACTIVE') {
            binding.locator = currentLocator;
            result = { kind: 'activated' };
          } else if (result.kind === 'activated') {
            result = { kind: 'uncertain' };
          }
        } else if (result.kind === 'activated') {
          result = { kind: 'uncertain' };
        }
      }
      attempt.busy = false;
      if (!owner.active || !receiptSlot.current) return;
      if (result.kind !== 'uncertain') delete attempt.decision;
      if (result.kind === 'recorded' || result.kind === 'activated') {
        await this.loadPlan();
        return;
      }
      this.setData({ view: { kind: result.kind === 'uncertain' ? 'decision-retry'
        : result.kind === 'conflict' ? 'decision-conflict' : 'decision-blocked' } });
    },
    async runRestoredPendingDecision(binding: Binding, owner: RequestOwner, receipt: DraftReceipt, decision: PlanDecision): Promise<void> {
      const { transport, context, attempt, receiptSlot, locator } = binding;
      const current = () => owner.active && bindings.get(this) === binding && receiptSlot.current && receiptSlot.receipt === receipt;
      const expire = () => this.expireDraftSession(binding, owner);
      let result: PlanDecisionResult = { kind: 'blocked' };
      if (decision.kind === 'confirm') {
        const found = await readCurrentOwnPendingConfirmation(transport, context, locator, owner.signal, expire, receipt);
        if (!current()) { attempt.busy = false; return; }
        if (found.kind === 'available' && found.draft.canConfirm) {
          // The user chose a confirmation; the strict read is not itself a write
          // grant. Preserve the original exact command/recheck and original key.
          attempt.pendingConfirmAttempted = true;
          result = await submitPlanDecision(transport, context, locator, receipt, decision, owner.signal, expire);
        } else if (attempt.pendingConfirmAttempted) {
          // A previous explicit confirmation may have succeeded after a lost
          // response. Do not retry a POST on a failed/not-current strict read.
          result = { kind: 'uncertain' };
        } else {
          attempt.busy = false;
          delete attempt.decision;
          strictPendingReceipts.delete(receipt);
          receiptSlot.forget(receipt);
          this.setData({ view: { kind: found.kind === 'unavailable' ? 'current-pending-unavailable' : 'current-pending-unknown' } });
          return;
        }
        if (current() && attempt.pendingConfirmAttempted) {
          // Only after the explicitly selected original command was attempted,
          // the existing exact authorized ACTIVE read may settle its outcome.
          // It is not a fallback to display or act on pending content.
          const now = await createCurrentScope(transport, expire).readAuthorisedCurrent(context, owner.signal);
          if (current() && now.kind === 'current' && now.caseId === locator.caseId && now.version > locator.version
            && now.status === 'OPEN' && now.phase === 'EXECUTION') {
            const latestLocator = { caseId: now.caseId, version: now.version };
            const latest = await readExactPlan(transport, context, latestLocator, receipt, owner.signal, false, expire);
            if (current() && latest.kind === 'exact' && latest.plan.status === 'ACTIVE' && latest.plan.reviewState === 'CURRENT'
              && latest.plan.confirmation?.actorPersonId === context.personId && latest.caseStatus === 'OPEN' && latest.phase === 'EXECUTION') {
              binding.locator = latestLocator;
              result = { kind: 'activated' };
            } else if (result.kind === 'activated') result = { kind: 'uncertain' };
          } else if (result.kind === 'activated') result = { kind: 'uncertain' };
        }
      }
      attempt.busy = false;
      if (!current()) return;
      if (result.kind !== 'uncertain') {
        delete attempt.decision;
        delete attempt.pendingConfirmAttempted;
      }
      if (result.kind === 'activated') {
        strictPendingReceipts.delete(receipt);
        await this.loadPlan();
        return;
      }
      this.setData({ view: { kind: result.kind === 'uncertain' ? 'decision-retry'
        : result.kind === 'conflict' ? 'decision-conflict' : 'decision-blocked' } });
    },
    planChild(id: '#plan-followups' | '#plan-execution' | '#plan-review'): FollowupsComponent | undefined {
      const child: unknown = this.selectComponent(id);
      if (child && typeof child === 'object' && 'configure' in child && 'clear' in child
        && typeof child.configure === 'function' && typeof child.clear === 'function') {
        return child as FollowupsComponent;
      }
      return undefined;
    },
    caseVoluntaryReview(): VoluntaryReviewComponent | undefined {
      const child = this.selectComponent?.('#case-voluntary-review') as VoluntaryReviewComponent | null;
      return child ?? undefined;
    },
    caseWaitReview(): CaseWaitReviewComponent | undefined {
      return (this.selectComponent?.('#case-wait-review') as CaseWaitReviewComponent | null) ?? undefined;
    },

    clear(): void {
      this.caseVoluntaryReview()?.clear();
      this.caseWaitReview()?.clear();
      this.planChild('#plan-followups')?.clear();
      this.planChild('#plan-execution')?.clear();
      this.planChild('#plan-review')?.clear();
      bindings.get(this)?.owner?.cancel();
      bindings.get(this)?.planningEntryOwner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, mayReadCasePause: false, voluntaryNotice: '', ...initial, adjustment: null, editingAdjustment: false });
    },
  },
  lifetimes: {
    detached(): void {
      this.clear();
      attempts.delete(this);
    },
  },
  pageLifetimes: { hide(): void { this.clear(); } },
});
