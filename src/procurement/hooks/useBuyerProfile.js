"use client"

import { useState, useEffect, useCallback } from "react"
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { evaluateBuyerProfileState } from "../UniversalProfile/buyerProfileState"
import { useTenantScope } from "../../context/TenantScopeContext"
import { samplesAllowed } from "../../utils/siteMode"
import { NOT_SAVED, accountKey, notify } from "./prismRecords"

const LOCAL_STORAGE_KEY = "procurement_buyer_universal_profile_v1"

// Made-up example company, used only by the one-click example profile.
export const COMPLETE_BUYER_PROFILE = {
  organisation: {
    legalName: "Example Mining Group (Pty) Ltd",
    tradingName: "Example Mining Supply Chain",
    registrationNumber: "2000/000000/07",
    entityType: "Large Corporate / Enterprise",
    industry: "Mining & Metals",
    ownershipGroup: "Example Mining Holdings",
    headquartersProvince: "Gauteng, South Africa",
    operatingGeographies: ["Gauteng", "Mpumalanga", "Limpopo"],
    primaryContact: {
      name: "Thandi Nkosi",
      email: "thandi.nkosi@example.com",
      phone: "+27 11 000 0000",
      siteAddress: "1 Example Street, Johannesburg, 2001",
    },
  },
  objectives: {
    primaryGoal: "esd_development",
    selectedObjectives: ["pre_vet", "build_pipeline", "improve_onboarding", "manage_esd", "fast_track_rfp"],
    targetSpendLocal: "45",
    targetSpendDiverse: "35",
    sourcingHorizon: "immediate",
    successMeasures: {
      targetVerifiedPercent: "85%",
      targetLocalSpendPercent: "45%",
      annualSupplierIntake: "120 qualified suppliers/yr",
    },
    strategicFocusAreas: ["Host Community Sourcing", "Local Black-Owned SMME Incubation", "Zero Environmental Incidents"],
    esgFocus: "High Priority (Decarbonisation, Water Stewardship, Community Safety)",
  },
  demandContext: {
    categories: [
      "PPE & Safety Equipment",
      "Industrial Equipment & Spares",
      "Facilities Management",
      "Logistics & Freight",
      "Electrical Services",
      "Engineering & Fabrication",
    ],
    geographyType: "Provincial (Operational Sites + Host Communities)",
    selectedProvinces: ["Gauteng", "Mpumalanga", "Limpopo"],
    localRadius: "Within 50km host community radius",
    annualSpendRange: "R 50,000,000 - R 250,000,000",
    annualSourcingBudget: "R 180,000,000",
    typicalOrderRange: "R 100,000 - R 5,000,000",
    paymentTerms: "30 Days from Invoice",
    preferredSupplierModel: "preferred_panel",
    deliveryModePreference: "On-Site Delivery with MHSA Escort",
    onboardingInstructions: "Suppliers must maintain verified CIPC status, active SARS Tax PIN, valid COIDA letter of good standing, and MHSA compliant safety files prior to site entry.",
    urgentDemandCategories: ["PPE & Safety Equipment", "Industrial Equipment & Spares"],
  },
  requirements: {
    minBBBEELevel: "Level 1 to 4 (Enterprise Baseline)",
    mandatoryCIPC: true,
    mandatoryTax: true,
    mandatoryCOIDA: true,
    mandatoryBank: true,
    minOperatingYears: "2 years",
    minInsurance: "R 5,000,000 Public Liability",
    sheqRequirement: "High Risk (Mining / Heavy Industrial)",
    requiredAccreditations: [
      "ISO 9001 (Quality Management)",
      "ISO 45001 (Occupational Health & Safety)",
      "Mine Health & Safety Act (MHSA) Compliance",
      "COIDA Letter of Good Standing",
      "SARS Tax Compliance PIN",
    ],
    strictness: "Strict Statutory Hard-Gate (Zero Exceptions)",
    disqualificationRules: "Deregistered CIPC status, expired SARS PIN, or fatal safety non-compliance",
  },
  decisionProcess: {
    approverRole: "Thandi Nkosi (Head of Procurement / CPO)",
    procurementOfficerName: "Thandi Nkosi",
    procurementOfficerEmail: "approver@example.com",
    approvalThreshold: "R 5,000,000 Single Order Limit",
    technicalReviewer: "Peter Maluleke (Senior Technical Engineer)",
    technicalReviewerEmail: "sheq@example.com",
    esdManager: "Zanele Radebe (supplier development lead)",
    esdManagerEmail: "esd@example.com",
    workflowType: "Three-Way Approval Hierarchy (Sourcing, Technical, ESD)",
    conflictOfInterestMandatory: true,
  },
  currentEnvironment: {
    primaryERP: "SAP S/4HANA",
    vendorMasterEmail: "vendormaster@example.com",
    portalUrl: "https://suppliers.example.com/registration",
    portalName: "SAP S/4HANA Vendor Master",
    coexistenceAcknowledged: true,
    zeroScrapingPolicy: true,
    handoffMechanism: "Secure API / Structured CSV Hand-off",
    exportFormat: "CSV / JSON Encrypted Package",
    onboardingInstructions: "Upload CIPC certificate, verified Tax Pin, valid COIDA letter, and banking confirmation less than 3 months old to Example Mining vendor portal.",
  },
  dataConsent: {
    strictEvidenceMinimisation: true,
    agreedToBenchmark: true,
    rfpDirectContactAuthorized: true,
    retentionPeriod: "5 Years (Standard Corporate Audit)",
    policySignedBy: "Thandi Nkosi",
    signatoryTitle: "Chief Procurement Officer",
    signedAt: new Date().toISOString(),
  },
}

