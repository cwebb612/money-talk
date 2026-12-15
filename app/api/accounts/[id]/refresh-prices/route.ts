import { NextRequest, NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import { findAccount } from "../../../../../lib/db/accountQueries";
import { upsertHistoryEntry } from "../../../../../lib/db/historyQueries";
import connect from "../../../../../lib/db/postgres";
import { Holding } from "../../../../../lib/types/account";
import { parseEntryDate } from "../../../../../lib/utils/accountInput";
import { isUuid } from "../../../../../lib/utils/ids";
import { calculateAccountValue } from "../../../../../lib/utils/money";

const yf = new YahooFinance();

async function withCurrentPrice(holding: Holding): Promise<Holding> {
  if (holding.ticker.toUpperCase() === "CASH") return { ...holding, pricePerUnit: 1 };
  try {
    const quote = await yf.quote(holding.ticker.toUpperCase());
    return { ...holding, pricePerUnit: quote.regularMarketPrice ?? holding.pricePerUnit };
  } catch {
    return holding;
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const date = parseEntryDate(body?.date);
  if ("error" in date) return NextResponse.json({ error: date.error }, { status: 400 });

  const account = await findAccount(id);
  if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  if (account.type !== "investment") {
    return NextResponse.json({ error: "Only investment accounts support price refresh" }, { status: 400 });
  }

  const holdings = await Promise.all(account.holdings.map(withCurrentPrice));
  const value = calculateAccountValue({ type: account.type, holdings });

  const db = await connect();
  await upsertHistoryEntry(db, { accountId: id, value, holdings, date: date.value });

  return NextResponse.json(await findAccount(id));
}
