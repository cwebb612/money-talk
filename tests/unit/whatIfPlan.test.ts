import { defaultWhatIf, describePlan, parseWhatIf } from "../../components/analytics/whatif/plan";

const today = "2026-12-15";

describe("describePlan", () => {
  const plan = defaultWhatIf(today).plan;

  it("describes an initial amount followed by a recurring amount", () => {
    expect(describePlan(plan, today)).toBe("$10,000 on Dec 15, 2021, then $500 every month");
  });

  it("describes a recurring amount with a stop date", () => {
    expect(describePlan({ ...plan, initialAmount: 0, frequency: "weekly", endDate: "2024-01-01" }, today)).toBe(
      "$500 every week from Dec 15, 2021 until Jan 1, 2024"
    );
  });

  it("counts the extra buys", () => {
    expect(describePlan({ ...plan, recurringAmount: 0, extraBuys: [{ date: "2023-01-01", amount: 5 }] }, today)).toBe(
      "$10,000 on Dec 15, 2021, and 1 more buy"
    );
  });

  it("returns null when nothing is invested", () => {
    expect(describePlan({ ...plan, initialAmount: 0, recurringAmount: 0 }, today)).toBeNull();
  });
});

describe("parseWhatIf", () => {
  it("returns null for missing or broken data", () => {
    expect(parseWhatIf(null, today)).toBeNull();
    expect(parseWhatIf("{not json", today)).toBeNull();
  });

  it("cleans bad values", () => {
    const parsed = parseWhatIf(
      JSON.stringify({
        tickers: ["vti", "VTI", "bad ticker", "QQQ", "SPY", "BND"],
        plan: { startDate: "2030-01-01", initialAmount: -5, recurringAmount: "x", frequency: "daily", extraBuys: [{ date: "nope" }] },
      }),
      today
    );
    expect(parsed?.tickers).toEqual(["VTI", "QQQ", "SPY"]);
    expect(parsed?.plan).toEqual({
      startDate: "2021-12-15",
      initialAmount: 0,
      recurringAmount: 0,
      frequency: "monthly",
      endDate: null,
      extraBuys: [],
      reinvestDividends: true,
    });
  });
});
