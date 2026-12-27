"use client"

import { annualRevenueRand } from "../../utils/revenueFigures"
import { useState, useEffect, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  X,
  Eye,
  EyeOff,
  HelpCircle,
  FileText,
  Send,
  Calendar,
  Check,
  Download,
  FileIcon,
  Target,
  Flag,
  StickyNote,
  Share2,
  Layers,
  LayoutGrid,
  ArrowRight,
  Bookmark,
  MoreVertical,
} from "lucide-react"
import {
  collection,
  query,
  where,
  doc,
  updateDoc,
  getDocs,
  getDoc,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "firebase/firestore"
import { onAuthStateChanged, getAuth } from "firebase/auth"
import { db } from "../../firebaseConfig"
import { DayPicker } from "react-day-picker"
// Was "react-day-picker/dist/style.module.css" — that path doesn't exist in
// the package and fails to resolve at build time.
import "react-day-picker/dist/style.css"
import CustomerDetailsModal from "./CustomerDetailsModal"
import SmartTable from "../../components/smartTable/SmartTable"
import { visibleDocs } from "../../utils/listable"

/* ════════════════════════════════════════════════════════════════════════════
   This file no longer imports ./matchTableKit.

   The kit rendered the header row, and its own <style> block set
   `position: relative` on every <th>, which overrode the sticky positioning.
   The header scrolled away while the pinned body cells stayed frozen —
   customer names sliding over the next column, and the ACTION label drifting
   away from its buttons. The table now owns its head, toolbar, filters and
   row actions, identical to the intern, advisor and funding tables.
   ════════════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════════════════
   NAMING NOTE — worth resolving before this ships.

   Rows come from `supplierApplications` filtered by `customerId`, but each row
   stores the counterparty under `supplierName` / `supplierId` / `supplierLocation`
   while `getCustomerEconomicSectors` reads `customerId`, and `handleViewDetails`
   looks up `supplierId` and feeds it to CustomerDetailsModal as the customer.
   One record is describing both sides with the wrong labels.

   This file treats the counterparty as the customer (which is what the UI
   claims) and reads it from the `supplier*` fields, because that's where the
   data actually is. Renaming the fields is a migration, not a UI change.
   ════════════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════════════════
   Events the pipeline uses to talk to this table.

     CUSTOMER_STAGE_FILTER_EVENT   pipeline → table. Detail is the pressed
                                   status name, or null to clear.
     CUSTOMER_ROWS_EVENT           table → pipeline. Detail is the full,
                                   unfiltered row list, so the cards count
                                   exactly what this component holds.
     CUSTOMER_ROWS_REQUEST_EVENT   pipeline → table. Asks for a re-broadcast,
                                   for a pipeline that mounted after the
                                   first one went out.
   ════════════════════════════════════════════════════════════════════════ */
export const CUSTOMER_STAGE_FILTER_EVENT = "customer-pipeline-stage-filter"
export const CUSTOMER_ROWS_EVENT = "customer-pipeline-rows"
export const CUSTOMER_ROWS_REQUEST_EVENT = "customer-pipeline-rows-request"

/* ─── Status vocabulary (spec section 3) ────────────────────────────────── */
export const CUSTOMER_STATUSES = [
  "New Match",
  "Viewed",
  "Shortlisted",
  "Contacted",
  "Application Started",
  "Applied",
  "Under Review",
  "Accepted",
  "Declined",
  "Closed",
]

const LEGACY_STATUS_ALIASES = {
  Pending: "New Match",
  Reviewed: "Under Review",
  "Proposal/Quote": "Applied",
  "Proposal Sent": "Applied",
  "In Progress": "Accepted",
  Completed: "Closed",
  Rejected: "Declined",
}
export const normalizeCustomerStatus = (s) => LEGACY_STATUS_ALIASES[s] || s || "New Match"

const STATUS_TYPES = {
  "New Match": { color: "#F2F0E6", textColor: "#754A2D" },
  Viewed: { color: "#F1F1F1", textColor: "#372C27" },
  Shortlisted: { color: "#FFF1DC", textColor: "#F57C00" },
  Contacted: { color: "#E8EAF6", textColor: "#3949AB" },
  "Application Started": { color: "#E1F5FE", textColor: "#0277BD" },
  Applied: { color: "#E3F2FD", textColor: "#1565C0" },
  "Under Review": { color: "#F3E5F5", textColor: "#7B1FA2" },
  Accepted: { color: "#E8F5E8", textColor: "#388E3C" },
  Declined: { color: "#FFEBEE", textColor: "#D32F2F" },
  Closed: { color: "#EEEEEE", textColor: "#616161" },
}
const getStatusStyle = (s) => STATUS_TYPES[s] || { color: "#F5F5F5", textColor: "#666666" }

/* One primary action per row; everything else lives in the three-dot quick
   actions popup, matching the other match tables. */
const getRowActions = (status) => {
  switch (status) {
    case "New Match":
    case "Viewed":
      return { primary: "Shortlist", kind: "shortlist" }
    case "Shortlisted":
      return { primary: "Send Proposal", kind: "proposal" }
    case "Application Started":
      return { primary: "Continue Application", kind: "proposal" }
    case "Contacted":
    case "Applied":
      return { primary: "View Application", kind: "view" }
    case "Under Review":
      return { primary: "View Status", kind: "view" }
    case "Accepted":
      return { primary: "View Next Steps", kind: "view" }
    case "Declined":
    case "Closed":
      return { primary: "View Outcome", kind: "view" }
    default:
      return { primary: "View Opportunity", kind: "view" }
  }
}


/* ─── Shared helpers (previously imported from the kit) ──────────────────── */
const PopupPortal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}

const TruncatedText = ({ text, maxLength = 30 }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text || text === "-" || text === "Not specified" || text === "Various") {
    return <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>{text || "-"}</span>
  }

  const value = text.toString()
  const shouldTruncate = value.length > maxLength
  const displayText = isExpanded || !shouldTruncate ? value : `${value.slice(0, maxLength)}...`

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

const toDateSafe = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value?.toDate === "function") return value.toDate()
  if (value?.seconds != null) return new Date(value.seconds * 1000)
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export const formatDateValue = (value) => {
  const d = toDateSafe(value)
  if (!d) return null
  return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
}

export const toISODateOnly = (value) => {
  const d = toDateSafe(value)
  if (!d) return ""
  return d.toISOString().slice(0, 10)
}

/* ════════════════════════════════════════════════════════════════════════════
   Section A column configuration.

   Customer is the pinned first column and Action the last, so neither appears
   here — but both resize like everything else, via the reserved width keys
   further down. The six above the divider are the spec default view;
   everything below is a spec "hidden by default" column.

   Every column carries a tooltip, shown from the ⓘ in its header, so what a
   column means never has to be guessed from a two-word label.
   ════════════════════════════════════════════════════════════════════════ */
