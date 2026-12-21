/**
 * My Website: the company website address, read from the Universal Profile (contactDetails.website).
 * The profile is the single source of truth: nothing here keeps a second copy of the address.
 * Website Integration brief v2, phase 1 (14 Dec 2026).
 */
import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { auth, db } from "../firebaseConfig"

/** Sent after any save that may change the website address, so the menu uses the new one straight away. */
export const PROFILE_SAVED_EVENT = "big:profile-saved"
export const announceProfileSaved = () => {
  try { window.dispatchEvent(new CustomEvent(PROFILE_SAVED_EVENT)) } catch { /* no window */ }
}

const PLACEHOLDERS = /^(n\/?a|none|nil|no|null|tbc|tba|-+|\.+|not yet|coming soon|under construction)$/i

/**
 * Checks a website address as typed in the profile.
 * Returns { status: "missing" | "invalid" | "ok", url, host, reason }.
 * Accepts "oceanblue.co.za" and adds https://. Rejects emails, placeholders, spaces and hosts without a domain ending.
 */
export function checkWebsite(raw) {
  const text = String(raw ?? "").trim()
  if (!text || PLACEHOLDERS.test(text)) return { status: "missing", url: null, host: null, reason: null }
  if (/\s/.test(text)) return { status: "invalid", url: null, host: null, reason: "The address has a space in it." }
  if (/^[^/@]+@[^/]+$/.test(text)) return { status: "invalid", url: null, host: null, reason: "This looks like an email address, not a website." }
  if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^https?:\/\//i.test(text)) return { status: "invalid", url: null, host: null, reason: "A website address starts with https://." }
  let u
  try { u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`) } catch {
    return { status: "invalid", url: null, host: null, reason: "This isn't a complete website address." }
  }
  const host = u.hostname.toLowerCase()
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(host) || host.split(".").some((p) => !p || p.startsWith("-") || p.endsWith("-"))) {
    return { status: "invalid", url: null, host: null, reason: "The address needs a domain ending, such as .co.za or .com." }
  }
  if (host === "localhost" || /^\d+(\.\d+){3}$/.test(host)) return { status: "invalid", url: null, host: null, reason: "Use your public website address." }
  return { status: "ok", url: u.href, host: host.replace(/^www\./, ""), reason: null }
}

/** Whose profile to use: the SME an investor or cohort manager is viewing, the company a team member belongs to, or the signed-in owner. */
export async function resolveProfileContext(uid) {
  const viewingId = sessionStorage.getItem("viewingSMEId")
  const viewing = viewingId && (sessionStorage.getItem("investorViewMode") === "true" || sessionStorage.getItem("viewOrigin") === "cmf")
  if (viewing) return { profileId: viewingId, mode: "viewer", viewingName: sessionStorage.getItem("viewingSMEName") || "This company" }
  try {
    const us = await getDoc(doc(db, "users", uid))
    const ud = us.exists() ? us.data() : {}
    if (ud.companyId) {
      const cs = await getDoc(doc(db, "companies", ud.companyId))
      const c = cs.exists() ? cs.data() : {}
      const owner = c.createdBy || c.ownerId
      if (owner && owner !== uid && ud.userRole !== "owner") return { profileId: owner, mode: "member" }
    }
  } catch { /* fall back to the user's own profile */ }
  return { profileId: uid, mode: "owner" }
}

// One read per context per session: the menu re-mounts on every page, so the result is kept until a profile save.
const cache = new Map()
const contextKey = (uid) => `${uid}|${sessionStorage.getItem("viewingSMEId") || ""}|${sessionStorage.getItem("investorViewMode") || ""}|${sessionStorage.getItem("viewOrigin") || ""}`

async function loadWebsite(uid) {
  const ctx = await resolveProfileContext(uid)
  let profile = {}
  try { const p = await getDoc(doc(db, "universalProfiles", ctx.profileId)); profile = p.exists() ? p.data() : {} } catch { /* show the setup journey */ }
  const raw = profile.contactDetails?.website || ""
  const eo = profile.entityOverview || {}
  return { loading: false, ...checkWebsite(raw), raw, ...ctx, company: ctx.viewingName || eo.tradingName || eo.registeredName || "", profile }
}

/** The company website for the current context. Re-reads after a profile save so an updated address is used at once. */
export function useCompanyWebsite() {
  const [state, setState] = useState({ loading: true, status: "missing", url: null, host: null, raw: "", reason: null, mode: "owner", profileId: null, company: "", profile: {} })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const bump = () => { cache.clear(); setTick((t) => t + 1) }
    window.addEventListener(PROFILE_SAVED_EVENT, bump)
    return () => window.removeEventListener(PROFILE_SAVED_EVENT, bump)
  }, [])
  useEffect(() => {
    let alive = true
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) { if (alive) setState((s) => ({ ...s, loading: false })); return }
      const key = contextKey(u.uid)
      if (!cache.has(key)) cache.set(key, loadWebsite(u.uid).catch((e) => { cache.delete(key); throw e }))
      try { const next = await cache.get(key); if (alive) setState(next) } catch { if (alive) setState((s) => ({ ...s, loading: false })) }
    })
    return () => { alive = false; unsub() }
  }, [tick])
  return state
}

/**
 * Is the website actually live? Asks BIG's server, which looks the address up and requests the page.
 * Returns { live: true } or { live: false, reason }; { live: null } when the check itself couldn't run.
 */
export async function checkWebsiteLive(url) {
  try {
    const u = auth.currentUser
    const token = u ? await u.getIdToken() : ""
    const r = await fetch(`/api/website/check?url=${encodeURIComponent(url)}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (!r.ok) return { live: null }
    return await r.json()
  } catch {
    return { live: null }
  }
}

/** Opens the website in a new tab without giving the site access to BIG's window. */
export function openWebsite(url) {
  const w = window.open(url, "_blank", "noopener,noreferrer")
  if (w) w.opener = null
}

/**
 * Saves the address to the Universal Profile, the same field as My Profile > Contact details.
 * Only the owner of the profile does this; team members and viewers are sent to the profile owner.
 */
export async function saveWebsite(profileId, value) {
  const check = checkWebsite(value)
  if (check.status !== "ok") throw new Error(check.reason || "Add a website address.")
  const user = auth.currentUser
  const now = new Date().toISOString()
  await setDoc(doc(db, "universalProfiles", profileId), {
    contactDetails: { website: check.url },
    triggerLegitimacyEvaluation: true,
    lastEditedBy: user?.uid || null,
    lastEditedAt: now,
  }, { merge: true })
  announceProfileSaved()
  return check
}
