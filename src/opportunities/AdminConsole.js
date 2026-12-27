/**
 * BIG BIDS and BIG RADAR admin console (/admin/opportunities).
 * Automation and interns create drafts; interns enrich them and send them for review; QA publishes. Published
 * records close on their own after the closing date. Front-end round: records are kept in this browser until the
 * backend round moves them to Firestore (see docs/opportunity-engine-spec.md).
 */
import React, { useState } from "react";
import {
  TYPES, STATUSES, ENTITY_TYPES, SOURCE_CHANNELS, AUDIENCES, PROVINCES, TENDER_TYPES, useRecords, saveRecord, newRecord,
  publishProblems, dedupeKey, daysTo, fmtDate, valueText,
} from "./engine";
import { setTakenDown, useAllCorporateTenders } from "./corporateTenders";
import { PACKS } from "../smses/MyDocuments/unifiedDocuments";

// Design kit colours (visual pass, 13 Dec 2026); names kept so the console code is unchanged.
const C = { ink: "#1C1C1C", body: "#424242", muted: "#6B6B6B", line: "#E4E4E4", cream: "#F6F5F2", shale: "#372C27", good: "#2E7D5B", goodSoft: "#E6F3EC", warn: "#8A5300", warnSoft: "#FFF1DC", bad: "#C2352B", badSoft: "#FBE9E7" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink, width: "100%", boxSizing: "border-box" };
const th = { textAlign: "left", fontSize: 12, color: C.muted, fontWeight: 700, padding: "8px 10px", borderBottom: `2px solid ${C.line}` };
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.body, verticalAlign: "top" };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const RETURNABLES = [...new Set(PACKS.flatMap((p) => p.docs.map((d) => d[0])))].sort();
const toLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v) => (v ? new Date(v).toISOString() : null);
// A published record past its closing date shows as closed (the backend's daily job sets the status).
const effective = (o) => (o.status === "published" && (daysTo(o.closing_datetime || o.event_end || o.event_start) ?? 1) < 0 ? "closed" : o.status);

function Field({ label, children, wide }) {
  return <label style={{ display: "grid", gap: 4, fontSize: 12, color: C.muted, fontWeight: 600, gridColumn: wide ? "1 / -1" : undefined }}>{label}{children}</label>;
}

