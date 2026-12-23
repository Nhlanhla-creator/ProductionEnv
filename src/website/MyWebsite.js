/**
 * My Website (/my-website). Website Integration brief v2, phase 1 (14 Dec 2026).
 *
 * The menu item always opens this page, in the same tab (21 Dec 2026). With an address, BIG's server checks the site
 * is live: if it is, "Open website" opens it in a new tab; if not, the page says the website isn't active. Otherwise: set up a website, fix an invalid address, or (with a website)
 * see the integration level and what BIG could publish, with the privacy rules. Nothing is published here.
 * The address lives only in the Universal Profile (contactDetails.website).
 */
import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Globe, ExternalLink, Check, Lock, AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react"
import { BRAND, INK, STATUS, TYPE, FONT, RADIUS, ui, KIT_CSS } from "../design/kit"
import { useCompanyWebsite, checkWebsite, saveWebsite, openWebsite, checkWebsiteLive } from "./companyWebsite"
import { LEVELS, levelFor } from "./channels"
import { useNgoAccount } from "../smses/ngo/useNgoAccount"
import { NGO_GOAL_EARN_INCOME } from "../smses/ngo/ngoMenu"

const named = (a) => (Array.isArray(a) ? a.filter((x) => String(x?.name || "").trim()) : [])
const list = (a) => (Array.isArray(a) ? a.filter(Boolean) : [])

/** What BIG could publish to the website, where it comes from and the rule that applies (brief sections 5.1 and 11). */
export const PUBLISH_MAP = [
  { page: "About us", source: "Entity overview", rule: "approve", has: (p) => !!p.entityOverview?.businessDescription },
  { page: "Products and services", source: "Products and services", rule: "approve", has: (p) => named(p.productsServices?.offerings).length > 0 },
  { page: "Our capabilities", source: "Offering capability details", rule: "approve", has: (p) => named(p.productsServices?.offerings).some((o) => o.description) },
  { page: "Industries we serve", source: "Sectors and offering industries", rule: "approve", has: (p) => list(p.entityOverview?.economicSectors).length > 0 || named(p.productsServices?.offerings).some((o) => list(o.industries).length) },
  { page: "Our leadership", source: "Ownership and management", rule: "person", has: (p) => named(p.ownershipManagement?.directors).length + named(p.ownershipManagement?.executives).length > 0 },
  { page: "Our clients", source: "Customer references", rule: "consent", has: (p) => named(p.productsServices?.keyClients).length > 0 },
  { page: "Certifications and accreditations", source: "Legal and compliance", rule: "approve", has: (p) => !!p.legalCompliance?.bbbeeLevel || list(p.operationsOverview?.industryAccreditations).length > 0 },
  { page: "Where we work", source: "Operating countries and provinces", rule: "approve", has: (p) => list(p.entityOverview?.operatingProvinces).length + list(p.entityOverview?.operatingCountries).length > 0 },
  { page: "Contact us", source: "Contact details", rule: "approve", has: (p) => !!(p.contactDetails?.email || p.contactDetails?.businessPhone) },
  { page: "Logo and brand", source: "Brand assets", rule: "open", has: (p) => !!p.brandAssets?.companyLogo },
  { page: "Company profile (PDF)", source: "Company Profile from My Profile", rule: "approve", has: (p) => !!p.entityOverview?.registeredName },
]
export const RULES = {
  approve: "Only after you approve it",
  person: "Only with each person's agreement",
  consent: "Only with the customer's consent",
  open: "Can be published",
}
/** Never published automatically, whatever the connection (brief section 11). */
export const PRIVATE = [
  ["Financial statements and shareholder registers", "Private unless you choose to share them"],
  ["ID documents", "Never published automatically"],
  ["Tax numbers and tax clearance PINs", "Restricted"],
  ["Your BIG Score", "Never published automatically"],
  ["Growth Suite KPIs and internal performance", "Private unless you choose to share them"],
]

