export interface RateLimiter {
  retryAfter(key: string, now?: number): number;
  recordAttempt(key: string, now?: number): void;
  undoAttempt(key: string): void;
  reset(key: string): void;
}

export function createRateLimiter(maxAttempts: number, windowMs: number, maxKeys = 10_000): RateLimiter {
  const attempts = new Map<string, number[]>();

  function recent(key: string, now: number): number[] {
    const times = (attempts.get(key) ?? []).filter((time) => now - time < windowMs);
    if (times.length > 0) attempts.set(key, times);
    else attempts.delete(key);
    return times;
  }

  function makeRoom(now: number): void {
    for (const key of attempts.keys()) recent(key, now);
    if (attempts.size < maxKeys) return;
    let quietest: string | undefined;
    for (const [key, times] of attempts) {
      if (quietest === undefined || times.length < attempts.get(quietest)!.length) quietest = key;
    }
    if (quietest !== undefined) attempts.delete(quietest);
  }

  return {
    retryAfter(key, now = Date.now()) {
      const times = recent(key, now);
      if (times.length < maxAttempts) return 0;
      return Math.max(1, Math.ceil((times[0] + windowMs - now) / 1000));
    },
    recordAttempt(key, now = Date.now()) {
      if (!attempts.has(key) && attempts.size >= maxKeys) makeRoom(now);
      attempts.set(key, [...recent(key, now), now]);
    },
    undoAttempt(key) {
      const times = attempts.get(key);
      if (!times) return;
      times.pop();
      if (times.length === 0) attempts.delete(key);
    },
    reset(key) {
      attempts.delete(key);
    },
  };
}

export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean);
  return forwarded?.at(-1) ?? headers.get("x-real-ip")?.trim() ?? null;
}

export function usernameKey(username: string): string {
  return username.normalize("NFKC").toLowerCase();
}
