import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import { historyForAccount } from "../../../../../lib/db/historyQueries";
import { isUuid } from "../../../../../lib/utils/ids";

function monthsCutoff(monthsParam: string | null): string | undefined {
  if (!monthsParam || monthsParam === "all") return undefined;
  const months = Number(monthsParam);
  if (!Number.isFinite(months) || months <= 0) return undefined;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  return cutoff.toLocaleDateString("en-CA");
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const from = monthsCutoff(new URL(request.url).searchParams.get("months"));
  return NextResponse.json(await historyForAccount(id, from));
}
