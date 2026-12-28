"use client"

/**
 * Add or change a tender. On BIG's own site it also asks what suppliers need to know and can publish it.
 * White-label sites keep the short form: their tenders are shown on the corporate's own pages.
 */
import React, { useState } from "react"
import { AUDIENCE_CHOICES, RESPONSE_CHOICES, TENDER_DOCUMENTS, publishGaps, rand } from "../../opportunities/corporateTenders"
import { CATEGORIES, PROVINCES } from "../data/profileSteps"

export const EMPTY_TENDER = {
  tenderName: "", tenderNumber: "", department: "", overview: "", category: "", province: "", value: "",
  briefingDate: "", briefingTime: "10:00", briefingPlace: "", briefingRequired: false,
  dueDate: "", dueTime: "12:00", revisedDueDate: "", statusOverride: null,
  documents: [], respondBy: "big", respondUrl: "", respondEmail: "", packUrl: "", audience: "big_ecosystem",
}

const labelStyle = { display: "block", fontSize: "0.82rem", fontWeight: 600, color: "var(--wl-text, #4A352F)", marginBottom: "5px" }
const inputStyle = {
  width: "100%", boxSizing: "border-box", minHeight: "44px", padding: "9px 12px", fontSize: "0.9rem", fontWeight: 400, fontFamily: "inherit",
  color: "var(--wl-text, #4A352F)", background: "var(--wl-surface, #FFFFFF)", border: "1px solid var(--wl-border, #E4E4E4)", borderRadius: "8px",
}
const button = { minHeight: "44px", padding: "9px 18px", borderRadius: "8px", fontSize: "0.88rem", fontWeight: 600, fontFamily: "inherit", cursor: "pointer" }
export const plainButton = { ...button, border: "1px solid var(--wl-border, #E4E4E4)", background: "var(--wl-surface, #FFFFFF)", color: "var(--wl-text, #4A352F)" }
export const mainButton = { ...button, border: "none", background: "var(--wl-primary, #4A352F)", color: "#FFFFFF" }
const legend = { fontSize: "1rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)", padding: 0, marginBottom: "10px" }
const group = { border: "none", borderTop: "1px solid var(--wl-border, #E4E4E4)", margin: 0, padding: "16px 0 0", minWidth: 0, display: "grid", gap: "14px" }
const hint = { fontSize: "0.78rem", color: "var(--wl-text-muted, #6D4C41)" }

function Field({ name, label, error, children }) {
  const id = `tender-${name}`
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      {React.cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined, style: { ...inputStyle, ...children.props.style, ...(error ? { borderColor: "#B3261E" } : {}) } })}
      {error && <div id={`${id}-error`} style={{ ...hint, color: "#B3261E", marginTop: "4px" }}>{error}</div>}
    </div>
  )
}

/**
 * tender: the saved tender, or null for a new one. shared: BIG's own site, where tenders can be published.
 * askedDocuments: what Our profile says suppliers must send; a new tender starts with these ticked.
 * preferredCount: suppliers who would be invited (null while they load). onSave(form) and onPublish(form) resolve to true once saved.
 */
