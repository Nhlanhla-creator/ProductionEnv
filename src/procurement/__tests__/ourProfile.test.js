import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { auth } from "../../firebaseConfig";
import { getEffectiveDemand } from "../hooks/useProcurementMatches";
import { NOTICE_EVENT } from "../hooks/prismRecords";
import { problems, profileProgress, profileSteps, toSave } from "../data/profileSteps";
import OurProfile from "../UniversalProfile/OurProfile";

const mockStore = {};
let mockRefuse = false;
const mockNavigate = jest.fn();
const mockMerge = (a, b) => { const o = { ...a }; Object.entries(b).forEach(([k, v]) => { o[k] = v && typeof v === "object" && !Array.isArray(v) ? mockMerge(o[k] || {}, v) : v; }); return o; };
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "corpA" } }, db: {} }));
jest.mock("../../context/useAuth", () => ({ useAuth: () => ({ userData: {} }) }));
jest.mock("../../utils/siteMode", () => ({ samplesAllowed: () => false, devBypassOn: () => false }));
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(), query: jest.fn(), where: jest.fn(), onSnapshot: () => () => {}, deleteDoc: jest.fn(), getDocs: jest.fn(),
  doc: (_, ...p) => p.join("/"),
  serverTimestamp: () => "now",
  getDoc: async (p) => ({ exists: () => !!mockStore[p], data: () => mockStore[p] }),
  setDoc: async (p, data) => {
    if (mockRefuse) throw new Error("permission-denied");
    mockStore[p] = mockMerge(mockStore[p] || {}, data);
  },
}));

const AT = "universalProfiles/corpA";
const COMPANY = { legalName: "Example Co", industry: "Mining & Metals", primaryContact: { name: "Thandi Nkosi", email: "t@example.com", siteAddress: "1 Example Street" } };
const start = async (procurementProfile) => {
  mockStore[AT] = { other: "kept", procurementProfile };
  await act(async () => { render(<OurProfile />); });
};
const click = (el) => act(async () => { fireEvent.click(el); });
const step = (name) => within(screen.getByRole("list")).getByRole("button", { name });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  localStorage.clear();
  sessionStorage.clear();
  mockRefuse = false;
  auth.currentUser = { uid: "corpA" };
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const ids = (goals) => profileSteps(goals, {}).map((s) => s.id);

test("only the modules chosen ask questions; one that isn't open yet is listed but counts for nothing", () => {
  expect(ids([])).toEqual(["organisation", "goals", "privacy"]);
  expect(ids(["find-suppliers", "run-esd", "fund-ngos", "monitor-portfolio"])).toEqual(["organisation", "goals", "procurement", "esd", "privacy", "csi"]);
  expect(profileProgress([], {})).toBe(0);
  const done = { organisation: COMPANY, dataConsent: { agreedToBenchmark: false, policySignedBy: "T" } };
  expect(profileProgress(["fund-ngos"], done)).toBe(100);
  expect(profileProgress(["find-suppliers"], done)).toBe(75);
});

test("provinces reach supplier matching, and an earlier answer isn't lost", () => {
  const [org] = profileSteps(["find-suppliers"], {});
  const saved = toSave(org, { organisation: { operatingGeographies: ["Limpopo"] } }, {});
  expect(saved.demandContext.selectedProvinces).toEqual(["Limpopo"]);
  localStorage.setItem("x", JSON.stringify({ ...toSave(org, {}, { "demandContext.selectedProvinces": ["Gauteng"] }), demandContext: { categories: ["Tyres"] } }));
  expect(getEffectiveDemand(null, "x").matchingPreferences.location).toBe("Gauteng");
});

test("a wrong email or web address is caught, a blank optional one isn't", () => {
  const [org, , buy] = profileSteps(["find-suppliers"], {});
  expect(problems(org, { organisation: COMPANY }, { "organisation.primaryContact.email": "thandi" })).toEqual({ "organisation.primaryContact.email": "Check this email address" });
  const p = { demandContext: { categories: ["Tyres"] } };
  expect(problems(buy, p, {})).toEqual({});
  expect(problems(buy, p, { "currentEnvironment.portalUrl": "suppliers" })).toEqual({ "currentEnvironment.portalUrl": "Start with https://" });
});

test("one step saves only its own answers, then opens the next one still to do", async () => {
  await start({ organisation: COMPANY, objectives: { goals: ["find-suppliers"], selectedObjectives: ["pre_vet"] } });
  await click(step(/Procurement/));
  await click(screen.getByRole("button", { name: "Save and continue" }));
  expect(screen.getByText("Choose at least one")).toBeTruthy();
  expect(mockStore[AT].procurementProfile.demandContext).toBeUndefined();

  await click(screen.getByRole("button", { name: "Logistics & Freight" }));
  await click(screen.getByLabelText("COIDA letter of good standing"));
  await click(screen.getByRole("button", { name: "Save and continue" }));
  const saved = mockStore[AT];
  expect(saved.other).toBe("kept");
  expect(saved.procurementProfile.demandContext.categories).toEqual(["Logistics & Freight"]);
  expect(saved.procurementProfile.requirements).toMatchObject({ mandatoryCIPC: true, mandatoryCOIDA: false });
  expect(saved.procurementProfile.organisation).toEqual(COMPANY);
  expect(saved.procurementProfile.objectives.selectedObjectives).toEqual(["pre_vet"]);
  expect(screen.getByRole("heading", { name: "Privacy" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("Procurement saved.");
});

test("permission to share is never assumed", async () => {
  await start({ organisation: COMPANY, objectives: { goals: ["fund-ngos"] } });
  await click(step(/Privacy/));
  ["Yes", "No"].forEach((name) => expect(screen.getByRole("button", { name }).getAttribute("aria-pressed")).toBe("false"));
  type(/Answered by/, "Thandi Nkosi");
  await click(screen.getByRole("button", { name: "Save and continue" }));
  expect(mockStore[AT].procurementProfile.dataConsent).toBeUndefined();
  await click(screen.getByRole("button", { name: "No" }));
  await click(screen.getByRole("button", { name: "Save and continue" }));
  expect(mockStore[AT].procurementProfile.dataConsent).toMatchObject({ agreedToBenchmark: false, policySignedBy: "Thandi Nkosi" });
  await click(screen.getByRole("button", { name: "Go to Home" }));
  expect(mockNavigate).toHaveBeenCalledWith("/procurement/home");
});

test("a refused save says so, keeps what was typed, and doesn't mark the step done", async () => {
  const notices = [];
  const listen = (e) => notices.push(e.detail);
  window.addEventListener(NOTICE_EVENT, listen);
  await start({ organisation: { ...COMPANY, industry: "" }, objectives: { goals: ["fund-ngos"] } });
  await click(step(/Our organisation/));
  type(/^Sector/, "Mining & Metals");
  type(/Registered name/, "New Name");
  mockRefuse = true;
  await click(screen.getByRole("button", { name: "Save and continue" }));
  window.removeEventListener(NOTICE_EVENT, listen);
  expect(notices).toHaveLength(1);
  expect(screen.getByLabelText(/Registered name/).value).toBe("New Name");
  expect(step(/Our organisation/).textContent).toContain("Not saved");
  expect(sessionStorage.getItem("prism_profile_draft:corpA")).toContain("New Name");
  expect(localStorage.getItem("procurement_buyer_universal_profile_v1:corpA")).not.toContain("New Name");
});
