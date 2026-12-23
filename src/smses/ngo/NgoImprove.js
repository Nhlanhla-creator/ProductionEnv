/* ════════════════════════════════════════════════════════════════════════════
   Improve Your BIG Score for NGOs (QA NGO-03, 23 Dec 2026). Opened from /growth/improve-big-score
   when the account is an NGO; SMEs keep ImproveShop unchanged.

   "Your gaps" are the donor-readiness score's own next steps (ngoScore.js). Services are the
   v1.1 catalogue items that fit an NGO, at their agreed prices, through the same selection and
   "Send this to the BIG team" request as SMEs. Nothing is charged (PAYMENTS_LIVE is false).
   ════════════════════════════════════════════════════════════════════════ */
import { useEffect, useMemo, useState } from "react"
import { ArrowRight, CheckCircle2, CircleDashed, Clock, ExternalLink, Upload, UserRound } from "lucide-react"
import { getAuth, onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { PageHero, VisStyle } from "../../opportunities/visuals"
import { BUNDLES, itemBySku, priceCart, rands } from "../MyGrowthTools/catalogue"
import { BundleCard, Group, ItemCard, MyRequests, RequestDialog, Summary, grid } from "../MyGrowthTools/ImproveShop"
import { scoreNgoDonorReadiness, NGO_GATE_CAP, NGO_GATE_DOCUMENT } from "./ngoScore"
import { usePrivateDocuments } from "./privateDocuments"
import { NGO_DISCLAIMERS, NGO_SERVICE_TABS, ngoGaps } from "./ngoGapRoutes"

const C = { ink: "#1C1C1C", mute: "#6B6B6B", line: "#E4E4E4", soft: "#F6F5F2", card: "#FFFFFF", brown: "#754A2D", earth: "#9E6E3C", done: "#2E7D5B", info: "#2F7A8C", review: "#B86E00" }
const FONT = "Inter, system-ui, sans-serif"
const TRUSTEE_IDS = "Certified IDs of Trustees / Board Members"
const LICENCE = "Templates are for my organisation's own use. I won't resell or share them, and I'll have them checked by my own attorney where needed."
const PICKS_KEY = "ngoImprovePicks"
const link = { minHeight: 40, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 12px", borderRadius: 10, textDecoration: "none", fontSize: 13.5, fontWeight: 600 }

// Public Interest Score suits companies, not NGOs, so the board packs don't show it here.
const ngoItem = (sku) => ({ ...itemBySku[sku], recommended: undefined })

function NgoGaps({ gaps, picks, requested, onAdd }) {
  const [all, setAll] = useState(false)
  const stage = (g) => (g.state === "uploaded" ? "validate" : g.route.sku && requested.has(g.route.sku) ? "resolve" : "assess")
  const counts = gaps.reduce((m, g) => ({ ...m, [stage(g)]: (m[stage(g)] || 0) + 1 }), {})
  const STEPS = [["assess", "Assess", "Gaps found"], ["resolve", "Resolve", "Being fixed"], ["validate", "Validate", "Evidence being checked"], ["maintain", "Maintain", "Kept current with expiry reminders"]]
  return (
    <section aria-labelledby="ngo-gaps-h" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
        <h2 id="ngo-gaps-h" style={{ margin: 0, fontSize: 20, color: C.ink }}>Your gaps</h2>
        <span style={{ fontSize: 13, color: C.mute }}>From the same checks as your donor-readiness score</span>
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
        <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14, color: C.done }}><CheckCircle2 size={20} aria-hidden="true" /> No gaps found. Keep your documents current; we remind you before they expire.</div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {gaps.slice(0, all ? gaps.length : 3).map((g) => {
            const r = g.route
            const svc = r.sku && itemBySku[r.sku]
            const tier = svc && (svc.tiers.find((x) => x.tier === r.tier) || svc.tiers[0])
            const st = stage(g)
            const gate = g.label === NGO_GATE_DOCUMENT
            const Icon = st === "validate" ? Clock : st === "resolve" ? ArrowRight : CircleDashed
            const external = r.diy[1] && /^https?:/.test(r.diy[1])
            const isAdvisor = r.diy[1] === "/requests/advisors"
            const showDiy = r.diy[1] && r.diy[1] !== "/my-documents"
            const text = st === "validate" ? "You've uploaded this. It counts for now and is waiting for BIG to check it."
              : st === "resolve" ? "You've asked BIG to help. Upload the result when it arrives so it can be checked."
              : g.state === "expired" ? "This has expired. Upload the current one."
              : g.state === "rejected" ? "This needs attention. Open My Documents to see what's wrong."
              : [r.line, g.hint].filter(Boolean).join(" ")
            return (
              <article key={g.label} style={{ border: `1px solid ${C.line}`, borderLeft: `4px solid ${gate ? C.review : st === "validate" ? C.info : C.line}`, borderRadius: 12, padding: "12px 14px", display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
                  <strong style={{ fontSize: 15, color: C.ink, display: "inline-flex", gap: 8, alignItems: "center" }}><Icon size={16} aria-hidden="true" color={C.mute} />{g.label}</strong>
                  <span style={{ fontSize: 12.5, color: gate ? C.review : C.mute, fontWeight: gate ? 700 : 500 }}>
                    {gate ? `Caps your score at ${NGO_GATE_CAP} until fixed` : `Up to ${g.gain} ${g.gain === 1 ? "point" : "points"}, ${g.lens}`}
                  </span>
                </div>
                <span style={{ fontSize: 13.5, color: "#372C27" }}>{text}</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {showDiy && (isAdvisor
                    ? <a href={r.diy[1]} style={{ ...link, border: `1px solid ${C.line}`, color: C.ink }}><UserRound size={14} aria-hidden="true" /> Find an advisor</a>
                    : <a href={r.diy[1]} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} style={{ ...link, border: `1px solid ${C.line}`, color: C.ink }}>
                        {r.profile ? `Update ${r.diy[0]}` : `Do it free: ${r.diy[0]}`} {external && <ExternalLink size={13} aria-hidden="true" />}
                      </a>)}
                  {svc && st !== "resolve" && (picks[r.sku]
                    ? <span style={{ ...link, padding: 0, color: C.done }}><CheckCircle2 size={15} aria-hidden="true" /> {svc.name} is in your selection</span>
                    : <button type="button" onClick={() => onAdd(r.sku, tier.tier)} aria-label={`Ask BIG to help: ${svc.name}`} style={{ ...link, border: `1px solid ${C.brown}`, background: "#FFFFFF", color: C.brown, cursor: "pointer", fontFamily: FONT }}>
                        Ask BIG to help, from {rands(tier.price)} excl. VAT
                      </button>)}
                  {g.kind === "document" && <a href="/my-documents" style={{ ...link, color: C.brown }}><Upload size={14} aria-hidden="true" /> Upload evidence</a>}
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

export default function NgoImprove() {
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(null)
  const [requested, setRequested] = useState(new Set())
  const [error, setError] = useState(false)
  const [tab, setTab] = useState("compliance")
  const [picks, setPicks] = useState(() => { try { return JSON.parse(sessionStorage.getItem(PICKS_KEY) || "{}") } catch { return {} } })
  const [dialog, setDialog] = useState(false)
  const [sent, setSent] = useState(0)
  const [toast, setToast] = useState(false)

  useEffect(() => onAuthStateChanged(getAuth(), async (user) => {
    if (!user) { setUid(null); setProfile(null); return }
    setUid(user.uid)
    try {
      const snap = await getDoc(doc(db, "universalProfiles", user.uid))
      setProfile(snap.exists() ? snap.data() : {})
    } catch (e) {
      console.error("Could not load the profile for Improve Your BIG Score:", e)
      setError(true)
    }
  }), [])
  useEffect(() => {
    if (!uid) return
    getDocs(query(collection(db, "growthToolsPurchases"), where("userId", "==", uid), where("status", "==", "Requested")))
      .then((s) => setRequested(new Set(s.docs.flatMap((d) => (d.data().lines || []).flatMap((l) => [l.sku, ...(l.skus || [])])))))
      .catch(() => setRequested(new Set()))
  }, [uid, sent])
  useEffect(() => { try { sessionStorage.setItem(PICKS_KEY, JSON.stringify(picks)) } catch { /* storage unavailable */ } }, [picks])
  useEffect(() => { if (!toast) return undefined; const id = setTimeout(() => setToast(false), 6000); return () => clearTimeout(id) }, [toast])

  const trusteeIds = usePrivateDocuments(uid, TRUSTEE_IDS, Boolean(uid))
  const result = useMemo(
    () => (profile ? scoreNgoDonorReadiness(profile, { privateFiles: { count: trusteeIds.files.length, newest: trusteeIds.newest } }) : null),
    [profile, trusteeIds.files.length, trusteeIds.newest],
  )
  const gaps = useMemo(() => ngoGaps(result), [result])

  const setPick = (sku, tierName) => setPicks((p) => ({ ...p, [sku]: tierName }))
  const removePick = (sku) => setPicks((p) => { const n = { ...p }; delete n[sku]; return n })
  const choose = (b) => setPicks((p) => { const n = { ...p }; b.parts.forEach((x) => { n[x.sku] = x.tier || itemBySku[x.sku].tiers[0].tier }); return n })
  const cart = useMemo(() => priceCart(picks), [picks])
  const applied = useMemo(() => new Set(cart.lines.filter((l) => l.kind === "bundle").map((l) => l.id)), [cart])
  const T = NGO_SERVICE_TABS.find((x) => x.id === tab)
  const bundles = (T.bundles || []).map((id) => BUNDLES.find((b) => b.id === id)).filter(Boolean)

  return (
    <div className="improve-shop" style={{ display: "grid", gap: 16, fontFamily: FONT, color: C.ink }}>
      <VisStyle />
      <style>{`
        .improve-shop .is-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start}
        .improve-shop button:focus-visible,.improve-shop a:focus-visible{outline:2px solid ${C.earth};outline-offset:2px}
        @media (max-width: 960px){.improve-shop .is-layout{grid-template-columns:minmax(0,1fr)}.improve-shop .is-layout aside{position:static !important}}
      `}</style>
      <PageHero kind="growth" title="Fix what holds your donor readiness back." line="The gaps funders check first, with the free official route, help from BIG, or both. Your score moves when the evidence is in your profile and checked, not when you buy."
        stats={result ? [{ n: result.score, label: "of 100 today" }, { n: gaps.length, label: gaps.length === 1 ? "gap" : "gaps" }] : []}>
        <div role="tablist" aria-label="Areas" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {NGO_SERVICE_TABS.map(({ id, label }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              style={{ minHeight: 40, padding: "0 14px", background: tab === id ? "#F2F0E6" : "transparent", color: tab === id ? "#372C27" : "#FFFFFF", border: "1px solid rgba(255,255,255,0.45)", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
              {label}
            </button>
          ))}
        </div>
      </PageHero>

      {error ? <section role="alert" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18, fontSize: 14 }}>Your gaps can't be worked out right now. Try again in a moment.</section>
        : !result ? <section style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18, fontSize: 14, color: C.mute }}>Checking your profile for gaps…</section>
        : <NgoGaps gaps={gaps} picks={picks} requested={requested} onAdd={(sku, tierName) => { setPick(sku, tierName); const t = NGO_SERVICE_TABS.find((x) => x.groups.some(([, s]) => s.includes(sku))); if (t) setTab(t.id) }} />}

      <div className="is-layout">
        <div style={{ display: "grid", gap: 18, minWidth: 0 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22 }}>{T.label}</h2>
            <p style={{ margin: "4px 0 0", fontSize: 14.5, color: C.mute }}>{T.line}</p>
          </div>
          {bundles.length > 0 && <Group title="Save with a bundle"><div style={grid}>{bundles.map((b) => <BundleCard key={b.id} bundle={b} picks={picks} choose={choose} applied={applied} />)}</div></Group>}
          {T.groups.map(([title, skus]) => (
            <Group key={title} title={title}><div style={grid}>{skus.map((sku) => <ItemCard key={sku} item={ngoItem(sku)} picks={picks} setPick={setPick} removePick={removePick} />)}</div></Group>
          ))}
          <MyRequests refresh={sent} />
          <section style={{ background: C.soft, borderRadius: 14, padding: "14px 16px", fontSize: 13, color: "#372C27", display: "grid", gap: 6 }}>
            <strong style={{ fontSize: 14 }}>Good to know</strong>
            {NGO_DISCLAIMERS.map((d) => <span key={d}>{d}</span>)}
            <span>Prefer to do it yourself? NPO registration, PBO and 18A approval and tax clearance are free through DSD and SARS. For help, <a href="/requests/advisors" style={{ color: C.brown, fontWeight: 600 }}>find an advisor</a>.</span>
          </section>
        </div>
        <Summary ngo cart={cart} picks={picks} cards={null} clear={() => setPicks({})} onRequest={() => setDialog(true)} removePick={removePick} setCards={() => {}} />
      </div>

      {dialog && <RequestDialog cart={cart} disclaimers={NGO_DISCLAIMERS} licenceLine={LICENCE} catalogueVersion="v1.1-ngo" onClose={() => setDialog(false)} onSent={() => { setDialog(false); setPicks({}); setSent((n) => n + 1); setToast(true) }} />}
      {toast && <div role="status" style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 3000, background: C.ink, color: "#FFFFFF", borderRadius: 12, padding: "12px 16px", fontSize: 14, fontWeight: 600 }}>Sent. We'll confirm scope and price with you before any work starts.</div>}
    </div>
  )
}
