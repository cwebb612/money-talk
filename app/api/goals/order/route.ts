import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import { reorderGoals } from "../../../../lib/db/goalQueries";
import { isUuid } from "../../../../lib/utils/ids";

export async function PUT(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const ids: unknown = body?.ids;
  if (!Array.isArray(ids) || !ids.every(isUuid) || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: "ids must be a list of distinct goal IDs" }, { status: 400 });
  }

  await reorderGoals(ids);
  return NextResponse.json({ ok: true });
}
