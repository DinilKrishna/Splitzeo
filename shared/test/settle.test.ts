import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeSettleUp } from '../src';
import { makeMembers } from './helpers';

const members = makeMembers(['a', 'b', 'c', 'd', 'e']);

describe('computeSettleUp', () => {
  it('returns nothing when everyone is settled', () => {
    expect(computeSettleUp({}, members)).toEqual([]);
    expect(computeSettleUp({ a: 0, b: 0 }, members)).toEqual([]);
  });

  it('settles two people with one transfer', () => {
    expect(computeSettleUp({ a: 500, b: -500 }, members)).toEqual([
      { fromMemberId: 'b', toMemberId: 'a', amountPaise: 500 },
    ]);
  });

  it('settles a chain greedily', () => {
    expect(computeSettleUp({ a: 700, b: 300, c: -600, d: -400 }, members)).toEqual([
      { fromMemberId: 'c', toMemberId: 'a', amountPaise: 600 },
      { fromMemberId: 'd', toMemberId: 'a', amountPaise: 100 },
      { fromMemberId: 'd', toMemberId: 'b', amountPaise: 300 },
    ]);
  });

  it('breaks ties by member position', () => {
    expect(computeSettleUp({ a: -100, b: -100, c: 200 }, members)).toEqual([
      { fromMemberId: 'a', toMemberId: 'c', amountPaise: 100 },
      { fromMemberId: 'b', toMemberId: 'c', amountPaise: 100 },
    ]);
  });

  it('is deterministic regardless of balance key order', () => {
    const one = computeSettleUp({ a: 300, b: -100, c: -200 }, members);
    const two = computeSettleUp({ c: -200, b: -100, a: 300 }, members);
    expect(two).toEqual(one);
  });

  it('uses at most n-1 transfers and zeroes balances (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -100000, max: 100000 }), { minLength: 5, maxLength: 5 }),
        (raw) => {
          const adjusted = [...raw];
          adjusted[4] = (adjusted[4] ?? 0) - raw.reduce((a, b) => a + b, 0);
          const balances = Object.fromEntries(members.map((m, i) => [m.id, adjusted[i] as number]));
          const transfers = computeSettleUp(balances, members);
          expect(transfers.length).toBeLessThanOrEqual(members.length - 1);
          const after = { ...balances };
          for (const t of transfers) {
            expect(t.amountPaise).toBeGreaterThan(0);
            after[t.fromMemberId]! += t.amountPaise;
            after[t.toMemberId]! -= t.amountPaise;
          }
          expect(Object.values(after).every((v) => v === 0)).toBe(true);
        },
      ),
    );
  });
});
