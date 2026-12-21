/* ════════════════════════════════════════════════════════════════════════════
   Improve Your BIG Score, step B: "Your gaps" (agreed 14 Dec 2026, gate waived)

   Assess → Resolve → Validate → Maintain.
   Each gap comes from the same compliance rubric the BIG Score uses (no new scoring),
   plus a few legitimacy basics read from the profile. For every gap the SME can:
   do it free through the official route, ask BIG to do it (one service SKU), or
   upload the evidence. Buying never changes the score; checked evidence does.
   Each gap has a stable id, so orders and, later, MOS actions can carry it.
   ════════════════════════════════════════════════════════════════════════ */
import { useEffect, useMemo, useState } from "react"
import { ArrowRight, CheckCircle2, CircleDashed, Clock, ExternalLink, Upload } from "lucide-react"
import { getAuth } from "firebase/auth"
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { buildComplianceAssessment } from "../SMSEDashboard/compliance-score"
import { itemBySku, rands } from "./catalogue"

const C = { ink: "#1C1C1C", mute: "#6B6B6B", line: "#E4E4E4", card: "#FFFFFF", brown: "#754A2D", earth: "#9E6E3C", tint: "#F3ECE6", done: "#2E7D5B", info: "#2F7A8C", review: "#B86E00", soft: "#F6F5F2" }
const FONT = "Inter, system-ui, sans-serif"

// Gap id → the free official route and the one BIG service that fixes it.
export const GAP_ROUTES = {
  companyReg: { area: "compliance", sku: "CMP-CIPC", diy: ["CIPC eServices", "https://eservices.cipc.co.za"], diyLine: "Download your registration documents and file annual returns yourself." },
  taxClearance: { area: "compliance", sku: "CMP-SARS", diy: ["SARS eFiling", "https://www.sarsefiling.co.za"], diyLine: "Request your tax compliance status PIN for free on eFiling." },
  vat: { area: "compliance", sku: "CMP-SARS", tier: "Standard", diy: ["SARS eFiling", "https://www.sarsefiling.co.za"], diyLine: "Register for VAT on eFiling once you pass the turnover threshold." },
  bbbee: { area: "compliance", sku: "CMP-BEE", diy: ["the dtic B-BBEE affidavits", "https://www.thedtic.gov.za"], diyLine: "Exempted micro enterprises can sign a free sworn affidavit, or get a CIPC B-BBEE certificate." },
  coida: { area: "compliance", sku: "CMP-LAB", diy: ["Department of Employment and Labour", "https://www.labour.gov.za"], diyLine: "Register for COIDA and get a letter of good standing. UIF is on uFiling." },
  shareRegister: { area: "compliance", sku: "CMP-OWN", diy: ["your Universal Profile", "/profile?section=ownershipManagement"], diyLine: "Record your shareholders in your profile and download the register BIG prepares for you." },
  directorIds: { area: "compliance", sku: "CMP-DIR", diy: ["My Documents", "/my-documents"], diyLine: "Upload certified copies of every director's ID." },
  bankLetter: { area: "compliance", diy: ["your bank", null], diyLine: "Ask your bank for a confirmation letter on its letterhead, then upload it." },
  proofOfAddress: { area: "compliance", diy: ["My Documents", "/my-documents"], diyLine: "Upload a utility bill or lease in the organisation's name, not older than 3 months." },
  accreditation: { area: "compliance", diy: ["My Documents", "/my-documents"], diyLine: "Upload the licences and accreditations your industry requires." },
  profileCompletion: { area: "compliance", diy: ["your Universal Profile", "/profile"], diyLine: "Finish the required fields in your profile." },
  logo: { area: "legitimacy", sku: "LEG-LOGO", tier: "Standard", diy: ["your profile's Brand Assets", "/profile?section=brandAssets"], diyLine: "Upload your logo if you have one." },
  website: { area: "legitimacy", sku: "LEG-WEB", tier: "Template", diy: ["Contact Details", "/profile?section=contactDetails"], diyLine: "Add your website address if you have one." },
  emailDomain: { area: "legitimacy", sku: "LEG-MAIL", diy: ["Contact Details", "/profile?section=contactDetails"], diyLine: "Use an email address on your own domain, not a free mailbox." },
  linkedin: { area: "legitimacy", sku: "LEG-LI", diy: ["Contact Details", "/profile?section=contactDetails"], diyLine: "Add your LinkedIn company page." },
}

