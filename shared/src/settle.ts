import type { Member, Paise, Transfer } from './types';

/** Greedy settle-up: largest debtor pays largest creditor. Deterministic, at most n-1 transfers. */
export function computeSettleUp(balances: Record<string, Paise>, members: Member[]): Transfer[] {
  const pos = new Map(members.map((m) => [m.id, m.position]));
  const byAmountThenPosition = (a: [string, Paise], b: [string, Paise]) =>
    b[1] - a[1] || (pos.get(a[0]) ?? 0) - (pos.get(b[0]) ?? 0);

  const creditors: [string, Paise][] = [];
  const debtors: [string, Paise][] = [];
  for (const m of members) {
    const b = balances[m.id] ?? 0;
    if (b > 0) creditors.push([m.id, b]);
    else if (b < 0) debtors.push([m.id, -b]);
  }
  creditors.sort(byAmountThenPosition);
  debtors.sort(byAmountThenPosition);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < creditors.length && j < debtors.length) {
    const c = creditors[i] as [string, Paise];
    const d = debtors[j] as [string, Paise];
    const amount = Math.min(c[1], d[1]);
    transfers.push({ fromMemberId: d[0], toMemberId: c[0], amountPaise: amount });
    c[1] -= amount;
    d[1] -= amount;
    if (c[1] === 0) i++;
    if (d[1] === 0) j++;
  }
  return transfers;
}
