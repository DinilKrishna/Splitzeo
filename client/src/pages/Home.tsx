import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Page } from '../components/Layout';
import { CreateGroupForm } from '../components/CreateGroupForm';
import { getRecentGroups, removeRecentGroup } from '../lib/recentGroups';
import { btnSecondary, btnSm, section } from '../components/ui';

export function Home() {
  const navigate = useNavigate();
  const [recent, setRecent] = useState(getRecentGroups);

  return (
    <Page>
      <main>
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-espresso">Split expenses with friends</h1>
          <p className="text-muted">No sign-up needed. Share a link and settle up.</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="recent-title" className={section}>
            <h2 id="recent-title" className="text-lg font-bold text-espresso">
              Recent groups
            </h2>
            {recent.length === 0 ? (
              <p className="mt-3 rounded-2xl bg-page p-4 text-muted">
                Groups you open on this device will show up here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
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
                      className={`${btnSecondary} ${btnSm}`}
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
          <section aria-labelledby="create-title" className={section}>
            <h2 id="create-title" className="mb-3 text-lg font-bold text-espresso">
              Create a group
            </h2>
            <CreateGroupForm onCreated={(group) => navigate(`/g/${group.id}`)} />
          </section>
        </div>
      </main>
    </Page>
  );
}
