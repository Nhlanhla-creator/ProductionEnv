"use client"

/* ════════════════════════════════════════════════════════════════════════════
   ProductRequestForm: the products and services request on one page
   (Products and services review, agreed 14 Dec 2026)

   "Tell us what you need, and we'll find the right partners for your business."
   Four sections: what you need, delivery and budget, supplier preferences
   (folded), review. Three required things: products/services/both, a
   description, and one offering from the master list. Saves itself as a draft,
   shows errors under their field, and "Find matching suppliers" saves the
   request once and opens its matches.

   Data stays compatible with older requests: requestOverview.categories and
   productsServices.categories carry the offering names, and the new fields sit
   beside the old ones.
   ════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore"
import { auth, db, storage, ref, uploadBytes, getDownloadURL } from "../../firebaseConfig"
import { getCurrentCompanyId } from "../../utils/application-scope"
import BigSelect from "../../components/BigSelect"
import { activeLeaves, getLeafById, searchOfferings, suggestOfferings, canonicalLeafId, legacyOfferings } from "../UniversalProfile/taxonomyData"
import { africanCountries, bbeeLevels, ownershipTypes } from "./applicationOptions"
import { Scene, sceneFor, Ring, VisStyle } from "../../opportunities/visuals"

const K = {
  ink: "#1C1C1C", body: "#372C27", muted: "#6B6B6B", line: "#E4E4E4", paper: "#F6F5F2",
  accent: "#754A2D", earth: "#9E6E3C", accentSoft: "#F3ECE6", teal: "#2F7A8C", green: "#4E7A3A", amber: "#B86E00", red: "#B3261E",
}

const PROVINCES = ["Gauteng", "Limpopo", "Mpumalanga", "North West", "Free State", "KwaZulu-Natal", "Eastern Cape", "Western Cape", "Northern Cape"]
const LOCATION_OPTIONS = [
  { value: "South Africa", label: "Anywhere in South Africa" },
  ...PROVINCES.map((p) => ({ value: p, label: p, hint: "South Africa" })),
  ...africanCountries.filter((c) => c !== "South Africa").map((c) => ({ value: c, label: c, hint: "Africa" })),
]
const ENGAGEMENTS = [
  { v: "One-off", d: "A single job or order" },
  { v: "Recurring", d: "Repeat orders on a schedule" },
  { v: "Retainer", d: "Ongoing work for a monthly fee" },
  { v: "Pilot", d: "A small trial first" },
  { v: "Other", d: "Something else" },
]
const MODES = [
  { v: "Onsite", d: "At your site" },
  { v: "Virtual", d: "Online or remote" },
  { v: "Hybrid", d: "A mix of both" },
]
const NEED_TYPES = [
  { v: "products", label: "Products", d: "Things to buy" },
  { v: "services", label: "Services", d: "Work to be done" },
  { v: "both", label: "Both", d: "Products and the work" },
]
const IMPORTANCE = [
  { v: "mandatory", label: "Must have" },
  { v: "preferred", label: "Preferred" },
  { v: "none", label: "No preference" },
]
const JOURNEY = ["Describe", "Refine", "Match", "Connect", "Track"]

const offeringOption = (leaf) => ({ value: leaf.id, label: leaf.category, hint: leaf.domain, terms: leaf.ownTerms })
const ALL_OFFERING_OPTIONS = activeLeaves.map(offeringOption).sort((a, b) => a.label.localeCompare(b.label))

const money = (n) => {
  const v = Number(String(n || "").replace(/[^\d.]/g, ""))
  return v ? `R${v >= 1e6 ? `${+(v / 1e6).toFixed(1)}m` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : v}` : ""
}
const digits = (s) => String(s || "").replace(/[^\d]/g, "")

const EMPTY = {
  requestOverview: {
    needType: "", purpose: "", offerings: [], keywords: "", scopeOfWorkFiles: [],
    quantity: "", unit: "", specifications: "", deliverables: "", frequency: "", duration: "",
    deliveryAddress: { province: "", town: "", site: "" },
    categories: [], subcategories: [],
  },
  matchingPreferences: {
    engagementType: "", engagementTypeOther: "", deliveryModes: [], location: "",
    flexibleTiming: false, startDate: "", endDate: "",
    requestQuote: false, minBudget: "", maxBudget: "",
    bbeeLevel: "", ownershipPrefs: [], sectorExperience: "",
    esdProgram: null, esdProgramme: "", esdSponsor: "",
    importance: { location: "preferred", bbeeLevel: "preferred", ownershipPrefs: "preferred", sectorExperience: "preferred" },
  },
}

/** Older requests: keep their words, and add the offerings their categories map to. */
function fromStored(data = {}) {
  const ro = { ...EMPTY.requestOverview, ...(data.requestOverview || {}) }
  const mp = { ...EMPTY.matchingPreferences, ...(data.matchingPreferences || {}) }
  mp.importance = { ...EMPTY.matchingPreferences.importance, ...(mp.importance || {}) }
  ;(data.matchingPreferences?.mustHave || []).forEach((k) => { if (k in mp.importance) mp.importance[k] = "mandatory" })
  ro.deliveryAddress = { ...EMPTY.requestOverview.deliveryAddress, ...(ro.deliveryAddress || {}) }
  let offerings = (ro.offerings || []).map((x) => canonicalLeafId(typeof x === "string" ? x : x?.id)).filter(Boolean)
  if (!offerings.length) offerings = legacyOfferings(ro.categories || data.productsServices?.categories || [])
  ro.offerings = [...new Set(offerings)].filter((id) => getLeafById(id))
  if (!ro.needType) {
    const types = new Set(ro.offerings.flatMap((id) => getLeafById(id)?.offeringTypes || []))
    ro.needType = types.has("Product") && types.has("Service") ? "both" : types.has("Product") ? "products" : types.size ? "services" : ""
  }
  ro.scopeOfWorkFiles = (ro.scopeOfWorkFiles || []).filter((f) => f && typeof f === "object" && f.name && !(typeof File !== "undefined" && f instanceof File))
  if (ro.keywords && typeof ro.keywords !== "string") ro.keywords = String(ro.keywords)
  return { requestOverview: ro, matchingPreferences: mp }
}

