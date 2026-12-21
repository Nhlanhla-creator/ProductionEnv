/**
 * Marketing Studio > Publishing channels. Website Integration brief v2, section 7 (14 Dec 2026).
 *
 * The Universal Profile keeps the website and social addresses; this page sets up how content gets there.
 * A URL alone never authorises publishing. Until the backend round, every channel is assisted:
 * BIG prepares the approved content and the company posts it. No connection is faked.
 */
import React from "react"
import { Globe, Linkedin, Facebook, Instagram, Youtube, Mail, Video, ExternalLink } from "lucide-react"
import { BRAND, INK, STATUS, TYPE, RADIUS, ui } from "../../design/kit"
import { useCompanyWebsite, openWebsite, checkWebsite } from "../../website/companyWebsite"
import { useChannels, PLATFORMS, platformOf, DESTINATIONS, SOCIALS } from "../../website/channels"

const ICONS = { linkedin: Linkedin, facebook: Facebook, instagram: Instagram, youtube: Youtube, tiktok: Video, email: Mail }
const TONES = { good: [STATUS.good, STATUS.goodSoft], warn: ["#8A5300", STATUS.warnSoft], bad: [STATUS.bad, STATUS.badSoft], info: ["#1F5F6E", STATUS.infoSoft], muted: [INK.muted, "#F1F1F1"] }
const Tag = ({ tone = "muted", children }) => { const [c, b] = TONES[tone]; return <span style={{ fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span> }
const Fact = ({ label, children }) => <div style={{ display: "grid", gap: 2, minWidth: 0 }}><span style={{ ...TYPE.small, color: INK.muted }}>{label}</span><span style={{ color: INK.ink, overflowWrap: "anywhere" }}>{children}</span></div>
const when = (iso) => new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

export default function PublishingChannels() {
  const site = useCompanyWebsite()
  const [rec, update] = useChannels(site.profileId)
  const canEdit = site.mode !== "viewer"
  const plat = platformOf(rec.website.platform)
  const cd = site.profile?.contactDetails || {}
  const siteTag = site.status === "ok" ? <Tag tone="good">Linked</Tag> : site.status === "invalid" ? <Tag tone="bad">Address needs fixing</Tag> : <Tag tone="muted">No website yet</Tag>

  if (site.loading) return <div role="status" style={{ color: INK.muted }}>Loading your channels…</div>
  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "grid", gap: 4 }}>
        <h1 style={{ ...TYPE.h2, color: INK.ink, margin: 0 }}>Publishing channels</h1>
        <p style={{ margin: 0, maxWidth: 720 }}>The places your organisation talks to customers. My Profile keeps the addresses; here you set up how approved content gets to each one. BIG never posts without your approval.</p>
      </div>

      <section aria-labelledby="pc-site" style={{ ...ui.card, padding: 20, display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <div aria-hidden="true" style={{ width: 52, height: 52, borderRadius: 12, background: "#EFE6DC", color: BRAND.oldCopper, display: "grid", placeItems: "center", flexShrink: 0 }}><Globe size={24} strokeWidth={1.75} /></div>
          <div style={{ display: "grid", gap: 2, flex: "1 1 200px", minWidth: 0 }}>
            <h2 id="pc-site" style={{ ...TYPE.h3, color: INK.ink, margin: 0 }}>My Website</h2>
            <span style={{ ...TYPE.small, color: INK.muted, overflowWrap: "anywhere" }}>{site.status === "ok" ? site.host : "Primary company website"}</span>
          </div>
          {siteTag}
        </div>

        {site.status !== "ok" ? (
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", background: INK.warm, borderRadius: RADIUS.card, padding: 14 }}>
            <span style={{ flex: "1 1 260px" }}>{site.status === "invalid" ? "The address in your profile doesn't work, so nothing can be set up yet." : "Add your website first. Then choose how content gets onto it."}</span>
            <a href="/my-website" style={ui.primary}>{site.status === "invalid" ? "Fix the address" : "Set up My Website"}</a>
          </div>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))", gap: 14, borderTop: `1px solid ${INK.line}`, paddingTop: 14 }}>
              <label style={ui.label}>Website platform
                <select value={rec.website.platform || ""} disabled={!canEdit} onChange={(e) => update((r) => ({ ...r, website: { ...r.website, platform: e.target.value || null } }), `Platform set to ${platformOf(e.target.value)?.name || "not chosen"}`)} style={ui.field}>
                  <option value="">Choose your platform</option>
                  {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label style={ui.label}>Articles go to
                <select value={rec.website.destination} disabled={!canEdit} onChange={(e) => update((r) => ({ ...r, website: { ...r.website, destination: e.target.value } }), `Articles go to ${e.target.value}`)} style={ui.field}>
                  {DESTINATIONS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </label>
              <Fact label="What can be published">Articles and pages you approve</Fact>
              <Fact label="Publishing today">You paste the formatted content in</Fact>
            </div>
            <div style={{ background: plat?.phase === "first" ? STATUS.infoSoft : INK.warm, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 4 }}>
              {plat
                ? <>
                    <strong style={{ color: INK.ink }}>{plat.phase === "first" ? "Direct publishing for your platform comes first" : "Direct publishing for your platform comes later"}</strong>
                    <span style={TYPE.small}>How it will work: {plat.how}. Until it's switched on, approve an article in Create, then publish it to "Your website": BIG formats it and you paste it into your site.</span>
                  </>
                : <span style={TYPE.small}>Choose your platform so we know how to connect. BIG-built websites and WordPress are first; Shopify, Wix, Webflow and custom websites follow.</span>}
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" onClick={() => openWebsite(site.url)} style={ui.button}>Open website <ExternalLink size={14} aria-hidden="true" /></button>
              <a href="/my-website" style={ui.button}>What BIG could publish</a>
            </div>
            {rec.website.log?.length > 0 && (
              <details>
                <summary style={{ cursor: "pointer", ...TYPE.small, color: INK.muted }}>Changes ({rec.website.log.length})</summary>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 2 }}>
                  {rec.website.log.map((l) => <li key={l.at + l.note} style={TYPE.small}>{when(l.at)}: {l.note}</li>)}
                </ul>
              </details>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="pc-social" style={{ ...ui.card, padding: "8px 20px", display: "grid" }}>
        <h2 id="pc-social" style={{ ...TYPE.h3, color: INK.ink, margin: "12px 0 4px" }}>Social and email</h2>
        {SOCIALS.map((c, i) => {
          const Icon = ICONS[c.id]
          const raw = c.profileField ? cd[c.profileField] : null
          const chk = raw ? checkWebsite(raw) : null
          const addr = chk?.status === "ok" ? chk.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : raw
          return (
            <div key={c.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "14px 0", borderTop: `1px solid ${INK.line}`, flexWrap: "wrap" }}>
              <Icon size={22} aria-hidden="true" style={{ color: BRAND.oldCopper, flexShrink: 0 }} strokeWidth={1.75} />
              <div style={{ display: "grid", gap: 2, flex: "1 1 220px", minWidth: 0 }}>
                <strong style={{ color: INK.ink }}>{c.name}</strong>
                {addr && <span style={{ ...TYPE.small, color: INK.body, overflowWrap: "anywhere" }}>{addr}</span>}
                <span style={{ ...TYPE.small, color: INK.muted }}>BIG prepares the content and you post it. {c.plan}.</span>
              </div>
              {c.profileField && !raw && canEdit && <a href="/profile?section=contactDetails" style={ui.button}>Add address in My Profile</a>}
              {(raw || !c.profileField) && <Tag tone="info">Assisted</Tag>}
            </div>
          )
        })}
      </section>
    </div>
  )
}
