import {
  ACTION_STATUS, checkActionWording, closeAction, closedOnTime, createAction, escalationReasons, isOverdue, reviseDate,
} from "../actionRegister";

const base = () => createAction({
  text: "Confirm consignment stock of two final drives with the OEM",
  ownerUid: "u-maint-mgr",
  dueDate: "2026-12-20",
  link: { kind: "kpi", ref: "kpi.physical_availability" },
  raisedAt: "2026-12-14T08:00:00Z",
});

describe("wording", () => {
  test("accepts checkable verbs and flags vague ones", () => {
    expect(checkActionWording("Deliver the revised roster").ok).toBe(true);
    expect(checkActionWording("Discuss truck availability").ok).toBe(false);
    expect(checkActionWording("Review the backlog").ok).toBe(false);
    expect(checkActionWording("").ok).toBe(false);
  });
});

describe("createAction", () => {
  test("has the six core fields", () => {
    const a = base();
    expect(a.action).toBeTruthy();
    expect(a.byWhom).toBe("u-maint-mgr");
    expect(a.byWhen).toBe("2026-12-20");
    expect(a.revisedDate).toBeNull();
    expect(a.status).toBe(ACTION_STATUS.OPEN);
    expect(a.evidence).toEqual([]);
  });
  test("refuses actions without an owner or date", () => {
    expect(() => createAction({ text: "Fit the guard", dueDate: "2026-12-20" })).toThrow();
    expect(() => createAction({ text: "Fit the guard", ownerUid: "u1" })).toThrow();
  });
});

describe("dates, closing and escalation", () => {
  test("revising keeps the original date and counts slips", () => {
    const a = reviseDate(base(), "2026-12-27", "Parts delayed by supplier");
    expect(a.byWhen).toBe("2026-12-20");
    expect(a.revisedDate).toBe("2026-12-27");
    expect(a.slips).toBe(1);
    expect(() => reviseDate(base(), "2026-12-27", "")).toThrow();
  });
  test("an action can't close without checked evidence", () => {
    expect(() => closeAction(base(), { evidence: [], checkedBy: "u-ops" })).toThrow();
    expect(() => closeAction(base(), { evidence: [{ type: "file", ref: "po-123.pdf" }] })).toThrow();
    const closed = closeAction(base(), { evidence: [{ type: "file", ref: "po-123.pdf" }], checkedBy: "u-ops", at: "2026-12-19T10:00:00Z" });
    expect(closed.status).toBe(ACTION_STATUS.DONE);
    expect(closedOnTime(closed)).toBe(true);
  });
  test("overdue and escalation rules", () => {
    const a = base();
    expect(isOverdue(a, "2026-12-21")).toBe(true);
    expect(escalationReasons(a, { today: "2026-12-15" })).toEqual([]);
    const slipped = reviseDate(reviseDate(a, "2026-12-27", "x"), "2027-01-05", "y");
    expect(escalationReasons(slipped, { today: "2026-12-28" })).toContain("missed_twice");
    expect(escalationReasons(a, { needsAuthority: true, kpiRedPeriods: 3 })).toEqual(["needs_authority", "persistent_red"]);
  });
});
