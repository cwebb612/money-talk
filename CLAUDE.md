# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # start dev server (localhost:3033)
npm run build        # production build
npm run lint         # ESLint
npx tsc --noEmit     # type check without building

# Tests — require a running app + DB for integration
npm run test:integration   # Playwright e2e tests (tests/integration/)
npm run test:unit          # Jest unit tests (tests/unit/)

# Docker — with bundled PostgreSQL (default)
docker compose up -d       # spins up PostgreSQL + the app together
docker compose down        # stop

# Docker — bring your own PostgreSQL
docker compose -f docker-compose.external-db.yml up -d   # app only; point DATABASE_URL at an external DB
docker compose -f docker-compose.external-db.yml down

# Schema — after a change to lib/db/schema.ts
npm run db:generate -- --name <change>   # writes a new SQL file in drizzle/; commit it
```

## One-time MongoDB to PostgreSQL util

`scripts/migrate-mongo-to-postgres.ts` (`npm run migrate:from-mongo`) moves a v1 (MongoDB) install to PostgreSQL. It applies the migrations in `drizzle/`, refuses a target with rows, copies all data in one transaction, and compares the net worth series of both databases. Without `--confirm` it rolls back. It reads `MONGO_URL`, `MONGO_DB_NAME` and `DATABASE_URL` from `.env` in the repo folder; a value set in the shell wins over `.env`. It prints both targets (passwords masked) before it starts. It is not part of the Docker image. The plan and runbook are in `docs/postgres-migration.md`.

## Test data seed script

`scripts/seed-test-data.ts` populates a database with 8 synthetic accounts and 78 months of history (Jan 2020 – Jun 2026). It is useful for development and QA — never for production.

**WARNING: this script permanently deletes all existing accounts and history records before inserting test data. Verify your `.env` points at a dev or test database before running.**

```bash
# Dry run — shows the target database and exits without touching anything
npx tsx scripts/seed-test-data.ts

# Actually run it (requires --confirm to prevent accidents)
npx tsx scripts/seed-test-data.ts --confirm
```

The script reads `DATABASE_URL` from `.env` automatically and applies the schema migrations first. Running without `--confirm` always prints the target connection details and exits — it will never modify data by accident.

What gets created:
- Cash: Chase Checking, Marcus High-Yield Savings
- Investment: Fidelity Brokerage (AAPL, MSFT, VTI, AMZN), Vanguard Roth IRA (VTI, BND, VXUS), Robinhood (TSLA, NVDA, META)
- Liability: Chase Mortgage, Chase Freedom Unlimited (credit card), Honda Civic Loan (paid off mid-2024)

## Environment Variables

### Default setup — bundled PostgreSQL (`docker-compose.yml`)

Uses `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` to initialise PostgreSQL 18 and build `DATABASE_URL` internally. Copy `.env.example` to `.env`.

| Variable | Description |
|---|---|
| `POSTGRES_USER` | PostgreSQL user (created on first run) |
| `POSTGRES_PASSWORD` | PostgreSQL password (created on first run); letters and digits only, so the URL needs no encoding |
| `POSTGRES_DB` | Database name |
| `JWT_SECRET` | Secret for signing JWT tokens (min 32 chars) |
| `APP_USERNAME` | App login username |
| `APP_PASSWORD` | Plain text password — bcrypt-hashed on first startup, never stored plain; must meet the password policy |
| `COOKIE_SECURE` | Optional. `true` or `false` forces the cookie `Secure` flag; default is on for HTTPS requests (`X-Forwarded-Proto`) |

### External PostgreSQL setup (`docker-compose.external-db.yml`)

Use this when you already have a PostgreSQL server running elsewhere. Copy `.env.example.external-db` to `.env`.

| Variable | Description |
|---|---|
| `DATABASE_URL` | Full connection string (`postgres://USERNAME:PASSWORD@HOST:5432/DB`); add `?sslmode=require` for TLS. `checkStartupConfig` stops the server when it is missing |
| `JWT_SECRET` | Secret for signing JWT tokens (min 32 chars) |
| `APP_USERNAME` | App login username |
| `APP_PASSWORD` | Plain text password — bcrypt-hashed on first startup, never stored plain |

For local dev, copy the relevant `.env.example` to `.env`. The `.env` file is excluded from the Docker build context.

## Release process

