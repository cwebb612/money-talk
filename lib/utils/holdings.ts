import { Holding } from "../types/account";

const MAX_TICKER_LENGTH = 20;
const MAX_HOLDINGS = 200;

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseHolding(value: unknown): Holding | null {
  if (!value || typeof value !== "object") return null;
  const { ticker, quantity, pricePerUnit } = value as Record<string, unknown>;
  if (typeof ticker !== "string") return null;
  const trimmed = ticker.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TICKER_LENGTH) return null;
  if (!isFiniteNumber(quantity) || !isFiniteNumber(pricePerUnit)) return null;
  return { ticker: trimmed, quantity, pricePerUnit };
}

export function parseHoldings(value: unknown): Holding[] | null {
  if (!Array.isArray(value) || value.length > MAX_HOLDINGS) return null;
  const filled = value.filter((h) => !(h && typeof h === "object" && String((h as Holding).ticker ?? "").trim() === ""));
  const holdings = filled.map(parseHolding);
  return holdings.every((h): h is Holding => h !== null) ? holdings : null;
}
