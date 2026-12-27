jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }));
import { GOALS, MODULES, daysTo, goalsOf, isOpenTender, modulesFor, needsYou } from "../data/modules";
import { prismMenu } from "../Layout/prismMenu";

const ids = (list) => list.map((x) => x.id);
const today = new Date(2026, 11, 23, 15);

test("goals decide the modules; none chosen, or Show everything, shows them all", () => {
  expect(ids(modulesFor(["find-suppliers", "run-esd"]))).toEqual(["procurement", "esd", "reports"]);
  expect(modulesFor([])).toEqual(MODULES);
  expect(modulesFor(["find-suppliers"], true)).toEqual(MODULES);
  // One goal for each module, and Reports for everyone
  expect(GOALS.map((g) => g.module)).toEqual(ids(MODULES).filter((id) => id !== "reports"));
});

test("goals saved before the list was shortened still open their module", () => {
  const old = ["find-suppliers", "supplier-pipeline", "find-partners", "help-compliance", "sponsor-support", "monitor-portfolio"];
  expect(goalsOf({ objectives: { goals: old } })).toEqual(["find-suppliers", "run-esd"]);
  expect(goalsOf({}, { roleObjectives: ["sponsor-support"] })).toEqual(["run-esd"]);
  // Reports only: no goal is left, so everything shows until one is picked
  expect(modulesFor(goalsOf({ objectives: { goals: ["monitor-portfolio"] } }))).toEqual(MODULES);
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
  expect(ids(prismMenu(modulesFor(["fund-ngos"])))).toEqual(["home", "profile", "reports", "messages", "calendar", "actions", "settings"]);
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

test("a tender past its closing time isn't open, and its sealed bids come first until they are opened", () => {
  const now = new Date("2026-12-27T18:51:00Z"); // 20:51 in South Africa
  const tenders = [
    { id: "later", tenderName: "Later", dueDate: "2026-12-27", dueTime: "23:00" },
    { id: "past", tenderName: "Past", dueDate: "2026-12-27", dueTime: "20:50" },
  ];
  expect(tenders.map((t) => isOpenTender(t, now))).toEqual([true, false]);
  const texts = (published) => needsYou({ tenders, published }, now).map((x) => x.text);
  expect(texts({ later: { status: "published", opened: false }, past: { status: "published", opened: false } })).toEqual(["Closed. The bids are still sealed", "Closes today"]);
  expect(texts({ past: { status: "published", opened: true } })).toEqual(["Closes today"]);
  expect(texts({ past: { status: "removed", opened: false } })).toEqual(["Closes today"]);
});
