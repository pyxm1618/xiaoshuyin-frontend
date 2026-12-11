import type { AuthorisedReadContext } from '../family-entry/journey';

type FreshStatementText = { caseId: string; concern: string; purpose: string };
const foreground = new WeakMap<AuthorisedReadContext, FreshStatementText>();

export function rememberFreshInitialStatement(context: AuthorisedReadContext, statement: FreshStatementText): void {
  foreground.set(context, statement);
}

export function readFreshInitialStatement(context: AuthorisedReadContext, caseId: string): FreshStatementText | undefined {
  const statement = foreground.get(context);
  return statement?.caseId === caseId ? statement : undefined;
}

export function forgetFreshInitialStatement(context?: AuthorisedReadContext): void {
  if (context) foreground.delete(context);
}
