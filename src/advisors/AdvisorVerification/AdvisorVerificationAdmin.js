/**
 * Advisor verification, for BIG admins (/admin/advisor-verification; advisor round, PR 3, 22 Dec 2026).
 * Advisors at 80 or more wait here for a BIG person. The reviewer sees the score, each document with
 * the AI check's answer, the questionnaire and references, then approves or rejects with a note.
 * Writes only `bigApproval` and `bigChecks` on the advisor's profile (the rules let BIG admins write nothing else
 * there). `bigChecks.references` records which references BIG has confirmed; only those earn points.
 * Later a third-party Home Affairs check writes the same record with its own `method`.
 */
import React, { useEffect, useMemo, useState } from "react"
import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore"
import { BadgeCheck, Clock, ExternalLink, ShieldCheck, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { QUESTIONNAIRE, advisorName, documentAlerts, documentState, mergePrivate, referenceConfirmed, referenceKey, agreedToBeShown, verificationScore } from "../advisorModel"
import { privateRef } from "../advisorPrivate"
import { documentsList } from "../AdvisorProfile/documentsconfig"
import OptInRequests from "./OptInRequests"

const card = { ...ui.card, padding: 20, minWidth: 0 }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, whiteSpace: "nowrap" })
const urlOf = (f) => (typeof f === "string" ? f : f && (f.url || f.downloadURL)) || ""
const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter((f) => urlOf(f))
const APPROVAL = {
  approved: { label: "Verified", bg: STATUS.goodSoft, fg: STATUS.good },
  pending: { label: "Waiting for review", bg: STATUS.warnSoft, fg: STATUS.warn },
  rejected: { label: "Not approved", bg: STATUS.badSoft, fg: STATUS.bad },
  "not-ready": { label: "Under 80", bg: ROLE.tagBg, fg: INK.body },
  renewal: { label: "Renewal needed", bg: STATUS.warnSoft, fg: STATUS.warn },
}
const FILTERS = [["pending", "Waiting for review"], ["expiring", "Expiring soon"], ["approved", "Verified"], ["renewal", "Renewal needed"], ["rejected", "Not approved"], ["not-ready", "Under 80"], ["hidden", "Not opted in"], ["all", "All"]]

