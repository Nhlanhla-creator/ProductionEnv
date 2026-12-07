import {
  completePeriodEndingLastMonth,
  currentPeriodAfterBaseline,
  timestampInPeriod,
} from "./healthPeriods";

describe("health reporting periods", () => {
  test("builds the selected number of complete baseline months", () => {
    const period = completePeriodEndingLastMonth(3, new Date(2026, 11, 3));

    expect(period.startDate).toBe("2026-09-01");
    expect(period.endDate).toBe("2026-11-30");
    expect(period.months.map(({ label }) => label)).toEqual(["Sep 2026", "Oct 2026", "Nov 2026"]);
  });

  test("starts current reporting after the locked baseline without overlap", () => {
    const period = currentPeriodAfterBaseline(
      6,
      { period: { startDate: "2025-12-01", endDate: "2026-11-30", months: 12 } },
      new Date(2027, 1, 15)
    );

    expect(period.startDate).toBe("2026-12-01");
    expect(period.endDate).toBe("2027-01-31");
    expect(period.months.map(({ label }) => label)).toEqual(["Dec 2026", "Jan 2027"]);
  });

  test("does not create a current month period before a complete post-baseline month exists", () => {
    const period = currentPeriodAfterBaseline(
      12,
      { period: { startDate: "2025-12-01", endDate: "2026-11-30", months: 12 } },
      new Date(2026, 11, 3)
    );

    expect(period.months).toEqual([]);
    expect(timestampInPeriod("2026-12-02T12:00:00", period)).toBe(false);
  });
});
