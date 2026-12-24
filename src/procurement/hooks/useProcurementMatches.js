"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { collection, doc, getDoc, getDocs, onSnapshot, query, where } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import {
  calculateEnhancedMatchScore,
  calculateCombinedMatchScore,
  calculateOwnershipPercentages,
} from "../../smses/MySupplierMatches/supplierMatching"
import { DEFAULT_PROCUREMENT_DEMAND } from "../data/defaultDemandContext"
import { FALLBACK_MOCK_SUPPLIERS, SAMPLE_SUPPLIERS } from "../data/mockSuppliersFallback"
import { annualRevenueRand } from "../../utils/revenueFigures"
import { NOT_PROVIDED, bbbeeLabel, categoriesOf, documentsOnRecord, given, isNgoSupplier, isSupplier, leadTimeOf, passportFor } from "../data/supplierFacts"
import { samplesAllowed } from "../../utils/siteMode"
import { accountKey } from "./prismRecords"
import { useTenantScope } from "../../context/TenantScopeContext"

/**
 * Map a saved profile into a supplier row. Only what is on record: see ../data/supplierFacts.
 * tenant: a white-label site's own supplier list, whose flat fields are kept by that corporate.
 */
export const mapProcurementSupplier = (data, id, demandContext, ratingsData = {}, cachedAi = {}, { tenant = false } = {}) => {
  const entity = data.entityOverview || {}
  const ps = data.productsServices || {}
  const legal = data.legalCompliance || {}
  const flat = tenant ? data : {}

  const own = calculateOwnershipPercentages(data.ownershipManagement || {})
  const ownershipTags = []
  if (own.blackOwnership >= 51) ownershipTags.push(`${Math.round(own.blackOwnership)}% Black-owned`)
  if (own.womenOwnership >= 30) ownershipTags.push(`${Math.round(own.womenOwnership)}% Women-owned`)
  if (own.youthOwnership >= 25) ownershipTags.push(`${Math.round(own.youthOwnership)}% Youth-owned`)
  if (own.disabilityOwnership >= 5) ownershipTags.push(`${Math.round(own.disabilityOwnership)}% Disability-owned`)

  const matchResult = calculateEnhancedMatchScore(demandContext, data, ratingsData)
  const aiData = cachedAi[id] || null
  const primaryScore = matchResult.totalScore || 0
  const aiScore = aiData?.score ?? null
  const effectiveScore = calculateCombinedMatchScore(primaryScore, aiScore) ?? primaryScore

  const savedScore = data.bigScore ?? data.scores?.bigScore
  const bigScore = savedScore === undefined || savedScore === null || Number.isNaN(Number(savedScore)) ? null : Number(savedScore)

  const documents = documentsOnRecord(data)
  const uploaded = documents.filter((d) => d.uploaded).length
  const passport = passportFor(documents.length - uploaded, bigScore)
  const categories = categoriesOf(ps)
  const allCategories = categories.length ? categories : Array.isArray(flat.allCategories) ? flat.allCategories : []
  const rating = ratingsData[id]?.count > 0 ? ratingsData[id] : null
  const name = given(entity.tradingName, entity.registeredName, flat.name)

  return {
    id,
    supplierId: id,
    name,
    tradingName: name,
    registeredName: given(entity.registeredName, entity.tradingName, flat.registeredName, flat.name),
    isNgo: isNgoSupplier(data),
    offeringCategory: given(allCategories[0], flat.offeringCategory),
    categoryCount: allCategories.length,
    allCategories,
    location: given(entity.location, entity.operatingProvinces, flat.location),
    serviceAreas: given(ps.serviceAreas, ps.deliveryAreas, entity.serviceArea, entity.operatingProvinces, flat.serviceAreas),
    bbbeeLevel: bbbeeLabel(legal.bbbeeLevel || flat.bbbeeLevel),
    bigScore,
    documents,
    documentCount: uploaded,
    documentCoverage: Math.round((uploaded / documents.length) * 100),
    passportStatus: passport.status,
    passportLabel: passport.label,
    passportVariant: passport.variant,
    passportColour: passport.colour,
    readinessStage: passport.stage,
    recommendedRoute: passport.route,
    requirementFit: effectiveScore,
    matchPercentage: effectiveScore,
    primaryMatchPercentage: primaryScore,
    aiMatchPercentage: aiScore,
    aiReasoning: aiData?.reasoning || null,
    aiCapabilities: aiData?.capabilities || [],
    matchBreakdown: matchResult.breakdown || {},
    criticalGaps: documents.filter((d) => !d.uploaded).map((d) => `${d.label} not uploaded`),
    ownershipTags,
    ownershipProfile: ownershipTags.join(", ") || (own.totalShares > 0 ? "Shareholders on record" : NOT_PROVIDED),
    capacity: given(ps.capacity, ps.productionCapacity, flat.capacity),
    leadTime: given(leadTimeOf(ps), flat.leadTime),
    deliveryCapability: given(ps.deliveryModes, flat.deliveryCapability),
    // Who may see another company's turnover isn't decided yet (QA SME-52), so say only whether it is on record
    turnover: annualRevenueRand(data) > 0 ? "On record" : NOT_PROVIDED,
    rating: rating ? rating.average : null,
    ratingCount: rating ? rating.count : 0,
    lastUpdated: data.updatedAt?.toDate?.()?.toISOString?.() || data.lastEditedAt || null,
    raw: data,
  }
}

