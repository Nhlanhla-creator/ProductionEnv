import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { closeCompany } from "../session";
import { REPORT_KPIS, functionKpis } from "../report";
import { isForecastKpi, isUsed, keyOf, planKpis, startingRegister, waitingKpis, withRegister } from "../kpiRegister";
import { changeInMeetings, changeOwn, meetingActions, nextId } from "../actionModel";
import { MEETINGS_DEFAULT, fromCompanyMeeting, mergeMeetings, newCompanyMeeting, onCalendar } from "../meetingList";
import { figuresKept } from "../meetings";
import { decode, encode } from "../../../services/cloudState";

let mockAt = { pathname: "/mos", search: "" };
let mockSaved = {};
let mockMeetings = [];
let mockTell = () => {};
let mockFail = false;
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => mockAt, useNavigate: () => () => {}, Link: ({ children }) => children }), { virtual: true });
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "owner" }, onAuthStateChanged: (f) => { f({ uid: "owner" }); return () => {}; } }, db: {}, functions: {}, storage: {} }));
jest.mock("../../services/mosStore", () => ({ getMosSwitch: async () => ({ enabled: true, pilot: "Test company" }), stateRef: () => "ref" }));
jest.mock("../../../calendar/SharedCalendar", () => ({ __esModule: true, default: () => null }));
jest.mock("../../services/companyMeetings", () => ({
  watchMeetings: (id, onData) => { mockTell = onData; onData(mockMeetings); return () => {}; },
  changeMeetings: async (id, change) => { if (mockFail) { const e = new Error("x"); e.code = "permission-denied"; throw e; } mockMeetings = change(mockMeetings); mockTell(mockMeetings); },
  loadTeam: async () => [{ uid: "owner", name: "Lindiwe Ndlovu", email: "l@x.co" }, { uid: "u2", name: "Busi Mthembu", email: "b.mthembu@oceanblue.example" }],
}));
jest.mock("../../../services/cloudState", () => {
  const real = jest.requireActual("../../../services/cloudState");
  return { ...real, openCloudState: (o) => {
    Object.entries(mockSaved).forEach(([k, v]) => o.onRecord(k, real.decode(v)));
    o.onStatus({ state: "ready", at: new Date() });
    return { ready: Promise.resolve(true), save: (k, v) => { mockSaved[k] = real.encode(v); }, flush: () => {}, busy: () => false, close: () => Promise.resolve() };
  } };
});

const iso = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const weekly = () => ({ id: "gm1", title: "Weekly Production RAP", isRecurring: true, recurrencePattern: "weekly", category: "Operational Performance", departments: ["Operations"], purpose: "Review", participants: [{ name: "A" }], instances: [{ date: `${iso(7)}T00:00:00.000Z`, time: "10:00", status: "scheduled" }],
  actions: [{ id: "act-77777", title: "Grade the ramp", assignedTo: "Busi Mthembu", dueDate: iso(3), originalDueDate: iso(3), dueDateChanges: [], status: "In Progress", description: "keep me" }, { id: "old", title: "Archived one", archived: true, status: "Done" }] });

beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(() => { mockSaved = {}; mockMeetings = [weekly()]; mockFail = false; jest.spyOn(console, "error").mockImplementation(() => {}); jest.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { cleanup(); closeCompany(); jest.restoreAllMocks(); });
const open = async (path, module) => { cleanup(); mockAt = { pathname: path, search: module ? `?module=${module}` : "" }; await act(async () => { render(<MosPreview />); }); };
const reload = async (path, module) => { cleanup(); closeCompany(); await open(path, module); };
const names = (id) => Object.values(functionKpis(id)).flat().map((k) => k[0]);

// ─── KPIs ─────────────────────────────────────────────────────────────────────
test("nothing changes for a company that has changed nothing", () => {
  const r = startingRegister(() => undefined);
  Object.keys(REPORT_KPIS).forEach((id) => {
    expect(withRegister(REPORT_KPIS[id], id, r)).toEqual(REPORT_KPIS[id]);
    expect(planKpis(id, "forecast", r).length).toBeGreaterThan(1);
  });
  expect(Object.keys(REPORT_KPIS).reduce((n, id) => n + planKpis(id, "forecast", r).length, 0)).toBe(21);
});

test("choices saved in the older lists carry over", () => {
  const { "Pipeline": gone, ...rest } = REPORT_KPIS.commercial;
  const old = {
    "kpis:suggested": [{ kpi: "PM adherence", module: "engineering", on: false }, { kpi: "Fuel litres per tonne", module: "supply", on: true }],
    "report:kpis:commercial:all": { ...rest, "Our own": [["Quotes sent", "", 5, 8, "up", [8, 8, 8, 8, 8, 8]]] },
  };
  const r = startingRegister((k) => old[k]);
  expect(isUsed(r, keyOf("engineering", "PM adherence"))).toBe(false);
  expect(isUsed(r, keyOf("supply", "Fuel litres per tonne"))).toBe(true);
  expect(isUsed(r, keyOf("commercial", "Bid win rate"))).toBe(false);
  expect(waitingKpis(r, "commercial").map((k) => k.name)).toContain("Quotes sent");
  expect(gone.length).toBe(4);
});

test("a KPI switched off in setup leaves Report, and comes back after a reload only when switched on", async () => {
  await open("/mos/kpis", "engineering");
  expect(names("engineering")).toContain("MTTR");
  fireEvent.click(screen.getByLabelText("Use MTTR"));
  expect(names("engineering")).not.toContain("MTTR");
  await reload("/mos/report", "engineering");
  expect(names("engineering")).not.toContain("MTTR");
  expect(screen.queryAllByText("MTTR").length).toBe(0);
  await reload("/mos/kpis", "engineering");
  fireEvent.click(screen.getByLabelText("Use MTTR"));
  expect(names("engineering")).toContain("MTTR");
});

test("Forecast and Plan are separate choices", async () => {
  await open("/mos/kpis", "finance");
  fireEvent.click(screen.getByLabelText("Forecast Net profit margin"));
  expect(isForecastKpi("finance", "Net profit margin")).toBe(true);
  expect(planKpis("finance", "plan").map((p) => p[0])).not.toContain("Net profit margin");
  await reload("/mos/forecast", "finance");
  expect(screen.getByText("Finance forecast KPIs").closest("section").textContent).toMatch(/Net profit margin/);
});

test("an added KPI waits for figures, then joins the charts after six months", () => {
  const r = { ...startingRegister(() => undefined), own: [{ id: "m1700000000000", kpi: "Quotes sent", module: "commercial", target: "8", better: "higher" }] };
  expect(waitingKpis(r, "commercial").map((k) => k.name)).toContain("Quotes sent");
  const flat = (x) => Object.values(withRegister(REPORT_KPIS.commercial, "commercial", x)).flat();
  expect(flat(r).some((k) => k[0] === "Quotes sent")).toBe(false);
  const figs = [3, 4, 5, 6, 7, 9].map((value, i) => ({ period: `2026-${String(7 + i).padStart(2, "0")}`, value }));
  const r2 = { ...r, figures: { "commercial|Quotes sent": figs } };
  expect(flat(r2).find((k) => k[0] === "Quotes sent")).toEqual(["Quotes sent", "", 9, 8, "up", [3, 4, 5, 6, 7, 9], 0]);
  expect(waitingKpis(r2, "commercial").map((k) => k.name)).not.toContain("Quotes sent");
});

test("a function always keeps one KPI", () => {
  const r = startingRegister(() => undefined);
  Object.values(REPORT_KPIS.it).flat().forEach((k) => { r.use[keyOf("it", k[0])] = false; });
  expect(Object.values(withRegister(REPORT_KPIS.it, "it", r)).flat()).toHaveLength(1);
});

// ─── Meetings ─────────────────────────────────────────────────────────────────
test("every starting meeting except shift start is on the calendar", () => {
  expect(MEETINGS_DEFAULT.length - onCalendar(MEETINGS_DEFAULT).length).toBe(1);
  expect(new Set(MEETINGS_DEFAULT.map((m) => m.id)).size).toBe(MEETINGS_DEFAULT.length);
});

test("a company meeting shows in Meeting screens", async () => {
  await open("/mos/meeting-screens", "production");
  expect(screen.getByRole("radio", { name: /Weekly Production RAP/ })).toBeTruthy();
});

test("a meeting added in Meeting setup is booked as a company meeting", async () => {
  await open("/mos/meetings");
  fireEvent.click(screen.getByRole("button", { name: /Add meeting/ }));
  fireEvent.change(screen.getByLabelText("Meeting"), { target: { value: "Fuel review" } });
  fireEvent.change(screen.getByLabelText("Chair"), { target: { value: "Stores officer" } });
  fireEvent.change(screen.getByLabelText("First date"), { target: { value: iso(1) } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Book meeting" })); });
  expect(mockMeetings).toHaveLength(2);
  expect(mockMeetings[1]).toMatchObject({ title: "Fuel review", isRecurring: true, recurrencePattern: "weekly", actions: [] });
  expect(mockMeetings[1].instances.length).toBeGreaterThan(50);
  expect(mockSaved["setup:meetings"]).toBeUndefined();
  expect(screen.getByText("Fuel review")).toBeTruthy();
});

test("a failed booking says so and keeps what was typed", async () => {
  await open("/mos/meetings");
  mockFail = true;
  fireEvent.click(screen.getByRole("button", { name: /Add meeting/ }));
  fireEvent.change(screen.getByLabelText("Meeting"), { target: { value: "Fuel review" } });
  fireEvent.change(screen.getByLabelText("Chair"), { target: { value: "Stores officer" } });
  fireEvent.change(screen.getByLabelText("First date"), { target: { value: iso(1) } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Book meeting" })); });
  expect(screen.getByRole("alert").textContent).toMatch(/couldn't save this meeting/);
  expect(screen.getByLabelText("Meeting").value).toBe("Fuel review");
});

test("giving an older meeting a date replaces it and keeps its screen", () => {
  const old = { id: "new1", name: "Fuel review", tier: 2, cadence: "Friday", chair: "Stores", module: "supply", ps: [] };
  const booked = newCompanyMeeting({ name: "Fuel review", tier: "2", chair: "Stores", module: "supply", repeat: "weekly", startDate: iso(1), time: "09:00", screenId: "new1" });
  const list = mergeMeetings([old], [booked]);
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ id: "new1", companyMeetingId: booked.id, module: "supply" });
  expect(fromCompanyMeeting(weekly())).toMatchObject({ tier: 2, module: "production", cadence: "Weekly, 10:00" });
});

test("a closed meeting keeps its figures, small enough for a year of meetings", async () => {
  await open("/mos/meeting-screens");
  fireEvent.click(screen.getByRole("radio", { name: /Monthly executive RAP/ }));
  fireEvent.click(screen.getByRole("button", { name: /Start meeting/ }));
  fireEvent.click(screen.getByRole("button", { name: /Close meeting/ }));
  await reload("/mos/meeting-screens");
  fireEvent.click(screen.getByRole("radio", { name: /Monthly executive RAP/ }));
  expect(screen.getByText("Figures at the meeting")).toBeTruthy();
  const all = Object.fromEntries(Object.keys(REPORT_KPIS).map((id) => [id, REPORT_KPIS[id]]));
  expect(encode(figuresKept(all, null)).length * 26).toBeLessThan(300000);
});

// ─── Actions ──────────────────────────────────────────────────────────────────
test("a company meeting's action is in the register, and closing it changes the meeting's own record", async () => {
  await open("/mos/actions");
  const row = screen.getByText("Grade the ramp").closest("tr");
  expect(screen.queryByText("Archived one")).toBeNull();
  fireEvent.click(within(row).getByRole("button", { name: /Update/ }));
  const box = screen.getByRole("dialog");
  expect(within(box).getByRole("button", { name: "Close with evidence" }).disabled).toBe(true);
  fireEvent.change(within(box).getByLabelText("What shows it is done?"), { target: { value: "Photo of the ramp" } });
  await act(async () => { fireEvent.click(within(box).getByRole("button", { name: "Close with evidence" })); });
  expect(mockMeetings[0].actions[0]).toMatchObject({ status: "Done", evidenceNote: "Photo of the ramp", description: "keep me" });
  expect(mockSaved["actions:register"]).toBeUndefined();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("moving a date needs a reason and counts as a slip", async () => {
  await open("/mos/actions");
  fireEvent.click(within(screen.getByText("Grade the ramp").closest("tr")).getByRole("button", { name: /Update/ }));
  const box = screen.getByRole("dialog");
  fireEvent.change(within(box).getByLabelText("By when"), { target: { value: iso(20) } });
  expect(within(box).getByRole("button", { name: "Save changes" }).disabled).toBe(true);
  fireEvent.change(within(box).getByLabelText("Why is the date moving?"), { target: { value: "Grader is down" } });
  await act(async () => { fireEvent.click(within(box).getByRole("button", { name: "Save changes" })); });
  expect(mockMeetings[0].actions[0]).toMatchObject({ dueDate: iso(20), originalDueDate: iso(3) });
  expect(meetingActions(mockMeetings)[0].slips).toBe(1);
});

test("an owner picked from People is saved with their account, and shows under My actions", async () => {
  await open("/mos/actions");
  fireEvent.click(screen.getAllByRole("button", { name: /Add action/ })[0]);
  const box = screen.getByRole("dialog");
  fireEvent.change(within(box).getByLabelText("Action"), { target: { value: "Check the tyres" } });
  fireEvent.change(within(box).getByLabelText("By whom"), { target: { value: "Lindiwe Ndlovu" } });
  fireEvent.change(within(box).getByLabelText("By when"), { target: { value: iso(5) } });
  fireEvent.click(within(box).getByRole("button", { name: "Add action" }));
  expect(decode(mockSaved["actions:register"])[0]).toMatchObject({ owner: "Lindiwe Ndlovu", ownerUid: "owner" });
  fireEvent.change(screen.getByLabelText("Whose actions"), { target: { value: "mine" } });
  expect(screen.getByText("Check the tyres")).toBeTruthy();
  expect(screen.queryByText("Grade the ramp")).toBeNull();
});

test("action changes keep their history, and numbers never repeat", () => {
  const a = changeOwn({ id: "A-1", owner: "X", due: "11 Dec", slips: 0, status: "open" }, { dueISO: "2027-01-10", reason: "Late part" });
  expect(a).toMatchObject({ due: "10 Jan", slips: 1 });
  expect(a.history[0]).toMatchObject({ event: "date", reason: "Late part" });
  expect(nextId([{ id: "A-130" }, { id: "A-112" }])).toBe("A-131");
  expect(() => changeInMeetings([], { meetingId: "a", actionId: "b" }, { close: "x" })).toThrow();
});

test("the function's work list shows its open actions", async () => {
  await open("/mos/execute", "production");
  expect(screen.getAllByText("Grade the ramp").length).toBeGreaterThan(0);
});
