import { kpiStatus, trendFlag } from "../status";

const availability = { target: 90, warning: 87, critical: 84, direction: "higher" };
const overrides = { target: 2, warning: 5, critical: 10, direction: "lower" };

describe("kpiStatus", () => {
  test("higher is better", () => {
    expect(kpiStatus(91, availability)).toBe("on_target");
    expect(kpiStatus(90, availability)).toBe("on_target");
    expect(kpiStatus(86, availability)).toBe("warning");
    expect(kpiStatus(84, availability)).toBe("critical");
  });
  test("lower is better", () => {
    expect(kpiStatus(1, overrides)).toBe("on_target");
    expect(kpiStatus(6, overrides)).toBe("warning");
    expect(kpiStatus(12, overrides)).toBe("critical");
  });
  test("default 5% band when no critical threshold is set", () => {
    expect(kpiStatus(96, { target: 100 })).toBe("warning");
    expect(kpiStatus(94, { target: 100 })).toBe("critical");
  });
  test("within range and missing data", () => {
    expect(kpiStatus(3, { range: { min: 2, max: 4 } }, "within_range")).toBe("on_target");
    expect(kpiStatus(5, { range: { min: 2, max: 4 } }, "within_range")).toBe("critical");
    expect(kpiStatus(null, availability)).toBe("no_target");
    expect(kpiStatus(80, { target: null })).toBe("no_target");
  });
});

describe("trendFlag", () => {
  test("flags three periods getting worse", () => {
    const s = [{ value: 90 }, { value: 89 }, { value: 88 }, { value: 87 }];
    expect(trendFlag(s)).toEqual({ flagged: true, reason: "worsening" });
  });
  test("flags three critical periods even if flat", () => {
    const s = [{ value: 80, status: "critical" }, { value: 80, status: "critical" }, { value: 80, status: "critical" }];
    expect(trendFlag(s)).toEqual({ flagged: true, reason: "persistent_red" });
  });
  test("does not flag a single bad period", () => {
    const s = [{ value: 90 }, { value: 91 }, { value: 85 }, { value: 90 }];
    expect(trendFlag(s).flagged).toBe(false);
  });
  test("lower is better trends upwards", () => {
    const s = [{ value: 1 }, { value: 2 }, { value: 3 }, { value: 4 }];
    expect(trendFlag(s, "lower").flagged).toBe(true);
  });
});
