"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  Eye,
  EyeOff,
  X,
  HelpCircle,
  BadgeCheck,
  Brain,
  AlertCircle,
  Target,
  Layers,
  Share2,
  StickyNote,
  Flag,
  Send,
  ArrowRight,
  Bookmark,
  MoreVertical,
  Hash,
} from "lucide-react"
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  addDoc,
  getDoc,
  serverTimestamp,
  arrayUnion,
  query,
  where,
  onSnapshot,
} from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../../firebaseConfig"
import {
  getScopedApplicationDocuments,
  resolveApplicationScope,
} from "../../utils/application-scope"
import emailjs from "@emailjs/browser"
import { API_KEYS } from "../../API"
import SupplierDetailsModal from "./SupplierDetailsModal"
import { deriveAppId } from "../hooks/useMatches"
import {
  calculateEnhancedMatchScore,
  calculateOwnershipPercentages,
  getEffectiveMatchScore,
  getFirstCategory,
  countCategories,
  getSupplierAiEligibility,
  runAiAnalysisForApplication,
  hasSupplierCategoryData,
  MATCH_THRESHOLD,
} from "./supplierMatching"
import { readAiResults } from "../hooks/aiMatchSessionCache"
import SmartTable from "../../components/smartTable/SmartTable"

/* ════════════════════════════════════════════════════════════════════════════
   This file no longer imports ./matchTableKit.

   The kit rendered the header row, and its own <style> block set
   `position: relative` on every <th>, which overrode the sticky positioning.
   The header scrolled away while the pinned body cells stayed frozen —
   supplier names sliding over the next column, and the ACTION label drifting
   away from its buttons. The table now owns its head, toolbar, filters and
   row actions, identical to the intern, advisor, funding, customer and
   catalyst tables.
   ════════════════════════════════════════════════════════════════════════ */

/* ────────────────────────────────────────────────────────────────────────────
   Scoring lives in supplierMatching.js. These are re-exported by name so that
   existing call sites — useMatches.js, ProductApplication.js and anything else
   importing scoring helpers from "./supplier-table" — keep working.

   Written out one by one rather than as `export * from "./supplierMatching"`:
   webpack could not statically resolve the star form through this file, so
   every re-exported name came back as "not found" at build time.

   New code should import from "./supplierMatching" directly.
   ──────────────────────────────────────────────────────────────────────── */
export {
  AI_SUPPLIER_ANALYSIS_LIMIT,
  ENHANCED_MATCHING_CRITERIA,
  PREFERENCE_WEIGHTS,
  getFirstCategory,
  countCategories,
  extractSupplierDescriptiveText,
  calculateOwnershipPercentages,
  calculateCategoryMatch,
  calculateLocationMatch,
  calculateDeliveryMatch,
  parseBudgetValue,
  calculateBudgetMatch,
  calculateBBBEEEMatch,
  calculateOwnershipMatch,
  calculateRatingMatch,
  calculateExperienceMatch,
  calculateUrgencyMatch,
  calculateEnhancedMatchScore,
  calculatePreferenceScore,
  calculateCombinedMatchScore,
  getEffectiveMatchScore,
  hasSupplierCategoryData,
  getSupplierAiEligibility,
  withSupplierAiEligibility,
  selectSuppliersForAiAnalysis,
  analyzeSupplierMatchesWithFallback,
  runAiAnalysisForApplication,
} from "./supplierMatching"

/* ════════════════════════════════════════════════════════════════════════════
   Collections.

   The old flow called addDoc on "supplierApplications" with a random id and
   wrote supplierId = the SME and customerId = the supplier — the two were
   swapped, which is why the supplier-side dashboard showed the buyer as the
   vendor. There is now one document per side, keyed deterministically, so a
   second Request Quote updates the same record instead of creating a duplicate.
   ════════════════════════════════════════════════════════════════════════ */
export const SME_SUPPLIER_COLLECTION = "SmeSupplierApplications"
export const SUPPLIER_SME_COLLECTION = "supplierApplications"
export const smeSupplierId = (smeId, supplierId) => `${smeId}_${supplierId}`
export const supplierSmeId = (supplierId, smeId) => `${supplierId}_${smeId}`

/* ════════════════════════════════════════════════════════════════════════════
   Events the pipeline uses to talk to this table.
   ════════════════════════════════════════════════════════════════════════ */
export const SUPPLIER_STAGE_FILTER_EVENT = "supplier-pipeline-stage-filter"
export const SUPPLIER_ROWS_EVENT = "supplier-pipeline-rows"
export const SUPPLIER_ROWS_REQUEST_EVENT = "supplier-pipeline-rows-request"

/* Applications page → table. Detail is a productApplications id to scope to,
   or null to fall back to the user's default request. */
export const SUPPLIER_APPLICATION_FILTER_EVENT = "supplier-application-filter"

/* Applications page → table. Detail is a [min, max] score band, from the band
   picker on the row the user opened. */
export const SUPPLIER_MATCH_RANGE_EVENT = "supplier-match-range-filter"

/* The Applications page links here as
   /supplier-matches?applicationId=<id>&matchMin=<n>&matchMax=<n>, so both the
   request in scope and the score band survive the route change — an event
   fired before this component mounts has nobody listening. */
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

/* ─── Status vocabulary ───────────────────────────────────────────────────── */
export const SUPPLIER_STATUSES = [
  "New Match",
  "Viewed",
  "Shortlisted",
  "Contacted",
  "Quote Requested",
  "Quote Received",
  "Under Review",
  "Accepted",
  "Declined",
  "Closed",
]

/* The old table stored match *quality* in `status` ("Perfect Match", "Strong
   Match"…) while workflow state lived in `currentStage`, so the Status column
   never moved as the deal progressed. Status is now workflow only, and the old
   values map onto it here. */
const LEGACY_STATUS_ALIASES = {
  "New Lead": "New Match",
  "Perfect Match": "New Match",
  "Strong Match": "New Match",
  "Potential Match": "New Match",
  "Low Match": "New Match",
  "Potential Supplier": "New Match",
  Shortlist: "Shortlisted",
  Pending: "Contacted",
  "Contact Initiated": "Contacted",
  "Proposal Sent": "Quote Received",
  "Proposal Submitted": "Quote Received",
  "Proposal/Quote": "Quote Received",
  Negotiation: "Under Review",
  "Contract Sent": "Under Review",
  "Contract Signed": "Accepted",
  "Active Contract": "Accepted",
  Completed: "Accepted",
  "Completed Successfully": "Accepted",
  Rejected: "Declined",
}
export const normalizeSupplierStatus = (s) => LEGACY_STATUS_ALIASES[s] || s || "New Match"

const STATUS_TYPES = {
  "New Match": { color: "#F2F0E6", textColor: "#6B6B6B" },
  Viewed: { color: "#F6F5F2", textColor: "#372C27" },
  Shortlisted: { color: "#FFF1DC", textColor: "#F57C00" },
  Contacted: { color: "#E8EAF6", textColor: "#3949AB" },
  "Quote Requested": { color: "#EDE7F6", textColor: "#5E35B1" },
  "Quote Received": { color: "#F3E5F5", textColor: "#7B1FA2" },
  "Under Review": { color: "#E3F2FD", textColor: "#1565C0" },
  Accepted: { color: "#E8F5E8", textColor: "#388E3C" },
  Declined: { color: "#FFEBEE", textColor: "#D32F2F" },
  Closed: { color: "#EEEEEE", textColor: "#616161" },
}
const getStatusStyle = (status) => STATUS_TYPES[status] || { color: "#F5F5F5", textColor: "#666666" }

/* One primary action that follows the workflow; everything else lives in the
   three-dot quick actions popup, matching the other match tables. */
const getRowActions = (status) => {
  switch (status) {
    case "New Match":
    case "Viewed":
    case "Shortlisted":
      return { primary: "Request Quote", kind: "quote" }
    case "Contacted":
    case "Quote Requested":
    case "Under Review":
      return { primary: "View Status", kind: "view" }
    case "Quote Received":
      return { primary: "Review Quote", kind: "view" }
    case "Accepted":
      return { primary: "View Next Steps", kind: "view" }
    case "Declined":
    case "Closed":
      return { primary: "View Outcome", kind: "view", terminal: true }
    default:
      return { primary: "View Supplier", kind: "view" }
  }
}

/* ─── Shared helpers (previously imported from the kit) ──────────────────── */

/* Lives here, not in supplierMatching.js — that module never exported it. The
   old file pulled it from matchTableKit; this is the same implementation the
   other match tables use. Exported so anything importing it from
   "./supplier-table" keeps working. */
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

const PopupPortal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}

