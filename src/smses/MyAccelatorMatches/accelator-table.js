"use client"

import { annualRevenueRand } from "../../utils/revenueFigures"
import { useState, useEffect, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  X,
  Eye,
  EyeOff,
  CheckCircle,
  MoreVertical,
  ArrowRight,
  Bookmark,
  HelpCircle,
  Gauge,
  Target,
  Layers,
  StickyNote,
  Flag,
} from "lucide-react"
import { collection, getDocs, doc, setDoc, getDoc, serverTimestamp, query, where, limit } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../../firebaseConfig"
import emailjs from "@emailjs/browser"
import { API_KEYS } from "../../API"
import CatalystDetailsModal from "./accelatorDetailsModal"
import SmartTable from "../../components/smartTable/SmartTable"
import { listSupportRows, MIN_SUPPORT_MATCH, stageFit, programmeDeadline, programmeLabel, programmeFocus } from "./supportVisibility"
import { scoreSetupProgramme, isLiveSetupProgramme, setupIntakeClosed, setupNotOpenYet, setupDeadline, setupTypeLabel, setupTypeShort, setupSupportAreas } from "./programmeSetupMatch"
import { ACCELERATOR_ROWS_EVENT, ACCELERATOR_ROWS_REQUEST_EVENT } from "./accelerator-flow-pipeline"
import {
  DEFAULT_STAGES,
  mapStatusToStageId,
  getStageColors,
  getNextStageId,
} from "../../catalyst/CatalystMatches/stageConfig"
import { visibleDocs } from "../../utils/listable"

/* ════════════════════════════════════════════════════════════════════════════
   Application identity.

   There were three conventions in the old file: reads used
   `${catalystId}_${smeId}_${index}` (and `${catalystId}_${smeId}` with no
   index for zero-programme catalysts), the duplicate guard read
   `${smeId}_${catalystId}_${index}`, and the status map keyed rows as
   `${catalystId}_${index}` while a zero-programme row's id was bare
   `catalystId`. The guard could therefore never fire, and zero-programme
   catalysts never showed as applied.

   One helper per collection now, used for every read and every write, and
   the programme index is always present.
   ════════════════════════════════════════════════════════════════════════ */
const rowKey = (catalystId, programIndex = 0) => `${catalystId}::${programIndex}`
const catalystAppId = (catalystId, smeId, programIndex = 0) => `${catalystId}_${smeId}_${programIndex}`
const smeAppId = (smeId, catalystId, programIndex = 0) => `${smeId}_${catalystId}_${programIndex}`

/* ════════════════════════════════════════════════════════════════════════════
   Stage vocabulary — sourced from the shared stageConfig.js the catalyst side
   uses. LEGACY_STATUS_ALIASES resolves records written before the vocabularies
   were unified, so no data migration is needed.
   ════════════════════════════════════════════════════════════════════════ */
const LEGACY_STATUS_ALIASES = {
  Match: "Matched",
  "New Application": "Matched",
  "Application Sent": "Applied",
  "Under Review": "Evaluation",
  "In Review": "Evaluation",
  "Support Approved": "Offer",
  "Term Sheet": "Offer",
  "Active Support": "Admitted",
  Active: "Admitted",
  "Successful Deals": "Admitted",
  "Graduated Successfully": "Admitted",
  "Support Declined": "Declined",
  Decline: "Declined",
  Rejected: "Declined",
}
const normalizeStatus = (status) => LEGACY_STATUS_ALIASES[status] || status

const getStatusMeta = (status) => {
  const normalized = normalizeStatus(status)
  const stageId = mapStatusToStageId(normalized, DEFAULT_STAGES)
  const stage = DEFAULT_STAGES.find((s) => s.id === stageId) || DEFAULT_STAGES[0]
  return { label: status || stage.name, colors: getStageColors(stage.group), stage }
}

const getNextStageName = (currentStatus) => {
  const currentId = mapStatusToStageId(normalizeStatus(currentStatus), DEFAULT_STAGES)
  const nextId = getNextStageId(DEFAULT_STAGES, currentId)
  const stage = DEFAULT_STAGES.find((s) => s.id === nextId)
  return stage ? stage.name : "—"
}

/* ════════════════════════════════════════════════════════════════════════════
   Section 3 — row actions.

   Keyed off the resolved stage *name* rather than its id, because stageConfig
   ids aren't guaranteed stable across custom catalyst setups. One primary
   action per row; everything else lives in the three-dot quick actions popup,
   matching the SME, intern, advisor, funding and customer tables.
   ════════════════════════════════════════════════════════════════════════ */
const getRowActions = (applied, stageName) => {
  if (!applied) return { primary: "Apply", kind: "apply" }
  const name = (stageName || "").toLowerCase()
  if (/declin|withdraw|reject|closed/.test(name)) return { primary: "View Outcome", kind: "view", terminal: true }
  if (/admitted|active|graduat/.test(name)) return { primary: "View Next Steps", kind: "view" }
  if (/offer|term sheet/.test(name)) return { primary: "Respond", kind: "view" }
  if (/due diligence|evaluat|review|screen/.test(name)) return { primary: "View Status", kind: "view" }
  if (/applied|submitted/.test(name)) return { primary: "View Application", kind: "view" }
  return { primary: "View Programme", kind: "view" }
}

/* ════════════════════════════════════════════════════════════════════════════
   Responsiveness (spec section 1).

   Definition: median business days between an eligible SME action and the
   organisation's first meaningful platform response, shown as a human-readable
   range and paired with the percentage of eligible enquiries answered. It is
   explicitly NOT the final programme decision time — which is what the old
   "Speed (Days)" column showed, and that was self-reported by the catalyst
   rather than measured.

   This must be computed across every SME that has contacted the catalyst, so
   it cannot be derived client-side without reading other SMEs' applications.
   It is read from a precomputed aggregate on the catalyst profile:

     catalystProfiles/{id}.responsiveness = {
       medianBusinessDays: number,   // median action -> first response
       answeredPct:        number,   // 0-100, share of eligible enquiries answered
       sampleSize:         number,   // eligible enquiries in the window
       updatedAt:          Timestamp,
     }

   computeResponsiveness() below is the exact calculation a scheduled backend
   job should run. Until that job writes the field, the column renders
   "Not enough data" and no badge appears — which is the behaviour the spec
   asks for below the minimum data threshold.
   ════════════════════════════════════════════════════════════════════════ */
const MIN_RESPONSIVENESS_SAMPLE = 5

const businessDaysBetween = (start, end) => {
  const from = start instanceof Date ? start : new Date(start)
  const to = end instanceof Date ? end : new Date(end)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return null

  let days = 0
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const target = new Date(to.getFullYear(), to.getMonth(), to.getDate())
  while (cursor < target) {
    cursor.setDate(cursor.getDate() + 1)
    const day = cursor.getDay()
    if (day !== 0 && day !== 6) days += 1
  }
  return days
}

/* Backend reference implementation. `enquiries` is every eligible SME action
   against one catalyst: { actedAt, firstRespondedAt }. firstRespondedAt must
   be the first *meaningful* platform response — a status move off the entry
   stage, a message, or a document request — never the final decision. */
export const computeResponsiveness = (enquiries = []) => {
  const eligible = enquiries.filter((e) => e.actedAt)
  if (eligible.length === 0) return null

  const answered = eligible.filter((e) => e.firstRespondedAt)
  const spans = answered
    .map((e) => businessDaysBetween(e.actedAt, e.firstRespondedAt))
    .filter((v) => v !== null)
    .sort((a, b) => a - b)

  if (spans.length === 0) {
    return { medianBusinessDays: null, answeredPct: 0, sampleSize: eligible.length }
  }

  const mid = Math.floor(spans.length / 2)
  const median = spans.length % 2 === 0 ? Math.round((spans[mid - 1] + spans[mid]) / 2) : spans[mid]

  return {
    medianBusinessDays: median,
    answeredPct: Math.round((answered.length / eligible.length) * 100),
    sampleSize: eligible.length,
  }
}

const readResponsiveness = (data, formData) => {
  const raw = data?.responsiveness || formData?.responsiveness || null
  if (!raw || typeof raw !== "object") return null
  const sampleSize = Number(raw.sampleSize) || 0
  if (sampleSize < MIN_RESPONSIVENESS_SAMPLE) return { belowThreshold: true, sampleSize }
  return {
    belowThreshold: false,
    medianBusinessDays: Number(raw.medianBusinessDays),
    answeredPct: Number(raw.answeredPct) || 0,
    sampleSize,
  }
}

