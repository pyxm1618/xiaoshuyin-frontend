import { currentFamilyEntryHost } from '../../family-entry-host';
import type { FamilyEntryHandoff } from '../../family-entry-host';
import { readConfiguredTransport } from '../../configured-api';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import type { Transport } from '../../transport/index';
import type { CaseLocator, StatementContext } from '../initial-statement/current-case';
import type { CheckWriteAdmission } from '../initial-statement/screen';
import { readCurrentProblem } from './reader';
import type { CurrentProblem } from './reader';

type Session = Extract<FamilyEntryHandoff, { kind: 'session' }>;
type VisibleProblem = Omit<Extract<CurrentProblem, { kind: 'current' }>, 'locator'>;
type View =
  | Exclude<CurrentProblem, { kind: 'current' }>
  | { kind: 'hidden' | 'loading' }
  | (VisibleProblem & { progress: boolean; statement: boolean });
type Mode = 'home' | 'progress' | 'statement';
type Runtime = {
  session?: Session;
  context?: StatementContext;
  transport?: Transport;
  owner?: RequestOwner;
  unsubscribe?: () => void;
  expiry?: ReturnType<typeof setTimeout>;
  locator?: CaseLocator;
  lastCaseId?: string;
  visible: boolean;
};
interface StatementComponent {
  configure(transport: Transport, context: StatementContext, locator: CaseLocator, check: CheckWriteAdmission): void;
  clear(): void;
  forgetReceipt(): void;
}
const runtimes = new WeakMap<object, Runtime>();

function sameSession(previous: Session, next?: FamilyEntryHandoff): boolean {
  if (next?.kind !== 'session') return false;
  const a = previous.context;
  const b = next.context;
  return previous.apiOrigin === next.apiOrigin && previous.source === next.source
    && a.accountId === b.accountId && a.personId === b.personId && a.familyId === b.familyId
    && a.bearerToken === b.bearerToken;
}

