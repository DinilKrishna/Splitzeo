# Splitzeo – Implementation Spec (condensed from Aizen's architecture report)

Spliito-like expense splitting. No login; group link `/g/:groupId` (nanoid 21) is the capability. INR only ("Rs 1,234.50"), integer paise everywhere. Node 20.

## Layout
npm workspaces: `shared/` (@splitzeo/shared, consumed as TS source, main `src/index.ts`), `server/` (Express+TS, Prisma+SQLite, tsx, vitest+supertest), `client/` (Vite+React+TS, React Router, TanStack Query, Tailwind, vitest+RTL, Playwright in phase 5). `docs/PROGRESS.md` updated at end of every phase.

shared/src: index, money, split, balances, settle, totals, status, schemas (zod), types. shared/test/*.test.ts

## Types
Paise=number(int). SplitMode 'EQUAL'|'ADVANCED'. Member{id,name,position}. Share{memberId,amountPaise,paid,paidAt:string|null}. Expense{id,title,amountPaise,payerId,splitMode,date 'YYYY-MM-DD',notes,createdAt,shares[]}. Group{id,name,createdAt,members[],expenses[]}. Transfer{fromMemberId,toMemberId,amountPaise} (from pays to). ExpenseStatus 'PAID'|'UNPAID'.

## Money
MAX_EXPENSE_PAISE = 1_000_000_000 (Rs 1 crore; fits Int32).
- parseRupees(str): Paise|null. Trim, strip commas/leading "Rs"/spaces; regex ^\d+(\.\d{1,2})?$; string-split conversion, no floats. null for ""/neg/3+ decimals/".5"/"5."/"1e3".
- formatRs(p,{signed?}) -> "Rs 1,234.50" always 2 decimals, en-IN grouping ("Rs 1,23,456.00"), negative "-Rs 5.00".
- formatRupeesInput(p) -> "12.50" for prefill.

## Split
- equalSplit(total, participantIds(in position order)) : Record<id,Paise>; base=floor(t/n), first (t%n) get +1. Throws RangeError for n<1,total<1,duplicates.
- validateAdvanced(total, shares) -> {ok:true}|{ok:false,code:'EMPTY'|'NON_INTEGER'|'NON_POSITIVE'|'SUM_MISMATCH',diffPaise=total-sum}. Each share integer>=1.
- buildShares(mode,total,{participantIds}|{amounts},members) dispatcher (server authoritative, client preview). orderByPosition(ids,members).
- reconcileShares(prev:Expense|null, next:{payerId,shares}, now:string): Share[]. Payer share always paid:true. Non-payer keeps prev paid/paidAt iff prev exists && prev.payerId===next.payerId && prev share exists && same amountPaise; else unpaid. Participant added -> unpaid; removed -> dropped.

## Derivation
isShareSettled(e,s)= s.memberId===e.payerId || s.paid. expenseStatus(e): UNPAID if any share unsettled else PAID. paidCount(e)->{paid,total} over non-payer shares.
computeBalances(expenses,members): for each unpaid non-payer share bal[payer]+=amt, bal[participant]-=amt; every member present; sum 0.
computeSettleUp(balances,members): Transfer[] greedy; creditors/debtors sorted by amount desc then member position; two pointers; <= n-1 transfers; deterministic.
computeMemberTotals(expenses,members): [{memberId,totalPaidPaise,totalSharePaise(all shares regardless of paid),owesUnpaidPaise,owedUnpaidPaise}].
computeGroupTotals(expenses): {all, unpaidOutstanding}. filterExpenses(expenses,'ALL'|'UNPAID'|'PAID'). tabTotals(expenses): {ALL:{count,sumPaise},UNPAID:{count,sumPaise,outstandingPaise},PAID:{count,sumPaise}}.

## Required shared tests
money parse/format/round-trip; equalSplit (1000/3 = [334,333,333], sum exact property test 200 random, dup throws); validateAdvanced cases; reconcileShares (new, title-only keeps flags, amount change resets only changed paise e.g. 1000->1001 among 3, payer change resets all, add/remove participant, advanced single edit, payer share always paid); balances (a pays 2500 among a..e: a=+2000,others -500; after c paid a=+1500,c=0; payer not participant; payer-only expense PAID; sum 0 property); settleUp (empty, 2-person, chain, determinism, <=n-1, applying transfers zeroes balances property); totals/tabs.

## DB (Prisma SQLite)
Group{id String @id, name, createdAt, members, expenses}. Member{id cuid, groupId, name, position Int, @@unique([groupId,name]) (ci enforced in app)}. Expense{id cuid, groupId, title, amountPaise Int, payerId (onDelete Restrict), splitMode String, date DateTime (UTC midnight), notes default "", createdAt, updatedAt}. Share{expenseId,memberId, amountPaise, paid Boolean default false, paidAt DateTime?, @@id([expenseId,memberId]); expense cascade, member Restrict}. WAL + busy_timeout.

## API (/api, JSON, paise ints, dates YYYY-MM-DD)
Errors: `{error:{code,message,fields?}}`; VALIDATION_ERROR 400; GROUP_NOT_FOUND/MEMBER_NOT_FOUND/EXPENSE_NOT_FOUND 404 (malformed id == unknown id); MEMBER_NAME_TAKEN 409; MEMBER_IN_USE 409; INTERNAL 500. Nested resources always scoped by groupId (other group's id -> 404). Rate limit 300/min/IP, 20 group creates/hour/IP. Body limit 100kb. No group listing endpoint.
- POST /groups {name 1..60, members[1..30] names 1..40 unique ci} -> 201 {group}
- GET /groups/:id -> {group} (members by position, expenses date desc w/ shares)
- PATCH /groups/:id {name}
- POST /groups/:id/members {name} -> 201 {member} (position max+1)
- PATCH /groups/:id/members/:mid {name} (409 MEMBER_NAME_TAKEN)
- DELETE /groups/:id/members/:mid -> 204; 409 MEMBER_IN_USE if payer or in any share
- POST /groups/:id/expenses ExpenseInput -> 201 {expense}
- PUT /groups/:id/expenses/:eid ExpenseInput -> 200 {expense} (reconcileShares)
- DELETE /groups/:id/expenses/:eid -> 204
- PUT /groups/:id/expenses/:eid/shares/:mid/paid {paid:boolean} -> {expense}; payer share rejected 400; idempotent; paidAt=now|null
ExpenseInput: {title 1..100, amountPaise int 1..MAX, payerId, date, notes<=500, splitMode:'EQUAL', participantIds[]} | {..., splitMode:'ADVANCED', shares:{memberId:paise}}. Payer need not be participant. EQUAL requires total>=n (code EQUAL_TOTAL_TOO_SMALL in message/fields). Server recomputes shares with shared code. Create/update transactional.
Security headers: Referrer-Policy no-referrer; client meta robots noindex.

## Client
Routes: / Home (recent groups from localStorage `splitzeo.recentGroups` [{id,name,visitedAt}] cap 30, upsert on every successful GET, try/catch + memory fallback, remove-from-device; create-group form), /g/:groupId (tabs ?tab=expenses|balances|members), /g/:groupId/expenses/new, /:expenseId, /:expenseId/edit, * NotFound. Unknown group -> "Group not found" page + remove from recents.
Share dialog copies origin+/g/:id with warning "Anyone with this link can edit".
Data: TanStack Query ['group',id] whole-group fetch; derive via shared fns in useMemo; refetch on focus; optimistic update only for paid checkbox (revert + toast on error).
Expenses tab: sub-tabs All/Unpaid/Paid with count+sum (Unpaid: outstanding); row: title, "Paid by X · date", amount, badge "2/4 paid"/"Settled". Empty states.
Expense form: Title, Amount (inputmode decimal, max 2 decimals, "Rs" prefix), Paid by, Date (today), Notes, Split toggle Equally|Advanced. EQUAL: member checkboxes (all default, select all/none) + live shares. ADVANCED: checkbox + amount per member; live "Rs X of Rs Y assigned — Rs Z remaining / over / Fully assigned" (text not colour only); switching Equal->Advanced prefills equal shares; save disabled until valid. Edit mode: notice + preview of which shares reset; Delete with confirm.
Expense detail: header, notes, Edit/Delete; shares table with checkbox per non-payer (aria-label "{Member} paid {Payer}"), payer row disabled checked "Paid (payer)"; footer "x of y paid · Rs outstanding".
Balances tab: Settle up card ("A pays B Rs X"/"All settled up"); member table total paid, total share, net (+owed/-owes with text); note only unpaid shares counted; group totals.
Members tab: list, inline rename, add, remove disabled w/ tooltip when used.
Design: Tailwind, mobile-first, max-w ~640 centered, AA contrast, focus rings, 44px targets; Rs only via formatRs.

## Phases
1 Scaffold+shared (+docs). 2 Server. 3 Client shell/groups/members (parallel with 2). 4 Expenses+paid flow. 5 Balances/settle-up/polish/Playwright e2e/README. Shared package frozen after phase 1 (changes noted in PROGRESS.md). Each phase: tests green + PROGRESS.md updated.
