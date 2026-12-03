export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export function institutionUrlError(value: unknown): string | null {
  if (value == null || value === "") return null;
  return isHttpUrl(value) ? null : "institutionUrl must be an http or https URL";
}
