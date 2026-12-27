import { activeLeaves } from "../../smses/UniversalProfile/taxonomyData";
import { CATEGORIES } from "../../procurement/data/profileSteps";
import { calculateEnhancedMatchScore } from "../../smses/MySupplierMatches/supplierMatching";
import { getEffectiveDemand, lowestLevel, mapProcurementSupplier, smallestAmount } from "../../procurement/hooks/useProcurementMatches";
import { DEFAULT_PROCUREMENT_DEMAND } from "../../procurement/data/defaultDemandContext";
import { answer, profileSteps } from "../../procurement/data/profileSteps";
import { matchWord, offeringsIn, tenderMatch } from "../tenderMatch";
import { assess, isMatch } from "../bids/bidsLogic";
import { profileFacts, matchScore } from "../engine";
import { samplesAllowed } from "../../utils/siteMode";
import { docStatusFrom } from "../tenderMatch";

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "sme1" } }, db: {} }));
jest.mock("../../services/settingsSync", () => ({ PERSON: "p", linkSetting: () => () => {}, saveSetting: () => {} }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: () => () => {}, getAuth: () => ({}) }));
jest.mock("firebase/storage", () => ({ getStorage: () => ({}) }));
jest.mock("firebase/functions", () => ({ getFunctions: () => ({}), httpsCallable: () => () => {} }));

const leaf = (name) => activeLeaves.find((l) => l.category === name).id;
const offers = (...names) => ({ offerings: names.map((n) => ({ taxonomyLeafId: leaf(n), name: n })) });
const drills = { id: "c_1", corporate: true, type: "tender", status: "published", closing_datetime: "2099-01-15T10:00:00Z", title: "Drill rods and couplings, 3 months", category_name: "Mining Consumables & Drilling", industries: ["Mining Consumables & Drilling"], province: "Northern Cape", returnables: [], submission_method: "big" };
const supplier = (extra = {}) => ({ entityOverview: { registeredName: "Test Co", province: "northern_cape" }, productsServices: offers("Drill consumables"), financialOverview: { incomeTurnoverCurrent: "R 10 000 000" }, ...extra });
const haulier = supplier({ entityOverview: { province: "mpumalanga" }, productsServices: offers("Load and haul") });

test("every buying category is made up of offerings suppliers can really choose", () => {
  CATEGORIES.forEach((c) => expect([c, offeringsIn(c).length >= 3]).toEqual([c, true]));
});

test("a supplier that offers the work, there, at that size, is a full match", () => {
  const m = tenderMatch({ ...drills, estimated_value_max: 5e6 }, supplier());
  expect(m.score).toBeGreaterThanOrEqual(90);
  expect(m.reasons.map((r) => r.tone)).toEqual(["good", "good", "good", "good"]);
});

test("the wrong kind of work is low whatever the place, size and documents", () => {
  expect(tenderMatch({ ...drills, province: null }, haulier).score).toBeLessThan(50);
  expect(tenderMatch(drills, supplier({ productsServices: offers("Catering") })).score).toBeLessThan(30);
});

test("both sides get the same figure: the supplier's page and the corporate's bids use one sum", () => {
  [supplier(), haulier].forEach((p) => {
    const a = assess(drills, profileFacts(p), docStatusFrom(p), null, p);
    expect(a.match).toEqual(tenderMatch(drills, p));
    expect(a.relWord).toBe(matchWord(a.match.score));
    expect(isMatch(a)).toBe(a.match.score >= 50);
  });
});

test("one supplier can match several tenders at once, each with its own score", () => {
  const p = supplier({ productsServices: offers("Drill consumables", "PPE and safety supplies") });
  const tenders = [drills, { ...drills, id: "c_2", title: "Hard hats and gloves", category_name: "PPE & Safety Equipment" }, { ...drills, id: "c_3", title: "Office cleaning", category_name: "Cleaning & Waste Management" }];
  expect(tenders.map((t) => isMatch(assess(t, profileFacts(p), docStatusFrom(p), null, p)))).toEqual([true, true, false]);
});

test("who owns the supplier, and its B-BBEE level, never change a tender's match", () => {
  const owned = (race, gender, bbbeeLevel) => supplier({ ownershipManagement: { shareholders: [{ shareholding: "100", race, gender }] }, legalCompliance: { bbbeeLevel } });
  const base = tenderMatch(drills, supplier());
  [owned("Black", "Female", "1"), owned("White", "Male", "8"), owned("", "", "")].forEach((p) => expect(tenderMatch(drills, p)).toEqual(base));
});

