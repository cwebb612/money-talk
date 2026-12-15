import { isFiniteNumber, parseHoldings } from "../../lib/utils/holdings";

describe("parseHoldings", () => {
  it("returns trimmed holdings for valid input", () => {
    expect(parseHoldings([{ ticker: " VTI ", quantity: 2, pricePerUnit: 250.5 }])).toEqual([
      { ticker: "VTI", quantity: 2, pricePerUnit: 250.5 },
    ]);
  });

  it("drops rows with a blank ticker", () => {
    expect(parseHoldings([{ ticker: "", quantity: 0, pricePerUnit: 0 }, { ticker: "CASH", quantity: 10, pricePerUnit: 1 }])).toEqual([
      { ticker: "CASH", quantity: 10, pricePerUnit: 1 },
    ]);
  });

  it("accepts an empty list", () => {
    expect(parseHoldings([])).toEqual([]);
  });

  it("rejects a value that is not a list", () => {
    expect(parseHoldings(undefined)).toBeNull();
    expect(parseHoldings({ ticker: "VTI" })).toBeNull();
  });

  it("rejects a holding with a number that is not finite", () => {
    expect(parseHoldings([{ ticker: "VTI", quantity: Number.NaN, pricePerUnit: 1 }])).toBeNull();
    expect(parseHoldings([{ ticker: "VTI", quantity: 1, pricePerUnit: "250" }])).toBeNull();
    expect(parseHoldings([{ ticker: "VTI", quantity: Infinity, pricePerUnit: 1 }])).toBeNull();
  });
});

describe("isFiniteNumber", () => {
  it("accepts only finite numbers", () => {
    expect(isFiniteNumber(0)).toBe(true);
    expect(isFiniteNumber(-12.5)).toBe(true);
    expect(isFiniteNumber(Number.NaN)).toBe(false);
    expect(isFiniteNumber("5")).toBe(false);
  });
});
