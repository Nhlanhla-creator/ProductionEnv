"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { collection, doc, getDocs, setDoc, serverTimestamp } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { useTenantScope } from "../../context/TenantScopeContext"
import { useProcurementMatches } from "./useProcurementMatches"
import { SAMPLE_SUPPLIERS } from "../data/mockSuppliersFallback"
import { samplesAllowed } from "../../utils/siteMode"

const LOCAL_STORAGE_KEY = "procurement_tenders_v2"

/**
 * Returns today's local date in YYYY-MM-DD format without UTC shift bugs.
 */
export const getTodayDateString = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

const offsetDate = (daysFromToday) => {
  const dt = new Date()
  dt.setDate(dt.getDate() + daysFromToday)
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, "0")
  const d = String(dt.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/**
 * Computes effective Open / Closed status:
 * - Default is "Open"
 * - If admin manually set statusOverride === "Closed", it is "Closed"
 * - Otherwise, if (revisedDueDate || dueDate) is strictly earlier than today, it auto-closes ("Closed")
 */
export const resolveTenderStatus = (tender, todayStr = getTodayDateString()) => {
  if (!tender) return "Open"
  if (tender.statusOverride === "Closed") return "Closed"
  const effectiveDue = (tender.revisedDueDate || "").trim() || (tender.dueDate || "").trim()
  if (effectiveDue && effectiveDue < todayStr) {
    return "Closed"
  }
  return "Open"
}

/**
 * Computes Bid Score (0-100) for a respondent business against a specific tender
 * using existing platform supplier signals (Category/Department alignment, Match %, BIG Score, Passport).
 */
export const computeBidScore = (supplier, tender) => {
  if (!supplier || !tender) return 0

  const tenderText = `${tender.tenderName || ""} ${tender.department || ""} ${tender.overview || ""}`.toLowerCase()
  const supCategories = [
    supplier.offeringCategory || "",
    ...(Array.isArray(supplier.allCategories) ? supplier.allCategories : []),
  ]
    .join(" ")
    .toLowerCase()

  const stopWords = new Set(["and", "the", "for", "with", "of", "in", "to", "services", "supply", "operations"])
  const tokens = tenderText
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w))

  let matchedTokens = 0
  tokens.forEach((tok) => {
    if (supCategories.includes(tok)) matchedTokens += 1
  })

  let tenderAlignment = 60
  if (matchedTokens >= 2) tenderAlignment = 96
  else if (matchedTokens === 1) tenderAlignment = 82

  const matchPct = Number(supplier.requirementFit ?? supplier.matchPercentage ?? 70)
  const bigScore = Number(supplier.bigScore ?? 65)
  const passportScore =
    supplier.passportStatus === "Active"
      ? 100
      : supplier.passportStatus === "In Review"
      ? 60
      : 25

  const weighted =
    0.4 * tenderAlignment +
    0.3 * matchPct +
    0.2 * bigScore +
    0.1 * passportScore

  return Math.max(0, Math.min(100, Math.round(weighted)))
}

const buildDefaultBigTenders = () => [
  {
    id: "tnd_ppe_088",
    tenderNumber: "RFP-2026-088",
    tenderName: "Specialized Flame-Retardant Mining PPE & Safety Wear",
    department: "Health, Safety & PPE",
    briefingDate: offsetDate(-10),
    dueDate: offsetDate(18),
    revisedDueDate: "",
    statusOverride: null,
    overview:
      "36-month supply and site delivery of SABS & ISO-certified flame-retardant PPE, respiratory gear, and underground safety footwear.",
    respondentIndexes: [0, 1, 2],
  },
  {
    id: "tnd_fleet_102",
    tenderNumber: "RFQ-2026-102",
    tenderName: "Articulated Dump Trucks & Excavator Wet Hire Services",
    department: "Fleet & Heavy Equipment",
    briefingDate: offsetDate(-20),
    dueDate: offsetDate(-3),
    revisedDueDate: offsetDate(12),
    statusOverride: null,
    overview:
      "Wet hire, OEM preventative maintenance, and operator support for yellow-metal mining fleet across regional corridors.",
    respondentIndexes: [0, 2, 3, 4],
  },
  {
    id: "tnd_eng_114",
    tenderNumber: "RFP-2026-114",
    tenderName: "Overhaul & Maintenance of Processing Conveyor Pulleys",
    department: "Engineering & Plant Maintenance",
    briefingDate: offsetDate(-35),
    dueDate: offsetDate(-6),
    revisedDueDate: "",
    statusOverride: null,
    overview:
      "Mechanical refurbishment, lagging, balancing, and non-destructive testing of heavy plant conveyor pulley assemblies.",
    respondentIndexes: [1, 3],
  },
  {
    id: "tnd_iot_120",
    tenderNumber: "RFQ-2026-120",
    tenderName: "Wireless Vibration & Asset Telemetry Sensor Rollout",
    department: "IT & Industrial Telemetry",
    briefingDate: offsetDate(-5),
    dueDate: offsetDate(25),
    revisedDueDate: "",
    statusOverride: null,
    overview:
      "Supply, installation, and dashboard integration of ATEX-rated wireless condition-monitoring sensors on critical rotating assets.",
    respondentIndexes: [2, 4],
  },
]

