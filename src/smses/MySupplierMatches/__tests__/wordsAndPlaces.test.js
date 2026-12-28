import { activeLeaves } from "../../UniversalProfile/taxonomyData"
import { calculateCategoryMatch, calculateLocationMatch, supplierPlaces } from "../supplierMatching"
import { offeringsFor, tenderMatch } from "../../../opportunities/tenderMatch"

jest.mock("../../../firebaseConfig", () => ({ db: {}, auth: {} }))

const leaf = (name) => activeLeaves.find((l) => l.category === name).id
const sells = (name, description) => ({ productsServices: { offerings: [{ taxonomyLeafId: leaf(name), name, description }] } })
const mine = { requestOverview: { offerings: offeringsFor(["Engineering & Fabrication", "Industrial Equipment & Spares", "Mining Consumables & Drilling", "PPE & Safety Equipment"]) } }
const at = (place) => ({ requestOverview: { location: place } })
const based = (entityOverview, productsServices = {}) => ({ entityOverview, productsServices })

test("a loose word in a description doesn't make a farm or solar supplier fit a mine (PRI-48)", () => {
  for (const [name, text] of [["Agricultural equipment", "Smart irrigation with sensors, pumps and filters"], ["Solar", "Electrical and mechanical engineering for solar: cables, motors, connectors"]]) {
    const m = calculateCategoryMatch(mine, sells(name, text))
    expect([name, m.matches]).toEqual([name, []]); expect(m.score).toBeLessThan(0.3)
  }
})
test("what the supplier chose, its name and a full phrase in its description still count", () => {
  expect(calculateCategoryMatch(mine, sells("Drill consumables", "")).score).toBeGreaterThan(0.7)
  expect(calculateCategoryMatch(mine, sells("Tyre fitment and management", "")).matches).toEqual(["Tyres"])
  expect(calculateCategoryMatch(mine, sells("Solar", "We also do conveyor maintenance")).matches).toContain("Conveyor services")
})
test("a supplier without choices from the list is still read by its own words", () => {
  expect(calculateCategoryMatch(mine, { productsServices: { productCategories: [{ products: [{ name: "Tyres", description: "" }] }] } }).matches).toContain("Tyres")
})
test("the provinces a supplier works in count, however they were saved (PRI-49)", () => {
  expect(calculateLocationMatch(at("Gauteng"), based({ operatingProvinces: ["Gauteng"] }))).toBe(1)
  expect(calculateLocationMatch(at("Northern Cape"), based({ operatingProvinces: ["gauteng", "northern_cape"] }))).toBe(1)
  expect(calculateLocationMatch(at("KwaZulu-Natal"), based({ province: "kwazulu_natal" }))).toBe(1)
  expect(calculateLocationMatch(at("Limpopo"), based({ operatingProvinces: ["Gauteng"] }))).toBe(0)
})
test("only 'South Africa' is unknown, not wrong; serving South Africa is everywhere (PRI-47)", () => {
  expect(calculateLocationMatch(at("Gauteng"), based({ location: "South Africa", country: "south_africa" }))).toBe(0.5)
  expect(calculateLocationMatch(at("Gauteng"), based({ location: "South Africa" }, { serviceAreas: ["South Africa"] }))).toBe(1)
  expect(calculateLocationMatch(at("South Africa"), based({ location: "South Africa" }))).toBe(1)
  expect(supplierPlaces(based({ location: "international" })).everywhere).toBe(false)
  const tender = { type: "tender", title: "Drill rods", category_name: "Mining Consumables & Drilling", province: "Gauteng", returnables: [] }
  const line = (e) => tenderMatch(tender, { ...based(e, sells("Drill consumables", "").productsServices) }).reasons.find((r) => r.key === "place").tone
  expect([line({ location: "South Africa" }), line({ operatingProvinces: ["gauteng"] }), line({ province: "Limpopo" })]).toEqual(["unknown", "good", "poor"])
})
