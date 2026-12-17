import type { Paise } from './types';

export const MAX_EXPENSE_PAISE = 1_000_000_000;

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

/** Parses a rupee string such as "1,234.50" or "Rs 12" into integer paise, without floats. */
export function parseRupees(input: string): Paise | null {
  let s = input
    .trim()
    .replace(/^rs\.?/i, '')
    .replace(/,/g, '')
    .trim();
  if (!AMOUNT_RE.test(s)) return null;
  s = s.replace(/^0+(?=\d)/, '');
  const [whole = '0', frac = ''] = s.split('.');
  const paise = Number(whole + frac.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${head},${digits.slice(-3)}`;
}

/** Formats paise as "Rs 1,23,456.50". Negative values render as "-Rs 5.00". */
export function formatRs(p: Paise, opts: { signed?: boolean } = {}): string {
  const abs = Math.abs(p);
  const body = `Rs ${groupIndian(String(Math.floor(abs / 100)))}.${String(abs % 100).padStart(2, '0')}`;
  if (p < 0) return `-${body}`;
  return opts.signed && p > 0 ? `+${body}` : body;
}

/** Plain "12.50" form for pre-filling an amount input. */
export function formatRupeesInput(p: Paise): string {
  const abs = Math.abs(p);
  const s = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return p < 0 ? `-${s}` : s;
}
