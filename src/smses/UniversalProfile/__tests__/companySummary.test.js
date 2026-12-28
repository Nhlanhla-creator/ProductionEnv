/** @jest-environment node */
import fs from "fs"
import path from "path"
import { annualRevenueRand } from "../../../utils/revenueFigures"
import { calculateOwnership } from "../ownershipTotals"
import { companySummary, offeringsCarried, turnoverBand } from "../companySummary"
const packed = require("../../../../backend/generated/companySummary")
const { saveSummary, saveAllSummaries } = require("../../../../backend/summary/saveSummary")
const { sourceHash } = require("../../../../scripts/build-company-summary.cjs")

const S = (x) => `PRIVATE-${x}`
const profile = () => ({
  entityOverview: {
    registeredName: "Test Mine", economicSectors: ["Mining"], province: "gauteng", yearsInOperation: 9, businessDescription: "We mine.",
    companyLogo: "https://files.example/logo.png", registrationNumber: S("reg"), taxNumber: S("tax"), contactDetails: { email: S("nested") }, brandNew: S("new field"), location: { street: S("street") },
  },
  contactDetails: { email: S("email"), businessPhone: S("phone"), contactName: S("contact"), physicalAddress: S("address") },
  legalCompliance: { bbbeeLevel: "2", taxNumber: S("tax2"), verified: true, taxClearancePin: S("pin"), taxClearanceCert: ["https://files.example/PRIVATE-cert.pdf"] },
  ownershipManagement: {
    shareholders: [{ name: S("holder"), shareholding: "60", race: "Black", gender: "Female", idNumber: S("id") }, { name: S("holder2"), shareholding: "40", race: "White", gender: "Male", isDisabled: true }],
    directors: [{ name: S("director"), race: "Black" }],
  },
  financialOverview: { incomeTurnoverCurrent: "R 7 654 321", incomeNetProfitCurrent: "R 1 234 567", bankName: S("bank"), seekingFunding: "yes" },
  productsServices: {
    offerings: [{ name: "Drill hire", taxonomyLeafId: "x__a__b", geographicCoverage: ["Limpopo"], unitPrice: S("price"), file: { url: S("file") } }],
    productCategories: ["Tools", { name: "Rigs", products: [{ name: "Rig", cost: S("cost") }], owner: S("owner") }],
    keyClients: [{ name: "Open Client", referencePermission: "May contact", contact: S("ref") }, { name: S("client"), referencePermission: "Do not contact" }],
  },
  documents: { bankLetter: S("doc") }, bigScore: 99, companyId: "c1", completedSections: { entityOverview: true, x: S("section") },
})

test("nothing private gets out, including fields nobody has thought of yet", () => {
  const s = companySummary(profile(), { bigScore: 41 })
  const text = JSON.stringify(s)
  expect(text).not.toContain("PRIVATE")
  expect(text).not.toMatch(/7 ?654 ?321|1 ?234 ?567|"race"|"gender"|shareholders|directors/)
  expect(s.bigScore).toBe(41)
})

test("it keeps what matching needs, under the profile's own names", () => {
  const s = companySummary(profile())
  expect(s).toMatchObject({
    isNGO: false, entityOverview: { registeredName: "Test Mine", economicSectors: ["Mining"], province: "gauteng", yearsInOperation: 9 },
    legalCompliance: { bbbeeLevel: "2", verified: true }, ownership: { blackOwnership: 60, womenOwnership: 60, youthOwnership: 0, disabilityOwnership: 40 },
    onRecord: { tax: true, registration: true }, documentCount: 1, companyId: "c1", completedSections: { entityOverview: true },
    financialOverview: { seekingFunding: "yes", turnoverBand: { label: "R5m to R10m" } }, logo: "https://files.example/logo.png",
  })
  expect(s.productsServices.offerings).toEqual([{ name: "Drill hire", taxonomyLeafId: "x__a__b", geographicCoverage: ["Limpopo"] }])
  expect(s.productsServices.productCategories).toEqual(["Tools", { name: "Rigs", products: [{ name: "Rig" }] }])
  expect(s.productsServices.keyClients).toEqual([{ name: "Open Client" }])
  expect(s.bigScore).toBeUndefined() // the number in the profile isn't trusted
})

test("offerings reach the summary in every shape they were saved in, and a loss is noticed", () => {
  const carried = (ps) => { const p = { entityOverview: { registeredName: "X" }, productsServices: ps }; return offeringsCarried(p, companySummary(p)) }
  for (const list of [["Cleaning"], [{ name: "Cleaning" }], [{ category: "Cleaning" }], [{ title: "Cleaning" }], [{ label: "Cleaning", value: "c" }]]) {
    expect(carried({ categories: list })).toBe("kept"); expect(carried({ productCategories: list })).toBe("kept"); expect(carried({ serviceCategories: list })).toBe("kept")
  }
  expect(carried({ productCategories: [{ name: "", products: [{ name: " " }], id: "7" }], categories: [""] })).toBe("blank")
  const inside = [{ categories: ["Cleaning"], products: [], services: [] }] // four real test profiles are saved this way
  expect(carried({ productCategories: inside })).toBe("kept"); expect(carried({ serviceCategories: inside })).toBe("kept")
  expect(carried({})).toBe("none")
  expect(offeringsCarried({ productsServices: { categories: ["Cleaning"] } }, { productsServices: {} })).toBe("lost")
  // One missing name among many counts too.
  expect(offeringsCarried({ productsServices: { serviceCategories: [{ categories: ["Construction"], services: [{ name: "Paving" }] }] } }, { productsServices: { serviceCategories: [{ services: [{ name: "Paving" }] }] } })).toBe("lost")
})

