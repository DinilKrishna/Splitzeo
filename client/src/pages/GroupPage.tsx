import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useGroup } from '../api/hooks';
import { ApiError } from '../api/client';
import { Page } from '../components/Layout';
import { ShareDialog } from '../components/ShareDialog';
import { ExpensesTab } from '../components/ExpensesTab';
import { BalancesTab } from '../components/BalancesTab';
import { MembersTab } from '../components/MembersTab';
import { NotFound } from './NotFound';
import { btnPrimary, btnSecondary, iconLink } from '../components/ui';

const TABS = [
  { id: 'expenses', label: 'Expenses' },
  { id: 'balances', label: 'Balances' },
  { id: 'members', label: 'Members' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function GroupPage() {
  const { groupId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [sharing, setSharing] = useState(false);
  const { data: group, error, isPending, refetch } = useGroup(groupId);

  const requested = params.get('tab');
  const tab: TabId = TABS.some((t) => t.id === requested) ? (requested as TabId) : 'expenses';

  if (isPending) {
    return (
      <Page>
        <p role="status" className="p-6 text-muted">
          Loading group...
        </p>
      </Page>
    );
  }

  if (error instanceof ApiError && error.status === 404) {
    return (
      <NotFound
        title="Group not found"
        message="This group does not exist or the link is incorrect. It has been removed from this device's recent groups."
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

  return (
    <Page>
      <header className="sticky top-0 z-10 bg-surface/95 backdrop-blur sm:rounded-t-3xl">
        <div className="flex items-center gap-2 p-3">
          <Link to="/" aria-label="Home" className={iconLink}>
            <span aria-hidden="true">&larr;</span>
          </Link>
          <h1 className="flex-1 break-words text-lg font-bold">{group.name}</h1>
          <button type="button" className={btnSecondary} onClick={() => setSharing(true)}>
            Share
          </button>
        </div>
        <div
          role="tablist"
          aria-label="Group sections"
          className="mx-3 mb-3 flex gap-1 rounded-full bg-tint p-1"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="tab-panel"
              onClick={() => setParams({ tab: t.id }, { replace: true })}
              className={`min-h-11 flex-1 rounded-full text-sm font-semibold transition-colors ${
                tab === t.id ? 'bg-surface text-espresso shadow-sm' : 'text-muted hover:bg-peach/50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <main id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'members' ? (
          <MembersTab group={group} />
        ) : tab === 'expenses' ? (
          <ExpensesTab group={group} />
        ) : (
          <BalancesTab group={group} />
        )}
      </main>
      {sharing && <ShareDialog groupId={group.id} onClose={() => setSharing(false)} />}
    </Page>
  );
}
