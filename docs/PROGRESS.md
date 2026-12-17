# Splitzeo Progress

## Phase checklist

- [x] Phase 1: Scaffold + shared package
- [x] Phase 2: Server
- [x] Phase 3: Client shell, groups, members
- [x] Phase 4: Expenses + paid flow
- [x] Phase 5: Balances, settle-up, polish, Playwright e2e, README

## Phase 1: Scaffold + shared

### Built

- npm workspaces monorepo (`shared`, `server`, `client`; the latter two do not exist yet and npm ignores them). Node 20 (`.nvmrc`, `engines >=20`).
- Root: `tsconfig.base.json` (strict, noUncheckedIndexedAccess), ESLint 9 flat config (typescript-eslint), Prettier, scripts `test`, `build` (tsc --noEmit), `lint`, `dev` (delegates to workspaces that define it).
- `@splitzeo/shared` (TS source, `main: src/index.ts`): types, money, split, balances, settle, totals, status, zod schemas. API contract copied to `docs/API.md`.
- 83 vitest tests (including fast-check property tests) covering every item in the spec's "Required shared tests".

### Decisions

- All math is integer paise; `parseRupees` converts by string manipulation and returns null beyond the safe-integer range.
- `buildShares` returns `{memberId, amountPaise}[]` in member position order and throws `RangeError` on invalid input or unknown member ids (server maps to 400).
- `reconcileShares` takes `next.shares` as that same array shape; the payer share gets `paid: true, paidAt: now` (when payer is a participant).
- `validateAdvanced` includes `diffPaise` on every failure code.
- `formatRs(p, {signed: true})` prefixes `+` for positive values; negatives always `-Rs`.
- Extra export beyond spec: `groupNameInput` (for PATCH /groups/:id), `ExpenseFilter`, `TabTotals`, `MemberTotals`, schema-inferred input types.
- `expenseInput.notes` defaults to `""` when omitted.
- Tie-break in settle-up: amount desc, then member position asc.

### How to run

```
source ~/.nvm/nvm.sh && nvm use 20
npm install
npm test          # vitest in shared
npm run build     # tsc --noEmit
npm run lint
```

### Open items

- `EQUAL_TOTAL_TOO_SMALL` (total < n) is enforced by `equalSplit` throwing RangeError; server must translate it to the VALIDATION_ERROR response.
- Server must also check that payerId/participantIds belong to the group (schemas only check shape).
- Shared is frozen after this phase; later changes must be noted here.

## Phase 2: Server

### Built

- `server/` (`@splitzeo/server`): Express 4 + TypeScript run with tsx, Prisma 6 + SQLite. Schema and the `init` migration live in `server/prisma/`. `.env.example` has `DATABASE_URL`, `PORT=4000`, `CLIENT_ORIGIN`.
- `src/app.ts` is the `createApp({prisma, clientOrigin, rateLimit, accessLog})` factory with every route from `docs/API.md`; `src/index.ts` starts it on `PORT` (default 4000); `src/db.ts` opens Prisma and sets `journal_mode=WAL` and `busy_timeout=5000`.
- Validation uses the shared zod schemas. Shares are always recomputed on the server with shared `buildShares` and `reconcileShares`. Create is a single nested write; update replaces shares inside a `$transaction`.
- Rate limits: 300/min/IP overall, 20 group creates/hour/IP. Body limit 100kb. CORS for `CLIENT_ORIGIN` (default `http://localhost:5173`). `Referrer-Policy: no-referrer`. The access log redacts group ids to 4 chars.
- Tests: supertest + vitest, a fresh temp SQLite per test file (migrations applied with `prisma migrate deploy`): 42 tests in `server/test/`.

### Decisions and deviations

- Oversized body returns 413 `PAYLOAD_TOO_LARGE`; rate limit returns 429 `RATE_LIMITED`; unknown `/api` routes return 404 `NOT_FOUND`; malformed JSON returns 400 `VALIDATION_ERROR` (codes not listed in the spec).
- `EQUAL_TOTAL_TOO_SMALL` is returned as a 400 `VALIDATION_ERROR` with that code in the message and `fields.amountPaise`.
- Shared `RangeError`s (e.g. advanced SUM_MISMATCH) become 400 `VALIDATION_ERROR` with the text in `fields.shares` / `fields.participantIds`.
- Paid endpoint: payer share is rejected with 400 even if the payer has no share row; non-participants get 404 `MEMBER_NOT_FOUND`. Setting the same value is a no-op (paidAt kept).
- `Member -> Group` is `onDelete: Cascade` (spec was silent); expense payer and share member are `Restrict`.
- No shared changes were needed.

### How to run

```
source ~/.nvm/nvm.sh && nvm use 20
npm install
cp server/.env.example server/.env
npm run db:migrate -w server     # applies migrations to server/prisma/dev.db
npm run dev:server               # http://localhost:4000
npm test -w server
```

### curl smoke test

