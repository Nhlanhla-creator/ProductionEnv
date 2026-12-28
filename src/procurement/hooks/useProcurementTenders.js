"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useTenantScope } from "../../context/TenantScopeContext"
import { auth } from "../../firebaseConfig"
import { openBids, publicId, publicTender, savePublished, tenderCloses, useBidsReceived, useMyPublished } from "../../opportunities/corporateTenders"
import { tenderMatch } from "../../opportunities/tenderMatch"
import { isPreferred } from "../data/supplierFacts"
import { documentsAsked } from "../data/profileSteps"
import { ourName } from "./useOurName"
import { useBuyerProfile } from "./useBuyerProfile"
import { useProcurementMatches } from "./useProcurementMatches"
import { SAMPLE_SUPPLIERS } from "../data/mockSuppliersFallback"
import { samplesAllowed } from "../../utils/siteMode"
import { NOT_LOADED, NOT_SAVED, notify, usePrismRecords } from "./prismRecords"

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
  if (tender.dueTime && effectiveDue && tenderCloses(tender) <= new Date()) return "Closed"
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

  const passportScore =
    supplier.passportStatus === "Active"
      ? 100
      : supplier.passportStatus === "In Review"
      ? 60
      : 25

  // A score that isn't on record is left out, and the others share its weight
  const parts = [
    [0.4, tenderAlignment],
    [0.3, supplier.requirementFit ?? supplier.matchPercentage],
    [0.2, supplier.bigScore],
    [0.1, passportScore],
  ].filter(([, v]) => v !== null && v !== undefined && Number.isFinite(Number(v)))
  const weighted = parts.reduce((sum, [w, v]) => sum + w * Number(v), 0) / parts.reduce((sum, [w]) => sum + w, 0)

  return Math.max(0, Math.min(100, Math.round(weighted)))
}

