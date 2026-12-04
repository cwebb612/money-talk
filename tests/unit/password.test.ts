import bcrypt from "bcryptjs";
import { comparePassword, hashPassword, needsRehash } from "../../lib/auth/password";

describe("needsRehash", () => {
  it("asks for a new hash when the stored hash is weaker than the current cost", async () => {
    const oldHash = await bcrypt.hash("Old-Pass-1234", 4);
    expect(needsRehash(oldHash)).toBe(true);
  });

  it("keeps a hash that already uses the current cost", async () => {
    const hash = await hashPassword("New-Pass-1234");
    expect(needsRehash(hash)).toBe(false);
    expect(await comparePassword("New-Pass-1234", hash)).toBe(true);
  });
});
