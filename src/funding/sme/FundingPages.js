/**
 * Funding redesign, SME side (agreed 14 Dec 2026; Platform QA brief v2, 4.2 and 5.3).
 *
 * - My Requests > Funding: the business's funding requests (what it needs), in a Smart Table.
 * - The request: four steps (what you need, how you'd like it funded, evidence, review).
 * - Matches for a request, and My Opportunities > Funding: funder matches with the adjusted BIG Score.
 * Built on the funding module in src/funding; the funder side is unchanged and comes in the funder dashboard round.
 */
import React from "react"
import { useNavigate, useParams } from "react-router-dom"
import { INK, STATUS, TYPE, RADIUS, ui } from "../../design/kit"
import SmartTable from "../../components/smartTable/SmartTable"
import { getInstrumentLabel } from "../models/instruments"
import { useFundingData } from "./fundingData"
import FunderMatches from "./FunderMatches"
import FundingRequestWizard from "../components/FundingRequestWizard"
import OpportunityDialog from "../components/opportunity/OpportunityDialog"

const amount = (n, cur = "ZAR") => (Number.isFinite(Number(n)) && n !== null ? `${cur === "ZAR" ? "R" : `${cur} `}${Number(n).toLocaleString("en-ZA")}` : "Not set")
const when = (v) => { if (!v) return null; const d = v?.toDate ? v.toDate() : new Date(v?.seconds ? v.seconds * 1000 : v); return isNaN(d) ? null : d }
const shortDate = (v) => { const d = when(v); return d ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "" }
const STATUS_LABEL = { draft: ["Draft", INK.muted, "#F1F1F1"], ready: ["Ready to match", "#8A5300", STATUS.warnSoft], matched: ["Matched", "#1F5F6E", STATUS.infoSoft], submitted: ["Sent to funders", STATUS.good, STATUS.goodSoft], archived: ["Archived", INK.muted, "#F1F1F1"] }