const TruncatedText = ({ text, maxLength = 30 }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text || text === "-" || text === "Not specified" || text === "Various") {
    return <span style={{ color: "#BCAE9C", fontSize: "0.75rem" }}>{text || "-"}</span>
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

const formatDateValue = (value) => {
  const d = toDateSafe(value)
  if (!d) return null
  return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
}

export const toISODateOnly = (value) => {
  const d = toDateSafe(value)
  if (!d) return ""
  return d.toISOString().slice(0, 10)
}

/* The same label the Applications list puts in its "Application" column, so a
   request reads identically in both places. */
const describeApplication = (application) => {
  if (!application) return "-"
  const ro = application.requestOverview || {}
  const purpose = ro.purpose || application.purpose || ""
  const categories = ro.categories || application.categories || []
  const primaryCategory = categories[0] || ""
  if (purpose?.trim()) return purpose.trim().split(/\s+/).slice(0, 5).join(" ")
  if (primaryCategory) return `${primaryCategory} Request`
  return "Product Request"
}

/* ════════════════════════════════════════════════════════════════════════════
   Section B column configuration.

   Application ID and Supplier are the pinned first columns and Action the
   last, so none of them appear here — but all three resize like everything
   else, via the reserved width keys further down.
   ════════════════════════════════════════════════════════════════════════ */
const COLUMN_DEFS = {
  applicationRequest: { label: "Application Request", width: 190, filterType: "applicationRequest", visible: true, priority: 2, sortable: true, tooltip: "The product or service request every supplier below is being scored against. Open a different request from My Applications to change it." },
  match: { label: "Match %", align: "center", width: 136, filterType: "match", visible: true, priority: 1, sortable: true, tooltip: "How well this supplier fits your request. Once AI analysis has run it is 60% AI reading of their descriptions plus 40% structured profile fields; before that, structured only. Click the ? for the breakdown." },
  productService: { label: "Product / Service Offered", width: 204, filterType: "productService", visible: true, priority: 2, sortable: true, tooltip: "The supplier's primary category, with a count of any others they list." },
  location: { label: "Location / Service Area", width: 178, filterType: "location", visible: true, priority: 3, sortable: true, tooltip: "Where the supplier is based, and the areas they deliver or travel to." },
  capacity: { label: "Capacity / Lead Time", width: 170, filterType: "capacity", visible: true, priority: 3, sortable: true, tooltip: "How much they can take on and how long they need before delivery." },
  status: { label: "Status", width: 148, filterType: "status", visible: true, priority: 1, sortable: true, tooltip: "Where this supplier sits in your pipeline, from New Match through to Accepted, Declined or Closed." },

  businessSize: { label: "Business Size", width: 148, filterType: "businessSize", visible: false, priority: 4, sortable: true, tooltip: "Micro, small, medium or large, as the supplier declared it." },
  yearsOperating: { label: "Years Operating", width: 146, filterType: "yearsOperating", visible: false, priority: 4, sortable: true, tooltip: "How long the organisation has been trading." },
  bbbeeLevel: { label: "B-BBEE Level", width: 142, filterType: "bbbeeLevel", visible: false, priority: 4, sortable: true, tooltip: "The supplier's B-BBEE contributor level, which drives your own procurement recognition." },
  ownershipProfile: { label: "Ownership Profile", width: 182, filterType: "ownershipProfile", visible: false, priority: 4, sortable: false, tooltip: "Black, women, youth and disability ownership, shown only where it passes the recognition threshold." },
  certifications: { label: "Certifications", width: 170, filterType: "certifications", visible: false, priority: 4, sortable: false, tooltip: "Industry accreditations and standards the supplier holds." },
  pricingRange: { label: "Pricing Range", width: 152, filterType: "pricingRange", visible: false, priority: 4, sortable: true, tooltip: "The supplier's typical price band, where they have published one." },
  minimumOrder: { label: "Minimum Order", width: 152, filterType: "minimumOrder", visible: false, priority: 4, sortable: true, tooltip: "The smallest order the supplier will accept." },
  deliveryCapability: { label: "Delivery Capability", width: 166, filterType: "deliveryCapability", visible: false, priority: 4, sortable: false, tooltip: "How they fulfil — on-site, remote, hybrid, delivery or collection." },
  complianceStatus: { label: "Compliance Status", width: 164, filterType: "complianceStatus", visible: false, priority: 4, sortable: true, tooltip: "Whether the supplier has both tax clearance and CIPC registration on file. Partially compliant means one of the two." },
  sector: { label: "Sector", width: 158, filterType: "sector", visible: false, priority: 4, sortable: true, tooltip: "The industry the supplier trades in." },
  primaryMatch: { label: "Structured Match %", align: "center", width: 156, filterType: "primaryMatch", visible: false, priority: 4, sortable: true, tooltip: "Score from the profile fields alone — category, location, budget, B-BBEE, ownership, rating, experience and lead time." },
  aiMatch: { label: "AI Match %", align: "center", width: 140, filterType: "aiMatch", visible: false, priority: 4, sortable: true, tooltip: "Score from the AI reading the supplier's written descriptions against your request. Shows Not run until you press Run AI analysis." },
  documents: { label: "Documents", align: "center", width: 132, filterType: null, visible: false, priority: 4, sortable: true, tooltip: "How many documents the supplier has uploaded to their profile." },
  dateMatched: { label: "Date Matched", width: 148, filterType: "dateMatched", visible: false, priority: 4, sortable: true, tooltip: "When this supplier first entered your pipeline. Blank until you view or contact them." },
  notes: { label: "Notes", width: 198, filterType: "notes", visible: false, priority: 4, sortable: false, tooltip: "Your own private notes on this supplier. The supplier cannot see them." },
}

/* ─── Saved matches (bookmarks) ─────────────────────────────────────────── */
const SAVED_STORAGE_KEY = "supplier-matches-saved-v1"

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

const CATEGORY_LABEL = {
  categoryMatch: "Category Alignment",
  bbbeeMatch: "B-BBEE Level",
  locationMatch: "Location",
  deliveryMatch: "Delivery Mode",
  budgetMatch: "Budget Fit",
  ownershipMatch: "Ownership Profile",
  ratingMatch: "Supplier Rating",
  experienceMatch: "Sector Experience",
  urgencyLeadTimeMatch: "Urgency & Lead Time",
}

/* ─── Row mapping ───────────────────────────────────────────────────────── */

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : [])

const mapSupplier = (data, id) => {
  const entity = data.entityOverview || {}
  const ps = data.productsServices || {}
  const legal = data.legalCompliance || {}
  const finance = data.financialOverview || {}
  const documents = data.documents || {}

  const own = calculateOwnershipPercentages(data.ownershipManagement || {})
  const ownershipTags = []
  if (own.blackOwnership >= 51) ownershipTags.push(`${Math.round(own.blackOwnership)}% Black-owned`)
  if (own.womenOwnership >= 30) ownershipTags.push(`${Math.round(own.womenOwnership)}% Women-owned`)
  if (own.youthOwnership >= 25) ownershipTags.push(`${Math.round(own.youthOwnership)}% Youth-owned`)
  if (own.disabilityOwnership >= 5) ownershipTags.push(`${Math.round(own.disabilityOwnership)}% Disability-owned`)

  const serviceArea = asList(ps.serviceAreas || ps.deliveryAreas || entity.serviceArea).join(", ")
  const locationLine = [entity.location, serviceArea].filter(Boolean).join(" · ") || "-"

  const capacity = ps.capacity || ps.productionCapacity || ""
  const leadTime = ps.leadTime || ps.deliveryLeadTime || ""
  const capacityLine = [capacity, leadTime && `${leadTime} lead time`].filter(Boolean).join(" · ")

  const documentCount = Object.values(documents).reduce(
    (sum, value) => sum + (Array.isArray(value) ? value.length : value ? 1 : 0),
    0,
  )

  const taxCompliant = !!(legal.taxNumber || legal.taxClearance)
  const cipcRegistered = !!(legal.registrationNumber || entity.registrationNumber)
  const complianceStatus = taxCompliant && cipcRegistered
    ? "Fully compliant"
    : taxCompliant || cipcRegistered
      ? "Partially compliant"
      : "Not verified"

  const yearEstablished = Number.parseInt(entity.yearEstablished || entity.yearFounded || "", 10)
  const yearsOperating =
    entity.yearsOperating ||
    (Number.isFinite(yearEstablished) ? `${new Date().getFullYear() - yearEstablished}` : "-")

  const brand = data.brandAssets || {}
  const firstOffering = asList(ps.offerings).find((o) => o?.isPrimary) || asList(ps.offerings)[0]

  return {
    id,
    name: entity.tradingName || entity.registeredName || "Unnamed Supplier",
    logo: brand.companyLogo || entity.companyLogo || data.companyLogo || null,
    verified: legal.verified === true || data.verified === true || entity.verified === true,
    sector: formatLabel(asList(entity.economicSectors)[0] || "-"),
    productService: firstOffering?.name || formatLabel(getFirstCategory(ps)),
    categoryCount: countCategories(ps),
    location: locationLine,
    locationOnly: entity.location || "-",
    capacity: capacityLine || "Not specified",
    bigScore: data.bigScore ?? data.scores?.bigScore ?? null,
    pisScore: data.pisScore ?? data.scores?.pisScore ?? null,
    businessSize: formatLabel(entity.businessSize || entity.companySize || "-"),
    yearsOperating,
    bbbeeLevel: legal.bbbeeLevel || "-",
    ownershipProfile: ownershipTags.join(", ") || "Not specified",
    ownershipTags,
    certifications: formatLabel(asList(legal.certifications || legal.accreditations)) || "-",
    pricingRange: ps.pricingRange || finance.pricingRange || "-",
    minimumOrder: ps.minimumOrderQuantity || ps.moq || "-",
    deliveryCapability: formatLabel(asList(ps.deliveryModes)) || "-",
    complianceStatus,
    documentCount,
    email: data.contactDetails?.email || data.userEmail || null,
    rating: 0,
    ratingCount: 0,
    primaryMatchPercentage: 0,
    aiMatchPercentage: null,
    aiReasoning: null,
    aiCapabilities: [],
    matchPercentage: 0,
    matchBreakdown: null,
  }
}

