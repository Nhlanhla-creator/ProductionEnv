/* ════════════════════════════════════════════════════════════════════════════
   Which support programmes are listed (QA SME-07, NGO-05, 23 Dec 2026).

   - A match below MIN_SUPPORT_MATCH is hidden: 0% and 12% "matches" were listed. 50% agreed by the
     product owner, 23 Dec 2026.
   - A programme whose closing date has passed is hidden: one that closed on 28 Oct 2025 still
     offered Apply. "Rolling", "unspecified" and dates that can't be read stay listed.
   - Anything the SME/NGO has already applied to stays listed, whatever its score or date, so
     tracked applications never disappear.
   The table shows `listed`, and the pipeline counts the same rows, so the two always agree.
   ════════════════════════════════════════════════════════════════════════ */

export const MIN_SUPPORT_MATCH = 50

/** True when `deadline` is a readable date before today (local, whole days). */
export function isClosed(deadline, today = new Date()) {
  if (!deadline || typeof deadline !== "string" && !(deadline instanceof Date) && typeof deadline?.toDate !== "function") return false
  const d = typeof deadline?.toDate === "function" ? deadline.toDate() : new Date(deadline)
  if (Number.isNaN(d.getTime())) return false
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return d < start
}

/** Split rows into those listed and those hidden as weak or closed. */
export function listSupportRows(rows = [], { showAll = false, today = new Date() } = {}) {
  const listed = []
  let hiddenWeak = 0
  let hiddenClosed = 0
  rows.forEach((r) => {
    if (r.applied || showAll) { listed.push(r); return }
    if (r.intakeClosed || isClosed(r.deadline, today)) { hiddenClosed += 1; return }
    if ((r.matchPercentage || 0) < MIN_SUPPORT_MATCH) { hiddenWeak += 1; return }
    listed.push(r)
  })
  return { listed, hiddenWeak, hiddenClosed }
}

/* Programme matching (product owner, 23 Dec 2026): a catalyst can run several programmes, so each programme
   is matched on its own settings first and falls back to the catalyst's. A programme's target stage is set in
   funding terms (Pre-seed … LBO); SMEs/NGOs give an operating stage (Startup … Mature), so map one to the other. */
const PROGRAMME_STAGE_FIT = {
  early_pre_seed: ["startup"],
  early_seed: ["startup"],
  venture_series_a: ["startup", "growth"],
  venture_series_b: ["growth", "scaling"],
  venture_series_c: ["scaling", "mature"],
  late_growth_pe: ["scaling", "mature"],
  late_mbo: ["mature", "turnaround"],
  late_mbi: ["mature", "turnaround"],
  late_lbo: ["mature", "turnaround"],
}

const PROGRAMME_STAGE_LABEL = {
  early_pre_seed: "Pre-seed", early_seed: "Seed", venture_series_a: "Series A", venture_series_b: "Series B",
  venture_series_c: "Series C+", late_growth_pe: "Growth/PE", late_mbo: "MBO", late_mbi: "MBI", late_lbo: "LBO",
}

/** { matched, theirs } for one programme. Uses the programme's own target stage when set, else the catalyst's. */
export function stageFit(smeStage, program, catalystStage) {
  const mine = String(smeStage || "").toLowerCase().trim()
  const own = program?.businessStage
  if (own && PROGRAMME_STAGE_FIT[own]) {
    return { matched: !!mine && PROGRAMME_STAGE_FIT[own].includes(mine), theirs: PROGRAMME_STAGE_LABEL[own] }
  }
  const cat = String(catalystStage || "").toLowerCase().trim()
  return { matched: !!mine && mine === cat, theirs: catalystStage || null }
}

/** The programme's own closing date when it has one, else the catalyst's. */
export function programmeDeadline(program, brief = {}) {
  return program?.closingDate || program?.applicationDeadline || brief.closingDate || brief.applicationWindow || "unspecified"
}

/** "Programme · run by Catalyst" when the programme has a name; the catalyst's name otherwise. */
export function programmeLabel(programmeName, catalystName) {
  const by = catalystName || "Unnamed"
  return programmeName ? `${programmeName} · run by ${by}` : by
}

const filled = (v) => (Array.isArray(v) ? v.length > 0 : !!v)

/** Sector and area for one programme: its own when the catalyst set them on the programme, else the catalyst's. */
export function programmeFocus(program, catalystPrefs = {}) {
  const p = program || {}
  const ownGeo = filled(p.geographicFocus)
  return {
    sectorFocus: filled(p.sectorFocus) ? p.sectorFocus : catalystPrefs.sectorFocus,
    geo: ownGeo
      ? { geographicFocus: p.geographicFocus, selectedProvinces: p.selectedProvinces || [], selectedCountries: p.selectedCountries || [] }
      : { geographicFocus: catalystPrefs.geographicFocus, selectedProvinces: catalystPrefs.selectedProvinces, selectedCountries: catalystPrefs.selectedCountries },
  }
}
