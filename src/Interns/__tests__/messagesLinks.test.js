import { internPath } from "../messages/internLinks"

test("message links to SME pages go to the intern pages", () => {
  expect(internPath("/my-documents")).toBe("/intern-documents")
  expect(internPath("/calendar?meeting=1")).toBe("/intern-calendar")
  expect(internPath("/requests/interns")).toBe("/intern-matches")
  expect(internPath("/opportunities/funding")).toBe(null)
})