const COLUMN_DEFS = {
  match: {
    label: "Match %", align: "center", width: 136, filterType: "match", visible: true, priority: 1, sortable: true,
    tooltip: "How well your organisation fits this opportunity across category, B-BBEE level, location, delivery mode, budget, ownership, lead time, experience and rating. Click the ? for the full breakdown.",
  },
  productService: {
    label: "Product or Service Required", width: 210, filterType: "productService", visible: true, priority: 2, sortable: true,
    tooltip: "What the customer is actually buying, in their own words.",
  },
  opportunityType: {
    label: "Opportunity Type", width: 158, filterType: "opportunityType", visible: true, priority: 3, sortable: true,
    tooltip: "How the work is being awarded — RFQ, RFP, tender, purchase order, framework agreement or direct award.",
  },
  estimatedValue: {
    label: "Estimated Value / Range", width: 178, filterType: "estimatedValue", visible: true, priority: 2, sortable: true,
    tooltip: "The budget band the customer published for this opportunity. Sorting uses the top of the range.",
  },
  closingDate: {
    label: "Closing Date", width: 148, filterType: "closingDate", visible: true, priority: 2, sortable: true,
    tooltip: "The deadline for submissions, with the days remaining underneath. Opportunities with no date accept submissions on a rolling basis.",
  },
  status: {
    label: "Status", width: 144, filterType: "status", visible: true, priority: 1, sortable: true,
    tooltip: "Where you stand on this opportunity, from New Match through Shortlisted and Applied to Accepted or Declined.",
  },

  customerSector: {
    label: "Customer Sector", width: 166, filterType: "customerSector", visible: false, priority: 4, sortable: true,
    tooltip: "The industries the buying organisation operates in.",
  },
  deliveryLocation: {
    label: "Delivery Location", width: 160, filterType: "deliveryLocation", visible: false, priority: 4, sortable: true,
    tooltip: "Where the goods or services have to be delivered.",
  },
  contractDuration: {
    label: "Contract Duration", width: 160, filterType: "contractDuration", visible: false, priority: 4, sortable: true,
    tooltip: "How long the resulting contract runs for.",
  },
  paymentTerms: {
    label: "Payment Terms", width: 154, filterType: "paymentTerms", visible: false, priority: 4, sortable: true,
    tooltip: "When and how you'd be paid — 30 days, on delivery, milestone-based and so on.",
  },
  minimumRequirements: {
    label: "Minimum Requirements", width: 190, filterType: "minimumRequirements", visible: false, priority: 4, sortable: false,
    tooltip: "What a supplier must have or be before this customer will consider a submission.",
  },
  bbbeeRequirement: {
    label: "B-BBEE Requirement", width: 168, filterType: "bbbeeRequirement", visible: false, priority: 4, sortable: true,
    tooltip: "The B-BBEE level the customer requires. Your own level is scored against it in Match %.",
  },
  complianceRequirements: {
    label: "Compliance Requirements", width: 196, filterType: "complianceRequirements", visible: false, priority: 4, sortable: false,
    tooltip: "Certifications, registrations and clearances the customer expects you to hold.",
  },
  contactPerson: {
    label: "Contact Person", width: 156, filterType: "contactPerson", visible: false, priority: 4, sortable: true,
    tooltip: "The named person handling this opportunity at the customer.",
  },
  deliveryTurnaround: {
    label: "Delivery Turnaround", width: 166, filterType: "deliveryTurnaround", visible: false, priority: 4, sortable: true,
    tooltip: "How quickly the customer needs delivery after award.",
  },
  customerType: {
    label: "Customer Type", width: 150, filterType: "customerType", visible: false, priority: 4, sortable: true,
    tooltip: "What kind of buyer this is — corporate, government, SOE, NGO and so on.",
  },
  documents: {
    label: "Documents", align: "center", width: 132, filterType: "documents", visible: false, priority: 4, sortable: true,
    tooltip: "Attached briefing documents — the RFQ, RFP or tender pack. Click the count to open them.",
  },
  dateMatched: {
    label: "Date Matched", width: 148, filterType: null, visible: false, priority: 4, sortable: true,
    tooltip: "When this opportunity was first matched to your organisation.",
  },
  lastActivity: {
    label: "Last Activity", width: 148, filterType: null, visible: false, priority: 4, sortable: true,
    tooltip: "The most recent movement on this opportunity — a status change, a proposal or a message.",
  },
  nextStage: {
    label: "Next Stage", width: 142, filterType: "nextStage", visible: false, priority: 4, sortable: false,
    tooltip: "The status this opportunity moves to next. Derived live from the current status, so it updates as things progress.",
  },
}

const CUSTOMER_TOOLTIP = "The buying organisation behind this opportunity. Click the eye to open its full profile."

/* ─── Saved matches (bookmarks) ─────────────────────────────────────────── */
const SAVED_STORAGE_KEY = "customer-matches-saved-v1"

/* Saved matches were previously component state only, so the bookmark
   survived until the next render of a parent and no further. */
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

const NEXT_STAGE_BY_STATUS = {
  "New Match": "Viewed",
  Viewed: "Shortlisted",
  Shortlisted: "Contacted",
  Contacted: "Application Started",
  "Application Started": "Applied",
  Applied: "Under Review",
  "Under Review": "Accepted",
  Accepted: "Closed",
  Declined: "—",
  Closed: "—",
}

/* ─── Matching criteria (unchanged weights) ─────────────────────────────── */
const MATCHING_CRITERIA = {
  CATEGORY_MATCH: { weight: 0.4, description: "Product/Service Category Alignment" },
  BBBEE_LEVEL: { weight: 0.1, description: "B-BBEE Level Compliance" },
  LOCATION: { weight: 0.1, description: "Geographic Location Match" },
  DELIVERY_MODE: { weight: 0.1, description: "Delivery Mode Compatibility" },
  BUDGET_RANGE: { weight: 0.1, description: "Budget Fit" },
  OWNERSHIP_PREFS: { weight: 0.05, description: "Ownership Preferences Match" },
  URGENCY_LEAD_TIME: { weight: 0.05, description: "Urgency & Lead Time Match" },
  EXPERIENCE: { weight: 0.05, description: "Sector Experience Match" },
  RATING: { weight: 0.05, description: "Supplier Rating" },
}

const calculateOwnershipPercentages = (ownershipManagement = {}) => {
  const result = { blackOwnership: 0, womenOwnership: 0, youthOwnership: 0, disabilityOwnership: 0, totalShares: 0 }
  const shareholders = Array.isArray(ownershipManagement.shareholders) ? ownershipManagement.shareholders : []

  shareholders.forEach((s) => {
    const shares = Number.parseInt(s.shareholding || "0", 10) || 0
    result.totalShares += shares
    if (s.race?.toLowerCase() === "black") result.blackOwnership += shares
    if (s.gender?.toLowerCase() === "female") result.womenOwnership += shares
    if (s.isYouth === true) result.youthOwnership += shares
    if (s.isDisabled === true) result.disabilityOwnership += shares
  })

  const directors = Array.isArray(ownershipManagement.directors) ? ownershipManagement.directors : []

  if (result.totalShares === 0 && directors.length > 0) {
    const pct = (fn) => (directors.filter(fn).length / directors.length) * 100 * 0.7
    result.blackOwnership = pct((d) => d.race?.toLowerCase() === "black")
    result.womenOwnership = pct((d) => d.gender?.toLowerCase() === "female")
    result.youthOwnership = pct((d) => d.isYouth === true)
    result.disabilityOwnership = pct((d) => d.isDisabled === true)
  } else if (result.totalShares > 0) {
    ;["blackOwnership", "womenOwnership", "youthOwnership", "disabilityOwnership"].forEach((k) => {
      result[k] = (result[k] / result.totalShares) * 100
    })
  }

  return result
}

