import { asc, desc, eq, sql } from "drizzle-orm";
import { AccountType, Holding } from "../types/account";
import connect, { Db } from "./postgres";
import { accounts, historyEntries } from "./schema";
import { Tx, upsertHistoryEntry } from "./historyQueries";

export type AccountRow = typeof accounts.$inferSelect;

export interface AccountDTO {
  _id: string;
  name: string;
  type: AccountType;
  institutionUrl: string | null;
  notes: string | null;
  balance: number | null;
  holdings: Holding[];
  currentValue: number;
  lastUpdated: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccountState {
  value: number;
  holdings: Holding[];
  date: string;
}

export function toAccountDTO(account: AccountRow, newest: AccountState | null): AccountDTO {
  const isInvestment = account.type === "investment";
  return {
    _id: account.id,
    name: account.name,
    type: account.type,
    institutionUrl: account.institutionUrl,
    notes: account.notes,
    balance: isInvestment ? null : newest?.value ?? 0,
    holdings: isInvestment ? newest?.holdings ?? [] : [],
    currentValue: newest?.value ?? 0,
    lastUpdated: newest?.date ?? null,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  };
}

function selectWithNewest(db: Db | Tx) {
  const newest = db
    .select({ value: historyEntries.value, holdings: historyEntries.holdings, date: historyEntries.date })
    .from(historyEntries)
    .where(eq(historyEntries.accountId, accounts.id))
    .orderBy(desc(historyEntries.date))
    .limit(1)
    .as("newest");
  return db
    .select({ account: accounts, value: newest.value, holdings: newest.holdings, date: newest.date })
    .from(accounts)
    .leftJoinLateral(newest, sql`true`);
}

type NewestRow = { account: AccountRow; value: number | null; holdings: Holding[] | null; date: string | null };

function rowToDTO(row: NewestRow): AccountDTO {
  const newest = row.date === null ? null : { value: row.value ?? 0, holdings: row.holdings ?? [], date: row.date };
  return toAccountDTO(row.account, newest);
}

export async function listAccounts(): Promise<AccountDTO[]> {
  const db = await connect();
  const rows = await selectWithNewest(db).orderBy(asc(accounts.type), asc(accounts.createdAt));
  return rows.map(rowToDTO);
}

export async function findAccount(id: string, executor?: Db | Tx): Promise<AccountDTO | null> {
  const db = executor ?? (await connect());
  const [row] = await selectWithNewest(db).where(eq(accounts.id, id)).limit(1);
  return row ? rowToDTO(row) : null;
}

export async function accountExists(id: string): Promise<boolean> {
  const db = await connect();
  return (await db.$count(accounts, eq(accounts.id, id))) > 0;
}

export async function createAccount(
  fields: Pick<AccountRow, "name" | "type" | "institutionUrl" | "notes">,
  first: AccountState
): Promise<AccountDTO> {
  const db = await connect();
  return db.transaction(async (tx) => {
    const [account] = await tx.insert(accounts).values(fields).returning();
    await upsertHistoryEntry(tx, { accountId: account.id, ...first });
    return toAccountDTO(account, first);
  });
}

export async function updateAccount(
  id: string,
  fields: Partial<Pick<AccountRow, "name" | "institutionUrl" | "notes">>,
  entry: AccountState | null
): Promise<AccountDTO | null> {
  const db = await connect();
  return db.transaction(async (tx) => {
    const [account] = await tx.update(accounts).set({ ...fields, updatedAt: new Date() }).where(eq(accounts.id, id)).returning({ id: accounts.id });
    if (!account) return null;
    if (entry) await upsertHistoryEntry(tx, { accountId: id, ...entry });
    return findAccount(id, tx);
  });
}

export async function deleteAccount(id: string): Promise<boolean> {
  const db = await connect();
  const deleted = await db.delete(accounts).where(eq(accounts.id, id)).returning({ id: accounts.id });
  return deleted.length > 0;
}
