import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  expenseStatus,
  filterExpenses,
  paidCount,
  tabTotals,
  type ExpenseFilter,
  type Group,
} from '@splitzeo/shared';
import { formatDate, formatRs } from '../lib/format';
import { badgeSuccess, badgeWarn, btnPrimary } from './ui';

const FILTERS: { id: ExpenseFilter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'UNPAID', label: 'Unpaid' },
  { id: 'PAID', label: 'Paid' },
];

const EMPTY: Record<ExpenseFilter, string> = {
  ALL: 'No expenses yet. Add the first one to start splitting.',
  UNPAID: 'Nothing unpaid. Everyone is settled up.',
  PAID: 'No fully paid expenses yet.',
};

export function ExpensesTab({ group }: { group: Group }) {
  const [filter, setFilter] = useState<ExpenseFilter>('ALL');
  const totals = useMemo(() => tabTotals(group.expenses), [group.expenses]);
  const visible = useMemo(() => filterExpenses(group.expenses, filter), [group.expenses, filter]);
  const names = useMemo(() => new Map(group.members.map((m) => [m.id, m.name])), [group.members]);

  const summary = (id: ExpenseFilter) => {
    if (id === 'UNPAID') {
      return `${totals.UNPAID.count} · ${formatRs(totals.UNPAID.outstandingPaise)}`;
    }
    return `${totals[id].count} · ${formatRs(totals[id].sumPaise)}`;
  };

  return (
    <div className="space-y-4">
      <Link to={`/g/${group.id}/expenses/new`} className={`${btnPrimary} w-full sm:w-auto`}>
        Add expense
      </Link>
      <div role="group" aria-label="Filter expenses" className="grid grid-cols-3 gap-2 sm:gap-3">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-2xl px-3 py-2 text-left leading-snug transition-colors ${
              filter === f.id
                ? 'bg-peach text-espresso shadow-sm'
                : 'bg-tint text-cocoa hover:bg-peach/60'
            }`}
          >
            <span className="text-sm font-semibold">{f.label}</span>
            <span className="text-xs">{summary(f.id)}</span>
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="rounded-3xl bg-surface p-8 text-center text-muted shadow-md">
          {EMPTY[filter]}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((e) => {
            const settled = expenseStatus(e) === 'PAID';
            const { paid, total } = paidCount(e);
            return (
              <li key={e.id}>
                <Link
                  to={`/g/${group.id}/expenses/${e.id}`}
                  className="flex min-h-11 items-center gap-3 rounded-3xl bg-surface p-4 shadow-md transition-colors hover:bg-tint"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-semibold text-espresso">{e.title}</span>
                    <span className="block text-sm text-muted">
                      Paid by {names.get(e.payerId) ?? 'Unknown'} · {formatDate(e.date)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold text-espresso">
                      {formatRs(e.amountPaise)}
                    </span>
                    <span className={`mt-1 ${settled ? badgeSuccess : badgeWarn}`}>
                      {settled ? 'Settled' : `${paid}/${total} paid`}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