const formatResponsivenessRange = (medianDays) => {
  if (medianDays === null || medianDays === undefined || Number.isNaN(medianDays)) return null
  if (medianDays <= 1) return "Within 1 day"
  if (medianDays <= 2) return "1–2 days"
  if (medianDays <= 5) return "3–5 days"
  if (medianDays <= 10) return "1–2 weeks"
  if (medianDays <= 20) return "2–4 weeks"
  return "Over 4 weeks"
}



/* ════════════════════════════════════════════════════════════════════════════
   Support Offered — short tags, per spec section D.
   ════════════════════════════════════════════════════════════════════════ */
const SUPPORT_TAGS = [
  { id: "funding", label: "Funding", test: /fund|capital|grant|invest|financ|loan|equity/i },
  { id: "market_access", label: "Market Access", test: /market|customer|buyer|offtake|procure|route.to.market|sales/i },
  { id: "mentoring", label: "Mentoring", test: /mentor|coach|advis|guidance/i },
  { id: "technical", label: "Technical Support", test: /technical|technolog|product|engineer|r&d|innovat|digital/i },
  { id: "training", label: "Training", test: /train|capacity|skill|workshop|learn|educat|develop/i },
  { id: "incubation", label: "Incubation", test: /incubat|accelerat|cohort|workspace|residen/i },
]

const toSupportTags = (...sources) => {
  const haystack = sources
    .flatMap((s) => (Array.isArray(s) ? s : [s]))
    .filter(Boolean)
    .join(" ")
  if (!haystack.trim()) return []
  return SUPPORT_TAGS.filter((tag) => tag.test.test(haystack)).map((tag) => tag.label)
}

/* ════════════════════════════════════════════════════════════════════════════
   Reference data
   ════════════════════════════════════════════════════════════════════════ */



const formatLabel = (value) => {
  if (!value) return ""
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
}

const formatDateValue = (value) => {
  if (!value || value === "-" || value === "unspecified") return null
  if (value?.toDate) return value.toDate().toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value.toString()
  return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
}


const PopupPortal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}


const TruncatedText = ({ text, maxLength = 50 }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text || text === "-" || text === "Not specified" || text === "Various") {
    return <span className="text-[#6B6B6B]">{text || "-"}</span>
  }

  const value = text.toString()
  const shouldTruncate = value.length > maxLength
  const displayText = isExpanded || !shouldTruncate ? value : `${value.slice(0, maxLength)}...`

  return (
    <span className="leading-snug">
      <span className="break-words">{displayText}</span>
      {shouldTruncate && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(!isExpanded)
          }}
          className="ml-1 text-[10px] text-[#9E6E3C] underline hover:text-[#372C27]"
        >
          {isExpanded ? "Less" : "More"}
        </button>
      )}
    </span>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Section D column configuration.

   Programme/Catalyst is the pinned first column and Action the last, so
   neither appears here — but both resize like everything else, via the
   reserved width keys further down. The seven above the divider are the spec
   default view; everything below is a spec "hidden by default" column.

   Widths raised in line with the other match tables — each header carries a
   grip, sort, filter and info control (~72px of chrome), so the old 116–150px
   columns left too little room and the browser broke labels mid-word
   ("MAT CH..", "STA TUS").

   priority drives responsive collapse: 1 survives mobile, <=3 survives
   tablet, everything shows on laptop and up.
   ════════════════════════════════════════════════════════════════════════ */
const COLUMN_DEFS = {
  match: { label: "Match %", align: "center", width: 136, filterType: "match", visible: true, priority: 1, sortable: true, tooltip: "How well this programme fits your organisation across stage, ticket size, geography, sector, instrument, support type, legal entity and revenue. Click the ? for the full breakdown." },
  programmeType: { label: "Programme Type", width: 156, filterType: "programmeType", visible: true, priority: 2, sortable: true, tooltip: "What kind of programme this is — accelerator, incubator, ESD, supplier development and so on." },
  supportOffered: { label: "Support Offered", width: 198, filterType: "supportOffered", visible: true, priority: 3, sortable: false, tooltip: "The kinds of help the programme provides, summarised as tags: funding, market access, mentoring, technical support, training or incubation." },
  duration: { label: "Duration / Start Date", width: 166, filterType: "duration", visible: true, priority: 3, sortable: true, tooltip: "How long the programme runs, and when the next cohort starts if a date has been published." },
  deadline: { label: "Application Deadline", width: 168, filterType: "deadline", visible: true, priority: 2, sortable: true, tooltip: "The closing date for applications. Programmes with no date accept applications on a rolling basis." },
  responsiveness: { label: "Responsiveness", width: 160, filterType: "responsiveness", visible: true, priority: 3, sortable: true, tooltip: "Median business days from an enquiry to this catalyst's first meaningful reply, with the share of enquiries they answer. It measures the first reply, not the final decision." },
  status: { label: "Status", width: 144, filterType: "status", visible: true, priority: 1, sortable: true, tooltip: "Where you stand with this programme, from New Match through Applied and Evaluation to Admitted or Declined." },

  programmeSponsor: { label: "Programme Sponsor", width: 164, filterType: "programmeSponsor", visible: false, priority: 4, sortable: true, tooltip: "The organisation funding or backing the programme, where it differs from the catalyst running it." },
  sectorFocus: { label: "Sector Focus", width: 160, filterType: "sectorFocus", visible: false, priority: 4, sortable: true, tooltip: "The industries this programme accepts SMEs/NGOs from." },
  location: { label: "Location", width: 134, filterType: "location", visible: false, priority: 4, sortable: true, tooltip: "Where the catalyst is based." },
  geographicFocus: { label: "Geographic Focus", width: 156, filterType: "geographicFocus", visible: false, priority: 4, sortable: true, tooltip: "Where the programme can operate — global, regional, or restricted to named countries or provinces. Outside it you can't be admitted even if everything else fits." },
  deliveryFormat: { label: "Delivery Format", width: 148, filterType: "deliveryFormat", visible: false, priority: 4, sortable: true, tooltip: "Whether the programme runs in person, remotely, or as a hybrid." },
  cohortSize: { label: "Cohort Size", width: 130, filterType: "cohortSize", visible: false, priority: 4, sortable: true, tooltip: "How many SMEs/NGOs are taken on per intake." },
  programmeCost: { label: "Programme Cost", width: 152, filterType: "programmeCost", visible: false, priority: 4, sortable: true, tooltip: "What participation costs you, where the programme charges a fee." },
  eligibility: { label: "Eligibility Requirements", width: 182, filterType: "eligibility", visible: false, priority: 4, sortable: false, tooltip: "What an organisation must have or be before this programme will consider it." },
  fundingAvailable: { label: "Funding Available", width: 156, filterType: "fundingAvailable", visible: false, priority: 4, sortable: true, tooltip: "The support amount on offer, or the band between the minimum and maximum." },
  fundingStage: { label: "Funding Stage", width: 144, filterType: "fundingStage", visible: false, priority: 4, sortable: true, tooltip: "The business stages the programme backs — startup, growth, scaling, turnaround or mature." },
  fundingType: { label: "Funding Type", width: 144, filterType: "fundingType", visible: false, priority: 4, sortable: true, tooltip: "What form the support takes — grant, equity, loan, in-kind and so on." },
  servicesOffered: { label: "Services Offered", width: 160, filterType: "servicesOffered", visible: false, priority: 4, sortable: false, tooltip: "The specific services the programme delivers, in the catalyst's own words." },
  reportingRequirements: { label: "Reporting Requirements", width: 182, filterType: "reportingRequirements", visible: false, priority: 4, sortable: false, tooltip: "What you'd have to report back, and how often, once admitted." },
  dateMatched: { label: "Date Matched", width: 144, filterType: null, visible: false, priority: 4, sortable: true, tooltip: "When you applied to this programme. Blank until you do." },
  nextStage: { label: "Next Stage", width: 140, filterType: "nextStage", visible: false, priority: 4, sortable: false, tooltip: "The stage this application moves to next. Derived live from the current status, so it updates as the catalyst advances you." },
}

/* Row-emptiness rule, now checked against the Section D default columns
   rather than the old column set. */
const hasTooManyMissingFields = (accelerator) => {
  const fields = [
    accelerator.programmeType,
    accelerator.durationText,
    accelerator.deadline,
    accelerator.sectorFocus,
    accelerator.geographicFocus,
    accelerator.fundingStage,
    accelerator.fundingAvailable,
    accelerator.servicesOffered,
    accelerator.eligibility,
  ]
  const missing = fields.filter(
    (f) =>
      !f ||
      f === "-" ||
      f === "Not specified" ||
      f === "Various" ||
      f === "unspecified" ||
      f === "Unknown" ||
      f === "N/A",
  ).length
  return missing > 5
}

