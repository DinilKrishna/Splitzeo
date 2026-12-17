import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  buildShares,
  equalSplit,
  orderByPosition,
  reconcileShares,
  validateAdvanced,
} from '../src';
import { NOW, makeExpense, makeMembers } from './helpers';

describe('equalSplit', () => {
  it('gives the remainder to the first participants', () => {
    const r = equalSplit(1000, ['a', 'b', 'c']);
    expect([r.a, r.b, r.c]).toEqual([334, 333, 333]);
  });

  it('sums exactly to the total (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000_000 }),
        fc.integer({ min: 1, max: 30 }),
        (total, n) => {
          const ids = Array.from({ length: n }, (_, i) => `m${i}`);
          const parts = Object.values(equalSplit(total, ids));
          expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
          expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('throws RangeError on invalid input', () => {
    expect(() => equalSplit(1000, [])).toThrow(RangeError);
    expect(() => equalSplit(0, ['a'])).toThrow(RangeError);
    expect(() => equalSplit(1000, ['a', 'a'])).toThrow(RangeError);
  });
});

describe('validateAdvanced', () => {
  it('accepts an exact split', () => {
    expect(validateAdvanced(1000, { a: 400, b: 600 })).toEqual({ ok: true });
  });

  it('flags empty input', () => {
    expect(validateAdvanced(1000, {})).toMatchObject({ ok: false, code: 'EMPTY' });
  });

  it('flags non-integer shares', () => {
    expect(validateAdvanced(1000, { a: 500.5, b: 499.5 })).toMatchObject({
      ok: false,
      code: 'NON_INTEGER',
    });
  });

  it('flags zero and negative shares', () => {
    expect(validateAdvanced(1000, { a: 0, b: 1000 })).toMatchObject({
      ok: false,
      code: 'NON_POSITIVE',
    });
    expect(validateAdvanced(1000, { a: -5, b: 1005 })).toMatchObject({
      ok: false,
      code: 'NON_POSITIVE',
    });
  });

  it('reports the remaining difference on a sum mismatch', () => {
    expect(validateAdvanced(1000, { a: 300, b: 200 })).toEqual({
      ok: false,
      code: 'SUM_MISMATCH',
      diffPaise: 500,
    });
    expect(validateAdvanced(1000, { a: 800, b: 400 })).toEqual({
      ok: false,
      code: 'SUM_MISMATCH',
      diffPaise: -200,
    });
  });
});

describe('orderByPosition / buildShares', () => {
  const members = makeMembers(['a', 'b', 'c']);

  it('orders ids by member position', () => {
    expect(orderByPosition(['c', 'a'], members)).toEqual(['a', 'c']);
  });

  it('builds equal shares in position order', () => {
    expect(buildShares('EQUAL', 1000, { participantIds: ['c', 'a', 'b'] }, members)).toEqual([
      { memberId: 'a', amountPaise: 334 },
      { memberId: 'b', amountPaise: 333 },
      { memberId: 'c', amountPaise: 333 },
    ]);
  });

  it('builds advanced shares and validates them', () => {
    expect(buildShares('ADVANCED', 1000, { amounts: { b: 700, a: 300 } }, members)).toEqual([
      { memberId: 'a', amountPaise: 300 },
      { memberId: 'b', amountPaise: 700 },
    ]);
    expect(() => buildShares('ADVANCED', 1000, { amounts: { a: 1 } }, members)).toThrow(RangeError);
  });

  it('rejects unknown members and mismatched input', () => {
    expect(() => buildShares('EQUAL', 1000, { participantIds: ['zz'] }, members)).toThrow(
      RangeError,
    );
    expect(() => buildShares('EQUAL', 1000, { participantIds: ['a', 'a'] }, members)).toThrow(
      RangeError,
    );
    expect(() => buildShares('EQUAL', 1000, { amounts: { a: 1000 } }, members)).toThrow(RangeError);
    expect(() => buildShares('ADVANCED', 1000, { amounts: { zz: 1000 } }, members)).toThrow(
      RangeError,
    );
  });
});

describe('reconcileShares', () => {
  const LATER = '2026-02-02T00:00:00.000Z';
  const paidC = makeExpense('a', [
    ['a', 334],
    ['b', 333, false],
    ['c', 333, true],
  ]);
  const nextSame = {
    payerId: 'a',
    shares: [
      { memberId: 'a', amountPaise: 334 },
      { memberId: 'b', amountPaise: 333 },
      { memberId: 'c', amountPaise: 333 },
    ],
  };

  it('creates all non-payer shares unpaid for a new expense', () => {
    const out = reconcileShares(null, nextSame, LATER);
    expect(out.find((s) => s.memberId === 'b')).toMatchObject({ paid: false, paidAt: null });
    expect(out.find((s) => s.memberId === 'c')).toMatchObject({ paid: false, paidAt: null });
  });

  it('keeps flags when only non-share fields change', () => {
    const out = reconcileShares(paidC, nextSame, LATER);
    expect(out.find((s) => s.memberId === 'c')).toMatchObject({ paid: true, paidAt: NOW });
    expect(out.find((s) => s.memberId === 'b')).toMatchObject({ paid: false, paidAt: null });
  });

  it('resets only shares whose amount changed (1000 -> 1001 among 3)', () => {
    const out = reconcileShares(
      paidC,
      {
        payerId: 'a',
        shares: [
          { memberId: 'a', amountPaise: 334 },
          { memberId: 'b', amountPaise: 334 },
          { memberId: 'c', amountPaise: 333 },
        ],
      },
      LATER,
    );
    expect(out.find((s) => s.memberId === 'c')).toMatchObject({ paid: true, paidAt: NOW });
    expect(out.find((s) => s.memberId === 'b')).toMatchObject({ paid: false });
  });

  it('resets every non-payer share when the payer changes', () => {
    const out = reconcileShares(
      paidC,
      {
        payerId: 'b',
        shares: [
          { memberId: 'a', amountPaise: 334 },
          { memberId: 'b', amountPaise: 333 },
          { memberId: 'c', amountPaise: 333 },
        ],
      },
      LATER,
    );
    expect(out.find((s) => s.memberId === 'a')).toMatchObject({ paid: false, paidAt: null });
    expect(out.find((s) => s.memberId === 'c')).toMatchObject({ paid: false, paidAt: null });
    expect(out.find((s) => s.memberId === 'b')).toMatchObject({ paid: true });
  });

  it('adds new participants unpaid and drops removed ones', () => {
    const out = reconcileShares(
      paidC,
      {
        payerId: 'a',
        shares: [
          { memberId: 'a', amountPaise: 250 },
          { memberId: 'c', amountPaise: 333 },
          { memberId: 'd', amountPaise: 250 },
        ],
      },
      LATER,
    );
    expect(out.map((s) => s.memberId)).toEqual(['a', 'c', 'd']);
    expect(out.find((s) => s.memberId === 'c')).toMatchObject({ paid: true });
    expect(out.find((s) => s.memberId === 'd')).toMatchObject({ paid: false, paidAt: null });
  });

  it('keeps flags on untouched shares in an advanced single edit', () => {
    const prev = makeExpense(
      'a',
      [
        ['a', 100],
        ['b', 300, true],
        ['c', 600, true],
      ],
      { splitMode: 'ADVANCED' },
    );
    const out = reconcileShares(
      prev,
      {
        payerId: 'a',
        shares: [
          { memberId: 'a', amountPaise: 100 },
          { memberId: 'b', amountPaise: 300 },
          { memberId: 'c', amountPaise: 700 },
        ],
      },
      LATER,
    );
    expect(out.find((s) => s.memberId === 'b')).toMatchObject({ paid: true, paidAt: NOW });
    expect(out.find((s) => s.memberId === 'c')).toMatchObject({ paid: false, paidAt: null });
  });

  it('always marks the payer share paid', () => {
    const fresh = reconcileShares(null, nextSame, LATER);
    expect(fresh.find((s) => s.memberId === 'a')?.paid).toBe(true);
    const changedPayer = reconcileShares(
      makeExpense('b', [
        ['a', 100, false],
        ['b', 100],
      ]),
      {
        payerId: 'a',
        shares: [
          { memberId: 'a', amountPaise: 100 },
          { memberId: 'b', amountPaise: 100 },
        ],
      },
      LATER,
    );
    expect(changedPayer.find((s) => s.memberId === 'a')?.paid).toBe(true);
  });
});
