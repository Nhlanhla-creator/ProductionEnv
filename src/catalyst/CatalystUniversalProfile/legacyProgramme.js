/* Starting programme for a catalyst with nothing saved in the Programme Setup Workspace (23 Dec 2026).
   It carries over only what the catalyst entered in the older programme brief, and leaves every other
   field blank. The editor used to fill in an invented lead, sectors, stages, area and services, which the
   catalyst then saw as its own settings. */

import { DEFAULT_STAGE_WEIGHTS_CATALYST, INDUSTRY_SECTORS_CATALYST } from "./catalystTaxonomy"

const low = (v) => String(v || "").toLowerCase().trim()

/** Old sector labels ("Manufacturing", "Agriculture") to the Programme Setup ids; unknown ones are dropped. */
export function legacySectors(list) {
  const out = []
  ;(Array.isArray(list) ? list : []).forEach((s) => {
    const v = low(s)
    if (!v || v === "generalist") return
    const hit = INDUSTRY_SECTORS_CATALYST.find((o) => low(o.value) === v || low(o.label) === v)
      || INDUSTRY_SECTORS_CATALYST.find((o) => low(o.label).split(/[^a-z]+/)[0] === v.split(/[^a-z]+/)[0])
    if (hit && !out.includes(hit.value)) out.push(hit.value)
  })
  return out
}

/** Old geographic focus to the Programme Setup area; blank when the old brief didn't say. */
export function legacyArea(focus = [], provinces = []) {
  const f = Array.isArray(focus) ? focus : [focus]
  if (f.includes("province_specific") && provinces.length) return { geographicScope: "provincial", targetProvince: provinces[0] }
  if (f.includes("country_specific")) return { geographicScope: "national" }
  if (f.some((x) => ["global", "regional_emea", "regional_na", "regional_apac"].includes(x))) return { geographicScope: "pan_african" }
  return { geographicScope: "" }
}

export function blankProgramme(overrides = {}) {
  return {
    id: "prog_primary_1",
    programmeName: "",
    programmeType: "accelerator",
    status: "draft",
    intakeStatus: "open",
    programmeBrief: {
      programmeLead: "",
      aboutProgramme: "",
      primaryMandate: "",
      fundingSources: [],
      durationModel: "fixed",
      durationNumber: "",
      durationUnit: "Months",
      programmeFormat: "",
      deliveryMode: "",
      intakeMethod: "open_applications",
      cohortStartTiming: "",
      participantCapacity: "",
      participationCost: "",
      diagnosticApproach: "combined",
      reviewFrequency: "monthly",
      intendedOutcomes: [],
      nextDestinations: [],
    },
    matchingPreferences: {
      acceptedLifecycleStages: [],
      lifecycleStageRule: "preferred",
      geographicScope: "",
      sectorFocus: [],
      supportOfferings: [],
    },
    scoringConfiguration: { mode: "default", stageWeights: { ...DEFAULT_STAGE_WEIGHTS_CATALYST }, configurationNote: "" },
    applicationBrief: {
      applicationChannel: "big_application",
      applicationWindow: "rolling",
      selectionStages: ["screening", "profile_review", "diagnostic", "interview", "panel"],
      requiredDocuments: [],
    },
    ...overrides,
  }
}

/** The programmes to show: the saved ones, else one programme built from the older brief. */
export function programmesFromFormData(formData = {}) {
  const saved = formData?.programmeSetup?.programmes
  if (Array.isArray(saved) && saved.length > 0) return saved

  const pb = formData?.programBriefMatchingPreference || {}
  const ab = formData?.applicationBrief || {}
  const old = formData?.programmeDetails?.programs?.[0] || {}
  const base = blankProgramme()
  const closing = ab.closingDate || ""
  return [
    {
      ...base,
      programmeName: pb.programName || old.name || old.programmeName || "",
      programmeBrief: { ...base.programmeBrief, aboutProgramme: pb.aboutProgram || "" },
      matchingPreferences: {
        ...base.matchingPreferences,
        sectorFocus: legacySectors(pb.sectorFocus),
        ...legacyArea(pb.geographicFocus, pb.selectedProvinces || []),
      },
      applicationBrief: {
        ...base.applicationBrief,
        applicationWindow: closing ? "fixed_window" : "rolling",
        ...(closing ? { closingDate: closing } : {}),
      },
    },
  ]
}

/** True when the catalyst has saved at least one programme in Programme Setup. */
export const hasSavedProgrammeSetup = (formData = {}) =>
  Array.isArray(formData?.programmeSetup?.programmes) && formData.programmeSetup.programmes.length > 0
