import { useMemo } from 'react';
import {
  computeBalances,
  computeGroupTotals,
  computeMemberTotals,
  computeSettleUp,
  type Group,
} from '@splitzeo/shared';
import { formatRs } from '../lib/format';
import { section } from './ui';

function netText(p: number): string {
  if (p > 0) return `Gets back ${formatRs(p)}`;
  if (p < 0) return `Owes ${formatRs(-p)}`;
  return 'Settled up';
}

export function BalancesTab({ group }: { group: Group }) {
  const {
    transfers,
    totals,
    group: groupTotals,
  } = useMemo(() => {
    const balances = computeBalances(group.expenses, group.members);
    return {
      transfers: computeSettleUp(balances, group.members),
      totals: computeMemberTotals(group.expenses, group.members).map((t) => ({
        ...t,
        net: balances[t.memberId] ?? 0,
      })),
      group: computeGroupTotals(group.expenses),
    };
  }, [group.expenses, group.members]);
  const names = useMemo(() => new Map(group.members.map((m) => [m.id, m.name])), [group.members]);
  const name = (id: string) => names.get(id) ?? 'Unknown';

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section aria-labelledby="settle-h" className={section}>
        <h2 id="settle-h" className="font-semibold">
          Settle up
        </h2>
        {transfers.length === 0 ? (
          <p className="mt-1 text-cocoa">Everyone is settled up</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {transfers.map((t) => (
              <li key={`${t.fromMemberId}-${t.toMemberId}`}>
                {name(t.fromMemberId)} owes {name(t.toMemberId)}{' '}
                <span className="font-semibold">{formatRs(t.amountPaise)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="totals-h" className="rounded-3xl bg-tint p-4 sm:p-6">
        <h2 id="totals-h" className="font-semibold">
          Group totals
        </h2>
        <p className="mt-1">Total spent: {formatRs(groupTotals.all)}</p>
        <p>Unpaid: {formatRs(groupTotals.unpaidOutstanding)}</p>
      </section>
      <section aria-labelledby="members-h" className={`${section} lg:col-span-2`}>
        <h2 id="members-h" className="mb-1 font-semibold">
          Members
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th scope="col" className="py-1 pr-2">
                  Member
                </th>
                <th scope="col" className="py-1 pr-2 text-right">
                  Paid
                </th>
                <th scope="col" className="py-1 pr-2 text-right">
                  Share
                </th>
                <th scope="col" className="py-1 text-right">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody>
              {totals.map((t) => (
                <tr key={t.memberId} className="odd:bg-page">
                  <th scope="row" className="py-2 pr-2 font-medium break-words">
                    {name(t.memberId)}
                  </th>
                  <td className="py-2 pr-2 text-right">{formatRs(t.totalPaidPaise)}</td>
                  <td className="py-2 pr-2 text-right">{formatRs(t.totalSharePaise)}</td>
                  <td className="py-2 text-right font-semibold">{netText(t.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted">
          Only unpaid shares count toward balances.
        </p>
      </section>
    </div>
  );
}
