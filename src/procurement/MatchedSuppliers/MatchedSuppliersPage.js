"use client"

import React, { useState } from "react"
import {
  ShieldCheck,
  Users,
  AlertTriangle,
  Scale,
  Sparkles,
  Download,
  Filter,
  CheckCircle,
  FolderCheck,
  Building,
} from "lucide-react"
import { PREFERRED_MATCH, isPreferred } from "../data/supplierFacts"

import { Link } from "react-router-dom"
import { useProcurementMatches } from "../hooks/useProcurementMatches"
import { useProcurementInteractions } from "../hooks/useProcurementInteractions"
import { useBuyerProfile } from "../hooks/useBuyerProfile"
import MatchedSuppliersTable from "./MatchedSuppliersTable"
import NoMatchesYet from "./NoMatchesYet"
import MatchReasonDrawer from "./MatchReasonDrawer"
import SupplierCompareModal from "./SupplierCompareModal"
import ProcurementSupplierModal from "../SupplierDetail/ProcurementSupplierModal"
import PassportBreakdownModal from "./PassportBreakdownModal"
import BigScoreBreakdownModal from "./BigScoreBreakdownModal"
import RFIDialogModal from "../Interactions/RFIDialogModal"
import PortalRegistrationModal from "../StageGate/PortalRegistrationModal"
import StageDecisionModal from "../StageGate/StageDecisionModal"

