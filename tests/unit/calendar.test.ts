import {
  addDays,
  addMonthsClamped,
  clampDate,
  formatMonthRange,
  isWithinRange,
  monthGrid,
  monthRangeDates,
  orderedMonthRange,
  shiftMonth,
  toMonthString,
  weekdayOf,
} from "../../lib/utils/calendar";

describe("monthGrid", () => {
  it("starts on the Sunday on or before the 1st and holds six weeks", () => {
    const grid = monthGrid({ year: 2026, month: 11 });
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-29");
    expect(grid[2]).toBe("2026-12-01");
    expect(grid[41]).toBe("2027-01-09");
  });

  it("starts on the 1st when the month begins on a Sunday", () => {
    expect(monthGrid({ year: 2026, month: 1 })[0]).toBe("2026-02-01");
  });
});

describe("weekdayOf", () => {
  it("returns 0 for Sunday and 6 for Saturday", () => {
    expect(weekdayOf("2026-11-29")).toBe(0);
    expect(weekdayOf("2026-12-05")).toBe(6);
  });
});

describe("shiftMonth", () => {
  it("rolls over the year in both directions", () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("addMonthsClamped", () => {
  it("keeps the day inside the target month", () => {
    expect(addMonthsClamped("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsClamped("2024-03-31", -1)).toBe("2024-02-29");
    expect(addMonthsClamped("2026-05-15", 12)).toBe("2027-05-15");
  });
});

describe("isWithinRange and clampDate", () => {
  it("treats missing bounds as open", () => {
    expect(isWithinRange("2026-05-01")).toBe(true);
    expect(isWithinRange("2026-05-01", "2026-05-02")).toBe(false);
    expect(isWithinRange("2026-05-03", undefined, "2026-05-02")).toBe(false);
  });

  it("moves a date to the nearest bound", () => {
    expect(clampDate("2026-01-01", "2026-02-01", "2026-03-01")).toBe("2026-02-01");
    expect(clampDate("2026-04-01", "2026-02-01", "2026-03-01")).toBe("2026-03-01");
    expect(clampDate("2026-02-15", "2026-02-01", "2026-03-01")).toBe("2026-02-15");
  });
});

describe("month ranges", () => {
  it("writes a month as YYYY-MM", () => {
    expect(toMonthString({ year: 2026, month: 0 })).toBe("2026-01");
    expect(toMonthString({ year: 2026, month: 11 })).toBe("2026-12");
  });

  it("puts the earlier month first", () => {
    expect(orderedMonthRange("2026-03", "2024-11")).toEqual({ from: "2024-11", to: "2026-03" });
    expect(orderedMonthRange("2024-11", "2026-03")).toEqual({ from: "2024-11", to: "2026-03" });
  });

  it("covers the first day of the start month to the last day of the end month", () => {
    expect(monthRangeDates({ from: "2024-02", to: "2024-02" })).toEqual({ from: "2024-02-01", to: "2024-02-29" });
    expect(monthRangeDates({ from: "2025-11", to: "2026-12" })).toEqual({ from: "2025-11-01", to: "2026-12-31" });
  });

  it("shows one month alone and two months with a dash", () => {
    expect(formatMonthRange({ from: "2026-03", to: "2026-03" })).toBe("Mar 2026");
    expect(formatMonthRange({ from: "2024-01", to: "2026-03" })).toBe("Jan 2024 – Mar 2026");
  });
});