```
G=$(curl -s -XPOST localhost:4000/api/groups -H 'content-type: application/json' \
  -d '{"name":"Trip","members":["a","b","c","d","e"]}')
GID=$(echo "$G" | jq -r .group.id); A=$(echo "$G" | jq -r .group.members[0].id)
IDS=$(echo "$G" | jq -c '[.group.members[].id]')
curl -s -XPOST localhost:4000/api/groups/$GID/expenses -H 'content-type: application/json' \
  -d "{\"title\":\"Hotel\",\"amountPaise\":250000,\"payerId\":\"$A\",\"date\":\"2026-01-10\",\"notes\":\"\",\"splitMode\":\"EQUAL\",\"participantIds\":$IDS}"
```

Run once against a real server: group created (201), expense created (201) with five shares of 50000 paise and the payer share paid; unknown group returned 404.

### Open items

- Client origin is a single value (`CLIENT_ORIGIN`); production serving of the built client is not set up.

## Phase 3 - Client shell, groups, members

### Built

- `client/` workspace (`@splitzeo/client`): Vite 5 + React 19 + TS, Tailwind v4 (`@tailwindcss/vite`), React Router 7, TanStack Query 5, vitest + RTL + jest-dom. Dev server on 5173, `/api` proxied to `http://localhost:4000`. Vite pinned to 5 / plugin-react 4 to match the root vitest 2.
- Routes: `/`, `/g/:groupId` (tabs via `?tab=`), `/g/:groupId/expenses/new|:expenseId|:expenseId/edit` (placeholders for Phase 4), `*` NotFound. `index.html` has meta robots noindex and no-referrer.
- `src/api/client.ts` (`request`, `ApiError{status,code,message,fields}`, network errors become status 0) and `src/api/hooks.ts` with every hook from API.md: `useGroup`, `useCreateGroup`, `useRenameGroup`, `useAddMember`, `useRenameMember`, `useDeleteMember`, `useCreateExpense`, `useUpdateExpense`, `useDeleteExpense`, `useSetPaid` (optimistic, reverts on error). Mutations invalidate `['group', id]`.
- `src/lib/recentGroups.ts` (key `splitzeo.recentGroups`, cap 30, newest first, corrupted JSON -> empty, memory fallback), `src/lib/format.ts` (re-exports `formatRs`/`formatRupeesInput`, `formatDate`, `groupUrl`).
- Home (recent groups with Forget, create-group form with member rows, min 1, validated with shared `createGroupInput`), Group page (sticky header, Share dialog with copy + fallback + "Anyone with this link can edit" warning, tab bar), fully working Members tab (inline rename, add, remove disabled with tooltip when used as payer/in any share, 409 handled), group-not-found page (recents entry removed on 404).

### Decisions

- Recents are upserted inside the group query function (every successful GET) and removed on 404.
- Share dialog is a plain `role="dialog"` div (Escape and backdrop close), not `<dialog>`.
- Expenses/Balances tabs are "coming soon" placeholders.

### Tests

- `npm test -w client`: 20 tests (recentGroups 8, CreateGroupForm 6, MembersTab 6). tsc, eslint and `vite build` pass. Not yet browser-tested against the server.

### Open items

- Phase 4: expense pages/forms, paid checkbox UI with toast on revert; Phase 5: Balances tab.

## Phase 4 - Expenses + paid flow

### Built

- Expenses tab (`components/ExpensesTab.tsx`): All/Unpaid/Paid sub-tabs with count + sum (Unpaid shows outstanding) from shared `tabTotals`/`filterExpenses`; rows with title, "Paid by X · date", amount, badge "n/m paid" or "Settled"; empty states; "Add expense" link.
- Expense form (`components/ExpenseForm.tsx`, pages `ExpenseFormPage` for `/expenses/new` and `/:expenseId/edit`): Equally (member checkboxes, select all/none, live shares via `equalSplit`, total < n message) and Advanced (per-member amounts, text summary "Rs X of Rs Y assigned — remaining/over/Fully assigned", Equal -> Advanced prefill); save disabled until valid (`validateAdvanced`). Edit mode shows a reset notice and a preview computed with `reconcileShares`; server VALIDATION_ERROR fields map to inline errors.
- Expense detail (`pages/ExpenseDetailPage.tsx`): header, notes, Edit/Delete (inline confirm in `DeleteExpense.tsx`), shares table with per-member checkbox (`aria-label` "{Member} paid {Payer}"), disabled payer row "Paid (payer)", footer "x of y paid · Rs outstanding", error message when the optimistic update reverts. Unknown expense shows "Expense not found".
- `GroupGate` shared loader for the expense pages; `ExpensePlaceholder` removed.

### Decisions

- Revert notice is an inline `role="alert"` message on the detail page rather than a floating toast.
- Date defaults to the user's local today; the form saves with the first member as the default payer.
- Delete confirmation is an inline panel (no `window.confirm`).

### Tests

- `npm test -w client`: 34 tests (new: ExpensesTab 4, ExpenseForm 6, ExpenseDetailPage 4). `npm run build` and `npm run lint` pass. Not yet browser-tested.

### Open items

- Phase 5: Balances tab, settle-up, polish, Playwright e2e, README.

## Phase 5a - Balances tab + polish

### Built

