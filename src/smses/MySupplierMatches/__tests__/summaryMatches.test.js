import { calculateEnhancedMatchScore, calculatePreferenceScore, getSupplierAiEligibility } from "../supplierMatching"
import { companySummary } from "../../UniversalProfile/companySummary"
import { loadCompanySummaries } from "../../../services/companySummary"
import { getDocs } from "firebase/firestore"

jest.mock("../../../firebaseConfig", () => ({ db: {}, auth: {} }))
jest.mock("firebase/firestore", () => ({ ...jest.requireActual("firebase/firestore"), collection: (_db, name) => name, getDocs: jest.fn() }))

// The same made-up companies on every run.
let seed = 7
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const pick = (a) => a[Math.floor(rnd() * a.length)]
const maybe = (v) => (rnd() < 0.75 ? v : undefined)
const TURNOVER = [undefined, 400000, 1200000, 4800000, 7000000, 24000000, 90000000, 400000000]
const company = (i) => ({
  entityOverview: { registeredName: `Company ${i}`, location: maybe(pick(["Gauteng", "Limpopo", "Western Cape", "South Africa"])), province: maybe("gauteng"), serviceArea: maybe("National") },
  productsServices: {
    productCategories: maybe([{ name: "Safety equipment", products: [{ name: "Hard hats", description: "PPE for mines" }] }]), categories: maybe(["Cleaning Services"]),
    offerings: maybe([{ name: pick(["Drill hire", "Website design", "Catering"]), description: "We do it well", breadcrumb: "Services" }]),
    deliveryModes: maybe([pick(["Hybrid", "On-site", "Remote"])]), leadTime: maybe("2 weeks"), targetMarket: maybe("Mines"),
  },
  legalCompliance: { bbbeeLevel: maybe(pick(["1", "Level 2", "4", "8"])), verified: maybe(true) },
  ownershipManagement: { shareholders: maybe([{ name: "A", shareholding: pick(["51", "30", "100"]), race: pick(["Black", "White"]), gender: pick(["Female", "Male"]), isYouth: rnd() < 0.3 }, { name: "B", shareholding: "49", race: "Black", gender: "Female", isDisabled: rnd() < 0.2 }]) },
  financialOverview: { incomeTurnoverCurrent: pick(TURNOVER) },
  completedSections: { entityOverview: rnd() < 0.8, productsServices: true }, bigScore: maybe(Math.floor(rnd() * 100)),
})
const request = (budget) => ({
  requestOverview: { categories: [pick(["Cleaning Services", "Safety equipment", "Website design"])], purpose: pick(["hard hats for our mine", "a new website", "catering for staff"]), urgency: maybe("High") },
  matchingPreferences: { location: maybe("Gauteng"), deliveryModes: maybe(["On-site"]), bbeeLevel: maybe("Level 4"), ownershipPrefs: maybe([pick(["Black-owned", "Women-owned", "Youth-owned", "Disability-owned"])]), mustHave: maybe(["ownershipPrefs"]), ...(budget ? { minBudget: budget } : {}) },
})
const fromSummary = async (companies) => {
  getDocs.mockResolvedValue({ docs: companies.map((c, i) => ({ id: `c${i}`, data: () => companySummary(c, { bigScore: c.bigScore }) })) })
  return loadCompanySummaries()
}

test("matches are the same from the summary as from the full profile; only a budget inside a turnover band can differ", async () => {
  const companies = Array.from({ length: 300 }, (_, i) => company(i))
  const summaries = await fromSummary(companies)
  expect(getDocs).toHaveBeenCalledWith("companySummaries")
  let checked = 0; let moved = 0; let matched = 0
  for (const budget of [null, "R 100 000", "R 3 000 000", "R 60 000 000"]) {
    for (let r = 0; r < 12; r++) {
      const req = request(budget)
      companies.forEach((c, i) => {
        const before = calculateEnhancedMatchScore(req, { id: `c${i}`, ...c }, {})
        const after = calculateEnhancedMatchScore(req, summaries[i], {})
        const pref = [calculatePreferenceScore(req, { id: `c${i}`, ...c }, {}), calculatePreferenceScore(req, summaries[i], {})]
        checked += 1; if (before.totalScore) matched += 1
        const budgetMoved = before.breakdown.budgetMatch.score !== after.breakdown.budgetMatch.score
        if (budgetMoved) { moved += 1; delete before.breakdown.budgetMatch; delete after.breakdown.budgetMatch; delete before.breakdown.unmet; delete after.breakdown.unmet; before.totalScore = after.totalScore = 0 }
        else expect(pref[1].totalScore).toBe(pref[0].totalScore)
        expect(after).toEqual(before)
      })
    }
  }
  expect(matched).toBeGreaterThan(checked / 2) // the comparison is about real scores, not zeros
  expect(moved / checked).toBeLessThan(0.05)
  if (process.env.SHOW) console.log({ checked, matched, moved })
})

test("AI eligibility is unchanged, and no person reaches the matching screens", async () => {
  const companies = Array.from({ length: 50 }, (_, i) => company(i))
  const summaries = await fromSummary(companies)
  companies.forEach((c, i) => expect(getSupplierAiEligibility(summaries[i]).eligible).toBe(getSupplierAiEligibility(c).eligible))
  expect(JSON.stringify(summaries)).not.toMatch(/shareholders|"race"|"gender"|contactDetails|incomeTurnover/)
})
