/**
 * My Documents, unified. One page, four tabs, one table per tab:
 *   BIG Score (the five components), Fundability (the seven funding types), Supplier passport (government,
 *   corporate, BIG ecosystem SMEs) and Growth Suite (contracts, licences and permits, policies, equipment and data).
 * Each tab filters by its own categories and by status, shows how ready each category is and what is missing, and
 * uploads in the row. A document is stored once and counts in every tab and category that lists it.
 * Agreed 12 Dec 2026; to be reviewed as a whole for gaps, repeats and logic.
 */
import React, { useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";
import { BIG_SCORE_DOCUMENT_CATEGORIES as BS } from "../../utils/smeObjectiveView";
import { planLabel } from "../../config/subscriptionsConfig";
import { effectivePlanName } from "../../billing/billingLogic";

const C = { ink: "#1C1C1C", body: "#372C27", muted: "#6B6B6B", line: "#E4E4E4", cream: "#F6F5F2", shale: "#372C27", good: "#2E7D32", goodSoft: "#E8F5E9", warn: "#B26A00", warnSoft: "#FFF4E0", bad: "#B23B2E", badSoft: "#FBE9E7" };
const uniq = (a) => [...new Set(a)];
const BRAND = ["Company Logo", "Company Letterhead", "Org Structure"];
const POLICIES = (BS.Governance || []).filter((l) => /Policy|Code of Conduct|Intellectual Property/.test(l));

// [category, [[document, why it is needed], ...]]
const BIG_SCORE = [
  ["Compliance", (BS.Compliance || []).map((l) => [l, "Counts towards compliance"])],
  ["Legitimacy", [...(BS.Legitimacy || []), ...BRAND].map((l) => [l, BRAND.includes(l) ? "Brand and identity" : "Counts towards legitimacy"])],
  ["Governance and leadership", uniq([...(BS.Governance || []), ...(BS.Leadership || [])]).map((l) => [l, "Counts towards governance and leadership"])],
  ["Operations", (BS.Operations || []).map((l) => [l, "Counts towards operational strength"])],
  ["Capital appeal", (BS["Capital Appeal"] || []).map((l) => [l, "Counts towards capital appeal"])],
];
const FUNDABILITY = [
  ["Term debt", [["Financial Statements", "Three years, audited or reviewed"], ["Management Accounts", "Year to date, under three months old"], ["Cash Flow Forecast", "Shows the loan can be repaid"], ["Bank Details Confirmation Letter", "Where funds are paid"], ["Loan Agreements", "Existing debt and its terms"], ["Tax Clearance Certificate", "Tax compliance status"], ["IDs of Directors & Shareholders", "Know-your-customer checks"], ["Share Register", "Who owns the organisation"]]],
  ["Asset finance", [["Equipment Quotes", "What is being bought"], ["Asset Register", "What you own and its condition"], ["Financial Statements", "Ability to pay instalments"], ["Management Accounts", "Current trading"], ["Bank Details Confirmation Letter", "Where funds are paid"], ["IDs of Directors & Shareholders", "Know-your-customer checks"]]],
  ["Invoice discounting", [["Debtors Age Analysis", "Which invoices can be funded"], ["Customer Contracts", "Who owes you and on what terms"], ["Financial Statements", "Track record"], ["Bank Details Confirmation Letter", "Where funds are paid"], ["Tax Clearance Certificate", "Tax compliance status"]]],
  ["Purchase-order and contract funding", [["Purchase Order or Letter of Award", "The order being funded"], ["Cash Flow Forecast", "How the order pays back"], ["Supplier Quotes", "What the funding buys"], ["Bank Details Confirmation Letter", "Where funds are paid"], ["Tax Clearance Certificate", "Tax compliance status"]]],
  ["Equity", [["Business Plan", "The growth case and use of funds"], ["Pitch Deck", "For investors"], ["5 Year Budget", "Projected returns"], ["Financial Statements", "Track record"], ["Share Register", "Current ownership"], ["Company Registration Certificate", "Proof of the entity"], ["IDs of Directors & Shareholders", "Know-your-customer checks"]]],
  ["Development finance", [["Business Plan", "Impact and use of funds"], ["5 Year Budget", "Repayment and sustainability"], ["Financial Statements", "Track record"], ["B-BBEE Certificate", "Development mandate"], ["Tax Clearance Certificate", "Tax compliance status"], ["Guarantee/Collateral", "Security offered"], ["Company Registration Certificate", "Proof of the entity"]]],
  ["Grants and support programmes", [["Company Registration Certificate", "Proof of the entity"], ["B-BBEE Certificate", "Eligibility"], ["Tax Clearance Certificate", "Tax compliance status"], ["Business Plan", "What the grant achieves"], ["Company Profile / Brochure", "Who you are"], ["Bank Details Confirmation Letter", "Where funds are paid"]]],
];
const PASSPORT = [
  ["Government tenders", [["CSD Registration Report", "Central Supplier Database"], ["Tax Clearance Certificate", "Tax compliance status PIN"], ["B-BBEE Certificate", "Preference points: certificate or sworn affidavit"], ["SBD Forms", "SBD 1, SBD 4 and SBD 6.1"], ["COIDA Letter of Good Standing", "Compliance"], ["Municipal Rates Clearance", "Municipal tenders"], ["CIDB Grading Certificate", "Construction works tenders"], ["Financial Statements", "Usually three years"], ["Public Liability Insurance", "Most works and services tenders"], ["Client References & Support Letters", "Past public-sector work"], ["Company Registration Certificate", "Proof of the entity"]]],
  ["Corporate buyers", [["Company Registration Certificate", "Vendor registration"], ["Tax Clearance Certificate", "Vendor registration"], ["Bank Details Confirmation Letter", "Vendor registration"], ["B-BBEE Certificate", "Preferential procurement"], ["COIDA Letter of Good Standing", "Safety and people"], ["Health & Safety Policy", "Safety and people"], ["Safety File", "Work on a mine or construction site"], ["Public Liability Insurance", "Insurance"], ["Financial Statements", "Financial stability for larger contracts"], ["ISO Certificates", "ISO 9001, 45001, 14001 for majors"], ["Environmental Management Plan", "Mining and environmental requirements"], ["Privacy & Data Protection Policy", "POPIA"], ["Conflict of Interest Policy", "Governance"], ["Employee Code of Conduct", "Anti-bribery and conduct"], ["Client References & Support Letters", "Track record"], ["Industry Accreditations", "Sector registrations"]]],
  ["BIG ecosystem SMEs", [["Company Registration Certificate", "Trust"], ["Tax Clearance Certificate", "Trust"], ["Bank Details Confirmation Letter", "Paid to the right account"], ["Proof of Address", "Trust"], ["B-BBEE Certificate", "Buyers' own B-BBEE spend"], ["Company Profile / Brochure", "What you sell"], ["Industry Accreditations", "Sector registrations"]]],
];
const GROWTH = [
  ["Contracts", [["Customer Contracts", "Rates, terms and SLAs feed Commercial and Finance"], ["Supplier Contracts", "Feed Supply and Finance"], ["Partnership Agreements", "Joint ventures and consortia"], ["Memorandum of Understanding (MOU)", "Agreements before a contract"], ["Employment Contract", "Template for People"], ["Non-Disclosure Agreement (NDA)", "Template for partners and staff"]]],
  ["Licences and permits", [["Licences and Permits", "Water use, mining, explosives and other permits with expiry dates"], ["Industry Accreditations", "Sector registrations"], ["Safety File", "Site safety file"], ["Environmental Management Plan", "Environmental obligations"]]],
  ["Policies", POLICIES.map((l) => [l, "From the Governance registers"])],
  ["Equipment and data", [["Asset Register", "Fleet and equipment in Setup"], ["Equipment Handbooks", "OEM performance figures"], ["Operating History Data", "Weighbridge, fuel and production history"]]],
];
export { PASSPORT, POLICIES };
export const TABS = [
  { id: "big", title: "BIG Score", color: "#372C27", intro: "The documents the BIG Score uses, by its five components. Every business needs these.", cats: BIG_SCORE },
  { id: "fund", title: "Fundability", color: "#2A8077", intro: "What funders ask for, by funding type.", cats: FUNDABILITY },
  { id: "passport", title: "Supplier passport", color: "#B0683A", intro: "What buyers ask for before you can supply them.", cats: PASSPORT },
  { id: "growth", title: "Growth Suite", color: "#5E5A8C", intro: "The documents Growth Suite runs on. Policies here are the same uploads as in the BIG Score.", cats: GROWTH },
];
// Kept for the BIG BIDS admin console's returnables list.
export const PACKS = [...FUNDABILITY, ...PASSPORT].map(([title, docs]) => ({ title, docs }));

const STATUS = { verified: ["Checked", C.good, C.goodSoft], checking: ["Being checked", C.warn, C.warnSoft], unchecked: ["Not checked yet", C.warn, C.warnSoft], rejected: ["Needs attention", C.bad, C.badSoft], missing: ["Missing", C.muted, "#F2F2F2"] };
const ready = (s) => s === "verified" || s === "checking" || s === "unchecked";
const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none", whiteSpace: "nowrap" };
const Pill = ({ s }) => { const [l, fg, bg] = STATUS[s] || STATUS.missing; return <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{l}</span>; };

function FileButton({ label, onFile, disabled, text, primary }) {
  const ref = useRef(null);
  return (
    <>
      <input ref={ref} type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: "none" }} aria-label={`${text}: ${label}`} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) onFile(f); }} />
      <button type="button" disabled={disabled} onClick={() => ref.current.click()} style={{ ...btn, ...(primary ? { background: C.shale, color: "#fff", borderColor: C.shale } : {}), opacity: disabled ? 0.5 : 1 }}>{text}</button>
    </>
  );
}

