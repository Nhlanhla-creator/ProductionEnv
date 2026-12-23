"use client"

import { useCallback, useMemo } from "react"
import { addDoc, collection } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { useTenantScope } from "../../context/TenantScopeContext"
import { samplesAllowed } from "../../utils/siteMode"
import { notify, usePrismRecords } from "./prismRecords"

const LOCAL_STORAGE_INTERACTIONS_KEY = "procurement_interactions_v1"
const LOCAL_STORAGE_SHORTLIST_KEY = "procurement_shortlists_v1"
const LOCAL_STORAGE_DECISIONS_KEY = "procurement_stage_decisions_v1"
const LOCAL_STORAGE_HANDOFFS_KEY = "procurement_portal_handoffs_v1"

const INITIAL_MOCK_DECISIONS = [
  {
    id: "dec_101",
    supplierId: "sup_tech_01",
    supplierName: "Apex Cloud & Network Solutions",
    supplierCategory: "Information Technology",
    gateType: "Tender Readiness Gate (Commercial / SLA)",
    outcome: "Approved",
    approver: "Thandi Nkosi (CPO)",
    reviewer: "Peter Maluleke (SHEQ Lead)",
    justification: "All technical evaluation criteria satisfied. Demonstrated Tier 1 SLA uptime (>99.9%) and ISO 27001 accreditation.",
    timestamp: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "dec_102",
    supplierId: "sup_fac_02",
    supplierName: "Vuka Facilities & Industrial Services",
    supplierCategory: "Facilities Management",
    gateType: "SHEQ & Statutory Compliance Gate (COIDA / Safety / Tax)",
    outcome: "Conditional",
    conditionalRequirements: "Subject to updated 2026 COIDA letter of good standing submission within 14 calendar days.",
    approver: "Peter Maluleke (SHEQ Lead)",
    reviewer: "Thandi Nkosi (CPO)",
    justification: "Safety file approved for mining site access; administrative statutory clearance pending receipt of updated COIDA letter.",
    timestamp: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
  },
]

const INITIAL_MOCK_HANDOFFS = [
  {
    id: "handoff_101",
    supplierId: "sup_tech_01",
    supplierName: "Apex Cloud & Network Solutions",
    supplierCategory: "Information Technology",
    portalUrl: "https://suppliers.example.com/registration",
    erpSystem: "SAP S/4HANA",
    referenceNumber: "SAP-VN-2026-89412",
    status: "Approved - Vendor Code Active",
    instructions: "Upload CIPC certificate, verified Tax Pin, and banking confirmation less than 3 months old.",
    notes: "Vendor master code successfully allocated in SAP S/4HANA: 0004910291.",
    buyerOrg: "Example Mining Supply Chain",
    updatedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "handoff_102",
    supplierId: "sup_log_03",
    supplierName: "Kanyi Bulk Freight & Logistics",
    supplierCategory: "Logistics & Freight",
    portalUrl: "https://suppliers.example.com/registration",
    erpSystem: "SAP S/4HANA",
    referenceNumber: "SAP-VN-2026-90234",
    status: "Under Buyer Vendor Master Review",
    instructions: "Upload CIPC certificate, verified Tax Pin, valid COIDA letter, and banking confirmation.",
    notes: "All statutory documents uploaded to vendor portal. Awaiting banking confirmation sign-off.",
    buyerOrg: "Example Mining Supply Chain",
    updatedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
  },
]

