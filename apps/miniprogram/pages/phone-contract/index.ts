import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { draftTermFromInput, sameDraftTerm, saveDraftTerm } from './editor';
import { readPhoneContractFaq } from './faq';
import type { ContractFaq } from './faq';
import { readPreparationTool } from '../phone-contract-preparation/tools';
import { readAllianceActions } from '../action-feedback/reader';
import type { ContractReviewTarget } from '../family-review/reader';
import { createKey } from '../action-feedback/command-key';
import type { CaseLocator } from '../family-entry/journey';
import { isTermField } from './terms';
import type { TermField } from './terms';
import { canReadPhoneContracts, hasOwnSignature, readPhoneContractSnapshot, readPhoneContractVersions } from './reader';
import { readOwnFeedback, validFeedback, writeOwnFeedback } from './reader';
import type { FeedbackIntent, FeedbackItems } from './reader';
import type { DraftTerm, PhoneContractContext, PhoneContractVersions, RevisionTrigger, Version } from './reader';

type VersionSlot = 'active' | 'open';
type VisibleVersions = Extract<PhoneContractVersions, { kind: 'available' }>;
type VersionSelection = { slot: VersionSlot; id?: string; version: number; revision: number };
type CommandStatus = '' | 'confirm' | 'submitting' | 'changed' | 'verified' | 'rejected' | 'unconfirmed' | 'retry-key' | 'deferred-no-actions';
type Panel = { kind: 'hidden' | 'ready' | 'loading' } | PhoneContractVersions;
type Binding = { transport: Transport; context: PhoneContractContext; locator: CaseLocator; retry?: FeedbackIntent; owner?: RequestOwner };

const bindings = new WeakMap<object, Binding>();
const closedFaq: ContractFaq = { kind: 'closed' };

const emptyFeedback = {
  history: 'closed' as 'closed' | 'loading' | 'failed' | 'ready', feedbackItems: [] as FeedbackItems,
  feedbackNote: '', feedbackWritable: false, feedbackValid: false, feedbackStatus: '' as CommandStatus,
};
const emptyEdit = { editStatus: '' as CommandStatus, draftTermState: 'PENDING' as DraftTerm['state'],
  draftTermText: '', draftTermReason: '', draftTermField: '' as TermField | '', draftTermLabel: '', draftTermCanSave: false };
const emptyRevision = { revisionStatus: '' as CommandStatus, revisionTrigger: '' as RevisionTrigger | '', revisionReason: '' };

function commandStatus(verified: boolean, result: { kind: string; status?: number }): CommandStatus {
  if (result.kind === 'http') {
    if (result.status === 409) return 'changed';
    if ([401, 403, 404, 422].includes(result.status ?? 0)) return 'rejected';
  }
  return verified ? 'verified' : 'unconfirmed';
}

function canStillWrite(context: PhoneContractContext): boolean {
  return context.readOnly !== true;
}

function sameVersion(left: Version | null | undefined, right: Version): boolean {
  return left?.id === right.id && left.version === right.version && left.revision === right.revision;
}