// Every place a document counts, for "Also counts for".
const placesFor = (tabs) => {
  const places = {};
  tabs.forEach((t) => t.cats.forEach(([cat, docs]) => docs.forEach(([l]) => { (places[l] = places[l] || []).push(t.id === "big" ? t.title : cat); })));
  return places;
};
const DEFAULT_PLACES = placesFor(TABS);

function Row({ label, why, cat, h, readOnly, uploading, places = DEFAULT_PLACES }) {
  const s = h.statusOf(label);
  const files = h.filesOf(label).filter((f) => f.url);
  const multi = h.isMulti(label);
  const exp = h.expiryOf(label);
  const msg = s === "rejected" ? h.messageOf(label) : s === "unchecked" ? "Saved, but we couldn't check it. Upload it again later to have it checked." : "";
  const [renaming, setRenaming] = useState(null);
  const also = uniq(places[label] || []).filter((p) => p !== cat);
  const privateNote = h.privateNoteOf ? h.privateNoteOf(label) : "";
  return (
    <tr id={`doc-${label.replace(/[^a-z0-9]/gi, "-")}`}>
      <td style={{ padding: "10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top" }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{label}</div>
        <div style={{ fontSize: 12, color: C.body }}>{why}</div>
        {also.length > 0 && <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Also counts for: {also.slice(0, 4).join(", ")}{also.length > 4 ? ` and ${also.length - 4} more` : ""}</div>}
        {msg && <div style={{ fontSize: 12, color: s === "rejected" ? C.bad : C.warn, marginTop: 4 }}>{msg}</div>}
        {files.length > 0 && (
          <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
            {files.map((f, i) => (
              <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
                {renaming === i ? (
                  <form onSubmit={(e) => { e.preventDefault(); h.onRename(label, f.index, e.target.elements.n.value); setRenaming(null); }} style={{ display: "flex", gap: 4 }}>
                    <input name="n" defaultValue={f.name} aria-label="New name" style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: "3px 6px", fontSize: 12 }} /><button type="submit" style={btn}>Save</button><button type="button" onClick={() => setRenaming(null)} style={btn}>Cancel</button>
                  </form>
                ) : f.onOpen
                  ? <button type="button" onClick={f.onOpen} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: C.shale, fontWeight: 600, fontSize: 12, fontFamily: "inherit", textDecoration: "underline" }}>{f.name}</button>
                  : <a href={f.url} target="_blank" rel="noopener noreferrer" style={{ color: C.shale, fontWeight: 600 }}>{f.name}</a>}
                {multi && <Pill s={f.status} />}
                {!readOnly && multi && !f.noRename && renaming !== i && <button type="button" onClick={() => setRenaming(i)} style={{ ...btn, padding: "2px 7px" }}>Rename</button>}
                {!readOnly && multi && !f.noRename && <FileButton label={`${label} ${f.name}`} text="Replace" disabled={uploading} onFile={(file) => h.onReplaceMulti(label, file, f.index)} />}
                {!readOnly && <button type="button" onClick={() => h.onDelete(label, f.index)} style={{ ...btn, padding: "2px 7px", color: C.bad, borderColor: C.line }}>Delete</button>}
              </div>
            ))}
          </div>
        )}
      </td>
      <td data-label="Status" style={{ padding: "10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top" }}><Pill s={s} /></td>
      <td data-label="Expires" style={{ padding: "10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top", fontSize: 12, color: exp?.expired ? C.bad : exp && exp.daysLeft <= 30 ? C.warn : C.muted, whiteSpace: "nowrap" }}>{exp ? (exp.expired ? (exp.due ? "Overdue" : "Expired") : `${exp.due ? "Due " : ""}${exp.date}${exp.daysLeft <= 30 ? ` (${exp.daysLeft} days)` : ""}`) : "–"}</td>
      <td style={{ padding: "10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top", textAlign: "right" }}>
        {readOnly ? (files.length ? null : <span style={{ fontSize: 12, color: C.muted }}>Not uploaded</span>) : privateNote && !files.length
          ? <span style={{ fontSize: 12, color: C.muted, display: "inline-block", maxWidth: 180, textAlign: "right" }}>{privateNote}</span>
          : multi
          ? <FileButton label={label} text={files.length ? "Add another" : "Upload"} primary={!files.length} disabled={uploading} onFile={(file) => h.onAddMulti(label, file)} />
          : <FileButton label={label} text={files.length ? "Replace" : "Upload"} primary={!files.length} disabled={uploading} onFile={(file) => h.onUpload(label, file)} />}
      </td>
    </tr>
  );
}

