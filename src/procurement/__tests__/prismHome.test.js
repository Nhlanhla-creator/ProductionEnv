import { renderToStaticMarkup } from "react-dom/server";

let mockRecords, mockState;
jest.mock("react-router-dom", () => ({ Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a> }), { virtual: true });
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "u1" } }, db: {} }));
jest.mock("../hooks/usePrismGoals", () => ({ usePrismGoals: () => mockState }));
jest.mock("../hooks/prismRecords", () => ({ usePrismRecords: (kind) => ({ records: mockRecords[kind] || [], loading: false }) }));

const { modulesFor } = require("../data/modules");
const PrismHome = require("../Home/PrismHome").default;
const GoalsPanel = require("../UniversalProfile/GoalsPanel").default;

const page = (goals, saved = {}) => {
  mockRecords = saved;
  mockState = { goals, modules: modulesFor(goals), profile: { organisation: { primaryContact: { name: "Thandi Nkosi" } } }, stateInfo: { completedMap: { objectives: true } }, loading: false, toggleGoal: () => {} };
  return renderToStaticMarkup(<PrismHome />);
};
const soon = (days) => { const d = new Date(Date.now() + days * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

test("a new corporate is asked for its goals and sees no made-up numbers", () => {
  const html = page([]);
  expect(html).toContain("Choose your goals");
  expect(html).toContain("Nothing here yet");
  expect(html).not.toContain("sample");
  expect(html).not.toContain("Needs you now");
  expect(html).not.toContain("saved your choice");
});

test("a working corporate sees what needs it, from its own records", () => {
  const html = page(["find-suppliers", "run-esd", "fund-ngos"], {
    tenders: [{ id: "t", tenderName: "Haul road repairs", dueDate: soon(3) }, { id: "o", tenderName: "Old", dueDate: "2020-01-01" }],
    programmes: [{ id: "p", members: [{}, {}] }],
    shortlist: [{ id: "s" }],
  });
  ["Haul road repairs", "Closes in 3 days", "1 supplier shortlisted", "suppliers supported", "Opening soon", "saved your choice"].forEach((t) => expect(html).toContain(t));
  expect(html).not.toContain("Tender closes: Old");
  expect(html).toContain(">Reports<");
  expect(html).not.toContain(">Internships<");
});

test("each goal is a button that says whether it's chosen", () => {
  page(["run-esd"]);
  const html = renderToStaticMarkup(<GoalsPanel />);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html.match(/aria-pressed="false"/g)).toHaveLength(3);
});
