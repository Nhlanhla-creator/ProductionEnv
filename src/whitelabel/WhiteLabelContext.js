"use client"

/**
 * WhiteLabelContext
 *
 * Provides tenant config, theme variables, feature flags, one-time corporate
 * onboarding lock, two-layer DB/visibility settings, and mandatory ecosystem
 * telemetry to any module rendered inside <WhiteLabelProvider>.
 */

import React, { useCallback, useContext, useEffect, useMemo, useState } from "react"
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore"
import { db } from "../firebaseConfig"
import { TenantScopeContext } from "../context/TenantScopeContext"

const WhiteLabelContext = TenantScopeContext

const OVERRIDES_KEY = (tenantId) => `wl_overrides_${tenantId}`
const TELEMETRY_KEY = (tenantId) => `wl_${tenantId}_telemetry_stats`
const CORP_LOCK_KEY = (tenantId) => `wl_${tenantId}_corporate_onboarded`

const DEFAULT_TELEMETRY = {
  memberTypeCounts: {
    "Business/SME": 18,
    Procurement: 1,
    Investor: 2,
    Advisor: 3,
  },
  objectiveCounts: {
    tender: 7,
    preferred_supplier: 6,
    esd_programme: 4,
    csr_csi: 1,
  },
  environmentMetrics: {
    testing: { registrations: 24, activeProfiles: 19, optInCount: 8 },
    production: { registrations: 142, activeProfiles: 128, optInCount: 64 },
  },
  lastTransmittedAt: null,
}

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const deepMerge = (base, extra) => {
  if (!extra || typeof extra !== "object") return base
  const out = Array.isArray(base) ? [...base] : { ...base }
  Object.keys(extra).forEach((k) => {
    const bv = base?.[k]
    const ev = extra[k]
    out[k] =
      bv && typeof bv === "object" && !Array.isArray(bv) && ev && typeof ev === "object" && !Array.isArray(ev)
        ? deepMerge(bv, ev)
        : ev
  })
  return out
}

const themeToCssVars = (theme = {}) => ({
  "--wl-primary": theme.primary,
  "--wl-primary-dark": theme.primaryDark,
  "--wl-accent": theme.accent,
  "--wl-accent-light": theme.accentLight,
  "--wl-bg": theme.background,
  "--wl-surface": theme.surface,
  "--wl-border": theme.border,
  "--wl-text": theme.text,
  "--wl-text-muted": theme.textMuted,
  "--wl-font": theme.fontFamily,
  "--wl-radius": theme.radius,
})

/* ─── Storage adapter (isolated tenant namespace) ─────────────────────────── */
const createStorageAdapter = (config) => {
  const root = config.storage?.rootCollection || "whitelabel_tenants"
  const tenantId = config.tenantId

  const colRef = (name) => collection(db, root, tenantId, name)
  const docRef = (name, id) => doc(db, root, tenantId, name, id)

  return {
    tenantId,
    colRef,
    docRef,

    async getDocument(name, id) {
      const snap = await getDoc(docRef(name, id))
      return snap.exists() ? { id: snap.id, ...snap.data() } : null
    },

    async setDocument(name, id, data, merge = true) {
      await setDoc(docRef(name, id), { ...data, updatedAt: serverTimestamp() }, { merge })
    },

    async updateDocument(name, id, data) {
      await updateDoc(docRef(name, id), { ...data, updatedAt: serverTimestamp() })
    },

    async addDocument(name, data) {
      const ref = await addDoc(colRef(name), { ...data, createdAt: serverTimestamp() })
      return ref.id
    },

    async listDocuments(name) {
      const snap = await getDocs(colRef(name))
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    },

    async deleteDocument(name, id) {
      await deleteDoc(docRef(name, id))
    },

    async wipeAll() {
      const names = config.storage?.collections || []
      let removed = 0
      for (const name of names) {
        const snap = await getDocs(colRef(name))
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)))
        removed += snap.size
      }
      return removed
    },
  }
}

