import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import connect from "../../../../lib/db/mongodb";
import Account from "../../../../lib/db/models/account";
import HistoryEntry from "../../../../lib/db/models/historyEntry";
import Note from "../../../../lib/db/models/note";
import Goal from "../../../../lib/db/models/goal";
import { calculateAccountValue } from "../../../../lib/utils/money";
import { institutionUrlError } from "../../../../lib/utils/url";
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
  const account = await Account.findById(new Types.ObjectId(id));
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  return NextResponse.json({ ...account.toObject(), _id: account._id.toString() });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await connect();
  const account = await Account.findById(new Types.ObjectId(id));
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));

  const urlError = institutionUrlError(body.institutionUrl);
  if (urlError) return NextResponse.json({ error: urlError }, { status: 400 });
  if (body.name != null && (typeof body.name !== "string" || body.name.trim().length === 0 || body.name.length > 200)) {
    return NextResponse.json({ error: "name must be 1 to 200 characters" }, { status: 400 });
  }

  if (body.name != null) account.name = body.name;
  if (body.institutionUrl != null) account.institutionUrl = body.institutionUrl;
  if (body.notes != null) account.notes = body.notes;

  const submittedRecordedAt = body.recordedAt ? new Date(body.recordedAt) : new Date();

  const submittedValue = calculateAccountValue({
    type: account.type,
    balance: body.balance ?? account.balance,
    holdings: body.holdings ?? account.holdings,
  });

  const mostRecentEntry = await HistoryEntry.findOne({ accountId: account._id })
    .sort({ recordedAt: -1 })
    .lean();

  // body.recordedAt is a YYYY-MM-DD string from the client's local date picker
  const submittedDate = body.recordedAt as string;
  const mostRecentDate = mostRecentEntry?.date ?? null;
  const isLatest = !mostRecentDate || submittedDate >= mostRecentDate;

  const submittedHoldings = body.holdings ?? account.holdings;

  if (isLatest) {
    if (body.balance != null) account.balance = body.balance;
    if (body.holdings != null) account.holdings = body.holdings;
    account.currentValue = submittedValue;
  }

  await account.save();

  await HistoryEntry.findOneAndUpdate(
    { accountId: account._id, date: submittedDate },
    {
      value: submittedValue,
      holdings: submittedHoldings,
      recordedAt: submittedRecordedAt,
    },
    { upsert: true }
  );

  return NextResponse.json({ ...account.toObject(), _id: account._id.toString() });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await connect();
  const account = await Account.findById(new Types.ObjectId(id));
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  await account.deleteOne();
  await Note.updateMany({ accountId: account._id }, { accountId: null });
  await Goal.updateMany({ accountIds: account._id }, { $pull: { accountIds: account._id } });
  return NextResponse.json({ ok: true });
}