export default function UnifiedDocuments({ h, readOnly = false, uploading = false, requiredSet = null, viewerName = "", tabs: tabsOverride = null, planNote = true }) {
  const [me, setMe] = useState({ interests: [], plan: "Free", loaded: readOnly });
  useEffect(() => {
    if (readOnly) return undefined;
    let live = true;
    const uid = auth.currentUser?.uid;
    if (!uid) { setMe((m) => ({ ...m, loaded: true })); return undefined; }
    getDoc(doc(db, "users", uid)).then((snap) => { if (!live) return; const d = snap.exists() ? snap.data() : {}; setMe({ interests: d.onboardingInterests?.primary || [], plan: effectivePlanName(d.currentSubscription), loaded: true }); }).catch(() => live && setMe((m) => ({ ...m, loaded: true })));
    return () => { live = false; };
  }, [readOnly]);
  const tabs = requiredSet && requiredSet.length ? [{ id: "required", title: "Required by the programme", color: "#372C27", intro: `The documents ${viewerName ? `${viewerName}'s ` : "this "}programme requires.`, cats: [["Required", requiredSet.map((l) => [l, "Required by the programme"])]] }, ...(tabsOverride || TABS)] : (tabsOverride || TABS);
  const places = tabsOverride ? placesFor(tabs) : DEFAULT_PLACES;
  const startTab = requiredSet && requiredSet.length ? "required" : me.interests.includes("procurementMatchmaking") ? "passport" : me.interests.includes("fundingMatchmaking") ? "fund" : "big";
  const startCat = startTab === "passport" && tabs.some((t) => t.id === "passport") ? "Government tenders" : "All";
  const [tab, setTab] = useState(null);
  const [cat, setCat] = useState("All");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const active = tabs.find((t) => t.id === (tab || startTab)) || tabs[0];
  const curCat = tab ? cat : startCat;
  const growthLocked = !readOnly && active.id === "growth" && !(me.interests.includes("growthSuite") && ["Standard", "Premium"].includes(me.plan));
  const catRows = curCat === "All" ? uniq(active.cats.flatMap(([c, docs]) => docs.map(([l, w]) => JSON.stringify([l, w, c])))).map((x) => JSON.parse(x)).filter((r, i, a) => a.findIndex((y) => y[0] === r[0]) === i) : (active.cats.find((c) => c[0] === curCat)?.[1] || []).map(([l, w]) => [l, w, curCat]);
  const rows = catRows.filter(([l]) => (status === "all" || h.statusOf(l) === status) && (!q.trim() || l.toLowerCase().includes(q.trim().toLowerCase())));
  const missingHere = catRows.filter(([l]) => !ready(h.statusOf(l)));
  const pick = (t) => { setTab(t); setCat("All"); setStatus("all"); };

  return (
    <section style={{ display: "grid", gap: 14, minWidth: 0 }}>
      <div role="tablist" aria-label="Document categories" style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(170px, 1fr))`, gap: 10 }}>
        {tabs.map((t) => { const all = uniq(t.cats.flatMap(([, d]) => d.map(([l]) => l))); const n = all.filter((l) => ready(h.statusOf(l))).length; const on = t.id === active.id; return (
          <button key={t.id} role="tab" aria-selected={on} onClick={() => pick(t.id)} style={{ textAlign: "left", border: `1px solid ${on ? t.color : C.line}`, borderTop: `5px solid ${t.color}`, background: on ? "#fff" : C.cream, borderRadius: 12, padding: "10px 12px", cursor: "pointer", fontFamily: "inherit", boxShadow: on ? "0 2px 8px rgba(28, 28, 28,0.12)" : "none" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: C.ink }}>{t.title}</div>
            <div style={{ fontSize: 12, color: C.muted, margin: "2px 0 6px" }}>{n} of {all.length} ready</div>
            <div style={{ height: 6, background: "#EEE", borderRadius: 4, overflow: "hidden" }}><div style={{ width: `${all.length ? (n / all.length) * 100 : 0}%`, height: "100%", background: t.color }} /></div>
          </button>
        ); })}
      </div>

      <div style={{ border: `1px solid ${C.line}`, borderTop: `4px solid ${active.color}`, borderRadius: 14, padding: 16, background: "#fff", display: "grid", gap: 12 }}>
        <div style={{ fontSize: 14, color: C.body }}>{active.intro}</div>
        {growthLocked ? (
          <div style={{ fontSize: 14, color: C.body, background: C.cream, borderRadius: 10, padding: 14 }}>{!me.interests.includes("growthSuite") ? "Growth Suite documents appear here once you opt into Growth Suite." : `Growth Suite documents come with the ${planLabel("Standard")} or ${planLabel("Premium")} plan. You are on ${planLabel(me.plan)}.`}</div>
        ) : <>
          {active.cats.length > 1 && (
            <div role="group" aria-label={`${active.title} categories`} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[["All", null], ...active.cats].map(([c, docs]) => { const list = docs ? docs.map((d) => d[0]) : uniq(active.cats.flatMap(([, d]) => d.map((x) => x[0]))); const n = list.filter((l) => ready(h.statusOf(l))).length; const on = curCat === c; return (
                <button key={c} type="button" aria-pressed={on} onClick={() => { if (!tab) setTab(active.id); setCat(c); }} style={{ ...btn, borderRadius: 999, padding: "6px 12px", background: on ? active.color : "#fff", color: on ? "#fff" : C.body, borderColor: on ? active.color : C.line }}>{c} <span style={{ opacity: 0.8, fontWeight: 500 }}>{n}/{list.length}</span></button>
              ); })}
            </div>
          )}
          {curCat !== "All" && (
            missingHere.length ? (
              <div style={{ background: C.warnSoft, borderRadius: 10, padding: "10px 12px", display: "grid", gap: 8 }}>
                <div style={{ fontSize: 13, color: C.ink }}><strong>{curCat}: {catRows.length - missingHere.length} of {catRows.length} ready.</strong> Still needed:</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{missingHere.map(([l]) => readOnly ? <span key={l} style={{ fontSize: 12, color: C.body }}>{l}</span> : h.isMulti(l)
                  ? <FileButton key={l} label={l} text={`Upload ${l}`} disabled={uploading} onFile={(f) => h.onAddMulti(l, f)} />
                  : <FileButton key={l} label={l} text={`Upload ${l}`} disabled={uploading} onFile={(f) => h.onUpload(l, f)} />)}</div>
              </div>
            ) : <div style={{ background: C.goodSoft, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: C.good, fontWeight: 600 }}>{curCat}: every document is uploaded.</div>
          )}
          <div role="group" aria-label="Status and search" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select aria-label="Status" value={status} onChange={(e) => { if (!tab) setTab(active.id); setStatus(e.target.value); }} style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", color: C.ink, background: "#fff" }}><option value="all">All statuses</option><option value="missing">Missing</option><option value="rejected">Needs attention</option><option value="checking">Being checked</option><option value="unchecked">Not checked yet</option><option value="verified">Checked</option></select>
            <input type="search" aria-label="Search documents" placeholder="Search documents" value={q} onChange={(e) => setQ(e.target.value)} style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", minWidth: 200 }} />
            <span style={{ fontSize: 12, color: C.muted, marginLeft: "auto" }}>{rows.length} document{rows.length === 1 ? "" : "s"}</span>
            {!readOnly && planNote && me.plan === "Free" && <span style={{ fontSize: 12, color: C.muted, flexBasis: "100%" }}>{tabsOverride
              ? <>On the {planLabel("Free")} plan you can upload, and expiry dates and warnings show on every plan. Document checks come with {planLabel("Verified")} and above.</>
              : <>On the {planLabel("Free")} plan you can upload. Checks, expiry tracking and alerts come with {planLabel("Verified")} and above.</>}</span>}
          </div>
          {/* QA NGO-06 and SME-46 (23 Dec 2026): under 600 px each row becomes a card, so Status, Expires and
              Upload stay on screen. For every member since the SME freeze was lifted. */}
          <style>{`
            @media (max-width: 600px) {
              .ud-stack { min-width: 0 !important; }
              .ud-stack thead { display: none; }
              .ud-stack tbody tr { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; align-items: center; padding: 10px 0; border-bottom: 1px solid ${C.line}; }
              .ud-stack tbody td { padding: 0 4px !important; border-bottom: none !important; white-space: normal !important; }
              .ud-stack tbody td:first-child, .ud-stack tbody td:last-child, .ud-stack tbody td[colspan] { grid-column: 1 / -1; }
              .ud-stack tbody td:last-child { text-align: left !important; }
              .ud-stack tbody td[data-label="Expires"]::before { content: "Expires: "; color: ${C.muted}; }
            }
          `}</style>
          <div style={{ overflowX: "auto" }}>
            <table className="ud-stack" style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
              <thead><tr>{["Document", "Status", "Expires", ""].map((x, i) => <th key={i} style={{ textAlign: i === 3 ? "right" : "left", fontSize: 12, color: C.muted, fontWeight: 700, padding: "8px 10px", borderBottom: `2px solid ${C.line}` }}>{x}</th>)}</tr></thead>
              <tbody>
                {rows.map(([l, w, c]) => <Row key={l} label={l} why={w} cat={active.id === "big" ? active.title : c} h={h} readOnly={readOnly} uploading={uploading} places={places} />)}
                {!rows.length && <tr><td colSpan={4} style={{ padding: 14, fontSize: 13, color: C.muted }}>No documents match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </>}
      </div>
    </section>
  );
}