- `components/BalancesTab.tsx` (derived in `useMemo` from `computeBalances`, `computeSettleUp`, `computeMemberTotals`, `computeGroupTotals`): Settle up card ("A pays B Rs X" / "All settled up"), member table (total paid, total share, net as text "+Rs X owed" / "-Rs X owes" / "Settled"), note that only unpaid shares count, group totals. Replaces the placeholder in `GroupPage`.
- Inline SVG favicon in `client/index.html` (removes the `/favicon.ico` 404).

### Tests

- `npm test`: shared 83, server 42, client 36 (new: BalancesTab 2; the paid-checkbox revert test already existed in ExpenseDetailPage). build, lint and prettier check pass.

### Open items

- Phase 5b: Playwright e2e, README.

## Phase 5b - Playwright e2e + README

### Built

- `e2e/` (root-level, not a workspace): `playwright.config.ts` (chromium only, `webServer` for server and client, fully parallel), `server.ts` (e2e-only entry running the real app without rate limiting), `splitzeo.spec.ts` (9 tests), nested `.gitignore` for reports. Root script `test:e2e`; `@playwright/test` is a root devDependency.
- The server entry points at a temp SQLite file in the OS temp dir, deleted and migrated with `prisma migrate deploy` on each run, so `dev.db` is untouched.
- Specs (each makes its own group, mostly via the API): create group via UI, equal split (Rs 333.34/333.33/333.33), advanced remaining/over/fully assigned, paid checkbox -> counter and Balances, edit reset preview, delete with confirm, share warning, unknown group, member rename/add.
- `README.md` at the repo root.

### Notes

- Rs 1000 splits as Rs 333.34 / 333.33 / 333.33 (the first member takes the extra paisa).
- Paid checkbox is clicked with `click()` plus an assertion, since the optimistic update lands asynchronously and `check()` verifies state immediately.

### Tests

- `npm run test:e2e`: 9 passed (run repeatedly, stable). `npm test`, build and lint pass.

## Design restyle

### Done

- Warm palette (peach, greige, mocha, cocoa, espresso plus whites) as Tailwind v4 tokens in `client/src/index.css` `@theme`, with larger radii (8 to 32px), soft espresso-tinted shadows and a rounded system font stack.
- `components/ui.ts` holds the shared styles: pill buttons (primary, secondary, ghost, danger), filled inputs with a 1px inset mocha ring, badges, alerts, card and icon-link strings.
- Cards and rows use fills and shadows instead of borders; group tabs and the Equally/Advanced toggle are pill segments; expense sub-tabs are tinted tiles; dialog is a rounded sheet with a blurred backdrop; theme-color and favicon updated.
- Styling classes only: no copy, roles, aria or label changes; client tests and e2e specs unchanged.

### Contrast (WCAG ratios)

cocoa/white 8.2, white/cocoa-hover 10.5, cocoa/peach 6.3, cocoa/peach-hover 5.7, muted/white 6.1, muted/field 5.3, muted/tint 4.9, danger/danger-bg 7.0, white/danger-hover 10.6, success/success-bg 6.2, cocoa/warn-bg 7.1. Input ring mocha/field 3.3 and mocha/white 3.8 (non-text 3:1). Disabled text was darkened in fix round 2 to #7A6553 (4.50 on the disabled fill #EFE7DF, 5.22 on page).

### Tests

- npm test, build, lint and test:e2e pass: shared 83, server 42, client 38 (ShareDialog 2 added in fix round 2: focus-in, Tab trap, focus restore), e2e 9.
- Fix round 2 (after browser QA): sub-tab text 12px, disabled text contrast, Advanced form row alignment, Share dialog focus management.
- Known deviation: paid-revert error is an inline role=alert, not a toast (SPEC says toast).
- Spec note: the 334/333/333 example in SPEC.md means 1000 paise (Rs 10); Rs 1000 shows as 333.34/333.33/333.33.

## UI polish

### Done

- Sticky navbar on every page (`Layout.tsx`: logo mark, brand, Home link, page actions such as Share); content in a `max-w-6xl` container with `px-4 sm:px-6 lg:px-8`; `PageTitle` replaces document-style headers.
- Wider layouts: Home is a two-column grid (recent groups + create form) on desktop; expense rows, balances cards and the detail page use grids; expense form fields are paired in a card.
- Shared `ui.ts` strings (`section` card, `addTile`, `btnSm`); placeholders added ("Member name", "Add a member"); add-member is a dashed "+ Add member" tile on Create group and a compact input + "+ Add" row in the Members tab; create-group remove is a compact icon button (aria-label unchanged).
- Paid checkbox on the expense detail page no longer saves instantly: ticking or unticking shows Save and Cancel beside the box. Save sends the PUT, then shows "Saved" briefly; on error the pending state is kept and an inline `role="alert"` message appears. The counter and outstanding total show the saved state until Save (simplest reliable option).

### Tests

- Client tests updated for the Save flow (pending tick, Cancel, Save persists, Save error) ; e2e paid tests click Save and wait for the response.
- Advanced split has no total input: the total is the sum of the member amounts (shown as "Total Rs X"); the client sends that sum as amountPaise.
