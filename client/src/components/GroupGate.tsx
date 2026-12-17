import type { ReactNode } from 'react';
import type { Group } from '@splitzeo/shared';
import { useGroup } from '../api/hooks';
import { ApiError } from '../api/client';
import { Page } from './Layout';
import { NotFound } from '../pages/NotFound';
import { btnPrimary } from './ui';

/** Loads the group and renders `children(group)` once available; handles loading/404/error. */
export function GroupGate({
  groupId,
  children,
}: {
  groupId: string;
  children: (group: Group) => ReactNode;
}) {
  const { data: group, error, isPending, refetch } = useGroup(groupId);
  if (isPending) {
    return (
      <Page>
        <p role="status" className="p-6 text-muted">
          Loading...
        </p>
      </Page>
    );
  }
  if (error instanceof ApiError && error.status === 404) {
    return (
      <NotFound
        title="Group not found"
        message="This group does not exist or the link is incorrect."
      />
    );
  }
  if (!group) {
    return (
      <Page>
        <div className="p-6">
          <p role="alert" className="font-medium text-danger">
            {error instanceof ApiError ? error.message : 'Could not load the group.'}
          </p>
          <button type="button" className={`${btnPrimary} mt-4`} onClick={() => refetch()}>
            Try again
          </button>
        </div>
      </Page>
    );
  }
  return <>{children(group)}</>;
}
