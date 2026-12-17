import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Expense } from '@splitzeo/shared';
import { ExpenseForm } from '../src/components/ExpenseForm';
import { jsonResponse, makeGroup, renderWithProviders } from './helpers';

afterEach(() => vi.unstubAllGlobals());

async function fill(user: ReturnType<typeof userEvent.setup>, title: string, amount: string) {
  await user.type(screen.getByLabelText('Title'), title);
  await user.type(screen.getByLabelText('Amount'), amount);
}

describe('ExpenseForm (new)', () => {
  it('previews equal shares and keeps save disabled until valid', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} />);
    const save = screen.getByRole('button', { name: 'Add expense' });
    expect(save).toBeDisabled();
    await fill(user, 'Lunch', '100');
    expect(save).toBeEnabled();
    expect(screen.getByText('Rs 33.34')).toBeInTheDocument();
    expect(screen.getAllByText('Rs 33.33')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Select none' }));
    expect(save).toBeDisabled();
    expect(screen.getByText(/Select at least one member/)).toBeInTheDocument();
  });

  it('rejects amounts with more than 2 decimals and totals below the member count', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} />);
    await fill(user, 'Gum', '1.234');
    expect(screen.getByText(/up to 2 decimals/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeDisabled();
    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '0.02');
    expect(screen.getByText(/too small to split/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeDisabled();
  });

  it('prefills advanced shares, hides the total input and sums the member amounts', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} />);
    await fill(user, 'Lunch', '100');
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(screen.queryByLabelText('Amount', { exact: true })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Amount for Asha')).toHaveValue('33.34');
    expect(screen.getByText('Total Rs 100.00')).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Add expense' });
    expect(save).toBeEnabled();

    await user.clear(screen.getByLabelText('Amount for Ben'));
    await user.type(screen.getByLabelText('Amount for Ben'), '30');
    expect(screen.getByText('Total Rs 96.67')).toBeInTheDocument();
    expect(save).toBeEnabled();

    await user.clear(screen.getByLabelText('Amount for Ben'));
    await user.type(screen.getByLabelText('Amount for Ben'), '1.234');
    expect(screen.getByText(/up to 2 decimals/)).toBeInTheDocument();
    expect(save).toBeDisabled();

    for (const n of ['Asha', 'Ben', 'Chai'])
      await user.clear(screen.getByLabelText(`Amount for ${n}`));
    expect(save).toBeDisabled();
  });

  it('posts the sum of member amounts as the total and restores it in Equal mode', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { expense: {} }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} />);
    await user.type(screen.getByLabelText('Title'), 'Dinner');
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    await user.type(screen.getByLabelText('Amount for Asha'), '50');
    await user.type(screen.getByLabelText('Amount for Ben'), '30.50');
    expect(screen.getByText('Total Rs 80.50')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Equally' }));
    expect(screen.getByLabelText('Amount', { exact: true })).toHaveValue('80.50');
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({
      amountPaise: 8050,
      splitMode: 'ADVANCED',
    });
  });

  it('posts an equal expense and maps server field errors inline', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(400, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          fields: { title: 'Too long' },
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} />);
    await fill(user, 'Lunch', '90');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(await screen.findByText('Too long')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/groups/grp1/expenses');
    expect(JSON.parse(init.body as string)).toMatchObject({
      title: 'Lunch',
      amountPaise: 9000,
      payerId: 'm1',
      splitMode: 'EQUAL',
      participantIds: ['m1', 'm2', 'm3'],
    });
  });
});

describe('ExpenseForm (edit)', () => {
  const paidExpense = (): Expense => {
    const e = makeGroup().expenses[0] as Expense;
    return {
      ...e,
      shares: [
        { memberId: 'm1', amountPaise: 500, paid: true, paidAt: null },
        { memberId: 'm2', amountPaise: 500, paid: true, paidAt: '2026-01-03T00:00:00.000Z' },
      ],
    };
  };

  it('previews which paid shares reset when the amount changes', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} expense={paidExpense()} />);
    expect(screen.getByText(/resets that member/)).toBeInTheDocument();
    expect(screen.getByText('No paid shares will be reset.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '12');
    expect(screen.getByText('Will reset to unpaid: Ben.')).toBeInTheDocument();
  });

  it('keeps paid shares when only the title changes', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExpenseForm group={makeGroup()} expense={paidExpense()} />);
    await user.type(screen.getByLabelText('Title'), 's');
    await waitFor(() =>
      expect(screen.getByText('No paid shares will be reset.')).toBeInTheDocument(),
    );
  });
});
