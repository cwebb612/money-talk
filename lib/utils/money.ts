import { AccountType, Holding } from "../types/account";

export function calculateAccountValue(account: {
  type: AccountType;
  balance?: number | null;
  holdings?: Holding[] | null;
}): number {
  if (account.type === "cash" || account.type === "liability") {
    return account.balance ?? 0;
  }
  return (account.holdings ?? []).reduce((sum, h) => sum + h.quantity * h.pricePerUnit, 0);
}

export function formatUSD(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

const wholeUSD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compactUSD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatWholeUSD(value: number): string {
  return wholeUSD.format(value);
}

export function formatCompactUSD(value: number): string {
  return compactUSD.format(value);
}

/** Strip commas and parse to a number. Returns 0 for empty/invalid input. */
export function parseNumeric(str: string): number {
  return parseFloat(str.replace(/,/g, "")) || 0;
}

/** Format a number with thousands commas for display in an input. Returns "" for zero so placeholder shows. */
export function formatNumeric(value: number): string {
  if (!value) return "";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 10 }).format(value);
}