const FREE_MAIL = /@(gmail|yahoo|outlook|hotmail|icloud|live|aol|mweb|telkomsa|vodamail)\./i

function legitimacyGaps(p = {}) {
  const b = p.brandAssets || {}, c = p.contactDetails || {}
  const out = []
  if (!b.companyLogo) out.push({ key: "logo", displayName: "Company logo", reason: "No logo in your profile yet." })
  if (!c.website) out.push({ key: "website", displayName: "Website", reason: "Buyers look you up online first." })
  if (c.email && FREE_MAIL.test(c.email)) out.push({ key: "emailDomain", displayName: "Email on your own domain", reason: "Your contact email is a free mailbox." })
  if (!c.linkedin) out.push({ key: "linkedin", displayName: "LinkedIn company page", reason: "No LinkedIn page in your profile yet." })
  return out
}

export default function GapJourney({ onAdd, picks = {} }) {
  const [all, setAll] = useState(false)
  const [profile, setProfile] = useState(null)
  const [requested, setRequested] = useState(new Set())
  const [state, setState] = useState("loading")
  useEffect(() => {
    const user = getAuth().currentUser
    if (!user) { setState("signedOut"); return }
    Promise.all([
      getDoc(doc(db, "universalProfiles", user.uid)).then((s) => (s.exists() ? s.data() : {})),
      getDocs(query(collection(db, "growthToolsPurchases"), where("userId", "==", user.uid), where("status", "==", "Requested")))
        .then((s) => new Set(s.docs.flatMap((d) => (d.data().lines || []).flatMap((l) => [l.sku, ...(l.skus || [])]))))
        .catch(() => new Set()),
    ]).then(([p, req]) => { setProfile(p); setRequested(req); setState("ready") }).catch(() => setState("error"))
  }, [])

  const gaps = useMemo(() => {
    if (!profile) return []
    let comp = []
    try {
      const a = buildComplianceAssessment(profile)
      comp = a.outstanding.map((i) => ({ key: i.key, displayName: i.displayName, points: i.pointValue, present: i.present, reason: i.reason || i.note || null, gate: a.gates.some((g) => g.key === i.key) }))
    } catch { comp = [] }
    return [...comp, ...legitimacyGaps(profile)].filter((g) => GAP_ROUTES[g.key])
  }, [profile])

  if (state === "signedOut" || state === "error") return null
  const box = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }
  if (state === "loading") return <section style={{ ...box, color: C.mute, fontSize: 14 }}>Checking your profile for gaps…</section>

  const stage = (g) => (g.present ? "validate" : [GAP_ROUTES[g.key].sku].some((s) => s && requested.has(s)) ? "resolve" : "assess")
  const counts = gaps.reduce((m, g) => ({ ...m, [stage(g)]: (m[stage(g)] || 0) + 1 }), {})
  const STEPS = [["assess", "Assess", "Gaps found"], ["resolve", "Resolve", "Being fixed"], ["validate", "Validate", "Evidence being checked"], ["maintain", "Maintain", "Kept up in Marketing Studio and Growth Suite"]]

  return (
    <section aria-labelledby="gaps-h" style={{ ...box, display: "grid", gap: 14, fontFamily: FONT }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
        <h2 id="gaps-h" style={{ margin: 0, fontSize: 20, color: C.ink }}>Your gaps</h2>
        <span style={{ fontSize: 13, color: C.mute }}>From the same checks as your BIG Score</span>
      </div>

      <ol aria-label="Improvement journey" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
        {STEPS.map(([k, n, line], i) => (
          <li key={k} style={{ background: C.soft, borderRadius: 12, padding: "10px 12px", display: "grid", gap: 2 }}>
            <span style={{ fontSize: 12, color: C.mute }}>Step {i + 1}</span>
            <strong style={{ fontSize: 15, color: C.ink }}>{n}{k !== "maintain" && counts[k] ? ` (${counts[k]})` : ""}</strong>
            <span style={{ fontSize: 12.5, color: C.mute }}>{line}</span>
          </li>
        ))}
      </ol>

      {gaps.length === 0 ? (
        <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14, color: C.done }}><CheckCircle2 size={20} aria-hidden="true" /> No compliance or legitimacy gaps found. Keep your documents current; expiry reminders come with the backend round.</div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {gaps.slice(0, all ? gaps.length : 3).map((g) => {
            const r = GAP_ROUTES[g.key]
            const svc = r.sku && itemBySku[r.sku]
            const st = stage(g)
            const Icon = st === "validate" ? Clock : st === "resolve" ? ArrowRight : CircleDashed
            return (
              <article key={g.key} style={{ border: `1px solid ${C.line}`, borderLeft: `4px solid ${g.gate ? C.review : st === "validate" ? C.info : C.line}`, borderRadius: 12, padding: "12px 14px", display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
                  <strong style={{ fontSize: 15, color: C.ink, display: "inline-flex", gap: 8, alignItems: "center" }}><Icon size={16} aria-hidden="true" color={C.mute} />{g.displayName}</strong>
                  <span style={{ fontSize: 12.5, color: g.gate ? C.review : C.mute, fontWeight: g.gate ? 700 : 500 }}>
                    {g.gate ? "Caps your BIG Score until fixed" : g.points ? `Up to ${Math.round(g.points * 10) / 10} compliance points` : r.area === "legitimacy" ? "Legitimacy" : ""}
                  </span>
                </div>
                <span style={{ fontSize: 13.5, color: "#372C27" }}>
                  {st === "validate" ? "You've uploaded something here, but it doesn't count yet. Open My Documents to see what's wrong." : st === "resolve" ? "You've asked BIG to fix this. Upload the result when it arrives so it can be checked." : g.reason || r.diyLine}
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {r.diy[1] && r.diy[1] !== "/my-documents" && <a href={r.diy[1]} {...(/^https?:/.test(r.diy[1]) ? { target: "_blank", rel: "noopener noreferrer" } : {})} style={{ minHeight: 40, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 12px", borderRadius: 10, border: `1px solid ${C.line}`, color: C.ink, textDecoration: "none", fontSize: 13.5, fontWeight: 600 }}>
                    Do it free: {r.diy[0]} {/^https?:/.test(r.diy[1]) && <ExternalLink size={13} aria-hidden="true" />}
                  </a>}
                  {svc && st !== "resolve" && (picks[r.sku]
                    ? <span style={{ minHeight: 40, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13.5, color: C.done, fontWeight: 600 }}><CheckCircle2 size={15} aria-hidden="true" /> {svc.name} is in your selection</span>
                    : <button type="button" onClick={() => onAdd(r.sku, r.tier || svc.tiers[0].tier, r.area)} aria-label={`Ask BIG to do it: ${svc.name}`} style={{ minHeight: 40, padding: "0 12px", borderRadius: 10, border: `1px solid ${C.brown}`, background: "#FFFFFF", color: C.brown, fontWeight: 600, fontSize: 13.5, cursor: "pointer", fontFamily: FONT }}>
                      Ask BIG to do it, from {rands(svc.tiers.find((x) => x.tier === (r.tier || svc.tiers[0].tier)).price)} excl. VAT
                    </button>)}
                  <a href="/my-documents" style={{ minHeight: 40, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 12px", borderRadius: 10, color: C.brown, textDecoration: "none", fontSize: 13.5, fontWeight: 600 }}><Upload size={14} aria-hidden="true" /> Upload evidence</a>
                </div>
              </article>
            )
          })}
          {gaps.length > 3 && <button type="button" onClick={() => setAll((x) => !x)} style={{ justifySelf: "start", border: 0, background: "none", color: C.brown, fontWeight: 600, fontSize: 14, cursor: "pointer", minHeight: 40, fontFamily: FONT }}>{all ? "Show the top 3" : `Show all ${gaps.length} gaps`}</button>}
        </div>
      )}
      <span style={{ fontSize: 12.5, color: C.mute }}>Buying a service doesn't change your score. Your score moves once the evidence is in My Documents and checked.</span>
    </section>
  )
}