/* ─── Provider ────────────────────────────────────────────────────────────── */
export function WhiteLabelProvider({ config: baseConfig, children }) {
  const tenantId = baseConfig.tenantId

  const [overrides, setOverrides] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OVERRIDES_KEY(tenantId)) || "{}")
    } catch {
      return {}
    }
  })

  // One-time Corporate Onboarding Lock: once corporate onboarding finishes, only SMEs can register
  const [corporateOnboarded, setCorporateOnboardedState] = useState(() => {
    try {
      return localStorage.getItem(CORP_LOCK_KEY(tenantId)) === "true"
    } catch {
      return false
    }
  })

  const setCorporateOnboarded = useCallback(
    (val) => {
      const bool = Boolean(val)
      setCorporateOnboardedState(bool)
      try {
        localStorage.setItem(CORP_LOCK_KEY(tenantId), String(bool))
      } catch {}
    },
    [tenantId]
  )

  // Mandatory Ecosystem Telemetry State
  const [telemetryStats, setTelemetryStats] = useState(() => {
    try {
      const saved = localStorage.getItem(TELEMETRY_KEY(tenantId))
      if (saved) return JSON.parse(saved)
    } catch {}
    return DEFAULT_TELEMETRY
  })

  useEffect(() => {
    try {
      localStorage.setItem(OVERRIDES_KEY(tenantId), JSON.stringify(overrides))
    } catch {}
  }, [overrides, tenantId])

  const config = useMemo(() => deepMerge(baseConfig, overrides), [baseConfig, overrides])
  const storage = useMemo(() => createStorageAdapter(config), [config])
  const cssVars = useMemo(() => themeToCssVars(config.brand?.theme), [config.brand?.theme])

  const isModuleEnabled = useCallback((key) => config.modules?.[key] === true, [config.modules])
  const isWidgetEnabled = useCallback((key) => config.widgets?.[key] !== false, [config.widgets])
  const isOptedIn = config.ecosystem?.optIn === true
  const databaseMode = config.database?.mode || "dedicated" // "dedicated" | "shared"
  const environment = config.environment || "testing" // "testing" | "production"

  // Allowed user types based on config + one-time corporate onboarding lock
  const allowedUserTypes = useMemo(() => {
    const allTypes = config.registration?.availableUserTypes || [
      "Business/SME",
      "Procurement",
      "Investor",
      "Advisor",
    ]
    if (corporateOnboarded && config.registration?.smeOnlyAfterOnboarding !== false) {
      return config.registration?.postOnboardingUserTypes || ["Business/SME"]
    }
    return allTypes
  }, [config.registration, corporateOnboarded])

  // Mandatory Telemetry Transmission (runs on both Dedicated DB and Shared DB)
  const transmitTelemetry = useCallback(
    async (nextStats) => {
      const payload = {
        ...nextStats,
        tenantId,
        brandName: config.brand?.name || tenantId,
        databaseMode,
        visibilityOptIn: isOptedIn,
        environment,
        lastTransmittedAt: new Date().toISOString(),
      }
      setTelemetryStats(payload)
      try {
        localStorage.setItem(TELEMETRY_KEY(tenantId), JSON.stringify(payload))
      } catch {}
      try {
        const telemetryCollection = config.telemetry?.collection || "whitelabel_telemetry"
        await setDoc(
          doc(db, telemetryCollection, tenantId),
          { ...payload, updatedAt: serverTimestamp() },
          { merge: true }
        )
      } catch (e) {
        // Offline / rules fallback — local telemetry snapshot stays intact
        console.warn("[WhiteLabel Telemetry] Local snapshot saved:", e?.message || e)
      }
      return payload
    },
    [tenantId, config.brand?.name, config.telemetry?.collection, databaseMode, isOptedIn, environment]
  )

  const recordRegistrationStat = useCallback(
    async (userType = "Business/SME", objectiveId = "preferred_supplier") => {
      const next = {
        ...telemetryStats,
        memberTypeCounts: {
          ...(telemetryStats.memberTypeCounts || {}),
          [userType]: ((telemetryStats.memberTypeCounts || {})[userType] || 0) + 1,
        },
        objectiveCounts: {
          ...(telemetryStats.objectiveCounts || {}),
          [objectiveId]: ((telemetryStats.objectiveCounts || {})[objectiveId] || 0) + 1,
        },
        environmentMetrics: {
          ...(telemetryStats.environmentMetrics || {}),
          [environment]: {
            registrations:
              ((telemetryStats.environmentMetrics || {})[environment]?.registrations || 0) + 1,
            activeProfiles:
              ((telemetryStats.environmentMetrics || {})[environment]?.activeProfiles || 0) + 1,
            optInCount:
              ((telemetryStats.environmentMetrics || {})[environment]?.optInCount || 0) +
              (isOptedIn ? 1 : 0),
          },
        },
      }
      return transmitTelemetry(next)
    },
    [telemetryStats, environment, isOptedIn, transmitTelemetry]
  )

  const setOverride = useCallback((path, value) => {
    const keys = path.split(".")
    setOverrides((prev) => {
      const next = { ...prev }
      let cur = next
      keys.slice(0, -1).forEach((k) => {
        cur[k] = { ...(cur[k] || {}) }
        cur = cur[k]
      })
      cur[keys[keys.length - 1]] = value
      return next
    })
  }, [])

  const resetOverrides = useCallback(() => setOverrides({}), [])

  const wipeDemoData = useCallback(async () => {
    const removed = await storage.wipeAll()
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(`wl_${tenantId}_`))
        .forEach((k) => localStorage.removeItem(k))
    } catch {}
    setCorporateOnboardedState(false)
    setTelemetryStats(DEFAULT_TELEMETRY)
    return removed
  }, [storage, tenantId])

  const localKey = useCallback((key) => `wl_${tenantId}_${key}`, [tenantId])

  const value = useMemo(
    () => ({
      isWhiteLabel: true,
      config,
      tenantId,
      brand: config.brand,
      theme: config.brand?.theme || {},
      storage,
      isModuleEnabled,
      isWidgetEnabled,
      isOptedIn,
      databaseMode,
      environment,
      corporateOnboarded,
      setCorporateOnboarded,
      allowedUserTypes,
      telemetryStats,
      transmitTelemetry,
      recordRegistrationStat,
      setOverride,
      resetOverrides,
      wipeDemoData,
      localKey,
    }),
    [
      config,
      tenantId,
      storage,
      isModuleEnabled,
      isWidgetEnabled,
      isOptedIn,
      databaseMode,
      environment,
      corporateOnboarded,
      setCorporateOnboarded,
      allowedUserTypes,
      telemetryStats,
      transmitTelemetry,
      recordRegistrationStat,
      setOverride,
      resetOverrides,
      wipeDemoData,
      localKey,
    ]
  )

  return (
    <WhiteLabelContext.Provider value={value}>
      <div
        className="wl-root"
        style={{
          ...cssVars,
          fontFamily: "var(--wl-font)",
          background: "var(--wl-bg)",
          color: "var(--wl-text)",
          minHeight: "100vh",
        }}
      >
        <style>{`
          .wl-root table thead tr[style*="--wl-primary"],
          .wl-root table thead tr[style*="--wl-primary"] th,
          .wl-root table thead th.mc-th {
            color: #FFFFFF !important;
          }
          .wl-root table thead th.mc-th button,
          .wl-root table thead th.mc-th span {
            color: #FFFFFF !important;
          }
          .wl-root table tbody td {
            color: var(--wl-text, #1A2530);
          }
          .wl-root input,
          .wl-root select,
          .wl-root textarea {
            color: var(--wl-text, #1A2530);
          }
          .wl-sidebar-nav {
            scrollbar-width: none;
            -ms-overflow-style: none;
          }
          .wl-sidebar-nav::-webkit-scrollbar {
            display: none;
          }
        `}</style>
        {children}
      </div>
    </WhiteLabelContext.Provider>
  )
}

export const useWhiteLabel = () => useContext(WhiteLabelContext)

export default WhiteLabelContext
