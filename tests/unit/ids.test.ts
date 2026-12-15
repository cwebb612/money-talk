import { isUuid } from "../../lib/utils/ids";

describe("isUuid", () => {
  it("accepts a UUID in lower or upper case", () => {
    expect(isUuid("3f2b8c4e-9a1d-4e7f-b6c5-0d8e2a1f4b9c")).toBe(true);
    expect(isUuid("3F2B8C4E-9A1D-4E7F-B6C5-0D8E2A1F4B9C")).toBe(true);
  });

  it("rejects a Mongo ObjectId, a malformed value and a non-string", () => {
    expect(isUuid("6b1872e0a1b2c3d4e5f60718")).toBe(false);
    expect(isUuid("3f2b8c4e-9a1d-4e7f-b6c5-0d8e2a1f4b9")).toBe(false);
    expect(isUuid(" 3f2b8c4e-9a1d-4e7f-b6c5-0d8e2a1f4b9c")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
    expect(isUuid(42)).toBe(false);
  });
});
