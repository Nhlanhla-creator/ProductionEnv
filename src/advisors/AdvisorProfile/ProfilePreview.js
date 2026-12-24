import React from "react"
import { MapPin, ShieldCheck, Users } from "lucide-react"
import { BRAND, INK, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { advisorFacts, readable } from "../advisorModel"

const card = { ...ui.card, padding: 20, minWidth: 0 }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4 })
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"

/** "How SMEs and NGOs see you": only what is on file, nothing filled in. */
export default function ProfilePreview({ profile, name, v }) {
  const f = profile.formData || {}
  const p = f.personalProfessionalOverview || {}
  const c = f.contactDetails || {}
  const place = [c.city, c.province, c.country].map(readable).filter(Boolean).join(", ")
  const facts = advisorFacts(f)
  const proud = (f.professionalCredentials || {}).keyAchievements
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
            <div style={{ ...TYPE.small, color: INK.body }}>{p.professionalHeadline || <span style={{ color: INK.muted }}>Your headline shows here</span>}</div>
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
        {proud && <p style={{ ...TYPE.small, color: INK.body, margin: 0, whiteSpace: "pre-line" }}><strong style={{ color: INK.ink }}>Proud of:</strong> {proud}</p>}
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