/* One line under each supplier: what they offer that fits, then what they could not show. */
const whyLine = (breakdown, row) => {
  const matched = breakdown?.offerings?.matched || []
  const parts = []
  if (matched.length) parts.push(`Offers ${matched.slice(0, 2).join(" and ")}`)
  else if (row.productService && row.productService !== "-") parts.push(`Offers ${row.productService}`)
  if (row.locationOnly && row.locationOnly !== "-") parts.push(row.locationOnly)
  if (row.bbbeeLevel && row.bbbeeLevel !== "-") parts.push(`B-BBEE ${String(row.bbbeeLevel).replace(/level\s*/i, "L")}`)
  return parts.join(" · ")
}

const initialsOf = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?"

/* Logo, or the supplier's initials on a colour picked from their name. */
const SupplierMark = ({ name, logo, size = 30 }) => {
  const [broken, setBroken] = useState(false)
  const tints = ["#2F7A8C", "#4E7A3A", "#754A2D", "#6A4C93", "#9E6E3C", "#3D5A80"]
  const tint = tints[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % tints.length]
  const box = { width: size, height: size, borderRadius: 8, flexShrink: 0, overflow: "hidden", display: "inline-flex", alignItems: "center", justifyContent: "center" }
  if (logo && !broken) {
    return (
      <span style={{ ...box, background: "#fff", border: "1px solid #E4E4E4" }}>
        <img src={logo} alt="" onError={() => setBroken(true)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      </span>
    )
  }
  return <span aria-hidden="true" style={{ ...box, background: tint, color: "#fff", fontSize: size * 0.38, fontWeight: 700 }}>{initialsOf(name)}</span>
}

const hasTooManyMissingFields = (s) => {
  const fields = [s.name, s.productService, s.location, s.capacity, s.sector, s.bbbeeLevel]
  const missing = fields.filter(
    (f) =>
      !f ||
      ["-", "Not specified", "Various", "Unknown", "N/A"].includes(f.toString().trim()) ||
      f.toString().toLowerCase().includes("not specified"),
  ).length
  return missing > 4
}

/* ════════════════════════════════════════════════════════════════════════════
   Component
   ════════════════════════════════════════════════════════════════════════ */
export function SupplierTable({
  filters,
  stageFilter,
  applicationFilter,
  onSupplierContacted,
  onSuppliersUpdate,
  onCountChange,
  onNewRequest,
}) {
  const [suppliers, setSuppliers] = useState([])
  const [records, setRecords] = useState({})
  const [application, setApplication] = useState(null)
  const [ratings, setRatings] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notification, setNotification] = useState(null)
  const [mounted, setMounted] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [isCompanyMember, setIsCompanyMember] = useState(false)
  const [userRole, setUserRole] = useState(null)

  /* A stage pressed in the pipeline arrives here. The `stageFilter` prop still
     wins when the page passes one, so wiring props stays optional — drop
     <SupplierFlowPipeline /> anywhere on the page and the two find each
     other. */
  const [eventStageFilter, setEventStageFilter] = useState(null)
  useEffect(() => {
    const onFilter = (e) => setEventStageFilter(e.detail ?? null)
    window.addEventListener(SUPPLIER_STAGE_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(SUPPLIER_STAGE_FILTER_EVENT, onFilter)
  }, [])
  const activeStageFilter = stageFilter ?? eventStageFilter

  /* Which product request the whole table is scored against. Seeded from
     ?applicationId= so arriving from the Applications page works; the event
     covers the case where this table is already on screen. */
  const [eventApplicationFilter, setEventApplicationFilter] = useState(readApplicationIdFromUrl)
  useEffect(() => {
    const onFilter = (e) => setEventApplicationFilter(e.detail ?? null)
    window.addEventListener(SUPPLIER_APPLICATION_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(SUPPLIER_APPLICATION_FILTER_EVENT, onFilter)
  }, [])
  const activeApplicationFilter = applicationFilter ?? eventApplicationFilter

  /* Clearing the request drops the score band too — it arrived with the
     request, so leaving it behind would make the button look broken. */
  const clearApplicationFilter = () => {
    setEventApplicationFilter(null)
    window.dispatchEvent(new CustomEvent(SUPPLIER_APPLICATION_FILTER_EVENT, { detail: null }))
    setMatchRange([0, 100])
    // Drop the params too, or a refresh would put the scope straight back.
    if (typeof window !== "undefined" && window.history?.replaceState) {
      const url = new URL(window.location.href)
      url.searchParams.delete("applicationId")
      url.searchParams.delete("matchMin")
      url.searchParams.delete("matchMax")
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`)
    }
  }

  const [detailsSupplier, setDetailsSupplier] = useState(null)
  const [noteTarget, setNoteTarget] = useState(null)
  const [noteText, setNoteText] = useState("")
  const [savedMatches, setSavedMatches] = useState(() => loadSavedMatches())
  const [showSavedOnly, setShowSavedOnly] = useState(false)
  const [showWeaker, setShowWeaker] = useState(false)
  const [leftOut, setLeftOut] = useState({ count: 0, reasons: {} })

  useEffect(() => {
    persistSavedMatches(savedMatches)
  }, [savedMatches])

  const savedCount = useMemo(() => Object.values(savedMatches).filter(Boolean).length, [savedMatches])

  /* Popups — anchored popovers portaled to <body>, same pattern as the other
     match tables. { type, row, position:{x,y}, rect } */
  const [activePopup, setActivePopup] = useState(null)

  const [aiRunning, setAiRunning] = useState(false)
  const [aiProgress, setAiProgress] = useState({ current: 0, total: 0 })
  const [aiError, setAiError] = useState("")
  const [showIneligible, setShowIneligible] = useState(false)

  /* Filters + sort, restored from the last visit — but a band carried in the
     link wins over the stored match range, so the eye on the Applications page
     lands on exactly the rows it named. Seeded in the initializer rather than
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
    window.addEventListener(SUPPLIER_MATCH_RANGE_EVENT, onRange)
    return () => window.removeEventListener(SUPPLIER_MATCH_RANGE_EVENT, onRange)
  }, [])
  const clearMatchRange = () => {
    setMatchRange([0, 100])
    stripMatchRangeParams()
  }

  const toast = useCallback((type, message, ms = 3000) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), ms)
  }, [])

  /* One place that both the row bookmark and the quick-actions entry call, so
     the two can't drift apart. Declared after `toast` because it uses it — a
     const referenced before its initializer throws at render. */
  const toggleSaved = useCallback(
    (supplier) => {
      const nowSaved = !savedMatches[supplier.id]
      setSavedMatches((prev) => ({ ...prev, [supplier.id]: nowSaved }))
      toast("success", nowSaved ? `${supplier.name} saved` : `${supplier.name} removed from saved`, 2000)
    },
    [savedMatches, toast],
  )

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  /* ─── Auth + company membership ─────────────────────────────────────── */
  useEffect(() => {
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
      } catch (err) {
        console.error("Error resolving company membership:", err)
        setEffectiveUserId(user.uid)
        setUserRole("owner")
      } finally {
        setAuthResolved(true)
      }
    })
    return () => unsubscribe()
  }, [])

  /* ─── Live SME-side records. One scoped listener; the old file ran an
     unscoped getDocs over supplierApplications and filtered in JS. ────── */
  useEffect(() => {
    if (!effectiveUserId) return undefined
    const unsubscribe = onSnapshot(
      query(collection(db, SME_SUPPLIER_COLLECTION), where("smeId", "==", effectiveUserId)),
      (snapshot) => {
        const next = {}
        snapshot.forEach((d) => {
          const data = d.data()
          if (!data.supplierId) return
          next[data.supplierId] = {
            status: data.status ? normalizeSupplierStatus(data.status) : null,
            hidden: data.hidden === true,
            notes: data.notes || [],
            dateMatched: data.createdAt || null,
          }
        })
        setRecords(next)
      },
      (err) => console.error("Supplier status listener failed:", err),
    )
    return () => unsubscribe()
  }, [effectiveUserId])

  /* ─── Application + profiles + ratings + cached AI, in one pass ──────────
     The old file had three overlapping effects that each refetched every
     universalProfile, plus a cached-AI effect keyed on allSuppliers.length
     that also set allSuppliers. That is what made the route hang. ─────── */
  const loadEverything = useCallback(async () => {
    if (!effectiveUserId) return

    setLoading(true)
    setError(null)
    try {
      /* Which request are we scoring against? The id from the Applications
         page wins. Falling back to a document keyed on the user id keeps the
         old single-request behaviour working for anyone arriving directly. */
      let appSnap = null
      if (activeApplicationFilter) {
        const scoped = await getDoc(doc(db, "productApplications", activeApplicationFilter))
        if (scoped.exists()) appSnap = scoped
      }
      if (!appSnap) {
        const fallback = await getDoc(doc(db, "productApplications", effectiveUserId)).catch(() => null)
        if (fallback?.exists()) appSnap = fallback
      }
      if (!appSnap) {
        const scope = await resolveApplicationScope(auth.currentUser)
        if (scope) {
          const documents = await getScopedApplicationDocuments("productApplications", scope)
          documents.sort((a, b) => {
            const aTime = a.data().lastUpdated?.toMillis?.() || 0
            const bTime = b.data().lastUpdated?.toMillis?.() || 0
            return bTime - aTime
          })
          appSnap = documents[0] || null
        }
      }
      if (!appSnap) {
        setSuppliers([])
        setApplication(null)
        setError("Complete a product or service request first and your supplier matches will appear here.")
        return
      }
      const applicationData = { id: appSnap.id, ...appSnap.data() }
      setApplication(applicationData)

      /* Only the supplier profiles are needed to match. Ratings and saved AI scores are extras: if one can't be
         read the list still shows, without them (final QA, 22 Dec 2026: one refused read emptied the page). */
      const extra = (label, promise) => promise.catch((err) => { console.warn(`Supplier matches: ${label} could not be read`, err?.code || err); return null })
      const [profilesSnap, reviewsSnap, aiSnap] = await Promise.all([
        getDocs(collection(db, "universalProfiles")),
        extra("ratings", getDocs(collection(db, "supplierReviews"))),
        extra("saved AI scores", getDoc(doc(db, "aiSecondaryMatches", applicationData.id))),
      ])

      /* Ratings are keyed by supplierId. The reviews modal used to write only
         supplierName, so nothing it saved ever reached this aggregate — it now
         writes both and this reads the id. */
      const buckets = {}
      reviewsSnap?.forEach((d) => {
        const review = d.data()
        const key = review.supplierId
        if (!key) return
        if (!buckets[key]) buckets[key] = []
        buckets[key].push(Number(review.rating) || 0)
      })
      const ratingsData = {}
      Object.entries(buckets).forEach(([key, list]) => {
        ratingsData[key] = {
          average: list.reduce((sum, r) => sum + r, 0) / list.length,
          count: list.length,
        }
      })
      setRatings(ratingsData)

      const cachedAi = aiSnap?.exists() ? aiSnap.data().suppliers || {} : readAiResults("supplier", applicationData.id) || {}

      /* Who is listed (Products and services review, 14 Dec 2026): never the buyer's own profile, never a
         profile with no name or nothing on offer, never a supplier who misses a must-have, and each
         business once (the best-scoring copy wins when a profile was saved twice). */
      const ownCompany = applicationData.companyId || null
      const usable = profilesSnap.docs.filter((d) => {
        if (d.id === effectiveUserId) return false
        const data = d.data()
        if (ownCompany && data.companyId === ownCompany) return false
        const entity = data.entityOverview || {}
        if (!(entity.tradingName || entity.registeredName)) return false
        return hasSupplierCategoryData(data.productsServices || {})
      })
      const scoreOne = (docSnap) => {
          const data = { id: docSnap.id, ...docSnap.data() }
          const row = mapSupplier(data, docSnap.id)
          const result = calculateEnhancedMatchScore(applicationData, data, ratingsData)
          const ai = cachedAi[docSnap.id]
          const ratingInfo = ratingsData[docSnap.id] || { average: 0, count: 0 }

          const breakdown = result.breakdown || {}
          const enriched = {
            ...row,
            raw: data,
            excluded: !!result.excluded,
            missedMustHave: breakdown.missedMustHave || [],
            why: whyLine(breakdown, row),
            unmet: breakdown.unmet || [],
            rating: ratingInfo.average,
            ratingCount: ratingInfo.count,
            primaryMatchPercentage: result.totalScore,
            matchBreakdown: result.breakdown,
            aiMatchPercentage: ai ? ai.score : null,
            aiReasoning: ai ? ai.reasoning : null,
            aiCapabilities: ai ? ai.capabilities || [] : [],
            aiEligibility: getSupplierAiEligibility(data, effectiveUserId),
          }
          return { ...enriched, matchPercentage: getEffectiveMatchScore(enriched) }
      }
      // One profile with unexpected data is skipped, not allowed to stop the rest.
      const scored = usable
        .map((docSnap) => {
          try { return scoreOne(docSnap) } catch (err) { console.warn(`Supplier matches: profile ${docSnap.id} skipped`, err); return null }
        })
        .filter((s) => s && s.primaryMatchPercentage > 0)
      const left = scored.filter((s) => s.excluded && s.primaryMatchPercentage >= MATCH_THRESHOLD)
      const reasons = {}
      left.forEach((s) => s.missedMustHave.forEach((r) => { reasons[r] = (reasons[r] || 0) + 1 }))
      setLeftOut({ count: left.length, reasons })
      for (let i = scored.length - 1; i >= 0; i--) if (scored[i].excluded) scored.splice(i, 1)

      scored.sort((a, b) => b.matchPercentage - a.matchPercentage)
      const seen = new Set()
      const mapped = scored.filter((s) => {
        const key = s.name.toLowerCase().replace(/\b(pty|ltd|cc|inc|\(pty\))\b/g, "").replace(/[^a-z0-9]+/g, "")
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      setSuppliers(mapped)
    } catch (err) {
      console.error("Error loading supplier matches:", err)
      setError("Could not load supplier matches. Refresh to try again.")
    } finally {
      setLoading(false)
    }
  }, [effectiveUserId, activeApplicationFilter])

  /* "Make these preferred instead": every must-have on this request becomes a preference, then rescore. */
  const relaxMustHaves = useCallback(async () => {
    if (!application?.id) return
    const importance = { ...(application.matchingPreferences?.importance || {}) }
    ;["location", "bbeeLevel", "ownershipPrefs", "sectorExperience", "deliveryModes", "budget"].forEach((k) => {
      if (importance[k] === "mandatory") importance[k] = "preferred"
    })
    try {
      await setDoc(
        doc(db, "productApplications", application.id),
        { matchingPreferences: { importance, mustHave: [] }, lastUpdated: serverTimestamp() },
        { merge: true },
      )
      await loadEverything()
    } catch (err) {
      console.error("Could not update the request:", err)
    }
  }, [application, loadEverything])

  useEffect(() => {
    if (!authResolved) return
    if (!effectiveUserId) {
      setLoading(false)
      return
    }
    loadEverything()
  }, [authResolved, effectiveUserId, loadEverything])

  /* The request in scope, as the Application ID and Application Request
     columns show it. Every row is scored against this one request, so both
     read the same down the whole table. */
  const applicationMeta = useMemo(() => {
    if (!application) return { refId: "-", request: "-", fullId: null }
    return {
      refId: deriveAppId(application.id),
      request: describeApplication(application),
      fullId: application.id,
    }
  }, [application])

  const statusOf = useCallback((supplier) => normalizeSupplierStatus(records[supplier.id]?.status), [records])

  /* ─── Popups ────────────────────────────────────────────────────────── */
  const openPopup = (type, row, rect) => {
    let popupWidth
    let popupHeight
    switch (type) {
      case "match":
        popupWidth = 420
        popupHeight = 560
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

  /* ─── Writing status ────────────────────────────────────────────────── */
  const canAct = !isCompanyMember || ["owner", "admin"].includes(userRole)

  const writeRecord = useCallback(
    async (supplier, patch) => {
      if (!effectiveUserId) return
      await setDoc(
        doc(db, SME_SUPPLIER_COLLECTION, smeSupplierId(effectiveUserId, supplier.id)),
        {
          smeId: effectiveUserId,
          supplierId: supplier.id,
          supplierName: supplier.name,
          viewType: "sme",
          matchPercentage: supplier.matchPercentage || 0,
          updatedAt: serverTimestamp(),
          ...patch,
        },
        { merge: true },
      )
    },
    [effectiveUserId],
  )

  const handleSetStatus = async (supplier, nextStatus, { quiet = false } = {}) => {
    if (!canAct) {
      toast("warning", "Only company owners and admins can update supplier matches.", 4000)
      return
    }
    try {
      await writeRecord(supplier, { status: nextStatus, createdAt: records[supplier.id]?.dateMatched || serverTimestamp() })
      if (!quiet) toast("success", `${supplier.name} moved to ${nextStatus}.`)
    } catch (err) {
      console.error("Failed to update supplier status:", err)
      toast("error", "Could not update the status. Try again.", 4000)
    }
  }

  /* Opening a profile is what "Viewed" means, so record it. Without this the
     funnel could never show anything between New Match and Contacted. */
  const openDetails = (supplier) => {
    setActivePopup(null)
    setDetailsSupplier(supplier)
    if (statusOf(supplier) === "New Match" && !records[supplier.id]?.status && canAct) {
      handleSetStatus(supplier, "Viewed", { quiet: true })
    }
  }

  /* ─── Request a quote ───────────────────────────────────────────────── */
  const sendSupplierEmail = async (supplier, payload) => {
    try {
      const config = {
        serviceId: API_KEYS.SERVICE_ID_MESSAGES,
        templateId: API_KEYS.TEMPLATE_ID_MESSAGES,
        publicKey: API_KEYS.PUBLIC_KEY_ID_MESSAGES,
      }
      if (!window.emailjs) {
        emailjs.init(config.publicKey)
        window.emailjs = emailjs
      }

      const recipient = supplier.email
      if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
        console.warn("No usable email on the supplier profile, skipping the email notification.")
        return
      }

      await window.emailjs.send(
        config.serviceId,
        config.templateId,
        {
          to_email: recipient,
          subject: `Quote request from ${payload.smeName}`,
          from_name: "BIG Marketplace Africa",
          date: new Date().toLocaleDateString("en-ZA"),
          message:
            `Dear ${supplier.name},\n\n${payload.smeName} has requested a quote through BIG Marketplace Africa.\n\n` +
            `- Requirement: ${payload.request.serviceRequested}\n` +
            `- Location: ${payload.request.location}\n` +
            `- Budget: ${payload.request.budgetRange.min} to ${payload.request.budgetRange.max}\n` +
            `- Needed by: ${payload.request.deliveryTurnaround}\n` +
            `- Match score: ${payload.matchPercentage}%\n\n` +
            `Log in to respond with your quote.\n\nBIG Marketplace Africa`,
          portal_url: "https://www.bigmarketplace.africa/supplier/applications",
          has_attachments: "false",
          attachments_count: "0",
        },
        config.publicKey,
      )
    } catch (err) {
      // Email failing must never report the quote request itself as failed.
      console.error("Quote saved but the email notification failed:", err)
    }
  }

  const handleRequestQuote = async (supplier) => {
    setActivePopup(null)
    const user = auth.currentUser
    if (!user) {
      toast("error", "Log in to request a quote.")
      return
    }
    if (!canAct) {
      toast("warning", "Only company owners and admins can request quotes.", 4000)
      return
    }
    if (supplier.id === effectiveUserId) {
      toast("error", "That is your own profile.")
      return
    }

    setBusyId(supplier.id)
    try {
      const smeSnap = await getDoc(doc(db, "universalProfiles", effectiveUserId))
      const smeData = smeSnap.exists() ? smeSnap.data() : {}
      const smeName = smeData.entityOverview?.registeredName || smeData.entityOverview?.tradingName || "A Small Business"

      const request = {
        id: application?.id || "unknown",
        serviceRequested:
          getFirstCategory(application?.productsServices) ||
          application?.requestOverview?.purpose ||
          "Not specified",
        purpose: application?.requestOverview?.purpose || "Not specified",
        location: application?.requestOverview?.location || application?.matchingPreferences?.location || "Not specified",
        budgetRange: {
          min: application?.requestOverview?.minBudget || application?.matchingPreferences?.minBudget || "0",
          max: application?.requestOverview?.maxBudget || application?.matchingPreferences?.maxBudget || "0",
        },
        urgency: application?.applicationOverview?.urgency || "Not specified",
        deliveryTurnaround: application?.requestOverview?.endDate
          ? `By ${application.requestOverview.endDate}`
          : "Not specified",
      }

      const shared = {
        smeId: effectiveUserId,
        smeName,
        smeLocation: smeData.entityOverview?.location || "",
        smeSector: asList(smeData.entityOverview?.economicSectors).join(", "),
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierLocation: supplier.locationOnly,
        supplierSector: supplier.sector,
        // Kept so anything still reading the old shape keeps working. The old
        // writer had these two the wrong way round.
        customerId: effectiveUserId,
        customerName: smeName,
        submittedBy: user.uid,
        submittedByRole: userRole,
        applicationId: application?.id || null,
        originalRequest: request,
        matchPercentage: supplier.matchPercentage || 0,
        primaryMatchPercentage: supplier.primaryMatchPercentage || 0,
        aiMatchPercentage: supplier.aiMatchPercentage ?? null,
        matchBreakdown: supplier.matchBreakdown || null,
        status: "Quote Requested",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        // Both ends of the gap, so responsiveness can be measured later.
        smeActedAt: serverTimestamp(),
        firstRespondedAt: null,
      }

      // Viewing a supplier already created the SME's record. The rules then allow only a status change on it
      // (QA 21 Dec 2026: every quote to a viewed supplier failed). The supplier's copy carries the full request.
      const smeRef = doc(db, SME_SUPPLIER_COLLECTION, smeSupplierId(effectiveUserId, supplier.id))
      const smeExisting = await getDoc(smeRef).catch(() => null)
      await Promise.all([
        smeExisting?.exists()
          ? updateDoc(smeRef, { status: "Quote Requested", updatedAt: serverTimestamp(), matchPercentage: shared.matchPercentage, viewType: "sme" })
          : setDoc(smeRef, { ...shared, viewType: "sme" }, { merge: true }),
        setDoc(doc(db, SUPPLIER_SME_COLLECTION, supplierSmeId(supplier.id, effectiveUserId)), {
          ...shared,
          viewType: "supplier",
        }, { merge: true }),
      ])

      const applicationId = smeSupplierId(effectiveUserId, supplier.id)

      try {
        await Promise.all([
          addDoc(collection(db, "messages"), {
            to: supplier.id,
            toName: supplier.name,
            from: user.uid,
            fromName: smeName,
            subject: `Quote request from ${smeName}`,
            content:
              `Dear ${supplier.name},\n\n${smeName} has requested a quote.\n\n` +
              `Requirement: ${request.serviceRequested}\nLocation: ${request.location}\n` +
              `Budget: ${request.budgetRange.min} to ${request.budgetRange.max}\nNeeded by: ${request.deliveryTurnaround}\n\n` +
              `Log in to BIG Marketplace Africa to respond.\n\nBIG Marketplace Africa`,
            date: new Date().toISOString(),
            read: false,
            type: "inbox",
            applicationId,
            linkTo: "/opportunities/customers",
          }),
          addDoc(collection(db, "messages"), {
            to: user.uid,
            toName: smeName,
            from: user.uid,
            fromName: "BIG Marketplace",
            subject: `Quote requested from ${supplier.name}`,
            content:
              `Dear ${smeName},\n\nYour quote request to ${supplier.name} has been sent.\n\n` +
              `Supplier: ${supplier.name}\nOffering: ${supplier.productService}\nLocation: ${supplier.locationOnly}\n\n` +
              `You will be notified when they respond.\n\nBIG Marketplace Africa`,
            date: new Date().toISOString(),
            read: false,
            type: "inbox",
            applicationId,
            linkTo: "/requests/products-services?tab=suppliers",
          }),
        ])
      } catch (messageError) {
        console.error("Quote saved but the in-app messages failed:", messageError)
      }

      await sendSupplierEmail(supplier, { smeName, request, matchPercentage: supplier.matchPercentage || 0 })

      window.dispatchEvent(
        new CustomEvent("newNotification", {
          detail: {
            message: `Quote requested from ${supplier.name}`,
            type: "success",
            timestamp: new Date().toISOString(),
          },
          bubbles: true,
        }),
      )

      toast("success", `Quote requested from ${supplier.name}.`)
      if (onSupplierContacted) onSupplierContacted(supplier.id)
    } catch (err) {
      console.error("Error requesting a quote:", err)
      toast("error", "Could not send the quote request. Try again.", 4000)
    } finally {
      setBusyId(null)
    }
  }

  /* ─── AI analysis ───────────────────────────────────────────────────── */
  const runAiAnalysis = async () => {
    if (!application || suppliers.length === 0) {
      setAiError("There is nothing to analyse yet.")
      return
    }
    setAiRunning(true)
    setAiError("")
    setAiProgress({ current: 0, total: 0 })
    try {
      const { processed, analyzedCount, ineligibleCount, saved } = await runAiAnalysisForApplication(
        application,
        suppliers.map((s) => s.raw || s),
        { onProgress: setAiProgress, currentUserId: effectiveUserId },
      )

      setSuppliers((prev) =>
        prev.map((s) => {
          const ai = processed[s.id]
          if (!ai) return s
          const next = {
            ...s,
            aiMatchPercentage: ai.score,
            aiReasoning: ai.reasoning,
            aiCapabilities: ai.capabilities || [],
          }
          return { ...next, matchPercentage: getEffectiveMatchScore(next) }
        }),
      )

      toast(
        "success",
        `AI analysis complete — ${analyzedCount} supplier${analyzedCount === 1 ? "" : "s"} scored${
          ineligibleCount ? `, ${ineligibleCount} skipped as ineligible` : ""
        }.${saved === false ? " The scores show for this session only; they could not be saved yet." : ""}`,
        4000,
      )
    } catch (err) {
      console.error("AI analysis failed:", err)
      const message = err?.message?.includes("AI-eligible")
        ? err.message
        : "AI analysis failed. Wait a moment and try again."
      setAiError(message)
      toast("error", message, 4000)
    } finally {
      setAiRunning(false)
      setAiProgress({ current: 0, total: 0 })
    }
  }

  /* ─── Notes ─────────────────────────────────────────────────────────── */
  const saveNote = async () => {
    if (!noteTarget || !noteText.trim()) return
    try {
      await writeRecord(noteTarget, { notes: arrayUnion(noteText.trim()) })
      toast("success", "Note saved.")
    } catch (err) {
      console.error("Failed to save the note:", err)
      toast("error", "Could not save the note.", 4000)
    } finally {
      setNoteTarget(null)
      setNoteText("")
    }
  }

  /* ─── Filtering + sorting ───────────────────────────────────────────────
     Split in two on purpose. `preStageSuppliers` applies every filter except
     the pipeline stage; that list is what gets broadcast, so a card reading 8
     and the table showing 8 are the same 8 rows. ──────────────────────── */
  const preStageSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const record = records[s.id]
      if (record?.hidden) return false
      if (hasTooManyMissingFields(s)) return false
      if (showSavedOnly && !savedMatches[s.id]) return false
      if (filters?.search && !s.name.toLowerCase().includes(filters.search.toLowerCase())) return false
      if (s.matchPercentage < matchRange[0] || s.matchPercentage > matchRange[1]) return false
      // Weaker matches stay out of the way unless asked for, a low score band was picked, or the buyer
      // already saved or acted on the supplier.
      const lowBand = matchRange[0] < MATCH_THRESHOLD && matchRange[1] <= MATCH_THRESHOLD + 10
      if (!showWeaker && !lowBand && s.matchPercentage < MATCH_THRESHOLD && !savedMatches[s.id] && !record?.status) return false
      return true
    })
  }, [suppliers, records, matchRange, filters, showSavedOnly, savedMatches, showWeaker])

  /* Every supplier the pipeline should count, each with its resolved status.
     New Match has no stored record, so the pipeline cannot work this out on
     its own — it would have to infer it from a total. */
  useEffect(() => {
    if (typeof window === "undefined") return
    const payload = preStageSuppliers.map((s) => ({ id: s.id, name: s.name, status: statusOf(s) }))
    const emit = () => window.dispatchEvent(new CustomEvent(SUPPLIER_ROWS_EVENT, { detail: payload }))
    emit()
    window.addEventListener(SUPPLIER_ROWS_REQUEST_EVENT, emit)
    return () => window.removeEventListener(SUPPLIER_ROWS_REQUEST_EVENT, emit)
  }, [preStageSuppliers, statusOf])

  const weakerCount = useMemo(
    () => (showWeaker ? 0 : suppliers.filter((s) => s.matchPercentage < MATCH_THRESHOLD && !records[s.id]?.hidden).length),
    [suppliers, showWeaker, records],
  )

  const filteredSuppliers = useMemo(
    () => (activeStageFilter ? preStageSuppliers.filter((s) => statusOf(s) === activeStageFilter) : preStageSuppliers),
    [preStageSuppliers, activeStageFilter, statusOf],
  )

  useEffect(() => {
    if (onCountChange) onCountChange(filteredSuppliers.length)
    if (onSuppliersUpdate) onSuppliersUpdate(filteredSuppliers)
  }, [filteredSuppliers, onCountChange, onSuppliersUpdate])

  const matchRangeLabel = describeMatchRange(matchRange)
  const tableCellStyle = { fontSize: 14, color: "#372C27", lineHeight: 1.35 }

  const aiEligibleCount = useMemo(() => suppliers.filter((s) => s.aiEligibility?.eligible).length, [suppliers])
  const ineligibleSuppliers = useMemo(() => suppliers.filter((s) => !s.aiEligibility?.eligible), [suppliers])

  /* ─── Cells ─────────────────────────────────────────────────────────── */
  const scoreColor = (n) => (n > 75 ? "#48BB78" : n > 50 ? "#D69E2E" : "#E53E3E")

  const renderCell = (key, s) => {
    const style = tableCellStyle
    const record = records[s.id]

    switch (key) {
      case "applicationRequest":
        return (
          <td key={key} style={style}>
            <TruncatedText text={applicationMeta.request} maxLength={28} />
          </td>
        )

      case "match":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <div className="flex flex-col items-center gap-1 w-full">
              <div className="flex items-center gap-1">
                <span className="text-xs font-semibold" style={{ color: scoreColor(s.matchPercentage) }}>
                  {s.matchPercentage}%
                </span>
                <button
                  onClick={(e) => openPopupFromEvent("match", s, e)}
                  title="Why this match?"
                  aria-label={`Why this match for ${s.name}?`}
                  className="text-[#9E6E3C] hover:text-[#372C27]"
                >
                  <HelpCircle size={13} />
                </button>
              </div>
              <div className="w-full h-1.5 bg-[#F2F0E6] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max(0, Math.min(100, s.matchPercentage))}%`,
                    backgroundColor: scoreColor(s.matchPercentage),
                  }}
                />
              </div>
              {s.aiMatchPercentage !== null && (
                <span className="text-[9px] text-[#BCAE9C] uppercase tracking-wide">AI blended</span>
              )}
            </div>
          </td>
        )

      case "primaryMatch":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <span className="text-xs font-semibold" style={{ color: scoreColor(s.primaryMatchPercentage) }}>
              {s.primaryMatchPercentage}%
            </span>
          </td>
        )

      case "aiMatch":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            {s.aiMatchPercentage === null ? (
              <span className="text-[#BCAE9C] text-xs">Not run</span>
            ) : (
              <span className="text-xs font-semibold" style={{ color: scoreColor(s.aiMatchPercentage) }}>
                {s.aiMatchPercentage}%
              </span>
            )}
          </td>
        )

      case "productService":
        return (
          <td key={key} style={style}>
            <TruncatedText text={s.productService} maxLength={26} />
            {s.categoryCount > 1 && (
              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#6B6B6B] text-[10px] font-medium">
                +{s.categoryCount - 1} more
              </span>
            )}
          </td>
        )

      case "status": {
        const st = getStatusStyle(statusOf(s))
        return (
          <td key={key} style={style}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: st.color, color: st.textColor }}
            >
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: st.textColor }} />
              {statusOf(s)}
            </span>
          </td>
        )
      }

      case "bbbeeLevel":
        return (
          <td key={key} style={style}>
            {s.bbbeeLevel && s.bbbeeLevel !== "-" ? (
              <span className="inline-block px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-medium">
                {s.bbbeeLevel}
              </span>
            ) : (
              <span className="text-[#BCAE9C] text-xs">-</span>
            )}
          </td>
        )

      case "ownershipProfile":
        return (
          <td key={key} style={style}>
            {s.ownershipTags.length === 0 ? (
              <span className="text-[#BCAE9C] text-xs">Not specified</span>
            ) : (
              <div className="flex flex-wrap gap-1">
                {s.ownershipTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-medium whitespace-nowrap"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </td>
        )

      case "complianceStatus": {
        const tone =
          s.complianceStatus === "Fully compliant"
            ? { bg: "#E8F5E8", fg: "#388E3C" }
            : s.complianceStatus === "Partially compliant"
              ? { bg: "#FFF1DC", fg: "#F57C00" }
              : { bg: "#FFEBEE", fg: "#D32F2F" }
        return (
          <td key={key} style={style}>
            <span
              className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap"
              style={{ backgroundColor: tone.bg, color: tone.fg }}
            >
              {s.complianceStatus}
            </span>
          </td>
        )
      }

      case "documents":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            {s.documentCount || <span className="text-[#BCAE9C]">-</span>}
          </td>
        )

      case "dateMatched":
        return (
          <td key={key} style={style}>
            {formatDateValue(record?.dateMatched) || <span className="text-[#BCAE9C] text-xs">-</span>}
          </td>
        )

      case "notes": {
        const notes = record?.notes || []
        return (
          <td key={key} style={style}>
            {notes.length === 0 ? (
              <span className="text-[#BCAE9C] text-xs">-</span>
            ) : (
              <TruncatedText text={notes[notes.length - 1]} maxLength={30} />
            )}
          </td>
        )
      }

      default:
        return (
          <td key={key} style={style}>
            <TruncatedText text={s[key]} maxLength={26} />
          </td>
        )
    }
  }

  /* ─── Render ────────────────────────────────────────────────────────── */
  if (loading) {
    return <div className="p-10 text-center text-[#6B6B6B] text-sm">Loading supplier matches...</div>
  }

  if (error) {
    return (
      <div className="p-10 text-center">
        <p className="text-sm font-semibold text-[#372C27] m-0 mb-3">{error}</p>
        {onNewRequest && (
          <button onClick={onNewRequest} className="px-4 py-2 rounded-xl bg-[#6B6B6B] text-white text-sm font-semibold">
            Create a request
          </button>
        )}
      </div>
    )
  }


  /* Smart Table columns: supplier (pinned), match %, product or service, location, capacity and status by
     default; every other detail is under Columns. Cell content comes from renderCell. */
  const cellOf = (key) => (row) => renderCell(key, row)?.props?.children ?? null
  const SORT = {
    match: (s) => s.matchPercentage || 0,
    primaryMatch: (s) => s.primaryMatchPercentage || 0,
    aiMatch: (s) => (s.aiMatchPercentage === null ? null : s.aiMatchPercentage),
    status: (s) => statusOf(s),
    yearsOperating: (s) => Number.parseInt(s.yearsOperating, 10) || null,
    documents: (s) => s.documentCount || 0,
    dateMatched: (s) => toDateSafe(records[s.id]?.dateMatched)?.getTime() ?? null,
    applicationRequest: () => applicationMeta.request,
    notes: (s) => (records[s.id]?.notes || []).join(" "),
  }
  // Match and status drawn in the design kit; the rest come from renderCell.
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
    { key: "supplier", label: "Supplier", width: 280, pinned: true, wrap: true, sortValue: (s) => s.name, exportValue: (s) => s.name,
      render: (s) => {
        const incomplete = !s.verified && (s.productService === "-" || s.location === "-")
        return (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <SupplierMark name={s.name} logo={s.logo} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <strong style={{ color: "#1C1C1C", fontWeight: 600 }}>{s.name}</strong>
                {s.verified && <BadgeCheck size={14} color="#2E7D5B" aria-label="Verified supplier" />}
                {incomplete && <AlertCircle size={14} color="#B86E00" aria-label="Profile missing key details" />}
                <button type="button" onClick={() => openDetails(s)} aria-label={`View ${s.name}`} title="View supplier profile"
                  style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><Eye size={14} /></button>
              </div>
              {s.why && <div style={{ fontSize: 12.5, color: "#6B6B6B" }}>{s.why}</div>}
              {s.unmet?.length > 0 && <div style={{ fontSize: 12.5, color: "#8A5300" }}>Not shown yet: {s.unmet.join(", ")}</div>}
            </div>
          </div>
        )
      } },
    ...Object.keys(COLUMN_DEFS).map((key) => ({
      key,
      label: COLUMN_DEFS[key].label,
      width: COLUMN_DEFS[key].width,
      align: COLUMN_DEFS[key].align === "center" ? undefined : COLUMN_DEFS[key].align,
      defaultVisible: COLUMN_DEFS[key].visible !== false && key !== "applicationRequest",
      hint: COLUMN_DEFS[key].tooltip,
      wrap: !["match", "primaryMatch", "aiMatch", "status"].includes(key),
      filter: ["location", "status", "bbbeeLevel", "businessSize", "complianceStatus", "sector"].includes(key) ? "options" : undefined,
      sortValue: SORT[key] || ((s) => s[key]),
      exportValue: SORT[key] || ((s) => (Array.isArray(s[key]) ? s[key].join(", ") : s[key])),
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
          <h3 className="m-0 font-bold text-base" style={{ color: userRole === "viewer" ? "#B86E00" : "#0369a1" }}>
            Company supplier matches — role: {userRole?.toUpperCase()}
          </h3>
          <p className="m-0 mt-1 text-sm text-[#4a5568]">
            {canAct
              ? "You can request quotes and move suppliers through the pipeline."
              : "You have read-only access to these supplier matches."}
          </p>
        </div>
      )}

      {notification && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium border mb-3 ${
            notification.type === "success"
              ? "bg-green-50 text-green-800 border-green-200"
              : notification.type === "warning"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : notification.type === "info"
                  ? "bg-[#F6F5F2] text-[#372C27] border-[#F2F0E6]"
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

      {/* AI analysis strip */}
      <div className="bg-[#F6F5F2] border border-[#F2F0E6] rounded-2xl p-4 mb-4 flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#372C27] m-0 flex items-center gap-2">
            <Brain size={15} className="text-[#6B6B6B]" /> AI supplier analysis
          </h3>
          <p className="text-xs text-[#6B6B6B] m-0 mt-1">
            Reads each supplier's written descriptions against your request. {aiEligibleCount} of {suppliers.length}{" "}
            supplier{suppliers.length === 1 ? "" : "s"} have enough profile text to analyse.
          </p>
          {aiError && (
            <p className="text-xs text-[#D32F2F] m-0 mt-1 flex items-center gap-1">
              <AlertCircle size={12} /> {aiError}
            </p>
          )}
          {aiRunning && aiProgress.total > 0 && (
            <p className="text-xs text-[#6B6B6B] m-0 mt-1">
              Analysing {aiProgress.current} of {aiProgress.total}...
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {ineligibleSuppliers.length > 0 && (
            <button
              onClick={() => setShowIneligible((v) => !v)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-[#BCAE9C] text-[#372C27] hover:bg-[#F2F0E6]"
            >
              {showIneligible ? "Hide" : "Show"} skipped ({ineligibleSuppliers.length})
            </button>
          )}
          <button
            onClick={runAiAnalysis}
            disabled={aiRunning || aiEligibleCount === 0}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6B6B6B] text-white disabled:opacity-40"
          >
            {aiRunning ? "Analysing..." : "Run AI analysis"}
          </button>
        </div>
      </div>

      {showIneligible && ineligibleSuppliers.length > 0 && (
        <div className="bg-white border border-[#F2F0E6] rounded-2xl p-4 mb-4">
          <p className="text-xs font-semibold text-[#372C27] m-0 mb-2">
            Skipped by AI analysis — not enough profile text
          </p>
          <div className="flex flex-wrap gap-2">
            {ineligibleSuppliers.map((s) => (
              <span
                key={s.id}
                className="px-2.5 py-1 rounded-full text-xs bg-[#F2F0E6] text-[#372C27]"
                title={s.aiEligibility?.reason || "No reason recorded"}
              >
                {s.name}
              </span>
            ))}
          </div>
        </div>
      )}

      <SmartTable
        id="requests.supplierMatches"
        title="Supplier matches"
        columns={smartColumns}
        rows={filteredSuppliers}
        loading={loading}
        defaultSort={[{ key: "match", dir: "desc" }]}
        search={{ placeholder: "Search suppliers", text: (s) => [s.name, s.productService, s.location, s.sector].join(" ") }}
        exportName="Supplier matches"
        rowActionsLabel=""
        rowActionsWidth={290}
        rowActions={(s) => {
          const actions = getRowActions(statusOf(s))
          const isSaved = !!savedMatches[s.id]
          const isTerminal = !!actions.terminal
          const busy = busyId === s.id
          return (
            <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <button type="button" onClick={() => (actions.kind === "quote" ? handleRequestQuote(s) : openDetails(s))} disabled={busy || isTerminal} title={actions.primary}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, border: "none", fontSize: 13, fontWeight: 600, cursor: busy || isTerminal ? "default" : "pointer", fontFamily: "inherit",
                  background: isTerminal ? "#F1F1F1" : "#372C27", color: isTerminal ? "#6B6B6B" : "#FFFFFF" }}>
                {!isTerminal && !busy && <ArrowRight size={13} />}{busy ? "Working…" : actions.primary}
              </button>
              <button type="button" onClick={() => toggleSaved(s)} aria-pressed={isSaved} aria-label={isSaved ? "Remove from saved" : "Save"} title={isSaved ? "Remove from saved" : "Save"}
                style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", display: "grid", placeItems: "center", cursor: "pointer", color: isSaved ? "#9E6E3C" : "#6B6B6B" }}>
                <Bookmark size={14} fill={isSaved ? "#9E6E3C" : "none"} />
              </button>
              <button type="button" onClick={(e) => openPopupFromEvent("quickActions", s, e)} aria-label="More actions" title="More actions"
                style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", display: "grid", placeItems: "center", cursor: "pointer", color: "#372C27" }}>
                <MoreVertical size={14} />
              </button>
            </div>
          )
        }}
        toolbarExtra={
          <>
            {applicationMeta.fullId && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }} title="Every score in this table is against this request">
                <Hash size={13} /> {applicationMeta.refId}: {applicationMeta.request}
                {activeApplicationFilter && <button type="button" onClick={clearApplicationFilter} style={{ marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#372C27", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Clear</button>}
              </span>
            )}
            {matchRangeLabel && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}>
                <Target size={13} /> Match {matchRangeLabel} ({filteredSuppliers.length})
                <button type="button" onClick={clearMatchRange} style={{ marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#372C27", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Show all scores</button>
              </span>
            )}
            {activeStageFilter && <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}><Target size={13} /> Stage: {activeStageFilter}</span>}
            {leftOut.count > 0 && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#FFF1DC", color: "#8A5300" }}>
                <AlertCircle size={13} /> {leftOut.count} left out by your must-haves
                <button type="button" onClick={relaxMustHaves} style={{ marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#372C27", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Make them preferred</button>
              </span>
            )}
            {(weakerCount > 0 || showWeaker) && (
              <button type="button" onClick={() => setShowWeaker((v) => !v)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#1C1C1C" }}>
                {showWeaker ? "Hide weaker matches" : `Show ${weakerCount} weaker match${weakerCount === 1 ? "" : "es"}`}
              </button>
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
            <strong style={{ color: "#1C1C1C" }}>{suppliers.length === 0 ? "No supplier matches yet" : showSavedOnly ? "Nothing saved yet" : "No suppliers in this view"}</strong>
            <span style={{ color: "#6B6B6B" }}>{suppliers.length === 0 ? "Submit a request and we'll match it with suppliers on BIG Marketplace." : "Clear the score band or show weaker matches to see more."}</span>
          </div>
        }
      />

      {/* ─── Quick Actions popup ───────────────────────────────────────── */}
      {activePopup?.type === "quickActions" && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-xl shadow-2xl border border-[#F2F0E6] py-1 overflow-hidden"
            style={{ top: activePopup.position.y, left: activePopup.position.x, width: "224px" }}
          >
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#F2F0E6]">
              <span className="text-xs font-semibold text-[#372C27]">Quick Actions</span>
              <button onClick={closePopup} className="text-[#6B6B6B] hover:text-[#372C27]">
                <X size={14} />
              </button>
            </div>
            <button
              onClick={() => openDetails(activePopup.row)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Eye size={12} /> View Supplier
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
                const target = activePopup.row
                closePopup()
                handleSetStatus(target, "Shortlisted")
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Layers size={12} /> Add to Shortlist
            </button>
            <div className="border-t border-[#F2F0E6] my-1" />
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                handleRequestQuote(target)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Send size={12} /> Request Quote
            </button>
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                setNoteTarget(target)
                setNoteText("")
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <StickyNote size={12} /> Add Note
            </button>
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                const url = `${window.location.origin}/supplier/${target.id}`
                if (navigator.clipboard) {
                  navigator.clipboard
                    .writeText(url)
                    .then(() => toast("success", "Supplier link copied.", 2000))
                    .catch(() => toast("error", "Could not copy the link.", 3000))
                }
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Share2 size={12} /> Copy Share Link
            </button>
            <div className="border-t border-[#F2F0E6] my-1" />
            <button
              onClick={() => {
                const target = activePopup.row
                closePopup()
                handleSetStatus(target, "Declined")
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#D32F2F] hover:bg-[#F6F5F2] text-left"
            >
              <Flag size={12} /> Decline Supplier
            </button>
            <button
              onClick={async () => {
                const target = activePopup.row
                closePopup()
                try {
                  await writeRecord(target, { hidden: true })
                  toast("info", `${target.name} hidden from your matches.`)
                } catch (err) {
                  console.error("Could not hide the supplier:", err)
                  toast("error", "Could not hide that supplier.", 4000)
                }
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#D32F2F] hover:bg-[#F6F5F2] text-left"
            >
              <EyeOff size={12} /> Hide Match
            </button>
          </div>
        </PopupPortal>
      )}

      {/* ─── Why this match? ───────────────────────────────────────────── */}
      {activePopup?.type === "match" && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-2xl shadow-2xl border border-[#F2F0E6] overflow-hidden"
            style={{
              top: activePopup.position.y,
              left: activePopup.position.x,
              width: "420px",
              maxHeight: "560px",
              overflowY: "auto",
            }}
          >
            <div className="bg-gradient-to-br from-[#372C27] to-[#6B6B6B] p-4 text-white sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Why this match?</p>
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[260px]">{activePopup.row.name}</h3>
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
              {activePopup.row.aiMatchPercentage !== null ? (
                <div className="p-3 rounded-lg border border-[#F2F0E6] bg-[#F2F0E6] text-[11px] text-[#372C27]">
                  Blended score: {activePopup.row.aiMatchPercentage}% from the AI reading their descriptions and{" "}
                  {activePopup.row.primaryMatchPercentage}% from the structured profile fields, weighted 60/40.
                </div>
              ) : (
                <div className="p-3 rounded-lg border border-[#F2F0E6] bg-[#F6F5F2] text-[11px] text-[#6B6B6B]">
                  Structured fields only — run AI analysis to add a reading of their written descriptions.
                </div>
              )}

              {activePopup.row.aiReasoning && (
                <div className="p-3 rounded-lg border border-[#F2F0E6] bg-white text-[11px] text-[#372C27]">
                  <p className="font-semibold m-0 mb-1 flex items-center gap-1.5">
                    <Brain size={12} /> AI reasoning
                  </p>
                  <p className="m-0 text-[#6B6B6B] leading-relaxed">{activePopup.row.aiReasoning}</p>
                  {activePopup.row.aiCapabilities?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {activePopup.row.aiCapabilities.map((c) => (
                        <span key={c} className="px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[10px]">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activePopup.row.matchBreakdown &&
                Object.entries(activePopup.row.matchBreakdown).map(([key, c]) => {
                  const value = Math.round(typeof c === "object" ? c.score : c)
                  const color = value >= 75 ? "#22c55e" : value >= 50 ? "#B86E00" : "#ef4444"
                  return (
                    <div key={key} className="p-3 rounded-lg border border-[#F2F0E6] bg-[#F6F5F2] text-xs">
                      <div className="flex items-center justify-between mb-1.5 gap-2">
                        <span className="font-semibold text-[#372C27]">{CATEGORY_LABEL[key] || formatLabel(key)}</span>
                        <span className="font-bold flex-shrink-0" style={{ color }}>
                          {value}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#F2F0E6] rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: color }} />
                      </div>
                      {typeof c === "object" && c.detail && (
                        <p className="text-[11px] text-[#6B6B6B] m-0 mt-1.5">{c.detail}</p>
                      )}
                    </div>
                  )
                })}
            </div>
          </div>
        </PopupPortal>
      )}

      {/* Add note */}
      {mounted &&
        noteTarget &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000] p-4" onClick={() => setNoteTarget(null)}>
            <div className="bg-white rounded-2xl max-w-[420px] w-full p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-base font-semibold text-[#372C27] m-0 mb-3">Add a note on {noteTarget.name}</h3>
              <textarea
                autoFocus
                rows={4}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="What should your team know about this supplier?"
                className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm resize-none"
              />
              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setNoteTarget(null)} className="px-3 py-1.5 text-xs font-semibold text-[#6B6B6B]">
                  Cancel
                </button>
                <button
                  onClick={saveNote}
                  disabled={!noteText.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#6B6B6B] text-white text-xs font-semibold disabled:opacity-40"
                >
                  Save note
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {mounted && detailsSupplier && (
        <SupplierDetailsModal
          supplier={detailsSupplier}
          isOpen
          onClose={() => setDetailsSupplier(null)}
          onRequestQuote={() => handleRequestQuote(detailsSupplier)}
        />
      )}
    </div>
  )
}

export default SupplierTable