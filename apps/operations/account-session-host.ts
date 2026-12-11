import { createBrowserStaffSession, operationsStaffSessions } from './staff-session';

export interface OperationsAccountSession {
  readonly accountId: string;
  readonly personId: string;
  readonly bearerToken: string;
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Invoked by the approved same-document Account host after it establishes or changes the session. */
export function setOperationsAccountSession(session: OperationsAccountSession | null): void {
  if (session === null) {
    operationsStaffSessions.replace(null);
    return;
  }
  if (!session || typeof session.accountId !== 'string' || !uuid.test(session.accountId)
    || typeof session.personId !== 'string' || !uuid.test(session.personId)
    || typeof session.bearerToken !== 'string' || !/^\S+$/.test(session.bearerToken)) {
    operationsStaffSessions.replace(null);
    throw new TypeError('Invalid operations Account session handoff');
  }
  const { accountId, personId, bearerToken } = session;
  operationsStaffSessions.replace(createBrowserStaffSession({ accountId, personId, bearerToken }));
}
