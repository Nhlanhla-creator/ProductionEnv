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

describe("programme matching (23 Dec)", () => {
  const { stageFit, programmeDeadline, programmeLabel } = require("../supportVisibility")
  test("a programme's own stage beats the catalyst's", () => {
    expect(stageFit("Startup", { businessStage: "early_seed" }, "Mature").matched).toBe(true)
    expect(stageFit("Mature", { businessStage: "early_seed" }, "Mature").matched).toBe(false)
  })
  test("falls back to the catalyst's stage", () => {
    expect(stageFit("Growth", {}, "Growth").matched).toBe(true)
    expect(stageFit("", {}, "").matched).toBe(false)
  })
  test("two programmes of one catalyst can differ", () => {
    const seed = stageFit("Startup", { businessStage: "early_seed" }, "Growth").matched
    const pe = stageFit("Startup", { businessStage: "late_growth_pe" }, "Growth").matched
    expect(seed).not.toBe(pe)
  })
  test("deadline and label", () => {
    expect(programmeDeadline({ closingDate: "2027-02-01" }, { closingDate: "2026-01-01" })).toBe("2027-02-01")
    expect(programmeDeadline({}, { closingDate: "2026-01-01" })).toBe("2026-01-01")
    expect(programmeLabel("Youth Lab", "Innovate SA")).toBe("Youth Lab · run by Innovate SA")
    expect(programmeLabel(null, "Innovate SA")).toBe("Innovate SA")
  })
})

describe("programme focus (catalyst fields, 23 Dec)", () => {
  const { programmeFocus } = require("../supportVisibility")
  const cat = { sectorFocus: ["Mining"], geographicFocus: ["global"] }
  test("a programme's own sector and area win", () => {
    const f = programmeFocus({ sectorFocus: ["Education & Training"], geographicFocus: ["province_specific"], selectedProvinces: ["gauteng"] }, cat)
    expect(f.sectorFocus).toEqual(["Education & Training"])
    expect(f.geo).toEqual({ geographicFocus: ["province_specific"], selectedProvinces: ["gauteng"], selectedCountries: [] })
  })
  test("blank programme fields fall back to the catalyst", () => {
    const f = programmeFocus({ sectorFocus: [], geographicFocus: [] }, cat)
    expect(f.sectorFocus).toEqual(["Mining"])
    expect(f.geo.geographicFocus).toEqual(["global"])
  })
})
