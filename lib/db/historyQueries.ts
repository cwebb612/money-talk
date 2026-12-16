import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { Holding } from "../types/account";
import { HoldingsEntry } from "../utils/benchmark";
import { buildNetWorthSeries, sliceSeries } from "../utils/netWorth";
import connect, { Db } from "./postgres";
import { accounts, historyEntries } from "./schema";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type HistoryRow = typeof historyEntries.$inferSelect;

export interface HistoryEntryDTO {
  _id: string;
  accountId: string;
  value: number;
  holdings: Holding[];
  date: string;
  recordedAt: Date;
}

export interface HistoryValue {
  accountId: string;
  date: string;
  value: number;
}

export function toHistoryEntryDTO(row: HistoryRow): HistoryEntryDTO {
  return {
    _id: row.id,
    accountId: row.accountId,
    value: row.value,
    holdings: row.holdings,
    date: row.date,
    recordedAt: row.recordedAt,
  };
}

export async function upsertHistoryEntry(
  executor: Db | Tx,
  entry: { accountId: string; value: number; holdings: Holding[]; date: string }
): Promise<HistoryRow> {
  const recordedAt = new Date();
  const [row] = await executor
    .insert(historyEntries)
    .values({ ...entry, recordedAt })
    .onConflictDoUpdate({
      target: [historyEntries.accountId, historyEntries.date],
      set: { value: entry.value, holdings: entry.holdings, recordedAt },
    })
    .returning();
  return row;
}

export async function allHistoryValues(): Promise<HistoryValue[]> {
  const db = await connect();
  return db
    .select({ accountId: historyEntries.accountId, date: historyEntries.date, value: historyEntries.value })
    .from(historyEntries)
    .orderBy(asc(historyEntries.date));
}

export async function investmentHistory(): Promise<HoldingsEntry[]> {
  const db = await connect();
  return db
    .select({
      accountId: historyEntries.accountId,
      date: historyEntries.date,
      value: historyEntries.value,
      holdings: historyEntries.holdings,
    })
    .from(historyEntries)
    .innerJoin(accounts, eq(accounts.id, historyEntries.accountId))
    .where(eq(accounts.type, "investment"))
    .orderBy(asc(historyEntries.date));
}

export async function accountTypes(): Promise<Map<string, string>> {
  const db = await connect();
  const rows = await db.select({ id: accounts.id, type: accounts.type }).from(accounts);
  return new Map(rows.map((row) => [row.id, row.type]));
}

export async function netWorthSeries(from?: string | null, to?: string | null): Promise<{ date: string; value: number }[]> {
  const [values, types] = await Promise.all([allHistoryValues(), accountTypes()]);
  return sliceSeries(buildNetWorthSeries(values, types), from, to);
}

export async function accountDailyValues(accountId: string): Promise<{ date: string; value: number }[]> {
  const db = await connect();
  return db
    .select({ date: historyEntries.date, value: historyEntries.value })
    .from(historyEntries)
    .where(eq(historyEntries.accountId, accountId))
    .orderBy(asc(historyEntries.date));
}

export async function listHistory(filter: {
  accountId?: string;
  from?: string;
  to?: string;
  newestFirst: boolean;
  skip: number;
  limit: number;
}): Promise<{ items: (HistoryEntryDTO & { accountName: string; accountType: string })[]; hasMore: boolean }> {
  const db = await connect();
  const conditions = [
    filter.accountId ? eq(historyEntries.accountId, filter.accountId) : undefined,
    filter.from ? gte(historyEntries.date, filter.from) : undefined,
    filter.to ? lte(historyEntries.date, filter.to) : undefined,
  ];
  const order = filter.newestFirst ? desc : asc;
  const rows = await db
    .select({ entry: historyEntries, accountName: accounts.name, accountType: accounts.type })
    .from(historyEntries)
    .innerJoin(accounts, eq(accounts.id, historyEntries.accountId))
    .where(and(...conditions))
    .orderBy(order(historyEntries.date), order(accounts.name), order(historyEntries.id))
    .offset(filter.skip)
    .limit(filter.limit + 1);

  return {
    items: rows.slice(0, filter.limit).map((row) => ({
      ...toHistoryEntryDTO(row.entry),
      accountName: row.accountName,
      accountType: row.accountType,
    })),
    hasMore: rows.length > filter.limit,
  };
}

export async function findHistoryEntry(id: string): Promise<{ entry: HistoryRow; accountType: string } | null> {
  const db = await connect();
  const [row] = await db
    .select({ entry: historyEntries, accountType: accounts.type })
    .from(historyEntries)
    .innerJoin(accounts, eq(accounts.id, historyEntries.accountId))
    .where(eq(historyEntries.id, id))
    .limit(1);
  return row ?? null;
}

export async function updateHistoryEntry(id: string, change: { value: number; holdings?: Holding[] }): Promise<HistoryRow | null> {
  const db = await connect();
  const [row] = await db
    .update(historyEntries)
    .set({ ...change, recordedAt: new Date() })
    .where(eq(historyEntries.id, id))
    .returning();
  return row ?? null;
}

export type DeleteResult = "deleted" | "notFound" | "lastEntry";

export async function deleteHistoryEntry(id: string): Promise<DeleteResult> {
  const db = await connect();
  return db.transaction(async (tx) => {
    const [entry] = await tx
      .select({ accountId: historyEntries.accountId })
      .from(historyEntries)
      .where(eq(historyEntries.id, id))
      .limit(1);
    if (!entry) return "notFound";

    await tx.execute(sql`select 1 from ${accounts} where ${accounts.id} = ${entry.accountId} for update`);
    const remaining = await tx.$count(historyEntries, eq(historyEntries.accountId, entry.accountId));
    if (remaining <= 1) return "lastEntry";

    const deleted = await tx.delete(historyEntries).where(eq(historyEntries.id, id)).returning({ id: historyEntries.id });
    return deleted.length > 0 ? "deleted" : "notFound";
  });
}