const Panel = ({ children, style }) => <section style={{ ...ui.card, padding: 24, display: "grid", gap: 14, alignContent: "start", ...style }}>{children}</section>
const Badge = ({ tone, children }) => {
  const [c, b] = { good: [STATUS.good, STATUS.goodSoft], warn: ["#8A5300", STATUS.warnSoft], bad: [STATUS.bad, STATUS.badSoft], muted: [INK.muted, "#F1F1F1"] }[tone] || [INK.muted, "#F1F1F1"]
  return <span style={{ fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span>
}
const GlobeTile = ({ size = 64 }) => (
  <div aria-hidden="true" style={{ width: size, height: size, borderRadius: "50%", background: "#EFE6DC", color: BRAND.oldCopper, display: "grid", placeItems: "center", flexShrink: 0 }}>
    <Globe size={Math.round(size * 0.42)} strokeWidth={1.75} />
  </div>
)

function AddressForm({ site, initial = "", onSaved, cta = "Save my website" }) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const check = value.trim() ? checkWebsite(value) : null
  const submit = async (e) => {
    e.preventDefault()
    if (!check || check.status !== "ok") { setErr(check?.reason || "Add your website address."); return }
    setBusy(true); setErr(null)
    try { const ok = await saveWebsite(site.profileId, value); onSaved?.(ok) } catch (x) { setErr(x.message || "We couldn't save the address. Try again.") }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} noValidate style={{ display: "grid", gap: 10 }}>
      <label style={ui.label} htmlFor="mw-address">Website address
        <input id="mw-address" type="text" inputMode="url" autoComplete="url" value={value} placeholder="oceanbluemine.co.za"
          onChange={(e) => { setValue(e.target.value); setErr(null) }} aria-invalid={!!err} aria-describedby="mw-help" style={{ ...ui.field, fontSize: 15 }} />
      </label>
      <div id="mw-help" role={err ? "alert" : undefined} style={{ ...TYPE.small, color: err ? STATUS.bad : INK.muted }}>
        {err || (check?.status === "ok" ? `We'll open ${check.url}` : "You can leave out https://. It's saved to My Profile, under Contact details.")}
      </div>
      <div><button type="submit" disabled={busy} style={{ ...ui.primary, opacity: busy ? 0.7 : 1 }}>{busy ? "Saving…" : cta}</button></div>
    </form>
  )
}

/** "Prefer your own supplier?" with a link to buying requests. Left out for NGOs that don't see that page (QA NGO-09). */
function AskSuppliers() {
  const ngo = useNgoAccount()
  if (ngo.isNgo && !ngo.goals.has(NGO_GOAL_EARN_INCOME)) return null
  return <>Prefer your own supplier?{" "}<a href="/requests/products-services" style={{ color: BRAND.oldCopper, fontWeight: 600 }}>Ask suppliers on BIG Marketplace</a>.</>
}

/** No website yet: the digital-presence journey (brief section 3). */
function Setup({ site }) {
  const navigate = useNavigate()
  const [have, setHave] = useState(false)
  const owner = site.mode === "owner"
  return (
    <Panel style={{ justifyItems: "center", textAlign: "center", padding: "40px 24px" }}>
      <GlobeTile size={88} />
      <h1 style={{ ...TYPE.h1, color: INK.ink, margin: 0 }}>Your organisation deserves a digital home.</h1>
      <p style={{ margin: 0, maxWidth: 560 }}>
        {owner
          ? "Connect the website you already have, or get one built. Buyers and funders look you up online first, and a website is one of the First Impressions checks in your BIG Score."
          : site.mode === "member"
            ? "Your company hasn't added a website yet. The company owner adds it in My Profile, under Contact details."
            : `${site.company || "This company"} hasn't added a website yet.`}
      </p>
      {owner && !have && (
        <div style={{ display: "grid", gap: 10, width: "100%", maxWidth: 520 }}>
          <button type="button" onClick={() => navigate("/growth/improve-big-score?tab=legitimacy")} style={{ ...ui.primary, padding: "13px 16px", fontSize: 15 }}>Create my website</button>
          <button type="button" onClick={() => setHave(true)} style={{ ...ui.button, padding: "13px 16px", fontSize: 15 }}>I already have a website</button>
          <button type="button" onClick={() => navigate("/dashboard")} style={{ ...ui.quiet, justifyContent: "center", color: INK.muted, fontWeight: 500, padding: 8 }}>Set up my website later</button>
        </div>
      )}
      {owner && have && (
        <div style={{ width: "100%", maxWidth: 520, textAlign: "left" }}>
          <AddressForm site={site} />
          <button type="button" onClick={() => setHave(false)} style={{ ...ui.quiet, marginTop: 10, color: INK.muted, fontWeight: 500 }}>Back</button>
        </div>
      )}
      {owner && (
        <p style={{ ...TYPE.small, color: INK.muted, margin: 0, maxWidth: 560 }}>
          "Create my website" shows BIG's website packages in Improve Your BIG Score. <AskSuppliers />
        </p>
      )}
    </Panel>
  )
}

