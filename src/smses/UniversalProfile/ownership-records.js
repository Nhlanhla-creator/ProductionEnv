/* Ownership and leadership records (Universal Profile upgrade, 14 Dec 2026; prototype approved).

   An ownership chart, then one list per register (shareholders, directors or
   board, executives). Opening a record shows a side editor with the details a
   company register needs. Edits go through the section's own update functions,
   so linked shareholder-directors stay in step. The full tables stay below for
   demographics, roles, CVs and bulk editing.

   Register fields added: shareholders idNumber, address, securityClass,
   dateAcquired, consideration, transfers; directors idNumber, address,
   resignationDate; executives startDate, reportsTo. Nothing renamed or removed. */
import { onRecord } from "./privateRegisters"
import { useEffect, useRef, useState } from "react"
import { Plus, X, ChevronRight, UserRound } from "lucide-react"

const C = { ink: "#1C1C1C", mute: "#6B6B6B", line: "#E4E4E4", soft: "#F6F5F2", brown: "#754A2D", earth: "#9E6E3C", tint: "#F3ECE6", review: "#B86E00" }
const SLICES = ["#754A2D", "#2F7A8C", "#2E7D5B", "#9E6E3C", "#4A3B34", "#5B8C99", "#6B6B6B"]
const pct = (v) => { const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0 }
const named = (r) => typeof r?.name === "string" && r.name.trim()

