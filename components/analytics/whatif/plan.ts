import { useMemo, useSyncExternalStore } from "react";
import { addMonthsClamped } from "../../../lib/utils/calendar";
import { isDateString } from "../../../lib/utils/filters";
import { formatDate } from "../../../lib/utils/format";
import { Buy, FREQUENCIES, Frequency, InvestmentPlan } from "../../../lib/utils/investmentSim";
import { formatWholeUSD } from "../../../lib/utils/money";
import { normalizeTicker } from "../../../lib/utils/ticker";

export const MAX_TICKERS = 3;
export const POPULAR_TICKERS = ["SPY", "QQQ", "VTI", "VXUS", "BND"];
export const START_PRESETS = [1, 3, 5, 10, 20] as const;

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: "Weekly",
  biweekly: "Every 2 weeks",
  monthly: "Monthly",
};

const FREQUENCY_PHRASES: Record<Frequency, string> = {
  weekly: "every week",
  biweekly: "every 2 weeks",
  monthly: "every month",
};

export interface WhatIfState {
  tickers: string[];
  plan: InvestmentPlan;
}

export function yearsBefore(date: string, years: number): string {
  return addMonthsClamped(date, -12 * years);
}

export function defaultWhatIf(today: string): WhatIfState {
  return {
    tickers: ["SPY"],
    plan: {
      startDate: yearsBefore(today, 5),
      initialAmount: 10000,
      recurringAmount: 500,
      frequency: "monthly",
      endDate: null,
      extraBuys: [],
      reinvestDividends: true,
    },
  };
}

function money(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function parseBuys(value: unknown): Buy[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((buy) => buy && isDateString(buy.date))
    .map((buy) => ({ date: buy.date as string, amount: money(buy.amount) }));
}

export function parseWhatIf(raw: string | null, today: string): WhatIfState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    const fallback = defaultWhatIf(today);
    const plan = data?.plan ?? {};
    const tickers: string[] = Array.isArray(data?.tickers)
      ? data.tickers.map((t: unknown) => (typeof t === "string" ? normalizeTicker(t) : null)).filter(Boolean)
      : fallback.tickers;
    return {
      tickers: [...new Set(tickers)].slice(0, MAX_TICKERS),
      plan: {
        startDate: isDateString(plan.startDate) && plan.startDate <= today ? plan.startDate : fallback.plan.startDate,
        initialAmount: money(plan.initialAmount),
        recurringAmount: money(plan.recurringAmount),
        frequency: FREQUENCIES.includes(plan.frequency) ? plan.frequency : fallback.plan.frequency,
        endDate: isDateString(plan.endDate) ? plan.endDate : null,
        extraBuys: parseBuys(plan.extraBuys),
        reinvestDividends: plan.reinvestDividends !== false,
      },
    };
  } catch {
    return null;
  }
}

const STORAGE_KEY = "what-if-investment";
const listeners = new Set<() => void>();
let memoryRaw: string | null = null;
let memoryOnly = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readRaw(): string | null {
  if (memoryOnly) return memoryRaw;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    memoryOnly = true;
    return memoryRaw;
  }
}

function writeRaw(raw: string | null) {
  memoryRaw = raw;
  try {
    if (raw === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    memoryOnly = true;
  }
  listeners.forEach((listener) => listener());
}

export function useWhatIfState(today: string): [WhatIfState, (next: WhatIfState) => void, () => void] {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const state = useMemo(() => parseWhatIf(raw, today) ?? defaultWhatIf(today), [raw, today]);
  return [state, (next) => writeRaw(JSON.stringify(next)), () => writeRaw(null)];
}

function countLabel(count: number): string {
  return count === 1 ? "1 more buy" : `${count} more buys`;
}

export function describePlan(plan: InvestmentPlan, today: string): string | null {
  const parts: string[] = [];
  const start = formatDate(plan.startDate);
  const recurring = plan.recurringAmount > 0 ? `${formatWholeUSD(plan.recurringAmount)} ${FREQUENCY_PHRASES[plan.frequency]}` : null;
  const stop = plan.endDate && plan.endDate < today ? ` until ${formatDate(plan.endDate)}` : "";

  if (plan.initialAmount > 0) parts.push(`${formatWholeUSD(plan.initialAmount)} on ${start}`);
  if (recurring) parts.push(plan.initialAmount > 0 ? `then ${recurring}${stop}` : `${recurring} from ${start}${stop}`);

  const extras = plan.extraBuys.filter((buy) => buy.amount > 0 && buy.date <= today).length;
  if (parts.length === 0) {
    return extras > 0 ? `${extras === 1 ? "1 buy" : `${extras} buys`}` : null;
  }
  const sentence = parts.join(", ");
  return extras > 0 ? `${sentence}, and ${countLabel(extras)}` : sentence;
}
