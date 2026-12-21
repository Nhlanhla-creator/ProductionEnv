"use client"

import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import { createPortal } from "react-dom"
import {
  X,
  Trophy,
  TrendingUp,
  Ticket,
  Copy,
  CheckCircle,
  AlertCircle,
  Clock,
  Eye,
  ArrowRight,
} from "lucide-react"
import { collection, getDocs, query, where, doc, getDoc, onSnapshot, orderBy } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../../firebaseConfig"
import { AcceleratorTable } from "./accelator-table"
import SmartTable from "../../components/smartTable/SmartTable"
import { DEFAULT_STAGES, mapStatusToStageId, getStageColors } from "../../catalyst/CatalystMatches/stageConfig"

/* ════════════════════════════════════════════════════════════════════════════
   This file no longer imports ./matchTableKit.

   The kit rendered the header row, and its own <style> block set
   `position: relative` on every <th>, which overrode the sticky positioning:
   the header scrolled away while the pinned body cells stayed frozen. Its
   default widths were also too narrow for labels that share their cell with a
   grip, a sort control, a filter control and an info control (~74px of
   chrome), so the browser broke them mid-word — "PROGRAMME COHO..",
   "SERVICES DELIV..".

   This table now owns its head, toolbar, filters and row actions.

   Every column resizes — including the pinned Programme / Catalyst column and
   the Action column, whose widths live under reserved keys in the same
   columnWidths map — and every column carries a tooltip, shown from the ⓘ in
   its header.

   AcceleratorTable (the matches tab) still uses the kit and shares a page with
   this table, so every selector here is prefixed ct- (catalyst table) and the
   sticky headers declare `position: sticky !important` to survive the kit's
   global <th> rule regardless of mount order.
   ════════════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════════════════
   Successful-deal resolution.

   The original query hardcoded legacy labels in a Firestore `in` clause. The
   table now writes canonical stageConfig names and the alias map turns
   Support Approved into Offer and Active Support into Admitted, neither of
   which was in that list — so deals would quietly stop appearing as records
   migrated. Fetching by smeId and resolving client-side handles both
   vocabularies with no `in`-clause length limit.
   ════════════════════════════════════════════════════════════════════════ */
const LEGACY_STATUS_ALIASES = {
  Match: "Matched",
  "New Application": "Matched",
  "Application Sent": "Applied",
  "Under Review": "Evaluation",
  "In Review": "Evaluation",
  "Support Approved": "Offer",
  "Term Sheet": "Offer",
  "Active Support": "Admitted",
  Active: "Admitted",
  "Successful Deals": "Admitted",
  "Graduated Successfully": "Admitted",
  Exit: "Admitted",
  "Support Declined": "Declined",
  Decline: "Declined",
  Rejected: "Declined",
}
const normalizeStatus = (s) => LEGACY_STATUS_ALIASES[s] || s

// A deal counts as successful from the point an offer is on the table onward.
// If an offer is not a deal until accepted, drop `offer|approved|term sheet`.
const SUCCESS_STAGE_TEST = /offer|approved|admitted|active|graduat|exit|complet|term sheet/i

const isSuccessfulDeal = (status) => {
  const normalized = normalizeStatus(status)
  if (!normalized) return false
  if (/declin|withdraw|reject/i.test(normalized)) return false
  const stage = DEFAULT_STAGES.find((s) => s.id === mapStatusToStageId(normalized, DEFAULT_STAGES))
  return SUCCESS_STAGE_TEST.test(stage?.name || normalized)
}

const getStatusMeta = (status) => {
  const normalized = normalizeStatus(status)
  const stage = DEFAULT_STAGES.find((s) => s.id === mapStatusToStageId(normalized, DEFAULT_STAGES)) || DEFAULT_STAGES[0]
  return { label: status || stage.name, colors: getStageColors(stage.group) }
}

