import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import { netWorthSeries } from "../../../../lib/db/historyQueries";
import { isDateString } from "../../../../lib/utils/filters";

export async function GET(request: NextRequest) {
  if (!(await getSessionUserId())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if ((from && !isDateString(from)) || (to && !isDateString(to))) {
    return NextResponse.json({ error: "from and to must be YYYY-MM-DD" }, { status: 400 });
  }

  return NextResponse.json(await netWorthSeries(from, to));
}
