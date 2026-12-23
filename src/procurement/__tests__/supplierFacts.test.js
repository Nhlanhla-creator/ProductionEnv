import fs from "fs";
import path from "path";
import { render, screen, waitFor } from "@testing-library/react";
import { getDoc } from "firebase/firestore";
import { mapProcurementSupplier } from "../hooks/useProcurementMatches";
import { DEFAULT_PROCUREMENT_DEMAND } from "../data/defaultDemandContext";
import { NOT_PROVIDED, bbbeeNumber, hasFile, isPreferred, isSupplier, programmeScores } from "../data/supplierFacts";
import ProcurementSupplierModal from "../SupplierDetail/ProcurementSupplierModal";
import PassportBreakdownModal from "../MatchedSuppliers/PassportBreakdownModal";
import BigScoreBreakdownModal from "../MatchedSuppliers/BigScoreBreakdownModal";
import MatchReasonDrawer from "../MatchedSuppliers/MatchReasonDrawer";
import StageDecisionModal from "../StageGate/StageDecisionModal";

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(), doc: jest.fn((_, ...p) => p.join("/")), query: jest.fn(), where: jest.fn(), onSnapshot: jest.fn(),
  setDoc: jest.fn(), serverTimestamp: jest.fn(), getDocs: jest.fn(), getDoc: jest.fn(),
}));

beforeEach(() => getDoc.mockResolvedValue({ exists: () => false }));

const map = (data, opts) => mapProcurementSupplier(data, "s1", DEFAULT_PROCUREMENT_DEMAND, {}, {}, opts);
const nameOnly = { entityOverview: { tradingName: "Nomsa Trading" } };
const files = Object.fromEntries(["registrationCertificate", "taxClearanceCert", "bbbeeCert", "coidaLetter", "bankConfirmationLetter"].map((k) => [k, ["https://files/x.pdf"]]));
const INVENTED = /verified|compliant|· good standing|solvency|incidents|audited|2019\/382910|9482716382|ISO 9001|SABS|4\.[58]|Level 1\b/i;

test("a supplier with only a name gets no invented facts", () => {
  const s = map(nameOnly);
  expect(s).toMatchObject({ bigScore: null, rating: null, ratingCount: 0, documentCount: 0, documentCoverage: 0, lastUpdated: null, passportStatus: "Gap Identified" });
  ["offeringCategory", "location", "serviceAreas", "bbbeeLevel", "ownershipProfile", "capacity", "leadTime", "deliveryCapability", "turnover"].forEach((k) => expect(s[k]).toBe(NOT_PROVIDED));
  expect(s.criticalGaps).toHaveLength(5);
});

test("no window says anything about that supplier that isn't on record", async () => {
  const s = map(nameOnly);
  const shown = async (ui) => {
    const { container, unmount } = render(ui);
    await waitFor(() => expect(container.textContent).not.toMatch(/Loading the scores/));
    const text = container.textContent;
    unmount();
    return text;
  };
  for (const tab of ["score", "overview", "capabilities"]) {
    expect(await shown(<ProcurementSupplierModal isOpen supplier={s} initialTab={tab} onClose={() => {}} />)).not.toMatch(INVENTED);
  }
  expect(await shown(<ProcurementSupplierModal isOpen supplier={s} initialTab="documents" onClose={() => {}} />)).toMatch(/BIG hasn't checked these documents/);
  expect(await shown(<PassportBreakdownModal isOpen supplier={s} onClose={() => {}} />)).not.toMatch(INVENTED);
  const score = await shown(<BigScoreBreakdownModal isOpen supplier={s} onClose={() => {}} />);
  expect(score).toMatch(/No score yet/);
  expect(score).not.toMatch(/\d+%/);
  expect(await shown(<StageDecisionModal isOpen supplier={s} onClose={() => {}} onSaveDecision={() => {}} />)).not.toMatch(/QSE|50\/100|60%/);
  expect(await shown(<MatchReasonDrawer isOpen supplier={s} demandContext={DEFAULT_PROCUREMENT_DEMAND} onClose={() => {}} />)).not.toMatch(/AI Semantic|Good standing|Verified/);
});

test("the saved pillar scores are shown as saved", async () => {
  getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ scores: { compliance: 31, legitimacy: 42, leadership: 53, operational: 64, fundability: 75 } }) });
  render(<BigScoreBreakdownModal isOpen supplier={{ id: "s1", name: "One", bigScore: 48 }} onClose={() => {}} />);
  expect(await screen.findByText("31")).toBeTruthy();
  ["42", "53", "64", "75", "48/100"].forEach((t) => expect(screen.getByText(t)).toBeTruthy());
});

