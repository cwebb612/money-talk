import { clientIp, createRateLimiter, usernameKey } from "../../lib/auth/rateLimit";

describe("createRateLimiter", () => {
  it("blocks a key after the maximum number of attempts", () => {
    const limiter = createRateLimiter(3, 60_000);
    for (let i = 0; i < 3; i++) limiter.recordAttempt("alex", 1_000);
    expect(limiter.retryAfter("alex", 1_000)).toBe(60);
    expect(limiter.retryAfter("sam", 1_000)).toBe(0);
  });

  it("unblocks a key when the window passes", () => {
    const limiter = createRateLimiter(2, 60_000);
    limiter.recordAttempt("alex", 0);
    limiter.recordAttempt("alex", 0);
    expect(limiter.retryAfter("alex", 59_999)).toBeGreaterThan(0);
    expect(limiter.retryAfter("alex", 60_000)).toBe(0);
  });

  it("clears attempts on reset and removes one attempt on undo", () => {
    const limiter = createRateLimiter(2, 60_000);
    limiter.recordAttempt("alex", 0);
    limiter.recordAttempt("alex", 0);
    limiter.undoAttempt("alex");
    expect(limiter.retryAfter("alex", 0)).toBe(0);
    limiter.recordAttempt("alex", 0);
    limiter.reset("alex");
    limiter.recordAttempt("alex", 0);
    expect(limiter.retryAfter("alex", 0)).toBe(0);
  });

  it("keeps a blocked key when many other keys fill the limiter", () => {
    const limiter = createRateLimiter(2, 60_000, 3);
    limiter.recordAttempt("admin", 0);
    limiter.recordAttempt("admin", 0);
    for (const junk of ["a", "b", "c", "d", "e"]) limiter.recordAttempt(junk, 0);
    expect(limiter.retryAfter("admin", 0)).toBeGreaterThan(0);
  });

  it("drops expired keys before it drops active keys", () => {
    const limiter = createRateLimiter(1, 60_000, 2);
    limiter.recordAttempt("old", 0);
    limiter.recordAttempt("admin", 50_000);
    limiter.recordAttempt("new", 70_000);
    expect(limiter.retryAfter("admin", 70_000)).toBeGreaterThan(0);
    expect(limiter.retryAfter("new", 70_000)).toBeGreaterThan(0);
  });
});

describe("clientIp", () => {
  it("uses the right-most X-Forwarded-For address, which the nearest proxy added", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 10.0.0.5" }))).toBe("10.0.0.5");
  });

  it("falls back to X-Real-IP, then to null", () => {
    expect(clientIp(new Headers({ "x-real-ip": "10.0.0.7" }))).toBe("10.0.0.7");
    expect(clientIp(new Headers())).toBeNull();
  });
});

describe("usernameKey", () => {
  it("gives look-alike usernames the same key as the plain username", () => {
    expect(usernameKey("Admin")).toBe("admin");
    expect(usernameKey("ａｄｍｉｎ")).toBe("admin");
    expect(usernameKey("ⓐdmin")).toBe("admin");
  });

  it("keeps different usernames apart", () => {
    expect(usernameKey("alex")).not.toBe(usernameKey("sam"));
  });
});