function Editor({ o, role, onClose, dupes }) {
  const [d, setD] = useState(o);
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setNum = (k) => (e) => setD({ ...d, [k]: e.target.value === "" ? null : Number(e.target.value) });
  const setDate = (k) => (e) => setD({ ...d, [k]: fromLocal(e.target.value) });
  const setList = (k) => (e) => setD({ ...d, [k]: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) });
  const problems = publishProblems(d);
  const tender = d.type === "tender";
  const save = (status, note) => { saveRecord({ ...d, status, ...(status === "published" ? { published_at: new Date().toISOString(), reviewed_by: role } : {}) }); setMsg(note); setD({ ...d, status }); };
  const dup = dupes.filter((x) => x.id !== d.id && x.dedupe_key === dedupeKey(d));
  return (
    <div role="dialog" aria-modal="true" aria-label={`Edit ${d.title || "new record"}`} style={{ position: "fixed", inset: 0, background: "rgba(30,20,15,0.45)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && onClose()} style={{ width: "min(860px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22, boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 20, color: C.ink }}>{d.title || "New record"}</h2>
          <button autoFocus onClick={onClose} style={btn}>Close</button>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0 14px" }}>
          <Pill>{STATUSES.find((s) => s[0] === d.status)?.[1]}</Pill><Pill>{SOURCE_CHANNELS[d.source_channel]}</Pill>
          {dup.length > 0 && <Pill fg={C.bad} bg={C.badSoft}>Possible duplicate of: {dup.map((x) => `${x.title} (${STATUSES.find((s) => s[0] === x.status)?.[1]})`).join("; ")}</Pill>}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <Field label="Type"><select value={d.type} onChange={set("type")} style={fld}>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.brand}: {t.label}</option>)}</select></Field>
          <Field label="Title" wide><input value={d.title || ""} onChange={set("title")} style={fld} /></Field>
          <Field label="Issuer or organiser"><input value={d.issuer_name || ""} onChange={set("issuer_name")} style={fld} /></Field>
          <Field label="Issuer type"><select value={d.entity_type || "other"} onChange={set("entity_type")} style={fld}>{Object.entries(ENTITY_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Category"><input value={d.category_name || ""} onChange={set("category_name")} style={fld} placeholder="Construction, ICT, Mining services" /></Field>
          <Field label="Industries (comma separated)"><input value={(d.industries || []).join(", ")} onChange={setList("industries")} style={fld} /></Field>
          <Field label="Province"><select value={d.province || ""} onChange={set("province")} style={fld}><option value="">National or online</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label={tender ? "Municipality" : "City"}><input value={(tender ? d.municipality : d.city) || ""} onChange={set(tender ? "municipality" : "city")} style={fld} /></Field>
          <Field label={tender ? "Closing date and time" : d.type === "event" ? "Registration closes" : "Application deadline"}><input type="datetime-local" value={toLocal(d.closing_datetime)} onChange={setDate("closing_datetime")} style={fld} /></Field>

          {tender ? <>
            <Field label="Tender number"><input value={d.tender_number || ""} onChange={set("tender_number")} style={fld} /></Field>
            <Field label="Tender type"><select value={d.tender_type || ""} onChange={set("tender_type")} style={fld}><option value="">Choose</option>{TENDER_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="CIDB grade (construction)"><input value={d.cidb_min_grade || ""} onChange={set("cidb_min_grade")} style={fld} placeholder="6CE" /></Field>
            <Field label="Estimated value from (R)"><input type="number" value={d.estimated_value_min ?? ""} onChange={setNum("estimated_value_min")} style={fld} /></Field>
            <Field label="Estimated value to (R)"><input type="number" value={d.estimated_value_max ?? ""} onChange={setNum("estimated_value_max")} style={fld} /></Field>
            <Field label="Briefing session"><span style={{ display: "flex", gap: 6, alignItems: "center", color: C.body }}><input type="checkbox" checked={!!d.briefing_required} onChange={set("briefing_required")} />Compulsory briefing</span></Field>
            <Field label="Briefing date and time"><input type="datetime-local" value={toLocal(d.briefing_datetime)} onChange={setDate("briefing_datetime")} style={fld} /></Field>
            <Field label="Briefing location"><input value={d.briefing_location || ""} onChange={set("briefing_location")} style={fld} /></Field>
            <Field label="Submission method"><select value={d.submission_method || ""} onChange={set("submission_method")} style={fld}><option value="">Choose</option><option value="portal">Online portal</option><option value="email">Email</option><option value="physical">Hand delivery</option><option value="other">Other</option></select></Field>
            <Field label="Portal link"><input value={d.submission_url || ""} onChange={set("submission_url")} style={fld} /></Field>
            <Field label="Submission email"><input value={d.submission_email || ""} onChange={set("submission_email")} style={fld} /></Field>
            <Field label="Submission address" wide><input value={d.submission_address || ""} onChange={set("submission_address")} style={fld} /></Field>
            <Field label="Who sees it"><select value={d.audience || "public"} onChange={set("audience")} style={fld}>{Object.entries(AUDIENCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Returnables (from the tender pack; checked against each SME's My Documents)" wide>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", border: `1px solid ${C.line}`, borderRadius: 8, padding: 8 }}>{RETURNABLES.map((r) => <label key={r} style={{ display: "flex", gap: 4, alignItems: "center", fontWeight: 500, color: C.body }}><input type="checkbox" checked={(d.returnables || []).includes(r)} onChange={() => setD({ ...d, returnables: (d.returnables || []).includes(r) ? d.returnables.filter((x) => x !== r) : [...(d.returnables || []), r] })} />{r}</label>)}</div>
            </Field>
          </> : <>
            <Field label="Application or registration link"><input value={d.application_url || ""} onChange={set("application_url")} style={fld} /></Field>
            <Field label="Starts"><input type="datetime-local" value={toLocal(d.event_start)} onChange={setDate("event_start")} style={fld} /></Field>
            <Field label="Ends"><input type="datetime-local" value={toLocal(d.event_end)} onChange={setDate("event_end")} style={fld} /></Field>
            <Field label="Format"><select value={d.online_in_person || ""} onChange={set("online_in_person")} style={fld}><option value="">Choose</option><option value="online">Online</option><option value="in_person">In person</option><option value="hybrid">Hybrid</option></select></Field>
            <Field label="Cost"><select value={d.cost_type || ""} onChange={set("cost_type")} style={fld}><option value="">Not stated</option><option value="free">Free</option><option value="paid">Paid</option></select></Field>
            <Field label="Cost (R)"><input type="number" value={d.cost_amount ?? ""} onChange={setNum("cost_amount")} style={fld} /></Field>
            <Field label="Target groups (comma separated)"><input value={(d.target_segments || []).join(", ")} onChange={setList("target_segments")} style={fld} placeholder="Women-owned, Youth, Host community" /></Field>
            {d.type === "event" && <>
              <Field label="Event type"><select value={d.event_type || ""} onChange={set("event_type")} style={fld}><option value="">Choose</option>{["Conference", "Exhibition", "Networking", "Workshop", "Pitch event", "Webinar", "Supplier open day"].map((t) => <option key={t} value={t}>{t}</option>)}</select></Field>
              <Field label="Speaker applications close"><input type="datetime-local" value={toLocal(d.speaker_deadline)} onChange={setDate("speaker_deadline")} style={fld} /></Field>
              <Field label="Exhibitor bookings close"><input type="datetime-local" value={toLocal(d.exhibitor_deadline)} onChange={setDate("exhibitor_deadline")} style={fld} /></Field>
              <Field label="Helps SMEs (comma separated: customers, funders, partners, learn, speak)"><input value={(d.goals || []).join(", ")} onChange={setList("goals")} style={fld} placeholder="customers, partners" /></Field>
              <Field label="Who will be in the room (comma separated)" wide><input value={(d.room || []).join(", ")} onChange={setList("room")} style={fld} placeholder="Mine procurement heads, Supplier development officers" /></Field>
              <Field label="Cancelled"><select value={d.cancelled ? "yes" : "no"} onChange={(e) => setD({ ...d, cancelled: e.target.value === "yes" })} style={fld}><option value="no">No</option><option value="yes">Yes, cancelled</option></select></Field>
            </>}
            <Field label="Eligibility" wide><input value={d.eligibility_summary || ""} onChange={set("eligibility_summary")} style={fld} /></Field>
          </>}
          <Field label="Short description" wide><textarea rows={2} value={d.description_short || ""} onChange={set("description_short")} style={fld} /></Field>
          <Field label="SME fit tags (comma separated)" wide><input value={(d.sme_fit_tags || []).join(", ")} onChange={setList("sme_fit_tags")} style={fld} placeholder="SME friendly, Women-owned preference" /></Field>
          <Field label="Source"><select value={d.source_channel || "manual"} onChange={set("source_channel")} style={fld}>{Object.entries(SOURCE_CHANNELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Source link"><input value={d.source_url || ""} onChange={set("source_url")} style={fld} /></Field>
        </div>

        <div style={{ marginTop: 16, border: `1px solid ${problems.length ? C.warn : C.good}`, borderRadius: 12, padding: 12, fontSize: 13, color: C.body }}>
          {problems.length ? <><strong style={{ color: C.warn }}>Still needed before publishing:</strong> {problems.join(", ")}.</> : <strong style={{ color: C.good }}>Ready to publish.</strong>}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
          <button onClick={() => save(d.status, "Saved.")} style={btn}>Save</button>
          {d.status === "draft" && <button onClick={() => save("under_review", "Sent for review.")} style={btn}>Send for review</button>}
          {role === "QA" && d.status !== "published" && <button disabled={problems.length > 0} onClick={() => save("published", "Published: SMEs can see it now.")} style={{ ...dark, opacity: problems.length ? 0.45 : 1, cursor: problems.length ? "not-allowed" : "pointer" }}>Publish</button>}
          {role === "QA" && d.status === "under_review" && <button onClick={() => save("draft", "Sent back to draft.")} style={btn}>Send back</button>}
          {dup.length > 0 && <button onClick={() => save("archived", "Archived as a duplicate.")} style={btn}>Archive as duplicate</button>}
          {d.status === "published" && <button onClick={() => save("cancelled", "Marked as cancelled by the issuer.")} style={btn}>Cancelled by issuer</button>}
          {d.status !== "archived" && <button onClick={() => save("archived", "Archived.")} style={btn}>Archive</button>}
          {role !== "QA" && <span style={{ fontSize: 12, color: C.muted }}>QA publishes. Switch to QA at the top to publish.</span>}
          {msg && <span role="status" style={{ fontSize: 13, color: C.good, fontWeight: 600 }}>{msg}</span>}
        </div>
      </div>
    </div>
  );
}

/** Text for the weekly LinkedIn carousel: the top 10 published opportunities closing or happening soon. */
function topTen(all) {
  const soon = all.filter((o) => effective(o) === "published").sort((a, b) => new Date(a.closing_datetime || a.event_start) - new Date(b.closing_datetime || b.event_start)).slice(0, 10);
  return [`Top ${soon.length} SME opportunities this week on BIG Marketplace`, "", ...soon.map((o, i) => `${i + 1}. ${TYPES[o.type].label}: ${o.title}\n   ${o.issuer_name}${o.province ? `, ${o.province}` : ""} · ${o.type === "tender" ? `closes ${fmtDate(o.closing_datetime, false)}` : o.event_start ? fmtDate(o.event_start, false) : `apply by ${fmtDate(o.closing_datetime, false)}`}`), "", "See your matches and whether you can bid: bigmarketplace.biz/opportunities"].join("\n");
}

/** Corporates publish their own tenders from BIG Prism (agreed 24 Dec 2026). BIG can take one down, or put it back. */
function CorporateTenders() {
  const { list, failed } = useAllCorporateTenders();
  const [asking, setAsking] = useState(null);
  const [problem, setProblem] = useState("");
  const change = async (id, down) => { setProblem(""); try { await setTakenDown(id, down); setAsking(null); } catch (err) { console.error("[tenders] not changed:", err); setProblem("That wasn't saved. Try again."); } };
  return (
    <section aria-label="Corporate tenders" style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 16, display: "grid", gap: 8 }}>
      <strong style={{ color: C.ink }}>Corporate tenders on BIG Prism{list ? ` (${list.length})` : ""}</strong>
      <span style={{ fontSize: 13, color: C.body }}>Corporates publish these themselves. Taking one down hides it from every supplier straight away.</span>
      {failed ? <span role="alert" style={{ fontSize: 13, color: "#9C2A22" }}>These couldn't be loaded. Refresh the page.</span> : !list ? <span style={{ fontSize: 13 }}>Loading…</span> : !list.length ? <span style={{ fontSize: 13 }}>None yet.</span> : list.map((o) => (
        <div key={o.id} style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", alignItems: "center", justifyContent: "space-between", borderTop: `1px solid ${C.line}`, padding: "10px 0", fontSize: 13 }}>
          <span style={{ display: "grid", gap: 2, minWidth: 0, flex: "1 1 280px" }}><strong style={{ color: C.ink }}>{o.title}</strong><span style={{ color: C.muted }}>{o.issuer_name}, closes {fmtDate(o.closing_datetime)}. {o.status === "removed" ? "Taken down" : o.status === "closed" ? "Closed by the corporate" : "Published"}, {o.audience === "preferred_suppliers" ? "preferred suppliers only" : "all matching SMEs/NGOs"}</span></span>
          {o.status === "removed" ? <button onClick={() => change(o.id, false)} style={btn}>Put it back</button> : asking === o.id
            ? <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>Hide it from every supplier?<button onClick={() => change(o.id, true)} style={dark}>Yes, take it down</button><button onClick={() => setAsking(null)} style={btn}>Keep it</button></span>
            : <button onClick={() => setAsking(o.id)} style={btn} aria-label={`Take down ${o.title}`}>Take down</button>}
        </div>
      ))}
      {problem && <span role="alert" style={{ fontSize: 13, color: "#9C2A22" }}>{problem}</span>}
    </section>
  );
}

export default function OpportunityConsole() {
  const all = useRecords().filter((o) => !o.feed && !o.corporate);
  const [tab, setTab] = useState("draft");
  const [role, setRole] = useState("Intern");
  const [f, setF] = useState({ type: "all", source: "all", q: "", dupes: false });
  const [edit, setEdit] = useState(null);
  const [exportText, setExportText] = useState("");
  const keys = all.reduce((m, o) => { const k = o.dedupe_key || dedupeKey(o); m[k] = (m[k] || 0) + 1; return m; }, {});
  const isDup = (o) => keys[o.dedupe_key || dedupeKey(o)] > 1;
  const q = f.q.trim().toLowerCase();
  const rows = all.filter((o) => effective(o) === tab && (f.type === "all" || o.type === f.type) && (f.source === "all" || o.source_channel === f.source) && (!f.dupes || isDup(o)) && (!q || [o.title, o.tender_number, o.issuer_name].join(" ").toLowerCase().includes(q)));
  const count = (s) => all.filter((o) => effective(o) === s).length;
  const editing = edit && (all.find((o) => o.id === edit) || edit.id && edit);

  return (
    <div style={{ padding: 24, display: "grid", gap: 14, maxWidth: 1400 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, color: C.ink }}>BIG BIDS and BIG RADAR</h1>
          <p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>Tenders, funding calls, programmes, events and training. Drafts come from the inboxes, the eTenders feed and interns; QA publishes.</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ fontSize: 13, color: C.body, display: "flex", gap: 6, alignItems: "center" }}>Acting as <select value={role} onChange={(e) => setRole(e.target.value)} style={{ ...fld, width: "auto" }}><option>Intern</option><option>QA</option></select></label>
          <button onClick={() => setEdit(newRecord("tender"))} style={dark}>New tender</button>
          <button onClick={() => setEdit(newRecord("event"))} style={btn}>New RADAR item</button>
          <button onClick={() => setExportText(topTen(all))} style={btn}>This week's top 10 for LinkedIn</button>
        </div>
      </div>
      <div style={{ fontSize: 12, color: C.muted }}>Front-end preview: records are kept in this browser until the backend round stores them for everyone.</div>

      <CorporateTenders />

      {exportText && (
        <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, display: "grid", gap: 8 }}>
          <strong style={{ color: C.ink }}>Carousel text</strong>
          <textarea readOnly value={exportText} rows={Math.min(24, exportText.split("\n").length + 1)} style={{ ...fld, fontFamily: "inherit" }} aria-label="Carousel text" />
          <div style={{ display: "flex", gap: 8 }}><button onClick={() => { try { navigator.clipboard.writeText(exportText); } catch { /* clipboard unavailable */ } }} style={btn}>Copy</button><button onClick={() => setExportText("")} style={btn}>Close</button></div>
        </div>
      )}

      <div role="tablist" aria-label="Status" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {STATUSES.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={tab === k ? dark : btn}>{l} ({count(k)})</button>)}
      </div>
      <div role="group" aria-label="Filters" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: C.cream, borderRadius: 12, padding: "10px 12px" }}>
        <input type="search" aria-label="Search by title, tender number or issuer" placeholder="Search title, tender number or issuer" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} style={{ ...fld, width: 280 }} />
        <select aria-label="Type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">All types</option>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select>
        <select aria-label="Source" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">All sources</option>{Object.entries(SOURCE_CHANNELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <label style={{ fontSize: 13, color: C.body, display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={f.dupes} onChange={(e) => setF({ ...f, dupes: e.target.checked })} />Possible duplicates only</label>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
          <thead><tr>{["Title", "Type", "Issuer", "Closes or starts", "Value", "Source", "Before publishing", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8} style={{ ...td, color: C.muted }}>Nothing here with these filters.</td></tr>}
            {rows.map((o) => { const p = publishProblems(o); return (
              <tr key={o.id}>
                <td style={{ ...td, color: C.ink, fontWeight: 600 }}>{o.title || "(no title yet)"}{o.tender_number ? <div style={{ fontSize: 12, color: C.muted, fontWeight: 400 }}>{o.tender_number}</div> : null}{isDup(o) && <div style={{ marginTop: 4 }}><Pill fg={C.bad} bg={C.badSoft}>Possible duplicate</Pill></div>}</td>
                <td style={td}>{TYPES[o.type].label}</td>
                <td style={td}>{o.issuer_name || "–"}<div style={{ fontSize: 12, color: C.muted }}>{ENTITY_TYPES[o.entity_type] || ""}</div></td>
                <td style={td}>{fmtDate(o.closing_datetime || o.event_start, false)}</td>
                <td style={td}>{o.type === "tender" ? valueText(o) : o.cost_type === "paid" ? `R${o.cost_amount}` : o.cost_type === "free" ? "Free" : "–"}</td>
                <td style={td}>{SOURCE_CHANNELS[o.source_channel] || "–"}</td>
                <td style={td}>{p.length ? <span style={{ color: C.warn }}>{p.length} missing: {p.slice(0, 2).join(", ")}{p.length > 2 ? "…" : ""}</span> : <span style={{ color: C.good }}>Complete</span>}</td>
                <td style={{ ...td, textAlign: "right" }}><button onClick={() => setEdit(o.id)} style={btn} aria-label={`Edit ${o.title || "record"}`}>Edit</button></td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
      {editing && <Editor key={editing.id} o={editing} role={role} dupes={all} onClose={() => setEdit(null)} />}
    </div>
  );
}