/** The address in the profile doesn't work: say why and let the owner correct it. */
function Fix({ site }) {
  const owner = site.mode === "owner"
  return (
    <Panel style={{ borderColor: "#F0C9C4" }}>
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 10, background: STATUS.badSoft, color: STATUS.bad, display: "grid", placeItems: "center", flexShrink: 0 }}><AlertTriangle size={20} /></div>
        <div style={{ display: "grid", gap: 4, minWidth: 0, flex: "1 1 240px" }}>
          <h1 style={{ ...TYPE.h2, color: INK.ink, margin: 0 }}>The website address in {owner ? "your" : "the company"} profile doesn't work</h1>
          <p style={{ margin: 0, overflowWrap: "anywhere" }}>It says <strong style={{ color: INK.ink }}>{site.raw}</strong>. {site.reason}</p>
        </div>
      </div>
      {owner
        ? <>
            <AddressForm site={site} initial={/^[^/@\s]+@([^/\s]+)$/.test(site.raw) ? site.raw.split("@")[1] : site.raw} cta="Save the correct address" />
            <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>No website yet? <a href="/growth/improve-big-score?tab=legitimacy" style={{ color: BRAND.oldCopper, fontWeight: 600 }}>See BIG's website packages</a> or <a href="/requests/products-services" style={{ color: BRAND.oldCopper, fontWeight: 600 }}>ask suppliers on BIG Marketplace</a>.</p>
          </>
        : <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>{site.mode === "member" ? "The company owner can correct it in My Profile, under Contact details." : "The company can correct it in its profile."}</p>}
    </Panel>
  )
}

/** The address is fine but nothing answers there: the website isn't active. */
function NotActive({ site, onRetry, checking }) {
  const navigate = useNavigate()
  const owner = site.mode === "owner"
  return (
    <Panel style={{ justifyItems: "center", textAlign: "center", padding: "40px 24px" }}>
      <GlobeTile size={88} />
      <h1 style={{ ...TYPE.h2, color: INK.ink, margin: 0 }}>{owner ? "Your website is not active" : `${site.company || "This company"}'s website is not active`}</h1>
      <p style={{ margin: 0, maxWidth: 560 }}>
        We couldn't reach <strong style={{ color: INK.ink, overflowWrap: "anywhere" }}>{site.host}</strong>. It may not be set up yet, or its domain or hosting may have lapsed.
        {owner ? " Buyers and funders look you up online first, and a working website is one of the First Impressions checks in your BIG Score." : ""}
      </p>
      {owner && (
        <div style={{ display: "grid", gap: 10, width: "100%", maxWidth: 520 }}>
          <button type="button" onClick={() => navigate("/growth/improve-big-score?tab=legitimacy")} style={{ ...ui.primary, padding: "13px 16px", fontSize: 15 }}>Sign up for a website</button>
          <button type="button" onClick={() => navigate("/profile?section=contactDetails")} style={{ ...ui.button, padding: "13px 16px", fontSize: 15 }}>Change the address</button>
        </div>
      )}
      <button type="button" onClick={onRetry} disabled={checking} style={{ ...ui.quiet, color: INK.muted, fontWeight: 500 }}><RefreshCw size={14} aria-hidden="true" /> {checking ? "Checking..." : "Check again"}</button>
      {owner && (
        <p style={{ ...TYPE.small, color: INK.muted, margin: 0, maxWidth: 560 }}>
          "Sign up for a website" shows BIG's website packages. <AskSuppliers />
        </p>
      )}
    </Panel>
  )
}

/** Checks the site is live before offering to open it. */
function Live({ site }) {
  const [state, setState] = useState({ checking: true, live: null })
  const run = () => { setState((x) => ({ ...x, checking: true })); checkWebsiteLive(site.url).then((r) => setState({ checking: false, live: r.live })) }
  useEffect(run, [site.url]) // eslint-disable-line react-hooks/exhaustive-deps
  if (state.checking && state.live === null) return <div role="status" style={{ color: INK.muted }}>Checking {site.host}…</div>
  // If the check itself couldn't run, show the website as before rather than call it inactive.
  if (state.live === false) return <NotActive site={site} onRetry={run} checking={state.checking} />
  return <Linked site={site} />
}