const buildConfigSeedTenders = (configTenders = []) => {
  if (!Array.isArray(configTenders) || configTenders.length === 0) {
    return buildDefaultBigTenders()
  }
  return configTenders.map((ct, idx) => ({
    id: ct.id || `wl_tnd_${idx + 1}`,
    tenderNumber: ct.id || `TND-2026-10${idx + 1}`,
    tenderName: ct.title || "Corporate Tender",
    department: ct.category || "Operations & Procurement",
    briefingDate: ct.briefingDate || offsetDate(-7 + idx * 2),
    dueDate: ct.closingDate || offsetDate(21 + idx * 7),
    revisedDueDate: ct.revisedDueDate || "",
    statusOverride: null,
    overview: [
      ct.site ? `Site / Region: ${ct.site}.` : "",
      ct.value ? `Estimated Value: ${ct.value}.` : "",
      Array.isArray(ct.requiredDocs) && ct.requiredDocs.length > 0
        ? `Required Compliance Docs: ${ct.requiredDocs.join(", ")}.`
        : "",
    ]
      .filter(Boolean)
      .join(" "),
    respondentIndexes: idx === 0 ? [0, 1, 2] : idx === 1 ? [1, 3] : [0, 2],
  }))
}

// BIG's own site: labelled samples on the test site, nothing anywhere else
const buildSampleTenders = () =>
  samplesAllowed() ? buildDefaultBigTenders().map((t) => ({ ...t, tenderName: `${t.tenderName} (sample)` })) : []

