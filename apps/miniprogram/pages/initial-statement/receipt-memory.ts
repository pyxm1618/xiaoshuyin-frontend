type ReceiptSession = Readonly<{
  accountId: string;
  personId: string;
  familyId: string;
  bearerToken: string;
  readOnly?: true;
}>;

function sameOrdinarySession(previous: ReceiptSession | undefined, next: ReceiptSession): boolean {
  return !!previous && !previous.readOnly && !next.readOnly && previous.accountId === next.accountId
    && previous.personId === next.personId && previous.familyId === next.familyId && previous.bearerToken === next.bearerToken;
}

export function createReceiptMemory() {
  let session: ReceiptSession | undefined;
  const attempts = new Map<string, { key: string; version: number; statementId?: string }>();

  function forget(): void {
    session = undefined;
    attempts.clear();
  }

  return {
    bind(context: ReceiptSession): void {
      if (!sameOrdinarySession(session, context)) forget();
      if (!context.readOnly) session = context;
    },
    read(context: ReceiptSession, caseId: string): string | undefined {
      return sameOrdinarySession(session, context) ? attempts.get(caseId)?.key : undefined;
    },
    record(context: ReceiptSession, caseId: string, key: string, version: number): boolean {
      if (!sameOrdinarySession(session, context) || attempts.has(caseId)) return false;
      attempts.set(caseId, { key, version });
      return true;
    },
    rememberStatementId(context: ReceiptSession, caseId: string, key: string, statementId: string): void {
      if (!sameOrdinarySession(session, context)) return;
      const attempt = attempts.get(caseId);
      if (attempt?.key === key && !attempt.statementId) attempt.statementId = statementId;
    },
    readStatementId(context: ReceiptSession, caseId: string, version: number): string | undefined {
      if (!sameOrdinarySession(session, context)) return undefined;
      const attempt = attempts.get(caseId);
      return attempt?.version === version ? attempt.statementId : undefined;
    },
    forget,
  };
}

const receipts = createReceiptMemory();
let clearedLegacyJournal = false;
export function getForegroundReceiptMemory() {
  if (!clearedLegacyJournal && typeof wx !== 'undefined' && typeof wx.canIUse === 'function'
    && wx.canIUse('removeStorage.object.encrypt')) {
    clearedLegacyJournal = true;
    wx.removeStorage({
      key: 'xiaoshuyin.initial-statement-recovery.v1', encrypt: true,
      fail() { clearedLegacyJournal = false; },
    });
  }
  return receipts;
}
