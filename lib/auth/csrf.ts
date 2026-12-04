const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const ALLOWED_FETCH_SITES = new Set(["same-origin", "none"]);

export interface CsrfRejection {
  status: number;
  error: string;
}

export function crossSiteRejection(method: string, pathname: string, headers: Headers): CsrfRejection | null {
  if (SAFE_METHODS.has(method.toUpperCase()) || pathname.startsWith("/api/v1/")) return null;

  const fetchSite = headers.get("sec-fetch-site");
  if (fetchSite && !ALLOWED_FETCH_SITES.has(fetchSite)) {
    return { status: 403, error: "Cross-site request blocked" };
  }

  const contentType = headers.get("content-type");
  if (contentType && !contentType.toLowerCase().startsWith("application/json")) {
    return { status: 415, error: "Content-Type must be application/json" };
  }

  return null;
}
