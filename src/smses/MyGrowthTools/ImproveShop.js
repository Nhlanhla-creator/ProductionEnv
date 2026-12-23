/* ════════════════════════════════════════════════════════════════════════════
   Improve Your BIG Score: services and templates (rebuilt 14 Dec 2026)

   One tab row: Compliance, Legitimacy, Capital appeal, Governance.
   Legitimacy has sub-tabs, First Impressions first (Digital Foundation inside it).
   Prices from catalogue.js (v1.1), shown excluding VAT with the VAT-inclusive price beside.
   Bundles apply automatically. "From" items are confirmed after scoping.

   Paid checkout is off (PAYMENTS_LIVE). Until it is on, a selection is sent to the
   BIG team as a request in growthToolsPurchases (status "Requested", nothing charged).
   ════════════════════════════════════════════════════════════════════════ */
import { useEffect, useMemo, useState } from "react"
import { Check, Plus, X, ShieldCheck, Globe, CreditCard, Rocket, Award, FileText, Scale, Users, BookOpen, Download, ExternalLink, Info } from "lucide-react"
import { getAuth } from "firebase/auth"
import { collection, addDoc, getDocs, query, where, serverTimestamp, doc, getDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { PageHero, VisStyle } from "../../opportunities/visuals"
import { PAYMENTS_LIVE } from "../../billing/payments"
import { readAccount } from "../../billing/billingLogic"
import { ITEMS, BUNDLES, CARD_PLANS, cardPrice, priceCart, nearBundles, tierOf, listPrice, withVat, rands, DISCLAIMERS, itemBySku } from "./catalogue"
import { CAPITAL_TEMPLATES, CAPITAL_LINKS } from "./capitalTemplates"
import GapJourney from "./GapJourney"

const C = { ink: "#1C1C1C", mute: "#6B6B6B", line: "#E4E4E4", soft: "#F6F5F2", card: "#FFFFFF", brown: "#754A2D", earth: "#9E6E3C", tint: "#F3ECE6", done: "#2E7D5B", info: "#2F7A8C", review: "#B86E00" }
const FONT = "Inter, system-ui, sans-serif"

const TABS = [
  { id: "compliance", label: "Compliance", Icon: ShieldCheck, line: "Registration, tax, labour, POPIA and B-BBEE: the checks that cap a BIG Score when they are missing." },
  { id: "legitimacy", label: "Legitimacy", Icon: Globe, line: "How real and reachable you look to a buyer or funder: your domain, brand, website and profiles." },
  { id: "fundability", label: "Capital appeal", Icon: BookOpen, line: "Free best-practice templates, and where to get your numbers ready for funders." },
  { id: "governance", label: "Governance", Icon: Scale, line: "Contracts, policies and board documents, as editable templates." },
]
const SUBS = {
  legitimacy: [
    { id: "first", label: "First Impressions", Icon: Award },
    { id: "cards", label: "eBusiness Cards", Icon: CreditCard },
    { id: "accelerator", label: "Legitimacy Accelerator", Icon: Rocket },
    { id: "booster", label: "Full Legitimacy Booster", Icon: Award },
  ],
  governance: [
    { id: "legal", label: "Legal Boost", Icon: FileText },
    { id: "policy", label: "Policy Boost", Icon: BookOpen },
    { id: "board", label: "Board Boost", Icon: Users },
    { id: "complete", label: "Complete governance", Icon: Award },
  ],
}
const LEGACY_TAB = { "all-toolkits": "compliance" }

const unitLabel = (u) => (u === "year" ? " a year" : "")
const btn = { minHeight: 44, padding: "0 14px", borderRadius: 10, border: `1px solid ${C.brown}`, background: "#FFFFFF", color: C.brown, fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: FONT, display: "inline-flex", alignItems: "center", gap: 6 }
const primary = { ...btn, background: C.brown, color: "#FFFFFF" }

function Price({ excl, unit, from, size = 18 }) {
  return (
    <span style={{ display: "grid", gap: 2 }}>
      <span style={{ fontSize: size, fontWeight: 700, color: C.ink }}>{from ? "From " : ""}{rands(excl)}{unitLabel(unit)} <span style={{ fontSize: 12, fontWeight: 500, color: C.mute }}>excl. VAT</span></span>
      {excl > 0 && <span style={{ fontSize: 12.5, color: C.mute }}>{rands(withVat(excl))} incl. VAT</span>}
    </span>
  )
}

export function ItemCard({ item, picks, setPick, removePick }) {
  const chosen = picks[item.sku]
  const [tier, setTier] = useState(chosen || item.tiers[0].tier)
  useEffect(() => { if (chosen) setTier(chosen) }, [chosen])
  const tr = tierOf(item, tier)
  const on = !!chosen
  return (
    <article style={{ background: C.card, border: `1px solid ${on ? C.brown : C.line}`, boxShadow: on ? `0 0 0 1px ${C.brown}` : "none", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
      <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "flex-start" }}>
        <h4 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: C.ink }}>{item.name}</h4>
        {item.free && <span style={{ fontSize: 12, fontWeight: 700, color: C.done, background: "#E6F3EC", borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>Free</span>}
      </div>
      {item.recommended && <span style={{ fontSize: 12.5, color: C.info, fontWeight: 600 }}>Recommended for a {item.recommended}</span>}
      {item.tiers.length > 1 && (
        <div role="radiogroup" aria-label={`${item.name} tier`} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {item.tiers.map((x) => (
            <button key={x.tier} type="button" role="radio" aria-checked={tier === x.tier}
              onClick={() => { setTier(x.tier); if (on) setPick(item.sku, x.tier) }}
              style={{ minHeight: 36, padding: "0 12px", borderRadius: 999, border: `1px solid ${tier === x.tier ? C.brown : "#D3D2CE"}`, background: tier === x.tier ? C.tint : "#FFFFFF", color: tier === x.tier ? C.brown : C.ink, fontWeight: tier === x.tier ? 700 : 500, fontSize: 13, cursor: "pointer", fontFamily: FONT }}>
              {x.tier}
            </button>
          ))}
        </div>
      )}
      <p style={{ margin: 0, fontSize: 13.5, color: "#372C27", lineHeight: 1.45 }}>{tr.includes}</p>
      <div style={{ marginTop: "auto", display: "grid", gap: 8 }}>
        {!item.free && <Price excl={tr.price} unit={item.unit} from={tr.from} />}
        <div style={{ fontSize: 12.5, color: C.mute }}>{item.turnaround}{tr.scoped ? " · scoped before work starts" : ""}</div>
        {item.fee && <div style={{ fontSize: 12.5, color: C.mute, display: "flex", gap: 6 }}><Info size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />{item.fee}</div>}
        <button type="button" onClick={() => (on ? removePick(item.sku) : setPick(item.sku, tier))} aria-pressed={on} style={on ? { ...primary, justifyContent: "center" } : { ...btn, justifyContent: "center" }}>
          {on ? <><Check size={16} aria-hidden="true" /> Added</> : <><Plus size={16} aria-hidden="true" /> {item.free ? "Ask for it" : "Add"}</>}
        </button>
      </div>
    </article>
  )
}

export function BundleCard({ bundle, picks, choose, applied }) {
  const list = listPrice(bundle)
  const saving = list - bundle.price
  const covered = bundle.parts.every((p) => picks[p.sku] && (!p.tier || picks[p.sku] === p.tier))
  const active = applied.has(bundle.id)
  return (
    <article style={{ background: active ? C.tint : C.card, border: `1px solid ${active ? C.brown : C.line}`, borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <h4 style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>{bundle.name}</h4>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: C.done, whiteSpace: "nowrap" }}>Save {rands(saving)}</span>
      </div>
      <p style={{ margin: 0, fontSize: 13.5, color: "#372C27" }}>{bundle.what}</p>
      <div style={{ fontSize: 13, color: C.mute }}><s>{rands(list)}</s> list price</div>
      <Price excl={bundle.price} />
      <div style={{ fontSize: 12.5, color: C.mute }}>{bundle.turnaround}</div>
      <button type="button" onClick={() => choose(bundle)} disabled={covered} style={{ ...(active ? primary : btn), justifyContent: "center", marginTop: "auto", opacity: active ? 0.9 : 1 }}>
        {active ? <><Check size={16} aria-hidden="true" /> In your selection</> : covered ? "Covered by a bigger bundle" : "Choose this bundle"}
      </button>
    </article>
  )
}

export const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 250px), 1fr))", gap: 12 }
export function Group({ title, children, note }) {
  return (
    <section style={{ display: "grid", gap: 10 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: C.ink }}>{title}</h3>
        {note && <p style={{ margin: "4px 0 0", fontSize: 13.5, color: C.mute }}>{note}</p>}
      </div>
      {children}
    </section>
  )
}

