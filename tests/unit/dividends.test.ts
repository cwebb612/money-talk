import { currentPositions, dividendRow, incomeByYear, paymentSchedule } from "../../lib/utils/dividends";

const history = {
  ticker: "VTI",
  name: "Vanguard Total Stock Market ETF",
  currency: "USD",
  closes: [{ date: "2024-12-31", close: 200 }],
  dividends: [
    { date: "2023-12-20", amount: 1 },
    { date: "2024-03-20", amount: 1 },
    { date: "2024-06-20", amount: 1 },
    { date: "2024-09-20", amount: 1 },
    { date: "2024-12-20", amount: 1 },
  ],
};

describe("currentPositions", () => {
  it("merges tickers across accounts and skips cash and empty positions", () => {
    const positions = currentPositions([
      [
        { ticker: "vti", quantity: 2, pricePerUnit: 1 },
        { ticker: "CASH", quantity: 500, pricePerUnit: 1 },
      ],
      [
        { ticker: "VTI ", quantity: 3, pricePerUnit: 1 },
        { ticker: "BND", quantity: 0, pricePerUnit: 1 },
      ],
    ]);
    expect(positions).toEqual([{ ticker: "VTI", shares: 5 }]);
  });
});

describe("dividendRow", () => {
  it("uses the dividends of the last 12 months", () => {
    const row = dividendRow({ ticker: "VTI", shares: 10 }, history, "2024-12-31");
    expect(row.perShareLastYear).toBe(4);
    expect(row.yearlyIncome).toBe(40);
    expect(row.yieldPercent).toBe(2);
    expect(row.schedule).toBe("Quarterly");
    expect(row.lastPayment).toEqual({ date: "2024-12-20", amount: 1 });
  });
});

describe("paymentSchedule", () => {
  it("names the schedule from the payment count", () => {
    expect([12, 4, 2, 1, 0].map(paymentSchedule)).toEqual(["Monthly", "Quarterly", "Twice a year", "Yearly", "None"]);
  });
});

describe("incomeByYear", () => {
  it("multiplies the dividends of each year by the current shares", () => {
    const years = incomeByYear([{ ticker: "VTI", shares: 10 }], new Map([["VTI", history]]), 2023, 2024);
    expect(years).toEqual([
      { year: 2023, total: 10, byTicker: { VTI: 10 } },
      { year: 2024, total: 40, byTicker: { VTI: 40 } },
    ]);
  });
});
