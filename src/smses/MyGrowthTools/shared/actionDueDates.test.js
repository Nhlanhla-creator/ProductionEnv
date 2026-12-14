import { dueDateEditFields, dueDateMoved, dueDateSlips, newActionDueFields } from "./actionDueDates";

describe("action due-date history", () => {
  test("a new action records its original due date", () => {
    expect(newActionDueFields("2026-12-20")).toEqual({ originalDueDate: "2026-12-20", dueDateChanges: [], revisedDate: null });
    expect(newActionDueFields("")).toEqual({ originalDueDate: null, dueDateChanges: [], revisedDate: null });
  });

  test("an unchanged due date keeps history exactly", () => {
    const a = { dueDate: "2026-12-20", originalDueDate: "2026-12-15", dueDateChanges: [{ from: "2026-12-15", to: "2026-12-20", changedOn: "2026-12-14" }], revisedDate: "2026-12-14" };
    expect(dueDateEditFields(a, "2026-12-20", "2026-12-18")).toEqual({
      originalDueDate: "2026-12-15", dueDateChanges: a.dueDateChanges, revisedDate: "2026-12-14",
    });
  });

  test("changing the due date keeps the original and logs the change", () => {
    const a = { dueDate: "2026-12-20" }; // an action saved before this fix
    const f = dueDateEditFields(a, "2026-12-27", "2026-12-18T09:00:00Z");
    expect(f.originalDueDate).toBe("2026-12-20");
    expect(f.dueDateChanges).toEqual([{ from: "2026-12-20", to: "2026-12-27", changedOn: "2026-12-18" }]);
    expect(f.revisedDate).toBe("2026-12-18");
    const second = dueDateEditFields({ ...a, dueDate: "2026-12-27", ...f }, "2027-01-05", "2026-12-28");
    expect(second.originalDueDate).toBe("2026-12-20");
    expect(dueDateSlips({ dueDateChanges: second.dueDateChanges })).toBe(2);
  });

  test("an action with no original date keeps null as the original", () => {
    const f = dueDateEditFields({ dueDate: "", originalDueDate: null }, "2026-12-27", "2026-12-18");
    expect(f.originalDueDate).toBeNull();
    expect(f.dueDateChanges).toHaveLength(1);
  });

  test("dueDateMoved compares the current date with the original", () => {
    expect(dueDateMoved({ dueDate: "2026-12-27", originalDueDate: "2026-12-20" })).toBe(true);
    expect(dueDateMoved({ dueDate: "2026-12-20", originalDueDate: "2026-12-20" })).toBe(false);
    expect(dueDateMoved({ dueDate: "2026-12-20" })).toBe(false);
  });
});

import { withCompany } from "./companyLink";

describe("withCompany", () => {
  test("own company: link unchanged", () => {
    expect(withCompany("/raps-overview?meeting=m1", "u1", "u1")).toBe("/raps-overview?meeting=m1");
  });
  test("viewing another company: smeId added", () => {
    expect(withCompany("/raps-overview?meeting=m1", "sme9", "u1")).toBe("/raps-overview?meeting=m1&smeId=sme9");
    expect(withCompany("/governance-calendar", "sme9", "u1")).toBe("/governance-calendar?smeId=sme9");
  });
});
