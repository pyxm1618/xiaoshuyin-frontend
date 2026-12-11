import {
  createTransport,
  type Platform,
  type TransportResult,
  type TransportSignal,
} from '../miniprogram/transport';
import { createRequestOwner } from '../miniprogram/transport/lifecycle';

const staffMePath = '/api/v1/staff/me';
type StaffMeResponse = Extract<TransportResult<typeof staffMePath, 'get'>, { kind: 'data' }>['data'];
export type StaffAssignment = StaffMeResponse['assignments'][number];

export type StaffAssignmentsResult =
  | { kind: 'ready'; assignments: StaffAssignment[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'error' };

export interface StaffSession {
  readAssignments(signal: TransportSignal): Promise<StaffAssignmentsResult>;
}

export interface SessionSnapshot {
  readonly revision: number;
  readonly session: StaffSession | null;
}

export function createStaffSessionStore() {
  let snapshot: SessionSnapshot = { revision: 0, session: null };
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    replace(session: StaffSession | null) {
      snapshot = { revision: snapshot.revision + 1, session };
      for (const listener of listeners) listener();
    },
  };
}

export type StaffSessionStore = ReturnType<typeof createStaffSessionStore>;

export const operationsStaffSessions = createStaffSessionStore();

export function readCurrentAssignments(
  source: StaffSessionStore, snapshot: SessionSnapshot, publish: (reading: StaffAssignmentsResult) => void,
): (() => void) | undefined {
  const { session } = snapshot;
  if (!session || source.getSnapshot() !== snapshot) return;
  const owner = createRequestOwner();
  const accept = (reading: StaffAssignmentsResult) => {
    if (owner.active && source.getSnapshot() === snapshot) publish(reading);
  };
  void session.readAssignments(owner.signal).then(accept, () => accept({ kind: 'error' }));
  return owner.cancel;
}

interface StaffSessionCredentials {
  readonly accountId: string;
  readonly personId: string;
  readonly bearerToken: string;
  readonly request?: typeof fetch;
}

/** The approved account/session host supplies the credential and its subject in memory. */
export function createBrowserStaffSession({
  accountId,
  personId,
  bearerToken,
  request = globalThis.fetch.bind(globalThis),
}: StaffSessionCredentials): StaffSession {
  return {
    async readAssignments(signal) {
      let httpStatus: number | undefined;
      const platform: Platform = {
        request({ url, method, header, success, fail }) {
          const controller = new AbortController();
          void request(url, {
            method,
            headers: header,
            credentials: 'omit',
            redirect: 'error',
            cache: 'no-store',
            signal: controller.signal,
          }).then(async (response) => {
            httpStatus = response.status;
            success({
              statusCode: response.status,
              data: await response.text(),
              header: Object.fromEntries(response.headers),
            });
          }).catch(() => fail({ errMsg: 'request:fail' }));
          return { abort: () => controller.abort() };
        },
      };

      const transport = createTransport({ baseUrl: '', platform });
      const result = await transport.request(staffMePath, 'get', { bearerToken, signal });
      if (httpStatus === 401) return { kind: 'unauthenticated' };
      // The operation declares 401. A deployment access layer can also deny with 403.
      if (httpStatus === 403) return { kind: 'forbidden' };
      if (result.kind !== 'data') return { kind: 'error' };

      const { staffPrincipal, assignments } = result.data;
      if (staffPrincipal === null) {
        return assignments.length === 0 ? { kind: 'ready', assignments } : { kind: 'error' };
      }
      if (staffPrincipal.accountId !== accountId || staffPrincipal.personId !== personId) {
        return { kind: 'error' };
      }
      return { kind: 'ready', assignments };
    },
  };
}
