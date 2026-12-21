/**
 * Consent and share (intern round, 21 Dec 2026): one short screen instead of five blocks of legal text.
 * Keeps the same stored fields as Declaration & Consent, so existing consents still count.
 * The terms tick shows only once BIG's terms page is published (TERMS_PUBLISHED).
 */
import React from "react"
import { CheckCircle2 } from "lucide-react"
import { ACCENTS, INK, RADIUS, STATUS, TYPE } from "../../design/kit"
import { TERMS_PUBLISHED, TERMS_URL } from "../../smses/UniversalProfile/legal"

export const consentComplete = (d = {}) =>
  !!(d.accuracyDeclaration && d.eligibilityConfirmation && d.dataProcessingConsent && d.commitmentAgreement && (!TERMS_PUBLISHED || (d.termsAndConditions && d.privacyPolicy)))

function Tick({ checked, onChange, title, children, optional }) {
  return (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: 14, borderRadius: RADIUS.card, border: `1px solid ${checked ? STATUS.good : INK.line}`, background: checked ? STATUS.goodSoft : INK.card, cursor: "pointer" }}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2, accentColor: STATUS.good, flex: "none" }} />
      <span>
        <strong style={{ display: "block", fontSize: 15, color: INK.ink }}>{title}{optional && <span style={{ fontWeight: 400, color: INK.muted }}> (optional)</span>}</strong>
        <span style={{ fontSize: 14, color: INK.body }}>{children}</span>
      </span>
    </label>
  )
}

export default function ConsentStep({ data = {}, updateData }) {
  const set = (patch) => updateData({ ...data, ...patch })
  return (
    <section aria-labelledby="consent-heading" style={{ display: "grid", gap: 12 }}>
      <h3 id="consent-heading" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Almost done</h3>
      <p style={{ margin: "0 0 4px", fontSize: 14, color: INK.body }}>Tick these so hosts and sponsors can find you.</p>
      <Tick checked={data.accuracyDeclaration && data.eligibilityConfirmation} onChange={(v) => set({ accuracyDeclaration: v, eligibilityConfirmation: v })} title="My details are true, and I can take part">
        What I've entered is accurate, and I'm allowed to work where I'm applying.
      </Tick>
      <Tick checked={data.dataProcessingConsent} onChange={(v) => set({ dataProcessingConsent: v })} title="BIG may match me and show my card">
        Hosts and sponsors see my talent card. My contact details and documents go only to the ones I apply to, and only what I choose.
      </Tick>
      <Tick checked={data.commitmentAgreement} onChange={(v) => set({ commitmentAgreement: v })} title="I'll honour a placement I accept">
        If I accept a placement, I'll complete it as agreed or give proper notice.
      </Tick>
      {TERMS_PUBLISHED && (
        <Tick checked={data.termsAndConditions && data.privacyPolicy} onChange={(v) => set({ termsAndConditions: v, privacyPolicy: v })} title="I agree to BIG's terms and privacy policy">
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" style={{ color: ACCENTS.petrol }}>Read the terms</a>
        </Tick>
      )}
      <Tick optional checked={data.communicationConsent} onChange={(v) => set({ communicationConsent: v })} title="Tell me about new internships and events">
        Emails about matches, Charm School and masterclasses. You can stop them any time in Settings.
      </Tick>
      <Tick optional checked={data.backgroundCheckConsent} onChange={(v) => set({ backgroundCheckConsent: v })} title="Background checks when a host needs one">
        Only used if a host you apply to asks for it.
      </Tick>
      {consentComplete(data) && <p style={{ display: "flex", gap: 8, alignItems: "center", margin: "4px 0 0", color: STATUS.good, fontSize: 14 }}><CheckCircle2 size={16} aria-hidden="true" /> You're ready. Finish to see your talent card.</p>}
    </section>
  )
}
