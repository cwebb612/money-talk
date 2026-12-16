export interface CashFlow {
  date: string;
  amount: number;
}

const MS_PER_YEAR = 365 * 86400000;
const LOWEST_RATE = -0.9999;
const HIGHEST_RATE = 100;
const ITERATIONS = 200;
const TOLERANCE = 1e-9;

function dateMs(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function yearsBetween(from: string, to: string): number {
  return (dateMs(to) - dateMs(from)) / MS_PER_YEAR;
}

export function xirr(flows: CashFlow[]): number | null {
  const active = flows.filter((flow) => flow.amount !== 0);
  if (!active.some((flow) => flow.amount > 0) || !active.some((flow) => flow.amount < 0)) return null;

  const first = active.reduce((min, flow) => (flow.date < min ? flow.date : min), active[0].date);
  const timed = active.map((flow) => ({ years: yearsBetween(first, flow.date), amount: flow.amount }));
  const presentValue = (rate: number) => timed.reduce((sum, flow) => sum + flow.amount / Math.pow(1 + rate, flow.years), 0);

  let low = LOWEST_RATE;
  let high = HIGHEST_RATE;
  const lowValue = presentValue(low);
  if (Math.sign(lowValue) === Math.sign(presentValue(high))) return null;

  for (let i = 0; i < ITERATIONS; i++) {
    const mid = (low + high) / 2;
    const midValue = presentValue(mid);
    if (Math.abs(midValue) < TOLERANCE || high - low < TOLERANCE) return mid;
    if (Math.sign(midValue) === Math.sign(lowValue)) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}
