import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { closeCompany } from "../session";
import { isNgoCompany } from "../../services/orgType";
import { sidebarItemMatches } from "../../../utils/sidebar-route";

let mockAt = { pathname: "/mos", search: "" };
let mockWent = [];
let mockDocs = {};
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => mockAt, useNavigate: () => (to) => mockWent.push(to), Link: ({ children }) => children }), { virtual: true });
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "owner" }, onAuthStateChanged: (f) => { f({ uid: "owner" }); return () => {}; } }, db: {}, functions: {}, storage: {} }));
jest.mock("firebase/firestore", () => ({ ...jest.requireActual("firebase/firestore"), doc: (db, name) => name, getDoc: async (name) => { if (mockDocs[name] === "fail") throw new Error("no access"); return { exists: () => !!mockDocs[name], data: () => mockDocs[name] }; } }));
jest.mock("../../services/mosStore", () => ({ getMosSwitch: async () => ({ enabled: true, pilot: "Test company" }), stateRef: () => "ref" }));
jest.mock("../../../calendar/SharedCalendar", () => ({ __esModule: true, default: () => null }));
jest.mock("../../services/companyMeetings", () => ({ watchMeetings: (id, onData) => { onData([]); return () => {}; }, changeMeetings: async () => {}, loadTeam: async () => [] }));
jest.mock("../../../services/cloudState", () => {
  const real = jest.requireActual("../../../services/cloudState");
  return { ...real, openCloudState: (o) => { o.onStatus({ state: "ready", at: new Date() }); return { ready: Promise.resolve(true), save: () => {}, flush: () => {}, busy: () => false, close: () => Promise.resolve() }; } };
});

beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(() => { mockWent = []; mockDocs = { users: { roleArray: ["SMEs"] } }; jest.spyOn(console, "error").mockImplementation(() => {}); jest.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { cleanup(); closeCompany(); jest.restoreAllMocks(); });
const open = async (path, search = "") => { mockAt = { pathname: path, search }; await act(async () => { render(<MosPreview />); }); };
const labels = (name) => within(screen.getByRole("navigation", { name })).getAllByRole("button").map((b) => b.textContent);

test("an SME runs its business in five stages", async () => {
  await open("/mos/forecast");
  expect(labels("Growth Suite sections")).toEqual(["Setup", "Overview", "Strategy", "Run my business", "Continuous improvement"]);
  expect(labels("Run my business pages")).toEqual(["Forecast", "Plan", "Execute", "Report", "Review"]);
});

test("an NGO runs its organisation", async () => {
  mockDocs = { users: { roleArray: ["NonProfit"] } };
  await open("/mos/forecast");
  expect(labels("Growth Suite sections")).toContain("Run my organisation");
  expect(screen.queryByText("Run my business")).toBeNull();
});

test("SME wording shows when the organisation type can't be read", async () => {
  mockDocs = { users: "fail", universalProfiles: "fail" };
  expect(await isNgoCompany("owner")).toBe(false);
});

test("KPIs and targets sits in Setup, and each function can still be opened there", async () => {
  await open("/mos/kpis");
  const setup = screen.getByRole("navigation", { name: "Setup" });
  expect(within(setup).getByRole("button", { name: /KPIs and targets/ }).getAttribute("aria-current")).toBe("page");
  const fn = screen.getByLabelText("Function");
  expect(fn.disabled).toBe(false);
  fireEvent.change(fn, { target: { value: "finance" } });
  expect(mockWent).toEqual(["/mos/kpis?module=finance"]);
});

test("the old KPI setup address still opens the page", async () => {
  await open("/mos/setup/kpis", "?module=engineering");
  expect(within(screen.getByRole("navigation", { name: "Setup" })).getByRole("button", { name: /KPIs and targets/ }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByLabelText("Use MTTR")).toBeTruthy();
});

test("the one menu entry is lit on every Growth Suite page except the Academy", () => {
  const item = { route: "/mos", isActive: (path) => /^\/mos(\/|$)/.test(path) && !/^\/mos\/academy/.test(path) };
  expect(["/mos", "/mos/plan", "/mos/academy", "/calendar"].map((pathname) => sidebarItemMatches(item, { pathname, search: "" }))).toEqual([true, true, false, false]);
});
