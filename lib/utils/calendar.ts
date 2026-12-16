export const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface MonthRef {
  year: number;
  month: number;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function toDateString(year: number, month: number, day: number): string {
  const date = new Date(year, month, day);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateString(value: string): { year: number; month: number; day: number } {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month: month - 1, day };
}

export function weekdayOf(value: string): number {
  const { year, month, day } = parseDateString(value);
  return new Date(year, month, day).getDay();
}

export function monthOf(value: string): MonthRef {
  const { year, month } = parseDateString(value);
  return { year, month };
}

export function shiftMonth({ year, month }: MonthRef, delta: number): MonthRef {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function addDays(value: string, days: number): string {
  const { year, month, day } = parseDateString(value);
  return toDateString(year, month, day + days);
}

export function addMonthsClamped(value: string, months: number): string {
  const { year, month, day } = parseDateString(value);
  const target = shiftMonth({ year, month }, months);
  const lastDay = new Date(target.year, target.month + 1, 0).getDate();
  return toDateString(target.year, target.month, Math.min(day, lastDay));
}

export function monthGrid({ year, month }: MonthRef): string[] {
  const offset = new Date(year, month, 1).getDay();
  return Array.from({ length: 42 }, (_, i) => toDateString(year, month, i - offset + 1));
}

export function isWithinRange(value: string, min?: string, max?: string): boolean {
  return (!min || value >= min) && (!max || value <= max);
}

export function clampDate(value: string, min?: string, max?: string): string {
  if (min && value < min) return min;
  if (max && value > max) return max;
  return value;
}

export function formatMonthTitle({ year, month }: MonthRef): string {
  return new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function formatLongDate(value: string): string {
  const { year, month, day } = parseDateString(value);
  return new Date(year, month, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export interface MonthRange {
  from: string;
  to: string;
}

export function toMonthString({ year, month }: MonthRef): string {
  return `${year}-${pad(month + 1)}`;
}

export function orderedMonthRange(a: string, b: string): MonthRange {
  return a <= b ? { from: a, to: b } : { from: b, to: a };
}

export function monthRangeDates({ from, to }: MonthRange): MonthRange {
  const end = monthOf(to);
  return { from: `${from}-01`, to: toDateString(end.year, end.month + 1, 0) };
}

export function formatShortMonth(value: string): string {
  const { year, month } = monthOf(value);
  return `${MONTH_LABELS[month]} ${year}`;
}

export function formatMonthRange({ from, to }: MonthRange): string {
  return from === to ? formatShortMonth(from) : `${formatShortMonth(from)} – ${formatShortMonth(to)}`;
}
