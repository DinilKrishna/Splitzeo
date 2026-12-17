import { useEffect, useRef, useState } from 'react';
import { btnPrimary, btnSecondary, inputCls } from './ui';
import { groupUrl } from '../lib/format';

async function copyText(text: string, input: HTMLInputElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for insecure contexts / denied permission.
    if (!input) return false;
    input.focus();
    input.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}

export function ShareDialog({ groupId, onClose }: { groupId: string; onClose: () => void }) {
  const url = groupUrl(groupId);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    copyRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled])',
      );
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (!dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async () => setStatus((await copyText(url, inputRef.current)) ? 'copied' : 'failed');

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-espresso/40 backdrop-blur-sm p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="w-full max-w-md rounded-3xl bg-surface p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="share-title" className="text-lg font-bold">
          Share this group
        </h2>
        <p className="mt-2 rounded-2xl bg-warn-bg p-3 text-sm font-medium text-cocoa">
          Anyone with this link can edit this group. Share it only with people you trust.
        </p>
        <label htmlFor="share-url" className="mt-4 block text-sm font-medium">
          Group link
        </label>
        <input
          id="share-url"
          ref={inputRef}
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className={`${inputCls} mt-1`}
        />
        <p role="status" className="mt-2 min-h-5 text-sm text-muted">
          {status === 'copied' && 'Link copied.'}
          {status === 'failed' && 'Could not copy automatically. Select the link and copy it.'}
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" className={btnPrimary} ref={copyRef} onClick={copy}>
            Copy link
          </button>
          <button type="button" className={btnSecondary} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
