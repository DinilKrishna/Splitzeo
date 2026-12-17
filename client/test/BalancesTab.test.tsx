import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { BalancesTab } from '../src/components/BalancesTab';
import { makeGroup, renderWithProviders } from './helpers';

describe('BalancesTab', () => {
  it('lists transfers, net text and totals for unpaid shares', () => {
    renderWithProviders(<BalancesTab group={makeGroup()} />);
    expect(screen.getByText(/Ben pays Asha/)).toHaveTextContent('Ben pays Asha Rs 5.00');
    const asha = screen.getByRole('row', { name: /Asha/ });
    expect(within(asha).getByText('+Rs 5.00 owed')).toBeInTheDocument();
    expect(within(asha).getByText('Rs 10.00')).toBeInTheDocument();
    expect(within(asha).getByText('Rs 5.00')).toBeInTheDocument();
    const ben = screen.getByRole('row', { name: /Ben/ });
    expect(within(ben).getByText('-Rs 5.00 owes')).toBeInTheDocument();
    expect(screen.getByText('Total spent: Rs 10.00')).toBeInTheDocument();
    expect(screen.getByText('Unpaid outstanding: Rs 5.00')).toBeInTheDocument();
    expect(screen.getByText(/only unpaid shares/)).toBeInTheDocument();
  });

  it('shows the settled state when every share is paid', () => {
    const g = makeGroup();
    const e = g.expenses[0]!;
    e.shares = e.shares.map((s) => ({ ...s, paid: true }));
    renderWithProviders(<BalancesTab group={g} />);
    expect(screen.getByText('All settled up')).toBeInTheDocument();
    expect(screen.queryByText(/pays/)).not.toBeInTheDocument();
    expect(screen.getByText('Unpaid outstanding: Rs 0.00')).toBeInTheDocument();
  });
});
