# Splitzeo

Split shared expenses with friends, in the style of Spliit. There are no accounts: a group is reached through its link (`/g/:groupId`), and anyone with the link can view and edit it. Amounts are in Indian rupees only.

## Stack

- Client: Vite, React 19, TypeScript, React Router, TanStack Query, Tailwind CSS
- Server: Express, TypeScript, Prisma with Postgres (Neon)
- Shared: `@splitzeo/shared`, TypeScript source for money, split, balance and settle-up logic plus zod schemas
- Tests: Vitest (+ React Testing Library, supertest, fast-check), Playwright (chromium) for end to end

## Layout

```
shared/   money, split, balances, settle-up, totals, zod schemas (consumed as TS source)
server/   Express API, Prisma schema and migrations
client/   React app
e2e/      Playwright config, e2e-only server entry and specs
docs/     API.md, SPEC.md, PROGRESS.md
```

## Prerequisites

Node 20 (see `.nvmrc`).

```
source ~/.nvm/nvm.sh && nvm use
```

## Install and set up

```
npm install
cp server/.env.example server/.env   # set DATABASE_URL and DATABASE_URL_UNPOOLED to your Neon database
npm run db:migrate -w server         # applies migrations to that database
```

The database is Neon Postgres. `DATABASE_URL` is the pooled connection string the app uses; `DATABASE_URL_UNPOOLED` is the direct one Prisma uses for migrations. Both come from the Neon dashboard (Connect). Never commit real values; `.env`, `.env.local` and `.env.test` are git-ignored.

## Run in development

```
npm run dev                       # starts both: API http://localhost:4000, app http://localhost:5173

# or separately, in two terminals:
npm run dev:server                # http://localhost:4000
npm run dev:client                # http://localhost:5173, proxies /api to :4000
```

### Open it from another device (phone, laptop) on the same Wi-Fi

```
npm run dev:lan                   # same as dev, but the client listens on all network interfaces
```

Vite prints a `Network:` URL such as `http://192.168.x.x:5173`; open that on the other device. The browser only talks to port 5173; the client proxies `/api` to the API. (The API server itself also listens on all interfaces, port 4000, as Express does by default; there is no login, so use this only on networks you trust.) If the page does not load, allow port 5173 through the host firewall. Group links copied from the Share dialog use the address you opened, so they work on the same network only.

## Tests

```
npm test                          # unit and integration tests in all workspaces
npx playwright install chromium   # once
npm run test:e2e                  # end to end
```

The e2e run starts its own server and client through Playwright's `webServer` (ports 4000 and 5173 must be free). It reads `TEST_DATABASE_URL` and `TEST_DATABASE_URL_UNPOOLED` from `.env.test`, which point at a separate Neon `test` branch (never production). Each run creates its own Postgres schema there and drops it afterwards. The e2e server entry (`e2e/server.ts`) disables rate limiting. Reports go to `e2e/playwright-report` and `e2e/test-results`, which are git-ignored.

## Build and lint

```
npm run build                     # type-checks every workspace; client also runs vite build
npm run lint
```

## Environment variables (server)

| Variable        | Default                 | Purpose             |
| --------------- | ----------------------- | ------------------- |
| `DATABASE_URL`  | (required)              | Neon pooled URL    |
| `DATABASE_URL_UNPOOLED` | (required)      | Neon direct URL, used for migrations |
| `PORT`          | `4000`                  | API port            |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

## API

See [docs/API.md](docs/API.md).

## Money model

All amounts are integer paise (1 rupee = 100 paise), never floats. Equal splits give the extra paise to the first members in position order. Money is displayed through `formatRs` (for example `Rs 1,23,456.50`).

## Notes

- The group link is the capability: there is no authentication, so share it only with people you trust.
- INR only.
- Balances count only unpaid shares; marking a share paid settles it.
- Production serving of the built client is not set up.
