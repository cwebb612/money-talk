import { ACCOUNT_TYPES, AccountType, Holding } from "../types/account";
import { isDateString, todayString } from "./filters";
import { isFiniteNumber, parseHoldings } from "./holdings";
import { calculateAccountValue } from "./money";
import { institutionUrlError } from "./url";

const MAX_NAME_LENGTH = 200;
const MAX_NOTES_LENGTH = 1000;

type Result<T> = { value: T } | { error: string };

export function isAccountType(value: unknown): value is AccountType {
  return typeof value === "string" && (ACCOUNT_TYPES as readonly string[]).includes(value);
}

export function parseAccountFields(
  body: Record<string, unknown>,
  required: boolean
): Result<{ name?: string; institutionUrl?: string | null; notes?: string | null }> {
  const fields: { name?: string; institutionUrl?: string | null; notes?: string | null } = {};

  if (body.name != null || required) {
    if (typeof body.name !== "string" || body.name.trim().length === 0 || body.name.length > MAX_NAME_LENGTH) {
      return { error: `name must be 1 to ${MAX_NAME_LENGTH} characters` };
    }
    fields.name = body.name.trim();
  }

  const urlError = institutionUrlError(body.institutionUrl);
  if (urlError) return { error: urlError };
  if (body.institutionUrl !== undefined) fields.institutionUrl = (body.institutionUrl as string | null) || null;

  if (body.notes !== undefined) {
    if (body.notes !== null && (typeof body.notes !== "string" || body.notes.length > MAX_NOTES_LENGTH)) {
      return { error: `notes must be at most ${MAX_NOTES_LENGTH} characters` };
    }
    fields.notes = (body.notes as string | null) || null;
  }

  return { value: fields };
}

export function parseEntryDate(value: unknown): Result<string> {
  if (value == null || value === "") return { value: todayString() };
  return isDateString(value) ? { value } : { error: "date must be a real calendar date (YYYY-MM-DD)" };
}

export function parseAccountState(
  type: AccountType,
  body: Record<string, unknown>
): Result<{ value: number; holdings: Holding[] }> {
  if (type === "investment") {
    const holdings = parseHoldings(body.holdings);
    if (!holdings) return { error: "holdings must be a list of { ticker, quantity, pricePerUnit } with finite numbers" };
    return { value: { value: calculateAccountValue({ type, holdings }), holdings } };
  }
  if (!isFiniteNumber(body.balance)) return { error: "balance must be a finite number" };
  return { value: { value: body.balance, holdings: [] } };
}
