import {
  WORK_ORDER_STATUS as W, backlogCrewWeeks, backlogStatus, canTransition, missingFor, nextServiceDue, plannedWorkRatio, transition,
} from "../maintenance";

describe("work order lifecycle", () => {
  const wo = { id: "wo-1", status: W.REQUESTED, planned: true, priority: 2 };
  test("follows the lifecycle in order", () => {
    expect(canTransition(wo, W.APPROVED)).toBe(true);
    expect(canTransition(wo, W.COMPLETED)).toBe(false);
  });
  test("breakdowns go straight to in progress", () => {
    expect(canTransition({ status: W.REQUESTED, planned: false, breakdown: true }, W.IN_PROGRESS)).toBe(true);
  });
  test("each step asks for what it needs", () => {
    expect(missingFor({ ...wo, status: W.APPROVED }, W.PLANNED)).toEqual(["estimatedHours", "tasks or standardJobId"]);
    const unplanned = { status: W.IN_PROGRESS, planned: false, actualHours: 3, componentCode: "final_drive" };
    expect(missingFor(unplanned, W.COMPLETED)).toEqual(["failureMode", "cause"]);
    expect(missingFor({ status: W.COMPLETED }, W.CLOSED)).toEqual(["evidence", "checkedBy"]);
  });
  test("transition records history and refuses skipped requirements", () => {
    const approved = transition(wo, W.APPROVED, { by: "u-foreman", at: "2026-12-14T08:00:00Z" });
    expect(approved.status).toBe(W.APPROVED);
    expect(approved.history).toHaveLength(1);
    expect(() => transition(approved, W.PLANNED)).toThrow(/estimatedHours/);
  });
});

describe("backlog", () => {
  const orders = [
    { status: W.APPROVED, estimatedHours: 40 },
    { status: W.PLANNED, estimatedHours: 60 },
    { status: W.READY, estimatedHours: 100 },
    { status: W.SCHEDULED, estimatedHours: 80 },
    { status: W.IN_PROGRESS, estimatedHours: 500 },
    { status: W.CLOSED, estimatedHours: 500 },
  ];
  test("measures crew-weeks, split ready and waiting", () => {
    expect(backlogCrewWeeks(orders, 100)).toEqual({ total: 2.8, ready: 1.8, waiting: 1 });
  });
  test("checks the healthy range", () => {
    expect(backlogStatus(1.5)).toBe("too_low");
    expect(backlogStatus(2.8)).toBe("healthy");
    expect(backlogStatus(5)).toBe("too_high");
  });
  test("needs a crew capacity", () => {
    expect(() => backlogCrewWeeks(orders, 0)).toThrow();
  });
});

describe("services and planned work", () => {
  test("next service due from meters", () => {
    expect(nextServiceDue({ lastDoneMeter: 10000, intervalHours: 250, currentMeter: 10210, hoursPerDay: 20 }))
      .toEqual({ dueMeter: 10250, hoursRemaining: 40, overdue: false, alert: true, daysRemaining: 2 });
    expect(nextServiceDue({ lastDoneMeter: 10000, intervalHours: 250, currentMeter: 10260 }).overdue).toBe(true);
  });
  test("planned work ratio from completed work", () => {
    const r = plannedWorkRatio([
      { status: W.CLOSED, planned: true, actualHours: 60 },
      { status: W.COMPLETED, planned: false, actualHours: 40 },
      { status: W.IN_PROGRESS, planned: true, actualHours: 100 },
    ]);
    expect(r).toEqual({ numerator: 60, denominator: 100, value: 60 });
  });
});
