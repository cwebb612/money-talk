import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import connect from "../../../../../lib/db/mongodb";
import Account from "../../../../../lib/db/models/account";
import HistoryEntry from "../../../../../lib/db/models/historyEntry";
import { calculateAccountValue } from "../../../../../lib/utils/money";
import { Types } from "mongoose";
import YahooFinance from "yahoo-finance2";

const yf = new YahooFinance();

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const localDate: string = body.date ?? new Date().toISOString().split("T")[0];

  await connect();
  const account = await Account.findById(new Types.ObjectId(id));
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  if (account.type !== "investment") {
    return NextResponse.json({ error: "Only investment accounts support price refresh" }, { status: 400 });
  }

  const updatedHoldings = await Promise.all(
    account.holdings.map(async (h) => {
      if (h.ticker.toUpperCase() === "CASH") {
        return { ticker: h.ticker, quantity: h.quantity, pricePerUnit: 1 };
      }
      try {
        const quote = await yf.quote(h.ticker.toUpperCase());
        const price = quote.regularMarketPrice;
        return { ticker: h.ticker, quantity: h.quantity, pricePerUnit: price ?? h.pricePerUnit };
      } catch {
        return { ticker: h.ticker, quantity: h.quantity, pricePerUnit: h.pricePerUnit };
      }
    })
  );

  account.holdings = updatedHoldings;
  account.currentValue = calculateAccountValue({ type: account.type, holdings: updatedHoldings });
  await account.save();

  await HistoryEntry.create({
    accountId: account._id,
    value: account.currentValue,
    holdings: updatedHoldings,
    date: localDate,
    recordedAt: new Date(),
  });

  return NextResponse.json({ ...account.toObject(), _id: account._id.toString() });
}