function Donut({ holders }) {
  const rows = holders.map((h, i) => ({ name: h.name.trim(), v: pct(h.shareholding), color: SLICES[i % SLICES.length] })).filter((r) => r.v > 0)
  const total = rows.reduce((s, r) => s + r.v, 0)
  const unallocated = Math.max(0, 100 - total)
  const all = unallocated > 0.01 ? [...rows, { name: "Not allocated", v: unallocated, color: "#E4E4E4" }] : rows
  const r = 52
  const len = 2 * Math.PI * r
  let offset = 0
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center" }}>
      <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={`Ownership: ${rows.map((x) => `${x.name} ${x.v}%`).join(", ") || "no shareholding recorded"}`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="#F0EEEA" strokeWidth="20" />
        {all.map((s, i) => {
          const dash = (Math.min(s.v, 100) / 100) * len
          const el = <circle key={i} cx="70" cy="70" r={r} fill="none" stroke={s.color} strokeWidth="20" strokeDasharray={`${dash} ${len - dash}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />
          offset += dash
          return el
        })}
        <text x="70" y="68" textAnchor="middle" style={{ font: "700 20px Inter, sans-serif", fill: C.ink }}>{Math.round(total)}%</text>
        <text x="70" y="86" textAnchor="middle" style={{ font: "500 11px Inter, sans-serif", fill: C.mute }}>allocated</text>
      </svg>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6, fontSize: 14, minWidth: 180 }}>
        {all.map((s, i) => (
          <li key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: s.color, flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{s.name}</span><strong>{Math.round(s.v * 10) / 10}%</strong>
          </li>
        ))}
        {total > 100.01 && <li style={{ color: "#8E241C", fontSize: 13 }}>Shareholding adds up to more than 100%. Check the percentages.</li>}
      </ul>
    </div>
  )
}

function Field({ label, children, hint }) {
  return (
    <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: "#372C27" }}>
      {label}
      {children}
      {hint && <span style={{ fontSize: 12.5, fontWeight: 400, color: C.mute }}>{hint}</span>}
    </label>
  )
}

const input = { minHeight: 44, border: "1px solid #D3D2CE", borderRadius: 10, padding: "0 12px", font: "400 15px Inter, sans-serif", color: C.ink, background: "#FFFFFF", width: "100%", boxSizing: "border-box" }

function Editor({ kind, record, index, onChange, onClose, people, readOnlyName }) {
  const panel = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => { panel.current?.focus() }, [])
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") closeRef.current() }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
  const set = (field) => (e) => onChange(index, field, e.target.value)
  const v = (field) => record?.[field] ?? ""
  const title = kind === "shareholders" ? "Shareholder" : kind === "directors" ? "Director" : "Executive"

  return (
    <div role="presentation" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.35)", zIndex: 4000, display: "flex", justifyContent: "flex-end" }}>
      <aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${title}: ${record?.name || "new"}`} onClick={(e) => e.stopPropagation()}
        style={{ width: "min(460px, 100%)", height: "100%", background: "#FFFFFF", boxShadow: "-12px 0 30px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", outline: "none", fontFamily: "Inter, system-ui, sans-serif" }}>
        <div style={{ padding: "18px 20px", borderBottom: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 40, height: 40, borderRadius: 999, background: C.tint, color: C.brown, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><UserRound size={20} aria-hidden="true" /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12.5, color: C.mute, fontWeight: 600 }}>{title}</div>
            <div style={{ fontSize: 18, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{record?.name || "New record"}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ border: 0, background: "none", minWidth: 44, minHeight: 44, cursor: "pointer", color: C.mute }}><X size={20} /></button>
        </div>

        <div style={{ padding: 20, overflowY: "auto", display: "grid", gap: 16, flex: 1, alignContent: "start" }}>
          <Field label="Full name" hint={readOnlyName ? "Linked to a shareholder. Change the name on the shareholder record." : undefined}>
            <input style={input} value={v("name")} onChange={set("name")} disabled={readOnlyName} />
          </Field>
          {kind !== "executives" && (
            <>
              <Field label="ID or passport number" hint="Needed for the company register. Kept private: only you, your team's editors and BIG admins can see it.">
                <input style={input} value={v("idNumber")} onChange={set("idNumber")} autoComplete="off" />
              </Field>
              <Field label="Residential or business address">
                <textarea style={{ ...input, minHeight: 80, padding: "10px 12px" }} value={v("address")} onChange={set("address")} />
              </Field>
            </>
          )}

          {kind === "shareholders" && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                <Field label="Shareholding (%)"><input style={input} inputMode="decimal" value={v("shareholding")} onChange={set("shareholding")} /></Field>
                <Field label="Number of shares"><input style={input} inputMode="numeric" value={v("issuedShares")} onChange={set("issuedShares")} /></Field>
              </div>
              <Field label="Class of shares"><input style={input} value={v("securityClass")} onChange={set("securityClass")} placeholder="e.g. Ordinary" /></Field>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                <Field label="Date acquired"><input type="date" style={input} value={v("dateAcquired")} onChange={set("dateAcquired")} /></Field>
                <Field label="Amount paid (consideration)"><input style={input} value={v("consideration")} onChange={set("consideration")} placeholder="R" /></Field>
              </div>
              <Field label="Transfers" hint="Any shares bought, sold or transferred, with dates.">
                <textarea style={{ ...input, minHeight: 80, padding: "10px 12px" }} value={v("transfers")} onChange={set("transfers")} />
              </Field>
            </>
          )}

          {kind === "directors" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
              <Field label="Date appointed"><input type="date" style={input} value={v("doa")} onChange={set("doa")} /></Field>
              <Field label="Date resigned" hint="Leave empty if still serving."><input type="date" style={input} value={v("resignationDate")} onChange={set("resignationDate")} /></Field>
            </div>
          )}

          {kind === "executives" && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                <Field label="Start date"><input type="date" style={input} value={v("startDate")} onChange={set("startDate")} /></Field>
                <Field label="Reports to">
                  <input style={input} value={v("reportsTo")} onChange={set("reportsTo")} list="up-reports-to" />
                  <datalist id="up-reports-to">{people.map((p) => <option key={p} value={p} />)}</datalist>
                </Field>
              </div>
            </>
          )}
          <p style={{ margin: 0, fontSize: 13, color: C.mute }}>Roles, demographics, LinkedIn and CVs are in the table below the list.</p>
        </div>

        <div style={{ padding: "12px 20px", borderTop: `1px solid ${C.line}`, display: "flex", justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose} className="btn btn-primary" style={{ minHeight: 44 }}>Done</button>
        </div>
      </aside>
    </div>
  )
}

export default function OwnershipRecords({ formData = {}, isNGO = false, governingBodyTitle = "Directors", governingMemberLabel = "Member", update, add }) {
  const tabs = [
    !isNGO && { id: "shareholders", label: "Shareholders" },
    { id: "directors", label: isNGO ? governingBodyTitle.replace(/ Table$/, "") : "Directors" },
    { id: "executives", label: isNGO ? "Management team" : "Executives" },
  ].filter(Boolean)
  const [tab, setTab] = useState(tabs[0].id)
  const [open, setOpen] = useState(null)
  const list = Array.isArray(formData[tab]) ? formData[tab] : []
  const people = [...(formData.directors || []), ...(formData.executives || [])].filter(named).map((p) => p.name.trim())
  const holders = (formData.shareholders || []).filter(named)

  const missing = (r) => {
    if (tab === "executives") return [!r.startDate && "start date"].filter(Boolean)
    return [!onRecord(r, "idNumber") && "ID number", !onRecord(r, "address") && "address", tab === "shareholders" && !r.dateAcquired && "date acquired"].filter(Boolean)
  }
  const summary = (r) => {
    if (tab === "shareholders") return [r.shareholding && `${pct(r.shareholding)}%`, r.securityClass, r.isAlsoDirector && "also a director"].filter(Boolean).join(" · ")
    if (tab === "directors") return [(Array.isArray(r.roles) && r.roles.join(", ")) || r.execType, r.resignationDate ? `resigned ${r.resignationDate}` : r.doa && `since ${r.doa}`].filter(Boolean).join(" · ")
    return [r.position === "Other" ? r.customPosition : r.position, r.reportsTo && `reports to ${r.reportsTo}`].filter(Boolean).join(" · ")
  }

  return (
    <section aria-label="Registers" style={{ background: "#FFFFFF", border: `1px solid ${C.line}`, borderRadius: 16, padding: 20, marginBottom: 24, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 18 }}>
      {!isNGO && (
        <div>
          <h3 className="up-plain" style={{ margin: "0 0 10px", fontSize: 17, paddingLeft: 0 }}>Who owns the company</h3>
          {holders.length ? <Donut holders={holders} /> : <p style={{ margin: 0, fontSize: 14, color: C.mute }}>Add your shareholders to see the ownership chart.</p>}
        </div>
      )}

      <div>
        <div role="tablist" aria-label="Register" style={{ display: "flex", gap: 4, borderBottom: `1px solid ${C.line}`, marginBottom: 8, overflowX: "auto" }}>
          {tabs.map((t) => {
            const n = (Array.isArray(formData[t.id]) ? formData[t.id] : []).filter(named).length
            return (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                style={{ border: 0, background: "none", padding: "10px 14px", minHeight: 44, cursor: "pointer", font: `${tab === t.id ? 700 : 500} 14px Inter, sans-serif`, color: tab === t.id ? C.brown : C.mute, borderBottom: `2px solid ${tab === t.id ? C.brown : "transparent"}`, marginBottom: -1, whiteSpace: "nowrap" }}>
                {t.label} ({n})
              </button>
            )
          })}
        </div>

        <div role="tabpanel">
          {list.map((r, i) => (named(r) ? (
            <button key={i} type="button" onClick={() => setOpen(i)}
              style={{ display: "flex", width: "100%", gap: 12, alignItems: "center", padding: "12px 6px", border: 0, borderBottom: "1px solid #F0EEEA", background: "transparent", textAlign: "left", cursor: "pointer", minHeight: 56, fontFamily: "inherit", color: C.ink }}>
              <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 999, background: C.tint, color: C.brown, fontWeight: 700, fontSize: 13, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                {r.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>{r.name.trim()}</span>
                <span style={{ display: "block", fontSize: 13, color: C.mute }}>{summary(r) || " "}</span>
                {/* NGOs: what's missing sits under the name, so it never overlaps it on a phone (22 Dec 2026). */}
                {isNGO && missing(r).length > 0 && <span style={{ display: "block", fontSize: 12.5, color: C.review, fontWeight: 600, marginTop: 2 }}>Add {missing(r).join(", ")}</span>}
              </span>
              {!isNGO && missing(r).length > 0 && <span style={{ fontSize: 12.5, color: C.review, fontWeight: 600, textAlign: "right" }}>Add {missing(r).join(", ")}</span>}
              <ChevronRight size={18} color={C.mute} aria-hidden="true" />
            </button>
          ) : null))}
          {!list.some(named) && <p style={{ fontSize: 14, color: C.mute, margin: "10px 0" }}>No one added yet.</p>}
          <button type="button" onClick={() => { const at = list.length; add[tab]?.(); setOpen(at) }}
            style={{ marginTop: 10, display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 10, border: `1px solid ${C.brown}`, background: "#FFFFFF", color: C.brown, fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
            <Plus size={16} aria-hidden="true" /> Add {tab === "shareholders" ? "a shareholder" : tab === "directors" ? (isNGO ? `a ${governingMemberLabel.toLowerCase()}` : "a director") : "an executive"}
          </button>
        </div>
      </div>

      {open !== null && (
        <Editor kind={tab} index={open} record={list[open] || {}} people={people}
          readOnlyName={tab === "directors" && !isNGO && list[open]?.linkedShareholderId !== null && list[open]?.linkedShareholderId !== undefined}
          onChange={update[tab]} onClose={() => setOpen(null)} />
      )}
    </section>
  )
}
