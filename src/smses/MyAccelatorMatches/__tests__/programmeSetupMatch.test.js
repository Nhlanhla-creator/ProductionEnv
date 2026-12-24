import { scoreSetupProgramme, setupIntakeClosed, setupNotOpenYet, setupDeadline, isLiveSetupProgramme, setupHiddenReason, hasMatchingCriteria } from "../programmeSetupMatch"
import { listSupportRows } from "../supportVisibility"

const ngo = { entityOverview: { operationStage: "Growth", operatingCountries: ["South Africa"], operatingProvinces: ["Gauteng"], focusAreas: ["Education", "Youth Development"] } }
const prog = (mp = {}, extra = {}) => ({ programmeName: "Youth Lab", intakeStatus: "open", matchingPreferences: mp, ...extra })

describe("Programme Setup matching (23 Dec)", () => {
  test("scores only the criteria a programme sets", () => {
    const r = scoreSetupProgramme(ngo, prog({ acceptedLifecycleStages: ["early_trading"], lifecycleStageRule: "must_meet", geographicScope: "national" }))
    expect(r.score).toBe(100)
    expect(Object.keys(r.breakdown)).toEqual(["fundingStage", "geographicFit"])
  })
  test("each programme of one catalyst is scored on its own settings", () => {
    const edu = scoreSetupProgramme(ngo, prog({ sectorFocus: ["education_research"] }))
    const mine = scoreSetupProgramme(ngo, prog({ sectorFocus: ["mining"] }))
    expect(edu.score).toBe(100)
    expect(mine.score).toBe(0)
  })
  test("a required stage that isn't met caps the match below 50", () => {
    const r = scoreSetupProgramme(ngo, prog({ acceptedLifecycleStages: ["idea"], lifecycleStageRule: "must_meet", geographicScope: "national", sectorFocus: [] }))
    expect(r.score).toBeLessThanOrEqual(40)
  })
  test("provincial programmes check the province", () => {
    expect(scoreSetupProgramme(ngo, prog({ geographicScope: "provincial", targetProvince: "western_cape" })).score).toBe(0)
    expect(scoreSetupProgramme(ngo, prog({ geographicScope: "provincial", targetProvince: "gauteng" })).score).toBe(100)
  })
  test("intake: closed, upcoming, archived, fixed window", () => {
    const today = new Date("2026-12-23")
    expect(setupIntakeClosed(prog({}, { intakeStatus: "closed" }), today)).toBe(true)
    expect(setupIntakeClosed(prog({}, { applicationBrief: { applicationWindow: "fixed_window", closingDate: "2026-11-30" } }), today)).toBe(true)
    expect(setupIntakeClosed(prog({}, { applicationBrief: { applicationWindow: "fixed_window", closingDate: "2027-01-31" } }), today)).toBe(false)
    expect(setupNotOpenYet(prog({}, { intakeStatus: "upcoming" }))).toBe(true)
    expect(setupDeadline(prog({}, { intakeStatus: "upcoming" }))).toBe("Not open yet")
    expect(isLiveSetupProgramme(prog({ geographicScope: "national" }, { status: "archived" }))).toBe(false)
  })
  test("closed intake rows are hidden with the closed ones", () => {
    const out = listSupportRows([{ id: "a", matchPercentage: 90, intakeClosed: true, deadline: "Rolling" }, { id: "b", matchPercentage: 90, deadline: "Not open yet" }])
    expect(out.listed.map((r) => r.id)).toEqual(["b"])
    expect(out.hiddenClosed).toBe(1)
  })
})

describe("only published programmes with criteria are shown (23 Dec)", () => {
  test("draft, no criteria, published", () => {
    expect(setupHiddenReason(prog({ geographicScope: "national" }, { status: "draft" }))).toBe("draft")
    expect(setupHiddenReason(prog({}, { status: "published" }))).toBe("no_criteria")
    expect(setupHiddenReason(prog({ geographicScope: "national" }, { status: "published" }))).toBe(null)
    expect(hasMatchingCriteria(prog({ acceptedLifecycleStages: ["idea"], lifecycleStageRule: "not_relevant" }))).toBe(false)
  })
  test("an NGO's own stage words and an older province field count", () => {
    const thrive = { entityOverview: { operationStage: "Established", province: "Gauteng" } }
    const r = scoreSetupProgramme(thrive, prog({ acceptedLifecycleStages: ["early_trading", "established"], lifecycleStageRule: "preferred", geographicScope: "national" }))
    expect(r.score).toBe(100)
    const idea = scoreSetupProgramme(thrive, prog({ acceptedLifecycleStages: ["idea", "prototype_pre_launch"], lifecycleStageRule: "must_meet", geographicScope: "national" }))
    expect(idea.score).toBeLessThanOrEqual(40)
  })
})

describe("area, type and support labels (23 Dec, after the OceanBlue check)", () => {
  const { setupTypeShort, setupSupportAreas } = require("../programmeSetupMatch")
  test("a national programme accepts a member with no provinces or countries saved", () => {
    const r = scoreSetupProgramme({ entityOverview: {} }, prog({ geographicScope: "national" }))
    expect(r.breakdown.geographicFit.matched).toBe(true)
    expect(r.breakdown.geographicFit.details.smeValue).toBe("South Africa (no provinces given)")
  })
  test("a national programme still turns away a member that operates only outside South Africa", () => {
    const r = scoreSetupProgramme({ entityOverview: { operatingCountries: ["Botswana"] } }, prog({ geographicScope: "national" }))
    expect(r.breakdown.geographicFit.matched).toBe(false)
  })
  test("a provincial programme still needs a province", () => {
    const r = scoreSetupProgramme({ entityOverview: {} }, prog({ geographicScope: "provincial", targetProvince: "gauteng" }))
    expect(r.breakdown.geographicFit.matched).toBe(false)
  })
  test("short type label and 5Cs support areas", () => {
    expect(setupTypeShort({ programmeType: "sd" })).toBe("Supplier Development")
    expect(setupTypeShort({ programmeType: "accelerator" })).toBe("Accelerator")
    const p = { matchingPreferences: { supportOfferings: [{ cLabel: "Credibility", subtypeLabel: "Capability Statement & Profile Polish" }, { cLabel: "Credibility" }, { cLabel: "Capital" }] } }
    expect(setupSupportAreas(p)).toEqual(["Credibility", "Capital"])
    expect(setupSupportAreas({})).toEqual([])
  })
})