/* ════════════════════════════════════════════════════════════════════════════
   Component
   ════════════════════════════════════════════════════════════════════════ */
export function AcceleratorTable({ filters, stageFilter, onApplicationSubmitted, onMatchesCountChange }) {
  const [accelerators, setAccelerators] = useState([])
  const [applicationsByRow, setApplicationsByRow] = useState({})
  const [loading, setLoading] = useState(true)
  const [notification, setNotification] = useState(null)
  const [mounted, setMounted] = useState(false)
  const [showCatalystDetails, setShowCatalystDetails] = useState(false)
  const [selectedCatalystDetails, setSelectedCatalystDetails] = useState(null)
  const [applyingRow, setApplyingRow] = useState(null)

  const [savedMatches, setSavedMatches] = useState({})
  const [hiddenMatches, setHiddenMatches] = useState({})
  const [showSavedOnly, setShowSavedOnly] = useState(false)
  // QA SME-07, NGO-05 (23 Dec 2026): weak and closed programmes are hidden until asked for.
  const [showAllProgrammes, setShowAllProgrammes] = useState(false)

  /* Popups — anchored popovers portaled to <body>, same pattern as the other
     match tables. { type, row, position:{x,y}, rect } */
  const [activePopup, setActivePopup] = useState(null)

  /* Sorting, column filters, views and layout live in the BIG Smart Table (Platform QA brief v2, 5). */
  const [isCompanyMember, setIsCompanyMember] = useState(false)
  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [userRole, setUserRole] = useState(null)

  const notify = useCallback((type, message, ms = 3000) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), ms)
  }, [])

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  /* ─── Auth + company membership. Wrapped in onAuthStateChanged so a cold
     load doesn't read auth.currentUser before the session is restored. ─── */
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
        const userDocSnap = await getDoc(doc(db, "users", user.uid))
        if (userDocSnap.exists()) {
          const userData = userDocSnap.data()
          const userCompanyId = userData.companyId
          const userCompanyRole = userData.userRole

          if (userCompanyId) {
            const companyDocSnap = await getDoc(doc(db, "companies", userCompanyId))
            if (companyDocSnap.exists()) {
              const ownerId = companyDocSnap.data().createdBy || companyDocSnap.data().ownerId
              setUserRole(userCompanyRole || "viewer")
              if (ownerId === user.uid) {
                setIsCompanyMember(false)
                setEffectiveUserId(user.uid)
              } else {
                setIsCompanyMember(true)
                setEffectiveUserId(ownerId)
              }
              setAuthResolved(true)
              return
            }
          }
        }
        setIsCompanyMember(false)
        setEffectiveUserId(user.uid)
        setUserRole("owner")
      } catch (error) {
        console.error("Error checking company membership:", error)
        setEffectiveUserId(user.uid)
        setUserRole("owner")
      } finally {
        setAuthResolved(true)
      }
    })

    return () => unsubscribe()
  }, [])

  /* ─── Match scoring (unchanged logic, returns { score, breakdown }) ───── */
  const calculateMatchScore = useCallback((smeData, acceleratorData, program = null) => {
    const totalFields = 8
    let matched = 0

    const breakdown = {
      fundingStage: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      ticketSize: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      geographicFit: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      sectorMatch: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      instrumentFit: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      supportMatch: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      legalEntityFit: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
      revenueThreshold: { score: 0, maxScore: 12.5, matched: false, description: "", details: {} },
    }

    const toArray = (v) => {
      if (v == null) return []
      if (Array.isArray(v)) return v
      return v.toString().split(/[,|/]+/g).map((s) => s.trim()).filter(Boolean)
    }

    const splitSectorTokens = (v) =>
      toArray(v)
        .flatMap((item) => item.split(/[,|/]+/g))
        .flatMap((item) => item.split(/[_/\-\s]+/g))
        .map((s) => s.replace(/\(.*?\)/g, ""))
        .map((s) => s.trim())
        .filter(Boolean)

    const canon = (s) => s.toLowerCase().replace(/[^a-z]/g, "")

    const SECTOR_ALIASES = {
      it: "informationtechnology",
      ict: "informationtechnology",
      informationtechnology: "informationtechnology",
      technology: "informationtechnology",
      software: "informationtechnology",
      agri: "agriculture",
      agriculture: "agriculture",
      forestry: "forestry",
      fishing: "fishing",
    }

    const COMPOSITE_EXPANSIONS = { agricultureforestryfishing: ["agriculture", "forestry", "fishing"] }
    const mapAlias = (t) => SECTOR_ALIASES[t] || t

    const normalizeSectors = (v) =>
      splitSectorTokens(v)
        .map(canon)
        .map(mapAlias)
        .flatMap((t) => (COMPOSITE_EXPANSIONS[t] ? COMPOSITE_EXPANSIONS[t] : [t]))
        .filter(Boolean)

    const hasOverlap = (a, b) => {
      const A = new Set(normalizeSectors(a))
      for (const t of normalizeSectors(b)) if (A.has(t)) return true
      return false
    }

    const normalizeToken = (s) => s.toString().toLowerCase().trim().replace(/[_\-\s]+/g, "")
    const normalizeList = (v) =>
      toArray(v).flatMap((item) => item.split(/\s*,\s*/)).map(normalizeToken).filter(Boolean)

    const normalize = (val) =>
      Array.isArray(val) ? val.map((v) => v.toLowerCase().trim()) : val?.toLowerCase().trim()

    const cleanCurrency = (value) => {
      if (!value) return 0
      return Number.parseFloat(value.toString().replace(/[^0-9.]/g, "")) || 0
    }

    const cleanString = (input) => {
      if (Array.isArray(input)) {
        return input.map((str) => (typeof str === "string" ? str.replace(/[_-]/g, " ").toLowerCase() : str))
      }
      if (typeof input === "string") return input.replace(/[_-]/g, " ").toLowerCase()
      return input
    }

    const checkGeographicMatch = (smeLocation, acceleratorGeoData) => {
      const smeProvince = normalize(smeData.entityOverview?.province)
      const smeCountry = cleanString(smeData.entityOverview?.location) || "not specified"
      const accelGeoFocus = acceleratorGeoData.geographicFocus || []
      const accelSelectedCountries = cleanString(acceleratorGeoData.selectedCountries) || []
      const accelSelectedProvinces = cleanString(acceleratorGeoData.selectedProvinces) || []

      if (accelGeoFocus.includes("global")) return true
      if (
        accelGeoFocus.includes("regional_emea") ||
        accelGeoFocus.includes("regional_na") ||
        accelGeoFocus.includes("regional_apac")
      )
        return true
      if (accelGeoFocus.includes("country_specific")) {
        return accelSelectedCountries.includes(smeCountry) || accelSelectedCountries.includes(smeLocation)
      }
      if (accelGeoFocus.includes("province_specific")) return accelSelectedProvinces.includes(smeProvince)
      return false
    }

    const programData = program || acceleratorData?.programmeDetails?.programs?.[0] || {}

    // 1. Funding Stage
    const smeStage = smeData.entityOverview?.operationStage
    const { matched: stageMatch, theirs: accelStage } = stageFit(
      smeStage, program, acceleratorData?.generalMatchingPreference?.programStage,
    )
    breakdown.fundingStage.details = { smeValue: smeStage, accelValue: accelStage }
    breakdown.fundingStage.matched = stageMatch
    if (stageMatch) {
      breakdown.fundingStage.score = 12.5
      breakdown.fundingStage.description = `Your ${smeStage} stage aligns with their ${accelStage} focus`
      matched++
    } else {
      breakdown.fundingStage.description = `You're in ${smeStage || "unspecified"} stage, they focus on ${accelStage || "unspecified"}`
    }

    // 2. Ticket Size
    const smeAmountRequested = cleanCurrency(smeData.useOfFunds?.amountRequested)
    const accelMinTicket = cleanCurrency(programData.minimumSupport || 0)
    const accelMaxTicket = cleanCurrency(programData.maximumSupport || 0)
    const ticketMatch = smeAmountRequested >= accelMinTicket && smeAmountRequested <= accelMaxTicket
    breakdown.ticketSize.details = { smeValue: smeAmountRequested, accelValue: `${accelMinTicket}-${accelMaxTicket}` }
    breakdown.ticketSize.matched = ticketMatch
    if (ticketMatch) {
      breakdown.ticketSize.score = 12.5
      breakdown.ticketSize.description = `Your funding need (${smeAmountRequested}) fits their range`
      matched++
    } else {
      breakdown.ticketSize.description = `You need ${smeAmountRequested || "unspecified"}, they offer ${accelMinTicket}-${accelMaxTicket}`
    }

    // 3. Geographic Fit
    const smeLocation = cleanString(smeData.entityOverview?.location)
    const focus = programmeFocus(program, acceleratorData?.generalMatchingPreference || {})
    const accelGeoData = focus.geo
    const geoMatch = checkGeographicMatch(smeLocation, accelGeoData)
    breakdown.geographicFit.details = { smeValue: smeLocation, accelValue: accelGeoData.geographicFocus }
    breakdown.geographicFit.matched = geoMatch
    if (geoMatch) {
      breakdown.geographicFit.score = 12.5
      breakdown.geographicFit.description = `Your location (${smeLocation}) fits their focus areas`
      matched++
    } else {
      breakdown.geographicFit.description = `Your location (${smeLocation}) doesn't align with their focus areas`
    }

    // 4. Sector
    // NGOs choose focus areas, not economic sectors: both count.
    const smeSectors = [smeData.entityOverview?.economicSectors, smeData.entityOverview?.focusAreas].flat().filter(Boolean)
    const accelSectors = focus.sectorFocus
    const sectorMatch = hasOverlap(smeSectors, accelSectors)
    breakdown.sectorMatch.details = {
      smeValue: normalizeSectors(smeSectors).join(", "),
      accelValue: normalizeSectors(accelSectors).join(", "),
    }
    breakdown.sectorMatch.matched = sectorMatch
    if (sectorMatch) {
      breakdown.sectorMatch.score = 12.5
      breakdown.sectorMatch.description = `Sector overlap found`
      matched++
    } else {
      breakdown.sectorMatch.description = `You have [${breakdown.sectorMatch.details.smeValue || "unspecified"}], they focus on [${breakdown.sectorMatch.details.accelValue || "unspecified"}]`
    }

    // 5. Instrument
    const smeInstrumentRaw = smeData.useOfFunds?.fundingInstruments
    const accelInstrumentRaw =
      programData.supportType ||
      acceleratorData?.generalMatchingPreference?.supportFocusSubtype ||
      acceleratorData?.generalMatchingPreference?.supportFocusType
    const instrumentMatch = hasOverlap(smeInstrumentRaw, accelInstrumentRaw)
    breakdown.instrumentFit.details = {
      smeValue: normalizeList(smeInstrumentRaw).join(", "),
      accelValue: normalizeList(accelInstrumentRaw).join(", "),
    }
    breakdown.instrumentFit.matched = instrumentMatch
    if (instrumentMatch) {
      breakdown.instrumentFit.score = 12.5
      breakdown.instrumentFit.description = `Instrument overlap found`
      matched++
    } else {
      breakdown.instrumentFit.description = `You have [${breakdown.instrumentFit.details.smeValue || "unspecified"}], they offer [${breakdown.instrumentFit.details.accelValue || "unspecified"}]`
    }

    // 6. Support
    const smeSupportCategory = smeData.useOfFunds?.additionalSupportFocus
    const smeSupportSubtype = smeData.useOfFunds?.additionalSupportFocusSubtype
    const accelSupportCategory = programData.supportFocusType || acceleratorData?.generalMatchingPreference?.supportFocus
    const accelSupportSubtype =
      programData.supportFocusSubtype || acceleratorData?.generalMatchingPreference?.supportFocusSubtype

    let supportMatchScore = 0
    let supportMatched = false
    let supportDescription = ""

    if (smeSupportSubtype && accelSupportSubtype && smeSupportSubtype === accelSupportSubtype) {
      supportMatchScore = 12.5
      supportMatched = true
      supportDescription = `Your ${smeSupportSubtype} need aligns with their ${accelSupportSubtype} offering`
      matched++
    } else if (smeSupportCategory && accelSupportCategory && smeSupportCategory === accelSupportCategory) {
      supportMatchScore = 6.25
      supportMatched = true
      supportDescription = `Your ${smeSupportCategory} category aligns, but subtypes differ`
    } else {
      supportDescription = `You need ${smeSupportCategory || "unspecified"}, they offer ${accelSupportCategory || "unspecified"}`
    }

    breakdown.supportMatch.details = {
      smeValue: smeSupportSubtype ? `${smeSupportCategory} - ${smeSupportSubtype}` : smeSupportCategory,
      accelValue: accelSupportSubtype ? `${accelSupportCategory} - ${accelSupportSubtype}` : accelSupportCategory,
    }
    breakdown.supportMatch.score = supportMatchScore
    breakdown.supportMatch.matched = supportMatched
    breakdown.supportMatch.description = supportDescription

    // 7. Legal entity
    const smeLegal = smeData.entityOverview?.legalStructure
    const accelLegal = acceleratorData?.generalMatchingPreference?.legalEntityFit
    const legalMatch = normalize(smeLegal) === normalize(accelLegal)
    breakdown.legalEntityFit.details = { smeValue: smeLegal, accelValue: accelLegal }
    breakdown.legalEntityFit.matched = legalMatch
    if (legalMatch) {
      breakdown.legalEntityFit.score = 12.5
      breakdown.legalEntityFit.description = `Both work with ${smeLegal}`
      matched++
    } else {
      breakdown.legalEntityFit.description = `You are ${smeLegal || "unspecified"}, they work with ${accelLegal || "unspecified"}`
    }

    // 8. Revenue threshold
    const smeRevenue = annualRevenueRand(smeData)
    const accelThreshold = cleanCurrency(programData.minimumSupport || "0")
    const revenueMatch = smeRevenue >= accelThreshold
    breakdown.revenueThreshold.details = { smeValue: smeRevenue, accelValue: accelThreshold }
    breakdown.revenueThreshold.matched = revenueMatch
    if (revenueMatch) {
      breakdown.revenueThreshold.score = 12.5
      breakdown.revenueThreshold.description = `Your ${smeRevenue} exceeds their ${accelThreshold} threshold`
      matched++
    } else {
      breakdown.revenueThreshold.description = `Your ${smeRevenue || "unspecified"} is below their ${accelThreshold} requirement`
    }

    return { score: Math.round((matched / totalFields) * 100), breakdown }
  }, [])

  /* ─── Data ────────────────────────────────────────────────────────────── */
  const fetchAccelerators = useCallback(async () => {
    if (!effectiveUserId) return

    setLoading(true)
    try {
      const smeDoc = await getDoc(doc(db, "universalProfiles", effectiveUserId))
      const smeData = smeDoc.exists() ? smeDoc.data() : {}

      /* One scoped query instead of a per-programme getDoc, and instead of
         downloading the entire smeCatalystApplications collection and
         filtering in JS — that read was unscoped and returned every SME's
         applications to this client. */
      const appsSnapshot = await getDocs(
        query(collection(db, "catalystApplications"), where("smeId", "==", effectiveUserId)),
      )
      const appsMap = {}
      appsSnapshot.docs.forEach((d) => {
        const data = d.data()
        appsMap[rowKey(data.catalystId, data.programIndex ?? 0)] = data
      })
      setApplicationsByRow(appsMap)

      const snapshot = await getDocs(collection(db, "catalystProfiles"))

      const rows = visibleDocs(snapshot.docs).flatMap((docSnap) => {
        const catalystId = docSnap.id
        if (catalystId === effectiveUserId) return []

        const data = docSnap.data()

        const sponsorType = data.sponsorType || data.entityOverview?.sponsorType || data.formData?.entityOverview?.sponsorType || ""
        const onboardedBy = data.onboardedBy || data.sponsorName || data.entityOverview?.sponsorName || data.formData?.entityOverview?.sponsorName || ""
        const isCmfOnboarded = sponsorType === "CMF" || !!data.corporateId || (onboardedBy && onboardedBy.includes("_cmf"))
        
        const smeCmfId = smeData.onboardedBy || smeData.entityOverview?.sponsorName || ""
        if (isCmfOnboarded && onboardedBy !== smeCmfId) {
          return []
        }

        const formData = data.formData || {}
        const overview = formData.entityOverview || {}
        const matchPrefs = formData.generalMatchingPreference || {}
        const brief = formData.applicationBrief || {}
        const programs = formData?.programmeDetails?.programs || []
        const responsiveness = readResponsiveness(data, formData)

        const buildRow = (program, index) => {
          // The whole result object used to be assigned here in the
          // zero-programme branch, which rendered as an object child and
          // crashed the table. Both branches now take .score / .breakdown.
          const matchResult = calculateMatchScore(smeData, formData, program)
          const app = appsMap[rowKey(catalystId, index)] || null
          const rawStatus = app?.status || app?.pipelineStage || null

          const programmeName = program?.name || program?.programmeName || null

          return {
            id: rowKey(catalystId, index),
            originalCatalystId: catalystId,
            programIndex: index,
            // Always identify the programme, including for single-programme
            // catalysts — the old label only appended it when programs.length > 1.
            name: overview.registeredName || "Unnamed",
            programmeName,
            displayName: programmeLabel(programmeName, overview.registeredName),

            matchPercentage: matchResult.score,
            matchBreakdown: matchResult.breakdown,

            programmeType:
              program?.programmeType || program?.type || matchPrefs.programmeType || matchPrefs.supportFocus || "-",
            supportTags: toSupportTags(
              program?.supportOffered,
              program?.supportType,
              matchPrefs.supportFocus,
              matchPrefs.supportFocusSubtype,
              program?.servicesOffered,
            ),
            supportOfferedRaw: program?.supportOffered || matchPrefs.supportFocus || "-",
            durationText: program?.duration || program?.programmeDuration || "-",
            startDate: program?.startDate || program?.cohortStartDate || null,
            deadline: programmeDeadline(program, brief),
            responsiveness,

            programmeSponsor: program?.sponsor || overview.parentOrganisation || overview.registeredName || "-",
            sectorFocus: programmeFocus(program, matchPrefs).sectorFocus || "-",
            location: overview.province || "-",
            geographicFocus: programmeFocus(program, matchPrefs).geo.geographicFocus || "-",
            deliveryFormat: program?.deliveryFormat || program?.format || "-",
            cohortSize: program?.cohortSize || program?.numberOfParticipants || "-",
            programmeCost: program?.cost || program?.programmeCost || program?.fee || "-",
            eligibility: program?.eligibility || brief.eligibilityCriteria || "-",
            fundingAvailable:
              program?.budget ||
              (program?.minimumSupport || program?.maximumSupport
                ? `${program?.minimumSupport || "0"} - ${program?.maximumSupport || "0"}`
                : "-"),
            fundingStage: matchPrefs.programStage || "-",
            fundingType: program?.supportType || matchPrefs.supportFocusSubtype || "-",
            servicesOffered: program?.servicesOffered || matchPrefs.supportFocusSubtype || "-",
            reportingRequirements: program?.reportingRequirements || "-",
            dateMatched: app?.createdAt || app?.applicationDate || null,

            applied: !!app,
            status: rawStatus,
            rawFormData: formData,
          }
        }

        // Programme Setup Workspace first (23 Dec 2026): it is where catalysts define programmes today.
        // The older programmeDetails list is only used by catalysts who haven't set any up there.
        // A catalyst that has saved Programme Setup is matched only on its published programmes that set criteria.
        const savedSetup = formData.programmeSetup?.programmes || []
        if (savedSetup.length) {
          return savedSetup.map((p, index) => ({ p, index })).filter(({ p }) => isLiveSetupProgramme(p)).map(({ p, index }) => {
            const result = scoreSetupProgramme(smeData, p)
            const app = appsMap[rowKey(catalystId, index)] || null
            const pb = p.programmeBrief || {}
            const mp = p.matchingPreferences || {}
            const offers = (mp.supportOfferings || []).map((o) => o.subtypeLabel || o.cLabel).filter(Boolean)
            const programmeName = p.programmeName || null
            return {
              id: rowKey(catalystId, index),
              originalCatalystId: catalystId,
              programIndex: index,
              setupProgrammeId: p.id || null,
              name: overview.registeredName || "Unnamed",
              programmeName,
              displayName: programmeLabel(programmeName, overview.registeredName),
              matchPercentage: result.score,
              matchBreakdown: result.breakdown,
              programmeType: setupTypeLabel(p),
              programmeTypeDisplay: setupTypeShort(p),
              // The 5Cs areas first, then any general tags the service names suggest
              supportTags: [...new Set([...setupSupportAreas(p), ...toSupportTags(offers)])],
              supportOfferedRaw: offers.join(", ") || "-",
              durationText: pb.durationNumber ? `${pb.durationNumber} ${pb.durationUnit || ""}`.trim() : "-",
              startDate: null,
              deadline: setupDeadline(p),
              notOpenYet: setupNotOpenYet(p),
              intakeClosed: setupIntakeClosed(p),
              responsiveness,
              programmeSponsor: overview.parentOrganisation || overview.registeredName || "-",
              sectorFocus: mp.sectorFocus?.length ? mp.sectorFocus : "Any sector",
              location: overview.province || "-",
              geographicFocus: mp.geographicScope || "-",
              deliveryFormat: pb.deliveryMode || "-",
              cohortSize: pb.participantCapacity || "-",
              programmeCost: pb.participationCost || "-",
              eligibility: brief.eligibilityCriteria || "-",
              fundingAvailable: "-",
              fundingStage: (mp.acceptedLifecycleStages || []).join(", ") || "-",
              fundingType: offers.join(", ") || "-",
              servicesOffered: offers.join(", ") || "-",
              reportingRequirements: "-",
              dateMatched: app?.createdAt || app?.applicationDate || null,
              applied: !!app,
              status: app?.status || app?.pipelineStage || null,
              rawFormData: formData,
            }
          })
        }

        if (programs.length === 0) return [buildRow(null, 0)]
        return programs.map((program, index) => buildRow(program, index))
      })

      rows.sort((a, b) => (b.matchPercentage || 0) - (a.matchPercentage || 0))
      setAccelerators(rows)
    } catch (err) {
      console.error("Error loading catalyst profiles:", err)
      notify("error", "Failed to load catalyst data.", 4000)
    } finally {
      setLoading(false)
    }
  }, [effectiveUserId, calculateMatchScore, notify])

  useEffect(() => {
    if (!authResolved) return
    if (!effectiveUserId) {
      setLoading(false)
      return
    }
    fetchAccelerators()
  }, [authResolved, effectiveUserId, filters, fetchAccelerators])

  /* ─── Popups ──────────────────────────────────────────────────────────── */
  const openPopup = (type, row, rect) => {
    let popupWidth
    let popupHeight
    switch (type) {
      case "match":
        popupWidth = 400
        popupHeight = 520
        break
      case "quickActions":
        popupWidth = 216
        popupHeight = 300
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

    setActivePopup({ type, row, position: { x, y }, rect })
  }

  const openPopupFromEvent = (type, row, event) => {
    event.stopPropagation()
    openPopup(type, row, event.currentTarget.getBoundingClientRect())
  }

  const closePopup = () => setActivePopup(null)

  /* ─── Actions ─────────────────────────────────────────────────────────── */
  const sendCatalystEmailNotification = async (catalystId, smeData, accelerator) => {
    try {
      const emailjsConfig = {
        serviceId: API_KEYS.SERVICE_ID_MESSAGES,
        templateId: API_KEYS.TEMPLATE_ID_MESSAGES,
        publicKey: API_KEYS.PUBLIC_KEY_ID_MESSAGES,
      }

      if (!window.emailjs) {
        emailjs.init(emailjsConfig.publicKey)
        window.emailjs = emailjs
      }

      let catalystEmail = null
      try {
        const catalystProfileSnap = await getDoc(doc(db, "catalystProfiles", catalystId))
        if (catalystProfileSnap.exists()) {
          const profileData = catalystProfileSnap.data()
          catalystEmail =
            profileData.formData?.contactDetails?.businessEmail ||
            profileData.formData?.contactDetails?.email ||
            profileData.email ||
            profileData.contactEmail
        }
      } catch (fetchError) {
        console.error("Error fetching catalyst email:", fetchError)
      }

      if (!catalystEmail) {
        console.warn("No catalyst email found, skipping notification")
        return false
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(catalystEmail)) throw new Error(`Invalid email format: "${catalystEmail}"`)

      const smeName = smeData.entityOverview?.registeredName || "An SME/NGO"

      let emailMessage = `Dear ${accelerator.name || "Catalyst"} Team,\n\n`
      emailMessage += `You have received a new application from ${smeName}.\n\n`
      emailMessage += `Application Details:\n`
      emailMessage += `- SME/NGO Name: ${smeName}\n`
      emailMessage += `- Programme: ${accelerator.programmeName || "General"}\n`
      emailMessage += `- Location: ${smeData.entityOverview?.location || "Not specified"}\n`
      emailMessage += `- Sector: ${(smeData.entityOverview?.economicSectors || []).join(", ") || "Not specified"}\n`
      emailMessage += `- Funding Stage: ${smeData.entityOverview?.operationStage || "Not specified"}\n`
      emailMessage += `- Funding Required: ${smeData.useOfFunds?.amountRequested || "Not specified"}\n`
      emailMessage += `- Match Score: ${accelerator.matchPercentage || 0}%\n\n`
      emailMessage += `You can review this application in your catalyst dashboard.\n\n`
      emailMessage += `Best regards,\nBIG Marketplace Africa Team`

      await window.emailjs.send(
        emailjsConfig.serviceId,
        emailjsConfig.templateId,
        {
          to_email: catalystEmail,
          subject: `New Application Received from ${smeName}`,
          from_name: "BIG Marketplace Africa",
          date: new Date().toLocaleDateString(),
          message: emailMessage,
          portal_url: `https://www.bigmarketplace.africa/catalyst/applications`,
          has_attachments: "false",
          attachments_count: "0",
        },
        emailjsConfig.publicKey,
      )

      return true
    } catch (emailError) {
      console.error("Catalyst email failed:", emailError)
      return false
    }
  }

  const handleApplyClick = async (accelerator) => {
    setActivePopup(null)
    const user = auth.currentUser
    if (!user) return

    if (isCompanyMember && !["owner", "admin"].includes(userRole)) {
      notify("warning", "Only company owners and admins can submit applications.", 4000)
      return
    }

    const smeUserId = effectiveUserId
    const catalystId = accelerator.originalCatalystId
    const programIndex = accelerator.programIndex ?? 0
    const key = rowKey(catalystId, programIndex)

    setApplyingRow(key)

    try {
      // Read the same document the write below creates. The old guard read
      // a differently-ordered id, so it could never find an existing
      // application and every re-click overwrote the record and re-emailed.
      const catalystDocId = catalystAppId(catalystId, smeUserId, programIndex)
      const existing = await getDoc(doc(db, "catalystApplications", catalystDocId))

      if (existing.exists()) {
        const data = existing.data()
        setApplicationsByRow((prev) => ({ ...prev, [key]: data }))
        setAccelerators((prev) =>
          prev.map((row) =>
            row.id === key ? { ...row, applied: true, status: data.status || data.pipelineStage } : row,
          ),
        )
        notify("info", `You've already applied to ${accelerator.displayName}`)
        return
      }

      const smeDoc = await getDoc(doc(db, "universalProfiles", smeUserId))
      const smeData = smeDoc.exists() ? smeDoc.data() : {}
      const bigDoc = await getDoc(doc(db, "bigEvaluations", smeUserId))
      const bigData = bigDoc.exists() ? bigDoc.data() : {}

      const guarantees = smeData.guarantees || {}
      const entity = smeData.entityOverview || {}
      const funding = smeData.useOfFunds || {}

      const guaranteeGroups = {
        "Forward Contracts (Revenue Guarantees)": [
          "signedCustomerContracts",
          "purchaseOrders",
          "offtakeAgreements",
          "subscriptionRevenue",
        ],
        "Payment of Credit Guarantees": [
          "letterOfGuarantee",
          "thirdPartyGuarantees",
          "factoringAgreements",
          "suretyBonds",
        ],
        "Government or Institutional Support": [
          "governmentContracts",
          "approvedSupplierStatus",
          "incubatorGuarantees",
          "exportCreditGuarantees",
        ],
        "Asset-backed Guarantees": ["liensCollateral", "securedAssets", "retentionGuarantees"],
        "Export Credit or Trade Insurance Cover": ["exportCreditInsurance"],
        "Factoring or Receivables Finance Agreements": ["receivablesFinancing"],
        "Personal or Third-Party Guarantees": ["personalSurety", "corporateGuarantees"],
      }

      const guaranteeSummary = Object.entries(guaranteeGroups)
        .filter(([, keys]) => keys.some((k) => guarantees[k] === "yes"))
        .map(([category]) => category)
        .join(", ")

      const pipelineStage = "Applied"

      const applicationData = {
        catalystId,
        programIndex,
        programmeName: accelerator.programmeName || null,
        smeId: smeUserId,
        submittedBy: user.uid,
        submittedByRole: userRole,
        acceleratorName: accelerator.name,
        location: entity.location || "-",
        sector: (entity.economicSectors || []).join(", ") || "-",
        fundingStage: smeData.applicationOverview?.fundingStage || "-",
        fundingRequired: funding.amountRequested || "-",
        equityOffered: funding.equityType || "",
        guarantees: guaranteeSummary || "-",
        supportRequired: accelerator.supportOfferedRaw || "-",
        servicesRequired: accelerator.servicesOffered || "-",
        applicationDate: new Date().toISOString(),
        matchPercentage: accelerator.matchPercentage || 0,
        status: pipelineStage,
        pipelineStage,
        createdAt: serverTimestamp(),
        // Responsiveness measures the gap between this and the catalyst's
        // first meaningful response, so the backend job needs both.
        smeActedAt: serverTimestamp(),
        firstRespondedAt: null,
        bigScore: bigData.scores?.bigScore || 0,
        compliance: bigData.scores?.compliance || 0,
        fundability: bigData.scores?.fundability || 0,
        legitimacy: bigData.scores?.legitimacy || 0,
        leadership: bigData.scores?.leadership || 0,
        smeName: entity.registeredName || "-",
      }

      await Promise.all([
        setDoc(doc(db, "catalystApplications", catalystDocId), { ...applicationData, viewType: "accelerator" }),
        setDoc(doc(db, "smeCatalystApplications", smeAppId(smeUserId, catalystId, programIndex)), {
          ...applicationData,
          viewType: "sme",
        }),
      ])

      await sendCatalystEmailNotification(catalystId, smeData, accelerator)

      setApplicationsByRow((prev) => ({ ...prev, [key]: applicationData }))
      setAccelerators((prev) =>
        prev.map((row) => (row.id === key ? { ...row, applied: true, status: pipelineStage } : row)),
      )
      notify("success", `Application sent to ${accelerator.displayName}`)

      if (onApplicationSubmitted) onApplicationSubmitted()
    } catch (error) {
      console.error("Failed to submit catalyst application:", error)
      notify("error", "Failed to submit application.", 4000)
    } finally {
      setApplyingRow(null)
    }
  }

  const handleViewClick = async (accelerator) => {
    setActivePopup(null)
    try {
      // Was querying with user.uid, so company members never saw a shared NDA.
      const sharedNDAQuery = query(
        collection(db, "shared_nda"),
        where("catalystId", "==", accelerator.originalCatalystId),
        where("smeId", "==", effectiveUserId),
        where("programIndex", "==", accelerator.programIndex ?? 0),
        limit(1),
      )

      const snapshot = await getDocs(sharedNDAQuery)

      let ndaUrl = null
      let ndaStatus = null
      let ndaSharedDate = null

      if (!snapshot.empty) {
        const ndaData = snapshot.docs[0].data()
        ndaUrl = ndaData.ndaUrl
        ndaStatus = ndaData.status
        ndaSharedDate = ndaData.sharedAt?.toDate?.() || ndaData.sharedAt
      }

      setSelectedCatalystDetails({ ...accelerator, ndaUrl, ndaStatus, ndaSharedDate })
      setShowCatalystDetails(true)
    } catch (error) {
      console.error("Error fetching NDA info:", error)
      setSelectedCatalystDetails(accelerator)
      setShowCatalystDetails(true)
    }
  }

  /* ─── Filtering + sorting ─────────────────────────────────────────────── */
  // The programmes this SME/NGO can see. The pipeline counts exactly these rows (below).
  const listing = useMemo(
    () => listSupportRows(accelerators.filter((a) => !hiddenMatches[a.id] && !hasTooManyMissingFields(a)), { showAll: showAllProgrammes }),
    [accelerators, hiddenMatches, showAllProgrammes],
  )
  useEffect(() => {
    if (typeof window === "undefined") return undefined
    const send = () => window.dispatchEvent(new CustomEvent(ACCELERATOR_ROWS_EVENT, { detail: listing.listed.map((a) => ({ id: a.id, status: a.applied ? a.status : "Matched" })) }))
    send()
    window.addEventListener(ACCELERATOR_ROWS_REQUEST_EVENT, send)
    return () => window.removeEventListener(ACCELERATOR_ROWS_REQUEST_EVENT, send)
  }, [listing])
  const hiddenCount = listing.hiddenWeak + listing.hiddenClosed

  const filteredAccelerators = useMemo(
    () =>
      listing.listed.filter((a) => {
        if (showSavedOnly && !savedMatches[a.id]) return false
        if (stageFilter) {
          if (stageFilter === "matched") {
            if (a.applied) return false
          } else {
            if (!a.applied) return false
            const resolved = mapStatusToStageId(normalizeStatus(a.status), DEFAULT_STAGES)
            if (resolved !== stageFilter) return false
          }
        }
        if (filters?.search && !a.displayName.toLowerCase().includes(filters.search.toLowerCase())) return false
        return true
      }),
    [listing, stageFilter, filters, showSavedOnly, savedMatches],
  )
  const savedCount = Object.values(savedMatches).filter(Boolean).length

  useEffect(() => {
    if (onMatchesCountChange) onMatchesCountChange(filteredAccelerators.length)
  }, [filteredAccelerators, onMatchesCountChange])

  const cellPad = ""
  const cellFont = ""

  /* ─── Cell renderer ───────────────────────────────────────────────────── */
  const renderCell = (key, a) => {
    const stickyStyle = {}
    const cls = `${cellPad} ${cellFont} text-[#372C27] border-r border-b border-[#E4E4E4] align-top`

    switch (key) {
      case "match":
        return (
          <td key={key} className={`${cellPad} text-center border-r border-b border-[#E4E4E4] align-top`} style={stickyStyle}>
            <div className="flex flex-col items-center gap-1 w-full">
              <div className="flex items-center gap-1">
                <span className={`${cellFont} font-semibold text-[#372C27]`}>{a.matchPercentage}%</span>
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
                  className="h-full rounded-full bg-gradient-to-r from-[#48BB78] to-[#68d391]"
                  style={{ width: `${a.matchPercentage}%` }}
                />
              </div>
            </div>
          </td>
        )

      case "programmeType":
        return (
          <td key={key} className={cls} style={stickyStyle}>
            <TruncatedText text={a.programmeTypeDisplay || formatLabel(a.programmeType)} maxLength={28} />
          </td>
        )

      case "supportOffered":
        return (
          <td key={key} className={cls} style={stickyStyle}>
            {a.supportTags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {a.supportTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-medium whitespace-nowrap"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-[#6B6B6B]">-</span>
            )}
          </td>
        )

      case "duration":
        return (
          <td key={key} className={cls} style={stickyStyle}>
            <div className="leading-snug">
              <div>{a.durationText && a.durationText !== "-" ? a.durationText : <span className="text-[#6B6B6B]">-</span>}</div>
              {formatDateValue(a.startDate) && (
                <div className="text-[10px] text-[#6B6B6B] mt-0.5">Starts {formatDateValue(a.startDate)}</div>
              )}
            </div>
          </td>
        )

      case "deadline":
        return (
          <td key={key} className={cls} style={stickyStyle}>
            {formatDateValue(a.deadline) || <span className="text-[#6B6B6B]">Rolling / unspecified</span>}
          </td>
        )

      case "responsiveness": {
        const r = a.responsiveness
        const range = r && !r.belowThreshold ? formatResponsivenessRange(r.medianBusinessDays) : null
        return (
          <td key={key} className={cls} style={stickyStyle}>
            {range ? (
              <div className="leading-snug">
                <div className="flex items-center gap-1">
                  <Gauge size={11} className="text-[#9E6E3C] flex-shrink-0" />
                  <span className="font-medium">{range}</span>
                </div>
                <div className="text-[10px] text-[#6B6B6B] mt-0.5">{r.answeredPct}% of enquiries answered</div>
              </div>
            ) : (
              <span className="text-[10px] text-[#6B6B6B] italic">Not enough data</span>
            )}
          </td>
        )
      }

      case "status": {
        const meta = getStatusMeta(a.applied ? a.status : "Matched")
        return (
          <td key={key} className={`${cellPad} border-r border-b border-[#E4E4E4] align-top`} style={stickyStyle}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: meta.colors.bgColor, color: meta.colors.color }}
            >
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: meta.colors.color }} />
              {a.applied ? meta.label : "New Match"}
            </span>
          </td>
        )
      }

      case "nextStage":
        return (
          <td key={key} className={cls} style={stickyStyle}>
            {/* Derived live from the current status — the old column rendered
                the value frozen at application time, so it went stale as soon
                as the catalyst advanced anything. */}
            <span className="text-xs font-medium">{a.applied ? getNextStageName(a.status) : "Applied"}</span>
          </td>
        )

      case "dateMatched":
        return (
          <td key={key} className={cls} style={stickyStyle}>
            {formatDateValue(a.dateMatched?.toDate?.() || a.dateMatched) || <span className="text-[#6B6B6B]">-</span>}
          </td>
        )

      case "programmeSponsor":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={a.programmeSponsor} maxLength={24} /></td>
      case "sectorFocus":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.sectorFocus)} maxLength={24} /></td>
      case "location":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.location)} maxLength={20} /></td>
      case "geographicFocus":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.geographicFocus)} maxLength={24} /></td>
      case "deliveryFormat":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.deliveryFormat)} maxLength={20} /></td>
      case "cohortSize":
        return <td key={key} className={cls} style={stickyStyle}>{a.cohortSize}</td>
      case "programmeCost":
        return <td key={key} className={cls} style={stickyStyle}>{a.programmeCost}</td>
      case "eligibility":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={a.eligibility} maxLength={40} /></td>
      case "fundingAvailable":
        return <td key={key} className={cls} style={stickyStyle}>{a.fundingAvailable}</td>
      case "fundingStage":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.fundingStage)} maxLength={20} /></td>
      case "fundingType":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.fundingType)} maxLength={20} /></td>
      case "servicesOffered":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={formatLabel(a.servicesOffered)} maxLength={30} /></td>
      case "reportingRequirements":
        return <td key={key} className={cls} style={stickyStyle}><TruncatedText text={a.reportingRequirements} maxLength={40} /></td>

      default:
        return null
    }
  }

  /* Smart Table columns: catalyst (pinned), then the table's own default columns; the rest under Columns. */
  const cellOf = (key) => (row) => renderCell(key, row)?.props?.children ?? null
  const statusText = (r) => (r.applied ? r.status : "Matched")
  const SORT = {
    match: (r) => r.matchPercentage || 0,
    duration: (r) => r.durationText,
    deadline: (r) => new Date(r.deadline).getTime() || null,
    responsiveness: (r) => r.responsiveness?.medianBusinessDays ?? null,
    status: statusText,
    supportOffered: (r) => (Array.isArray(r.supportTags) ? r.supportTags.join(", ") : ""),
    dateMatched: (r) => new Date(r.dateMatched?.toDate?.() || r.dateMatched || 0).getTime() || null,
    nextStage: (r) => (r.applied ? getNextStageName(r.status) : "Applied"),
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
  }
  const smartColumns = [
    { key: "catalyst", label: "Programme", width: 250, pinned: true, wrap: true, sortValue: (a) => a.programmeName || a.name, exportValue: (a) => [a.programmeName, a.name].filter(Boolean).join(" - "),
      render: (a) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
            <strong style={{ color: "#1C1C1C", fontWeight: 600 }}>{a.programmeName || a.name}</strong>
            {a.programmeName && <span style={{ color: "#6B6B6B", fontSize: 12 }}>Run by {a.name}</span>}
          </span>
          <button type="button" onClick={() => handleViewClick(a)} aria-label={`View details for ${a.displayName}`} title="View programme details"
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
      filter: ["programmeType", "status", "sectorFocus", "geographicFocus", "deliveryFormat", "fundingStage", "fundingType"].includes(key) ? "options" : undefined,
      sortValue: SORT[key] || ((r) => (Array.isArray(r[key]) ? r[key].join(", ") : r[key])),
      exportValue: SORT[key] || ((r) => (Array.isArray(r[key]) ? r[key].join(", ") : r[key])),
      render: RENDER[key] || cellOf(key),
    })),
  ]

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8 text-[#9E6E3C]">
        <p>Loading programmes…</p>
      </div>
    )
  }

  /* ═══════════════════════════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════════════════════════ */
  return (
    <>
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
                Company Catalyst Applications — Role: {userRole?.toUpperCase()}
              </h3>
            </div>
            <p className="m-0 text-sm leading-relaxed text-[#4a5568]">
              {userRole === "owner" && "You can view and manage all company catalyst applications."}
              {userRole === "admin" && "You can view and submit catalyst applications for the company."}
              {userRole === "manager" && "You can view catalyst applications and track their progress."}
              {userRole === "employee" && "You can view company catalyst applications."}
              {userRole === "viewer" && "You have read-only access to company catalyst applications."}
            </p>
          </div>
        )}

        {/* Inline banner, same as the other match tables */}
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
          id="requests.supportMatches"
          title="Support programme matches"
          columns={smartColumns}
          rows={filteredAccelerators}
          defaultSort={[{ key: "match", dir: "desc" }]}
          search={{ placeholder: "Search programmes", text: (a) => [a.name, a.programmeName, a.programmeSponsor, formatLabel(a.sectorFocus)].join(" ") }}
          exportName="Support programme matches"
          rowActionsLabel=""
          rowActionsWidth={280}
          rowActions={(a) => {
            const meta = getStatusMeta(a.applied ? a.status : "Matched")
            const actions = !a.applied && a.notOpenYet
              ? { primary: "Not open yet", kind: "view", terminal: true }
              : getRowActions(a.applied, meta.stage?.name)
            const isSaved = !!savedMatches[a.id]
            const isApplying = applyingRow === a.id
            return (
              <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                <button type="button" onClick={() => (actions.kind === "apply" ? handleApplyClick(a) : handleViewClick(a))} disabled={isApplying} title={actions.primary}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                    border: actions.terminal ? "1px solid #E4E4E4" : "none", background: actions.terminal ? "#F6F5F2" : "#372C27", color: actions.terminal ? "#6B6B6B" : "#FFFFFF" }}>
                  {!actions.terminal && !isApplying && <ArrowRight size={13} />}{isApplying ? "Sending…" : actions.primary}
                </button>
                <button type="button" onClick={() => setSavedMatches((p) => ({ ...p, [a.id]: !p[a.id] }))} aria-pressed={isSaved} aria-label={isSaved ? "Remove from saved" : "Save"} title={isSaved ? "Remove from saved" : "Save"}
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
          toolbarExtra={<>
            {(hiddenCount > 0 || showAllProgrammes) && (
              <button type="button" onClick={() => setShowAllProgrammes((v) => !v)} aria-pressed={showAllProgrammes}
                title={`Hidden: matches under ${MIN_SUPPORT_MATCH}% and programmes whose closing date has passed`}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#1C1C1C" }}>
                {showAllProgrammes ? "Hide weak and closed" : `Show ${hiddenCount} weak or closed`}
              </button>
            )}
            {(showSavedOnly || savedCount > 0) && (
              <button type="button" onClick={() => setShowSavedOnly((v) => !v)} aria-pressed={showSavedOnly}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                  border: `1px solid ${showSavedOnly ? "#9E6E3C" : "#E4E4E4"}`, background: showSavedOnly ? "#9E6E3C" : "#FFFFFF", color: showSavedOnly ? "#FFFFFF" : "#1C1C1C" }}>
                <Bookmark size={13} fill={showSavedOnly ? "#FFFFFF" : "none"} /> Saved ({savedCount})
              </button>
            )}
          </>}
          empty={
            <div style={{ display: "grid", gap: 6, justifyItems: "center" }}>
              <strong style={{ color: "#1C1C1C" }}>{accelerators.length === 0 || (listing.listed.length === 0 && !stageFilter) ? "No programme matches yet" : showSavedOnly ? "Nothing saved yet" : "No programmes in this view"}</strong>
              <span style={{ color: "#6B6B6B" }}>{accelerators.length === 0 ? "Complete your profile and we'll match you to support programmes." : listing.listed.length === 0 && !stageFilter ? `None is a ${MIN_SUPPORT_MATCH}% match and open right now. Completing your profile improves your matches.` : "Clear the stage filter to see more."}</span>
            </div>
          }
        />
      </div>

      {/* ─── Quick Actions popup ───────────────────────────────────────── */}
      {activePopup?.type === "quickActions" && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-xl shadow-2xl border border-[#E4E4E4] py-1 overflow-hidden"
            style={{ top: activePopup.position.y, left: activePopup.position.x, width: "216px" }}
          >
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#E4E4E4]">
              <span className="text-xs font-semibold text-[#372C27]">Quick Actions</span>
              <button onClick={closePopup} className="text-[#754A2D] hover:text-[#372C27]">
                <X size={14} />
              </button>
            </div>
            <button
              onClick={() => handleViewClick(activePopup.row)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Eye size={12} /> View Programme
            </button>
            <button
              onClick={() => openPopup("match", activePopup.row, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Target size={12} /> Why This Match?
            </button>
            <button
              onClick={() => openPopup("match", activePopup.row, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <CheckCircle size={12} /> Check Eligibility
            </button>
            <button
              onClick={() => {
                closePopup()
                notify("info", '"Compare" is not wired up yet.', 2500)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Layers size={12} /> Compare
            </button>
            <button
              onClick={() => {
                closePopup()
                notify("info", '"Add Note" is not wired up yet.', 2500)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <StickyNote size={12} /> Add Note
            </button>
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                setHiddenMatches((p) => ({ ...p, [target.id]: true }))
                notify("info", `${target.displayName} hidden from your matches.`)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <EyeOff size={12} /> Hide Match
            </button>
            <button
              onClick={() => {
                closePopup()
                notify("info", '"Report" is not wired up yet.', 2500)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#D32F2F] hover:bg-[#F6F5F2] text-left"
            >
              <Flag size={12} /> Report
            </button>
          </div>
        </PopupPortal>
      )}

      {/* ─── Why this match? — anchored popover ─────────────────────────── */}
      {activePopup?.type === "match" && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] overflow-hidden"
            style={{
              top: activePopup.position.y,
              left: activePopup.position.x,
              width: "400px",
              maxHeight: "520px",
              overflowY: "auto",
            }}
          >
            <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Why this match?</p>
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[220px]">
                    {activePopup.row.programmeName || activePopup.row.name}
                  </h3>
                  {activePopup.row.programmeName && (
                    <p className="text-[11px] text-[#E4E4E4] m-0 truncate max-w-[220px]">{activePopup.row.name}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-xl font-bold">{activePopup.row.matchPercentage || 0}%</div>
                  <button onClick={closePopup} className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1">
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2">
              {activePopup.row.matchBreakdown ? (
                Object.entries(activePopup.row.matchBreakdown).map(([key, breakdown]) => {
                  if (!breakdown || typeof breakdown !== "object") return null
                  const color = breakdown.matched ? "#22c55e" : "#ef4444"
                  const titles = {
                    fundingStage: "Funding Stage Match",
                    ticketSize: "Ticket Size Compatibility",
                    geographicFit: "Geographic Fit",
                    sectorMatch: "Sector Match",
                    instrumentFit: "Instrument Fit",
                    supportMatch: "Support Match",
                    legalEntityFit: "Legal Entity Fit",
                    revenueThreshold: "Revenue Threshold",
                  }
                  return (
                    <div key={key} className="p-3 rounded-lg border border-[#E4E4E4] bg-[#F6F5F2] text-xs">
                      <div className="flex items-center justify-between mb-1.5 gap-2">
                        <span className="font-semibold text-[#372C27]">{titles[key] || formatLabel(key)}</span>
                        <span className="font-bold flex-shrink-0" style={{ color }}>
                          {breakdown.matched ? "Match" : "No match"}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#E4E4E4] rounded-full overflow-hidden mb-2">
                        <div className="h-full rounded-full" style={{ width: breakdown.matched ? "100%" : "0%", backgroundColor: color }} />
                      </div>
                      <div className="text-[11px] text-[#754A2D] leading-relaxed">
                        <div>
                          <span className="font-semibold">Your need:</span> {breakdown.details?.smeValue || "N/A"}
                        </div>
                        <div className="mt-0.5">
                          <span className="font-semibold">Programme offers:</span> {breakdown.details?.accelValue || "N/A"}
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <p className="text-xs text-[#6B6B6B] text-center py-4">No breakdown available for this programme yet.</p>
              )}
            </div>
          </div>
        </PopupPortal>
      )}

      {mounted && showCatalystDetails && selectedCatalystDetails && (
        <CatalystDetailsModal
          catalyst={selectedCatalystDetails}
          isOpen={showCatalystDetails}
          onClose={() => {
            setShowCatalystDetails(false)
            setSelectedCatalystDetails(null)
          }}
        />
      )}
    </>
  )
}

export default AcceleratorTable