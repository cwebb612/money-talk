import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import { MarketDataError, fetchPriceHistory, priceHistorySince } from "../../../../../lib/market/yahoo";
import { MARKET_CURRENCY } from "../../../../../lib/types/market";
import { isDateString } from "../../../../../lib/utils/filters";
import { normalizeTicker } from "../../../../../lib/utils/ticker";

export async function GET(request: NextRequest, { params }: { params: Promise<{ ticker: string }> }) {
  if (!(await getSessionUserId())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticker: rawTicker } = await params;
  const ticker = normalizeTicker(rawTicker);
  if (!ticker) return NextResponse.json({ error: "Enter a valid ticker, such as VTI." }, { status: 400 });

  const from = request.nextUrl.searchParams.get("from");
  if (from !== null && !isDateString(from)) {
    return NextResponse.json({ error: "from must be a date (YYYY-MM-DD)" }, { status: 400 });
  }

  try {
    const history = await fetchPriceHistory(ticker);
    if (history.currency !== MARKET_CURRENCY) {
      return NextResponse.json(
        { error: `${ticker} trades in ${history.currency || "an unknown currency"}. Only USD prices are supported.` },
        { status: 422 }
      );
    }
    return NextResponse.json(priceHistorySince(history, from), {
      headers: { "Cache-Control": "private, max-age=3600" },
    });
  } catch (error) {
    const message = error instanceof MarketDataError ? error.message : `Prices for ${ticker} are not available now.`;
    return NextResponse.json({ error: message }, { status: error instanceof MarketDataError ? 404 : 502 });
  }
}
