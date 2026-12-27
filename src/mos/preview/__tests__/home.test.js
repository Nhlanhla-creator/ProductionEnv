import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { closeCompany } from "../session";
import { needsYou } from "../home";
import { cashRows, cashWarning } from "../finance";
import { MEETINGS_DEFAULT, meetingsOn, newCompanyMeeting } from "../meetingList";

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

const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const booked = (over = {}) => ({ ...newCompanyMeeting({ name: "Fuel check", chair: "Busi", module: "", repeat: "weekly", startDate: day(), time: "11:15", tier: "2" }), ...over });
beforeEach(() => { mockAt = { pathname: "/mos", search: "" }; });

test("the cash warning names the first week below the buffer, not only the lowest", () => {
  const w = cashWarning([]);
  expect([w.scenario, w.breach.w, w.breach.balance, w.lowest.w, w.lowest.balance]).toEqual(["late", "W4", 25.8, "W9", 16.8]);
  expect(cashWarning([{ week: "W51", kind: "Receipt", amount: 100 }])).toBeNull();
  expect(cashWarning([{ week: "W51", kind: "Payment", amount: 30 }]).scenario).toBe("base");
  expect(Math.min(...cashRows("base").map((r) => r.balance))).toBe(31.8);
});

test("cash comes before off-target KPIs, then overdue actions, my own and setup", () => {
  const all = needsYou({ cash: {}, offTarget: [{ key: "a" }], overdue: [{}], mineSoon: [{}], setup: {} });
  expect(all.map((x) => x.id)).toEqual(["cash", "kpi:a", "overdue", "mine", "setup"]);
  expect(needsYou({ cash: null, offTarget: [], overdue: [], mineSoon: [], setup: null })).toEqual([]);
});

test("the landing page leads with the most urgent item and makes a plan for it", async () => {
  mockMeetings = [booked()];
  await open("/mos");
  const top = screen.getByRole("region", { name: "Most urgent" });
  expect(within(top).getByRole("heading").textContent).toBe("Cash could run short in week 4 of 2027");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^Good (morning|afternoon|evening), Lindiwe$/);
  fireEvent.click(within(top).getByRole("button", { name: "Make a plan" }));
  expect(within(screen.getByRole("dialog")).getByLabelText("Action").value).toMatch(/keep cash above the R30m buffer/);
});

test("my day lists today's meetings and opens the one chosen", async () => {
  mockMeetings = [booked()];
  await open("/mos");
  fireEvent.click(screen.getByRole("button", { name: "Open Fuel check" }));
  const to = mockWent.pop();
  expect(to).toBe(`/mos/meeting-screens?meeting=gc-${mockMeetings[0].id}`);
  await open("/mos/meeting-screens", to.slice(to.indexOf("?")));
  expect(screen.getByRole("radio", { name: /Fuel check/ }).getAttribute("aria-checked")).toBe("true");
});

test("a cancelled meeting is not on the day, and Mondays have the starting ones", () => {
  const c = booked(); c.instances[0].status = "cancelled";
  expect(meetingsOn([], [c])).toEqual([]);
  const monday = new Date(2027, 0, 11);
  expect(meetingsOn(MEETINGS_DEFAULT, [], monday).map((m) => m.time)).toEqual([...meetingsOn(MEETINGS_DEFAULT, [], monday).map((m) => m.time)].sort());
  expect(meetingsOn(MEETINGS_DEFAULT, [], monday).map((m) => m.name)).toContain("Weekly management scorecard");
});

test("a new member sees the first four steps on the landing page", async () => {
  await open("/mos");
  expect(screen.getByRole("heading", { name: "Welcome, Lindiwe" })).toBeTruthy();
  expect(within(screen.getByRole("list", { name: "Setup steps" })).getAllByRole("listitem")).toHaveLength(4);
  expect(screen.queryByRole("region", { name: "Most urgent" })).toBeNull();
});

test("the full overview is one click away, and its old address opens it", async () => {
  mockMeetings = [booked()];
  await open("/mos");
  expect(screen.queryByText("Health against the baseline")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /The full overview/ }));
  expect(screen.getByText("Health against the baseline")).toBeTruthy();
  await open("/mos/health");
  expect(screen.getByText("Health against the baseline")).toBeTruthy();
});
