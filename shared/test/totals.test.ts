import { describe, expect, it } from 'vitest';
import { computeGroupTotals, computeMemberTotals, filterExpenses, tabTotals } from '../src';
import { makeExpense, makeMembers } from './helpers';

const members = makeMembers(['a', 'b', 'c']);
const e1 = makeExpense(
  'a',
  [
    ['a', 400],
    ['b', 300, true],
    ['c', 300, false],
  ],
  { id: 'e1' },
);
const e2 = makeExpense(
  'b',
  [
    ['a', 500, false],
    ['b', 500],
  ],
  { id: 'e2' },
);
const e3 = makeExpense('c', [['c', 200]], { id: 'e3' });
const all = [e1, e2, e3];

describe('computeMemberTotals', () => {
  it('computes paid, share and unpaid amounts per member in member order', () => {
    expect(computeMemberTotals(all, members)).toEqual([
      {
        memberId: 'a',
        totalPaidPaise: 1000,
        totalSharePaise: 900,
        owesUnpaidPaise: 500,
        owedUnpaidPaise: 300,
      },
      {
        memberId: 'b',
        totalPaidPaise: 1000,
        totalSharePaise: 800,
        owesUnpaidPaise: 0,
        owedUnpaidPaise: 500,
      },
      {
        memberId: 'c',
        totalPaidPaise: 200,
        totalSharePaise: 500,
        owesUnpaidPaise: 300,
        owedUnpaidPaise: 0,
      },
    ]);
  });

  it('returns zeroed rows without expenses', () => {
    expect(computeMemberTotals([], members)).toHaveLength(3);
    expect(computeMemberTotals([], members)[0]).toMatchObject({
      totalPaidPaise: 0,
      owesUnpaidPaise: 0,
    });
  });
});

describe('group totals and tabs', () => {
  it('computes group totals', () => {
    expect(computeGroupTotals(all)).toEqual({ all: 2200, unpaidOutstanding: 800 });
    expect(computeGroupTotals([])).toEqual({ all: 0, unpaidOutstanding: 0 });
  });

  it('filters expenses by status', () => {
    expect(filterExpenses(all, 'ALL')).toEqual(all);
    expect(filterExpenses(all, 'UNPAID').map((e) => e.id)).toEqual(['e1', 'e2']);
    expect(filterExpenses(all, 'PAID').map((e) => e.id)).toEqual(['e3']);
  });

  it('computes tab counts and sums', () => {
    expect(tabTotals(all)).toEqual({
      ALL: { count: 3, sumPaise: 2200 },
      UNPAID: { count: 2, sumPaise: 2000, outstandingPaise: 800 },
      PAID: { count: 1, sumPaise: 200 },
    });
  });
});
