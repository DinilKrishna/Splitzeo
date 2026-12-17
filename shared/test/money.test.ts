import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { formatRs, formatRupeesInput, parseRupees } from '../src';

describe('parseRupees', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12.50', 1250],
    ['0.05', 5],
    ['0', 0],
    ['007.10', 710],
    [' 1,234.50 ', 123450],
    ['Rs 1,00,000', 10000000],
    ['rs5', 500],
    ['Rs. 5', 500],
  ])('parses %j', (input, expected) => {
    expect(parseRupees(input)).toBe(expected);
  });

  it.each(['', '  ', '-5', '1.234', '.5', '5.', '1e3', 'abc', '1.2.3', '1 000', 'Rs', '--1'])(
    'rejects %j',
    (input) => {
      expect(parseRupees(input)).toBeNull();
    },
  );

  it('rejects values beyond the safe integer range', () => {
    expect(parseRupees('99999999999999999999')).toBeNull();
  });
});

describe('formatRs', () => {
  it.each([
    [0, 'Rs 0.00'],
    [5, 'Rs 0.05'],
    [123450, 'Rs 1,234.50'],
    [12345600, 'Rs 1,23,456.00'],
    [100000000, 'Rs 10,00,000.00'],
    [-500, '-Rs 5.00'],
  ])('formats %i as %s', (paise, expected) => {
    expect(formatRs(paise)).toBe(expected);
  });

  it('adds a plus sign for positive values when signed', () => {
    expect(formatRs(500, { signed: true })).toBe('+Rs 5.00');
    expect(formatRs(-500, { signed: true })).toBe('-Rs 5.00');
    expect(formatRs(0, { signed: true })).toBe('Rs 0.00');
  });
});

describe('formatRupeesInput', () => {
  it('formats plain two-decimal values', () => {
    expect(formatRupeesInput(1250)).toBe('12.50');
    expect(formatRupeesInput(5)).toBe('0.05');
    expect(formatRupeesInput(123456700)).toBe('1234567.00');
  });
});

describe('round trip', () => {
  it('parse(formatRupeesInput(p)) === p', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000_000 }), (p) => {
        expect(parseRupees(formatRupeesInput(p))).toBe(p);
      }),
    );
  });

  it('parse(formatRs(p)) === p', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000_000 }), (p) => {
        expect(parseRupees(formatRs(p))).toBe(p);
      }),
    );
  });
});
