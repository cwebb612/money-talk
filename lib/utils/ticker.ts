const TICKER_PATTERN = /^[A-Z0-9.^=&-]{1,15}$/;

export function normalizeTicker(raw: string): string | null {
  const ticker = raw.trim().toUpperCase();
  return TICKER_PATTERN.test(ticker) ? ticker : null;
}
