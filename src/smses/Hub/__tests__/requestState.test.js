import { requestState } from "../requestState"

test("a submitted request is matching, not 'Not started'", () => {
  expect(requestState([{ status: "submitted" }]).word).toBe("1 matching")
  expect(requestState([{ status: "Submitted" }, { status: "draft" }, {}]).word).toBe("1 matching, 2 drafts")
  expect(requestState([{ submittedAt: "2026-12-01" }]).kind).toBe("matching")
})
test("drafts, closed and none", () => {
  expect(requestState([{ status: "draft" }])).toEqual({ word: "1 draft", kind: "draft" })
  expect(requestState([{ status: "closed", submittedAt: "x" }])).toEqual({ word: "1 closed", kind: "closed" })
  expect(requestState([]).word).toBe("Not started")
})