Component({
  data: { view: { kind: 'hidden' } as View },

  methods: {
    subscribe(): void {
      const host = currentFamilyEntryHost();
      let runtime = runtimes.get(this);
      if (runtime?.visible) return;
      if (!runtime) {
        runtime = { visible: false };
        runtimes.set(this, runtime);
        if (host) runtime.unsubscribe = host.watchFamilyEntry(entry => this.acceptHostEntry(entry));
      }
      runtime.visible = true;
      this.acceptHostEntry(host?.readFamilyEntry());
    },

    acceptHostEntry(entry?: FamilyEntryHandoff): void {
      const runtime = runtimes.get(this);
      if (!runtime) return;
      runtime.owner?.cancel();
      if (runtime.expiry !== undefined) clearTimeout(runtime.expiry);
      const usable = entry?.kind === 'session' && !!entry.context.familyId
        && Number.isFinite(entry.expiresAt) && entry.expiresAt > Date.now()
        && (entry.source === 'ordinary' || 'currentProblemRead' in entry.context && entry.context.currentProblemRead === true);
      const session: Session | undefined = usable ? entry : undefined;
      if (runtime.session && !sameSession(runtime.session, session)) {
        delete runtime.lastCaseId;
        this.statementPanel()?.forgetReceipt();
      } else this.statementPanel()?.clear();
      delete runtime.locator;
      delete runtime.context;
      delete runtime.transport;
      delete runtime.session;
      this.setData({ view: { kind: 'hidden' } });
      if (!session) return;
      const { familyId } = session.context;
      if (!familyId) return;
      runtime.session = session;
      if (!runtime.visible) return;
      runtime.context = { ...session.context, familyId };
      const owner = createRequestOwner();
      runtime.owner = owner;
      this.armExpiry(runtime, session);
      readConfiguredTransport((transport, apiOrigin) => {
        if (!owner.active || runtimes.get(this) !== runtime || runtime.session !== session) return;
        if (!transport || apiOrigin !== session.apiOrigin) {
          this.statementPanel()?.forgetReceipt();
          return;
        }
        runtime.transport = transport;
        void this.read('home');
      });
    },

    armExpiry(runtime: Runtime, session: Session): void {
      if (!runtime.visible || runtime.session !== session) return;
      const remaining = session.expiresAt - Date.now();
      if (remaining <= 0) {
        this.acceptHostEntry();
        return;
      }
      runtime.expiry = setTimeout(() => this.armExpiry(runtime, session), Math.min(remaining, 2_147_483_647));
    },

    async read(mode: Mode, expected?: CaseLocator): Promise<void> {
      const runtime = runtimes.get(this);
      if (!runtime?.transport || !runtime.context || !runtime.session || runtime.session.expiresAt <= Date.now()) return;
      const { transport, context, session } = runtime;
      runtime.owner?.cancel();
      const owner = createRequestOwner();
      runtime.owner = owner;
      this.statementPanel()?.clear();
      this.setData({ view: { kind: 'loading' } });
      const result = await readCurrentProblem(transport, context, owner.signal, expected?.caseId);
      if (!owner.active || runtime.session !== session || currentFamilyEntryHost()?.readFamilyEntry() !== session) return;
      delete runtime.locator;
      if (result.kind !== 'current') {
        if (result.kind !== 'unknown') {
          delete runtime.lastCaseId;
          this.statementPanel()?.forgetReceipt();
        }
        this.setData({ view: result });
        return;
      }
      const { locator, ...view } = result;
      if (runtime.lastCaseId && runtime.lastCaseId !== locator.caseId) this.statementPanel()?.forgetReceipt();
      runtime.lastCaseId = locator.caseId;
      runtime.locator = locator;
      const statement = mode === 'statement' && session.source === 'ordinary' && view.canOpenStatement
        && locator.version === expected?.version;
      this.setData({ view: { ...view, progress: mode !== 'home', statement } }, () => {
        if (statement && owner.active && runtime.session === session && currentFamilyEntryHost()?.readFamilyEntry() === session) {
          this.statementPanel()?.configure(transport, context, locator, async (scope, expected, signal) => {
            if (!owner.active || runtime.session !== session || scope !== context
              || expected.caseId !== locator.caseId || expected.version !== locator.version) return false;
            const latest = await readCurrentProblem(transport, scope, signal);
            return owner.active && runtime.session === session && latest.kind === 'current'
              && latest.locator.caseId === expected.caseId && latest.locator.version === expected.version && latest.canOpenStatement;
          });
        }
      });
    },

    refresh(): void { void this.read('home'); },

    openProgress(): void {
      const { view } = this.data;
      const locator = runtimes.get(this)?.locator;
      if (view.kind === 'current' && !view.progress && locator) void this.read('progress', locator);
    },

    openStatement(): void {
      const { view } = this.data;
      const locator = runtimes.get(this)?.locator;
      if (view.kind === 'current' && view.progress && !view.statement && view.canOpenStatement && locator) {
        void this.read('statement', locator);
      }
    },

    returnToProgress(): void {
      const { view } = this.data;
      const locator = runtimes.get(this)?.locator;
      if (view.kind === 'current' && view.statement && locator) void this.read('progress', locator);
    },

    statementPanel(): StatementComponent | undefined {
      const panel = this.selectComponent('#initial-statement');
      return panel && typeof panel.configure === 'function' && typeof panel.clear === 'function'
        && typeof panel.forgetReceipt === 'function' ? panel as unknown as StatementComponent : undefined;
    },

    hide(): void {
      const runtime = runtimes.get(this);
      if (!runtime) return;
      runtime.visible = false;
      runtime.owner?.cancel();
      if (runtime.expiry !== undefined) clearTimeout(runtime.expiry);
      this.statementPanel()?.clear();
      this.setData({ view: { kind: 'hidden' } });
    },

    unsubscribe(): void {
      this.hide();
      const runtime = runtimes.get(this);
      runtime?.unsubscribe?.();
      if (runtime?.session && !sameSession(runtime.session, currentFamilyEntryHost()?.readFamilyEntry())) {
        this.statementPanel()?.forgetReceipt();
      }
      runtimes.delete(this);
    },
  },

  lifetimes: {
    attached(): void { this.subscribe(); },
    detached(): void { this.unsubscribe(); },
  },
  pageLifetimes: {
    show(): void { this.subscribe(); },
    hide(): void { this.hide(); },
  },
});
