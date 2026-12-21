/**
 * BIG BIDS and BIG RADAR for SMEs: one hub, shown per type on My Opportunities (Tenders, Events, Open calls).
 * Signed-in SMEs on every plan see the full record, their match with reasons and the "can I bid?" check against
 * My Documents, and can follow or save. Alerts and "Prepare a bid" are for the Matchmaking and Growth Suite plans (stored as Standard and Premium).
 */
import React, { useEffect, useMemo, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebaseConfig";
import { getDocumentUrlFromAnyLocation } from "../utils/documentSyncService";
import { getDocumentId } from "../utils/documentMapping";
import {
  TYPES, ENTITY_TYPES, SOURCE_CHANNELS, PROVINCES, TENDER_TYPES, useRecords, useMine, setFeed, profileFacts, matchScore,
  daysTo, fmtDate, valueText,
} from "./engine";
import { INK, BRAND, STATUS } from "../design/kit";
import { VisStyle, CardArt, sceneFor, Ring, DaysBar, EmptyArt } from "./visuals";
import SmartTable from "../components/smartTable/SmartTable";
import LayoutToggle, { useLayout } from "../components/smartTable/LayoutToggle";
import { effectivePlanName } from "../billing/billingLogic";

// Design kit colours (visual pass, 13 Dec 2026). The names stay so the detail panel and calendar below keep working.
const C = { ink: INK.ink, body: INK.body, muted: INK.muted, line: INK.line, cream: INK.canvas, shale: BRAND.birch, good: STATUS.good, goodSoft: STATUS.goodSoft, warn: "#8A5300", warnSoft: STATUS.warnSoft, bad: STATUS.bad, badSoft: STATUS.badSoft, teal: "#2F7A8C" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const API = process.env.REACT_APP_API_URL || "http://localhost:8000/api";
const PAID = ["Standard", "Premium"];
const tone = { good: [C.good, C.goodSoft, "Fits"], partly: [C.warn, C.warnSoft, "Partly"], poor: [C.bad, C.badSoft, "Gap"], unknown: [C.muted, "#F2F2F2", "Check"] };
const BAND = { Strong: [C.good, C.goodSoft], Good: [C.teal, STATUS.infoSoft], Weak: [C.muted, "#F2F2F2"] };

/** The signed-in SME's profile and plan, read once. Shared with BIG BIDS (bids/BidsPage.js). */
export function useSme() {
  const [sme, setSme] = useState({ ready: false, profile: {}, plan: "Free", growthSuite: false });
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) { setSme({ ready: true, profile: {}, plan: "Free" }); return; }
    try {
      const [p, us] = await Promise.all([getDoc(doc(db, "universalProfiles", u.uid)), getDoc(doc(db, "users", u.uid))]);
      const ud = us.exists() ? us.data() : {};
      setSme({ ready: true, uid: u.uid, profile: p.exists() ? p.data() : {}, plan: effectivePlanName(ud.currentSubscription), modules: ud.currentSubscription?.modules || [], growthSuite: (ud.onboardingInterests?.primary || []).includes("growthSuite") });
    } catch { setSme({ ready: true, profile: {}, plan: "Free" }); }
  }), []);
  return sme;
}

/** One document's status from My Documents: verified, checking (uploaded, not yet checked), rejected or missing. */
export const docStatusFrom = (profile) => (label) => {
  const url = getDocumentUrlFromAnyLocation(label, profile);
  if (!url) return "missing";
  const v = profile.verification?.[getDocumentId(label)]?.status;
  return v === "verified" || v === "verified:not_audited" ? "verified" : v && v !== "pending" ? "rejected" : "checking";
};
const DOC_PILL = { verified: [C.good, C.goodSoft, "Checked"], checking: [C.warn, C.warnSoft, "Uploaded, being checked"], rejected: [C.bad, C.badSoft, "Needs attention"], missing: [C.muted, "#F2F2F2", "Not in My Documents"] };

