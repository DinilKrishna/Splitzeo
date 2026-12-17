import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { paidCount, type Expense, type Group } from '@splitzeo/shared';
import { useSetPaid } from '../api/hooks';
import { GroupGate } from '../components/GroupGate';
import { DeleteExpense } from '../components/DeleteExpense';
import { Page, PageTitle } from '../components/Layout';
import { NotFound } from './NotFound';
import { formatDate, formatRs } from '../lib/format';
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  btnSm,
  errorText,
  iconLink,
  section,
} from '../components/ui';

function without<T>(obj: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));
}

function Detail({ group, expense }: { group: Group; expense: Expense }) {
  // Pending (unsaved) paid values per member; the counter and outstanding total show saved state.
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedId, setSavedId] = useState<string | null>(null);
  const setPaid = useSetPaid(group.id);
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? 'Unknown';
  const payer = name(expense.payerId);
  const { paid, total } = paidCount(expense);
  const outstanding = expense.shares
    .filter((s) => s.memberId !== expense.payerId && !s.paid)
    .reduce((sum, s) => sum + s.amountPaise, 0);
  const shares = [...expense.shares].sort(
    (a, b) =>
      (group.members.find((m) => m.id === a.memberId)?.position ?? 0) -
      (group.members.find((m) => m.id === b.memberId)?.position ?? 0),
  );

  useEffect(() => {
    if (!savedId) return;
    const t = setTimeout(() => setSavedId(null), 2500);
    return () => clearTimeout(t);
  }, [savedId]);

  const clear = (memberId: string) => {
    setPending((p) => without(p, memberId));
    setErrors((p) => without(p, memberId));
  };

  const toggle = (memberId: string, saved: boolean, next: boolean) => {
    setSavedId(null);
    if (next === saved) clear(memberId);
    else {
      setPending((p) => ({ ...p, [memberId]: next }));
      setErrors((p) => without(p, memberId));
    }
  };

  const save = (memberId: string, next: boolean) => {
    setPaid.mutate(
      { expenseId: expense.id, memberId, paid: next },
      {
        onSuccess: () => {
          clear(memberId);
          setSavedId(memberId);
        },
        onError: (err) =>
          setErrors((e) => ({
            ...e,
            [memberId]: err instanceof Error ? err.message : 'Could not save. Try again.',
          })),
      },
    );
  };

  return (
    <Page>
      <PageTitle
        back={
          <Link to={`/g/${group.id}`} aria-label="Back to group" className={iconLink}>
            <span aria-hidden="true">&larr;</span>
          </Link>
        }
        sub={`Paid by ${payer} · ${formatDate(expense.date)}`}
      >
        {expense.title}
      </PageTitle>
      <main className="grid gap-4 lg:grid-cols-3">
        <section className={`${section} lg:col-span-1`}>
          <p className="text-3xl font-bold text-espresso">{formatRs(expense.amountPaise)}</p>
          {expense.notes && (
            <p className="mt-3 whitespace-pre-wrap break-words text-cocoa">{expense.notes}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={`/g/${group.id}/expenses/${expense.id}/edit`} className={btnSecondary}>
              Edit
            </Link>
            <DeleteExpense groupId={group.id} expenseId={expense.id} />
          </div>
        </section>
        <section className={`${section} lg:col-span-2`}>
          <table className="w-full text-left">
            <caption className="pb-2 text-left font-semibold text-espresso">Shares</caption>
            <thead className="text-sm text-muted">
              <tr>
                <th scope="col" className="py-1">
                  Member
                </th>
                <th scope="col" className="py-1 text-right">
                  Share
                </th>
                <th scope="col" className="py-1 text-right">
                  Paid
                </th>
              </tr>
            </thead>
            <tbody>
              {shares.map((s) => {
                const isPayer = s.memberId === expense.payerId;
                const checked = isPayer || (pending[s.memberId] ?? s.paid);
                const isPending = s.memberId in pending;
                const who = name(s.memberId);
                return (
                  <tr key={s.memberId} className="odd:bg-page">
                    <td className="rounded-l-2xl py-1 pl-3 break-words">{who}</td>
                    <td className="py-1 text-right whitespace-nowrap">{formatRs(s.amountPaise)}</td>
                    <td className="rounded-r-2xl py-1 pr-3">
                      <div className="flex items-center justify-end gap-1 sm:gap-2">
                        {savedId === s.memberId && (
                          <span role="status" className="text-sm font-medium text-success">
                            Saved
                          </span>
                        )}
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="size-5 accent-cocoa"
                            checked={checked}
                            disabled={isPayer}
                            aria-label={isPayer ? undefined : `${who} paid ${payer}`}
                            onChange={(e) => toggle(s.memberId, s.paid, e.target.checked)}
                          />
                          {isPayer && <span>Paid ({payer})</span>}
                        </label>
                        {isPending && (
                          <>
                            <button
                              type="button"
                              className={`${btnPrimary} ${btnSm} !px-3`}
                              aria-label={`Save ${who}`}
                              disabled={setPaid.isPending}
                              onClick={() => save(s.memberId, checked)}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className={`${btnGhost} ${btnSm} !px-2`}
                              aria-label={`Cancel ${who}`}
                              onClick={() => clear(s.memberId)}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                      {errors[s.memberId] && (
                        <p role="alert" className={`${errorText} text-right`}>
                          {errors[s.memberId]}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 font-medium text-espresso">
            {paid} of {total} paid · {formatRs(outstanding)} outstanding
          </p>
        </section>
      </main>
    </Page>
  );
}

export function ExpenseDetailPage() {
  const { groupId = '', expenseId = '' } = useParams();
  return (
    <GroupGate groupId={groupId}>
      {(group) => {
        const expense = group.expenses.find((e) => e.id === expenseId);
        return expense ? (
          <Detail group={group} expense={expense} />
        ) : (
          <NotFound
            title="Expense not found"
            message="This expense does not exist or was deleted."
          />
        );
      }}
    </GroupGate>
  );
}
