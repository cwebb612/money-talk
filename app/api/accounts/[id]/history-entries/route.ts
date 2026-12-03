import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import connect from "../../../../../lib/db/mongodb";
import HistoryEntry from "../../../../../lib/db/models/historyEntry";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { searchParams } = new URL(request.url);
  const monthsParam = searchParams.get("months");

  await connect();

  const query: Record<string, unknown> = { accountId: new Types.ObjectId(id) };

  if (monthsParam && monthsParam !== "all") {
    const months = Number(monthsParam);
    if (!Number.isNaN(months) && months > 0) {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - months);
      const cutoffStr = cutoff.toLocaleDateString("en-CA");
      query.date = { $gte: cutoffStr };
    }
  }

  const historyEntries = await HistoryEntry.find(query)
    .sort({ date: -1, recordedAt: -1 })
    .lean();

  return NextResponse.json(
    historyEntries.map((a) => ({
      _id: a._id.toString(),
      accountId: a.accountId.toString(),
      value: a.value,
      holdings: a.holdings,
      date: a.date,
      recordedAt: a.recordedAt,
    }))
  );
}