function Countdown({ o }) {
  const d = daysTo(o.closing_datetime);
  const b = daysTo(o.briefing_datetime);
  if (d == null) return o.event_start ? <Pill fg={C.teal} bg="#E3F1F4">{fmtDate(o.event_start, false)}</Pill> : null;
  if (d <= 7) return <Pill fg={C.bad} bg={C.badSoft}>Closes in {d} day{d === 1 ? "" : "s"}</Pill>;
  if (b != null && b >= 0 && b <= 7) return <Pill fg={C.warn} bg={C.warnSoft}>Briefing in {b} day{b === 1 ? "" : "s"}</Pill>;
  return <Pill fg={C.good} bg={C.goodSoft}>Open: {d} days left</Pill>;
}

function Locked({ what }) {
  return <div style={{ fontSize: 13, color: C.body, background: C.cream, borderRadius: 10, padding: "10px 12px" }}>{what} come with the Matchmaking and Growth Suite plans. <a href="/billing/subscriptions" style={{ color: C.shale, fontWeight: 700 }}>See plans</a></div>;
}

function Detail({ o, m, mine, update, plan, growthSuite, onClose }) {
  const paid = PAID.includes(plan);
  const following = mine.followed.includes(o.id) || mine.saved.includes(o.id);
  const bid = mine.bids[o.id];
  const isTender = o.type === "tender";
  const toggleFollow = () => update((s) => ({ ...s, followed: following ? s.followed.filter((x) => x !== o.id) : [...s.followed, o.id], saved: s.saved.filter((x) => x !== o.id) }));
  const startBid = () => update((s) => ({ ...s, followed: s.followed.includes(o.id) ? s.followed : [...s.followed, o.id], bids: { ...s.bids, [o.id]: { started: new Date().toISOString(), stage: "Preparing", decision: "" } } }));
  const setBid = (k, v) => update((s) => ({ ...s, bids: { ...s.bids, [o.id]: { ...s.bids[o.id], [k]: v } } }));
  const row = (k, v) => v ? <div style={{ display: "grid", gridTemplateColumns: "150px minmax(0, 1fr)", gap: 8, fontSize: 13, padding: "4px 0" }}><span style={{ color: C.muted }}>{k}</span><span style={{ color: C.ink, overflowWrap: "anywhere" }}>{v}</span></div> : null;
  return (
    <div role="dialog" aria-modal="true" aria-label={o.title} onKeyDown={(e) => e.key === "Escape" && onClose()} style={{ position: "fixed", inset: 0, background: "rgba(30,20,15,0.45)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(760px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22, boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}><Pill fg="#fff" bg={TYPES[o.type].color}>{TYPES[o.type].brand}: {TYPES[o.type].label}</Pill>{o.sample && <Pill>Sample</Pill>}{o.audience === "preferred_suppliers" && <Pill fg={C.good} bg={C.goodSoft}>You were invited as a preferred supplier</Pill>}<Countdown o={o} /></div>
            <h2 style={{ margin: 0, fontSize: 21, color: C.ink }}>{o.title}</h2>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>{o.issuer_name} · {ENTITY_TYPES[o.entity_type] || "Other"}{o.tender_number ? ` · ${o.tender_number}` : ""}</div>
          </div>
          <button autoFocus onClick={onClose} style={btn} aria-label="Close details">Close</button>
        </div>

        <section style={{ marginTop: 16, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <h3 style={{ margin: 0, fontSize: 16, color: C.ink }}>Why this matches you</h3>
            <Pill fg={BAND[m.band][0]} bg={BAND[m.band][1]}>{m.score} of 100 · {m.band} match</Pill>
          </div>
          <ul style={{ listStyle: "none", padding: 0, margin: "10px 0 0" }}>{m.reasons.map(([t, r], i) => <li key={i} style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 13, color: C.body, padding: "3px 0" }}><Pill fg={tone[t][0]} bg={tone[t][1]}>{tone[t][2]}</Pill>{r}</li>)}</ul>
        </section>

        {isTender && m.can && (
          <section style={{ marginTop: 12, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontSize: 16, color: C.ink }}>Can you bid?</h3>
              <span style={{ fontSize: 13, color: C.muted }}>{m.can.items.length - m.can.missing.length} of {m.can.items.length} returnables in My Documents</span>
            </div>
            {o.returnables_assumed && <p style={{ fontSize: 12, color: C.muted, margin: "6px 0 0" }}>These are the usual government returnables. Check the tender pack for the full list.</p>}
            <div style={{ marginTop: 8 }}>{m.can.items.map((i) => { const [fg, bg, l] = DOC_PILL[i.status]; return <div key={i.label} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "5px 0", borderBottom: `1px solid ${C.line}`, fontSize: 13 }}><span style={{ color: C.ink }}>{i.label}{i.status !== "verified" && i.status !== "checking" && i.partner ? <span style={{ color: C.muted }}> · a partner can cover this</span> : ""}</span><Pill fg={fg} bg={bg}>{l}</Pill></div>; })}</div>
            {m.can.missing.length > 0 && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><a href="/my-documents" style={btn}>Upload in My Documents</a></div>}
            {m.can.partnerCanCover && <p style={{ fontSize: 13, color: C.body, background: C.cream, borderRadius: 10, padding: "8px 12px", margin: "10px 0 0" }}><strong style={{ color: C.ink }}>Partner route:</strong> a joint venture, consortium or subcontract can cover a CIDB grade, ISO systems, financial strength or track record. Each partner still brings its own tax, CSD and COIDA documents, and the bid shows the combined B-BBEE status.</p>}
          </section>
        )}

        <section style={{ marginTop: 12, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}>
          <h3 style={{ margin: "0 0 6px", fontSize: 16, color: C.ink }}>Details</h3>
          <p style={{ fontSize: 14, color: C.body, margin: "0 0 8px" }}>{o.description_short}</p>
          {row("Category", [o.category_name, o.tender_type].filter(Boolean).join(" · "))}
          {row("Where", [o.municipality || o.city, o.province, o.online_in_person === "online" ? "Online" : o.online_in_person === "hybrid" ? "Hybrid" : ""].filter(Boolean).join(", ") || "National")}
          {isTender && row("Estimated value", valueText(o))}
          {isTender && row("CIDB grade", o.cidb_min_grade)}
          {row("Briefing", o.briefing_datetime ? `${fmtDate(o.briefing_datetime)}, ${o.briefing_location || ""}` : o.briefing_required === false || isTender ? "None" : "")}
          {row("Event", o.event_start ? `${fmtDate(o.event_start)}${o.event_end ? ` to ${fmtDate(o.event_end)}` : ""}` : "")}
          {row(isTender ? "Closes" : "Apply by", fmtDate(o.closing_datetime))}
          {isTender && row("How to submit", [o.submission_method === "portal" ? "Online portal" : o.submission_method === "email" ? "Email" : o.submission_method === "physical" ? "Hand delivery" : "", o.submission_url, o.submission_email, o.submission_address].filter(Boolean).join(" · "))}
          {row("Eligibility", o.eligibility_summary || (o.target_segments || []).join(", "))}
          {row("Cost", o.cost_type === "paid" ? `R${o.cost_amount}` : o.cost_type === "free" ? "Free" : "")}
          {row("Source", `${SOURCE_CHANNELS[o.source_channel] || "BIG Marketplace"}${o.source_url ? ` · ${o.source_url}` : ""}`)}
          {(o.sme_fit_tags || []).length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{o.sme_fit_tags.map((t) => <Pill key={t}>{t}</Pill>)}</div>}
        </section>

        <section style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={toggleFollow} aria-pressed={following} style={following ? dark : btn}>{following ? (isTender ? "Following: dates in My Calendar" : "Saved to My Calendar") : isTender ? "Follow: add dates to My Calendar" : "Save to My Calendar"}</button>
          {(o.application_url || o.source_url || o.submission_url) && <a href={o.application_url || o.submission_url || o.source_url} target="_blank" rel="noopener noreferrer" style={btn}>{isTender ? "Open the tender source" : o.type === "event" ? "Register" : "Apply"}</a>}
        </section>

        {isTender && (
          <section style={{ marginTop: 12, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}>
            <h3 style={{ margin: "0 0 6px", fontSize: 16, color: C.ink }}>Prepare a bid</h3>
            {!paid ? <Locked what="Bid preparation and alerts" /> : !bid ? (
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><span style={{ fontSize: 13, color: C.body }}>Adds this tender to My bids with its returnables checklist, and puts the briefing and closing dates in My Calendar.</span><button onClick={startBid} style={dark}>Prepare a bid</button></div>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {plan === "Premium" && growthSuite
                  ? <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", background: C.cream, borderRadius: 10, padding: "8px 12px" }}><span style={{ fontSize: 13, color: C.body }}>Your chances in estimated points, a Word bid pack, portal answers to copy and a review before you submit.</span><a href="/mos/execute" style={dark}>Open Growth Suite</a><span style={{ fontSize: 12, color: C.muted }}>Execute, Sales and commercial, Tender responses</span></div>
                  : <div style={{ fontSize: 12, color: C.muted }}>Estimated points against the tender's scoring and AI help to write the bid come with the Growth Suite plan, where the fleet, people, projects and costs the assessment needs are kept.</div>}
                <div style={{ fontSize: 13, color: C.body }}>Started {fmtDate(bid.started, false)}. {m.can?.missing.length ? `${m.can.missing.length} returnables still to get.` : "All returnables are in My Documents."}</div>
                <label style={{ fontSize: 13, color: C.body, display: "flex", gap: 8, alignItems: "center" }}>Stage <select value={bid.stage} onChange={(e) => setBid("stage", e.target.value)} style={fld}>{["Preparing", "Bid or no bid decided", "Submitted", "Won", "Lost", "Withdrawn"].map((s) => <option key={s}>{s}</option>)}</select></label>
                <label style={{ fontSize: 13, color: C.body, display: "grid", gap: 4 }}>Bid or no-bid notes<textarea value={bid.decision} onChange={(e) => setBid("decision", e.target.value)} rows={2} style={fld} placeholder="Why we are bidding, partner, price strategy" /></label>
                <button onClick={() => update((s) => { const b = { ...s.bids }; delete b[o.id]; return { ...s, bids: b }; })} style={{ ...btn, justifySelf: "start" }}>Remove from My bids</button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function AlertsPanel({ mine, update, plan, types }) {
  const a = mine.alerts;
  const set = (k, v) => update((s) => ({ ...s, alerts: { ...s.alerts, [k]: v } }));
  const toggle = (k, v) => set(k, a[k].includes(v) ? a[k].filter((x) => x !== v) : [...a[k], v]);
  if (!PAID.includes(plan)) return <Locked what="Alerts" />;
  return (
    <div style={{ display: "grid", gap: 10, fontSize: 13, color: C.body }}>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600, color: C.ink }}><input type="checkbox" checked={a.on} onChange={(e) => set("on", e.target.checked)} />Send me alerts for new matches</label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>For: {Object.entries(TYPES).filter(([k]) => types.includes(k) || k === "tender").map(([k, t]) => <label key={k} style={{ display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={a.types.includes(k)} onChange={() => toggle("types", k)} />{t.label}s</label>)}</div>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>Only matches of at least <input type="number" min={0} max={100} step={5} value={a.minScore} onChange={(e) => set("minScore", Number(e.target.value))} style={{ ...fld, width: 70 }} aria-label="Minimum match score" /> out of 100</label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>Provinces (none means all): {PROVINCES.map((p) => <label key={p} style={{ display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={a.provinces.includes(p)} onChange={() => toggle("provinces", p)} />{p}</label>)}</div>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>Email digest <select value={a.digest} onChange={(e) => set("digest", e.target.value)} style={fld}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="off">Off (in-app only)</option></select></label>
      <div style={{ fontSize: 12, color: C.muted }}>Your settings are saved. Sending the alerts and digests comes with the next backend update.</div>
    </div>
  );
}

function MonthCalendar({ list, onOpen }) {
  const [offset, setOffset] = useState(0);
  const [kind, setKind] = useState("all");
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + offset);
  const y = base.getFullYear(), mo = base.getMonth();
  const days = new Date(y, mo + 1, 0).getDate();
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7;
  const items = list.flatMap((o) => [
    (kind === "all" || kind === "closing") && o.closing_datetime && [o, "closing", o.closing_datetime],
    (kind === "all" || kind === "briefing") && o.briefing_datetime && [o, "briefing", o.briefing_datetime],
    (kind === "all" || kind === "event") && o.event_start && [o, "event", o.event_start],
  ].filter(Boolean));
  const colour = { closing: C.bad, briefing: C.warn, event: C.teal };
  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
        <button onClick={() => setOffset(offset - 1)} style={btn} aria-label="Previous month">‹</button>
        <strong style={{ color: C.ink, minWidth: 140, textAlign: "center" }}>{base.toLocaleString("en-ZA", { month: "long", year: "numeric" })}</strong>
        <button onClick={() => setOffset(offset + 1)} style={btn} aria-label="Next month">›</button>
        {[["all", "All dates"], ["closing", "Closing dates"], ["briefing", "Briefing sessions"], ["event", "Events"]].map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} style={kind === k ? dark : btn}>{l}</button>)}
      </div>
      <div style={{ overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(96px, 1fr))", gap: 4, minWidth: 700 }}>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} style={{ fontSize: 12, color: C.muted, fontWeight: 700, padding: 4 }}>{d}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={`l${i}`} />)}
          {Array.from({ length: days }).map((_, i) => {
            const day = i + 1;
            const here = items.filter(([, , iso]) => { const d = new Date(iso); return d.getFullYear() === y && d.getMonth() === mo && d.getDate() === day; });
            return (
              <div key={day} style={{ minHeight: 78, border: `1px solid ${C.line}`, borderRadius: 8, padding: 4 }}>
                <div style={{ fontSize: 12, color: C.muted }}>{day}</div>
                {here.map(([o, k]) => <button key={o.id + k} onClick={() => onOpen(o)} title={`${k}: ${o.title}`} style={{ display: "block", width: "100%", textAlign: "left", border: `1.5px solid ${colour[k]}`, background: `${colour[k]}1A`, color: C.ink, borderRadius: 999, padding: "1px 6px", marginTop: 2, fontSize: 11, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontFamily: "inherit" }}>{k === "briefing" ? "Briefing: " : k === "closing" ? "Closes: " : ""}{o.title}</button>)}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ display: "flex", gap: 12, fontSize: 12, color: C.muted, marginTop: 8, flexWrap: "wrap" }}><span><b style={{ color: C.bad }}>■</b> Closing</span><span><b style={{ color: C.warn }}>■</b> Briefing</span><span><b style={{ color: C.teal }}>■</b> Event</span></div>
    </div>
  );
}

/* Table view of open calls and tenders: match, closing date and where, one row each. */
const HUB_COLUMNS = [
  { key: "opportunity", label: "Opportunity", width: 320, pinned: true, wrap: true, sortValue: ({ o }) => o.title, exportValue: ({ o }) => o.title,
    render: ({ o }) => <span style={{ display: "grid", gap: 2 }}><strong style={{ color: C.ink, fontWeight: 600 }}>{o.title}</strong><span style={{ fontSize: 12, color: C.muted }}>{[o.issuer_name, o.sample ? "sample" : null].filter(Boolean).join(", ")}</span></span> },
  { key: "match", label: "Match", width: 150, sortValue: ({ m }) => m.score, exportValue: ({ m }) => `${m.score}% ${m.band}`,
    render: ({ m }) => <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Ring value={m.score} total={100} size={30} centre=" " colour={BAND[m.band][0]} label={`${m.band} match, ${m.score}%`} /><span style={{ display: "grid" }}><strong style={{ fontSize: 14, color: C.ink }}>{m.score}%</strong><span style={{ fontSize: 12, fontWeight: 600, color: BAND[m.band][0] }}>{m.band}</span></span></span> },
  { key: "closes", label: "Closes", width: 190, sortValue: ({ o }) => new Date(o.closing_datetime || o.event_start || 0).getTime() || null, exportValue: ({ o }) => fmtDate(o.closing_datetime || o.event_start),
    render: ({ o }) => <span style={{ display: "grid", gap: 6, minWidth: 140 }}><span style={{ fontSize: 13, color: C.ink }}>{fmtDate(o.closing_datetime || o.event_start)}</span><DaysBar days={daysTo(o.closing_datetime)} /></span> },
  { key: "type", label: "Type", width: 130, filter: "options", sortValue: ({ o }) => TYPES[o.type].label, render: ({ o }) => TYPES[o.type].label },
  { key: "category", label: "Category", width: 180, filter: "options", wrap: true, sortValue: ({ o }) => o.category_name || "", render: ({ o }) => o.category_name || <span style={{ color: C.muted }}>-</span> },
  { key: "where", label: "Where", width: 150, filter: "options", sortValue: ({ o }) => o.province || (o.online_in_person === "online" ? "Online" : "National"), render: ({ o }) => o.province || (o.online_in_person === "online" ? "Online" : "National") },
  { key: "value", label: "Value", width: 150, defaultVisible: false, sortValue: ({ o }) => valueText(o), render: ({ o }) => valueText(o) },
];

export default function OpportunityHub({ types, intro, liveFeed = false }) {
  const sme = useSme();
  const all = useRecords();
  const [mine, update] = useMine();
  const [view, setView] = useState("matches");
  const [layout, setLayout] = useLayout(`hub.${types.join("-")}`);
  const [open, setOpen] = useState(null);
  const [feedNote, setFeedNote] = useState(liveFeed ? "Loading the eTenders feed…" : "");
  const [f, setF] = useState({ q: "", type: "all", entity: "all", province: "all", category: "all", tenderType: "all", closing: "all", minScore: 0, briefing: false });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e });

  useEffect(() => {
    if (!liveFeed) return undefined;
    let live = true;
    fetch(`${API}/tenders/search?limit=100`).then((r) => r.json()).then((d) => {
      if (!live) return;
      const real = (d.tenders || []).filter((t) => !String(t.id || "").startsWith("sample_"));
      setFeed(real);
      setFeedNote(real.length ? `Including ${real.length} live tenders from the eTenders feed.` : "The eTenders feed has no live tenders right now. Showing BIG and sample tenders.");
    }).catch(() => live && setFeedNote("The eTenders feed is not reachable right now. Showing BIG and sample tenders."));
    return () => { live = false; };
  }, [liveFeed]);

  const facts = useMemo(() => profileFacts(sme.profile), [sme.profile]);
  const docStatus = useMemo(() => docStatusFrom(sme.profile), [sme.profile]);
  const visible = all.filter((o) => types.includes(o.type) && o.status === "published" && (o.audience !== "preferred_suppliers" || o.invited) && (daysTo(o.closing_datetime || o.event_end || o.event_start) ?? 1) >= 0);
  const scored = visible.map((o) => ({ o, m: matchScore(o, facts, docStatus) }));
  const categories = [...new Set(visible.map((o) => o.category_name).filter(Boolean))].sort();
  const q = f.q.trim().toLowerCase();
  const filtered = scored.filter(({ o, m }) =>
    (f.type === "all" || o.type === f.type) && (f.entity === "all" || o.entity_type === f.entity) && (f.province === "all" || (f.province === "National" ? !o.province : o.province === f.province)) &&
    (f.category === "all" || o.category_name === f.category) && (f.tenderType === "all" || o.tender_type === f.tenderType) &&
    (f.closing === "all" || (daysTo(o.closing_datetime) ?? 999) <= Number(f.closing)) && m.score >= f.minScore && (!f.briefing || o.briefing_datetime) &&
    (!q || [o.title, o.issuer_name, o.category_name, o.tender_number, o.description_short].join(" ").toLowerCase().includes(q)));
  const byView = {
    matches: [...filtered].filter(({ m }) => m.score >= 50).sort((a, b) => b.m.score - a.m.score),
    all: [...filtered].sort((a, b) => new Date(a.o.closing_datetime || a.o.event_start) - new Date(b.o.closing_datetime || b.o.event_start)),
    following: filtered.filter(({ o }) => mine.followed.includes(o.id) || mine.saved.includes(o.id)),
    bids: filtered.filter(({ o }) => mine.bids[o.id]),
  };
  const isTenders = types.includes("tender");
  const views = [["matches", "Matches for you"], ["all", "All open"], ["following", isTenders ? "Following" : "Saved"], ...(isTenders ? [["bids", "My bids"]] : []), ["calendar", "Calendar"], ["alerts", "Alerts"]];
  const list = byView[view] || [];
  const openItem = open && scored.find((x) => x.o.id === open);
  const entities = [...new Set(visible.map((o) => o.entity_type))];

  return (
    <div style={{ display: "grid", gap: 14, minWidth: 0, fontFamily: "'Inter', system-ui, sans-serif" }}>
      <VisStyle />
      {intro && <p style={{ margin: 0, fontSize: 14, color: C.body }}>{intro}</p>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {[["Matches for you", byView.matches.length], ["Closing in 7 days", filtered.filter(({ o }) => (daysTo(o.closing_datetime) ?? 99) <= 7).length], [isTenders ? "Briefings in 7 days" : "Events in 14 days", isTenders ? filtered.filter(({ o }) => { const b = daysTo(o.briefing_datetime); return b != null && b >= 0 && b <= 7; }).length : filtered.filter(({ o }) => { const e = daysTo(o.event_start); return e != null && e <= 14; }).length], [isTenders ? "My bids" : "Saved", isTenders ? byView.bids.length : byView.following.length]].map(([l, n]) => (
          <div key={l} style={{ flex: "1 1 140px", boxSizing: "border-box", border: `1px solid ${C.line}`, borderTop: `4px solid ${l.startsWith("Closing") ? STATUS.bad : l.startsWith("Matches") ? STATUS.good : BRAND.earth}`, borderRadius: 12, padding: "12px 16px", background: "#fff" }}><div style={{ fontSize: 28, fontWeight: 700, color: C.ink }}>{n}</div><div style={{ fontSize: 13, color: C.muted }}>{l}</div></div>
        ))}
      </div>
      {feedNote && <div role="status" style={{ fontSize: 12, color: C.muted }}>{feedNote}</div>}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <div role="tablist" aria-label="Views" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {views.map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} style={view === k ? dark : btn}>{l}{byView[k] ? ` (${byView[k].length})` : ""}</button>)}
        </div>
        {!["calendar", "alerts"].includes(view) && <LayoutToggle value={layout} onChange={setLayout} label="Show as" />}
      </div>

      {view !== "alerts" && (
        <div role="group" aria-label="Filters" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: C.cream, borderRadius: 12, padding: "10px 12px" }}>
          <input type="search" aria-label="Search" placeholder={isTenders ? "Search title, issuer or tender number" : "Search"} value={f.q} onChange={set("q")} style={{ ...fld, minWidth: 220, flex: "1 1 220px" }} />
          {types.length > 1 && <select aria-label="Type" value={f.type} onChange={set("type")} style={fld}><option value="all">All types</option>{types.map((t) => <option key={t} value={t}>{TYPES[t].label}s</option>)}</select>}
          <select aria-label="Issuer type" value={f.entity} onChange={set("entity")} style={fld}><option value="all">{isTenders ? "Government, SOE and corporate" : "All organisers"}</option>{entities.map((e) => <option key={e} value={e}>{ENTITY_TYPES[e] || e}</option>)}</select>
          <select aria-label="Province" value={f.province} onChange={set("province")} style={fld}><option value="all">All provinces</option><option value="National">National or online</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select>
          <select aria-label="Category" value={f.category} onChange={set("category")} style={fld}><option value="all">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
          {isTenders && <select aria-label="Tender type" value={f.tenderType} onChange={set("tenderType")} style={fld}><option value="all">RFQ, RFP, EOI, bid</option>{TENDER_TYPES.map((t) => <option key={t}>{t}</option>)}</select>}
          <select aria-label="Closing" value={f.closing} onChange={set("closing")} style={fld}><option value="all">Any closing date</option><option value="7">Closing in 7 days</option><option value="14">Closing in 14 days</option><option value="30">Closing in 30 days</option></select>
          <select aria-label="Minimum match" value={f.minScore} onChange={(e) => set("minScore")(Number(e.target.value))} style={fld}><option value={0}>Any match</option><option value={50}>Good or strong</option><option value={70}>Strong only</option></select>
          {isTenders && <label style={{ fontSize: 13, color: C.body, display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={f.briefing} onChange={set("briefing")} />Has a briefing</label>}
        </div>
      )}

      {view === "alerts" ? <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}><AlertsPanel mine={mine} update={update} plan={sme.plan} types={types} /></div>
        : view === "calendar" ? <MonthCalendar list={filtered.map((x) => x.o)} onOpen={(o) => setOpen(o.id)} />
        : list.length === 0 ? (
          <EmptyArt kind={types.includes("funding") ? "finance" : types.includes("tender") ? "document" : "growth"} title={view === "matches" ? "No good matches yet" : "Nothing here yet"} line={view === "matches" ? "No good matches with these filters. Try All open, or add your products, services and province to the Universal Profile." : view === "following" ? `Nothing ${isTenders ? "followed" : "saved"} yet. Open one and choose ${isTenders ? "Follow" : "Save"} to put its dates in My Calendar.` : view === "bids" ? "No bids yet. Open a tender and choose Prepare a bid." : "Nothing matches these filters."} />
        ) : layout === "table" ? (
          <SmartTable id={`opportunities.${types.join("-")}`} columns={HUB_COLUMNS} rows={list.map((x) => ({ ...x, id: x.o.id }))} search={false} exportName={isTenders ? "Tenders" : "Open calls"}
            rowActionsLabel="" rowActionsWidth={140}
            rowActions={({ o }) => <button type="button" onClick={() => setOpen(o.id)} style={{ ...dark, padding: "9px 14px" }} aria-label={`See details: ${o.title}`}>See details</button>} />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))", gap: 16 }}>
            {list.map(({ o, m }) => (
              <article key={o.id} className="big-lift" style={{ border: `1px solid ${C.line}`, borderRadius: 12, overflow: "hidden", background: "#fff", display: "flex", flexDirection: "column" }}>
                <CardArt kind={sceneFor(o)} chip={o.entity_type === "big_prism" ? "Only on BIG" : TYPES[o.type].label} date={o.closing_datetime || o.event_start} height={116} />
                <div style={{ padding: "14px 16px 16px", display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                  <div style={{ display: "grid", gap: 3 }}>
                    <span style={{ fontSize: 12, color: C.muted }}>{[o.issuer_name, o.sample ? "Sample" : null].filter(Boolean).join(" · ")}</span>
                    <button onClick={() => setOpen(o.id)} style={{ all: "unset", cursor: "pointer", fontSize: 16, fontWeight: 600, lineHeight: 1.3, color: C.ink }}>{o.title}</button>
                    <span style={{ fontSize: 13, color: C.body }}>{[o.category_name, o.province || (o.online_in_person === "online" ? "Online" : "National"), o.type === "tender" ? valueText(o) : null].filter(Boolean).join(" · ")}</span>
                  </div>
                  <div style={{ display: "flex", gap: 12, alignItems: "center", background: C.cream, borderRadius: 10, padding: "10px 12px" }}>
                    <Ring value={m.score} total={100} size={50} centre={`${m.score}%`} colour={BAND[m.band][0]} label={`${m.band} match, ${m.score}%`} />
                    <span style={{ display: "grid", gap: 6, flex: 1, minWidth: 0 }}><strong style={{ fontSize: 13, color: BAND[m.band][0] }}>{m.band} match</strong><DaysBar days={daysTo(o.closing_datetime)} /></span>
                  </div>
                  {o.type === "tender" && m.can && <div style={{ fontSize: 12, color: m.can.missing.length ? C.warn : C.good }}>{m.can.missing.length ? `${m.can.missing.length} returnable${m.can.missing.length === 1 ? "" : "s"} missing${m.can.partnerCanCover ? "; a partner can cover some" : ""}` : "All returnables in My Documents"}</div>}
                  {mine.bids[o.id] && <Pill fg={C.good} bg={C.goodSoft}>Bid: {mine.bids[o.id].stage}</Pill>}
                  <button onClick={() => setOpen(o.id)} style={{ ...dark, marginTop: "auto", justifySelf: "start", alignSelf: "flex-start", padding: "9px 16px", fontSize: 14 }} aria-label={`See details: ${o.title}`}>See details</button>
                </div>
              </article>
            ))}
          </div>
        )}
      {openItem && <Detail o={openItem.o} m={openItem.m} mine={mine} update={update} plan={sme.plan} growthSuite={sme.growthSuite} onClose={() => setOpen(null)} />}
    </div>
  );
}
