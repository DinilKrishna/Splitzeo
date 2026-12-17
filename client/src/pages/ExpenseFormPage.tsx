import { Link, useParams } from 'react-router-dom';
import { ExpenseForm } from '../components/ExpenseForm';
import { GroupGate } from '../components/GroupGate';
import { Page } from '../components/Layout';
import { iconLink } from '../components/ui';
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
            <header className="flex items-center gap-2 p-3">
              <Link to={`/g/${group.id}`} aria-label="Back to group" className={iconLink}>
                <span aria-hidden="true">&larr;</span>
              </Link>
              <h1 className="flex-1 text-lg font-bold">
                {expense ? 'Edit expense' : 'New expense'}
              </h1>
            </header>
            {group.members.length === 0 ? (
              <p className="p-6 text-muted">Add a member to the group before adding expenses.</p>
            ) : (
              <main>
                <ExpenseForm group={group} expense={expense} />
              </main>
            )}
          </Page>
        );
      }}
    </GroupGate>
  );
}
