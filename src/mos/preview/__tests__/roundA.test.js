import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { allRecords, closeCompany } from "../session";
import { REPORT_KPIS, PLAN_KPIS, withTargets } from "../report";
import { firstBelow } from "../finance";
import { actionState } from "../ui";
import { decode, encode } from "../../../services/cloudState";

let mockAt = { pathname: "/mos", search: "" };
let mockSaved = {};
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => mockAt, useNavigate: () => () => {}, Link: ({ children }) => children }), { virtual: true });
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "owner" }, onAuthStateChanged: (f) => { f({ uid: "owner" }); return () => {}; } }, db: {}, functions: {}, storage: {} }));
jest.mock("../../services/mosStore", () => ({ getMosSwitch: async () => ({ enabled: true, pilot: "Test company" }), stateRef: () => "ref" }));
jest.mock("../../../calendar/SharedCalendar", () => ({ __esModule: true, default: () => null }));
// A pretend cloud that keeps what was saved, so closing and opening the company is a real reload.
jest.mock("../../../services/cloudState", () => {
  const real = jest.requireActual("../../../services/cloudState");
  return { ...real, openCloudState: (o) => {
    Object.entries(mockSaved).forEach(([k, v]) => o.onRecord(k, real.decode(v)));
    o.onStatus({ state: "ready", at: new Date() });
    return { ready: Promise.resolve(true), save: (k, v) => { mockSaved[k] = real.encode(v); }, flush: () => {}, busy: () => false, close: () => Promise.resolve() };
  } };
});

beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(() => { mockSaved = {}; jest.spyOn(console, "error").mockImplementation(() => {}); jest.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { cleanup(); closeCompany(); jest.restoreAllMocks(); });

const open = async (path, module) => { cleanup(); mockAt = { pathname: path, search: module ? `?module=${module}` : "" }; await act(async () => { render(<MosPreview />); }); };
const reload = async (path, module) => { cleanup(); closeCompany(); expect(Object.keys(allRecords())).toEqual([]); await open(path, module); };
const pickMeeting = (name) => fireEvent.click(screen.getByRole("radio", { name }));

test("meeting decisions survive a reload, and closing files them under past meetings", async () => {
  await open("/mos/meeting-screens");
  pickMeeting(/Monthly executive RAP/);
  fireEvent.click(screen.getByRole("button", { name: /Start meeting/ }));
  fireEvent.change(screen.getByLabelText("Record a decision"), { target: { value: "Approve the recovery plan" } });
  fireEvent.click(screen.getByRole("button", { name: "Record" }));

  await reload("/mos/meeting-screens");
  pickMeeting(/Monthly executive RAP/);
  expect(screen.getByText("Approve the recovery plan")).toBeTruthy();
  expect(screen.getByText(/Figures frozen at/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: /Close meeting/ }));
  expect(screen.getByText("No decisions recorded in this meeting yet.")).toBeTruthy();
  await reload("/mos/meeting-screens");
  pickMeeting(/Monthly executive RAP/);
  expect(screen.getByText("Approve the recovery plan").closest("details")).toBeTruthy();
});

test("a changed target reaches Report and a live meeting, but not one that has started", async () => {
  await open("/mos/meeting-screens", "production");
  pickMeeting(/Weekly management scorecard/);
  fireEvent.click(screen.getByRole("button", { name: /Start meeting/ }));

  const name = Object.values(REPORT_KPIS.finance)[0][0][0];
  await open("/mos/report", "finance");
  await open("/mos/kpis", "finance");
  fireEvent.change(screen.getByLabelText(`Target for ${name}`), { target: { value: "77.7" } });

  await open("/mos/report", "finance");
  expect(screen.getAllByText(/77\.7/).length).toBeGreaterThan(0);
  await open("/mos/meeting-screens", "production");
  pickMeeting(/Weekly management scorecard/);
  expect(screen.queryAllByText(/77\.7/)).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: /Close meeting/ }));
  expect(screen.getAllByText(/77\.7/).length).toBeGreaterThan(0);

  await open("/mos/kpis", "finance");
  fireEvent.change(screen.getByLabelText(`Target for ${name}`), { target: { value: "" } });
  await open("/mos/report", "finance");
  expect(screen.queryAllByText(/77\.7/)).toHaveLength(0);
});

