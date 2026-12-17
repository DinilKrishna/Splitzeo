import { Link } from 'react-router-dom';
import { Page } from '../components/Layout';
import { btnPrimary } from '../components/ui';

export function NotFound({
  title = 'Page not found',
  message,
}: {
  title?: string;
  message?: string;
}) {
  return (
    <Page>
      <main className="mx-auto max-w-md rounded-3xl bg-surface p-8 text-center shadow-md">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-muted">
          {message ?? 'The page you are looking for does not exist.'}
        </p>
        <Link to="/" className={`${btnPrimary} mt-6`}>
          Go to home
        </Link>
      </main>
    </Page>
  );
}
