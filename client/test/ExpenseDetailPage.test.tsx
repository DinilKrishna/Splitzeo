import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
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

  it('shows a pending tick with Save and Cancel, and keeps the saved counter', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { group: makeGroup() }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderDetail();
    const box = await screen.findByRole('checkbox', { name: 'Ben paid Asha' });
    expect(screen.queryByRole('button', { name: 'Save Ben' })).not.toBeInTheDocument();
    await user.click(box);
    expect(box).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save Ben' })).toBeInTheDocument();
    expect(screen.getByText('0 of 1 paid · Rs 5.00 outstanding')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel Ben' }));
    expect(box).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'Save Ben' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit)?.method === 'PUT')).toBe(
      false,
    );
  });

  it('persists the change when Save is clicked', async () => {
    const group = makeGroup();
    const fetchMock = vi.fn((url: string, init?: RequestInit) =>
      Promise.resolve(
        init?.method === 'PUT'
          ? jsonResponse(200, { expense: group.expenses[0] })
          : jsonResponse(200, { group }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderDetail();
    await user.click(await screen.findByRole('checkbox', { name: 'Ben paid Asha' }));
    await user.click(screen.getByRole('button', { name: 'Save Ben' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save Ben' })).not.toBeInTheDocument();
    const put = fetchMock.mock.calls.find(([, init]) => (init as RequestInit)?.method === 'PUT');
    expect(put?.[0]).toBe('/api/groups/grp1/expenses/e1/shares/m2/paid');
    expect(JSON.parse((put?.[1] as RequestInit).body as string)).toEqual({ paid: true });
  });

  it('keeps the pending state and shows an error when Save fails', async () => {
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
    await user.click(screen.getByRole('button', { name: 'Save Ben' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
    expect(screen.getByRole('checkbox', { name: 'Ben paid Asha' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save Ben' })).toBeInTheDocument();
  });

  it('shows a friendly message for an unknown expense', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { group: makeGroup() })));
    renderDetail('nope');
    expect(await screen.findByRole('heading', { name: 'Expense not found' })).toBeInTheDocument();
  });
});
