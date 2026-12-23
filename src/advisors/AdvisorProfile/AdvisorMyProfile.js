/**
 * My Profile (advisor round, PR 3, 22 Dec 2026; prototype approved 21 Dec).
 * One page for the advisor's profile once it is submitted:
 *  - the verification score (0 to 100, Verified at 80) with what earns each point and what to do next;
 *  - documents, merged in from My Documents, with BIG's check shown per document;
 *  - the advisor questionnaire and references;
 *  - "How SMEs and NGOs see you": a preview built only from what is on file.
 * The score is worked out here and never written by the advisor (rules block `verificationScore`).
 */
import React, { useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDocs, onSnapshot, query, where } from "firebase/firestore"
import { AlertTriangle, BadgeCheck, CheckCircle2, Circle, Clock, ExternalLink, FileText, MapPin, Pencil, ShieldCheck, Sparkles, Upload, Users, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { QUESTIONNAIRE, VERIFIED_AT, WARN_DAYS, advisorName, documentAlerts, documentState, expiryOf, expiryText, mergePrivate, questionnaireStatus, toDay, verificationScore } from "../advisorModel"
import { makePrivate, privateRef, savePrivate } from "../advisorPrivate"
import { aiCheckable, checkExisting, uploadDocument } from "./documentActions"
import { documentsList } from "./documentsconfig"

const ADVISOR_SME_COLLECTION = "AdvisorApplications"

const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
const muted = { ...TYPE.small, color: INK.muted, margin: 0 }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4 })
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"

/** Turns stored values ("5_to_10", "governance-advisor", [{label}], ["a","b"]) into plain words. */
export function readable(v) {
  if (v === undefined || v === null || v === "") return ""
  if (Array.isArray(v)) return v.map(readable).filter(Boolean).join(", ")
  if (typeof v === "object") return readable(v.label || v.value || "")
  const s = String(v).trim()
  if (/^\d+_to_\d+$/.test(s)) return s.replace("_to_", " to ")
  if (/^less_than_\d+$/.test(s)) return s.replace("less_than_", "under ")
  if (/^\d+_plus$/.test(s)) return s.replace("_plus", "+")
  if (/^[a-z0-9]+([-_][a-z0-9]+)+$/.test(s)) return s.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase())
  if (/^[a-z][a-z ]*$/.test(s)) return s.replace(/\b[a-z]/g, (c) => c.toUpperCase())
  return s
}

// "ID or passport" keeps its capitals; other labels read in lower case mid-sentence.
const docWord = (id, label) => (id === "cvResume" ? "CV" : id === "idPassport" ? "ID or passport" : label.toLowerCase())
const fileUrl = (f) => (typeof f === "string" ? f : f && (f.url || f.downloadURL)) || ""
const filesOf = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter((f) => fileUrl(f))

