import { getForegroundReceiptMemory } from '../initial-statement/receipt-memory';
import { observedChildName, observedNameLimit, recordObservedChildName } from '../child-profile/observe-name';
import type { components } from '../../../../packages/generated/openapi';
import type { Transport } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { RequestOwner } from '../../transport/lifecycle';
import { createKey } from '../action-feedback/command-key';
import { createJourney } from '../family-entry/journey';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { verifyStarted } from '../prior-assessment-start/screen';

type Choices = components['schemas']['CaseReturnCurrentAssessmentStartChoicesResponse']['assessmentTargetChoices'];
type Target = Choices['items'][number];
type SelectionBasis = { locator: CaseLocator; statement: string; items: Target[]; unidentified: boolean };
type ReadResult = { kind: 'choices'; basis: SelectionBasis }
  | { kind: 'identification' | 'unavailable' | 'denied' | 'changed' };
export type NewlyCreatedAssessmentChild = { caseId: string; targetPersonId: string };
type Stage = 'naming' | 'hidden' | 'ready' | 'loading' | 'choices' | 'confirm' | 'started' | 'uncertain' | Exclude<ReadResult['kind'], 'choices'>;
type Binding = {
  transport: Transport; context: AuthorisedReadContext; locator: CaseLocator; owner?: RequestOwner;
  basis?: SelectionBasis; selection?: Target; newChild?: NewlyCreatedAssessmentChild;
};
const bindings = new WeakMap<object, Binding>();
type StartAttempt = { caseId: string; version: number; statementId: string; targetPersonId: string; key: string };
const unresolvedStarts = new WeakMap<AuthorisedReadContext, StartAttempt>();
const include = 'CURRENT_ASSESSMENT_TARGET_CHOICES' as const;

function distinguishable(items: Target[], caregiverId: string): Target[] {
  const key = (name: string) => name.replace(/[\p{Default_Ignorable_Code_Point}\p{C}\u2800]/gu, '')
    .normalize('NFKC').trim().toLowerCase();
  return items.filter(item => item.targetPersonId !== caregiverId && /[\p{L}\p{N}\p{P}\p{S}]/u.test(key(item.displayName))
    && items.filter(other => key(other.displayName) === key(item.displayName)).length === 1
    && items.filter(other => other.targetPersonId === item.targetPersonId).length === 1);
}

async function readChoices(binding: Binding, owner: RequestOwner): Promise<ReadResult> {
  const { transport, context, locator } = binding;
  const current = await createJourney(transport).readAuthorisedCurrent(context, owner.signal, true);
  if (current.kind === 'session-unavailable') return { kind: 'denied' };
  if (!owner.active || current.kind !== 'current' || current.caseId !== locator.caseId
    || current.version < locator.version || current.status !== 'OPEN' || current.phase !== 'INTAKE') return { kind: 'changed' };
  const result = await transport.request('/api/v1/cases/{id}/return-summary', 'get', {
    bearerToken: context.bearerToken, signal: owner.signal, pathParams: { id: current.caseId }, query: { include },
  });
  if (result.kind === 'http' && (result.status === 401 || result.status === 404)) return { kind: 'denied' };
  if (result.kind === 'http' && result.status === 409) return { kind: 'changed' };
  if (result.kind !== 'data') return { kind: 'unavailable' };
  const summary = result.data;
  if (summary.case.id !== current.caseId || summary.case.version !== current.version || !summary.case.primary
    || summary.case.status !== 'OPEN' || summary.case.phase !== 'INTAKE' || summary.safety.state === 'AVAILABLE') {
    return { kind: 'changed' };
  }
  if (summary.actions.state !== 'UNKNOWN') return { kind: 'unavailable' };
  const choices = summary.assessmentTargetChoices;
  if (choices?.state === 'IDENTIFICATION_REQUIRED') return { kind: 'identification' };
  if (choices?.state !== 'AVAILABLE' || !('initialStatementId' in summary)) return { kind: 'unavailable' };
  const receivedStatementId = getForegroundReceiptMemory().readStatementId(context, current.caseId, current.version);
  if (receivedStatementId && receivedStatementId !== summary.initialStatementId) return { kind: 'changed' };
  const items = distinguishable(choices.items, context.personId);
  const unidentified = choices.hasUnidentifiedChoices || items.length !== choices.items.length;
  if (!items.length) return { kind: unidentified ? 'identification' : 'unavailable' };
  return { kind: 'choices', basis: { locator: { caseId: current.caseId, version: current.version },
    statement: summary.initialStatementId, items, unidentified } };
}

