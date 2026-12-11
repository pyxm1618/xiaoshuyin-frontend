import type { EntryContext } from './pages/family-entry/index';
import type { ApprovedOrdinaryWechatEntry } from './pages/family-entry/session';

export type FamilyEntryHandoff = { apiOrigin: string } & (
  | { kind: 'sign-in'; approval: ApprovedOrdinaryWechatEntry }
  | { kind: 'session'; source: 'ordinary'; context: EntryContext; expiresAt: number; reentryApproval?: ApprovedOrdinaryWechatEntry }
  | { kind: 'session'; source: 'restricted'; context: EntryContext & { readOnly: true }; expiresAt: number }
);

type Listener = (entry: FamilyEntryHandoff | undefined) => void;

export interface FamilyEntryHost {
  readFamilyEntry(): FamilyEntryHandoff | undefined;
  provideFamilyEntry(entry: FamilyEntryHandoff): void;
  withdrawFamilyEntry(entry: FamilyEntryHandoff): void;
  watchFamilyEntry(listener: Listener): () => void;
}

export function createFamilyEntryHost(): FamilyEntryHost {
  let active: FamilyEntryHandoff | undefined;
  const listeners = new Set<Listener>();
  return {
    readFamilyEntry: () => active,
    provideFamilyEntry(entry) {
      if (entry.kind === 'session'
        && !((entry.source === 'ordinary' && !entry.context.readOnly)
          || (entry.source === 'restricted' && entry.context.readOnly === true))) return;
      active = entry;
      for (const listener of listeners) listener(active);
    },
    withdrawFamilyEntry(entry) {
      if (active !== entry) return;
      active = undefined;
      for (const listener of listeners) listener(undefined);
    },
    watchFamilyEntry(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export function currentFamilyEntryHost(): FamilyEntryHost | undefined {
  if (typeof getApp !== 'function') return undefined;
  const host = getApp<Partial<FamilyEntryHost>>();
  return typeof host?.readFamilyEntry === 'function' && typeof host.watchFamilyEntry === 'function'
    && typeof host.provideFamilyEntry === 'function' && typeof host.withdrawFamilyEntry === 'function'
    ? host as FamilyEntryHost : undefined;
}