function Linked({ site }) {
  const level = levelFor(true)
  return (
    <>
      <Panel>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <GlobeTile />
          <div style={{ display: "grid", gap: 2, minWidth: 0, flex: "1 1 220px" }}>
            <h1 style={{ ...TYPE.h2, color: INK.ink, margin: 0 }}>{site.company ? `${site.company} website` : "Your website"}</h1>
            <div style={{ color: INK.muted, overflowWrap: "anywhere" }}>{site.host}</div>
          </div>
          <button type="button" onClick={() => openWebsite(site.url)} style={ui.primary}>Open website <ExternalLink size={15} aria-hidden="true" /></button>
        </div>
        {site.mode === "owner" && (
          <p style={{ ...TYPE.small, color: INK.muted, margin: 0 }}>
            The address comes from My Profile. <a href="/profile?section=contactDetails" style={{ color: BRAND.oldCopper, fontWeight: 600 }}>Change it in Contact details</a> and My Website follows.
          </p>
        )}
      </Panel>

      <Panel>
        <h2 style={{ ...TYPE.h3, color: INK.ink, margin: 0 }}>How connected your website is</h2>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid" }}>
          {LEVELS.map((l, i) => {
            const done = l.n <= level
            const next = l.n === level + 1
            return (
              <li key={l.n} style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: i ? `1px solid ${INK.line}` : "none", alignItems: "flex-start" }}>
                <div aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, display: "grid", placeItems: "center", fontWeight: 600, background: done ? BRAND.birch : "#EFE6DC", color: done ? "#FFFFFF" : BRAND.oldCopper }}>{done ? <Check size={18} /> : l.n}</div>
                <div style={{ display: "grid", gap: 2, flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <strong style={{ color: INK.ink }}>{l.title}</strong>
                    {done && <Badge tone="good">Done</Badge>}
                    {next && <Badge tone="muted">Next</Badge>}
                  </div>
                  <span style={{ ...TYPE.small, color: INK.muted }}>{l.line}</span>
                  {next && site.mode === "owner" && (
                    <a href="/growth/marketing-studio?tab=channels" style={{ ...TYPE.small, color: BRAND.oldCopper, fontWeight: 600 }}>Choose your website platform in Publishing channels</a>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </Panel>
      {site.mode !== "viewer" && <PublishPreview profile={site.profile} />}
    </>
  )
}

/** What the website could show from BIG, and what never goes public without the company deciding. */
export function PublishPreview({ profile = {} }) {
  return (
    <Panel>
      <div style={{ display: "grid", gap: 4 }}>
        <h2 style={{ ...TYPE.h3, color: INK.ink, margin: 0 }}>What BIG could publish to your website</h2>
        <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>Nothing is published yet. When publishing is set up, each page comes from your profile and goes out only under the rule shown. You see a preview before anything goes live.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 250px), 1fr))", gap: 10 }}>
        {PUBLISH_MAP.map((r) => {
          const ready = r.has(profile)
          return (
            <div key={r.page} style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 6, alignContent: "start", background: ready ? INK.card : INK.canvas }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <strong style={{ color: INK.ink, fontSize: 15 }}>{r.page}</strong>
                {ready ? <Badge tone="good">In your profile</Badge> : <Badge tone="muted">Not added yet</Badge>}
              </div>
              <span style={{ ...TYPE.small, color: INK.muted }}>From {r.source}</span>
              <span style={{ ...TYPE.small, color: INK.body }}>{RULES[r.rule]}</span>
            </div>
          )
        })}
      </div>
      <div style={{ background: INK.warm, borderRadius: RADIUS.card, padding: 16, display: "grid", gap: 8 }}>
        <strong style={{ color: INK.ink, display: "flex", gap: 8, alignItems: "center" }}><Lock size={16} aria-hidden="true" /> Never published automatically</strong>
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
          {PRIVATE.map(([what, rule]) => <li key={what} style={TYPE.small}><span style={{ color: INK.ink, fontWeight: 600 }}>{what}:</span> {rule.toLowerCase()}.</li>)}
        </ul>
        <span style={{ ...TYPE.small, color: INK.muted }}>Your website never gets direct access to your profile or My Documents.</span>
      </div>
    </Panel>
  )
}

export default function MyWebsite() {
  const site = useCompanyWebsite()
  const navigate = useNavigate()
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/dashboard"))
  return (
    <div className="big-kit" style={{ padding: "24px 24px 48px", boxSizing: "border-box", maxWidth: 980, display: "grid", gap: 20, fontFamily: FONT.body, color: INK.body, ...TYPE.body }}>
      <style>{KIT_CSS}</style>
      <button type="button" onClick={back} style={{ ...ui.quiet, justifySelf: "start", color: INK.body }}><ArrowLeft size={16} aria-hidden="true" /> Back</button>
      {site.loading
        ? <div role="status" style={{ color: INK.muted }}>Loading your website…</div>
        : site.status === "ok" ? <Live site={site} /> : site.status === "invalid" ? <Fix site={site} /> : <Setup site={site} />}
    </div>
  )
}
