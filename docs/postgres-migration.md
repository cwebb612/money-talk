# Migration plan: MongoDB to PostgreSQL

Status: plan, not started. Written 2026-12-08 against v1.16.0. Revised 2026-12-15 after a review (see "Review changes" below).

This document describes every change that moves money-talk from MongoDB (Mongoose) to PostgreSQL. It also contains the one-time util that creates the PostgreSQL schema and copies the data of an existing install into it. Backward compatibility is not a goal: the app has one user, so the plan changes IDs, environment variables and Docker Compose files freely.

The flow:

1. Release a new major version of the app that uses only PostgreSQL.
2. Run the one-time util from a development machine. It creates all tables in an empty PostgreSQL database and copies everything from MongoDB. The util is never part of the Docker image.
3. Start the new container against the PostgreSQL database.

Review changes (2026-12-15):

- The `refresh-prices` route is now in the plan. It must use the history upsert, or the new unique `(account_id, date)` rule makes it fail.
- Same-day duplicate history entries are normal (each price refresh adds one). Section 12 now describes the visible effect.
- The util now applies the schema migrations itself. There is no separate `drizzle-kit migrate` step.
- The util now compares the full net worth series that it gets from the raw MongoDB data with the series from PostgreSQL.
- The runbook now covers the real setup: external MongoDB, external PostgreSQL, and the util on a development machine.
- Small items: `serializeUserChange` moves out of `userQueries.ts`, goal value lists get check constraints, and `Holding` and `FireInputs` have one definition each.

Second pass (2026-12-15): simpler, with better behavior where MongoDB was weak:

- An account's current balance, holdings and value now come from its newest history entry. The `accounts` table no longer stores copies of them, so they cannot drift apart. `lib/utils/historySync.ts` goes away.
- The server sets `recorded_at` to the time of the write. Clients send only the calendar date.
- The net worth endpoints filter by calendar date after they build the full series, so the first days of a range include every account.
- Routes reject bad dates and numbers with 400, and a duplicate username with 409, before PostgreSQL can return a 500 error.
- A history delete locks the account row, so two deletes at the same time cannot remove the last entry.
- The connection pool logs idle-connection errors instead of crashing the app when the external database restarts.

## Implementation notes (2026-12-15)

Phases 1 to 3 are built on the branch `postgres-migration`. Differences from the text below:

- `validateApiKey` has no user check. The foreign key deletes a user's keys.
- `/api/history` sorts entries on the same date by account name, not by `recordedAt`.
- An account `PUT` writes a history entry only when it has a balance or holdings. Holding rows with a blank ticker are dropped.
- `scripts/seed-test-data.ts` applies the migrations before it writes, so it works on an empty database.
- The util `scripts/migrate-mongo-to-postgres.ts` is in the repo (copied from section 6). `tsx` is a dev dependency.
- The util also reads `.env` (`process.loadEnvFile`); shell values win. The code in section 6 does not show this.

## Contents

