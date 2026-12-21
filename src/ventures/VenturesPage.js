/**
 * My Opportunities → BIG Ventures. Five areas: Discover ventures, My founder profile, My applications, My ventures and
 * the Idea Lab. See ventures.js for the agreed rules.
 *
 * Redesign agreed 13 Dec 2026 (BIG Ventures customer experience brief, first build: phases 1 and 2):
 * - Discovery first: anyone can explore, save, compare and check an indicative fit without a long assessment.
 * - Fit is advice only, calculated from the founder's own answers, and never stops an application.
 * - Venture pages show the public layer. Deeper layers (registered, qualified, shortlisted, selected) show what unlocks
 *   them; their content comes from secure storage in the backend round, never from this code.
 * - Applying still needs any paid BIG plan and a founder BIG Score; there is no application fee or separate pass.
 * - Brand colours and fonts come from src/design/kit.js.
 */
import React, { useEffect, useMemo, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebaseConfig";
import { planLabel } from "../config/subscriptionsConfig";
import { BRAND, INK, STATUS, ROLE, TYPE, FONT, RADIUS, ui, KIT_CSS, ACCENTS } from "../design/kit";
import {
  VENTURES, VENTURE_TYPES, isMember, PILLARS, CHECKS, CHECK_STATES, CHECKS_LIVE, LEVEL_OF, founderScore, STAGES, SHORTLIST_ON, RUBRIC,
  EXPERIENCE_AREAS, VENTURE_SECTORS, PROVINCES, ventureFit, fitBand, READINESS,
  useFounder, useMyApplications, useFit, useSaved, useInterest,
} from "./ventures";
import { ROUTES } from "./ideas";
import { MyIdeas } from "./IdeasPages";
import { VentureCover, accentOf } from "./covers";
import { VisStyle, Scene, Ring } from "../opportunities/visuals";
import SmartTable from "../components/smartTable/SmartTable";
import LayoutToggle, { useLayout } from "../components/smartTable/LayoutToggle";
import { effectivePlanName } from "../billing/billingLogic";

// ---------- small parts ----------
const TONE = { good: [STATUS.good, STATUS.goodSoft], warn: [STATUS.warn, STATUS.warnSoft], bad: [STATUS.bad, STATUS.badSoft], muted: [INK.muted, "#F1F1F1"], dark: ["#FFFFFF", BRAND.birch], info: [STATUS.info, STATUS.infoSoft] };
const Tag = ({ tone = "muted", children, style }) => { const [fg, bg] = TONE[tone] || TONE.muted; return <span style={{ fontSize: 12, fontWeight: 600, color: fg, background: bg, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap", fontFamily: FONT.body, ...style }}>{children}</span>; };
const Plain = ({ children }) => <span style={{ fontSize: 12, fontWeight: 600, color: INK.body, background: ROLE.tagBg, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span>;
const Panel = ({ title, aside, children, id, style }) => (
  <section id={id} style={{ ...ui.card, padding: 20, display: "grid", gap: 12, alignContent: "start", ...style }}>
    {title && <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}><h3 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{title}</h3>{aside && <span style={{ ...TYPE.meta, color: INK.muted }}>{aside}</span>}</div>}
    {children}
  </section>
);
const Note = ({ children, tone }) => <div style={{ ...TYPE.small, color: tone === "bad" ? STATUS.bad : INK.body, background: tone === "bad" ? STATUS.badSoft : INK.warm, borderRadius: 10, padding: "10px 14px" }}>{children}</div>;
const Facts = ({ rows }) => (
  <dl style={{ margin: 0, display: "grid", gap: 10 }}>
    {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: "grid", gap: 2 }}><dt style={{ ...TYPE.meta, color: INK.muted }}>{k}</dt><dd style={{ margin: 0, ...TYPE.small, color: INK.ink }}>{v}</dd></div>)}
  </dl>
);
const Chips = ({ label, options, value, onChange }) => (
  <fieldset style={{ border: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
    <legend style={{ ...ui.label, marginBottom: 8, padding: 0 }}>{label}</legend>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {options.map((o) => { const on = value.includes(o); return <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])} style={{ ...ui.button, padding: "6px 12px", fontSize: 13, fontWeight: 500, background: on ? BRAND.birch : INK.card, color: on ? "#FFFFFF" : INK.body, borderColor: on ? BRAND.birch : INK.line }}>{o}</button>; })}
    </div>
  </fieldset>
);

function useUser() {
  const [u, setU] = useState({ plan: "Free", name: "", uid: "" });
  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try { const s = await getDoc(doc(db, "users", user.uid)); const d = s.exists() ? s.data() : {}; setU({ uid: user.uid, plan: effectivePlanName(d.currentSubscription), name: d.fullName || d.name || user.email || "" }); } catch { setU((x) => ({ ...x, uid: user.uid })); }
  }), []);
  return u;
}

// ---------- fit ----------
function FitQuiz({ fit, setFit, onDone }) {
  const [d, setD] = useState({ ...fit });
  const set = (k, v) => setD({ ...d, [k]: v });
  const ready = d.availability && d.province && (d.workedIn.length || d.areas.length);
  return (
    <Panel id="fit-quiz" title="Find my ideal venture" aside="About a minute. No assessment needed to explore.">
      <p style={{ ...TYPE.small, color: INK.body, margin: 0 }}>Tell us a little about yourself and each venture shows an indicative fit. It is advice only: it never stops you applying, and you can change your answers at any time.</p>
      <Chips label="Sectors you have worked in" options={VENTURE_SECTORS} value={d.workedIn} onChange={(v) => set("workedIn", v)} />
      <Chips label="Sectors you want to build in" options={VENTURE_SECTORS} value={d.interests} onChange={(v) => set("interests", v)} />
      <Chips label="What you have done well" options={EXPERIENCE_AREAS} value={d.areas} onChange={(v) => set("areas", v)} />
      <Chips label="Markets where you have contacts" options={VENTURE_SECTORS} value={d.contacts} onChange={(v) => set("contacts", v)} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <label style={ui.label}>Availability<select value={d.availability} onChange={(e) => set("availability", e.target.value)} style={ui.field}><option value="">Choose</option><option>Full time</option><option>Full time within 3 months</option><option>Part time</option></select></label>
        <label style={ui.label}>Where you are based<select value={d.province} onChange={(e) => set("province", e.target.value)} style={ui.field}><option value="">Choose a province</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label style={{ ...ui.label, gridTemplateColumns: "auto 1fr", alignItems: "center", alignSelf: "end", fontWeight: 500 }}><input type="checkbox" checked={d.relocate} onChange={(e) => set("relocate", e.target.checked)} />I would relocate for the right venture</label>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" disabled={!ready} onClick={() => { setFit({ ...d, done: true }); onDone && onDone(); }} style={{ ...ui.primary, opacity: ready ? 1 : 0.5 }}>Show my fit</button>
        {!ready && <span style={{ ...TYPE.meta, color: INK.muted }}>Choose your availability, province and at least one sector or strength.</span>}
        <span style={{ ...TYPE.meta, color: INK.muted }}>Capital you could bring is never part of the fit.</span>
      </div>
    </Panel>
  );
}