function CardsPicker({ cards, setCards, planIdx }) {
  return (
    <Group title="eBusiness Cards" note="Digital business cards your team shares by link or QR code. Priced per year by the number of people.">
      <div style={grid}>
        {CARD_PLANS.map((p) => {
          const locked = p.needsPlan > planIdx
          const on = cards?.plan?.sku === p.sku
          const people = on ? cards.people : p.min || p.included
          const r = cardPrice(p, people)
          return (
            <article key={p.sku} style={{ background: C.card, border: `1px solid ${on ? C.brown : C.line}`, boxShadow: on ? `0 0 0 1px ${C.brown}` : "none", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
              <h4 style={{ margin: 0, fontSize: 15.5 }}>{p.name}</h4>
              <p style={{ margin: 0, fontSize: 13.5, color: "#372C27" }}>{p.line}</p>
              {locked ? (
                <div style={{ fontSize: 13.5, color: C.mute, marginTop: "auto" }}>
                  Comes with {p.needsPlan === 3 ? "Growth Suite" : "Matchmaking or Growth Suite"}. <a href="/billing/subscriptions" style={{ color: C.brown, fontWeight: 600 }}>See plans</a>
                </div>
              ) : (
                <>
                  <label style={{ display: "grid", gap: 4, fontSize: 13.5, fontWeight: 600 }}>
                    People
                    <input type="number" min={p.min || 1} max={p.max || 25} value={people}
                      onChange={(e) => setCards({ plan: p, people: e.target.value })}
                      style={{ minHeight: 44, border: "1px solid #D3D2CE", borderRadius: 10, padding: "0 12px", font: `400 15px ${FONT}`, width: 120 }} />
                  </label>
                  {r.quote ? <div style={{ fontSize: 13.5, color: C.review }}>26 or more people: we'll send a quotation.</div>
                    : r.overMax ? <div style={{ fontSize: 13.5, color: C.review }}>Premium covers up to 10 people. Choose Enterprise for more.</div>
                    : <Price excl={r.price} unit="year" />}
                  <button type="button" onClick={() => setCards(on ? null : { plan: p, people })} style={{ ...(on ? primary : btn), justifyContent: "center", marginTop: "auto" }} disabled={!on && r.overMax}>
                    {on ? <><Check size={16} aria-hidden="true" /> Added</> : <><Plus size={16} aria-hidden="true" /> Add</>}
                  </button>
                </>
              )}
            </article>
          )
        })}
      </div>
      <p style={{ margin: 0, fontSize: 12.5, color: C.mute }}>Renews yearly at the price then current; you can switch auto-renew off. Standard and Premium lapse if the plan that includes them ends.</p>
    </Group>
  )
}

function CapitalAppeal() {
  return (
    <div style={{ display: "grid", gap: 18 }}>
      <Group title="Free templates" note="Best-practice starting points from BIG. Download, fill in, then keep the finished document in My Documents so funders can see it.">
        <div style={grid}>
          {CAPITAL_TEMPLATES.map((tpl) => (
            <article key={tpl.id} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <h4 style={{ margin: 0, fontSize: 15.5 }}>{tpl.name}</h4>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.done, background: "#E6F3EC", borderRadius: 999, padding: "2px 8px", height: "fit-content" }}>Free</span>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: "#372C27" }}>{tpl.what}</p>
              <div style={{ fontSize: 12.5, color: C.mute }}>{tpl.format}</div>
              <a href={tpl.href} download style={{ ...primary, justifyContent: "center", textDecoration: "none", marginTop: "auto" }}><Download size={16} aria-hidden="true" /> Download</a>
            </article>
          ))}
        </div>
      </Group>
      <Group title="Get your numbers ready" note="Funders look at your financial records first. These are the places on BIG that help.">
        <div style={grid}>
          {CAPITAL_LINKS.map((l) => (
            <a key={l.href} href={l.href} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 16, display: "grid", gap: 6, textDecoration: "none", color: C.ink }}>
              <strong style={{ fontSize: 15 }}>{l.name}</strong>
              <span style={{ fontSize: 13.5, color: "#372C27" }}>{l.what}</span>
              <span style={{ fontSize: 13.5, color: C.brown, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}>{l.cta} <ExternalLink size={14} aria-hidden="true" /></span>
            </a>
          ))}
        </div>
      </Group>
    </div>
  )
}

