export { formatRs, formatRupeesInput } from '@splitzeo/shared';

/** "2026-03-07" -> "7 Mar 2026". Pure string/UTC handling, no timezone drift. */
export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function groupUrl(groupId: string): string {
  return `${window.location.origin}/g/${groupId}`;
}
