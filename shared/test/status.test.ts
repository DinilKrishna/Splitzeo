import { describe, expect, it } from 'vitest';
import { expenseStatus, isShareSettled, paidCount } from '../src';
import { makeExpense } from './helpers';

describe('status', () => {
  const e = makeExpense('a', [
    ['a', 500],
    ['b', 500, true],
    ['c', 500, false],
  ]);

  it('treats the payer share as settled', () => {
    expect(isShareSettled(e, e.shares[0]!)).toBe(true);
    expect(isShareSettled(e, e.shares[2]!)).toBe(false);
  });

  it('is UNPAID while any non-payer share is unpaid', () => {
    expect(expenseStatus(e)).toBe('UNPAID');
  });

  it('is PAID when all non-payer shares are paid', () => {
    expect(
      expenseStatus(
        makeExpense('a', [
          ['a', 500],
          ['b', 500, true],
        ]),
      ),
    ).toBe('PAID');
  });

  it('counts only non-payer shares', () => {
    expect(paidCount(e)).toEqual({ paid: 1, total: 2 });
  });
});
