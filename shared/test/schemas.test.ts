import { describe, expect, it } from 'vitest';
import {
  MAX_EXPENSE_PAISE,
  createGroupInput,
  expenseInput,
  memberNameInput,
  setPaidInput,
} from '../src';

const base = { title: 'Lunch', amountPaise: 1000, payerId: 'a', date: '2026-01-31', notes: '' };

describe('createGroupInput', () => {
  it('accepts and trims valid input', () => {
    const r = createGroupInput.parse({ name: ' Trip ', members: [' Asha ', 'Ben'] });
    expect(r).toEqual({ name: 'Trip', members: ['Asha', 'Ben'] });
  });

  it('rejects case-insensitive duplicate names, empty and oversized lists', () => {
    expect(createGroupInput.safeParse({ name: 'T', members: ['Asha', 'asha'] }).success).toBe(
      false,
    );
    expect(createGroupInput.safeParse({ name: 'T', members: [] }).success).toBe(false);
    expect(createGroupInput.safeParse({ name: '', members: ['a'] }).success).toBe(false);
    const many = Array.from({ length: 31 }, (_, i) => `m${i}`);
    expect(createGroupInput.safeParse({ name: 'T', members: many }).success).toBe(false);
  });
});

describe('memberNameInput / setPaidInput', () => {
  it('validates member names', () => {
    expect(memberNameInput.safeParse({ name: 'Asha' }).success).toBe(true);
    expect(memberNameInput.safeParse({ name: '   ' }).success).toBe(false);
    expect(memberNameInput.safeParse({ name: 'x'.repeat(41) }).success).toBe(false);
  });

  it('requires a boolean paid flag', () => {
    expect(setPaidInput.safeParse({ paid: true }).success).toBe(true);
    expect(setPaidInput.safeParse({ paid: 'yes' }).success).toBe(false);
  });
});

describe('expenseInput', () => {
  it('accepts an EQUAL expense', () => {
    const r = expenseInput.safeParse({ ...base, splitMode: 'EQUAL', participantIds: ['a', 'b'] });
    expect(r.success).toBe(true);
  });

  it('accepts an ADVANCED expense', () => {
    const r = expenseInput.safeParse({
      ...base,
      splitMode: 'ADVANCED',
      shares: { a: 400, b: 600 },
    });
    expect(r.success).toBe(true);
  });

  it('rejects bad amounts', () => {
    const eq = { ...base, splitMode: 'EQUAL', participantIds: ['a'] };
    expect(expenseInput.safeParse({ ...eq, amountPaise: 0 }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, amountPaise: 10.5 }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, amountPaise: MAX_EXPENSE_PAISE + 1 }).success).toBe(
      false,
    );
    expect(expenseInput.safeParse({ ...eq, amountPaise: MAX_EXPENSE_PAISE }).success).toBe(true);
  });

  it('rejects bad dates, long fields and empty participants', () => {
    const eq = { ...base, splitMode: 'EQUAL', participantIds: ['a'] };
    expect(expenseInput.safeParse({ ...eq, date: '2026-02-30' }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, date: '31/01/2026' }).success).toBe(false);
  });

  it('rejects expense dates in the future, allowing one day of timezone slack', () => {
    const eq = { title: 'Lunch', amountPaise: 1000, payerId: 'a', participantIds: ['a'], splitMode: 'EQUAL' as const, notes: '' };
    const day = (offsetDays: number) =>
      new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
    expect(expenseInput.safeParse({ ...eq, date: day(0) }).success).toBe(true);
    expect(expenseInput.safeParse({ ...eq, date: day(1) }).success).toBe(true);
    expect(expenseInput.safeParse({ ...eq, date: day(3) }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, date: '2030-01-15' }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, title: '' }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, notes: 'x'.repeat(501) }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, participantIds: [] }).success).toBe(false);
    expect(expenseInput.safeParse({ ...eq, participantIds: ['a', 'a'] }).success).toBe(false);
  });

  it('rejects unknown split modes and invalid advanced shares', () => {
    expect(expenseInput.safeParse({ ...base, splitMode: 'PCT', shares: {} }).success).toBe(false);
    expect(expenseInput.safeParse({ ...base, splitMode: 'ADVANCED', shares: {} }).success).toBe(
      false,
    );
    expect(
      expenseInput.safeParse({ ...base, splitMode: 'ADVANCED', shares: { a: 0 } }).success,
    ).toBe(false);
  });

  it('defaults notes to an empty string', () => {
    const rest: Partial<typeof base> = { ...base };
    delete rest.notes;
    const r = expenseInput.parse({ ...rest, splitMode: 'EQUAL', participantIds: ['a'] });
    expect(r.notes).toBe('');
  });
});
