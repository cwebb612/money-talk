import { createRateLimiter, RateLimiter } from "./rateLimit";

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

declare global {
  var _passwordAttempts: RateLimiter | undefined;
}

export function passwordAttempts(): RateLimiter {
  global._passwordAttempts ??= createRateLimiter(MAX_ATTEMPTS, WINDOW_MS);
  return global._passwordAttempts;
}
