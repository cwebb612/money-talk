import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../lib/auth/currentUser";
import { listHistory } from "../../../lib/db/historyQueries";
import { isDateString } from "../../../lib/utils/filters";
import { isUuid } from "../../../lib/utils/ids";

export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 50, 1), 200);
  const skip = Math.max(Math.floor(Number(searchParams.get("skip"))) || 0, 0);
  const accountId = searchParams.get("accountId") || undefined;
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;

  if (accountId && !isUuid(accountId)) return NextResponse.json({ error: "Invalid accountId" }, { status: 400 });
  if (from && !isDateString(from)) return NextResponse.json({ error: "from must be YYYY-MM-DD" }, { status: 400 });
  if (to && !isDateString(to)) return NextResponse.json({ error: "to must be YYYY-MM-DD" }, { status: 400 });

  return NextResponse.json(
    await listHistory({ accountId, from, to, newestFirst: searchParams.get("sort") !== "oldest", skip, limit })
  );
}