function Review({ row, onClose }) {
  const [requests, setRequests] = useState([])
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    getDocs(query(collection(db, "AdvisorApplications"), where("advisorId", "==", row.id))).then((s) => setRequests(s.docs.map((d) => d.data()))).catch(() => setRequests([]))
  }, [row.id])
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [busy, onClose])
  const v = verificationScore(row.data, requests)
  const docs = (row.data.formData && row.data.formData.requiredDocuments) || {}
  const ai = row.data.aiChecks || {}
  const q = row.data.questionnaire || {}
  const refs = Array.isArray(row.data.references) ? row.data.references : []

  const decide = async (status) => {
    if (status === "rejected" && !note.trim()) { setError("Tell the advisor what to fix."); return }
    setBusy(true); setError("")
    try {
      const me = auth.currentUser
      await setDoc(doc(db, "advisorProfiles", row.id), {
        bigApproval: {
          status, note: note.trim().slice(0, 500), method: "BIG review (AI-assisted)", scoreAtReview: v.score,
          by: me ? me.uid : null, byName: (me && (me.displayName || me.email)) || "BIG admin", at: serverTimestamp(),
        },
      }, { merge: true })
      onClose()
    } catch (e) {
      setError("Not saved. Your account may not have admin rights for advisor profiles yet.")
    } finally { setBusy(false) }
  }

  const confirmRef = async (r, on) => {
    setBusy(true); setError("")
    try {
      const me = auth.currentUser
      await setDoc(doc(db, "advisorProfiles", row.id), {
        bigChecks: { references: { [referenceKey(r)]: { status: on ? "checked" : "open", by: me ? me.uid : null, at: serverTimestamp() } } },
      }, { merge: true })
    } catch (e) {
      setError("Not saved. Your account may not have admin rights for advisor profiles yet.")
    } finally { setBusy(false) }
  }

  return (
    <div role="presentation" onClick={busy ? undefined : onClose} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", justifyContent: "flex-end", zIndex: 1000 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="rv-title" onClick={(e) => e.stopPropagation()} style={{ background: INK.card, width: "min(640px, 100%)", height: "100%", overflowY: "auto", padding: 24, boxSizing: "border-box" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <h2 id="rv-title" style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>{row.name}</h2>
            <p style={{ ...TYPE.small, color: INK.muted, margin: "4px 0 0" }}>{(row.data.formData && row.data.formData.personalProfessionalOverview && row.data.formData.personalProfessionalOverview.professionalHeadline) || "No headline"}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} disabled={busy} style={{ ...ui.button, padding: 8, minWidth: 44, minHeight: 44 }}><X size={18} aria-hidden="true" /></button>
        </div>

        <h3 style={{ ...TYPE.h3, margin: "20px 0 8px" }}>Score {v.score} / 100</h3>
        <div style={{ display: "grid", gap: 4 }}>
          {v.parts.map((p) => <div key={p.id} style={{ display: "flex", justifyContent: "space-between", ...TYPE.small }}><span>{p.label}</span><strong>{p.points} / {p.max}</strong></div>)}
        </div>

        <h3 style={{ ...TYPE.h3, margin: "20px 0 8px" }}>Documents</h3>
        {documentsList.map((d) => {
          const files = listOf(docs[d.id])
          const check = ai[d.id]
          const current = check && files[0] && check.fileUrl === urlOf(files[0])
          const expired = files.length > 0 && documentState(docs[d.id], check, null, (row.data.documentMeta || {})[d.id]) === "expired"
          return (
            <div key={d.id} style={{ borderTop: `1px solid ${INK.line}`, padding: "10px 0", display: "grid", gap: 4 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ ...TYPE.small, flex: 1 }}>{d.label.replace(" (Optional)", "")}</strong>
                {expired && <span style={chip(STATUS.badSoft, STATUS.bad)}>Expired</span>}
                {!files.length ? <span style={chip()}>Not uploaded</span>
                  : current ? <span style={check.passed ? chip(STATUS.goodSoft, STATUS.good) : chip(STATUS.badSoft, STATUS.bad)}>{check.passed ? "AI passed" : "AI failed"}</span>
                  : <span style={chip(STATUS.warnSoft, STATUS.warn)}>Not checked by AI</span>}
              </div>
              {files.map((f, i) => <a key={i} href={urlOf(f)} target="_blank" rel="noopener noreferrer" style={{ ...ui.quiet, fontSize: 13 }}>Open file {files.length > 1 ? i + 1 : ""}<ExternalLink size={12} aria-hidden="true" /></a>)}
              {current && check.message && <p style={{ ...TYPE.meta, fontWeight: 400, color: INK.body, margin: 0 }}>AI: {check.message}</p>}
              {current && (check.warnings || []).map((w, i) => <p key={i} style={{ ...TYPE.meta, fontWeight: 400, color: STATUS.warn, margin: 0 }}>• {w}</p>)}
            </div>
          )
        })}

        <h3 style={{ ...TYPE.h3, margin: "20px 0 8px" }}>Questionnaire</h3>
        {QUESTIONNAIRE.map((s) => (
          <details key={s.id} style={{ borderTop: `1px solid ${INK.line}`, padding: "8px 0" }}>
            <summary style={{ ...TYPE.small, fontWeight: 600, cursor: "pointer" }}>{s.label}</summary>
            <dl style={{ margin: "8px 0 0", display: "grid", gap: 6 }}>
              {s.fields.map((f) => {
                const val = (q[s.id] || {})[f.id]
                return <div key={f.id}><dt style={{ ...TYPE.meta, color: INK.muted }}>{f.label}</dt><dd style={{ ...TYPE.small, margin: 0 }}>{val === true ? "Yes" : val === false ? "No" : val || "—"}</dd></div>
              })}
            </dl>
          </details>
        ))}

        <h3 style={{ ...TYPE.h3, margin: "20px 0 8px" }}>References</h3>
        {refs.length > 0 && <p style={{ ...TYPE.small, color: INK.muted, margin: "0 0 6px" }}>Contact each referee, then confirm. A confirmed reference earns 5 points. If the advisor edits it, it needs confirming again.</p>}
        {refs.length ? refs.map((r, i) => {
          const ok = referenceConfirmed(row.data.bigChecks, r)
          return (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${INK.line}`, padding: "8px 0" }}>
              <span style={{ ...TYPE.small, flex: "1 1 220px", minWidth: 0, overflowWrap: "anywhere" }}><strong>{r.name}</strong> · {r.relationship || "relationship not given"} · {[r.email, r.phone].filter(Boolean).join(" · ") || "no contact"}</span>
              {ok && <span style={chip(STATUS.goodSoft, STATUS.good)}>Confirmed</span>}
              <button type="button" disabled={busy} aria-label={ok ? `Undo confirmation of ${r.name}` : `Confirm reference from ${r.name}`} onClick={() => confirmRef(r, !ok)} style={{ ...ui.button, minHeight: 44 }}>{ok ? "Undo" : "Confirm reference"}</button>
            </div>
          )
        }) : <p style={{ ...TYPE.small, color: INK.muted }}>None added.</p>}

        <h3 style={{ ...TYPE.h3, margin: "20px 0 8px" }}>Decision</h3>
        {row.data.bigApproval && row.data.bigApproval.status && (
          <p style={{ ...TYPE.small, color: INK.muted }}>Last decision: {row.data.bigApproval.status} by {row.data.bigApproval.byName || "BIG"}{row.data.bigApproval.note ? `: "${row.data.bigApproval.note}"` : ""}</p>
        )}
        <label style={ui.label}>Note to the advisor (needed if not approving)
          <textarea rows={3} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} style={{ ...ui.field, resize: "vertical" }} />
        </label>
        {v.score < 80 && <p style={{ ...TYPE.small, color: STATUS.warn }}>This advisor is under 80. Approve only if you have checked them another way.</p>}
        {error && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 14, flexWrap: "wrap" }}>
          <button type="button" onClick={() => decide("rejected")} disabled={busy} style={ui.button}>Not approved</button>
          <button type="button" onClick={() => decide("approved")} disabled={busy} style={ui.primary}><BadgeCheck size={16} aria-hidden="true" />Approve as Verified</button>
        </div>
      </div>
    </div>
  )
}

export default function AdvisorVerificationAdmin() {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState("pending")
  const [open, setOpen] = useState(null)
  // Each advisor's private record (questionnaire, references, AI notes, document dates) is read
  // separately: only BIG admins and the advisor can read it.
  useEffect(() => onSnapshot(collection(db, "advisorProfiles"), async (snap) => {
    const list = await Promise.all(snap.docs.map(async (d) => {
      let priv = {}
      try { const p = await getDoc(privateRef(d.id)); priv = p.exists() ? p.data() : {} } catch (e) { priv = {} }
      const data = mergePrivate(d.data(), priv)
      const v = verificationScore(data)
      return { id: d.id, data, name: advisorName(data, {}, "Name not given"), score: v.score, approval: v.approval, alerts: documentAlerts(data), hidden: !agreedToBeShown(data) }
    }))
    setRows(list)
  }, () => setRows([])), [])

  const counts = useMemo(() => (rows || []).reduce((m, r) => ({ ...m, [r.approval]: (m[r.approval] || 0) + 1, expiring: (m.expiring || 0) + (r.alerts.length ? 1 : 0), hidden: (m.hidden || 0) + (r.hidden ? 1 : 0) }), {}), [rows])
  const shown = (rows || []).filter((r) => filter === "all" || (filter === "expiring" ? r.alerts.length > 0 : filter === "hidden" ? r.hidden : r.approval === filter)).sort((a, b) => b.score - a.score)
  const current = open && (rows || []).find((r) => r.id === open)

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}</style>
      <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink, display: "flex", gap: 10, alignItems: "center" }}><ShieldCheck size={26} aria-hidden="true" />Advisor verification</h1>
      <p style={{ ...TYPE.body, color: INK.body, margin: "4px 0 20px" }}>AI checks each advisor's documents as they upload them. At 80 points, a BIG person reviews and approves the Verified badge that SMEs and NGOs see. The score here leaves out track record on BIG; the review panel includes it.</p>
      {rows && <OptInRequests rows={rows} />}
      <div role="tablist" aria-label="Filter" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}
            style={{ ...ui.button, background: filter === id ? ROLE.action : INK.card, color: filter === id ? "#FFFFFF" : INK.ink, borderColor: filter === id ? ROLE.action : INK.line }}>
            {label}{id !== "all" && <span style={{ opacity: 0.8 }}> {counts[id] || 0}</span>}
          </button>
        ))}
      </div>
      <section style={{ ...card, padding: 0, overflow: "hidden" }}>
        {rows === null && <p style={{ padding: 20, color: INK.muted }}>Loading advisors…</p>}
        {rows && !shown.length && <p style={{ padding: 20, color: INK.muted }}>{filter === "pending" ? "No advisors waiting for review." : "No advisors here."}</p>}
        {shown.map((r) => {
          const a = APPROVAL[r.approval]
          return (
            <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "12px 20px", borderTop: `1px solid ${INK.line}` }}>
              <strong style={{ ...TYPE.small, flex: 1, minWidth: 160 }}>{r.name}</strong>
              <span style={{ ...TYPE.small, fontWeight: 600, minWidth: 70 }}>{r.score} / 100</span>
              <span style={chip(a.bg, a.fg)}>{r.approval === "pending" && <Clock size={12} aria-hidden="true" />}{a.label}</span>
              {r.hidden && <span style={chip()}>Not opted in</span>}
              {r.alerts.length > 0 && <span style={chip(STATUS.warnSoft, STATUS.warn)}>{r.alerts.map((x) => `${x.label}: ${x.text}`).join(" · ")}</span>}
              <button type="button" onClick={() => setOpen(r.id)} style={ui.button}>Review</button>
            </div>
          )
        })}
      </section>
      {current && <Review row={current} onClose={() => setOpen(null)} />}
    </main>
  )
}
