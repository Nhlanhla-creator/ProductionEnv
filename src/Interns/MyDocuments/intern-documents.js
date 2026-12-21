/**
 * My Documents for interns (intern round, 21 Dec 2026). One list, the same one the profile uses, with a status
 * that agrees everywhere: on file, needed now, needed later (at application or once placed), or optional.
 * Filter by status and type, search, and upload or replace in place.
 */
import React, { useEffect, useMemo, useRef, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore"
import { getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage"
import { BookOpen, Briefcase, CheckCircle2, FileText, IdCard, Landmark, Search, Upload } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { DOCUMENTS, statusOf } from "../internModel"

const MAX = 10 * 1024 * 1024
const ACCEPT = ".pdf,.doc,.docx,.jpg,.jpeg,.png"
const TYPES = [
  { id: "Application", icon: Briefcase, colour: ACCENTS.teal },
  { id: "Studies", icon: BookOpen, colour: ACCENTS.violet },
  { id: "Identity", icon: IdCard, colour: ACCENTS.petrol },
  { id: "Placement", icon: Landmark, colour: ACCENTS.copper },
]
const typeOf = (id) => TYPES.find((t) => t.id === id) || TYPES[0]

export const filesOf = (data, id) => {
  const a = data?.requiredDocuments?.[id]
  if (Array.isArray(a) && a.length) return a
  const b = data?.formData?.requiredDocuments?.[id]
  return Array.isArray(b) ? b : []
}

const when = (f) => {
  const d = new Date(f?.uploadedAt || 0)
  return Number.isNaN(d.getTime()) || !f?.uploadedAt ? "" : d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })
}

