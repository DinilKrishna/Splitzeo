import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MAX_EXPENSE_PAISE,
  equalSplit,
  orderByPosition,
  parseRupees,
  reconcileShares,
  type Expense,
  type ExpenseInput,
  type Group,
  type ShareAmount,
  type SplitMode,
} from '@splitzeo/shared';
import { ApiError } from '../api/client';
import { useCreateExpense, useUpdateExpense } from '../api/hooks';
import { formatRs, formatRupeesInput } from '../lib/format';
import { DeleteExpense } from './DeleteExpense';
import { btnPrimary, btnSecondary, errorText, inputCls } from './ui';

function today(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const FIELD_KEYS: Record<string, string> = {
  title: 'title',
  amountPaise: 'amount',
  payerId: 'payer',
  date: 'date',
  notes: 'notes',
  participantIds: 'split',
  shares: 'split',
};

function fieldMessage(raw: string): string {
  return raw === 'EQUAL_TOTAL_TOO_SMALL' ? 'Amount must be at least 1 paisa per person.' : raw;
}

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? (
    <p id={id} role="alert" className={`${errorText} mt-1`}>
      {text}
    </p>
  ) : null;
}

export function ExpenseForm({ group, expense }: { group: Group; expense?: Expense }) {
  const navigate = useNavigate();
  const create = useCreateExpense(group.id);
  const update = useUpdateExpense(group.id);
  const members = group.members;

  const [title, setTitle] = useState(expense?.title ?? '');
  const [amount, setAmount] = useState(expense ? formatRupeesInput(expense.amountPaise) : '');
  const [payerId, setPayerId] = useState(expense?.payerId ?? members[0]?.id ?? '');
  const [date, setDate] = useState(expense?.date ?? today());
  const [notes, setNotes] = useState(expense?.notes ?? '');
  const [mode, setMode] = useState<SplitMode>(expense?.splitMode ?? 'EQUAL');
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(expense ? expense.shares.map((s) => s.memberId) : members.map((m) => m.id)),
  );
  const [advAmounts, setAdvAmounts] = useState<Record<string, string>>(() =>
    expense?.splitMode === 'ADVANCED'
      ? Object.fromEntries(
          expense.shares.map((s) => [s.memberId, formatRupeesInput(s.amountPaise)]),
        )
      : {},
  );
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const total = parseRupees(amount);
  const totalValid = total !== null && total >= 1 && total <= MAX_EXPENSE_PAISE;
  const participants = useMemo(() => orderByPosition(selected, members), [selected, members]);

  const amountError =
    amount.trim() !== '' && !totalValid
      ? total !== null && total > MAX_EXPENSE_PAISE
        ? `Amount cannot be more than ${formatRs(MAX_EXPENSE_PAISE)}.`
        : 'Enter an amount like 250 or 250.50 (up to 2 decimals).'
      : undefined;

  // Resulting shares for the current inputs, or null when the split is not valid yet.
  const split = useMemo(() => {
    let shares: ShareAmount[] | null = null;
    let message: string | undefined;
    let assigned = 0;
    if (participants.length === 0) {
      message = 'Select at least one member to split with.';
    } else if (mode === 'EQUAL') {
      if (totalValid && total < participants.length) {
        message = 'Amount is too small to split between this many people.';
      } else if (totalValid) {
        const eq = equalSplit(total, participants);
        shares = participants.map((id) => ({ memberId: id, amountPaise: eq[id] as number }));
      }
    } else {
      let invalid = false;
      const picked: ShareAmount[] = [];
      for (const id of participants) {
        const raw = (advAmounts[id] ?? '').trim();
        if (raw === '') continue;
        const v = parseRupees(raw);
        if (v === null || v > MAX_EXPENSE_PAISE) invalid = true;
        else if (v >= 1) {
          picked.push({ memberId: id, amountPaise: v });
          assigned += v;
        }
      }
      if (invalid) message = 'Enter amounts like 250 or 250.50 (up to 2 decimals).';
      else if (assigned > MAX_EXPENSE_PAISE) {
        message = `Total cannot be more than ${formatRs(MAX_EXPENSE_PAISE)}.`;
      } else if (picked.length > 0) shares = picked;
    }
    return { shares, message, assigned };
  }, [mode, participants, advAmounts, total, totalValid]);

  const advTotal = split.assigned;

  const resetPreview = useMemo(() => {
    if (!expense || !split.shares) return null;
    const next = reconcileShares(
      expense,
      { payerId, shares: split.shares },
      new Date().toISOString(),
    );
    const nextById = new Map(next.map((s) => [s.memberId, s]));
    const name = (id: string) => members.find((m) => m.id === id)?.name ?? 'Unknown';
    return expense.shares
      .filter((s) => s.memberId !== expense.payerId && s.paid)
      .filter((s) => {
        const n = nextById.get(s.memberId);
        return !n || !n.paid;
      })
      .map((s) => name(s.memberId));
  }, [expense, split.shares, payerId, members]);

  const titleError = title.trim() === '' ? 'Enter a title.' : undefined;
  const canSave =
    titleError === undefined &&
    (mode === 'ADVANCED' || totalValid) &&
    split.shares !== null &&
    payerId !== '' &&
    date !== '';
  const pending = create.isPending || update.isPending;

  const toggleMember = (id: string, on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const switchMode = (next: SplitMode) => {
    if (next === mode) return;
    if (
      next === 'ADVANCED' &&
      participants.length > 0 &&
      totalValid &&
      total >= participants.length
    ) {
      const eq = equalSplit(total, participants);
      setAdvAmounts(
        Object.fromEntries(participants.map((id) => [id, formatRupeesInput(eq[id] as number)])),
      );
    }
    if (next === 'EQUAL' && advTotal >= 1) setAmount(formatRupeesInput(advTotal));
    setMode(next);
  };

  const onError = (err: unknown) => {
    if (err instanceof ApiError && err.code === 'VALIDATION_ERROR' && err.fields) {
      const mapped: Record<string, string> = {};
      for (const [k, v] of Object.entries(err.fields)) {
        const root = k.split('.')[0] ?? k;
        const key = FIELD_KEYS[root];
        if (key) mapped[key] ??= fieldMessage(String(v));
      }
      if (Object.keys(mapped).length > 0) {
        setServerErrors(mapped);
        setFormError(null);
        return;
      }
    }
    setServerErrors({});
    setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || !split.shares) return;
    const amountPaise = mode === 'ADVANCED' ? advTotal : total;
    if (amountPaise === null) return;
    const base = { title: title.trim(), amountPaise, payerId, date, notes };
    const input: ExpenseInput =
      mode === 'EQUAL'
        ? { ...base, splitMode: 'EQUAL', participantIds: participants }
        : {
            ...base,
            splitMode: 'ADVANCED',
            shares: Object.fromEntries(split.shares.map((s) => [s.memberId, s.amountPaise])),
          };
    setServerErrors({});
    setFormError(null);
    const done = () => navigate(`/g/${group.id}`, { replace: true });
    if (expense) {
      update.mutate({ expenseId: expense.id, input }, { onSuccess: done, onError });
    } else {
      create.mutate(input, { onSuccess: done, onError });
    }
  };

  const back = expense ? `/g/${group.id}/expenses/${expense.id}` : `/g/${group.id}`;

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={mode === 'ADVANCED' ? 'sm:col-span-2' : undefined}>
          <label htmlFor="exp-title" className="mb-1 block text-sm font-semibold">
            Title
          </label>
          <input
            id="exp-title"
            className={inputCls}
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            aria-describedby="exp-title-err"
          />
          <FieldError id="exp-title-err" text={serverErrors.title} />
        </div>

        {mode === 'EQUAL' && (
          <div>
            <label htmlFor="exp-amount" className="mb-1 block text-sm font-semibold">
              Amount
            </label>
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="font-semibold text-cocoa">
                Rs
              </span>
              <input
                id="exp-amount"
                className={inputCls}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={amountError ? true : undefined}
                aria-describedby="exp-amount-err"
              />
            </div>
            <FieldError id="exp-amount-err" text={amountError ?? serverErrors.amount} />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="exp-payer" className="mb-1 block text-sm font-semibold">
            Paid by
          </label>
          <select
            id="exp-payer"
            className={inputCls}
            value={payerId}
            onChange={(e) => setPayerId(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <FieldError id="exp-payer-err" text={serverErrors.payer} />
        </div>

        <div>
          <label htmlFor="exp-date" className="mb-1 block text-sm font-semibold">
            Date
          </label>
          <input
            id="exp-date"
            type="date"
            className={inputCls}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <FieldError id="exp-date-err" text={serverErrors.date} />
        </div>
      </div>

      <div>
        <label htmlFor="exp-notes" className="mb-1 block text-sm font-semibold">
          Notes (optional)
        </label>
        <textarea
          id="exp-notes"
          className={`${inputCls} py-2`}
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <FieldError id="exp-notes-err" text={serverErrors.notes} />
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Split</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['EQUAL', 'Equally'],
              ['ADVANCED', 'Advanced'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => switchMode(id)}
              className={`min-h-11 rounded-full text-sm font-semibold transition-colors ${
                mode === id
                  ? 'bg-cocoa text-white shadow-sm'
                  : 'bg-peach text-cocoa hover:bg-peach-hover'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === 'EQUAL' && (
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={btnSecondary}
              onClick={() => setSelected(new Set(members.map((m) => m.id)))}
            >
              Select all
            </button>
            <button type="button" className={btnSecondary} onClick={() => setSelected(new Set())}>
              Select none
            </button>
          </div>
        )}

        <ul className="mt-2 space-y-1">
          {members.map((m) => {
            const on = selected.has(m.id);
            const eqShare = split.shares?.find((s) => s.memberId === m.id)?.amountPaise;
            return (
              <li key={m.id} className="flex min-h-11 items-center gap-3 py-1">
                <label
                  className={`flex min-h-11 min-w-0 items-center gap-3 ${
                    mode === 'ADVANCED' ? 'w-32 shrink-0' : 'flex-1'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="size-5 accent-cocoa"
                    checked={on}
                    onChange={(e) => toggleMember(m.id, e.target.checked)}
                  />
                  <span className="min-w-0 truncate">{m.name}</span>
                </label>
                {mode === 'EQUAL' && on && eqShare !== undefined && (
                  <span className="text-sm text-cocoa">{formatRs(eqShare)}</span>
                )}
                {mode === 'ADVANCED' && on && (
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span aria-hidden="true" className="text-sm">
                      Rs
                    </span>
                    <input
                      aria-label={`Amount for ${m.name}`}
                      placeholder="0.00"
                      className={`${inputCls} min-w-0 flex-1`}
                      inputMode="decimal"
                      autoComplete="off"
                      value={advAmounts[m.id] ?? ''}
                      onChange={(e) => setAdvAmounts((p) => ({ ...p, [m.id]: e.target.value }))}
                    />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {split.message && (
          <p role="alert" className={`${errorText} mt-1`}>
            {split.message}
          </p>
        )}
        {mode === 'ADVANCED' && (
          <p role="status" className="mt-2 rounded-2xl bg-tint p-3 font-semibold text-espresso">
            Total {formatRs(advTotal)}
          </p>
        )}
        <FieldError id="exp-split-err" text={serverErrors.split} />
      </fieldset>

      {expense && (
        <div className="rounded-2xl bg-warn-bg p-3 text-sm text-cocoa">
          <p>
            Changing the amount, payer or a member&apos;s share resets that member&apos;s paid
            status to unpaid.
          </p>
          {resetPreview &&
            (resetPreview.length > 0 ? (
              <p className="mt-1 font-semibold">Will reset to unpaid: {resetPreview.join(', ')}.</p>
            ) : (
              <p className="mt-1">No paid shares will be reset.</p>
            ))}
        </div>
      )}

      {formError && (
        <p role="alert" className={errorText}>
          {formError}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary} disabled={!canSave || pending}>
          {expense ? 'Save changes' : 'Add expense'}
        </button>
        <Link to={back} className={btnSecondary}>
          Cancel
        </Link>
      </div>
      {expense && (
        <div className="pt-2">
          <DeleteExpense groupId={group.id} expenseId={expense.id} />
        </div>
      )}
    </form>
  );
}
