import { programmesFromFormData, hasSavedProgrammeSetup, legacySectors, legacyArea } from "../legacyProgramme"

describe("starting programme for an unsaved Programme Setup (23 Dec)", () => {
  test("saved programmes are used as they are", () => {
    const saved = [{ id: "p1", programmeName: "Saved" }]
    expect(programmesFromFormData({ programmeSetup: { programmes: saved } })).toBe(saved)
    expect(hasSavedProgrammeSetup({ programmeSetup: { programmes: saved } })).toBe(true)
    expect(hasSavedProgrammeSetup({})).toBe(false)
  })
  test("carries over only the older brief, nothing invented", () => {
    const [p] = programmesFromFormData({ programBriefMatchingPreference: { programName: "Innovate SA Accelerator", aboutProgram: "About" } })
    expect(p.programmeName).toBe("Innovate SA Accelerator")
    expect(p.programmeBrief.aboutProgramme).toBe("About")
    expect(p.programmeBrief.programmeLead).toBe("")
    expect(p.matchingPreferences.sectorFocus).toEqual([])
    expect(p.matchingPreferences.acceptedLifecycleStages).toEqual([])
    expect(p.matchingPreferences.geographicScope).toBe("")
    expect(p.matchingPreferences.supportOfferings).toEqual([])
    expect(JSON.stringify(p)).not.toMatch(/Nomsa|Consortium|manufacturing/)
  })
  test("maps old sectors and area", () => {
    expect(legacySectors(["Manufacturing", "Generalist", "Nonsense"])).toEqual(["manufacturing"])
    expect(legacyArea(["province_specific"], ["gauteng"])).toEqual({ geographicScope: "provincial", targetProvince: "gauteng" })
    expect(legacyArea(["global"])).toEqual({ geographicScope: "pan_african" })
    expect(legacyArea([])).toEqual({ geographicScope: "" })
  })
})
