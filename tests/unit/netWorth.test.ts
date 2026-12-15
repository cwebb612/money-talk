import { buildAssetLiabilitySeries, buildNetWorthSeries, sliceSeries } from "../../lib/utils/netWorth";

const accountTypes = new Map([
  ["checking", "cash"],
  ["brokerage", "investment"],
  ["mortgage", "liability"],
]);

describe("buildAssetLiabilitySeries", () => {
  it("sums assets and liabilities separately for each day", () => {
    const series = buildAssetLiabilitySeries(
      [
        { date: "2026-09-01", accountId: "checking", value: 1000 },
        { date: "2026-09-01", accountId: "brokerage", value: 5000 },
        { date: "2026-09-01", accountId: "mortgage", value: 3000 },
      ],
      accountTypes
    );
    expect(series).toEqual([{ date: "2026-09-01", assets: 6000, liabilities: 3000 }]);
  });

  it("carries account values forward to days without an update", () => {
    const series = buildAssetLiabilitySeries(
      [
        { date: "2026-09-01", accountId: "checking", value: 1000 },
        { date: "2026-09-01", accountId: "mortgage", value: 3000 },
        { date: "2026-10-01", accountId: "mortgage", value: 2800 },
      ],
      accountTypes
    );
    expect(series[1]).toEqual({ date: "2026-10-01", assets: 1000, liabilities: 2800 });
  });

  it("ignores history for unknown accounts", () => {
    const series = buildAssetLiabilitySeries(
      [{ date: "2026-09-01", accountId: "deleted", value: 999 }],
      accountTypes
    );
    expect(series).toEqual([{ date: "2026-09-01", assets: 0, liabilities: 0 }]);
  });
});

describe("buildNetWorthSeries", () => {
  it("subtracts liabilities from assets and carries values forward", () => {
    const series = buildNetWorthSeries(
      [
        { date: "2026-09-01", accountId: "checking", value: 1000 },
        { date: "2026-09-01", accountId: "mortgage", value: 400 },
        { date: "2026-10-01", accountId: "brokerage", value: 500 },
        { date: "2026-10-01", accountId: "unknown", value: 9999 },
      ],
      accountTypes
    );
    expect(series).toEqual([
      { date: "2026-09-01", value: 600 },
      { date: "2026-10-01", value: 1100 },
    ]);
  });
});

describe("sliceSeries", () => {
  const types = new Map([
    ["a", "cash"],
    ["b", "cash"],
  ]);
  const series = buildNetWorthSeries(
    [
      { date: "2025-01-01", accountId: "a", value: 100 },
      { date: "2025-01-01", accountId: "b", value: 50 },
      { date: "2025-02-01", accountId: "a", value: 120 },
      { date: "2025-03-01", accountId: "a", value: 130 },
    ],
    types
  );

  it("keeps the carried-forward value of an account with no entry inside the range", () => {
    expect(sliceSeries(series, "2025-02-01", null)).toEqual([
      { date: "2025-02-01", value: 170 },
      { date: "2025-03-01", value: 180 },
    ]);
  });

  it("limits the series to both ends of the range", () => {
    expect(sliceSeries(series, "2025-01-15", "2025-02-15")).toEqual([{ date: "2025-02-01", value: 170 }]);
  });

  it("returns the full series without limits", () => {
    expect(sliceSeries(series)).toHaveLength(3);
  });
});