1. Open a PR and add one label: `bump:patch`, `bump:minor`, or `bump:major`.
2. Merge the PR — `version-bump.yml` runs `npm version`, commits the bump to `main`, and pushes a tag (e.g. `v1.2.3`).
3. Go to **GitHub → Releases → Draft a new release**, select the tag, and publish.
4. Publishing the release triggers `docker-publish.yml`, which builds and pushes `chartester/money-talk:v1.2.3` and `:latest` to Docker Hub.

Docker images can also be published manually via **Actions → Publish to Docker Hub → Run workflow**.

## Architecture

### Auth flow

- `proxy.ts` guards all `/(app)` routes. It reads the `token` httpOnly cookie and calls `verifyToken` (a fast JWT check). Unauthenticated requests redirect to `/login`. For `/api/*` (except `/api/v1/*`) it blocks state-changing requests with `Sec-Fetch-Site` other than `same-origin`/`none` or with a non-JSON `Content-Type` (`lib/auth/csrf.ts`).
- Route handlers and the `(app)` layout call `getSessionUser()` / `getSessionUserId()` from `lib/auth/currentUser.ts`. These load the user from the DB and compare the JWT `sv` claim with `User.sessionVersion`, so a deleted user, a password change or a role change ends old sessions. Use them for every new session-gated route; never read the cookie directly.
- `instrumentation.ts` calls `checkStartupConfig` (`lib/startupChecks.ts`), which stops the server at startup when `JWT_SECRET` is missing, shorter than 32 characters, or the example value, or when `DATABASE_URL` is missing.
- The login route rate-limits attempts in memory (`lib/auth/rateLimit.ts`): 10 per username and 30 per IP in 15 minutes. An attempt counts before the password check, so parallel requests can't pass the limit. The username limiter (`passwordAttempts()` in `lib/auth/passwordAttempts.ts`) is shared with the current-password check in `PUT /api/users/[id]`, and its key comes from `usernameKey` (NFKC + lowercase), so look-alike usernames share one limit. A successful login rehashes a password hash with a cost below 12. The IP is the right-most `X-Forwarded-For` address (the one the nearest proxy added).
- Server pages that read the database call `requirePageUser()` themselves. The `(app)` layout check alone is not enough, because Next.js does not re-render a shared layout on client-side navigation.
- Changes to a user (`PUT` / `DELETE /api/users/[id]`) run one at a time through `serializeUserChange`, so two requests can't remove the last admin together.
- Auth API routes live at `app/api/auth/login` and `app/api/auth/logout`.
- On first DB connection, `lib/db/postgres.ts` applies the SQL migrations in `drizzle/`. Then `lib/db/seed.ts` creates an admin from `APP_USERNAME` + `APP_PASSWORD` only if no admin exists and the password meets the policy.

### Data model

Seven PostgreSQL tables, defined with Drizzle in `lib/db/schema.ts`. Primary keys are UUIDs; validate route IDs with `isUuid` (`lib/utils/ids.ts`) before a query, because PostgreSQL rejects a malformed UUID with an error. API responses keep the name `_id` for the ID (the public `/api/v1` uses `id`). Put new queries in the module for their table (`lib/db/*Queries.ts`). A schema change needs `npm run db:generate` and a committed SQL file in `drizzle/`:

