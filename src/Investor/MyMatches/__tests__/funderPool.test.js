import fs from "fs"
import path from "path"

const { funderFit, countFunderPool } = require("../../../../backend/matching/funderPool")

const funder = { generalInvestmentPreference: { sectorFocus: ["Mining"], investmentStage: ["Growth"], investmentFocusSubtype: ["Debt"] }, fundDetails: { funds: [{ minimumTicket: "R1 000 000", maximumTicket: "R5 000 000" }] } }
const fits = { entityOverview: { economicSectors: ["Mining & Metals"] }, applicationOverview: { fundingStage: "growth" }, useOfFunds: { amountRequested: "R2,000,000", fundingInstruments: ["debt"] } }

test("sector 30, stage 25, amount 25, funding type 20", () => {
  expect(funderFit(funder, fits)).toBe(100)
  expect(funderFit(funder, { ...fits, entityOverview: {} })).toBe(70)
  expect(funderFit(funder, { ...fits, applicationOverview: {} })).toBe(75)
  expect(funderFit(funder, { ...fits, useOfFunds: { ...fits.useOfFunds, amountRequested: "R20 000 000" } })).toBe(75)
  expect(funderFit(funder, { ...fits, useOfFunds: { amountRequested: 2000000, fundingInstruments: null } })).toBe(80) // a number saved as a number no longer stops the count
  expect(funderFit(funder, {})).toBeLessThan(50)
})

test("it returns only a number, over every page, asks only for the fields it needs, and leaves out members being deleted", async () => {
  const companies = Array.from({ length: 650 }, (_, i) => [`c${String(i).padStart(4, "0")}`, i % 2 ? fits : {}])
  companies.push(["x1", { ...fits, deletionPending: true }], ["x2", { ...fits, anonymised: true }])
  const asked = []
  const q = (after = "", max) => ({ orderBy: () => q(after, max), select: (...f) => { asked.push(f); return q(after, max) }, limit: (n) => q(after, n), startAfter: (d) => q(d.id, max), get: async () => ({ docs: companies.filter(([id]) => id > after).slice(0, max).map(([id, d]) => ({ id, data: () => d })) }) })
  const db = { collection: (name) => (name === "universalProfiles" ? q() : { doc: (id) => ({ get: async () => ({ exists: id === "funder", data: () => ({ formData: funder }) }) }) }) }
  expect(await countFunderPool(db, "funder")).toBe(325)
  expect(await countFunderPool(db, "nobody")).toBeNull()
  expect(asked[0].join()).not.toMatch(/contact|tax|ownership|financial/i)
})

test("the funder pipeline doesn't load company profiles", () => {
  expect(fs.readFileSync(path.join(__dirname, "../investor-deal-flow.js"), "utf8")).not.toMatch(/universalProfiles/i)
})
