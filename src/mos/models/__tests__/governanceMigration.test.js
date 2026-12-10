import { migrateGovernanceCalendar, MIGRATION_ID } from "../governanceMigration";
import { mosSwitch, safeId } from "../store";

const source = {
  meetings: [
    {
      id: "m1", title: "Weekly production RAP", category: "Operations", isRecurring: true, recurrencePattern: "weekly",
      purpose: "Review the week", highlights: "Record tonnes\nNo injuries", lowlights: "Drill 3 down", opportunities: "", priorities: "Fix drill 3",
      instances: [{ instanceId: "i1", date: "2026-12-01T00:00:00.000Z", time: "08:00", status: "scheduled" }],
      actions: [
        { id: "a1", title: "Replace drill 3 hydraulic pump", assignedTo: "Thabo", dueDate: "2026-12-12", status: "In Progress",
          originalDueDate: "2026-12-05", dueDateChanges: [{ from: "2026-12-05", to: "2026-12-12", changedOn: "2026-12-04" }] },
        { id: "a2", title: "Issue new shift roster", assignedTo: "Lerato", dueDate: "2026-12-03", status: "Done" },
        { title: "no id" },
      ],
    },
    { title: "meeting with no id" },
  ],
};

describe("migrateGovernanceCalendar", () => {
  const out = migrateGovernanceCalendar(source, { companyId: "ocean-blue", migratedBy: "admin1", at: "2026-12-10T10:00:00.000Z" });

  test("counts and skips", () => {
    expect(out.summary.migrationId).toBe(MIGRATION_ID);
    expect(out.summary.counts).toEqual({ meetings: 1, instances: 1, actions: 2 });
    expect(out.summary.skipped.length).toBe(2);
    expect(out.summary.unlinkedOwners).toBe(2);
  });

  test("meeting keeps looking back and forward as lists", () => {
    const m = out.meetings[0];
    expect(m.id).toBe("gc_m1");
    expect(m.lookingBack.highlights).toEqual(["Record tonnes", "No injuries"]);
    expect(m.lookingForward.priorities).toEqual(["Fix drill 3"]);
    expect(m.recurrence).toBe("weekly");
  });

  test("moved due date keeps the original and counts the slip", () => {
    const a = out.actions.find((x) => x.source.actionId === "a1");
    expect(a.byWhen).toBe("2026-12-05");
    expect(a.revisedDate).toBe("2026-12-12");
    expect(a.slips).toBe(1);
    expect(a.status).toBe("in_progress");
    expect(a.byWhomName).toBe("Thabo");
    expect(a.history.map((h) => h.event)).toEqual(["raised", "date_revised", "migrated"]);
  });

  test("Done without evidence is kept as done and flagged", () => {
    const a = out.actions.find((x) => x.source.actionId === "a2");
    expect(a.status).toBe("done");
    expect(a.legacyClosedWithoutEvidence).toBe(true);
    expect(a.revisedDate).toBe(null);
    expect(out.summary.legacyDoneWithoutEvidence).toBe(1);
  });

  test("action without a due date gets the day it was raised", () => {
    const r = migrateGovernanceCalendar({ meetings: [{ id: "m", actions: [{ id: "x", title: "Send report", createdAt: "2026-11-02T09:00:00Z" }] }] },
      { companyId: "c", migratedBy: "u", at: "2026-12-10T10:00:00.000Z" });
    expect(r.actions[0].byWhen).toBe("2026-11-02");
    expect(r.actions[0].dueDateAssumed).toBe(true);
  });

  test("same input gives the same IDs", () => {
    const again = migrateGovernanceCalendar(source, { companyId: "ocean-blue", migratedBy: "admin1", at: "2026-12-11T10:00:00.000Z" });
    expect(again.actions.map((a) => a.id)).toEqual(out.actions.map((a) => a.id));
  });

  test("empty or missing source", () => {
    expect(migrateGovernanceCalendar(null, { companyId: "c", migratedBy: "u" }).summary.counts).toEqual({ meetings: 0, instances: 0, actions: 0 });
    expect(() => migrateGovernanceCalendar({}, { migratedBy: "u" })).toThrow();
  });
});

describe("store helpers", () => {
  test("safeId strips unsafe characters", () => {
    expect(safeId("gc", "a/b c", "x")).toBe("gc_a-b-c_x");
  });
  test("company switch is off unless explicitly on", () => {
    expect(mosSwitch(null).enabled).toBe(false);
    expect(mosSwitch({ enabled: "yes" }).enabled).toBe(false);
    expect(mosSwitch({ enabled: true, sectorPack: "mining", pilot: "Ocean Blue Mine" })).toEqual({ enabled: true, sectorPack: "mining", pilot: "Ocean Blue Mine" });
    expect(mosSwitch({ enabled: true, sectorPack: "farming" }).sectorPack).toBe(null);
  });
});