// Everyone starts blank. A profile must never open with made-up answers in it.
const EMPTY_PROFILE = Object.fromEntries(Object.keys(COMPLETE_BUYER_PROFILE).map((k) => [k, {}]))

// Root-level fields other modules (header, sidebar, matching) read from.
const buildRootSync = (p = {}) => ({
  contactDetails: {
    contactName: p.organisation?.primaryContact?.name || "",
    email: p.organisation?.primaryContact?.email || "",
    phone: p.organisation?.primaryContact?.phone || "",
  },
  entityOverview: {
    registeredName: p.organisation?.registeredName || "",
    tradingName: p.organisation?.tradingName || "",
  },
})

// The supplier registration page used to be kept in Settings as well (erpCoexistence). It lives in the profile now: an
// address or instructions saved only in Settings carry over until the profile has its own answer, blank included.
const SETTINGS_EXAMPLE = "Please register your organisation on our sourcing portal"
export const withPortalFromSettings = (profile, old = {}) => {
  const next = profile || EMPTY_PROFILE
  const url = next.currentEnvironment?.portalUrl === undefined ? old?.portalUrl : ""
  const text = next.demandContext?.onboardingInstructions === undefined ? old?.registrationInstructions : ""
  const own = text && !String(text).startsWith(SETTINGS_EXAMPLE)
  if (!url && !own) return profile
  return {
    ...next,
    ...(url ? { currentEnvironment: { ...next.currentEnvironment, portalUrl: url } } : {}),
    ...(own ? { demandContext: { ...next.demandContext, onboardingInstructions: text } } : {}),
  }
}