/** What goes to Firestore: the new fields plus the old ones other screens still read. */
function toStored(form) {
  const names = form.requestOverview.offerings.map((id) => getLeafById(id)?.category).filter(Boolean)
  return {
    requestOverview: { ...form.requestOverview, categories: names, subcategories: [] },
    productsServices: { categories: names, keywords: form.requestOverview.keywords, scopeOfWorkFiles: form.requestOverview.scopeOfWorkFiles },
    matchingPreferences: {
      ...form.matchingPreferences,
      minBudget: form.matchingPreferences.requestQuote ? "" : form.matchingPreferences.minBudget,
      maxBudget: form.matchingPreferences.requestQuote ? "" : form.matchingPreferences.maxBudget,
      startDate: form.matchingPreferences.flexibleTiming ? "" : form.matchingPreferences.startDate,
      endDate: form.matchingPreferences.flexibleTiming ? "" : form.matchingPreferences.endDate,
      mustHave: Object.entries(form.matchingPreferences.importance).filter(([, v]) => v === "mandatory").map(([k]) => k),
    },
  }
}

export function validateRequest(form) {
  const e = {}
  const ro = form.requestOverview
  const mp = form.matchingPreferences
  if (!ro.needType) e.needType = "Choose products, services or both."
  if (String(ro.purpose || "").trim().length < 10) e.purpose = "Describe what you need in a sentence or two."
  if (!ro.offerings.length) e.offerings = "Choose at least one offering so we can find suppliers who do it."
  if (!mp.requestQuote && mp.minBudget && mp.maxBudget && Number(digits(mp.maxBudget)) < Number(digits(mp.minBudget))) e.budget = "The maximum can't be less than the minimum."
  if (!mp.flexibleTiming && mp.startDate && mp.endDate && mp.endDate < mp.startDate) e.dates = "The completion date can't be before the start date."
  if (mp.engagementType === "Other" && !mp.engagementTypeOther.trim()) e.engagementTypeOther = "Say what kind of engagement this is."
  return e
}

/* ─── Small parts ───────────────────────────────────────────────────────── */

const Section = ({ n, title, line, art, children, id }) => (
  <section id={id} className="big-rise" style={{ background: "#fff", border: `1px solid ${K.line}`, borderRadius: 16, overflow: "hidden" }}>
    <header style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 20px", borderBottom: `1px solid ${K.line}`, background: K.paper }}>
      <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, background: K.ink, color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 15, flexShrink: 0 }}>{n}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: K.ink }}>{title}</h2>
        {line && <p style={{ margin: "2px 0 0", fontSize: 13, color: K.muted }}>{line}</p>}
      </div>
      {art && <div className="big-hero-art" aria-hidden="true" style={{ width: 96, height: 48, flexShrink: 0 }}>{art}</div>}
    </header>
    <div style={{ padding: 20, display: "grid", gap: 18 }}>{children}</div>
  </section>
)

const Field = ({ label, optional, error, helper, children, htmlFor }) => (
  <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
    {label && (
      <label htmlFor={htmlFor} style={{ fontSize: 13, fontWeight: 600, color: K.body }}>
        {label} {optional && <span style={{ fontWeight: 400, color: K.muted }}>(optional)</span>}
      </label>
    )}
    {children}
    {error ? <div role="alert" style={{ color: K.red, fontSize: 12.5 }}>{error}</div> : helper ? <div style={{ color: K.muted, fontSize: 12.5 }}>{helper}</div> : null}
  </div>
)

const inputStyle = (bad) => ({
  width: "100%", minHeight: 44, padding: "10px 14px", borderRadius: 10, border: `1.5px solid ${bad ? K.red : K.line}`,
  fontSize: 14, fontFamily: "inherit", color: K.ink, background: "#fff", boxSizing: "border-box", outline: "none",
})

