import { formatUSD } from "./money";
import { dateToTimestamp } from "./monthWindow";

export function formatSignedUSD(value: number): string {
  return `${value >= 0 ? "+" : ""}${formatUSD(value)}`;
}

export function formatMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return formatMonthYear(new Date(year, m - 1, 1).getTime());
}

export function formatMonthTick(ts: number, index: number): string {
  const d = new Date(ts);
  const showYear = index === 0 || d.getMonth() === 0;
  return d.toLocaleDateString("en-US", showYear ? { month: "short", year: "numeric" } : { month: "short" });
}

export function formatTimestamp(value: unknown): string {
  return new Date(value as number | string).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDate(date: string): string {
  return formatTimestamp(dateToTimestamp(date));
}

export function formatMonthYear(ts: number): string {
  return new Date(ts).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}
