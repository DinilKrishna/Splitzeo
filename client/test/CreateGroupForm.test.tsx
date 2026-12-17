import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateGroupForm } from '../src/components/CreateGroupForm';
import { jsonResponse, makeGroup, renderWithProviders } from './helpers';

afterEach(() => vi.unstubAllGlobals());

describe('CreateGroupForm', () => {
  it('starts with one member row that cannot be removed', () => {
    renderWithProviders(<CreateGroupForm onCreated={vi.fn()} />);
    expect(screen.getByLabelText('Member 1 name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove member 1' })).toBeDisabled();
  });

  it('adds and removes member rows', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CreateGroupForm onCreated={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Add member' }));
    expect(screen.getByLabelText('Member 2 name')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove member 2' }));
    expect(screen.queryByLabelText('Member 2 name')).not.toBeInTheDocument();
  });

  it('shows an error and does not call the API when the name is empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<CreateGroupForm onCreated={vi.fn()} />);
    await user.type(screen.getByLabelText('Member 1 name'), 'Asha');
    await user.click(screen.getByRole('button', { name: 'Create group' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('group name');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects duplicate member names (case-insensitive)', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CreateGroupForm onCreated={vi.fn()} />);
    await user.type(screen.getByLabelText('Group name'), 'Trip');
    await user.type(screen.getByLabelText('Member 1 name'), 'Asha');
    await user.click(screen.getByRole('button', { name: 'Add member' }));
    await user.type(screen.getByLabelText('Member 2 name'), 'asha');
    await user.click(screen.getByRole('button', { name: 'Create group' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('unique');
  });

  it('posts trimmed values, skips blank rows and reports the created group', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { group: makeGroup() }));
    vi.stubGlobal('fetch', fetchMock);
    const onCreated = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<CreateGroupForm onCreated={onCreated} />);
    await user.type(screen.getByLabelText('Group name'), '  Trip ');
    await user.type(screen.getByLabelText('Member 1 name'), ' Asha ');
    await user.click(screen.getByRole('button', { name: 'Add member' }));
    await user.click(screen.getByRole('button', { name: 'Create group' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(makeGroup()));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/groups');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'Trip', members: ['Asha'] });
  });

  it('shows the server error message on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(429, {
          error: { code: 'RATE_LIMITED', message: 'Too many groups created.' },
        }),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<CreateGroupForm onCreated={vi.fn()} />);
    await user.type(screen.getByLabelText('Group name'), 'Trip');
    await user.type(screen.getByLabelText('Member 1 name'), 'Asha');
    await user.click(screen.getByRole('button', { name: 'Create group' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many groups created.');
  });
});