test("a supplier that hasn't said what it offers has no score, and the corporate never sees the turnover", () => {
  expect(tenderMatch(drills, { entityOverview: {} }).score).toBeNull();
  const big = tenderMatch({ ...drills, estimated_value_max: 9e7 }, supplier());
  expect(big.reasons.map((r) => r.them).join(" ")).not.toMatch(/\d{2,}|turnover/i);
});

// ---------- A corporate's own match: only what it chose counts ----------
const demandOf = (saved) => { localStorage.setItem("k", JSON.stringify(saved)); return getEffectiveDemand(null, "k"); };
const buys = (requirements = {}, more = {}) => demandOf({ organisation: { legalName: "Example", operatingGeographies: ["Gauteng", "Northern Cape"], ...more }, demandContext: { categories: ["Engineering & Fabrication", "Mining Consumables & Drilling"] }, requirements });
const fit = (d, p) => mapProcurementSupplier(p, "s", d).requirementFit;
const holder = (race, gender) => supplier({ ownershipManagement: { shareholders: [{ shareholding: "100", race, gender }] } });

test("with nothing chosen, ownership and B-BBEE leave every supplier equal", () => {
  const d = buys();
  expect(d.matchingPreferences).toMatchObject({ ownershipPrefs: [], bbeeLevel: "" });
  expect(DEFAULT_PROCUREMENT_DEMAND.matchingPreferences).toMatchObject({ ownershipPrefs: [], bbeeLevel: "" });
  const level = (l) => ({ ...holder("White", "Male"), legalCompliance: { bbbeeLevel: l } });
  expect(fit(d, holder("Black", "Female"))).toBe(fit(d, holder("White", "Male")));
  expect(fit(d, level("1"))).toBe(fit(d, level("8")));
});

test("a preference counts once the corporate chooses it", () => {
  const d = buys({ ownershipPrefs: ["Women-owned"], minBBBEELevel: "Level 1 to 4 (Enterprise Baseline)" });
  expect(fit(d, holder("White", "Female"))).toBeGreaterThan(fit(d, holder("Black", "Male")));
  const bbbee = (l) => calculateEnhancedMatchScore(d, { ...supplier(), legalCompliance: { bbbeeLevel: l } }).breakdown.bbbeeMatch.score;
  expect([bbbee("4"), bbbee("5")]).toEqual([100, 0]); // "1 to 4" used to be read as 14, so level 5 passed
  expect(["Level 1 (Highest Recognition)", "Level 1 or 2 (Preferred)", "Any Compliant Level (1 to 8)", "No Minimum Restriction", ""].map(lowestLevel)).toEqual(["Level 1", "Level 2", "Level 8", "", ""]);
});

test("the profile asks about ownership, with nothing chosen to start with", () => {
  const q = profileSteps(["preferred_suppliers", "procurement"], {}).flatMap((s) => s.fields || []).find((f) => f.path === "requirements.ownershipPrefs");
  if (q) expect(answer(q, {}, {})).toBeUndefined();
  expect(q === undefined || !q.required).toBe(true);
});

test("everything a corporate buys counts, in every province it works in", () => {
  const d = buys();
  const welder = supplier({ productsServices: offers("Welding and fabrication") });
  expect(fit(d, welder)).toBeGreaterThanOrEqual(70);
  expect(fit(d, supplier())).toBeGreaterThanOrEqual(70);
  expect(fit(d, supplier())).toBe(fit(d, supplier({ entityOverview: { registeredName: "Test Co", province: "Gauteng" } })));
  expect(fit(d, supplier({ productsServices: offers("Catering") }))).toBeLessThan(50);
});

test("order sizes are read as people write them", () => {
  expect(["R100 000 to R5 million", "R 100,000 - R 5,000,000", "R2.5m", "250k", ""].map(smallestAmount)).toEqual([100000, 100000, 2500000, 250000, 0]);
});

test("samples show on the test site only", () => {
  expect(["www.bigmarketplace.biz", "localhost", "www.bigmarketplace.africa", "bigmarketplace.africa", "x.vercel.app"].map((h) => samplesAllowed(h))).toEqual([true, true, false, false, false]);
});
test("other tenders keep their own scoring", () => {
  const o = { ...drills, corporate: false, title: "Load and haul" };
  expect(assess(o, profileFacts(haulier), docStatusFrom(haulier), null, haulier).match).toBeUndefined();
  expect(matchScore(o, profileFacts(haulier), docStatusFrom(haulier)).score).toBeGreaterThan(0);
});
