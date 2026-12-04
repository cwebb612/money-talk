import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import connect from "../../../../../lib/db/mongodb";
import HistoryEntry from "../../../../../lib/db/models/historyEntry";
import { Types } from "mongoose";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await connect();

  const historyEntries = await HistoryEntry.find({
    accountId: new Types.ObjectId(id),
  })
    .sort({ recordedAt: 1 })
    .lean();

  const dayMap = new Map<string, number>();
  for (const a of historyEntries) {
    const day = a.date;
    dayMap.set(day, a.value);
  }

  const chartData = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));

  return NextResponse.json(chartData);
}