/** Big tappable choice cards with an icon, used for the few questions that have three to five answers. */
const Choice = ({ options, value, onChange, multiple = false, icons = {}, label }) => (
  <div role={multiple ? "group" : "radiogroup"} aria-label={label} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(132px, 1fr))", gap: 8 }}>
    {options.map((o) => {
      const v = o.v
      const on = multiple ? (value || []).includes(v) : value === v
      return (
        <button
          key={v}
          type="button"
          role={multiple ? "checkbox" : "radio"}
          aria-checked={on}
          onClick={() => onChange(multiple ? (on ? value.filter((x) => x !== v) : [...(value || []), v]) : on ? "" : v)}
          className="big-lift"
          style={{
            display: "flex", alignItems: "center", gap: 10, textAlign: "left", minHeight: 52, padding: "10px 12px", borderRadius: 12, cursor: "pointer",
            border: `1.5px solid ${on ? K.accent : K.line}`, background: on ? K.accentSoft : "#fff", fontFamily: "inherit",
          }}
        >
          {icons[v] && <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: 8, background: on ? K.accent : K.paper, color: on ? "#fff" : K.body, display: "grid", placeItems: "center", flexShrink: 0 }}>{icons[v]}</span>}
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontWeight: 600, fontSize: 14, color: K.ink }}>{o.label || v}</span>
            {o.d && <span style={{ display: "block", fontSize: 12, color: K.muted }}>{o.d}</span>}
          </span>
        </button>
      )
    })}
  </div>
)

const Importance = ({ value, onChange, what }) => (
  <div role="radiogroup" aria-label={`How much ${what} matters`} style={{ display: "inline-flex", background: K.paper, borderRadius: 999, padding: 3, gap: 2, flexWrap: "wrap" }}>
    {IMPORTANCE.map((o) => {
      const on = value === o.v
      return (
        <button key={o.v} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.v)}
          style={{ minHeight: 32, padding: "0 12px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 12.5, fontWeight: 600, fontFamily: "inherit",
            background: on ? (o.v === "mandatory" ? K.ink : "#fff") : "transparent", color: on ? (o.v === "mandatory" ? "#fff" : K.ink) : K.muted,
            boxShadow: on && o.v !== "mandatory" ? "0 1px 3px rgba(0,0,0,.12)" : "none" }}>
          {o.label}
        </button>
      )
    })}
  </div>
)

const I = {
  box: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /></svg>,
  tool: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 6a4 4 0 0 0 5 5l-8 8a2 2 0 0 1-3-3l8-8a4 4 0 0 0-2-2z" /></svg>,
  both: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="12" r="5" /><circle cx="15" cy="12" r="5" /></svg>,
  pin: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>,
  screen: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8" /></svg>,
  mix: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h10M4 17h16M14 4v6M10 14v6" /></svg>,
  spark: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" /></svg>,
  file: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4" /></svg>,
}

/* ─── The page ──────────────────────────────────────────────────────────── */

