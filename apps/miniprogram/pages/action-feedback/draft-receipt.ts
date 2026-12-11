import type { CaseLocator } from '../family-entry/journey';
import type { DraftReceipt, PlanningContext } from './planning';

// Ordinary navigation keeps the same trusted context object without storing its credentials here.
const sessions = new WeakMap<PlanningContext, symbol>();
let active: { session: symbol; subject: string; receipt?: DraftReceipt } | undefined;

export function clearCaregiverPlanReceipt(): void {
  if (active) delete active.receipt;
  active = undefined;
}

export function bindCaregiverPlanReceipt(context: PlanningContext, locator: CaseLocator) {
  const session = sessions.get(context) ?? Symbol();
  sessions.set(context, session);
  const subject = JSON.stringify([context.accountId, context.personId, context.familyId, locator.caseId]);
  if (active?.session !== session || active.subject !== subject) clearCaregiverPlanReceipt();
  const slot = active ?? { session, subject };
  active = slot;
  return {
    get current(): boolean { return active === slot; },
    get receipt(): DraftReceipt | undefined { return active === slot ? slot.receipt : undefined; },
    save(receipt: DraftReceipt): void { if (active === slot) slot.receipt = receipt; },
    forget(receipt: DraftReceipt): void { if (active === slot && slot.receipt === receipt) delete slot.receipt; },
  };
}
