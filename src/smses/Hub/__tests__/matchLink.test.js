import { matchQuery, linkRequests, rowsForRequest } from "../matchLink"

const rec = (personId, app, stamp, title) => ({ personId, stamp, applicationFullId: app, title })

test("a request with no saved records opens every match, not an empty table", () => {
  expect(matchQuery("r1", undefined)).toBe("")
  expect(matchQuery("r1", [])).toBe("")
})

test("a request with saved records opens its own matches in the chosen band", () => {
  expect(matchQuery("r1", [72], [60, 79])).toBe("applicationId=r1&matchMin=60&matchMax=79")
})

test("someone matched to two requests shows under both, with the right title", () => {
  const links = linkRequests([rec("a", "new", 20, "Marketing"), rec("a", "old", 10, "Finance"), rec("", "old", 1), rec("b", "", 1)])
  expect(Object.keys(links)).toEqual(["a"])
  expect(links.a.latest.title).toBe("Marketing")
  const rows = [{ id: "a", ...links.a.latest, requests: links.a.all }, { id: "b" }]
  expect(rowsForRequest(rows, "old").map((r) => [r.id, r.title])).toEqual([["a", "Finance"]])
  expect(rowsForRequest(rows, "new").map((r) => r.title)).toEqual(["Marketing"])
  expect(rowsForRequest(rows, null)).toBe(rows)
})
