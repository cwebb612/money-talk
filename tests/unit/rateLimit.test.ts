import { clientIp, createRateLimiter } from "../../lib/auth/rateLimit";

describe("createRateLimiter", () => {
  it("blocks a key after the maximum number of failures", () => {
    const limiter = createRateLimiter(3, 60_000);
    for (let i = 0; i < 3; i++) limiter.recordFailure("alex", 1_000);
    expect(limiter.isBlocked("alex", 1_000)).toBe(60);
    expect(limiter.isBlocked("sam", 1_000)).toBe(0);
  });

  it("unblocks a key when the window passes", () => {
    const limiter = createRateLimiter(2, 60_000);
    limiter.recordFailure("alex", 0);
    limiter.recordFailure("alex", 0);
    expect(limiter.isBlocked("alex", 59_999)).toBeGreaterThan(0);
    expect(limiter.isBlocked("alex", 60_000)).toBe(0);
  });

  it("clears failures on reset", () => {
    const limiter = createRateLimiter(1, 60_000);
    limiter.recordFailure("alex", 0);
    limiter.reset("alex");
    expect(limiter.isBlocked("alex", 0)).toBe(0);
  });

  it("drops the oldest key when the key limit is reached", () => {
    const limiter = createRateLimiter(1, 60_000, 2);
    limiter.recordFailure("a", 0);
    limiter.recordFailure("b", 0);
    limiter.recordFailure("c", 0);
    expect(limiter.isBlocked("a", 0)).toBe(0);
    expect(limiter.isBlocked("c", 0)).toBeGreaterThan(0);
  });
});

describe("clientIp", () => {
  it("uses the first X-Forwarded-For address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "10.0.0.5, 172.16.0.1" }))).toBe("10.0.0.5");
  });

  it("falls back to unknown", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
