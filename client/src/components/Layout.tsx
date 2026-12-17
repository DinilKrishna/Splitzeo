import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { btnGhost } from './ui';

function Logo() {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 items-center justify-center rounded-xl bg-cocoa text-lg font-bold text-white"
    >
      S
    </span>
  );
}

export function NavBar({ actions }: { actions?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 bg-surface shadow-sm">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-8"
      >
        <Link
          to="/"
          className="flex min-h-11 items-center gap-2 rounded-full pr-2 text-lg font-bold text-espresso"
        >
          <Logo />
          Splitzeo
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {actions}
          <Link to="/" className={btnGhost}>
            Home
          </Link>
        </div>
      </nav>
    </header>
  );
}

export function Page({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="min-h-screen">
      <NavBar actions={actions} />
      <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-5 sm:px-6 lg:px-8">{children}</div>
    </div>
  );
}

/** Page heading row with optional back link; replaces document-style headers. */
export function PageTitle({
  children,
  back,
  sub,
}: {
  children: ReactNode;
  back?: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-2">
      {back}
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-2xl font-bold text-espresso">{children}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
    </div>
  );
}