const useEffectiveUserId = () => {
  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [resolved, setResolved] = useState(false)

  useEffect(() => {
    const isInvestorView = sessionStorage.getItem("investorViewMode") === "true"
    const viewingSMEId = sessionStorage.getItem("viewingSMEId")
    if (isInvestorView && viewingSMEId) {
      setEffectiveUserId(viewingSMEId)
      setResolved(true)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setEffectiveUserId(null)
        setResolved(true)
        return
      }
      try {
        const userSnap = await getDoc(doc(db, "users", user.uid))
        const companyId = userSnap.exists() ? userSnap.data().companyId : null
        if (companyId) {
          const companySnap = await getDoc(doc(db, "companies", companyId))
          if (companySnap.exists()) {
            setEffectiveUserId(companySnap.data().createdBy || companySnap.data().ownerId || user.uid)
            setResolved(true)
            return
          }
        }
        setEffectiveUserId(user.uid)
      } catch (error) {
        console.error("Error resolving company membership:", error)
        setEffectiveUserId(user.uid)
      } finally {
        setResolved(true)
      }
    })
    return () => unsubscribe()
  }, [])

  return { effectiveUserId, resolved }
}

const getVoucherTypeName = (type) =>
  ({
    legitimacy: "Legitimacy Boost",
    capital: "Capital Appeal Boost",
    governance: "Governance Boost",
    compliance: "Compliance Boost",
  })[type] || "Premium Subscription"

const isVoucherExpired = (expiresAt) => {
  if (!expiresAt) return false
  const d = expiresAt?.toDate ? expiresAt.toDate() : new Date(expiresAt)
  return !Number.isNaN(d.getTime()) && d < new Date()
}

