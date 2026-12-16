import YahooFinance from "yahoo-finance2";
import { DailyClose, DividendPayment, PriceHistory } from "../types/market";

const yf = new YahooFinance();

const CACHE_MS = 12 * 60 * 60 * 1000;
const MAX_CACHED_TICKERS = 200;
const EARLIEST_DATE = "1970-01-02";

const cache = new Map<string, { expires: number; history: Promise<PriceHistory> }>();

export class MarketDataError extends Error {}

function exchangeDate(date: Date, gmtOffsetSeconds: number): string {
  return new Date(date.getTime() + gmtOffsetSeconds * 1000).toISOString().slice(0, 10);
}

function uniqueByDate<T extends { date: string }>(rows: T[]): T[] {
  const byDate = new Map<string, T>();
  for (const row of rows) byDate.set(row.date, row);
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

async function loadPriceHistory(ticker: string): Promise<PriceHistory> {
  const result = await yf
    .chart(ticker, { period1: EARLIEST_DATE, interval: "1d", events: "div|split" })
    .catch(() => {
      throw new MarketDataError(`No price data found for ${ticker}.`);
    });

  const offset = result.meta.gmtoffset ?? 0;
  const closes: DailyClose[] = uniqueByDate(
    result.quotes
      .filter((quote) => typeof quote.close === "number" && quote.close > 0)
      .map((quote) => ({ date: exchangeDate(quote.date, offset), close: quote.close as number }))
  );
  if (closes.length === 0) throw new MarketDataError(`No price data found for ${ticker}.`);

  const dividends: DividendPayment[] = uniqueByDate(
    (result.events?.dividends ?? [])
      .filter((dividend) => dividend.amount > 0)
      .map((dividend) => ({ date: exchangeDate(dividend.date, offset), amount: dividend.amount }))
  );

  return {
    ticker,
    name: result.meta.longName ?? result.meta.shortName ?? ticker,
    currency: (result.meta.currency ?? "").toUpperCase(),
    closes,
    dividends,
  };
}

function dropOldest(now: number) {
  for (const [ticker, entry] of cache) {
    if (entry.expires <= now) cache.delete(ticker);
  }
  while (cache.size >= MAX_CACHED_TICKERS) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) return;
    cache.delete(oldest);
  }
}

export function fetchPriceHistory(ticker: string, now = Date.now()): Promise<PriceHistory> {
  const cached = cache.get(ticker);
  if (cached && cached.expires > now) return cached.history;

  dropOldest(now);
  const history = loadPriceHistory(ticker);
  cache.set(ticker, { expires: now + CACHE_MS, history });
  history.catch(() => cache.delete(ticker));
  return history;
}

export function priceHistorySince(history: PriceHistory, from: string | null): PriceHistory {
  if (!from) return history;
  return {
    ...history,
    closes: history.closes.filter((row) => row.date >= from),
    dividends: history.dividends.filter((row) => row.date >= from),
  };
}
