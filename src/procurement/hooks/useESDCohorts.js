"use client"

import { useState, useCallback, useMemo } from "react"
import { useTenantScope } from "../../context/TenantScopeContext"
import { given } from "../data/supplierFacts"
import { samplesAllowed } from "../../utils/siteMode"
import { usePrismRecords } from "./prismRecords"

const INITIAL_COHORTS = [
  {
    id: "cohort_mining_2026",
    programType: "ESD", // ED | SD | ESD
    name: "2026 Host Community Mining Consumables Accelerator",
    sponsor: "Example Mining Enterprise Development Fund",
    objective: "Develop local Black-owned manufacturers and safety equipment suppliers to achieve Tier 1 commercial readiness for mine shutdown tenders.",
    category: "Industrial Equipment & PPE",
    sites: ["Gauteng", "Mpumalanga (Witbank Site)"],
    startDate: "2026-03-01",
    endDate: "2026-11-30",
    budgetEnvelope: "R 4,500,000",
    owner: "Zanele Radebe (ESD Lead)",
    status: "Active", // Active | Planned | Graduated
    members: [
      {
        supplierId: "sup_ppe_01",
        supplierName: "Bokamoso Safety & Industrial PPE (Pty) Ltd",
        category: "PPE & Safety Equipment",
        location: "Witbank, Mpumalanga",
        baselineScore: 54,
        currentScore: 78,
        baselineCoverage: 60,
        currentCoverage: 90,
        primaryConstraint: "Capability (ISO 45001 Certification)",
        activeIntervention: "ISO 45001 Audit Readiness & SHEQ Coaching",
        commercialStage: "Tendered", // Matched | Introduced | Tendered | Portal Submission | Buyer Registration | Awarded | No Progression
        entryDate: "2026-03-15",
        interventions: [
          {
            id: "int_01",
            gap: "Lack of accredited ISO 45001 Occupational Health certification",
            intervention: "SHEQ Systems Coaching & Pre-audit Assessment",
            provider: "SABS Technical Advisory Services",
            owner: "Zanele Radebe",
            dueDate: "2026-08-30",
            evidenceRequired: "Stage 2 SABS Audit Clearance Certificate",
            fundingSource: "Sponsor Grant (R 120,000)",
            status: "Completed",
          },
          {
            id: "int_02",
            gap: "Order fulfillment working capital for bulk reflective wear",
            intervention: "Revolving Purchase Order Working Capital Facility",
            provider: "Example Mining Growth Fund",
            owner: "Thandi Nkosi",
            dueDate: "2026-10-15",
            evidenceRequired: "Approved Facility Agreement & Guarantee",
            fundingSource: "Revolving Debt (R 650,000)",
            status: "In Progress",
          },
        ],
      },
      {
        supplierId: "sup_eng_02",
        supplierName: "Vuka Precision Engineering & Tooling",
        category: "Industrial Equipment & Spares",
        location: "Middelburg, Mpumalanga",
        baselineScore: 48,
        currentScore: 71,
        baselineCoverage: 50,
        currentCoverage: 80,
        primaryConstraint: "Capacity (CNC Milling Fleet)",
        activeIntervention: "Machinery Lease Subsidy & Operator Training",
        commercialStage: "Portal Submission",
        entryDate: "2026-03-20",
        interventions: [
          {
            id: "int_03",
            gap: "Demonstrated production turnaround exceeding 14 days",
            intervention: "Equipment Modernisation & CNC Operator Upskilling",
            provider: "Tooling Association of South Africa",
            owner: "Zanele Radebe",
            dueDate: "2026-09-15",
            evidenceRequired: "Demonstrated 5-day cycle time report",
            fundingSource: "Capital Grant (R 350,000)",
            status: "Completed",
          },
        ],
      },
      {
        supplierId: "sup_fac_03",
        supplierName: "Kasi Green Industrial Waste & Logistics",
        category: "Cleaning & Waste Management",
        location: "Emalahleni, Mpumalanga",
        baselineScore: 42,
        currentScore: 66,
        baselineCoverage: 40,
        currentCoverage: 75,
        primaryConstraint: "Compliance (Waste Management License)",
        activeIntervention: "Environmental Compliance Legal Mentorship",
        commercialStage: "Introduced",
        entryDate: "2026-04-10",
        interventions: [
          {
            id: "int_04",
            gap: "Hazardous waste transit permit missing",
            intervention: "Statutory Environmental Permitting Support",
            provider: "EnviroLegal Consult Africa",
            owner: "Peter Maluleke",
            dueDate: "2026-10-30",
            evidenceRequired: "DFFE Approved Waste Transit License",
            fundingSource: "ESD Incubation Voucher (R 85,000)",
            status: "In Progress",
          },
        ],
      },
    ],
  },
  {
    id: "cohort_digital_2026",
    programType: "ED",
    name: "2026 Women-in-Tech & Digital Services Pipeline",
    sponsor: "Example Mining Digital Hub",
    objective: "Scale Black women-owned IT and cybersecurity firms to deliver on corporate software and cloud maintenance contracts.",
    category: "Information Technology",
    sites: ["Gauteng (Johannesburg)", "National"],
    startDate: "2026-05-01",
    endDate: "2026-12-15",
    budgetEnvelope: "R 3,200,000",
    owner: "Zanele Radebe",
    status: "Active",
    members: [],
  },
]