export const calculateMatchScore = (application, supplier, ratingsData = {}) => {
  if (!application || !supplier) return { totalScore: 0, breakdown: {} }

  let totalScore = 0
  const breakdown = {}

  const extractSupplierText = (sup) => {
    let text = ""
    sup.productsServices?.productCategories?.forEach((cat) => {
      text += ` ${cat.name || ""} `
      cat.products?.forEach((p) => {
        text += ` ${p.name || ""} ${p.description || ""} `
      })
    })
    sup.productsServices?.serviceCategories?.forEach((cat) => {
      text += ` ${cat.name || ""} `
      cat.services?.forEach((s) => {
        text += ` ${s.name || ""} ${s.description || ""} `
      })
    })
    text += ` ${sup.productsServices?.targetMarket || ""} `
    return text.toLowerCase().trim()
  }

  // 1. Category (40%)
  const appCategories = (
    application.productsServices?.categories ||
    application.requestOverview?.categories ||
    application.productsServices?.productCategories ||
    []
  )
    .map((c) => (typeof c === "string" ? c : c?.name || "").toLowerCase().trim())
    .filter(Boolean)

  const appKeywords = application.requestOverview?.keywords?.toLowerCase() || ""
  const appPurpose = application.requestOverview?.purpose?.toLowerCase() || ""
  const supplierText = extractSupplierText(supplier)

  const matched = appCategories.filter((c) => supplierText.includes(c))
  const unmatched = appCategories.filter((c) => !supplierText.includes(c))
  const catScore = appCategories.length > 0 ? matched.length / appCategories.length : 0

  let kwScore = 0
  if (appKeywords || appPurpose) {
    const words = `${appKeywords} ${appPurpose}`.split(/\s+/).filter((w) => w.length > 3)
    kwScore = words.length > 0 ? words.filter((w) => supplierText.includes(w)).length / words.length : 0
  }

  const categoryScore = appCategories.length > 0 ? catScore * 0.7 + kwScore * 0.3 : kwScore
  const categoryContribution = Math.min(categoryScore, 1) * MATCHING_CRITERIA.CATEGORY_MATCH.weight * 100
  totalScore += categoryContribution
  breakdown.categoryMatch = {
    score: Math.round(Math.min(categoryScore, 1) * 100),
    weight: MATCHING_CRITERIA.CATEGORY_MATCH.weight * 100,
    contribution: Math.round(categoryContribution),
    description: MATCHING_CRITERIA.CATEGORY_MATCH.description,
    matches: matched,
    unmatched,
  }

  // 2. B-BBEE (10%)
  const appBBBEE =
    Number.parseInt(
      (application.matchingPreferences?.bbeeLevel || application.requestOverview?.bbeeLevel || "0").replace(/\D/g, ""),
      10,
    ) || 0
  const supplierBBBEE = Number.parseInt(supplier.legalCompliance?.bbbeeLevel || "0", 10) || 0
  let bbbeeScore = 0.5
  if (appBBBEE > 0) bbbeeScore = supplierBBBEE <= appBBBEE ? 1 : supplierBBBEE === appBBBEE + 1 ? 0.5 : 0
  const bbbeeContribution = bbbeeScore * MATCHING_CRITERIA.BBBEE_LEVEL.weight * 100
  totalScore += bbbeeContribution
  breakdown.bbbeeMatch = {
    score: Math.round(bbbeeScore * 100),
    weight: MATCHING_CRITERIA.BBBEE_LEVEL.weight * 100,
    contribution: Math.round(bbbeeContribution),
    description: MATCHING_CRITERIA.BBBEE_LEVEL.description,
  }

  // 3. Location (10%)
  const appLoc = (application.matchingPreferences?.location || application.requestOverview?.location || "").toLowerCase().trim()
  const supLoc = (supplier.entityOverview?.location || "").toLowerCase().trim()
  let locationScore = 0.5
  if (appLoc) {
    if (!supLoc) locationScore = 0
    else if (appLoc === supLoc) locationScore = 1
    else if (supLoc.includes(appLoc) || appLoc.includes(supLoc)) locationScore = 0.7
    else locationScore = 0
  }
  const locationContribution = locationScore * MATCHING_CRITERIA.LOCATION.weight * 100
  totalScore += locationContribution
  breakdown.locationMatch = {
    score: Math.round(locationScore * 100),
    weight: MATCHING_CRITERIA.LOCATION.weight * 100,
    contribution: Math.round(locationContribution),
    description: MATCHING_CRITERIA.LOCATION.description,
  }

  // 4. Delivery mode (10%)
  const appModes = application.matchingPreferences?.deliveryModes || application.requestOverview?.deliveryModes || []
  const supModes = supplier.productsServices?.deliveryModes || []
  let deliveryScore = 0.5
  if (appModes.length > 0) {
    if (supModes.length === 0) deliveryScore = 0
    else if (appModes.includes("Hybrid") || supModes.includes("Hybrid")) deliveryScore = 1
    else deliveryScore = appModes.filter((m) => supModes.includes(m)).length / appModes.length
  }
  const deliveryContribution = deliveryScore * MATCHING_CRITERIA.DELIVERY_MODE.weight * 100
  totalScore += deliveryContribution
  breakdown.deliveryMatch = {
    score: Math.round(deliveryScore * 100),
    weight: MATCHING_CRITERIA.DELIVERY_MODE.weight * 100,
    contribution: Math.round(deliveryContribution),
    description: MATCHING_CRITERIA.DELIVERY_MODE.description,
  }

  // 5. Budget (10%)
  const appBudgetMin =
    Number.parseInt((application.matchingPreferences?.minBudget || application.requestOverview?.minBudget || "0").replace(/\D/g, ""), 10) || 0
  const appBudgetMax =
    Number.parseInt((application.matchingPreferences?.maxBudget || application.requestOverview?.maxBudget || "0").replace(/\D/g, ""), 10) || 1000000
  const revenue = annualRevenueRand(supplier)
  let budgetScore = 0.5
  if (revenue > 0) {
    if (revenue >= appBudgetMin && revenue <= appBudgetMax) budgetScore = 1
    else if (revenue >= appBudgetMin * 0.5 && revenue <= appBudgetMax * 1.5) budgetScore = 0.7
    else budgetScore = 0.3
  }
  const budgetContribution = budgetScore * MATCHING_CRITERIA.BUDGET_RANGE.weight * 100
  totalScore += budgetContribution
  breakdown.budgetMatch = {
    score: Math.round(budgetScore * 100),
    weight: MATCHING_CRITERIA.BUDGET_RANGE.weight * 100,
    contribution: Math.round(budgetContribution),
    description: MATCHING_CRITERIA.BUDGET_RANGE.description,
  }

  // 6. Ownership (5%)
  const prefs = application.matchingPreferences?.ownershipPrefs || []
  let ownershipScore = 0.5
  if (prefs.length > 0) {
    const o = calculateOwnershipPercentages(supplier.ownershipManagement || {})
    ownershipScore = 0
    prefs.forEach((pref) => {
      const p = pref.toLowerCase().trim()
      if (p.includes("black") && o.blackOwnership >= 51) ownershipScore += 0.4
      else if (p.includes("women") && o.womenOwnership >= 30) ownershipScore += 0.3
      else if (p.includes("youth") && o.youthOwnership >= 25) ownershipScore += 0.2
      else if ((p.includes("disability") || p.includes("disabled")) && o.disabilityOwnership >= 5) ownershipScore += 0.1
    })
    ownershipScore = Math.min(ownershipScore, 1)
  }
  const ownershipContribution = ownershipScore * MATCHING_CRITERIA.OWNERSHIP_PREFS.weight * 100
  totalScore += ownershipContribution
  breakdown.ownershipMatch = {
    score: Math.round(ownershipScore * 100),
    weight: MATCHING_CRITERIA.OWNERSHIP_PREFS.weight * 100,
    contribution: Math.round(ownershipContribution),
    description: MATCHING_CRITERIA.OWNERSHIP_PREFS.description,
  }

  // 7 & 8 are placeholders until lead-time and sector-experience data is captured.
  ;[
    ["urgencyLeadTimeMatch", MATCHING_CRITERIA.URGENCY_LEAD_TIME],
    ["experienceMatch", MATCHING_CRITERIA.EXPERIENCE],
  ].forEach(([key, criteria]) => {
    const contribution = 0.5 * criteria.weight * 100
    totalScore += contribution
    breakdown[key] = {
      score: 50,
      weight: criteria.weight * 100,
      contribution: Math.round(contribution),
      description: `${criteria.description} (estimated — source data not captured yet)`,
      estimated: true,
    }
  })

  // 9. Rating (5%)
  const ratingData = ratingsData[supplier?.id] || { average: 0, count: 0 }
  const ratingScore = (ratingData.average || 0) / 5
  const ratingContribution = ratingScore * MATCHING_CRITERIA.RATING.weight * 100
  totalScore += ratingContribution
  breakdown.ratingMatch = {
    score: Math.round(ratingScore * 100),
    weight: MATCHING_CRITERIA.RATING.weight * 100,
    contribution: Math.round(ratingContribution),
    description: MATCHING_CRITERIA.RATING.description,
    actualRating: ratingData.average || 0,
    ratingCount: ratingData.count || 0,
  }

  return { totalScore: Math.round(totalScore), breakdown }
}

