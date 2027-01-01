import type { components } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { observedChildName, observedNameLimit, recordObservedChildName, readOwnObservedNames, readOwnCreatedUnnamed, changeOwnObservedName } from './observe-name';
import type { NameCommand, OwnObservedName, OwnCreatedUnnamed, OwnNameCommand, CreatedNameCommand } from './observe-name';
import { grantConsent, readChildNotice, requestConsent, submitChildProfile, verifyBoundConsent, verifyManager } from './commands';
import type { ChildAge, ChildProfileContext, Command, ConsentDraft, ProfileReceipt } from './commands';

type Notice = components['schemas']['Notice'];
type Stage = 'hidden' | 'closed' | 'loading' | 'unavailable' | 'choose' | 'teen' | 'notice' | 'consented'
  | 'resume-consent' | 'submitting' | 'pending' | 'created' | 'forbidden' | 'own-names';
type NameStage = 'closed' | 'editing' | 'saving' | 'recorded' | 'unknown' | 'unavailable';
type OwnNameRow = ({ kind: 'named' } & OwnObservedName) | ({ kind: 'created' } & OwnCreatedUnnamed);
type OwnNames = { mode: 'named' | 'created'; rows: OwnNameRow[]; after: string | null;
  selected?: OwnNameRow; pending?: OwnNameCommand; readback?: CreatedNameCommand };
type OwnNamesStage = 'closed' | 'loading' | 'ready' | 'unavailable' | 'checking' | 'complete';
type OwnNameView = { displayName: string; recordedAt: string; canEdit: boolean; displayIndex: number };
type NewChildName = { personId: string; pending?: NameCommand };
type ProfileAttempt = { draft?: ConsentDraft; command?: Command; receipt?: ProfileReceipt; forbidden?: true };
type Binding = {
  transport: Transport;
  context: ChildProfileContext;
  scope: string;
  owner?: RequestOwner;
  notice?: Notice;
  exposedReceipt?: true;
  newChildName?: NewChildName;
  ownNames?: OwnNames;
  expire?: () => void;
};
const bindings = new WeakMap<object, Binding>();
let ownNamesGeneration = 0;
// Retains the exact command through a page hide/detach in this running app.
// No credentials or child information are written to device storage.
const attempts = new Map<string, ProfileAttempt>();
const initial = {
  stage: 'hidden' as Stage,
  ageBand: null as ChildAge | null,
  notice: null as Pick<Notice, 'title' | 'version' | 'body' | 'acceptanceText'> | null,
  observed: false,
  accepted: false,
  consentReadback: false,
  feedback: '',
  nameStage: 'closed' as NameStage,
  canEditChildName: false,
  observedName: '',
  draftName: '',
  observedNameLimit,
  ownNamesStage: 'closed' as OwnNamesStage,
  ownNames: [] as OwnNameView[],
  ownNameCanEdit: false,
  ownCreatedMode: false,
  ownVerifiedName: null as Pick<OwnNameView, 'displayName' | 'recordedAt'> | null,
  ownReadbackReady: false,
  ownNamesMore: false,
  ownNamesGeneration: 0,
  ownNameSelection: null as Pick<OwnNameView, 'displayName' | 'recordedAt'> | null,
  ownNameEditStage: 'closed' as NameStage,
  ownNameDraft: '',
  ownNameFeedback: '',
};

function ownNameDisplay(row: OwnNameRow): Pick<OwnNameView, 'displayName' | 'recordedAt'> {
  if (row.kind === 'named') return { displayName: row.displayName, recordedAt: row.recordedAt };
  // The user sees the captured creation time to seconds, not a hidden UUID or
  // microsecond discriminator. A visibly indistinguishable pair cannot be selected.
  return { displayName: '我创建的14至17周岁资料', recordedAt: row.createdAt.slice(0, 19).replace('T', ' ') };
}

function ownNameViews(state: OwnNames): OwnNameView[] {
  const counts = new Map<string, number>();
  // Compare the rendered name/time only. Invisible separators can leave the labels
  // indistinguishable, but the original displayed and submitted name must stay intact.
  const label = (row: OwnNameRow) => {
    const visible = ownNameDisplay(row);
    return JSON.stringify([visible.displayName.replace(/[\u200B\u2060\uFEFF]/g, '').normalize('NFC').replace(/\s+/g, ' ').trim(),
      visible.recordedAt]);
  };
  for (const row of state.rows) counts.set(label(row), (counts.get(label(row)) ?? 0) + 1);
  return state.rows.map((row, displayIndex) => ({ ...ownNameDisplay(row), displayIndex,
    canEdit: state.after === null && counts.get(label(row)) === 1 }));
}

