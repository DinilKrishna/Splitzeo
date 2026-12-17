import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { ExpenseDetailPage } from '../src/pages/ExpenseDetailPage';
import { jsonResponse, makeGroup, renderWithProviders } from './helpers';

afterEach(() => vi.unstubAllGlobals());

function renderDetail(id = 'e1') {
  return renderWithProviders(
    <Routes>
      <Route path="/g/:groupId/expenses/:expenseId" element={<ExpenseDetailPage />} />
    </Routes>,
    `/g/grp1/expenses/${id}`,
  );
}

describe('ExpenseDetailPage', () => {
  it('shows the shares table, payer row and footer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { group: makeGroup() })));
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Dinner' })).toBeInTheDocument();
    expect(screen.getByText('Paid (Asha)')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Ben paid Asha' })).not.toBeChecked();
    expect(screen.getByText('0 of 1 paid · Rs 5.00 outstanding')).toBeInTheDocument();
  });

  it('flips the checkbox optimistically', async () => {
    const group = makeGroup();
    let release: (r: Response) => void = () => undefined;
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return new Promise<Response>((res) => (release = res));
      return Promise.resolve(jsonResponse(200, { group }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderDetail();
    await user.click(await screen.findByRole('checkbox', { name: 'Ben paid Asha' }));
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Ben paid Asha' })).toBeChecked(),
    );
    expect(screen.getByText('1 of 1 paid · Rs 0.00 outstanding')).toBeInTheDocument();
    release(jsonResponse(200, { expense: group.expenses[0] }));
  });

  it('reverts and shows a message when the request fails', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) =>
      Promise.resolve(
        init?.method === 'PUT'
          ? jsonResponse(500, { error: { code: 'INTERNAL', message: 'boom' } })
          : jsonResponse(200, { group: makeGroup() }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderDetail();
    await user.click(await screen.findByRole('checkbox', { name: 'Ben paid Asha' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/reverted/);
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Ben paid Asha' })).not.toBeChecked(),
    );
  });

  it('shows a friendly message for an unknown expense', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { group: makeGroup() })));
    renderDetail('nope');
    expect(await screen.findByRole('heading', { name: 'Expense not found' })).toBeInTheDocument();
  });
});