const formatDateTime = (value) => {
  if (!value) return "Not specified"
  const d = value?.toDate ? value.toDate() : new Date(value)
  if (Number.isNaN(d.getTime())) return "Not specified"
  return d.toLocaleString("en-ZA", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

const modalOverlayStyle = {
  position: "fixed",
  inset: 0,
  backgroundColor: "rgba(62, 39, 35, 0.85)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1000,
  padding: "16px",
  backdropFilter: "blur(4px)",
}

const modalContentStyle = {
  backgroundColor: "#ffffff",
  borderRadius: "20px",
  padding: "32px",
  maxWidth: "520px",
  width: "100%",
  maxHeight: "90vh",
  overflowY: "auto",
  boxShadow: "0 20px 60px rgba(62, 39, 35, 0.5)",
}

/* ─── Shared helpers (previously imported from the kit) ──────────────────── */


const TruncatedText = ({ text, maxLength = 30 }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text || text === "-" || text === "Not specified" || text === "Various") {
    return <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>{text || "-"}</span>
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

export const formatDateValue = (value) => {
  const d = toDateSafe(value)
  if (!d) return null
  return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
}

export const toISODateOnly = (value) => {
  const d = toDateSafe(value)
  if (!d) return ""
  return d.toISOString().slice(0, 10)
}

/* ─── Voucher detail ────────────────────────────────────────────────────── */
const VoucherView = ({ voucher, onClose }) => {
  const [copied, setCopied] = useState(false)
  const expired = isVoucherExpired(voucher.expiresAt)

  return (
    <div style={{ ...modalOverlayStyle, zIndex: 1200 }} onClick={onClose}>
      <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-extrabold text-[#372C27] m-0 flex items-center gap-2">
            <Ticket size={22} className="text-[#9E6E3C]" /> Your voucher
          </h2>
          <button onClick={onClose} className="text-[#754A2D] hover:text-[#372C27]">
            <X size={20} />
          </button>
        </div>

        <div
          className="rounded-xl p-6 mb-5 text-center"
          style={{ backgroundColor: expired ? "#FFEBEE" : "#E8F5E8", border: `2px solid ${expired ? "#D32F2F" : "#388E3C"}` }}
        >
          {expired ? (
            <AlertCircle size={40} className="mx-auto mb-3 text-[#D32F2F]" />
          ) : (
            <CheckCircle size={40} className="mx-auto mb-3 text-[#388E3C]" />
          )}
          <h3 className="text-base mb-1.5" style={{ color: expired ? "#D32F2F" : "#2e7d32" }}>
            {expired ? "Voucher expired" : "Valid voucher available"}
          </h3>
          <p className="text-sm text-[#372C27] mb-4">
            {getVoucherTypeName(voucher.type)} · {voucher.seats || 1} seat{(voucher.seats || 1) > 1 ? "s" : ""}
          </p>
          <div className="bg-white border-2 border-dashed border-[#BCAE9C] rounded-lg p-4 mb-3">
            <div className="font-mono text-lg font-bold text-[#372C27] mb-2">{voucher.code}</div>
            <button
              onClick={() => {
                navigator.clipboard.writeText(voucher.code)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="text-[#9E6E3C] text-xs flex items-center gap-1 mx-auto"
            >
              <Copy size={14} /> {copied ? "Copied" : "Copy code"}
            </button>
          </div>
          <p className="text-xs text-[#754A2D] m-0">Received {formatDateTime(voucher.createdAt)}</p>
          <p className="text-xs m-0 mt-0.5" style={{ color: expired ? "#D32F2F" : "#754A2D", fontWeight: expired ? 700 : 400 }}>
            Expires {voucher.expiresAt ? formatDateTime(voucher.expiresAt) : "never"}
          </p>
        </div>

        <div className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-4 mb-5">
          <p className="m-0 text-sm font-semibold text-[#372C27]">How to redeem</p>
          <ol className="mt-2 mb-0 pl-5 text-xs text-[#754A2D] leading-relaxed">
            <li>Go to the Subscription page</li>
            <li>Choose "Have a voucher code? Click here to redeem"</li>
            <li>Enter this code to activate your {getVoucherTypeName(voucher.type)}</li>
          </ol>
        </div>

        <button onClick={onClose} className="w-full py-3.5 rounded-lg bg-[#754A2D] text-white text-sm font-semibold">
          Close
        </button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Successful deals — column configuration.

   Programme / Catalyst is the pinned first column and Action the last, so
   neither appears here — but both resize like everything else, via the
   reserved width keys further down. Every column carries a tooltip, shown from
   the ⓘ in its header, so what a column means never has to be guessed from a
   two-word label.
   ════════════════════════════════════════════════════════════════════════ */
const COLUMN_DEFS = {
  sectorFocus: {
    label: "Sector Focus", width: 174, filterType: "sectorFocus", visible: true, priority: 3, sortable: true,
    tooltip: "The industries this catalyst backs, taken from their matching preferences.",
  },
  fundingType: {
    label: "Funding Type", width: 166, filterType: "fundingType", visible: true, priority: 2, sortable: true,
    tooltip: "The kind of support on offer — grant, equity, debt, in-kind programme support and so on.",
  },
  startDate: {
    label: "Start Date", width: 152, filterType: "startDate", visible: true, priority: 2, sortable: true,
    tooltip: "When you applied, or when the record was created if no application date was captured.",
  },
  ticketSize: {
    label: "Ticket Size", width: 154, filterType: "ticketSize", visible: true, priority: 3, sortable: true,
    tooltip: "The funding amount attached to this application. Sorting uses the underlying number.",
  },
  location: {
    label: "Location", width: 152, filterType: "location", visible: true, priority: 3, sortable: true,
    tooltip: "Where the catalyst operates or focuses its support.",
  },
  status: {
    label: "Status", width: 152, filterType: "status", visible: true, priority: 1, sortable: true,
    tooltip: "Where this deal sits in the pipeline. Legacy labels are mapped onto the current stage names.",
  },
  vouchers: {
    label: "Vouchers", width: 150, filterType: "vouchers", visible: true, priority: 1, sortable: true,
    tooltip: "Vouchers this catalyst has issued you. Click the badge to view or choose one.",
  },

  programCohort: {
    label: "Programme Cohort", width: 190, filterType: "programCohort", visible: false, priority: 4, sortable: true,
    tooltip: "Which cohort of the programme this placement belongs to.",
  },
  duration: {
    label: "Duration", width: 146, filterType: "duration", visible: false, priority: 4, sortable: true,
    tooltip: "How long the programme or support period runs for.",
  },
  equityTaken: {
    label: "Equity Taken", width: 160, filterType: "equityTaken", visible: false, priority: 4, sortable: true,
    tooltip: "The equity given up in exchange for the support, where any was.",
  },
  contractValue: {
    label: "Contract Value", width: 170, filterType: "contractValue", visible: false, priority: 4, sortable: true,
    tooltip: "The full value of the agreement, where it differs from the ticket size.",
  },
  nextMilestone: {
    label: "Next Milestone", width: 174, filterType: "nextMilestone", visible: false, priority: 4, sortable: true,
    tooltip: "The next stage or checkpoint due on this deal.",
  },
  servicesDelivered: {
    label: "Services Delivered", width: 200, filterType: "servicesDelivered", visible: false, priority: 4, sortable: false,
    tooltip: "What the programme actually provides — mentoring, workspace, capital, market access and so on.",
  },
  fundingStage: {
    label: "Funding Stage", width: 166, filterType: "fundingStage", visible: false, priority: 4, sortable: true,
    tooltip: "The stage of funding your organisation was raising at — pre-seed, seed, Series A and so on.",
  },
  matchPercentage: {
    label: "Match %", align: "center", width: 138, filterType: "matchPercentage", visible: false, priority: 4, sortable: true,
    tooltip: "How strongly you matched this catalyst at the point you applied.",
  },
}

/* ════════════════════════════════════════════════════════════════════════════
   Successful catalyst deals table
   ════════════════════════════════════════════════════════════════════════ */
const SuccessfulAcceleratorDealsTable = ({ effectiveUserId, resolved, onCountChange, onNotify }) => {
  const [deals, setDeals] = useState([])
  const [vouchers, setVouchers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedDeal, setSelectedDeal] = useState(null)
  const [selectedVoucher, setSelectedVoucher] = useState(null)
  const [voucherPicker, setVoucherPicker] = useState(null)
  const unsubRef = useRef(null)

  /* Sorting, column filters, views and layout live in the BIG Smart Table (Platform QA brief v2, 5). */

  /* ─── Load deals + vouchers ─────────────────────────────────────────── */
  useEffect(() => {
    if (!resolved) return undefined
    if (!effectiveUserId) {
      setLoading(false)
      return undefined
    }

    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const snapshot = await getDocs(
          query(collection(db, "smeCatalystApplications"), where("smeId", "==", effectiveUserId)),
        )

        const successful = snapshot.docs.filter((d) => isSuccessfulDeal(d.data().status || d.data().pipelineStage))

        const rows = await Promise.all(
          successful.map(async (docSnap) => {
            const data = docSnap.data()
            let catalystName = data.acceleratorName || "Unknown Catalyst"
            let sector = data.sector || "-"
            let fundingType = data.fundingType || "-"
            let location = data.location || "-"

            if (data.catalystId) {
              try {
                const catalystSnap = await getDoc(doc(db, "catalystProfiles", data.catalystId))
                if (catalystSnap.exists()) {
                  const formData = catalystSnap.data().formData || {}
                  const overview = formData.entityOverview || {}
                  const prefs = formData.generalMatchingPreference || {}
                  catalystName = data.acceleratorName || overview.registeredName || catalystName
                  sector = prefs.sectorFocus || sector
                  fundingType = prefs.supportFocusSubtype || fundingType
                  location = prefs.geographicFocus || overview.province || location
                }
              } catch (err) {
                console.error("Error fetching catalyst profile:", err)
              }
            }

            return {
              id: docSnap.id,
              catalystId: data.catalystId,
              acceleratorName: catalystName,
              programmeName: data.programmeName || null,
              sectorFocus: sector,
              fundingType,
              startDate: data.applicationDate || data.createdAt || null,
              ticketSize: data.fundingRequired || "-",
              location,
              status: data.status || data.pipelineStage || "-",
              programCohort: `Programme ${(data.programIndex || 0) + 1}`,
              duration: data.duration || "Not specified",
              equityTaken: data.equityOffered || "N/A",
              contractValue: data.fundingRequired || "-",
              nextMilestone: data.nextStage || "—",
              servicesDelivered: data.servicesRequired || "Standard programme services",
              fundingStage: data.fundingStage || "-",
              matchPercentage: data.matchPercentage ?? 0,
            }
          }),
        )

        if (cancelled) return
        setDeals(rows)
        setLoading(false)

        // The old version returned this unsubscribe from an async function,
        // so React never received it and the listener leaked on unmount.
        unsubRef.current = onSnapshot(
          query(collection(db, "vouchers"), where("smeId", "==", effectiveUserId), orderBy("createdAt", "desc")),
          (snap) => {
            if (!cancelled) setVouchers(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
          },
          (err) => console.error("Voucher listener failed:", err),
        )
      } catch (err) {
        if (cancelled) return
        console.error("Error fetching successful deals:", err)
        setError(err.message)
        setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
      if (unsubRef.current) {
        unsubRef.current()
        unsubRef.current = null
      }
    }
  }, [effectiveUserId, resolved])

  /* ─── Data ──────────────────────────────────────────────────────────── */
  const dealsWithVouchers = useMemo(
    () =>
      deals.map((deal) => ({
        ...deal,
        vouchers: vouchers.filter(
          (v) => v.catalystId === deal.catalystId || v.createdForSME === deal.id || v.cohortId === deal.id,
        ),
      })),
    [deals, vouchers],
  )

  const voucherBucket = (deal) => {
    if (deal.vouchers.length === 0) return "No vouchers"
    return deal.vouchers.some((v) => !isVoucherExpired(v.expiresAt)) ? "Has active voucher" : "Has expired voucher"
  }

  const filteredDeals = dealsWithVouchers

  useEffect(() => {
    if (onCountChange) onCountChange(filteredDeals.length)
  }, [filteredDeals, onCountChange])

  /* Keep the open detail panel pointed at a live row so a voucher arriving
     mid-session shows up without reopening. */
  const liveSelectedDeal = useMemo(
    () => (selectedDeal ? dealsWithVouchers.find((d) => d.id === selectedDeal.id) || selectedDeal : null),
    [selectedDeal, dealsWithVouchers],
  )

  const tableCellStyle = { fontSize: 14, color: "#372C27", lineHeight: 1.35 }

  /* ─── Cells ─────────────────────────────────────────────────────────── */
  const renderCell = (key, d) => {
    const style = tableCellStyle

    switch (key) {
      case "startDate":
        return (
          <td key={key} style={style}>
            {formatDateValue(d.startDate) || <span className="text-[#6B6B6B]">-</span>}
          </td>
        )

      case "status": {
        const meta = getStatusMeta(d.status)
        return (
          <td key={key} style={style}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: meta.colors.bgColor, color: meta.colors.color }}
            >
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: meta.colors.color }} />
              {meta.label}
            </span>
          </td>
        )
      }

      case "vouchers":
        return (
          <td key={key} style={style}>
            {d.vouchers.length > 0 ? (
              <button
                onClick={() => (d.vouchers.length === 1 ? setSelectedVoucher(d.vouchers[0]) : setVoucherPicker(d))}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-semibold hover:bg-[#E4E4E4]"
                title={d.vouchers.length === 1 ? "View voucher" : "Choose a voucher"}
              >
                <Ticket size={10} /> {d.vouchers.length}
              </button>
            ) : (
              <span className="text-[#6B6B6B] text-[10px]">None</span>
            )}
          </td>
        )

      case "matchPercentage":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <span className="font-semibold text-[#754A2D]">{d.matchPercentage || 0}%</span>
          </td>
        )

      default:
        return (
          <td key={key} style={style}>
            <TruncatedText text={d[key]} maxLength={26} />
          </td>
        )
    }
  }

  if (loading) return <div className="p-10 text-center text-[#754A2D] text-sm">Loading successful deals...</div>

  /* Smart Table columns: programme (pinned), then the table's own default columns; the rest under Columns. */
  const cellOf = (key) => (row) => renderCell(key, row)?.props?.children ?? null
  const SORT = {
    startDate: (r) => toDateSafe(r.startDate)?.getTime() ?? null,
    ticketSize: (r) => Number.parseFloat((r.ticketSize || "").toString().replace(/[^0-9.]/g, "")) || null,
    vouchers: (r) => r.vouchers.length,
    matchPercentage: (r) => r.matchPercentage || 0,
  }
  const smartColumns = [
    { key: "programme", label: "Programme", width: 250, pinned: true, wrap: true, sortValue: (d) => d.programmeName || d.acceleratorName,
      exportValue: (d) => [d.programmeName, d.acceleratorName].filter(Boolean).join(" - "),
      render: (d) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
            <strong style={{ color: "#1C1C1C", fontWeight: 600 }}>{d.programmeName || d.acceleratorName}</strong>
            {d.programmeName && <span style={{ color: "#6B6B6B", fontSize: 12 }}>{d.acceleratorName}</span>}
          </span>
          <button type="button" onClick={() => setSelectedDeal(d)} aria-label={`View deal with ${d.acceleratorName}`} title="View deal"
            style={{ border: "none", background: "none", padding: 2, cursor: "pointer", color: "#754A2D", display: "inline-grid" }}><Eye size={14} /></button>
        </span>
      ) },
    ...Object.keys(COLUMN_DEFS).map((key) => ({
      key,
      label: COLUMN_DEFS[key].label,
      width: COLUMN_DEFS[key].width,
      defaultVisible: COLUMN_DEFS[key].visible !== false,
      hint: COLUMN_DEFS[key].tooltip,
      wrap: !["status", "vouchers", "matchPercentage"].includes(key),
      filter: ["sectorFocus", "fundingType", "location", "status", "fundingStage"].includes(key) ? "options" : undefined,
      sortValue: SORT[key] || ((r) => r[key]),
      exportValue: key === "vouchers" ? voucherBucket : SORT[key] || ((r) => r[key]),
      render: cellOf(key),
    })),
  ]

  if (error) {
    return (
      <div className="p-10 text-center">
        <AlertCircle size={40} className="mx-auto mb-3 text-[#D32F2F]" />
        <p className="text-sm text-[#372C27] mb-3">Couldn't load your deals: {error}</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-lg bg-[#754A2D] text-white text-xs font-semibold">
          Try again
        </button>
      </div>
    )
  }

  /* ═══════════════════════════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════════════════════════ */
  return (
    <div style={{ width: "100%" }}>
      <SmartTable
        id="requests.supportDeals"
        title="Successful deals"
        columns={smartColumns}
        rows={filteredDeals}
        loading={loading}
        defaultSort={[{ key: "startDate", dir: "desc" }]}
        search={{ placeholder: "Search deals", text: (d) => [d.programmeName, d.acceleratorName, d.sectorFocus, d.location].join(" ") }}
        exportName="Successful support deals"
        rowActionsLabel=""
        rowActionsWidth={150}
        rowActions={(d) => (
          <button type="button" onClick={() => setSelectedDeal(d)} title="View deal"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px", borderRadius: 8, border: "none", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: "#372C27", color: "#FFFFFF" }}>
            <ArrowRight size={13} /> View deal
          </button>
        )}
        empty={
          <div style={{ display: "grid", gap: 6, justifyItems: "center" }}>
            <strong style={{ color: "#1C1C1C" }}>No successful deals yet</strong>
            <span style={{ color: "#6B6B6B" }}>When a programme accepts you, the deal and any vouchers show here.</span>
          </div>
        }
      />

      {/* Voucher picker — replaces the old window.prompt() */}
      {voucherPicker &&
        createPortal(
          <div style={modalOverlayStyle} onClick={() => setVoucherPicker(null)}>
            <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-lg font-extrabold text-[#372C27] m-0">Vouchers from {voucherPicker.acceleratorName}</h3>
                <button onClick={() => setVoucherPicker(null)} className="text-[#754A2D] hover:text-[#372C27]">
                  <X size={20} />
                </button>
              </div>
              <div className="flex flex-col gap-2.5">
                {voucherPicker.vouchers.map((v) => {
                  const expired = isVoucherExpired(v.expiresAt)
                  return (
                    <button
                      key={v.id}
                      onClick={() => {
                        setVoucherPicker(null)
                        setSelectedVoucher(v)
                      }}
                      className="w-full text-left px-4 py-3 rounded-xl border border-[#E4E4E4] hover:bg-[#F6F5F2] transition-colors"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ backgroundColor: expired ? "#FFEBEE" : "#E8F5E8", color: expired ? "#D32F2F" : "#388E3C" }}
                        >
                          {expired ? "EXPIRED" : "ACTIVE"}
                        </span>
                        <span className="text-sm font-semibold text-[#372C27]">{getVoucherTypeName(v.type)}</span>
                      </div>
                      <div className="text-[11px] text-[#6B6B6B] flex items-center gap-1">
                        <Clock size={11} /> Received {formatDateTime(v.createdAt)}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Deal detail */}
      {liveSelectedDeal &&
        createPortal(
          <div style={modalOverlayStyle} onClick={() => setSelectedDeal(null)}>
            <div style={{ ...modalContentStyle, maxWidth: "820px", padding: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10 rounded-t-[20px]">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex items-center gap-2">
                    <Trophy size={20} className="text-[#F2F0E6] flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Successful deal</p>
                      <h3 className="text-sm font-bold mt-0.5 truncate">
                        {liveSelectedDeal.programmeName || liveSelectedDeal.acceleratorName}
                      </h3>
                    </div>
                  </div>
                  <button onClick={() => setSelectedDeal(null)} className="text-white/70 hover:text-white p-1 flex-shrink-0">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="p-6">
                <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
                  {[
                    ["Catalyst", liveSelectedDeal.acceleratorName],
                    ["Sector", liveSelectedDeal.sectorFocus],
                    ["Funding type", liveSelectedDeal.fundingType],
                    ["Funding stage", liveSelectedDeal.fundingStage],
                    ["Ticket size", liveSelectedDeal.ticketSize],
                    ["Contract value", liveSelectedDeal.contractValue],
                    ["Equity taken", liveSelectedDeal.equityTaken],
                    ["Start date", formatDateValue(liveSelectedDeal.startDate) || "-"],
                    ["Duration", liveSelectedDeal.duration],
                    ["Cohort", liveSelectedDeal.programCohort],
                    ["Location", liveSelectedDeal.location],
                    ["Next milestone", liveSelectedDeal.nextMilestone],
                    ["Status", liveSelectedDeal.status],
                    ["Match at application", `${liveSelectedDeal.matchPercentage || 0}%`],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-3 text-sm text-[#372C27]">
                      <div className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold mb-1">{label}</div>
                      {value || "-"}
                    </div>
                  ))}
                </div>

                <div className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-4 mt-4">
                  <div className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold mb-1">
                    Services and support
                  </div>
                  <p className="text-sm text-[#754A2D] m-0 leading-relaxed">{liveSelectedDeal.servicesDelivered}</p>
                </div>

                {liveSelectedDeal.vouchers.length > 0 && (
                  <div className="rounded-lg p-4 mt-4" style={{ backgroundColor: "#E8F5E8", border: "2px solid #388E3C" }}>
                    <h3 className="text-sm font-semibold text-[#2e7d32] mb-3 flex items-center gap-2">
                      <Ticket size={16} /> Vouchers ({liveSelectedDeal.vouchers.length})
                    </h3>
                    <div className="flex flex-col gap-2.5">
                      {liveSelectedDeal.vouchers.map((voucher, idx) => {
                        const expired = isVoucherExpired(voucher.expiresAt)
                        return (
                          <div
                            key={voucher.id}
                            className="flex justify-between items-center gap-3 flex-wrap p-3 rounded-lg"
                            style={{ backgroundColor: expired ? "#FFEBEE" : "white", border: `1px solid ${expired ? "#D32F2F" : "#388E3C"}` }}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <strong className="text-xs text-[#372C27]">#{idx + 1}</strong>
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                                  style={{ backgroundColor: expired ? "#D32F2F" : "#388E3C" }}
                                >
                                  {expired ? "EXPIRED" : "ACTIVE"}
                                </span>
                                <span className="text-xs font-semibold text-[#9E6E3C]">{getVoucherTypeName(voucher.type)}</span>
                              </div>
                              <div className="text-[11px] text-[#754A2D]">
                                Received {formatDateTime(voucher.createdAt)} · Expires{" "}
                                {voucher.expiresAt ? formatDateTime(voucher.expiresAt) : "never"}
                              </div>
                            </div>
                            <button
                              onClick={() => setSelectedVoucher(voucher)}
                              disabled={expired}
                              className="px-3 py-1.5 rounded-md text-[11px] font-semibold text-white disabled:cursor-not-allowed"
                              style={{ backgroundColor: expired ? "#BCAE9C" : "#754A2D", opacity: expired ? 0.6 : 1 }}
                            >
                              View voucher
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end p-6 border-t border-[#E4E4E4]">
                <button onClick={() => setSelectedDeal(null)} className="px-5 py-2.5 rounded-lg bg-[#754A2D] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {selectedVoucher && <VoucherView voucher={selectedVoucher} onClose={() => setSelectedVoucher(null)} />}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Tab shell
   ════════════════════════════════════════════════════════════════════════ */
const AcceleratorTabbedTables = ({ filters, stageFilter, onApplicationSubmitted }) => {
  const [activeTab, setActiveTab] = useState("my-matches")
  const [myMatchesCount, setMyMatchesCount] = useState(0)
  const [successfulDealsCount, setSuccessfulDealsCount] = useState(0)
  const [notification, setNotification] = useState(null)
  const { effectiveUserId, resolved } = useEffectiveUserId()

  const notify = useCallback((type, message) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }, [])

  const TABS = [
    { id: "my-matches", label: "Catalyst Matches", icon: TrendingUp, count: myMatchesCount },
    { id: "successful-deals", label: "Successful Deals", icon: Trophy, count: successfulDealsCount },
  ]

  return (
    <div style={{ maxWidth: "100%", margin: "0 auto", padding: 0 }}>
      {/* Inline banner, same as the other match tables */}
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

      <div className="flex gap-1 p-1 bg-[#F2F0E6] rounded-t-2xl border border-[#E4E4E4] border-b-0">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold transition-all min-h-[52px] ${
                isActive ? "bg-[#372C27] text-[#F6F5F2] shadow-md" : "bg-transparent text-[#754A2D] hover:bg-white hover:text-[#372C27]"
              }`}
            >
              <Icon size={17} className="flex-shrink-0" />
              <span className="whitespace-nowrap">{tab.label}</span>
              <span
                className={`flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold flex-shrink-0 ${
                  isActive ? "bg-white/15 text-[#F6F5F2]" : "bg-white text-[#754A2D] border border-[#E4E4E4]"
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      <div className="bg-white rounded-b-2xl p-6 border border-[#E4E4E4] border-t-0 shadow-lg" style={{ minHeight: "600px" }}>
        {/* Both stay mounted so the tab badges stay accurate */}
        <div style={{ display: activeTab === "my-matches" ? "block" : "none" }}>
          <AcceleratorTable
            filters={filters}
            stageFilter={stageFilter}
            onApplicationSubmitted={onApplicationSubmitted}
            onMatchesCountChange={setMyMatchesCount}
          />
        </div>

        <div style={{ display: activeTab === "successful-deals" ? "block" : "none" }}>
          <SuccessfulAcceleratorDealsTable
            effectiveUserId={effectiveUserId}
            resolved={resolved}
            onCountChange={setSuccessfulDealsCount}
            onNotify={notify}
          />
        </div>
      </div>
    </div>
  )
}

export default AcceleratorTabbedTables