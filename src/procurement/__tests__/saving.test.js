import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import fs from "fs";
import path from "path";
import { auth } from "../../firebaseConfig";
import { useAuth } from "../../context/useAuth";
import { NOTICE_EVENT, NOT_SAVED } from "../hooks/prismRecords";
import { useBuyerProfile } from "../hooks/useBuyerProfile";
import { useESDCohorts } from "../hooks/useESDCohorts";
import { useProcurementInteractions } from "../hooks/useProcurementInteractions";
import { useProcurementTenders } from "../hooks/useProcurementTenders";
import PrismAccess, { canOpenPrism } from "../Layout/PrismAccess";
import StageDecisionModal from "../StageGate/StageDecisionModal";
import ProcurementSupplierModal from "../SupplierDetail/ProcurementSupplierModal";
import ProcurementProfileSummary from "../UniversalProfile/ProcurementProfileSummary";

// A small stand-in for the database: path -> record
const mockStore = {};
const mockWatchers = [];
let mockRefuse = false;
const mockSnap = (p) => ({ docs: Object.keys(mockStore).filter((k) => k.startsWith(`${p}/`)).map((k) => ({ id: k.split("/").pop(), data: () => mockStore[k] })) });
const mockPing = () => mockWatchers.forEach((w) => w.cb(mockSnap(w.p)));

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "corpA" } }, db: {} }));
jest.mock("../../context/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("../../utils/siteMode", () => ({ samplesAllowed: () => false, devBypassOn: () => false }));
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("firebase/firestore", () => ({
  collection: (_, ...p) => p.join("/"),
  doc: (_, ...p) => p.join("/"),
  query: (p) => p,
  where: () => null,
  serverTimestamp: () => "now",
  onSnapshot: (p, cb) => {
    const w = { p, cb };
    mockWatchers.push(w);
    cb(mockSnap(p));
    return () => mockWatchers.splice(mockWatchers.indexOf(w), 1);
  },
  setDoc: async (p, data) => {
    if (mockRefuse) throw new Error("permission-denied");
    if (Object.values(data).some((v) => v === undefined)) throw new Error("undefined value");
    mockStore[p] = data;
    mockPing();
  },
  deleteDoc: async (p) => { delete mockStore[p]; mockPing(); },
  addDoc: jest.fn(async () => ({})),
  getDoc: async (p) => ({ exists: () => !!mockStore[p], data: () => mockStore[p] }),
  getDocs: async () => Object.assign([], { docs: [], empty: true }),
}));

let notices;
const listen = (e) => notices.push(e.detail);
beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  localStorage.clear();
  mockRefuse = false;
  notices = [];
  auth.currentUser = { uid: "corpA" };
  window.addEventListener(NOTICE_EVENT, listen);
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { window.removeEventListener(NOTICE_EVENT, listen); jest.restoreAllMocks(); });

const run = async (fn) => { let out; await act(async () => { out = await fn(); }); return out; };

