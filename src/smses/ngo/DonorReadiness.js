/* ════════════════════════════════════════════════════════════════════════════
   My BIG Score for NGOs: donor readiness (23 Dec 2026). Opened from the NGO menu's "My BIG Score".
   Reads the NGO's own profile and private trustee IDs, works the score out in the browser and shows it.
   It saves nothing: saving scores is the server's job (claude/server-score-plan.md), so funders
   don't see this score yet, and the page says so.
   ════════════════════════════════════════════════════════════════════════ */
import React, { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { getAuth, onAuthStateChanged } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { INK, ROLE, STATUS, TYPE, SPACE, RADIUS, ui, ACCENTS } from "../../design/kit"
import { usePrivateDocuments } from "./privateDocuments"
import { useNgoAccount } from "./useNgoAccount"
import { scoreNgoDonorReadiness, NGO_GATE_CAP, NGO_GATE_DOCUMENT } from "./ngoScore"

const TRUSTEE_IDS = "Certified IDs of Trustees / Board Members"
const LENS_COLOUR = { compliance: ACCENTS.teal, governance: ACCENTS.violet, funding: ACCENTS.copper, impact: ACCENTS.olive, legitimacy: ACCENTS.petrol }
const STATE_TEXT = { checked: "Checked", uploaded: "Uploaded, not checked yet", expired: "Expired", rejected: "Needs attention", missing: "Missing", met: "Done", part: "Partly done" }
const STATE_TONE = { checked: STATUS.good, uploaded: STATUS.info, met: STATUS.good, part: STATUS.warn, expired: STATUS.bad, rejected: STATUS.bad, missing: INK.muted }

function Bar({ value, max, colour }) {
  const pct = max ? Math.round((value / max) * 100) : 0
  return (
    <div role="img" aria-label={`${value} of ${max}`} style={{ height: 8, borderRadius: RADIUS.pill, background: INK.line, overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: colour, borderRadius: RADIUS.pill }} />
    </div>
  )
}

export default function DonorReadiness() {
  const navigate = useNavigate()
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState("")
  const [open, setOpen] = useState(null)

  useEffect(() => onAuthStateChanged(getAuth(), async (user) => {
    if (!user) { setUid(null); setProfile(null); return }
    setUid(user.uid)
    try {
      const snap = await getDoc(doc(db, "universalProfiles", user.uid))
      setProfile(snap.exists() ? snap.data() : {})
    } catch (e) {
      console.error("Could not load the profile for the donor-readiness score:", e)
      setError("Your score can't be worked out right now. Try again in a moment.")
    }
  }), [])

  // SMEs keep the SME BIG Score.
  const ngo = useNgoAccount()
  useEffect(() => { if (!ngo.loading && !ngo.isNgo) navigate("/dashboard", { replace: true }) }, [ngo.loading, ngo.isNgo, navigate])
  const trusteeIds = usePrivateDocuments(uid, TRUSTEE_IDS, Boolean(uid) && ngo.isNgo)
  const result = useMemo(
    () => (profile ? scoreNgoDonorReadiness(profile, { privateFiles: { count: trusteeIds.files.length, newest: trusteeIds.newest } }) : null),
    [profile, trusteeIds.files.length, trusteeIds.newest],
  )

  const page = { padding: SPACE.xl, maxWidth: 1080, margin: "0 auto", color: INK.body, ...TYPE.body }
  if (error) return <main style={page}><p role="alert">{error}</p></main>
  if (!result) return <main style={page}><p>Working out your score…</p></main>

  const first = result.nextSteps.slice(0, 5)

  return (
    <main style={page}>
      <section style={{ background: ROLE.surfaceDark, color: "#FFFFFF", borderRadius: RADIUS.card, padding: SPACE.xxl, display: "flex", flexWrap: "wrap", gap: SPACE.xl, alignItems: "center" }}>
        <div style={{ flex: "1 1 320px" }}>
          <p style={{ ...TYPE.meta, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.8, margin: 0 }}>My BIG Score · donor readiness</p>
          <h1 style={{ ...TYPE.h1, color: "#FFFFFF", margin: "6px 0 8px" }}>How ready you are for donors and funders</h1>
          <p style={{ margin: 0, opacity: 0.9 }}>Worked out from your profile and documents: compliance, governance, funding readiness, impact and legitimacy.</p>
        </div>
        <div style={{ textAlign: "center", minWidth: 160 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1 }}>{result.score}</div>
          <div style={{ opacity: 0.8 }}>out of 100</div>
          <div style={{ marginTop: 8, display: "inline-block", background: "rgba(255,255,255,0.14)", borderRadius: RADIUS.pill, padding: "4px 12px", fontWeight: 600 }}>{result.band}</div>
        </div>
      </section>

      {(result.capped || result.provisional) && (
        <div style={{ display: "grid", gap: SPACE.s, marginTop: SPACE.l }}>
          {result.capped && (
            <p style={{ margin: 0, background: STATUS.warnSoft, color: INK.ink, borderRadius: RADIUS.control, padding: "10px 14px" }}>
              <strong>Capped at {NGO_GATE_CAP}</strong> until your {NGO_GATE_DOCUMENT} is uploaded. Your other answers add up to {result.raw}.
            </p>
          )}
          {result.provisional && (
            <p style={{ margin: 0, background: STATUS.infoSoft, color: INK.ink, borderRadius: RADIUS.control, padding: "10px 14px" }}>
              <strong>Provisional.</strong> Some documents are uploaded but not checked yet. They count now, and stop counting if a check finds a problem or they expire.
            </p>
          )}
        </div>
      )}

      <section aria-labelledby="ngo-first" style={{ ...ui.card, padding: SPACE.xl, marginTop: SPACE.l }}>
        <h2 id="ngo-first" style={{ ...TYPE.h2, color: INK.ink, margin: "0 0 4px" }}>Do these first</h2>
        <p style={{ ...TYPE.small, color: INK.muted, margin: "0 0 12px" }}>The steps that add the most points.</p>
        {first.length === 0 ? <p style={{ margin: 0 }}>Everything is in place. Keep documents current and the score stays up.</p> : (
          <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 10 }}>
            {first.map((step) => (
              <li key={`${step.lens}-${step.label}`}>
                <span style={{ fontWeight: 600, color: INK.ink }}>{step.state === "expired" ? `Renew: ${step.label}` : step.state === "rejected" ? `Fix: ${step.label}` : step.label}</span>
                <span style={{ color: INK.muted }}> · {step.lens} · up to +{step.gain}{step.hint ? ` · ${step.hint}` : ""}</span>{" "}
                <button type="button" style={ui.quiet} onClick={() => navigate(step.fix)}>{step.kind === "document" ? "Go to My Documents" : "Open in My Profile"}</button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-label="Score by lens" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: SPACE.l, marginTop: SPACE.l }}>
        {result.lenses.map((lens) => (
          <article key={lens.id} style={{ ...ui.card, padding: SPACE.l, borderTop: `4px solid ${LENS_COLOUR[lens.id]}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <h3 style={{ ...TYPE.h3, color: INK.ink, margin: 0 }}>{lens.name}</h3>
              <span style={{ fontWeight: 700, color: INK.ink }}>{lens.score}<span style={{ color: INK.muted, fontWeight: 500 }}> / {lens.max}</span></span>
            </div>
            <p style={{ ...TYPE.small, color: INK.muted, margin: "4px 0 10px" }}>{lens.intro}</p>
            <Bar value={lens.score} max={lens.max} colour={LENS_COLOUR[lens.id]} />
            <button type="button" style={{ ...ui.quiet, marginTop: 10 }} aria-expanded={open === lens.id} onClick={() => setOpen(open === lens.id ? null : lens.id)}>
              {open === lens.id ? "Hide what counts" : "See what counts"}
            </button>
            {open === lens.id && (
              <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 8 }}>
                {lens.items.map((item) => (
                  <li key={item.label} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
                    <span>
                      <span style={{ color: INK.ink }}>{item.label}</span>
                      <span style={{ display: "block", color: STATE_TONE[item.state] }}>{STATE_TEXT[item.state]}{item.hint ? ` · ${item.hint}` : ""}</span>
                    </span>
                    <span style={{ whiteSpace: "nowrap", fontWeight: 600, color: INK.ink }}>{item.points} / {item.max}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </section>

      <p style={{ ...TYPE.small, color: INK.muted, marginTop: SPACE.xl }}>
        It's worked out again each time you open this page. It isn't shared with funders yet: that comes once BIG saves scores on its own system.
        Bands: 0–40 Getting started, 41–60 Building, 61–80 Donor-ready, 81–90 Strong, 91–100 Excellent.
      </p>
    </main>
  )
}
