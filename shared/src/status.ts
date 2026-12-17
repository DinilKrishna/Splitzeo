import type { Expense, ExpenseStatus, Share } from './types';

export function isShareSettled(e: Expense, s: Share): boolean {
  return s.memberId === e.payerId || s.paid;
}

export function expenseStatus(e: Expense): ExpenseStatus {
  return e.shares.some((s) => !isShareSettled(e, s)) ? 'UNPAID' : 'PAID';
}

/** Counts over non-payer shares only. */
export function paidCount(e: Expense): { paid: number; total: number } {
  let paid = 0;
  let total = 0;
  for (const s of e.shares) {
    if (s.memberId === e.payerId) continue;
    total++;
    if (s.paid) paid++;
  }
  return { paid, total };
}
