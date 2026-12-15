import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import { accountDailyValues } from "../../../../../lib/db/historyQueries";
import { isUuid } from "../../../../../lib/utils/ids";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(await accountDailyValues(id));
}