1. [Summary](#1-summary)
2. [Decisions](#2-decisions)
3. [What uses MongoDB today](#3-what-uses-mongodb-today)
4. [Target schema](#4-target-schema)
5. [Code changes](#5-code-changes)
6. [One-time data migration util](#6-one-time-data-migration-util)
7. [Rehearsal with a copy of the real data](#7-rehearsal-with-a-copy-of-the-real-data)
8. [Cutover runbook](#8-cutover-runbook)
9. [Rollback](#9-rollback)
10. [Cleanup](#10-cleanup)
11. [Time estimate](#11-time-estimate)
12. [Risks and known behavior changes](#12-risks-and-known-behavior-changes)
- [Appendix A: generated SQL](#appendix-a-generated-sql)

## 1. Summary

- The app has 6 MongoDB collections and about 50 files that touch Mongoose (37 call sites of `connect()`).
- The data model is small and already relational: every reference (`accountId`, `authorId`, `userId`, `accountIds`) points to another collection. PostgreSQL fits it well.
- The work has 5 phases: (1) schema and infrastructure, (2) rewrite the data layer, (3) tests, seed script and docs, (4) a rehearsal with a copy of the real data, (5) the cutover.
- The cutover is a short outage (20 to 30 minutes). The MongoDB data stays untouched, so a rollback is always possible until you drop the MongoDB database.
- The first version of the data script was tested on 2026-12-08 against PostgreSQL 18.4 and MongoDB 7 test data that included orphan records, duplicate history entries and a legacy plaintext API key. The 2026-12-15 revision (schema step, series check, grouped notices) is not tested yet. The rehearsal in section 7 tests it.

## 2. Decisions

| Topic | Decision | Reason |
|---|---|---|
| Database | PostgreSQL 18 (`postgres:18` image) | Current major version. |
| Data access | [Drizzle ORM](https://orm.drizzle.team) with `node-postgres` (`pg`) | Typed queries from a TypeScript schema, plain SQL when needed, and SQL migration files from `drizzle-kit`. No code generation step at build time. |
| Target setup | MongoDB and PostgreSQL both run on external servers. The app container gets only `DATABASE_URL`. | This is the real install. The bundled `docker-compose.yml` still gets a `postgres` service as the repo default, but the runbook does not use it. |
| Data util | `scripts/migrate-mongo-to-postgres.ts`, run with `tsx` from a development machine. It applies the schema, then copies the data. | Not in the Docker image: the runner stage copies only `.next`, `public` and `drizzle`, and `mongodb` is a dev dependency. The Docker host needs no Node.js and no repo checkout. |
| Schema migrations | `drizzle-kit generate` makes SQL files in `drizzle/`. The data util and the app both apply them with `migrate()` from `drizzle-orm/node-postgres/migrator`. | Replaces `lib/db/migrations.ts`. Both record the applied files in the `drizzle.__drizzle_migrations` table, so the app finds nothing to do on its first start. The startup flow stays the same: migrate, then `seedUser()`. |
| Primary keys | `uuid` with `gen_random_uuid()` | The script makes new IDs and maps every ObjectId to its UUID. Old URLs such as `/accounts/<objectId>` stop working. That is acceptable. |
| ID name in JSON | Keep `_id` in every DTO and API response | The UI and the public `/api/v1` API use `_id` everywhere. The DTO mappers set `_id: row.id`. A rename to `id` is a separate task. |
| Money and numbers | `double precision` | Same as a JavaScript `number` and the Mongo `double`. `numeric` returns strings from `pg` and changes every calculation. |
| Calendar dates (`date`, `startDate`, `targetDate`, `achievedAt`) | `date` column, Drizzle `mode: "string"` | Real date type with range queries. The app still reads and writes `YYYY-MM-DD` strings. |
| Timestamps | `timestamptz` | Same meaning as a Mongo `Date`. |
| Holdings | `jsonb` array on `history_entries` only | Holdings are always read and replaced as a whole list. No query filters by ticker. |
| Current account state | Read from the newest history entry (latest `date`) of each account. `accounts` keeps only name, type, URL and notes. | Today `balance`, `holdings` and `currentValue` are copies, kept in step by hand in 3 routes and `historySync.ts`. The copies can drift: the reconcile route picks the "latest" entry by `recordedAt`, but `historySync.ts` picks it by `date`. One source removes that bug class. The API still returns `balance`, `holdings` and `currentValue`, so the UI does not change. |
| `recorded_at` | Always `now()` on the server | Today the reconcile route turns the picked date into a midnight UTC timestamp. The value is only an audit time, so the server sets it. |
| `fireInputs` | `jsonb` | One small object that the app reads and writes as a whole. |
| `goal.accountIds` | Join table `goal_accounts` | Gives foreign keys, so an account delete removes the link without app code (`$pull` goes away). |
| Delete behavior | Foreign keys: history and goal links `on delete cascade`; notes `on delete set null` (account and author); API keys `on delete cascade` | Replaces the manual clean-up code in the account and user delete routes. See section 12 for the one visible change. |
| Case-insensitive usernames | Unique index on `lower(username)`, and lookups with `lower(username) = lower($1)` | Replaces the Mongo collation `{ locale: "en", strength: 2 }`. |
| History table name | `history_entries` | The old collection name `activities` was kept only for data compatibility. The rule in `CLAUDE.md` about it goes away. |

## 3. What uses MongoDB today

Collections: `users`, `accounts`, `activities` (history), `notes`, `goals`, `apikeys`.

| Area | Files |
|---|---|
| Connection, models, startup migrations | `lib/db/mongodb.ts`, `lib/db/defineModel.ts`, `lib/db/migrations.ts`, `lib/db/seed.ts`, `lib/db/models/*.ts` (6 files) |
| Query helpers | `lib/db/goalQueries.ts`, `lib/db/noteQueries.ts`, `lib/db/userQueries.ts`, `lib/utils/historySync.ts` |
| Auth | `lib/auth/currentUser.ts`, `lib/auth/apiKey.ts`, `app/api/auth/login/route.ts` |
| Server pages | `app/(app)/page.tsx`, `app/(app)/analytics/page.tsx`, `app/(app)/goals/page.tsx` |
| Session API routes | `app/api/accounts/**` (5 files, including `[id]/refresh-prices`), `app/api/history/**` (3), `app/api/goals/**` (3), `app/api/notes/**` (2), `app/api/keys/**` (2), `app/api/users/**` (2) |
| Public API routes | `app/api/v1/accounts/route.ts`, `app/api/v1/accounts/[id]/history/route.ts`, `app/api/v1/net-worth/route.ts` |
| Type-only imports | `lib/utils/money.ts` (`IAccount`, `IHolding`) and 7 components that import `AccountType` from `lib/db/models/account` |
| Scripts and tests | `scripts/seed-test-data.ts`, `tests/unit/defineModel.test.ts`, `tests/unit/historyEntry.test.ts`, `tests/unit/userQueries.test.ts` |
| Infrastructure and docs | `package.json`, `Dockerfile`, `docker-compose.yml`, `docker-compose.no-mongo.yml`, `docker-compose.local.yml`, `.env.example`, `.env.example.no-mongo`, `.gitignore`, `lib/swagger.ts`, `README.md`, `CLAUDE.md` |

Mongo features in use, and their replacements:

| Mongo use today | Where | PostgreSQL / Drizzle replacement |
|---|---|---|
| `Model.find(filter).sort(...).lean()` | everywhere | `db.select().from(t).where(...).orderBy(...)` |
| `findById` | routes | `db.select().from(t).where(eq(t.id, id)).limit(1)` |
| `HistoryEntry.findOneAndUpdate({ accountId, date }, ..., { upsert: true })` | `app/api/accounts/[id]/route.ts` | `upsertHistoryEntry`: `db.insert(historyEntries).values(...).onConflictDoUpdate({ target: [historyEntries.accountId, historyEntries.date], set: { value, holdings, recordedAt } })`. Needs the new unique constraint on `(account_id, date)`. |
| `HistoryEntry.create(...)` | `app/api/accounts/route.ts` (account create), `app/api/accounts/[id]/refresh-prices/route.ts` | `upsertHistoryEntry` as well. A plain insert breaks the unique constraint when an entry for that account and date exists: a second price refresh on one day would fail with a 500 error. |
| `.collation(USERNAME_COLLATION)` | login, `seed.ts`, `usernameTaken` | `where(eq(sql\`lower(${users.username})\`, username.toLowerCase()))` |
| `Goal.updateMany({ accountIds }, { $pull })` and `Note.updateMany({ accountId }, { accountId: null })` on account delete | `app/api/accounts/[id]/route.ts` | Delete the code. The foreign keys do it. |
| `ApiKey.deleteMany({ userId })` on user delete | `app/api/users/[id]/route.ts` | Delete the code. The foreign key does it. |
| `Goal.bulkWrite(...)` for order | `app/api/goals/order/route.ts` | `db.transaction` with one `update(goals).set({ priority })` per ID |
| `ApiKey.findOneAndUpdate({ keyHash }, { lastUsedAt })` | `lib/auth/apiKey.ts` | `db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.keyHash, hash)).returning()` |
| `user.sessionVersion += 1; user.save()` | `app/api/users/[id]/route.ts` | `set({ sessionVersion: sql\`${users.sessionVersion} + 1\` })` with `.returning()` |
| `Types.ObjectId.isValid(id)` | 20 places | `isUuid(id)` in a new `lib/utils/ids.ts`. Keep this check: PostgreSQL rejects a bad UUID with an error, not with "not found". |
| `countDocuments` | `userQueries.ts`, history entry delete | `db.$count(table, where)` |
| `$in` lookups for account and author names | `lib/db/noteQueries.ts` | One query with `leftJoin(accounts)` and `leftJoin(users)` |
| `account.toObject()` in responses | account routes | An explicit `toAccountDTO(row)` mapper |
| `doc.save()` after field changes | account, user, goal routes | `db.update(t).set({...}).where(eq(t.id, id)).returning()` |

## 4. Target schema

Create `lib/db/schema.ts` with this content. It is the source for `drizzle-kit` and for the data script. The check constraints repeat the length limits in `lib/utils/notes.ts` and `lib/utils/goals.ts`. The goal value lists (`GOAL_METRICS`, `TARGET_MODES`, `GOAL_STATUSES`, `GOAL_COLORS`) come from `lib/utils/goals.ts`, so the database allows the same values as the Mongoose enums today. `Holding` and `FireInputs` are imported, not defined again.

```ts
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { Holding } from "../types/account";
import { FireInputs, GOAL_COLORS, GOAL_METRICS, GOAL_STATUSES, TARGET_MODES } from "../utils/goals";

const oneOf = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(", "));

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["admin", "member"] }).notNull().default("member"),
    sessionVersion: integer("session_version").notNull().default(0),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }),
    createdAt: createdAt(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("users_username_lower_key").on(sql`lower(${t.username})`),
    check("users_role_check", sql`${t.role} in ('admin', 'member')`),
  ]
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    type: text("type", { enum: ["cash", "investment", "liability"] }).notNull(),
    institutionUrl: text("institution_url"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("accounts_type_check", sql`${t.type} in ('cash', 'investment', 'liability')`),
    check("accounts_notes_length_check", sql`char_length(${t.notes}) <= 1000`),
  ]
);

export const historyEntries = pgTable(
  "history_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    value: doublePrecision("value").notNull(),
    holdings: jsonb("holdings").$type<Holding[]>().notNull().default([]),
    date: date("date", { mode: "string" }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("history_entries_account_date_key").on(t.accountId, t.date),
    index("history_entries_date_idx").on(t.date),
    index("history_entries_recorded_at_idx").on(t.recordedAt),
    check("history_entries_value_finite_check", sql`${t.value} not in ('NaN'::float8, 'Infinity'::float8, '-Infinity'::float8)`),
    check("history_entries_holdings_array_check", sql`jsonb_typeof(${t.holdings}) = 'array'`),
  ]
);

export const notes = pgTable(
  "notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    body: text("body").notNull(),
    date: date("date", { mode: "string" }),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("notes_date_idx").on(t.date),
    index("notes_account_id_idx").on(t.accountId),
    check("notes_body_length_check", sql`char_length(${t.body}) <= 2000`),
  ]
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    metric: text("metric", { enum: GOAL_METRICS }).notNull(),
    direction: text("direction", { enum: ["increase", "decrease"] }).notNull(),
    startValue: doublePrecision("start_value").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    targetMode: text("target_mode", { enum: TARGET_MODES }).notNull(),
    targetAmount: doublePrecision("target_amount").notNull(),
    targetGrowthRate: doublePrecision("target_growth_rate").notNull().default(0),
    targetDate: date("target_date", { mode: "string" }),
    fireInputs: jsonb("fire_inputs").$type<FireInputs>(),
    status: text("status", { enum: GOAL_STATUSES }).notNull().default("active"),
    achievedAt: date("achieved_at", { mode: "string" }),
    showOnDashboard: boolean("show_on_dashboard").notNull().default(true),
    priority: integer("priority").notNull().default(0),
    color: text("color", { enum: GOAL_COLORS }),
    template: text("template"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("goals_status_priority_idx").on(t.status, t.priority),
    check("goals_metric_check", sql`${t.metric} in (${oneOf(GOAL_METRICS)})`),
    check("goals_direction_check", sql`${t.direction} in ('increase', 'decrease')`),
    check("goals_target_mode_check", sql`${t.targetMode} in (${oneOf(TARGET_MODES)})`),
    check("goals_status_check", sql`${t.status} in (${oneOf(GOAL_STATUSES)})`),
    check("goals_color_check", sql`${t.color} in (${oneOf(GOAL_COLORS)})`),
    check("goals_title_length_check", sql`char_length(${t.title}) <= 100`),
    check("goals_notes_length_check", sql`char_length(${t.notes}) <= 2000`),
  ]
);

export const goalAccounts = pgTable(
  "goal_accounts",
  {
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.goalId, t.accountId] }), index("goal_accounts_account_id_idx").on(t.accountId)]
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    prefix: text("prefix").notNull(),
    createdAt: createdAt(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (t) => [index("api_keys_user_id_idx").on(t.userId)]
);
```

Create `drizzle.config.ts` in the repo root:

```ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

Then run `npx drizzle-kit generate --name init`. It writes `drizzle/0000_init.sql` and `drizzle/meta/`. Commit both. Appendix A shows the SQL that this schema produces. Open the generated file and confirm that the goal check constraints list the literal values (for example `in ('active', 'achieved', 'archived')`), not `$1` parameters. A `null` color passes `goals_color_check`, because a check constraint fails only on `false`.

## 5. Code changes

Do the work on a branch. The app does not run between phase 1 and the end of phase 2, so do not merge in between.

### Phase 1: dependencies, connection and schema

1. Change the dependencies:
   ```bash
   npm uninstall mongoose
   npm install drizzle-orm pg
   npm install -D drizzle-kit @types/pg mongodb
   ```
   `mongodb` is a dev dependency only for the one-time script. Remove it in section 10.
2. Add these scripts to `package.json`:
   ```json
   "db:generate": "drizzle-kit generate",
   "migrate:from-mongo": "npx tsx scripts/migrate-mongo-to-postgres.ts"
   ```
   There is no `db:migrate` script. The data util and the app apply the migrations themselves.
3. Add `lib/db/schema.ts` and `drizzle.config.ts` (section 4). Run `npm run db:generate -- --name init`.
4. Replace `lib/db/mongodb.ts` with `lib/db/postgres.ts`. Keep the cached-promise pattern so hot reload does not open new pools:
   ```ts
   import { join } from "path";
   import { Pool } from "pg";
   import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
   import { migrate } from "drizzle-orm/node-postgres/migrator";
   import * as schema from "./schema";
   import { seedUser } from "./seed";

   export type Db = NodePgDatabase<typeof schema>;

   declare global {
     var _db: Promise<Db> | undefined;
   }

   export default function connect(): Promise<Db> {
     if (global._db) return global._db;

     const url = process.env.DATABASE_URL;
     if (!url) throw new Error("DATABASE_URL environment variable is not set");

     const pool = new Pool({ connectionString: url, max: 10 });
     pool.on("error", (error) => console.error("[money-talk] PostgreSQL idle connection error:", error.message));
     const db = drizzle({ client: pool, schema });
     global._db = migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") })
       .then(() => seedUser(db))
       .then(() => db)
       .catch((error) => {
         global._db = undefined;
         throw error;
       });
     return global._db;
   }
   ```
   Every call site changes from `await connect(); Model.find(...)` to `const db = await connect(); db.select()...`.

   The `pool.on("error")` handler is required. Without it, an idle connection that the external server closes (for example on a restart) emits an unhandled `error` event, and Node.js stops the app. The pool opens a new connection on the next query. For TLS to the external server, add `?sslmode=require` to `DATABASE_URL`.
5. Delete `lib/db/models/` (6 files), `lib/db/defineModel.ts` and `lib/db/migrations.ts`. The one-time script does the work of `migrations.ts` (missing roles and plaintext API keys).
6. Move the pure types out of the deleted model files:
   - `AccountType`, `Holding` → `lib/types/account.ts`. This is the only definition of `Holding`: `schema.ts`, the data util, `lib/utils/money.ts` and the 7 components import it from here. `IHistoryHolding` goes away. Client components must not import `lib/db/schema.ts`, because it pulls `drizzle-orm` into the browser bundle.
   - `FireInputs` stays in `lib/utils/goals.ts`, its only definition.
   - `USER_ROLES`, `UserRole` → `lib/auth/roles.ts`.
   - Delete `USERNAME_COLLATION`.
   - Move `serializeUserChange` from `lib/db/userQueries.ts` to `lib/utils/serializeUserChange.ts`, a file with no database imports. Rename `tests/unit/userQueries.test.ts` to `tests/unit/serializeUserChange.test.ts` and change its import. Then the unit test does not load `pg` or `drizzle-orm`.
7. Add `lib/utils/ids.ts` with `isUuid(value: unknown): value is string` (regex `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`, case-insensitive).
8. `lib/startupChecks.ts`: also stop the server when `DATABASE_URL` is missing. This stops a `:latest` pull with an old `.env` from starting on an empty database.
9. `Dockerfile`: add `COPY --from=builder /app/drizzle ./drizzle` to the runner stage, so `migrate()` finds the SQL files.

### Phase 2: data layer

Put the queries for each table in one module, the same way `goalQueries.ts` works today. Routes then stay short and do not import Drizzle operators directly.

| New or changed module | Content | Callers |
|---|---|---|
| `lib/db/accountQueries.ts` (new) | `listAccounts`, `findAccount`, `createAccount` (account + first history entry in one transaction), `updateAccount`, `deleteAccount`, `toAccountDTO`. Reads join each account with its newest entry: `left join lateral (select value, holdings, date from history_entries where account_id = a.id order by date desc limit 1)`. The unique `(account_id, date)` index serves this. `toAccountDTO` sets `currentValue` = entry value, `balance` = entry value for cash and liability, and `holdings` = entry holdings for investment. | `app/api/accounts/**`, `app/api/v1/accounts/route.ts`, `app/(app)/page.tsx`, `app/(app)/analytics/page.tsx` |
| `lib/db/historyQueries.ts` (new) | `listHistory` (filters `accountId`, `from`, `sort`, `skip`, `limit`), `historyForAccount(months)`, `allHistoryValues` (for the chart), `upsertHistoryEntry`, `updateHistoryEntry`, `deleteHistoryEntry` | `app/api/history/**`, `app/api/accounts/route.ts`, `app/api/accounts/[id]/route.ts`, `app/api/accounts/[id]/history*`, `app/api/accounts/[id]/refresh-prices`, `app/api/v1/accounts/[id]/history`, `app/api/v1/net-worth`, dashboard and analytics pages |
| `lib/utils/historySync.ts` | Delete it. Nothing stores a copy of the current state any more. | none |
| `lib/db/goalQueries.ts` | Read `accountIds` from `goal_accounts` (one extra query, grouped in memory). Write the goal and its links in one transaction (delete links, insert links). `goalDocFields` no longer makes ObjectIds. | goal routes and goals page |
| `lib/db/noteQueries.ts` | One query with left joins for the account and author names | note routes, dashboard, account detail |
| `lib/db/userQueries.ts` | `usernameTaken` and `otherAdminCount` with SQL. `serializeUserChange` now lives in `lib/utils/serializeUserChange.ts` (phase 1, step 6). | user routes |
| `lib/db/seed.ts` | `seedUser(db)` with SQL and `lower(username)` | `lib/db/postgres.ts` |
| `lib/auth/currentUser.ts` | `isUuid(claims.userId)`, then a select of `username`, `role`, `sessionVersion` | all session routes |
| `lib/auth/apiKey.ts` | `update ... returning` for `lastUsedAt`. The user check stays. | `/api/v1/*` |

Route-level rules:

1. Replace every `Types.ObjectId.isValid(id)` with `isUuid(id)`. Keep the same status codes.
2. Every history write goes through `upsertHistoryEntry`. No route inserts into `history_entries` directly. This includes account `POST` and `refresh-prices`, which use `HistoryEntry.create` today.
3. Wrap each multi-step write in `db.transaction`:
   - account `PUT` (account update + history upsert). The `isLatest` logic goes away: the route writes the entry, and the read side finds the newest one.
   - account `POST` (account + first history entry)
   - `refresh-prices` `POST`: one history upsert, with the holdings of the newest entry and the new prices. Fetch the prices from Yahoo Finance first. A single statement needs no transaction.
   - history entry `DELETE`: `select ... from accounts where id = $1 for update`, then the count, then the delete. The row lock makes two deletes at the same time run one after the other, so they cannot remove the last two entries together. `PATCH` is a single update and needs no transaction.
   - goal `POST` and `PUT` (goal + `goal_accounts`)
   - goal order `PUT`
4. Delete the clean-up lines that the foreign keys now cover: `Note.updateMany` and `Goal.updateMany` in account `DELETE`, `ApiKey.deleteMany` in user `DELETE`.
5. Every response keeps its current JSON shape. Map `id` to `_id` in the DTO mappers. Dates from `date` columns already come back as `YYYY-MM-DD` strings. `timestamptz` columns come back as `Date`, the same as Mongoose `.lean()`.
6. History sort order: `orderBy(date, recordedAt, id)` replaces `sort({ date, recordedAt, _id })`. UUIDs are random, so `id` is only a stable tie-break, not insert order.
7. `lib/swagger.ts`: change the ID examples to UUIDs and add `format: "uuid"` to the ID path parameters.
8. Validate input before the database sees it, so that a bad value returns 400, not a PostgreSQL error as 500:
   - Every `YYYY-MM-DD` input (history date, note date, goal dates, `from`, `to`): `isDateString` from `lib/utils/filters.ts`. Today it checks only the pattern, so `2025-02-30` passes and PostgreSQL then fails with a 500 error. Change it to also check that the date exists (a round trip through `Date.UTC` gives the same year, month and day), and add a unit test for `2025-02-30` and `2024-02-29`.
   - Every money or quantity input: `Number.isFinite`. The database check on `history_entries.value` is the last guard.
   - Any request body: the existing length limits stay. The database checks only repeat them.
9. Map the PostgreSQL unique violation (error code `23505`) on `users_username_lower_key` to 409 "Username already taken". `usernameTaken` stays for the friendly message, and the index handles two requests at the same time.
10. `GET /api/history/net-worth` and `GET /api/v1/net-worth`: build the full series from all entries, then keep the points from `from` to `to` (calendar dates). Today they filter the entries by `recordedAt` first. Then an account with no entry inside the range is missing from the first days, and the net worth is wrong.
11. Date defaults: when a client sends no date, use the server's local date, not `toISOString()` (UTC). The UI always sends the date, so this matters only for API calls.

### Phase 3: tests, seed script, Docker and docs

1. Tests:
   - Delete `tests/unit/defineModel.test.ts` (the helper is gone) and `tests/unit/historyEntry.test.ts` (it checks the old collection name).
   - Add `tests/unit/ids.test.ts` for `isUuid`.
   - Keep `tests/unit/serializeUserChange.test.ts` (renamed in phase 1, step 6).
   - Point the Playwright integration tests at a test PostgreSQL database through `DATABASE_URL`.
2. `scripts/seed-test-data.ts`: rewrite with Drizzle. It writes accounts and history entries only; the current state comes from the history. Use `delete from accounts` to clear data, not `truncate ... cascade`. The delete keeps notes (their `account_id` becomes null) the same way the current script keeps them. The `--confirm` gate stays, and the dry-run message prints `DATABASE_URL` with the password masked.
3. `docker-compose.yml`:
   ```yaml
   services:
     postgres:
       image: postgres:18
       restart: unless-stopped
       volumes:
         - pg_data:/var/lib/postgresql
       environment:
         - POSTGRES_USER=${POSTGRES_USER}
         - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
         - POSTGRES_DB=${POSTGRES_DB}
       healthcheck:
         test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
         interval: 5s
         retries: 12

     money-talk:
       image: chartester/money-talk
       restart: unless-stopped
       security_opt:
         - no-new-privileges:true
       ports:
         - "3033:3033"
       depends_on:
         postgres:
           condition: service_healthy
       environment:
         - DATABASE_URL=postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
         - JWT_SECRET=${JWT_SECRET}
         - APP_USERNAME=${APP_USERNAME}
         - APP_PASSWORD=${APP_PASSWORD}
         - COOKIE_SECURE=${COOKIE_SECURE:-}

   volumes:
     pg_data:
   ```
   The `postgres:18` image keeps its data under `/var/lib/postgresql` (not `/var/lib/postgresql/data` as in older images), so mount that folder. If the password has characters such as `@`, `:` or `/`, the URL needs percent-encoding. Use a password of letters and digits to avoid this.
4. Rename `docker-compose.no-mongo.yml` to `docker-compose.external-db.yml` and `.env.example.no-mongo` to `.env.example.external-db`. They use one database variable, `DATABASE_URL`. Update `docker-compose.local.yml` the same way. This is the file that the real install uses after the cutover:
   ```yaml
   services:
     money-talk:
       image: chartester/money-talk
       restart: unless-stopped
       security_opt:
         - no-new-privileges:true
       ports:
         - "3033:3033"
       environment:
         - DATABASE_URL=${DATABASE_URL}
         - JWT_SECRET=${JWT_SECRET}
         - APP_USERNAME=${APP_USERNAME}
         - APP_PASSWORD=${APP_PASSWORD}
         - COOKIE_SECURE=${COOKIE_SECURE:-}
   ```
5. `.env.example`: replace `MONGO_USERNAME`, `MONGO_PASSWORD`, `MONGO_DB_NAME` with `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`.
6. `.gitignore`: change the exception `!.env.example.no-mongo` to `!.env.example.external-db`. The util's credential files (`.env.migrate`, `.env.rehearsal`) match `.env*`, so git ignores them.
7. Update `README.md` and `CLAUDE.md`: commands, environment tables, data model (tables instead of collections, delete the `activities` rule), DB connection section (`lib/db/postgres.ts`, migrations at startup), and the seed script warning.
8. Release with the `bump:major` label. The environment variables and Compose files change, so this is a breaking release.

### Phase 2 and 3 checks

Run these before the rehearsal:

```bash
npx tsc --noEmit
npm run lint
npm run test:unit
npm run build
```

## 6. One-time data migration util

Save this as `scripts/migrate-mongo-to-postgres.ts`. Run it from a development machine with a checkout of the new version (`npm ci` first). It reads MongoDB with the plain `mongodb` driver, creates the PostgreSQL schema, and writes the data with the schema from section 4. It is never part of the Docker image.

What it does:

1. Reads `MONGO_URL`, `MONGO_DB_NAME` and `DATABASE_URL` from `.env` in the repo folder. A value set in the shell wins over `.env`, so `set -a; . ./.env.migrate; set +a` still works for the cutover. The util prints both targets (passwords masked) before it starts: check them every run.
2. Applies the SQL files in `drizzle/` with `migrate()`. On an empty database this creates all tables. This step is not part of the data transaction, so a dry run also leaves the empty tables in place. That is harmless: the next run and the app find the migrations already applied.
3. Stops if any target table has rows.
4. Reads all 6 collections into memory. A personal finance app has at most some thousand documents. It sorts the history by `recordedAt`, then `_id`, the same order that the dashboard uses.
5. Gives every user, account and goal a new UUID and keeps an ObjectId-to-UUID map for the references.
6. Cleans the data on the way, and counts each kind of change as a notice:
   - History entries for deleted accounts: skipped. The app already hides them.
   - Several history entries for one account and date: keeps the newest one. The chart already uses only the newest entry of each day. These duplicates are normal: each price refresh on a day adds one.
   - Notes that link to a deleted account or author: kept, with the link set to null.
   - Goal links to deleted accounts: dropped.
   - API keys of deleted users: skipped. The app already rejects them.
   - An account with no history entry (not possible through the app, but possible in old data): gets one entry with its stored value and holdings, dated on its creation day. Without it the account would show a value of 0.
   - An account whose stored `currentValue` differs from its newest history entry: the newest entry wins, because the current state now comes from history. The notice names the account and both values. Check these on the dashboard after the cutover.
   - Users without `role`: become `admin`. Users without `sessionVersion`: get `0`. API keys with a plaintext `key`: get its SHA-256 `keyHash`. This is the same work as the old `lib/db/migrations.ts`.
   - Missing `createdAt` / `recordedAt`: the ObjectId creation time.
   - Usernames that differ only in case: the util stops and names them, because the new unique index does not allow them.
7. Inserts everything in one transaction, then checks inside it:
   - Insert checks: the row count of each table and the sum of all history values, compared with the converted rows.
   - Chart check: it builds the daily net worth series from the raw MongoDB documents with `buildNetWorthSeries` (the function that the dashboard uses). It builds the same series from the PostgreSQL rows. Every point must match. This proves that the conversion and the clean-up do not change the chart.
8. Without `--confirm` it rolls back the data (dry run). With `--confirm` it commits only when all checks pass. A failure at any step writes no data.

Options: `--confirm` keeps the data. `--verbose` lists each notice, not only the count of each kind.

```ts
import { createHash, randomUUID } from "crypto";
import { join } from "path";
import { Document, MongoClient } from "mongodb";
import { Pool } from "pg";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import * as schema from "../lib/db/schema";
import { Holding } from "../lib/types/account";
import { FireInputs } from "../lib/utils/goals";
import { buildNetWorthSeries } from "../lib/utils/netWorth";

const CONFIRM = process.argv.includes("--confirm");
const VERBOSE = process.argv.includes("--verbose");
const BATCH_SIZE = 1000;
const MAX_SERIES_PROBLEMS = 10;
const TABLES = ["users", "accounts", "history_entries", "notes", "goals", "goal_accounts", "api_keys"] as const;

type Row<T extends keyof typeof schema> = (typeof schema)[T] extends { $inferInsert: infer R } ? R : never;
type Point = { date: string; value: number };

interface Notice {
  kind: string;
  detail: string;
}

interface Report {
  source: number;
  migrated: number;
  notices: Notice[];
}

class Rollback extends Error {}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set. Load the credential file first: set -a; . ./.env.migrate; set +a`);
    process.exit(1);
  }
  return value;
}

function maskUrl(url: string): string {
  return url.replace(/\/\/([^:/@]+):[^@]*@/, "//$1:****@");
}

function notice(report: Report, kind: string, detail: string): void {
  report.notices.push({ kind, detail });
}

const idMaps = {
  users: new Map<string, string>(),
  accounts: new Map<string, string>(),
  goals: new Map<string, string>(),
};

function newId(map: Map<string, string>, mongoId: unknown): string {
  const id = randomUUID();
  map.set(String(mongoId), id);
  return id;
}

function ref(map: Map<string, string>, mongoId: unknown): string | null {
  if (mongoId == null) return null;
  return map.get(String(mongoId)) ?? null;
}

function idTime(doc: Document): Date {
  return typeof doc._id?.getTimestamp === "function" ? doc._id.getTimestamp() : new Date();
}

function toDate(value: unknown, fallback: Date): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return fallback;
}

function toOptionalDate(value: unknown): Date | null {
  return value == null ? null : toDate(value, new Date(Number.NaN));
}

function dateOnly(value: unknown): string | null {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return null;
}

function num(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return value != null && Number.isFinite(parsed) ? parsed : fallback;
}

function holdings(value: unknown): Holding[] {
  if (!Array.isArray(value)) return [];
  return value.map((h) => ({
    ticker: String(h.ticker),
    quantity: num(h.quantity, 0),
    pricePerUnit: num(h.pricePerUnit, 0),
  }));
}

function fireInputs(value: unknown): FireInputs | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  return {
    annualSpending: num(v.annualSpending, 0),
    withdrawalRate: num(v.withdrawalRate, 0),
    expectedReturn: num(v.expectedReturn, 0),
    currentAge: num(v.currentAge, 0),
    retirementAge: num(v.retirementAge, 0),
  };
}

function byRecordedAt(a: Document, b: Document): number {
  const diff = toDate(a.recordedAt, idTime(a)).getTime() - toDate(b.recordedAt, idTime(b)).getTime();
  return diff !== 0 ? diff : String(a._id).localeCompare(String(b._id));
}

function convertUsers(docs: Document[], report: Report): Row<"users">[] {
  const seen = new Map<string, string>();
  const rows: Row<"users">[] = [];
  for (const doc of docs) {
    const key = String(doc.username).toLowerCase();
    if (seen.has(key)) {
      throw new Error(`Usernames "${seen.get(key)}" and "${doc.username}" differ only in case. Rename one in MongoDB, then run again.`);
    }
    seen.set(key, doc.username);
    rows.push({
      id: newId(idMaps.users, doc._id),
      username: String(doc.username),
      passwordHash: String(doc.passwordHash),
      role: doc.role === "member" ? "member" : "admin",
      sessionVersion: num(doc.sessionVersion, 0),
      passwordChangedAt: toOptionalDate(doc.passwordChangedAt),
      createdAt: toDate(doc.createdAt, idTime(doc)),
      lastLoginAt: toOptionalDate(doc.lastLoginAt),
    });
  }
  report.migrated = rows.length;
  return rows;
}

function convertAccounts(docs: Document[], report: Report): Row<"accounts">[] {
  const rows = docs.map((doc) => ({
    id: newId(idMaps.accounts, doc._id),
    name: String(doc.name),
    type: doc.type as "cash" | "investment" | "liability",
    institutionUrl: doc.institutionUrl ?? null,
    notes: doc.notes ?? null,
    createdAt: toDate(doc.createdAt, idTime(doc)),
    updatedAt: toDate(doc.updatedAt, toDate(doc.createdAt, idTime(doc))),
  }));
  report.migrated = rows.length;
  return rows;
}

function convertHistory(sortedDocs: Document[], report: Report): Row<"historyEntries">[] {
  const latest = new Map<string, { row: Row<"historyEntries">; mongoId: unknown }>();
  for (const doc of sortedDocs) {
    const accountId = ref(idMaps.accounts, doc.accountId);
    const date = dateOnly(doc.date);
    if (!accountId) {
      notice(report, "history entry skipped: its account no longer exists", `entry ${doc._id}, account ${doc.accountId}`);
      continue;
    }
    if (!date) {
      notice(report, "history entry skipped: date is not YYYY-MM-DD", `entry ${doc._id}, date "${doc.date}"`);
      continue;
    }
    const row = {
      id: randomUUID(),
      accountId,
      value: num(doc.value, 0),
      holdings: holdings(doc.holdings),
      date,
      recordedAt: toDate(doc.recordedAt, idTime(doc)),
    };
    const key = `${accountId}|${date}`;
    const replaced = latest.get(key);
    if (replaced) {
      notice(report, "history entry skipped: a newer entry exists for the same account and date", `entry ${replaced.mongoId} on ${date}, kept ${doc._id}`);
    }
    latest.set(key, { row, mongoId: doc._id });
  }
  const rows = [...latest.values()].map((entry) => entry.row);
  report.migrated = rows.length;
  return rows;
}

function convertNotes(docs: Document[], report: Report): Row<"notes">[] {
  const rows = docs.map((doc) => {
    const accountId = ref(idMaps.accounts, doc.accountId);
    const authorId = ref(idMaps.users, doc.authorId);
    if (doc.accountId && !accountId) notice(report, "note kept: unlinked from a deleted account", `note ${doc._id}`);
    if (doc.authorId && !authorId) notice(report, "note kept: its author no longer exists", `note ${doc._id}`);
    return {
      id: randomUUID(),
      body: String(doc.body),
      date: dateOnly(doc.date),
      accountId,
      authorId,
      createdAt: toDate(doc.createdAt, idTime(doc)),
      updatedAt: toDate(doc.updatedAt, toDate(doc.createdAt, idTime(doc))),
    };
  });
  report.migrated = rows.length;
  return rows;
}

function convertGoals(docs: Document[], report: Report, links: Row<"goalAccounts">[]): Row<"goals">[] {
  const rows = docs.map((doc) => {
    const id = newId(idMaps.goals, doc._id);
    const startDate = dateOnly(doc.startDate);
    if (!startDate) throw new Error(`Goal ${doc._id} has no valid startDate ("${doc.startDate}").`);
    for (const mongoAccountId of doc.accountIds ?? []) {
      const accountId = ref(idMaps.accounts, mongoAccountId);
      if (accountId) links.push({ goalId: id, accountId });
      else notice(report, "goal kept: link to a deleted account dropped", `goal ${doc._id}, account ${mongoAccountId}`);
    }
    return {
      id,
      title: String(doc.title),
      notes: doc.notes ?? "",
      metric: doc.metric,
      direction: doc.direction === "decrease" ? ("decrease" as const) : ("increase" as const),
      startValue: num(doc.startValue, 0),
      startDate,
      targetMode: doc.targetMode,
      targetAmount: num(doc.targetAmount, 0),
      targetGrowthRate: num(doc.targetGrowthRate, 0),
      targetDate: dateOnly(doc.targetDate),
      fireInputs: fireInputs(doc.fireInputs),
      status: doc.status ?? "active",
      achievedAt: dateOnly(doc.achievedAt),
      showOnDashboard: doc.showOnDashboard ?? true,
      priority: num(doc.priority, 0),
      color: doc.color ?? null,
      template: doc.template ?? null,
      createdAt: toDate(doc.createdAt, idTime(doc)),
      updatedAt: toDate(doc.updatedAt, toDate(doc.createdAt, idTime(doc))),
    };
  });
  report.migrated = rows.length;
  return rows;
}

function convertApiKeys(docs: Document[], report: Report): Row<"apiKeys">[] {
  const hashes = new Set<string>();
  const rows: Row<"apiKeys">[] = [];
  for (const doc of docs) {
    const userId = ref(idMaps.users, doc.userId);
    const keyHash = doc.keyHash ?? (typeof doc.key === "string" ? createHash("sha256").update(doc.key).digest("hex") : null);
    if (!userId) {
      notice(report, "API key skipped: its user no longer exists", `key "${doc.name}"`);
      continue;
    }
    if (!keyHash || hashes.has(keyHash)) {
      notice(report, "API key skipped: missing or duplicate key hash", `key "${doc.name}"`);
      continue;
    }
    hashes.add(keyHash);
    rows.push({
      id: randomUUID(),
      userId,
      name: String(doc.name),
      keyHash,
      prefix: String(doc.prefix ?? ""),
      createdAt: toDate(doc.createdAt, idTime(doc)),
      lastUsedAt: toOptionalDate(doc.lastUsedAt),
    });
  }
  report.migrated = rows.length;
  return rows;
}

function reconcileAccounts(accountDocs: Document[], historyRows: Row<"historyEntries">[], report: Report): Document[] {
  const newest = new Map<string, Row<"historyEntries">>();
  for (const row of historyRows) {
    const current = newest.get(row.accountId);
    if (!current || row.date > current.date) newest.set(row.accountId, row);
  }
  const added: Document[] = [];
  for (const doc of accountDocs) {
    const accountId = idMaps.accounts.get(String(doc._id))!;
    const stored = num(doc.currentValue, 0);
    const entry = newest.get(accountId);
    if (!entry) {
      const createdAt = toDate(doc.createdAt, idTime(doc));
      const date = createdAt.toISOString().slice(0, 10);
      historyRows.push({ id: randomUUID(), accountId, value: stored, holdings: holdings(doc.holdings), date, recordedAt: createdAt });
      added.push({ accountId: doc._id, date, value: stored });
      notice(report, "history entry added: the account had no history", `account "${doc.name}", value ${stored} on ${date}`);
    } else if (!close(entry.value, stored)) {
      notice(report, "current value changes: the stored value differed from the newest history entry", `account "${doc.name}": stored ${stored}, newest entry ${entry.value} on ${entry.date}`);
    }
  }
  report.migrated = historyRows.length;
  return added;
}

function seriesFromMongo(sortedHistoryDocs: Document[], addedDocs: Document[], accountDocs: Document[]): Point[] {
  const types = new Map(accountDocs.map((doc) => [String(doc._id), String(doc.type)]));
  const records = [...sortedHistoryDocs, ...addedDocs].flatMap((doc) => {
    const date = dateOnly(doc.date);
    return date ? [{ date, accountId: String(doc.accountId), value: num(doc.value, 0) }] : [];
  });
  return buildNetWorthSeries(records, types);
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(1e-6, Math.abs(a) * 1e-9);
}

function seriesProblems(expected: Point[], actual: Point[]): string[] {
  const problems: string[] = [];
  const expectedDates = new Set(expected.map((point) => point.date));
  for (const point of actual) {
    if (!expectedDates.has(point.date)) problems.push(`net worth on ${point.date}: in PostgreSQL only`);
  }
  let index = -1;
  for (const point of expected) {
    while (index + 1 < actual.length && actual[index + 1].date <= point.date) index++;
    const value = index >= 0 ? actual[index].value : 0;
    if (!close(value, point.value)) problems.push(`net worth on ${point.date}: MongoDB ${point.value}, PostgreSQL ${value}`);
  }
  if (problems.length <= MAX_SERIES_PROBLEMS) return problems;
  return [...problems.slice(0, MAX_SERIES_PROBLEMS), `... and ${problems.length - MAX_SERIES_PROBLEMS} more net worth differences`];
}

function printNotices(reports: Record<string, Report>): void {
  const groups = new Map<string, string[]>();
  for (const report of Object.values(reports)) {
    for (const { kind, detail } of report.notices) groups.set(kind, [...(groups.get(kind) ?? []), detail]);
  }
  if (groups.size === 0) return;
  console.log(`\nNotices${VERBOSE ? "" : " (add --verbose to list each one)"}:`);
  for (const [kind, details] of groups) {
    console.log(`  - ${kind}: ${details.length}`);
    if (VERBOSE) for (const detail of details) console.log(`      ${detail}`);
  }
}

async function main() {
  const mongoUrl = requireEnv("MONGO_URL");
  const mongoDbName = requireEnv("MONGO_DB_NAME");
  const databaseUrl = requireEnv("DATABASE_URL");

  console.log(`Source  MongoDB:    ${maskUrl(mongoUrl)} (database "${mongoDbName}")`);
  console.log(`Target  PostgreSQL: ${maskUrl(databaseUrl)}`);
  console.log(CONFIRM ? "Mode: WRITE (--confirm)\n" : "Mode: DRY RUN. Everything runs, then the data rolls back. Add --confirm to keep the data.\n");

  const mongo = new MongoClient(mongoUrl);
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    await mongo.connect();
    const source = mongo.db(mongoDbName);
    const read = (name: string) => source.collection(name).find().sort({ _id: 1 }).toArray();
    const [userDocs, accountDocs, historyDocs, noteDocs, goalDocs, keyDocs] = await Promise.all([
      read("users"),
      read("accounts"),
      read("activities"),
      read("notes"),
      read("goals"),
      read("apikeys"),
    ]);
    historyDocs.sort(byRecordedAt);

    const db = drizzle({ client: pool, schema });
    await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
    console.log("Schema: the migrations in drizzle/ are applied.\n");

    for (const table of TABLES) {
      const result = await db.execute<{ n: number }>(sql.raw(`select count(*)::int as n from ${table}`));
      if (result.rows[0].n > 0) {
        throw new Error(`Table "${table}" already has rows. The target must be empty. Do not start the new app before this util.`);
      }
    }

    const reports: Record<string, Report> = {
      users: { source: userDocs.length, migrated: 0, notices: [] },
      accounts: { source: accountDocs.length, migrated: 0, notices: [] },
      history_entries: { source: historyDocs.length, migrated: 0, notices: [] },
      notes: { source: noteDocs.length, migrated: 0, notices: [] },
      goals: { source: goalDocs.length, migrated: 0, notices: [] },
      api_keys: { source: keyDocs.length, migrated: 0, notices: [] },
    };

    const userRows = convertUsers(userDocs, reports.users);
    const accountRows = convertAccounts(accountDocs, reports.accounts);
    const historyRows = convertHistory(historyDocs, reports.history_entries);
    const noteRows = convertNotes(noteDocs, reports.notes);
    const goalLinks: Row<"goalAccounts">[] = [];
    const goalRows = convertGoals(goalDocs, reports.goals, goalLinks);
    const keyRows = convertApiKeys(keyDocs, reports.api_keys);

    const addedDocs = reconcileAccounts(accountDocs, historyRows, reports.history_entries);
    const expectedSeries = seriesFromMongo(historyDocs, addedDocs, accountDocs);
    const expectedHistorySum = historyRows.reduce((sum, r) => sum + r.value, 0);

    const problems: string[] = [];

    await db
      .transaction(async (tx) => {
        const insert = async <T>(table: Parameters<typeof tx.insert>[0], rows: T[]) => {
          for (let i = 0; i < rows.length; i += BATCH_SIZE) {
            await tx.insert(table).values(rows.slice(i, i + BATCH_SIZE) as never);
          }
        };
        await insert(schema.users, userRows);
        await insert(schema.accounts, accountRows);
        await insert(schema.historyEntries, historyRows);
        await insert(schema.notes, noteRows);
        await insert(schema.goals, goalRows);
        await insert(schema.goalAccounts, goalLinks);
        await insert(schema.apiKeys, keyRows);

        const counts = await tx.execute<Record<string, number>>(sql`
          select
            (select count(*)::int from users) as users,
            (select count(*)::int from accounts) as accounts,
            (select count(*)::int from history_entries) as history_entries,
            (select count(*)::int from notes) as notes,
            (select count(*)::int from goals) as goals,
            (select count(*)::int from goal_accounts) as goal_accounts,
            (select count(*)::int from api_keys) as api_keys,
            (select coalesce(sum(value), 0)::float8 from history_entries) as history_sum
        `);
        const actual = counts.rows[0];

        for (const [table, report] of Object.entries(reports)) {
          if (actual[table] !== report.migrated) problems.push(`${table}: expected ${report.migrated} rows, found ${actual[table]}`);
        }
        if (actual.goal_accounts !== goalLinks.length) problems.push(`goal_accounts: expected ${goalLinks.length}, found ${actual.goal_accounts}`);
        if (!close(actual.history_sum, expectedHistorySum)) problems.push(`history value sum: expected ${expectedHistorySum}, found ${actual.history_sum}`);

        const pgHistory = await tx
          .select({
            accountId: schema.historyEntries.accountId,
            date: schema.historyEntries.date,
            value: schema.historyEntries.value,
          })
          .from(schema.historyEntries)
          .orderBy(schema.historyEntries.recordedAt, schema.historyEntries.id);
        const pgAccounts = await tx.select({ id: schema.accounts.id, type: schema.accounts.type }).from(schema.accounts);
        const actualSeries = buildNetWorthSeries(pgHistory, new Map(pgAccounts.map((a) => [a.id, a.type])));
        problems.push(...seriesProblems(expectedSeries, actualSeries));

        console.log("Table             Source  Migrated  Skipped");
        for (const [table, report] of Object.entries(reports)) {
          console.log(
            `${table.padEnd(16)} ${String(report.source).padStart(7)} ${String(report.migrated).padStart(9)} ${String(report.source - report.migrated).padStart(8)}`
          );
        }
        console.log(`goal_accounts    ${"".padStart(7)} ${String(goalLinks.length).padStart(9)}`);

        const latestActual = actualSeries[actualSeries.length - 1]?.value ?? 0;
        const latestExpected = expectedSeries[expectedSeries.length - 1]?.value ?? 0;
        console.log(`\nNet worth series: ${actualSeries.length} days in PostgreSQL, ${expectedSeries.length} days in MongoDB`);
        console.log(`Latest net worth: ${latestActual.toFixed(2)} (MongoDB: ${latestExpected.toFixed(2)})`);

        printNotices(reports);

        if (problems.length > 0) {
          console.log(`\nCheck failures (${problems.length}):`);
          for (const problem of problems) console.log(`  - ${problem}`);
        }

        if (problems.length > 0 || !CONFIRM) tx.rollback();
      })
      .catch((error) => {
        if (error?.constructor?.name !== "TransactionRollbackError") throw error;
        throw new Rollback();
      });

    console.log("\nChecks passed. Data committed to PostgreSQL.");
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
    console.log(CONFIRM ? "\nChecks FAILED. No data was written." : "\nDry run complete. No data was written. The schema exists, and its tables are empty.");
    process.exitCode = CONFIRM ? 1 : 0;
  } finally {
    await mongo.close();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`\nMigration failed. No data was written.\n${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
```

The series check can show more days in MongoDB than in PostgreSQL. This occurs when a day has entries only for deleted accounts. The chart today shows such a day with the value of the day before. The check compares that MongoDB point with the latest PostgreSQL point on or before its date, so it passes.

Example output. This shows the format only. It does not come from a real run:

```text
Source  MongoDB:    mongodb://moneytalk:****@10.0.0.5:27017/moneytalk (database "moneytalk")
Target  PostgreSQL: postgres://moneytalk:****@10.0.0.6:5432/moneytalk
Mode: DRY RUN. Everything runs, then the data rolls back. Add --confirm to keep the data.

Schema: the migrations in drizzle/ are applied.

Table             Source  Migrated  Skipped
users                  1         1        0
accounts               8         8        0
history_entries      912       640      272
notes                 14        14        0
goals                  3         3        0
api_keys               1         1        0
goal_accounts                    2

Net worth series: 410 days in PostgreSQL, 410 days in MongoDB
Latest net worth: 123456.78 (MongoDB: 123456.78)

Notices (add --verbose to list each one):
  - history entry skipped: a newer entry exists for the same account and date: 272

Dry run complete. No data was written. The schema exists, and its tables are empty.
```

Read every notice kind before you run with `--confirm`. A skipped row is expected only for the reasons in step 6.

## 7. Rehearsal with a copy of the real data

Do this on your development machine after phases 1 to 3 are done. It uses throwaway containers and does not touch the real databases. The app keeps running during the rehearsal. Time: about 30 minutes.

1. Make a backup of the real MongoDB. Copy `MONGO_URL` and `MONGO_DB_NAME` from the `.env` on the Docker host, then run on the development machine:
   ```bash
   docker run --rm mongo:8 mongodump --uri "<MONGO_URL>" --db "<MONGO_DB_NAME>" \
     --archive --gzip > "moneytalk-$(date +%F).archive.gz"
   ```
   If `mongodump` reports that `--db` and `--uri` both set a database, remove `--db`. The container must reach the MongoDB server. If it cannot, run the same command on a machine that can, and copy the file.
2. Start a throwaway MongoDB and PostgreSQL:
   ```bash
   docker run -d --name mt-mongo-copy -p 127.0.0.1:27018:27017 mongo:8
   docker run -d --name mt-pg-copy -p 127.0.0.1:54321:5432 \
     -e POSTGRES_USER=mt -e POSTGRES_PASSWORD=mt -e POSTGRES_DB=moneytalk postgres:18
   ```
3. Restore the backup into the throwaway MongoDB:
   ```bash
   docker exec -i mt-mongo-copy mongorestore --archive --gzip < moneytalk-YYYY-MM-DD.archive.gz
   ```
4. Create `.env.rehearsal` in the repo root (git ignores it). Use your real `MONGO_DB_NAME` if it is not `moneytalk`:
   ```bash
   MONGO_URL=mongodb://127.0.0.1:27018
   MONGO_DB_NAME=moneytalk
   DATABASE_URL=postgres://mt:mt@127.0.0.1:54321/moneytalk
   ```
5. Run the dry run. The util creates the schema, then copies and rolls back the data:
   ```bash
   set -a; . ./.env.rehearsal; set +a
   npm run migrate:from-mongo -- --verbose
   ```
6. Run it with `--confirm`. Then start the app on the copy (`DATABASE_URL=postgres://mt:mt@127.0.0.1:54321/moneytalk npm run dev`) and do the app checks in section 8, step 8.
7. Remove the throwaway containers and the credential file: `docker rm -f mt-mongo-copy mt-pg-copy` and `rm .env.rehearsal`.

## 8. Cutover runbook

Assumptions:

- MongoDB and PostgreSQL run on external servers. The app runs on the Docker host with `docker-compose.no-mongo.yml` today, and with `docker-compose.external-db.yml` after the cutover.
- You run the util on your development machine, from a checkout of the new version, after `npm ci`. The development machine reaches both database servers over the network. If it cannot, open an SSH tunnel and use `127.0.0.1` in the URLs: `ssh -L 27017:<mongo-host>:27017 -L 5432:<pg-host>:5432 <jump-host>`.
- The Docker host needs no Node.js and no repo checkout.
- The new major version is released on Docker Hub (phase 3, step 8).

Downtime: 20 to 30 minutes (steps 4 to 8).

Before the downtime:

1. Create the empty database on the PostgreSQL server. Use a password of letters and digits, so the URL needs no percent-encoding:
   ```sql
   create role moneytalk login password '<password>';
   create database moneytalk owner moneytalk;
   ```
2. Create `.env.migrate` in the repo root on the development machine (git ignores it). Copy `MONGO_URL` and `MONGO_DB_NAME` from the `.env` on the Docker host:
   ```bash
   MONGO_URL=<value from the Docker host>
   MONGO_DB_NAME=<value from the Docker host>
   DATABASE_URL=postgres://moneytalk:<password>@<pg-host>:5432/moneytalk
   ```
3. Run a first dry run while the app still runs. It finds problems early, such as usernames that differ only in case:
   ```bash
   set -a; . ./.env.migrate; set +a
   npm run migrate:from-mongo -- --verbose
   ```
   Fix any stop in MongoDB, then run it again. The dry run leaves empty tables. That is expected.

Downtime:

4. On the Docker host, stop the app, so that nothing writes to MongoDB. Keep `docker-compose.no-mongo.yml` and the old `.env` values for a rollback:
   ```bash
   docker compose -f docker-compose.no-mongo.yml down
   ```
5. Make a fresh backup (section 7, step 1). Keep the file in two places.
6. On the development machine, run the dry run again, because the data changed since step 3. Then copy the data:
   ```bash
   npm run migrate:from-mongo
   npm run migrate:from-mongo -- --confirm
   ```
   The last line must be `Checks passed. Data committed to PostgreSQL.` Write down the "Latest net worth" value.
7. On the Docker host, switch to the new Compose file and start the app:
   1. Copy `docker-compose.external-db.yml` from the repo at the new version into the folder with `.env`.
   2. In `.env`, add `DATABASE_URL=postgres://moneytalk:<password>@<pg-host>:5432/moneytalk`. The host must be reachable from inside the container, so do not use `127.0.0.1` or `localhost`.
   3. In `.env`, comment out `MONGO_URL` and `MONGO_DB_NAME`. Keep them until the cleanup, for a rollback.
   4. Start the app:
      ```bash
      docker compose -f docker-compose.external-db.yml pull
      docker compose -f docker-compose.external-db.yml up -d
      docker compose -f docker-compose.external-db.yml logs -f money-talk
      ```
8. Check the app (about 10 minutes):
    1. Open `http://<host>:3033`. You are logged out, because user IDs changed. Log in with your usual username and password.
    2. On the dashboard, confirm that the net worth matches the "Latest net worth" line from step 6, and that the chart has the full date range.
    3. Open one account. Confirm its history list and notes.
    4. Open `/history`. Filter by one account and confirm the entries. Expect fewer rows than before if the util skipped same-day entries.
    5. Open `/goals`. Confirm each goal, its accounts and its progress.
    6. Open `/notes`. Confirm the count of notes.
    7. Reconcile one account with today's date. Confirm the dashboard value changes. Then edit or delete that history entry to undo it.
    8. Open an investment account and click the price refresh two times. The second refresh must succeed and update the same history entry.
    9. If you use the API: call `GET /api/v1/net-worth` with your existing `X-API-Key`. It must work without a new key.
9. On the development machine, delete `.env.migrate`. It holds the passwords of both databases.

## 9. Rollback

The util never writes to MongoDB, so the old data stays as it was at step 4.

1. On the Docker host: `docker compose -f docker-compose.external-db.yml down`.
2. In `.env`, put back `MONGO_URL` and `MONGO_DB_NAME`.
3. Pin the image: `image: chartester/money-talk:v1.16.0` in `docker-compose.no-mongo.yml`.
4. `docker compose -f docker-compose.no-mongo.yml up -d`.

Changes made in the new app after the cutover are not in MongoDB. They are lost in a rollback.

If step 6 stops because the target is not empty, make the database empty and try again. On the PostgreSQL server, with the app stopped:

```sql
drop database moneytalk;
create database moneytalk owner moneytalk;
```

Then repeat from step 6.

## 10. Cleanup

Do this after 30 days of normal use.

1. Keep the last `.archive.gz` backup. Then drop the money-talk database on the MongoDB server when you are ready: `mongosh "<MONGO_URL>" --eval 'db.getSiblingDB("<MONGO_DB_NAME>").dropDatabase()'`.
2. On the Docker host, delete `docker-compose.no-mongo.yml` and the commented `MONGO_*` lines in `.env`.
3. In the repo, delete `scripts/migrate-mongo-to-postgres.ts`, run `npm uninstall mongodb`, and remove the `migrate:from-mongo` script from `package.json`.
4. Remove the `next.config.ts` rewrite and redirect for `/activity` if you no longer need the old paths (optional, separate task).
5. Add a PostgreSQL backup, for example a nightly `docker run --rm postgres:18 pg_dump "<DATABASE_URL>" -Fc > moneytalk-$(date +%F).dump` on a machine that reaches the PostgreSQL server.

## 11. Time estimate

| Phase | Work | Time |
|---|---|---|
| 1 | Dependencies, schema, connection, types, Docker | 2 to 3 hours |
| 2 | Data layer: about 40 files | 6 to 10 hours |
| 3 | Tests, seed script, Compose files, README, CLAUDE.md | 2 to 3 hours |
| 4 | Rehearsal with a copy of the real data | 30 to 60 minutes |
| 5 | Database setup and first dry run (before the downtime) | 15 to 30 minutes |
| 6 | Cutover and checks | 20 to 30 minutes of downtime |

Total: about 2 working days. Most of the risk is in phase 2. The rehearsal tests the revised data util before the cutover.

## 12. Risks and known behavior changes

| Item | Effect | Mitigation |
|---|---|---|
| New IDs | Old bookmarks to `/accounts/<id>` break. All sessions end once. Scripts that store account IDs for `/api/v1` calls need the new IDs. | Log in again. Get new IDs from `GET /api/v1/accounts`. API keys keep working, because the util copies `keyHash`. |
| Account delete now deletes its history | Today the history entries of a deleted account stay in the database, hidden. After the change, the foreign key deletes them. | No visible change. The data was already unused. |
| Unique `(account_id, date)` | A second write for the same account and date always updates the first. Today, account create and each price refresh insert a new entry, so one account can have several entries on one day. | Every history write uses `upsertHistoryEntry` (phase 2). The util keeps the newest entry of each day and counts the others. |
| Fewer rows on `/history` | The same-day entries that the util skips no longer show in the history lists. The chart and all totals do not change, because they already use only the newest entry of each day. | The series check in the util proves that the chart does not change. |
| Username case | Two usernames that differ only in case can no longer exist. | The util stops and names them. Find this in the first dry run (section 8, step 3). |
| `:latest` image with an old `.env` | The new app finds no `DATABASE_URL`. | `checkStartupConfig` stops the server with a clear message (phase 1, step 8). |
| App started before the util | The app creates an admin user, and the util refuses the non-empty database. | Drop and create the database again (section 9, last paragraph). |
| Dry run leaves empty tables | The schema step runs outside the data transaction. | None needed: the next run and the app find the migrations already applied. |
| Goal value lists in the database | A goal with a metric, target mode, status or color outside the lists makes the util fail. | Mongoose enforced the same lists, so the real data passes. Fix a bad document in MongoDB if the util names one. |
| Current state from history | The dashboard total now always equals the newest point of the chart. If old data had drifted, an account value changes once. | The util lists each changed account as a notice. |
| `double precision` rounding | Same as today: JavaScript and MongoDB already use 64-bit floats. | None needed. |

## Appendix A: generated SQL

`npx drizzle-kit generate --name init` made this file from the first version of the schema (drizzle-kit 0.31.11, drizzle-orm 0.45.4). It was applied to PostgreSQL 18.4 in the test. On 2026-12-15 it was edited by hand to match the revised schema: the five goal check constraints, the two `history_entries` checks, and the removal of `balance`, `holdings` and `current_value` from `accounts`. Phase 1 generates the real file; it is the source of truth, not this appendix.

<details>
<summary>drizzle/0000_init.sql</summary>

```sql
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"institution_url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_type_check" CHECK ("accounts"."type" in ('cash', 'investment', 'liability')),
	CONSTRAINT "accounts_notes_length_check" CHECK (char_length("accounts"."notes") <= 1000)
);

CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"key_hash" text NOT NULL,
	"prefix" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "api_keys_key_hash_unique" UNIQUE("key_hash")
);

CREATE TABLE "goal_accounts" (
	"goal_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "goal_accounts_goal_id_account_id_pk" PRIMARY KEY("goal_id","account_id")
);

CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"metric" text NOT NULL,
	"direction" text NOT NULL,
	"start_value" double precision NOT NULL,
	"start_date" date NOT NULL,
	"target_mode" text NOT NULL,
	"target_amount" double precision NOT NULL,
	"target_growth_rate" double precision DEFAULT 0 NOT NULL,
	"target_date" date,
	"fire_inputs" jsonb,
	"status" text DEFAULT 'active' NOT NULL,
	"achieved_at" date,
	"show_on_dashboard" boolean DEFAULT true NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"color" text,
	"template" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_title_length_check" CHECK (char_length("goals"."title") <= 100),
	CONSTRAINT "goals_metric_check" CHECK ("goals"."metric" in ('netWorth', 'assets', 'investments', 'cash', 'liabilities', 'debtRatio', 'accounts')),
	CONSTRAINT "goals_direction_check" CHECK ("goals"."direction" in ('increase', 'decrease')),
	CONSTRAINT "goals_target_mode_check" CHECK ("goals"."target_mode" in ('fixed', 'growing', 'contribution', 'fire', 'coastFire')),
	CONSTRAINT "goals_status_check" CHECK ("goals"."status" in ('active', 'achieved', 'archived')),
	CONSTRAINT "goals_color_check" CHECK ("goals"."color" in ('default', 'red', 'blue', 'green', 'pink')),
	CONSTRAINT "goals_notes_length_check" CHECK (char_length("goals"."notes") <= 2000)
);

CREATE TABLE "history_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"value" double precision NOT NULL,
	"holdings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"date" date NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "history_entries_account_date_key" UNIQUE("account_id","date"),
	CONSTRAINT "history_entries_value_finite_check" CHECK ("history_entries"."value" not in ('NaN'::float8, 'Infinity'::float8, '-Infinity'::float8)),
	CONSTRAINT "history_entries_holdings_array_check" CHECK (jsonb_typeof("history_entries"."holdings") = 'array')
);

CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"body" text NOT NULL,
	"date" date,
	"account_id" uuid,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notes_body_length_check" CHECK (char_length("notes"."body") <= 2000)
);

CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"session_version" integer DEFAULT 0 NOT NULL,
	"password_changed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "users_role_check" CHECK ("users"."role" in ('admin', 'member'))
);

ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "goal_accounts" ADD CONSTRAINT "goal_accounts_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "goal_accounts" ADD CONSTRAINT "goal_accounts_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "history_entries" ADD CONSTRAINT "history_entries_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "notes" ADD CONSTRAINT "notes_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "notes" ADD CONSTRAINT "notes_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "api_keys_user_id_idx" ON "api_keys" USING btree ("user_id");
CREATE INDEX "goal_accounts_account_id_idx" ON "goal_accounts" USING btree ("account_id");
CREATE INDEX "goals_status_priority_idx" ON "goals" USING btree ("status","priority");
CREATE INDEX "history_entries_date_idx" ON "history_entries" USING btree ("date");
CREATE INDEX "history_entries_recorded_at_idx" ON "history_entries" USING btree ("recorded_at");
CREATE INDEX "notes_date_idx" ON "notes" USING btree ("date");
CREATE INDEX "notes_account_id_idx" ON "notes" USING btree ("account_id");
CREATE UNIQUE INDEX "users_username_lower_key" ON "users" USING btree (lower("username"));
```

</details>
