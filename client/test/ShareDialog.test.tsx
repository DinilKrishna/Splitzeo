import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShareDialog } from '../src/components/ShareDialog';

describe('ShareDialog focus', () => {
  it('moves focus into the dialog and keeps Tab inside it', async () => {
    const user = userEvent.setup();
    render(<ShareDialog groupId="grp1" onClose={vi.fn()} />);
    const copy = screen.getByRole('button', { name: 'Copy link' });
    const close = screen.getByRole('button', { name: 'Close' });
    expect(copy).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Group link')).toHaveFocus();
    await user.tab({ shift: true });
    expect(close).toHaveFocus();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  });

  it('restores focus to the opener on close', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { unmount } = render(<ShareDialog groupId="grp1" onClose={vi.fn()} />);
    expect(opener).not.toHaveFocus();
    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });
});