/** My Requests > Funding: the list. */
export function FundingRequestsList() {
  const navigate = useNavigate()
  const data = useFundingData()
  const matchCount = (r) => (data.matches || []).filter((m) => m.requestId === r.requestId).length
  const next = (r) => {
    if (r.status === "draft") return { label: "Finish request", go: () => navigate(`/requests/funding/${r.requestId}`) }
    if (r.status === "ready") return { label: "See matches", go: () => navigate(`/requests/funding/${r.requestId}/matches`) }
    return { label: "Review matches", go: () => navigate(`/requests/funding/${r.requestId}/matches`) }
  }
  const columns = [
    { key: "ref", label: "Reference", width: 150, pinned: true, sortValue: (r) => r.requestId, render: (r) => <strong style={{ color: INK.ink, fontWeight: 600 }}>{String(r.requestId).replace(/^FR-?/, "FR-").slice(0, 12)}</strong> },
    { key: "instrument", label: "Funding type", width: 210, filter: "options", sortValue: (r) => (r.instrumentId ? getInstrumentLabel(r.instrumentId) : "Help me choose"), render: (r) => (r.instrumentId ? getInstrumentLabel(r.instrumentId) : "Help me choose"), wrap: true },
    { key: "amount", label: "Amount requested", width: 160, align: "right", sortValue: (r) => Number(r.requestedAmount) || 0, exportValue: (r) => r.requestedAmount, render: (r) => amount(r.requestedAmount, r.currency) },
    { key: "submitted", label: "Date submitted", width: 150, sortValue: (r) => when(r.submittedAt)?.getTime() || 0, exportValue: (r) => shortDate(r.submittedAt), render: (r) => shortDate(r.submittedAt) || <span style={{ color: INK.muted }}>Not yet</span> },
    { key: "matches", label: "Matches", width: 110, align: "right", sortValue: matchCount, render: (r) => (r.status === "draft" ? <span style={{ color: INK.muted }}>After you finish</span> : matchCount(r)) },
    { key: "status", label: "Status", width: 150, filter: "options", sortValue: (r) => (STATUS_LABEL[r.status] || STATUS_LABEL.draft)[0],
      render: (r) => { const [l, c, b] = STATUS_LABEL[r.status] || STATUS_LABEL.draft; return <span style={{ fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px" }}>{l}</span> } },
    { key: "next", label: "Next action", width: 160, sortValue: (r) => next(r).label, render: (r) => { const n = next(r); return <button type="button" onClick={n.go} style={{ ...ui.quiet }}>{n.label}</button> } },
    { key: "updated", label: "Last updated", width: 140, defaultVisible: false, sortValue: (r) => when(r.updatedAt)?.getTime() || 0, exportValue: (r) => shortDate(r.updatedAt), render: (r) => shortDate(r.updatedAt) },
  ]
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <p style={{ margin: 0, color: INK.body, maxWidth: 620 }}>Tell us what you need once. We match it to funders, and you see how each funder is likely to weigh your business.</p>
        <button type="button" onClick={() => navigate("/requests/funding/new")} style={ui.primary}>New funding request</button>
      </div>
      <SmartTable id="requests.funding" caption="Your funding requests" columns={columns} rows={data.requests || []} rowKey="requestId" loading={data.loading}
        defaultSort={[{ key: "updated", dir: "desc" }]} exportName="My funding requests" search={{ placeholder: "Search requests" }}
        empty={<div style={{ display: "grid", gap: 10, justifyItems: "center" }}><strong style={{ color: INK.ink }}>No funding requests yet</strong><span style={{ color: INK.muted }}>Start one and we'll match it to funders.</span><button type="button" onClick={() => navigate("/requests/funding/new")} style={ui.primary}>New funding request</button></div>} />
    </div>
  )
}

/** The request itself: new or existing. */
export function FundingRequestRoute() {
  const navigate = useNavigate()
  const { requestId } = useParams()
  const isNew = !requestId || requestId === "new"
  return (
    <FundingRequestWizard
      isNew={isNew}
      requestId={isNew ? null : requestId}
      onBack={() => navigate("/requests/funding")}
      onContinueToMatches={(id) => navigate(`/requests/funding/${id}/matches`)}
    />
  )
}

/** Matches for one request. */
export function FundingRequestMatches() {
  const navigate = useNavigate()
  const { requestId } = useParams()
  const data = useFundingData()
  if (data.loading) return <div role="status" style={{ padding: 24, color: INK.muted }}>Loading matches…</div>
  const rows = data.matches.filter((m) => m.requestId === requestId || data.sampleMatches)
  return (
    <div style={{ padding: "20px 24px 40px", display: "grid", gap: 14, maxWidth: 1240 }}>
      <button type="button" onClick={() => navigate("/requests/funding")} style={{ ...ui.quiet, justifySelf: "start" }}>Back to funding requests</button>
      <div style={{ display: "grid", gap: 4 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Funders for this request</h1>
        <p style={{ margin: 0, color: INK.body }}>Each funder weighs your business differently. Click a score to see how it was calculated.</p>
      </div>
      <FunderMatches matches={rows} closedCount={data.closedCount} sample={data.sampleMatches} sampleScores={data.scoreInfo?.sample} title="" onApply={(m) => navigate(`/requests/funding/${requestId}/apply/${m.opportunityId}`)} />
    </div>
  )
}

/** Apply to one funder (the module's apply dialog). */
export function FundingApplyRoute() {
  const navigate = useNavigate()
  const { requestId, opportunityId } = useParams()
  return (
    <OpportunityDialog requestId={requestId} opportunityId={opportunityId}
      onBack={() => navigate(`/requests/funding/${requestId}/matches`)}
      onSubmitted={() => navigate(`/requests/funding/${requestId}/matches`)} />
  )
}

/** My Opportunities > Funding > Funder matches: every match across the business's requests. */
export function AllFunderMatches() {
  const navigate = useNavigate()
  const data = useFundingData()
  if (data.loading) return <div role="status" style={{ color: INK.muted }}>Loading matches…</div>
  return <FunderMatches matches={data.matches} closedCount={data.closedCount} sample={data.sampleMatches} sampleScores={data.scoreInfo?.sample} title=""
    onApply={(m) => navigate(`/requests/funding/${m.requestId}/apply/${m.opportunityId}`)} />
}