test("documents: only whether each is on file, never the file, the number or that BIG found a problem", () => {
  const file = "https://files.example/PRIVATE-x.pdf"
  const s = companySummary({
    entityOverview: { registeredName: "X", registrationNumber: S("reg") }, financialOverview: { bankName: S("bank") }, isAssociation: true, procurementProfile: { secret: S("p") },
    documents: { taxClearanceCert: file, financialStatements: file }, verification: { financialStatements: { status: "rejected", message: S("why") } }, updatedAt: { toDate: () => new Date("2026-12-01T10:00:00Z") },
  })
  expect(s.coreDocuments).toEqual({ cipc: "stated", tax: "uploaded", bank: "stated" })
  expect(s.documentsReady).toEqual(["Tax Clearance Certificate"])
  expect(s).toMatchObject({ isAssociation: true, isCorporate: true, profileUpdatedOn: "2026-12-01" })
  expect(JSON.stringify(s)).not.toMatch(/PRIVATE|rejected/)
})

test("every turnover lands in exactly one band, and an unknown one in none", () => {
  expect([1, 999999, 1e6, 5e6, 10e6, 50e6, 250e6].map((n) => turnoverBand(n).label)).toEqual(["Under R1m", "Under R1m", "R1m to R5m", "R5m to R10m", "R10m to R50m", "R50m to R250m", "Over R250m"])
  expect(turnoverBand(0)).toBeNull()
  expect(turnoverBand(annualRevenueRand({ financialOverview: { incomeCurrency: "USD", incomeTurnoverCurrent: "500" } }))).toBeNull()
})

test("no shareholders is 'not given', not 0%", () => {
  expect(calculateOwnership({ shareholders: [] })).toBeNull()
  expect(calculateOwnership(undefined)).toBeNull()
})

test("no summary without a name, or once the member is being deleted", () => {
  expect(companySummary({ entityOverview: { registeredName: " " } })).toBeNull()
  expect(companySummary(null)).toBeNull()
  expect(companySummary({ ...profile(), deletionPending: true })).toBeNull()
  expect(companySummary({ ...profile(), anonymised: true })).toBeNull()
})

test("the packed copy is up to date", () => {
  const file = fs.readFileSync(path.join(__dirname, "../../../../backend/generated/companySummary.js"), "utf8")
  expect(file.slice(0, 300)).toContain(`source ${sourceHash()}`) // if not: node scripts/build-company-summary.cjs
  expect(packed.companySummary(profile())).toEqual(companySummary(profile()))
})

/** Just enough of Firestore for the save and the daily run. */
const fakeDb = (docs) => {
  const snap = (p) => ({ id: p.split("/").pop(), exists: p in docs, data: () => docs[p], get: (k) => docs[p]?.[k] })
  const query = (name, after = "", max = Infinity) => ({
    select: () => query(name, after, max), limit: (n) => query(name, after, n), startAfter: (d) => query(name, d.id, max),
    get: async () => ({ docs: Object.keys(docs).filter((k) => k.startsWith(`${name}/`)).map((k) => k.slice(name.length + 1)).sort().filter((id) => id > after).slice(0, max).map((id) => snap(`${name}/${id}`)) }),
  })
  return {
    docs, collection: (name) => ({ doc: (id) => ({ path: `${name}/${id}` }), orderBy: () => query(name) }),
    runTransaction: (fn) => fn({ get: async (r) => snap(r.path), set: (r, v) => { if (JSON.stringify(v).includes("BREAK")) throw new Error("refused"); docs[r.path] = v }, delete: (r) => { delete docs[r.path] } }),
  }
}

test("saves only when something changed, replaces the whole record, and takes the score from the score record, never the profile", async () => {
  const db = fakeDb({ "universalProfiles/u": profile(), "companySummaries/u": { phone: S("old") }, "bigEvaluations/u": { savedBy: "server", scores: { bigScore: 55 } } })
  expect(await saveSummary(db, "u")).toEqual({ result: "saved", offerings: "kept" })
  expect(db.docs["companySummaries/u"].bigScore).toBe(55)
  expect(JSON.stringify(db.docs["companySummaries/u"])).not.toContain("PRIVATE")
  expect((await saveSummary(db, "u")).result).toBe("same")
  delete db.docs["bigEvaluations/u"]
  await saveSummary(db, "u")
  expect(db.docs["companySummaries/u"].bigScore).toBeUndefined()
})

test("the daily run covers every page, removes what has gone, and one failure doesn't stop it", async () => {
  const docs = { "companySummaries/gone": { hash: "x" }, "universalProfiles/bad": { entityOverview: { registeredName: "BREAK" } } }
  for (let i = 0; i < 450; i++) docs[`universalProfiles/p${String(i).padStart(4, "0")}`] = { entityOverview: { registeredName: `Co ${i}` } }
  const log = jest.spyOn(console, "error").mockImplementation(() => {})
  const db = fakeDb(docs)
  expect(await saveAllSummaries(db)).toEqual({ saved: 450, same: 0, removed: 1, failed: 1, offeringsBlank: 0, offeringsLost: 0 })
  expect(db.docs["companySummaries/gone"]).toBeUndefined()
  expect(await saveAllSummaries(db)).toMatchObject({ saved: 0, same: 450, failed: 1 })
  log.mockRestore()
})
