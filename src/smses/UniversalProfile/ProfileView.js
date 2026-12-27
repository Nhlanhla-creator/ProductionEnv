/**
 * My Profile once it is submitted (design approved 27 Dec 2026): a cover, what the organisation does, who it works
 * with, its people and its compliance, then everything on file. "The version you send" is exactly what the Company
 * Profile download and Print contain. It isn't a privacy setting: what others can open on BIG is decided elsewhere.
 */
import React, { useEffect, useRef, useState } from "react"
import { Check, CircleAlert, Download, Lock, PenLine, Printer, X } from "lucide-react"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import ProfileSummary from "./ProfileSummary"
import { ownerExtras, sharedProfile } from "./profileViewModel"

const CSS = `${KIT_CSS}
.pv{display:grid;gap:18px;font-family:Inter,system-ui,sans-serif;color:${INK.ink};max-width:1180px;margin:0 auto}
.pv-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:14px 18px}
.pv-three{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:14px}
.pv-two{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px 20px}
.pv-acts{display:flex;flex-wrap:wrap;gap:10px}
@media(max-width:620px){.pv-acts{width:100%}.pv-acts>*{flex:1 1 130px}.pv-seg{width:100%}.pv-seg>*{flex:1}}`
const TOPS = [ACCENTS.sienna, ACCENTS.petrol, ACCENTS.olive, ACCENTS.violet, ACCENTS.copper, ACCENTS.teal]
const wrap = { overflowWrap: "anywhere" }
const tall = { minHeight: 44, boxSizing: "border-box" }
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()

function Part({ title, aside, children }) {
  return (
    <section aria-label={title} style={{ ...ui.card, borderRadius: 16, padding: 22, minWidth: 0, ...wrap }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}><h2 style={{ ...TYPE.h3, fontSize: 20, margin: 0, flex: 1 }}>{title}</h2>{aside}</div>
      {children}
    </section>
  )
}
const NotSent = ({ children = "Not in the version you send" }) => <span style={{ display: "inline-flex", gap: 6, alignItems: "center", background: ROLE.tagBg, color: INK.body, borderRadius: RADIUS.pill, padding: "4px 12px", fontSize: 13, fontWeight: 600 }}><Lock size={14} aria-hidden="true" />{children}</span>
const Add = ({ children, onEdit }) => <p style={{ margin: 0, fontSize: 14, color: INK.body }}>{children}{onEdit && <> <button type="button" onClick={onEdit} style={{ ...ui.quiet, minHeight: 44 }}>Add it now</button></>}</p>

function Turnover({ rows }) {
  const top = Math.max(...rows.map((r) => r.value))
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12, maxWidth: 620 }}>
      {rows.map((r, i) => (
        <li key={r.label} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 14px" }}>
          <span style={{ width: 80, fontSize: 14, color: INK.body }}>{r.label}</span>
          <span aria-hidden="true" style={{ flex: "1 1 120px" }}><span style={{ display: "block", height: 28, borderRadius: 6, width: `${Math.max(4, (r.value / top) * 100)}%`, background: i === rows.length - 1 ? ACCENTS.teal : BRAND.heatheredGrey }} /></span>
          <b style={{ fontSize: 16 }}>{r.text}</b>
        </li>
      ))}
    </ul>
  )
}

