import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Group } from '@splitzeo/shared';

export function renderWithProviders(ui: ReactElement, route = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function makeGroup(overrides: Partial<Group> = {}): Group {
  return {
    id: 'grp1',
    name: 'Trip',
    createdAt: '2026-01-01T00:00:00.000Z',
    members: [
      { id: 'm1', name: 'Asha', position: 0 },
      { id: 'm2', name: 'Ben', position: 1 },
      { id: 'm3', name: 'Chai', position: 2 },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Dinner',
        amountPaise: 1000,
        payerId: 'm1',
        splitMode: 'EQUAL',
        date: '2026-01-02',
        notes: '',
        createdAt: '2026-01-02T00:00:00.000Z',
        shares: [
          { memberId: 'm1', amountPaise: 500, paid: true, paidAt: null },
          { memberId: 'm2', amountPaise: 500, paid: false, paidAt: null },
        ],
      },
    ],
    ...overrides,
  };
}
