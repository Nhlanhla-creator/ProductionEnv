import { isClosed, listSupportRows, MIN_SUPPORT_MATCH } from "../supportVisibility"

const today = new Date(2026, 11, 23)

describe("support programmes listed (QA SME-07, NGO-05)", () => {
  test("a programme that closed is closed; rolling or unreadable dates are not", () => {
    expect(isClosed("2025-10-28", today)).toBe(true)
    expect(isClosed("2027-01-31", today)).toBe(false)
    expect(isClosed("2026-12-23", today)).toBe(false)
    expect(isClosed("unspecified", today)).toBe(false)
    expect(isClosed("Rolling", today)).toBe(false)
    expect(isClosed(null, today)).toBe(false)
  })

  test("weak and closed programmes are hidden; applied ones always stay", () => {
    const rows = [
      { id: "a", matchPercentage: 0, deadline: "unspecified" },
      { id: "b", matchPercentage: 72, deadline: "2025-10-28" },
      { id: "c", matchPercentage: 65, deadline: "unspecified" },
      { id: "d", matchPercentage: 5, deadline: "2025-10-28", applied: true, status: "Applied" },
      { id: "e", matchPercentage: MIN_SUPPORT_MATCH, deadline: "2027-03-01" },
    ]
    const out = listSupportRows(rows, { today })
    expect(out.listed.map((r) => r.id)).toEqual(["c", "d", "e"])
    expect([out.hiddenWeak, out.hiddenClosed]).toEqual([1, 1])
    expect(listSupportRows(rows, { showAll: true, today }).listed).toHaveLength(5)
  })
})
