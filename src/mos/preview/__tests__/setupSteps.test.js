import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { closeCompany } from "../session";
import { PAGES } from "../pages";
import { SETUP_PATHS } from "../setup";
import { SETUP_STEPS, nextPart, stepsWithStatus } from "../setupSteps";

let mockAt = { pathname: "/mos/setup", search: "" };
let mockWent = [];
let mockSaved = {};
let mockMeetings = [];
let mockTell = () => {};
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => mockAt, useNavigate: () => (to) => mockWent.push(to), Link: ({ children }) => children }), { virtual: true });
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "owner" }, onAuthStateChanged: (f) => { f({ uid: "owner" }); return () => {}; } }, db: {}, functions: {}, storage: {} }));
jest.mock("../../services/mosStore", () => ({ getMosSwitch: async () => ({ enabled: true, pilot: "Test company" }), stateRef: () => "ref" }));
jest.mock("../../../calendar/SharedCalendar", () => ({ __esModule: true, default: () => null }));
jest.mock("../../services/companyMeetings", () => ({
  watchMeetings: (id, onData) => { mockTell = onData; onData(mockMeetings); return () => {}; },
  changeMeetings: async (id, change) => { mockMeetings = change(mockMeetings); mockTell(mockMeetings); },
  loadTeam: async () => [{ uid: "owner", name: "Lindiwe Ndlovu", email: "l@x.co" }],
}));
jest.mock("../../../services/cloudState", () => {
  const real = jest.requireActual("../../../services/cloudState");
  return { ...real, openCloudState: (o) => {
    Object.entries(mockSaved).forEach(([k, v]) => o.onRecord(k, real.decode(v)));
    o.onStatus({ state: "ready", at: new Date() });
    return { ready: Promise.resolve(true), save: (k, v) => { mockSaved[k] = real.encode(v); }, flush: () => {}, busy: () => false, close: () => Promise.resolve() };
  } };
});

beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(() => { mockWent = []; mockSaved = {}; mockMeetings = []; jest.spyOn(console, "error").mockImplementation(() => {}); jest.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { cleanup(); closeCompany(); jest.restoreAllMocks(); });
const open = async (path, search = "") => { cleanup(); mockAt = { pathname: path, search }; await act(async () => { render(<MosPreview />); }); };
const titles = () => within(screen.getByRole("list", { name: "Setup steps" })).getAllByRole("listitem").map((x) => x.textContent);
const allDone = Object.fromEntries(SETUP_STEPS.flatMap((s) => s.parts).map((p) => [p.path, "done"]));

test("seven steps, four of them first, and every page they open exists", () => {
  expect(SETUP_STEPS).toHaveLength(7);
  expect(SETUP_STEPS.filter((s) => s.first).map((s) => s.id)).toEqual(["org", "people", "kpis", "meetings"]);
  SETUP_STEPS.flatMap((s) => s.parts).forEach((p) => expect([p.path, !!PAGES[p.path] || SETUP_PATHS.includes(p.path)]).toEqual([p.path, true]));
  const listed = SETUP_STEPS.flatMap((s) => s.parts).map((p) => p.path);
  SETUP_PATHS.filter((p) => p !== "/mos/setup").forEach((p) => expect(listed).toContain(p));
});

test("a new member goes through the four first steps before the others", () => {
  const marks = {}, order = [];
  for (let p = nextPart(stepsWithStatus(marks, false), null); p; p = nextPart(stepsWithStatus(marks, false), null)) { order.push(p.label); marks[p.path] = "done"; }
  expect(order.slice(0, 5)).toEqual(["Sector pack", "Company and structure", "People and roles", "KPIs and targets", "Meeting setup"]);
  expect(order).toHaveLength(11);
});

test("the checklist opens on four steps, and the other three on request", async () => {
  await open("/mos/setup");
  expect(titles()).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: "See all seven steps" }));
  expect(titles()).toHaveLength(7);
});

test("starting a step opens its page, and Done goes on to the next", async () => {
  await open("/mos/setup");
  fireEvent.click(screen.getByRole("button", { name: "Start Your people" }));
  expect(mockWent.pop()).toBe("/mos/setup/people");
  await open("/mos/setup/people");
  fireEvent.click(screen.getByRole("button", { name: "Done, next: KPIs and targets" }));
  expect(mockWent.pop()).toBe("/mos/kpis");
  await open("/mos/setup");
  expect(screen.getByText("2 of 4 setup steps done")).toBeTruthy();
});

test("booking the suggested weekly meeting finishes the last of the four", async () => {
  mockSaved = {};
  await open("/mos/kpis");
  fireEvent.click(screen.getByRole("button", { name: /Done, next/ }));
  await open("/mos/setup/people");
  fireEvent.click(screen.getByRole("button", { name: /Done, next/ }));
  expect(mockWent.pop()).toBe("/mos/meetings");
  await open("/mos/meetings");
  expect(screen.getByRole("region", { name: "Setup step" }).textContent).toMatch(/step 7 of 7/);
  fireEvent.click(screen.getByRole("button", { name: "Book our suggested weekly meeting" }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Book meeting" })); });
  expect(mockMeetings[0]).toMatchObject({ title: "Weekly management scorecard", chair: "Lindiwe Ndlovu", isRecurring: true, recurrencePattern: "weekly" });
  await open("/mos/setup");
  expect(screen.getByRole("heading", { name: "You can run your first meeting" })).toBeTruthy();
  expect(titles()).toHaveLength(7);
});

test("pages in daily use show the setup strip only while their step is being worked on", async () => {
  await open("/mos/strategy");
  expect(screen.queryByRole("region", { name: "Setup step" })).toBeNull();
  await open("/mos/setup");
  fireEvent.click(screen.getByRole("button", { name: "See all seven steps" }));
  fireEvent.click(screen.getByRole("button", { name: "Start Your goals" }));
  await open("/mos/strategy");
  expect(screen.getByRole("region", { name: "Setup step" }).textContent).toMatch(/step 4 of 7: Your goals/);
});

test("Done carries the strip to a page outside Setup, and a booked meeting still counts as done", async () => {
  mockMeetings = [{ id: "g1", title: "Weekly", isRecurring: true, instances: [], actions: [] }];
  for (const p of ["/mos/setup/people", "/mos/kpis", "/mos/setup/assets", "/mos/setup/teams"]) { await open(p); fireEvent.click(screen.getByRole("button", { name: /^Done/ })); }
  expect(mockWent.pop()).toBe("/mos/strategy");
  await open("/mos/strategy");
  expect(screen.getByRole("region", { name: "Setup step" })).toBeTruthy();
  expect(stepsWithStatus({ "/mos/meetings": "progress" }, false, { "/mos/meetings": true }).pop().status).toBe("done");
});

test("a step is done only when all its pages are", () => {
  const steps = (marks) => Object.fromEntries(stepsWithStatus(marks, false).map((s) => [s.id, s.status]));
  expect(steps({ "/mos/setup/sector-pack": "done" }).org).toBe("progress");
  expect(new Set(Object.values(steps(allDone)))).toEqual(new Set(["done"]));
  expect(steps({ "/mos/setup/people": "done" }).people).toBe("done");
});
