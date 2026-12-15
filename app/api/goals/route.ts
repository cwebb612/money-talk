import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../lib/auth/currentUser";
import { findGoals, goalColumns, goalStart, insertGoal, prepareGoalFields } from "../../../lib/db/goalQueries";
import { validateGoalFields } from "../../../lib/utils/goals";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json(await findGoals());
}

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = validateGoalFields(await request.json().catch(() => null));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const { fields } = result;

  const prepared = await prepareGoalFields(fields);
  if ("error" in prepared) return NextResponse.json({ error: prepared.error }, { status: prepared.status });

  const start = await goalStart(fields, prepared.accounts);
  if ("error" in start) return NextResponse.json({ error: start.error }, { status: start.status });

  const goal = await insertGoal(goalColumns(fields, prepared.direction, start), fields.accountIds);
  return NextResponse.json(goal, { status: 201 });
}