export function Summary({ cart, picks, cards, clear, onRequest, removePick, setCards, ngo = false }) {
  const near = nearBundles(picks, { ngo })
  const empty = cart.lines.length === 0
  return (
    <aside aria-label="Your selection" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18, display: "grid", gap: 12, position: "sticky", top: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h3 style={{ margin: 0, fontSize: 17 }}>Your selection</h3>
        {!empty && <button type="button" onClick={clear} style={{ border: 0, background: "none", color: C.mute, fontSize: 13, cursor: "pointer", minHeight: 32 }}>Clear</button>}
      </div>
      {empty ? <p style={{ margin: 0, fontSize: 13.5, color: C.mute }}>Add services or a bundle. Bundle prices apply on their own when every part is in your selection.</p> : (
        <>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {cart.lines.map((l, i) => (
              <li key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{l.name}</span>{l.tier ? `, ${l.tier}` : ""}
                  {l.kind === "bundle" && <span style={{ display: "block", fontSize: 12.5, color: C.done }}>Bundle price, saves {rands(l.list - l.price)}</span>}
                  {l.note && <span style={{ display: "block", fontSize: 12.5, color: C.done }}>{l.note}</span>}
                </span>
                <span style={{ whiteSpace: "nowrap", fontWeight: 600 }}>{l.quote ? "Quote" : `${l.from || l.scoped ? "from " : ""}${rands(l.price)}${unitLabel(l.unit)}`}</span>
                <button type="button" aria-label={`Remove ${l.name}`} onClick={() => (l.kind === "cards" ? setCards(null) : l.kind === "bundle" ? l.skus.forEach(removePick) : removePick(l.sku))}
                  style={{ border: 0, background: "none", color: C.mute, cursor: "pointer", minWidth: 28, minHeight: 28 }}><X size={14} /></button>
              </li>
            ))}
          </ul>
          <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 10, display: "grid", gap: 4, fontSize: 14 }}>
            {cart.savings > 0 && <div style={{ display: "flex", justifyContent: "space-between", color: C.done, fontWeight: 600 }}><span>You save</span><span>{rands(cart.savings)}</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>Subtotal (excl. VAT)</span><span>{rands(cart.subtotal)}</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", color: C.mute }}><span>VAT (15%)</span><span>{rands(cart.vat)}</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 16 }}><span>Total</span><span>{cart.hasFrom ? "from " : ""}{rands(cart.total)}</span></div>
          </div>
          {cart.hasFrom && <p style={{ margin: 0, fontSize: 12.5, color: C.mute }}>"From" prices are confirmed in writing after we scope the work.</p>}
          {cart.hasRecurring && <p style={{ margin: 0, fontSize: 12.5, color: C.mute }}>Yearly items renew at the price then current. We remind you 30 and 7 days before.</p>}
          {cart.fees.length > 0 && (
            <div style={{ fontSize: 12.5, color: C.mute, display: "grid", gap: 4 }}>
              <strong style={{ color: C.ink, fontSize: 13 }}>Not part of BIG's price</strong>
              {cart.fees.map((f) => <span key={f}>{f}</span>)}
            </div>
          )}
        </>
      )}
      {near.slice(0, 2).map(({ b, missing }) => (
        <div key={b.id} style={{ fontSize: 12.5, background: C.soft, borderRadius: 10, padding: "8px 10px", color: "#372C27" }}>
          Add {missing.map((p) => `${itemBySku[p.sku].name}${p.tier ? ` (${p.tier})` : ""}`).join(" and ")} to get the {b.name} price.
        </div>
      ))}
      <button type="button" onClick={onRequest} disabled={empty} style={{ ...primary, justifyContent: "center", opacity: empty ? 0.5 : 1 }}>
        {PAYMENTS_LIVE ? "Continue" : "Send this to the BIG team"}
      </button>
      {!PAYMENTS_LIVE && <p style={{ margin: 0, fontSize: 12.5, color: C.mute }}>Card payments open soon. Until then nothing is charged: we confirm scope and price with you first.</p>}
    </aside>
  )
}

