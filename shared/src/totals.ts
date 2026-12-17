import { expenseStatus } from './status';
import type { Expense, ExpenseFilter, Member, Paise } from './types';

export interface MemberTotals {
  memberId: string;
  totalPaidPaise: Paise;
  totalSharePaise: Paise;
  owesUnpaidPaise: Paise;
  owedUnpaidPaise: Paise;
}

export function computeMemberTotals(expenses: Expense[], members: Member[]): MemberTotals[] {
  const map = new Map<string, MemberTotals>(
    members.map((m) => [
      m.id,
      {
        memberId: m.id,
        totalPaidPaise: 0,
        totalSharePaise: 0,
        owesUnpaidPaise: 0,
        owedUnpaidPaise: 0,
      },
    ]),
  );
  for (const e of expenses) {
    const payer = map.get(e.payerId);
    if (payer) payer.totalPaidPaise += e.amountPaise;
    for (const s of e.shares) {
      const t = map.get(s.memberId);
      if (t) t.totalSharePaise += s.amountPaise;
      if (s.memberId === e.payerId || s.paid) continue;
      if (t) t.owesUnpaidPaise += s.amountPaise;
      if (payer) payer.owedUnpaidPaise += s.amountPaise;
    }
  }
  return members.map((m) => map.get(m.id) as MemberTotals);
}

function outstanding(e: Expense): Paise {
  let sum = 0;
  for (const s of e.shares) if (s.memberId !== e.payerId && !s.paid) sum += s.amountPaise;
  return sum;
}

export function computeGroupTotals(expenses: Expense[]): { all: Paise; unpaidOutstanding: Paise } {
  let all = 0;
  let unpaidOutstanding = 0;
  for (const e of expenses) {
    all += e.amountPaise;
    unpaidOutstanding += outstanding(e);
  }
  return { all, unpaidOutstanding };
}

export function filterExpenses(expenses: Expense[], filter: ExpenseFilter): Expense[] {
  if (filter === 'ALL') return expenses;
  return expenses.filter((e) => expenseStatus(e) === filter);
}

export interface TabTotals {
  ALL: { count: number; sumPaise: Paise };
  UNPAID: { count: number; sumPaise: Paise; outstandingPaise: Paise };
  PAID: { count: number; sumPaise: Paise };
}

export function tabTotals(expenses: Expense[]): TabTotals {
  const t: TabTotals = {
    ALL: { count: 0, sumPaise: 0 },
    UNPAID: { count: 0, sumPaise: 0, outstandingPaise: 0 },
    PAID: { count: 0, sumPaise: 0 },
  };
  for (const e of expenses) {
    t.ALL.count++;
    t.ALL.sumPaise += e.amountPaise;
    if (expenseStatus(e) === 'UNPAID') {
      t.UNPAID.count++;
      t.UNPAID.sumPaise += e.amountPaise;
      t.UNPAID.outstandingPaise += outstanding(e);
    } else {
      t.PAID.count++;
      t.PAID.sumPaise += e.amountPaise;
    }
  }
  return t;
}