/**
 * Helper to get active demand context from Universal Profile draft or default
 */
export const getEffectiveDemand = (customDemand = null, profileStorageKey = "procurement_buyer_universal_profile_v1") => {
  if (customDemand) return customDemand
  try {
    const saved = typeof window !== "undefined" ? localStorage.getItem(profileStorageKey) : null
    if (saved) {
      const parsed = JSON.parse(saved)
      const d = parsed.demandContext || {}
      if (Array.isArray(d.categories) && d.categories.length > 0) {
        return {
          id: "procurement_universal_profile_demand",
          purpose: parsed.organisation?.legalName || "Corporate Sourcing",
          requestOverview: {
            purpose: "Procurement demand context from Universal Profile",
            categories: d.categories,
            keywords: d.categories.join(" "),
            location: (parsed.organisation?.operatingGeographies || [])[0] || "",
            minBudget: d.typicalOrderRange || "R 100,000",
            maxBudget: d.annualSpendRange || "R 20,000,000",
            deliveryModes: [d.deliveryModePreference || "Hybrid"],
            urgency: "Standard",
          },
          matchingPreferences: {
            bbeeLevel: parsed.requirements?.minBBBEELevel || "Level 4",
            location: (parsed.organisation?.operatingGeographies || [])[0] || "",
            deliveryModes: [d.deliveryModePreference || "Hybrid"],
            ownershipPrefs: ["Black-owned", "Women-owned"],
            sectorExperience: "Enterprise",
          },
          productsServices: {
            categories: d.categories,
          },
        }
      }
    }
  } catch {}
  return DEFAULT_PROCUREMENT_DEMAND
}

// Investors, facilitators, catalysts and advisors: accounts that aren't suppliers
const OTHER_ACCOUNTS = ["MyuniversalProfiles", "cmfProfiles", "catalystProfiles", "advisorProfiles"]

// Until a corporate says what it buys there is nothing to match on, so no supplier gets a match (QA PRI-29)
export const withoutMatch = (s) => ({ ...s, requirementFit: null, matchPercentage: null, primaryMatchPercentage: null, aiMatchPercentage: null, aiReasoning: null, matchBreakdown: {} })

/**
 * useProcurementMatches Hook
 * Loads eligible suppliers, merges directory candidates, computes multi-factor procurement scoring.
 */