const FitTag = ({ r }) => (r ? <Tag tone={r.total >= 75 ? "good" : r.total >= 55 ? "info" : "muted"}>{fitBand(r.total)}, {r.total}%</Tag> : null);

function FitPanel({ v, r, onAssess }) {
  if (!r) return (
    <Panel title="Your fit">
      <p style={{ ...TYPE.small, color: INK.body, margin: 0 }}>Answer a few questions to see how your strengths line up with this venture.</p>
      <button type="button" onClick={onAssess} style={{ ...ui.button, justifySelf: "start" }}>Assess my fit</button>
    </Panel>
  );
  return (
    <Panel title="Your fit" aside="Indicative">
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}><span style={{ ...TYPE.h1, color: INK.ink }}>{r.total}%</span><span style={{ ...TYPE.small, color: INK.body }}>{fitBand(r.total)}</span></div>
      <div style={{ display: "grid", gap: 6 }}>
        {r.rows.map((x) => (
          <div key={x.k} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 70px", gap: 8, alignItems: "center" }}>
            <span style={{ ...TYPE.meta, color: INK.body }}>{x.label} <span style={{ color: INK.muted }}>({x.weight}%)</span></span>
            <span aria-label={`${x.label}: ${Math.round(x.score * 100)}%`} style={{ height: 6, background: "#ECEAE6", borderRadius: 3, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${x.score * 100}%`, background: accentOf(v) }} /></span>
          </div>
        ))}
      </div>
      {r.strengths.length > 0 && <div style={{ ...TYPE.small, color: INK.body }}><strong style={{ color: INK.ink }}>Strengths:</strong> {r.strengths.join(", ")}.</div>}
      {r.gaps.length > 0 && <div style={{ display: "grid", gap: 6 }}><strong style={{ ...TYPE.small, color: INK.ink }}>Ways to close the gaps</strong><ul style={{ margin: 0, paddingLeft: 18, ...TYPE.small, color: INK.body }}>{r.gaps.map((g) => <li key={g.label}><strong>{g.label}:</strong> {g.help}</li>)}</ul></div>}
      <div style={{ ...TYPE.meta, color: INK.muted }}>{r.confidence}. Advice only: a low fit never stops you applying.</div>
      <button type="button" onClick={onAssess} style={{ ...ui.quiet, justifySelf: "start" }}>Change my answers</button>
    </Panel>
  );
}

// ---------- discovery ----------
const JOURNEY = [
  ["Discover", "Explore ventures and check your fit"],
  ["Evaluate", "Read the case, risks and founder role"],
  ["Prepare", "Build your founder profile and team"],
  ["Apply", "Send your venture-specific proposal"],
  ["Secure", "Selection, checks and agreements"],
  ["Establish", "Set up or link the company"],
  ["Mobilise", "Capital, customers, people and suppliers"],
  ["Execute and grow", "Run it through Growth Suite"],
];

function Hero({ onFit, howOpen, setHowOpen }) {
  const open = VENTURES.filter((x) => x.status === "open").length;
  const soon = VENTURES.filter((x) => x.status === "soon").length;
  return (
    <section className="big-ventures-hero" style={{ background: BRAND.birch, borderRadius: 16, padding: "36px 32px", color: "#FFFFFF", display: "grid", gap: 22, position: "relative", overflow: "hidden" }}>
      <svg aria-hidden="true" viewBox="0 0 400 200" style={{ position: "absolute", right: -40, top: -20, width: 420, opacity: 0.18 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M0 ${160 - i * 22} C 120 ${150 - i * 22}, 220 ${60 - i * 10}, 400 ${40 - i * 6}`} fill="none" stroke={i === 2 ? BRAND.earth : BRAND.merino} strokeWidth={i === 2 ? 3 : 1.5} />)}
      </svg>
      <VisStyle />
      <div className="big-hero-art-wide" aria-hidden="true" style={{ position: "absolute", right: 28, top: 26, width: 280, height: 140 }}><Scene kind="venture" tone="dark" /></div>
      <div style={{ display: "grid", gap: 12, maxWidth: 640, position: "relative" }}>
        <h1 style={{ ...TYPE.display, margin: 0, color: "#FFFFFF" }}>Your next business starts here.</h1>
        <p style={{ ...TYPE.body, fontSize: 17, margin: 0, color: BRAND.merino }}>Discover researched, designed and packaged business opportunities. Bring your ambition, expertise and leadership. Build with BIG.</p>
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", position: "relative" }}>
        <button type="button" onClick={onFit} style={{ ...ui.primary, background: BRAND.merino, color: BRAND.birch, borderColor: BRAND.merino }}>Find my ideal venture</button>
        <button type="button" aria-expanded={howOpen} onClick={() => setHowOpen(!howOpen)} style={{ ...ui.button, background: "transparent", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.45)" }}>How it works</button>
      </div>
      <div className="big-rise-2" style={{ display: "flex", gap: 10, flexWrap: "wrap", position: "relative" }}>
        {[[open, "open to founders"], [soon, "coming soon"], [JOURNEY.length, "steps, idea to growth"]].map(([n, l]) => (
          <div key={l} style={{ background: "rgba(242,240,230,0.08)", border: "1px solid rgba(242,240,230,0.14)", borderRadius: 12, padding: "10px 14px", minWidth: 96 }}><div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{n}</div><div style={{ fontSize: 12, color: BRAND.greyGoose }}>{l}</div></div>
        ))}
      </div>
      {howOpen && (
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, position: "relative" }}>
          {JOURNEY.map(([t, d], i) => (
            <li key={t} style={{ borderTop: `2px solid ${i < 4 ? BRAND.earth : "rgba(255,255,255,0.3)"}`, paddingTop: 10 }}>
              <div style={{ ...TYPE.meta, color: BRAND.heatheredGrey }}>{i + 1}</div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{t}</div>
              <div style={{ ...TYPE.meta, color: BRAND.greyGoose, fontWeight: 400 }}>{d}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function VentureCard({ v, r, saved, toggleSave, compared, toggleCompare, interest, toggleInterest, app, onOpen }) {
  const soon = v.status !== "open";
  return (
    <article className="big-lift" style={{ ...ui.card, display: "grid", gridTemplateRows: "auto 1fr", overflow: "hidden", position: "relative" }}>
      <VentureCover v={v} height={140} />
      {r && <span style={{ position: "absolute", right: 12, top: 96, background: "#FFFFFF", borderRadius: "50%", padding: 3, boxShadow: "0 6px 20px rgba(28,28,28,0.12)" }}><Ring value={r.total} total={100} size={60} centre={`${r.total}%`} colour={r.total >= 75 ? STATUS.good : r.total >= 55 ? STATUS.info : INK.muted} label={`Your fit: ${r.total}%`} /></span>}
      <div style={{ padding: 18, display: "grid", gap: 12, alignContent: "start" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {soon ? <Tag tone="muted">Coming soon</Tag> : <Tag tone="good">Open for founders</Tag>}
          {app && <Tag tone="dark">{app.stage}</Tag>}
          <FitTag r={r} />
        </div>
        <div style={{ display: "grid", gap: 4 }}>
          <h3 style={{ ...TYPE.h2, fontSize: 21, margin: 0, color: INK.ink }}>{v.name}</h3>
          <p style={{ ...TYPE.small, fontSize: 14, color: INK.body, margin: 0 }}>{v.card || v.oneLiner}</p>
        </div>
        <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: "4px 12px", ...TYPE.meta, fontWeight: 400 }}>
          {[["Sector", v.sector], ["Where", v.province], ["Founder", v.founderType], ["Commitment", v.commitment], ["Capital", v.capital]].filter(([, x]) => x).map(([k, x]) => <React.Fragment key={k}><dt style={{ color: INK.muted }}>{k}</dt><dd style={{ margin: 0, color: INK.ink }}>{x}</dd></React.Fragment>)}
        </dl>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 2 }}>
          {soon
            ? <button type="button" aria-pressed={interest} onClick={toggleInterest} style={interest ? ui.button : ui.primary}>{interest ? "Interest registered" : "Register interest"}</button>
            : <button type="button" onClick={onOpen} style={ui.primary} aria-label={`Explore ${v.name}`}>Explore venture</button>}
          <button type="button" aria-pressed={saved} onClick={toggleSave} style={{ ...ui.button, padding: "9px 12px" }} aria-label={saved ? `Remove ${v.name} from saved` : `Save ${v.name}`}>{saved ? "Saved" : "Save"}</button>
          {!soon && <label style={{ ...TYPE.meta, color: INK.body, display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={compared} onChange={toggleCompare} />Compare</label>}
        </div>
      </div>
    </article>
  );
}

function Compare({ ids, fit, founder, onClear, onOpen }) {
  const list = ids.map((id) => VENTURES.find((x) => x.id === id)).filter(Boolean);
  if (list.length < 2) return null;
  const rows = [
    ["Proposition", (v) => v.card || v.oneLiner],
    ["Sector", (v) => v.sector],
    ["Where", (v) => v.place],
    ["Founder role", (v) => v.role],
    ["Commitment", (v) => v.commitment],
    ["Capital", (v) => v.capital],
    ["Stage", (v) => v.stage],
    ["Applications close", (v) => v.closes],
    ["Your fit", (v) => { const r = ventureFit(v, fit, founder); return r ? `${fitBand(r.total)}, ${r.total}%` : "Answer the fit questions to see this"; }],
  ];
  return (
    <Panel title={`Comparing ${list.length} ventures`} aside="Public information only">
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560, ...TYPE.small }}>
          <thead><tr><th scope="col" style={{ textAlign: "left", padding: "8px 10px", width: 140 }} />{list.map((v) => <th key={v.id} scope="col" style={{ textAlign: "left", padding: "8px 10px", borderBottom: `3px solid ${accentOf(v)}`, color: INK.ink, fontSize: 15 }}>{v.name}</th>)}</tr></thead>
          <tbody>{rows.map(([k, f]) => <tr key={k}><th scope="row" style={{ textAlign: "left", padding: "8px 10px", color: INK.muted, fontWeight: 500, verticalAlign: "top", borderBottom: `1px solid ${INK.line}` }}>{k}</th>{list.map((v) => <td key={v.id} style={{ padding: "8px 10px", color: INK.ink, verticalAlign: "top", borderBottom: `1px solid ${INK.line}` }}>{f(v)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{list.map((v) => <button key={v.id} type="button" onClick={() => onOpen(v.id)} style={ui.button}>Open {v.name}</button>)}<button type="button" onClick={onClear} style={ui.quiet}>Clear comparison</button></div>
    </Panel>
  );
}

function Discover({ fit, setFit, founder, apps, saved, setSaved, interest, setInterest, onOpen, goIdeas }) {
  const [quiz, setQuiz] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [q, setQ] = useState("");
  const [f, setF] = useState({ sector: "all", province: "all", status: "all", founderType: "all", view: "all" });
  const [compare, setCompare] = useState([]);
  const scored = useMemo(() => VENTURES.map((v) => ({ v, r: ventureFit(v, fit, founder) })), [fit, founder]);
  const term = q.trim().toLowerCase();
  let list = scored.filter(({ v }) =>
    (f.sector === "all" || v.sector === f.sector) && (f.province === "all" || v.province === f.province) && (f.status === "all" || v.status === f.status) &&
    (f.founderType === "all" || v.founderType === f.founderType) && (f.view !== "saved" || saved.includes(v.id)) &&
    (!term || [v.name, v.card, v.oneLiner, v.sector, v.place, v.role].join(" ").toLowerCase().includes(term)));
  if (f.view === "recommended") list = [...list].sort((a, b) => (b.r?.total ?? -1) - (a.r?.total ?? -1) || (a.v.status === "open" ? -1 : 1));
  else list = [...list].sort((a, b) => (a.v.status === "open" ? 0 : 1) - (b.v.status === "open" ? 0 : 1));
  const toggle = (arr, set, id, max) => set(arr.includes(id) ? arr.filter((x) => x !== id) : max && arr.length >= max ? [...arr.slice(1), id] : [...arr, id]);
  const [layout, setLayout] = useLayout("ventures", "cards");
  /* Table view: one row per venture, with the same facts as the card. */
  const ventureColumns = [
    { key: "venture", label: "Venture", width: 300, pinned: true, wrap: true, sortValue: ({ v }) => v.name, exportValue: ({ v }) => v.name,
      render: ({ v }) => (
        <span style={{ display: "inline-flex", gap: 12, alignItems: "center" }}>
          <span aria-hidden="true" style={{ width: 6, alignSelf: "stretch", borderRadius: 3, background: accentOf(v) }} />
          <span style={{ display: "grid", gap: 2 }}><strong style={{ color: INK.ink, fontWeight: 600 }}>{v.name}</strong><span style={{ fontSize: 12, color: INK.muted }}>{v.card || v.oneLiner}</span></span>
        </span>
      ) },
    { key: "fit", label: "Your fit", width: 150, sortValue: ({ r }) => r?.total ?? null, exportValue: ({ r }) => (r ? `${r.total}%` : ""), hint: "From your fit answers. Answer the fit questions to see it.",
      render: ({ r }) => (r ? <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Ring value={r.total} total={100} size={30} centre=" " colour={r.total >= 75 ? STATUS.good : r.total >= 55 ? STATUS.info : INK.muted} label={`Your fit: ${r.total}%`} /><span style={{ display: "grid" }}><strong style={{ fontSize: 14, color: INK.ink }}>{r.total}%</strong><span style={{ fontSize: 12, color: INK.muted }}>{fitBand(r.total)}</span></span></span> : <span style={{ color: INK.muted }}>Answer the fit questions</span>) },
    { key: "stage", label: "Stage", width: 170, filter: "options", sortValue: ({ v }) => (v.status === "open" ? "Open for founders" : "Coming soon"),
      render: ({ v }) => <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>{v.status === "open" ? <Tag tone="good">Open for founders</Tag> : <Tag tone="muted">Coming soon</Tag>}{apps[v.id] && <Tag tone="dark">{apps[v.id].stage}</Tag>}</span> },
    { key: "sector", label: "Sector", width: 160, filter: "options", sortValue: ({ v }) => v.sector || "", render: ({ v }) => v.sector },
    { key: "where", label: "Where", width: 140, filter: "options", sortValue: ({ v }) => v.province || "", render: ({ v }) => v.province },
    { key: "capital", label: "Capital", width: 150, wrap: true, sortValue: ({ v }) => v.capital || "", render: ({ v }) => v.capital },
    { key: "founder", label: "Founder", width: 170, defaultVisible: false, filter: "options", wrap: true, sortValue: ({ v }) => v.founderType || "", render: ({ v }) => v.founderType },
    { key: "commitment", label: "Commitment", width: 160, defaultVisible: false, wrap: true, sortValue: ({ v }) => v.commitment || "", render: ({ v }) => v.commitment },
  ];
  const openQuiz = () => { setQuiz(true); setTimeout(() => document.getElementById("fit-quiz")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  const sel = (k, label, opts) => <label style={{ ...ui.label, fontWeight: 500, color: INK.muted, fontSize: 12 }}>{label}<select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} style={{ ...ui.field, minWidth: 150 }}>{opts}</select></label>;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <Hero onFit={openQuiz} howOpen={howOpen} setHowOpen={setHowOpen} />
      {quiz && <FitQuiz fit={fit} setFit={setFit} onDone={() => { setQuiz(false); setF({ ...f, view: "recommended" }); }} />}
      {fit.done && !quiz && (
        <Note>Your fit answers are saved. Ventures are sorted by fit under "Recommended for you". <button type="button" onClick={openQuiz} style={{ ...ui.quiet, fontSize: 13 }}>Change my answers</button></Note>
      )}
      <div role="search" style={{ display: "grid", gap: 12 }}>
        <div role="tablist" aria-label="Show" style={{ display: "flex", gap: 4, borderBottom: `1px solid ${INK.line}` }}>
          {[["all", "All ventures"], ["recommended", "Recommended for you"], ["saved", `Saved (${saved.length})`]].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={f.view === k} onClick={() => { if (k === "recommended" && !fit.done) openQuiz(); setF({ ...f, view: k }); }} style={{ border: "none", background: "none", padding: "10px 14px", fontFamily: FONT.body, fontSize: 14, fontWeight: 600, cursor: "pointer", color: f.view === k ? INK.ink : INK.muted, borderBottom: `2px solid ${f.view === k ? BRAND.oldCopper : "transparent"}`, marginBottom: -1 }}>{l}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
          <label style={{ ...ui.label, fontWeight: 500, color: INK.muted, fontSize: 12, flex: "1 1 240px" }}>Search<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, sector or place" style={ui.field} /></label>
          {sel("sector", "Sector", <><option value="all">All sectors</option>{VENTURE_SECTORS.map((s) => <option key={s}>{s}</option>)}</>)}
          {sel("province", "Location", <><option value="all">All provinces</option>{[...new Set(VENTURES.map((x) => x.province))].map((s) => <option key={s}>{s}</option>)}</>)}
          {sel("status", "Stage", <><option value="all">Open and coming soon</option><option value="open">Open for founders</option><option value="soon">Coming soon</option></>)}
          {sel("founderType", "Founder type", <><option value="all">All founder roles</option>{[...new Set(VENTURES.map((x) => x.founderType).filter(Boolean))].map((s) => <option key={s}>{s}</option>)}</>)}
        </div>
      </div>
      <Compare ids={compare} fit={fit} founder={founder} onClear={() => setCompare([])} onOpen={onOpen} />
      {compare.length === 1 && <div style={{ ...TYPE.meta, color: INK.muted }}>Tick one or two more ventures to compare them side by side.</div>}
      {list.length > 0 && layout !== "table" && <div style={{ display: "flex", justifyContent: "flex-end" }}><LayoutToggle value={layout} onChange={setLayout} label="Show ventures as" /></div>}
      {list.length && layout === "table" ? (
        <SmartTable id="opportunities.ventures" columns={ventureColumns} rows={list.map((x) => ({ ...x, id: x.v.id }))} search={false} toolbarExtra={<LayoutToggle value={layout} onChange={setLayout} label="Show ventures as" />} exportName="BIG Ventures"
          rowActionsLabel="" rowActionsWidth={300}
          rowActions={({ v }) => {
            const soon = v.status !== "open";
            const isSaved = saved.includes(v.id);
            const hasInterest = interest.includes(v.id);
            return (
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                {soon
                  ? <button type="button" aria-pressed={hasInterest} onClick={() => toggle(interest, setInterest, v.id)} style={hasInterest ? ui.button : ui.primary}>{hasInterest ? "Interest registered" : "Register interest"}</button>
                  : <button type="button" onClick={() => onOpen(v.id)} style={ui.primary} aria-label={`Explore ${v.name}`}>Explore</button>}
                <button type="button" aria-pressed={isSaved} onClick={() => toggle(saved, setSaved, v.id)} style={{ ...ui.button, padding: "9px 12px" }} aria-label={isSaved ? `Remove ${v.name} from saved` : `Save ${v.name}`}>{isSaved ? "Saved" : "Save"}</button>
                {!soon && <label style={{ ...TYPE.meta, color: INK.body, display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={compare.includes(v.id)} onChange={() => toggle(compare, setCompare, v.id, 3)} />Compare</label>}
              </span>
            );
          }} />
      ) : list.length ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 22 }}>
          {list.map(({ v, r }) => (
            <VentureCard key={v.id} v={v} r={r} app={apps[v.id]} onOpen={() => onOpen(v.id)}
              saved={saved.includes(v.id)} toggleSave={() => toggle(saved, setSaved, v.id)}
              compared={compare.includes(v.id)} toggleCompare={() => toggle(compare, setCompare, v.id, 3)}
              interest={interest.includes(v.id)} toggleInterest={() => toggle(interest, setInterest, v.id)} />
          ))}
        </div>
      ) : (
        <Note>{f.view === "saved" ? "You have not saved a venture yet. Use Save on any venture to keep it here." : "No ventures match these filters. Clear a filter or search for something broader."}</Note>
      )}
      <section style={{ ...ui.card, padding: 24, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", background: INK.warm, borderColor: "transparent" }}>
        <div style={{ display: "grid", gap: 4, maxWidth: 560 }}>
          <h3 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>Have an idea of your own?</h3>
          <p style={{ ...TYPE.small, margin: 0, color: INK.body }}>Bring it to the Idea Lab. Lead it yourself, or ask BIG to find a founder for it. Nothing is shared without your say.</p>
        </div>
        <button type="button" onClick={goIdeas} style={ui.primary}>Go to the Idea Lab</button>
      </section>
      <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>Coming later: {Object.values(VENTURE_TYPES).filter((t) => !t.live).map((t) => t.label.toLowerCase()).join(", ")}. These need legal review before they open.</div>
    </div>
  );
}

// ---------- venture page ----------
function FileRow({ name, level, plan, app, viewer }) {
  const open = level === "Free" ? true : level === "member" ? isMember(plan) || !!app : level === "shortlist" ? app && SHORTLIST_ON.includes(app.stage) && app.nda : level === "selected" ? app?.stage === "Handover" : false;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${INK.line}` }}>
      <span style={{ ...TYPE.small, color: INK.ink }}>{name}</span>
      {open ? <button type="button" onClick={() => viewer(name)} style={{ ...ui.button, padding: "6px 12px", fontSize: 13 }}>View (watermarked)</button> : <Tag tone="muted">Locked</Tag>}
    </div>
  );
}

const READY_TONE = { done: ["Recorded", STATUS.good], partial: ["In part", STATUS.warn], not: ["Not yet", "#B9B5AE"] };
function Readiness({ v }) {
  if (!v.readiness) return null;
  return (
    <Panel title="Readiness" aside="From BIG's stage gates">
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {READINESS.map(([k, label]) => { const st = v.readiness[k] || "not"; const [word, col] = READY_TONE[st]; return (
          <li key={k} style={{ display: "grid", gridTemplateColumns: "14px minmax(0, 1fr) auto", gap: 10, alignItems: "center" }}>
            <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 6, background: st === "not" ? "transparent" : col, border: `2px solid ${col}` }} />
            <span style={{ ...TYPE.small, color: INK.ink }}>{label}</span>
            <span style={{ ...TYPE.meta, color: st === "not" ? INK.muted : col }}>{word}</span>
          </li>
        ); })}
      </ol>
      <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>Packaged does not mean validated: customer demand is still to be proven with a founder.</div>
    </Panel>
  );
}

function Layers({ v, user, app }) {
  const member = isMember(user.plan);
  const layers = [
    ["Public", "Overview, founder role and indicative terms", true, "Everyone"],
    ["Registered", "Your personal fit and the expanded case", !!user.uid, "Sign in to BIG Marketplace"],
    ["Qualified", "Evidence gaps, selection criteria, the pitch deck, model summary and a guided demo", member || !!app, `Any paid BIG plan (${planLabel("Verified")} or above)`],
    ["Shortlisted", "Due diligence pack: redacted plan, detailed assumptions", !!(app && SHORTLIST_ON.includes(app.stage) && app.nda), "Shortlisted, after signing confidentiality terms"],
    ["Selected", "Operating assets and technology", app?.stage === "Handover", "Selected, after signatures"],
  ];
  return (
    <Panel title="What you can see" aside="More opens as you move forward">
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 0 }}>
        {layers.map(([name, what, open, how], i) => (
          <li key={name} style={{ display: "grid", gridTemplateColumns: "28px minmax(0, 1fr) auto", gap: 12, padding: "10px 0", borderTop: i ? `1px solid ${INK.line}` : "none", alignItems: "start" }}>
            <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 12, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700, background: open ? BRAND.birch : "#ECEAE6", color: open ? "#FFFFFF" : INK.muted }}>{i + 1}</span>
            <div><div style={{ fontWeight: 600, fontSize: 14, color: INK.ink }}>{name}</div><div style={{ ...TYPE.meta, fontWeight: 400, color: INK.body }}>{what}</div>{!open && <div style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Opens with: {how}</div>}</div>
            {open ? <Tag tone="good">Open to you</Tag> : <Tag tone="muted">Locked</Tag>}
          </li>
        ))}
      </ol>
      {(member || app) ? (
        <div style={{ display: "grid", gap: 8, borderTop: `1px solid ${INK.line}`, paddingTop: 12 }}>
          <strong style={{ ...TYPE.small, color: INK.ink }}>What is not yet proven</strong>
          <ul style={{ margin: 0, paddingLeft: 18, ...TYPE.small, color: INK.body }}>{(v.evidenceGaps || []).map((g) => <li key={g}>{g}</li>)}</ul>
          <div style={{ ...TYPE.small, color: INK.body }}>Founders are assessed on {(v.criteria || []).join(", ").toLowerCase()}. After pre-vetting, two independent reviewers score a practical task ({RUBRIC.map((x) => x[1].toLowerCase()).join(", ")}), then a panel decides. No payment buys selection.</div>
        </div>
      ) : null}
    </Panel>
  );
}

function VenturePage({ v, user, founder, fit, apps, setApps, saved, toggleSave, onBack, onAssess, goProfile }) {
  const member = isMember(user.plan);
  const fs = founderScore(founder);
  const level = founder.submitted ? LEVEL_OF(fs.total, founder.committee, fs.status) : "Not started";
  const app = apps[v.id];
  const r = ventureFit(v, fit, founder);
  const [viewing, setViewing] = useState("");
  const [demo, setDemo] = useState(false);
  const blocked = fs.status === "blocked" || founder.committee === "veto";
  const canApply = member && founder.submitted && !blocked;
  useEffect(() => { window.scrollTo?.(0, 0); }, [v.id]);
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <button type="button" onClick={onBack} style={{ ...ui.quiet, justifySelf: "start" }}>Back to all ventures</button>
      <section style={{ ...ui.card, overflow: "hidden" }}>
        <VentureCover v={v} height={200} />
        <div style={{ padding: "24px 28px", display: "grid", gap: 14 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Tag tone="good">Open for founders</Tag><Plain>{VENTURE_TYPES[v.type].label}</Plain><Plain>{v.sector}</Plain><Plain>{v.place}</Plain>{app && <Tag tone="dark">{app.stage}</Tag>}</div>
          <h1 style={{ ...TYPE.h1, fontSize: 34, margin: 0, color: INK.ink }}>{v.name}</h1>
          <p style={{ ...TYPE.body, fontSize: 17, margin: 0, color: INK.body, maxWidth: 720 }}>{v.oneLiner}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" onClick={() => document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" })} style={ui.primary}>Apply to lead this venture</button>
            <button type="button" onClick={onAssess} style={ui.button}>{r ? "Change my fit answers" : "Assess my fit"}</button>
            <button type="button" aria-pressed={saved} onClick={toggleSave} style={ui.button}>{saved ? "Saved" : "Save"}</button>
          </div>
        </div>
      </section>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 20, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 20, gridColumn: "span 2", minWidth: 0 }} className="big-ventures-main">
          <Panel title="The opportunity">
            <p style={{ ...TYPE.body, margin: 0, color: INK.body }}>{v.problem}</p>
            <Facts rows={[["What BIG has built", v.stage], ["Funding", v.funding]]} />
          </Panel>
          <Panel title="The founder role">
            <p style={{ ...TYPE.body, margin: 0, color: INK.body }}>{v.role}</p>
            <Facts rows={[["Commitment", v.commitment], ["Practical task if shortlisted", v.task]]} />
          </Panel>
          <Panel title="What BIG brings and the terms">
            <p style={{ ...TYPE.body, margin: 0, color: INK.body }}>BIG contributes the research, the business package, the MVP and ongoing support through BIG Marketplace and Growth Suite. The founder leads the company.</p>
            <Facts rows={[["Indicative terms", `${v.equity} Proposal for testing; subject to legal review.`], ["Timeline", `${v.timeline}. Applications close ${v.closes}.`], ["Contact", v.owner]]} />
          </Panel>
          <Layers v={v} user={user} app={app} />
          <Panel title="Materials" aside="View-only and watermarked with your name and the date; views are logged">
            <div>{(v.files || []).map(([name, lvl]) => <FileRow key={name} name={name} level={lvl} plan={user.plan} app={app} viewer={setViewing} />)}</div>
            {viewing && (
              <div style={{ position: "relative", border: `1px solid ${INK.line}`, borderRadius: 10, height: 180, overflow: "hidden", background: INK.warm }}>
                <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", transform: "rotate(-18deg)", fontSize: 18, fontWeight: 700, color: "rgba(55,44,39,0.14)", whiteSpace: "nowrap" }}>{user.name || "Your name"}, {new Date().toLocaleDateString("en-ZA")}, view only</div>
                <div style={{ position: "relative", padding: 16, ...TYPE.small, color: INK.body }}><strong style={{ color: INK.ink }}>{viewing}</strong><br />The file opens here from secure storage once BIG uploads it. Downloads are switched off and this view is logged.<br /><button type="button" onClick={() => setViewing("")} style={{ ...ui.button, marginTop: 8 }}>Close viewer</button></div>
              </div>
            )}
            {member && <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><button type="button" onClick={() => setDemo(true)} style={ui.button}>{demo ? "Demo requested" : "Book a guided demo"}</button>{demo && <span role="status" style={{ ...TYPE.meta, color: STATUS.good }}>BIG will send you the next demo and question session date.</span>}</div>}
          </Panel>
          <Panel id="apply" title="Apply to lead this venture" aside="No application fee">
            {app ? (
              <div style={{ display: "grid", gap: 10 }}>
                <Pipeline current={app.stage} />
                <div style={{ ...TYPE.small, color: INK.body }}>Applied {app.date}. BIG aims to decide within 10 working days of closing. Other applicants are never shown to you. If you cancel your BIG plan, you can still finish this application.</div>
                {app.stage === "Shortlisted" && !app.nda && <button type="button" onClick={() => setApps({ ...apps, [v.id]: { ...app, nda: true } })} style={{ ...ui.primary, justifySelf: "start" }}>Sign the confidentiality terms to open the shortlist materials</button>}
                <button type="button" onClick={() => { const n = { ...apps }; delete n[v.id]; setApps(n); }} style={{ ...ui.button, justifySelf: "start" }}>Withdraw (access to materials ends)</button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", ...TYPE.small, color: INK.body }}>Your founder BIG Score: <Tag tone={founder.submitted ? (fs.status === "blocked" ? "bad" : fs.status === "review" ? "warn" : "info") : "muted"}>{founder.submitted ? `${fs.total}, ${level}` : "Not started"}</Tag></div>
                <ul style={{ margin: 0, paddingLeft: 18, ...TYPE.small, color: INK.body }}>
                  <li>{founder.submitted ? "Founder profile submitted." : <>Complete your founder profile first. <button type="button" onClick={goProfile} style={{ ...ui.quiet, fontSize: 13 }}>Go to my founder profile</button></>}</li>
                  <li>{member ? `You are on ${planLabel(user.plan)}, which lets you apply.` : `Applying needs any paid BIG plan (${planLabel("Verified")} or above). Exploring, your fit and your founder profile stay free. Paying more earns no points and never buys selection.`}</li>
                  {blocked && <li style={{ color: STATUS.bad }}>A check result means you cannot apply. Contact BIG if you think this is wrong.</li>}
                </ul>
                <button type="button" disabled={!canApply} onClick={() => setApps({ ...apps, [v.id]: { stage: "Applied", date: new Date().toLocaleDateString("en-ZA"), nda: false } })} style={{ ...ui.primary, justifySelf: "start", opacity: canApply ? 1 : 0.45 }}>Apply for {v.name}</button>
              </div>
            )}
          </Panel>
        </div>
        <aside style={{ display: "grid", gap: 20, minWidth: 0 }} aria-label="Your fit and readiness">
          <FitPanel v={v} r={r} onAssess={onAssess} />
          <Readiness v={v} />
          <Panel title="Key facts"><Facts rows={[["Where", v.place], ["Founder", v.founderType], ["Commitment", v.commitment], ["Capital", v.capital], ["Applications close", v.closes], ["Package version", v.version]]} /></Panel>
        </aside>
      </div>
    </div>
  );
}

// ---------- applications ----------
const PIPELINE = [
  ["Applied", "Submitted"],
  ["Shortlisted", "Shortlisted"],
  ["Practical task and reviews", "Task and reviews"],
  ["Panel decision", "Panel decision"],
  ["Terms and signatures (reserved)", "Terms and signatures"],
  ["Handover", "Activation"],
];
function Pipeline({ current, before = [] }) {
  const at = STAGES.indexOf(current);
  const steps = [...before.map(([l, done]) => [l, done ? "done" : "todo"]), ...PIPELINE.map(([k, l], i) => [l, at < 0 ? "todo" : i < at ? "done" : i === at ? "now" : "todo"])];
  return (
    <ol aria-label="Application progress" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: `repeat(${steps.length}, minmax(70px, 1fr))`, gap: 4, overflowX: "auto" }}>
      {steps.map(([l, st]) => (
        <li key={l} aria-current={st === "now" ? "step" : undefined} style={{ display: "grid", gap: 6 }}>
          <span aria-hidden="true" style={{ height: 6, borderRadius: 3, background: st === "done" ? STATUS.good : st === "now" ? BRAND.birch : "#E7E4DF" }} />
          <span style={{ ...TYPE.meta, fontWeight: st === "now" ? 700 : 500, color: st === "todo" ? INK.muted : INK.ink }}>{l}</span>
        </li>
      ))}
    </ol>
  );
}

function Applications({ apps, founder, fit, saved, onOpen, goDiscover }) {
  const fs = founderScore(founder);
  const before = [["Explore", saved.length > 0 || Object.keys(apps).length > 0], ["Profile", founder.submitted], ["Fit", !!fit.done], ["Checks", founder.submitted && fs.status === "complete"]];
  const ids = Object.keys(apps);
  if (!ids.length) return (
    <div style={{ display: "grid", gap: 20 }}>
      <Panel title="Your journey to a venture">
        <p style={{ ...TYPE.body, margin: 0, color: INK.body }}>Applications show here with where they stand, what happens next and when to expect feedback. These are the steps; the first four are yours to complete at your own pace.</p>
        <Pipeline current="" before={before} />
        <ol style={{ margin: 0, paddingLeft: 20, ...TYPE.small, color: INK.body, display: "grid", gap: 4 }}>
          <li>Explore ventures and save the ones you like.</li>
          <li>Complete your founder profile, free for everyone.</li>
          <li>Check your fit for each venture.</li>
          <li>Identity and reference checks run with your consent.</li>
          <li>Apply with any paid BIG plan. Two independent reviewers and a panel select the founder.</li>
        </ol>
        <button type="button" onClick={goDiscover} style={{ ...ui.primary, justifySelf: "start" }}>Discover ventures</button>
      </Panel>
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {ids.map((id) => { const v = VENTURES.find((y) => y.id === id); const a = apps[id]; if (!v) return null; const next = a.stage === "Applied" ? ["BIG reviews applications after closing", `Feedback by about 10 working days after ${v.closes}`] : a.stage === "Shortlisted" ? [a.nda ? "Complete the practical task" : "Sign the confidentiality terms", "You"] : ["BIG is reviewing", "BIG Opportunities lead"]; return (
        <Panel key={id} title={v.name} aside={`Applied ${a.date}`}>
          <Pipeline current={a.stage} before={before} />
          <Facts rows={[["Next action", next[0]], ["With", next[1]]]} />
          <button type="button" onClick={() => onOpen(id)} style={{ ...ui.button, justifySelf: "start" }}>Open the venture</button>
        </Panel>
      ); })}
    </div>
  );
}

// ---------- my ventures ----------
const LAUNCH = [
  ["Selection and agreements", "Confirm the approved terms and your access"],
  ["Company establishment", "Create a new company or link one, with legal approval"],
  ["Business credibility", "Compliance documents and the business BIG Score"],
  ["Growth Suite set-up", "Review and approve the operating baseline from the venture pack"],
  ["Mobilisation", "Capital, customers, people and suppliers through BIG Marketplace"],
  ["Operational launch", "Run, measure and improve in Growth Suite"],
];
function MyVentures({ goDiscover }) {
  return (
    <Panel title="Your ventures">
      <p style={{ ...TYPE.body, margin: 0, color: INK.body }}>Once you are selected and the agreements are signed, your venture moves here and becomes your workspace. Selection is the start, not the end: these are the steps from agreement to a running business.</p>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        {LAUNCH.map(([t, d], i) => <li key={t} style={{ borderTop: `3px solid ${i === 0 ? BRAND.oldCopper : INK.line}`, paddingTop: 10 }}><div style={{ ...TYPE.meta, color: INK.muted }}>Step {i + 1}</div><div style={{ fontWeight: 600, fontSize: 15, color: INK.ink }}>{t}</div><div style={{ ...TYPE.meta, fontWeight: 400, color: INK.body }}>{d}</div></li>)}
      </ol>
      <button type="button" onClick={goDiscover} style={{ ...ui.primary, justifySelf: "start" }}>Discover ventures</button>
    </Panel>
  );
}

// ---------- founder profile ----------
function FounderProfile({ founder, setFounder, fit, onFit }) {
  const fs = founderScore(founder);
  const level = founder.submitted ? LEVEL_OF(fs.total, founder.committee, fs.status) : "Not started";
  const set = (k, v) => setFounder({ ...founder, [k]: v });
  const statusLine = { complete: "Checks complete", provisional: "Provisional until your checks finish", review: "A check finding is with a BIG reviewer", blocked: "A check result stops applications" }[fs.status];
  const actions = [...fs.parts].sort((a, b) => a.pts / a.max - b.pts / b.max).filter((p) => p.pts < p.max).slice(0, 3);
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20 }}>
        <Panel title="Founder BIG Score" aside="Free for everyone">
          <div style={{ display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap" }}>
            <span style={{ ...TYPE.display, color: INK.ink }}>{fs.total}<span style={{ fontSize: 16, color: INK.muted, fontWeight: 500 }}> / 100</span></span>
            <Tag tone={level === "Not started" ? "muted" : fs.status === "blocked" ? "bad" : fs.status === "review" || level === "Awaiting committee" ? "warn" : "good"}>{level}</Tag>
          </div>
          <div style={{ ...TYPE.small, color: INK.body }}>{founder.submitted ? `${statusLine}.` : "Not submitted yet."} The score belongs to you, not to a company. It gets you onto shortlists; for each venture, two reviewers and a panel make the selection.</div>
          <div style={{ display: "grid", gap: 6 }}>
            {fs.parts.map((p) => <div key={p.k} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 90px 44px", gap: 8, alignItems: "center" }}><span style={{ ...TYPE.meta, color: INK.body }}>{p.label}</span><span style={{ height: 6, background: "#ECEAE6", borderRadius: 3, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(p.pts / p.max) * 100}%`, background: BRAND.oldCopper }} /></span><span style={{ ...TYPE.meta, color: INK.ink, textAlign: "right" }}>{p.pts}/{p.max}</span></div>)}
          </div>
        </Panel>
        <Panel title="Improve your score" aside="Most points first">
          {actions.length ? <ol style={{ margin: 0, paddingLeft: 18, ...TYPE.small, color: INK.body, display: "grid", gap: 6 }}>{actions.map((p) => <li key={p.k}><strong style={{ color: INK.ink }}>{p.label}:</strong> {p.note.startsWith("Evidence") ? "raise your rating with a stronger example" : "add a specific example with a result, and attach proof in My Documents"} (up to {p.max - p.pts} more points).</li>)}</ol> : <div style={{ ...TYPE.small, color: INK.body }}>Every pillar has full marks on your answers. Reviewers will check the evidence.</div>}
          <a href="/growth/improve-big-score" style={{ ...ui.button, justifySelf: "start" }}>Founder track in Improve my BIG Score</a>
          <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>Coming next: a guided assessment that imports your CV and documents and asks targeted questions.</div>
        </Panel>
      </div>
      <Panel title="Your fit answers" aside="Used for the indicative fit on each venture">
        {fit.done ? <Facts rows={[["Worked in", fit.workedIn.join(", ") || "None chosen"], ["Wants to build in", fit.interests.join(", ") || "None chosen"], ["Strengths", fit.areas.join(", ") || "None chosen"], ["Availability", fit.availability], ["Based in", `${fit.province}${fit.relocate ? ", would relocate" : ""}`]]} /> : <div style={{ ...TYPE.small, color: INK.body }}>Not answered yet.</div>}
        <button type="button" onClick={onFit} style={{ ...ui.button, justifySelf: "start" }}>{fit.done ? "Change my answers" : "Answer the fit questions"}</button>
      </Panel>
      <Panel title="About you">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
          <label style={{ ...ui.label, gridColumn: "1 / -1" }}>Background: roles, sectors and what you achieved<textarea rows={3} value={founder.background} onChange={(e) => set("background", e.target.value)} style={ui.field} /></label>
          <label style={ui.label}>Sectors you want to build in<input value={founder.sectors} onChange={(e) => set("sectors", e.target.value)} style={ui.field} /></label>
          <label style={ui.label}>Availability<select value={founder.availability} onChange={(e) => set("availability", e.target.value)} style={ui.field}><option>Full time</option><option>Full time within 3 months</option><option>Part time</option></select></label>
          <label style={ui.label}>Capital you could bring (recorded, never scored)<input value={founder.capital} onChange={(e) => set("capital", e.target.value)} style={ui.field} placeholder="Optional" /></label>
        </div>
      </Panel>
      <Panel title="Six pillars" aside="Rate yourself 0 to 5 and give an example; short or missing evidence caps the rating">
        {PILLARS.map(([k, label, max, ask]) => { const part = fs.parts.find((x) => x.k === k); return (
          <div key={k} style={{ borderTop: `1px solid ${INK.line}`, paddingTop: 12, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong style={{ color: INK.ink, fontSize: 14 }}>{label} <span style={{ color: INK.muted, fontWeight: 500 }}>({max} points)</span></strong><span style={{ ...TYPE.meta, color: INK.muted }}>{part.pts} of {max}. {part.note}</span></div>
            <div style={{ ...TYPE.meta, fontWeight: 400, color: INK.body }}>{ask}</div>
            <div style={{ display: "grid", gridTemplateColumns: "130px minmax(0, 1fr)", gap: 10 }}>
              <select aria-label={`${label}: self-rating`} value={founder.ratings[k] ?? ""} onChange={(e) => set("ratings", { ...founder.ratings, [k]: Number(e.target.value) })} style={ui.field}><option value="">Rate</option>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} of 5</option>)}</select>
              <textarea aria-label={`${label}: evidence`} rows={2} value={founder.evidence[k] || ""} onChange={(e) => set("evidence", { ...founder.evidence, [k]: e.target.value })} style={ui.field} placeholder="A specific example with a result. Attach proof in My Documents." />
            </div>
          </div>
        ); })}
      </Panel>
      <Panel title="Checks" aside="Only with your consent">
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", ...TYPE.small, color: INK.body }}><input type="checkbox" checked={founder.consent} onChange={(e) => set("consent", e.target.checked)} style={{ marginTop: 3 }} />I consent to BIG checking my identity and contacting two references, for founder vetting only, under POPIA.</label>
        <div>
          {CHECKS.map(([k, l]) => { const live = CHECKS_LIVE[k]; const st = fs.states[k]; const [word, tone] = live ? (st === "pending" && founder.consent && founder.submitted ? ["In progress", "muted"] : CHECK_STATES[st]) : ["Switched off until legal review", "muted"]; return (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: `1px solid ${INK.line}`, ...TYPE.small }}><span style={{ color: live ? INK.ink : INK.muted }}>{l}</span><Tag tone={tone}>{word}</Tag></div>
          ); })}
        </div>
        <div style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>No check caps your score. A pending check makes it provisional, a check that could not run is retried, a finding goes to a BIG reviewer, and only a disqualifying finding stops applications. Results come from the check providers in the backend round.</div>
      </Panel>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" disabled={!founder.consent || !founder.background.trim()} onClick={() => set("submitted", true)} style={{ ...ui.primary, opacity: founder.consent && founder.background.trim() ? 1 : 0.45 }}>{founder.submitted ? "Update my submission" : "Submit for pre-vetting"}</button>
        {founder.submitted && <span role="status" style={{ ...TYPE.small, color: STATUS.good, fontWeight: 600 }}>Submitted. The committee reviews automated scores weekly.</span>}
      </div>
    </div>
  );
}

// ---------- Idea Lab ----------
function IdeaLab() {
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section style={{ ...ui.card, padding: "28px 28px", display: "grid", gap: 16, background: INK.warm, borderColor: "transparent" }}>
        <h2 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Great ideas deserve to become great businesses.</h2>
        <p style={{ ...TYPE.body, margin: 0, color: INK.body, maxWidth: 640 }}>Bring your idea; together we can assess what it could become. Before any work starts, you see who can view it, what you keep and how you can take part.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 14 }}>
          {Object.entries(ROUTES).map(([k, r]) => (
            <div key={k} style={{ ...ui.card, padding: 18, display: "grid", gap: 8, alignContent: "start", borderTop: `3px solid ${k === "run" ? ACCENTS.teal : ACCENTS.violet}` }}>
              <h3 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{k === "run" ? "I want to build my business" : r.label}</h3>
              <p style={{ ...TYPE.small, margin: 0, color: INK.body }}>{r.intent}</p>
              <a href={`/ideas/new?route=${k}`} style={{ ...ui.primary, justifySelf: "start" }}>{k === "run" ? "Start with my idea" : "Find a founder"}</a>
            </div>
          ))}
        </div>
      </section>
      <MyIdeas embedded />
    </div>
  );
}

// ---------- page ----------
const TABS = [["discover", "Discover ventures"], ["profile", "My founder profile"], ["apps", "My applications"], ["mine", "My ventures"], ["ideas", "Idea Lab"]];

export default function VenturesPage() {
  const user = useUser();
  const [founder, setFounder] = useFounder();
  const [apps, setApps] = useMyApplications();
  const [fit, setFit] = useFit();
  const [saved, setSaved] = useSaved();
  const [interest, setInterest] = useInterest();
  const [tab, setTab] = useState("discover");
  const [open, setOpen] = useState(null);
  const [quizOnPage, setQuizOnPage] = useState(false);
  const v = open && VENTURES.find((x) => x.id === open && x.status === "open");
  const go = (t) => { setOpen(null); setQuizOnPage(false); setTab(t); };
  const openVenture = (id) => { setOpen(id); setTab("discover"); setQuizOnPage(false); };
  return (
    <div className="big-kit" style={{ display: "grid", gap: 20, minWidth: 0, fontFamily: FONT.body, color: INK.body }}>
      <style>{KIT_CSS}{`@media (max-width: 900px) { .big-ventures-main { grid-column: auto !important; } } @media (max-width: 520px) { .big-ventures-hero h1 { font-size: 30px !important; } }`}</style>
      <div role="tablist" aria-label="BIG Ventures" style={{ display: "flex", gap: 4, flexWrap: "wrap", borderBottom: `1px solid ${INK.line}` }}>
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} style={{ border: "none", background: "none", padding: "12px 16px", fontFamily: FONT.body, fontSize: 15, fontWeight: 600, cursor: "pointer", color: tab === k ? INK.ink : INK.muted, borderBottom: `3px solid ${tab === k ? BRAND.oldCopper : "transparent"}`, marginBottom: -1 }}>
            {l}{k === "apps" && Object.keys(apps).length ? ` (${Object.keys(apps).length})` : ""}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={TABS.find((t) => t[0] === tab)[1]}>
        {tab === "discover" && (v ? (
          <>
            {quizOnPage && <div style={{ marginBottom: 20 }}><FitQuiz fit={fit} setFit={setFit} onDone={() => setQuizOnPage(false)} /></div>}
            <VenturePage v={v} user={user} founder={founder} fit={fit} apps={apps} setApps={setApps} saved={saved.includes(v.id)} toggleSave={() => setSaved(saved.includes(v.id) ? saved.filter((x) => x !== v.id) : [...saved, v.id])} onBack={() => setOpen(null)} onAssess={() => { setQuizOnPage(true); setTimeout(() => document.getElementById("fit-quiz")?.scrollIntoView({ behavior: "smooth" }), 50); }} goProfile={() => go("profile")} />
          </>
        ) : (
          <Discover fit={fit} setFit={setFit} founder={founder} apps={apps} saved={saved} setSaved={setSaved} interest={interest} setInterest={setInterest} onOpen={openVenture} goIdeas={() => go("ideas")} />
        ))}
        {tab === "profile" && (quizOnPage ? <FitQuiz fit={fit} setFit={setFit} onDone={() => setQuizOnPage(false)} /> : <FounderProfile founder={founder} setFounder={setFounder} fit={fit} onFit={() => setQuizOnPage(true)} />)}
        {tab === "apps" && <Applications apps={apps} founder={founder} fit={fit} saved={saved} onOpen={openVenture} goDiscover={() => go("discover")} />}
        {tab === "mine" && <MyVentures goDiscover={() => go("discover")} />}
        {tab === "ideas" && <IdeaLab />}
      </div>
    </div>
  );
}
