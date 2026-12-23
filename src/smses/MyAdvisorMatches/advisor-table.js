"use client"

import { annualRevenueRand } from "../../utils/revenueFigures"
import { useState, useEffect, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  Eye,
  X,
  XCircle,
  HelpCircle,
  Target,
  LayoutGrid,
  ArrowRight,
  Bookmark,
  MoreVertical,
  EyeOff,
  Info,
  Hash,
  ShieldCheck,
  Clock,
} from "lucide-react"
import {
  collection,
  getDocs,
  doc,
  setDoc,
  addDoc,
  getDoc,
  serverTimestamp,
  query,
  where,
  onSnapshot,
  writeBatch,
} from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../../firebaseConfig"
import {
  getScopedApplicationDocuments,
  resolveApplicationScope,
} from "../../utils/application-scope"
import AdvisorDetailsModal from "./AdvisorDetailsModal"
import { AskAdvisorDialog, ConfirmWorkDialog } from "./AdvisorWorkDialogs"
import { confirmWork } from "../../advisors/confirmWork"
import SmartTable from "../../components/smartTable/SmartTable"
import {
  deriveAdvisorVerification,
  getVerificationStyle,
  VERIFICATION_CATEGORY_LABELS,
} from "./advisorVerification"

/* ════════════════════════════════════════════════════════════════════════════
   This file no longer imports ./matchTableKit.

   The kit rendered the header row, and its own <style> block set
   `position: relative` on every <th>, which overrode the sticky positioning.
   The result was a header that scrolled away while the pinned body cells
   stayed frozen — the Advisor names sliding over Role / Expertise, and the
   ACTION label drifting away from its buttons. Rather than patch around that
   from the outside, the table now owns its own head, toolbar, filters and row
   actions, identical to InternTablePage.
   ════════════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════════════════
   Collections.

   There were four names for one relationship: this table wrote AdvisoryMatches,
   AdvisorApplications and SmeAdvisorApplications, while the tabbed shell read
   and updated smseAdvisoryMatches. Two documents is enough for the pipeline:
   one keyed for the SME's view, one for the advisor's.

   smseAdvisoryMatches is a third thing and is *not* dead — the AI matching
   backend (analyzeAdvisorMatches) writes it, and the Applications page counts
   from it. This table reads it below purely to learn which application each
   advisor was matched under; it never writes it.
   ════════════════════════════════════════════════════════════════════════ */
export const SME_ADVISOR_COLLECTION = "SmeAdvisorApplications"
export const ADVISOR_SME_COLLECTION = "AdvisorApplications"
export const AI_MATCHES_COLLECTION = "smseAdvisoryMatches"
export const smeAdvisorId = (smeId, advisorId) => `${smeId}_${advisorId}`
export const advisorSmeId = (advisorId, smeId) => `${advisorId}_${smeId}`

/* ════════════════════════════════════════════════════════════════════════════
   Events the pipeline and the Applications page use to talk to this table.

     ADVISOR_STAGE_FILTER_EVENT        pipeline → table. Detail is the pressed
                                       status name, or null to clear.
     ADVISOR_APPLICATION_FILTER_EVENT  Applications page → table. Detail is an
                                       application id to scope to, or null for
                                       "View All Matches".
     ADVISOR_MATCH_RANGE_EVENT         Applications page → table. Detail is a
                                       [min, max] score band, from the band
                                       picker on the row that was opened.
     ADVISOR_ROWS_EVENT                table → pipeline. Every advisor that
                                       passes the table's other filters.
     ADVISOR_ROWS_REQUEST_EVENT        pipeline → table. Asks for a re-broadcast.
   ════════════════════════════════════════════════════════════════════════ */
export const ADVISOR_STAGE_FILTER_EVENT = "advisor-pipeline-stage-filter"
export const ADVISOR_APPLICATION_FILTER_EVENT = "advisor-application-filter"
export const ADVISOR_MATCH_RANGE_EVENT = "advisor-match-range-filter"
export const ADVISOR_ROWS_EVENT = "advisor-pipeline-rows"
export const ADVISOR_ROWS_REQUEST_EVENT = "advisor-pipeline-rows-request"

/* ─── Status vocabulary (spec section 3 + advisor additions) ─────────────── */
export const ADVISOR_STATUSES = [
  "New Match",
  "Viewed",
  "Shortlisted",
  "Contacted",
  "Under Review",
  "Interviewing",
  "Accepted",
  "Engaged/Placed",
  "Declined",
  "Closed",
]

const LEGACY_STATUS_ALIASES = {
  Match: "New Match",
  Matched: "New Match",
  Confirmed: "Accepted",
  "Deal Successful": "Engaged/Placed",
  "Deal Declined": "Declined",
  Pending: "Contacted",
}
export const normalizeAdvisorStatus = (s) => LEGACY_STATUS_ALIASES[s] || s || "New Match"

const STATUS_TYPES = {
  "New Match": { color: "#F2F0E6", textColor: "#754A2D" },
  Viewed: { color: "#F1F1F1", textColor: "#372C27" },
  Shortlisted: { color: "#FFF1DC", textColor: "#F57C00" },
  Contacted: { color: "#E8EAF6", textColor: "#3949AB" },
  "Under Review": { color: "#E3F2FD", textColor: "#1565C0" },
  Interviewing: { color: "#F3E5F5", textColor: "#7B1FA2" },
  Accepted: { color: "#E8F5E8", textColor: "#388E3C" },
  "Engaged/Placed": { color: "#E0F2F1", textColor: "#00695C" },
  Declined: { color: "#FFEBEE", textColor: "#D32F2F" },
  Closed: { color: "#EEEEEE", textColor: "#616161" },
}
const getStatusStyle = (status) => STATUS_TYPES[status] || { color: "#F5F5F5", textColor: "#666666" }

/* ─── Row action ──────────────────────────────────────────────────────────
   The business applies, and later confirms the work (23 Dec 2026: work is
   Engaged only once both sides confirm). In between the advisor owns the
   pipeline, so those stages are shown, not offered:
   the button becomes a read-only marker naming the stage the advisor would
   move this row to next, and it re-labels itself as they progress.

     kind: "connect"  the one actionable state — sends the application
     kind: "confirm"  the advisor sent a proposal; the business confirms the work
     kind: "await"    read-only; `next` is what the advisor can move it to
     kind: "terminal" nothing follows this stage
*/
const NEXT_STAGE = {
  "New Match": { label: "Apply", next: "Contacted", kind: "connect" },
  Viewed: { label: "Apply", next: "Contacted", kind: "connect" },
  Shortlisted: { label: "Apply", next: "Contacted", kind: "connect" },
  Contacted: { label: "Under Review", next: "Under Review", kind: "await" },
  "Under Review": { label: "Interviewing", next: "Interviewing", kind: "await" },
  Interviewing: { label: "Accepted", next: "Accepted", kind: "await" },
  Accepted: { label: "Confirm the work", next: "Engaged/Placed", kind: "confirm" },
  "Engaged/Placed": { label: "Engaged/Placed", next: null, kind: "terminal" },
  Declined: { label: "Declined", next: null, kind: "terminal" },
  Closed: { label: "Closed", next: null, kind: "terminal" },
}

const getRowActions = (status) => NEXT_STAGE[status] || NEXT_STAGE["New Match"]

/* ─── Shared helpers (previously imported from the kit) ──────────────────── */
export const formatLabel = (value) => {
  if (!value) return ""
  try {
    return value
      .toString()
      .split(",")
      .map((item) => item.trim())
      .map((word) => {
        if (word.toLowerCase() === "ict") return "ICT"
        if (word.toLowerCase() === "southafrica" || word.toLowerCase() === "south_africa") return "South Africa"
        return word
          .split(/[_\s-]+/)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
          .join(" ")
      })
      .join(", ")
  } catch (error) {
    console.error("Error formatting label:", error)
    return value || ""
  }
}

const TruncatedText = ({ text, maxLength = 30 }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text || text === "-" || text === "Not specified" || text === "Various") {
    return <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>{text || "-"}</span>
  }

  const shouldTruncate = text.toString().length > maxLength
  const displayText = isExpanded || !shouldTruncate ? text : `${text.toString().slice(0, maxLength)}...`

  return (
    <div style={{ lineHeight: "1.3", fontSize: "0.75rem" }}>
      <span style={{ wordBreak: "break-word" }}>{displayText}</span>
      {shouldTruncate && (
        <button
          style={{
            background: "none",
            border: "none",
            color: "#9E6E3C",
            cursor: "pointer",
            fontSize: "0.7rem",
            marginLeft: "4px",
            textDecoration: "underline",
            padding: "0",
          }}
          onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(!isExpanded)
          }}
        >
          {isExpanded ? "Less" : "More"}
        </button>
      )}
    </div>
  )
}

