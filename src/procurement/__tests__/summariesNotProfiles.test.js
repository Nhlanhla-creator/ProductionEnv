import fs from "fs"
import path from "path"
import { companySummary } from "../../smses/UniversalProfile/companySummary"
import { calculateOwnershipPercentages } from "../../smses/MySupplierMatches/supplierMatching"
import { TENDER_DOCUMENTS } from "../../smses/UniversalProfile/documentFacts"
import { offeringsFor, tenderMatch } from "../../opportunities/tenderMatch"
import { isSupplier } from "../data/supplierFacts"
import { mapProcurementSupplier } from "../hooks/useProcurementMatches"

jest.mock("../../firebaseConfig", () => ({ db: {}, auth: { currentUser: null } }))

// The same numbers every run
let seed = 7
const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const pick = (a) => a[Math.floor(next() * a.length)]
const some = (a) => a.filter(() => next() < 0.35)
const FILE = "https://files.example/a.pdf"
const GOODS = ["Drill bits", "Safety boots and overalls", "Welding and fabrication", "Catering", "Mining equipment maintenance", "Irrigation kits"]
const PROVINCES = ["gauteng", "northern_cape", "Limpopo", "South Africa"]
const profile = () => ({
  entityOverview: { registeredName: "Test Co", tradingName: pick(["", "Trading"]), entityType: pick(["SMSE", "NGO"]), province: pick(["", ...PROVINCES]), location: pick(["", ...PROVINCES]), operatingProvinces: some(PROVINCES), yearsInOperation: pick(["", "3", 12]), registrationNumber: pick(["", "2017/1"]), registrationCertificate: pick(["", FILE]), economicSectors: some(["Mining", "Agriculture"]) },
  productsServices: {
    productCategories: pick([[], [{ products: some(GOODS).map((name) => ({ name, description: "Good quality" })) }], [{ name: pick(GOODS) }], [{ categories: [pick(GOODS)], products: [] }]]),
    serviceCategories: pick([[], [pick(GOODS)]]), deliveryModes: some(["On-site", "Remote"]), leadTime: pick(["", "2 weeks"]), capacity: pick(["", "20 a month"]), targetMarket: pick(["", "Mines"]), serviceAreas: some(PROVINCES),
  },
  legalCompliance: { bbbeeLevel: pick(["", "1", "Level 4", "exempt"]), taxClearancePin: pick(["", "PIN1"]), taxClearanceCert: pick(["", [], [FILE]]), coidaLetter: pick(["", FILE]), bbbeeCert: pick(["", FILE]) },
  financialOverview: { incomeTurnoverCurrent: pick(["", "R 700 000", "R 4 200 000", "R 60 000 000", "R 900 000 000"]), bankName: pick(["", "Some Bank"]) },
  ownershipManagement: { shareholders: pick([[], [{ name: "A", shareholding: "60", race: "Black", gender: "Female" }, { name: "B", shareholding: "40", race: "White", gender: "Male", isYouth: true }]]) },
  documents: { bankConfirmationLetter: pick(["", FILE]), taxClearanceCert: pick(["", FILE]), financialStatements: pick(["", FILE]), companyProfile: pick(["", FILE]) },
  verification: { taxClearanceCert: { status: pick(["verified", "pending", "rejected"]) } },
  earnsIncome: pick([true, false]), ...(next() < 0.1 ? { isAssociation: true } : {}), ...(next() < 0.1 ? { procurementProfile: { organisation: {} } } : {}),
})
/** The summary the way loadCompanySummaries gives it. */
const asOthersSee = (p, bigScore) => { const { ownership, ...s } = companySummary(p, { bigScore }); return { ...s, id: "s1", ownershipManagement: ownership ? { totals: ownership } : {} } }
const demand = () => { const c = [pick(["Mining Consumables & Drilling", "PPE & Safety Equipment", "Engineering & Fabrication"])]; return { provinces: some(["Gauteng", "Northern Cape"]), requestOverview: { categories: c, offerings: offeringsFor(c), keywords: c.join(" "), location: "", minBudget: "", maxBudget: "", deliveryModes: [], urgency: "Standard" }, matchingPreferences: { bbeeLevel: pick(["", "Level 4"]), ownershipPrefs: pick([[], ["Women-owned"]]) }, productsServices: { categories: c } } }

test("a supplier looks and scores the same from its summary as from its full profile", () => {
  for (let i = 0; i < 1500; i++) {
    const full = { ...profile(), id: "s1", bigScore: pick([undefined, 20, 55, 90]) }, seen = asOthersSee(full, full.bigScore), d = demand()
    expect(isSupplier(seen)).toBe(isSupplier(full))
    const { raw: a, turnover: t1, lastUpdated: u1, ...before } = mapProcurementSupplier(full, "s1", d)
    const { raw: b, turnover: t2, lastUpdated: u2, ...after } = mapProcurementSupplier(seen, "s1", d)
    expect({ i, ...after }).toEqual({ i, ...before })
  }
})

test("the supplier and the corporate see the same tender match", () => {
  for (let i = 0; i < 1500; i++) {
    const full = profile(), tender = { title: pick(["Supply of drill bits", "Safety boots", "Catering"]), category_name: pick(["PPE & Safety Equipment", "Mining Consumables & Drilling"]), province: pick([null, "Gauteng"]), estimated_value_max: pick([null, 100000, 5000000, 400000000]), returnables: some(TENDER_DOCUMENTS) }
    expect({ i, score: tenderMatch(tender, asOthersSee(full)).score }).toEqual({ i, score: tenderMatch(tender, full).score })
  }
})

test("turnover shows as a band, and BIG Prism no longer loads other companies' profiles", () => {
  const s = mapProcurementSupplier(asOthersSee({ ...profile(), financialOverview: { incomeTurnoverCurrent: "R 4 200 000" } }), "s1", demand())
  expect(s.turnover).toBe("R1m to R5m")
  expect(calculateOwnershipPercentages(s.raw.ownershipManagement)).toBeTruthy()
  for (const f of ["../hooks/useProcurementMatches.js", "../Messages/ProcurementMessages.js"]) expect(fs.readFileSync(path.join(__dirname, f), "utf8")).not.toMatch(/\(db, "universalProfiles"/)
})