/** On BIG a bid has one match, worked out for its tender. Samples keep a made-up one. */
export const bidMatch = (s) => (s.bid ? s.match?.score ?? null : s.bidScore)
const matchOf = (s) => bidMatch(s) ?? -1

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

  const configTenders = wl?.config?.tenders
  const seedTenders = useMemo(
    () => (isWL ? buildConfigSeedTenders(configTenders) : buildSampleTenders()),
    [isWL, configTenders]
  )

  const storage = isWL ? wl.storage : null
  const tenant = isWL
    ? {
        key: wl.localKey("tenders_v2"),
        load: storage?.getCollection ? () => storage.getCollection("tenders") : undefined,
        persist: (tender) => storage?.setDocument?.("tenders", tender.id, tender).catch(() => {}),
      }
    : null
  const { records: tenders, loading, save, find } = usePrismRecords("tenders", { samples: seedTenders, tenant })

  // BIG's own site: suppliers see the tenders this corporate publishes, and their bids come back here
  const uid = isWL ? null : auth.currentUser?.uid || null
  const shown = useMyPublished(uid)
  const received = useBidsReceived(uid, Object.keys(shown).filter((id) => shown[id].opened), () => notify(NOT_LOADED))
  const { profile } = useBuyerProfile()
  const issuerName = ourName(profile, null)
  const hasName = !!issuerName
  const askedDocuments = useMemo(() => documentsAsked(profile), [profile])
  const preferredIds = useMemo(() => {
    const samples = new Set(SAMPLE_SUPPLIERS.map((s) => s.id))
    return (suppliers || []).filter((s) => isPreferred(s) && !samples.has(s.id)).map((s) => s.id)
  }, [suppliers])

  // SMEs/NGOs who registered for a tender on a white-label site
  const [tenantMembers, setTenantMembers] = useState([])
  useEffect(() => {
    if (!storage?.getCollection) return undefined
    let live = true
    storage
      .getCollection("members")
      .then((rows) => live && Array.isArray(rows) && setTenantMembers(rows))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [storage])

  // The corporate's copy and the suppliers' copy are saved together
  const saveBoth = useCallback(
    async (record, first) => {
      try {
        if (navigator.onLine === false) throw new Error("offline")
        await savePublished({ record, issuerName, first, preferredIds: record.audience === "preferred_suppliers" ? preferredIds : [] })
        return true
      } catch (err) {
        console.error("[BIG Prism] tender not published:", err)
        notify(NOT_SAVED)
        return false
      }
    },
    [issuerName, preferredIds]
  )

  // These all resolve to true once saved, false if it wasn't
  const addTender = useCallback(
    (input, { publish = false } = {}) => {
      const record = {
        ...input,
        id: `tnd_${Date.now()}`,
        tenderNumber:
          (input.tenderNumber || "").trim() ||
          `TND-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
        tenderName: (input.tenderName || "").trim(),
        department: (input.department || "").trim() || (isWL ? "General Procurement" : ""),
        briefingDate: input.briefingDate || "",
        dueDate: input.dueDate || (isWL ? offsetDate(14) : ""),
        revisedDueDate: input.revisedDueDate || "",
        statusOverride: input.statusOverride === "Closed" ? "Closed" : null,
        overview: (input.overview || "").trim(),
        respondentIndexes: [],
        respondentIds: [],
        createdAt: getTodayDateString(),
      }
      return publish && !isWL ? saveBoth({ ...record, publishedAt: new Date().toISOString() }, true) : save(record)
    },
    [save, saveBoth, isWL]
  )

  const updateTender = useCallback(
    (tenderId, updates, { publish = false } = {}) => {
      const tender = find(tenderId)
      if (!tender) return Promise.resolve(false)
      const merged = { ...tender, ...updates }
      // A new due date from today onwards reopens the tender, unless it is being closed on purpose
      if (updates.statusOverride === undefined && (updates.dueDate !== undefined || updates.revisedDueDate !== undefined)) {
        const due = (merged.revisedDueDate || "").trim() || (merged.dueDate || "").trim()
        if (due >= getTodayDateString()) merged.statusOverride = null
      }
      if (isWL) return save(merged)
      if (tender.publishedAt) return saveBoth(merged, false)
      return publish ? saveBoth({ ...merged, publishedAt: new Date().toISOString() }, true) : save(merged)
    },
    [find, save, saveBoth, isWL]
  )

  const openTenderBids = useCallback(
    async (tenderId) => {
      try {
        await openBids(publicId(uid, tenderId))
        return true
      } catch (err) {
        console.error("[BIG Prism] bids not opened:", err)
        notify(NOT_SAVED)
        return false
      }
    },
    [uid]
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
          bigScore: m.bigScore ?? null,
          requirementFit: m.requirementFit ?? null,
          matchPercentage: m.requirementFit ?? null,
          passportStatus: "In Review",
          passportLabel: "In Review",
          criticalGaps: [],
        }))

      // Bids sent on BIG. A supplier that has left the directory still shows by the name on its bid.
      const bids = received[publicId(uid, tender.id)] || []
      const asPublished = bids.length ? publicTender(tender, {}) : null
      const bidders = bids.map((bid) => ({
        ...(pool.find((s) => s.id === bid.bidderId) || { id: bid.bidderId, supplierId: bid.bidderId, name: bid.bidderName, bigScore: null, requirementFit: null, criticalGaps: [], notInDirectory: true }),
        bid,
      })).map((s) => ({ ...s, match: s.raw ? tenderMatch(asPublished, s.raw) : null })) // the same match the supplier sees

      const combined = [...bidders, ...memberRespondents, ...baseRespondents]
      const scoredRespondents = combined
        .map((sup) => ({
          ...sup,
          bidScore: computeBidScore(sup, tender),
        }))
        .sort((a, b) => (isWL ? b.bidScore - a.bidScore : matchOf(b) - matchOf(a)))

      const sample = !isWL && seedTenders.some((t) => t.id === tender.id)
      const takenDown = shown[publicId(uid, tender.id)]?.status === "removed"
      // Paused while the account is being deleted (ADM-11): suppliers can't see it until "Keep my account"
      const paused = shown[publicId(uid, tender.id)]?.status === "paused"
      const computedStatus = takenDown ? "Taken down by BIG" : paused ? "Paused" : !isWL && !sample && !tender.publishedAt ? "Draft" : resolveTenderStatus(tender, todayStr)

      return {
        ...tender,
        computedStatus,
        takenDown,
        paused,
        sample,
        // sealed: suppliers may still be bidding, or the bids haven't been opened. outside: bids don't come to BIG
        outside: !isWL && !!tender.publishedAt && !!tender.respondBy && tender.respondBy !== "big",
        opened: !!shown[publicId(uid, tender.id)]?.opened,
        // "loading" or "failed" until the opened bids are here, so an empty list is never mistaken for "no bids"
        bidsWait: !shown[publicId(uid, tender.id)]?.opened || received[publicId(uid, tender.id)] ? null : received[publicId(uid, tender.id)] === null ? "failed" : "loading",
        sealed: !isWL && !!tender.publishedAt && !shown[publicId(uid, tender.id)]?.opened,
        isManuallyClosed:
          tender.statusOverride === "Closed" &&
          (((tender.revisedDueDate || "").trim() || (tender.dueDate || "").trim()) >= todayStr),
        respondents: scoredRespondents,
        bidsCount: scoredRespondents.length,
      }
    })
  }, [tenders, suppliers, tenantMembers, isWL, received, shown, uid, seedTenders])

  return {
    tenders: tendersWithRespondents,
    loading: loading || suppliersLoading,
    addTender,
    updateTender,
    openTenderBids,
    askedDocuments,
    shared: !isWL,
    hasName,
    preferredCount: suppliersLoading ? null : preferredIds.length,
  }
}
