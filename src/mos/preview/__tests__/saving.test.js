import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import MosPreview from "../MosPreview";
import { PAGES } from "../pages";
import { SETUP_PATHS } from "../setup";
import { MODULES } from "../data";
import { allRecords, closeCompany } from "../session";
import { decode, encode } from "../../../services/cloudState";

let mockAt = { pathname: "/mos", search: "" };
const mockSaves = [];
let mockOpts;
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => mockAt, useNavigate: () => () => {}, Link: ({ children }) => children }), { virtual: true });
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "owner" }, onAuthStateChanged: (f) => { f({ uid: "owner" }); return () => {}; } }, db: {}, functions: {}, storage: {} }));
jest.mock("../../services/mosStore", () => ({ getMosSwitch: async () => ({ enabled: true, pilot: "Test company" }), stateRef: () => "ref" }));
jest.mock("../../../calendar/SharedCalendar", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../services/cloudState", () => ({
  ...jest.requireActual("../../../services/cloudState"),
  openCloudState: (o) => { mockOpts = o; o.onStatus({ state: "ready", at: new Date() }); return { ready: Promise.resolve(true), save: (k, v) => mockSaves.push([k, v]), flush: () => {}, busy: () => false, close: () => Promise.resolve() }; },
}));

beforeAll(() => { global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });
beforeEach(() => { mockSaves.length = 0; jest.spyOn(console, "error").mockImplementation(() => {}); jest.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { cleanup(); closeCompany(); jest.restoreAllMocks(); });

const open = async (path, module) => { mockAt = { pathname: path, search: module ? `?module=${module}` : "" }; let r; await act(async () => { r = render(<MosPreview />); }); return r; };

test("every screen opens, saves nothing by itself, and holds only values that can be saved", async () => {
  const bad = new Set(); const seen = new Set();
  for (const path of [...Object.keys(PAGES), ...SETUP_PATHS]) {
    for (const module of SETUP_PATHS.includes(path) ? [null] : [null, ...MODULES.map((m) => m.id)]) {
      await open(path, module);
      for (const [key, value] of Object.entries(allRecords())) {
        if (seen.has(key)) continue;
        seen.add(key);
        try { expect(decode(encode(value ?? null))).toEqual(value ?? null); } catch (e) { bad.add(`${key}: ${String(e.message).slice(0, 300)}`); }
      }
      cleanup();
    }
  }
  expect([...bad]).toEqual([]);
  expect(mockSaves.map(([k]) => k)).toEqual([]);
  expect(seen.size).toBeGreaterThan(60);
}, 240000);

test("an action raised on one page is saved and is still there after leaving and coming back", async () => {
  await open("/mos/execute", "production");
  fireEvent.click(screen.getAllByRole("button", { name: /Add action/ })[0]);
  fireEvent.change(screen.getByLabelText("Action"), { target: { value: "Replace the ramp signs" } });
  fireEvent.change(screen.getByLabelText("By whom"), { target: { value: screen.getByRole("option", { name: "Someone else" }).value } });
  fireEvent.change(screen.getByLabelText("By whom: name"), { target: { value: "T. Example" } });
  fireEvent.change(document.querySelector('[role="dialog"] input[type="date"]'), { target: { value: "2027-01-15" } });
  fireEvent.submit(document.querySelector('[role="dialog"] form'));
  expect(mockSaves).toHaveLength(1);
  expect(mockSaves[0][0]).toBe("actions:register");
  expect(mockSaves[0][1][0].text).toBe("Replace the ramp signs");
  cleanup();
  await open("/mos/review", null);
  expect(allRecords()["actions:register"][0].text).toBe("Replace the ramp signs");
});

test("a saved record shows on screen, and the next company never sees it", async () => {
  await open("/mos/strategy", null);
  await act(async () => { mockOpts.onRecord("strategy:vision", "To move every tonne safely."); });
  expect(document.body.textContent).toContain("To move every tonne safely.");
  expect(mockSaves).toEqual([]);
  cleanup(); closeCompany();
  expect(allRecords()).toEqual({});
});