function scopeFor({ accountId, personId, familyId }: ChildProfileContext): string {
  return JSON.stringify([accountId, personId, familyId]);
}

function ownRequest(binding: Binding) {
  binding.owner?.cancel();
  const owner = createRequestOwner();
  binding.owner = owner;
  return { owner, session: { transport: binding.transport, context: binding.context, signal: owner.signal } };
}

Component({
  data: initial,
  observers: {
    'stage'(value: Stage) {
      this.triggerEvent('panelstate', { open: value !== 'closed' && value !== 'hidden' });
    },
  },
  methods: {
    configure(transport: Transport, context: ChildProfileContext): void {
      const binding = bindings.get(this);
      const scope = scopeFor(context);
      if (!context.readOnly && binding?.transport === transport
        && binding.scope === scope && binding.context.bearerToken === context.bearerToken) return;
      this.clear();
      if (context.readOnly) return;
      bindings.set(this, { transport, context, scope });
      this.setData({ stage: 'closed' });
    },


    bindSessionExpiry(expire: () => void): void {
      const binding = bindings.get(this);
      if (binding) binding.expire = expire;
    },

    async openOwnObservedNames(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'closed') return;
      this.clearExposedReceipt();
      this.setData({ ...initial, stage: 'own-names', ownNamesStage: 'loading' });
      await this.reloadOwnObservedNames();
    },

    async openOwnCreatedUnnamed(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'closed') return;
      this.clearExposedReceipt();
      this.setData({ ...initial, stage: 'own-names', ownNamesStage: 'loading', ownCreatedMode: true });
      await this.reloadOwnObservedNames();
    },

    async reloadOwnObservedNames(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'own-names' || binding.ownNames?.pending || binding.ownNames?.readback
        || this.data.ownNamesStage === 'complete' || this.data.ownNameEditStage === 'saving') return;
      const state: OwnNames = { mode: this.data.ownCreatedMode ? 'created' : 'named', rows: [], after: null };
      binding.ownNames = state;
      this.setData({ ownNameFeedback: '' });
      await this.readOwnNamesPage(binding, state);
    },

    async loadMoreOwnObservedNames(): Promise<void> {
      const binding = bindings.get(this);
      const state = binding?.ownNames;
      if (!binding || !state || this.data.stage !== 'own-names' || this.data.ownNamesStage !== 'ready'
        || this.data.ownNameEditStage !== 'closed' || state.pending || state.after === null) return;
      await this.readOwnNamesPage(binding, state, state.after);
    },

    async readOwnNamesPage(binding: Binding, state: OwnNames, after?: string): Promise<void> {
      const { owner, session } = ownRequest(binding);
      this.setData({ ownNames: [], ownNameCanEdit: false, ownNamesMore: false,
        ownNameDraft: '', ownNameSelection: null, ownNameEditStage: 'closed', ownNamesStage: 'loading' });
      const [result, newRows] = state.mode === 'created'
        ? await readOwnCreatedUnnamed(session, after).then(result => [result,
          result.kind === 'ready' ? result.page.items.map(row => ({ ...row, kind: 'created' as const })) : []] as const)
        : await readOwnObservedNames(session, after).then(result => [result,
          result.kind === 'ready' ? result.page.items.map(row => ({ ...row, kind: 'named' as const })) : []] as const);
      if (!this.ownNameActive(binding, state, owner)) return;
      if (result.kind === 'expired') { this.expireOwnNames(binding); return; }
      if (result.kind !== 'ready') { this.unavailableOwnNames(binding, state); return; }
      const rowId = (row: OwnNameRow) => row.kind === 'created' ? row.creationRef : row.valueId;
      const previousValues = new Set(state.rows.map(rowId));
      const previousPeople = new Set(state.rows.map(row => row.personId));
      if (newRows.some(row => previousValues.has(rowId(row)) || previousPeople.has(row.personId))) {
        this.unavailableOwnNames(binding, state); return;
      }
      state.rows.push(...newRows);
      state.after = result.page.nextAfter;
      delete state.selected;
      const visible = ownNameViews(state);
      this.setData({ ownNames: visible, ownNamesStage: 'ready', ownNamesMore: state.after !== null,
        ownNameCanEdit: visible.some(row => row.canEdit), ownNamesGeneration: ++ownNamesGeneration });
    },

    ownNameActive(binding: Binding, state: OwnNames, owner: RequestOwner): boolean {
      return bindings.get(this) === binding && binding.ownNames === state && binding.owner === owner
        && owner.active && this.data.stage === 'own-names';
    },

    expireOwnNames(binding: Binding): void {
      if (bindings.get(this) !== binding) return;
      const expire = binding.expire;
      this.clear();
      expire?.();
    },

    unavailableOwnNames(binding: Binding, state: OwnNames): void {
      if (bindings.get(this) !== binding || binding.ownNames !== state) return;
      state.rows = [];
      state.after = null;
      delete state.selected;
      delete state.pending;
      delete state.readback;
      this.setData({ ...initial, stage: 'own-names', ownNamesStage: 'unavailable', ownCreatedMode: state.mode === 'created' });
    },

    chooseOwnObservedName(event: WechatMiniprogram.BaseEvent): void {
      const state = bindings.get(this)?.ownNames;
      const { index, generation } = event.currentTarget.dataset;
      if (!state || this.data.stage !== 'own-names' || this.data.ownNamesStage !== 'ready'
        || this.data.ownNameEditStage !== 'closed' || state.pending || state.after !== null
        || generation !== this.data.ownNamesGeneration || typeof index !== 'number' || !Number.isInteger(index)
        || !ownNameViews(state)[index]?.canEdit) return;
      const row = state.rows[index];
      if (!row) return;
      state.selected = row;
      this.setData({ ownNameEditStage: 'editing', ownNameDraft: row.kind === 'named' ? row.displayName : '', ownNameFeedback: '',
        ownNameSelection: ownNameDisplay(row) });
    },

    editOwnObservedName(event: WechatMiniprogram.Input): void {
      if (this.data.stage === 'own-names' && this.data.ownNameEditStage === 'editing')
        this.setData({ ownNameDraft: event.detail.value });
    },

    cancelOwnObservedName(): void {
      const state = bindings.get(this)?.ownNames;
      if (!state || this.data.ownNameEditStage !== 'editing') return;
      delete state.selected;
      this.setData({ ownNameEditStage: 'closed', ownNameDraft: '', ownNameSelection: null });
    },

    async saveOwnObservedName(): Promise<void> {
      const binding = bindings.get(this);
      const state = binding?.ownNames;
      const selected = state?.selected;
      const name = observedChildName(this.data.ownNameDraft);
      if (!binding || !state || !selected || !name || state.pending
        || this.data.stage !== 'own-names' || this.data.ownNamesStage !== 'ready'
        || this.data.ownNameEditStage !== 'editing') return;
      const { owner } = ownRequest(binding);
      this.setData({ ownNameEditStage: 'saving' });
      const key = await createKey();
      if (!this.ownNameActive(binding, state, owner)) return;
      if (!key) { this.setData({ ownNameEditStage: 'editing' }); return; }
      state.pending = selected.kind === 'created'
        ? { kind: 'created', personId: selected.personId, creationRef: selected.creationRef, createdAt: selected.createdAt, name, key }
        : { kind: 'named', personId: selected.personId, valueId: selected.valueId, name, key };
      await this.submitOwnObservedName(binding, state);
    },

    async retryOwnObservedName(): Promise<void> {
      const binding = bindings.get(this);
      const state = binding?.ownNames;
      if (!binding || !state?.pending || this.data.stage !== 'own-names'
        || this.data.ownNameEditStage !== 'unknown') return;
      await this.submitOwnObservedName(binding, state);
    },

    async submitOwnObservedName(binding: Binding, state: OwnNames): Promise<void> {
      const command = state.pending;
      if (!command) return;
      const { owner, session } = ownRequest(binding);
      // Unknown must preserve precisely this command, not retain an old display.
      state.rows = [];
      delete state.selected;
      this.setData({ ownNames: [], ownNameCanEdit: false, ownNamesMore: false,
        ownNameEditStage: 'saving', ownNameDraft: '', ownNameSelection: null, ownNamesStage: 'checking' });
      const result = await changeOwnObservedName(session, command);
      if (!this.ownNameActive(binding, state, owner)) return;
      if (result.kind === 'expired') { this.expireOwnNames(binding); return; }
      if (result.kind === 'unknown') { this.setData({ ownNameEditStage: 'unknown' }); return; }
      delete state.pending;
      if (result.kind === 'unavailable') { this.unavailableOwnNames(binding, state); return; }
      // A first fill's 204 does not include a value. Verify that same
      // person by the separate named GET, never by an arbitrary same-name row.
      if (command.kind === 'created') {
        if (result.kind === 'accepted') {
          state.readback = command;
          await this.verifyCreatedName(binding, state, command);
        } else {
          const refreshed: OwnNames = { mode: 'created', rows: [], after: null };
          binding.ownNames = refreshed;
          this.setData({ ownNameEditStage: 'closed', ownNamesStage: 'loading', ownNameFeedback: '原记录可能已变化，请重新辨认。' });
          await this.readOwnNamesPage(binding, refreshed);
        }
        return;
      }
      // Both accepted and a stale condition invalidate the old local selection.
      // Never automatically submit a new key or optimistically replace its value.
      const refreshed: OwnNames = { mode: 'named', rows: [], after: null };
      binding.ownNames = refreshed;
      const accepted = result.kind === 'accepted';
      this.setData({ ownNameEditStage: 'closed', ownNamesStage: 'loading',
        ownNameFeedback: accepted ? '保存已受理，正在重新核实称呼。' : '原称呼可能已变化，正在重新核实。' });
      await this.readOwnNamesPage(binding, refreshed);
      if (bindings.get(this) !== binding || binding.ownNames !== refreshed || this.data.stage !== 'own-names') return;
      if (this.data.ownNamesStage === 'unavailable' && accepted) {
        this.setData({ ownNameFeedback: '保存已受理，但当前称呼暂时无法核实。' });
      } else if (binding.ownNames === refreshed && this.data.ownNamesStage === 'ready') {
        this.setData({ ownNameFeedback: accepted ? '保存已受理，以下为当前已核实的称呼。' : '原条件已变化，请重新选择并确认。' });
      }
    },

    async recheckCreatedName(): Promise<void> {
      const binding = bindings.get(this);
      const state = binding?.ownNames;
      if (!binding || !state?.readback || !this.data.ownReadbackReady
        || this.data.stage !== 'own-names' || this.data.ownNamesStage !== 'complete') return;
      await this.verifyCreatedName(binding, state, state.readback);
    },

    async verifyCreatedName(binding: Binding, state: OwnNames, command: CreatedNameCommand): Promise<void> {
      const { owner, session } = ownRequest(binding);
      this.setData({ ownNamesStage: 'checking', ownNameEditStage: 'closed', ownNames: [], ownNameCanEdit: false,
        ownNamesMore: false, ownVerifiedName: null, ownReadbackReady: false,
        ownNameFeedback: '已提交，正在核对这个称呼。' });
      let after: string | undefined;
      let verified: OwnObservedName | undefined;
      const values = new Set<string>();
      // Walk the real named-list cursor; stop at the actual target or when it
      // is provably absent. A bounded read remains unknown rather than retrying a write.
      for (let pageNumber = 0; pageNumber < 100; pageNumber++) {
        const result = await readOwnObservedNames(session, after);
        if (!this.ownNameActive(binding, state, owner)) return;
        if (result.kind === 'expired') { this.expireOwnNames(binding); return; }
        if (result.kind !== 'ready' || result.page.items.some(row => values.has(row.valueId))) break;
        for (const row of result.page.items) values.add(row.valueId);
        const found = result.page.items.find(row => row.personId === command.personId);
        if (found) {
          if (found.source === 'GUARDIAN_OBSERVATION' && found.displayName === command.name
            && Date.parse(found.recordedAt) >= Date.parse(command.createdAt)) verified = found;
          break;
        }
        const next = result.page.nextAfter;
        if (next === null || next >= command.personId) break;
        after = next;
      }
      if (!this.ownNameActive(binding, state, owner)) return;
      if (verified) delete state.readback;
      this.setData({ ownNamesStage: 'complete', ownNameEditStage: 'closed', ownReadbackReady: !verified,
        ownVerifiedName: verified ? { displayName: verified.displayName, recordedAt: verified.recordedAt } : null,
        ownNameFeedback: verified ? '已核对这个称呼。' : '已提交，暂未核对到结果' });
    },

    async openProfile(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage === 'loading' || this.data.stage === 'submitting'
        || this.data.stage === 'own-names' || this.data.nameStage === 'saving') return;
      this.clearExposedReceipt();
      const { owner, session } = ownRequest(binding);
      this.setData({ ...initial, stage: 'loading' });
      const permitted = await verifyManager(session);
      if (!owner.active) return;
      if (!permitted) {
        this.setData({ stage: 'unavailable' });
        return;
      }
      const attempt = attempts.get(binding.scope);
      if (attempt?.forbidden) {
        this.setData({ stage: 'forbidden' });
        return;
      }
      if (attempt?.receipt) {
        this.setData({ stage: 'created', ...attempt.receipt });
      } else if (attempt?.command) {
        this.setData({ stage: 'pending', ageBand: attempt.command.ageBand });
      } else if (attempt?.draft) {
        this.setData({ stage: 'resume-consent' });
      } else {
        this.setData({ stage: 'choose' });
      }
    },

    async resumeConsent(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'resume-consent'
        || !attempts.get(binding.scope)?.draft) return;
      this.setData({ stage: 'choose' });
      await this.loadNotice();
    },

    async startSeparateConsent(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'resume-consent') return;
      const attempt = attempts.get(binding.scope);
      if (!attempt?.draft || attempt.command || attempt.forbidden) return;
      // The prior unbound grant is scoped to the earlier child. Discard
      // only its local continuation; a new child starts with a new request.
      delete attempt.draft;
      this.setData({ stage: 'choose' });
      await this.loadNotice();
    },

    async chooseAge(event: WechatMiniprogram.BaseEvent): Promise<void> {
      const binding = bindings.get(this);
      const ageBand: unknown = event.currentTarget.dataset.band;
      if (!binding || !['choose', 'teen', 'notice'].includes(this.data.stage)) return;
      const attempt = attempts.get(binding.scope);
      if (attempt?.command || attempt?.receipt) return;
      if (ageBand === 'MINOR_14_17' && !attempt?.draft) {
        this.setData({ ...initial, ageBand, stage: 'teen' });
        return;
      }
      if (ageBand === 'UNDER_14') await this.loadNotice();
    },

    async loadNotice(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !['choose', 'teen', 'notice'].includes(this.data.stage)) return;
      const attempt = attempts.get(binding.scope);
      const { owner, session } = ownRequest(binding);
      this.setData({ ...initial, ageBand: 'UNDER_14', stage: 'loading' });
      const notice = await readChildNotice(session);
      if (!owner.active) return;
      delete binding.notice;
      if (notice && (!attempt?.draft || (attempt.draft.noticeHash === notice.hash
        && attempt.draft.acceptanceHash === notice.acceptanceHash))) {
        binding.notice = notice;
        const { title, version, body, acceptanceText } = notice;
        this.setData({ stage: attempt?.draft?.consent ? 'consented' : 'notice', notice: { title, version, body, acceptanceText } });
      } else {
        this.setData({ stage: 'notice', feedback: '暂时无法核实本次适用的正式告知。' });
      }
    },

    confirmObservation(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.stage === 'teen' || this.data.stage === 'notice') {
        this.setData({ observed: event.detail.value.includes('observed') });
      }
    },

    confirmAcceptance(event: WechatMiniprogram.CheckboxGroupChange): void {
      if (this.data.stage === 'notice' && this.data.notice) {
        this.setData({ accepted: event.detail.value.includes('accepted') });
      }
    },

    async grantConsent(): Promise<void> {
      const binding = bindings.get(this);
      const displayed = binding?.notice;
      if (!binding || !displayed || this.data.stage !== 'notice'
        || !this.data.observed || !this.data.accepted) return;
      const { owner, session } = ownRequest(binding);
      this.setData({ stage: 'submitting', feedback: '' });
      const permitted = await verifyManager(session);
      if (!owner.active) return;
      if (!permitted) {
        this.setData({ stage: 'unavailable', notice: null });
        return;
      }

      const fresh = await readChildNotice(session);
      if (!owner.active) return;
      if (fresh?.version !== displayed.version || fresh.hash !== displayed.hash
        || fresh.acceptanceHash !== displayed.acceptanceHash) {
        delete binding.notice;
        this.setData({ stage: 'notice', notice: null, accepted: false, feedback: '告知已变化或无法核实，请重新阅读。' });
        return;
      }

      const attempt = attempts.get(binding.scope) ?? {};
      if (attempt.forbidden) {
        this.showForbidden(binding);
        return;
      }
      attempts.set(binding.scope, attempt);
      if (!attempt.draft) {
        const requestKey = await createKey();
        if (!owner.active) return;
        if (requestKey && !attempt.draft) {
          attempt.draft = { requestKey, noticeHash: fresh.hash, acceptanceHash: fresh.acceptanceHash };
        }
      }

      const draft = attempt.draft;
      if (draft && !draft.request) {
        const request = await requestConsent(session, fresh, draft.requestKey);
        if (!owner.active) return;
        if (request) draft.request = request;
      }
      // If the grant was already sent, replay its same key even if the
      // request expired while its response was lost.
      if (draft?.request && !draft.grantKey) {
        if (Date.parse(draft.request.expiresAt) <= Date.now()) {
          delete attempt.draft;
          this.setData({ stage: 'notice', accepted: false, feedback: '本次申请已过期，请重新阅读告知并确认。' });
          return;
        }
        const key = await createKey();
        if (!owner.active) return;
        if (key && !draft.grantKey) draft.grantKey = key;
      }
      if (draft?.grantKey) {
        const result = await grantConsent(session, fresh, draft);
        if (!owner.active) return;
        if (result.kind === 'granted') {
          draft.consent = result.consent;
          this.setData({ stage: 'consented', feedback: '' });
          return;
        }
        if (result.kind === 'expired' && !draft.consent) {
          delete attempt.draft;
          this.setData({ stage: 'notice', accepted: false, feedback: '本次申请已过期，请重新阅读告知并确认。' });
          return;
        }
      }
      this.setData({ stage: 'notice', accepted: false, feedback: '暂时无法确认监护同意，请重新确认后重试。' });
    },

    async createProfile(): Promise<void> {
      const binding = bindings.get(this);
      const { stage } = this.data;
      if (!binding || !(stage === 'pending' || stage === 'consented' || (stage === 'teen' && this.data.observed))) return;
      const { owner, session } = ownRequest(binding);
      this.setData({ stage: 'submitting', feedback: '' });
      const permitted = await verifyManager(session);
      if (!owner.active) return;
      if (!permitted) {
        this.setData({ stage: 'unavailable', notice: null });
        return;
      }

      const attempt = attempts.get(binding.scope) ?? {};
      if (attempt.forbidden) {
        this.showForbidden(binding);
        return;
      }
      attempts.set(binding.scope, attempt);
      if (attempt.receipt) {
        this.setData({ ...initial, stage: 'created', ...attempt.receipt });
        return;
      }
      if (!attempt.command) {
        const key = await createKey();
        if (!owner.active) return;
        if (attempt.forbidden) {
          this.showForbidden(binding);
          return;
        }
        const completed = attempts.get(binding.scope)?.receipt;
        if (completed) {
          this.setData({ ...initial, stage: 'created', ...completed });
          return;
        }
        const consent = attempt.draft?.consent;
        if (key && !attempt.command && stage === 'teen' && !attempt.draft) {
          attempt.command = { ageBand: 'MINOR_14_17', key };
        }
        if (key && !attempt.command && stage === 'consented' && consent) {
          attempt.command = { ageBand: 'UNDER_14', key, consent };
        }
        if (!attempt.command) {
          this.setData({ stage, feedback: '暂时无法提交建档，请重试。' });
          return;
        }
      }

      const { command } = attempt;
      if (command.ageBand !== this.data.ageBand) {
        this.setData({ stage: 'pending', ageBand: command.ageBand, notice: null });
        return;
      }
      const result = await submitChildProfile(session, command);
      if (result.kind === 'forbidden') {
        attempt.forbidden = true;
        delete attempt.command;
        delete attempt.draft;
        delete attempt.receipt;
      }
      if (!owner.active) return;
      if (attempt.forbidden) {
        this.showForbidden(binding);
        return;
      }
      const completed = attempts.get(binding.scope)?.receipt;
      if (completed) {
        this.setData({ ...initial, stage: 'created', ...completed });
        return;
      }
      if (result.kind !== 'created') {
        this.setData({ stage: 'pending', ageBand: command.ageBand, notice: null,
          feedback: '暂时无法确认建档结果。请核实此笔申请，避免为同一孩子再次建档。' });
        return;
      }
      const { member } = result;
      const receipt = { ageBand: command.ageBand, consentReadback: false };
      attempt.receipt = receipt;
      delete attempt.command;
      delete attempt.draft;
      if (command.ageBand === 'UNDER_14') {
        receipt.consentReadback = await verifyBoundConsent(session, command.consent, member.personId);
        if (!owner.active) return;
      }
      const canEditChildName = member.ageBand === 'MINOR_14_17';
      if (canEditChildName) binding.newChildName = { personId: member.personId };
      this.setData({ ...initial, stage: 'created', ...receipt, canEditChildName });
      if (canEditChildName) {
        binding.exposedReceipt = true;
        this.triggerEvent('childprofilecreated', member);
      }
    },

    openChildName(): void {
      const binding = bindings.get(this);
      if (!binding?.newChildName || this.data.stage !== 'created'
        || !['closed', 'recorded'].includes(this.data.nameStage)) return;
      this.setData({ nameStage: 'editing', draftName: this.data.observedName });
    },

    editChildName(event: WechatMiniprogram.Input): void {
      if (this.data.nameStage === 'editing') this.setData({ draftName: event.detail.value });
    },

    closeChildName(): void {
      if (this.data.nameStage === 'editing') this.setData({
        nameStage: this.data.observedName ? 'recorded' : 'closed', draftName: '',
      });
    },

    async saveChildName(): Promise<void> {
      const binding = bindings.get(this);
      const target = binding?.newChildName;
      const { nameStage, draftName } = this.data;
      const name = nameStage === 'unknown' ? target?.pending?.name : observedChildName(draftName);
      if (!binding || !target || this.data.stage !== 'created' || !name
        || (nameStage !== 'editing' && nameStage !== 'unknown')) return;
      const { owner, session } = ownRequest(binding);
      this.setData({ nameStage: 'saving', draftName: '' });
      const permitted = await verifyManager(session);
      if (!owner.active) return;
      if (!permitted) {
        this.clearExposedReceipt();
        this.setData({ canEditChildName: false, observedName: '', nameStage: 'unavailable' });
        return;
      }
      const key = target.pending?.key ?? await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ nameStage: 'editing', draftName: name });
        return;
      }
      target.pending = { name, key };
      const result = await recordObservedChildName(session, target.personId, target.pending);
      if (!owner.active) return;
      if (result.kind !== 'unknown') delete target.pending;
      this.setData({
        nameStage: result.kind,
        observedName: result.kind === 'recorded' ? result.value.value : '',
      });
    },

    showForbidden(binding: Binding): void {
      this.clearExposedReceipt();
      delete binding.notice;
      this.setData({ ...initial, stage: 'forbidden' });
    },

    clearExposedReceipt(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      delete binding.newChildName;
      if (!binding.exposedReceipt) return;
      delete binding.exposedReceipt;
      this.triggerEvent('childprofilecleared');
    },

    startAnother(): void {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'created' || this.data.nameStage === 'saving'
        || !attempts.get(binding.scope)?.receipt) return;
      attempts.delete(binding.scope);
      void this.openProfile();
    },

    closeProfile(): void {
      const binding = bindings.get(this);
      if (!binding) return;
      binding.owner?.cancel();
      this.clearExposedReceipt();
      delete binding.notice;
      delete binding.ownNames;
      this.setData({ ...initial, stage: 'closed' });
    },

    clear(): void {
      bindings.get(this)?.owner?.cancel();
      this.clearExposedReceipt();
      bindings.delete(this);
      this.setData({ ...initial });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void { this.closeProfile(); } },
});
