import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { paidCount, type Expense, type Group } from '@splitzeo/shared';
import { useSetPaid } from '../api/hooks';
import { GroupGate } from '../components/GroupGate';
import { DeleteExpense } from '../components/DeleteExpense';
import { Page } from '../components/Layout';
import { NotFound } from './NotFound';
import { formatDate, formatRs } from '../lib/format';
import { btnSecondary, iconLink } from '../components/ui';

function Detail({ group, expense }: { group: Group; expense: Expense }) {
  const [toast, setToast] = useState<string | null>(null);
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

  const toggle = (memberId: string, next: boolean) => {
    setToast(null);
    setPaid.mutate(
      { expenseId: expense.id, memberId, paid: next },
      {
        onError: () =>
          setToast(`Could not update ${name(memberId)}'s payment. The change was reverted.`),
      },
    );
  };

  return (
    <Page>
      <header className="flex items-center gap-2 p-3">
        <Link to={`/g/${group.id}`} aria-label="Back to group" className={iconLink}>
          <span aria-hidden="true">&larr;</span>
        </Link>
        <h1 className="flex-1 break-words text-lg font-bold">{expense.title}</h1>
      </header>
      <main className="p-4">
        <p className="text-2xl font-bold">{formatRs(expense.amountPaise)}</p>
        <p className="text-muted">
          Paid by {payer} · {formatDate(expense.date)}
        </p>
        {expense.notes && (
          <p className="mt-3 whitespace-pre-wrap break-words text-cocoa">{expense.notes}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={`/g/${group.id}/expenses/${expense.id}/edit`} className={btnSecondary}>
            Edit
          </Link>
          <DeleteExpense groupId={group.id} expenseId={expense.id} />
        </div>
        {toast && (
          <p role="alert" className="mt-4 rounded-2xl bg-danger-bg p-3 font-medium text-danger">
            {toast}
          </p>
        )}
        <table className="mt-4 w-full text-left">
          <caption className="pb-2 text-left font-semibold">Shares</caption>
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
              return (
                <tr key={s.memberId} className="odd:bg-page">
                  <td className="py-1 break-words">{name(s.memberId)}</td>
                  <td className="py-1 text-right">{formatRs(s.amountPaise)}</td>
                  <td className="py-1">
                    <label className="flex min-h-11 items-center justify-end gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-5 accent-cocoa"
                        checked={isPayer || s.paid}
                        disabled={isPayer}
                        aria-label={isPayer ? undefined : `${name(s.memberId)} paid ${payer}`}
                        onChange={(e) => toggle(s.memberId, e.target.checked)}
                      />
                      {isPayer && <span>Paid ({payer})</span>}
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 font-medium">
          {paid} of {total} paid · {formatRs(outstanding)} outstanding
        </p>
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