export function useProcurementMatches(customDemand = null) {
  const wl = useTenantScope()
  const isWL = wl?.isWhiteLabel === true
  const isOptedIn = isWL ? wl.isOptedIn : true
  const demandKey = isWL ? wl.localKey("buyer_profile") : accountKey("procurement_buyer_universal_profile_v1")

  const [demandContext, setDemandContext] = useState(() => getEffectiveDemand(customDemand, demandKey))
  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [ratings, setRatings] = useState({})

  // The saved profile can arrive after this page has opened: match on it once it does
  useEffect(() => {
    if (isWL || customDemand) return undefined
    const refresh = () =>
      setDemandContext((now) => {
        const next = getEffectiveDemand(null, demandKey)
        return JSON.stringify(next) === JSON.stringify(now) ? now : next
      })
    window.addEventListener("wl-profile-updated", refresh)
    return () => window.removeEventListener("wl-profile-updated", refresh)
  }, [isWL, customDemand, demandKey])

  const needsUnknown = !isWL && demandContext?.id === DEFAULT_PROCUREMENT_DEMAND.id

  const fetchMatches = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      // White-label tenant suppliers (isolated pool)
      let tenantSuppliers = []
      if (isWL) {
        const privateRaw = await wl.storage.listDocuments("suppliers").catch(() => [])
        tenantSuppliers = privateRaw.map((s) => ({
          ...mapProcurementSupplier(s, s.id, demandContext, {}, {}, { tenant: true }),
          source: "private",
        }))
      }

      // Private mode: never read the BIG Marketplace pool
      if (isWL && !isOptedIn) {
        const pool = tenantSuppliers.length
          ? tenantSuppliers
          : FALLBACK_MOCK_SUPPLIERS.map((s) => ({ ...s, source: "private" }))
        setRatings({})
        setSuppliers([...pool].sort((a, b) => (b.requirementFit || 0) - (a.requirementFit || 0)))
        return
      }

      const currentUserId = auth.currentUser?.uid || null

      // Parallel fetch: Universal Profiles, Reviews, and AI Cache
      const [profilesSnap, reviewsSnap, aiSnap, ...others] = await Promise.all([
        getDocs(collection(db, "universalProfiles")).catch((e) => {
          console.warn("[useProcurementMatches] Could not read suppliers:", e?.message || e)
          setError("We couldn't load BIG suppliers. Refresh to try again.")
          return { docs: [] }
        }),
        getDocs(collection(db, "supplierReviews")).catch(() => ({ docs: [] })),
        demandContext?.id
          ? getDoc(doc(db, "aiSecondaryMatches", demandContext.id)).catch(() => ({ exists: () => false }))
          : Promise.resolve({ exists: () => false }),
        ...OTHER_ACCOUNTS.map((c) => getDocs(collection(db, c)).catch(() => ({ docs: [] }))),
      ])

      // 1. Process Reviews into aggregate ratings
      const buckets = {}
      reviewsSnap.docs.forEach((d) => {
        const review = d.data()
        const sid = review.supplierId
        if (!sid) return
        if (!buckets[sid]) buckets[sid] = []
        buckets[sid].push(Number(review.rating) || 0)
      })
      const ratingsData = {}
      Object.entries(buckets).forEach(([sid, list]) => {
        ratingsData[sid] = {
          average: list.reduce((a, b) => a + b, 0) / list.length,
          count: list.length,
        }
      })
      setRatings(ratingsData)

      // 2. Process AI Cache
      const cachedAi = aiSnap?.exists() ? aiSnap.data().suppliers || {} : {}

      // 3. Map & score live suppliers: SMEs, and NGOs that earn income
      const otherIds = new Set(others.flatMap((o) => (o?.docs || []).map((d) => d.id.replace(/_cmf$/, ""))))
      const liveSuppliers = (profilesSnap?.docs || [])
        .filter((d) => d.id !== currentUserId && isSupplier({ ...d.data(), id: d.id }, otherIds))
        .map((d) => {
          const rawData = { id: d.id, ...d.data() }
          return mapProcurementSupplier(rawData, d.id, demandContext, ratingsData, cachedAi)
        })

      // 4. Samples join real suppliers in white-label demos and on the test site only
      const samples = isWL ? FALLBACK_MOCK_SUPPLIERS : samplesAllowed() ? SAMPLE_SUPPLIERS : []
      const liveIds = new Set([...tenantSuppliers, ...liveSuppliers].map((s) => s.id))
      const combined = [
        ...tenantSuppliers,
        ...liveSuppliers.map((s) => (isWL ? { ...s, source: "big" } : s)),
        ...samples.filter((f) => !liveIds.has(f.id)),
      ].sort((a, b) => (b.requirementFit || 0) - (a.requirementFit || 0))

      setSuppliers(needsUnknown ? combined.map(withoutMatch) : combined)
    } catch (err) {
      console.warn("[useProcurementMatches] Live fetch failed, using fallback suppliers:", err?.message || err)
      setError("We couldn't load BIG suppliers. Refresh to try again.")
      setSuppliers(isWL ? FALLBACK_MOCK_SUPPLIERS : [])
    } finally {
      setLoading(false)
    }
  }, [demandContext, isWL, isOptedIn, wl?.storage, needsUnknown])

  useEffect(() => {
    fetchMatches()
  }, [fetchMatches])

  return {
    suppliers,
    loading,
    error,
    refetch: fetchMatches,
    demandContext,
    needsUnknown,
    setDemandContext,
    ratings,
  }
}
