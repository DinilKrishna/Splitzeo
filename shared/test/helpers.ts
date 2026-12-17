import type { Expense, Member, Share } from '../src';

export const NOW = '2026-01-01T00:00:00.000Z';

export function makeMembers(names: string[]): Member[] {
  return names.map((name, position) => ({ id: name, name, position }));
}

export function makeExpense(
  payerId: string,
  shares: Array<[string, number, boolean?]>,
  overrides: Partial<Expense> = {},
): Expense {
  const list: Share[] = shares.map(([memberId, amountPaise, paid]) => ({
    memberId,
    amountPaise,
    paid: paid ?? memberId === payerId,
    paidAt: paid ? NOW : null,
  }));
  return {
    id: 'e1',
    title: 'Dinner',
    amountPaise: list.reduce((a, s) => a + s.amountPaise, 0),
    payerId,
    splitMode: 'EQUAL',
    date: '2026-01-01',
    notes: '',
    createdAt: NOW,
    shares: list,
    ...overrides,
  };
}
