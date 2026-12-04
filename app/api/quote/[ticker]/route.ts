import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import YahooFinance from "yahoo-finance2";

const yf = new YahooFinance();

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  if (!(await getSessionUserId())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticker } = await params;
  const upper = ticker.trim().toUpperCase();
  if (!/^[A-Z0-9.^=&-]{1,15}$/.test(upper)) {
    return NextResponse.json({ error: "Ticker not found" }, { status: 404 });
  }

  if (upper === "CASH") {
    return NextResponse.json({ ticker: "CASH", price: 1 });
  }

  try {
    const quote = await yf.quote(upper);
    const price = quote.regularMarketPrice;
    if (!price) {
      return NextResponse.json({ error: "Price unavailable" }, { status: 404 });
    }
    return NextResponse.json({ ticker: upper, price });
  } catch {
    return NextResponse.json({ error: "Ticker not found" }, { status: 404 });
  }
}
