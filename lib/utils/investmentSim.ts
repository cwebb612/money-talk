import { PriceSeries } from "../types/market";
import { addDays, addMonthsClamped, weekdayOf } from "./calendar";
import { CashFlow, xirr, yearsBetween } from "./xirr";

export const FREQUENCIES = ["weekly", "biweekly", "monthly"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface Buy {
  date: string;
  amount: number;
}

export interface InvestmentPlan {
  startDate: string;
  initialAmount: number;
  recurringAmount: number;
  frequency: Frequency;
  endDate: string | null;
  extraBuys: Buy[];
  reinvestDividends: boolean;
}

export interface SimPoint {
  date: string;
  invested: number;
  value: number;
}

export interface Simulation {
  points: SimPoint[];
  invested: number;
  value: number;
  dividends: number;
  firstPriceDate: string | null;
  movedBuys: boolean;
  annualReturn: number | null;
}

const DAYS_APART = { weekly: 7, biweekly: 14 } as const;
const MAX_RECURRING_BUYS = 5000;
const MIN_YEARS_FOR_ANNUAL_RETURN = 1;

function recurringDate(start: string, frequency: Frequency, index: number): string {
  return frequency === "monthly" ? addMonthsClamped(start, index) : addDays(start, index * DAYS_APART[frequency]);
}

export function recurringDates(start: string, frequency: Frequency, end: string, skipFirst = false): string[] {
  const dates: string[] = [];
  for (let i = skipFirst ? 1 : 0; i < MAX_RECURRING_BUYS; i++) {
    const date = recurringDate(start, frequency, i);
    if (date > end) break;
    dates.push(date);
  }
  return dates;
}

export function planBuys(plan: InvestmentPlan, today: string): Buy[] {
  const buys: Buy[] = [];
  const hasInitial = plan.initialAmount > 0;
  if (hasInitial && plan.startDate <= today) buys.push({ date: plan.startDate, amount: plan.initialAmount });

  if (plan.recurringAmount > 0) {
    const end = plan.endDate && plan.endDate < today ? plan.endDate : today;
    for (const date of recurringDates(plan.startDate, plan.frequency, end, hasInitial)) {
      buys.push({ date, amount: plan.recurringAmount });
    }
  }

  for (const buy of plan.extraBuys) {
    if (buy.amount > 0 && buy.date <= today) buys.push({ date: buy.date, amount: buy.amount });
  }

  return buys.sort((a, b) => a.date.localeCompare(b.date));
}

export function totalAmount(buys: Buy[]): number {
  return buys.reduce((sum, buy) => sum + buy.amount, 0);
}

const EMPTY_SIMULATION: Simulation = {
  points: [],
  invested: 0,
  value: 0,
  dividends: 0,
  firstPriceDate: null,
  movedBuys: false,
  annualReturn: null,
};

export function simulateInvestment(series: PriceSeries, unsortedBuys: Buy[], reinvestDividends: boolean): Simulation {
  const { closes, dividends } = series;
  const buys = [...unsortedBuys].sort((a, b) => a.date.localeCompare(b.date));
  if (closes.length === 0 || buys.length === 0) return { ...EMPTY_SIMULATION, firstPriceDate: closes[0]?.date ?? null };

  let shares = 0;
  let cash = 0;
  let invested = 0;
  let dividendTotal = 0;
  let nextBuy = 0;
  let nextDividend = 0;
  const flows: CashFlow[] = [];
  const points: SimPoint[] = [];

  function trade(amount: number, date: string, price: number) {
    shares = Math.max(0, shares + amount / price);
    invested += amount;
    flows.push({ date, amount: -amount });
  }

  for (const { date, close } of closes) {
    while (nextDividend < dividends.length && dividends[nextDividend].date <= date) {
      const paid = shares * dividends[nextDividend].amount;
      dividendTotal += paid;
      if (reinvestDividends) shares += paid / close;
      else cash += paid;
      nextDividend++;
    }
    while (nextBuy < buys.length && buys[nextBuy].date <= date) {
      trade(buys[nextBuy].amount, date, close);
      nextBuy++;
    }
    if (nextBuy > 0) points.push({ date, invested, value: shares * close + cash });
  }

  const last = closes[closes.length - 1];
  if (nextBuy < buys.length) {
    for (; nextBuy < buys.length; nextBuy++) trade(buys[nextBuy].amount, last.date, last.close);
    if (points[points.length - 1]?.date === last.date) points.pop();
    points.push({ date: last.date, invested, value: shares * last.close + cash });
  }

  const end = points[points.length - 1];
  const longEnough = yearsBetween(flows[0].date, end.date) >= MIN_YEARS_FOR_ANNUAL_RETURN;

  return {
    points,
    invested,
    value: end.value,
    dividends: dividendTotal,
    firstPriceDate: closes[0].date,
    movedBuys: buys[0].date < closes[0].date,
    annualReturn: longEnough ? xirr([...flows, { date: end.date, amount: end.value }]) : null,
  };
}

export function gainPercent(value: number, invested: number): number | null {
  return invested > 0 ? ((value - invested) / invested) * 100 : null;
}

export type ChartStep = "day" | "week" | "month";

const DAILY_MAX_YEARS = 2;
const WEEKLY_MAX_YEARS = 10;

export function chartStep(firstDate: string, lastDate: string): ChartStep {
  const years = yearsBetween(firstDate, lastDate);
  if (years <= DAILY_MAX_YEARS) return "day";
  return years <= WEEKLY_MAX_YEARS ? "week" : "month";
}

function bucketKey(date: string, step: ChartStep): string {
  if (step === "day") return date;
  if (step === "month") return date.slice(0, 7);
  return addDays(date, 6 - weekdayOf(date));
}

export interface ChartSeries {
  points: { date: string; value: number }[];
  carryForward: boolean;
}

export interface MergedRow {
  date: string;
  invested: number;
  values: (number | null)[];
}

export function mergeForChart(series: ChartSeries[], buys: Buy[]): MergedRow[] {
  const filled = series.filter((s) => s.points.length > 0);
  if (filled.length === 0) return [];

  const firstDate = filled.map((s) => s.points[0].date).reduce((a, b) => (a < b ? a : b));
  const lastDate = filled.map((s) => s.points[s.points.length - 1].date).reduce((a, b) => (a > b ? a : b));
  const step = chartStep(firstDate, lastDate);

  const rows = new Map<string, MergedRow>();
  series.forEach((s, index) => {
    for (const point of s.points) {
      const key = bucketKey(point.date, step);
      let row = rows.get(key);
      if (!row) {
        row = { date: point.date, invested: 0, values: series.map(() => null) };
        rows.set(key, row);
      }
      row.values[index] = point.value;
      if (point.date > row.date) row.date = point.date;
    }
  });

  const sorted = [...rows.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, row]) => row);
  const sortedBuys = [...buys].sort((a, b) => a.date.localeCompare(b.date));
  let nextBuy = 0;
  let invested = 0;

  sorted.forEach((row, rowIndex) => {
    while (nextBuy < sortedBuys.length && sortedBuys[nextBuy].date <= row.date) invested += sortedBuys[nextBuy++].amount;
    row.invested = invested;
    if (rowIndex === 0) return;
    const previous = sorted[rowIndex - 1];
    series.forEach((s, index) => {
      if (s.carryForward && row.values[index] === null) row.values[index] = previous.values[index];
    });
  });

  return sorted;
}