Component({
  data: {
    view: { kind: 'hidden' } as Panel, expanded: '' as VersionSlot | '',
    reviewStatus: '' as CommandStatus, signStatus: '' as CommandStatus,
    ...emptyFeedback, ...emptyRevision,
    ...emptyEdit,
    faq: closedFaq as ContractFaq, canReadSupervision: false,
  },

  methods: {
    configure(transport: Transport, context: PhoneContractContext, locator: CaseLocator): void {
      this.clear();
      if (!canReadPhoneContracts(context, locator)) return;
      bindings.set(this, { transport, context, locator });
      this.setData({ view: { kind: 'ready' } });
    },

    async loadVersions(selection?: VersionSelection): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.hasSubmission()) return;
      delete binding.retry;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ view: { kind: 'loading' }, expanded: '', ...emptyFeedback, reviewStatus: '', signStatus: '', ...emptyRevision, ...emptyEdit, faq: closedFaq, canReadSupervision: false });
      const { view, activeContract } = await readPhoneContractSnapshot(binding.transport, binding.context, binding.locator, owner.signal);
      if (!owner.active) return;
      const version = view.kind === 'available' && selection ? view[selection.slot] : undefined;
      const expanded = selection && version && (!selection.id || version.id === selection.id) && version.version === selection.version && version.revision === selection.revision
        ? selection.slot
        : '';
      this.setData({ view, expanded });
      if (expanded === 'active' && activeContract) {
        const result = await readPreparationTool(binding.transport, binding.context, binding.locator, 'A4006', owner.signal);
        if (owner.active) this.setData({ canReadSupervision: (result.kind === 'ready' || result.kind === 'read-only')
          && !!result.reachable && result.targetPersonId === activeContract.childPartyPersonId });
      }
    },

    openVersions(): void {
      void this.loadVersions();
    },

    async openReviewContract(contract?: ContractReviewTarget): Promise<void> {
      await this.loadVersions(contract ? { slot: 'active', ...contract } : undefined);
    },

    openVersion(event: WechatMiniprogram.BaseEvent): void {
      const slot: unknown = event.currentTarget.dataset.slot;
      if ((slot !== 'active' && slot !== 'open') || this.data.view.kind !== 'available') return;
      const displayed = (this.data.view as VisibleVersions)[slot];
      if (displayed) void this.loadVersions({ slot, version: displayed.version, revision: displayed.revision });
    },

    openSupervision(): void {
      const { view, expanded, canReadSupervision } = this.data;
      if (!bindings.has(this) || this.hasSubmission() || !canReadSupervision || expanded !== 'active'
        || view.kind !== 'available' || !view.active) return;
      const { id, version, revision } = view.active;
      this.triggerEvent('opensupervision', { id, version, revision });
    },

    closeFeedback(): void {
      const binding = bindings.get(this);
      if (!binding || this.hasSubmission() || this.data.history === 'closed') return;
      binding.owner?.cancel();
      delete binding.retry;
      this.setData(emptyFeedback);
    },

    editFeedback(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (!this.data.feedbackWritable || this.hasSubmission() || bindings.get(this)?.retry) return;
      const feedbackNote = event.detail.value;
      this.setData({ feedbackNote, feedbackValid: validFeedback(feedbackNote), feedbackStatus: '' });
    },

    async openFeedback(): Promise<void> { await this.refreshFeedback(false); },
    async submitFeedback(): Promise<void> { await this.refreshFeedback(true); },

    async refreshFeedback(submit: boolean): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded, feedbackNote, feedbackWritable } = this.data;
      if (!binding || this.hasSubmission() || expanded !== 'active' || view.kind !== 'available'
        || !view.active?.feedbackTarget || (submit && (!feedbackWritable || !validFeedback(feedbackNote)))) return;
      const { transport, context, locator } = binding;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ ...emptyFeedback, ...emptyRevision, history: 'loading', faq: closedFaq,
        feedbackStatus: submit ? 'submitting' : '' });
      const result = submit ? await writeOwnFeedback(transport, context, locator, view.active, owner.signal,
        feedbackNote, binding.retry, createKey) : binding.retry ?? null;
      if (!owner.active) return;
      delete binding.retry;
      if (result === 'changed') {
        this.setData(emptyFeedback);
        const refresh = this.loadVersions({ slot: 'active', ...view.active });
        const refreshOwner = binding.owner;
        await refresh;
        if (refreshOwner.active) this.setData({ feedbackStatus: 'changed' });
        return;
      }
      const history = await readOwnFeedback(transport, context, locator, view.active, owner.signal);
      if (!owner.active) return;
      const feedbackStatus = !result ? '' : result === 'verified' ? 'verified'
        : result === 'no-key' ? 'retry-key' : 'unconfirmed';
      if (!history || history === 'offline') {
        if (history === 'offline' && result && typeof result === 'object') binding.retry = result;
        this.setData({ ...emptyFeedback, history: 'failed', feedbackStatus });
        return;
      }
      const keep = history.writable && !!result && result !== 'verified';
      if (keep && typeof result === 'object') binding.retry = result;
      this.setData({ history: 'ready', feedbackItems: history.items, feedbackWritable: history.writable,
        feedbackNote: keep ? binding.retry?.note ?? feedbackNote : '', feedbackValid: keep, feedbackStatus });
    },

    async openFaq(): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded } = this.data;
      if (!binding || this.hasSubmission() || expanded !== 'active' || view.kind !== 'available' || !view.active) return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      delete binding.retry;
      this.setData({ ...emptyFeedback, faq: { kind: 'loading' } });
      const faq = await readPhoneContractFaq(binding.transport, binding.context, binding.locator, view.active, owner.signal);
      if (owner.active) this.setData({ faq });
    },

    closeFaq(): void {
      if (this.data.faq.kind === 'loading') bindings.get(this)?.owner?.cancel();
      this.setData({ faq: closedFaq });
    },

    openReview(): void {
      const { view, expanded } = this.data;
      if (bindings.get(this)?.context.readOnly !== true
        && expanded === 'active' && view.kind === 'available' && view.active?.reviewUpdatedAt
        && !this.hasSubmission()) this.setData({ reviewStatus: 'confirm', ...emptyRevision });
    },

    cancelReview(): void {
      if (this.data.reviewStatus === 'confirm') this.setData({ reviewStatus: '' });
    },

    async submitReview(): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded, reviewStatus } = this.data;
      if (!binding || this.hasSubmission() || binding.context.readOnly === true
        || expanded !== 'active' || reviewStatus !== 'confirm' || view.kind !== 'available') return;
      const selected = view.active;
      if (!selected?.reviewUpdatedAt) return;
      const { transport, context, locator } = binding;
      const owner = createRequestOwner();
      binding.owner?.cancel();
      binding.owner = owner;
      this.setData({ reviewStatus: 'submitting', faq: closedFaq });

      const current = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      const active = current.kind === 'available' ? current.active : null;
      if (!active || active.id !== selected.id || active.version !== selected.version
        || active.revision !== selected.revision || active.reviewUpdatedAt !== selected.reviewUpdatedAt) {
        this.setData({ view: current, expanded: '', ...emptyFeedback, reviewStatus: 'changed' });
        return;
      }

      const key = await createKey();
      if (!owner.active) return;
      if (!canStillWrite(context)) {
        this.setData({ view: { kind: 'unavailable' }, expanded: '', ...emptyFeedback, reviewStatus: 'changed' });
        return;
      }
      if (!key) {
        this.setData({ reviewStatus: 'retry-key' });
        return;
      }
      const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/{version}/review', 'post', {
        bearerToken: context.bearerToken, signal: owner.signal,
        pathParams: { id: locator.caseId, version: active.version },
        header: { 'Idempotency-Key': key },
        body: {
          expectedCaseVersion: locator.version,
          expectedDraftRevision: active.revision,
          expectedUpdatedAt: active.reviewUpdatedAt,
          outcome: 'NO_MATERIAL_CHANGE',
        },
      });
      if (!owner.active) return;
      this.setData({ view: { kind: 'loading' }, expanded: '' });
      const refreshed = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      const readBack = refreshed.kind === 'available' ? refreshed.active : null;
      const sameRevision = readBack?.id === active.id && readBack.version === active.version
        && readBack.revision === active.revision;
      const verified = sameRevision && !readBack.needsReview && result.kind === 'data' && result.status === 200
        && result.data.caseId === locator.caseId && result.data.familyId === context.familyId
        && result.data.adultPartyPersonId === context.personId && result.data.id === active.id
        && result.data.version === active.version && result.data.draftRevision === active.revision
        && result.data.status === 'ACTIVE' && result.data.reviewState === 'CURRENT';
      this.setData({ view: refreshed, expanded: sameRevision ? 'active' : '',
        reviewStatus: commandStatus(verified, result) });
    },

    openSign(): void {
      const { view, expanded } = this.data;
      if (expanded === 'open' && view.kind === 'available' && view.open?.signature === 'available'
        && !this.hasSubmission()) this.setData({ signStatus: 'confirm', ...emptyEdit });
    },

    async deferSign(): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded } = this.data;
      if (!binding || this.hasSubmission() || expanded !== 'open' || view.kind !== 'available'
        || view.open?.signature !== 'available') return;
      const selected = view.open;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ signStatus: '', expanded: '' });
      const { transport, context, locator } = binding;
      const exact = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      if (exact.kind !== 'available' || !sameVersion(exact.open, selected) || exact.open?.signature !== 'available') {
        this.setData({ view: exact, signStatus: 'changed' });
        return;
      }
      this.setData({ view: exact });
      const node = await transport.request('/api/v1/cases/{id}/scene/nodes/{nodeCode}', 'get', {
        bearerToken: context.bearerToken, signal: owner.signal, pathParams: { id: locator.caseId, nodeCode: 'A4010' },
      });
      if (!owner.active) return;
      const destination = node.kind === 'data' && node.status === 200 && node.data.caseId === locator.caseId
        && node.data.caseVersion === locator.version && node.data.node.nodeCode === 'A4010' && node.data.content.nodeCode === 'A4010'
        ? node.data.content.navigation?.nodeCode : undefined;
      const approved = node.kind === 'data' && !!destination && /^A3[0-9]{3}$/.test(destination)
        && [...node.data.activeNodes, ...node.data.reachableNodes].some(step => step.nodeCode === destination);
      if (approved) {
        this.triggerEvent('returntoalliance');
        return;
      }
      const alliance = await readAllianceActions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      if (alliance.kind === 'available' && alliance.actions.length) this.triggerEvent('returntoalliance');
      else this.setData({ signStatus: 'deferred-no-actions' });
    },

    cancelSign(): void {
      if (this.data.signStatus === 'confirm') this.setData({ signStatus: '' });
    },

    async submitSign(): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded, signStatus } = this.data;
      if (!binding || this.hasSubmission() || expanded !== 'open' || signStatus !== 'confirm'
        || view.kind !== 'available' || view.open?.signature !== 'available') return;
      const selected = view.open;
      const { transport, context, locator } = binding;
      if (!canStillWrite(context)) return;
      const owner = createRequestOwner();
      binding.owner?.cancel();
      binding.owner = owner;
      this.setData({ signStatus: 'submitting', faq: closedFaq });

      const current = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      const open = current.kind === 'available' ? current.open : null;
      if (open?.signature !== 'available' || !sameVersion(open, selected)
        || JSON.stringify(open.terms) !== JSON.stringify(selected.terms)) {
        this.setData({ view: current, expanded: '', signStatus: 'changed' });
        return;
      }
      const key = await createKey();
      if (!owner.active) return;
      if (!canStillWrite(context)) {
        this.setData({ view: { kind: 'unavailable' }, expanded: '', signStatus: 'changed' });
        return;
      }
      if (!key) {
        this.setData({ signStatus: 'retry-key' });
        return;
      }
      const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/{version}/confirm', 'post', {
        bearerToken: context.bearerToken, signal: owner.signal,
        pathParams: { id: locator.caseId, version: open.version },
        header: { 'Idempotency-Key': key },
        body: { expectedCaseVersion: locator.version, expectedDraftRevision: open.revision },
      });
      if (!owner.active) return;
      this.setData({ view: { kind: 'loading' }, expanded: '' });
      const refreshed = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      const slot = refreshed.kind === 'available' && sameVersion(refreshed.active, selected) ? 'active'
        : refreshed.kind === 'available' && sameVersion(refreshed.open, selected) ? 'open' : '';
      const signed = refreshed.kind === 'available' && slot ? refreshed[slot]?.signature : null;
      const verified = (signed === 'waiting' || signed === 'active') && result.kind === 'data'
        && result.status === 200 && result.data.caseId === locator.caseId && result.data.familyId === context.familyId
        && result.data.id === selected.id && result.data.version === selected.version
        && result.data.draftRevision === selected.revision && hasOwnSignature(result.data, context)
        && (result.data.status === 'PENDING_CONFIRMATION' || result.data.status === 'ACTIVE');
      this.setData({ view: refreshed, expanded: slot, signStatus: commandStatus(verified, result) });
    },

    openRevise(): void {
      const { view, expanded } = this.data;
      if (expanded === 'active' && view.kind === 'available' && view.active?.canRevise && !this.hasSubmission()) {
        this.setData({ ...emptyRevision, revisionStatus: 'confirm', reviewStatus: '' });
      }
    },

    cancelRevision(): void {
      if (this.data.revisionStatus === 'confirm') this.setData(emptyRevision);
    },

    selectRevisionTrigger(event: WechatMiniprogram.BaseEvent): void {
      const trigger: unknown = event.currentTarget.dataset.trigger;
      if (this.data.revisionStatus === 'confirm' && (trigger === 'NEW_PROBLEM' || trigger === 'PERIOD_COMPLETE')) {
        this.setData({ revisionTrigger: trigger });
      }
    },

    writeRevisionReason(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      if (this.data.revisionStatus === 'confirm') this.setData({ revisionReason: event.detail.value.slice(0, 2000) });
    },

    async submitRevision(): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded, revisionStatus, revisionTrigger, revisionReason } = this.data;
      const updateReason = revisionReason.trim();
      if (!binding || this.hasSubmission() || expanded !== 'active' || revisionStatus !== 'confirm'
        || view.kind !== 'available' || !view.active?.canRevise || !revisionTrigger || !updateReason) return;
      const selected = view.active;
      const { transport, context, locator } = binding;
      if (!canStillWrite(context)) return;
      const owner = createRequestOwner();
      binding.owner?.cancel();
      binding.owner = owner;
      delete binding.retry;
      this.setData({ ...emptyFeedback, revisionStatus: 'submitting', faq: closedFaq });

      const current = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      const active = current.kind === 'available' ? current.active : null;
      if (!active?.canRevise || !sameVersion(active, selected)
        || JSON.stringify(active.terms) !== JSON.stringify(selected.terms)) {
        this.setData({ ...emptyRevision, view: current, expanded: '', revisionStatus: 'changed' });
        return;
      }
      const key = await createKey();
      if (!owner.active) return;
      if (!canStillWrite(context)) {
        this.setData({ ...emptyRevision, view: { kind: 'unavailable' }, expanded: '', revisionStatus: 'changed' });
        return;
      }
      if (!key) {
        this.setData({ revisionStatus: 'retry-key' });
        return;
      }
      const result = await transport.request('/api/v1/cases/{id}/digital-use/contract/{version}/revise', 'post', {
        bearerToken: context.bearerToken, signal: owner.signal,
        pathParams: { id: locator.caseId, version: selected.version },
        header: { 'Idempotency-Key': key },
        body: { expectedCaseVersion: locator.version, expectedActiveDraftRevision: selected.revision,
          updateTrigger: revisionTrigger, updateReason },
      });
      if (!owner.active) return;
      this.setData({ ...emptyRevision, view: { kind: 'loading' }, expanded: '', revisionStatus: 'submitting' });
      const refreshed = await readPhoneContractVersions(transport, context, locator, owner.signal);
      if (!owner.active) return;
      const next = refreshed.kind === 'available' ? refreshed.open : null;
      const verified = refreshed.kind === 'available' && sameVersion(refreshed.active, selected)
        && next?.supersedesId === selected.id && next.updateTrigger === revisionTrigger && next.updateReason === updateReason
        && result.kind === 'data' && result.status === 201 && result.data.caseId === locator.caseId
        && result.data.familyId === context.familyId && result.data.adultPartyPersonId === context.personId
        && result.data.id === next.id && result.data.version === next.version && result.data.draftRevision === next.revision
        && result.data.supersedesId === selected.id && result.data.status === 'DRAFT'
        && result.data.parentConfirmation === null && result.data.childConfirmation === null;
      this.setData({ view: refreshed, expanded: verified ? 'open' : '', revisionStatus: commandStatus(verified, result) });
    },

    openTermEdit(event?: WechatMiniprogram.BaseEvent): void {
      const field: unknown = event?.currentTarget.dataset.field ?? 'parentSupportMeasures';
      const { view, expanded } = this.data;
      if (expanded !== 'open' || view.kind !== 'available' || !isTermField(field) || this.hasSubmission()) return;
      const edited = view.open?.editableTerms.find(item => item.field === field);
      if (!edited) return;
      const { term } = edited;
      this.setData({ ...emptyEdit, draftTermField: field, draftTermLabel: edited.label, draftTermState: term.state,
        draftTermText: term.state === 'VALUE' ? term.value : '',
        draftTermReason: term.state === 'NOT_APPLICABLE' ? term.reason : '', editStatus: 'confirm', signStatus: '' });
    },

    chooseTermState(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      const state = event.detail.value;
      if (state !== 'VALUE' && state !== 'NOT_APPLICABLE' && state !== 'PENDING') return;
      this.updateTermDraft(state, this.data.draftTermText, this.data.draftTermReason);
    },

    writeTermInput(event: WechatMiniprogram.CustomEvent<{ value: string }>): void {
      const { draftTermState, draftTermText, draftTermReason } = this.data;
      if (draftTermState === 'VALUE') this.updateTermDraft(draftTermState, event.detail.value, draftTermReason);
      if (draftTermState === 'NOT_APPLICABLE') this.updateTermDraft(draftTermState, draftTermText, event.detail.value);
    },

    updateTermDraft(state: DraftTerm['state'], text: string, reason: string): void {
      const { view, editStatus, draftTermField } = this.data;
      if ((editStatus !== 'confirm' && editStatus !== 'retry-key') || view.kind !== 'available') return;
      const original = view.open?.editableTerms.find(item => item.field === draftTermField)?.term;
      const term = draftTermFromInput(state, state === 'NOT_APPLICABLE' ? reason : text);
      this.setData({ draftTermState: state, draftTermText: text, draftTermReason: reason,
        draftTermCanSave: !!original && !!term && !sameDraftTerm(original, term) });
    },

    cancelTermEdit(): void {
      if (this.data.editStatus === 'confirm' || this.data.editStatus === 'retry-key') this.setData(emptyEdit);
    },

    async saveTerm(): Promise<void> {
      const binding = bindings.get(this);
      const { view, expanded, editStatus, draftTermState, draftTermText, draftTermReason, draftTermField } = this.data;
      if (!binding || this.hasSubmission() || expanded !== 'open' || (editStatus !== 'confirm' && editStatus !== 'retry-key')
        || view.kind !== 'available' || !view.open || !draftTermField) return;
      const edited = view.open.editableTerms.find(term => term.field === draftTermField);
      const term = draftTermFromInput(draftTermState, draftTermState === 'NOT_APPLICABLE' ? draftTermReason : draftTermText);
      if (!edited || !term || sameDraftTerm(edited.term, term)) return;
      const { transport, context, locator } = binding;
      if (!canStillWrite(context)) return;
      const owner = createRequestOwner();
      binding.owner?.cancel();
      binding.owner = owner;
      this.setData({ editStatus: 'submitting', faq: closedFaq });

      const outcome = await saveDraftTerm(transport, context, locator, view.open, draftTermField, term, createKey, owner.signal);
      if (!owner.active) return;
      if (outcome.status === 'retry-key') {
        this.setData({ view: outcome.view, editStatus: 'retry-key' });
        return;
      }
      this.setData({ ...emptyEdit, draftTermLabel: edited.label, view: outcome.view,
        expanded: outcome.status === 'verified' ? 'open' : '', editStatus: outcome.status });
    },

    hasSubmission(): boolean {
      const { reviewStatus, signStatus, revisionStatus, editStatus } = this.data;
      return [this.data.feedbackStatus, reviewStatus, signStatus, revisionStatus, editStatus].includes('submitting');
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, expanded: '', ...emptyFeedback, reviewStatus: '', signStatus: '', ...emptyRevision, ...emptyEdit, faq: closedFaq, canReadSupervision: false });
    },
  },

  lifetimes: {
    detached(): void { this.clear(); },
  },
  pageLifetimes: {
    hide(): void { this.clear(); },
  },
});
