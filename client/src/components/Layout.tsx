import type { ReactNode } from 'react';

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-160 bg-surface sm:my-6 sm:min-h-[calc(100vh-3rem)] sm:rounded-3xl sm:shadow-md">
      {children}
    </div>
  );
}
