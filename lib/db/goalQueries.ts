import { and, eq, inArray, max } from "drizzle-orm";
import { todayString } from "../utils/filters";
import {
  FIRE_DEBT_ERROR,
  GoalAccount,
  GoalDTO,
  GoalDirection,
  GoalFields,
  buildMetricSeries,
  goalDirection,
  isFireMode,
  metricValue,
  sortGoals,
  templateColor,
  valueOn,
} from "../utils/goals";
import connect, { Db } from "./postgres";
import { goalAccounts, goals } from "./schema";
import { listAccounts } from "./accountQueries";
import { Tx, allHistoryValues } from "./historyQueries";

type GoalRow = typeof goals.$inferSelect;
type GoalColumns = Omit<typeof goals.$inferInsert, "id" | "createdAt" | "updatedAt">;

export function toGoalDTO(goal: GoalRow, accountIds: string[]): GoalDTO {
  return {
    _id: goal.id,
    title: goal.title,
    notes: goal.notes,
    metric: goal.metric,
    accountIds,
    direction: goal.direction,
    startValue: goal.startValue,
    startDate: goal.startDate,
    targetMode: goal.targetMode,
    targetAmount: goal.targetAmount,
    targetGrowthRate: goal.targetGrowthRate,
    targetDate: goal.targetDate,
    fireInputs: goal.fireInputs ? { ...goal.fireInputs } : null,
    status: goal.status,
    achievedAt: goal.achievedAt,
    showOnDashboard: goal.showOnDashboard,
    priority: goal.priority,
    color: goal.color ?? templateColor(goal.template),
    template: goal.template,
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
  };
}

async function accountIdsByGoal(executor: Db | Tx, goalIds: string[]): Promise<Map<string, string[]>> {
  const byGoal = new Map<string, string[]>();
  if (goalIds.length === 0) return byGoal;
  const links = await executor.select().from(goalAccounts).where(inArray(goalAccounts.goalId, goalIds));
  for (const link of links) byGoal.set(link.goalId, [...(byGoal.get(link.goalId) ?? []), link.accountId]);
  return byGoal;
}

async function withAccountIds(executor: Db | Tx, rows: GoalRow[]): Promise<GoalDTO[]> {
  const byGoal = await accountIdsByGoal(executor, rows.map((row) => row.id));
  return rows.map((row) => toGoalDTO(row, byGoal.get(row.id) ?? []));
}

export async function findGoals(filter: { dashboardOnly?: boolean } = {}): Promise<GoalDTO[]> {
  const db = await connect();
  const where = filter.dashboardOnly ? and(eq(goals.status, "active"), eq(goals.showOnDashboard, true)) : undefined;
  const rows = await db.select().from(goals).where(where);
  return sortGoals(await withAccountIds(db, rows));
}

export async function findGoal(id: string, executor?: Db | Tx): Promise<GoalDTO | null> {
  const db = executor ?? (await connect());
  const rows = await db.select().from(goals).where(eq(goals.id, id)).limit(1);
  const [goal] = await withAccountIds(db, rows);
  return goal ?? null;
}

export async function loadGoalAccounts(): Promise<GoalAccount[]> {
  const accounts = await listAccounts();
  return accounts.map((a) => ({ _id: a._id, name: a.name, type: a.type, currentValue: a.currentValue }));
}

type Failure = { error: string; status: number };

export async function prepareGoalFields(
  fields: GoalFields
): Promise<{ accounts: GoalAccount[]; direction: GoalDirection } | Failure> {
  const accounts = await loadGoalAccounts();
  if (!fields.accountIds.every((id) => accounts.some((a) => a._id === id))) return { error: "Account not found", status: 404 };

  const direction = goalDirection(fields, accounts);
  if (isFireMode(fields.targetMode) && direction === "decrease") return { error: FIRE_DEBT_ERROR, status: 400 };

  return { accounts, direction };
}

export function goalColumns(
  fields: GoalFields,
  direction: GoalDirection,
  start: { startDate: string; startValue: number }
): Omit<GoalColumns, "status" | "achievedAt" | "priority"> {
  return {
    title: fields.title,
    notes: fields.notes,
    metric: fields.metric,
    direction,
    targetMode: fields.targetMode,
    targetAmount: fields.targetAmount,
    targetGrowthRate: fields.targetGrowthRate,
    targetDate: fields.targetDate,
    fireInputs: fields.fireInputs,
    showOnDashboard: fields.showOnDashboard,
    color: fields.color,
    template: fields.template,
    ...start,
  };
}

function sameIds(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

function startChanged(fields: GoalFields, previous: GoalDTO): boolean {
  const trackingChanged = fields.metric !== previous.metric || !sameIds(fields.accountIds, previous.accountIds);
  const startMoved = fields.startDate !== null && fields.startDate !== previous.startDate;
  return trackingChanged || startMoved;
}

async function valueOnDate(fields: GoalFields, accounts: GoalAccount[], date: string, today: string): Promise<number> {
  if (date >= today) return metricValue(fields, accounts);
  const types = new Map(accounts.map((a) => [a._id, a.type]));
  return valueOn(buildMetricSeries(fields, await allHistoryValues(), types), date) ?? 0;
}

export async function goalStart(
  fields: GoalFields,
  accounts: GoalAccount[],
  previous?: GoalDTO
): Promise<{ startDate: string; startValue: number } | Failure> {
  if (previous && !startChanged(fields, previous)) return { startDate: previous.startDate, startValue: previous.startValue };

  const today = todayString();
  const startDate = fields.startDate ?? today;
  if (startDate > today) return { error: "Start date cannot be in the future", status: 400 };

  return { startDate, startValue: await valueOnDate(fields, accounts, startDate, today) };
}

async function replaceAccountLinks(tx: Tx, goalId: string, accountIds: string[]): Promise<void> {
  await tx.delete(goalAccounts).where(eq(goalAccounts.goalId, goalId));
  const unique = [...new Set(accountIds)];
  if (unique.length > 0) await tx.insert(goalAccounts).values(unique.map((accountId) => ({ goalId, accountId })));
}

export async function insertGoal(columns: Omit<GoalColumns, "priority">, accountIds: string[]): Promise<GoalDTO> {
  const db = await connect();
  return db.transaction(async (tx) => {
    const [{ last }] = await tx.select({ last: max(goals.priority) }).from(goals);
    const [goal] = await tx
      .insert(goals)
      .values({ ...columns, priority: last === null ? 0 : last + 1 })
      .returning();
    await replaceAccountLinks(tx, goal.id, accountIds);
    return (await findGoal(goal.id, tx))!;
  });
}

export async function updateGoal(id: string, columns: Partial<GoalColumns>, accountIds?: string[]): Promise<GoalDTO | null> {
  const db = await connect();
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(goals)
      .set({ ...columns, updatedAt: new Date() })
      .where(eq(goals.id, id))
      .returning({ id: goals.id });
    if (updated.length === 0) return null;
    if (accountIds) await replaceAccountLinks(tx, id, accountIds);
    return findGoal(id, tx);
  });
}

export async function deleteGoal(id: string): Promise<boolean> {
  const db = await connect();
  const deleted = await db.delete(goals).where(eq(goals.id, id)).returning({ id: goals.id });
  return deleted.length > 0;
}

export async function reorderGoals(ids: string[]): Promise<void> {
  const db = await connect();
  await db.transaction(async (tx) => {
    for (const [priority, id] of ids.entries()) {
      await tx.update(goals).set({ priority }).where(eq(goals.id, id));
    }
  });
}
