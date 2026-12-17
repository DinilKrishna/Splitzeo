import type { Expense, Member, Paise, Share, SplitMode } from './types';

export function equalSplit(total: Paise, participantIds: string[]): Record<string, Paise> {
  const n = participantIds.length;
  if (n < 1) throw new RangeError('equalSplit requires at least one participant');
  if (!Number.isInteger(total) || total < 1) throw new RangeError('equalSplit requires total >= 1');
  if (new Set(participantIds).size !== n) throw new RangeError('duplicate participant ids');
  const base = Math.floor(total / n);
  const extra = total % n;
  const out: Record<string, Paise> = {};
  participantIds.forEach((id, i) => {
    out[id] = base + (i < extra ? 1 : 0);
  });
  return out;
}

export type AdvancedValidation =
  | { ok: true }
  | {
      ok: false;
      code: 'EMPTY' | 'NON_INTEGER' | 'NON_POSITIVE' | 'SUM_MISMATCH';
      diffPaise: Paise;
    };

export function validateAdvanced(total: Paise, shares: Record<string, number>): AdvancedValidation {
  const values = Object.values(shares);
  const sum = values.reduce((a, b) => a + b, 0);
  const diffPaise = total - sum;
  if (values.length === 0) return { ok: false, code: 'EMPTY', diffPaise };
  if (!values.every((v) => Number.isInteger(v))) {
    return { ok: false, code: 'NON_INTEGER', diffPaise };
  }
  if (!values.every((v) => v >= 1)) return { ok: false, code: 'NON_POSITIVE', diffPaise };
  if (diffPaise !== 0) return { ok: false, code: 'SUM_MISMATCH', diffPaise };
  return { ok: true };
}

/** Returns ids sorted by member position; ids unknown to `members` are dropped. */
export function orderByPosition(ids: Iterable<string>, members: Member[]): string[] {
  const wanted = new Set(ids);
  return [...members]
    .sort((a, b) => a.position - b.position)
    .filter((m) => wanted.has(m.id))
    .map((m) => m.id);
}

export interface ShareAmount {
  memberId: string;
  amountPaise: Paise;
}

export type SplitInput = { participantIds: string[] } | { amounts: Record<string, number> };

/**
 * Builds share amounts (in member position order) for an expense.
 * Throws RangeError on invalid input or ids that are not members.
 */
export function buildShares(
  mode: SplitMode,
  total: Paise,
  input: SplitInput,
  members: Member[],
): ShareAmount[] {
  const known = new Set(members.map((m) => m.id));
  let amounts: Record<string, Paise>;
  if (mode === 'EQUAL') {
    if (!('participantIds' in input)) throw new RangeError('EQUAL split needs participantIds');
    if (input.participantIds.some((id) => !known.has(id))) {
      throw new RangeError('unknown participant');
    }
    amounts = equalSplit(total, orderByPosition(input.participantIds, members));
    if (Object.keys(amounts).length !== input.participantIds.length) {
      throw new RangeError('duplicate participant ids');
    }
  } else {
    if (!('amounts' in input)) throw new RangeError('ADVANCED split needs amounts');
    if (Object.keys(input.amounts).some((id) => !known.has(id))) {
      throw new RangeError('unknown participant');
    }
    const result = validateAdvanced(total, input.amounts);
    if (!result.ok) throw new RangeError(`invalid advanced split: ${result.code}`);
    amounts = input.amounts;
  }
  return orderByPosition(Object.keys(amounts), members).map((memberId) => ({
    memberId,
    amountPaise: amounts[memberId] as Paise,
  }));
}

/** Carries paid flags from the previous version of an expense onto the new shares. */
export function reconcileShares(
  prev: Expense | null,
  next: { payerId: string; shares: ShareAmount[] },
  now: string,
): Share[] {
  const prevByMember = new Map(prev?.shares.map((s) => [s.memberId, s]) ?? []);
  const samePayer = prev !== null && prev.payerId === next.payerId;
  return next.shares.map(({ memberId, amountPaise }) => {
    if (memberId === next.payerId) return { memberId, amountPaise, paid: true, paidAt: now };
    const old = prevByMember.get(memberId);
    if (samePayer && old && old.amountPaise === amountPaise) {
      return { memberId, amountPaise, paid: old.paid, paidAt: old.paidAt };
    }
    return { memberId, amountPaise, paid: false, paidAt: null };
  });
}
