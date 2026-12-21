/**
 * Universal Profile → Instructions. Visual-first (13 Dec 2026): four pictures say what the profile is for, the
 * funding pipeline is drawn as stages, and the terms and privacy notes sit in expandable panels with their full text.
 */
import React from "react"
import { INK, STATUS, BRAND, TYPE, FONT, RADIUS } from "../../design/kit"
import { Scene, tint, KIND_COLOUR } from "../../opportunities/visuals"

const COPY = {
  sme: {
    title: "Your organisation's profile",
    line: "Fill it in once. It powers your BIG Score, your matches, tenders, funding and everything BIG writes for you.",
    cards: [
      ["document", "Fill it in once", "Save as you go and come back any time. Fields with * are required."],
      ["handshake", "Get matched", "Customers, tenders, funders and programmes are matched to what you write here."],
      ["growth", "Grow your BIG Score", "Each complete section and checked document lifts your score."],
      ["ppe", "Checked and private", "We verify what you tell us, and share it only with your consent."],
    ],
    pipeline: [["Primary matches", "Funders who fit you at 80% or higher"], ["Applications", "Ones you have applied to"], ["Under review", "Being assessed by funders"], ["Deals initiated", "Funders who responded"], ["Deals closed", "Funding agreed"], ["Withdrawn or declined", "Closed either way"]],
    terms: ["Providing accurate and truthful information", "Keeping your profile information up to date", "Allowing us to verify the information provided", "Accepting that incomplete or false information may result in profile rejection", "Understanding that profile approval is subject to verification"],
    privacy: ["Your data is stored securely and protected with industry-standard measures", "We only share your information with third parties with your explicit consent", "You can request access to, correction of, or deletion of your data at any time", "We retain your information only as long as necessary for the purposes described", "We comply with all applicable data protection regulations"],
  },
  ngo: {
    title: "Your organisation's profile",
    line: "Fill it in once. It powers your matches with grantmakers, CSI sponsors and partners, and shows your impact.",
    cards: [
      ["document", "Fill it in once", "Mission, beneficiaries, governance and programmes. Save as you go."],
      ["handshake", "Get matched", "Grantmakers, CSI sponsors and foundations are matched to your mandate."],
      ["growth", "Show your impact", "Programme outcomes and track record make you grant-ready."],
      ["ppe", "Checked and private", "NPO, PBO and governance documents are verified, and shared only with consent."],
    ],
    pipeline: [["Primary matches", "Funders whose mandate fits at 80% or higher"], ["Proposals", "Applications you have submitted"], ["Due diligence", "Being reviewed by a committee"], ["Partnerships initiated", "Funders who reached out"], ["Grants awarded", "Funding agreed"], ["Withdrawn or unsuccessful", "Closed either way"]],
    terms: ["Providing accurate, truthful information regarding your organisation's governance and activities", "Keeping your profile and compliance records up to date", "Allowing verification of public benefit registrations and submitted certificates", "Accepting that false representations may result in profile disqualification", "Understanding that profile approval and badge issuance are subject to due diligence"],
    privacy: ["Data is encrypted and stored securely using enterprise-grade cloud protection", "Detailed financial statements and confidential donor lists are only accessible to verified partners with your consent", "You can manage sharing permissions or update data anytime", "We comply with POPIA, GDPR, and relevant data protection legislation"],
  },
}

const PIPE_COLOURS = ["#2A8077", "#2F7A8C", "#5E5A8C", "#B0683A", "#2E7D5B", "#6B6B6B"]

function Fold({ title, items }) {
  return (
    <details style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: "#FFFFFF", padding: "12px 16px" }}>
      <summary style={{ cursor: "pointer", fontWeight: 600, color: INK.ink }}>{title}</summary>
      <ul style={{ margin: "10px 0 0", paddingLeft: 18, display: "grid", gap: 4, ...TYPE.small, fontSize: 14 }}>{items.map((t) => <li key={t}>{t}</li>)}</ul>
    </details>
  )
}

export default function Instructions({ isNGO = false }) {
  const c = isNGO ? COPY.ngo : COPY.sme
  return (
    <div style={{ display: "grid", gap: 24, fontFamily: FONT.body, color: INK.body }}>
      <div style={{ display: "grid", gap: 6 }}>
        <h2 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>{c.title}</h2>
        <p style={{ margin: 0, fontSize: 16, maxWidth: 720 }}>{c.line}</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
        {c.cards.map(([kind, title, text]) => (
          <div key={title} style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: "#FFFFFF", overflow: "hidden" }}>
            <div aria-hidden="true" style={{ height: 110, background: tint(KIND_COLOUR[kind], 0.13), padding: "12px 22% 0", boxSizing: "border-box" }}><Scene kind={kind} /></div>
            <div style={{ padding: "12px 16px 16px", display: "grid", gap: 4 }}><strong style={{ color: INK.ink, fontSize: 16 }}>{title}</strong><span style={{ ...TYPE.small, fontSize: 14 }}>{text}</span></div>
          </div>
        ))}
      </div>
      <div style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: "#FFFFFF", padding: 20, display: "grid", gap: 14 }}>
        <strong style={{ color: INK.ink, fontSize: 17 }}>{isNGO ? "How your funding and partnership pipeline moves" : "How your funding pipeline moves"}</strong>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
          {c.pipeline.map(([name, text], i) => (
            <li key={name} style={{ borderTop: `4px solid ${PIPE_COLOURS[i]}`, background: tint(PIPE_COLOURS[i], 0.06), borderRadius: "0 0 10px 10px", padding: "10px 12px", display: "grid", gap: 2 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: PIPE_COLOURS[i] }}>{i + 1}</span>
              <strong style={{ color: INK.ink, fontSize: 14 }}>{name}</strong>
              <span style={{ ...TYPE.meta, fontWeight: 400 }}>{text}</span>
            </li>
          ))}
        </ol>
        <span style={{ ...TYPE.small, color: INK.muted }}>You can follow every stage in real time on your dashboard.</span>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <Fold title="Terms and conditions" items={c.terms} />
        <Fold title="Privacy" items={c.privacy} />
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", background: STATUS.infoSoft, color: "#1F5F6E", borderRadius: 10, padding: "12px 14px", ...TYPE.small, fontSize: 14 }}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="none" stroke="#1F5F6E" strokeWidth="1.6" /><path d="M9 8v5M9 5.2v.1" stroke="#1F5F6E" strokeWidth="1.8" strokeLinecap="round" /></svg>
        <span>Start with the next section. Your documents live in <a href="/my-documents" style={{ color: BRAND.oldCopper, fontWeight: 600 }}>My Documents</a>, so you upload each one only once.</span>
      </div>
    </div>
  )
}
