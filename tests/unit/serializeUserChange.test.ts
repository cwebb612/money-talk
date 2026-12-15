import { serializeUserChange } from "../../lib/utils/serializeUserChange";

describe("serializeUserChange", () => {
  it("runs changes one at a time, in order", async () => {
    const log: string[] = [];
    const slow = serializeUserChange(async () => {
      log.push("slow start");
      await new Promise((resolve) => setTimeout(resolve, 20));
      log.push("slow end");
    });
    const fast = serializeUserChange(async () => {
      log.push("fast");
    });
    await Promise.all([slow, fast]);
    expect(log).toEqual(["slow start", "slow end", "fast"]);
  });

  it("keeps running after a change fails", async () => {
    await expect(serializeUserChange(async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(serializeUserChange(async () => "ok")).resolves.toBe("ok");
  });
});
