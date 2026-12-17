import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateGroupInput, Expense, ExpenseInput, Group, Member } from '@splitzeo/shared';
import { ApiError, request } from './client';
import { removeRecentGroup, upsertRecentGroup } from '../lib/recentGroups';

export const groupKey = (id: string) => ['group', id] as const;

async function fetchGroup(id: string): Promise<Group> {
  try {
    const { group } = await request<{ group: Group }>('GET', `/groups/${encodeURIComponent(id)}`);
    upsertRecentGroup({ id: group.id, name: group.name });
    return group;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) removeRecentGroup(id);
    throw e;
  }
}

export function useGroup(id: string) {
  return useQuery({ queryKey: groupKey(id), queryFn: () => fetchGroup(id) });
}

export function useCreateGroup() {
  return useMutation({
    mutationFn: (input: CreateGroupInput) =>
      request<{ group: Group }>('POST', '/groups', input).then((r) => r.group),
  });
}

/** Mutation whose success refetches the whole group. */
function useGroupMutation<V, R>(groupId: string, fn: (vars: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: groupKey(groupId) }),
  });
}

const g = (id: string) => `/groups/${encodeURIComponent(id)}`;

export function useRenameGroup(groupId: string) {
  return useGroupMutation(groupId, (name: string) =>
    request<{ group: Group }>('PATCH', g(groupId), { name }),
  );
}

export function useAddMember(groupId: string) {
  return useGroupMutation(groupId, (name: string) =>
    request<{ member: Member }>('POST', `${g(groupId)}/members`, { name }).then((r) => r.member),
  );
}

export function useRenameMember(groupId: string) {
  return useGroupMutation(groupId, (v: { memberId: string; name: string }) =>
    request<{ member: Member }>(
      'PATCH',
      `${g(groupId)}/members/${encodeURIComponent(v.memberId)}`,
      {
        name: v.name,
      },
    ),
  );
}

export function useDeleteMember(groupId: string) {
  return useGroupMutation(groupId, (memberId: string) =>
    request<void>('DELETE', `${g(groupId)}/members/${encodeURIComponent(memberId)}`),
  );
}

export function useCreateExpense(groupId: string) {
  return useGroupMutation(groupId, (input: ExpenseInput) =>
    request<{ expense: Expense }>('POST', `${g(groupId)}/expenses`, input).then((r) => r.expense),
  );
}

export function useUpdateExpense(groupId: string) {
  return useGroupMutation(groupId, (v: { expenseId: string; input: ExpenseInput }) =>
    request<{ expense: Expense }>(
      'PUT',
      `${g(groupId)}/expenses/${encodeURIComponent(v.expenseId)}`,
      v.input,
    ).then((r) => r.expense),
  );
}

export function useDeleteExpense(groupId: string) {
  return useGroupMutation(groupId, (expenseId: string) =>
    request<void>('DELETE', `${g(groupId)}/expenses/${encodeURIComponent(expenseId)}`),
  );
}

/** Optimistic: flips the share locally, reverts on error, refetches on settle. */
export function useSetPaid(groupId: string) {
  const qc = useQueryClient();
  const key = groupKey(groupId);
  return useMutation({
    mutationFn: (v: { expenseId: string; memberId: string; paid: boolean }) =>
      request<{ expense: Expense }>(
        'PUT',
        `${g(groupId)}/expenses/${encodeURIComponent(v.expenseId)}/shares/${encodeURIComponent(v.memberId)}/paid`,
        { paid: v.paid },
      ).then((r) => r.expense),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Group>(key);
      if (previous) {
        const paidAt = v.paid ? new Date().toISOString() : null;
        qc.setQueryData<Group>(key, {
          ...previous,
          expenses: previous.expenses.map((e) =>
            e.id !== v.expenseId
              ? e
              : {
                  ...e,
                  shares: e.shares.map((s) =>
                    s.memberId === v.memberId ? { ...s, paid: v.paid, paidAt } : s,
                  ),
                },
          ),
        });
      }
      return { previous };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
