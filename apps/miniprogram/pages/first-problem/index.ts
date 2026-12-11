import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';

export type FirstProblemContext = AuthorisedReadContext;

type Stage = 'hidden' | 'loading' | 'ready' | 'submitting' | 'existing' | 'created' | 'denied' | 'unknown' | 'unconfirmed';
type Receipt = CaseLocator & { stage: 'created' | 'existing' };
type Binding = {
  transport: Transport;
  context: FirstProblemContext;
  journey: ReturnType<typeof createJourney>;
  owner?: RequestOwner;
  locator?: CaseLocator;
  commandKey?: string;
  receipt?: Receipt;
};

const bindings = new WeakMap<object, Binding>();

function openRequest(binding: Binding): RequestOwner {
  binding.owner?.cancel();
  const owner = createRequestOwner();
  binding.owner = owner;
  return owner;
}

Component({
  data: { stage: 'hidden' as Stage, feedback: '' },
  methods: {
    configure(transport: Transport, context: FirstProblemContext): void {
      const previous = bindings.get(this);
      if (previous?.transport === transport && previous.context === context) return;
      this.clear();
      if (context.readOnly) return;
      bindings.set(this, { transport, context, journey: createJourney(transport) });
      void this.refresh();
    },

    async refresh(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage === 'submitting') return;
      const owner = openRequest(binding);
      delete binding.locator;
      this.setData({ stage: 'loading', feedback: '' });
      await this.readBack(binding, owner, false);
    },

    async readBack(binding: Binding, owner: RequestOwner, commandAttempted: boolean): Promise<void> {
      const { journey, context, receipt } = binding;
      const current = await journey.readAuthorisedCurrent(context, owner.signal, true);
      if (!owner.active) return;
      if (current.kind === 'session-unavailable') {
        this.deny(binding);
        return;
      }
      if (current.kind === 'current') {
        const locator = { caseId: current.caseId, version: current.version };
        if (!receipt) {
          binding.locator = locator;
          delete binding.commandKey;
          this.setData({ stage: 'existing' });
          return;
        }
        if (current.caseId === receipt.caseId && current.version >= receipt.version) {
          const detail = await journey.openAuthorisedCurrent(context, locator, owner.signal);
          if (!owner.active) return;
          if (detail.kind === 'session-unavailable') {
            this.deny(binding);
            return;
          }
          if (detail.kind === 'current') {
            binding.locator = locator;
            this.setData({ stage: receipt.stage });
            return;
          }
        }
      }
      this.setData({ stage: commandAttempted || receipt ? 'unconfirmed' : current.kind === 'no-current' ? 'ready' : 'unknown' });
    },

    async startProblem(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || binding.receipt || this.data.stage !== 'ready') return;
      const { journey, context, transport } = binding;
      const owner = openRequest(binding);
      this.setData({ stage: 'submitting', feedback: '' });
      const before = await journey.readAuthorisedCurrent(context, owner.signal, true);
      if (!owner.active) return;
      if (before.kind === 'session-unavailable') {
        this.deny(binding);
        return;
      }
      if (before.kind === 'current') {
        binding.locator = { caseId: before.caseId, version: before.version };
        this.setData({ stage: 'existing' });
        return;
      }
      if (before.kind !== 'no-current') {
        this.setData({ stage: 'unknown' });
        return;
      }
      const key = binding.commandKey ?? await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ stage: 'ready', feedback: '暂时无法提交，请稍后重试。' });
        return;
      }

      binding.commandKey = key;
      const result = await transport.request('/api/v1/cases', 'post', {
        bearerToken: context.bearerToken, signal: owner.signal,
        header: { 'Idempotency-Key': key },
        body: { mode: 'START_PRIMARY' },
      });
      if (!owner.active) return;
      if (result.kind === 'http' && (result.status === 401 || result.status === 403)) {
        this.deny(binding);
        return;
      }
      if (result.kind === 'http' && result.status === 409 && result.error.code === 'CASE_START_RECHECK_REQUIRED') {
        delete binding.commandKey;
      }
      if (result.kind === 'data' && result.data.primary && result.data.status !== 'CLOSED') {
        binding.receipt = {
          stage: result.status === 201 ? 'created' : 'existing',
          caseId: result.data.id, version: result.data.version,
        };
      }
      await this.readBack(binding, owner, true);
    },

    async openCurrent(): Promise<void> {
      const binding = bindings.get(this);
      const locator = binding?.locator;
      const stage = this.data.stage;
      if (!binding || !locator || (stage !== 'created' && stage !== 'existing')) return;
      const owner = openRequest(binding);
      this.setData({ stage: 'loading' });
      const current = await binding.journey.openAuthorisedCurrent(binding.context, locator, owner.signal);
      if (!owner.active) return;
      if (current.kind === 'session-unavailable') {
        this.deny(binding);
        return;
      }
      if (current.kind !== 'current') {
        delete binding.locator;
        this.setData({ stage: 'unknown' });
        return;
      }
      this.setData({ stage });
      this.triggerEvent('opencurrent', locator);
    },

    deny(binding: Binding): void {
      binding.owner?.cancel();
      delete binding.locator;
      delete binding.receipt;
      delete binding.commandKey;
      bindings.delete(this);
      this.setData({ stage: 'denied', feedback: '' });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ stage: 'hidden', feedback: '' });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.clear(); } },
});
