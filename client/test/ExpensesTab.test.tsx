import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Expense } from '@splitzeo/shared';
import { ExpensesTab } from '../src/components/ExpensesTab';
import { makeGroup, renderWithProviders } from './helpers';

const settled: Expense = {
  id: 'e2',
  title: 'Taxi',
  amountPaise: 3000,
  payerId: 'm2',
  splitMode: 'EQUAL',
  date: '2026-01-03',
  notes: '',
  createdAt: '2026-01-03T00:00:00.000Z',
  shares: [
    { memberId: 'm2', amountPaise: 1500, paid: true, paidAt: null },
    { memberId: 'm3', amountPaise: 1500, paid: true, paidAt: null },
  ],
};

function group() {
  const g = makeGroup();
  return { ...g, expenses: [...g.expenses, settled] };
}

describe('ExpensesTab', () => {
  it('shows counts, sums and outstanding on the sub-tabs', () => {
    renderWithProviders(<ExpensesTab group={group()} />);
    expect(screen.getByRole('button', { name: /^All\s*2 · Rs 40\.00$/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Unpaid\s*1 · Rs 5\.00 outstanding$/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Paid\s*1 · Rs 30\.00$/ })).toBeInTheDocument();
  });

  it('renders row details and badges', () => {
    renderWithProviders(<ExpensesTab group={group()} />);
    const dinner = screen.getByRole('link', { name: /Dinner/ });
    expect(within(dinner).getByText('Paid by Asha · 2 Jan 2026')).toBeInTheDocument();
    expect(within(dinner).getByText('Rs 10.00')).toBeInTheDocument();
    expect(within(dinner).getByText('0/1 paid')).toBeInTheDocument();
    expect(
      within(screen.getByRole('link', { name: /Taxi/ })).getByText('Settled'),
    ).toBeInTheDocument();
  });

  it('filters by status', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpensesTab group={group()} />);
    await user.click(screen.getByRole('button', { name: /^Unpaid/ }));
    expect(screen.getByText('Dinner')).toBeInTheDocument();
    expect(screen.queryByText('Taxi')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Paid/ }));
    expect(screen.getByText('Taxi')).toBeInTheDocument();
    expect(screen.queryByText('Dinner')).not.toBeInTheDocument();
  });

  it('shows empty states and a link to add an expense', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpensesTab group={makeGroup({ expenses: [] })} />);
    expect(screen.getByText(/No expenses yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add expense' })).toHaveAttribute(
      'href',
      '/g/grp1/expenses/new',
    );
    await user.click(screen.getByRole('button', { name: /^Unpaid/ }));
    expect(screen.getByText(/Nothing unpaid/)).toBeInTheDocument();
  });
});
