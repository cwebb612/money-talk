import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Types } from "mongoose";
import { verifyToken } from "../../../../../lib/auth/session";
import connect from "../../../../../lib/db/mongodb";
import HistoryEntry from "../../../../../lib/db/models/historyEntry";
import Account from "../../../../../lib/db/models/account";
import { calculateAccountValue } from "../../../../../lib/utils/money";
import { resyncAccountFromHistory } from "../../../../../lib/utils/historySync";

async function getUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.userId as string | null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ entryId: string }> }
) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { entryId } = await params;
  await connect();

  const entry = await HistoryEntry.findById(entryId);
  if (!entry) return NextResponse.json({ error: "History entry not found" }, { status: 404 });

  const account = await Account.findById(entry.accountId);
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));

  if (account.type === "investment") {
    if (!Array.isArray(body.holdings)) {
      return NextResponse.json({ error: "holdings array is required for investment accounts" }, { status: 400 });
    }
    entry.holdings = body.holdings;
    entry.value = calculateAccountValue({ type: account.type, holdings: body.holdings });
  } else {
    if (typeof body.value !== "number" || Number.isNaN(body.value)) {
      return NextResponse.json({ error: "value is required" }, { status: 400 });
    }
    entry.value = body.value;
  }

  await entry.save();
  await resyncAccountFromHistory(account._id);

  return NextResponse.json({
    _id: entry._id.toString(),
    accountId: entry.accountId.toString(),
    value: entry.value,
    holdings: entry.holdings,
    date: entry.date,
    recordedAt: entry.recordedAt,
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ entryId: string }> }
) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { entryId } = await params;
  await connect();

  const entry = await HistoryEntry.findById(entryId);
  if (!entry) return NextResponse.json({ error: "History entry not found" }, { status: 404 });

  const remainingCount = await HistoryEntry.countDocuments({ accountId: entry.accountId });
  if (remainingCount <= 1) {
    return NextResponse.json(
      { error: "Can't delete the only history entry for an account" },
      { status: 400 }
    );
  }

  const accountId = entry.accountId as Types.ObjectId;
  await entry.deleteOne();
  await resyncAccountFromHistory(accountId);

  return NextResponse.json({ ok: true });
}