export function RequestDialog({ cart, onClose, onSent, disclaimers = DISCLAIMERS, licenceLine = "Templates are for my business's own use. I won't resell or share them, and I'll have them checked by my own attorney where needed.", catalogueVersion = "v1.1" }) {
  const [notes, setNotes] = useState("")
  const [agree, setAgree] = useState(false)
  const [licence, setLicence] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const send = async () => {
    setBusy(true); setError("")
    try {
      const user = getAuth().currentUser
      if (!user) throw new Error("Sign in to send a request.")
      await addDoc(collection(db, "growthToolsPurchases"), {
        userId: user.uid, userEmail: user.email || null,
        packageName: cart.lines.map((l) => `${l.name}${l.tier ? ` (${l.tier})` : ""}`).join(", "),
        type: "improve_big_score", status: "Requested", paymentStatus: "not_charged", deliveryStatus: "awaiting_scope",
        lines: cart.lines.map((l) => ({ kind: l.kind, sku: l.sku || null, bundleId: l.kind === "bundle" ? l.id : null, skus: l.skus || null, name: l.name, tier: l.tier || null, priceExclVat: l.price, from: !!(l.from || l.scoped), quote: !!l.quote, unit: l.unit || "once", gaps: [...new Set([l.sku, ...(l.skus || [])].flatMap((k) => (itemBySku[k] && itemBySku[k].gaps) || []))] })),
        subtotalExclVat: cart.subtotal, vat: cart.vat, totalInclVat: cart.total, savings: cart.savings, hasFrom: cart.hasFrom,
        thirdPartyFees: cart.fees, notes: notes.trim() || null, disclaimersAccepted: true, templateLicenceAccepted: cart.hasTemplates ? true : null,
        catalogueVersion, createdAt: serverTimestamp(),
      })
      onSent()
    } catch (e) {
      console.error("Request not sent:", e)
      setError(e.message === "Sign in to send a request." ? e.message : "We couldn't send your request. Nothing was lost. Try again.")
      setBusy(false)
    }
  }
  return (
    <div role="presentation" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(28,28,28,0.45)", display: "grid", placeItems: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label="Send your selection" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && onClose()}
        style={{ background: "#FFFFFF", borderRadius: 16, padding: 22, width: "min(560px, 100%)", maxHeight: "90vh", overflowY: "auto", display: "grid", gap: 14, fontFamily: FONT }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Send this to the BIG team</h2>
        <p style={{ margin: 0, fontSize: 14, color: "#372C27" }}>We confirm scope, price and timing with you before any work starts. Total {cart.hasFrom ? "from " : ""}{rands(cart.total)} incl. VAT. Nothing is charged now.</p>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600 }}>
          Anything we should know? (optional)
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="For example: our annual returns for 2024 and 2025 are overdue."
            style={{ border: "1px solid #D3D2CE", borderRadius: 10, padding: "10px 12px", font: `400 15px ${FONT}` }} />
        </label>
        <div style={{ background: C.soft, borderRadius: 12, padding: "12px 14px", fontSize: 13, color: "#372C27", display: "grid", gap: 6 }}>
          <strong style={{ fontSize: 13.5 }}>Please read</strong>
          {disclaimers.map((d) => <span key={d}>{d}</span>)}
        </div>
        <label style={{ display: "flex", gap: 10, fontSize: 14, alignItems: "flex-start" }}>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2, accentColor: C.brown }} />
          I have read the points above.
        </label>
        {cart.hasTemplates && (
          <label style={{ display: "flex", gap: 10, fontSize: 14, alignItems: "flex-start" }}>
            <input type="checkbox" checked={licence} onChange={(e) => setLicence(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2, accentColor: C.brown }} />
            {licenceLine}
          </label>
        )}
        {error && <div role="alert" style={{ color: "#8E241C", fontSize: 13.5 }}>{error}</div>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} style={btn}>Back</button>
          <button type="button" onClick={send} disabled={!agree || (cart.hasTemplates && !licence) || busy} style={{ ...primary, opacity: !agree || (cart.hasTemplates && !licence) || busy ? 0.5 : 1 }}>{busy ? "Sending…" : "Send request"}</button>
        </div>
      </div>
    </div>
  )
}