export function useProcurementTenders() {
  const wl = useTenantScope()
  const isWL = wl?.isWhiteLabel === true
  const { suppliers, loading: suppliersLoading } = useProcurementMatches()

  const storageKey = isWL ? wl.localKey("tenders_v2") : LOCAL_STORAGE_KEY
  const configTenders = wl?.config?.tenders

  const seedTenders = useMemo(
    () => (isWL ? buildConfigSeedTenders(configTenders) : buildSampleTenders()),
    [isWL, configTenders]
  )

  const [tenders, setTenders] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch {}
    return seedTenders
  })

  const [tenantMembers, setTenantMembers] = useState([])
  const [loading, setLoading] = useState(false)

  // Re-sync if tenant changes or config arrives via postMessage and no user edits were saved yet
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTenders(parsed)
          return
        }
      }
    } catch {}
    setTenders(seedTenders)
  }, [storageKey, seedTenders])

  // Load remote tenders (+ tenant SME tender applicants when in white-label mode)
  useEffect(() => {
    let active = true
    const loadRemote = async () => {
      try {
        setLoading(true)
        if (isWL && wl?.storage?.getCollection) {
          const [remoteTenders, remoteMembers] = await Promise.all([
            wl.storage.getCollection("tenders").catch(() => []),
            wl.storage.getCollection("members").catch(() => []),
          ])
          if (!active) return
          if (Array.isArray(remoteMembers)) {
            setTenantMembers(remoteMembers)
          }
          if (Array.isArray(remoteTenders) && remoteTenders.length > 0) {
            setTenders(remoteTenders)
            try {
              localStorage.setItem(storageKey, JSON.stringify(remoteTenders))
            } catch {}
          }
        } else {
          const user = auth.currentUser
          if (!user) return
          const snap = await getDocs(collection(db, "procurementTenders", user.uid, "items"))
          if (!active) return
          if (!snap.empty) {
            const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
            setTenders(items)
            try {
              localStorage.setItem(storageKey, JSON.stringify(items))
            } catch {}
          }
        }
      } catch (err) {
        console.warn("[useProcurementTenders] Remote fetch fallback to local:", err)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadRemote()
    return () => {
      active = false
    }
  }, [isWL, wl, storageKey])

  const persistSingle = useCallback(
    (tenderItem, nextList) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(nextList))
      } catch {}

      if (isWL && wl?.storage?.setDocument) {
        wl.storage.setDocument("tenders", tenderItem.id, tenderItem).catch(() => {})
      } else if (auth.currentUser) {
        setDoc(
          doc(db, "procurementTenders", auth.currentUser.uid, "items", tenderItem.id),
          { ...tenderItem, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => {})
      }
    },
    [isWL, wl, storageKey]
  )

  const addTender = useCallback(
    (input) => {
      const created = {
        id: `tnd_${Date.now()}`,
        tenderNumber:
          (input.tenderNumber || "").trim() ||
          `TND-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
        tenderName: (input.tenderName || "").trim(),
        department: (input.department || "").trim() || "General Procurement",
        briefingDate: input.briefingDate || "",
        dueDate: input.dueDate || offsetDate(14),
        revisedDueDate: input.revisedDueDate || "",
        statusOverride: input.statusOverride === "Closed" ? "Closed" : null,
        overview: (input.overview || "").trim(),
        respondentIndexes: [],
        respondentIds: [],
        createdAt: getTodayDateString(),
      }
      setTenders((prev) => {
        const next = [created, ...prev]
        persistSingle(created, next)
        return next
      })
      return created
    },
    [persistSingle]
  )

  const updateTender = useCallback(
    (tenderId, updates) => {
      setTenders((prev) => {
        let updatedObj = null
        const next = prev.map((t) => {
          if (t.id !== tenderId) return t
          const merged = { ...t, ...updates }
          // If admin updated dueDate or revisedDueDate to today/future and did not explicitly lock Closed, clear manual close
          if (
            updates.statusOverride === undefined &&
            (updates.dueDate !== undefined || updates.revisedDueDate !== undefined)
          ) {
            const eff = (merged.revisedDueDate || "").trim() || (merged.dueDate || "").trim()
            if (eff >= getTodayDateString()) {
              merged.statusOverride = null
            }
          }
          updatedObj = merged
          return merged
        })
        if (updatedObj) persistSingle(updatedObj, next)
        return next
      })
    },
    [persistSingle]
  )

  // Map respondents (bids) per tender using existing suppliers + any white-label SMEs registered for that tender
  const tendersWithRespondents = useMemo(() => {
    const todayStr = getTodayDateString()
    return tenders.map((tender) => {
      const pool = Array.isArray(suppliers) ? suppliers : []
      let baseRespondents = []

      if (Array.isArray(tender.respondentIds) && tender.respondentIds.length > 0) {
        baseRespondents = pool.filter((s) => tender.respondentIds.includes(s.id))
      } else if (Array.isArray(tender.respondentIndexes) && pool.length > 0) {
        // Made-up bids come from sample suppliers, never from real members who haven't bid
        const bidders = isWL ? pool : samplesAllowed() ? SAMPLE_SUPPLIERS : []
        baseRespondents = tender.respondentIndexes
          .map((idx) => bidders[idx % bidders.length])
          .filter(Boolean)
        // Deduplicate by supplier id
        const seen = new Set()
        baseRespondents = baseRespondents.filter((s) => {
          if (seen.has(s.id)) return false
          seen.add(s.id)
          return true
        })
      }

      // Merge any tenant SMEs who signed up specifically for this tenderId
      const memberRespondents = (tenantMembers || [])
        .filter(
          (m) =>
            m.objective === "tender" &&
            (m.tenderId === tender.id || m.tenderId === tender.tenderNumber)
        )
        .map((m) => ({
          id: m.uid || m.id,
          supplierId: m.uid || m.id,
          name: m.name || m.email || "Registered Bidder",
          offeringCategory: tender.department || "Registered Bidder",
          location: "Registered Portal Applicant",
          bbbeeLevel: m.bbbeeLevel || "Pending Verification",
          bigScore: m.bigScore ?? 72,
          requirementFit: m.requirementFit ?? 78,
          matchPercentage: m.requirementFit ?? 78,
          passportStatus: "In Review",
          passportLabel: "In Review",
          criticalGaps: [],
        }))

      const combined = [...memberRespondents, ...baseRespondents]
      const scoredRespondents = combined
        .map((sup) => ({
          ...sup,
          bidScore: computeBidScore(sup, tender),
        }))
        .sort((a, b) => b.bidScore - a.bidScore)

      const computedStatus = resolveTenderStatus(tender, todayStr)

      return {
        ...tender,
        computedStatus,
        isManuallyClosed:
          tender.statusOverride === "Closed" &&
          (((tender.revisedDueDate || "").trim() || (tender.dueDate || "").trim()) >= todayStr),
        respondents: scoredRespondents,
        bidsCount: scoredRespondents.length,
      }
    })
  }, [tenders, suppliers, tenantMembers, isWL])

  return {
    tenders: tendersWithRespondents,
    loading: loading || suppliersLoading,
    addTender,
    updateTender,
  }
}