function OutputDialog({ choices, onOutput, busy, onClose, returnTo }) {
  const [kind, setKind] = useState(choices[0].kind)
  const box = useRef(null)
  useEffect(() => {
    const back = returnTo.current
    box.current?.querySelector("input")?.focus()
    return () => back?.focus()
  }, [returnTo])
  const keys = (e) => {
    if (e.key === "Escape") onClose()
    if (e.key !== "Tab") return
    const all = [...box.current.querySelectorAll("button:not(:disabled),input:checked")]
    if (e.shiftKey ? document.activeElement === all[0] : document.activeElement === all[all.length - 1]) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus() }
  }
  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }} style={{ position: "fixed", inset: 0, zIndex: 2500, background: "rgba(28,28,28,.6)", display: "grid", placeItems: "center", padding: 16, overflowY: "auto" }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="pv-out" onKeyDown={keys} style={{ background: "#fff", borderRadius: 20, padding: "clamp(18px,4vw,28px)", width: "100%", maxWidth: 520, boxSizing: "border-box", display: "grid", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center" }}><h2 id="pv-out" style={{ ...TYPE.h2, margin: 0, flex: 1 }}>Download or print</h2><button type="button" aria-label="Close" onClick={onClose} style={{ ...ui.quiet, width: 44, height: 44, justifyContent: "center" }}><X size={20} aria-hidden="true" /></button></div>
        <fieldset style={{ border: 0, margin: 0, padding: 0, display: "grid", gap: 10 }}>
          <legend style={{ padding: 0, marginBottom: 10, fontSize: 15, color: INK.body }}>Choose what to use</legend>
          {choices.map((c) => (
            <label key={c.kind} style={{ display: "flex", gap: 14, alignItems: "center", border: `2px solid ${kind === c.kind ? BRAND.birch : INK.line}`, borderRadius: RADIUS.card, padding: 14, cursor: "pointer" }}>
              <input type="radio" name="profile-output" checked={kind === c.kind} onChange={() => setKind(c.kind)} style={{ width: 22, height: 22, margin: 0, flex: "none", accentColor: BRAND.birch }} />
              <span><b style={{ display: "block", fontSize: 16, fontWeight: 600 }}>{c.title}</b><span style={{ fontSize: 14, lineHeight: 1.4, color: INK.body }}>{c.text}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="pv-acts">
          <button type="button" disabled={!!busy} onClick={() => onOutput(kind)} style={{ ...ui.primary, ...tall, flex: 1 }}><Download size={17} aria-hidden="true" />{busy ? "Preparing…" : "Download PDF"}</button>
          <button type="button" disabled={!!busy} onClick={() => onOutput(kind, true)} style={{ ...ui.button, ...tall, flex: 1 }}><Printer size={17} aria-hidden="true" />Print</button>
          {kind === "registersPdf" && <button type="button" disabled={!!busy} onClick={() => onOutput("registersXlsx")} style={{ ...ui.button, ...tall, flex: 1 }}>Download Excel</button>}
        </div>
      </div>
    </div>
  )
}

/** `owner`: may download everything. `external`: a funder or facilitator looking in, who sees one view. */
export default function ProfileView({ data, isNGO, onEdit, visibleSections = null, owner = false, external = false, onOutput, busy, note }) {
  const [sending, setSending] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const opener = useRef(null)
  const p = sharedProfile(data, isNGO)
  const all = ownerExtras(data, isNGO)
  const sees = (id) => !Array.isArray(visibleSections) || visibleSections.includes(id)
  const mine = !sending
  const clients = mine ? all.clients : p.clients.map((name) => ({ name, shared: true }))
  const docs = mine ? all.compliance : p.compliance
  const unnamed = all.clients.filter((c) => !c.shared).length
  const kind = isNGO ? "Organisation profile" : "Company profile"
  const choices = [
    { kind: "companyProfile", title: kind, text: isNGO ? "For funders and partners. Leaves out money, ID numbers and personal details" : "For customers and partners. Leaves out money, ID numbers and personal details" },
    owner && { kind: "fullProfile", title: "Full profile", text: "Everything you filled in. For your own records" },
    owner && !isNGO && { kind: "registersPdf", title: "Company registers", text: "Directors and shareholders. PDF or Excel" },
  ].filter(Boolean)

  return (
    <div className="pv big-kit">
      <style>{CSS}</style>
      <header style={{ background: BRAND.birch, color: "#fff", borderRadius: 20, overflow: "hidden" }}>
        <div style={{ padding: "clamp(20px,3vw,34px)", display: "flex", flexWrap: "wrap", gap: 22, alignItems: "center" }}>
          <span style={{ flex: "none", width: 96, height: 96, borderRadius: 20, background: "#fff", display: "grid", placeItems: "center", overflow: "hidden" }}>
            {p.logo ? <img src={p.logo} alt={`${p.name} logo`} style={{ maxWidth: "84%", maxHeight: "84%", objectFit: "contain" }} /> : <span aria-hidden="true" style={{ fontSize: 28, fontWeight: 700, color: BRAND.oldCopper }}>{initials(p.name)}</span>}
          </span>
          <div style={{ flex: "1 1 260px", minWidth: 0, ...wrap }}>
            <h1 style={{ margin: 0, fontSize: "clamp(26px,4vw,36px)", lineHeight: 1.15, fontWeight: 700, letterSpacing: "-0.02em", color: "#fff" }}>{p.name}</h1>
            {p.about && <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: 1.5, color: "#F1F1F1", maxWidth: 640 }}>{p.about}</p>}
          </div>
          <div className="pv-acts">
            {onOutput && !external && <button type="button" ref={opener} onClick={() => setChoosing(true)} style={{ ...ui.button, ...tall, background: BRAND.merino, borderColor: BRAND.merino, color: BRAND.birch }}><Download size={17} aria-hidden="true" />Download or print</button>}
            {onEdit && <button type="button" onClick={onEdit} style={{ ...ui.button, ...tall, background: "transparent", borderColor: BRAND.heatheredGrey, color: "#fff" }}><PenLine size={16} aria-hidden="true" />Edit</button>}
          </div>
        </div>
        {p.facts.length > 0 && (
          <dl className="pv-facts" style={{ margin: 0, padding: "16px clamp(20px,3vw,34px)", background: ROLE.actionHover }}>
            {p.facts.map((f) => <div key={f.label} style={wrap}><dt style={{ fontSize: 13, color: "#F1F1F1" }}>{f.label}</dt><dd style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 600 }}>{f.value}</dd></div>)}
          </dl>
        )}
      </header>

      {!external && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 14px", alignItems: "center" }}>
          <div role="group" aria-label="Show" className="pv-seg" style={{ display: "flex", background: INK.line, borderRadius: RADIUS.card, padding: 4, boxSizing: "border-box" }}>
            {[["Everything", false], ["The version you send", true]].map(([label, on]) => <button key={label} type="button" aria-pressed={sending === on} onClick={() => setSending(on)} style={{ minHeight: 44, padding: "0 16px", border: 0, borderRadius: 9, background: sending === on ? "#fff" : "transparent", color: INK.ink, fontFamily: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>{label}</button>)}
          </div>
          <span style={{ flex: "1 1 260px", fontSize: 14, color: INK.body }}>{sending ? `This is your ${kind.toLowerCase()}, as it downloads and prints. Funders and buyers on BIG may be able to open more than this.` : "Everything on file, including what you don't send."}</span>
        </div>
      )}
      {note && <div role="status" style={{ background: note.tone === "bad" ? STATUS.badSoft : STATUS.infoSoft, borderRadius: RADIUS.control, padding: "12px 14px", fontSize: 14 }}>{note.text}</div>}

      {sees("productsServices") && (p.offerings.length > 0 || mine) && (
        <Part title={isNGO ? "Programmes and services" : "What we do"}>
          {p.offerings.length ? (
            <div className="pv-three">
              {p.offerings.map((o, i) => <div key={`${o.name}-${i}`} style={{ borderRadius: RADIUS.card, background: INK.canvas, borderTop: `6px solid ${TOPS[i % TOPS.length]}`, padding: 16 }}><h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{o.name}</h3>{o.text && <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.45, color: INK.body }}>{o.text}</p>}</div>)}
            </div>
          ) : <Add onEdit={onEdit}>{isNGO ? "No programmes or services yet." : "No products or services yet."}</Add>}
        </Part>
      )}

      {sees("productsServices") && (clients.length > 0 || p.audience) && (
        <Part title={isNGO ? "Who we serve and work with" : "Who we work with"}>
          {clients.length > 0 && <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 10 }}>{clients.map((c, i) => <li key={`${c.name}-${i}`} style={{ display: "inline-flex", gap: 8, alignItems: "center", border: `1px solid ${INK.line}`, borderRadius: 10, padding: "11px 15px", fontSize: 15, fontWeight: 600 }}>{!c.shared && !external && <Lock size={14} color={INK.muted} aria-label="Not in the version you send" />}{c.name}</li>)}</ul>}
          {p.audience && <p style={{ margin: clients.length ? "14px 0 0" : 0, fontSize: 14, lineHeight: 1.5, color: INK.body }}>{p.audience}</p>}
          {unnamed > 0 && !external && mine && <p style={{ margin: "12px 0 0", fontSize: 13, color: INK.muted }}>Names with a lock aren't in the version you send. To include one, set its reference consent to "May contact".</p>}
        </Part>
      )}

      {sees("ownershipManagement") && p.people.length > 0 && (
        <Part title="Leadership">
          <div className="pv-two">{p.people.map((x, i) => <div key={x.name} style={{ display: "flex", gap: 12, alignItems: "center" }}><span aria-hidden="true" style={{ flex: "none", width: 50, height: 50, borderRadius: RADIUS.card, background: TOPS[(i + 3) % TOPS.length], color: "#fff", display: "grid", placeItems: "center", fontWeight: 700 }}>{initials(x.name)}</span><div style={{ minWidth: 0 }}><b style={{ fontSize: 15, fontWeight: 600 }}>{x.name}</b><div style={{ fontSize: 14, color: INK.body }}>{x.role}</div></div></div>)}</div>
        </Part>
      )}

      {sees("legalCompliance") && (docs.length > 0 || p.accreditations.length > 0 || mine) && (
        <Part title="Compliance" aside={!external && <a href="/my-documents" style={{ ...ui.quiet, minHeight: 44 }}>My Documents</a>}>
          {docs.length > 0 && <ul className="pv-two" style={{ listStyle: "none", margin: 0, padding: 0 }}>{docs.map((d) => {
            const late = d.state === "soon" || d.state === "expired", tone = d.state === "expired" ? STATUS.bad : late ? STATUS.warn : STATUS.good
            return <li key={d.label} style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 44 }}><span aria-hidden="true" style={{ flex: "none", width: 26, height: 26, borderRadius: "50%", background: tone, color: "#fff", display: "grid", placeItems: "center" }}>{late ? <CircleAlert size={17} /> : <Check size={16} strokeWidth={3} />}</span><div><b style={{ fontSize: 15, fontWeight: 600 }}>{d.label}</b><div style={{ fontSize: 13, color: d.state === "expired" ? STATUS.bad : late ? "#8A5300" : INK.body }}>{d.text}{d.state === "expired" ? ". Not in the version you send" : ""}</div></div></li>
          })}</ul>}
          {p.accreditations.length > 0 && <p style={{ margin: docs.length ? "14px 0 0" : 0, fontSize: 14, color: INK.body }}>Accreditations: {p.accreditations.join(", ")}</p>}
          {!docs.length && !p.accreditations.length && <p style={{ margin: 0, fontSize: 14, color: INK.body }}>No compliance documents on file yet.</p>}
        </Part>
      )}

      {sees("contactDetails") && p.contact.length > 0 && (
        <Part title="Contact"><dl className="pv-two" style={{ margin: 0 }}>{p.contact.map(([k, v]) => <div key={k}><dt style={{ fontSize: 13, color: INK.muted }}>{k}</dt><dd style={{ margin: "2px 0 0", fontSize: 15 }}>{v}</dd></div>)}</dl></Part>
      )}

      {mine && sees("financialOverview") && all.turnover.length > 0 && <Part title={isNGO ? "Income" : "Turnover"} aside={!external && <NotSent />}><Turnover rows={all.turnover} /></Part>}

      {mine && (
        <section aria-labelledby="pv-all" style={{ display: "grid", gap: 12, marginTop: 6 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}><h2 id="pv-all" style={{ ...TYPE.h3, fontSize: 20, margin: 0, flex: 1 }}>{external ? "All answers" : "All your answers"}</h2>{!external && <NotSent>Not sent in full</NotSent>}</div>
          <ProfileSummary data={data} visibleSections={visibleSections} />
        </section>
      )}

      {choosing && <OutputDialog choices={choices} onOutput={onOutput} busy={busy} onClose={() => setChoosing(false)} returnTo={opener} />}
    </div>
  )
}
