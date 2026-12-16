import { Holding } from "../types/account";
import { DividendPayment, PriceHistory, PriceSeries } from "../types/market";
import { addDays } from "./calendar";

export interface Position {
  ticker: string;
  shares: number;
}

export interface DividendRow {
  ticker: string;
  name: string;
  shares: number;
  value: number;
  perShareLastYear: number;
  yearlyIncome: number;
  yieldPercent: number | null;
  lastPayment: DividendPayment | null;
  schedule: string;
}

export interface YearIncome {
  year: number;
  total: number;
  byTicker: Record<string, number>;
}

const CASH_TICKER = "CASH";

export function currentPositions(holdingLists: Holding[][]): Position[] {
  const shares = new Map<string, number>();
  for (const holding of holdingLists.flat()) {
    const ticker = holding.ticker.trim().toUpperCase();
    if (!ticker || ticker === CASH_TICKER) continue;
    shares.set(ticker, (shares.get(ticker) ?? 0) + holding.quantity);
  }
  return [...shares.entries()]
    .filter(([, quantity]) => quantity > 0)
    .map(([ticker, quantity]) => ({ ticker, shares: quantity }))
    .sort((a, b) => a.ticker.localeCompare(b.ticker));
}

export function paymentSchedule(paymentsInYear: number): string {
  if (paymentsInYear === 0) return "None";
  if (paymentsInYear >= 10) return "Monthly";
  if (paymentsInYear >= 3) return "Quarterly";
  if (paymentsInYear === 2) return "Twice a year";
  return "Yearly";
}

export function dividendRow(position: Position, history: PriceHistory, today: string): DividendRow {
  const yearAgo = addDays(today, -365);
  const lastYear = history.dividends.filter((d) => d.date > yearAgo && d.date <= today);
  const perShareLastYear = lastYear.reduce((sum, d) => sum + d.amount, 0);
  const price = history.closes[history.closes.length - 1]?.close ?? 0;
  const value = position.shares * price;

  return {
    ticker: position.ticker,
    name: history.name,
    shares: position.shares,
    value,
    perShareLastYear,
    yearlyIncome: perShareLastYear * position.shares,
    yieldPercent: price > 0 ? (perShareLastYear / price) * 100 : null,
    lastPayment: history.dividends[history.dividends.length - 1] ?? null,
    schedule: paymentSchedule(lastYear.length),
  };
}

export function incomeByYear(
  positions: Position[],
  histories: Map<string, PriceSeries>,
  firstYear: number,
  lastYear: number
): YearIncome[] {
  const years: YearIncome[] = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const byTicker: Record<string, number> = {};
    for (const { ticker, shares } of positions) {
      const paid = (histories.get(ticker)?.dividends ?? [])
        .filter((d) => Number(d.date.slice(0, 4)) === year)
        .reduce((sum, d) => sum + d.amount * shares, 0);
      if (paid > 0) byTicker[ticker] = paid;
    }
    years.push({ year, total: Object.values(byTicker).reduce((sum, v) => sum + v, 0), byTicker });
  }
  return years;
}