export function useESDCohorts() {
  const wl = useTenantScope()
  const isWL = wl?.isWhiteLabel === true
  const brand = wl?.brand?.shortName || "Company"
  const showSamples = samplesAllowed()

  // White-label tenants get the demo programmes re-branded to their own fund
  const samples = useMemo(
    () =>
      isWL
        ? INITIAL_COHORTS.map((c) => ({ ...c, sponsor: `${brand} Enterprise & Supplier Development Fund` }))
        : showSamples
        ? INITIAL_COHORTS.map((c) => ({ ...c, name: `${c.name} (sample)` }))
        : [],
    [isWL, brand, showSamples]
  )

  // Isolated tenant storage: whitelabel_tenants/{tenantId}/esdCohorts/all
  const tenant = isWL
    ? {
        key: wl.localKey("esd_cohorts"),
        load: async () => (await wl.storage.getDocument("esdCohorts", "all"))?.cohorts,
        persist: (_, cohorts) =>
          wl.storage
            .setDocument("esdCohorts", "all", { cohorts }, false)
            .catch((e) => console.warn("[useESDCohorts] Tenant save failed:", e)),
      }
    : null

  const { records: cohorts, loading, save, find } = usePrismRecords("programmes", { samples, tenant })
  const [activeCohortId, setActiveCohortId] = useState("cohort_mining_2026")

  // Every function below resolves to true once saved, false if it wasn't
  const edit = useCallback(
    (cohortId, change) => {
      const cohort = find(cohortId)
      return cohort ? save(change({ ...cohort, members: cohort.members || [] })) : Promise.resolve(false)
    },
    [find, save]
  )

  const editMember = useCallback(
    (cohortId, supplierId, change) =>
      edit(cohortId, (c) => ({ ...c, members: c.members.map((m) => (m.supplierId === supplierId ? change(m) : m)) })),
    [edit]
  )

  const addCohort = useCallback(
    async (cohortData) => {
      const created = {
        ...cohortData,
        id: `cohort_${Date.now()}`,
        programType: cohortData.programType || "ESD",
        status: cohortData.status || "Active",
        members: [],
        createdAt: new Date().toISOString(),
      }
      const ok = await save(created)
      if (ok) setActiveCohortId(created.id)
      return ok
    },
    [save]
  )

  const addMemberToCohort = useCallback(
    (cohortId, supplier, baselineData) =>
      edit(cohortId, (c) =>
        c.members.some((m) => m.supplierId === supplier.id)
          ? c
          : {
              ...c,
              members: [
                ...c.members,
                {
                  supplierId: supplier.id,
                  supplierName: supplier.name,
                  category: given(supplier.offeringCategory),
                  location: given(supplier.location),
                  baselineScore: baselineData.baselineScore ?? supplier.bigScore ?? null,
                  currentScore: supplier.bigScore ?? baselineData.baselineScore ?? null,
                  baselineCoverage: baselineData.baselineCoverage ?? supplier.documentCoverage ?? null,
                  currentCoverage: supplier.documentCoverage ?? null,
                  primaryConstraint: baselineData.primaryConstraint || "Capability Gap",
                  activeIntervention: baselineData.activeIntervention || "Incubation & Diagnostic Audit",
                  commercialStage: "Matched",
                  entryDate: new Date().toISOString().split("T")[0],
                  interventions: [],
                },
              ],
            }
      ),
    [edit]
  )

  const addInterventionToMember = useCallback(
    (cohortId, supplierId, data) => {
      const added = { id: `int_${Date.now()}`, ...data, status: data.status || "In Progress" }
      return editMember(cohortId, supplierId, (m) => ({
        ...m,
        activeIntervention: added.intervention,
        interventions: [...(m.interventions || []), added],
      }))
    },
    [editMember]
  )

  const updateMemberStage = useCallback(
    (cohortId, supplierId, newStage, reason = "") =>
      editMember(cohortId, supplierId, (m) => ({
        ...m,
        commercialStage: newStage,
        noProgressionReason: newStage === "No Progression" ? reason : undefined,
      })),
    [editMember]
  )

  const updateInterventionStatus = useCallback(
    (cohortId, supplierId, interventionId, status) =>
      editMember(cohortId, supplierId, (m) => ({
        ...m,
        interventions: (m.interventions || []).map((it) => (it.id === interventionId ? { ...it, status } : it)),
      })),
    [editMember]
  )

  const removeMemberFromCohort = useCallback(
    (cohortId, supplierId) =>
      edit(cohortId, (c) => ({ ...c, members: c.members.filter((m) => m.supplierId !== supplierId) })),
    [edit]
  )

  const activeCohort = cohorts.find((c) => c.id === activeCohortId) || cohorts[0]

  return {
    cohorts,
    activeCohort,
    activeCohortId,
    setActiveCohortId,
    loading,
    addCohort,
    addMemberToCohort,
    addInterventionToMember,
    updateInterventionStatus,
    removeMemberFromCohort,
    updateMemberStage,
  }
}