export default function TenderForm({ tender, shared, preferredCount, hasName = true, askedDocuments = [], onSave, onPublish, onCancel }) {
  const [typed, setForm] = useState(() => ({ ...EMPTY_TENDER, ...Object.fromEntries(Object.keys(EMPTY_TENDER).filter((k) => tender?.[k] !== undefined).map((k) => [k, tender[k] ?? EMPTY_TENDER[k]])) }))
  // The profile may still be loading when the form opens, so its documents count until one is ticked or unticked here
  const [ownDocuments, setOwnDocuments] = useState(!!tender)
  const form = shared && !ownDocuments ? { ...typed, documents: askedDocuments } : typed
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const published = !!tender?.publishedAt
  const set = (k) => (e) => { const v = e.target.type === "checkbox" ? e.target.checked : e.target.value; setForm((f) => ({ ...f, [k]: v })); setErrors(({ [k]: _fixed, ...rest }) => rest) }
  const bind = (k) => ({ value: form[k] ?? "", onChange: set(k) })

  const check = (publishing) => {
    const found = publishing ? publishGaps(form) : {}
    // A published tender may be saved after it has closed, for instance to correct a word
    if (published && !publishing && Object.keys(publishGaps(form, 0)).length) Object.assign(found, publishGaps(form, 0))
    if (!form.tenderName.trim()) found.tenderName = "Give the tender a name"
    if (shared && String(form.value).trim() && rand(form.value) === null) found.value = "Give one amount in rand, for example 1 500 000"
    if (publishing && /\(sample\)/i.test(form.tenderName)) found.publish = "This is a sample, so it can't be published. Add a new tender instead."
    if (publishing && !hasName) found.publish = "Add your organisation's registered name in Our profile first. Suppliers see who is asking."
    if (form.audience === "preferred_suppliers" && (publishing || published)) {
      if (preferredCount === null) found.audience = "Your suppliers are still loading. Try again in a moment."
      else if (!preferredCount && publishing) found.audience = "You have no preferred suppliers yet, so nobody would see it. Choose all matching SMEs/NGOs."
    }
    return found
  }
  const run = async (publishing) => {
    if (busy) return
    const found = check(publishing)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) { setTimeout(() => document.getElementById(`tender-${first}`)?.focus(), 0); return }
    const value = shared && String(form.value).trim() ? rand(form.value) : form.value
    setBusy(true)
    try { await (publishing ? onPublish : onSave)({ ...form, value }) } finally { setBusy(false) }
  }

  const row = (columns) => ({ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: "12px" })
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); run(shared && !published) }} style={{ padding: "22px 24px", display: "grid", gap: "16px" }}>
      <Field name="tenderName" label="Tender name *" error={errors.tenderName}><input type="text" maxLength={200} placeholder="e.g. Fleet leasing and maintenance" {...bind("tenderName")} /></Field>
      <Field name="overview" label={shared ? "What the work is *" : "Overview"} error={errors.overview}><textarea rows={4} maxLength={5000} placeholder="What you need, how much and for how long" style={{ resize: "vertical" }} {...bind("overview")} /></Field>
      {shared && (
        <div className="prism-form-row" style={row(2)}>
          <Field name="category" label="What you're buying *" error={errors.category}><select {...bind("category")}><option value="">Choose</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field name="province" label="Where the work is *" error={errors.province}><select {...bind("province")}><option value="">Choose</option><option value="National">Anywhere in South Africa</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></Field>
        </div>
      )}
      <div className="prism-form-row" style={row(shared ? 3 : 2)}>
        <Field name="tenderNumber" label="Tender number"><input type="text" maxLength={60} placeholder="We make one if it's blank" {...bind("tenderNumber")} /></Field>
        <Field name="department" label={shared ? "Department (only you see this)" : "Department"}><input type="text" maxLength={100} placeholder="e.g. Fleet" {...bind("department")} /></Field>
        {shared && <Field name="value" label="Highest value in rand" error={errors.value}><input type="text" inputMode="decimal" placeholder="Optional, suppliers see it" {...bind("value")} /></Field>}
      </div>

      <fieldset style={group}>
        <legend style={legend}>Dates</legend>
        <div className="prism-form-row" style={row(shared ? 3 : 2)}>
          <Field name="dueDate" label="Closing date *" error={errors.dueDate}><input type="date" {...bind("dueDate")} /></Field>
          {shared && <Field name="dueTime" label="Closing time"><input type="time" {...bind("dueTime")} /></Field>}
          {(tender || !shared) && <Field name="revisedDueDate" label="New closing date"><input type="date" {...bind("revisedDueDate")} /></Field>}
        </div>
        <div className="prism-form-row" style={row(shared ? 3 : 2)}>
          <Field name="briefingDate" label="Briefing date"><input type="date" {...bind("briefingDate")} /></Field>
          {shared && form.briefingDate && <Field name="briefingTime" label="Briefing time"><input type="time" {...bind("briefingTime")} /></Field>}
          {shared && form.briefingDate && <Field name="briefingPlace" label="Where, or the link"><input type="text" maxLength={300} {...bind("briefingPlace")} /></Field>}
        </div>
        {shared && form.briefingDate && <label style={{ ...labelStyle, display: "flex", gap: "8px", alignItems: "center", minHeight: "32px", margin: 0 }}><input type="checkbox" checked={!!form.briefingRequired} onChange={set("briefingRequired")} /> Suppliers must attend the briefing</label>}
      </fieldset>

      {shared && (
        <>
          <fieldset style={group}>
            <legend style={legend}>What suppliers send</legend>
            {!tender && askedDocuments.length > 0 && <div style={hint}>Ticked from Our profile. Change them for this tender if you need to.</div>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "4px 16px" }}>
              {TENDER_DOCUMENTS.map((d) => (
                <label key={d} style={{ ...labelStyle, fontWeight: 400, display: "flex", gap: "8px", alignItems: "center", minHeight: "36px", margin: 0 }}>
                  <input type="checkbox" checked={form.documents.includes(d)} onChange={() => { const now = form.documents; setOwnDocuments(true); setForm((f) => ({ ...f, documents: now.includes(d) ? now.filter((x) => x !== d) : [...now, d] })) }} /> {d}
                </label>
              ))}
            </div>
            <Field name="packUrl" label="Link to the full tender document" error={errors.packUrl}><input type="url" placeholder="Optional, starting with https://" {...bind("packUrl")} /></Field>
            <div className="prism-form-row" style={row(2)}>
              <Field name="respondBy" label="How they respond"><select {...bind("respondBy")}>{RESPONSE_CHOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              {form.respondBy === "portal" && <Field name="respondUrl" label="Address of that page *" error={errors.respondUrl}><input type="url" placeholder="https://" {...bind("respondUrl")} /></Field>}
              {form.respondBy === "email" && <Field name="respondEmail" label="Email address for bids *" error={errors.respondEmail}><input type="email" {...bind("respondEmail")} /></Field>}
            </div>
            {form.respondBy !== "big" && <div style={hint}>You'll get these bids outside BIG, so they won't be listed here.</div>}
          </fieldset>
          <fieldset style={group}>
            <legend style={legend}>Who can see it</legend>
            {AUDIENCE_CHOICES.map(([v, title, text], i) => (
              <label key={v} style={{ display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer", padding: "12px 14px", borderRadius: "10px", border: `${form.audience === v ? 2 : 1}px solid ${form.audience === v ? "var(--wl-primary, #4A352F)" : "var(--wl-border, #E4E4E4)"}` }}>
                <input id={i === 0 ? "tender-audience" : undefined} type="radio" name="audience" value={v} checked={form.audience === v} onChange={set("audience")} style={{ marginTop: "3px" }} />
                <span style={{ display: "grid", gap: "2px", fontSize: "0.88rem", color: "var(--wl-text, #4A352F)" }}><strong style={{ fontWeight: 600 }}>{title}</strong><span style={hint}>{text}{v === "preferred_suppliers" && Number.isFinite(preferredCount) ? ` You have ${preferredCount} now.` : ""}</span></span>
              </label>
            ))}
            {errors.audience && <div role="alert" style={{ ...hint, color: "#B3261E" }}>{errors.audience}</div>}
          </fieldset>
        </>
      )}

      {errors.publish && <div role="alert" style={{ ...hint, color: "#B3261E", fontSize: "0.85rem" }}>{errors.publish}</div>}
      {Object.keys(errors).some((k) => k !== "publish" && k !== "audience") && <div role="alert" style={{ ...hint, color: "#B3261E", fontSize: "0.85rem" }}>Check the answers marked in red.</div>}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "10px", borderTop: "1px solid var(--wl-border, #E4E4E4)", paddingTop: "16px" }}>
        <button type="button" onClick={onCancel} style={plainButton}>Cancel</button>
        {shared && !published && <button type="button" disabled={busy} onClick={() => run(false)} style={plainButton}>Save as draft</button>}
        <button type="submit" disabled={busy} style={{ ...mainButton, opacity: busy ? 0.6 : 1 }}>{busy ? "Saving…" : shared && !published ? "Publish" : tender ? "Save changes" : "Save tender"}</button>
      </div>
    </form>
  )
}