export default function MatchedSuppliersPage() {
  const { suppliers, loading, error, refetch, demandContext, needsUnknown } = useProcurementMatches()
  const { profile: buyerProfile } = useBuyerProfile()
  const {
    interactions,
    createRFI,
    addToShortlist,
    removeFromShortlist,
    isShortlisted,
    recordStageDecision,
    recordPortalHandoff,
    getHandoffForSupplier,
  } = useProcurementInteractions()

  // Directory Tab state: 'preferred' (Green Passport) | 'directory' (Full Supplier Directory)
  const [chosenTab, setDirectoryTab] = useState(null)
  const directoryTab = chosenTab || (needsUnknown ? "directory" : "preferred")

  // Modals & Drawers state
  const [selectedSupplierForReason, setSelectedSupplierForReason] = useState(null)
  const [selectedSupplierForDetail, setSelectedSupplierForDetail] = useState(null)
  const [detailInitialTab, setDetailInitialTab] = useState("score")
  const [selectedSupplierForPassport, setSelectedSupplierForPassport] = useState(null)
  const [selectedSupplierForBigScore, setSelectedSupplierForBigScore] = useState(null)
  const [selectedSupplierForRFI, setSelectedSupplierForRFI] = useState(null)
  const [selectedSupplierForDecision, setSelectedSupplierForDecision] = useState(null)
  const [selectedSupplierForHandoff, setSelectedSupplierForHandoff] = useState(null)
  const [suppliersToCompare, setSuppliersToCompare] = useState([])
  const [notification, setNotification] = useState(null)

  const handleInspectSupplier = (supplier, initialTab = "score") => {
    setSelectedSupplierForDetail(supplier)
    setDetailInitialTab(initialTab)
  }

  const preferredSuppliers = suppliers.filter(isPreferred)
  const displayedSuppliers = directoryTab === "preferred" ? preferredSuppliers : suppliers

  // Quick Metrics
  const totalMatches = suppliers.length
  const strongMatches = displayedSuppliers.filter((s) => s.requirementFit >= 75).length
  const passportActive = displayedSuppliers.filter((s) => s.passportStatus === "Active").length
  const criticalGapsCount = displayedSuppliers.filter((s) => s.criticalGaps && s.criticalGaps.length > 0).length

  const showNotification = (msg, type = "success") => {
    setNotification({ msg, type })
    setTimeout(() => setNotification(null), 4000)
  }

  const handleOpenRFI = (supplier) => {
    setSelectedSupplierForRFI(supplier)
  }

  const handleToggleShortlist = async (supplier) => {
    if (isShortlisted(supplier.id)) {
      if (await removeFromShortlist(supplier.id)) showNotification(`${supplier.name} removed from shortlist.`)
    } else if (await addToShortlist(supplier)) {
      showNotification(`${supplier.name} added to shortlist.`)
    }
  }

  return (
    <div
      className="prism-page"
      style={{
        padding: "24px 32px",
        minHeight: "100vh",
        background: "var(--wl-bg, #FAF7F2)",
        color: "var(--wl-primary, #4A352F)",
      }}
    >
      {/* Toast Notification */}
      {notification && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 1200,
            background: notification.type === "success" ? "#2E7D32" : "var(--wl-primary, #4A352F)",
            color: "#FFFFFF",
            padding: "12px 20px",
            borderRadius: "8px",
            boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "0.875rem",
            fontWeight: 500,
            animation: "fadeIn 0.2s ease-out",
          }}
        >
          <CheckCircle size={18} />
          {notification.msg}
        </div>
      )}

      {/* Page Header */}
      <div style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <FolderCheck size={28} color="var(--wl-primary, #4A352F)" />
          <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
            Preferred Suppliers
          </h1>
        </div>
        <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--wl-text-muted, #8D6E63)", maxWidth: "800px" }}>
          Preferred suppliers match what you need by {PREFERRED_MATCH}% or more and have an active passport: all core documents uploaded and a BIG Score of 50 or more. All suppliers lists every SME, and NGOs that sell services.
        </p>
      </div>

      {/* Primary Directory Mode Switch Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          marginBottom: "20px",
          borderBottom: "1px solid var(--wl-border, #E8D5C4)",
          paddingBottom: "12px",
        }}
      >
        <button
          type="button"
          onClick={() => setDirectoryTab("preferred")}
          style={{
            padding: "10px 20px",
            borderRadius: "6px",
            border: "none",
            background: directoryTab === "preferred" ? "var(--wl-primary, #4A352F)" : "#FFFFFF",
            color: directoryTab === "preferred" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-primary, #5D4037)",
            fontSize: "0.85rem",
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            boxShadow: directoryTab === "preferred" ? "0 2px 6px rgba(74,53,47,0.2)" : "0 1px 3px rgba(0,0,0,0.05)",
            border: directoryTab === "preferred" ? "none" : "1px solid var(--wl-border, #E6D7C3)",
          }}
        >
          <ShieldCheck size={16} color={directoryTab === "preferred" ? "#4CAF50" : "#2E7D32"} />
          Preferred Suppliers ({preferredSuppliers.length})
        </button>

        <button
          type="button"
          onClick={() => setDirectoryTab("directory")}
          style={{
            padding: "10px 20px",
            borderRadius: "6px",
            border: "none",
            background: directoryTab === "directory" ? "var(--wl-primary, #4A352F)" : "#FFFFFF",
            color: directoryTab === "directory" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-primary, #5D4037)",
            fontSize: "0.85rem",
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            boxShadow: directoryTab === "directory" ? "0 2px 6px rgba(74,53,47,0.2)" : "0 1px 3px rgba(0,0,0,0.05)",
            border: directoryTab === "directory" ? "none" : "1px solid var(--wl-border, #E6D7C3)",
          }}
        >
          <Building size={16} color={directoryTab === "directory" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-text-muted, #8D6E63)"} />
          All suppliers ({totalMatches})
        </button>
      </div>

      {/* Metrics Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        {/* Metric 1 */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            {directoryTab === "preferred" ? "Preferred Suppliers" : "All suppliers"}
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)", marginTop: "4px" }}>
            {loading ? "..." : displayedSuppliers.length}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            {directoryTab === "preferred" ? `Passport active, ${PREFERRED_MATCH}% match or more` : "SMEs, and NGOs that sell services"}
          </div>
        </div>

        {/* Metric 2 */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Strong match (75% or more)
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#2E7D32", marginTop: "4px" }}>
            {loading ? "..." : strongMatches}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            Closest to what you need
          </div>
        </div>

        {/* Metric 3 */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Passport Active
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#1565C0", marginTop: "4px" }}>
            {loading ? "..." : passportActive}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            All core documents uploaded
          </div>
        </div>

        {/* Metric 4 */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Missing documents
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#E65100", marginTop: "4px" }}>
            {loading ? "..." : criticalGapsCount}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            Could use your support
          </div>
        </div>
      </div>

      {/* Error state (if any) */}
      {error && (
        <div
          style={{
            background: "#FFEBEE",
            border: "1px solid #FFCDD2",
            borderRadius: "8px",
            padding: "12px 16px",
            color: "#C62828",
            fontSize: "0.85rem",
            marginBottom: "16px",
          }}
        >
          {error}
        </div>
      )}

      {needsUnknown && !loading && (
        <div role="status" style={{ display: "flex", flexWrap: "wrap", gap: "12px 20px", alignItems: "center", justifyContent: "space-between", background: "#FFFFFF", border: "1px solid var(--wl-border, #E4E4E4)", borderRadius: "10px", padding: "16px 20px", marginBottom: "16px", color: "var(--wl-text, #4A352F)" }}>
          <span><strong style={{ fontWeight: 600 }}>Tell us what you buy to see your matches.</strong> Until then we can list suppliers, but not say which ones fit.</span>
          <Link to="/procurement/profile" style={{ background: "var(--wl-primary, #4A352F)", color: "#FFFFFF", borderRadius: "8px", padding: "11px 18px", fontWeight: 600, textDecoration: "none" }}>Say what we buy</Link>
        </div>
      )}

      {/* Main Table */}
      {directoryTab === "preferred" && !loading && !error && !needsUnknown && preferredSuppliers.length === 0 ? (
        <NoMatchesYet onSeeAll={() => setDirectoryTab("directory")} />
      ) : (
      <MatchedSuppliersTable
        suppliers={displayedSuppliers}
        loading={loading}
        error={error}
        onInspectSupplier={handleInspectSupplier}
        onOpenMatchReason={(supplier) => setSelectedSupplierForReason(supplier)}
        onOpenBigScore={(supplier) => setSelectedSupplierForBigScore(supplier)}
        onOpenPassportReview={(supplier) => setSelectedSupplierForPassport(supplier)}
        onOpenCompare={(suppliersList) => setSuppliersToCompare(suppliersList)}
        onOpenRFI={handleOpenRFI}
        onShortlist={handleToggleShortlist}
        demandContext={demandContext}
        isPreferredTab={directoryTab === "preferred"}
        onExtendSearch={() => setDirectoryTab("directory")}
      />
      )}

      {/* Explainable Fit Reason Drawer */}
      <MatchReasonDrawer
        isOpen={!!selectedSupplierForReason}
        onClose={() => setSelectedSupplierForReason(null)}
        supplier={selectedSupplierForReason}
        demandContext={demandContext}
        onOpenSupplierDetail={(supplier) => {
          setSelectedSupplierForReason(null)
          handleInspectSupplier(supplier)
        }}
        onOpenRFI={(supplier) => {
          setSelectedSupplierForReason(null)
          handleOpenRFI(supplier)
        }}
        onShortlist={(supplier) => {
          handleToggleShortlist(supplier)
        }}
        isShortlisted={selectedSupplierForReason ? isShortlisted(selectedSupplierForReason.id) : false}
      />

      {/* Side-by-Side Comparison Modal */}
      {suppliersToCompare.length > 0 && (
        <SupplierCompareModal
          suppliers={suppliersToCompare}
          onClose={() => setSuppliersToCompare([])}
          onInspect={(supplier) => {
            setSuppliersToCompare([])
            handleInspectSupplier(supplier)
          }}
        />
      )}

      {/* Supplier 360 Deep-Dive Modal */}
      {selectedSupplierForDetail && (
        <ProcurementSupplierModal
          supplier={selectedSupplierForDetail}
          isOpen={!!selectedSupplierForDetail}
          initialTab={detailInitialTab}
          onClose={() => setSelectedSupplierForDetail(null)}
          onOpenRFI={(supplier) => {
            setSelectedSupplierForDetail(null)
            handleOpenRFI(supplier)
          }}
          onToggleShortlist={handleToggleShortlist}
          isShortlisted={isShortlisted(selectedSupplierForDetail.id)}
          supplierInteractions={interactions.filter((i) => i.supplierId === selectedSupplierForDetail.id)}
          onOpenStageDecision={(supplier) => {
            setSelectedSupplierForDetail(null)
            setSelectedSupplierForDecision(supplier)
          }}
          onOpenPortalHandoff={(supplier) => {
            setSelectedSupplierForDetail(null)
            setSelectedSupplierForHandoff(supplier)
          }}
        />
      )}

      {/* Passport Compliance Pass/Fail Modal */}
      <PassportBreakdownModal
        isOpen={!!selectedSupplierForPassport}
        onClose={() => setSelectedSupplierForPassport(null)}
        supplier={selectedSupplierForPassport}
      />

      {/* BIG Score 5-Pillar Breakdown Modal */}
      <BigScoreBreakdownModal
        isOpen={!!selectedSupplierForBigScore}
        onClose={() => setSelectedSupplierForBigScore(null)}
        supplier={selectedSupplierForBigScore}
      />

      {/* Each pop-up stays open, with what was typed, if the save fails */}
      <RFIDialogModal
        isOpen={!!selectedSupplierForRFI}
        supplier={selectedSupplierForRFI}
        onClose={() => setSelectedSupplierForRFI(null)}
        onSubmitRFI={async (request) => {
          const saved = await createRFI(request)
          if (saved) showNotification(`Request sent to ${request.supplierName}.`)
          return !!saved
        }}
      />

      {selectedSupplierForDecision && (
        <StageDecisionModal
          isOpen
          supplier={selectedSupplierForDecision}
          buyerProfile={buyerProfile}
          onClose={() => setSelectedSupplierForDecision(null)}
          onSaveDecision={async (decision) => {
            const saved = await recordStageDecision(decision)
            if (saved) showNotification(`Decision for ${decision.supplierName} saved.`)
            return !!saved
          }}
        />
      )}

      <PortalRegistrationModal
        isOpen={!!selectedSupplierForHandoff}
        supplier={selectedSupplierForHandoff}
        buyerProfile={buyerProfile}
        existingHandoff={selectedSupplierForHandoff ? getHandoffForSupplier(selectedSupplierForHandoff.id) : null}
        onClose={() => setSelectedSupplierForHandoff(null)}
        onSaveHandoff={async (handoff) => {
          const saved = await recordPortalHandoff(handoff)
          if (saved) showNotification(`Registration for ${handoff.supplierName} saved.`)
          return !!saved
        }}
      />
    </div>
  )
}
