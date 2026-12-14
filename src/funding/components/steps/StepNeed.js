"use client"

import { Plus, Trash2, Wallet, Truck, HardHat, TrendingUp, RefreshCw, Clock, MoreHorizontal } from "lucide-react"

const T = {
  ink: "#1C1C1C", body: "#424242", muted: "#6B6B6B",
  line: "#E4E4E4", lineSoft: "#ECEAE5", lineStrong: "#BCAE9C",
  bg: "#ffffff", panel: "#F6F5F2", raised: "#F2F0E6",
  accent: "#372C27", accentSoft: "#754A2D", accentTint: "#F2F0E6",
  red: "#C2352B",
}

const inputS = {
  width: "100%", padding: "10px 12px",
  border: `1px solid ${T.lineStrong}`, borderRadius: "9px",
  fontSize: "14px", fontFamily: "inherit", color: T.ink, background: T.bg, outline: "none",
  boxSizing: "border-box",
}
const labelS = { display: "block", fontSize: "12.5px", fontWeight: 600, color: T.accent, marginBottom: "6px" }

// Picked from picture tiles rather than a dropdown (visual pass, 14 Dec 2026). Ids are unchanged.
const PURPOSES = [
  { id: "working_capital", label: "Working capital", Icon: Wallet, c: "#2A8077" },
  { id: "asset_acquisition", label: "Buy equipment or assets", Icon: Truck, c: "#B0683A" },
  { id: "contract_mobilisation", label: "Start a contract", Icon: HardHat, c: "#2F7A8C" },
  { id: "expansion", label: "Expand or grow", Icon: TrendingUp, c: "#5E7D45" },
  { id: "refinance", label: "Refinance debt", Icon: RefreshCw, c: "#5E5A8C" },
  { id: "bridge", label: "Bridge until a payment", Icon: Clock, c: "#7E4F7A" },
  { id: "other", label: "Something else", Icon: MoreHorizontal, c: "#546E7A" },
]

export default function StepNeed({ request, updateField }) {
  const uses = request.usesOfFunds || []
  const total = uses.reduce((s, l) => s + (Number(l.amount) || 0), 0)
  const reconciles = !request.requestedAmount || Math.abs(total - Number(request.requestedAmount)) < 0.01

  const addLine = () => updateField("usesOfFunds", [...uses, { label: "", amount: "" }])
  const removeLine = (i) => updateField("usesOfFunds", uses.filter((_, idx) => idx !== i))
  const updateLine = (i, key, value) => {
    const next = [...uses]
    next[i] = { ...next[i], [key]: value }
    updateField("usesOfFunds", next)
  }

  return (
    <div>
      <fieldset style={{ border: "none", padding: 0, margin: "0 0 16px" }}>
        <legend style={{ ...labelS, padding: 0 }}>What is the money for? *</legend>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 150px), 1fr))", gap: 10 }}>
          {PURPOSES.map(({ id, label, Icon, c }) => {
            const on = request.purpose === id
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => updateField("purpose", id)}
                style={{ display: "grid", justifyItems: "start", gap: 8, padding: 12, borderRadius: 12, cursor: "pointer", fontFamily: "inherit", textAlign: "left",
                  border: `2px solid ${on ? c : T.line}`, background: on ? `${c}14` : T.bg, color: T.ink }}>
                <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 9, background: on ? c : `${c}1F`, display: "grid", placeItems: "center" }}><Icon size={18} color={on ? "#FFFFFF" : c} /></span>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</span>
              </button>
            )
          })}
        </div>
      </fieldset>
      <div style={{ marginBottom: "16px" }}>
        <label style={labelS}>In a few words (optional)</label>
        <input value={request.subpurpose || ""} onChange={(e) => updateField("subpurpose", e.target.value)} style={inputS} placeholder="For example: fulfil order ABC-2026-041" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))", gap: "14px", marginBottom: "16px" }}>
        <div>
          <label style={labelS}>Requested amount *</label>
          <input type="number" step="0.01" value={request.requestedAmount ?? ""} onChange={(e) => updateField("requestedAmount", e.target.value ? Number(e.target.value) : null)} style={inputS} placeholder="e.g. 1500000" />
        </div>
        <div>
          <label style={labelS}>Currency *</label>
          <select value={request.currency || "ZAR"} onChange={(e) => updateField("currency", e.target.value)} style={inputS}>
            <option value="ZAR">ZAR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
        <div>
          <label style={labelS}>Needed by</label>
          <input type="date" value={request.neededBy || ""} onChange={(e) => updateField("neededBy", e.target.value)} style={inputS} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: "14px", marginBottom: "20px" }}>
        <div>
          <label style={labelS}>Your contribution</label>
          <input type="number" step="0.01" value={request.contribution ?? ""} onChange={(e) => updateField("contribution", e.target.value ? Number(e.target.value) : null)} style={inputS} placeholder="Optional" />
        </div>
        <div>
          <label style={labelS}>Delivery timing</label>
          <input value={request.deliveryTiming || ""} onChange={(e) => updateField("deliveryTiming", e.target.value)} style={inputS} placeholder="e.g. 12 weeks from draw" />
        </div>
      </div>

      <div style={{ marginBottom: "14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <label style={{ ...labelS, marginBottom: 0 }}>Uses of funds</label>
          <button type="button" onClick={addLine}
            style={{
              padding: "6px 12px", borderRadius: "7px", background: T.accentTint,
              color: T.accent, border: `1px solid ${T.lineStrong}`, fontSize: "12px",
              fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
              display: "inline-flex", alignItems: "center", gap: "5px",
            }}>
            <Plus size={12} /> Add line
          </button>
        </div>

        {uses.length === 0 ? (
          <div style={{ padding: "20px", textAlign: "center", color: T.muted, fontSize: "13px", background: T.panel, borderRadius: "8px", border: `1px dashed ${T.lineStrong}` }}>
            Break the amount into what it pays for.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {uses.map((line, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 1fr auto", gap: "8px", alignItems: "center" }}>
                <input value={line.label || ""} onChange={(e) => updateLine(i, "label", e.target.value)} style={inputS} placeholder="e.g. Supplier deposit" />
                <input type="number" step="0.01" value={line.amount ?? ""} onChange={(e) => updateLine(i, "amount", e.target.value ? Number(e.target.value) : "")} style={inputS} placeholder="Amount" />
                <button type="button" onClick={() => removeLine(i)}
                  style={{ padding: "8px", background: "none", border: "none", cursor: "pointer", color: T.red, borderRadius: "6px" }}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "flex-end", fontSize: "13px", color: T.body, marginTop: "6px", gap: "16px" }}>
              <span>Total: <strong>{total.toLocaleString("en-ZA")}</strong></span>
              {request.requestedAmount ? (
                <span style={{ color: reconciles ? "#2E7D5B" : T.red, fontWeight: 600 }}>
                  {reconciles ? "✓ Reconciles to requested amount" : `⚠ Difference: ${(Number(request.requestedAmount) - total).toLocaleString("en-ZA")}`}
                </span>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}