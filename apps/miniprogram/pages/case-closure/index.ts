import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { projectRecord } from '../case-history/reader';
import type { CaseRecord, RecordSummary } from '../case-history/reader';
import type { CaseLocator } from '../family-entry/journey';
import { readClosedCase, readClosureTarget } from './reader';
import type { CaseClosureContext } from './reader';

type View =
  | { kind: 'hidden' | 'ready' | 'loading' | 'submitting' | 'stopped' | 'uncertain' }
  | { kind: 'confirm'; record: Pick<RecordSummary, 'createdDate' | 'phaseLabel' | 'statusLabel'> }
  | { kind: 'closed'; verifiedSubmission: boolean };

type Binding = {
  transport: Transport;
  context: CaseClosureContext;
  locator: CaseLocator;
  onUnauthenticated: (() => void) | undefined;
  owner?: RequestOwner;
  reviewed?: CaseRecord;
  closedCaseId?: string;
  receiptVerified?: true;
};

const bindings = new WeakMap<object, Binding>();

function ownRequest(binding: Binding): RequestOwner {
  binding.owner?.cancel();
  const owner = createRequestOwner();
  binding.owner = owner;
  return owner;
}

Component({
  data: { view: { kind: 'hidden' } as View, notice: '' },
  methods: {
    configure(transport: Transport, context: CaseClosureContext, locator: CaseLocator, onUnauthenticated?: () => void): void {
      this.clear();
      if (context.readOnly) return;
      bindings.set(this, { transport, context, locator, onUnauthenticated });
      this.setData({ view: { kind: 'ready' } });
    },

    async reviewClosure(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.view.kind !== 'ready') return;
      const owner = ownRequest(binding);
      this.setData({ view: { kind: 'loading' }, notice: '' });
      const target = await readClosureTarget(binding.transport, binding.context, binding.locator, owner.signal);
      if (!owner.active) return;
      if (!target) {
        this.setData({ view: { kind: 'stopped' } });
        return;
      }
      binding.reviewed = target;
      const { createdDate, phaseLabel, statusLabel } = projectRecord(target);
      this.setData({ view: { kind: 'confirm', record: { createdDate, phaseLabel, statusLabel } } });
    },

    cancelClosure(): void {
      const binding = bindings.get(this);
      if (!binding || this.data.view.kind !== 'confirm') return;
      delete binding.reviewed;
      this.setData({ view: { kind: 'ready' }, notice: '' });
    },

    async confirmClosure(): Promise<void> {
      const binding = bindings.get(this);
      const reviewed = binding?.reviewed;
      if (!binding || !reviewed || this.data.view.kind !== 'confirm') return;
      const { transport, context, locator } = binding;
      const confirmed = this.data.view;
      const owner = ownRequest(binding);
      this.setData({ view: { kind: 'submitting' }, notice: '' });
      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ view: confirmed, notice: '当前设备暂时无法提交，请重试。' });
        return;
      }
      const fresh = await readClosureTarget(transport, context, locator, owner.signal);
      if (!owner.active) return;
      if (!fresh || fresh.createdAt !== reviewed.createdAt || fresh.phase !== reviewed.phase) {
        delete binding.reviewed;
        this.setData({ view: { kind: 'stopped' } });
        return;
      }
      const result = await transport.request('/api/v1/cases/{id}/close', 'post', {
        bearerToken: context.bearerToken, signal: owner.signal, pathParams: { id: locator.caseId },
        header: { 'If-Match': '"case-v' + locator.version + '"', 'Idempotency-Key': key },
        body: { reason: 'USER_WITHDREW' },
      });
      if (!owner.active) return;
      if (result.kind === 'http' && result.status < 500) {
        delete binding.reviewed;
        this.setData({ view: { kind: 'stopped' } });
        if (result.status === 401) binding.onUnauthenticated?.();
        return;
      }
      if (result.kind === 'data' && result.status === 200 && result.data.caseId === fresh.id
        && result.data.caseVersion === fresh.version + 1 && result.data.closureReason === 'USER_WITHDREW') {
        binding.receiptVerified = true;
      }
      await this.verifyClosure(binding, owner, fresh);
    },

    async verifyClosure(binding: Binding, owner: RequestOwner, target: CaseRecord): Promise<void> {
      const closed = await readClosedCase(binding.transport, binding.context, target, owner.signal);
      if (!owner.active) return;
      if (closed) {
        const verifiedSubmission = binding.receiptVerified === true;
        binding.closedCaseId = closed.id;
        this.setData({ view: { kind: 'closed', verifiedSubmission } });
        this.triggerEvent('viewclosed', { caseId: closed.id, verifiedSubmission });
      } else {
        this.setData({ view: { kind: 'uncertain' } });
      }
    },

    async reloadClosure(): Promise<void> {
      const binding = bindings.get(this);
      const reviewed = binding?.reviewed;
      if (!binding || !reviewed || this.data.view.kind !== 'uncertain') return;
      const owner = ownRequest(binding);
      this.setData({ view: { kind: 'loading' } });
      await this.verifyClosure(binding, owner, reviewed);
    },

    openClosedRecord(): void {
      const caseId = bindings.get(this)?.closedCaseId;
      if (caseId && this.data.view.kind === 'closed') {
        this.triggerEvent('viewclosed', { caseId, verifiedSubmission: this.data.view.verifiedSubmission });
      }
    },

    returnToProgress(): void {
      if (this.data.view.kind === 'stopped' || this.data.view.kind === 'uncertain') this.triggerEvent('returnprogress');
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ view: { kind: 'hidden' }, notice: '' });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
