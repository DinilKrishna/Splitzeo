import { useMemo, useState } from 'react';
import type { Group, Member } from '@splitzeo/shared';
import { useAddMember, useDeleteMember, useRenameMember } from '../api/hooks';
import { ApiError } from '../api/client';
import { btnDanger, btnPrimary, btnSecondary, errorText, inputCls, section } from './ui';

function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'MEMBER_NAME_TAKEN') return 'Another member already has that name.';
    if (err.code === 'MEMBER_IN_USE')
      return 'This member is part of an expense and cannot be removed.';
    return err.message;
  }
  return 'Something went wrong. Please try again.';
}

const IN_USE_HINT = 'Used in an expense, so it cannot be removed';

function MemberRow({
  groupId,
  member,
  inUse,
}: {
  groupId: string;
  member: Member;
  inUse: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(member.name);
  const [error, setError] = useState<string | null>(null);
  const rename = useRenameMember(groupId);
  const remove = useDeleteMember(groupId);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed === '' || trimmed.length > 40) {
      setError('Enter a name (up to 40 characters).');
      return;
    }
    if (trimmed === member.name) {
      setEditing(false);
      return;
    }
    rename.mutate(
      { memberId: member.id, name: trimmed },
      {
        onSuccess: () => {
          setError(null);
          setEditing(false);
        },
        onError: (err) => setError(messageFor(err)),
      },
    );
  };

  return (
    <li className="rounded-2xl bg-page p-3">
      {editing ? (
        <form onSubmit={save} className="flex flex-wrap gap-2">
          <input
            aria-label={`New name for ${member.name}`}
            className={`${inputCls} flex-1`}
            value={name}
            maxLength={40}
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className={btnPrimary} disabled={rename.isPending}>
            Save
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => {
              setEditing(false);
              setName(member.name);
              setError(null);
            }}
          >
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <span className="flex-1 break-words font-medium">{member.name}</span>
          <button
            type="button"
            className={btnSecondary}
            aria-label={`Rename ${member.name}`}
            onClick={() => setEditing(true)}
          >
            Rename
          </button>
          <span title={inUse ? IN_USE_HINT : undefined}>
            <button
              type="button"
              className={btnDanger}
              aria-label={`Remove ${member.name}`}
              disabled={inUse || remove.isPending}
              onClick={() =>
                remove.mutate(member.id, { onError: (err) => setError(messageFor(err)) })
              }
            >
              Remove
            </button>
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className={`${errorText} mt-1`}>
          {error}
        </p>
      )}
    </li>
  );
}

export function MembersTab({ group }: { group: Group }) {
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = useAddMember(group.id);

  const usedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const e of group.expenses) {
      ids.add(e.payerId);
      for (const s of e.shares) ids.add(s.memberId);
    }
    return ids;
  }, [group.expenses]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed === '' || trimmed.length > 40) {
      setError('Enter a name (up to 40 characters).');
      return;
    }
    add.mutate(trimmed, {
      onSuccess: () => {
        setNewName('');
        setError(null);
      },
      onError: (err) => setError(messageFor(err)),
    });
  };

  return (
    <section aria-label="Members" className={section}>
      <ul className="space-y-2">
        {group.members.map((m) => (
          <MemberRow key={m.id} groupId={group.id} member={m} inUse={usedIds.has(m.id)} />
        ))}
      </ul>
      <form onSubmit={submit} noValidate className="mt-3 rounded-2xl bg-tint p-3">
        <label htmlFor="new-member" className="sr-only">
          Add a member
        </label>
        <div className="flex gap-2">
          <input
            id="new-member"
            className={inputCls}
            value={newName}
            maxLength={40}
            placeholder="Add a member, e.g. Priya"
            onChange={(e) => setNewName(e.target.value)}
          />
          <button type="submit" className={`${btnPrimary} shrink-0`} disabled={add.isPending}>
            <span aria-hidden="true">+ </span>Add
          </button>
        </div>
        {error && (
          <p role="alert" className={`${errorText} mt-1`}>
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
