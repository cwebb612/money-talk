import { isAccountType, parseAccountFields, parseAccountState, parseEntryDate } from "../../lib/utils/accountInput";
import { todayString } from "../../lib/utils/filters";

describe("parseAccountState", () => {
  it("uses the balance of a cash or liability account", () => {
    expect(parseAccountState("cash", { balance: 1200.5 })).toEqual({ value: { value: 1200.5, holdings: [] } });
    expect(parseAccountState("liability", { balance: 300 })).toEqual({ value: { value: 300, holdings: [] } });
  });

  it("rejects a balance that is missing or not finite", () => {
    expect(parseAccountState("cash", {})).toHaveProperty("error");
    expect(parseAccountState("cash", { balance: Number.NaN })).toHaveProperty("error");
    expect(parseAccountState("cash", { balance: "100" })).toHaveProperty("error");
  });

  it("calculates the value of an investment account from its holdings", () => {
    expect(parseAccountState("investment", { holdings: [{ ticker: "VTI", quantity: 2, pricePerUnit: 100 }] })).toEqual({
      value: { value: 200, holdings: [{ ticker: "VTI", quantity: 2, pricePerUnit: 100 }] },
    });
  });

  it("rejects investment holdings that are not valid", () => {
    expect(parseAccountState("investment", { holdings: "VTI" })).toHaveProperty("error");
  });
});

describe("parseEntryDate", () => {
  it("defaults to today", () => {
    expect(parseEntryDate(undefined)).toEqual({ value: todayString() });
    expect(parseEntryDate("")).toEqual({ value: todayString() });
  });

  it("accepts a real date and rejects an impossible one", () => {
    expect(parseEntryDate("2024-02-29")).toEqual({ value: "2024-02-29" });
    expect(parseEntryDate("2025-02-30")).toHaveProperty("error");
  });
});

describe("parseAccountFields", () => {
  it("requires a name when asked to", () => {
    expect(parseAccountFields({}, true)).toHaveProperty("error");
    expect(parseAccountFields({}, false)).toEqual({ value: {} });
  });

  it("trims the name and turns empty optional fields into null", () => {
    expect(parseAccountFields({ name: " Checking ", institutionUrl: "", notes: "" }, true)).toEqual({
      value: { name: "Checking", institutionUrl: null, notes: null },
    });
  });

  it("rejects notes over 1000 characters and a URL that is not http or https", () => {
    expect(parseAccountFields({ notes: "x".repeat(1001) }, false)).toHaveProperty("error");
    expect(parseAccountFields({ institutionUrl: "javascript:alert(1)" }, false)).toHaveProperty("error");
  });
});

describe("isAccountType", () => {
  it("accepts only the three account types", () => {
    expect(isAccountType("cash")).toBe(true);
    expect(isAccountType("savings")).toBe(false);
  });
});