- **users** — multi-user; username + bcrypt passwordHash (cost 12) + `role` (`admin | member`) + `sessionVersion` + `passwordChangedAt` + `lastLoginAt`. Admins manage all users; members change only their own username and password (current password required). At least one admin must remain: the last admin can't be deleted or demoted. Usernames match case-insensitively (unique index on `lower(username)`; a duplicate maps to 409 via `isUsernameConflict`). New passwords must pass `validatePassword` in `lib/auth/passwordPolicy.ts` (10+ characters, 3 of 4 character types, not common or patterned, not containing the username, max 72 bytes).
- **accounts** — `name`, `type` (`cash | investment | liability`), `institutionUrl`, `notes`. The table stores no balance, holdings or value: `lib/db/accountQueries.ts` reads them from the account's newest history entry (latest `date`, via a lateral join), and `AccountDTO` exposes `balance`, `holdings`, `currentValue` and `lastUpdated`. Shared across all users — no `userId` scoping.
- **history_entries** — time-series log: `accountId`, `value`, `holdings` (jsonb), `date`, `recordedAt` (set by the server). One entry per account and date (unique constraint); every write goes through `upsertHistoryEntry` in `lib/db/historyQueries.ts`, so a second write on a day updates the entry. Written on account create, reconcile (only when the request has a balance or holdings) and price refresh. Used to build the net worth graph and the current account state. Entries can be edited or deleted via the history UI (`PATCH`/`DELETE /api/history/entry/[entryId]`); an account's last entry can't be deleted (the delete locks the account row). Deleting an account deletes its history (foreign key). Shared across all users — no `userId` scoping.
- **notes** — free-text notes: `body`, `date` (YYYY-MM-DD or `null`), optional `accountId`, `authorId`. A dated note shows as a marker on `NetWorthChart` (snapped to the last chart point on or before its date by `attachNotesToSeries` in `lib/utils/notes.ts`); an undated note shows only on `/notes`. Session-gated CRUD at `/api/notes` and `/api/notes/[id]`. Deleting an account or a user sets the note's `accountId` / `authorId` to `null` (foreign keys). Shared across all users — no `userId` scoping.
- **goals** — financial goals: `title`, `notes`, `metric` (`netWorth | assets | investments | cash | liabilities | debtRatio | accounts` + `accountIds`; `debtRatio` is debt as a % of assets and allows only a fixed target), `direction` (`increase`, or `decrease` for debt — set by the server), `startValue`/`startDate` (snapshot at creation; reset when the metric or accounts change; a `contribution` goal can set a past `startDate` and its `startValue` comes from account history), `targetMode` (`fixed | growing | contribution | fire | coastFire`; `contribution` = "Add amount": target is `startValue` ± `targetAmount`), `targetAmount`, `targetGrowthRate` (yearly %; inflation for FIRE modes), optional `targetDate`, `fireInputs`, `status` (`active | achieved | archived`), `achievedAt`, `showOnDashboard`, `priority` (order), `template` (the suggestion key that created it). Session-gated CRUD at `/api/goals`, `/api/goals/[id]`, and `PUT /api/goals/order`. `accountIds` live in the `goal_accounts` join table; deleting an account removes its links (foreign key). The goal value lists have check constraints. Shared across all users — no `userId` scoping.
- **api_keys** — API key records: `name`, `keyHash` (SHA-256 of the key; the plaintext key is returned only once, by `POST /api/keys`), `prefix` (first 11 chars for display), `lastUsedAt`. Scoped to `userId`; deleted with their user.

### Net worth graph

The dashboard aggregates the `history_entries` table server-side (`allHistoryValues`, then `buildNetWorthSeries`): for each calendar day, take the latest snapshot per account, then sum assets and subtract liabilities. This produces the `{date, value}[]` array fed to `NetWorthChart` (Recharts `LineChart`). The same aggregation is reused by the analytics page (`app/(app)/analytics/page.tsx`), which also builds a per-account history array for the per-account chart mode.

The history page reads raw (non-aggregated) history entries instead, through `GET /api/history` (paginated, joined with account name/type). It does not touch the existing `GET /api/accounts/[id]/history`, which still returns aggregated `{date, value}[]` for the chart.

### Route groups

