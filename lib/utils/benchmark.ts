import { Holding } from "../types/account";
import { PriceSeries } from "../types/market";
import { Buy, Simulation, simulateInvestment } from "./investmentSim";
import { mapDailyLatest } from "./netWorth";
import { CashFlow, xirr, yearsBetween } from "./xirr";

export interface HoldingsEntry {
  accountId: string;
  date: string;
  value: number;
  holdings: Holding[];
}

export interface DatedValue {
  date: string;
  value: number;
}

export interface BenchmarkComparison {
  deposits: Buy[];
  netDeposits: number;
  actual: { points: DatedValue[]; value: number; annualReturn: number | null };
  benchmark: Simulation;
  asOf: string;
}

const MIN_DEPOSIT = 0.01;
const MIN_YEARS_FOR_ANNUAL_RETURN = 1;

function positions(holdings: Holding[]): Map<string, { quantity: number; price: number }> {
  const byTicker = new Map<string, { quantity: number; price: number }>();
  for (const holding of holdings) {
    const ticker = holding.ticker.trim().toUpperCase();
    const current = byTicker.get(ticker);
    byTicker.set(ticker, { quantity: (current?.quantity ?? 0) + holding.quantity, price: holding.pricePerUnit });
  }
  return byTicker;
}

export function depositBetween(before: HoldingsEntry, after: HoldingsEntry): number {
  if (before.holdings.length === 0 || after.holdings.length === 0) return after.value - before.value;

  const old = positions(before.holdings);
  const now = positions(after.holdings);
  let amount = 0;
  for (const ticker of new Set([...old.keys(), ...now.keys()])) {
    const was = old.get(ticker);
    const is = now.get(ticker);
    const price = is?.price ?? was?.price ?? 0;
    amount += ((is?.quantity ?? 0) - (was?.quantity ?? 0)) * price;
  }
  return amount;
}

export function estimateDeposits(entries: HoldingsEntry[]): Buy[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const previous = new Map<string, HoldingsEntry>();
  const byDate = new Map<string, number>();

  for (const entry of sorted) {
    const before = previous.get(entry.accountId);
    const amount = before ? depositBetween(before, entry) : entry.value;
    previous.set(entry.accountId, entry);
    byDate.set(entry.date, (byDate.get(entry.date) ?? 0) + amount);
  }

  return [...byDate.entries()]
    .filter(([, amount]) => Math.abs(amount) >= MIN_DEPOSIT)
    .map(([date, amount]) => ({ date, amount }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function totalValueSeries(entries: HoldingsEntry[]): DatedValue[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return mapDailyLatest(sorted, (date, latest) => ({
    date,
    value: [...latest.values()].reduce((sum, value) => sum + value, 0),
  }));
}

export function compareToBenchmark(entries: HoldingsEntry[], benchmark: PriceSeries): BenchmarkComparison | null {
  const actualPoints = totalValueSeries(entries);
  if (actualPoints.length < 2) return null;

  const asOf = actualPoints[actualPoints.length - 1].date;
  const deposits = estimateDeposits(entries);
  const closes = benchmark.closes.filter((row) => row.date <= asOf);
  if (deposits.length === 0 || closes.length === 0) return null;

  const simulation = simulateInvestment({ closes, dividends: benchmark.dividends }, deposits, true);
  const actualValue = actualPoints[actualPoints.length - 1].value;
  const flows: CashFlow[] = [...deposits.map((d) => ({ date: d.date, amount: -d.amount })), { date: asOf, amount: actualValue }];
  const longEnough = yearsBetween(deposits[0].date, asOf) >= MIN_YEARS_FOR_ANNUAL_RETURN;

  return {
    deposits,
    netDeposits: deposits.reduce((sum, d) => sum + d.amount, 0),
    actual: { points: actualPoints, value: actualValue, annualReturn: longEnough ? xirr(flows) : null },
    benchmark: simulation,
    asOf,
  };
}