export default function ProductRequestForm({ applicationId = null, onNavigateBack, onFindMatches, onAnalysis }) {
  const [form, setForm] = useState(() => fromStored({}))
  const [appId, setAppId] = useState(applicationId)
  const [status, setStatus] = useState("draft")
  const [loading, setLoading] = useState(!!applicationId)
  const [saveState, setSaveState] = useState("idle") // idle | saving | saved | error
  const [touched, setTouched] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [note, setNote] = useState("")
  const idRef = useRef(applicationId)
  const saveChain = useRef(Promise.resolve())
  const dirty = useRef(false)

  useEffect(() => {
    let live = true
    if (!applicationId) return undefined
    ;(async () => {
      try {
        const snap = await getDoc(doc(db, "productApplications", applicationId))
        if (live && snap.exists()) {
          const data = snap.data()
          setForm(fromStored(data))
          setStatus(data.status || "draft")
          const mp = data.matchingPreferences || {}
          if (mp.bbeeLevel || (mp.ownershipPrefs || []).length || mp.sectorExperience || mp.esdProgram) setPrefsOpen(true)
        }
      } catch (err) {
        console.error("Could not load the request:", err)
        if (live) setNote("We couldn't open this request. Refresh to try again.")
      } finally {
        if (live) setLoading(false)
      }
    })()
    return () => { live = false }
  }, [applicationId])

  const ro = form.requestOverview
  const mp = form.matchingPreferences
  const setRO = (patch) => { dirty.current = true; setTouched(true); setForm((f) => ({ ...f, requestOverview: { ...f.requestOverview, ...patch } })) }
  const setMP = (patch) => { dirty.current = true; setTouched(true); setForm((f) => ({ ...f, matchingPreferences: { ...f.matchingPreferences, ...patch } })) }
  const setImp = (key, v) => setMP({ importance: { ...mp.importance, [key]: v } })

  const errors = useMemo(() => validateRequest(form), [form])
  const shown = (k) => (showErrors ? errors[k] : undefined)

  /* One document per request: the first save creates the id and every later save, the autosave
     included, writes to it. Saves run one after another so two can never race to create two docs. */
  const save = useCallback((extra = {}) => {
    const run = async () => {
      const user = auth.currentUser
      if (!user) throw new Error("Sign in to save your request.")
      const companyId = await getCurrentCompanyId()
      const id = idRef.current || `${user.uid}_${Date.now()}`
      idRef.current = id
      setAppId(id)
      await setDoc(doc(db, "productApplications", id), {
        ...toStored(formRef.current),
        userId: user.uid,
        ...(companyId ? { companyId } : {}),
        lastUpdated: serverTimestamp(),
        status: statusRef.current,
        ...extra,
      }, { merge: true })
      return id
    }
    const next = saveChain.current.then(run, run)
    saveChain.current = next.catch(() => {})
    return next
  }, [])
  const formRef = useRef(form)
  formRef.current = form
  const statusRef = useRef(status)
  statusRef.current = status

  // Autosave a few seconds after the last change, once there is something worth keeping.
  useEffect(() => {
    if (!touched || loading) return undefined
    const worth = ro.purpose.trim().length >= 4 || ro.offerings.length > 0
    if (!worth) return undefined
    const t = setTimeout(async () => {
      if (!dirty.current) return
      dirty.current = false
      setSaveState("saving")
      try {
        await save()
        setSaveState("saved")
      } catch (err) {
        console.error("Autosave failed:", err)
        setSaveState("error")
      }
    }, 2500)
    return () => clearTimeout(t)
  }, [form, touched, loading, save, ro.purpose, ro.offerings.length])

  // Suggestions from the description, labelled "Suggested". Keyword matching until the AI assistant is live.
  const suggest = () => {
    const found = suggestOfferings(`${ro.purpose} ${ro.keywords}`, { offeringType: ro.needType || undefined, limit: 4 })
      .filter((l) => !ro.offerings.includes(l.id))
    setSuggestions(found)
    if (!found.length) setNote(ro.offerings.length ? "Nothing more to suggest from your description." : "No suggestion yet. Search the list below instead.")
    else setNote("")
  }

  const offeringSearch = useCallback(
    (q) => searchOfferings(q, { offeringType: ro.needType || undefined, limit: 40 }).map(offeringOption),
    [ro.needType],
  )
  const suggestMissing = async (q) => {
    try {
      const user = auth.currentUser
      await setDoc(doc(db, "taxonomySuggestions", `${user?.uid || "anon"}_${Date.now()}`), {
        text: q, from: "product-request", userId: user?.uid || null, createdAt: serverTimestamp(),
      })
    } catch (err) {
      console.warn("Could not record the suggestion:", err?.code || err)
    }
  }

  const uploadFiles = async (fileList) => {
    const files = [...fileList].slice(0, 5)
    const tooBig = files.find((f) => f.size > 10 * 1024 * 1024)
    if (tooBig) return setNote(`${tooBig.name} is over 10 MB. Upload a smaller file.`)
    setUploading(true)
    try {
      const id = idRef.current || (await save())
      const uploaded = []
      for (const f of files) {
        const r = ref(storage, `productApplications/${auth.currentUser.uid}/${id}/${Date.now()}_${f.name}`)
        await uploadBytes(r, f)
        uploaded.push({ name: f.name, size: f.size, url: await getDownloadURL(r) })
      }
      setRO({ scopeOfWorkFiles: [...ro.scopeOfWorkFiles, ...uploaded] })
    } catch (err) {
      console.error("Upload failed:", err)
      setNote("The file didn't upload. Check your connection and try again.")
    } finally {
      setUploading(false)
    }
  }

  const findMatches = async () => {
    if (submitting) return
    setShowErrors(true)
    if (Object.keys(errors).length) {
      const first = ["needType", "purpose", "offerings", "engagementTypeOther", "dates", "budget"].find((k) => errors[k])
      document.getElementById(`f-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
      return
    }
    setSubmitting(true)
    try {
      statusRef.current = "submitted"
      setStatus("submitted")
      const id = await save({ status: "submitted", submittedAt: serverTimestamp(), completedSections: { requestOverview: true, matchingPreferences: true } })
      setSaveState("saved")
      if (onAnalysis) onAnalysis(id, toStored(formRef.current))
      if (onFindMatches) onFindMatches(id)
    } catch (err) {
      console.error("Could not send the request:", err)
      statusRef.current = status
      setNote("We couldn't save your request. Check your connection and try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const saveDraft = async () => {
    setSaveState("saving")
    try { await save(); setSaveState("saved") } catch { setSaveState("error") }
  }

  if (loading) {
    return <div style={{ padding: 60, textAlign: "center", color: K.muted }}>Opening your request…</div>
  }

  const chosen = ro.offerings.map(getLeafById).filter(Boolean)
  const art = sceneFor({ title: `${chosen.map((l) => l.category).join(" ")} ${ro.purpose}` })
  const required = [!!ro.needType, ro.purpose.trim().length >= 10, ro.offerings.length > 0]
  const doneCount = required.filter(Boolean).length
  const isProducts = ro.needType === "products" || ro.needType === "both"
  const isServices = ro.needType === "services" || ro.needType === "both"
  const recurring = ["Recurring", "Retainer"].includes(mp.engagementType)
  const onsite = (mp.deliveryModes || []).some((m) => m === "Onsite" || m === "Hybrid")
  const mandatoryCount = Object.values(mp.importance).filter((v) => v === "mandatory").length
  const budgetText = mp.requestQuote ? "Request a quotation" : mp.minBudget || mp.maxBudget ? [money(mp.minBudget), money(mp.maxBudget)].filter(Boolean).join(" to ") : ""

  return (
    <div className="big-request" style={{ fontFamily: "Inter, system-ui, sans-serif", color: K.ink, maxWidth: 1180, margin: "0 auto", padding: "8px 4px 40px", display: "grid", gap: 18 }}>
      <VisStyle />
      <style>{`
        .big-request input:focus, .big-request textarea:focus, .big-request select:focus { border-color: ${K.accent} !important; box-shadow: 0 0 0 3px ${K.accentSoft}; }
        .big-request button:focus-visible { outline: 3px solid ${K.teal}; outline-offset: 2px; }
        .big-req-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
        .big-req-two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        @media (max-width: 980px) { .big-req-grid { grid-template-columns: 1fr; } .big-req-side { position: static !important; } }
        @media (max-width: 560px) { .big-req-two { grid-template-columns: 1fr; } .big-req-hero h1 { font-size: 24px !important; } }
      `}</style>

      {onNavigateBack && (
        <button type="button" onClick={onNavigateBack} style={{ justifySelf: "start", border: "none", background: "none", color: K.accent, fontWeight: 600, cursor: "pointer", padding: "6px 0", fontSize: 14, fontFamily: "inherit" }}>
          ← My requests
        </button>
      )}

      {/* Hero: what this page is, in one look */}
      <section className="big-req-hero" style={{ position: "relative", overflow: "hidden", background: K.ink, color: "#fff", borderRadius: 18, padding: "24px 26px", display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: "999 1 360px", minWidth: 0, display: "grid", gap: 12 }}>
          <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.15, fontWeight: 700 }}>{appId && status === "submitted" ? "Edit request" : "Tell us what you need"}</h1>
          <p style={{ margin: 0, color: "#CFCBC4", fontSize: 15, maxWidth: 520 }}>and we'll find the right partners for your organisation.</p>
          <ol aria-label="How it works" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", gap: 6, flexWrap: "wrap" }}>
            {JOURNEY.map((s, i) => (
              <li key={s} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 10px 5px 6px", borderRadius: 999, background: i < 2 ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.06)", fontSize: 12.5, fontWeight: 600, color: i < 2 ? "#fff" : "#A8A39B" }}>
                <span style={{ width: 18, height: 18, borderRadius: 999, background: i < 2 ? K.earth : "rgba(255,255,255,.12)", display: "grid", placeItems: "center", fontSize: 11 }}>{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
        <div className="big-hero-art" style={{ flex: "1 1 200px", maxWidth: 280, height: 130 }}><Scene kind={art} tone="dark" /></div>
      </section>

      <div className="big-req-grid">
        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
          {/* 1. What do you need? */}
          <Section n="1" title="What do you need?" line="Three things are required: the type, a description and one offering." id="sec-need">
            <div id="f-needType">
              <Field label="Are you looking for" error={shown("needType")}>
                <Choice label="Products, services or both" options={NEED_TYPES} value={ro.needType} onChange={(v) => setRO({ needType: v })} icons={{ products: I.box, services: I.tool, both: I.both }} />
              </Field>
            </div>

            <div id="f-purpose">
              <Field label="Describe what you need" htmlFor="req-purpose" error={shown("purpose")} helper="In your own words, as you'd tell a supplier. For example: servicing for three 30-tonne excavators at our Mpumalanga site.">
                <textarea id="req-purpose" rows={4} value={ro.purpose} onChange={(e) => setRO({ purpose: e.target.value })} style={{ ...inputStyle(!!shown("purpose")), resize: "vertical", minHeight: 104 }} maxLength={1500} />
              </Field>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={suggest} disabled={ro.purpose.trim().length < 4}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 14px", borderRadius: 10, border: `1.5px solid ${K.teal}`, background: "#fff", color: K.teal, fontWeight: 600, cursor: ro.purpose.trim().length < 4 ? "not-allowed" : "pointer", opacity: ro.purpose.trim().length < 4 ? 0.5 : 1, fontFamily: "inherit" }}>
                  {I.spark} Suggest details
                </button>
                <span style={{ fontSize: 12, color: K.muted }}>{ro.purpose.length}/1500</span>
              </div>
              {suggestions.length > 0 && (
                <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: "#EEF5F7", display: "grid", gap: 8 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: K.teal }}>Suggested offerings: tap to add</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {suggestions.map((l) => (
                      <button key={l.id} type="button" onClick={() => { setRO({ offerings: [...new Set([...ro.offerings, l.id])] }); setSuggestions((s) => s.filter((x) => x.id !== l.id)) }}
                        style={{ minHeight: 36, padding: "4px 12px", borderRadius: 999, border: `1px solid ${K.teal}`, background: "#fff", color: K.ink, cursor: "pointer", fontSize: 13, fontFamily: "inherit", textAlign: "left" }}>
                        <strong style={{ fontWeight: 600 }}>+ {l.category}</strong> <span style={{ color: K.muted, fontSize: 12 }}>{l.domain}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div id="f-offerings">
              <BigSelect
                label="Offerings"
                multiple
                options={ALL_OFFERING_OPTIONS}
                search={offeringSearch}
                value={ro.offerings}
                onChange={(v) => setRO({ offerings: v })}
                placeholder="Search, for example web dev, PPE or tyres"
                searchPlaceholder="Search offerings"
                onSuggestMissing={suggestMissing}
                error={shown("offerings")}
                helper="Suppliers choose from the same list, so this is what we match on."
              />
            </div>

            {isProducts && (
              <div className="big-req-two">
                <Field label="Quantity" optional htmlFor="req-qty">
                  <input id="req-qty" inputMode="numeric" value={ro.quantity} onChange={(e) => setRO({ quantity: digits(e.target.value) })} style={inputStyle()} />
                </Field>
                <Field label="Unit" optional htmlFor="req-unit" helper="For example units, boxes, litres, tonnes">
                  <input id="req-unit" value={ro.unit} onChange={(e) => setRO({ unit: e.target.value })} style={inputStyle()} />
                </Field>
              </div>
            )}
            {isProducts && (
              <Field label="Specifications" optional htmlFor="req-spec" helper="Sizes, standards, brands you accept">
                <textarea id="req-spec" rows={2} value={ro.specifications} onChange={(e) => setRO({ specifications: e.target.value })} style={{ ...inputStyle(), resize: "vertical" }} />
              </Field>
            )}
            {isServices && (
              <Field label="Deliverables" optional htmlFor="req-deliv" helper="What you expect to receive at the end">
                <textarea id="req-deliv" rows={2} value={ro.deliverables} onChange={(e) => setRO({ deliverables: e.target.value })} style={{ ...inputStyle(), resize: "vertical" }} />
              </Field>
            )}
            <Field label="Additional requirements" optional htmlFor="req-kw" helper="Anything else a supplier should know: certifications, standards, site rules">
              <textarea id="req-kw" rows={2} value={ro.keywords} onChange={(e) => setRO({ keywords: e.target.value })} style={{ ...inputStyle(), resize: "vertical" }} />
            </Field>

            <Field label="Scope of work" optional helper="PDF, Word or images, up to 10 MB each">
              <label style={{ display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 12, border: `1.5px dashed ${K.line}`, background: K.paper, cursor: "pointer" }}>
                <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 10, background: "#fff", display: "grid", placeItems: "center", color: K.accent }}>{I.file}</span>
                <span style={{ fontSize: 13.5, color: K.body }}>{uploading ? "Uploading…" : <><strong>Choose files</strong> or drop them here</>}</span>
                <input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.xlsx" onChange={(e) => e.target.files?.length && uploadFiles(e.target.files)} style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} />
              </label>
              {ro.scopeOfWorkFiles.length > 0 && (
                <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 6 }}>
                  {ro.scopeOfWorkFiles.map((f, i) => (
                    <li key={`${f.name}-${i}`} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                      <span style={{ color: K.accent }}>{I.file}</span>
                      <a href={f.url} target="_blank" rel="noreferrer" style={{ color: K.ink, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</a>
                      <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setRO({ scopeOfWorkFiles: ro.scopeOfWorkFiles.filter((_, j) => j !== i) })} style={{ border: "none", background: "none", color: K.muted, cursor: "pointer", fontSize: 16 }}>×</button>
                    </li>
                  ))}
                </ul>
              )}
            </Field>
          </Section>

          {/* 2. Delivery and budget */}
          <Section n="2" title="Delivery and budget" line="All optional. Add what matters and skip the rest.">
            <Field label="Type of engagement">
              <Choice label="Type of engagement" options={ENGAGEMENTS} value={mp.engagementType} onChange={(v) => setMP({ engagementType: v })} />
            </Field>
            {mp.engagementType === "Other" && (
              <div id="f-engagementTypeOther">
                <Field label="What kind of engagement?" htmlFor="req-eng" error={shown("engagementTypeOther")}>
                  <input id="req-eng" value={mp.engagementTypeOther} onChange={(e) => setMP({ engagementTypeOther: e.target.value })} style={inputStyle(!!shown("engagementTypeOther"))} />
                </Field>
              </div>
            )}
            {recurring && (
              <div className="big-req-two">
                <Field label="How often" optional htmlFor="req-freq">
                  <select id="req-freq" value={ro.frequency} onChange={(e) => setRO({ frequency: e.target.value })} style={inputStyle()}>
                    <option value="">Choose</option>
                    {["Weekly", "Monthly", "Quarterly", "Twice a year", "Yearly"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="For how long" optional htmlFor="req-dur">
                  <select id="req-dur" value={ro.duration} onChange={(e) => setRO({ duration: e.target.value })} style={inputStyle()}>
                    <option value="">Choose</option>
                    {["3 months", "6 months", "12 months", "24 months", "36 months", "Ongoing"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </Field>
              </div>
            )}
            <Field label="Delivery">
              <Choice label="Delivery" multiple options={MODES} value={mp.deliveryModes} onChange={(v) => setMP({ deliveryModes: v })} icons={{ Onsite: I.pin, Virtual: I.screen, Hybrid: I.mix }} />
            </Field>
            <BigSelect label="Where" options={LOCATION_OPTIONS} value={mp.location} onChange={(v) => setMP({ location: v })} placeholder="Province or country" searchPlaceholder="Search provinces and countries" helper="Suppliers who serve this area rank higher." />
            {onsite && (
              <div className="big-req-two">
                <Field label="Town" optional htmlFor="req-town">
                  <input id="req-town" value={ro.deliveryAddress.town} onChange={(e) => setRO({ deliveryAddress: { ...ro.deliveryAddress, town: e.target.value } })} style={inputStyle()} />
                </Field>
                <Field label="Site" optional htmlFor="req-site" helper="Name of the site or mine">
                  <input id="req-site" value={ro.deliveryAddress.site} onChange={(e) => setRO({ deliveryAddress: { ...ro.deliveryAddress, site: e.target.value } })} style={inputStyle()} />
                </Field>
              </div>
            )}

            <div id="f-dates" style={{ display: "grid", gap: 10 }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, color: K.body, cursor: "pointer" }}>
                <input type="checkbox" checked={mp.flexibleTiming} onChange={(e) => setMP({ flexibleTiming: e.target.checked })} style={{ width: 18, height: 18 }} />
                Timing is flexible
              </label>
              {!mp.flexibleTiming && (
                <div className="big-req-two">
                  <Field label="Start" optional htmlFor="req-start">
                    <input id="req-start" type="date" value={mp.startDate} onChange={(e) => setMP({ startDate: e.target.value })} style={inputStyle()} />
                  </Field>
                  <Field label="Completion" optional htmlFor="req-end" error={shown("dates")}>
                    <input id="req-end" type="date" min={mp.startDate || undefined} value={mp.endDate} onChange={(e) => setMP({ endDate: e.target.value })} style={inputStyle(!!shown("dates"))} />
                  </Field>
                </div>
              )}
            </div>

            <div id="f-budget" style={{ display: "grid", gap: 10 }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, color: K.body, cursor: "pointer" }}>
                <input type="checkbox" checked={mp.requestQuote} onChange={(e) => setMP({ requestQuote: e.target.checked })} style={{ width: 18, height: 18 }} />
                I don't have a budget yet: request a quotation
              </label>
              {!mp.requestQuote && (
                <div className="big-req-two">
                  {[["minBudget", "Budget from"], ["maxBudget", "Budget up to"]].map(([k, l]) => (
                    <Field key={k} label={l} optional htmlFor={`req-${k}`} error={k === "maxBudget" ? shown("budget") : undefined}>
                      <div style={{ position: "relative" }}>
                        <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: K.muted, fontWeight: 600 }}>R</span>
                        <input id={`req-${k}`} inputMode="numeric" value={mp[k] ? Number(digits(mp[k])).toLocaleString("en-ZA") : ""} onChange={(e) => setMP({ [k]: digits(e.target.value) })} style={{ ...inputStyle(k === "maxBudget" && !!shown("budget")), paddingLeft: 30 }} />
                      </div>
                    </Field>
                  ))}
                </div>
              )}
            </div>
          </Section>

          {/* 3. Supplier preferences, folded */}
          <section style={{ background: "#fff", border: `1px solid ${K.line}`, borderRadius: 16, overflow: "hidden" }}>
            <button type="button" aria-expanded={prefsOpen} onClick={() => setPrefsOpen((o) => !o)}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "16px 20px", border: "none", background: K.paper, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
              <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 10, background: K.ink, color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 15 }}>3</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontSize: 17, fontWeight: 700, color: K.ink }}>Supplier preferences</span>
                <span style={{ display: "block", fontSize: 13, color: K.muted }}>
                  {mandatoryCount ? `${mandatoryCount} must-have${mandatoryCount > 1 ? "s" : ""} set` : "Optional. Everything is Preferred unless you say Must have."}
                </span>
              </span>
              <span aria-hidden="true" style={{ fontSize: 18, color: K.muted, transform: prefsOpen ? "rotate(180deg)" : "none" }}>⌄</span>
            </button>
            {prefsOpen && (
              <div style={{ padding: 20, display: "grid", gap: 18 }}>
                <div style={{ fontSize: 12.5, color: K.muted, display: "flex", gap: 14, flexWrap: "wrap" }}>
                  <span><strong style={{ color: K.ink }}>Must have</strong>: suppliers without it are left out</span>
                  <span><strong style={{ color: K.ink }}>Preferred</strong>: they rank higher</span>
                  <span><strong style={{ color: K.ink }}>No preference</strong>: ignored</span>
                </div>
                <PrefRow title="B-BBEE level" imp={mp.importance.bbeeLevel} setImp={(v) => setImp("bbeeLevel", v)}>
                  <BigSelect options={bbeeLevels.filter((l) => l !== "None").map((l) => ({ value: l, label: l === "Any" ? "Any level" : l.startsWith("Level") ? `${l} or better` : l }))} value={mp.bbeeLevel} onChange={(v) => setMP({ bbeeLevel: v })} placeholder="Any level" searchPlaceholder="Search levels" />
                </PrefRow>
                <PrefRow title="Ownership" imp={mp.importance.ownershipPrefs} setImp={(v) => setImp("ownershipPrefs", v)}>
                  <BigSelect multiple options={ownershipTypes.map((o) => ({ value: o, label: o.replace("-", " ").replace(/^./, (c) => c.toUpperCase()).replace("Owned", "owned") }))} value={mp.ownershipPrefs} onChange={(v) => setMP({ ownershipPrefs: v })} placeholder="No ownership preference" searchPlaceholder="Search" />
                </PrefRow>
                <PrefRow title="Sector experience" imp={mp.importance.sectorExperience} setImp={(v) => setImp("sectorExperience", v)}>
                  <input aria-label="Sector experience" value={mp.sectorExperience} onChange={(e) => setMP({ sectorExperience: e.target.value })} placeholder="For example mining, or 3 years in mining" style={inputStyle()} />
                </PrefRow>
                <PrefRow title="Supplier serves your location" imp={mp.importance.location} setImp={(v) => setImp("location", v)}>
                  <div style={{ fontSize: 13.5, color: mp.location ? K.ink : K.muted, padding: "10px 0" }}>{mp.location || "Choose where in section 2"}</div>
                </PrefRow>
                <Field label="Linked to an ESD or CSR programme?">
                  <Choice label="Linked to an ESD or CSR programme" options={[{ v: "yes", label: "Yes" }, { v: "no", label: "No" }]} value={mp.esdProgram === true ? "yes" : mp.esdProgram === false ? "no" : ""} onChange={(v) => setMP({ esdProgram: v === "yes" ? true : v === "no" ? false : null })} />
                </Field>
                {mp.esdProgram === true && (
                  <div className="big-req-two">
                    <Field label="Programme" optional htmlFor="req-esd"><input id="req-esd" value={mp.esdProgramme} onChange={(e) => setMP({ esdProgramme: e.target.value })} style={inputStyle()} /></Field>
                    <Field label="Sponsor" optional htmlFor="req-sponsor"><input id="req-sponsor" value={mp.esdSponsor} onChange={(e) => setMP({ esdSponsor: e.target.value })} style={inputStyle()} /></Field>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* 4. Review: the summary card stays beside the form */}
        <aside className="big-req-side" style={{ position: "sticky", top: 16, display: "grid", gap: 12 }}>
          <div style={{ background: "#fff", border: `1px solid ${K.line}`, borderRadius: 16, overflow: "hidden" }}>
            <div style={{ height: 92, background: K.accentSoft, position: "relative" }}>
              <div style={{ position: "absolute", inset: "10px 22% 0" }}><Scene kind={art} /></div>
              <span style={{ position: "absolute", left: 12, top: 12, fontSize: 12, fontWeight: 700, color: "#fff", background: K.ink, borderRadius: 999, padding: "3px 10px" }}>4. Review</span>
            </div>
            <div style={{ padding: 16, display: "grid", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Ring value={doneCount} total={3} size={52} colour={doneCount === 3 ? K.green : K.earth} label={`${doneCount} of 3 required`} centre={`${doneCount}/3`} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{doneCount === 3 ? "Ready to match" : "Almost there"}</div>
                  <div style={{ fontSize: 12.5, color: K.muted }}>{["Type", "Description", "Offering"].filter((_, i) => !required[i]).join(", ") || "All required details in"}{doneCount < 3 ? " still needed" : ""}</div>
                </div>
              </div>
              <SumRow label="Looking for" value={NEED_TYPES.find((n) => n.v === ro.needType)?.label} />
              <div>
                <div style={{ fontSize: 12, color: K.muted, marginBottom: 6 }}>Offerings</div>
                {chosen.length ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {chosen.slice(0, 6).map((l) => <span key={l.id} style={{ fontSize: 12, fontWeight: 600, padding: "3px 9px", borderRadius: 999, background: K.accentSoft, color: K.body }}>{l.category}</span>)}
                    {chosen.length > 6 && <span style={{ fontSize: 12, color: K.muted }}>+{chosen.length - 6}</span>}
                  </div>
                ) : <div style={{ fontSize: 13, color: K.muted }}>None yet</div>}
              </div>
              <SumRow label="Delivery" value={[mp.engagementType === "Other" ? mp.engagementTypeOther : mp.engagementType, (mp.deliveryModes || []).join(", "), mp.location].filter(Boolean).join(" · ")} />
              <SumRow label="When" value={mp.flexibleTiming ? "Flexible" : [mp.startDate, mp.endDate].filter(Boolean).join(" to ")} />
              <SumRow label="Budget" value={budgetText} />
              {mandatoryCount > 0 && <SumRow label="Must-haves" value={Object.entries(mp.importance).filter(([, v]) => v === "mandatory").map(([k]) => ({ bbeeLevel: "B-BBEE", ownershipPrefs: "Ownership", sectorExperience: "Experience", location: "Location" })[k]).join(", ")} />}

              {showErrors && Object.keys(errors).length > 0 && (
                <ul role="alert" style={{ margin: 0, padding: "10px 12px 10px 28px", borderRadius: 10, background: "#FBEDEC", color: K.red, fontSize: 12.5, display: "grid", gap: 4 }}>
                  {Object.values(errors).map((m) => <li key={m}>{m}</li>)}
                </ul>
              )}
              {note && <div role="status" style={{ fontSize: 12.5, color: K.amber }}>{note}</div>}

              <button type="button" onClick={findMatches} disabled={submitting}
                style={{ minHeight: 48, borderRadius: 12, border: "none", background: K.ink, color: "#fff", fontWeight: 700, fontSize: 15, cursor: submitting ? "wait" : "pointer", fontFamily: "inherit", opacity: submitting ? 0.7 : 1 }}>
                {submitting ? "Finding suppliers…" : "Find matching suppliers"}
              </button>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <button type="button" onClick={saveDraft} style={{ minHeight: 36, padding: "0 12px", borderRadius: 10, border: `1px solid ${K.line}`, background: "#fff", color: K.body, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                  Save draft
                </button>
                <span aria-live="polite" style={{ fontSize: 12, color: saveState === "error" ? K.red : K.muted }}>
                  {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : saveState === "error" ? "Not saved: check your connection" : appId ? "" : "Saves as you go"}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

const SumRow = ({ label, value }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
    <span style={{ color: K.muted, flexShrink: 0 }}>{label}</span>
    <span style={{ color: value ? K.ink : K.muted, fontWeight: value ? 600 : 400, textAlign: "right", minWidth: 0, overflowWrap: "anywhere" }}>{value || "Not set"}</span>
  </div>
)

const PrefRow = ({ title, imp, setImp, children }) => (
  <div style={{ display: "grid", gap: 8, paddingBottom: 14, borderBottom: `1px solid ${K.line}` }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
      <span style={{ fontSize: 13.5, fontWeight: 600, color: K.body }}>{title}</span>
      <Importance value={imp} onChange={setImp} what={title} />
    </div>
    {imp !== "none" && children}
  </div>
)
