import { calculateCategoryMatch, countCategories, getFirstCategory, groupTitle } from "../supplierMatching"

jest.mock("../../../firebaseConfig", () => ({ db: {}, auth: {} }))

// The shape of a real test profile: groups with no name, products and services inside (SME-34).
const miner = { productsServices: {
  productCategories: [{ products: [{ name: "Mining Drilling Equipment", description: "Drilling machines" }, { name: "Mining Safety Gear", description: "Helmets, safety boots and gloves" }] }],
  serviceCategories: [{ name: "", services: [{ name: "Mining Equipment Maintenance", description: "Maintenance and repair services for mining machinery" }] }],
} }
const fit = (purpose, supplier = miner) => calculateCategoryMatch({ requestOverview: { purpose } }, supplier)

test("an unnamed group shows and counts what is in it", () => {
  expect(getFirstCategory(miner.productsServices)).toBe("Mining Drilling Equipment")
  expect(countCategories(miner.productsServices)).toBe(3)
})
test("named groups, plain lists and blanks read as before", () => {
  expect(getFirstCategory({ productCategories: [{ name: "Tools", products: [{ name: "Saw" }] }] })).toBe("Tools")
  expect(getFirstCategory({ categories: ["Cleaning", "Catering"] })).toBe("Cleaning")
  expect(countCategories({ categories: ["Cleaning", "Catering"], productCategories: [{ name: "Tools", products: [{ name: "Saw" }, { name: "Drill" }] }] })).toBe(3)
  for (const ps of [undefined, null, {}, { categories: [""], productCategories: [{ products: [{ name: " " }] }] }]) { expect(getFirstCategory(ps)).toBe("Not specified"); expect(countCategories(ps)).toBe(0) }
})
test("mining equipment maintenance fits an excavator servicing contract", () => {
  const m = fit("12-month servicing and breakdown repair contract for 3 excavators at our Mpumalanga site")
  expect(m.matches).toEqual(["Mobile plant maintenance"]); expect(m.score).toBeGreaterThanOrEqual(0.7)
})
test("it still doesn't fit tyres or a website, and office equipment maintenance isn't plant maintenance", () => {
  expect(fit("replacement tyres for our haul truck fleet (27.00R49)").matches).toEqual([])
  expect(fit("redesign our company website").matches).toEqual([])
  expect(fit("servicing for 3 excavators", { productsServices: { serviceCategories: [{ services: [{ name: "Office equipment maintenance" }] }] } }).matches).toEqual([])
})
test("a group that only holds a list of categories shows and matches on them", () => {
  const ps = { serviceCategories: [{ categories: ["Marketing / Advertising / PR"], services: [] }] }
  expect(getFirstCategory(ps)).toBe("Marketing / Advertising / PR"); expect(groupTitle(ps.serviceCategories[0])).toBe("Marketing / Advertising / PR")
  expect(fit("A marketing campaign for our new product", { productsServices: ps }).score).toBeGreaterThan(0)
  expect(fit("servicing for 3 excavators", { productsServices: ps }).score).toBe(0)
})
