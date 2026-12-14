import { createAction } from "../actionRegister";
import { balanceCheck, packQualityChecks } from "../rapPack";

const action = (text, link, due = "2026-12-20") => createAction({ text, ownerUid: "u1", dueDate: due, link });

describe("packQualityChecks", () => {
  const good = {
    meetingDate: "2026-12-14",
    overview: {
      highlights: ["Zero incidents this week"],
      lowlights: [{ id: "L1" }],
      issues: [],
      risks: [{ id: "R1" }],
      priorities: [{ id: "P1" }],
    },
    lastActions: [{ ...action("Deliver the new roster", null, "2026-12-10"), status: "done" }],
    kpis: [
      { kpiId: "kpi.physical_availability", status: "critical", trend: { flagged: false }, actionIds: ["a1"] },
      { kpiId: "kpi.mtbf", status: "critical", trend: { flagged: true }, improvementId: "ci-7" },
      { kpiId: "kpi.utilisation", status: "on_target" },
    ],
    nextActions: [
      action("Replace the worn conveyor guard", { kind: "lowlight", ref: "L1" }),
      action("Confirm the rain contingency plan with the client", { kind: "risk", ref: "R1" }),
      action("Complete the 500-hour services on trucks 12 and 14", { kind: "priority", ref: "P1" }),
    ],
  };

  test("a complete pack passes every check", () => {
    const r = packQualityChecks(good);
    expect(r.passed).toBe(r.total);
    expect(r.score).toBe(100);
  });

  test("finds the gaps a reviewer would", () => {
    const bad = {
      ...good,
      overview: { ...good.overview, highlights: [] },
      lastActions: [{ ...action("Fit the guard", null, "2026-12-10") }],
      kpis: [
        { kpiId: "kpi.physical_availability", status: "critical", trend: { flagged: false }, actionIds: [] },
        { kpiId: "kpi.mtbf", status: "critical", trend: { flagged: true } },
      ],
      nextActions: [action("Discuss the conveyor", { kind: "lowlight", ref: "L1" })],
    };
    const failed = packQualityChecks(bad).checks.filter((c) => !c.pass).map((c) => c.id);
    expect(failed).toEqual(expect.arrayContaining(["highlight", "overview_linked", "revised_dates", "short_reds", "long_reds", "wording"]));
  });
});

describe("balanceCheck", () => {
  test("a balanced weekly contract pack passes", () => {
    const pack = [
      "kpi.mos.critical_control_checks",
      "kpi.target_attainment", "kpi.mos.lineup_achievement",
      "kpi.physical_availability", "kpi.pm_adherence",
      "kpi.cost_per_unit",
      "kpi.mos.capture_on_time",
      "kpi.mos.commitment_fill",
    ];
    const r = balanceCheck(pack, { tier: 2, excluded: { people: "Reviewed in the fortnightly people RAP" } });
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });
  test("warns about all-output packs and missing focus areas", () => {
    const r = balanceCheck(["kpi.physical_availability", "kpi.utilisation", "kpi.target_attainment", "kpi.cost_per_unit", "kpi.oee"], { tier: 3 });
    const codes = r.issues.map((i) => i.code);
    expect(codes).toContain("too_few_inputs");
    expect(codes).toContain("focus_missing");
  });
  test("flags outputs with no input driver", () => {
    const r = balanceCheck(["kpi.energy_intensity"], { tier: 1 });
    expect(r.issues.map((i) => i.code)).toContain("output_without_driver");
  });
});