- `app/(auth)/` — unauthenticated pages (login)
- `app/(app)/` — auth-gated pages with the nav shell layout
- `app/(app)/analytics/` — analytics page; each card uses `CollapsibleCard`; `TrendsCard` (history chart + stats) lives in `components/analytics/`; `GrowthCalculatorCard` (in `components/analytics/growth/`) is a future-value calculator: starting amount, years, return, contributions with a yearly increase, and a stacked chart. The pure math is in `lib/utils/projection.ts`; the shared `NumberField` (number input with optional slider) and `InfoTip` (tooltip) are in `components/ui/`. Three market cards use Yahoo Finance prices through `GET /api/market/history/[ticker]` (`from` optional; USD only; `lib/market/yahoo.ts` caches each ticker for 12 hours) and the client hook `usePriceHistories` (`components/analytics/market/`): `WhatIfCard` (`components/analytics/whatif/`) backtests a plan (start amount, recurring amount, one-time buys, dividends reinvested or kept as cash) on up to 3 tickers and saves the plan in `localStorage`; `BenchmarkCard` puts the estimated deposits of investment accounts (share-count changes, `lib/utils/benchmark.ts`) into a benchmark ticker; `DividendsCard` shows the income of the current holdings (`lib/utils/dividends.ts`). The simulation, chart merge and XIRR are pure, in `lib/utils/investmentSim.ts` and `lib/utils/xirr.ts`
- `app/(app)/history/` — database-wide history page (all accounts, paginated, editable). `HistoryFiltersBar` filters by account and month range (`MonthRangePicker`) and sorts by date; `GET /api/history` accepts `accountId`, `from` and `to` (YYYY-MM-DD) and `sort` (`newest` | `oldest`). `useHistoryList` (`components/history/`) loads and pages the list. Shared filter helpers (`SORT_OPTIONS`, `todayString`) live in `lib/utils/filters.ts`; month range helpers (`MonthRange`, `monthRangeDates`, `formatMonthRange`) in `lib/utils/calendar.ts`; `Field`, `Select` and `ListCard` (list card with a summary / "Clear filters" header) in `components/ui/`; `useAccountOptions()` in `components/accounts/` loads the account list for filter and note dropdowns. The per-account equivalent is `AccountHistoryCard` on the account detail page (same endpoint and hook, with a month range and sort), not a separate route.
- `app/(app)/notes/` — notes page: a feed of all notes (oldest at the top) with the composer at the bottom; the header has an "+ Add Note" button that scrolls to the composer. `NoteFiltersBar` filters by search text, account, month range (`MonthRangePicker`) and undated notes, and sorts oldest or newest first; the logic is the pure `filterNotes` in `lib/utils/notes.ts`. The date is what puts a note on the chart; the UI says "Date" / "No date" / "undated", never "on chart". Chart notes can also be added by a click on `NetWorthChart` (opens `ChartNotesDrawer`) or by the "Chart Note" field in the reconcile form. The account detail page shows that account's notes in `AccountNotesCard`.
- `app/(app)/goals/` — goals page (server component → `GoalsClient`). One `GoalCard` per active goal (progress bar, stats, actual-vs-target `GoalChart`, up/down order, dashboard toggle, complete/archive/delete); `ClosedGoalsCard` lists achieved/archived goals. Suggested goals live in `SuggestionsDrawer` (opened by the "Suggestions" button, never shown unasked), grouped by `SUGGESTION_GROUPS`; a pick fills `GoalForm` in a `Modal` (`components/ui/Modal.tsx`). Complete, archive and delete live in the edit modal; the card shows "Mark complete" only once a goal is reached. The `millionaire` and `billionaire` templates get an icon from `components/goals/goalTheme.ts` and start with the blue / red goal color. A goal color sets the progress bar, the actual line and the card border. Card icon buttons use `IconButton` inside `HoverHint` (`components/ui/HoverHint.tsx`). The dashboard shows active goals with `showOnDashboard` in `GoalsSummaryCard` below the account list, in `priority` order; the card is hidden when none are selected.
- `app/api-doc/` — Scalar API reference UI (public; path starts with `api` so proxy skips it); served as a route handler, not a page
- `app/api/openapi.json/` — serves the OpenAPI spec as JSON; consumed by the Scalar UI
- `app/api/v1/` — public REST API, gated by `X-API-Key` header. `next.config.ts` keeps the old `/api/v1/accounts/:id/activity` path working (rewrite) and redirects `/activity` to `/history`
- `app/api/keys/` — API key CRUD, gated by session cookie
- `app/api/users/` — user CRUD, gated by session cookie; create and delete are admin-only, `PUT` is admin or self

### DB connection

`lib/db/postgres.ts` exports `connect()`, which returns a cached promise of the Drizzle database (`global._db`) to survive Next.js hot-reload without opening multiple pools. The first call applies the migrations and seeds the first admin. The pool logs idle-connection errors, so a database restart does not stop the app. `GET /api/history/net-worth` and `/api/v1/net-worth` build the full series, then keep `from`–`to` (`sliceSeries`).

### Styling

`app/globals.css` is the only file that contains color values. Each token in its `@theme static` block works as a Tailwind class (`bg-card`, `text-muted`, `border-border`) and as a CSS variable (`var(--color-card)`). The block holds the dark theme, which is the default. The `[data-theme="light"]` and `[data-theme="pink"]` blocks override the tokens for the light and pink themes. The pink theme is light-based, with a pink brand color and a faint polka-dot page background. The settings menu has a three-way Dark / Light / Pink theme picker. The default Tailwind palette is removed (`--color-*: initial`), so classes such as `text-red-400` do not exist.

- Surfaces: `bg` (page), `card`, `raised` (menus, tooltips), `subtle` (hover, badges), `border`, `control` (input borders)
- Text: `text`, `muted`
- Brand (gold in dark mode, navy in light mode, pink in pink mode): `accent` (text, links, focus rings, the main chart line, and the `bg-accent/15` tint of selected items), `primary` / `primary-hover` / `on-primary` (fills and the text on them). Use the brand color only for the brand, key values, links and primary actions. Other UI is neutral
- Meaning: `positive`, `negative`, `warning`; `danger` / `danger-hover` / `on-danger` for destructive buttons
- `goal-*` are the colors a user can pick for a goal. `chart-1` to `chart-8` are the chart series. `chart-1` is close to the brand color. The main data line uses `BRAND_COLOR` (`accent`). The chart order is colorblind-safe for neighboring series, so do not change it without a new check

