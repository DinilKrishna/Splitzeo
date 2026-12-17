import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeBalances, expenseStatus } from '../src';
import { makeExpense, makeMembers } from './helpers';

const members = makeMembers(['a', 'b', 'c', 'd', 'e']);
const split = (paid: string[] = []) =>
  makeExpense(
    'a',
    members.map((m): [string, number, boolean?] => [m.id, 500, paid.includes(m.id) || undefined]),
  );

describe('computeBalances', () => {
  it('a pays 2500 among five', () => {
    expect(computeBalances([split()], members)).toEqual({
      a: 2000,
      b: -500,
      c: -500,
      d: -500,
      e: -500,
    });
  });

  it('reduces when a member is marked paid', () => {
    expect(computeBalances([split(['c'])], members)).toEqual({
      a: 1500,
      b: -500,
      c: 0,
      d: -500,
      e: -500,
    });
  });

  it('handles a payer who is not a participant', () => {
    const e = makeExpense('a', [
      ['b', 300],
      ['c', 700],
    ]);
    expect(computeBalances([e], members)).toMatchObject({ a: 1000, b: -300, c: -700, d: 0, e: 0 });
  });

  it('gives zero balances and PAID status for a payer-only expense', () => {
    const e = makeExpense('a', [['a', 1000]]);
    expect(expenseStatus(e)).toBe('PAID');
    expect(Object.values(computeBalances([e], members)).every((v) => v === 0)).toBe(true);
  });

  it('includes every member even without expenses', () => {
    expect(computeBalances([], members)).toEqual({ a: 0, b: 0, c: 0, d: 0, e: 0 });
  });

  it('always sums to zero (property)', () => {
    const ids = members.map((m) => m.id);
    const share = fc.record({
      memberId: fc.constantFrom(...ids),
      amount: fc.integer({ min: 1, max: 100000 }),
      paid: fc.boolean(),
    });
    const expense = fc.record({
      payer: fc.constantFrom(...ids),
      shares: fc.array(share, { maxLength: 8 }),
    });
    fc.assert(
      fc.property(fc.array(expense, { maxLength: 10 }), (list) => {
        const expenses = list.map((x) => {
          const seen = new Set<string>();
          const shares = x.shares
            .filter((s) => !seen.has(s.memberId) && seen.add(s.memberId))
            .map((s): [string, number, boolean] => [s.memberId, s.amount, s.paid]);
          return makeExpense(x.payer, shares);
        });
        const total = Object.values(computeBalances(expenses, members)).reduce((a, b) => a + b, 0);
        expect(total).toBe(0);
      }),
    );
  });
});
