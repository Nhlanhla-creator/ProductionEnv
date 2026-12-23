"use client"

/**
 * An advisor's profile as the SME/NGO sees it (rebuilt on the BIG kit, 23 Dec 2026). One page, plain words, and only
 * what is on file. "Verified by BIG" shows only when a BIG person approved the advisor. Phone and email show once
 * both sides have confirmed the work; the Firestore rules refuse them before that.
 */
import React, { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { doc, getDoc } from "firebase/firestore"
import { Linkedin, Lock, Mail, MapPin, Phone, ShieldCheck } from "lucide-react"
import { db } from "../../firebaseConfig"
import { BRAND, INK, RADIUS, ROLE, STATUS, TYPE } from "../../design/kit"
import { availabilityOf, readable, verifiedByBig } from "../../advisors/advisorModel"
import { sharedContact } from "../../advisors/confirmWork"
import { Dialog } from "../../advisors/AdvisorRequests/dialogs"

const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "4px 10px", fontSize: 13, fontWeight: 500, lineHeight: 1.4 })
const h3 = { ...TYPE.small, fontWeight: 600, color: INK.ink, margin: "0 0 6px" }
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"
const webLink = (v) => { const s = String(v || "").trim(); return /^https?:\/\//i.test(s) ? s : /^(www\.)?linkedin\.com\//i.test(s) ? `https://${s}` : "" }

/** The facts to show, leaving out anything the advisor hasn't given. */
export function advisorFacts(formData = {}) {
  const p = formData.personalProfessionalOverview || {}
  const s = formData.selectionCriteria || {}
  const c = formData.contactDetails || {}
  return [
    ["Works as", readable(s.preferredAdvisorRole)],
    ["Helps with", readable(s.advisorySupportType)],
    ["Expertise", readable(p.functionalExpertise)],
    ["Sectors", readable(p.industryExperience)],
    ["Stage of business", readable(s.smeStageFit)],
    ["Time available", s.timeCommitment ? `${readable(s.timeCommitment)} hours a month` : ""],
    ["Way of working", readable(s.preferredEngagementStyle)],
    ["Works remotely", c.remoteVirtualAvailable ? "Yes" : ""],
    ["How they charge", readable(s.compensationModel)],
  ].filter(([, v]) => v)
}

export default function AdvisorDetailsModal({ advisor, isOpen, onClose }) {
  const [profile, setProfile] = useState(undefined)
  const [shared, setShared] = useState(null)
  const id = advisor?.advisorId

  useEffect(() => {
    if (!isOpen || !id) return undefined
    let live = true
    setProfile(undefined); setShared(null)
    getDoc(doc(db, "advisorProfiles", id)).then((s) => { if (live) setProfile(s.exists() ? s.data() : {}) }).catch(() => { if (live) setProfile(null) })
    sharedContact(id).then((c) => { if (live) setShared(c) })
    return () => { live = false }
  }, [isOpen, id])

  if (!isOpen || !advisor || typeof document === "undefined") return null

  const f = (profile && profile.formData) || {}
  const p = f.personalProfessionalOverview || {}
  const c = f.contactDetails || {}
  const name = [c.name, c.surname].filter(Boolean).join(" ").trim() || advisor.advisorName || "Advisor"
  const place = [c.city, c.province, c.country].map(readable).filter(Boolean).join(", ")
  const phone = shared && (shared.mobile || shared.phone)
  const linkedin = shared && webLink(shared.linkedinProfile)
  const achievements = readable((f.professionalCredentials || {}).keyAchievements)

  return createPortal(
    <Dialog title={name} onClose={onClose} labelId="advisor-title">
      {profile === undefined && <p role="status" style={{ ...TYPE.small, color: INK.muted, margin: 0 }}>Loading profile…</p>}
      {profile === null && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad, margin: 0 }}>The profile couldn't be loaded. Close this and try again.</p>}
      {profile && (
        <div style={{ display: "grid", gap: 18 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <span aria-hidden="true" style={{ width: 52, height: 52, borderRadius: "50%", background: BRAND.merino, color: BRAND.oldCopper, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 18, flex: "none" }}>{initials(name)}</span>
            <span style={{ ...TYPE.small, color: INK.body, minWidth: 0 }}>{p.professionalHeadline || "Advisor"}</span>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {verifiedByBig(profile) && <span style={chip(STATUS.goodSoft, STATUS.good)}><ShieldCheck size={14} aria-hidden="true" />Verified by BIG</span>}
            {!availabilityOf(profile).taking && <span style={chip(STATUS.warnSoft, STATUS.warn)}>Fully booked</span>}
            {advisor.finalScore !== undefined && <span style={chip()}>{Math.round(advisor.finalScore)}% match</span>}
            {p.yearsOfExperience && <span style={chip()}>{readable(p.yearsOfExperience)} years' experience</span>}
            {place && <span style={chip()}><MapPin size={14} aria-hidden="true" />{place}</span>}
          </div>

          <section aria-label="Contact" style={{ background: shared ? STATUS.goodSoft : INK.warm, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 8, fontSize: 14, color: INK.body }}>
            {shared ? (
              <>
                {phone && <a href={`tel:${String(phone).replace(/[^\d+]/g, "")}`} style={{ display: "flex", gap: 8, alignItems: "center", color: INK.ink, minHeight: 32 }}><Phone size={16} aria-hidden="true" />{phone}</a>}
                {shared.email && <a href={`mailto:${shared.email}`} style={{ display: "flex", gap: 8, alignItems: "center", color: INK.ink, minHeight: 32, overflowWrap: "anywhere" }}><Mail size={16} aria-hidden="true" />{shared.email}</a>}
                {linkedin && <a href={linkedin} target="_blank" rel="noopener noreferrer" style={{ display: "flex", gap: 8, alignItems: "center", color: INK.ink, minHeight: 32 }}><Linkedin size={16} aria-hidden="true" />LinkedIn profile</a>}
                <span style={{ fontSize: 13, color: INK.muted }}>Shared with you because you both confirmed the work.</span>
              </>
            ) : (
              <span style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><Lock size={16} aria-hidden="true" style={{ flex: "none", marginTop: 2 }} />Phone and email are shared once you both confirm the work. Until then, use Messages.</span>
            )}
          </section>

          {p.briefBio && <section><h3 style={h3}>About</h3><p style={{ ...TYPE.small, color: INK.body, margin: 0, whiteSpace: "pre-line" }}>{p.briefBio}</p></section>}
          {achievements && <section><h3 style={h3}>Proud of</h3><p style={{ ...TYPE.small, color: INK.body, margin: 0, whiteSpace: "pre-line" }}>{achievements}</p></section>}
          {advisorFacts(f).length > 0 && (
            <section>
              <h3 style={h3}>How they work</h3>
              <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "minmax(110px, auto) 1fr", gap: "8px 16px", fontSize: 14 }}>
                {advisorFacts(f).map(([k, v]) => (
                  <React.Fragment key={k}><dt style={{ color: INK.muted }}>{k}</dt><dd style={{ margin: 0, color: INK.ink, overflowWrap: "anywhere" }}>{v}</dd></React.Fragment>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}
    </Dialog>,
    document.body,
  )
}
