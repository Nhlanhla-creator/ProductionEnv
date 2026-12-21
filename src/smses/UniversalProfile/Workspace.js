/* ════════════════════════════════════════════════════════════════════════════
   Universal Profile workspace (upgrade, 14 Dec 2026; prototype approved)

   Replaces the old instructions step. Shows how complete the profile is (the
   required fields that apply to this business), each section's status, the
   company documents the profile produces, what is still to do, and help.
   Completion is not a score; BIG Score lives on its own page.
   ════════════════════════════════════════════════════════════════════════ */
import { ChevronRight, Building2, FileText, Table2, CircleHelp } from "lucide-react"
import { profileCompletion, sectionStatus, vaultDocuments } from "./profileCompletion"

const C = {
  ink: "#1C1C1C", mute: "#6B6B6B", line: "#E4E4E4", soft: "#F6F5F2", card: "#FFFFFF",
  brown: "#754A2D", earth: "#9E6E3C", tint: "#F3ECE6",
  done: "#2E7D5B", info: "#2F7A8C", review: "#B86E00",
}
const TONE = { Complete: C.done, "Needs review": C.review, "In progress": C.earth, "Not started": C.mute }

const oneLine = (label = "") => String(label).replace(/\n/g, " ")

function Ring({ pct }) {
  const r = 40
  const len = 2 * Math.PI * r
  const on = Math.max(0, Math.min(100, pct)) / 100 * len
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" role="img" aria-label={`Profile ${pct} percent complete`} style={{ flexShrink: 0 }}>
      <circle cx="48" cy="48" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="10" />
      <circle cx="48" cy="48" r={r} fill="none" stroke={C.earth} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${on} ${len}`} transform="rotate(-90 48 48)" />
      <text x="48" y="54" textAnchor="middle" fill="#fff" style={{ font: "700 20px Inter, sans-serif" }}>{pct}%</text>
    </svg>
  )
}

function Tile({ n, label, tone }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: "16px 18px", minWidth: 0 }}>
      <div style={{ fontSize: 26, fontWeight: 700, color: tone }}>{n}</div>
      <div style={{ fontSize: 13, color: C.mute }}>{label}</div>
    </div>
  )
}

export default function Workspace({
  sections = [], formData = {}, profileData = {}, isNGO = false, completedSections = {},
  onOpen, onOutput, canSeeFull = true, companyName = "", busy = null,
}) {
  const workSections = sections.filter((s) => s.id !== "instructions")
  const ids = workSections.map((s) => s.id)
  const comp = profileCompletion(ids, formData, isNGO)
  const docs = vaultDocuments(formData, profileData)

  const rows = workSections.map((s, i) => {
    const c = comp.bySection[s.id]
    let status = sectionStatus(c, completedSections[s.id])
    let pct = c ? c.pct : completedSections[s.id] ? 100 : 0
    let note = ""
    if (s.id === "documents") {
      status = docs.length ? "In progress" : "Not started"
      pct = Math.min(100, docs.length * 10)
      note = `${docs.length} in My Documents`
    } else if (s.id === "productsServices") {
      const n = Array.isArray(formData.productsServices?.offerings) ? formData.productsServices.offerings.length : 0
      if (n) note = `${n} ${n === 1 ? "offering" : "offerings"}`
    } else if (c && c.missing.length && status !== "Complete") {
      note = `${c.missing.length} to add`
    }
    return { ...s, n: String(i + 1).padStart(2, "0"), status, pct, note }
  })

  const completeCount = rows.filter((r) => r.status === "Complete").length
  const reviewCount = rows.filter((r) => r.status === "Needs review").length
  const next = rows.find((r) => r.status !== "Complete" && r.id !== "documents") || null

  const todo = []
  rows.forEach((r) => {
    const c = comp.bySection[r.id]
    if (!c) return
    c.missing.forEach((m) => todo.push({ id: r.id, text: `${oneLine(r.label)}: ${m}` }))
  })

  const name = formData.entityOverview?.registeredName || companyName || (isNGO ? "Your organisation" : "Your organisation")
  const logo = typeof formData.brandAssets?.companyLogo === "string" ? formData.brandAssets.companyLogo : ""

  const outputs = [
    { kind: "companyProfile", title: isNGO ? "Organisation Profile" : "Company Profile", sub: isNGO ? "For funders and partners · PDF" : "For customers and partners · PDF", Icon: Building2 },
    canSeeFull && { kind: "fullProfile", title: "Full Universal Profile", sub: "Confidential · only you · PDF", Icon: FileText },
    !isNGO && canSeeFull && { kind: "registers", title: "Company Registers", sub: "Shareholders, directors, executives", Icon: Table2, formats: [["registersPdf", "PDF"], ["registersXlsx", "Excel"]] },
  ].filter(Boolean)

  return (
    <div className="up-workspace" style={{ display: "flex", flexDirection: "column", gap: 20, fontFamily: "Inter, system-ui, sans-serif", color: C.ink }}>
      <style>{`
        .up-workspace .up-row{transition:background .12s}
        .up-workspace .up-row:hover{background:#FBFAF8}
        .up-workspace .up-row:focus-visible,.up-workspace button:focus-visible{outline:2px solid ${C.earth};outline-offset:2px}
        .up-workspace .up-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
        .up-workspace .up-rowgrid{display:grid;grid-template-columns:40px minmax(0,1fr) 150px 22px;gap:14px;align-items:center}
        @media (max-width:640px){
          .up-workspace .up-tiles{gap:8px}
          .up-workspace .up-tiles > div{padding:12px !important}
          .up-workspace .up-tiles > div > div:first-child{font-size:20px !important}
          .up-workspace .up-tiles > div > div:last-child{font-size:12px !important}
          .up-workspace .up-rowgrid{grid-template-columns:36px minmax(0,1fr) 22px}
          .up-workspace .up-rowbar{display:none !important}
        }
      `}</style>

      <section style={{ background: C.ink, color: "#fff", borderRadius: 18, padding: "26px 28px", display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: 16, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
          {logo
            ? <img src={logo} alt={`${name} logo`} style={{ maxWidth: "86%", maxHeight: "86%", objectFit: "contain" }} />
            : <span style={{ fontWeight: 700, color: C.brown, fontSize: 20 }}>{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
        </div>
        <div style={{ flex: "999 1 380px", minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 13, color: "#CFCBC4", fontWeight: 600 }}>Universal Profile</div>
          <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.15, fontWeight: 700, color: "#fff" }}>{name}</h1>
          <p style={{ margin: 0, color: "#CFCBC4", fontSize: 15 }}>
            {isNGO
              ? "Your organisation's passport: build it once, use it for grantmakers, sponsors and every BIG module."
              : "Your digital corporate passport: build it once, use it for funding, buyers and every BIG module."}
          </p>
        </div>
        <div style={{ flex: "1 1 280px", display: "flex", alignItems: "center", gap: 16 }}>
          <Ring pct={comp.pct} />
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Profile completion</div>
            <div style={{ fontSize: 13, color: "#CFCBC4", maxWidth: 220 }}>Required fields that apply to you. It shows what you have shared, not a score.</div>
            {next && (
              <button type="button" onClick={() => onOpen?.(next.id)}
                style={{ alignSelf: "flex-start", marginTop: 4, background: C.earth, color: "#fff", border: 0, fontWeight: 700, fontSize: 14, padding: "10px 16px", borderRadius: 10, minHeight: 44, cursor: "pointer", fontFamily: "inherit" }}>
                Continue: {oneLine(next.label)}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="up-tiles">
        <Tile n={`${completeCount} of ${rows.length}`} label="Sections complete" tone={C.done} />
        <Tile n={docs.length} label="Documents in My Documents" tone={C.info} />
        <Tile n={reviewCount} label={reviewCount ? "Sections need review" : "Nothing needs review"} tone={reviewCount ? C.review : C.mute} />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <section style={{ flex: "999 1 520px", minWidth: 0, background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "8px 0" }}>
          <h2 style={{ margin: "12px 20px 8px", fontSize: 18 }}>{isNGO ? "Your organisation's profile" : "Your organisation's profile"}</h2>
          {rows.map((r) => (
            <button key={r.id} type="button" className="up-row up-rowgrid" onClick={() => onOpen?.(r.id)}
              style={{ width: "100%", padding: "12px 20px", border: 0, borderTop: "1px solid #F0EEEA", background: "transparent", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: C.ink, minHeight: 56 }}>
              <span style={{ width: 40, height: 40, borderRadius: 10, background: C.tint, display: "flex", alignItems: "center", justifyContent: "center", color: C.brown, fontWeight: 700, fontSize: 13 }}>{r.n}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>{oneLine(r.label)}</span>
                <span style={{ display: "block", fontSize: 12.5, color: TONE[r.status] }}>{r.status}{r.note ? ` · ${r.note}` : ""}</span>
              </span>
              <span className="up-rowbar" style={{ height: 6, borderRadius: 99, background: "#EEECE8", overflow: "hidden", display: "block" }} aria-hidden="true">
                <span style={{ display: "block", height: "100%", width: `${r.pct}%`, background: TONE[r.status] }} />
              </span>
              <ChevronRight size={18} color={C.mute} aria-hidden="true" />
            </button>
          ))}
        </section>

        <aside style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          <section style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "18px 20px" }}>
            <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>{isNGO ? "Your organisation's documents" : "Your company documents"}</h2>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: C.mute }}>Typeset from your profile, with your logo.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {outputs.map(({ kind, title, sub, Icon, formats }) => (
                <div key={kind} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", padding: 12, border: `1px solid ${C.line}`, borderRadius: 12 }}>
                  <Icon size={22} color={C.brown} aria-hidden="true" />
                  <span style={{ flex: "1 1 150px", minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{title}</span>
                    <span style={{ fontSize: 12, color: C.mute }}>{sub}</span>
                  </span>
                  {(formats || [[kind, "Download"]]).map(([k, text]) => (
                    <button key={k} type="button" onClick={() => onOutput?.(k)} disabled={!onOutput || busy === k}
                      aria-label={formats ? `Download ${title} as ${text}` : `Download ${title}`}
                      style={{ minHeight: 40, padding: "0 12px", borderRadius: 8, border: `1px solid ${C.brown}`, background: "#fff", color: C.brown, fontWeight: 600, fontFamily: "inherit", cursor: onOutput ? "pointer" : "default", opacity: busy === k ? 0.6 : 1 }}>
                      {busy === k ? "Preparing…" : text}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </section>

          <section style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 17 }}>Still to do</h2>
            {todo.length === 0 && <div style={{ fontSize: 13.5, color: C.done }}>Every required field that applies to you is filled in.</div>}
            {todo.slice(0, 5).map((t, i) => (
              <button key={i} type="button" onClick={() => onOpen?.(t.id)}
                style={{ display: "flex", gap: 8, fontSize: 13.5, textAlign: "left", border: 0, background: "none", padding: "4px 0", cursor: "pointer", fontFamily: "inherit", color: C.ink, minHeight: 28 }}>
                <span style={{ color: C.review }} aria-hidden="true">●</span>{t.text}
              </button>
            ))}
            {todo.length > 5 && <div style={{ fontSize: 13, color: C.mute }}>and {todo.length - 5} more. The review page lists them all.</div>}
          </section>

          <section style={{ background: C.tint, borderRadius: 16, padding: "16px 18px", fontSize: 13.5, color: "#372C27", display: "flex", gap: 10 }}>
            <CircleHelp size={18} color={C.brown} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>New here?</strong> Fill sections in any order and save as you go. Upload a document once and it lives in My Documents, ready to reuse. Your BIG Score is worked out from this profile on the BIG Score page.
              <div style={{ marginTop: 8 }}><a href="/my-documents" style={{ color: C.brown, fontWeight: 600 }}>Open My Documents</a></div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
