import { forgetFreshInitialStatement, rememberFreshInitialStatement } from './fresh-statement';
import type { AuthorisedReadContext, CaseLocator } from '../family-entry/journey';
import { createJourney } from '../family-entry/journey';
import type { Transport, TransportSignal } from '../../transport/index';
import { createRequestOwner } from '../../transport/lifecycle';
import type { createReceiptMemory } from './receipt-memory';
import { createOwnMessageDeletion } from '../parent-data-rights/own-message-deletion';
import type { OwnMessageDeletionView } from '../parent-data-rights/own-message-deletion';

export type InitialStatementContext = AuthorisedReadContext;
export type CheckWriteAdmission = (
  context: InitialStatementContext,
  locator: CaseLocator,
  signal: TransportSignal,
) => Promise<boolean>;

export type StatementView =
  | { kind: 'hidden' | 'submitting' | 'checking' | 'unconfirmed' | 'conflict' | 'unavailable' | 'already-recorded' | 'session-unavailable' }
  | { kind: 'draft'; ready: boolean }
  | { kind: 'recorded'; recordedAt: string; deletion?: OwnMessageDeletionView; canCheckOwnReceipt?: true };

const messagePath = '/api/v1/cases/{id}/messages';
const knownRecordedCases = new WeakMap<InitialStatementContext, Set<string>>();
const receiptPath = '/api/v1/cases/{id}/messages/initial-statement-receipt';

