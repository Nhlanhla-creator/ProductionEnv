import { forRole, linkFor, linkLabel, safeLink } from "../links"

test("only paths inside BIG are kept; old paths go to the pages that replaced them", () => {
  expect(safeLink("/governance-calendar")).toBe("/governance-calendar")
  expect(safeLink("/sponsor/applications")).toBe("/requests/interns")
  expect(safeLink("https://www.bigmarketplace.africa/governance-calendar")).toBe("/governance-calendar")
  expect(safeLink("https://evil.example/login")).toBe("")
  expect(safeLink("//evil.example")).toBe("")
  expect(safeLink("javascript:alert(1)")).toBe("")
  expect(safeLink(undefined)).toBe("")
})

test("BIG's reminders link to the page they talk about", () => {
  expect(linkFor({ subject: "Document Compliance Reminder: 9 Items Require Attention" })).toBe("/my-documents")
  expect(linkFor({ subject: "📊 BIG Score Reminder: 17%" })).toBe("/dashboard")
  expect(linkFor({ subject: "Hello" })).toBe("")
  expect(linkLabel("/my-documents")).toBe("Open My Documents")
})

test("per-record quote and connection paths go to pages that exist", () => {
  expect(safeLink("/supplier/quotes/abc_def")).toBe("/opportunities/customers")
  expect(safeLink("/sme/quotes/abc_def")).toBe("/requests/products-services?tab=suppliers")
  expect(safeLink("/supplier/interactions")).toBe("/opportunities/customers")
})

test("interns' links go to the intern pages", () => {
  expect(forRole("/my-documents", true)).toBe("/intern-documents")
  expect(forRole("/calendar?meeting=1", true)).toBe("/intern-calendar?meeting=1")
  expect(forRole("/requests/interns", true)).toBe("/intern-matches")
  expect(forRole("/my-documents", false)).toBe("/my-documents")
  expect(forRole("/opportunities/funding", true)).toBe("/opportunities/funding")
  expect(linkLabel("/intern-calendar")).toBe("Open my calendar")
})