export default function InternDocuments({ embedded = false, excludeTypes = [], onSaved }) {
  const [uid, setUid] = useState(null)
  const [data, setData] = useState(undefined)
  const [status, setStatus] = useState("all")
  const [type, setType] = useState("all")
  const [q, setQ] = useState("")
  const [busy, setBusy] = useState("")
  const [note, setNote] = useState("")
  const pick = useRef({})
  const Wrap = embedded ? "div" : "main"

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])
  useEffect(() => {
    if (!uid) return
    getDoc(doc(db, "internProfiles", uid)).then((s) => setData(s.exists() ? s.data() : {}), () => setData({}))
  }, [uid])

  const rows = useMemo(() => DOCUMENTS.filter((d) => !excludeTypes.includes(d.type)).map((d) => { const files = filesOf(data, d.id); return { ...d, files, st: statusOf(d, files) } }), [data, excludeTypes.join()])
  const onFile = rows.filter((r) => r.st.id === "onfile").length
  const neededNow = rows.filter((r) => r.st.id === "needed").length
  const shown = rows.filter((r) =>
    (status === "all" || (status === "onfile" ? r.st.id === "onfile" : r.st.id !== "onfile")) &&
    (type === "all" || r.type === type) &&
    r.label.toLowerCase().includes(q.trim().toLowerCase()))

  const upload = async (d, file) => {
    if (!uid || !file) return
    if (file.size > MAX) { setNote(`${file.name} is bigger than 10 MB. Please choose a smaller file.`); return }
    setBusy(d.id); setNote("")
    try {
      const path = `internProfiles/${uid}/documents/${d.id}/${Date.now()}_${file.name.replace(/[^\w.\-]+/g, "_")}`
      const r = ref(getStorage(), path)
      await uploadBytes(r, file)
      const url = await getDownloadURL(r)
      const entry = { name: file.name, type: file.type, url, uploadedAt: new Date().toISOString() }
      const files = d.id === "references" ? [...filesOf(data, d.id), entry] : [entry]
      await updateDoc(doc(db, "internProfiles", uid), {
        [`requiredDocuments.${d.id}`]: files,
        [`requiredDocuments.${d.id}Url`]: files[0].url,
        [`formData.requiredDocuments.${d.id}`]: files,
        [`formData.requiredDocuments.${d.id}Url`]: files[0].url,
        lastUpdated: serverTimestamp(),
      })
      setData((x) => ({ ...x, requiredDocuments: { ...(x?.requiredDocuments || {}), [d.id]: files }, formData: { ...(x?.formData || {}), requiredDocuments: { ...(x?.formData?.requiredDocuments || {}), [d.id]: files } } }))
      if (onSaved) onSaved(d.id, files)
      setNote(`${d.label} saved.`)
    } catch (e) {
      setNote(`${d.label} couldn't be saved. Check your connection and try again.`)
    } finally {
      setBusy("")
    }
  }

  const tab = (on) => ({ ...ui.button, minHeight: 40, padding: "6px 14px", borderRadius: RADIUS.pill, background: on ? INK.ink : INK.card, color: on ? "#fff" : INK.ink, borderColor: on ? INK.ink : INK.line })
  return (
    <Wrap style={embedded ? { fontFamily: "Inter, sans-serif" } : { background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif" }}>
      {!embedded && <style>{KIT_CSS}</style>}
      {!embedded && <header style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ flex: "1 1 260px" }}>
          <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Documents</h1>
          <p style={{ margin: "4px 0 0", color: INK.body }}>Upload once. You choose which ones each host sees when you apply.</p>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <Stat n={`${onFile}/${rows.length}`} label="On file" colour={STATUS.good} />
          <Stat n={neededNow} label="Needed now" colour={neededNow ? STATUS.warn : STATUS.good} />
        </div>
      </header>}

      <div role="group" aria-label="Filter documents" style={{ ...ui.card, padding: 12, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        {[["all", "All"], ["onfile", "On file"], ["missing", "Still to add"]].map(([id, l]) => <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)} style={tab(status === id)}>{l}</button>)}
        <span aria-hidden="true" style={{ width: 1, height: 28, background: INK.line, margin: "0 4px" }} />
        <button type="button" aria-pressed={type === "all"} onClick={() => setType("all")} style={tab(type === "all")}>Every type</button>
        {TYPES.filter((t) => !excludeTypes.includes(t.id)).map((t) => <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)} style={tab(type === t.id)}><t.icon size={14} aria-hidden="true" /> {t.id}</button>)}
        <label style={{ flex: "1 1 180px", position: "relative" }}>
          <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Search documents</span>
          <Search size={15} aria-hidden="true" style={{ position: "absolute", left: 10, top: 12, color: INK.muted }} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" style={{ ...ui.field, paddingLeft: 32, minHeight: 40 }} />
        </label>
      </div>

      {note && <div role="status" style={{ background: STATUS.infoSoft, color: INK.ink, borderRadius: RADIUS.control, padding: "10px 14px", marginBottom: 12, fontSize: 14 }}>{note}</div>}
      {data === undefined && <p role="status" style={{ color: INK.muted }}>Loading your documents…</p>}

      {data !== undefined && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
          {shown.map((r) => {
            const t = typeOf(r.type)
            const f = r.files[0]
            return (
              <li key={r.id} style={{ ...ui.card, padding: 16, display: "grid", gap: 12, borderTop: `4px solid ${r.st.id === "onfile" ? STATUS.good : t.colour}` }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: RADIUS.control, background: `${t.colour}1A`, color: t.colour, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><t.icon size={18} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h2 style={{ ...TYPE.h3, fontSize: 16, margin: 0, color: INK.ink }}>{r.label}</h2>
                    <div style={{ fontSize: 12, color: INK.muted }}>{r.type}</div>
                  </div>
                  <span style={{ background: r.st.bg, color: r.st.fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>{r.st.label}</span>
                </div>
                {f ? (
                  <a href={f.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", gap: 8, alignItems: "center", color: INK.ink, fontSize: 14, textDecoration: "none", minHeight: 32, overflowWrap: "anywhere" }}>
                    <FileText size={16} aria-hidden="true" color={INK.muted} /> {f.name || "Open file"}{r.files.length > 1 ? ` and ${r.files.length - 1} more` : ""}
                    <span style={{ marginLeft: "auto", fontSize: 12, color: INK.muted, whiteSpace: "nowrap" }}>{when(f)}</span>
                  </a>
                ) : <p style={{ margin: 0, fontSize: 14, color: INK.muted }}>{r.need === "once placed" ? "Only needed once a placement is confirmed, for your stipend." : r.need === "at application" ? "Only shared with a host when you apply." : "Not uploaded yet."}</p>}
                <input ref={(el) => { pick.current[r.id] = el }} type="file" accept={ACCEPT} hidden onChange={(e) => { upload(r, e.target.files?.[0]); e.target.value = "" }} />
                <button type="button" disabled={busy === r.id} onClick={() => pick.current[r.id]?.click()} style={{ ...(f ? ui.button : ui.primary), minHeight: 44, opacity: busy === r.id ? 0.7 : 1 }}>
                  {busy === r.id ? "Uploading…" : f ? (r.id === "references" ? <><Upload size={15} aria-hidden="true" /> Add another</> : <><Upload size={15} aria-hidden="true" /> Replace</>) : <><Upload size={15} aria-hidden="true" /> Upload</>}
                </button>
              </li>
            )
          })}
          {!shown.length && <li style={{ color: INK.muted, fontSize: 14, display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={16} aria-hidden="true" /> Nothing matches these filters.</li>}
        </ul>
      )}
      <p style={{ marginTop: 16, fontSize: 13, color: INK.muted }}>PDF, Word or an image, up to 10 MB each.</p>
    </Wrap>
  )
}

function Stat({ n, label, colour }) {
  return (
    <div style={{ ...ui.card, padding: "10px 16px", minWidth: 110, borderLeft: `4px solid ${colour}` }}>
      <div style={{ fontSize: 24, fontWeight: 700, color: INK.ink }}>{n}</div>
      <div style={{ fontSize: 13, color: INK.body }}>{label}</div>
    </div>
  )
}
