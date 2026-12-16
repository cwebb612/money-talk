import {
  InvestmentPlan,
  chartStep,
  gainPercent,
  mergeForChart,
  planBuys,
  recurringDates,
  simulateInvestment,
} from "../../lib/utils/investmentSim";
import { xirr } from "../../lib/utils/xirr";

const basePlan: InvestmentPlan = {
  startDate: "2024-01-31",
  initialAmount: 0,
  recurringAmount: 0,
  frequency: "monthly",
  endDate: null,
  extraBuys: [],
  reinvestDividends: true,
};

const flatPrices = {
  closes: [
    { date: "2024-01-02", close: 10 },
    { date: "2024-01-03", close: 10 },
    { date: "2024-01-05", close: 20 },
  ],
  dividends: [],
};

describe("recurringDates", () => {
  it("keeps the day of the month and clamps short months", () => {
    expect(recurringDates("2024-01-31", "monthly", "2024-04-30")).toEqual(["2024-01-31", "2024-02-29", "2024-03-31", "2024-04-30"]);
  });

  it("steps two weeks at a time for biweekly", () => {
    expect(recurringDates("2024-01-01", "biweekly", "2024-01-31")).toEqual(["2024-01-01", "2024-01-15", "2024-01-29"]);
  });

  it("skips the start date when asked", () => {
    expect(recurringDates("2024-01-01", "weekly", "2024-01-15", true)).toEqual(["2024-01-08", "2024-01-15"]);
  });
});

describe("planBuys", () => {
  it("starts recurring buys one period after an initial amount", () => {
    const buys = planBuys({ ...basePlan, startDate: "2024-01-01", initialAmount: 1000, recurringAmount: 100 }, "2024-03-15");
    expect(buys).toEqual([
      { date: "2024-01-01", amount: 1000 },
      { date: "2024-02-01", amount: 100 },
      { date: "2024-03-01", amount: 100 },
    ]);
  });

  it("starts recurring buys on the start date without an initial amount", () => {
    const buys = planBuys({ ...basePlan, startDate: "2024-01-01", recurringAmount: 100 }, "2024-02-15");
    expect(buys.map((b) => b.date)).toEqual(["2024-01-01", "2024-02-01"]);
  });

  it("stops recurring buys on the stop date", () => {
    const buys = planBuys({ ...basePlan, startDate: "2024-01-01", recurringAmount: 100, endDate: "2024-02-10" }, "2024-06-01");
    expect(buys).toHaveLength(2);
  });

  it("drops future and empty buys and sorts extra buys by date", () => {
    const buys = planBuys(
      {
        ...basePlan,
        extraBuys: [
          { date: "2024-05-01", amount: 50 },
          { date: "2024-02-01", amount: 0 },
          { date: "2024-01-15", amount: 75 },
          { date: "2030-01-01", amount: 99 },
        ],
      },
      "2024-06-01"
    );
    expect(buys).toEqual([
      { date: "2024-01-15", amount: 75 },
      { date: "2024-05-01", amount: 50 },
    ]);
  });
});

