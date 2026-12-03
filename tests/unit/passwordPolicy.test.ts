import { passwordChecks, validatePassword, validateUsername } from "../../lib/auth/passwordPolicy";

describe("validatePassword", () => {
  it("accepts a long password with three character types", () => {
    expect(validatePassword("Correct-horse-battery", "alex")).toBeNull();
    expect(validatePassword("purple tiger 42 jumps", "alex")).toBeNull();
  });

  it("accepts a password of exactly 10 characters", () => {
    expect(validatePassword("Maple-42go", "alex")).toBeNull();
  });

  it("rejects a password of 9 characters", () => {
    expect(validatePassword("Maple-42g", "alex")).toMatch(/10 characters/);
  });

  it("rejects a short password", () => {
    expect(validatePassword("Ab1!xyz", "alex")).toMatch(/10 characters/);
  });

  it("rejects a password with too few character types", () => {
    expect(validatePassword("alllowercaseletters", "alex")).toMatch(/lowercase, uppercase/);
  });

  it("rejects a common or patterned password", () => {
    expect(validatePassword("Password123!", "alex")).toMatch(/common or patterned/);
    expect(validatePassword("Aaaaaaaaaaaa1", "alex")).toMatch(/common or patterned/);
  });

  it("rejects a password that contains the username", () => {
    expect(validatePassword("Jordan-Rocks-2026", "jordan")).toMatch(/username/);
  });

  it("rejects a password longer than bcrypt accepts", () => {
    expect(validatePassword("Aa1!" + "x".repeat(80), "alex")).toMatch(/72 bytes/);
  });

  it("rejects a value that is not a string", () => {
    expect(validatePassword(undefined)).toBe("Password is required");
    expect(validatePassword({ $ne: "" })).toBe("Password is required");
  });
});

describe("passwordChecks", () => {
  it("marks each requirement as met or not met", () => {
    const checks = passwordChecks("short", "alex");
    expect(checks.map((c) => c.met)).toEqual([false, false, true, true]);
  });
});

describe("validateUsername", () => {
  it("accepts letters, numbers, dot, dash and underscore", () => {
    expect(validateUsername("sam.lee_2")).toBeNull();
  });

  it("rejects regex characters, spaces and wrong lengths", () => {
    expect(validateUsername(".*")).not.toBeNull();
    expect(validateUsername("a b c")).not.toBeNull();
    expect(validateUsername("ab")).not.toBeNull();
    expect(validateUsername(42)).not.toBeNull();
  });
});