test("a tender is saved to the account, and another account on the same computer never sees it", async () => {
  const a = renderHook(() => useProcurementTenders());
  expect(await run(() => a.result.current.addTender({ tenderName: "Pumps" }))).toBe(true);
  expect(a.result.current.tenders.map((t) => t.tenderName)).toEqual(["Pumps"]);
  const [where] = Object.keys(mockStore);
  expect(where).toMatch(/^bigPrism\/corpA\/tenders\//);
  expect(mockStore[where]).toMatchObject({ ownerId: "corpA", savedBy: "corpA", savedAt: "now" });
  a.unmount();
  auth.currentUser = { uid: "corpB" };
  expect(renderHook(() => useProcurementTenders()).result.current.tenders).toEqual([]);
});

test("a refused save says so and leaves nothing behind", async () => {
  mockRefuse = true;
  const { result } = renderHook(() => useProcurementTenders());
  expect(await run(() => result.current.addTender({ tenderName: "Pumps" }))).toBe(false);
  expect(result.current.tenders).toEqual([]);
  expect(notices).toEqual([NOT_SAVED]);
});

test("a programme keeps its suppliers, support and stage, also for changes made one after the other", async () => {
  const { result } = renderHook(() => useESDCohorts());
  await run(() => result.current.addCohort({ name: "2027 intake" }));
  const id = result.current.activeCohort.id;
  await run(() => Promise.all([
    result.current.addMemberToCohort(id, { id: "s1", name: "One" }, {}),
    result.current.addMemberToCohort(id, { id: "s2", name: "Two" }, {}),
  ]));
  await run(() => result.current.addInterventionToMember(id, "s1", { intervention: "ISO 9001" }));
  await run(() => result.current.updateMemberStage(id, "s1", "Shortlisted"));
  const members = mockStore[`bigPrism/corpA/programmes/${id}`].members;
  expect(members.map((m) => m.supplierId)).toEqual(["s1", "s2"]);
  expect(members[0]).toMatchObject({ commercialStage: "Shortlisted", activeIntervention: "ISO 9001" });
});

test("requests, decisions, portal references and the shortlist are saved; one portal reference per supplier", async () => {
  const { result } = renderHook(() => useProcurementInteractions());
  await run(() => result.current.createRFI({ supplierId: "s1", supplierName: "One", subject: "Tax", details: "Send it" }));
  await run(() => result.current.updateRFIStatus(result.current.interactions[0].id, "Resolved"));
  await run(() => result.current.recordStageDecision({ supplierId: "s1", outcome: "Approved", rejectionCode: undefined }));
  await run(() => result.current.recordPortalHandoff({ id: "h1", supplierId: "s1", status: "Invited" }));
  await run(() => result.current.recordPortalHandoff({ id: "h2", supplierId: "s1", status: "Approved" }));
  await run(() => result.current.addToShortlist({ id: "s1", name: "One" }));
  expect(result.current.interactions[0].status).toBe("Resolved");
  expect(result.current.stageDecisions).toHaveLength(1);
  expect(result.current.portalHandoffs.map((h) => [h.id, h.status])).toEqual([["h1", "Approved"]]);
  expect(result.current.isShortlisted("s1")).toBe(true);
  await run(() => result.current.removeFromShortlist("s1"));
  expect(result.current.isShortlisted("s1")).toBe(false);
});

test("a buyer profile draft stays with its own account", async () => {
  const a = renderHook(() => useBuyerProfile());
  await run(() => a.result.current.updateSection("organisation", { tradingName: "Corp A" }));
  a.unmount();
  auth.currentUser = { uid: "corpB" };
  const b = renderHook(() => useBuyerProfile());
  await waitFor(() => expect(b.result.current.loading).toBe(false));
  expect(b.result.current.profile.organisation).toEqual({});
});

test("a pop-up stays open when the save fails", async () => {
  const onClose = jest.fn();
  const { container } = render(<StageDecisionModal isOpen supplier={{ id: "s1", name: "One" }} onClose={onClose} onSaveDecision={async () => false} />);
  const box = container.querySelector("textarea");
  fireEvent.change(box, { target: { value: "Good" } });
  await act(async () => { fireEvent.submit(container.querySelector("form")); });
  expect(onClose).not.toHaveBeenCalled();
  expect(box.value).toBe("Good");
});

test("only corporate roles open BIG Prism; a role added a moment ago counts", async () => {
  expect(canOpenPrism({ role: "SMSEs, Corporate" })).toBe(true);
  expect(canOpenPrism({ roleArray: ["Procurement Manager"] })).toBe(true);
  expect(canOpenPrism({ role: "SMSEs", roleArray: ["Investor"] })).toBe(false);
  useAuth.mockReturnValue({ user: { uid: "u1" }, userData: { role: "SMSEs" }, userRoles: ["SMSEs"] });
  mockStore["users/u1"] = { role: "SMSEs" };
  const first = render(<PrismAccess>inside</PrismAccess>);
  expect(await screen.findByText("BIG Prism is for corporate accounts")).toBeTruthy();
  expect(screen.queryByText("inside")).toBeNull();
  first.unmount();
  mockStore["users/u1"] = { role: "SMSEs,Corporate" };
  render(<PrismAccess>inside</PrismAccess>);
  expect(await screen.findByText("inside")).toBeTruthy();
});

test("every pop-up is given the names it expects", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const esd = read("ESDCohorts/ESDCohortWorkspace.js");
  ["cohort={activeCohort}", "onEnrollSupplier=", "onSaveIntervention=", "matchedSuppliers="].forEach((p) => expect(esd).toContain(p));
  const matched = read("MatchedSuppliers/MatchedSuppliersPage.js");
  ["onSubmitRFI=", "onSaveDecision=", "onSaveHandoff=", "onOpenStageDecision=", "onOpenPortalHandoff=", "onToggleShortlist="].forEach((p) => expect(matched).toContain(p));
});

test("the supplier window opens each next step, and hides a button with nothing behind it", () => {
  const supplier = { id: "s1", name: "One" };
  const calls = { onOpenRFI: jest.fn(), onOpenStageDecision: jest.fn(), onOpenPortalHandoff: jest.fn(), onToggleShortlist: jest.fn() };
  const names = { onOpenRFI: "Ask for information", onOpenStageDecision: "Record a decision", onOpenPortalHandoff: "Register with us", onToggleShortlist: "Shortlist" };
  const full = render(<ProcurementSupplierModal isOpen supplier={supplier} onClose={jest.fn()} {...calls} />);
  Object.keys(calls).forEach((k) => {
    fireEvent.click(screen.getByRole("button", { name: names[k] }));
    expect(calls[k]).toHaveBeenCalledWith(supplier);
  });
  full.unmount();
  render(<ProcurementSupplierModal isOpen supplier={supplier} onClose={jest.fn()} initialTab="interactions" />);
  Object.values(names).forEach((n) => expect(screen.queryByRole("button", { name: n })).toBeNull());
  expect(screen.queryByRole("button", { name: "New RFI" })).toBeNull();
});

test("the example company asks first, and is not offered on the live site", async () => {
  const onSeed = jest.fn();
  const page = render(<ProcurementProfileSummary onSeed={onSeed} />);
  fireEvent.click(screen.getByText("Use example company"));
  expect(onSeed).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Replace"));
  expect(onSeed).toHaveBeenCalledTimes(1);
  page.unmount();
  const { result } = renderHook(() => useBuyerProfile());
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.seedCompleteProfile).toBeNull();
});