test("targets for KPIs that share a name stay apart", () => {
  const k = (t) => ["Cost", "R", 1, t, "down", []];
  const out = withTargets({ Mining: [k(5)], Drilling: [k(6)] }, { "Mining|Cost": "9" });
  expect([out.Mining[0][3], out.Drilling[0][3]]).toEqual([9, 6]);
});

test("no function lists a KPI twice, and every planned KPI is reported", () => {
  Object.entries(REPORT_KPIS).forEach(([id, cats]) => {
    const names = Object.values(cats).flat().map((k) => k[0]);
    expect([id, names.length]).toEqual([id, new Set(names).size]);
    PLAN_KPIS[id].forEach(([n]) => expect(names).toContain(n));
  });
});

test("setup progress moves when a step is marked done, and is saved", async () => {
  await open("/mos/setup");
  fireEvent.click(screen.getByRole("button", { name: "See all seven steps" }));
  expect(screen.getByText("1 of 7 setup steps done")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Status of Contracts and equipment"), { target: { value: "done" } });
  await reload("/mos/setup");
  fireEvent.click(screen.getByRole("button", { name: "See all seven steps" }));
  expect(screen.getByText("2 of 7 setup steps done")).toBeTruthy();
  ["Your people", "Your goals", "What to measure", "Budget and history", "One weekly meeting"].forEach((t) => fireEvent.change(screen.getByLabelText(`Status of ${t}`), { target: { value: "done" } }));
  expect(screen.getByRole("heading", { name: "Setup is done" })).toBeTruthy();
});

test("the cash alert names the first week below the buffer, not only the lowest", async () => {
  expect(firstBelow([{ w: "W3", balance: 34 }, { w: "W4", balance: 25 }, { w: "W9", balance: 16 }], 30).w).toBe("W4");
  await open("/mos/forecast", "finance");
  expect(screen.queryByText(/Cash drops below/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Inyanga pays 2 weeks late" }));
  const alert = screen.getByText(/Cash drops below/).closest("[role=alert]");
  expect(alert.textContent).toMatch(/W4 2027, to R25\.8m.*lowest in W9 2027, at R16\.8m/);
});

test("actions people add are judged against today's date", () => {
  const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  expect(actionState({ id: "A-130", status: "open", slips: 0, dueISO: iso(-1) })).toBe("overdue");
  expect(actionState({ id: "A-130", status: "open", slips: 0, dueISO: iso(0) })).toBe("open");
  expect(actionState({ id: "A-104", status: "open", slips: 0, due: "14 Dec", original: "14 Dec" })).toBe("open");
});

test("a decision in the daily RAP room reaches the action register", async () => {
  await open("/mos/review");
  fireEvent.click(screen.getByText("Daily RAP room"));
  fireEvent.click(screen.getAllByRole("button", { name: /Record decision/ })[0]);
  fireEvent.change(screen.getByLabelText("Decision"), { target: { value: "Hire a pump" } });
  fireEvent.change(screen.getByLabelText("Due"), { target: { value: "2027-01-15" } });
  fireEvent.click(screen.getByRole("button", { name: "Save as action" }));
  expect(decode(mockSaved["actions:register"])[0]).toMatchObject({ text: "Hire a pump", source: "Daily RAP room", dueISO: "2027-01-15" });
  expect(encode(decode(mockSaved["actions:register"]))).toBe(mockSaved["actions:register"]);
  expect(within(document.body).getByText(/Added to the action register/)).toBeTruthy();
});
