import { linkFor, linkLabel, safeLink } from "../links"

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
