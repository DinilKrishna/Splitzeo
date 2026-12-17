import type { Prisma } from '@prisma/client';
import type { Expense, Group, Member } from '@splitzeo/shared';

export const expenseInclude = { shares: true } satisfies Prisma.ExpenseInclude;
export const groupInclude = {
  members: { orderBy: { position: 'asc' } },
  expenses: { include: expenseInclude, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
} satisfies Prisma.GroupInclude;

type DbExpense = Prisma.ExpenseGetPayload<{ include: typeof expenseInclude }>;
type DbGroup = Prisma.GroupGetPayload<{ include: typeof groupInclude }>;

export const serializeMember = (m: { id: string; name: string; position: number }): Member => ({
  id: m.id,
  name: m.name,
  position: m.position,
});

export function serializeExpense(e: DbExpense, positions: Map<string, number>): Expense {
  const shares = [...e.shares].sort(
    (a, b) => (positions.get(a.memberId) ?? 0) - (positions.get(b.memberId) ?? 0),
  );
  return {
    id: e.id,
    title: e.title,
    amountPaise: e.amountPaise,
    payerId: e.payerId,
    splitMode: e.splitMode as Expense['splitMode'],
    date: e.date.toISOString().slice(0, 10),
    notes: e.notes,
    createdAt: e.createdAt.toISOString(),
    shares: shares.map((s) => ({
      memberId: s.memberId,
      amountPaise: s.amountPaise,
      paid: s.paid,
      paidAt: s.paidAt ? s.paidAt.toISOString() : null,
    })),
  };
}

export function serializeGroup(g: DbGroup): Group {
  const positions = new Map(g.members.map((m) => [m.id, m.position]));
  return {
    id: g.id,
    name: g.name,
    createdAt: g.createdAt.toISOString(),
    members: g.members.map(serializeMember),
    expenses: g.expenses.map((e) => serializeExpense(e, positions)),
  };
}