const INITIAL_MOCK_INTERACTIONS = [
  {
    id: "rfi_101",
    supplierId: "sup_tech_01",
    supplierName: "Apex Cloud & Network Solutions",
    type: "Document Clarification",
    subject: "Updated SARS Tax Compliance Pin Required",
    details: "Your tax compliance status pin expired last week. Please upload your updated 2026 SARS tax compliance pin.",
    requiresUpload: true,
    status: "Open", // Open | Submitted | Under Review | Resolved | Overdue
    createdBy: "Thandi Nkosi",
    buyerRole: "Procurement Manager",
    createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    dueDate: new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString().split("T")[0],
    responses: [],
  },
  {
    id: "rfi_102",
    supplierId: "sup_fac_02",
    supplierName: "Vuka Facilities & Industrial Services",
    type: "Capacity Verification",
    subject: "On-site Shift Capacity for Mpumalanga Plant",
    details: "Please confirm concurrent staff deployment capacity for scheduled October maintenance shutdown at Plant B.",
    requiresUpload: false,
    status: "Submitted",
    createdBy: "Peter Maluleke",
    buyerRole: "Technical Reviewer",
    createdAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
    dueDate: new Date(Date.now() + 1 * 24 * 3600 * 1000).toISOString().split("T")[0],
    responses: [
      {
        responder: "Vuka Facilities Admin",
        timestamp: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        content: "We can provide 45 certified technicians across 3 shifts with dedicated supervisor on-site. Documentation attached.",
        attachments: ["Vuka_Shift_Roster_Oct2026.pdf"],
      },
    ],
  },
  {
    id: "rfi_103",
    supplierId: "sup_log_03",
    supplierName: "Kanyi Bulk Freight & Logistics",
    type: "B-BBEE Audit",
    subject: "SANAS B-BBEE Certificate Verification",
    details: "Verification of Black Women Ownership percentage breakdown ahead of final shortlist recommendation.",
    requiresUpload: true,
    status: "Resolved",
    createdBy: "Thandi Nkosi",
    buyerRole: "Procurement Manager",
    createdAt: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString(),
    dueDate: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString().split("T")[0],
    responses: [
      {
        responder: "Kanyi Logistics Director",
        timestamp: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
        content: "Uploaded latest SANAS-accredited scorecard validating 51% Black Women Ownership.",
        attachments: ["Kanyi_BBBEE_Scorecard_2026.pdf"],
      },
    ],
  },
]

// Sample requests and decisions: white-label demos and the test site only
const labelled = (list) => list.map((x) => ({ ...x, supplierName: `${x.supplierName} (sample)` }))

const isSample = (name) => /\(sample\)$/.test(name || "")