test("a passport is active only with every core document and a score of 50 or more", () => {
  const full = { ...nameOnly, documents: files, bigScore: 60 };
  expect(map(full)).toMatchObject({ passportStatus: "Active", documentCount: 5, criticalGaps: [] });
  expect(map({ ...full, bigScore: 0 }).passportStatus).not.toBe("Active");
  expect(map({ ...full, bigScore: undefined }).passportStatus).toBe("In Review");
  // A member can't make itself verified, and numbers without documents don't count
  expect(map({ ...nameOnly, bigScore: 90, verified: true, passportStatus: "Active", legalCompliance: { verified: true, taxNumber: "1", bbbeeLevel: "2" } })).toMatchObject({ passportStatus: "Gap Identified", bbbeeLevel: "Level 2" });
  expect(hasFile([])).toBe(false);
});

test("turnover and tax number are never shown, only whether they are on record", () => {
  const s = map({ ...nameOnly, financialOverview: { incomeTurnoverCurrent: "R 4 200 000" }, legalCompliance: { taxNumber: "9990001112" } });
  expect(s.turnover).toBe("On record");
  const { container } = render(<ProcurementSupplierModal isOpen supplier={s} initialTab="overview" onClose={() => {}} />);
  expect(container.textContent).not.toMatch(/9990001112|4 200 000/);
});

test("who is a supplier: every SME, NGOs that earn income, nobody else", () => {
  const ngo = { entityOverview: { tradingName: "Thrive", entityType: "NGO" }, productsServices: { offerings: [{ name: "Training" }] } };
  expect(isSupplier({ id: "a", ...nameOnly })).toBe(true);
  expect(isSupplier({ id: "a" })).toBe(false);
  expect(isSupplier(ngo)).toBe(false);
  expect(isSupplier({ ...ngo, earnsIncome: true })).toBe(true);
  expect(isSupplier({ id: "inv", ...nameOnly }, new Set(["inv"]))).toBe(false);
  expect(isSupplier({ id: "inv", ...nameOnly, productsServices: { productCategories: ["Steel"] } }, new Set(["inv"]))).toBe(true);
  expect(isSupplier({ id: "corp", ...nameOnly, procurementProfile: {} })).toBe(false);
});

test("B-BBEE filter reads levels only; averages skip members without scores", () => {
  expect(["Level 2", "2", "Exempt", NOT_PROVIDED, "Level 1 (51% Black Women Owned)"].map(bbbeeNumber)).toEqual([2, 2, null, null, 1]);
  expect(programmeScores([{ baselineScore: 40, currentScore: 50 }, { baselineScore: null, currentScore: null }])).toEqual({ baseline: 40, current: 50, change: 10 });
  expect(programmeScores([])).toEqual({ baseline: null, current: null, change: null });
});

test("made-up applicants show on the test site only", () => {
  expect(fs.readFileSync(path.join(__dirname, "../ESDCohorts/ESDCohortWorkspace.js"), "utf8")).toContain("samplesAllowed() ? SAMPLE_APPLICATIONS : []");
});

test("preferred needs both an active passport and a match of 50% or more", () => {
  expect(isPreferred({ passportStatus: "Active", requirementFit: 50 })).toBe(true);
  expect(isPreferred({ passportStatus: "Active", requirementFit: 10 })).toBe(false);
  expect(isPreferred({ passportStatus: "In Review", requirementFit: 94 })).toBe(false);
  expect(isPreferred({ passportStatus: "Active", requirementFit: null })).toBe(false);
});

test("saved codes read as words", () => {
  const s = map({ entityOverview: { tradingName: "One", location: "south_africa" }, legalCompliance: { bbbeeLevel: "exempt" } });
  expect([s.location, s.bbbeeLevel]).toEqual(["South Africa", "Exempt"]);
});

test("an association isn't a supplier unless it lists products or services", () => {
  const entityOverview = { tradingName: "One" };
  expect(isSupplier({ id: "a", isAssociation: true, userType: "association", entityOverview })).toBe(false);
  expect(isSupplier({ id: "b", entityOverview })).toBe(true);
});
