import { GOALS, MODULES, daysTo, goalsOf, modulesFor, needsYou, profileProgress } from "../data/modules";
import { prismMenu } from "../Layout/prismMenu";

const ids = (list) => list.map((x) => x.id);
const today = new Date(2026, 11, 23, 15);

test("goals decide the modules; none chosen, or Show everything, shows them all", () => {
  expect(ids(modulesFor(["find-suppliers", "run-esd"]))).toEqual(["procurement", "esd"]);
  expect(modulesFor([])).toEqual(MODULES);
  expect(modulesFor(["find-suppliers"], true)).toEqual(MODULES);
  GOALS.forEach((g) => expect(ids(MODULES)).toContain(g.module));
});

test("saved goals win, then sign-up goals, then earlier profile answers", () => {
  const signUp = { roleObjectives: ["run-esd", "funding"], primaryObjective: "sponsor-internships" };
  expect(goalsOf({ objectives: { goals: ["fund-ngos"] } }, signUp)).toEqual(["fund-ngos"]);
  expect(goalsOf({ objectives: { goals: [] } }, signUp)).toEqual([]);
  expect(goalsOf({}, signUp)).toEqual(["run-esd", "sponsor-internships"]);
  expect(goalsOf({ objectives: { selectedObjectives: ["manage_esd", "pre_vet", "pre_vet"] } }, {})).toEqual(["find-suppliers", "run-esd"]);
  expect(goalsOf(undefined, undefined)).toEqual([]);
});

test("the menu never lists a module that has no page yet", () => {
  expect(ids(prismMenu(MODULES))).toEqual(["home", "profile", "procurement", "cohorts", "reports", "messages", "calendar", "actions", "settings"]);
  expect(ids(prismMenu(modulesFor(["fund-ngos"])))).toEqual(["home", "profile", "messages", "calendar", "actions", "settings"]);
});

test("Needs you now lists tenders closing within a week, soonest first, then replies", () => {
  const list = needsYou({
    tenders: [
      { id: "a", tenderName: "A", dueDate: "2026-12-29" },
      { id: "b", tenderName: "B", dueDate: "2026-12-01", revisedDueDate: "2026-12-23" },
      { id: "c", dueDate: "2027-01-30" },
      { id: "d", dueDate: "2026-12-24", statusOverride: "Closed" },
      { id: "e", dueDate: "2026-12-20" },
      { id: "f" },
    ],
    requests: [{ id: "r", supplierName: "R", status: "Submitted" }, { id: "s", status: "Open" }],
  }, today);
  expect(list.map((x) => x.text)).toEqual(["Closes today", "Closes in 6 days", "Sent the information you asked for"]);
  expect(daysTo("not a date", today)).toBe(null);
});

test("buying questions count towards the profile only when a buying module is on", () => {
  const done = { objectives: true };
  expect(profileProgress([], {})).toBe(0);
  expect(profileProgress(["fund-ngos"], done)).toBe(100);
  expect(profileProgress(["find-suppliers"], done)).toBe(29);
});
