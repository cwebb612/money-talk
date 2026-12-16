import { HoldingsEntry, compareToBenchmark, depositBetween, estimateDeposits, totalValueSeries } from "../../lib/utils/benchmark";

function entry(accountId: string, date: string, holdings: [string, number, number][]): HoldingsEntry {
  return {
    accountId,
    date,
    value: holdings.reduce((sum, [, quantity, price]) => sum + quantity * price, 0),
    holdings: holdings.map(([ticker, quantity, pricePerUnit]) => ({ ticker, quantity, pricePerUnit })),
  };
}

describe("depositBetween", () => {
  it("counts only share changes, not price changes", () => {
    const before = entry("a", "2024-01-01", [["VTI", 10, 100]]);
    const after = entry("a", "2024-02-01", [["VTI", 10, 120]]);
    expect(depositBetween(before, after)).toBe(0);
  });

  it("counts new shares at the new price", () => {
    const before = entry("a", "2024-01-01", [["VTI", 10, 100]]);
    const after = entry("a", "2024-02-01", [["VTI", 12, 120]]);
    expect(depositBetween(before, after)).toBe(240);
  });

  it("counts a sold ticker as a withdrawal at its last price", () => {
    const before = entry("a", "2024-01-01", [["VTI", 10, 100], ["BND", 5, 70]]);
    const after = entry("a", "2024-02-01", [["VTI", 10, 100]]);
    expect(depositBetween(before, after)).toBe(-350);
  });

  it("nets a switch from cash to a fund to zero", () => {
    const before = entry("a", "2024-01-01", [["CASH", 1000, 1]]);
    const after = entry("a", "2024-02-01", [["VTI", 10, 100]]);
    expect(depositBetween(before, after)).toBe(0);
  });

  it("uses the value change when an entry has no holdings", () => {
    const before = { accountId: "a", date: "2024-01-01", value: 500, holdings: [] };
    const after = { accountId: "a", date: "2024-02-01", value: 800, holdings: [] };
    expect(depositBetween(before, after)).toBe(300);
  });
});

describe("estimateDeposits", () => {
  it("counts the first entry of each account as a deposit and sums by date", () => {
    const deposits = estimateDeposits([
      entry("a", "2024-01-01", [["VTI", 10, 100]]),
      entry("b", "2024-01-01", [["QQQ", 1, 400]]),
      entry("a", "2024-02-01", [["VTI", 10, 110]]),
      entry("a", "2024-03-01", [["VTI", 11, 100]]),
    ]);
    expect(deposits).toEqual([
      { date: "2024-01-01", amount: 1400 },
      { date: "2024-03-01", amount: 100 },
    ]);
  });
});

describe("totalValueSeries", () => {
  it("sums the latest value of each account on each date", () => {
    const series = totalValueSeries([
      entry("a", "2024-01-01", [["VTI", 10, 100]]),
      entry("b", "2024-01-15", [["QQQ", 1, 400]]),
    ]);
    expect(series).toEqual([
      { date: "2024-01-01", value: 1000 },
      { date: "2024-01-15", value: 1400 },
    ]);
  });
});

describe("compareToBenchmark", () => {
  const benchmark = {
    closes: [
      { date: "2024-01-01", close: 50 },
      { date: "2024-02-01", close: 100 },
    ],
    dividends: [],
  };

  it("puts the same deposits into the benchmark", () => {
    const result = compareToBenchmark(
      [entry("a", "2024-01-01", [["VTI", 10, 100]]), entry("a", "2024-02-01", [["VTI", 10, 150]])],
      benchmark
    );
    expect(result?.actual.value).toBe(1500);
    expect(result?.benchmark.value).toBe(2000);
    expect(result?.netDeposits).toBe(1000);
    expect(result?.asOf).toBe("2024-02-01");
  });

  it("needs two dates to compare", () => {
    expect(compareToBenchmark([entry("a", "2024-01-01", [["VTI", 10, 100]])], benchmark)).toBeNull();
  });
});