/* The Applications page links here as
   /find-advisors?applicationId=<id>&matchMin=<n>&matchMax=<n>, so both the
   application scope and the score band survive the route change. */
const readApplicationIdFromUrl = () => {
  if (typeof window === "undefined") return null
  try {
    return new URLSearchParams(window.location.search).get("applicationId") || null
  } catch {
    return null
  }
}

/* Returns [min, max] when the link carried a band, otherwise null so the
   stored filter state is left alone. */
const readMatchRangeFromUrl = () => {
  if (typeof window === "undefined") return null
  try {
    const params = new URLSearchParams(window.location.search)
    const rawMin = params.get("matchMin")
    const rawMax = params.get("matchMax")
    if (rawMin === null && rawMax === null) return null
    const clamp = (n, fallback) => {
      const parsed = Number.parseInt(n, 10)
      return Number.isNaN(parsed) ? fallback : Math.max(0, Math.min(100, parsed))
    }
    const min = clamp(rawMin, 0)
    const max = clamp(rawMax, 100)
    return min <= max ? [min, max] : [max, min]
  } catch {
    return null
  }
}

/* Dropping the band params keeps a refresh from re-applying a filter the user
   has just cleared. */
const stripMatchRangeParams = () => {
  if (typeof window === "undefined" || !window.history?.replaceState) return
  const url = new URL(window.location.href)
  url.searchParams.delete("matchMin")
  url.searchParams.delete("matchMax")
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`)
}

const PopupPortal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}


/* ════════════════════════════════════════════════════════════════════════════
   Column configuration.

   Application ID, Advisor and Action are not here: the first two are pinned
   left and the last is pinned to the end of the row, so none of them can be
   reordered or hidden. Everything below is draggable, resizable, hideable and
   pinnable, and the key order here is the default column order.

   priority drives responsive collapse: 1 survives mobile, <=3 survives tablet,
   everything shows on laptop and up.
   ════════════════════════════════════════════════════════════════════════ */
const COLUMN_DEFS = {
  requestedService: { label: "Requested Service", width: 180, filterType: "requestedService", visible: true, priority: 2, sortable: true, tooltip: "The advisory role or expertise you asked for on the application this match belongs to." },
  match: { label: "Match %", align: "center", width: 136, filterType: "match", visible: true, priority: 1, sortable: true, tooltip: "How well this advisor fits your stated needs across stage, sector, expertise, location and compensation. Open the ? for the full breakdown." },
  verification: { label: "Verification Status", align: "center", width: 132, filterType: "verification", visible: true, priority: 2, sortable: true, tooltip: "How complete and verified the advisor's profile is, Tier 1 (fully verified) down to Tier 4. Click the tier for the full breakdown." },
  roleExpertise: { label: "Role / Expertise", width: 198, filterType: "roleExpertise", visible: true, priority: 2, sortable: true, tooltip: "The advisor's professional headline, preferred advisory role and functional expertise." },
  engagementModel: { label: "Compensation Model", width: 176, filterType: "engagementModel", visible: true, priority: 2, sortable: true, tooltip: "How the advisor expects to be compensated — pro-bono, retainer, equity, project-based and so on." },

  sectorExperience: { label: "Sector Experience", width: 176, filterType: "sectorExperience", visible: true, priority: 3, sortable: true, tooltip: "Industries the advisor has worked in." },
  availability: { label: "Availability", width: 142, filterType: "availability", visible: true, priority: 3, sortable: true, tooltip: "Hours per month the advisor has said they can commit." },
  status: { label: "Status", width: 140, filterType: "status", visible: true, priority: 1, sortable: true, tooltip: "Where this advisor sits in your pipeline, from New Match through to Engaged or Declined." },

  yearsExperience: { label: "Years of Experience", width: 158, filterType: "yearsExperience", visible: false, priority: 4, sortable: true, tooltip: "Total years the advisor has been working in their field." },
  qualifications: { label: "Qualifications", width: 164, filterType: "qualifications", visible: false, priority: 4, sortable: false, tooltip: "Degrees, certifications and professional designations the advisor holds." },
  previousRoles: { label: "Previous Roles", width: 168, filterType: "previousRoles", visible: false, priority: 4, sortable: false, tooltip: "Positions the advisor has held before." },
  location: { label: "Geographic Location", width: 160, filterType: "location", visible: false, priority: 4, sortable: true, tooltip: "Where the advisor is based." },
  workPreference: { label: "Virtual / In-Person", width: 156, filterType: "workPreference", visible: false, priority: 4, sortable: true, tooltip: "Whether the advisor works remotely, on site, or both." },
  languages: { label: "Languages", width: 140, filterType: "languages", visible: false, priority: 4, sortable: false, tooltip: "Languages the advisor can work in." },
  feeRange: { label: "Fee Range", width: 138, filterType: "feeRange", visible: false, priority: 4, sortable: true, tooltip: "The advisor's stated rate or fee band, where they've published one." },
  boardExperience: { label: "Board Experience", width: 156, filterType: "boardExperience", visible: false, priority: 4, sortable: true, tooltip: "Whether the advisor has served on boards." },
  references: { label: "References", width: 138, filterType: "references", visible: false, priority: 4, sortable: false, tooltip: "References the advisor has supplied." },
  smeStageFit: { label: "SME Stage Fit", width: 148, filterType: "smeStageFit", visible: false, priority: 4, sortable: true, tooltip: "Business stages the advisor prefers to work with — pre-seed, growth and so on." },
  dateMatched: { label: "Date Matched", width: 142, filterType: "dateMatched", visible: false, priority: 4, sortable: true, tooltip: "When this advisor first entered your pipeline." },
}

/* ─── Saved matches (bookmarks) ─────────────────────────────────────────── */
const SAVED_STORAGE_KEY = "advisor-matches-saved-v1"

/* Saved matches were previously component state only, so the bookmark
   survived until the next render of a parent and no further — pressing it
   looked like nothing happened. */
const loadSavedMatches = () => {
  if (typeof window === "undefined") return {}
  try {
    const saved = JSON.parse(window.localStorage.getItem(SAVED_STORAGE_KEY) || "null")
    return saved && typeof saved === "object" ? saved : {}
  } catch {
    return {}
  }
}

const persistSavedMatches = (saved) => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // Non-fatal.
  }
}

/* Every filter except the match range is now a list of selected values, so the
   header popovers can offer what is actually in the table instead of a blank
   search box. */
const CATEGORY_LABEL = {
  stageFit: "Stage Fit",
  skillAlignment: "Support Type Alignment",
  location: "Location",
  sector: "Sector Experience",
  compensation: "Compensation Model Fit",
  functionalExpertise: "Functional Expertise",
  legalEntityFit: "Legal Entity Fit",
  revenueThreshold: "Revenue Threshold",
}

/* ─── Match scoring ─────────────────────────────────────────────────────── */
const toArr = (v) => (Array.isArray(v) ? v : v ? [v] : [])
const canon = (s) => s.toString().toLowerCase().replace(/[^a-z]/g, "")

const FE_ALIASES = {
  hr: "hr",
  humanresources: "hr",
  tech: "tech",
  technology: "tech",
  it: "tech",
  ict: "tech",
  legal: "legal",
  law: "legal",
  strategy: "strategy",
  finance: "finance",
  esg: "esg",
  governance: "governance",
}

const normFE = (list) => {
  const out = new Set()
  for (const item of toArr(list)) {
    const key = FE_ALIASES[canon(item)] || canon(item)
    if (key) out.add(key)
  }
  return [...out]
}

const overlapFE = (a, b) => {
  const A = new Set(normFE(a))
  return normFE(b).some((t) => A.has(t))
}

export const calculateAdvisorMatch = (smeProfile, advisorProfile) => {
  const supportFocus = toArr(smeProfile?.advisoryNeedsAssessment?.supportFocus)
  const fundingStage = (smeProfile?.entityOverview?.operationStage || "").toLowerCase()
  const smeSectors = toArr(smeProfile?.entityOverview?.economicSectors).map((s) => (s || "").toLowerCase())
  const smeLocation = (smeProfile?.entityOverview?.location || "").toLowerCase()
  const smeLegal = (smeProfile?.entityOverview?.legalStructure || "").toLowerCase()
  const smeRevenue = annualRevenueRand(smeProfile)
  const smeFE = toArr(smeProfile?.advisoryNeedsAssessment?.functionalExpertise)

  const advForm = advisorProfile?.formData || {}
  const contact = advForm.contactDetails || {}
  const overview = advForm.personalProfessionalOverview || {}
  const selection = advForm.selectionCriteria || {}

  // The old version built `advisorFE` from both sources then ignored it,
  // scoring against overview.functionalExpertise only.
  const advisorFE = [...new Set([...toArr(overview.functionalExpertise), ...toArr(selection.functionalExpertise)])]

  const breakdown = {
    stageFit: { matched: false, smeValue: fundingStage, advisorValue: toArr(selection.smeStageFit) },
    skillAlignment: { matched: false, smeValue: supportFocus, advisorValue: toArr(selection.advisorySupportType) },
    location: { matched: false, smeValue: smeLocation, advisorValue: contact.country || "" },
    sector: { matched: false, smeValue: smeSectors, advisorValue: toArr(overview.industryExperience) },
    compensation: { matched: false, smeValue: toArr(smeProfile?.advisoryNeedsAssessment?.compensationModel), advisorValue: selection.compensationModel || "Not specified" },
    functionalExpertise: { matched: false, smeValue: smeFE, advisorValue: advisorFE },
    legalEntityFit: { matched: false, smeValue: smeLegal, advisorValue: selection.legalEntityFit || "" },
    revenueThreshold: { matched: false, smeValue: smeRevenue, advisorValue: selection.revenueThreshold || "Not specified" },
  }

  breakdown.stageFit.matched = breakdown.stageFit.advisorValue.map((s) => (s || "").toLowerCase()).includes(fundingStage)
  breakdown.skillAlignment.matched = breakdown.skillAlignment.advisorValue.some((t) => supportFocus.includes(t))
  breakdown.location.matched = (contact.country || "").toLowerCase() === smeLocation && !!smeLocation
  breakdown.sector.matched = breakdown.sector.advisorValue.some((s) => smeSectors.includes((s || "").toLowerCase()))
  breakdown.functionalExpertise.matched = overlapFE(smeFE, advisorFE)
  breakdown.legalEntityFit.matched = !!smeLegal && (selection.legalEntityFit || "").toLowerCase() === smeLegal

  /* Was `!!selection.compensationModel` — true for every advisor who filled
     the field in, so it was a free 12.5% on every score. It now has to
     actually align with what the SME said it can offer; if the SME hasn't
     stated a preference, no points either way. */
  const smePref = breakdown.compensation.smeValue.map(canon)
  breakdown.compensation.matched =
    smePref.length > 0 && smePref.includes(canon(selection.compensationModel || ""))

  const revenueBands = {
    less_than_500k: [0, 500000],
    "500k_to_1m": [500000, 1000000],
    less_than_1m: [0, 1000000],
    "1m_to_5m": [1000000, 5000000],
    "5m_to_10m": [5000000, 10000000],
    "10m_plus": [10000000, Number.POSITIVE_INFINITY],
  }
  const band = revenueBands[(selection.revenueThreshold || "").toLowerCase()]
  breakdown.revenueThreshold.matched = band ? smeRevenue >= band[0] && smeRevenue <= band[1] : false

  const matchedCount = Object.values(breakdown).filter((b) => b.matched).length
  return { score: Math.round((matchedCount / Object.keys(breakdown).length) * 100), breakdown }
}

/* ─── Row mapping ───────────────────────────────────────────────────────── */
const mapAdvisor = (data, id) => {
  // Verification is derived from the profile itself. The old check read
  // `declaration.verified`, which almost no advisor sets, so every row came
  // back "Unverified" and the column told you nothing.
  const verificationResult = deriveAdvisorVerification(data)

  const formData = data.formData || {}
  const contact = formData.contactDetails || {}
  const overview = formData.personalProfessionalOverview || {}
  const selection = formData.selectionCriteria || {}
  const declaration = formData.declarationConsent || {}

  // Was `formatLabel(selection.timeCommitment + " hrs" || "Not specified")`,
  // which concatenates before the ||, so a missing value rendered
  // "Undefined Hrs" — truthy, so the fallback never fired.
  const timeCommitment = selection.timeCommitment
  const availability =
    timeCommitment === null || timeCommitment === undefined || timeCommitment === ""
      ? "Not specified"
      : `${timeCommitment} hrs / month`

  return {
    id,
    name: `${contact.name || ""} ${contact.surname || ""}`.trim() || "Unnamed Advisor",
    headline: overview.professionalHeadline || "Advisor",
    advisorRole: formatLabel(selection.preferredAdvisorRole || ""),
    functionalExpertise: formatLabel(overview.functionalExpertise || []),
    sectorExperience: formatLabel(overview.industryExperience || []),
    engagementModel: formatLabel(selection.compensationModel || "Not specified"),
    availability,
    smeStageFit: formatLabel(selection.smeStageFit || []),
    yearsExperience: overview.yearsOfExperience || overview.yearsExperience || "-",
    qualifications: formatLabel(overview.qualifications || overview.highestQualification || ""),
    previousRoles: formatLabel(overview.previousRoles || overview.pastPositions || ""),
    location: formatLabel(contact.country || contact.province || "-"),
    workPreference: formatLabel(selection.engagementPreference || selection.workPreference || "-"),
    languages: formatLabel(overview.languages || contact.languages || ""),
    feeRange: selection.feeRange || selection.rateRange || "-",
    boardExperience: formatLabel(overview.boardExperience || selection.boardExperience || "-"),
    references: formatLabel(declaration.references || overview.references || "-"),

    // Short value for the column; everything else feeds the popup.
    verification: verificationResult.tier,
    verificationBadge: verificationResult.badge,
    verificationLabel: verificationResult.label,
    verificationScore: verificationResult.score,
    verificationSummary: verificationResult.summary,
    verificationBreakdown: verificationResult.breakdown,

    // Filled in by the application join below; an advisor with no AI match
    // record keeps these dashes and is still listed.
    applicationId: "-",
    applicationFullId: null,
    requestedService: "-",

    matchPercentage: 0,
    matchBreakdown: null,
  }
}

const hasTooManyMissingFields = (a) => {
  const fields = [
    a.name,
    a.headline,
    a.sectorExperience,
    a.functionalExpertise,
    a.engagementModel,
    a.availability,
    a.location,
    a.smeStageFit,
  ]
  const missing = fields.filter(
    (f) =>
      !f ||
      ["-", "Not specified", "Various", "unspecified", "Unknown", "N/A"].includes(f.toString().trim()) ||
      f.toString().toLowerCase().includes("not specified"),
  ).length
  return missing > 4
}

/* Reads back as the label the Applications page used, so the chip in the
   toolbar names the same band the user picked over there. Tolerates a
   malformed stored range — destructuring undefined here would throw during
   render and take the whole page down with it. */
const describeMatchRange = (range) => {
  const pair = Array.isArray(range) ? range : []
  const min = Number.isFinite(Number(pair[0])) ? Number(pair[0]) : 0
  const max = Number.isFinite(Number(pair[1])) ? Number(pair[1]) : 100
  if (min <= 0 && max >= 100) return null
  if (max >= 100) return `Above ${min}%`
  if (min <= 0) return `Below ${max + 1}%`
  return `${min}–${max}%`
}

/* ════════════════════════════════════════════════════════════════════════════
   Component
   ════════════════════════════════════════════════════════════════════════ */
export function AdvisorTable({
  filters,
  stageFilter,
  applicationFilter,
  onConnectionRequested,
  onCountChange,
}) {
  const [advisors, setAdvisors] = useState([])
  const [statuses, setStatuses] = useState({})
  const [loading, setLoading] = useState(true)
  const [notification, setNotification] = useState(null)
  const [mounted, setMounted] = useState(false)
  const [connectingId, setConnectingId] = useState(null)

  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [isCompanyMember, setIsCompanyMember] = useState(false)
  const [userRole, setUserRole] = useState(null)

  /* advisorId -> { applicationFullId, applicationId, requestedService }. */
  const [applicationsByAdvisor, setApplicationsByAdvisor] = useState({})

  /* A stage pressed in the pipeline arrives here. The `stageFilter` prop still
     wins when the page passes one, so wiring props stays optional — drop
     <AdvisorFlowPipeline /> anywhere on the page and the two find each
     other. */
  const [eventStageFilter, setEventStageFilter] = useState(null)
  useEffect(() => {
    const onFilter = (e) => setEventStageFilter(e.detail ?? null)
    window.addEventListener(ADVISOR_STAGE_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(ADVISOR_STAGE_FILTER_EVENT, onFilter)
  }, [])
  const activeStageFilter = stageFilter ?? eventStageFilter

  /* Same pattern for application scoping: the Applications page dispatches an
     id when the user picks "View Match Table", and null to clear it. */
  /* Seeded from ?applicationId= so arriving from the Applications page works:
     that navigation remounts this component, and an event dispatched before
     the mount would have had nobody listening. The event is still handled for
     the case where the table is already on screen. */
  const [eventApplicationFilter, setEventApplicationFilter] = useState(readApplicationIdFromUrl)
  useEffect(() => {
    const onFilter = (e) => setEventApplicationFilter(e.detail ?? null)
    window.addEventListener(ADVISOR_APPLICATION_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(ADVISOR_APPLICATION_FILTER_EVENT, onFilter)
  }, [])
  const activeApplicationFilter = applicationFilter ?? eventApplicationFilter

  const [detailsAdvisor, setDetailsAdvisor] = useState(null)
  const [savedMatches, setSavedMatches] = useState(() => loadSavedMatches())
  const [showSavedOnly, setShowSavedOnly] = useState(false)
  const [hiddenMatches, setHiddenMatches] = useState({})

  useEffect(() => {
    persistSavedMatches(savedMatches)
  }, [savedMatches])

  const savedCount = useMemo(() => Object.values(savedMatches).filter(Boolean).length, [savedMatches])

  /* Popups — anchored popovers portaled to <body>, same pattern as the SME
     and intern tables. { type, advisor, position:{x,y}, rect } */
  const [activePopup, setActivePopup] = useState(null)

  /* Filters + sort, restored from the last visit — but a band carried in the
     link wins over the stored match range, so the eye on the Applications page
     lands on exactly the rows it counted. Seeded in the initializer rather than
     an effect so the table never paints the old range first. */
  /* The score band My Requests sends (URL on first open, an event when the table is already mounted).
     Sorting, column filters, views and layout now live in the BIG Smart Table (Platform QA brief v2, 5). */
  const [matchRange, setMatchRange] = useState(() => readMatchRangeFromUrl() || [0, 100])
  useEffect(() => {
    const onRange = (e) => {
      const range = e.detail
      if (!Array.isArray(range) || range.length !== 2) return
      const min = Math.max(0, Math.min(100, Number(range[0]) || 0))
      const max = Math.max(0, Math.min(100, Number(range[1]) ?? 100))
      setMatchRange(min <= max ? [min, max] : [max, min])
    }
    window.addEventListener(ADVISOR_MATCH_RANGE_EVENT, onRange)
    return () => window.removeEventListener(ADVISOR_MATCH_RANGE_EVENT, onRange)
  }, [])

  const clearMatchRange = () => {
    setMatchRange([0, 100])
    stripMatchRangeParams()
  }

  /* "View all matches" drops the score band too: it arrived with the request. */
  const clearApplicationFilter = () => {
    setEventApplicationFilter(null)
    window.dispatchEvent(new CustomEvent(ADVISOR_APPLICATION_FILTER_EVENT, { detail: null }))
    setMatchRange([0, 100])
    if (typeof window !== "undefined" && window.history?.replaceState) {
      const url = new URL(window.location.href)
      url.searchParams.delete("applicationId")
      url.searchParams.delete("matchMin")
      url.searchParams.delete("matchMax")
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`)
    }
  }

  const toast = useCallback((type, message, ms = 3000) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), ms)
  }, [])

  /* One place that both the row bookmark and the quick-actions entry call, so
     the two can't drift apart. Declared after `toast` because it uses it — a
     const referenced before its initializer throws at render. */
  const toggleSaved = useCallback(
    (advisor) => {
      const nowSaved = !savedMatches[advisor.id]
      setSavedMatches((prev) => ({ ...prev, [advisor.id]: nowSaved }))
      toast("success", nowSaved ? `${advisor.name} saved` : `${advisor.name} removed from saved`, 2000)
    },
    [savedMatches, toast],
  )

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  /* ─── Auth + company membership ─────────────────────────────────────── */
  useEffect(() => {
    const isInvestorView = sessionStorage.getItem("investorViewMode") === "true"
    const viewingSMEId = sessionStorage.getItem("viewingSMEId")
    if (isInvestorView && viewingSMEId) {
      setEffectiveUserId(viewingSMEId)
      setAuthResolved(true)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setEffectiveUserId(null)
        setAuthResolved(true)
        setLoading(false)
        return
      }
      try {
        const userSnap = await getDoc(doc(db, "users", user.uid))
        if (userSnap.exists()) {
          const { companyId, userRole: role } = userSnap.data()
          if (companyId) {
            const companySnap = await getDoc(doc(db, "companies", companyId))
            if (companySnap.exists()) {
              const ownerId = companySnap.data().createdBy || companySnap.data().ownerId
              setUserRole(role || "viewer")
              setIsCompanyMember(ownerId !== user.uid)
              setEffectiveUserId(ownerId || user.uid)
              setAuthResolved(true)
              return
            }
          }
        }
        setIsCompanyMember(false)
        setEffectiveUserId(user.uid)
        setUserRole("owner")
      } catch (error) {
        console.error("Error resolving company membership:", error)
        setEffectiveUserId(user.uid)
        setUserRole("owner")
      } finally {
        setAuthResolved(true)
      }
    })
    return () => unsubscribe()
  }, [])

  /* ─── Live statuses. One scoped listener — the old file also ran an
     unscoped getDocs over the whole collection and filtered in JS, which
     both leaked every SME's data and raced this listener. ─────────────── */
  useEffect(() => {
    if (!effectiveUserId) return undefined
    const unsubscribe = onSnapshot(
      query(collection(db, SME_ADVISOR_COLLECTION), where("smeId", "==", effectiveUserId)),
      (snapshot) => {
        const next = {}
        snapshot.forEach((d) => {
          const data = d.data()
          next[data.advisorId] = {
            status: normalizeAdvisorStatus(data.status),
            dateMatched: data.createdAt || null,
            smeConfirmedAt: data.smeConfirmedAt || null,
            advisorConfirmedAt: data.advisorConfirmedAt || null,
          }
        })
        setStatuses(next)
      },
      (err) => console.error("Advisor status listener failed:", err),
    )
    return () => unsubscribe()
  }, [effectiveUserId])

  /* ─── Application join ────────────────────────────────────────────────
     This table scores every advisor profile itself and has no application in
     scope. smseAdvisoryMatches is what the AI matching backend writes and
     what the Applications page counts from, and each of its records carries
     an applicationId — so the two are stitched together here by advisorId.
     Advisors with no record still appear, with a dash. */
  useEffect(() => {
    if (!effectiveUserId) return undefined

    let cancelled = false

    const loadApplicationLinks = async () => {
      try {
        const scope = await resolveApplicationScope(auth.currentUser)
        if (!scope) return
        const [matchSnap, appDocuments] = await Promise.all([
          getDocs(query(collection(db, AI_MATCHES_COLLECTION), where("smeId", "==", effectiveUserId))),
          getScopedApplicationDocuments("advisoryApplicationsV2", scope),
        ])

        // Requested Service is the same value the Applications list shows in
        // its "Application" column.
        const serviceByAppId = {}
        appDocuments.forEach((d) => {
          const data = d.data()
          const roleOrExpertise =
            (data.advisoryRole || []).length > 0 ? data.advisoryRole[0] : (data.functionalExpertise || [])[0]
          serviceByAppId[d.id] = formatLabel(roleOrExpertise?.trim() || "") || "Advisory Request"
        })

        const links = {}
        matchSnap.forEach((d) => {
          const data = d.data()
          const advisorId = data.advisorId
          const appFullId = data.applicationId
          if (!advisorId || !appFullId) return
          // An advisor matched under more than one application keeps the most
          // recent link; the others stay reachable through the filter.
          const stamp = data.createdAt?.toMillis?.() || 0
          const existing = links[advisorId]
          if (existing && existing.stamp > stamp) return
          links[advisorId] = {
            stamp,
            applicationFullId: appFullId,
            applicationId: appFullId.slice(-8).toUpperCase(),
            requestedService: serviceByAppId[appFullId] || "-",
          }
        })

        if (!cancelled) setApplicationsByAdvisor(links)
      } catch (error) {
        console.error("Failed to load application links:", error)
      }
    }

    loadApplicationLinks()
    return () => {
      cancelled = true
    }
  }, [effectiveUserId])

  /* ─── Advisors ──────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!authResolved) return
    if (!effectiveUserId) {
      setLoading(false)
      return
    }

    let cancelled = false

    const fetchAdvisors = async () => {
      setLoading(true)
      try {
        const [snapshot, smeDoc, advisoryApp] = await Promise.all([
          getDocs(collection(db, "advisorProfiles")),
          getDoc(doc(db, "universalProfiles", effectiveUserId)),
          getDoc(doc(db, "advisoryApplications", effectiveUserId)),
        ])

        const profileData = {
          ...(smeDoc.exists() ? smeDoc.data() : {}),
          advisoryNeedsAssessment: advisoryApp.exists() ? advisoryApp.data().advisoryNeedsAssessment || {} : {},
        }

        const mapped = snapshot.docs
          .filter((d) => d.id !== effectiveUserId)
          .map((docSnap) => {
            const data = docSnap.data()
            const result = calculateAdvisorMatch(profileData, data)
            return { ...mapAdvisor(data, docSnap.id), matchPercentage: result.score, matchBreakdown: result.breakdown }
          })
          .map((row) => {
            const link = applicationsByAdvisor[row.id]
            return link
              ? {
                  ...row,
                  applicationId: link.applicationId,
                  applicationFullId: link.applicationFullId,
                  requestedService: link.requestedService,
                }
              : row
          })

        mapped.sort((a, b) => b.matchPercentage - a.matchPercentage)
        if (!cancelled) setAdvisors(mapped)
      } catch (error) {
        console.error("Error fetching advisors:", error)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchAdvisors()
    return () => {
      cancelled = true
    }
    // onCountChange deliberately not a dependency — an inline arrow from the
    // parent would re-trigger the whole fetch on every render.
  }, [authResolved, effectiveUserId, applicationsByAdvisor])

  /* ─── Popups ────────────────────────────────────────────────────────── */
  const openPopup = (type, advisor, rect) => {
    let popupWidth
    let popupHeight
    switch (type) {
      case "match":
      case "verification":
        popupWidth = 380
        popupHeight = 460
        break
      case "quickActions":
        popupWidth = 224
        popupHeight = 340
        break
      default:
        popupWidth = 320
        popupHeight = 320
    }

    let x = rect.left + rect.width / 2 - popupWidth / 2
    let y = rect.bottom + 8

    if (x + popupWidth > window.innerWidth - 20) x = window.innerWidth - popupWidth - 20
    if (x < 20) x = 20
    if (y + popupHeight > window.innerHeight - 20) y = rect.top - popupHeight - 8
    if (y < 20) y = 20

    setActivePopup({ type, advisor, position: { x, y }, rect })
  }

  const openPopupFromEvent = (type, advisor, event) => {
    event.stopPropagation()
    openPopup(type, advisor, event.currentTarget.getBoundingClientRect())
  }

  const closePopup = () => setActivePopup(null)
  const [workDialog, setWorkDialog] = useState(null) // { kind: "connect" | "confirm", advisor }

  const handleViewDetails = (advisor) => {
    setDetailsAdvisor(advisor)
    setActivePopup(null)
  }

  /* ─── Connect ───────────────────────────────────────────────────────── */
  const handleConnect = async (advisor, { need = "", startWhen = "" } = {}) => {
    const user = auth.currentUser
    if (!user) {
      toast("error", "Please log in to connect.")
      return false
    }

    const smeUserId = effectiveUserId
    const advisorUserId = advisor.id
    setConnectingId(advisor.id)

    try {
      const smeDoc = await getDoc(doc(db, "universalProfiles", smeUserId))
      const smeData = smeDoc.exists() ? smeDoc.data() : {}
      const smeName = smeData.entityOverview?.registeredName || "A Small Business"

      const matchData = {
        advisorId: advisorUserId,
        smeId: smeUserId,
        submittedBy: user.uid,
        submittedByRole: userRole,
        createdAt: serverTimestamp(),
        status: "Contacted",
        matchPercentage: advisor.matchPercentage || 0,
        advisorName: advisor.name,
        advisorSector: advisor.sectorExperience,
        advisorEngagementModel: advisor.engagementModel,
        smeName,
        smeLocation: smeData.entityOverview?.location || "",
        smeSector: (smeData.entityOverview?.economicSectors || []).join(", "),
        smeStage: smeData.applicationOverview?.fundingStage || "",
        // What they need, in their own words, so the advisor can answer properly.
        smeSupport: need,
        smeStartWhen: startWhen,
        // Responsiveness measurement needs both ends of the gap.
        smeActedAt: serverTimestamp(),
        firstRespondedAt: null,
        // Carry the application through so the advisor's side can show which
        // request they were approached for.
        ...(advisor.applicationFullId ? { applicationId: advisor.applicationFullId } : {}),
      }

      await Promise.all([
        setDoc(doc(db, SME_ADVISOR_COLLECTION, smeAdvisorId(smeUserId, advisorUserId)), {
          ...matchData,
          viewType: "sme",
        }),
        setDoc(doc(db, ADVISOR_SME_COLLECTION, advisorSmeId(advisorUserId, smeUserId)), {
          ...matchData,
          viewType: "advisor",
        }),
      ])

      setStatuses((prev) => ({ ...prev, [advisor.id]: { status: "Contacted", dateMatched: new Date() } }))

      // `addDoc` was called here but never imported, so every Connect threw a
      // ReferenceError after the writes landed — the record saved, no message
      // sent, and the catch showed a failure toast on a partial success.
      const applicationId = smeAdvisorId(smeUserId, advisorUserId)

      try {
        await Promise.all([
          addDoc(collection(db, "messages"), {
            to: advisorUserId,
            toName: advisor.name,
            from: user.uid,
            fromName: smeName,
            subject: `New advisory connection request from ${smeName}`,
            content:
              `Dear ${advisor.name},\n\n${smeName} has requested to connect with you for advisory services.\n\n` +
              (need ? `What they need: ${need}\n${startWhen ? `When they'd like to start: ${startWhen}\n` : ""}\n` : "") +
              `Business details:\n- Name: ${smeName}\n- Location: ${matchData.smeLocation || "Not specified"}\n` +
              `- Sector: ${matchData.smeSector || "Not specified"}\n- Stage: ${matchData.smeStage || "Not specified"}\n\n` +
              `Your expertise in ${advisor.sectorExperience || "your sector"} aligns with their needs.\n\n` +
              `Log in to BIG Marketplace Africa to view the full details and respond.\n\nBest regards,\nBIG Marketplace Africa`,
            date: new Date().toISOString(),
            read: false,
            type: "inbox",
            applicationId,
            linkTo: "/advisor-dashboard",
          }),
          addDoc(collection(db, "messages"), {
            to: user.uid,
            toName: smeName,
            from: user.uid,
            fromName: "BIG Marketplace",
            subject: `Connection request sent to ${advisor.name}`,
            content:
              `Dear ${smeName},\n\nYour connection request to ${advisor.name} has been sent.\n\n` +
              `- Advisor: ${advisor.name}\n- Sector: ${advisor.sectorExperience || "Not specified"}\n` +
              `- Compensation model: ${advisor.engagementModel || "Not specified"}\n\n` +
              `You'll be notified when ${advisor.name} responds.\n\nBest regards,\nBIG Marketplace Africa`,
            date: new Date().toISOString(),
            read: false,
            type: "inbox",
            applicationId,
            linkTo: "/requests/advisors",
          }),
        ])
      } catch (messageError) {
        // Messaging failing must not report the connection itself as failed.
        console.error("Connection saved but in-app messages failed:", messageError)
      }

      window.dispatchEvent(
        new CustomEvent("newNotification", {
          detail: {
            message: `Connection request sent to ${advisor.name}`,
            type: "success",
            timestamp: new Date().toISOString(),
          },
          bubbles: true,
        }),
      )

      toast("success", `Connection request sent to ${advisor.name}`)
      if (onConnectionRequested) onConnectionRequested(advisor)
      return true
    } catch (error) {
      console.error("Error connecting with advisor:", error)
      toast("error", "Failed to send connection request.", 4000)
      return false
    } finally {
      setConnectingId(null)
    }
  }

  /* Withdrawing closes the request on both copies, so the advisor sees it too.
     Only the fields an SME/NGO may change are written; anything else is refused. */
  const handleWithdraw = async (advisor) => {
    if (!auth.currentUser || !effectiveUserId) return
    if (isCompanyMember && !["owner", "admin", "manager"].includes(userRole)) {
      toast("warning", "You don't have permission to update advisor statuses.", 4000)
      return
    }
    setConnectingId(advisor.id)
    try {
      const change = { status: "Declined", updatedAt: serverTimestamp(), smeActedAt: serverTimestamp(), lastActivity: new Date().toISOString() }
      const batch = writeBatch(db)
      batch.update(doc(db, SME_ADVISOR_COLLECTION, smeAdvisorId(effectiveUserId, advisor.id)), change)
      batch.update(doc(db, ADVISOR_SME_COLLECTION, advisorSmeId(advisor.id, effectiveUserId)), change)
      await batch.commit()
      toast("success", `Your request to ${advisor.name} is withdrawn.`)
    } catch (error) {
      console.error("Failed to withdraw the advisor request:", error)
      toast("error", "Could not withdraw the request. Refresh the page and try again.", 4000)
    } finally {
      setConnectingId(null)
    }
  }

  /* Both sides confirm: this records the business's half. The second one makes
     the work Engaged. */
  const handleConfirm = async (advisor) => {
    const user = auth.currentUser
    if (!user || !effectiveUserId) return false
    try {
      const { engaged } = await confirmWork({ advisorId: advisor.id, smeId: effectiveUserId, by: "sme" })
      try {
        const smeDoc = await getDoc(doc(db, "universalProfiles", effectiveUserId))
        const smeName = (smeDoc.exists() && smeDoc.data().entityOverview?.registeredName) || "Your SME/NGO"
        await addDoc(collection(db, "messages"), {
          to: advisor.id,
          toName: advisor.name,
          from: user.uid,
          fromName: smeName,
          subject: engaged ? `Work confirmed: ${smeName}` : `${smeName} has confirmed the work`,
          content: engaged
            ? `${smeName} has confirmed too, so the work is on. You'll find them in My Clients, and they can now see your phone and email.`
            : `${smeName} has confirmed the work. Open My Requests and choose Confirm the work to get started.`,
          date: new Date().toISOString(),
          read: false,
          type: "inbox",
          applicationId: advisorSmeId(advisor.id, effectiveUserId),
          linkTo: engaged ? "/advisor-cohorts" : "/advisor-dashboard",
        })
      } catch (messageError) {
        console.error("Work confirmed but the message wasn't sent:", messageError)
      }
      toast("success", engaged ? `You and ${advisor.name} have both confirmed. Their phone and email are on their profile, under Contact.` : `You've confirmed. The work starts once ${advisor.name} confirms too.`, 6000)
      return true
    } catch (error) {
      console.error("Confirming the work failed:", error)
      return false
    }
  }

  // Applying and confirming are the only stage changes this side can make; both open a dialog first.
  const runRowAction = (advisor, action) => {
    if (!["connect", "confirm"].includes(action.kind)) return
    if (isCompanyMember && !["owner", "admin"].includes(userRole)) {
      toast("warning", action.kind === "connect" ? "Only company owners and admins can connect with advisors." : "Only company owners and admins can confirm work.", 4000)
      return
    }
    setWorkDialog({ kind: action.kind, advisor })
  }

  const statusOf = useCallback((advisor) => normalizeAdvisorStatus(statuses[advisor.id]?.status), [statuses])

  /* ─── Filtering + sorting ───────────────────────────────────────────────
     Split in two on purpose. `preStageAdvisors` applies every filter except
     the pipeline stage; that list is what gets broadcast, so a card reading 8
     and the table showing 8 are the same 8 rows. Applying the stage filter
     before broadcasting would collapse every other card to zero the moment
     you pressed one. ──────────────────────────────────────────────────── */
  const preStageAdvisors = useMemo(
    () =>
      advisors.filter((a) => {
        // Arriving from a request's matches narrows to that request; "View all matches" clears it.
        if (activeApplicationFilter && a.applicationFullId !== activeApplicationFilter) return false
        if (hiddenMatches[a.id]) return false
        if (hasTooManyMissingFields(a)) return false
        if (showSavedOnly && !savedMatches[a.id]) return false
        if (filters?.search && !a.name.toLowerCase().includes(filters.search.toLowerCase())) return false
        if (a.matchPercentage < matchRange[0] || a.matchPercentage > matchRange[1]) return false
        return true
      }),
    [advisors, matchRange, hiddenMatches, filters, showSavedOnly, savedMatches, activeApplicationFilter],
  )

  /* Every advisor the pipeline should count, each with its resolved status.
     New Match has no stored record, so the pipeline cannot work this out on
     its own — it would have to infer it from a total. */
  useEffect(() => {
    if (typeof window === "undefined") return
    const payload = preStageAdvisors.map((a) => ({ id: a.id, name: a.name, status: statusOf(a) }))
    const emit = () => window.dispatchEvent(new CustomEvent(ADVISOR_ROWS_EVENT, { detail: payload }))
    emit()
    window.addEventListener(ADVISOR_ROWS_REQUEST_EVENT, emit)
    return () => window.removeEventListener(ADVISOR_ROWS_REQUEST_EVENT, emit)
  }, [preStageAdvisors, statusOf])

  const filteredAdvisors = useMemo(
    () => (activeStageFilter ? preStageAdvisors.filter((a) => statusOf(a) === activeStageFilter) : preStageAdvisors),
    [preStageAdvisors, activeStageFilter, statusOf],
  )

  useEffect(() => {
    if (onCountChange) onCountChange(filteredAdvisors.length)
  }, [filteredAdvisors, onCountChange])

  const matchRangeLabel = describeMatchRange(matchRange)
  const tableCellStyle = { fontSize: 14, color: "#372C27", lineHeight: 1.35 }

  /* ─── Cells ─────────────────────────────────────────────────────────── */
  const renderCell = (key, a) => {
    const style = tableCellStyle
    const status = statusOf(a)

    switch (key) {
      case "requestedService":
        return (
          <td key={key} style={style}>
            <TruncatedText text={a.requestedService} maxLength={28} />
          </td>
        )

      case "match":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <div className="flex flex-col items-center gap-1 w-full">
              <div className="flex items-center gap-1">
                <span
                  className="text-xs font-semibold"
                  style={{ color: a.matchPercentage > 75 ? "#48BB78" : a.matchPercentage > 50 ? "#D69E2E" : "#E53E3E" }}
                >
                  {a.matchPercentage}%
                </span>
                {/* Spec: "Why this match?" sits beside Match %, not in Action */}
                <button
                  onClick={(e) => openPopupFromEvent("match", a, e)}
                  title="Why this match?"
                  aria-label="Why this match?"
                  className="text-[#9E6E3C] hover:text-[#372C27]"
                >
                  <HelpCircle size={13} />
                </button>
              </div>
              <div className="w-full h-1.5 bg-[#E4E4E4] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max(0, Math.min(100, a.matchPercentage))}%`,
                    backgroundColor: a.matchPercentage > 75 ? "#48BB78" : a.matchPercentage > 50 ? "#F6AD55" : "#F56565",
                  }}
                />
              </div>
            </div>
          </td>
        )

      /* Just the tier. The sentence that used to fill its own Status Summary
         column is identical for every advisor at a given tier, so it lives in
         the popup instead — same interaction as Match %. */
      case "verification": {
        const v = getVerificationStyle(a.verification)
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <button
              onClick={(e) => openPopupFromEvent("verification", a, e)}
              title={`${a.verificationLabel} — click for the full breakdown`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap hover:brightness-95"
              style={{ backgroundColor: v.bg, color: v.color }}
            >
              <span>{a.verificationBadge}</span>
              {a.verification}
              <Info size={11} className="opacity-60" />
            </button>
          </td>
        )
      }

      case "roleExpertise":
        return (
          <td key={key} style={style}>
            <div className="leading-snug">
              <div className="text-[#372C27]">
                <TruncatedText text={a.headline} maxLength={26} />
              </div>
              {(a.advisorRole !== "" || a.functionalExpertise !== "") && (
                <div className="text-[10px] text-[#6B6B6B] mt-0.5">
                  {[a.advisorRole, a.functionalExpertise].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
          </td>
        )

      case "sectorExperience":
        return (
          <td key={key} style={style}>
            <TruncatedText text={a.sectorExperience} maxLength={28} />
          </td>
        )

      case "engagementModel":
        return (
          <td key={key} style={style}>
            {a.engagementModel && a.engagementModel !== "Not specified" ? (
              <span className="inline-block px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-medium">
                {a.engagementModel}
              </span>
            ) : (
              <span className="text-[#6B6B6B] text-xs">-</span>
            )}
          </td>
        )

      case "availability":
        return (
          <td key={key} style={style}>
            <span className="text-xs">{a.availability}</span>
          </td>
        )

      case "status": {
        const s = getStatusStyle(status)
        return (
          <td key={key} style={style}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: s.color, color: s.textColor }}
            >
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.textColor }} />
              {status}
            </span>
          </td>
        )
      }

      case "dateMatched":
        return (
          <td key={key} style={style}>
            {statuses[a.id]?.dateMatched ? (
              new Date(statuses[a.id].dateMatched?.toDate?.() || statuses[a.id].dateMatched).toLocaleDateString("en-ZA", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })
            ) : (
              <span className="text-[#6B6B6B] text-xs">-</span>
            )}
          </td>
        )

      default:
        return (
          <td key={key} style={style}>
            <TruncatedText text={a[key]} maxLength={28} />
          </td>
        )
    }
  }

  if (loading) {
    return <div className="p-10 text-center text-[#754A2D] text-sm">Loading advisors...</div>
  }

  /* Every filter popover is driven by this one list, so adding a column means
     adding one row here rather than a new JSX block. */

  /* ═══════════════════════════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════════════════════════ */
  /* Smart Table columns: advisor (pinned), then the table's own default columns; the rest under Columns. */
  const cellOf = (key) => (row) => renderCell(key, row)?.props?.children ?? null
  const SORT = {
    match: (r) => r.matchPercentage || 0,
    verification: (r) => r.verificationScore || 0,
    roleExpertise: (r) => r.headline,
    status: (r) => statusOf(r),
    yearsExperience: (r) => Number.parseFloat(r.yearsExperience) || null,
    dateMatched: (r) => new Date(statuses[r.id]?.dateMatched?.toDate?.() || statuses[r.id]?.dateMatched || 0).getTime() || null,
  }
  const RENDER = {
    match: (row) => {
      const m = Math.max(0, Math.min(100, row.matchPercentage || 0))
      const c = m >= 75 ? "#2E7D5B" : m >= 50 ? "#2F7A8C" : "#6B6B6B"
      return (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <strong style={{ color: c, fontSize: 15, minWidth: 38 }}>{m}%</strong>
          <span aria-hidden="true" style={{ width: 54, height: 6, borderRadius: 3, background: "#EEECE7", overflow: "hidden" }}><span style={{ display: "block", width: `${m}%`, height: "100%", background: c }} /></span>
          <button type="button" onClick={(e) => openPopupFromEvent("match", row, e)} aria-label="Why this match?" title="Why this match?"
            style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><HelpCircle size={14} /></button>
        </span>
      )
    },
    status: (row) => { const st = statusOf(row); const c = getStatusStyle(st); return <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, background: c.color, color: c.textColor, whiteSpace: "nowrap" }}>{st}</span> },
  }
  const smartColumns = [
    { key: "advisor", label: "Advisor", width: 240, pinned: true, wrap: true, sortValue: (a) => a.name, exportValue: (a) => a.name,
      render: (a) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <strong style={{ color: "#1C1C1C", fontWeight: 600 }}>{a.name}</strong>
          <button type="button" onClick={() => handleViewDetails(a)} aria-label={`View profile for ${a.name}`} title="View profile"
            style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><Eye size={14} /></button>
        </span>
      ) },
    ...Object.keys(COLUMN_DEFS).map((key) => ({
      key,
      label: COLUMN_DEFS[key].label,
      width: COLUMN_DEFS[key].width,
      defaultVisible: COLUMN_DEFS[key].visible !== false,
      hint: COLUMN_DEFS[key].tooltip,
      wrap: !["match", "status"].includes(key),
      filter: ["status", "verification", "engagementModel", "availability", "location", "workPreference"].includes(key) ? "options" : undefined,
      sortValue: SORT[key] || ((r) => r[key]),
      exportValue: SORT[key] || ((r) => (Array.isArray(r[key]) ? r[key].join(", ") : r[key])),
      render: RENDER[key] || cellOf(key),
    })),
  ]

  return (
    <div style={{ width: "100%", maxWidth: "100vw", overflowX: "hidden" }}>
      {isCompanyMember && (
        <div
          className="rounded-xl mb-6 p-4 shadow-md"
          style={{
            backgroundColor: userRole === "viewer" ? "#FFF1DC" : "#e0f2fe",
            border: `2px solid ${userRole === "viewer" ? "#B86E00" : "#0369a1"}`,
          }}
        >
          <div className="flex items-center gap-3 mb-2">
            <span className="text-2xl">🤝</span>
            <h3 className="m-0 font-bold text-lg" style={{ color: userRole === "viewer" ? "#B86E00" : "#0369a1" }}>
              Company Advisor Connections — Role: {userRole?.toUpperCase()}
            </h3>
          </div>
          <p className="m-0 text-sm leading-relaxed text-[#4a5568]">
            {userRole === "owner" && "You can view and manage all company advisor connections."}
            {userRole === "admin" && "You can view and connect with advisors for the company."}
            {userRole === "manager" && "You can view advisor connections and track their progress."}
            {userRole === "employee" && "You can view company advisor connections."}
            {userRole === "viewer" && "You have read-only access to company advisor connections."}
          </p>
        </div>
      )}

      {/* Inline banner, same as the SME and intern tables */}
      {notification && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium border mb-3 ${
            notification.type === "success"
              ? "bg-green-50 text-green-800 border-green-200"
              : notification.type === "warning"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : notification.type === "info"
                  ? "bg-[#F6F5F2] text-[#372C27] border-[#E4E4E4]"
                  : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span>{notification.message}</span>
            <button onClick={() => setNotification(null)} className="ml-2 text-current opacity-50 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <SmartTable
        id="requests.advisorMatches"
        title="Advisor matches"
        columns={smartColumns}
        rows={filteredAdvisors}
        loading={loading}
        defaultSort={[{ key: "match", dir: "desc" }]}
        search={{ placeholder: "Search advisors", text: (a) => [a.name, a.headline, a.advisorRole, a.functionalExpertise, a.sectorExperience].join(" ") }}
        exportName="Advisor matches"
        rowActionsLabel=""
        rowActionsWidth={280}
        rowActions={(a) => {
          const action = getRowActions(statusOf(a))
          const isSaved = !!savedMatches[a.id]
          const confirmed = action.kind === "confirm" && !!statuses[a.id]?.smeConfirmedAt
          const canApply = action.kind === "connect" || (action.kind === "confirm" && !confirmed)
          const isAwaiting = action.kind === "await"
          const busy = connectingId === a.id
          return (
            <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              {canApply ? (
                <button type="button" onClick={() => runRowAction(a, action)} disabled={busy} title={action.kind === "connect" ? `Apply to ${a.name}` : `Confirm the work with ${a.name}`}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: "#372C27", color: "#FFFFFF" }}>
                  {!busy && <ArrowRight size={13} />}{busy ? "Sending…" : action.label}
                </button>
              ) : (
                <span title={confirmed ? `You've confirmed. Waiting for ${a.name} to confirm too` : isAwaiting ? `Waiting on ${a.name} to move you to ${action.next}` : action.label}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, fontSize: 13, fontWeight: 600, background: "#F6F5F2", color: "#6B6B6B", border: "1px dashed #E4E4E4" }}>
                  {(isAwaiting || confirmed) && <Clock size={12} />}{confirmed ? "You confirmed" : isAwaiting ? `Next: ${action.label}` : action.label}
                </span>
              )}
              <button type="button" onClick={() => toggleSaved(a)} aria-pressed={isSaved} aria-label={isSaved ? "Remove from saved" : "Save"} title={isSaved ? "Remove from saved" : "Save"}
                style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", display: "grid", placeItems: "center", cursor: "pointer", color: isSaved ? "#9E6E3C" : "#6B6B6B" }}>
                <Bookmark size={14} fill={isSaved ? "#9E6E3C" : "none"} />
              </button>
              <button type="button" onClick={(e) => openPopupFromEvent("quickActions", a, e)} aria-label="More actions" title="More actions"
                style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", display: "grid", placeItems: "center", cursor: "pointer", color: "#372C27" }}>
                <MoreVertical size={14} />
              </button>
            </div>
          )
        }}
        toolbarExtra={
          <>
            {activeApplicationFilter && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}>
                <Hash size={13} /> Request {activeApplicationFilter.slice(-8).toUpperCase()} ({filteredAdvisors.length})
                <button type="button" onClick={clearApplicationFilter} style={{ marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#372C27", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>View all matches</button>
              </span>
            )}
            {matchRangeLabel && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}>
                <Target size={13} /> Match {matchRangeLabel} ({filteredAdvisors.length})
                <button type="button" onClick={clearMatchRange} style={{ marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#372C27", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Show all scores</button>
              </span>
            )}
            {activeStageFilter && <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}><Target size={13} /> Stage: {activeStageFilter}</span>}
            {(showSavedOnly || savedCount > 0) && (
              <button type="button" onClick={() => setShowSavedOnly((v) => !v)} aria-pressed={showSavedOnly}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                  border: `1px solid ${showSavedOnly ? "#9E6E3C" : "#E4E4E4"}`, background: showSavedOnly ? "#9E6E3C" : "#FFFFFF", color: showSavedOnly ? "#FFFFFF" : "#1C1C1C" }}>
                <Bookmark size={13} fill={showSavedOnly ? "#FFFFFF" : "none"} /> Saved ({savedCount})
              </button>
            )}
          </>
        }
        empty={
          <div style={{ display: "grid", gap: 6, justifyItems: "center" }}>
            <strong style={{ color: "#1C1C1C" }}>{advisors.length === 0 ? "No advisor matches yet" : showSavedOnly ? "Nothing saved yet" : "No advisors in this view"}</strong>
            <span style={{ color: "#6B6B6B" }}>{advisors.length === 0 ? "Submit an advisor request and we'll match it." : "Clear the score band or the request filter to see more."}</span>
          </div>
        }
      />

      {/* ─── Verification popup ─────────────────────────────────────────────
          Replaces the Status Summary column: what the tier means, plus the
          five weighted categories it was scored on. */}
      {activePopup?.type === "verification" && (() => {
        const a = activePopup.advisor
        const v = getVerificationStyle(a.verification)
        return (
          <PopupPortal>
            <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
            <div
              className="fixed z-[1001] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] overflow-hidden"
              style={{
                top: activePopup.position.y,
                left: activePopup.position.x,
                width: "380px",
                maxHeight: "460px",
                overflowY: "auto",
              }}
            >
              <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck size={12} /> Verification
                    </p>
                    <h3 className="text-sm font-bold mt-0.5 truncate max-w-[200px]">{a.name}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-xl font-bold">{a.verificationScore}%</div>
                    <button onClick={closePopup} className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1">
                      <X size={18} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="rounded-xl p-3" style={{ backgroundColor: v.bg }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span>{a.verificationBadge}</span>
                    <span className="text-sm font-bold" style={{ color: v.color }}>
                      {a.verification} — {a.verificationLabel}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed m-0" style={{ color: v.color }}>
                    {a.verificationSummary}
                  </p>
                </div>

                {Object.entries(a.verificationBreakdown || {}).map(([category, data]) => (
                  <div key={category} className="bg-[#F6F5F2] rounded-xl p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-[#372C27]">
                        {VERIFICATION_CATEGORY_LABELS[category] || category}
                      </span>
                      <span className="text-xs font-semibold text-[#754A2D]">
                        {data.score} / {data.max}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E4E4E4] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${(data.score / data.max) * 100}%`, backgroundColor: v.color }}
                      />
                    </div>
                    <div className="text-[10px] text-[#6B6B6B] mt-1">Weight: {Math.round(data.weight * 100)}%</div>
                  </div>
                ))}
              </div>
            </div>
          </PopupPortal>
        )
      })()}

      {/* ─── Quick Actions popup ───────────────────────────────────────── */}
      {activePopup?.type === "quickActions" && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-xl shadow-2xl border border-[#E4E4E4] py-1 overflow-hidden"
            style={{ top: activePopup.position.y, left: activePopup.position.x, width: "224px" }}
          >
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#E4E4E4]">
              <span className="text-xs font-semibold text-[#372C27]">Quick Actions</span>
              <button onClick={closePopup} className="text-[#754A2D] hover:text-[#372C27]">
                <X size={14} />
              </button>
            </div>
            <button
              onClick={() => handleViewDetails(activePopup.advisor)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Eye size={12} /> View Profile
            </button>
            <button
              onClick={() => openPopup("match", activePopup.advisor, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Target size={12} /> Why This Match?
            </button>
            <button
              onClick={() => openPopup("verification", activePopup.advisor, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <ShieldCheck size={12} /> Verification Breakdown
            </button>
            <button
              onClick={() => {
                const target = activePopup.advisor
                closePopup()
                toggleSaved(target)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Bookmark size={12} fill={savedMatches[activePopup.advisor.id] ? "#9E6E3C" : "none"} />
              {savedMatches[activePopup.advisor.id] ? "Remove from Saved" : "Save Match"}
            </button>
            <button
              onClick={() => {
                closePopup()
                setShowSavedOnly(true)
                toast(
                  "info",
                  savedCount > 0
                    ? `Showing your ${savedCount} saved advisor${savedCount === 1 ? "" : "s"}.`
                    : "You haven't saved any advisors yet — use the bookmark on a row.",
                  3000,
                )
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <LayoutGrid size={12} /> View Saved Advisors ({savedCount})
            </button>
            <div className="border-t border-[#E4E4E4] my-1" />
            {/* Hiding is a view preference, not a stage change — the advisor
                owns the pipeline, so no status actions live here. */}
            <button
              onClick={() => {
                const target = activePopup.advisor
                closePopup()
                setHiddenMatches((p) => ({ ...p, [target.id]: true }))
                toast("info", `${target.name} hidden from your matches.`, 2500)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <EyeOff size={12} /> Hide Match
            </button>
            {["Contacted", "Under Review", "Interviewing", "Accepted"].includes(statusOf(activePopup.advisor)) && (
              <button
                onClick={() => {
                  const target = activePopup.advisor
                  closePopup()
                  handleWithdraw(target)
                }}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#D32F2F] hover:bg-[#F6F5F2] text-left"
              >
                <XCircle size={12} /> Withdraw request
              </button>
            )}
          </div>
        </PopupPortal>
      )}

      {/* ─── Why this match? — anchored popover, SME/intern styling ─────── */}
      {activePopup?.type === "match" && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] overflow-hidden"
            style={{
              top: activePopup.position.y,
              left: activePopup.position.x,
              width: "380px",
              maxHeight: "460px",
              overflowY: "auto",
            }}
          >
            <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Why this match?</p>
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[200px]">{activePopup.advisor.name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-xl font-bold">{activePopup.advisor.matchPercentage}%</div>
                  <button onClick={closePopup} className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1">
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2">
              {activePopup.advisor.matchBreakdown ? (
                Object.entries(activePopup.advisor.matchBreakdown).map(([key, c]) => {
                  const color = c.matched ? "#22c55e" : "#ef4444"
                  const smeValue = Array.isArray(c.smeValue)
                    ? c.smeValue.join(", ") || "Not specified"
                    : String(c.smeValue || "Not specified")
                  const advisorValue = Array.isArray(c.advisorValue)
                    ? c.advisorValue.join(", ") || "Not specified"
                    : String(c.advisorValue || "Not specified")
                  return (
                    <div key={key} className="p-3 rounded-lg border border-[#E4E4E4] bg-[#F6F5F2] text-xs">
                      <div className="flex items-center justify-between mb-1.5 gap-2">
                        <span className="font-semibold text-[#372C27]">{CATEGORY_LABEL[key] || formatLabel(key)}</span>
                        <span className="font-bold flex-shrink-0" style={{ color }}>
                          {c.matched ? "Match" : "No match"}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#E4E4E4] rounded-full overflow-hidden mb-2">
                        <div className="h-full rounded-full" style={{ width: c.matched ? "100%" : "0%", backgroundColor: color }} />
                      </div>
                      <div className="text-[11px] text-[#754A2D] leading-relaxed">
                        <div>
                          <span className="font-semibold">Your need:</span> {smeValue}
                        </div>
                        <div className="mt-0.5">
                          <span className="font-semibold">Advisor offers:</span> {advisorValue}
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <p className="text-xs text-[#6B6B6B] text-center py-4">No breakdown available for this advisor yet.</p>
              )}
            </div>
          </div>
        </PopupPortal>
      )}

      {/* ─── Advisor profile pop-up ─────────────────────────────────────────
          AdvisorDetailsModal keys off advisorId / advisorName / finalScore —
          the shape AdvisorMatchesTable passes from smseAdvisoryMatches. This
          table's rows are { id, name, matchPercentage }, so passing the row
          straight through left advisor.advisorId undefined, the profile fetch
          never ran, and every field fell back to undefined. Mapped here rather
          than inside the modal so the Applications page keeps working. */}
      {workDialog?.kind === "connect" && (
        <PopupPortal>
          <AskAdvisorDialog advisor={workDialog.advisor} onClose={() => setWorkDialog(null)}
            onSend={async (ask) => { const ok = await handleConnect(workDialog.advisor, ask); if (ok) setWorkDialog(null); return ok }} />
        </PopupPortal>
      )}
      {workDialog?.kind === "confirm" && (
        <PopupPortal>
          <ConfirmWorkDialog advisor={workDialog.advisor} advisorConfirmed={!!statuses[workDialog.advisor.id]?.advisorConfirmedAt} onClose={() => setWorkDialog(null)}
            onConfirm={async () => { const ok = await handleConfirm(workDialog.advisor); if (ok) setWorkDialog(null); return ok }} />
        </PopupPortal>
      )}

      {mounted && detailsAdvisor && (
        <AdvisorDetailsModal
          advisor={{
            ...detailsAdvisor,
            advisorId: detailsAdvisor.id,
            advisorName: detailsAdvisor.name,
            finalScore: detailsAdvisor.matchPercentage,
          }}
          isOpen
          onClose={() => setDetailsAdvisor(null)}
        />
      )}
    </div>
  )
}

export default AdvisorTable