export function useProcurementInteractions() {
  const isWL = useTenantScope()?.isWhiteLabel === true
  const showSamples = samplesAllowed()
  const [sampleRequests, sampleDecisions, sampleHandoffs] = useMemo(
    () =>
      [INITIAL_MOCK_INTERACTIONS, INITIAL_MOCK_DECISIONS, INITIAL_MOCK_HANDOFFS].map((list) =>
        isWL ? list : showSamples ? labelled(list) : []
      ),
    [isWL, showSamples]
  )
  const wlOnly = (key) => (isWL ? { key } : null)

  const requests = usePrismRecords("requests", { samples: sampleRequests, tenant: wlOnly(LOCAL_STORAGE_INTERACTIONS_KEY) })
  const shortlist = usePrismRecords("shortlist", { tenant: wlOnly(LOCAL_STORAGE_SHORTLIST_KEY) })
  const decisions = usePrismRecords("decisions", { samples: sampleDecisions, tenant: wlOnly(LOCAL_STORAGE_DECISIONS_KEY) })
  const handoffs = usePrismRecords("handoffs", { samples: sampleHandoffs, tenant: wlOnly(LOCAL_STORAGE_HANDOFFS_KEY) })

  const { save: saveRequest, find: findRequest } = requests
  const { save: saveShortlisted, remove: removeShortlisted, find: findShortlisted } = shortlist
  const { save: saveDecision } = decisions
  const { save: saveHandoff, find: findHandoff } = handoffs

  // Ask a supplier for information. Resolves to the request, or null if it wasn't saved.
  const createRFI = useCallback(
    async ({ supplierId, supplierName, type, subject, details, dueDate, requiresUpload }) => {
      const user = auth.currentUser
      const buyerName = user?.displayName || "Procurement Manager"
      const request = {
        id: `rfi_${Date.now()}`,
        supplierId,
        supplierName,
        type: type || "Information Clarification",
        subject,
        details,
        dueDate,
        requiresUpload: !!requiresUpload,
        status: "Open", // Open -> Submitted -> Under Review -> Resolved
        createdBy: buyerName,
        buyerId: user?.uid || "guest_buyer",
        buyerRole: "Procurement Manager",
        createdAt: new Date().toISOString(),
        responses: [],
      }
      if (!(await saveRequest(request))) return null

      if (!isWL && user && !isSample(supplierName)) {
        try {
          await addDoc(collection(db, "messages"), {
            to: supplierId,
            toName: supplierName,
            from: user.uid,
            fromName: buyerName,
            subject: `Request for information: ${subject}`,
            content: details,
            date: new Date().toISOString(),
            read: false,
            type: "inbox",
            linkTo: "/opportunities/customers",
          })
        } catch (err) {
          console.error("[BIG Prism] request saved, message not sent:", err)
          notify(`Your request is saved, but the message to ${supplierName} wasn't sent.`)
        }
      }
      return request
    },
    [isWL, saveRequest]
  )

  const updateRFIStatus = useCallback(
    (requestId, status) => {
      const request = findRequest(requestId)
      return request ? saveRequest({ ...request, status }) : Promise.resolve(false)
    },
    [findRequest, saveRequest]
  )

  const addToShortlist = useCallback(
    (supplier, reason = "Qualified in Matched Suppliers Grid") =>
      findShortlisted(supplier.id)
        ? Promise.resolve(true)
        : saveShortlisted({
            id: supplier.id,
            supplierId: supplier.id,
            supplierName: supplier.name,
            offeringCategory: supplier.offeringCategory,
            location: supplier.location,
            bigScore: supplier.bigScore,
            requirementFit: supplier.requirementFit,
            reason,
            shortlistedBy: auth.currentUser?.displayName || "Procurement Lead",
            timestamp: new Date().toISOString(),
          }),
    [findShortlisted, saveShortlisted]
  )

  const shortlists = shortlist.records
  const isShortlisted = useCallback(
    (supplierId) => shortlists.some((s) => s.supplierId === supplierId),
    [shortlists]
  )

  // A stage decision is written once and never changed
  const recordStageDecision = useCallback(
    async (data) => {
      const decision = {
        id: `decision_${Date.now()}`,
        ...data,
        approver: data.approver || auth.currentUser?.displayName || "Procurement Approver",
        timestamp: new Date().toISOString(),
      }
      return (await saveDecision(decision)) ? decision : null
    },
    [saveDecision]
  )

  // One external portal record per supplier
  const portalHandoffs = handoffs.records
  const recordPortalHandoff = useCallback(
    async (data) => {
      const current = portalHandoffs.find((h) => h.id === data.id || h.supplierId === data.supplierId)
      const handoff = { ...data, id: current?.id || data.id || `handoff_${Date.now()}`, updatedAt: new Date().toISOString() }
      return (await saveHandoff(handoff)) ? handoff : null
    },
    [portalHandoffs, saveHandoff]
  )

  const updatePortalHandoffStatus = useCallback(
    (handoffId, status) => {
      const handoff = findHandoff(handoffId)
      return handoff ? saveHandoff({ ...handoff, status, updatedAt: new Date().toISOString() }) : Promise.resolve(false)
    },
    [findHandoff, saveHandoff]
  )

  const stageDecisions = decisions.records
  const getDecisionsForSupplier = useCallback(
    (supplierId) => stageDecisions.filter((d) => d.supplierId === supplierId),
    [stageDecisions]
  )
  const getHandoffForSupplier = useCallback(
    (supplierId) => portalHandoffs.find((h) => h.supplierId === supplierId),
    [portalHandoffs]
  )

  return {
    interactions: requests.records,
    shortlists,
    stageDecisions,
    portalHandoffs,
    loading: requests.loading || shortlist.loading || decisions.loading || handoffs.loading,
    createRFI,
    updateRFIStatus,
    addToShortlist,
    removeFromShortlist: removeShortlisted,
    isShortlisted,
    recordStageDecision,
    recordPortalHandoff,
    updatePortalHandoffStatus,
    getDecisionsForSupplier,
    getHandoffForSupplier,
  }
}