function Dialog({ title, onClose, children, labelId, wide }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div role="presentation" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
      <div role="dialog" aria-modal="true" aria-labelledby={labelId} onClick={(e) => e.stopPropagation()} style={{ ...card, width: wide ? "min(680px, 100%)" : "min(560px, 100%)", maxHeight: "90vh", overflowY: "auto", padding: 24 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
          <h2 id={labelId} style={{ ...h2, flex: 1 }}>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...ui.button, padding: 8, minWidth: 44, minHeight: 44 }}><X size={18} aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function ScoreRing({ score, size = 132 }) {
  const stroke = 12
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, score))
  const colour = v >= VERIFIED_AT ? STATUS.good : ACCENTS.teal
  const mark = ((VERIFIED_AT / 100) * 360 - 90) * (Math.PI / 180)
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Verification score ${v} out of 100`} style={{ flex: "none" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK.line} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <line x1={size / 2 + (r - stroke) * Math.cos(mark)} y1={size / 2 + (r - stroke) * Math.sin(mark)} x2={size / 2 + (r + stroke) * Math.cos(mark)} y2={size / 2 + (r + stroke) * Math.sin(mark)} stroke={INK.ink} strokeWidth="2" />
      <text x="50%" y="46%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: 34, fontWeight: 700, fill: INK.ink, fontFamily: "Inter, sans-serif" }}>{v}</text>
      <text x="50%" y="66%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: 12, fill: INK.muted, fontFamily: "Inter, sans-serif" }}>out of 100</text>
    </svg>
  )
}

function Bar({ points, max }) {
  return (
    <div aria-hidden="true" style={{ height: 6, background: INK.line, borderRadius: RADIUS.pill, overflow: "hidden" }}>
      <div style={{ width: `${max ? (points / max) * 100 : 0}%`, height: "100%", background: points >= max ? STATUS.good : ACCENTS.teal }} />
    </div>
  )
}

function DocState({ state }) {
  if (state === "checked") return <span style={chip(STATUS.goodSoft, STATUS.good)}><BadgeCheck size={13} aria-hidden="true" />Checked by BIG</span>
  if (state === "ai-passed") return <span style={chip(STATUS.goodSoft, STATUS.good)}><Sparkles size={13} aria-hidden="true" />Passed AI check</span>
  if (state === "ai-failed") return <span style={chip(STATUS.badSoft, STATUS.bad)}><AlertTriangle size={13} aria-hidden="true" />Didn't pass AI check</span>
  if (state === "expired") return <span style={chip(STATUS.badSoft, STATUS.bad)}><AlertTriangle size={13} aria-hidden="true" />Expired</span>
  if (state === "waiting") return <span style={chip(STATUS.warnSoft, STATUS.warn)}><Clock size={13} aria-hidden="true" />Not checked yet</span>
  return <span style={chip()}>Not uploaded</span>
}

/** One document row: view, upload or replace, and the AI check's answer. */
function DocumentRow({ uid, def, stored, aiCheck, bigCheck, meta, advisorName }) {
  const [busy, setBusy] = useState("")
  const [note, setNote] = useState("")
  const inputId = `upload-${def.id}`
  const files = filesOf(stored)
  const state = documentState(stored, aiCheck, bigCheck, meta)
  const exp = files.length ? expiryOf(aiCheck, meta, Date.now(), WARN_DAYS[def.id] || 30) : null
  // Which date the advisor can give: a valid-until date (passport, certificate) or the date of a letter.
  const dateField = def.id === "idPassport" ? { key: "validUntil", label: "Passport valid until (leave blank for an ID card or book)" }
    : def.id === "certifications" ? { key: "validUntil", label: "Valid until (if it expires)" }
    : def.id === "referenceLetters" ? { key: "dated", label: "Date on the letter" } : null
  const saveDate = async (value) => {
    setNote("")
    try { await savePrivate(uid, { documentMeta: { [def.id]: { [dateField.key]: toDay(value) || null } } }) } catch (e) { setNote("The date wasn't saved. Try again.") }
  }
  const points = { idPassport: 15, cvResume: 10, certifications: 5 }[def.id]
  const onPick = async (e) => {
    const file = e.target.files && e.target.files[0]
    e.target.value = ""
    if (!file) return
    setBusy(aiCheckable(def.id) ? "Uploading and checking…" : "Uploading…"); setNote("")
    try { await uploadDocument({ uid, docDef: def, file, current: stored, advisorName }) } catch (err) { setNote(err.message || "Upload failed. Try again.") } finally { setBusy("") }
  }
  const onCheck = async () => {
    setBusy("Checking…"); setNote("")
    try { await checkExisting({ uid, docId: def.id, fileUrl: fileUrl(files[0]), advisorName }) } catch (err) { setNote(err.message) } finally { setBusy("") }
  }
  return (
    <div className="mp-row" style={{ alignItems: "flex-start" }}>
      <FileText size={18} color={INK.muted} aria-hidden="true" style={{ marginTop: 2 }} />
      <div style={{ flex: 1, minWidth: 180, display: "grid", gap: 4 }}>
        <div style={{ ...TYPE.small, fontWeight: 600, color: INK.ink }}>
          {def.label.replace(" (Optional)", "")}
          <span style={{ color: INK.muted, fontWeight: 400 }}>{def.required ? "" : " · optional"}{points ? ` · ${points} points` : ""}</span>
        </div>
        {files.length > 0 && (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {files.map((f, i) => (
              <a key={i} href={fileUrl(f)} target="_blank" rel="noopener noreferrer" style={{ ...ui.quiet, fontSize: 13 }}>
                {files.length > 1 ? (i === 0 ? "Newest file" : `File ${files.length - i}`) : "View file"}<ExternalLink size={12} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
        {aiCheck && aiCheck.fileUrl === fileUrl(files[0]) && aiCheck.message && state !== "checked" && (
          <p style={{ ...TYPE.meta, fontWeight: 400, color: state === "ai-failed" ? STATUS.bad : INK.muted, margin: 0 }}>AI: {aiCheck.message}</p>
        )}
        {exp && exp.level !== "ok" && (
          <p style={{ ...TYPE.meta, color: exp.level === "expired" ? STATUS.bad : STATUS.warn, margin: 0 }}>
            {expiryText(exp)}{exp.level === "expired" ? ": upload the renewed one" : ": upload the renewed one before then"}
          </p>
        )}
        {exp && exp.level === "ok" && <p style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, margin: 0 }}>Valid until {exp.date}</p>}
        {dateField && files.length > 0 && (
          <label style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {dateField.label}
            <input type="date" defaultValue={(meta && meta[dateField.key]) || ""} onBlur={(e) => saveDate(e.target.value)} style={{ ...ui.field, padding: "4px 8px", width: "auto", minHeight: 36 }} />
          </label>
        )}
        {busy && <p role="status" style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, margin: 0 }}>{busy}</p>}
        {note && <p role="alert" style={{ ...TYPE.meta, fontWeight: 400, color: STATUS.bad, margin: 0 }}>{note}</p>}
      </div>
      {aiCheckable(def.id) && <DocState state={state} />}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {state === "waiting" && aiCheckable(def.id) && <button type="button" onClick={onCheck} disabled={!!busy} style={{ ...ui.button, padding: "7px 12px" }}><Sparkles size={15} aria-hidden="true" />Check with AI</button>}
        <label htmlFor={inputId} style={{ ...ui.button, padding: "7px 12px", opacity: busy ? 0.6 : 1, pointerEvents: busy ? "none" : "auto" }}>
          <Upload size={15} aria-hidden="true" />{files.length ? (def.multiple ? "Add" : "Replace") : "Upload"}
        </label>
        <input id={inputId} type="file" accept={def.accept} onChange={onPick} disabled={!!busy} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
      </div>
    </div>
  )
}

function QuestionnaireDialog({ uid, answers, onClose }) {
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(answers || {})))
  const [tab, setTab] = useState(QUESTIONNAIRE[0].id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const status = questionnaireStatus(draft)
  const section = QUESTIONNAIRE.find((s) => s.id === tab)
  const a = draft[tab] || {}
  const set = (id, value) => setDraft((d) => ({ ...d, [tab]: { ...(d[tab] || {}), [id]: value } }))
  const save = async (close) => {
    setBusy(true); setError("")
    try {
      await savePrivate(uid, { questionnaire: draft, questionnaireUpdatedAt: new Date().toISOString() })
      if (close) onClose()
      else {
        const i = QUESTIONNAIRE.findIndex((s) => s.id === tab)
        if (i < QUESTIONNAIRE.length - 1) setTab(QUESTIONNAIRE[i + 1].id)
      }
    } catch (e) {
      setError("Your answers weren't saved. Check your connection and try again.")
    } finally { setBusy(false) }
  }
  return (
    <Dialog title="Advisor questionnaire" onClose={busy ? () => {} : onClose} labelId="q-title" wide>
      <p style={{ ...muted, marginBottom: 12 }}>Five short sections, 5 points each. BIG reads your answers when it checks your profile. You can save and come back.</p>
      <div role="tablist" aria-label="Sections" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {status.sections.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={tab === s.id} onClick={() => setTab(s.id)}
            style={{ ...ui.button, padding: "7px 12px", fontSize: 13, background: tab === s.id ? ROLE.action : INK.card, color: tab === s.id ? "#FFFFFF" : INK.ink, borderColor: tab === s.id ? ROLE.action : INK.line }}>
            {s.done ? <CheckCircle2 size={14} aria-label="complete" /> : <Circle size={14} aria-hidden="true" />}{s.label}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gap: 14 }}>
        {section.fields.map((f) => {
          const id = `q-${tab}-${f.id}`
          const required = f.required || (f.requiredIf && Object.entries(f.requiredIf).every(([k, v]) => a[k] === v))
          if (f.type === "checkbox") {
            return (
              <label key={f.id} htmlFor={id} style={{ display: "flex", gap: 10, alignItems: "flex-start", ...TYPE.small, color: INK.ink }}>
                <input id={id} type="checkbox" checked={!!a[f.id]} onChange={(e) => set(f.id, e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />
                <span>{f.label}{required && <span aria-hidden="true"> *</span>}</span>
              </label>
            )
          }
          return (
            <label key={f.id} htmlFor={id} style={ui.label}>
              <span>{f.label}{required && <span aria-hidden="true"> *</span>}</span>
              {f.type === "select" ? (
                <select id={id} value={a[f.id] || ""} onChange={(e) => set(f.id, e.target.value)} style={ui.field} required={required}>
                  <option value="">Choose…</option>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.type === "textarea" ? (
                <textarea id={id} rows={3} value={a[f.id] || ""} maxLength={800} onChange={(e) => set(f.id, e.target.value)} style={{ ...ui.field, resize: "vertical" }} required={required} />
              ) : (
                <input id={id} type="text" value={a[f.id] || ""} maxLength={200} onChange={(e) => set(f.id, e.target.value)} style={ui.field} required={required} />
              )}
              {f.hint && <span style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>{f.hint}</span>}
            </label>
          )
        })}
      </div>
      {error && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad, marginTop: 12 }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20, flexWrap: "wrap" }}>
        <span style={{ ...muted, marginRight: "auto", alignSelf: "center" }}>{status.doneCount} of 5 sections complete · {status.points} of 25 points</span>
        <button type="button" onClick={() => save(true)} disabled={busy} style={ui.button}>Save and close</button>
        {tab !== QUESTIONNAIRE[QUESTIONNAIRE.length - 1].id && <button type="button" onClick={() => save(false)} disabled={busy} style={ui.primary}>Save and next</button>}
      </div>
    </Dialog>
  )
}

function ReferencesDialog({ uid, references, onClose }) {
  const blank = { name: "", relationship: "", email: "", phone: "" }
  const [rows, setRows] = useState(() => [0, 1].map((i) => ({ ...blank, ...((references || [])[i] || {}) })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const set = (i, k, v) => setRows((r) => r.map((row, j) => (j === i ? { ...row, [k]: v } : row)))
  const save = async () => {
    setBusy(true); setError("")
    try {
      const clean = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v || "").trim().slice(0, 200)]))).filter((r) => r.name)
      await savePrivate(uid, { references: clean, referencesUpdatedAt: new Date().toISOString() })
      onClose()
    } catch (e) {
      setError("Your references weren't saved. Check your connection and try again.")
    } finally { setBusy(false) }
  }
  return (
    <Dialog title="References" onClose={busy ? () => {} : onClose} labelId="ref-title" wide>
      <p style={{ ...muted, marginBottom: 16 }}>Two people who have seen your work, such as a former client or a board you served on. Let them know first: BIG may contact them to confirm. 5 points each.</p>
      <div className="mp-refs">
        {rows.map((r, i) => (
          <fieldset key={i} style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14, margin: 0, display: "grid", gap: 10, minWidth: 0 }}>
            <legend style={{ ...TYPE.meta, color: INK.muted, padding: "0 6px" }}>Reference {i + 1}</legend>
            {[["name", "Full name"], ["relationship", "How they know your work"], ["email", "Email"], ["phone", "Phone"]].map(([k, label]) => (
              <label key={k} style={ui.label}>{label}
                <input type={k === "email" ? "email" : k === "phone" ? "tel" : "text"} value={r[k]} onChange={(e) => set(i, k, e.target.value)} style={ui.field} autoComplete="off" />
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {error && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad, marginTop: 12 }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
        <button type="button" onClick={onClose} disabled={busy} style={ui.button}>Cancel</button>
        <button type="button" onClick={save} disabled={busy} style={ui.primary}>Save references</button>
      </div>
    </Dialog>
  )
}

/** "How SMEs and NGOs see you": only what is on file, nothing filled in. */
function Preview({ profile, name, v }) {
  const f = profile.formData || {}
  const p = f.personalProfessionalOverview || {}
  const s = f.selectionCriteria || {}
  const c = f.contactDetails || {}
  const place = [c.city, c.province, c.country].map(readable).filter(Boolean).join(", ")
  const facts = [
    ["Roles", readable(s.preferredAdvisorRole)],
    ["Helps with", readable(s.advisorySupportType || p.functionalExpertise)],
    ["Sectors", readable(p.industryExperience)],
    ["Stage", readable(s.smeStageFit)],
    ["Time", s.timeCommitment ? `${readable(s.timeCommitment)} hours a month` : ""],
    ["Fees", readable(s.compensationModel)],
  ].filter(([, val]) => val)
  return (
    <section aria-labelledby="pv-title" style={{ ...card, padding: 0, overflow: "hidden" }}>
      <div style={{ background: ROLE.surfaceDark, color: "#FFFFFF", padding: "14px 20px", display: "flex", alignItems: "center", gap: 8 }}>
        <Users size={16} aria-hidden="true" />
        <h2 id="pv-title" style={{ ...TYPE.small, fontWeight: 600, margin: 0 }}>How SMEs and NGOs see you</h2>
      </div>
      <div style={{ padding: 20, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: "50%", background: BRAND.merino, color: BRAND.oldCopper, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 18, flex: "none" }}>{initials(name)}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...TYPE.h3, color: INK.ink }}>{name}</div>
            <div style={{ ...TYPE.small, color: INK.body }}>{p.professionalHeadline || <span style={{ color: INK.muted }}>Add a headline in your profile</span>}</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {v.verified
            ? <span style={chip(STATUS.goodSoft, STATUS.good)}><ShieldCheck size={13} aria-hidden="true" />Verified by BIG</span>
            : <span style={chip()}><ShieldCheck size={13} aria-hidden="true" />Verification in progress</span>}
          {p.yearsOfExperience && <span style={chip()}>{readable(p.yearsOfExperience)} years' experience</span>}
          {place && <span style={chip()}><MapPin size={13} aria-hidden="true" />{place}</span>}
        </div>
        {p.briefBio && <p style={{ ...TYPE.small, color: INK.body, margin: 0, whiteSpace: "pre-line" }}>{p.briefBio}</p>}
        {facts.length > 0 && (
          <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px" }}>
            {facts.map(([k, val]) => (
              <React.Fragment key={k}>
                <dt style={{ ...TYPE.meta, color: INK.muted }}>{k}</dt>
                <dd style={{ ...TYPE.small, color: INK.ink, margin: 0 }}>{val}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
        <p style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400, margin: 0 }}>Your phone, email and LinkedIn are shared only once you and the SME/NGO both confirm the work. Your documents, questionnaire and references stay between you and BIG.</p>
      </div>
    </section>
  )
}

export default function AdvisorMyProfile({ onEdit }) {
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(null)
  const [userDoc, setUserDoc] = useState({})
  const [requests, setRequests] = useState([])
  const [priv, setPriv] = useState({})
  const [open, setOpen] = useState(null)

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])
  useEffect(() => {
    if (!uid) return undefined
    const offProfile = onSnapshot(doc(db, "advisorProfiles", uid), (s) => setProfile(s.exists() ? s.data() : {}), () => setProfile({}))
    const offUser = onSnapshot(doc(db, "users", uid), (s) => setUserDoc(s.exists() ? s.data() : {}), () => {})
    const offPriv = onSnapshot(privateRef(uid), (s) => setPriv(s.exists() ? s.data() : {}), () => setPriv({}))
    getDocs(query(collection(db, ADVISOR_SME_COLLECTION), where("advisorId", "==", uid)))
      .then((snap) => setRequests(snap.docs.map((d) => d.data())))
      .catch(() => setRequests([]))
    return () => { offProfile(); offUser(); offPriv() }
  }, [uid])

  // Anything private an earlier version saved on the profile moves to the private record once.
  useEffect(() => {
    if (uid && profile) makePrivate(uid, profile).catch(() => {})
  }, [uid, profile])
  const full = useMemo(() => mergePrivate(profile || {}, priv), [profile, priv])
  const v = useMemo(() => verificationScore(full, requests), [full, requests])
  const alerts = useMemo(() => documentAlerts(full), [full])
  if (!profile) return <main className="big-kit" style={{ padding: 32, fontFamily: "Inter, sans-serif", color: INK.muted }}>Loading your profile…</main>

  const name = advisorName(profile, userDoc, "Your name")
  const part = (id) => v.parts.find((p) => p.id === id)
  const prof = part("profile"), docs = part("documents"), q = part("questionnaire"), refs = part("references")
  const storedDocs = (full.formData && full.formData.requiredDocuments) || {}
  const checks = profile.bigChecks || {}

  // The next three things that raise the score most, in the order an advisor can do them.
  const next = [
    ...prof.items.filter((i) => !i.ok).map((i) => ({ text: `Complete ${i.label.toLowerCase()}`, pts: 5, go: () => onEdit(i.id) })),
    ...docs.items.filter((d) => d.state !== "checked" && d.state !== "ai-passed").map((d) => ({
      text: `${d.state === "missing" ? "Upload your" : d.state === "ai-failed" ? "Upload a clearer" : d.state === "expired" ? "Upload your renewed" : "Check with AI: your"} ${docWord(d.id, d.label)}`,
      pts: d.points, go: () => document.getElementById("doc-title")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    })),
    ...q.items.filter((s) => !s.done).map((s) => ({ text: `Questionnaire: ${s.label.toLowerCase()}`, pts: 5, go: () => setOpen("questionnaire") })),
    ...(refs.refs < 2 ? [{ text: `Add ${refs.refs ? "one more reference" : "two references"}`, pts: (2 - refs.refs) * 5, go: () => setOpen("references") }] : []),
  ].sort((a, b) => b.pts - a.pts).slice(0, 3)
  const waiting = docs.items.filter((d) => d.state === "waiting")


  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`.mp-grid{display:grid;gap:20px;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:start}.mp-col{display:grid;gap:20px;min-width:0}.mp-score{display:flex;gap:24px;align-items:center;flex-wrap:wrap}.mp-parts{display:grid;gap:12px;flex:1;min-width:220px}.mp-refs{display:grid;gap:14px;grid-template-columns:1fr 1fr}.mp-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid ${INK.line}}@media(max-width:1000px){.mp-grid{grid-template-columns:1fr}.mp-preview{order:-1}}@media(max-width:560px){.mp-refs{grid-template-columns:1fr}}`}</style>

      <header style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 20 }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Profile</h1>
          <p style={{ ...TYPE.body, color: INK.body, margin: "4px 0 0" }}>What SMEs and NGOs see, and how close you are to being Verified by BIG.</p>
        </div>
        <button type="button" onClick={() => onEdit("personalProfessionalOverview")} style={ui.button}><Pencil size={16} aria-hidden="true" />Edit profile</button>
      </header>

      <div className="mp-grid">
        <div className="mp-col">
          {alerts.length > 0 && (
            <section aria-labelledby="al-title" role="status" style={{ ...card, borderColor: alerts.some((a) => a.level === "expired") ? STATUS.bad : STATUS.warn, background: alerts.some((a) => a.level === "expired") ? STATUS.badSoft : STATUS.warnSoft }}>
              <h2 id="al-title" style={{ ...h2, display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}><AlertTriangle size={18} aria-hidden="true" />Documents need renewing</h2>
              {alerts.map((a) => (
                <p key={a.docId} style={{ ...TYPE.small, color: INK.ink, margin: "4px 0 0" }}><strong>{a.label}:</strong> {a.text}</p>
              ))}
              <p style={{ ...muted, marginTop: 8 }}>An expired document stops counting towards your score. If that takes you under {VERIFIED_AT}, your Verified badge waits until you upload the renewed one.</p>
            </section>
          )}
          <section aria-labelledby="vs-title" style={card}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
              <h2 id="vs-title" style={{ ...h2, flex: 1 }}>Verification score</h2>
              {v.approval === "approved" && <span style={chip(STATUS.goodSoft, STATUS.good)}><BadgeCheck size={14} aria-hidden="true" />Verified by BIG</span>}
              {v.approval === "pending" && <span style={chip(STATUS.warnSoft, STATUS.warn)}><Clock size={14} aria-hidden="true" />Waiting for BIG approval</span>}
              {v.approval === "rejected" && <span style={chip(STATUS.badSoft, STATUS.bad)}>Not approved yet</span>}
              {v.approval === "renewal" && <span style={chip(STATUS.warnSoft, STATUS.warn)}><Clock size={14} aria-hidden="true" />Renewal needed</span>}
              {v.approval === "not-ready" && <span style={chip()}>{v.toVerified} points to go</span>}
            </div>
            <div className="mp-score">
              <ScoreRing score={v.score} />
              <div className="mp-parts">
                {v.parts.map((p) => (
                  <div key={p.id} style={{ display: "grid", gap: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, ...TYPE.small, color: INK.ink }}>
                      <span>{p.label}</span><span style={{ fontWeight: 600 }}>{p.points} / {p.max}</span>
                    </div>
                    <Bar points={p.points} max={p.max} />
                  </div>
                ))}
              </div>
            </div>
            <p style={{ ...muted, marginTop: 14 }}>At {VERIFIED_AT} a BIG person reviews your profile and approves the Verified badge. SMEs and NGOs see the badge, not your score.{waiting.length ? ` ${waiting.length} ${waiting.length === 1 ? "document hasn't" : "documents haven't"} been checked yet.` : ""}</p>
            {v.approval === "rejected" && profile.bigApproval && profile.bigApproval.note && (
              <p role="note" style={{ ...TYPE.small, color: STATUS.bad, background: STATUS.badSoft, borderRadius: RADIUS.control, padding: "8px 12px", margin: "10px 0 0" }}>BIG: {profile.bigApproval.note}</p>
            )}
            {next.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h3 style={{ ...TYPE.meta, color: INK.muted, textTransform: "uppercase", letterSpacing: "0.04em", margin: "0 0 4px" }}>Next steps</h3>
                {next.map((n) => (
                  <div key={n.text} className="mp-row">
                    <Circle size={16} color={INK.muted} aria-hidden="true" />
                    <span style={{ ...TYPE.small, color: INK.ink, flex: 1, minWidth: 160 }}>{n.text}</span>
                    <span style={chip()}>+{n.pts}</span>
                    <button type="button" onClick={n.go} style={{ ...ui.quiet, minHeight: 44 }}>Do this</button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="doc-title" style={card}>
            <h2 id="doc-title" style={{ ...h2, marginBottom: 4 }}>Documents</h2>
            <p style={muted}>Private to you and BIG. Each ID, CV and certificate is checked by AI as you upload it and counts straight away. A BIG person reviews everything before you're Verified.</p>
            {documentsList.map((d) => (
              <DocumentRow key={d.id} uid={uid} def={d} stored={storedDocs[d.id]} aiCheck={(full.aiChecks || {})[d.id]} bigCheck={checks[d.id]} meta={(full.documentMeta || {})[d.id]} advisorName={name} />
            ))}
          </section>

          <section aria-labelledby="qr-title" style={card}>
            <h2 id="qr-title" style={{ ...h2, marginBottom: 4 }}>Questionnaire and references</h2>
            <p style={muted}>How you work, your ethics and fees, and people who can vouch for you. Private to you and BIG.</p>
            <div className="mp-row">
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ ...TYPE.small, fontWeight: 600, color: INK.ink }}>Advisor questionnaire</div>
                <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>{q.items.filter((s) => s.done).length} of 5 sections · {q.points} of 25 points</div>
              </div>
              <button type="button" onClick={() => setOpen("questionnaire")} style={q.points ? ui.button : ui.primary}>{q.points ? "Continue" : "Start"}</button>
            </div>
            <div className="mp-row">
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ ...TYPE.small, fontWeight: 600, color: INK.ink }}>References</div>
                <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>{refs.refs ? `${refs.refs} of 2 added · ${refs.refsConfirmed} confirmed by BIG` : "None yet"} · 5 points each once BIG confirms them</div>
              </div>
              <button type="button" onClick={() => setOpen("references")} style={ui.button}>{refs.refs ? "Edit" : "Add"}</button>
            </div>
            <div className="mp-row">
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ ...TYPE.small, fontWeight: 600, color: INK.ink }}>Track record on BIG</div>
                <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>{refs.engagements} {refs.engagements === 1 ? "engagement" : "engagements"} · 5 points each, up to 10</div>
              </div>
            </div>
          </section>

          <section aria-labelledby="sec-title" style={card}>
            <h2 id="sec-title" style={{ ...h2, marginBottom: 4 }}>Profile sections</h2>
            {prof.items.map((i) => (
              <div key={i.id} className="mp-row">
                {i.ok ? <CheckCircle2 size={18} color={STATUS.good} aria-label="complete" /> : <Circle size={18} color={INK.muted} aria-label="not complete" />}
                <span style={{ ...TYPE.small, color: INK.ink, flex: 1 }}>{i.label}</span>
                <button type="button" onClick={() => onEdit(i.id)} style={{ ...ui.quiet, minHeight: 44 }}>Edit</button>
              </div>
            ))}
          </section>
        </div>

        <div className="mp-col mp-preview">
          <Preview profile={profile} name={name} v={v} />
        </div>
      </div>

      {open === "questionnaire" && <QuestionnaireDialog uid={uid} answers={full.questionnaire} onClose={() => setOpen(null)} />}
      {open === "references" && <ReferencesDialog uid={uid} references={full.references} onClose={() => setOpen(null)} />}
    </main>
  )
}
