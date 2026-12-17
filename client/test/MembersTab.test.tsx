import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MembersTab } from '../src/components/MembersTab';
import { jsonResponse, makeGroup, renderWithProviders } from './helpers';

afterEach(() => vi.unstubAllGlobals());

function lastCall(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return {
    url,
    method: init.method,
    body: init.body ? JSON.parse(init.body as string) : undefined,
  };
}

describe('MembersTab', () => {
  it('lists members and disables remove for members used in an expense', () => {
    renderWithProviders(<MembersTab group={makeGroup()} />);
    expect(screen.getByText('Asha')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Asha' })).toBeDisabled(); // payer
    expect(screen.getByRole('button', { name: 'Remove Ben' })).toBeDisabled(); // in a share
    expect(screen.getByRole('button', { name: 'Remove Chai' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Remove Ben' }).parentElement).toHaveAttribute(
      'title',
      expect.stringContaining('cannot be removed'),
    );
  });

  it('renames a member inline', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { member: {} }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<MembersTab group={makeGroup()} />);
    await user.click(screen.getByRole('button', { name: 'Rename Chai' }));
    const input = screen.getByLabelText('New name for Chai');
    await user.clear(input);
    await user.type(input, 'Chaitra');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(lastCall(fetchMock)).toEqual({
      url: '/api/groups/grp1/members/m3',
      method: 'PATCH',
      body: { name: 'Chaitra' },
    });
  });

  it('shows a name-taken message on 409 and keeps the editor open', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(409, { error: { code: 'MEMBER_NAME_TAKEN', message: 'taken' } }),
        ),
    );
    const user = userEvent.setup();
    renderWithProviders(<MembersTab group={makeGroup()} />);
    await user.click(screen.getByRole('button', { name: 'Rename Chai' }));
    const input = screen.getByLabelText('New name for Chai');
    await user.clear(input);
    await user.type(input, 'asha');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already has that name');
    expect(screen.getByLabelText('New name for Chai')).toBeInTheDocument();
  });

  it('adds a member and clears the input', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { member: {} }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<MembersTab group={makeGroup()} />);
    await user.type(screen.getByLabelText('Add a member'), ' Dev ');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.getByLabelText('Add a member')).toHaveValue(''));
    expect(lastCall(fetchMock)).toEqual({
      url: '/api/groups/grp1/members',
      method: 'POST',
      body: { name: 'Dev' },
    });
  });

  it('removes an unused member', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(204));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<MembersTab group={makeGroup()} />);
    await user.click(screen.getByRole('button', { name: 'Remove Chai' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(lastCall(fetchMock)).toEqual({
      url: '/api/groups/grp1/members/m3',
      method: 'DELETE',
      body: undefined,
    });
  });

  it('explains a 409 MEMBER_IN_USE returned by the server', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(409, { error: { code: 'MEMBER_IN_USE', message: 'in use' } }),
        ),
    );
    const user = userEvent.setup();
    renderWithProviders(<MembersTab group={makeGroup()} />);
    await user.click(screen.getByRole('button', { name: 'Remove Chai' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot be removed');
  });
});
