import { createHash, randomUUID } from "crypto";
import { existsSync } from "fs";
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

function loadEnvFile(): void {
  const envPath = join(process.cwd(), ".env");
  if (existsSync(envPath)) process.loadEnvFile(envPath);
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set. Add it to .env in the repo folder, or set it in the shell.`);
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
  loadEnvFile();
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