const IMPROVEMENT_SUGGESTIONS = {
  categoryMatch: "Expand your service categories or highlight subcategories that align with what this customer needs.",
  bbbeeMatch: "Improve your B-BBEE certification level to meet this customer's transformation requirements.",
  locationMatch: "Expand your service delivery areas, or highlight remote delivery capability.",
  deliveryMatch: "Add delivery modes (on-site, remote, hybrid) to match customer preferences.",
  budgetMatch: "Adjust pricing tiers so your offering fits this budget band.",
  ownershipMatch: "Make your ownership demographics and transformation credentials more prominent.",
  urgencyLeadTimeMatch: "Shorten quoted lead times or state your capacity for urgent work.",
  experienceMatch: "Add sector case studies and references to your profile.",
  ratingMatch: "Collect more customer reviews to lift your rating.",
}

/* ════════════════════════════════════════════════════════════════════════════
   Component
   ════════════════════════════════════════════════════════════════════════ */
export function CustomerTable({ stageFilter, onCountChange }) {
  const [applications, setApplications] = useState([])
  const [universalProfiles, setUniversalProfiles] = useState([])
  const [supplierRatings, setSupplierRatings] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [mounted, setMounted] = useState(false)
  const [notification, setNotification] = useState(null)
  const [currentCustomerId, setCurrentCustomerId] = useState(null)
  const [authResolved, setAuthResolved] = useState(false)

  /* A stage pressed in the pipeline arrives here. The `stageFilter` prop
     still wins when the page passes one. */
  const [eventStageFilter, setEventStageFilter] = useState(null)
  useEffect(() => {
    const onFilter = (e) => setEventStageFilter(e.detail ?? null)
    window.addEventListener(CUSTOMER_STAGE_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(CUSTOMER_STAGE_FILTER_EVENT, onFilter)
  }, [])
  const activeStageFilter = stageFilter ?? eventStageFilter

  const [selectedApplication, setSelectedApplication] = useState(null)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [showProposalModal, setShowProposalModal] = useState(false)
  const [showDocumentModal, setShowDocumentModal] = useState(false)
  const [showShortlistModal, setShowShortlistModal] = useState(false)
  const [showCalendarModal, setShowCalendarModal] = useState(false)

  const [proposalFile, setProposalFile] = useState(null)
  const [proposalMessage, setProposalMessage] = useState("")
  const [meetingPurpose, setMeetingPurpose] = useState("")
  const [meetingLocation, setMeetingLocation] = useState("")
  const [availabilities, setAvailabilities] = useState([])
  const [tempDates, setTempDates] = useState([])
  const [timeSlot, setTimeSlot] = useState({ start: "09:00", end: "17:00" })
  const [timeZone, setTimeZone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [formErrors, setFormErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [savedMatches, setSavedMatches] = useState(() => loadSavedMatches())
  const [showSavedOnly, setShowSavedOnly] = useState(false)
  const [hiddenMatches, setHiddenMatches] = useState({})

  useEffect(() => {
    persistSavedMatches(savedMatches)
  }, [savedMatches])

  const savedCount = useMemo(() => Object.values(savedMatches).filter(Boolean).length, [savedMatches])

  /* Popups — anchored popovers portaled to <body>. { type, row, position, rect } */
  const [activePopup, setActivePopup] = useState(null)

  // Filters + sort, restored from the last visit
  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  useEffect(() => {
    const auth = getAuth()
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentCustomerId(user ? user.uid : null)
      setAuthResolved(true)
      if (!user) setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  /* ─── Reference data. Fetched once per customer rather than inside the
     applications listener, where a full scan of universalProfiles and
     supplierReviews was re-running on every single snapshot change. ───── */
  useEffect(() => {
    if (!currentCustomerId) return

    let cancelled = false
    const loadReferenceData = async () => {
      try {
        const [profilesSnap, reviewsSnap] = await Promise.all([
          getDocs(collection(db, "universalProfiles")),
          getDocs(collection(db, "supplierReviews")),
        ])

        if (cancelled) return

        setUniversalProfiles(visibleDocs(profilesSnap.docs).map((d) => ({ id: d.id, ...d.data() })))

        const grouped = {}
        reviewsSnap.forEach((d) => {
          const data = d.data()
          const key = data.supplierId
          if (!key) return
          if (!grouped[key]) grouped[key] = []
          grouped[key].push(data.rating || 0)
        })

        const averages = {}
        Object.entries(grouped).forEach(([id, ratings]) => {
          averages[id] = {
            average: ratings.reduce((s, r) => s + r, 0) / ratings.length,
            count: ratings.length,
          }
        })
        setSupplierRatings(averages)
      } catch (err) {
        console.error("Error loading reference data:", err)
      }
    }

    loadReferenceData()
    return () => {
      cancelled = true
    }
  }, [currentCustomerId])

  /* ─── Applications ──────────────────────────────────────────────────── */
  useEffect(() => {
    if (!authResolved) return
    if (!currentCustomerId) {
      setApplications([])
      setLoading(false)
      return
    }

    setLoading(true)
    const unsubscribe = onSnapshot(
      query(collection(db, "supplierApplications"), where("customerId", "==", currentCustomerId)),
      (snapshot) => {
        const rows = snapshot.docs.map((docSnapshot) => {
          const data = docSnapshot.data()
          const req = data.originalRequest || {}
          const budget = req.budgetRange || {}
          const min = Number.parseInt((budget.min || "0").toString().replace(/\D/g, ""), 10) || 0
          const max = Number.parseInt((budget.max || "0").toString().replace(/\D/g, ""), 10) || 0

          return {
            id: docSnapshot.id,
            ...data,
            customerName: data.supplierName || "Unnamed customer",
            counterpartyId: data.supplierId,
            opportunityTitle: req.title || req.purpose || null,
            productService: req.purpose || req.serviceRequested || "Not specified",
            opportunityType: req.opportunityType || data.opportunityType || "Not specified",
            estimatedValueMin: min,
            estimatedValueMax: max,
            estimatedValue:
              min > 0 || max > 0 ? `R${min.toLocaleString()} - R${max.toLocaleString()}` : "Not specified",
            closingDate: req.closingDate || req.deadline || data.closingDate || null,
            deliveryLocation: req.location || data.supplierLocation || "Not specified",
            contractDuration: req.contractDuration || "Not specified",
            paymentTerms: req.paymentTerms || "Not specified",
            minimumRequirements: req.minimumRequirements || "Not specified",
            bbbeeRequirement: req.bbeeLevel ? `Level ${req.bbeeLevel}` : "Not specified",
            complianceRequirements: req.complianceRequirements || "Not specified",
            contactPerson: data.contactPerson || req.contactPerson || "Not specified",
            deliveryTurnaround: req.deliveryTurnaround || "Not specified",
            customerType: data.customerType || "Not specified",
            documentCount: Array.isArray(data.applicationData?.documents) ? data.applicationData.documents.length : 0,
            status: normalizeCustomerStatus(data.status),
            rawStatus: data.status,
            currentStage: data.currentStage || null,
            matchPercentage: data.matchPercentage ?? 0,
            matchDetails: data.matchBreakdown?.breakdown || null,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : null,
            lastActivity: data.lastActivity || data.updatedAt?.toDate?.() || null,
          }
        })

        setApplications(rows)
        setLoading(false)
      },
      (err) => {
        console.error("Error listening to applications:", err)
        setError("Failed to load opportunities")
        setLoading(false)
      },
    )

    return () => unsubscribe()
  }, [authResolved, currentCustomerId])

  /* Publish the unfiltered rows so the pipeline cards count exactly what this
     component holds. */
  useEffect(() => {
    if (typeof window === "undefined") return
    const emit = () => window.dispatchEvent(new CustomEvent(CUSTOMER_ROWS_EVENT, { detail: applications }))
    emit()
    window.addEventListener(CUSTOMER_ROWS_REQUEST_EVENT, emit)
    return () => window.removeEventListener(CUSTOMER_ROWS_REQUEST_EVENT, emit)
  }, [applications])

  const customerSectorsFor = useCallback(
    (row) => {
      const profile = universalProfiles.find((p) => p.id === row.counterpartyId || p.id === row.customerId)
      return profile?.entityOverview?.economicSectors || []
    },
    [universalProfiles],
  )

  const notify = useCallback((type, message, ms = 3000) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), ms)
  }, [])

  /* One place that both the row bookmark and the quick-actions entry call,
     so the two can't drift apart. Declared after `notify` because it uses it. */
  const toggleSaved = useCallback(
    (row) => {
      const nowSaved = !savedMatches[row.id]
      setSavedMatches((prev) => ({ ...prev, [row.id]: nowSaved }))
      notify("success", nowSaved ? `${row.customerName} saved` : `${row.customerName} removed from saved`, 2000)
    },
    [savedMatches, notify],
  )

  /* ─── Popups ────────────────────────────────────────────────────────── */
  const openPopup = (type, row, rect) => {
    let popupWidth
    let popupHeight
    switch (type) {
      case "match":
        popupWidth = 400
        popupHeight = 520
        break
      case "quickActions":
        popupWidth = 224
        popupHeight = 360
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

  /* ─── Actions ───────────────────────────────────────────────────────── */
  const handleStatusChange = async (applicationId, newStatus) => {
    try {
      await updateDoc(doc(db, "supplierApplications", applicationId), {
        status: newStatus,
        nextStage: NEXT_STAGE_BY_STATUS[newStatus] || "—",
        updatedAt: serverTimestamp(),
        updatedBy: currentCustomerId,
      })
      notify("success", `Status updated to ${newStatus}`)
      return true
    } catch (err) {
      console.error("Error updating status:", err)
      notify("error", `Failed to update status: ${err.message}`, 4000)
      return false
    }
  }

  const handleViewDetails = (row) => {
    setActivePopup(null)
    const profile = universalProfiles.find((p) => p.id === row.counterpartyId)
    setSelectedCustomer({
      ...row,
      entityOverview: profile?.entityOverview || {},
      productsServices: profile?.productsServices || {},
      legalCompliance: profile?.legalCompliance || {},
      financialOverview: profile?.financialOverview || {},
      ownershipManagement: profile?.ownershipManagement || {},
      contactDetails: profile?.contactDetails || {},
      documents: profile?.documents || {},
      applicationOverview: profile?.applicationOverview || {},
    })
  }

  const handleOpenShortlist = (row) => {
    setActivePopup(null)
    setSelectedApplication(row)
    setMeetingPurpose(`Meeting with ${row.customerName}`)
    setMeetingLocation("Virtual Meeting")
    setAvailabilities([])
    setFormErrors({})
    setShowShortlistModal(true)
  }

  const handleOpenProposal = (row) => {
    setActivePopup(null)
    setSelectedApplication(row)
    setProposalFile(null)
    setProposalMessage("")
    setShowProposalModal(true)
  }

  /* Single write path. The old flow created a supplier event and an SME event
     when the modal opened, then created a second pair when it was confirmed —
     every shortlist produced four calendar documents. */
  const handleConfirmShortlist = async () => {
    const errors = {}
    if (!meetingPurpose.trim()) errors.meetingPurpose = "Please provide a meeting purpose"
    if (!meetingLocation.trim()) errors.meetingLocation = "Please provide a meeting location"
    if (availabilities.length === 0) errors.availabilities = "Select at least one available date"
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      return
    }

    setIsSubmitting(true)
    try {
      const availableDates = availabilities.map((a) => ({
        date: a.date.toISOString(),
        timeSlots: a.timeSlots,
        timeZone: a.timeZone,
        status: "available",
      }))

      const meetingData = {
        title: meetingPurpose,
        purpose: meetingPurpose,
        location: meetingLocation,
        availableDates,
        type: "meeting",
        status: "pending",
        createdAt: serverTimestamp(),
        smeAppId: selectedApplication.id,
      }

      const supplierEventRef = await addDoc(collection(db, "supplierCalendarEvents"), {
        ...meetingData,
        supplierId: selectedApplication.counterpartyId,
        customerId: currentCustomerId,
      })

      await addDoc(collection(db, "smeCalendarEvents"), {
        ...meetingData,
        smeId: selectedApplication.counterpartyId,
        funderId: currentCustomerId,
        supplierEventId: supplierEventRef.id,
      })

      await updateDoc(doc(db, "supplierApplications", selectedApplication.id), {
        status: "Shortlisted",
        nextStage: NEXT_STAGE_BY_STATUS.Shortlisted,
        meetingDetails: { purpose: meetingPurpose, location: meetingLocation, availableDates },
        calendarEventId: supplierEventRef.id,
        updatedAt: serverTimestamp(),
      })

      await addDoc(collection(db, "notifications"), {
        recipientId: selectedApplication.counterpartyId,
        senderId: currentCustomerId,
        type: "meeting_invitation",
        title: "Meeting invitation",
        message: `A meeting has been proposed regarding your opportunity`,
        read: false,
        createdAt: serverTimestamp(),
        applicationId: selectedApplication.id,
      })

      notify("success", "Shortlisted and meeting proposed")
      setShowShortlistModal(false)
    } catch (err) {
      console.error("Error shortlisting:", err)
      notify("error", `Failed to shortlist: ${err.message}`, 4000)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSendProposal = async () => {
    if (!proposalFile || !selectedApplication) return
    setIsSubmitting(true)

    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error("User not authenticated")

      /* The file is not uploaded anywhere — the original code built an
         attachment object with url: "" and a TODO. Until Storage upload is
         wired, say so rather than silently sending an empty link. */
      const attachment = {
        name: proposalFile.name,
        type: proposalFile.type,
        size: proposalFile.size,
        url: "",
        pendingUpload: true,
      }

      // One write, not two.
      await updateDoc(doc(db, "supplierApplications", selectedApplication.id), {
        status: "Applied",
        currentStage: "Proposal Sent",
        nextStage: NEXT_STAGE_BY_STATUS.Applied,
        updatedAt: serverTimestamp(),
        proposalSentAt: serverTimestamp(),
      })

      const baseMessage = {
        from: user.uid,
        to: selectedApplication.counterpartyId,
        toName: selectedApplication.customerName,
        subject: "Proposal / quote for your opportunity",
        content: proposalMessage || "Please find our proposal for your opportunity attached.",
        attachments: [attachment],
        date: new Date().toISOString(),
        applicationId: selectedApplication.id,
      }

      await Promise.all([
        addDoc(collection(db, "messages"), { ...baseMessage, read: false, type: "inbox" }),
        addDoc(collection(db, "messages"), { ...baseMessage, read: true, type: "sent" }),
      ])

      notify("success", `Proposal sent to ${selectedApplication.customerName}`)
      setShowProposalModal(false)
      setProposalFile(null)
      setProposalMessage("")
    } catch (err) {
      console.error("Error sending proposal:", err)
      notify("error", `Failed to send proposal: ${err.message}`, 4000)
    } finally {
      setIsSubmitting(false)
    }
  }

  const saveSelectedDates = () => {
    setAvailabilities((prev) => [
      ...prev,
      ...tempDates
        .filter((d) => !prev.some((a) => a.date.getTime() === d.getTime()))
        .map((date) => ({ date, timeSlots: [{ ...timeSlot }], timeZone, status: "available" })),
    ])
    setTempDates([])
    setShowCalendarModal(false)
  }

  /* ─── Rows ───────────────────────────────────────────────────────────────
     Sorting, column filters, views and column layout now live in the BIG Smart Table (14 Dec 2026). Here the
     rows are only narrowed by what this page controls: hidden rows, "Saved only" and the pipeline stage. */
  const filteredApplications = useMemo(
    () => applications.filter((a) => !hiddenMatches[a.id] && (!showSavedOnly || savedMatches[a.id]) && (!activeStageFilter || a.status === activeStageFilter)),
    [applications, hiddenMatches, showSavedOnly, savedMatches, activeStageFilter],
  )

  useEffect(() => {
    if (onCountChange) onCountChange(filteredApplications.length)
  }, [filteredApplications, onCountChange])

  const tableCellStyle = { fontSize: 14, color: "#372C27", lineHeight: 1.35 }

  /* ─── Cells ─────────────────────────────────────────────────────────── */
  const renderCell = (key, a) => {
    const style = tableCellStyle

    switch (key) {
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

      case "productService":
        return (
          <td key={key} style={style}>
            <TruncatedText text={a.productService} maxLength={40} />
          </td>
        )

      case "opportunityType":
        return (
          <td key={key} style={style}>
            {a.opportunityType && a.opportunityType !== "Not specified" ? (
              <span className="inline-block px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-medium">
                {a.opportunityType}
              </span>
            ) : (
              <span className="text-[#6B6B6B] text-xs">-</span>
            )}
          </td>
        )

      case "estimatedValue":
        return (
          <td key={key} style={style}>
            <span className="text-xs font-medium">{a.estimatedValue}</span>
          </td>
        )

      case "closingDate": {
        const display = formatDateValue(a.closingDate)
        const iso = toISODateOnly(a.closingDate)
        const daysLeft = iso ? Math.ceil((new Date(iso) - new Date()) / 86400000) : null
        return (
          <td key={key} style={style}>
            {display ? (
              <div className="leading-snug">
                <div className="text-xs">{display}</div>
                {daysLeft !== null && (
                  <div
                    className="text-[10px] mt-0.5"
                    style={{ color: daysLeft < 0 ? "#D32F2F" : daysLeft <= 7 ? "#F57C00" : "#6B6B6B" }}
                  >
                    {daysLeft < 0 ? "Closed" : daysLeft === 0 ? "Closes today" : `${daysLeft} days left`}
                  </div>
                )}
              </div>
            ) : (
              <span className="text-[#6B6B6B] text-xs">Not specified</span>
            )}
          </td>
        )
      }

      case "status": {
        const s = getStatusStyle(a.status)
        return (
          <td key={key} style={style}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: s.color, color: s.textColor }}
            >
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.textColor }} />
              {a.status}
            </span>
          </td>
        )
      }

      case "customerSector": {
        const sectors = customerSectorsFor(a)
        return (
          <td key={key} style={style}>
            {sectors.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {sectors.slice(0, 2).map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px]">
                    {s}
                  </span>
                ))}
                {sectors.length > 2 && (
                  <span className="text-[10px] text-[#9E6E3C] font-semibold self-center" title={sectors.join(", ")}>
                    +{sectors.length - 2}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[#6B6B6B] text-xs">-</span>
            )}
          </td>
        )
      }

      case "documents":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            {a.documentCount > 0 ? (
              <button
                onClick={() => {
                  setSelectedApplication(a)
                  setShowDocumentModal(true)
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-semibold hover:bg-[#E4E4E4]"
              >
                <FileText size={10} /> {a.documentCount}
              </button>
            ) : (
              <span className="text-[#6B6B6B] text-[10px]">None</span>
            )}
          </td>
        )

      case "dateMatched":
        return <td key={key} style={style}>{formatDateValue(a.createdAt) || <span className="text-[#6B6B6B]">-</span>}</td>

      case "lastActivity":
        // Was `new Date(x).toLocaleDateString() || "N/A"` — an invalid date
        // stringifies to "Invalid Date", which is truthy, so the fallback
        // never fired and the cell showed "Invalid Date".
        return <td key={key} style={style}>{formatDateValue(a.lastActivity) || <span className="text-[#6B6B6B]">-</span>}</td>

      case "nextStage":
        return (
          <td key={key} style={style}>
            <span className="text-xs font-medium">{NEXT_STAGE_BY_STATUS[a.status] || "—"}</span>
          </td>
        )

      default:
        return (
          <td key={key} style={style}>
            <TruncatedText text={a[key]} maxLength={30} />
          </td>
        )
    }
  }

  if (!mounted || loading) {
    return <div className="p-10 text-center text-[#754A2D] text-sm">Loading opportunities...</div>
  }

  if (error) {
    return <div className="p-10 text-center text-[#D32F2F] text-sm">{error}</div>
  }

  /* ═══════════════════════════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════════════════════════ */
  /* Smart Table columns. Defaults follow the Platform QA brief v2, 5.2: product or service requested, requesting
     business where disclosed, match relevance, location, response deadline and status. The other details stay
     available under Columns. Cell content comes from renderCell. */
  const cellOf = (key) => (a) => renderCell(key, a)?.props?.children ?? null
  const smartColumns = [
    { key: "productService", label: "Product or service requested", width: 260, pinned: true, wrap: true, hint: COLUMN_DEFS.productService.tooltip, sortValue: (a) => a.productService,
      render: (a) => (
        <div style={{ display: "grid", gap: 2 }}>
          <strong style={{ color: "#1C1C1C", fontWeight: 600 }}>{a.productService || a.opportunityTitle || "Request"}</strong>
          {a.opportunityTitle && a.opportunityTitle !== a.productService && <span style={{ fontSize: 12.5, color: "#6B6B6B" }}>{a.opportunityTitle}</span>}
        </div>
      ) },
    { key: "customer", label: "Requesting business", width: 210, hint: CUSTOMER_TOOLTIP, sortValue: (a) => a.customerName,
      render: (a) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span>{a.customerName || "Not disclosed"}</span>
          {a.customerName && (
            <button type="button" onClick={() => handleViewDetails(a)} aria-label={`View ${a.customerName}`} title="View this organisation"
              style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><Eye size={14} /></button>
          )}
        </span>
      ) },
    { key: "match", label: "Match relevance", width: 170, hint: COLUMN_DEFS.match.tooltip, sortValue: (a) => a.matchPercentage || 0, exportValue: (a) => a.matchPercentage,
      render: (a) => {
        const m = Math.max(0, Math.min(100, a.matchPercentage || 0))
        const c = m >= 75 ? "#2E7D5B" : m >= 50 ? "#2F7A8C" : "#6B6B6B"
        return (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <strong style={{ color: c, fontSize: 15, minWidth: 38 }}>{m}%</strong>
            <span aria-hidden="true" style={{ width: 54, height: 6, borderRadius: 3, background: "#EEECE7", overflow: "hidden" }}><span style={{ display: "block", width: `${m}%`, height: "100%", background: c }} /></span>
            <button type="button" onClick={(e) => openPopupFromEvent("match", a, e)} aria-label="Why this match?" title="Why this match?"
              style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><HelpCircle size={14} /></button>
          </span>
        )
      } },
    { key: "deliveryLocation", label: "Location", width: 160, filter: "options", hint: COLUMN_DEFS.deliveryLocation.tooltip, sortValue: (a) => a.deliveryLocation },
    { key: "closingDate", label: "Respond by", width: 150, hint: COLUMN_DEFS.closingDate.tooltip, sortValue: (a) => toDateSafe(a.closingDate)?.getTime() ?? null, exportValue: (a) => formatDateValue(a.closingDate), render: cellOf("closingDate") },
    { key: "status", label: "Status", width: 150, filter: "options", hint: COLUMN_DEFS.status.tooltip, sortValue: (a) => a.status,
      render: (a) => { const st = getStatusStyle(a.status); return <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, background: st.color, color: st.textColor, whiteSpace: "nowrap" }}>{a.status}</span> } },
    ...["opportunityType", "estimatedValue", "customerSector", "contractDuration", "paymentTerms", "minimumRequirements", "bbbeeRequirement", "complianceRequirements", "contactPerson", "deliveryTurnaround", "customerType", "documents", "dateMatched", "lastActivity", "nextStage"]
      .map((key) => ({
        key, label: COLUMN_DEFS[key].label.replace(/ \/ Range$/, ""), width: COLUMN_DEFS[key].width, defaultVisible: false, hint: COLUMN_DEFS[key].tooltip, wrap: true,
        filter: ["opportunityType", "customerType", "bbbeeRequirement"].includes(key) ? "options" : undefined,
        sortValue: {
          estimatedValue: (a) => a.estimatedValueMax || a.estimatedValueMin || 0,
          customerSector: (a) => customerSectorsFor(a).join(", "),
          documents: (a) => a.documentCount || 0,
          dateMatched: (a) => toDateSafe(a.createdAt)?.getTime() ?? null,
          lastActivity: (a) => toDateSafe(a.lastActivity)?.getTime() ?? null,
          nextStage: (a) => NEXT_STAGE_BY_STATUS[a.status] || "",
        }[key] || ((a) => a[key]),
        render: cellOf(key),
      })),
  ]

  return (
    <div style={{ width: "100%", maxWidth: "100vw", overflowX: "hidden" }}>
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
        id="opportunities.marketplaceRequests"
        caption="BIG Marketplace Requests matched to your organisation"
        columns={smartColumns}
        rows={filteredApplications}
        loading={loading}
        defaultSort={[{ key: "match", dir: "desc" }]}
        search={{ placeholder: "Search requests", text: (a) => [a.customerName, a.opportunityTitle, a.productService, a.deliveryLocation].join(" ") }}
        exportName="BIG Marketplace Requests"
        rowActionsLabel=""
        rowActionsWidth={290}
        rowActions={(a) => {
          const actions = getRowActions(a.status)
          const isSaved = !!savedMatches[a.id]
          const isTerminal = a.status === "Declined" || a.status === "Closed"
          const run = () => (actions.kind === "shortlist" ? handleOpenShortlist(a) : actions.kind === "proposal" ? handleOpenProposal(a) : handleViewDetails(a))
          return (
            <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <button type="button" onClick={run} disabled={isTerminal} title={actions.primary}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, border: "none", fontSize: 13, fontWeight: 600, cursor: isTerminal ? "default" : "pointer", fontFamily: "inherit",
                  background: isTerminal ? "#F1F1F1" : "#372C27", color: isTerminal ? "#6B6B6B" : "#FFFFFF" }}>
                {!isTerminal && <ArrowRight size={13} />}{actions.primary}
              </button>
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
            {activeStageFilter && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}>
                <Target size={13} /> Stage: {activeStageFilter}
              </span>
            )}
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
            <strong style={{ color: "#1C1C1C" }}>{applications.length === 0 ? "No matched requests yet" : showSavedOnly ? "Nothing saved yet" : activeStageFilter ? `Nothing at ${activeStageFilter}` : "Nothing here"}</strong>
            <span style={{ color: "#6B6B6B" }}>{applications.length === 0 ? "When an organisation on BIG Marketplace asks for what you offer, it appears here." : showSavedOnly ? "Bookmark a request to keep it here." : "Press that stage again to clear it."}</span>
          </div>
        }
      />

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
              onClick={() => handleViewDetails(activePopup.row)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Eye size={12} /> Customer Profile
            </button>
            <button
              onClick={() => openPopup("match", activePopup.row, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Target size={12} /> Why This Match?
            </button>
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                toggleSaved(target)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Bookmark size={12} fill={savedMatches[activePopup.row.id] ? "#9E6E3C" : "none"} />
              {savedMatches[activePopup.row.id] ? "Remove from Saved" : "Save Match"}
            </button>
            <button
              onClick={() => {
                closePopup()
                setShowSavedOnly(true)
                notify(
                  "info",
                  savedCount > 0
                    ? `Showing your ${savedCount} saved opportunit${savedCount === 1 ? "y" : "ies"}.`
                    : "You haven't saved any opportunities yet — use the bookmark on a row.",
                  3000,
                )
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <LayoutGrid size={12} /> View Saved Customers ({savedCount})
            </button>
            <div className="border-t border-[#E4E4E4] my-1" />
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                if (target.documentCount > 0) {
                  setSelectedApplication(target)
                  setShowDocumentModal(true)
                } else {
                  notify("info", "No documents on this opportunity.", 2500)
                }
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <FileText size={12} /> RFQ / RFP / Tender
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
                notify("info", '"Share" is not wired up yet.', 2500)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Share2 size={12} /> Share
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
                notify("info", `${target.customerName} hidden from your matches.`)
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
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[220px]">{activePopup.row.customerName}</h3>
                  {activePopup.row.opportunityTitle && (
                    <p className="text-[11px] text-[#E4E4E4] m-0 truncate max-w-[220px]">
                      {activePopup.row.opportunityTitle}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-xl font-bold">{activePopup.row.matchPercentage}%</div>
                  <button onClick={closePopup} className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1">
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2">
              {activePopup.row.matchDetails ? (
                <>
                  {Object.entries(activePopup.row.matchDetails).map(([key, d]) => {
                    const color = d.score >= 80 ? "#22c55e" : d.score >= 50 ? "#B86E00" : "#ef4444"
                    return (
                      <div key={key} className="p-3 rounded-lg border border-[#E4E4E4] bg-[#F6F5F2] text-xs">
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <span className="font-semibold text-[#372C27]">{d.description}</span>
                          <span className="font-bold flex-shrink-0" style={{ color }}>
                            {Math.round(d.score)}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E4E4E4] rounded-full overflow-hidden mb-1.5">
                          <div className="h-full rounded-full" style={{ width: `${d.score}%`, backgroundColor: color }} />
                        </div>
                        <div className="flex justify-between text-[10px] text-[#6B6B6B]">
                          <span>Weight {d.weight}%</span>
                          <span>Contributes {Math.round((d.score / 100) * d.weight)}%</span>
                        </div>
                        {d.estimated && (
                          <p className="text-[10px] text-[#9E6E3C] mt-1.5 m-0">
                            Estimated — the underlying data isn't captured yet.
                          </p>
                        )}
                        {d.score < 70 && IMPROVEMENT_SUGGESTIONS[key] && (
                          <p className="text-[11px] text-[#754A2D] mt-1.5 m-0 leading-relaxed">
                            {IMPROVEMENT_SUGGESTIONS[key]}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </>
              ) : (
                <div className="text-center py-6">
                  <p className="text-xs text-[#6B6B6B] m-0">No breakdown was stored for this opportunity.</p>
                  <p className="text-[11px] text-[#6B6B6B] mt-1 m-0">
                    Older records created before scoring detail was captured won't have one.
                  </p>
                </div>
              )}
            </div>
          </div>
        </PopupPortal>
      )}

      {/* Shortlist + meeting */}
      {showShortlistModal &&
        selectedApplication &&
        createPortal(
          <div className="fixed inset-0 flex items-center justify-center z-[1000] p-4" style={{ backgroundColor: "rgba(62,39,35,0.85)", backdropFilter: "blur(4px)" }}>
            <div className="bg-white rounded-2xl max-w-[600px] w-full max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Shortlist</p>
                    <h3 className="text-sm font-bold mt-0.5 truncate">{selectedApplication.customerName}</h3>
                  </div>
                  <button onClick={() => setShowShortlistModal(false)} className="text-white/70 hover:text-white p-1 flex-shrink-0">
                    <X size={18} />
                  </button>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Meeting purpose</label>
                  <input
                    type="text"
                    value={meetingPurpose}
                    onChange={(e) => {
                      setMeetingPurpose(e.target.value)
                      if (e.target.value.trim()) setFormErrors((p) => ({ ...p, meetingPurpose: null }))
                    }}
                    placeholder="e.g. Initial discussion, scope review"
                    className="w-full px-3 py-2 rounded-lg text-sm border"
                    style={{ borderColor: formErrors.meetingPurpose ? "#D32F2F" : "#BCAE9C" }}
                  />
                  {formErrors.meetingPurpose && <p className="text-[11px] text-[#D32F2F] mt-1 m-0">{formErrors.meetingPurpose}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Meeting location</label>
                  <input
                    type="text"
                    value={meetingLocation}
                    onChange={(e) => {
                      setMeetingLocation(e.target.value)
                      if (e.target.value.trim()) setFormErrors((p) => ({ ...p, meetingLocation: null }))
                    }}
                    placeholder="e.g. Virtual meeting, office address"
                    className="w-full px-3 py-2 rounded-lg text-sm border"
                    style={{ borderColor: formErrors.meetingLocation ? "#D32F2F" : "#BCAE9C" }}
                  />
                  {formErrors.meetingLocation && <p className="text-[11px] text-[#D32F2F] mt-1 m-0">{formErrors.meetingLocation}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Available dates</label>
                  <button
                    onClick={() => setShowCalendarModal(true)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#754A2D] text-white text-xs font-semibold mb-3"
                  >
                    <Calendar size={14} /> Select dates
                  </button>

                  {availabilities.length > 0 && (
                    <div className="border border-[#E4E4E4] rounded-lg p-2 max-h-[180px] overflow-y-auto">
                      {availabilities
                        .sort((a, b) => a.date - b.date)
                        .map((av, i) => (
                          <div key={i} className="flex justify-between items-center py-1.5 border-b border-[#F2F0E6] last:border-0">
                            <span className="text-xs text-[#372C27]">
                              {av.date.toLocaleDateString("en-ZA", { weekday: "short", month: "short", day: "numeric" })}
                              <span className="text-[#6B6B6B] ml-2">
                                {av.timeSlots[0].start} – {av.timeSlots[0].end}
                              </span>
                            </span>
                            <button
                              onClick={() => setAvailabilities((p) => p.filter((x) => x.date.getTime() !== av.date.getTime()))}
                              className="text-[#D32F2F]"
                              aria-label="Remove date"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                  {formErrors.availabilities && <p className="text-[11px] text-[#D32F2F] mt-1 m-0">{formErrors.availabilities}</p>}
                </div>
              </div>
              <div className="flex justify-end gap-2 p-6 border-t border-[#E4E4E4]">
                <button onClick={() => setShowShortlistModal(false)} className="px-4 py-2 rounded-lg text-sm text-[#754A2D] border border-[#BCAE9C]">
                  Cancel
                </button>
                <button
                  onClick={handleConfirmShortlist}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#754A2D] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60"
                >
                  <Check size={15} /> {isSubmitting ? "Saving..." : "Confirm shortlist"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Date picker */}
      {showCalendarModal &&
        createPortal(
          <div className="fixed inset-0 flex items-center justify-center z-[1010] p-4" style={{ backgroundColor: "rgba(62,39,35,0.85)", backdropFilter: "blur(4px)" }}>
            <div className="bg-white rounded-2xl max-w-[600px] w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6">
              <h3 className="text-lg font-semibold text-[#372C27] text-center mb-5 m-0">Select available dates</h3>

              <div className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-4 mb-5">
                <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Available time</label>
                <div className="flex items-center gap-3 mb-3">
                  <input
                    type="time"
                    value={timeSlot.start}
                    onChange={(e) => setTimeSlot((p) => ({ ...p, start: e.target.value }))}
                    className="flex-1 px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm"
                  />
                  <span className="text-[#754A2D] text-xs">to</span>
                  <input
                    type="time"
                    value={timeSlot.end}
                    onChange={(e) => setTimeSlot((p) => ({ ...p, end: e.target.value }))}
                    className="flex-1 px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm"
                  />
                </div>
                <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Time zone</label>
                <input
                  type="text"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-center mb-5">
                <DayPicker mode="multiple" selected={tempDates} onSelect={(d) => setTempDates(d || [])} />
              </div>

              <div className="flex gap-3">
                <button onClick={() => setShowCalendarModal(false)} className="flex-1 px-4 py-2.5 rounded-lg text-sm text-[#754A2D] border border-[#BCAE9C]">
                  Cancel
                </button>
                <button
                  onClick={saveSelectedDates}
                  disabled={tempDates.length === 0}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#754A2D] text-white text-sm font-semibold disabled:opacity-50"
                >
                  Save dates ({tempDates.length})
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Proposal */}
      {showProposalModal &&
        selectedApplication &&
        createPortal(
          <div className="fixed inset-0 flex items-center justify-center z-[1000] p-4" style={{ backgroundColor: "rgba(62,39,35,0.85)", backdropFilter: "blur(4px)" }}>
            <div className="bg-white rounded-2xl max-w-[560px] w-full shadow-2xl">
              <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Send proposal</p>
                    <h3 className="text-sm font-bold mt-0.5 truncate">{selectedApplication.customerName}</h3>
                  </div>
                  <button onClick={() => setShowProposalModal(false)} className="text-white/70 hover:text-white p-1 flex-shrink-0">
                    <X size={18} />
                  </button>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Message (optional)</label>
                  <textarea
                    value={proposalMessage}
                    onChange={(e) => setProposalMessage(e.target.value)}
                    placeholder="Add a note to accompany your proposal..."
                    rows={4}
                    className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm resize-vertical"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#372C27] mb-1.5">Attach proposal / quote</label>
                  <input
                    type="file"
                    onChange={(e) => setProposalFile(e.target.files[0])}
                    accept=".pdf,.doc,.docx,.xls,.xlsx"
                    className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm"
                  />
                  {proposalFile && (
                    <div className="mt-2 px-3 py-2 bg-[#F6F5F2] rounded-lg flex items-center gap-2 text-xs text-[#372C27]">
                      <FileText size={14} /> {proposalFile.name}
                    </div>
                  )}
                  <p className="text-[11px] text-[#B86E00] mt-2 m-0">
                    File upload to Storage isn't wired yet — the recipient will see the filename but not be able to
                    download it until that's connected.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 p-6 border-t border-[#E4E4E4]">
                <button onClick={() => setShowProposalModal(false)} className="px-4 py-2 rounded-lg text-sm text-[#754A2D] border border-[#BCAE9C]">
                  Cancel
                </button>
                <button
                  onClick={handleSendProposal}
                  disabled={!proposalFile || isSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#754A2D] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
                >
                  <Send size={15} /> {isSubmitting ? "Sending..." : "Send proposal"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Documents */}
      {showDocumentModal &&
        selectedApplication &&
        createPortal(
          <div className="fixed inset-0 flex items-center justify-center z-[1000] p-4" style={{ backgroundColor: "rgba(62,39,35,0.85)", backdropFilter: "blur(4px)" }}>
            <div className="bg-white rounded-2xl max-w-[560px] w-full max-h-[80vh] overflow-y-auto shadow-2xl">
              <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Documents</p>
                    <h3 className="text-sm font-bold mt-0.5 truncate">{selectedApplication.customerName}</h3>
                  </div>
                  <button onClick={() => setShowDocumentModal(false)} className="text-white/70 hover:text-white p-1 flex-shrink-0">
                    <X size={18} />
                  </button>
                </div>
              </div>
              <div className="p-6">
                {selectedApplication.applicationData?.documents?.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {selectedApplication.applicationData.documents.map((d, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 border border-[#E4E4E4] rounded-lg bg-[#F6F5F2]">
                        <div className="w-9 h-9 rounded-lg bg-[#F2F0E6] flex items-center justify-center text-[#754A2D] flex-shrink-0">
                          <FileIcon size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-medium text-[#372C27] m-0 truncate">{d.name}</h4>
                          <p className="text-[11px] text-[#6B6B6B] m-0">
                            {d.type} · {d.size || "size unknown"}
                          </p>
                        </div>
                        {d.url ? (
                          <a
                            href={d.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-[#754A2D] text-white flex-shrink-0"
                            aria-label={`Download ${d.name}`}
                          >
                            <Download size={15} />
                          </a>
                        ) : (
                          <span className="text-[10px] text-[#6B6B6B] flex-shrink-0">No file</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 text-[#6B6B6B]">
                    <FileIcon size={40} className="mx-auto mb-3 text-[#E4E4E4]" />
                    <p className="m-0 text-sm">No documents on this opportunity.</p>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {selectedCustomer && (
        <CustomerDetailsModal customer={selectedCustomer} isOpen onClose={() => setSelectedCustomer(null)} />
      )}
    </div>
  )
}

export default CustomerTable