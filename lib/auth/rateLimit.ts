export interface RateLimiter {
  isBlocked(key: string, now?: number): number;
  recordFailure(key: string, now?: number): void;
  reset(key: string): void;
}

interface Bucket {
  failures: number[];
}

export function createRateLimiter(maxFailures: number, windowMs: number, maxKeys = 10_000): RateLimiter {
  const buckets = new Map<string, Bucket>();

  function recent(key: string, now: number): number[] {
    const bucket = buckets.get(key);
    if (!bucket) return [];
    bucket.failures = bucket.failures.filter((time) => now - time < windowMs);
    if (bucket.failures.length === 0) buckets.delete(key);
    return bucket.failures;
  }

  return {
    isBlocked(key, now = Date.now()) {
      const failures = recent(key, now);
      if (failures.length < maxFailures) return 0;
      return Math.max(1, Math.ceil((failures[0] + windowMs - now) / 1000));
    },
    recordFailure(key, now = Date.now()) {
      if (!buckets.has(key) && buckets.size >= maxKeys) {
        const oldest = buckets.keys().next().value;
        if (oldest !== undefined) buckets.delete(oldest);
      }
      const bucket = buckets.get(key) ?? { failures: [] };
      bucket.failures.push(now);
      buckets.set(key, bucket);
    },
    reset(key) {
      buckets.delete(key);
    },
  };
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}