Component({
  data: { stage: 'hidden' as Stage, name: '', names: [] as string[], unidentified: false, notice: '', newChildName: '', observedNameLimit, canNameNewChild: false },
  methods: {
    configure(transport: Transport, context: AuthorisedReadContext, locator: CaseLocator, newChild?: NewlyCreatedAssessmentChild): void {
      this.clear();
      if (context.readOnly === true) return;
      const unresolved = unresolvedStarts.get(context);
      if (unresolved && unresolved.caseId !== locator.caseId) unresolvedStarts.delete(context);
      bindings.set(this, { transport, context, locator,
        ...(newChild?.caseId === locator.caseId && newChild.targetPersonId !== context.personId ? { newChild } : {}),
      });
      this.setData({ stage: 'ready' });
    },
    rememberNewChild(child: NewlyCreatedAssessmentChild): void {
      const binding = bindings.get(this);
      if (!binding || child.caseId !== binding.locator.caseId || child.targetPersonId === binding.context.personId) return;
      binding.newChild = child;
      if (this.data.stage === 'identification' || this.data.stage === 'choices' && this.data.unidentified
        && !binding.basis?.items.some(item => item.targetPersonId === child.targetPersonId)) {
        this.setData({ canNameNewChild: true });
      }
    },
    async loadChoices(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding || !['ready', 'denied', 'changed', 'unavailable', 'identification'].includes(this.data.stage)) return;
      delete binding.basis;
      delete binding.selection;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ stage: 'loading', name: '', names: [], unidentified: false, notice: '', canNameNewChild: false });
      const result = await readChoices(binding, owner);
      if (!owner.active) return;
      if (result.kind === 'choices') {
        binding.basis = result.basis;
        this.setData({ stage: 'choices', names: result.basis.items.map(item => item.displayName),
          unidentified: result.basis.unidentified,
          canNameNewChild: result.basis.unidentified && Boolean(binding.newChild)
            && !result.basis.items.some(item => item.targetPersonId === binding.newChild?.targetPersonId) });
      } else {
        if (result.kind === 'denied') unresolvedStarts.delete(binding.context);
        this.setData({ stage: result.kind, canNameNewChild: result.kind === 'identification' && Boolean(binding.newChild) });
      }
    },
    openNewChildName(): void {
      if (!this.data.canNameNewChild || !['identification', 'choices'].includes(this.data.stage)) return;
      this.setData({ stage: 'naming', name: '', names: [], newChildName: '', notice: '' });
    },
    editNewChildName(event: WechatMiniprogram.Input): void {
      if (this.data.stage === 'naming') this.setData({ newChildName: event.detail.value, notice: '' });
    },
    async saveNewChildName(): Promise<void> {
      const binding = bindings.get(this);
      const target = binding?.newChild;
      const name = observedChildName(this.data.newChildName);
      if (!binding || !target || !name || this.data.stage !== 'naming') return;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      const { transport, context } = binding;
      this.setData({ stage: 'loading', notice: '' });
      const key = await createKey();
      if (!owner.active) return;
      if (!key) {
        this.setData({ stage: 'naming', notice: '当前设备暂时无法提交，请重试。' });
        return;
      }
      const current = await createJourney(transport).readAuthorisedCurrent(context, owner.signal, true);
      if (!owner.active) return;
      if (current.kind !== 'current' || current.caseId !== target.caseId || current.status !== 'OPEN' || current.phase !== 'INTAKE') {
        this.setData({ stage: 'changed', newChildName: '', canNameNewChild: false });
        return;
      }
      const result = await recordObservedChildName({ transport, context, signal: owner.signal }, target.targetPersonId, { name, key });
      if (!owner.active) return;
      this.setData({ stage: 'identification', newChildName: '', canNameNewChild: false });
      if (result.kind === 'recorded') await this.loadChoices();
      else this.setData({ notice: '暂时无法核实称呼是否已记录，请重新查看可选对象。' });
    },
    cancelNaming(): void {
      if (this.data.stage === 'naming') {
        this.setData({ stage: 'identification', newChildName: '', notice: '' });
        void this.loadChoices();
      }
    },
    chooseChild(event: WechatMiniprogram.BaseEvent): void {
      const binding = bindings.get(this);
      const position: unknown = event.currentTarget.dataset.index;
      if (!binding || this.data.stage !== 'choices' || !binding.basis || typeof position !== 'number' || !Number.isInteger(position)) return;
      const selection = binding.basis.items[position];
      if (!selection) return;
      binding.selection = selection;
      this.setData({ stage: 'confirm', name: selection.displayName, notice: '' });
    },
    cancelChoice(): void {
      const binding = bindings.get(this);
      if (!binding || this.data.stage !== 'confirm') return;
      delete binding.selection;
      this.setData({ stage: 'choices', name: '', notice: '' });
    },
    async confirmStart(): Promise<void> {
      const binding = bindings.get(this);
      if (!binding?.basis || !binding.selection || this.data.stage !== 'confirm') return;
      const { transport, context, basis, selection } = binding;
      binding.owner?.cancel();
      const owner = createRequestOwner();
      binding.owner = owner;
      this.setData({ stage: 'loading', notice: '' });
      delete binding.selection;
      delete binding.basis;
      this.setData({ name: '', names: [], unidentified: false });
      const latest = await readChoices(binding, owner);
      if (!owner.active) return;
      const { caseId, version } = basis.locator;
      if (latest.kind !== 'choices' || latest.basis.locator.caseId !== caseId || latest.basis.locator.version !== version
        || latest.basis.statement !== basis.statement || !latest.basis.items.some(item =>
          item.targetPersonId === selection.targetPersonId && item.displayName === selection.displayName)) {
        if (latest.kind === 'denied') unresolvedStarts.delete(context);
        this.setData({ stage: latest.kind === 'denied' ? 'denied' : 'changed' });
        return;
      }
      const pending = unresolvedStarts.get(context);
      const sameAttempt = pending?.caseId === caseId && pending.version === version
        && pending.statementId === basis.statement && pending.targetPersonId === selection.targetPersonId;
      const key = sameAttempt ? pending.key : await createKey();
      if (!owner.active) return;
      if (!key) {
        binding.selection = selection;
        binding.basis = basis;
        this.setData({ stage: 'confirm', name: selection.displayName, names: basis.items.map(item => item.displayName),
          notice: '当前设备暂时无法提交，请重试。' });
        return;
      }
      const receivedStatementId = getForegroundReceiptMemory().readStatementId(context, caseId, version);
      if (receivedStatementId && receivedStatementId !== basis.statement) {
        this.setData({ stage: 'changed' });
        return;
      }
      unresolvedStarts.set(context, { caseId, version, statementId: basis.statement, targetPersonId: selection.targetPersonId, key });
      const result = await transport.request('/api/v1/cases/{id}/assessments', 'post', {
        bearerToken: context.bearerToken, signal: owner.signal, pathParams: { id: caseId },
        header: { 'Idempotency-Key': key },
        body: { mode: 'INITIAL_PROBLEM_STATEMENT', initialStatementId: basis.statement,
          targetPersonId: selection.targetPersonId, expectedCaseVersion: version },
      });
      if (!owner.active) return;
      if (result.kind === 'data' && result.data.caseId === caseId && result.data.caseVersion === version + 1
        && result.data.targetPersonId === selection.targetPersonId && result.data.currentNode?.nodeCode === 'A1001') {
        const verified = await verifyStarted(transport, context, owner, { caseId, version: result.data.caseVersion }, selection.targetPersonId);
        if (owner.active) {
          if (verified) unresolvedStarts.delete(context);
          this.setData({ stage: verified ? 'started' : 'uncertain' });
        }
      } else if (result.kind === 'http' && (result.status === 409 || result.status === 422)) {
        unresolvedStarts.delete(context);
        this.setData({ stage: 'changed' });
      } else if (result.kind === 'http' && (result.status === 401 || result.status === 403 || result.status === 404)) {
        unresolvedStarts.delete(context);
        this.setData({ stage: 'denied' });
      } else this.setData({ stage: 'uncertain' });
    },
    checkProgress(): void { this.triggerEvent('checkprogress'); },
    clear(): void {
      bindings.get(this)?.owner?.cancel();
      bindings.delete(this);
      this.setData({ stage: 'hidden', name: '', names: [], unidentified: false, notice: '', newChildName: '', canNameNewChild: false });
    },
  },
  lifetimes: { detached(): void { this.clear(); } },
  pageLifetimes: { hide(): void {
    const binding = bindings.get(this);
    if (binding) unresolvedStarts.delete(binding.context);
    this.clear();
  } },
});
