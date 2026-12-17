import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeleteExpense } from '../api/hooks';
import { btnDanger, btnSecondary, errorText } from './ui';

export function DeleteExpense({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  const remove = useDeleteExpense(groupId);

  if (!confirming) {
    return (
      <button type="button" className={btnDanger} onClick={() => setConfirming(true)}>
        Delete
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-label="Confirm delete" className="rounded-2xl bg-danger-bg p-3">
      <p className="font-medium text-espresso">Delete this expense? This cannot be undone.</p>
      {remove.isError && (
        <p role="alert" className={`${errorText} mt-1`}>
          {remove.error.message}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className={btnDanger}
          disabled={remove.isPending}
          onClick={() =>
            remove.mutate(expenseId, {
              onSuccess: () => navigate(`/g/${groupId}`, { replace: true }),
            })
          }
        >
          Confirm delete
        </button>
        <button type="button" className={btnSecondary} onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