describe("simulateInvestment", () => {
  it("buys at the close of the first trading day on or after the buy date", () => {
    const result = simulateInvestment(flatPrices, [{ date: "2024-01-04", amount: 100 }], true);
    expect(result.points).toEqual([{ date: "2024-01-05", invested: 100, value: 100 }]);
  });

  it("values the shares at each later close", () => {
    const result = simulateInvestment(flatPrices, [{ date: "2024-01-02", amount: 100 }], true);
    expect(result.points.map((p) => p.value)).toEqual([100, 100, 200]);
    expect(result.value).toBe(200);
    expect(result.invested).toBe(100);
  });

  it("moves buys dated before the first price to the first trading day", () => {
    const result = simulateInvestment(flatPrices, [{ date: "2023-06-01", amount: 100 }], true);
    expect(result.movedBuys).toBe(true);
    expect(result.points[0]).toEqual({ date: "2024-01-02", invested: 100, value: 100 });
  });

  it("makes buys after the last price at the last close", () => {
    const result = simulateInvestment(
      flatPrices,
      [
        { date: "2024-01-02", amount: 100 },
        { date: "2024-01-06", amount: 40 },
      ],
      true
    );
    expect(result.points).toHaveLength(3);
    expect(result.invested).toBe(140);
    expect(result.value).toBe(240);
  });

  it("reinvests a dividend into more shares", () => {
    const series = {
      closes: [
        { date: "2024-01-02", close: 10 },
        { date: "2024-01-03", close: 10 },
      ],
      dividends: [{ date: "2024-01-03", amount: 1 }],
    };
    const result = simulateInvestment(series, [{ date: "2024-01-02", amount: 100 }], true);
    expect(result.dividends).toBe(10);
    expect(result.value).toBe(110);
  });

  it("keeps a dividend as cash in the value when not reinvested", () => {
    const series = {
      closes: [
        { date: "2024-01-02", close: 10 },
        { date: "2024-01-03", close: 10 },
        { date: "2024-01-04", close: 20 },
      ],
      dividends: [{ date: "2024-01-03", amount: 1 }],
    };
    const result = simulateInvestment(series, [{ date: "2024-01-02", amount: 100 }], false);
    expect(result.value).toBe(210);
  });

  it("pays no dividend on shares bought on the ex-dividend date", () => {
    const series = { closes: [{ date: "2024-01-02", close: 10 }], dividends: [{ date: "2024-01-02", amount: 1 }] };
    expect(simulateInvestment(series, [{ date: "2024-01-02", amount: 100 }], true).dividends).toBe(0);
  });

  it("sells shares for a negative amount", () => {
    const result = simulateInvestment(
      flatPrices,
      [
        { date: "2024-01-02", amount: 100 },
        { date: "2024-01-03", amount: -50 },
      ],
      true
    );
    expect(result.invested).toBe(50);
    expect(result.value).toBe(100);
  });

  it("returns no yearly return before one year", () => {
    expect(simulateInvestment(flatPrices, [{ date: "2024-01-02", amount: 100 }], true).annualReturn).toBeNull();
  });

  it("returns the yearly return after one year", () => {
    const series = {
      closes: [
        { date: "2023-01-02", close: 10 },
        { date: "2024-01-02", close: 11 },
      ],
      dividends: [],
    };
    const result = simulateInvestment(series, [{ date: "2023-01-02", amount: 100 }], true);
    expect(result.annualReturn).toBeCloseTo(0.1, 2);
  });

  it("returns an empty result without buys", () => {
    expect(simulateInvestment(flatPrices, [], true).points).toEqual([]);
  });
});

describe("xirr", () => {
  it("finds 10% for money that grows 10% in a year", () => {
    expect(xirr([{ date: "2023-01-01", amount: -100 }, { date: "2024-01-01", amount: 110 }])).toBeCloseTo(0.1, 3);
  });

  it("finds a negative rate for a loss", () => {
    expect(xirr([{ date: "2023-01-01", amount: -100 }, { date: "2024-01-01", amount: 80 }])).toBeCloseTo(-0.2, 3);
  });

  it("returns null without both an outflow and an inflow", () => {
    expect(xirr([{ date: "2023-01-01", amount: -100 }])).toBeNull();
  });
});

describe("gainPercent", () => {
  it("returns the gain as a percent of the amount put in", () => {
    expect(gainPercent(150, 100)).toBe(50);
  });

  it("returns null when nothing is put in", () => {
    expect(gainPercent(0, 0)).toBeNull();
  });
});

describe("chartStep", () => {
  it("uses days up to two years, weeks up to ten years, then months", () => {
    expect(chartStep("2024-01-01", "2025-06-01")).toBe("day");
    expect(chartStep("2018-01-01", "2025-06-01")).toBe("week");
    expect(chartStep("2005-01-01", "2025-06-01")).toBe("month");
  });
});

describe("mergeForChart", () => {
  it("aligns series by date and carries values forward", () => {
    const rows = mergeForChart(
      [
        { points: [{ date: "2024-01-02", value: 10 }, { date: "2024-01-04", value: 12 }], carryForward: true },
        { points: [{ date: "2024-01-03", value: 5 }], carryForward: false },
      ],
      [{ date: "2024-01-02", amount: 10 }, { date: "2024-01-04", amount: 5 }]
    );
    expect(rows).toEqual([
      { date: "2024-01-02", invested: 10, values: [10, null] },
      { date: "2024-01-03", invested: 10, values: [10, 5] },
      { date: "2024-01-04", invested: 15, values: [12, null] },
    ]);
  });

  it("keeps the last value of each month for a long range", () => {
    const rows = mergeForChart(
      [
        {
          points: [
            { date: "2010-01-04", value: 1 },
            { date: "2010-01-29", value: 2 },
            { date: "2024-01-31", value: 3 },
          ],
          carryForward: true,
        },
      ],
      []
    );
    expect(rows.map((r) => [r.date, r.values[0]])).toEqual([
      ["2010-01-29", 2],
      ["2024-01-31", 3],
    ]);
  });

  it("returns no rows for empty series", () => {
    expect(mergeForChart([{ points: [], carryForward: true }], [])).toEqual([]);
  });
});
