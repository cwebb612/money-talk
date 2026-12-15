import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import { deleteGoal, findGoal, goalColumns, goalStart, prepareGoalFields, updateGoal } from "../../../../lib/db/goalQueries";
import { isUuid } from "../../../../lib/utils/ids";
import { GOAL_STATUSES, GoalFields, GoalStatus, goalFieldsOf, validateGoalFields } from "../../../../lib/utils/goals";
import { todayString } from "../../../../lib/utils/filters";

const EDITABLE_KEYS: (keyof GoalFields)[] = [
  "title",
  "notes",
  "metric",
  "accountIds",
  "targetMode",
  "targetAmount",
  "targetGrowthRate",
  "targetDate",
  "fireInputs",
  "showOnDashboard",
  "color",
  "startDate",
];

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Goal not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  if (body.status !== undefined && !GOAL_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const goal = await findGoal(id);
  if (!goal) return NextResponse.json({ error: "Goal not found" }, { status: 404 });

  const update: Parameters<typeof updateGoal>[1] = {};
  let accountIds: string[] | undefined;
  const edits = EDITABLE_KEYS.filter((key) => body[key] !== undefined);

  if (edits.length > 0) {
    const merged = { ...goalFieldsOf(goal), ...Object.fromEntries(edits.map((key) => [key, body[key]])) };
    const result = validateGoalFields(merged);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
    const { fields } = result;

    const prepared = await prepareGoalFields(fields);
    if ("error" in prepared) return NextResponse.json({ error: prepared.error }, { status: prepared.status });

    const start = await goalStart(fields, prepared.accounts, goal);
    if ("error" in start) return NextResponse.json({ error: start.error }, { status: start.status });

    Object.assign(update, goalColumns(fields, prepared.direction, start));
    accountIds = fields.accountIds;
  }

  if (body.status !== undefined) {
    const status = body.status as GoalStatus;
    update.status = status;
    update.achievedAt = status === "achieved" ? goal.achievedAt ?? todayString() : null;
  }

  const updated = await updateGoal(id, update, accountIds);
  if (!updated) return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  return NextResponse.json(updated);
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Goal not found" }, { status: 404 });
  if (!(await deleteGoal(id))) return NextResponse.json({ error: "Goal not found" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