Use Tailwind classes for tokens. Use `style` only for values known at runtime (for example a goal color). Two shared utilities are in `globals.css`: `field-control` (inputs, selects) and `overlay-surface` (menus, tooltips). Put `tabular-nums` on money values only, because it makes hyphens wide in Inter.

Use the shared components in `components/ui/` before you add markup: `Button` (`buttonClass` for links), `IconButton`, `TextButton`, `Card` / `CardHeader` / `CardTitle`, `CollapsibleCard`, `PageContainer` (`width`: `full`, `content`, `narrow`), `PageHeader`, `Field`, `Input`, `Textarea`, `Select`, `DatePicker` (styled calendar popover; use it instead of `type="date"`; date math in `lib/utils/calendar.ts`), `MonthRangePicker` (pick a start and an end month; `null` means all time), `NumberField`, `SegmentedControl`, `Badge`, `FormError`, and the `useClickOutside` hook. `Drawer` and `Modal` are both built on `Overlay`. `ConfirmDialog` (built on `Modal`) asks before a destructive action; it shows its `errorMessage` when `onConfirm` fails, or the text of a thrown `ConfirmActionError` (use it for server error text); never use the browser `confirm()`, `alert()` or `prompt()`. The app header is in `components/layout/`. On desktop, `MainNav` shows a label only for the current page or on hover or keyboard focus. Its hover state keeps labels to the right open while the pointer moves left, so links do not move away from the pointer; keep this behavior.

Charts share `components/charts/`: `chartTheme.ts` (colors, axis and tooltip props), `AreaGradient`, `ChartEmpty`, and `BreakdownCard` (the holdings pie chart).

`lib/theme.ts` saves the theme in `localStorage`. An inline script in `app/layout.tsx` applies it before the first paint on every page.

### Breakpoints

Named breakpoints live in `app/globals.css` (`@theme`: `--breakpoint-phone` 30rem, `--breakpoint-tablet` 40rem, `--breakpoint-desktop` 64rem) and give the Tailwind variants `phone:`, `tablet:` and `desktop:`. The app header always stays on one row if it fits. Below `phone`, "+ Add Account" shows only "+" to save space. `lib/breakpoints.ts` holds the same values for JS media queries. Use these instead of `sm:` and `lg:`.

### Key utilities

- `lib/utils/format.ts` — shared date and label formatting: `formatDate` (YYYY-MM-DD), `formatTimestamp`, `formatMonthYear`, `formatSignedUSD`
- `lib/utils/money.ts` — `calculateAccountValue(account)` (pure, no DB) and `formatUSD(value)`
- `lib/utils/accountInput.ts` and `lib/utils/holdings.ts` — request parsing for accounts: `parseAccountFields`, `parseAccountState`, `parseEntryDate` (real calendar date, default today), `parseHoldings`, `isFiniteNumber`. `isDateString` in `lib/utils/filters.ts` rejects impossible dates
- `lib/utils/goals.ts` — pure goal logic: `metricValue`, `targetAt` (fixed, growing, FIRE, Coast FIRE targets over time), `goalProgress`, `buildMetricSeries`, `projectCompletion`, `requiredMonthly`, `suggestGoals`, `validateGoalFields`. FIRE math is in `lib/utils/fire.ts`
- `lib/auth/session.ts` — `signToken`, `verifyToken`, `setSessionCookie`, `clearSessionCookie`
- `lib/auth/password.ts` — `hashPassword`, `comparePassword`, `needsRehash`, `burnPasswordCompare` (equal timing for unknown usernames) (bcryptjs, saltRounds: 12)
- `lib/auth/apiKey.ts` — `generateApiKey()`, `hashApiKey()`, `validateApiKey(request)` (looks up `keyHash` and sets `lastUsedAt`; a deleted user's keys are deleted by a foreign key)
- `lib/auth/passwordPolicy.ts` — pure `validatePassword`, `passwordChecks` (live checklist in `components/users/PasswordChecklist.tsx`), `validateUsername`
- `lib/utils/url.ts` — `isHttpUrl`; account `institutionUrl` must be http or https
- `lib/swagger.ts` — `getApiDocs()` builds the OpenAPI spec via `next-swagger-doc`; all paths are defined inline in the spec definition (not via JSDoc scanning); `app/api/_docs/routes.ts` is an empty placeholder that satisfies the required `apiFolder` parameter
