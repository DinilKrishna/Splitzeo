import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Page } from '../components/Layout';
import { CreateGroupForm } from '../components/CreateGroupForm';
import { getRecentGroups, removeRecentGroup } from '../lib/recentGroups';
import { btnSecondary } from '../components/ui';

export function Home() {
  const navigate = useNavigate();
  const [recent, setRecent] = useState(getRecentGroups);

  return (
    <Page>
      <header className="p-4 pt-6">
        <h1 className="text-2xl font-bold text-espresso">Splitzeo</h1>
        <p className="text-sm text-muted">Split expenses with friends. No sign-up needed.</p>
      </header>
      <main className="space-y-8 p-4">
        <section aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-lg font-bold">
            Recent groups
          </h2>
          {recent.length === 0 ? (
            <p className="mt-2 text-muted">Groups you open on this device will show up here.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {recent.map((g) => (
                <li key={g.id} className="flex items-center gap-2 rounded-2xl bg-page pr-2">
                  <Link
                    to={`/g/${g.id}`}
                    className="flex min-h-11 flex-1 items-center break-words p-3 font-medium text-cocoa hover:underline"
                  >
                    {g.name}
                  </Link>
                  <button
                    type="button"
                    className={btnSecondary}
                    aria-label={`Remove ${g.name} from this device`}
                    onClick={() => {
                      removeRecentGroup(g.id);
                      setRecent(getRecentGroups());
                    }}
                  >
                    Forget
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="create-title">
          <h2 id="create-title" className="mb-2 text-lg font-bold">
            Create a group
          </h2>
          <CreateGroupForm onCreated={(group) => navigate(`/g/${group.id}`)} />
        </section>
      </main>
    </Page>
  );
}
