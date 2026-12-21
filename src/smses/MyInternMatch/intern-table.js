"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import {
  X,
  Eye,
  ChevronRight,
  LayoutGrid,
  ArrowRight,
  Bookmark,
  MoreVertical,
  HelpCircle,
  Calendar,
  Video,
  Target,
  MessageSquare,
  XCircle,
  Hash,
} from "lucide-react"
import {
  doc,
  getDoc,
  getDocs,
  query,
  where,
  collection,
  addDoc,
  updateDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import SmartTable from "../../components/smartTable/SmartTable"
import {
  getScopedApplicationDocuments,
  resolveApplicationScope,
} from "../../utils/application-scope"
import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { storage } from "../../firebaseConfig"
import { summaryAsProfile } from "../../Interns/sharing/sharing"
import "react-day-picker/dist/style.css"
import { createPortal } from "react-dom"
import emailjs from "@emailjs/browser"
import { API_KEYS } from "../../API"
import InternDetailsModal from "./InternDetailsModal"

/* ════════════════════════════════════════════════════════════════════════════
   Events the pipeline uses to talk to this table.
   ════════════════════════════════════════════════════════════════════════ */

export const INTERN_STAGE_FILTER_EVENT = "intern-pipeline-stage-filter"
export const INTERN_ROWS_EVENT = "intern-pipeline-rows"
export const INTERN_ROWS_REQUEST_EVENT = "intern-pipeline-rows-request"

/* Applications page → table. Detail is an internApplicationsV2 id to scope to,
   or null for "View All Matches". */
export const INTERN_APPLICATION_FILTER_EVENT = "intern-application-filter"

/* Applications page → table. Detail is a [min, max] score band, from the band
   picker on the row the user opened. */
export const INTERN_MATCH_RANGE_EVENT = "intern-match-range-filter"

/* ═══════════════════════════════════════════════════════════════════════════
   Shared helpers
   ═══════════════════════════════════════════════════════════════════════════ */

const formatLabel = (value) => {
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

  const shouldTruncate = text.length > maxLength
  const displayText = isExpanded || !shouldTruncate ? text : `${text.slice(0, maxLength)}...`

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

const getScoreColor = (score) => {
  if (score >= 80) return "#22c55e"
  if (score >= 60) return "#B86E00"
  return "#ef4444"
}

/* Every status the table can produce now has a colour. Completed previously
   carried Declined's pink background with Accepted's green text. */
const STATUS_TYPES = {
  Matched: { color: "#F2F0E6", textColor: "#754A2D" },
  Requested: { color: "#E8EAF6", textColor: "#3949AB" },
  Applied: { color: "#E3F2FD", textColor: "#1565C0" },
  Shortlisted: { color: "#FFF1DC", textColor: "#F57C00" },
  "Contacted/Interview": { color: "#F3E5F5", textColor: "#7B1FA2" },
  Confirmed: { color: "#E8F5E8", textColor: "#388E3C" },
  "Confirmed/Term Sheet Sign": { color: "#E8F5E8", textColor: "#388E3C" },
  Accepted: { color: "#E8F5E8", textColor: "#388E3C" },
  "Contract Signed": { color: "#E0F2F1", textColor: "#00695C" },
  Active: { color: "#E0F7FA", textColor: "#00838F" },
  Completed: { color: "#EDE7F6", textColor: "#4527A0" },
  Declined: { color: "#FFEBEE", textColor: "#D32F2F" },
}

const getStatusStyle = (status) => STATUS_TYPES[status] || { color: "#F5F5F5", textColor: "#666666" }

const firstUrl = (arr) => (Array.isArray(arr) && arr.length > 0 && arr[0] && arr[0].url ? arr[0].url : null)

const toDateSafe = (ts) => {
  if (!ts) return null
  if (typeof ts === "string") return new Date(ts)
  if (typeof ts.toDate === "function") return ts.toDate()
  if (ts.seconds != null) return new Date(ts.seconds * 1000)
  return null
}

const toISODateOnly = (value) => {
  if (!value || value === "Not specified") return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  return d.toISOString().slice(0, 10)
}

const formatAvailability = (value) => {
  if (!value || value === "Not specified") return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
}

/* The Applications page links here as
   /intern-matches-page?applicationId=<id>&matchMin=<n>&matchMax=<n>, so both
   the application scope and the score band survive the route change — an event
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

const PopupPortal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}


/* ═══════════════════════════════════════════════════════════════════════════
   Match scoring (unchanged)
   ═══════════════════════════════════════════════════════════════════════════ */

const calculateMatchScore = (internData, sponsorData) => {
  const internProfile = internData?.formData || {}
  const sponsorIR = sponsorData?.internshipRequest || {}
  const sponsorJob = sponsorData?.jobOverview || {}

  let score = 0

  const breakdown = {
    skillsMatch: { score: 0, maxScore: 30, matched: false, description: "", details: {} },
    workModeMatch: { score: 0, maxScore: 25, matched: false, description: "", details: {} },
    locationMatch: { score: 0, maxScore: 20, matched: false, description: "", details: {} },
    availabilityMatch: { score: 0, maxScore: 15, matched: false, description: "", details: {} },
    additionalFactors: { score: 0, maxScore: 10, matched: false, description: "", details: {} },
  }

  // 1. Skills/Role Match (30%)
  const internSkills = internProfile?.skillsInterests?.technicalSkills || []
  const sponsorRole = sponsorIR?.internRolesText || ""
  const sponsorSkills = sponsorJob?.preferredSkills || []

  let skillsMatch = false
  if (internSkills.length > 0 && (sponsorRole || sponsorSkills.length > 0)) {
    skillsMatch = internSkills.some(
      (skill) =>
        sponsorRole.toLowerCase().includes(skill.toLowerCase()) ||
        sponsorSkills.some((reqSkill) => reqSkill.toLowerCase().includes(skill.toLowerCase())),
    )
  }

  breakdown.skillsMatch.details = { internSkills, sponsorRole, sponsorSkills }

  if (skillsMatch) {
    breakdown.skillsMatch.score = 30
    breakdown.skillsMatch.matched = true
    breakdown.skillsMatch.description = `Your skills (${internSkills.join(", ")}) match the required role: ${sponsorRole}`
    score += 30
  } else {
    breakdown.skillsMatch.description =
      internSkills.length > 0
        ? `Your skills (${internSkills.join(", ")}) don't match the required role: ${sponsorRole || "Not specified"}`
        : "No technical skills specified in your profile"
  }

  // 2. Work Mode / Location Flexibility (25%)
  const internLocationFlexibility = internProfile?.academicOverview?.locationFlexibility || []
  const sponsorType = sponsorIR?.internType || ""

  let workModeMatch = false
  if (internLocationFlexibility.length > 0) {
    for (const flexibility of internLocationFlexibility) {
      const flexLower = flexibility.toLowerCase()
      const sponsorLower = sponsorType.toLowerCase()

      if (flexLower === "all") {
        workModeMatch = true
        break
      }
      if (flexLower === sponsorLower) {
        workModeMatch = true
        break
      }
      if (
        (flexLower === "hybrid" && (sponsorLower === "remote" || sponsorLower === "in-person")) ||
        (flexLower === "remote" && sponsorLower === "hybrid") ||
        (flexLower === "in-person" && sponsorLower === "hybrid")
      ) {
        workModeMatch = true
        break
      }
    }
  }

  breakdown.workModeMatch.details = { internFlexibility: internLocationFlexibility, sponsorType }

  if (workModeMatch) {
    breakdown.workModeMatch.score = 25
    breakdown.workModeMatch.matched = true
    breakdown.workModeMatch.description = `Your flexibility (${internLocationFlexibility.join(", ")}) is compatible with ${sponsorType}`
    score += 25
  } else {
    breakdown.workModeMatch.description = `Your flexibility (${internLocationFlexibility.join(", ")}) is not compatible with ${sponsorType}`
  }

  // 3. Location Match (20%)
  let locationScore = 0
  const isLocationRelevant = sponsorType.toLowerCase() === "in-person" || sponsorType.toLowerCase() === "hybrid"
  const internHasAll = internLocationFlexibility.some((flex) => flex.toLowerCase() === "all")
  const internHasRemoteOnly =
    internLocationFlexibility.length === 1 && internLocationFlexibility[0].toLowerCase() === "remote"
  const internHasRemote = internLocationFlexibility.some((flex) => flex.toLowerCase() === "remote")

  const sponsorProvince = sponsorJob?.province || ""
  const sponsorCities = sponsorJob?.cities || []
  const internProvinces = internProfile?.personalOverview?.provinces || []
  const internCities = internProfile?.personalOverview?.cities || []

  breakdown.locationMatch.details = {
    isLocationRelevant,
    sponsorProvince,
    sponsorCities,
    internProvinces,
    internCities,
    internHasAll,
    internHasRemote,
  }

  if (!isLocationRelevant || (internHasRemoteOnly && sponsorType.toLowerCase() === "remote")) {
    locationScore = 20
    breakdown.locationMatch.description = "Full score for remote work compatibility"
  } else if (internHasAll) {
    locationScore = 20
    breakdown.locationMatch.description = "Full score - you selected 'All' locations"
  } else if (internHasRemote && !isLocationRelevant) {
    locationScore = 20
    breakdown.locationMatch.description = "Full score for remote capability match"
  } else {
    const provinceMatch = internProvinces.some((province) => province.toLowerCase() === sponsorProvince.toLowerCase())
    const cityMatch = internCities.some((city) =>
      sponsorCities.some((sponsorCity) => city.toLowerCase() === sponsorCity.toLowerCase()),
    )

    if (provinceMatch || cityMatch) {
      locationScore = 20
      breakdown.locationMatch.description = `Location match: ${provinceMatch ? "Same province" : "Same city"}`
    } else if (internProvinces.length > 1 || internCities.length > 1) {
      locationScore = 10
      breakdown.locationMatch.description = "Partial score for geographic flexibility"
    } else if (internHasRemote && sponsorType.toLowerCase() === "hybrid") {
      locationScore = 15
      breakdown.locationMatch.description = "Partial score - remote capability with hybrid role"
    } else {
      breakdown.locationMatch.description = `No location match: You (${internProvinces.join(", ")}) vs Required (${sponsorProvince})`
    }
  }

  breakdown.locationMatch.score = locationScore
  score += locationScore

  // 4. Availability Date Match (15%)
  const internStartDate = internProfile?.skillsInterests?.availabilityStart || ""
  const sponsorStartDate = sponsorIR?.startDate || ""
  let availabilityScore = 0

  breakdown.availabilityMatch.details = { internStartDate, sponsorStartDate }

  if (internStartDate && sponsorStartDate) {
    const internStart = new Date(internStartDate)
    const sponsorStart = new Date(sponsorStartDate)
    const daysDiff = Math.abs((internStart - sponsorStart) / (1000 * 60 * 60 * 24))

    if (internStart <= sponsorStart) {
      availabilityScore = 15
      breakdown.availabilityMatch.description = `Perfect timing - you're available from ${internStartDate}, they need ${sponsorStartDate}`
    } else if (daysDiff <= 30) {
      availabilityScore = 10
      breakdown.availabilityMatch.description = `Good timing - only ${Math.round(daysDiff)} days difference`
    } else if (daysDiff <= 60) {
      availabilityScore = 5
      breakdown.availabilityMatch.description = `Acceptable timing - ${Math.round(daysDiff)} days difference`
    } else {
      breakdown.availabilityMatch.description = `Poor timing - ${Math.round(daysDiff)} days difference`
    }
  } else {
    breakdown.availabilityMatch.description = `Missing availability data: Your start: ${internStartDate || "Not set"}, Required: ${sponsorStartDate || "Not set"}`
  }

  breakdown.availabilityMatch.score = availabilityScore
  breakdown.availabilityMatch.matched = availabilityScore > 0
  score += availabilityScore

  // 5. Additional Factors (10%)
  const hasGradYear = internProfile.academicOverview?.graduationYear ? 1 : 0
  const hasInternType = sponsorIR.internType ? 1 : 0
  const additionalScore = hasGradYear + hasInternType

  breakdown.additionalFactors.score = additionalScore
  breakdown.additionalFactors.matched = additionalScore > 0
  breakdown.additionalFactors.details = {
    hasGradYear,
    hasInternType,
    graduationYear: internProfile.academicOverview?.graduationYear,
    internType: sponsorIR.internType,
  }

  if (additionalScore > 0) {
    breakdown.additionalFactors.description = `Profile completeness bonus: ${hasGradYear ? "Has graduation year" : ""} ${hasInternType ? "Has internship type" : ""}`
  } else {
    breakdown.additionalFactors.description = "No profile completeness bonus - missing graduation year or internship type"
  }

  score += additionalScore

  return { score: Math.min(score, 100), breakdown }
}

/* ─── Date + list dedupe helpers (mirrors SupportSMETable) ──────────── */

/* Dedupe by calendar day (year+month+day) so a date picked twice — or loaded
   from an existing availability slot with a slightly different timestamp —
   doesn't produce two rows. */
const dayKeyOf = (value) => {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

const dedupeAvailabilities = (list) => {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const key = dayKeyOf(item?.date)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}


/* Converts availability rows into the exact shape the calendar expects — the
   same shape SupportSMETable writes into smeCalendarEvents. */
const buildMeetingAvailableDates = (availabilityList, fallbackMeetingTime, defaultTimeZone) => {
  const slots = []

  if (Array.isArray(availabilityList) && availabilityList.length > 0) {
    // Already-deduped on the way in.
    dedupeAvailabilities(availabilityList).forEach((availability) => {
      if (!availability?.date) return
      const date = availability.date instanceof Date ? new Date(availability.date) : new Date(availability.date)
      if (Number.isNaN(date.getTime())) return

      const timeSlots = Array.isArray(availability.timeSlots) ? availability.timeSlots : []
      const firstTime = timeSlots[0]
      if (firstTime?.start) {
        const [hour, minute] = firstTime.start.split(":").map(Number)
        if (Number.isFinite(hour) && Number.isFinite(minute)) {
          date.setHours(hour, minute, 0, 0)
        }
      }

      slots.push({
        date: date.toISOString(),
        timeSlots,
        timeZone: availability.timeZone || defaultTimeZone,
        status: "available",
      })
    })
    return slots
  }

  if (fallbackMeetingTime) {
    const startDate = new Date(fallbackMeetingTime)
    if (!Number.isNaN(startDate.getTime())) {
      const endDate = new Date(startDate.getTime() + 30 * 60 * 1000)
      const pad = (n) => String(n).padStart(2, "0")
      slots.push({
        date: startDate.toISOString(),
        timeSlots: [
          {
            start: `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`,
            end: `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`,
          },
        ],
        timeZone: defaultTimeZone,
        status: "available",
      })
    }
  }

  return slots
}

export const calculateMatchScoreForSponsor = (smeData, internProfileData) => {
  const internProfile = internProfileData?.formData || {}
  const sponsorIR = smeData?.internshipRequest || {}
  const sponsorJob = smeData?.jobOverview || {}

  let score = 0

  const breakdown = {
    skillsMatch: { score: 0, maxScore: 30, matched: false, description: "", details: {} },
    workModeMatch: { score: 0, maxScore: 25, matched: false, description: "", details: {} },
    locationMatch: { score: 0, maxScore: 20, matched: false, description: "", details: {} },
    availabilityMatch: { score: 0, maxScore: 15, matched: false, description: "", details: {} },
    additionalFactors: { score: 0, maxScore: 10, matched: false, description: "", details: {} },
  }

  const internSkills = internProfile?.skillsInterests?.technicalSkills || []
  const sponsorRole = sponsorIR?.internRolesText || ""
  const sponsorSkills = sponsorJob?.preferredSkills || []

  let skillsMatch = false
  if (internSkills.length > 0 && (sponsorRole || sponsorSkills.length > 0)) {
    skillsMatch = internSkills.some(
      (skill) =>
        sponsorRole.toLowerCase().includes(skill.toLowerCase()) ||
        sponsorSkills.some((reqSkill) => reqSkill.toLowerCase().includes(skill.toLowerCase())),
    )
  }
  breakdown.skillsMatch.details = { internSkills, sponsorRole, sponsorSkills }
  if (skillsMatch) {
    breakdown.skillsMatch.score = 30
    breakdown.skillsMatch.matched = true
    breakdown.skillsMatch.description = "Skills align with role"
    score += 30
  } else {
    breakdown.skillsMatch.description = "Skills do not fully align with role"
  }

  const internLocationFlexibility = internProfile?.academicOverview?.locationFlexibility || []
  const sponsorType = sponsorIR?.internType || ""
  let workModeMatch = false
  if (internLocationFlexibility.length > 0) {
    for (const flexibility of internLocationFlexibility) {
      const flexLower = flexibility.toLowerCase()
      const sponsorLower = sponsorType.toLowerCase()
      if (
        flexLower === "all" ||
        flexLower === sponsorLower ||
        (flexLower === "hybrid" && (sponsorLower === "remote" || sponsorLower === "in-person")) ||
        (flexLower === "remote" && sponsorLower === "hybrid") ||
        (flexLower === "in-person" && sponsorLower === "hybrid")
      ) {
        workModeMatch = true
        break
      }
    }
  }
  breakdown.workModeMatch.details = { internFlexibility: internLocationFlexibility, sponsorType }
  if (workModeMatch) {
    breakdown.workModeMatch.score = 25
    breakdown.workModeMatch.matched = true
    breakdown.workModeMatch.description = "Work mode compatible"
    score += 25
  } else {
    breakdown.workModeMatch.description = "Work mode not compatible"
  }

  let locationScore = 0
  const isLocationRelevant = sponsorType.toLowerCase() === "in-person" || sponsorType.toLowerCase() === "hybrid"
  const internHasAll = internLocationFlexibility.some((flex) => flex.toLowerCase() === "all")
  const internHasRemoteOnly =
    internLocationFlexibility.length === 1 && internLocationFlexibility[0].toLowerCase() === "remote"
  const internHasRemote = internLocationFlexibility.some((flex) => flex.toLowerCase() === "remote")
  const sponsorProvince = sponsorJob?.province || ""
  const sponsorCities = sponsorJob?.cities || []
  const internProvinces = internProfile?.personalOverview?.provinces || []
  const internCities = internProfile?.personalOverview?.cities || []

  breakdown.locationMatch.details = {
    isLocationRelevant,
    sponsorProvince,
    sponsorCities,
    internProvinces,
    internCities,
    internHasAll,
    internHasRemote,
  }
  if (!isLocationRelevant || (internHasRemoteOnly && sponsorType.toLowerCase() === "remote")) {
    locationScore = 20
    breakdown.locationMatch.description = "Full score for remote work"
  } else if (internHasAll) {
    locationScore = 20
    breakdown.locationMatch.description = "Intern selected All locations"
  } else if (internHasRemote && !isLocationRelevant) {
    locationScore = 20
    breakdown.locationMatch.description = "Full score for remote capability"
  } else {
    const provinceMatch = internProvinces.some((p) => p.toLowerCase() === sponsorProvince.toLowerCase())
    const cityMatch = internCities.some((c) => sponsorCities.some((sc) => c.toLowerCase() === sc.toLowerCase()))
    if (provinceMatch || cityMatch) {
      locationScore = 20
      breakdown.locationMatch.description = "Location match found"
    } else if (internProvinces.length > 1 || internCities.length > 1) {
      locationScore = 10
      breakdown.locationMatch.description = "Partial location flexibility"
    } else if (internHasRemote && sponsorType.toLowerCase() === "hybrid") {
      locationScore = 15
      breakdown.locationMatch.description = "Remote capability with hybrid role"
    } else {
      breakdown.locationMatch.description = "No location match"
    }
  }
  breakdown.locationMatch.score = locationScore
  score += locationScore

  const internStartDate = internProfile?.skillsInterests?.availabilityStart || ""
  const sponsorStartDate = sponsorIR?.startDate || ""
  let availabilityScore = 0
  breakdown.availabilityMatch.details = { internStartDate, sponsorStartDate }
  if (internStartDate && sponsorStartDate) {
    const internStart = new Date(internStartDate)
    const sponsorStart = new Date(sponsorStartDate)
    const daysDiff = Math.abs((internStart - sponsorStart) / (1000 * 60 * 60 * 24))
    if (internStart <= sponsorStart) {
      availabilityScore = 15
      breakdown.availabilityMatch.description = "Perfect timing"
    } else if (daysDiff <= 30) {
      availabilityScore = 10
      breakdown.availabilityMatch.description = "Good timing"
    } else if (daysDiff <= 60) {
      availabilityScore = 5
      breakdown.availabilityMatch.description = "Acceptable timing"
    } else {
      breakdown.availabilityMatch.description = "Poor timing"
    }
  } else {
    breakdown.availabilityMatch.description = "Missing availability data"
  }
  breakdown.availabilityMatch.score = availabilityScore
  breakdown.availabilityMatch.matched = availabilityScore > 0
  score += availabilityScore

  const additionalScore =
    (internProfile.academicOverview?.graduationYear ? 1 : 0) + (sponsorIR.internType ? 1 : 0)
  breakdown.additionalFactors.score = additionalScore
  breakdown.additionalFactors.matched = additionalScore > 0
  breakdown.additionalFactors.details = {
    hasGradYear: internProfile.academicOverview?.graduationYear,
    hasInternType: sponsorIR.internType,
  }
  breakdown.additionalFactors.description = additionalScore > 0 ? "Profile completeness bonus" : "No bonus"
  score += additionalScore

  return { score: Math.min(score, 100), breakdown }
}

/* ═══════════════════════════════════════════════════════════════════════════
   Pipeline stages
   ═══════════════════════════════════════════════════════════════════════════ */

const APPLICATION_STAGES = [
  { id: "applied", name: "Applied" },
  { id: "requested", name: "Requested" },
  { id: "matched", name: "Matched" },
  { id: "shortlisted", name: "Shortlisted" },
  { id: "interviewed", name: "Contacted/Interview" },
  { id: "confirmed", name: "Confirmed" },
  { id: "confirmed_ts", name: "Confirmed/Term Sheet Sign" },
  { id: "accepted", name: "Accepted" },
  { id: "contract_signed", name: "Contract Signed" },
  { id: "active", name: "Active" },
  { id: "completed", name: "Completed" },
  { id: "declined", name: "Declined" },
]

const PIPELINE_STAGES = [
  "applied",
  "requested",
  "matched",
  "shortlisted",
  "interviewed",
  "confirmed",
  "accepted",
  "contract_signed",
  "active",
  "completed",
  "declined",
]

const STATUS_TO_PIPELINE_MAP = {
  Applied: "applied",
  Requested: "requested",
  Matched: "matched",
  Shortlisted: "shortlisted",
  "Contacted/Interview": "interviewed",
  Interviewed: "interviewed",
  Confirmed: "confirmed",
  "Confirmed/Term Sheet Sign": "confirmed",
  Accepted: "accepted",
  Contract_signed: "contract_signed",
  "Contract Signed": "contract_signed",
  Active: "active",
  Completed: "completed",
  Declined: "declined",
  Decline: "declined",
}

const CUSTOM_NEXT_STAGE_MAP = {
  applied: "interviewed",
  requested: "accepted",
  shortlisted: "Contacted/Interview", // Add this mapping
}

const computeNextStageName = (currentStage) => {
  if (!currentStage) return ""
  const pipelineStage = STATUS_TO_PIPELINE_MAP[currentStage] || currentStage.toLowerCase()
  const currentIndex = PIPELINE_STAGES.indexOf(pipelineStage)
  if (currentIndex === -1) return ""

  let nextStage = null
  if (CUSTOM_NEXT_STAGE_MAP[pipelineStage]) {
    nextStage = CUSTOM_NEXT_STAGE_MAP[pipelineStage]
  } else if (currentIndex < PIPELINE_STAGES.length - 1) {
    nextStage = PIPELINE_STAGES[currentIndex + 1]
  }
  if (!nextStage) return ""

  return nextStage
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

const NextStageIndicator = ({ currentStage }) => {
  const pipelineStage = currentStage ? STATUS_TO_PIPELINE_MAP[currentStage] || currentStage.toLowerCase() : null
  const currentIndex = pipelineStage ? PIPELINE_STAGES.indexOf(pipelineStage) : -1
  const nextStageName = computeNextStageName(currentStage)

  const pill = (text) => (
    <div
      style={{
        padding: "4px 8px",
        backgroundColor: "#F2F0E6",
        borderRadius: "4px",
        fontSize: "12px",
        color: "#6B6B6B",
        display: "inline-block",
      }}
    >
      {text}
    </div>
  )

  if (currentIndex === -1) return pill("Unknown stage")
  if (!nextStageName) return pill("Final stage")

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
      <ChevronRight size={14} color="#754A2D" />
      <span style={{ fontSize: "12px", fontWeight: "500", color: "#372C27" }}>{nextStageName}</span>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   Row actions.
   ═══════════════════════════════════════════════════════════════════════════ */

const INTERN_ROW_ACTIONS = {
  Matched: { primary: { label: "Shortlist", kind: "shortlist" } },
  Shortlisted: { primary: { label: "Contact/Interview", kind: "stage" } },
  Requested: { primary: { label: "View Status", kind: "stage" } },
  Applied: { primary: { label: "View Application", kind: "stage" } },
  "Contacted/Interview": { primary: { label: "Schedule Interview", kind: "stage" } },
  Confirmed: { primary: { label: "View Status", kind: "stage" } },
  "Confirmed/Term Sheet Sign": { primary: { label: "View Status", kind: "stage" } },
  Accepted: { primary: { label: "View Next Steps", kind: "stage" } },
  "Contract Signed": { primary: { label: "View Placement", kind: "stage" } },
  Active: { primary: { label: "View Placement", kind: "stage" } },
  Completed: { primary: { label: "View Outcome", kind: "stage" } },
  Declined: { primary: { label: "View Outcome", kind: "stage" } },
}

const getRowActions = (status) => INTERN_ROW_ACTIONS[status] || { primary: { label: "View Candidate", kind: "view" } }

/* ═══════════════════════════════════════════════════════════════════════════
   Column configuration.

   Candidate is the pinned first column and Action the pinned last column, so
   neither appears here — but both are resizable, via the reserved width keys
   below.
   ═══════════════════════════════════════════════════════════════════════════ */

const COLUMN_DEFS = {
  applicationRequest: { label: "Application Request", width: 186, filterType: "applicationRequest", visible: true, priority: 2, sortable: true, tooltip: "The internship you advertised that this candidate was matched to. Candidates matched before an application existed show a dash." },
  matchPercentage: { label: "Match %", align: "center", width: 136, filterType: "match", visible: true, priority: 1, sortable: true, tooltip: "How well this candidate fits the internship — skills, work mode, location, availability and profile completeness. Click the ? for the breakdown." },
  bigScore: { label: "Readiness / BIG Score", align: "center", width: 156, filterType: "bigScore", visible: true, priority: 2, sortable: true, tooltip: "The candidate's overall readiness: academic record, professional presentation, skills and work experience. Click the eye for the breakdown." },
  qualification: { label: "Qualification / Field", width: 178, filterType: "qualification", visible: true, priority: 3, sortable: true, tooltip: "The degree or certificate the candidate is studying for, and their field of study." },
  keySkills: { label: "Key Skills", width: 186, filterType: "keySkills", visible: true, priority: 3, sortable: false, tooltip: "Technical skills the candidate listed on their profile." },
  availability: { label: "Availability", width: 140, filterType: "availability", visible: true, priority: 2, sortable: true, tooltip: "The earliest date the candidate can start, and the hours they can commit." },
  status: { label: "Status", width: 132, filterType: "status", visible: true, priority: 1, sortable: true, tooltip: "Where this candidate sits in your pipeline, from Matched through to Completed or Declined." },

  institution: { label: "Institution", width: 158, filterType: "institution", visible: false, priority: 4, sortable: true, tooltip: "The university, university of technology or TVET college the candidate attends." },
  degree: { label: "Degree", width: 138, filterType: "degree", visible: false, priority: 4, sortable: true, tooltip: "The qualification the candidate is working towards." },
  field: { label: "Field", width: 138, filterType: "field", visible: false, priority: 4, sortable: true, tooltip: "The candidate's field of study." },
  location: { label: "Location", width: 132, filterType: "location", visible: false, priority: 4, sortable: true, tooltip: "Where the candidate is based." },
  locationFlexibility: { label: "Work Preference", width: 144, filterType: "locationFlexibility", visible: false, priority: 4, sortable: true, tooltip: "Whether the candidate can work remotely, in person, hybrid, or any of these." },
  languages: { label: "Languages", width: 138, filterType: "languages", visible: false, priority: 4, sortable: false, tooltip: "Languages the candidate speaks." },
  fundingProgramType: { label: "Funding Program", width: 150, filterType: "fundingProgramType", visible: false, priority: 4, sortable: true, tooltip: "Any bursary or funding programme sponsoring this candidate." },
  nextStage: { label: "Next Stage", width: 132, filterType: "nextStage", visible: false, priority: 4, sortable: false, tooltip: "The stage this application moves to next if you advance it." },
}

/* ─── Saved matches (bookmarks) ─────────────────────────────────────────── */
const SAVED_STORAGE_KEY = "intern-table-saved-v1"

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

/* Rows with barely any data are noise. Kept identical to the pipeline's copy —
   if you change it, change it there too, or the counts drift apart. */
const hasTooManyMissingFields = (intern) => {
  const fieldsToCheck = [
    intern.internName,
    intern.location,
    intern.institution,
    intern.degree,
    intern.field,
    intern.locationFlexibility,
    intern.role,
    intern.sponsorName,
    intern.fundingProgramType,
    intern.startDate,
    intern.matchPercentage?.toString(),
    intern.bigScore?.toString(),
  ]

  const missingCount = fieldsToCheck.filter((field) => {
    if (field === null || field === undefined) return true
    const stringField = field.toString().trim()
    return (
      stringField === "" ||
      stringField === "-" ||
      stringField === "Not specified" ||
      stringField === "Various" ||
      stringField === "unspecified" ||
      stringField === "Unknown" ||
      stringField === "N/A" ||
      stringField === "Not Provided" ||
      stringField === "0" ||
      stringField.toLowerCase() === "null" ||
      stringField.toLowerCase().includes("not specified") ||
      stringField.toLowerCase().includes("unspecified") ||
      stringField.toLowerCase().includes("tbd") ||
      stringField.toLowerCase().includes("anonymous")
    )
  }).length

  return missingCount > 4
}

/* ═══════════════════════════════════════════════════════════════════════════
   Component
   ═══════════════════════════════════════════════════════════════════════════ */

export function InternTablePage({ filters, stageFilter, applicationFilter, profileMatchesCount, onMatchesCountChange }) {
  const [interns, setInterns] = useState([])
  const [showInternDetails, setShowInternDetails] = useState(false)
  const [selectedInternDetails, setSelectedInternDetails] = useState(null)

  const [activePopup, setActivePopup] = useState(null)
  const [selectedInternForPopup, setSelectedInternForPopup] = useState(null)

  const [interviewDate, setInterviewDate] = useState("")
  const [interviewTime, setInterviewTime] = useState("")
  const [interviewLocation, setInterviewLocation] = useState("")
  const [formErrors, setFormErrors] = useState({})

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notification, setNotification] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedInternForStage, setSelectedInternForStage] = useState(null)
  const [updatedStages, setUpdatedStages] = useState({})
  const [meetingTime, setMeetingTime] = useState("")
  const [meetingLocation, setMeetingLocation] = useState("")
  const [meetingPurpose, setMeetingPurpose] = useState("")
  const [termSheetFile, setTermSheetFile] = useState(null)
  const [availabilities, setAvailabilities] = useState([])
  const [showCalendarPopup, setShowCalendarPopup] = useState(false)
  const [tempDates, setTempDates] = useState([])
  const [timeSlot, setTimeSlot] = useState({ start: "09:00", end: "17:00" })
  const [timeZone, setTimeZone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [selectedStage, setSelectedStage] = useState("")
  const [stageNotes, setStageNotes] = useState("")

  const [companyOwnerId, setCompanyOwnerId] = useState(null)
  const [isCompanyMember, setIsCompanyMember] = useState(false)
  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [userRole, setUserRole] = useState(null)

  const [savedMatches, setSavedMatches] = useState(() => loadSavedMatches())
  const [showSavedOnly, setShowSavedOnly] = useState(false)

  useEffect(() => {
    persistSavedMatches(savedMatches)
  }, [savedMatches])

  const savedCount = useMemo(() => Object.values(savedMatches).filter(Boolean).length, [savedMatches])

  const [eventStageFilter, setEventStageFilter] = useState(null)
  useEffect(() => {
    const onFilter = (e) => setEventStageFilter(e.detail ?? null)
    window.addEventListener(INTERN_STAGE_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(INTERN_STAGE_FILTER_EVENT, onFilter)
  }, [])
  const activeStageFilter = stageFilter ?? eventStageFilter

  /* internId -> { applicationFullId, applicationId, applicationRequest }.
     Built from internMatchResults, which is the only collection that ties a
     candidate back to an internApplicationsV2 document. */
  const [applicationsByIntern, setApplicationsByIntern] = useState({})

  /* Seeded from ?applicationId= so arriving from the Applications page works;
     the event covers the case where this table is already on screen. */
  const [eventApplicationFilter, setEventApplicationFilter] = useState(readApplicationIdFromUrl)
  useEffect(() => {
    const onFilter = (e) => setEventApplicationFilter(e.detail ?? null)
    window.addEventListener(INTERN_APPLICATION_FILTER_EVENT, onFilter)
    return () => window.removeEventListener(INTERN_APPLICATION_FILTER_EVENT, onFilter)
  }, [])
  const activeApplicationFilter = applicationFilter ?? eventApplicationFilter

  /* "View All Matches" drops the score band too — it arrived with the
     application, so leaving it behind would make the button look broken. */
  const clearApplicationFilter = () => {
    setEventApplicationFilter(null)
    window.dispatchEvent(new CustomEvent(INTERN_APPLICATION_FILTER_EVENT, { detail: null }))
    setMatchRange([0, 100])
    // Drop the params too, or a refresh would put the filter straight back.
    if (typeof window !== "undefined" && window.history?.replaceState) {
      const url = new URL(window.location.href)
      url.searchParams.delete("applicationId")
      url.searchParams.delete("matchMin")
      url.searchParams.delete("matchMax")
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`)
    }
  }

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
    window.addEventListener(INTERN_MATCH_RANGE_EVENT, onRange)
    return () => window.removeEventListener(INTERN_MATCH_RANGE_EVENT, onRange)
  }, [])

  const clearMatchRange = () => {
    setMatchRange([0, 100])
    stripMatchRangeParams()
  }

  const toast = useCallback((type, message, ms = 3000) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), ms)
  }, [])

  const toggleSaved = useCallback(
    (intern) => {
      const nowSaved = !savedMatches[intern.id]
      setSavedMatches((prev) => ({ ...prev, [intern.id]: nowSaved }))
      toast("success", nowSaved ? `${intern.internName} saved` : `${intern.internName} removed from saved`, 2000)
    },
    [savedMatches, toast],
  )

  /* ─── Message + meeting helpers (mirrors SupportSMETable) ──────────── */

const sendMessageToIntern = useCallback(
  async ({
    sponsorUser,
    intern,
    applicationId,
    subject,
    content,
    attachments = [],
    attachmentNames = [],
  }) => {
    // Allow a document-only message too.
    if (!content?.trim() && attachments.length === 0) return

    let sponsorName =
      sponsorUser.displayName ||
      sponsorUser.email?.split("@")[0] ||
      "Sponsor"

    try {
      const profileSnap = await getDoc(doc(db, "universalProfiles", sponsorUser.uid))
      if (profileSnap.exists()) {
        const data = profileSnap.data()
        sponsorName =
          data.entityOverview?.tradingName ||
          data.entityOverview?.registeredName ||
          sponsorName
      }
    } catch (error) {
      console.error("Could not load Sponsor name:", error)
    }

    const messagePayload = {
      from: sponsorUser.uid,
      fromName: sponsorName,
      to: intern.internId || intern.id,
      toName: intern.internName,
      subject,
      content: content || "",
      attachments,
      attachmentNames,
      date: new Date().toISOString(),
      applicationId,
    }

    await Promise.all([
      // Intern inbox copy
      addDoc(collection(db, "messages"), {
        ...messagePayload,
        type: "inbox",
        read: false,
        sender: sponsorName,
      }),
      // Sponsor sent copy
      addDoc(collection(db, "messages"), {
        ...messagePayload,
        type: "sent",
        read: true,
        sender: "You",
      }),
    ])
  },
  [],
)


  /* ─── Company membership ──────────────────────────────────────────────── */
  useEffect(() => {
    const isInvestorView = sessionStorage.getItem("investorViewMode") === "true"
    const viewingSMEId = sessionStorage.getItem("viewingSMEId")
    if (isInvestorView && viewingSMEId) {
      setEffectiveUserId(viewingSMEId)
      setUserRole("viewer")
      return
    }

    const checkCompanyMembership = async () => {
      const user = auth.currentUser
      if (!user) return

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
                setCompanyOwnerId(ownerId)
                setEffectiveUserId(ownerId)
              }
              return
            }
          }
          setIsCompanyMember(false)
          setEffectiveUserId(user.uid)
          setUserRole("owner")
        } else {
          setEffectiveUserId(user.uid)
          setUserRole("owner")
        }
      } catch (error) {
        console.error("Error checking company membership:", error)
        setEffectiveUserId(user.uid)
        setUserRole("owner")
      }
    }

    checkCompanyMembership()
  }, [])

  /* ─── Application join ────────────────────────────────────────────────
     This table lists every candidate profile plus everyone who applied, so it
     has no application in scope of its own. internMatchResults is what the
     matching backend writes and what the Applications page counts from, and
     each record carries an applicationId — so the two are stitched together
     here by intern id. Candidates with no record still appear, with a dash. */
  useEffect(() => {
    if (!effectiveUserId) return undefined

    let cancelled = false

    const loadApplicationLinks = async () => {
      try {
        const scope = await resolveApplicationScope(auth.currentUser)
        if (!scope) return
        const [matchSnap, appDocuments] = await Promise.all([
          getDocs(query(collection(db, "internMatchResults"), where("smeId", "==", effectiveUserId))),
          getScopedApplicationDocuments("internApplicationsV2", scope),
        ])

        // Application Request is the same label the Applications list shows in
        // its "Application" column.
        const titleByAppId = {}
        appDocuments.forEach((d) => {
          const data = d.data()
          const jobOverview = data.jobOverview || {}
          titleByAppId[d.id] = jobOverview.internshipTitle?.trim() || "Internship Application"
        })

        const links = {}
        matchSnap.forEach((d) => {
          const data = d.data()
          // Field name varies by writer, so try the ones in use rather than
          // assuming one and silently linking nothing.
          const internId = data.internId || data.applicantId || data.internProfileId || data.candidateId
          const appFullId = data.applicationId
          if (!internId || !appFullId) return
          const stamp = data.createdAt?.toMillis?.() || 0
          const existing = links[internId]
          if (existing && existing.stamp > stamp) return
          links[internId] = {
            stamp,
            applicationFullId: appFullId,
            applicationId: appFullId.slice(-8).toUpperCase(),
            applicationRequest: titleByAppId[appFullId] || "-",
          }
        })

        if (!cancelled) setApplicationsByIntern(links)
      } catch (error) {
        console.error("Failed to load application links:", error)
      }
    }

    loadApplicationLinks()
    return () => {
      cancelled = true
    }
  }, [effectiveUserId])

  /* ─── Data ────────────────────────────────────────────────────────────── */
  useEffect(() => {
    const fetchInternApplications = async () => {
      if (!effectiveUserId) return

      setLoading(true)
      try {
        const user = auth.currentUser
        if (!user) {
          setLoading(false)
          return
        }

        const smeUserId = effectiveUserId
        const smeUserDoc = await getDoc(doc(db, "universalProfiles", smeUserId))
        const smeUserData = smeUserDoc.exists() ? smeUserDoc.data() : {}

        const applicationsQuery = query(
          collection(db, "internshipApplications"),
          where("sponsorId", "==", smeUserId),
        )
        const applicationsSnapshot = await getDocs(applicationsQuery)

        const appliedInternIds = new Set()

        const applicationInterns = await Promise.all(
          applicationsSnapshot.docs.map(async (applicationDoc) => {
            try {
              const applicationData = applicationDoc.data()
              const internId = applicationData.applicantId
              if (!internId) return null

              appliedInternIds.add(internId)

              let profileData = {
                formData: {
                  personalOverview: {},
                  educationalBackground: {},
                  skillsInterests: {},
                  programAffiliation: {},
                  requiredDocuments: {},
                },
                userEmail: null,
                completedSections: {},
                createdAt: null,
                lastUpdated: null,
              }

              try {
                const summarySnap = await getDoc(doc(db, "internSummaries", internId))
                if (summarySnap.exists()) profileData = summaryAsProfile(summarySnap.data(), applicationData.shared)
              } catch (profileError) {
                console.error(`Failed to fetch summary for intern ${internId}:`, profileError?.code)
              }

              const formData = profileData.formData || {}
              const personalOverview = formData.personalOverview || {}
              const educationalBackground = formData.educationalBackground || {}
              const academicOverview = formData.academicOverview || {}
              const skillsInterests = formData.skillsInterests || {}
              const programAffiliation = formData.programAffiliation || {}
              const requiredDocuments = formData.requiredDocuments || profileData.requiredDocuments || {}

              let evaluationScores = {
                academic: applicationData.aiAcademicScore || 0,
                bigInternScore: applicationData.bigScore || applicationData.bigInternScore || 0,
                professionalPresentation: applicationData.aiPresentationScore || 0,
                professionalSkills: applicationData.aiProfessionalSkillsScore || 0,
                workExperience: applicationData.aiWorkExperienceScore || 0,
              }
              try {
                const evalDoc = await getDoc(doc(db, "internEvaluations", internId))
                if (evalDoc.exists()) {
                  const evalScores = evalDoc.data().scores || {}
                  evaluationScores = {
                    academic: evalScores.academic ?? evaluationScores.academic,
                    bigInternScore: evalScores.bigInternScore ?? evaluationScores.bigInternScore,
                    professionalPresentation:
                      evalScores.professionalPresentation ?? evaluationScores.professionalPresentation,
                    professionalSkills: evalScores.professionalSkills ?? evaluationScores.professionalSkills,
                    workExperience: evalScores.workExperience ?? evaluationScores.workExperience,
                  }
                }
              } catch (evalError) {
                console.warn(`Could not fetch live evaluation for intern ${internId}:`, evalError)
              }

              const matchPercentage =
                applicationData.matchPercentage || applicationData.matchAnalysis?.overallScore || 0

              const availabilityData = applicationData.availableDates
                ? applicationData.availableDates.map((avail) => ({ ...avail, date: new Date(avail.date) }))
                : []

              const extractDocUrl = (docArray) =>
                Array.isArray(docArray) && docArray.length > 0 ? docArray[0].url || null : null

              return {
                id: applicationDoc.id,
                internId,
                applicationId: applicationDoc.id,
                internName:
                  applicationData.applicantName ||
                  applicationData.internName ||
                  `${personalOverview.firstName || ""} ${personalOverview.lastName || ""}`.trim() ||
                  "Unnamed Intern",
                location:
                  applicationData.location || personalOverview.province || personalOverview.city || "Not specified",
                institution: applicationData.institution || educationalBackground.institution || "Not specified",
                degree:
                  applicationData.degree ||
                  educationalBackground.qualification ||
                  educationalBackground.degree ||
                  "Not specified",
                field:
                  applicationData.field ||
                  educationalBackground.fieldOfStudy ||
                  skillsInterests.industryInterests?.[0] ||
                  "Not specified",
                internType:
                  applicationData.internType ||
                  educationalBackground.currentLevel ||
                  skillsInterests.internTypePreference ||
                  "Not specified",
                yearOfStudy: academicOverview.yearOfStudy || educationalBackground.currentLevel || "Not specified",
                graduationYear: academicOverview.graduationYear || "Not specified",
                role: applicationData.role || skillsInterests.careerGoals || "Not specified",
                sponsorName: programAffiliation.sponsorName || "Not specified",
                fundingProgramType: applicationData.funding || programAffiliation.fundingType || "Not specified",
                startDate: applicationData.startDate || skillsInterests.availabilityStart || "Not specified",
                bigScore: evaluationScores.bigInternScore,
                evaluationScores,
                matchPercentage,
                status: applicationData.status || "Applied",
                pipelineStage: applicationData.status || "Applied",
                availableDates: availabilityData,
                locationFlexibility:
                  applicationData.locationFlexibility &&
                  applicationData.locationFlexibility[0] &&
                  applicationData.locationFlexibility[0] !== "N"
                    ? applicationData.locationFlexibility[0]
                    : skillsInterests.locationPreference && skillsInterests.locationPreference !== "N"
                      ? skillsInterests.locationPreference
                      : "Not specified",
                matchAnalysis: applicationData.matchAnalysis || null,
                profileEmail: profileData.userEmail || personalOverview.email,
                phone: personalOverview.phoneNumber,
                nationalId: personalOverview.nationalIdOrStudentNo,
                availabilityStart: skillsInterests.availabilityStart,
                availableHours: skillsInterests.availableHours,
                internTypePreference: skillsInterests.internTypePreference,
                languagesSpoken: skillsInterests.languagesSpoken || [],
                technicalSkills: skillsInterests.technicalSkills || [],
                industryInterests: skillsInterests.industryInterests || [],
                careerGoals: skillsInterests.careerGoals,
                cvUrl: extractDocUrl(requiredDocuments.cvFile),
                idDocumentUrl: extractDocUrl(requiredDocuments.idDocument),
                transcriptUrl: extractDocUrl(requiredDocuments.transcriptFile),
                motivationLetterUrl: extractDocUrl(requiredDocuments.motivationLetter),
                portfolioFileUrl: extractDocUrl(requiredDocuments.portfolioFile),
                proofOfStudyUrl: extractDocUrl(requiredDocuments.proofOfStudy),
                referencesUrl: extractDocUrl(requiredDocuments.references),
                completedSections: profileData.completedSections || {},
                profileCreatedAt: toDateSafe(profileData.createdAt),
                profileLastUpdated: toDateSafe(profileData.lastUpdated),
                applicationCreatedAt: applicationData.createdAt || null,
                applicationUpdatedAt: applicationData.updatedAt || null,
              }
            } catch {
              return null
            }
          }),
        )

        // Companies read the interns' summaries, never their full profiles (S3, QA 21 Dec 2026).
        const profilesSnapshot = await getDocs(query(collection(db, "internSummaries"), where("listed", "==", true)))

        const profileInterns = await Promise.all(
          profilesSnapshot.docs.map(async (docSnap) => {
            try {
              const internId = docSnap.id
              if (appliedInternIds.has(internId) || internId === smeUserId) return null

              const data = summaryAsProfile(docSnap.data())
              if (!data) return null

              const matchResult = calculateMatchScoreForSponsor(smeUserData, data)
              const matchPercentage = matchResult.score || (data.matchPercentage ?? 0)

              const fd = data.formData || {}
              const personalOverview = fd.personalOverview || {}
              const academicOverview = fd.academicOverview || {}
              const skillsInterests = fd.skillsInterests || {}
              const programAffiliation = fd.programAffiliation || {}
              const requiredDocs = fd.requiredDocuments || data.requiredDocuments || {}
              const experienceTrackRecord = fd.experienceTrackRecord || {}

              let evaluationScores = {
                academic: 0,
                bigInternScore: data.bigInternScore || 0,
                professionalPresentation: 0,
                professionalSkills: 0,
                workExperience: 0,
              }
              try {
                const evalDoc = await getDoc(doc(db, "internEvaluations", internId))
                if (evalDoc.exists()) {
                  const evalScores = evalDoc.data().scores || {}
                  evaluationScores = {
                    academic: evalScores.academic ?? 0,
                    bigInternScore: evalScores.bigInternScore ?? evaluationScores.bigInternScore,
                    professionalPresentation: evalScores.professionalPresentation ?? 0,
                    professionalSkills: evalScores.professionalSkills ?? 0,
                    workExperience: evalScores.workExperience ?? 0,
                  }
                }
              } catch (evalError) {
                console.warn(`Could not fetch live evaluation for intern ${internId}:`, evalError)
              }

              const hasRelevantData =
                personalOverview.fullName ||
                personalOverview.firstName ||
                academicOverview.institution ||
                (skillsInterests && Object.keys(skillsInterests).length > 0)

              if (!hasRelevantData) return null

              return {
                id: `profile_${internId}`,
                internId,
                applicationId: null,
                internName:
                  personalOverview.fullName ||
                  `${personalOverview.firstName || ""} ${personalOverview.lastName || ""}`.trim() ||
                  "Unnamed Intern",
                location:
                  Array.isArray(personalOverview.provinces) && personalOverview.provinces.length
                    ? personalOverview.provinces.join(", ")
                    : Array.isArray(personalOverview.cities) && personalOverview.cities.length
                      ? personalOverview.cities.join(", ")
                      : "Not specified",
                institution: academicOverview.institution || "Not specified",
                degree: academicOverview.degree || academicOverview.qualificationLevel || "Not specified",
                field:
                  academicOverview.fieldOfStudy ||
                  (Array.isArray(skillsInterests.industryInterests) && skillsInterests.industryInterests[0]) ||
                  "Not specified",
                internType: academicOverview.yearOfStudy || "Not specified",
                yearOfStudy: academicOverview.yearOfStudy || "Not specified",
                graduationYear: academicOverview.graduationYear || "Not specified",
                role:
                  Array.isArray(skillsInterests.technicalSkills) && skillsInterests.technicalSkills.length
                    ? skillsInterests.technicalSkills.join(", ")
                    : Array.isArray(experienceTrackRecord.type) && experienceTrackRecord.type.length
                      ? experienceTrackRecord.type.join(", ")
                      : "Not specified",
                sponsorName: programAffiliation.sponsorName || "Not specified",
                fundingProgramType: programAffiliation.fundingStatus || "Not specified",
                startDate: skillsInterests.availabilityStart || "Not specified",
                bigScore: evaluationScores.bigInternScore,
                evaluationScores,
                matchPercentage: matchPercentage || 0,
                status: "Matched",
                pipelineStage: "Matched",
                availableDates: [],
                locationFlexibility:
                  Array.isArray(academicOverview.locationFlexibility) &&
                  academicOverview.locationFlexibility.length > 0 &&
                  academicOverview.locationFlexibility[0] !== "N"
                    ? academicOverview.locationFlexibility.join(", ")
                    : "Not specified",
                matchAnalysis: matchResult,
                profileEmail: data.userEmail || personalOverview.email,
                phone: personalOverview.phoneNumber,
                nationalId: personalOverview.nationalIdOrStudentNo,
                availabilityStart: skillsInterests.availabilityStart,
                availableHours: skillsInterests.availableHours,
                internTypePreference: skillsInterests.internTypePreference,
                languagesSpoken: skillsInterests.languagesSpoken || [],
                technicalSkills: skillsInterests.technicalSkills || [],
                industryInterests: skillsInterests.industryInterests || [],
                careerGoals: skillsInterests.careerGoals,
                cvUrl: firstUrl(requiredDocs.cvFile),
                idDocumentUrl: firstUrl(requiredDocs.idDocument),
                transcriptUrl: firstUrl(requiredDocs.transcriptFile),
                motivationLetterUrl: firstUrl(requiredDocs.motivationLetter),
                portfolioFileUrl: firstUrl(requiredDocs.portfolioFile),
                proofOfStudyUrl: firstUrl(requiredDocs.proofOfStudy),
                referencesUrl: firstUrl(requiredDocs.references),
                completedSections: data.completedSections || {},
                profileCreatedAt: toDateSafe(data.createdAt),
                profileLastUpdated: toDateSafe(data.lastUpdated),
                applicationCreatedAt: null,
                applicationUpdatedAt: null,
              }
            } catch (err) {
              console.error("Error processing intern profile:", err)
              return null
            }
          }),
        )

        const allInterns = [...applicationInterns, ...profileInterns].filter(Boolean).map((row) => {
          const link = applicationsByIntern[row.internId]
          return {
            ...row,
            applicationRefId: link ? link.applicationId : "-",
            applicationFullId: link ? link.applicationFullId : null,
            applicationRequest: link ? link.applicationRequest : "-",
          }
        })
        allInterns.sort((a, b) => (b.matchPercentage || 0) - (a.matchPercentage || 0))

        setInterns(allInterns)

        if (typeof profileMatchesCount === "function") {
          profileMatchesCount(profileInterns.filter(Boolean).length)
        }
      } catch (error) {
        console.error("Error fetching intern applications:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchInternApplications()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveUserId, applicationsByIntern])

  /* ─── Popup plumbing ──────────────────────────────────────────────────── */
  const handleViewDetails = (intern) => {
    setSelectedInternDetails(intern)
    setShowInternDetails(true)
    setActivePopup(null)
  }

  // const loadApplicationAvailability = (intern) => {
  //   if (intern?.availableDates && Array.isArray(intern.availableDates)) {
  //     setAvailabilities(
  //       intern.availableDates.map((avail) => ({
  //         ...avail,
  //         date: new Date(avail.date),
  //         timeSlots: Array.isArray(avail.timeSlots) ? avail.timeSlots : [{ start: "09:00", end: "17:00" }],
  //         timeZone: avail.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  //       })),
  //     )
  //   } else {
  //     setAvailabilities([])
  //   }
  // }

  const openPopup = (type, intern, rect) => {
    let popupWidth
    let popupHeight
    switch (type) {
      case "bigScore":
        popupWidth = 380
        popupHeight = 450
        break
      case "match":
        popupWidth = 380
        popupHeight = 460
        break
      case "stage":
        popupWidth = 460
        popupHeight = 560
        break
      case "quickActions":
        popupWidth = 224
        popupHeight = 340
        break
      default:
        popupWidth = 300
        popupHeight = 300
    }

    let x = rect.left + rect.width / 2 - popupWidth / 2
    let y = rect.bottom + 8

    if (x + popupWidth > window.innerWidth - 20) x = window.innerWidth - popupWidth - 20
    if (x < 20) x = 20
    if (y + popupHeight > window.innerHeight - 20) y = rect.top - popupHeight - 8
    if (y < 20) y = 20

    setSelectedInternForPopup(intern)
    setActivePopup({ type, internKey: intern.id, position: { x, y }, rect })

    if (type === "stage") {
      setSelectedInternForStage(intern)
      setSelectedStage("")
      setStageNotes("")
      setInterviewDate("")
      setInterviewTime("")
      setInterviewLocation("")
      setMeetingTime("")
      setMeetingLocation("")
      setMeetingPurpose("")
      setTermSheetFile(null)
      setFormErrors({})
      loadApplicationAvailability(intern)
    }
  }

  const openPopupFromEvent = (type, intern, event) => {
    event.stopPropagation()
    openPopup(type, intern, event.currentTarget.getBoundingClientRect())
  }

  const closePopup = () => {
    setActivePopup(null)
    setSelectedInternForPopup(null)
    setShowCalendarPopup(false)
  }

  const handleStageAction = (intern, event) => {
    if (event) return openPopupFromEvent("stage", intern, event)
    const fallbackRect = activePopup?.rect || {
      left: window.innerWidth / 2 - 100,
      right: window.innerWidth / 2 + 100,
      top: window.innerHeight / 2 - 100,
      bottom: window.innerHeight / 2,
      width: 200,
      height: 34,
    }
    openPopup("stage", intern, fallbackRect)
  }

  const resetStageForm = () => {
    setSelectedInternForStage(null)
    setInterviewDate("")
    setInterviewTime("")
    setInterviewLocation("")
    setTermSheetFile(null)
    setFormErrors({})
    setAvailabilities([])
    setSelectedStage("")
    setStageNotes("")
    setMeetingTime("")
    setMeetingLocation("")
    setMeetingPurpose("")
  }

const handleTimeChange = (type, value) => setTimeSlot((prev) => ({ ...prev, [type]: value }))


/* Merge staged dates into availabilities, deduped on calendar day against
   both the existing list and each other. */
const saveSelectedDates = () => {
  const existingKeys = new Set(availabilities.map((a) => dayKeyOf(a.date)))
  const additions = []
  for (const date of tempDates) {
    const key = dayKeyOf(date)
    if (!key || existingKeys.has(key)) continue
    existingKeys.add(key)
    additions.push({
      date,
      timeSlots: [{ start: timeSlot.start, end: timeSlot.end }],
      timeZone,
      status: "available",
    })
  }
  setAvailabilities((prev) => dedupeAvailabilities([...prev, ...additions]))
  setShowCalendarPopup(false)
  setTempDates([])
}

const removeAvailability = (dateToRemove) => {
  const key = dayKeyOf(dateToRemove)
  setAvailabilities((prev) => prev.filter((avail) => dayKeyOf(avail.date) !== key))
}

/* Loading from the intern — collapse any dupes that arrived from earlier
   versions of the app. */
const loadApplicationAvailability = (intern) => {
  if (intern?.availableDates && Array.isArray(intern.availableDates)) {
    const mapped = intern.availableDates.map((avail) => ({
      ...avail,
      date: new Date(avail.date),
      timeSlots: Array.isArray(avail.timeSlots) && avail.timeSlots.length
        ? avail.timeSlots
        : [{ start: "09:00", end: "17:00" }],
      timeZone: avail.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    }))
    setAvailabilities(dedupeAvailabilities(mapped))
  } else {
    setAvailabilities([])
  }
}
  const getStageFields = (stage) => {
    const fields = {
      showMessage: true,
      showAvailability: false,
      showInterview: false,
      showMeeting: false,
      showTermSheet: false,
      showNextStageButton: true,
    }

    switch (stage) {
      case "Contacted/Interview":
      case "Interviewed":
        fields.showInterview = true
        fields.showMeeting = true
        break
      case "Confirmed/Term Sheet Sign":
        fields.showTermSheet = true
        fields.showMeeting = true
        break
      case "Confirmed":
        fields.showMeeting = true
        break
      default:
        break
    }

    if (stage === "Contacted/Interview" || stage === "Interviewed" || stage === "Confirmed") {
      fields.showAvailability = true
    }

    return fields
  }

  /* Shortlist without opening the popup. Profile rows have no application
     document yet, so one is created with a deterministic id. */
  const handleQuickStage = async (intern, nextStatus) => {
    if (isCompanyMember && !["owner", "admin", "manager"].includes(userRole)) {
      toast("warning", "You don't have permission to update application stages.", 4000)
      return
    }

    const user = auth.currentUser
    if (!user) {
      toast("error", "User not authenticated. Please log in.")
      return
    }

    const sponsorId = effectiveUserId
    const docId = intern.applicationId || `${sponsorId}_${intern.internId}`

    try {
      await setDoc(
        doc(db, "internshipApplications", docId),
        {
          applicantId: intern.internId,
          internId: intern.internId,
          internName: intern.internName,
          sponsorId,
          status: nextStatus,
          pipelineStage: nextStatus,
          matchPercentage: intern.matchPercentage,
          bigInternScore: intern.bigScore,
          lastUpdatedBy: user.uid,
          lastUpdatedByRole: userRole,
          updatedAt: serverTimestamp(),
          ...(intern.applicationId ? {} : { createdAt: serverTimestamp(), type: "Shortlisted Candidate" }),
        },
        { merge: true },
      )

      setInterns((prev) =>
        prev.map((row) =>
          row.id === intern.id
            ? { ...row, status: nextStatus, pipelineStage: nextStatus, applicationId: docId }
            : row,
        ),
      )
      setUpdatedStages((prev) => ({ ...prev, [intern.id]: nextStatus }))
      toast("success", `${intern.internName} moved to ${nextStatus}.`, 4000)
    } catch (error) {
      console.error("Quick stage update failed:", error)
      toast("error", `Could not update ${intern.internName}: ${error.message}`, 5000)
    }
  }

  const handleStageUpdate = async () => {
    if (isCompanyMember && !["owner", "admin", "manager"].includes(userRole)) {
      toast("warning", "You don't have permission to update application stages.", 4000)
      return
    }

    const stageFields = getStageFields(selectedStage)
    const errors = {}

    if (!selectedStage) errors.selectedStage = "Please select a new stage"

    if (stageFields.showMessage) {
      if (!stageNotes.trim()) {
        errors.stageNotes = "A message/note to the applicant is required"
      } else if (stageNotes.length < 10) {
        errors.stageNotes = "Message is too short (min 10 characters)"
      }
    }

    if (stageFields.showAvailability && availabilities.length === 0) {
      errors.availabilities = "Please select at least one availability slot"
    }

    if (stageFields.showMeeting) {
      if (!meetingLocation || !meetingLocation.trim()) errors.meetingLocation = "Meeting location is required"
      if (!meetingPurpose || !meetingPurpose.trim()) errors.meetingPurpose = "Meeting purpose is required"
    }

    if (stageFields.showTermSheet && !termSheetFile) {
      errors.termSheetFile = "Please upload the term sheet document"
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      return
    }

    setIsSubmitting(true)
    try {
      const user = auth.currentUser
      if (!user) throw new Error("User not authenticated")

      const sponsorId = effectiveUserId
      const internId = selectedInternForStage.id

      let attachmentUrl = null
      if (termSheetFile) {
        const storageRef = ref(storage, `internship_termsheets/${internId}/${termSheetFile.name}`)
        const snapshot = await uploadBytes(storageRef, termSheetFile)
        attachmentUrl = await getDownloadURL(snapshot.ref)
      }

      const updateData = {
        status: selectedStage,
        pipelineStage: selectedStage,
        updatedAt: serverTimestamp(),
        lastUpdatedBy: user.uid,
        lastUpdatedByRole: userRole,
        ...(stageNotes && { lastMessage: stageNotes }),
        ...(stageFields.showInterview && {
          interviewDetails: { date: interviewDate, time: interviewTime, location: interviewLocation },
        }),
      }

      if (stageFields.showAvailability && availabilities.length > 0) {
        updateData.availableDates = availabilities.map((avail) => ({
          date: avail.date.toISOString(),
          timeSlots: avail.timeSlots,
          timeZone: avail.timeZone,
          status: avail.status,
        }))
      }

      const applicationDocId = selectedInternForStage.applicationId || selectedInternForStage.id
      const docRef = doc(db, "internshipApplications", applicationDocId)

      const docSnapshot = await getDoc(docRef)
      if (!docSnapshot.exists()) throw new Error(`Application document ${applicationDocId} not found`)

      const applicationData = docSnapshot.data()
      const internUid = applicationData.applicantId

           await updateDoc(docRef, updateData)

      // ─────────────────────────────────────────────
      // MEETING REQUEST — same shape as SupportSMETable's smeCalendarEvents
      // ─────────────────────────────────────────────
      const proposedMeetingSlots = buildMeetingAvailableDates(
        updateData.availableDates || [],
        meetingTime,
        timeZone,
      )

      const meetingFeatureEnabled =
        stageFields.showMeeting || stageFields.showAvailability

      const meetingRequested =
        meetingFeatureEnabled &&
        (proposedMeetingSlots.length > 0 || (interviewDate && interviewTime))

      let meetingEventId = null

      if (meetingRequested) {
        const sponsorName = user.displayName || "Sponsor"
        const meetingLocationValue = (meetingLocation || interviewLocation || "").trim() || "Virtual"
        const meetingPurposeValue =
          (meetingPurpose || "").trim() || "Internship Meeting"

        // Deterministic id — safe to retry.
        meetingEventId = `sponsor_${applicationDocId}`

        const calendarEvent = {
          // Intern receiving the request
          internId: internUid,
          internName: selectedInternForStage.internName,

          // Sponsor requesting the meeting
          sponsorId,
          requesterId: user.uid,
          requesterName: sponsorName,
          requesterType: "Sponsor",
          createdBy: user.uid,
          createdByName: sponsorName,

          // Application relationship
          internshipApplicationId: applicationDocId,
          applicationId: applicationDocId,

          // Meeting details
          title: meetingPurposeValue,
          purpose: meetingPurposeValue,
          description:
            stageNotes?.trim() || `Meeting request from ${sponsorName}`,
          location: meetingLocationValue,
          availableDates: proposedMeetingSlots,
          timeZone: proposedMeetingSlots[0]?.timeZone || timeZone,

          // Workflow
          status: "pending",
          meetingStatus: "pending",
          requestType: "meeting_request",
          source: "sponsor",
          isInvitation: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }

        await setDoc(doc(db, "internCalendarEvents", meetingEventId), calendarEvent, { merge: true })
      }

      setInterns((prevInterns) =>
        prevInterns.map((intern) =>
          intern.id === internId
            ? {
                ...intern,
                status: selectedStage,
                pipelineStage: selectedStage,
                ...(stageNotes && { lastMessage: stageNotes }),
                ...(updateData.availableDates && { availableDates: updateData.availableDates }),
              }
            : intern,
        ),
      )

      setUpdatedStages((prev) => ({ ...prev, [internId]: selectedStage }))
      toast("success", `Application status updated to ${selectedStage} successfully`)
      closePopup()
      resetStageForm()

      // ─────────────────────────────────────────────
      // MESSAGE THE INTERN — mirrors sendMessageToSME
      // ─────────────────────────────────────────────
      if (stageNotes?.trim()) {
        try {
          let messageBody = stageNotes

          if (meetingRequested) {
            messageBody = `${stageNotes}

A meeting has been requested.

Purpose: ${(meetingPurpose || "").trim() || "Internship Meeting"}
Location: ${(meetingLocation || interviewLocation || "").trim() || "Virtual"}

Please open your Calendar to select and confirm one of the proposed time slots.`
          }

          await sendMessageToIntern({
            sponsorUser: user,
            intern: selectedInternForStage,
            applicationId: applicationDocId,
            subject: meetingRequested
              ? `Meeting Request — Internship Programme`
              : `Internship Application — ${selectedStage}`,
            content: messageBody,
            attachments: attachmentUrl ? [attachmentUrl] : [],
            attachmentNames: termSheetFile ? [termSheetFile.name] : [],
          })
        } catch (messageError) {
          console.error("Stage saved but message failed:", messageError)
        }
      }

      // ─────────────────────────────────────────────
      // EMAIL NOTIFICATION (kept — intern table already uses emailjs)
      // ─────────────────────────────────────────────
      let internEmail = null
      try {
        const internProfileSnap = await getDoc(doc(db, "internProfiles", internUid))
        if (internProfileSnap.exists()) {
          const internProfileData = internProfileSnap.data()
          internEmail =
            internProfileData.formData?.personalOverview?.email ||
            internProfileData.userEmail ||
            internProfileData.contactDetails?.email ||
            internProfileData.email
        }
      } catch (emailError) {
        console.error("Error fetching intern email:", emailError)
      }

      if (!internEmail) internEmail = selectedInternForStage.profileEmail

      if (internEmail) {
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

          const sponsorName = user?.displayName || "Internship Program Team"
          const internName = selectedInternForStage.internName

          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
          if (!emailRegex.test(internEmail)) throw new Error(`Invalid email format: "${internEmail}"`)

          let emailMessage = `Dear ${internName},\n\n`

          if (selectedStage === "Declined") {
            emailMessage += `We regret to inform you that your application has been moved to the "${selectedStage}" stage.\n\n`
          } else {
            emailMessage += `We are pleased to inform you that your application has progressed to the "${selectedStage}" stage.\n\n`
          }

          if (stageNotes) emailMessage += `Message from ${sponsorName}:\n${stageNotes}\n\n`

          if (meetingRequested) {
            emailMessage += `Meeting Details:\n`
            if (meetingLocation) emailMessage += `- Location: ${meetingLocation}\n`
            if (meetingPurpose) emailMessage += `- Purpose: ${meetingPurpose}\n\n`

            emailMessage += `Available Meeting Times:\n`
            proposedMeetingSlots.forEach((slot, idx) => {
              const dateStr = new Date(slot.date).toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })
              const timeStr = slot.timeSlots?.[0]
                ? `${slot.timeSlots[0].start} - ${slot.timeSlots[0].end} ${slot.timeZone}`
                : "Time not specified"
              emailMessage += `${idx + 1}. ${dateStr} (${timeStr})\n`
            })
            emailMessage += `\nPlease reply with your preferred meeting time from the above options.\n\n`
          }

          emailMessage += `Best regards,\n${sponsorName}\nInternship Program Team\nBIG Marketplace Africa`

          const templateParams = {
            to_email: internEmail,
            subject: `Internship Application Stage Update: ${selectedStage}`,
            from_name: sponsorName,
            date: new Date().toLocaleDateString(),
            message: emailMessage,
            portal_url: `https://www.bigmarketplace.africa/applications/${sponsorId}_${internId}`,
            has_attachments: termSheetFile ? "true" : "false",
            attachments_count: termSheetFile ? "1" : "0",
          }

          await window.emailjs.send(
            emailjsConfig.serviceId,
            emailjsConfig.templateId,
            templateParams,
            emailjsConfig.publicKey,
          )
        } catch (emailError) {
          console.error("Email to intern failed:", emailError)
        }
      }
    } catch (error) {
      console.error("Detailed error:", { message: error.message, code: error.code, stack: error.stack })
      toast("error", `Failed to update status: ${error.message}`, 5000)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRequestIntern = async (intern) => {
    try {
      const user = auth.currentUser
      if (!user) {
        toast("error", "User not authenticated. Please log in.")
        return
      }

      if (isCompanyMember && !["owner", "admin"].includes(userRole)) {
        toast("warning", "Only company owners and admins can request interns.", 4000)
        return
      }

      const internId = intern.internId
      const sponsorId = effectiveUserId

      let smeData = {}
      try {
        const smeDoc = await getDoc(doc(db, "universalProfiles", sponsorId))
        smeData = smeDoc.exists() ? smeDoc.data() : {}
      } catch (smeError) {
        console.warn("Could not retrieve SME profile:", smeError)
      }

      let internshipInformation = {}
      try {
        const smeDoc = await getDoc(doc(db, "internApplications", sponsorId))
        internshipInformation = smeDoc.exists() ? smeDoc.data() : {}
      } catch (smeError) {
        console.warn("Could not retrieve internship request:", smeError)
      }

      let internData = {}
      try {
        // The summary only: the intern decides what else to share when they reply.
        const internDoc = await getDoc(doc(db, "internSummaries", intern.internId))
        internData = internDoc.exists() ? summaryAsProfile(internDoc.data()) : {}
      } catch (internError) {
        console.warn("Could not retrieve intern profile:", internError)
      }

      let evaluationScores = {
        academic: 0,
        bigInternScore: 0,
        professionalPresentation: 0,
        professionalSkills: 0,
        workExperience: 0,
        lastUpdated: null,
        updatedAt: null,
      }

      try {
        const evaluationDoc = await getDoc(doc(db, "internEvaluations", intern.internId))
        if (evaluationDoc.exists()) {
          const evalData = evaluationDoc.data()
          evaluationScores = {
            academic: evalData.scores?.academic || 0,
            bigInternScore: evalData.scores?.bigInternScore || 0,
            professionalPresentation: evalData.scores?.professionalPresentation || 0,
            professionalSkills: evalData.scores?.professionalSkills || 0,
            workExperience: evalData.scores?.workExperience || 0,
            lastUpdated: evalData.scores?.lastUpdated || null,
            updatedAt: evalData.scores?.updatedAt || null,
          }
        }
      } catch (evaluationError) {
        console.warn("Could not retrieve evaluation scores:", evaluationError)
      }

      const requestDocId = `${sponsorId}_${internId}`
      const internFormData = internData.formData || {}
      const internProfile = internData.entityOverview || {}
      const matchResult = calculateMatchScore(internData, smeData)

      const requestData = {
        applicantId: internId,
        internId,
        internName: intern.internName || internFormData.personalOverview?.fullName || "Anonymous Intern",
        internEmail: intern.profileEmail || internFormData.personalOverview?.email || "Not provided",
        institution:
          intern.institution ||
          internFormData.academicOverview?.institution ||
          internProfile.organizationName ||
          "Not Provided",
        degree: intern.degree || internFormData.academicOverview?.degree || internFormData.studyLevel || "Not Provided",
        field: intern.field || internFormData.academicOverview?.fieldOfStudy || internFormData.sector || "Not Provided",
        locationFlexibility:
          intern.locationFlexibility ||
          internFormData.academicOverview?.locationFlexibility ||
          internFormData.locationFlexibility ||
          "Not Provided",
        technicalSkills: intern.technicalSkills || internFormData.skillsInterests?.technicalSkills || [],
        availabilityStart:
          intern.availabilityStart || internFormData.skillsInterests?.availabilityStart || "Not specified",
        provinces: internFormData.personalOverview?.provinces || [],
        cities: internFormData.personalOverview?.cities || [],
        sponsorId,
        submittedBy: user.uid,
        submittedByRole: userRole,
        sponsorName:
          smeData.entityOverview?.tradingName || smeData.entityOverview?.registeredName || "Our Organization",
        sponsorEmail: user.email || smeData.contactEmail || "Not provided",
        location: smeData.location || smeData.entityOverview?.location || "N/A",
        type: "Internship Request",
        role: internshipInformation.internshipRequest?.internRolesText || smeData.jobOverview?.roleTitle || "N/A",
        sector: smeData.sector || smeData.entityOverview?.sector || "N/A",
        funding: smeData.fundingAvailable || "No",
        fundType: smeData.fundingType || "not specified",
        startDate: smeData.internshipRequest?.startDate || "TBD",
        requestedDate: new Date().toISOString(),
        aiAcademicScore: evaluationScores.academic,
        aiProfessionalSkillsScore: evaluationScores.professionalSkills,
        aiWorkExperienceScore: evaluationScores.workExperience,
        aiPresentationScore: evaluationScores.professionalPresentation,
        bigInternScore: evaluationScores.bigInternScore,
        evaluationLastUpdated: evaluationScores.lastUpdated,
        evaluationUpdatedAt: evaluationScores.updatedAt,
        matchAnalysis: {
          overallScore: matchResult.score,
          calculatedAt: new Date().toISOString(),
          breakdown: {
            skillsMatch: {
              score: matchResult.breakdown.skillsMatch.score,
              maxScore: matchResult.breakdown.skillsMatch.maxScore,
              matched: matchResult.breakdown.skillsMatch.matched,
              description: matchResult.breakdown.skillsMatch.description,
              applicantSkills: matchResult.breakdown.skillsMatch.details.internSkills,
              requiredRole: matchResult.breakdown.skillsMatch.details.sponsorRole,
              preferredSkills: matchResult.breakdown.skillsMatch.details.sponsorSkills,
            },
            workModeCompatibility: {
              score: matchResult.breakdown.workModeMatch.score,
              maxScore: matchResult.breakdown.workModeMatch.maxScore,
              matched: matchResult.breakdown.workModeMatch.matched,
              description: matchResult.breakdown.workModeMatch.description,
              applicantFlexibility: matchResult.breakdown.workModeMatch.details.internFlexibility,
              requiredType: matchResult.breakdown.workModeMatch.details.sponsorType,
            },
            locationCompatibility: {
              score: matchResult.breakdown.locationMatch.score,
              maxScore: matchResult.breakdown.locationMatch.maxScore,
              matched: matchResult.breakdown.locationMatch.score > 0,
              description: matchResult.breakdown.locationMatch.description,
              applicantProvinces: matchResult.breakdown.locationMatch.details.internProvinces,
              applicantCities: matchResult.breakdown.locationMatch.details.internCities,
              sponsorProvince: matchResult.breakdown.locationMatch.details.sponsorProvince,
              sponsorCities: matchResult.breakdown.locationMatch.details.sponsorCities,
            },
            availabilityAlignment: {
              score: matchResult.breakdown.availabilityMatch.score,
              maxScore: matchResult.breakdown.availabilityMatch.maxScore,
              matched: matchResult.breakdown.availabilityMatch.matched,
              description: matchResult.breakdown.availabilityMatch.description,
              applicantStartDate: matchResult.breakdown.availabilityMatch.details.internStartDate,
              sponsorStartDate: matchResult.breakdown.availabilityMatch.details.sponsorStartDate,
            },
            profileCompleteness: {
              score: matchResult.breakdown.additionalFactors.score,
              maxScore: matchResult.breakdown.additionalFactors.maxScore,
              matched: matchResult.breakdown.additionalFactors.matched,
              description: matchResult.breakdown.additionalFactors.description,
            },
          },
        },
        matchPercentage: matchResult.score,
        status: "Requested",
        pipelineStage: "Requested",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      const strongPoints = []
      const weakPoints = []
      const recommendations = []
      const { breakdown } = matchResult

      if (breakdown.skillsMatch.matched) {
        strongPoints.push("Skills align with role requirements")
      } else {
        weakPoints.push("Skills may not fully match role requirements")
        recommendations.push("Consider highlighting transferable skills")
      }

      if (breakdown.workModeMatch.matched) {
        strongPoints.push("Work mode preferences are compatible")
      } else {
        weakPoints.push("Work mode preferences don't match")
        recommendations.push("Consider discussing flexibility in work arrangements")
      }

      if (breakdown.locationMatch.score >= 15) {
        strongPoints.push("Good location compatibility")
      } else if (breakdown.locationMatch.score > 0) {
        strongPoints.push("Some location flexibility")
      } else {
        weakPoints.push("Location requirements not met")
        recommendations.push("Discuss remote work possibilities or relocation")
      }

      if (breakdown.availabilityMatch.matched) {
        strongPoints.push("Availability aligns with timeline")
      } else {
        weakPoints.push("Availability doesn't match preferred timeline")
        recommendations.push("Discuss flexible start dates")
      }

      if (evaluationScores.bigInternScore >= 70) {
        strongPoints.push("High overall evaluation score")
      } else if (evaluationScores.bigInternScore >= 50) {
        strongPoints.push("Good evaluation score")
      } else if (evaluationScores.bigInternScore > 0) {
        weakPoints.push("Lower evaluation score")
        recommendations.push("Consider highlighting achievements and growth potential")
      }

      requestData.matchAnalysis.matchSummary = {
        strongPoints,
        weakPoints,
        recommendations,
        overallAssessment:
          matchResult.score >= 80
            ? "Excellent Match"
            : matchResult.score >= 60
              ? "Good Match"
              : matchResult.score >= 40
                ? "Fair Match"
                : "Poor Match",
      }

      await setDoc(doc(db, "internshipApplications", requestDocId), requestData, { merge: true })

      setInterns((prev) =>
        prev.map((row) =>
          row.id === intern.id
            ? { ...row, status: "Requested", pipelineStage: "Requested", applicationId: requestDocId }
            : row,
        ),
      )
      setUpdatedStages((prev) => ({ ...prev, [intern.id]: "Requested" }))

      try {
        let internEmail = null
        try {
          const internProfileSnap = await getDoc(doc(db, "internProfiles", intern.internId))
          if (internProfileSnap.exists()) {
            const internProfileData = internProfileSnap.data()
            internEmail =
              internProfileData.formData?.personalOverview?.email ||
              internProfileData.userEmail ||
              internProfileData.contactDetails?.email ||
              internProfileData.email
          }
        } catch (emailError) {
          console.error("Error fetching intern email for request:", emailError)
        }

        if (!internEmail) internEmail = intern.profileEmail

        if (internEmail) {
          const emailjsConfig = {
            serviceId: API_KEYS.SERVICE_ID_MESSAGES,
            templateId: API_KEYS.TEMPLATE_ID_MESSAGES,
            publicKey: API_KEYS.PUBLIC_KEY_ID_MESSAGES,
          }

          if (!window.emailjs) {
            emailjs.init(emailjsConfig.publicKey)
            window.emailjs = emailjs
          }

          const sponsorName = user?.displayName || "Our Organization"

          const emailMessage = `Dear ${intern.internName},\n\n
We are excited to inform you that ${sponsorName} has requested you for an internship opportunity!\n\n
Position: ${requestData.role}\n
Location: ${requestData.location}\n
Start Date: ${requestData.startDate}\n\n
Your profile stood out to us because of your strong match with our requirements. We would like to discuss this opportunity further with you.\n\n
Please log into your BIG Marketplace Africa account to view the full details and respond to this request.\n\n
Best regards,\n${sponsorName}\nInternship Program Team\nBIG Marketplace Africa`

          await window.emailjs.send(
            emailjsConfig.serviceId,
            emailjsConfig.templateId,
            {
              to_email: internEmail,
              subject: `New Internship Request from ${sponsorName}`,
              from_name: sponsorName,
              date: new Date().toLocaleDateString(),
              message: emailMessage,
              portal_url: `https://www.bigmarketplace.africa/applications/${sponsorId}_${internId}`,
              has_attachments: "false",
              attachments_count: "0",
            },
            emailjsConfig.publicKey,
          )
        }
      } catch (emailError) {
        console.error("Internship request email failed:", emailError)
      }

      const event = new CustomEvent("newNotification", {
        detail: {
          message: `New internship request from ${requestData.sponsorName} for ${requestData.role}!`,
          type: "info",
          timestamp: new Date().toISOString(),
          recipientId: internId,
        },
        bubbles: true,
        cancelable: true,
        composed: true,
      })
      setTimeout(() => window.dispatchEvent(event), 100)

      toast("success", `Intern request successfully sent to ${intern.internName}!`, 4000)
    } catch (error) {
      console.error("Detailed error in handleRequestIntern:", error)

      let errorMessage = "Failed to send intern request."
      if (error.code === "permission-denied") {
        errorMessage = "Permission denied. Please check your account permissions."
      } else if (error.code === "unavailable") {
        errorMessage = "Service temporarily unavailable. Please try again."
      } else if (error.code === "network-request-failed") {
        errorMessage = "Network error. Please check your internet connection."
      } else if (error.message?.includes("auth")) {
        errorMessage = "Authentication error. Please log in again."
      }

      window.dispatchEvent(
        new CustomEvent("newNotification", {
          detail: { message: errorMessage, type: "error", timestamp: new Date().toISOString() },
        }),
      )

      toast("error", errorMessage, 5000)
    }
  }

  const statusOf = useCallback(
    (intern) => updatedStages[intern.id] || intern.pipelineStage || intern.status,
    [updatedStages],
  )

  /* ─── Filtering + sorting ───────────────────────────────────────────── */
  const preStageInterns = useMemo(() => {
    const user = auth.currentUser
    return interns.filter((intern) => {
      // Arriving from a request's matches narrows to that request; "View all matches" clears it.
      if (activeApplicationFilter && intern.applicationFullId !== activeApplicationFilter) return false
      if ((user && intern.internId === user.uid) || (effectiveUserId && intern.internId === effectiveUserId))
        return false
      if (hasTooManyMissingFields(intern)) return false
      if (showSavedOnly && !savedMatches[intern.id]) return false
      if (filters?.search && !intern.internName.toLowerCase().includes(filters.search.toLowerCase())) return false
      const m = intern.matchPercentage || 0
      if (m < matchRange[0] || m > matchRange[1]) return false
      return true
    })
  }, [interns, matchRange, effectiveUserId, filters, showSavedOnly, savedMatches, activeApplicationFilter])

  useEffect(() => {
    if (typeof window === "undefined") return
    const payload = preStageInterns.map((i) => ({ id: i.id, name: i.internName, status: statusOf(i) }))
    const emit = () => window.dispatchEvent(new CustomEvent(INTERN_ROWS_EVENT, { detail: payload }))
    emit()
    window.addEventListener(INTERN_ROWS_REQUEST_EVENT, emit)
    return () => window.removeEventListener(INTERN_ROWS_REQUEST_EVENT, emit)
  }, [preStageInterns, statusOf])

  const filteredInterns = useMemo(
    () =>
      activeStageFilter
        ? preStageInterns.filter((i) => (statusOf(i) || "").toLowerCase() === activeStageFilter.toLowerCase())
        : preStageInterns,
    [preStageInterns, activeStageFilter, statusOf],
  )

  useEffect(() => {
    if (onMatchesCountChange) onMatchesCountChange(filteredInterns.length)
  }, [filteredInterns, onMatchesCountChange])

  const matchRangeLabel = describeMatchRange(matchRange)
  const tableCellStyle = { fontSize: 14, color: "#372C27", lineHeight: 1.35 }

  const matchContainerStyle = { display: "flex", flexDirection: "column", alignItems: "flex-start", width: "100%" }
  const progressBarStyle = { width: "60%", height: "6px", background: "#E4E4E4", borderRadius: "3px", overflow: "hidden" }
  const progressFillStyle = { height: "100%", borderRadius: "3px", transition: "width 0.3s ease" }
  const matchScoreStyle = { fontWeight: "600", color: "#372C27", fontSize: "0.75rem" }
  const statusBadgeStyle = {
    padding: "4px 10px",
    borderRadius: "9999px",
    fontSize: "11px",
    fontWeight: "600",
    display: "inline-block",
    textTransform: "capitalize",
  }

  const currentStageFields = getStageFields(selectedStage)

  if (loading) {
    return <div style={{ padding: "40px", textAlign: "center", color: "#754A2D" }}>Loading applications...</div>
  }

  /* ─── Cell renderer ───────────────────────────────────────────────────── */
  const renderCell = (key, intern) => {
    const currentStatus = statusOf(intern)
    const statusStyle = getStatusStyle(currentStatus)
    const base = tableCellStyle

    switch (key) {
      case "applicationRequest":
        return (
          <td key={key} style={base}>
            <TruncatedText text={intern.applicationRequest} maxLength={26} />
          </td>
        )

      case "matchPercentage":
        return (
          <td key={key} style={base}>
            <div style={matchContainerStyle}>
              <div style={progressBarStyle}>
                <div
                  style={{
                    ...progressFillStyle,
                    width: `${intern.matchPercentage}%`,
                    background: `linear-gradient(90deg, ${
                      intern.matchPercentage > 75 ? "#48BB78" : intern.matchPercentage > 50 ? "#D69E2E" : "#E53E3E"
                    }, ${intern.matchPercentage > 75 ? "#48BB78" : intern.matchPercentage > 50 ? "#D69E2E" : "#E53E3E"}aa)`,
                  }}
                />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <span
                  style={{
                    ...matchScoreStyle,
                    color:
                      intern.matchPercentage > 75 ? "#48BB78" : intern.matchPercentage > 50 ? "#D69E2E" : "#E53E3E",
                  }}
                >
                  {intern.matchPercentage}%
                </span>
                {/* "Why this match?" sits beside Match %, not in Action */}
                <button
                  onClick={(e) => openPopupFromEvent("match", intern, e)}
                  title="Why this match?"
                  aria-label="Why this match?"
                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", color: "#9E6E3C" }}
                >
                  <HelpCircle size={14} />
                </button>
              </div>
            </div>
          </td>
        )

      case "bigScore":
        return (
          <td key={key} style={base}>
            <div style={matchContainerStyle}>
              <div style={progressBarStyle}>
                <div
                  style={{
                    ...progressFillStyle,
                    width: `${intern.bigScore}%`,
                    background: `linear-gradient(90deg, ${getScoreColor(intern.bigScore)}, ${getScoreColor(intern.bigScore)}aa)`,
                  }}
                />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <span style={{ color: getScoreColor(intern.bigScore), fontWeight: "500", fontSize: "0.75rem" }}>
                  {intern.bigScore}%
                </span>
                <button
                  onClick={(e) => openPopupFromEvent("bigScore", intern, e)}
                  title="View BIG score breakdown"
                  aria-label="View BIG score breakdown"
                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "flex", color: "#9E6E3C" }}
                >
                  <Eye size={14} />
                </button>
              </div>
            </div>
          </td>
        )

      case "qualification": {
        const qualification = intern.degree && intern.degree !== "Not specified" ? intern.degree : null
        const field = intern.field && intern.field !== "Not specified" ? formatLabel(intern.field) : null
        return (
          <td key={key} style={base}>
            {qualification || field ? (
              <div style={{ lineHeight: "1.3" }}>
                {qualification && (
                  <div style={{ fontSize: "0.75rem", color: "#372C27" }}>
                    <TruncatedText text={qualification} maxLength={24} />
                  </div>
                )}
                {field && <div style={{ fontSize: "0.7rem", color: "#6B6B6B", marginTop: "1px" }}>{field}</div>}
              </div>
            ) : (
              <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>-</span>
            )}
          </td>
        )
      }

      case "keySkills": {
        const skills = Array.isArray(intern.technicalSkills) ? intern.technicalSkills.filter(Boolean) : []
        if (skills.length === 0) {
          return (
            <td key={key} style={base}>
              <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>-</span>
            </td>
          )
        }
        const shown = skills.slice(0, 3)
        const overflow = skills.length - shown.length
        return (
          <td key={key} style={base}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "3px" }}>
              {shown.map((skill) => (
                <span
                  key={skill}
                  style={{
                    backgroundColor: "#F2F0E6",
                    color: "#372C27",
                    padding: "1px 7px",
                    borderRadius: "9999px",
                    fontSize: "0.68rem",
                    fontWeight: 500,
                    whiteSpace: "nowrap",
                  }}
                >
                  {skill}
                </span>
              ))}
              {overflow > 0 && (
                <span
                  style={{ color: "#9E6E3C", fontSize: "0.68rem", fontWeight: 600, alignSelf: "center" }}
                  title={skills.join(", ")}
                >
                  +{overflow}
                </span>
              )}
            </div>
          </td>
        )
      }

      case "availability": {
        const display = formatAvailability(intern.availabilityStart || intern.startDate)
        return (
          <td key={key} style={base}>
            {display ? (
              <div style={{ lineHeight: "1.3" }}>
                <div style={{ fontSize: "0.75rem" }}>{display}</div>
                {intern.availableHours && (
                  <div style={{ fontSize: "0.7rem", color: "#6B6B6B", marginTop: "1px" }}>{intern.availableHours}</div>
                )}
              </div>
            ) : (
              <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>-</span>
            )}
          </td>
        )
      }

      case "status":
        return (
          <td key={key} style={base}>
            <span style={{ ...statusBadgeStyle, backgroundColor: statusStyle.color, color: statusStyle.textColor }}>
              {currentStatus}
            </span>
          </td>
        )

      case "institution":
        return <td key={key} style={base}><TruncatedText text={intern.institution} maxLength={25} /></td>
      case "degree":
        return <td key={key} style={base}><TruncatedText text={intern.degree} maxLength={20} /></td>
      case "field":
        return <td key={key} style={base}><TruncatedText text={formatLabel(intern.field)} maxLength={25} /></td>
      case "location":
        return <td key={key} style={base}><TruncatedText text={intern.location} maxLength={20} /></td>
      case "locationFlexibility":
        return <td key={key} style={base}><TruncatedText text={intern.locationFlexibility} maxLength={15} /></td>
      case "languages":
        return (
          <td key={key} style={base}>
            <TruncatedText
              text={Array.isArray(intern.languagesSpoken) ? intern.languagesSpoken.join(", ") : ""}
              maxLength={22}
            />
          </td>
        )
      case "fundingProgramType":
        return <td key={key} style={base}><TruncatedText text={intern.fundingProgramType} maxLength={18} /></td>
      case "nextStage":
        return <td key={key} style={base}><NextStageIndicator currentStage={currentStatus} /></td>

      default:
        return null
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════════════════════════ */
  /* Smart Table columns: candidate (pinned), then the table's own default columns; the rest under Columns. */
  const cellOf = (key) => (row) => renderCell(key, row)?.props?.children ?? null
  const SORT = {
    matchPercentage: (r) => r.matchPercentage || 0,
    bigScore: (r) => r.bigScore || 0,
    qualification: (r) => `${r.degree || ""} ${formatLabel(r.field) || ""}`,
    keySkills: (r) => (Array.isArray(r.technicalSkills) ? r.technicalSkills.join(", ") : ""),
    availability: (r) => toISODateOnly(r.availabilityStart || r.startDate) || null,
    status: (r) => statusOf(r),
    languages: (r) => (Array.isArray(r.languagesSpoken) ? r.languagesSpoken.join(", ") : ""),
    nextStage: (r) => computeNextStageName(statusOf(r)) || "",
  }
  const RENDER = {
    matchPercentage: (row) => {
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
    status: (row) => { const st = statusOf(row); const c = getStatusStyle(st); return <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, background: c.color, color: c.textColor, whiteSpace: "nowrap", textTransform: "capitalize" }}>{st}</span> },
  }
  const smartColumns = [
    { key: "candidate", label: "Candidate", width: 230, pinned: true, wrap: true, sortValue: (i) => i.internName, exportValue: (i) => i.internName,
      render: (i) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <strong style={{ color: "#1C1C1C", fontWeight: 600 }}>{i.internName}</strong>
          <button type="button" onClick={() => handleViewDetails(i)} aria-label={`View details for ${i.internName}`} title="View candidate"
            style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><Eye size={14} /></button>
        </span>
      ) },
    ...Object.keys(COLUMN_DEFS).map((key) => ({
      key,
      label: COLUMN_DEFS[key].label,
      width: COLUMN_DEFS[key].width,
      defaultVisible: COLUMN_DEFS[key].visible !== false,
      hint: COLUMN_DEFS[key].tooltip,
      wrap: !["matchPercentage", "status", "bigScore"].includes(key),
      filter: ["status", "institution", "degree", "location", "locationFlexibility", "fundingProgramType"].includes(key) ? "options" : undefined,
      sortValue: SORT[key] || ((r) => r[key]),
      exportValue: SORT[key] || ((r) => (Array.isArray(r[key]) ? r[key].join(", ") : r[key])),
      render: RENDER[key] || cellOf(key),
    })),
  ]

  return (
    <div style={{ width: "100%", maxWidth: "100vw", overflowX: "hidden" }}>
      {/* Company member banner */}
      {isCompanyMember && (
        <div
          style={{
            backgroundColor: userRole === "viewer" ? "#FFF1DC" : "#e0f2fe",
            border: `2px solid ${userRole === "viewer" ? "#B86E00" : "#0369a1"}`,
            borderRadius: "12px",
            padding: "16px 24px",
            marginBottom: "24px",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
            <span style={{ fontSize: "24px" }}>🤝</span>
            <h3
              style={{
                margin: 0,
                color: userRole === "viewer" ? "#B86E00" : "#0369a1",
                fontWeight: "700",
                fontSize: "1.1rem",
              }}
            >
              Company Internship Applications - Role: {userRole?.toUpperCase()}
            </h3>
          </div>
          <p style={{ margin: 0, color: "#4a5568", fontSize: "0.95rem", lineHeight: "1.5" }}>
            {userRole === "owner" && "You can view and manage all company internship applications."}
            {userRole === "admin" && "You can view and request interns for the company."}
            {userRole === "manager" && "You can view and update internship application stages."}
            {userRole === "employee" && "You can view company internship applications."}
            {userRole === "viewer" && "You have read-only access to company internship applications."}
          </p>
        </div>
      )}

      {/* Notification */}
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
        id="requests.internMatches"
        title="Intern matches"
        columns={smartColumns}
        rows={filteredInterns}
        defaultSort={[{ key: "matchPercentage", dir: "desc" }]}
        search={{ placeholder: "Search candidates", text: (i) => [i.internName, i.institution, i.degree, formatLabel(i.field), i.location].join(" ") }}
        exportName="Intern matches"
        rowActionsLabel=""
        rowActionsWidth={270}
        rowActions={(intern) => {
          const currentStatus = statusOf(intern)
          const actions = getRowActions(currentStatus)
          const isSaved = !!savedMatches[intern.id]
          const isTerminalNegative = /declined|completed/i.test(currentStatus || "")
          const runAction = (kind, event) => {
            if (kind === "view") return handleViewDetails(intern)
            if (kind === "request") return handleRequestIntern(intern)
            if (kind === "shortlist") return handleQuickStage(intern, "Shortlisted")
            return handleStageAction(intern, event)
          }
          return (
            <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <button type="button" onClick={(e) => runAction(actions.primary.kind, e)} title={actions.primary.label}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                  border: isTerminalNegative ? "1px solid #E4E4E4" : "none", background: isTerminalNegative ? "#F6F5F2" : "#372C27", color: isTerminalNegative ? "#6B6B6B" : "#FFFFFF" }}>
                {!isTerminalNegative && <ArrowRight size={13} />}{actions.primary.label}
              </button>
              <button type="button" onClick={() => toggleSaved(intern)} aria-pressed={isSaved} aria-label={isSaved ? "Remove from saved" : "Save"} title={isSaved ? "Remove from saved" : "Save"}
                style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", display: "grid", placeItems: "center", cursor: "pointer", color: isSaved ? "#9E6E3C" : "#6B6B6B" }}>
                <Bookmark size={14} fill={isSaved ? "#9E6E3C" : "none"} />
              </button>
              <button type="button" onClick={(e) => openPopupFromEvent("quickActions", intern, e)} aria-label="More actions" title="More actions"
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
                <Hash size={13} /> Request {activeApplicationFilter.slice(-8).toUpperCase()} ({filteredInterns.length})
                <button type="button" onClick={clearApplicationFilter} style={{ marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#372C27", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>View all matches</button>
              </span>
            )}
            {matchRangeLabel && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: "#F6EDE5", color: "#754A2D" }}>
                <Target size={13} /> Match {matchRangeLabel} ({filteredInterns.length})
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
            <strong style={{ color: "#1C1C1C" }}>{interns.length === 0 ? "No intern matches yet" : showSavedOnly ? "Nothing saved yet" : "No candidates in this view"}</strong>
            <span style={{ color: "#6B6B6B" }}>{interns.length === 0 ? "Post an internship request and we'll match it." : "Clear the score band or the request filter to see more."}</span>
          </div>
        }
      />

      {/* ─── Readiness / BIG Score popup ─────────────────────────────────── */}
      {activePopup?.type === "bigScore" && selectedInternForPopup && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] overflow-hidden"
            style={{
              top: activePopup.position.y,
              left: activePopup.position.x,
              width: "380px",
              maxHeight: "450px",
              overflowY: "auto",
            }}
          >
            <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Readiness / BIG Score</p>
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[200px]">{selectedInternForPopup.internName}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-12 h-12 rounded-full border-2 border-white/30 flex items-center justify-center text-xl font-bold">
                    {selectedInternForPopup.bigScore}
                  </div>
                  <button onClick={closePopup} className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1">
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="p-4 space-y-3">
              {[
                { key: "academic", label: "Academic", desc: "Qualification and results" },
                { key: "professionalPresentation", label: "Professional Presentation", desc: "CV and portfolio quality" },
                { key: "professionalSkills", label: "Professional Skills", desc: "Role-relevant capability" },
                { key: "workExperience", label: "Work Experience", desc: "Prior placements and projects" },
              ].map(({ key, label, desc }) => {
                const score = selectedInternForPopup.evaluationScores?.[key] || 0
                return (
                  <div key={key} className="bg-[#F6F5F2] rounded-xl p-3">
                    <div className="flex items-center justify-between mb-1">
                      <div>
                        <span className="text-xs font-semibold text-[#372C27]">{label}</span>
                        <p className="text-[10px] text-[#754A2D]">{desc}</p>
                      </div>
                      <span className="text-sm font-bold" style={{ color: getScoreColor(score) }}>
                        {score}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E4E4E4] rounded-full">
                      <div className="h-full rounded-full" style={{ width: `${score}%`, backgroundColor: getScoreColor(score) }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </PopupPortal>
      )}

      {/* ─── Why this match? popup ───────────────────────────────────────── */}
      {activePopup?.type === "match" && selectedInternForPopup && (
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
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[200px]">{selectedInternForPopup.internName}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-xl font-bold">{selectedInternForPopup.matchPercentage}%</div>
                  <button onClick={closePopup} className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1">
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="p-4 space-y-2">
              {selectedInternForPopup.matchAnalysis?.breakdown ? (
                Object.entries(selectedInternForPopup.matchAnalysis.breakdown).map(([key, data]) => {
                  if (!data || typeof data !== "object") return null
                  const pct = data.maxScore ? Math.round((data.score / data.maxScore) * 100) : 0
                  const good = pct >= 70
                  const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())
                  return (
                    <div key={key} className="p-3 rounded-lg border border-[#E4E4E4] bg-[#F6F5F2] text-xs">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-[#372C27]">{label}</span>
                        <span className="font-bold" style={{ color: good ? "#22c55e" : pct > 0 ? "#B86E00" : "#ef4444" }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#E4E4E4] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: good ? "#22c55e" : pct > 0 ? "#B86E00" : "#ef4444" }}
                        />
                      </div>
                      {data.description && <p className="text-[11px] text-[#754A2D] mt-1.5">{data.description}</p>}
                    </div>
                  )
                })
              ) : (
                <p className="text-xs text-[#6B6B6B] text-center py-4">No breakdown available for this candidate yet.</p>
              )}
            </div>
          </div>
        </PopupPortal>
      )}

      {/* ─── Quick Actions popup ─────────────────────────────────────────── */}
      {activePopup?.type === "quickActions" && selectedInternForPopup && (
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
              onClick={() => handleViewDetails(selectedInternForPopup)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Eye size={12} /> View Candidate
            </button>
            <button
              onClick={() => openPopup("match", selectedInternForPopup, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Target size={12} /> Why This Match?
            </button>
            <button
              onClick={() => {
                const target = selectedInternForPopup
                closePopup()
                toggleSaved(target)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <Bookmark size={12} fill={savedMatches[selectedInternForPopup.id] ? "#9E6E3C" : "none"} />
              {savedMatches[selectedInternForPopup.id] ? "Remove from Saved" : "Save Match"}
            </button>
            <button
              onClick={() => {
                closePopup()
                setShowSavedOnly(true)
                toast(
                  "info",
                  savedCount > 0
                    ? `Showing your ${savedCount} saved candidate${savedCount === 1 ? "" : "s"}.`
                    : "You haven't saved any candidates yet — use the bookmark on a row.",
                  3000,
                )
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <LayoutGrid size={12} /> View Saved Candidates ({savedCount})
            </button>
            <div className="border-t border-[#E4E4E4] my-1" />
            <button
              onClick={() => openPopup("stage", selectedInternForPopup, activePopup.rect)}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <ArrowRight size={12} /> Update Stage
            </button>
            <button
              onClick={() => {
                const target = selectedInternForPopup
                closePopup()
                handleRequestIntern(target)
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#372C27] hover:bg-[#F6F5F2] text-left"
            >
              <MessageSquare size={12} /> Invite to Apply
            </button>
            <button
              onClick={() => {
                const target = selectedInternForPopup
                closePopup()
                handleQuickStage(target, "Declined")
              }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-[#D32F2F] hover:bg-[#F6F5F2] text-left"
            >
              <XCircle size={12} /> Decline
            </button>
          </div>
        </PopupPortal>
      )}

      {/* ─── Stage Update popup ──────────────────────────────────────────── */}
      {activePopup?.type === "stage" && selectedInternForStage && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1000]" onClick={closePopup} />
          <div
            className="fixed z-[1001] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] overflow-hidden"
            style={{
              top: activePopup.position.y,
              left: activePopup.position.x,
              width: "460px",
              maxHeight: "560px",
              overflowY: "auto",
            }}
          >
            <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Update Stage</p>
                  <h3 className="text-sm font-bold mt-0.5 truncate max-w-[300px]">{selectedInternForStage.internName}</h3>
                </div>
                <button
                  onClick={() => {
                    closePopup()
                    resetStageForm()
                  }}
                  className="text-white/70 hover:text-white transition-colors flex-shrink-0 p-1"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#372C27] mb-1">Select Next Stage *</label>
                <select
                  value={selectedStage}
                  onChange={(e) => {
                    setSelectedStage(e.target.value)
                    setFormErrors((prev) => ({ ...prev, selectedStage: "" }))
                  }}
                  className={`w-full px-3 py-2 border-2 rounded-lg text-xs ${
                    formErrors.selectedStage ? "border-red-500" : "border-[#BCAE9C]"
                  }`}
                >
                  <option value="">Choose a stage...</option>
                  {APPLICATION_STAGES.map((stage) => (
                    <option key={stage.id} value={stage.name}>
                      {stage.name}
                    </option>
                  ))}
                </select>
                {formErrors.selectedStage && <p className="text-red-500 text-xs mt-1">{formErrors.selectedStage}</p>}
              </div>

              {selectedStage && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#372C27] mb-1">Message to Candidate *</label>
                    <textarea
                      value={stageNotes}
                      onChange={(e) => {
                        setStageNotes(e.target.value)
                        if (e.target.value.trim() && formErrors.stageNotes) {
                          setFormErrors((prev) => ({ ...prev, stageNotes: "" }))
                        }
                      }}
                      placeholder="Enter your message..."
                      rows={3}
                      className={`w-full px-3 py-2 border-2 rounded-lg text-xs resize-y ${
                        formErrors.stageNotes ? "border-red-500" : "border-[#BCAE9C]"
                      }`}
                    />
                    {formErrors.stageNotes && <p className="text-red-500 text-xs mt-1">{formErrors.stageNotes}</p>}
                  </div>

                  {currentStageFields.showMeeting && (
                    <div className="bg-[#F6F5F2] rounded-xl p-4 space-y-3">
                      <h4 className="text-xs font-semibold text-[#372C27] flex items-center gap-2">
                        <Video size={14} /> Schedule Meeting
                      </h4>
                      <div>
                        <label className="block text-xs text-[#372C27] mb-1">Meeting Time</label>
                        <input
                          type="datetime-local"
                          value={meetingTime}
                          onChange={(e) => setMeetingTime(e.target.value)}
                          className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#372C27] mb-1">Location *</label>
                        <input
                          type="text"
                          value={meetingLocation}
                          onChange={(e) => {
                            setMeetingLocation(e.target.value)
                            if (e.target.value.trim()) setFormErrors((prev) => ({ ...prev, meetingLocation: "" }))
                          }}
                          placeholder="Office, Virtual, etc."
                          className={`w-full px-3 py-2 border-2 rounded-lg text-xs ${
                            formErrors.meetingLocation ? "border-red-500" : "border-[#BCAE9C]"
                          }`}
                        />
                        {formErrors.meetingLocation && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.meetingLocation}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs text-[#372C27] mb-1">Purpose *</label>
                        <input
                          type="text"
                          value={meetingPurpose}
                          onChange={(e) => {
                            setMeetingPurpose(e.target.value)
                            if (e.target.value.trim()) setFormErrors((prev) => ({ ...prev, meetingPurpose: "" }))
                          }}
                          placeholder="Initial discussion, strategy review, etc."
                          className={`w-full px-3 py-2 border-2 rounded-lg text-xs ${
                            formErrors.meetingPurpose ? "border-red-500" : "border-[#BCAE9C]"
                          }`}
                        />
                        {formErrors.meetingPurpose && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.meetingPurpose}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {currentStageFields.showInterview && (
                    <div className="bg-[#F6F5F2] rounded-xl p-4 space-y-3">
                      <h4 className="text-xs font-semibold text-[#372C27] flex items-center gap-2">
                        <Calendar size={14} /> Interview Details
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs text-[#372C27] mb-1">Date</label>
                          <input
                            type="date"
                            value={interviewDate}
                            onChange={(e) => setInterviewDate(e.target.value)}
                            className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[#372C27] mb-1">Time</label>
                          <input
                            type="time"
                            value={interviewTime}
                            onChange={(e) => setInterviewTime(e.target.value)}
                            className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs text-[#372C27] mb-1">Interview Location</label>
                        <input
                          type="text"
                          value={interviewLocation}
                          onChange={(e) => setInterviewLocation(e.target.value)}
                          placeholder="Meeting link or address"
                          className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {currentStageFields.showAvailability && (
                    <div className="bg-[#F6F5F2] rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-semibold text-[#372C27] flex items-center gap-2">
                          <Calendar size={14} /> Your Availability
                        </h4>
                        <button
                          onClick={() => setShowCalendarPopup(true)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-[#754A2D] text-white rounded-lg text-xs hover:bg-[#372C27] transition-all"
                        >
                          <Calendar size={12} /> Add Dates
                        </button>
                      </div>
                      {availabilities.length > 0 ? (
                        <div className="space-y-2 max-h-[150px] overflow-y-auto">
                          {availabilities.map((a, i) => (
                            <div key={i} className="flex items-center justify-between bg-white p-2 rounded-lg border border-[#E4E4E4]">
                              <div>
                                <div className="text-xs font-medium text-[#372C27]">
                                  {a.date?.toLocaleDateString?.("en-US", { weekday: "short", month: "short", day: "numeric" }) ||
                                    "N/A"}
                                </div>
                                {a.timeSlots?.[0] && (
                                  <div className="text-xs text-[#754A2D]">
                                    {a.timeSlots[0].start} - {a.timeSlots[0].end}
                                  </div>
                                )}
                              </div>
                              <button onClick={() => removeAvailability(a.date)} className="text-red-500 hover:text-red-700 p-1">
                                <X size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#754A2D] italic">No availability added yet</p>
                      )}
                      {formErrors.availabilities && (
                        <p className="text-red-500 text-xs mt-2">{formErrors.availabilities}</p>
                      )}
                    </div>
                  )}

                  {currentStageFields.showTermSheet && (
                    <div>
                      <label className="block text-xs font-semibold text-[#372C27] mb-1">Term Sheet (PDF/DOC) *</label>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={(e) => {
                          setTermSheetFile(e.target.files[0])
                          if (e.target.files[0]) setFormErrors((prev) => ({ ...prev, termSheetFile: "" }))
                        }}
                        className={`w-full px-3 py-2 border rounded-lg text-xs ${
                          formErrors.termSheetFile ? "border-red-500" : "border-[#BCAE9C]"
                        }`}
                      />
                      {termSheetFile && <p className="text-xs text-[#754A2D] mt-1">Selected: {termSheetFile.name}</p>}
                      {formErrors.termSheetFile && <p className="text-red-500 text-xs mt-1">{formErrors.termSheetFile}</p>}
                    </div>
                  )}
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    closePopup()
                    resetStageForm()
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 transition-all"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleStageUpdate}
                  disabled={isSubmitting || !selectedStage}
                  className="px-4 py-2 bg-[#754A2D] text-white rounded-lg text-xs font-medium hover:bg-[#372C27] transition-all disabled:opacity-50"
                >
                  {isSubmitting ? "Updating..." : "Update Stage"}
                </button>
              </div>
            </div>
          </div>

          {/* Availability calendar */}
          {showCalendarPopup && (
            <>
              <div className="fixed inset-0 z-[1100]" onClick={() => setShowCalendarPopup(false)} />
              <div
                className="fixed z-[1101] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] p-6"
                style={{
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: "400px",
                  maxHeight: "80vh",
                  overflowY: "auto",
                }}
              >
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-bold text-[#372C27]">Select Available Dates</h4>
                  <button onClick={() => setShowCalendarPopup(false)} className="text-[#754A2D] hover:text-[#372C27]">
                    <X size={18} />
                  </button>
                </div>

                <div className="mb-4">
                  <label className="block text-xs font-semibold text-[#372C27] mb-2">Time Slot</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="time"
                      value={timeSlot.start}
                      onChange={(e) => handleTimeChange("start", e.target.value)}
                      className="flex-1 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                    />
                    <span className="text-[#754A2D]">to</span>
                    <input
                      type="time"
                      value={timeSlot.end}
                      onChange={(e) => handleTimeChange("end", e.target.value)}
                      className="flex-1 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-xs font-semibold text-[#372C27] mb-2">Add a date</label>
                  <input
                    type="date"
                    onChange={(e) => {
                      if (!e.target.value) return
                      const picked = new Date(e.target.value)
                      setTempDates((prev) => (prev.some((d) => d.getTime() === picked.getTime()) ? prev : [...prev, picked]))
                    }}
                    className="w-full px-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                  />
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tempDates.map((d) => (
                      <span
                        key={d.toISOString()}
                        className="inline-flex items-center gap-1.5 bg-[#F2F0E6] text-[#372C27] px-2.5 py-1 rounded-full text-xs"
                      >
                        {d.toLocaleDateString("en-ZA", { month: "short", day: "numeric" })}
                        <button
                          onClick={() => setTempDates((prev) => prev.filter((x) => x.getTime() !== d.getTime()))}
                          className="text-[#9E6E3C] hover:text-[#372C27]"
                          aria-label="Remove date"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-xs font-semibold text-[#372C27] mb-2">Timezone</label>
                  <input
                    type="text"
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setShowCalendarPopup(false)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={saveSelectedDates}
                    disabled={tempDates.length === 0}
                    className="px-4 py-2 bg-[#754A2D] text-white rounded-lg text-xs disabled:opacity-50"
                  >
                    Save Dates
                  </button>
                </div>
              </div>
            </>
          )}
        </PopupPortal>
      )}

      {/* Candidate details */}
      {showInternDetails && selectedInternDetails && (
        <InternDetailsModal
          intern={selectedInternDetails}
          isOpen={showInternDetails}
          onClose={() => {
            setShowInternDetails(false)
            setSelectedInternDetails(null)
          }}
        />
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  )
}

export default InternTablePage