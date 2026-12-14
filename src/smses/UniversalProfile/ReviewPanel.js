/* Review and sign-off: what is still missing before you submit (upgrade, 14 Dec 2026).
   Lists missing required fields, missing evidence and sections that need review.
   The declarations below it stay separate and are ticked by the person signing. */
import { AlertCircle, CheckCircle2, ChevronRight } from "lucide-react"
import { sectionCompletion, sectionStatus } from "./profileCompletion"

const EVIDENCE = [
  { key: "registrationCertificate", label: "Company registration certificate" },
  { key: "certifiedIds", label: "Certified IDs of directors" },
  { key: "taxClearanceCert", label: "Tax clearance certificate", sme: true },
  { key: "proofOfAddress", label: "Proof of address" },
  { key: "bbbeeCert", label: "B-BBEE certificate or affidavit", sme: true },
]
const has = (v) => (Array.isArray(v) ? v.some(Boolean) : typeof v === "string" ? v.trim() !== "" : Boolean(v))

export default function ReviewPanel({ sections: allSections = [], allFormData = {}, completedSections = {}, isNGO = false, onOpen }) {
  const sections = allSections.filter((s) => !["instructions", "documents", "declarationConsent"].includes(s.id))
  const gaps = []
  const review = []
  sections.forEach((s) => {
    const c = sectionCompletion(s.id, allFormData, isNGO)
    if (!c) return
    const label = s.label.replace(/\n/g, " ")
    if (c.missing.length) gaps.push({ id: s.id, label, items: c.missing })
    if (sectionStatus(c, completedSections[s.id]) === "Needs review") review.push({ id: s.id, label })
  })
  const docs = allFormData.documents || {}
  const evidence = EVIDENCE.filter((e) => !(e.sme && isNGO)).filter((e) => !has(docs[e.key]) && !has(docs[`${e.key}_multiple`]))
  const clear = !gaps.length && !evidence.length

  const box = { background: "#FFFFFF", border: "1px solid #E4E4E4", borderRadius: 14, padding: "16px 18px" }
  const link = { border: 0, background: "none", color: "#754A2D", fontWeight: 600, fontSize: 13.5, cursor: "pointer", padding: 0, minHeight: 28, display: "inline-flex", alignItems: "center", gap: 2, fontFamily: "inherit" }

  return (
    <section aria-labelledby="up-review-h" style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
      <div style={{ ...box, borderLeft: `4px solid ${clear ? "#2E7D5B" : "#B86E00"}`, display: "flex", gap: 10, alignItems: "flex-start" }}>
        {clear ? <CheckCircle2 size={20} color="#2E7D5B" aria-hidden="true" /> : <AlertCircle size={20} color="#B86E00" aria-hidden="true" />}
        <div>
          <h3 id="up-review-h" className="up-plain" style={{ margin: 0, fontSize: 17, paddingLeft: 0 }}>{clear ? "Your profile is ready to submit" : "Before you submit"}</h3>
          <p style={{ margin: "4px 0 0", fontSize: 14, color: "#372C27" }}>
            {clear
              ? "Every required field that applies to you is filled in and the key documents are in My Documents."
              : "You can submit now and finish later, but buyers and funders see a fuller profile first. Here is what is still missing."}
          </p>
        </div>
      </div>

      {gaps.length > 0 && (
        <div style={box}>
          <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>Missing required fields</h4>
          {gaps.map((g) => (
            <div key={g.id} style={{ padding: "8px 0", borderTop: "1px solid #F0EEEA", display: "flex", flexWrap: "wrap", gap: "4px 12px", alignItems: "baseline" }}>
              <strong style={{ fontSize: 14, minWidth: 180 }}>{g.label}</strong>
              <span style={{ flex: "1 1 220px", fontSize: 13.5, color: "#372C27" }}>{g.items.join(", ")}</span>
              {onOpen && <button type="button" style={link} onClick={() => onOpen(g.id)}>Fix <ChevronRight size={14} aria-hidden="true" /></button>}
            </div>
          ))}
        </div>
      )}

      {evidence.length > 0 && (
        <div style={box}>
          <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>Missing evidence</h4>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: "#372C27" }}>
            {evidence.map((e) => <li key={e.key} style={{ padding: "2px 0" }}>{e.label}</li>)}
          </ul>
          <a href="/my-documents" style={{ ...link, marginTop: 8, textDecoration: "none" }}>Add them in My Documents <ChevronRight size={14} aria-hidden="true" /></a>
        </div>
      )}

      {review.length > 0 && (
        <div style={box}>
          <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>Sections that need review</h4>
          <p style={{ margin: "0 0 6px", fontSize: 13.5, color: "#6B6B6B" }}>Marked complete earlier, but a required field is now empty.</p>
          {review.map((r) => (
            <button key={r.id} type="button" style={{ ...link, display: "flex" }} onClick={() => onOpen?.(r.id)}>{r.label} <ChevronRight size={14} aria-hidden="true" /></button>
          ))}
        </div>
      )}
    </section>
  )
}
