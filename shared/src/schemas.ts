import { z } from 'zod';
import { MAX_EXPENSE_PAISE } from './money';

const memberName = z.string().trim().min(1).max(40);

export const memberNameInput = z.object({ name: memberName });
export const groupNameInput = z.object({ name: z.string().trim().min(1).max(60) });

export const createGroupInput = z.object({
  name: z.string().trim().min(1).max(60),
  members: z
    .array(memberName)
    .min(1)
    .max(30)
    .refine((names) => new Set(names.map((n) => n.toLowerCase())).size === names.length, {
      message: 'Member names must be unique',
    }),
});

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

// Expenses cannot be dated in the future. One day of slack covers users ahead of UTC
// (e.g. India early morning, when UTC is still the previous day).
const isNotFuture = (s: string, now: Date = new Date()) => {
  const maxDay = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return s <= maxDay;
};

const expenseBase = {
  title: z.string().trim().min(1).max(100),
  amountPaise: z.number().int().min(1).max(MAX_EXPENSE_PAISE),
  payerId: z.string().min(1),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isRealDate, { message: 'Invalid date' })
    .refine((s) => isNotFuture(s), { message: 'Date cannot be in the future' }),
  notes: z.string().max(500).default(''),
};

export const expenseInput = z.discriminatedUnion('splitMode', [
  z.object({
    ...expenseBase,
    splitMode: z.literal('EQUAL'),
    participantIds: z
      .array(z.string().min(1))
      .min(1)
      .refine((ids) => new Set(ids).size === ids.length, { message: 'Duplicate participants' }),
  }),
  z.object({
    ...expenseBase,
    splitMode: z.literal('ADVANCED'),
    shares: z
      .record(z.string().min(1), z.number().int().min(1).max(MAX_EXPENSE_PAISE))
      .refine((s) => Object.keys(s).length >= 1, { message: 'At least one share is required' }),
  }),
]);

export const setPaidInput = z.object({ paid: z.boolean() });

export type CreateGroupInput = z.infer<typeof createGroupInput>;
export type MemberNameInput = z.infer<typeof memberNameInput>;
export type ExpenseInput = z.infer<typeof expenseInput>;
export type SetPaidInput = z.infer<typeof setPaidInput>;
