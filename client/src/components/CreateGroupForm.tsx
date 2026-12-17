import { useState } from 'react';
import { createGroupInput } from '@splitzeo/shared';
import type { Group } from '@splitzeo/shared';
import { useCreateGroup } from '../api/hooks';
import { ApiError } from '../api/client';
import { addTile, btnPrimary, btnSecondary, errorText, inputCls } from './ui';

export function CreateGroupForm({ onCreated }: { onCreated: (group: Group) => void }) {
  const [name, setName] = useState('');
  // Stable keys so removing a row doesn't shift typed values between inputs.
  const [rows, setRows] = useState([{ key: 0, value: '' }]);
  const [nextKey, setNextKey] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const create = useCreateGroup();

  const setRow = (key: number, value: string) =>
    setRows((r) => r.map((x) => (x.key === key ? { ...x, value } : x)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createGroupInput.safeParse({
      name,
      members: rows.map((r) => r.value).filter((v) => v.trim() !== ''),
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === 'name') setError('Enter a group name (up to 60 characters).');
      else if (issue?.path[0] === 'members' && issue.message === 'Member names must be unique')
        setError('Member names must be unique.');
      else setError('Add at least one member (names up to 40 characters, at most 30 members).');
      return;
    }
    setError(null);
    create.mutate(parsed.data, {
      onSuccess: (group) => onCreated(group),
      onError: (err) =>
        setError(err instanceof ApiError ? err.message : 'Could not create the group.'),
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor="group-name" className="mb-1 block text-sm font-semibold text-espresso">
          Group name
        </label>
        <input
          id="group-name"
          className={inputCls}
          value={name}
          maxLength={60}
          placeholder="e.g. Goa trip"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold text-espresso">Members</legend>
        <ul className="space-y-2">
          {rows.map((row, i) => (
            <li key={row.key} className="flex gap-2">
              <input
                aria-label={`Member ${i + 1} name`}
                className={inputCls}
                value={row.value}
                maxLength={40}
                placeholder="Member name"
                onChange={(e) => setRow(row.key, e.target.value)}
              />
              <button
                type="button"
                className={`${btnSecondary} size-11 shrink-0 !px-0 text-lg`}
                disabled={rows.length === 1}
                aria-label={`Remove member ${i + 1}`}
                onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={`${addTile} mt-2`}
          disabled={rows.length >= 30}
          onClick={() => {
            setRows((r) => [...r, { key: nextKey, value: '' }]);
            setNextKey((k) => k + 1);
          }}
        >
          <span aria-hidden="true">+</span> Add member
        </button>
      </fieldset>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      <button type="submit" className={`${btnPrimary} w-full`} disabled={create.isPending}>
        {create.isPending ? 'Creating...' : 'Create group'}
      </button>
    </form>
  );
}
