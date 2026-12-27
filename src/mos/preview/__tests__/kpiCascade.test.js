import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { closeCompany } from "../session";
import { REPORT_KPIS } from "../report";
import { companyKeys, driversOf, keyOf, readRegister, splitKey, startingRegister, supportOf } from "../kpiRegister";
import { MODULES } from "../data";
import { metaFor } from "../kpiMeta";
import { reached } from "../kpiCascade";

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


beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(() => { mockSaved = {}; mockMeetings = []; mockFail = false; jest.spyOn(console, "error").mockImplementation(() => {}); jest.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { cleanup(); closeCompany(); jest.restoreAllMocks(); });
const open = async (path, module) => { cleanup(); mockAt = { pathname: path, search: module ? `?module=${module}` : "" }; await act(async () => { render(<MosPreview />); }); };
const reload = async (path, module) => { cleanup(); closeCompany(); await open(path, module); };


const VOLUME = "production|Production volume, month";
const finance = MODULES.find((m) => m.id === "finance");

test("every starting link joins two KPIs that exist", () => {
  const r = startingRegister(() => undefined);
  const exists = (key) => { const { module, name } = splitKey(key); return Object.values(REPORT_KPIS[module]).flat().some((k) => k[0] === name); };
  companyKeys(r).forEach((key) => { expect([key, exists(key)]).toEqual([key, true]); const d = driversOf(r, key); expect(d.length).toBeGreaterThan(1); d.forEach((x) => expect([x, exists(x)]).toEqual([x, true])); });
});

test("the whole organisation shows each company KPI with the function KPIs that drive it", async () => {
  await open("/mos/kpis");
  const row = screen.getByRole("group", { name: "Production volume, month" });
  expect(within(row).getByRole("button", { name: /Physical availability/ }).textContent).toMatch(/Engineering/);
});

test("a function KPI linked to a company KPI is kept, and can go back to being the function's own", async () => {
  await open("/mos/kpis");
  fireEvent.change(screen.getByLabelText("Add a function KPI that helps deliver Production volume, month"), { target: { value: "engineering|MTTR" } });
  await reload("/mos/kpis");
  expect(within(screen.getByRole("group", { name: "Production volume, month" })).getByRole("button", { name: /MTTR/ })).toBeTruthy();
  await open("/mos/kpis", "engineering");
  fireEvent.click(screen.getByRole("button", { name: /^MTTR/ }));
  fireEvent.change(screen.getByLabelText("Helps deliver"), { target: { value: "" } });
  expect(supportOf(readRegister(), "engineering|MTTR")).toBe("");
  expect(screen.getByRole("button", { name: /^MTTR/ }).textContent).toMatch(/Engineering's own KPI/);
});

test("taking a KPI off the company list keeps it in its function, and its links come back with it", async () => {
  await open("/mos/kpis");
  fireEvent.click(screen.getByRole("button", { name: "Take Production volume, month off the company KPIs" }));
  expect(screen.queryByRole("group", { name: "Production volume, month" })).toBeNull();
  expect(supportOf(readRegister(), "engineering|Physical availability")).toBe("");
  fireEvent.change(screen.getByLabelText("Add a company KPI"), { target: { value: VOLUME } });
  expect(supportOf(readRegister(), "engineering|Physical availability")).toBe(VOLUME);
});

test("a KPI switched off in its function leaves the cascade", async () => {
  await open("/mos/kpis", "engineering");
  fireEvent.click(screen.getByLabelText("Use Physical availability"));
  expect(driversOf(readRegister(), VOLUME)).not.toContain("engineering|Physical availability");
});

test("the owner and source chosen in setup are used wherever the KPI is explained", async () => {
  await open("/mos/kpis", "finance");
  fireEvent.change(screen.getByLabelText("Who owns it"), { target: { value: "B. Mthembu" } });
  fireEvent.change(screen.getByLabelText("Where the figure comes from"), { target: { value: "Entered by hand" } });
  await reload("/mos/report", "finance");
  const m = metaFor(finance, REPORT_KPIS.finance["Profitability and margins"][0]);
  expect([m.owner, m.source]).toEqual(["B. Mthembu", "Entered by hand"]);
  expect(readRegister().owner).toEqual({ [keyOf("finance", "Revenue")]: "B. Mthembu" });
});

test("bars show how close a KPI is, for higher-is-better and lower-is-better", () => {
  expect([reached(["a", "", 90, 100, "up"]), reached(["a", "", 50, 40, "down"]), reached(["a", "", 0, 0, "down"]), reached(["a", "", 3, 0, "down"])]).toEqual([90, 80, 100, 0]);
});

test("the setup step can be finished from the page", async () => {
  await open("/mos/kpis");
  fireEvent.click(screen.getByRole("button", { name: /Done, next:/ }));
  await open("/mos/setup");
  fireEvent.click(screen.getByRole("button", { name: "See all seven steps" }));
  expect(screen.getByLabelText("Status of What to measure").value).toBe("done");
});