export function MyRequests({ refresh }) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    const user = getAuth().currentUser
    if (!user) return
    getDocs(query(collection(db, "growthToolsPurchases"), where("userId", "==", user.uid), where("status", "==", "Requested")))
      .then((s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.type === "improve_big_score")))
      .catch(() => setRows([]))
  }, [refresh])
  if (!rows.length) return null
  return (
    <section style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18, display: "grid", gap: 8 }}>
      <h3 style={{ margin: 0, fontSize: 17 }}>Your requests</h3>
      {rows.map((r) => (
        <div key={r.id} style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", fontSize: 13.5, borderTop: `1px solid ${C.line}`, paddingTop: 8 }}>
          <span style={{ flex: "1 1 260px" }}>{r.packageName}</span>
          <span style={{ color: C.mute }}>{r.hasFrom ? "from " : ""}{rands(r.totalInclVat || 0)} incl. VAT</span>
          <span style={{ color: C.review, fontWeight: 600 }}>Waiting for scope</span>
        </div>
      ))}
    </section>
  )
}

export default function ImproveShop() {
  const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "")
  const startTab = LEGACY_TAB[params.get("tab")] || params.get("tab")
  const [tab, setTab] = useState(TABS.some((x) => x.id === startTab) ? startTab : "compliance")
  const [sub, setSub] = useState({ legitimacy: "first", governance: "legal" })
  const [picks, setPicks] = useState(() => { try { return JSON.parse(sessionStorage.getItem("improvePicks") || "{}") } catch { return {} } })
  const [cards, setCards] = useState(null)
  const [planIdx, setPlanIdx] = useState(0)
  const [dialog, setDialog] = useState(false)
  const [sent, setSent] = useState(0)
  const [toast, setToast] = useState(false)
  useEffect(() => { if (!toast) return undefined; const id = setTimeout(() => setToast(false), 6000); return () => clearTimeout(id) }, [toast])

  useEffect(() => { try { sessionStorage.setItem("improvePicks", JSON.stringify(picks)) } catch { /* storage unavailable */ } }, [picks])
  useEffect(() => {
    const user = getAuth().currentUser
    if (!user) return
    getDoc(doc(db, "users", user.uid)).then((s) => setPlanIdx(readAccount(s.exists() ? s.data() : {}).idx)).catch(() => {})
  }, [])

  const setPick = (sku, tierName) => setPicks((p) => ({ ...p, [sku]: tierName }))
  const removePick = (sku) => setPicks((p) => { const n = { ...p }; delete n[sku]; return n })
  const choose = (b) => setPicks((p) => { const n = { ...p }; b.parts.forEach((x) => { n[x.sku] = x.tier || itemBySku[x.sku].tiers[0].tier }); return n })
  const cart = useMemo(() => priceCart(picks, cards), [picks, cards])
  const applied = useMemo(() => new Set(cart.lines.filter((l) => l.kind === "bundle").map((l) => l.id)), [cart])

  const T = TABS.find((x) => x.id === tab)
  const subId = sub[tab]
  const itemsFor = (filter) => ITEMS.filter(filter)
  // Show bundles smallest first, so Digital foundation leads First Impressions.
  const bundlesFor = (filter) => BUNDLES.filter(filter).sort((a, b) => a.parts.length - b.parts.length)
  const groupsOf = (items) => [...new Set(items.map((i) => i.group || ""))].map((g) => [g, items.filter((i) => (i.group || "") === g)])

  let body = null
  if (tab === "compliance") {
    const items = itemsFor((i) => i.toolkit === "compliance")
    body = (
      <>
        <Group title="Save with a bundle"><div style={grid}>{bundlesFor((b) => b.toolkit === "compliance").map((b) => <BundleCard key={b.id} bundle={b} picks={picks} choose={choose} applied={applied} />)}</div></Group>
        {groupsOf(items).map(([g, list]) => <Group key={g} title={g}><div style={grid}>{list.map((i) => <ItemCard key={i.sku} item={i} picks={picks} setPick={setPick} removePick={removePick} />)}</div></Group>)}
      </>
    )
  } else if (tab === "legitimacy") {
    if (subId === "cards") body = <CardsPicker cards={cards} setCards={setCards} planIdx={planIdx} />
    else if (subId === "booster") body = <Group title="Full Legitimacy Booster" note="Everything a buyer checks online, in one order."><div style={grid}>{bundlesFor((b) => b.sub === "booster").map((b) => <BundleCard key={b.id} bundle={b} picks={picks} choose={choose} applied={applied} />)}</div></Group>
    else {
      const items = itemsFor((i) => i.toolkit === "legitimacy" && i.sub === subId)
      body = (
        <>
          <Group title="Save with a bundle"><div style={grid}>{bundlesFor((b) => b.toolkit === "legitimacy" && b.sub === subId).map((b) => <BundleCard key={b.id} bundle={b} picks={picks} choose={choose} applied={applied} />)}</div></Group>
          {groupsOf(items).map(([g, list]) => <Group key={g} title={g || "Services"} note={g === "Digital foundation" ? "Your domain, hosting and email: the basics that make the rest work." : undefined}><div style={grid}>{list.map((i) => <ItemCard key={i.sku} item={i} picks={picks} setPick={setPick} removePick={removePick} />)}</div></Group>)}
        </>
      )
    }
  } else if (tab === "fundability") {
    body = <CapitalAppeal />
  } else if (tab === "governance") {
    if (subId === "complete") body = <Group title="Complete governance" note="Legal bundle, all 13 policies and the full Board Boost."><div style={grid}>{bundlesFor((b) => b.sub === "complete").map((b) => <BundleCard key={b.id} bundle={b} picks={picks} choose={choose} applied={applied} />)}</div></Group>
    else {
      const items = itemsFor((i) => i.toolkit === "governance" && i.sub === subId)
      const bundles = bundlesFor((b) => b.toolkit === "governance" && b.sub === subId)
      body = (
        <>
          {bundles.length > 0 && <Group title="Save with a bundle"><div style={grid}>{bundles.map((b) => <BundleCard key={b.id} bundle={b} picks={picks} choose={choose} applied={applied} />)}</div></Group>}
          <Group title={SUBS.governance.find((s) => s.id === subId)?.label} note={subId === "board" ? "Packs are matched to your Public Interest Score. That is a recommendation only; buy whichever fits." : undefined}>
            <div style={grid}>{items.map((i) => <ItemCard key={i.sku} item={i} picks={picks} setPick={setPick} removePick={removePick} />)}</div>
          </Group>
        </>
      )
    }
  }

  return (
    <div className="improve-shop" style={{ display: "grid", gap: 16, fontFamily: FONT, color: C.ink }}>
      <VisStyle />
      <style>{`
        .improve-shop .is-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start}
        .improve-shop button:focus-visible,.improve-shop a:focus-visible{outline:2px solid ${C.earth};outline-offset:2px}
        @media (max-width: 960px){.improve-shop .is-layout{grid-template-columns:minmax(0,1fr)}.improve-shop .is-layout aside{position:static !important}}
      `}</style>
      <PageHero kind="growth" title="Fix what holds your score back." line="Services and templates for the gaps funders and buyers check first. Your BIG Score moves when the evidence is in your profile and checked, not when you buy."
        stats={[{ n: 4, label: "areas" }, { n: "Free", label: "capital templates" }]}>
        <div role="tablist" aria-label="Areas" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {TABS.map(({ id, label }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); window.history.replaceState({}, "", `${window.location.pathname}?tab=${id}`) }}
              style={{ minHeight: 40, padding: "0 14px", background: tab === id ? "#F2F0E6" : "transparent", color: tab === id ? "#372C27" : "#FFFFFF", border: "1px solid rgba(255,255,255,0.45)", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
              {label}
            </button>
          ))}
        </div>
      </PageHero>

      <GapJourney picks={picks} onAdd={(sku, tierName, area) => { setPick(sku, tierName); setTab(area); if (area === "legitimacy") setSub((x) => ({ ...x, legitimacy: "first" })) }} />

      <div className={tab === "fundability" ? undefined : "is-layout"}>
        <div style={{ display: "grid", gap: 18, minWidth: 0 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}><T.Icon size={22} color={C.brown} aria-hidden="true" /> {T.label}</h2>
            <p style={{ margin: "4px 0 0", fontSize: 14.5, color: C.mute }}>{T.line}</p>
          </div>
          {SUBS[tab] && (
            <div role="tablist" aria-label={`${T.label} toolkits`} style={{ display: "flex", gap: 4, borderBottom: `1px solid ${C.line}`, overflowX: "auto" }}>
              {SUBS[tab].map((s) => (
                <button key={s.id} type="button" role="tab" aria-selected={subId === s.id} onClick={() => setSub((x) => ({ ...x, [tab]: s.id }))}
                  style={{ border: 0, background: "none", padding: "10px 14px", minHeight: 44, cursor: "pointer", fontFamily: FONT, fontSize: 14, fontWeight: subId === s.id ? 700 : 500, color: subId === s.id ? C.brown : C.mute, borderBottom: `2px solid ${subId === s.id ? C.brown : "transparent"}`, marginBottom: -1, whiteSpace: "nowrap" }}>
                  {s.label}
                </button>
              ))}
            </div>
          )}
          {body}
          <MyRequests refresh={sent} />
          <section style={{ background: C.soft, borderRadius: 14, padding: "14px 16px", fontSize: 13, color: "#372C27", display: "grid", gap: 6 }}>
            <strong style={{ fontSize: 14 }}>Good to know</strong>
            {DISCLAIMERS.map((d) => <span key={d}>{d}</span>)}
            <span>Prefer to do it yourself? Most of these have free official routes (CIPC, SARS eFiling, the B-BBEE EME affidavit). Ask an advisor on <a href="/requests/advisors" style={{ color: C.brown, fontWeight: 600 }}>Find an advisor</a>.</span>
          </section>
        </div>
        {tab !== "fundability" && (
          <Summary cart={cart} picks={picks} cards={cards} clear={() => { setPicks({}); setCards(null) }} onRequest={() => setDialog(true)} removePick={removePick} setCards={setCards} />
        )}
      </div>

      {dialog && <RequestDialog cart={cart} onClose={() => setDialog(false)} onSent={() => { setDialog(false); setPicks({}); setCards(null); setSent((n) => n + 1); setToast(true) }} />}
      {toast && <div role="status" style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 3000, background: C.ink, color: "#FFFFFF", borderRadius: 12, padding: "12px 16px", fontSize: 14, fontWeight: 600 }}>Sent. We'll confirm scope and price with you before any work starts.</div>}
    </div>
  )
}
