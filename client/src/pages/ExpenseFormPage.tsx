import { Link, useParams } from 'react-router-dom';
import { ExpenseForm } from '../components/ExpenseForm';
import { GroupGate } from '../components/GroupGate';
import { Page, PageTitle } from '../components/Layout';
import { iconLink, section } from '../components/ui';
import { NotFound } from './NotFound';

export function ExpenseFormPage({ mode }: { mode: 'new' | 'edit' }) {
  const { groupId = '', expenseId = '' } = useParams();
  return (
    <GroupGate groupId={groupId}>
      {(group) => {
        const expense =
          mode === 'edit' ? group.expenses.find((e) => e.id === expenseId) : undefined;
        if (mode === 'edit' && !expense) {
          return (
            <NotFound
              title="Expense not found"
              message="This expense does not exist or was deleted."
            />
          );
        }
        return (
          <Page>
            <PageTitle
              back={
                <Link to={`/g/${group.id}`} aria-label="Back to group" className={iconLink}>
                  <span aria-hidden="true">&larr;</span>
                </Link>
              }
            >
              {expense ? 'Edit expense' : 'New expense'}
            </PageTitle>
            {group.members.length === 0 ? (
              <p className="rounded-3xl bg-surface p-6 text-muted shadow-md">
                Add a member to the group before adding expenses.
              </p>
            ) : (
              <main className={`${section} mx-auto max-w-3xl`}>
                <ExpenseForm group={group} expense={expense} />
              </main>
            )}
          </Page>
        );
      }}
    </GroupGate>
  );
}