export function createInitialStatementScreen(
  transport: Transport,
  context: InitialStatementContext,
  locator: CaseLocator,
  checkWriteAdmission: CheckWriteAdmission,
  receipts: ReturnType<typeof createReceiptMemory>,
  render: (view: StatementView) => void,
  createKey: () => Promise<string | undefined>,
  allowOwnRecordDeletion = false,
) {
  const { readAuthorisedCurrent } = createJourney(transport);
  const owner = createRequestOwner();
  receipts.bind(context);
  const request = {
    pathParams: { id: locator.caseId },
    bearerToken: context.bearerToken,
    signal: owner.signal,
  };
  let draft = '';
  let purpose = '';
  let opened = false;
  let busy = false;
  let editing = false;
  let recordedAt: string | undefined;
  const deletion = createOwnMessageDeletion(transport, context, view => {
    if (recordedAt) show({ kind: 'recorded', recordedAt, ...(view ? { deletion: view } : {}) });
  }, createKey, () => {
    receipts.forget();
    forgetFreshInitialStatement(context);
    clear('session-unavailable');
  });

  function show(view: StatementView): void {
    if (owner.active) render(view);
  }

  async function writeAllowed(): Promise<boolean> {
    if (context.readOnly || !owner.active) return false;
    const current = await readAuthorisedCurrent(context, owner.signal, true);
    return current.kind === 'current' && current.caseId === locator.caseId
      && current.version === locator.version && current.status === 'OPEN' && current.phase === 'INTAKE'
      && await checkWriteAdmission(context, locator, owner.signal) === true && owner.active;
  }

  async function open(): Promise<void> {
    if (opened || !owner.active || context.readOnly) return;
    opened = true;
    if (knownRecordedCases.get(context)?.has(locator.caseId)) {
      await checkKnownRecord();
      return;
    }
    if (receipts.read(context, locator.caseId)) {
      await checkReceipt(false);
      return;
    }
    if (!await writeAllowed()) return;
    editing = true;
    show({ kind: 'draft', ready: false });
  }

  function edit(content: string): void {
    if (!editing || busy || !owner.active) return;
    draft = content;
    show({ kind: 'draft', ready: validDraft() });
  }

  function editPurpose(value: string): void {
    if (!editing || busy || !owner.active) return;
    purpose = value;
    show({ kind: 'draft', ready: validDraft() });
  }

  function statementContent(): string {
    return purpose.trim() ? draft + '\n\n我想弄清楚：' + purpose : draft;
  }

  function validDraft(): boolean {
    return draft.trim().length > 0 && Array.from(statementContent()).length <= 8000;
  }

  async function submit(): Promise<void> {
    if (!editing || busy || !owner.active || !validDraft()) return;
    busy = true;
    editing = false;
    const content = statementContent();
    const words = { concern: draft, purpose, caseId: locator.caseId };
    draft = '';
    purpose = '';
    show({ kind: 'submitting' });
    try {
      if (receipts.read(context, locator.caseId)) {
        busy = false;
        await checkReceipt(false);
        return;
      }
      const key = await createKey();
      if (!owner.active) return;
      if (!key || key.length < 8 || key.length > 128 || !await writeAllowed()) {
        show({ kind: 'unavailable' });
        return;
      }
      // Capture the key before dispatch. An interrupted write is reconciled
      // by GET with this same key. A null receipt does not authorize a new POST.
      if (!receipts.record(context, locator.caseId, key, locator.version)) {
        busy = false;
        await checkReceipt(false);
        return;
      }
      if (!owner.active) return;
      const response = await transport.request(messagePath, 'post', {
        ...request,
        header: { 'Idempotency-Key': key },
        body: {
          mode: 'INITIAL_PROBLEM_STATEMENT',
          expectedCaseVersion: locator.version,
          source: 'SELF_STATEMENT',
          submission: { kind: 'CASE_SCOPED' },
          content,
        },
      });
      if (response.kind === 'data' && 'caseId' in response.data && response.data.caseId === locator.caseId) {
        if (owner.active && response.status === 201) {
          receipts.rememberStatementId(context, locator.caseId, key, response.data.id);
          rememberFreshInitialStatement(context, words);
        }
        recordedAt = response.data.recordedAt;
        if (!allowOwnRecordDeletion || response.status !== 201 || !owner.active
          || !deletion.offer({ caseId: locator.caseId, messageId: response.data.id })) show({ kind: 'recorded', recordedAt });
      } else if (response.kind === 'http' && response.status === 409
        && response.error.code === 'INITIAL_STATEMENT_ALREADY_RECORDED') {
        const cases = knownRecordedCases.get(context) ?? new Set<string>();
        cases.add(locator.caseId);
        knownRecordedCases.set(context, cases);
        await checkKnownRecord();
      } else if (response.kind === 'http' && response.status === 409) {
        show({ kind: 'conflict' });
      } else if (response.kind === 'http' && response.status < 500) {
        if ([401, 403, 404].includes(response.status)) receipts.forget();
        show({ kind: 'unavailable' });
      } else {
        show({ kind: 'unconfirmed' });
      }
    } finally {
      busy = false;
    }
  }

  async function checkKnownRecord(): Promise<void> {
    const current = await readAuthorisedCurrent(context, owner.signal);
    show(current.kind === 'current' && current.caseId === locator.caseId && current.status !== 'SAFETY_HOLD'
      ? { kind: 'already-recorded' } : { kind: 'unavailable' });
  }

  async function checkReceipt(explicit = true): Promise<void> {
    if (busy || !owner.active || context.readOnly) return;
    busy = true;
    try {
      const key = receipts.read(context, locator.caseId);
      if (!key || !owner.active) return;
      editing = false;
      draft = '';
      purpose = '';
      show({ kind: 'checking' });
      const current = await readAuthorisedCurrent(context, owner.signal, true);
      if (!owner.active || receipts.read(context, locator.caseId) !== key) return;
      if (current.kind !== 'current' || current.caseId !== locator.caseId || current.status === 'SAFETY_HOLD') {
        if (current.kind !== 'unknown') receipts.forget();
        show({ kind: 'unavailable' });
        return;
      }
      const response = await transport.request(receiptPath, 'get', {
        ...request,
        header: { 'Idempotency-Key': key },
      });
      if (!owner.active || receipts.read(context, locator.caseId) !== key) return;
      if (response.kind === 'data' && response.status === 200 && response.data.receipt?.caseId === locator.caseId) {
        receipts.rememberStatementId(context, locator.caseId, key, response.data.receipt.id);
        recordedAt = response.data.receipt.recordedAt;
        if (!allowOwnRecordDeletion || !explicit || !deletion.offer({ caseId: locator.caseId, messageId: response.data.receipt.id })) {
          show({ kind: 'recorded', recordedAt, ...(allowOwnRecordDeletion && !explicit ? { canCheckOwnReceipt: true } : {}) });
        }
      } else if (response.kind === 'http' && response.status < 500) {
        if ([401, 403, 404].includes(response.status)) receipts.forget();
        show({ kind: 'unavailable' });
      } else {
        show({ kind: 'unconfirmed' });
      }
    } finally {
      busy = false;
    }
  }

  function clear(next: 'hidden' | 'session-unavailable' = 'hidden'): void {
    draft = '';
    purpose = '';
    owner.cancel();
    deletion.clear();
    recordedAt = undefined;
    render({ kind: next });
  }

  return { open, edit, editPurpose, submit, checkReceipt, clear,
    chooseDeletion: deletion.choose, cancelDeletion: deletion.cancel, submitDeletion: deletion.submit };
}
