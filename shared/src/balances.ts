import type { Expense, Member, Paise } from './types';

/** Net balance per member id: positive = is owed, negative = owes. Only unpaid shares count. */
export function computeBalances(expenses: Expense[], members: Member[]): Record<string, Paise> {
  const bal: Record<string, Paise> = {};
  for (const m of members) bal[m.id] = 0;
  for (const e of expenses) {
    for (const s of e.shares) {
      if (s.memberId === e.payerId || s.paid) continue;
      bal[e.payerId] = (bal[e.payerId] ?? 0) + s.amountPaise;
      bal[s.memberId] = (bal[s.memberId] ?? 0) - s.amountPaise;
    }
  }
  return bal;
}