export function useBuyerProfile() {
  const wl = useTenantScope()
  const isWL = wl?.isWhiteLabel === true
  const storageKey = isWL ? wl.localKey("buyer_profile") : accountKey(LOCAL_STORAGE_KEY)

  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) return JSON.parse(saved)
    } catch {}
    return EMPTY_PROFILE
  })

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Fetch from Firestore if user is authenticated (only if no local draft exists yet)
  useEffect(() => {
    const fetchFromFirestore = async () => {
      const user = auth.currentUser
      if (!user && !isWL) return

      // In white-label mode, if localStorage already has a draft from the current wizard session, don't overwrite it with stale remote data
      if (isWL) {
        try {
          const existingLocal = localStorage.getItem(storageKey)
          if (existingLocal) return
        } catch {}
      }

      try {
        setLoading(true)
        let remoteData = null
        if (isWL) {
          remoteData = await wl.storage.getDocument("profile", "buyer")
        } else {
          const snap = await getDoc(doc(db, "universalProfiles", user.uid))
          remoteData = snap.exists() ? snap.data() : null
        }
        const remoteProfile = isWL ? remoteData?.procurementProfile : withPortalFromSettings(remoteData?.procurementProfile, remoteData?.erpCoexistence)
        if (remoteProfile) {
          setProfile(remoteProfile)
          localStorage.setItem(storageKey, JSON.stringify(remoteProfile))
          window.dispatchEvent(new Event("wl-profile-updated"))
        }
      } catch (err) {
        console.warn("[useBuyerProfile] Could not fetch remote profile, using local draft:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchFromFirestore()
  }, [isWL, storageKey, wl])

  // Keep multiple hook instances (e.g. WhiteLabel shell + inner form) in sync
  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const saved = localStorage.getItem(storageKey)
        if (saved) {
          setProfile(JSON.parse(saved))
        } else {
          setProfile(EMPTY_PROFILE)
        }
      } catch {}
    }
    window.addEventListener("wl-profile-updated", syncFromStorage)
    return () => window.removeEventListener("wl-profile-updated", syncFromStorage)
  }, [storageKey, isWL])

  // Update a single section (reads latest from localStorage so back-to-back calls never overwrite each other)
  const updateSection = useCallback((sectionKey, sectionData) => {
    let base = null
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) base = JSON.parse(saved)
    } catch {}
    const current = base || EMPTY_PROFILE
    const next = {
      ...current,
      [sectionKey]: {
        ...(current[sectionKey] || {}),
        ...sectionData,
      },
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {}
    setProfile(next)
    window.dispatchEvent(new Event("wl-profile-updated"))
  }, [storageKey, isWL])

  // Persist to Firestore and localStorage. Resolves to true once saved, false if it wasn't.
  const saveProfile = useCallback(async () => {
    setSaving(true)
    setSaveSuccess(false)

    try {
      // Always save to localStorage for instant client persistence
      localStorage.setItem(storageKey, JSON.stringify(profile))
      window.dispatchEvent(new Event("wl-profile-updated"))
      const user = auth.currentUser
      if (isWL) {
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 3500)
        wl.storage
          .setDocument("profile", "buyer", {
            procurementProfile: profile,
            ...buildRootSync(profile),
            ownerUid: user?.uid || null,
          })
          .catch((e) => console.warn("[useBuyerProfile] Background tenant save warning:", e))
      } else {
        if (user) {
          const docRef = doc(db, "universalProfiles", user.uid)
          await setDoc(
            docRef,
            {
              procurementProfile: profile,
              ...buildRootSync(profile),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        }
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 3500)
      }
      return true
    } catch (err) {
      console.error("[useBuyerProfile] Failed to save profile:", err)
      notify(NOT_SAVED)
      return false
    } finally {
      setSaving(false)
    }
  }, [profile, isWL, wl, storageKey])

  // Save some sections only, database first: a refused save changes nothing here. Not for white-label sites.
  const saveSections = useCallback(async (sections) => {
    const merged = () => {
      let base = EMPTY_PROFILE
      try {
        base = JSON.parse(localStorage.getItem(storageKey)) || base
      } catch {}
      const next = { ...base }
      Object.entries(sections).forEach(([k, v]) => { next[k] = { ...(base[k] || {}), ...v } })
      return next
    }
    setSaving(true)
    try {
      const uid = auth.currentUser?.uid
      if (isWL || !uid || navigator.onLine === false) throw new Error("not signed in or offline")
      await setDoc(
        doc(db, "universalProfiles", uid),
        { procurementProfile: sections, ...(sections.organisation ? buildRootSync(merged()) : {}), updatedAt: serverTimestamp() },
        { merge: true }
      )
      const next = merged()
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {}
      setProfile(next)
      window.dispatchEvent(new Event("wl-profile-updated"))
      return true
    } catch (err) {
      console.error("[useBuyerProfile] Step not saved:", err)
      notify(NOT_SAVED)
      return false
    } finally {
      setSaving(false)
    }
  }, [isWL, storageKey])

  // One-click seed profile with 100% complete corporate information & passport ruleset
  const seedCompleteProfile = useCallback(async () => {
    // Outside white-label, the example profile is for the test site only
    if (!isWL && !samplesAllowed()) return false
    setSaving(true)
    setSaveSuccess(false)
    try {
      let localDraft = profile || {}
      try {
        const raw = localStorage.getItem(storageKey)
        if (raw) localDraft = JSON.parse(raw)
      } catch {}

      const pf = wl?.config?.prefill || {}
      const short = wl?.brand?.shortName || "Corporate"
      const dom = pf.domain || `${short.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`
      const contactName =
        localDraft?.organisation?.primaryContact?.name || pf.contactName || `${short} Procurement Lead`
      const contactEmail =
        localDraft?.organisation?.primaryContact?.email || pf.contactEmail || `procurement@${dom}`
      const legalName =
        localDraft?.organisation?.legalName ||
        localDraft?.organisation?.registeredName ||
        pf.legalName ||
        wl?.brand?.name ||
        COMPLETE_BUYER_PROFILE.organisation.legalName
      const tradingName =
        localDraft?.organisation?.tradingName || pf.tradingName || short

      const seed = isWL
        ? {
            ...COMPLETE_BUYER_PROFILE,
            organisation: {
              ...COMPLETE_BUYER_PROFILE.organisation,
              ...(localDraft?.organisation || {}),
              legalName,
              registeredName: legalName,
              tradingName,
              registrationNumber:
                localDraft?.organisation?.registrationNumber ||
                pf.registrationNumber ||
                "2023/618492/07",
              entityType:
                localDraft?.organisation?.entityType ||
                pf.entityType ||
                COMPLETE_BUYER_PROFILE.organisation.entityType,
              industry:
                localDraft?.organisation?.industry ||
                pf.industry ||
                COMPLETE_BUYER_PROFILE.organisation.industry,
              ownershipGroup: pf.ownershipGroup || `${short} Holdings`,
              headquartersProvince:
                pf.headquartersProvince ||
                COMPLETE_BUYER_PROFILE.organisation.headquartersProvince,
              operatingGeographies:
                pf.operatingGeographies ||
                COMPLETE_BUYER_PROFILE.organisation.operatingGeographies,
              primaryContact: {
                name: contactName,
                email: contactEmail,
                phone: pf.contactPhone || "+27 11 568 4200",
                siteAddress: pf.siteAddress || "Johannesburg, Gauteng",
              },
            },
            objectives: {
              ...COMPLETE_BUYER_PROFILE.objectives,
              ...(localDraft?.objectives || {}),
              selectedObjectives:
                Array.isArray(localDraft?.objectives?.selectedObjectives) &&
                localDraft.objectives.selectedObjectives.length > 0
                  ? localDraft.objectives.selectedObjectives
                  : COMPLETE_BUYER_PROFILE.objectives.selectedObjectives,
            },
            demandContext: {
              ...COMPLETE_BUYER_PROFILE.demandContext,
              categories: pf.categories || COMPLETE_BUYER_PROFILE.demandContext.categories,
              selectedProvinces:
                pf.operatingGeographies ||
                COMPLETE_BUYER_PROFILE.demandContext.selectedProvinces,
              urgentDemandCategories: (
                pf.categories || COMPLETE_BUYER_PROFILE.demandContext.urgentDemandCategories
              ).slice(0, 2),
              onboardingInstructions: `Suppliers must maintain verified CIPC status, active SARS Tax PIN, valid COIDA letter of good standing, and ${short} safety & asset compliance files prior to onboarding.`,
            },
            requirements: {
              ...COMPLETE_BUYER_PROFILE.requirements,
            },
            decisionProcess: {
              ...COMPLETE_BUYER_PROFILE.decisionProcess,
              approverRole: `${contactName} (Head of Supply Chain)`,
              procurementOfficerName: contactName,
              procurementOfficerEmail: contactEmail,
              technicalReviewerEmail: `technical@${dom}`,
              esdManagerEmail: `esd@${dom}`,
            },
            currentEnvironment: {
              ...COMPLETE_BUYER_PROFILE.currentEnvironment,
              vendorMasterEmail: `vendormaster@${dom}`,
              portalUrl: pf.portalUrl || `https://portal.${dom}/registration`,
              portalName: pf.portalName || `${short} Vendor Portal`,
              onboardingInstructions: `Upload CIPC certificate, verified Tax PIN, valid COIDA letter, and banking confirmation less than 3 months old to the ${
                pf.portalName || short + " Vendor Portal"
              }.`,
            },
            dataConsent: {
              ...COMPLETE_BUYER_PROFILE.dataConsent,
              ...(localDraft?.dataConsent || {}),
              strictEvidenceMinimisation: true,
              agreedToBenchmark: true,
              rfpDirectContactAuthorized: true,
              policySignedBy: contactName,
            },
          }
        : {
            ...COMPLETE_BUYER_PROFILE,
            // The goals already chosen stay: they decide the menu
            objectives: { ...COMPLETE_BUYER_PROFILE.objectives, ...(localDraft?.objectives?.goals ? { goals: localDraft.objectives.goals } : {}) },
          }

      // Update localStorage & React state synchronously so UI immediately hits 100%
      localStorage.setItem(storageKey, JSON.stringify(seed))
      setProfile(seed)
      window.dispatchEvent(new Event("wl-profile-updated"))
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3500)

      // Persist to Firestore in background without blocking the UI
      const user = auth.currentUser
      if (isWL) {
        wl.storage
          .setDocument("profile", "buyer", {
            procurementProfile: seed,
            ...buildRootSync(seed),
            ownerUid: user?.uid || null,
          })
          .catch((e) => console.warn("[useBuyerProfile] Background tenant save warning:", e))
      } else if (user) {
        const docRef = doc(db, "universalProfiles", user.uid)
        setDoc(
          docRef,
          {
            procurementProfile: seed,
            ...buildRootSync(seed),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((e) => {
          console.error("[useBuyerProfile] Example profile not saved:", e)
          setSaveSuccess(false)
          notify(NOT_SAVED)
        })
      }
      return true
    } catch (err) {
      console.error("[useBuyerProfile] Failed to seed complete profile:", err)
      return false
    } finally {
      setSaving(false)
    }
  }, [isWL, wl, storageKey, profile])

  // Evaluated state & completion checklist
  const stateInfo = evaluateBuyerProfileState(profile)

  return {
    profile,
    stateInfo,
    loading,
    saving,
    saveSuccess,
    updateSection,
    saveProfile,
    saveSections,
    // The made-up example company: the test site only, never a white-label site
    seedCompleteProfile: !isWL && samplesAllowed() ? seedCompleteProfile : null,
  }
}
