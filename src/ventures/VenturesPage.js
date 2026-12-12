/**
 * My Opportunities → BIG Ventures. The catalogue (detail by SME plan), the founder BIG Score, the Venture Pass and
 * the founder's applications. See ventures.js for the agreed rules.
 */
import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebaseConfig";
import { planLabel } from "../config/subscriptionsConfig";
import {
  VENTURES, VENTURE_TYPES, LEVELS, planRank, PASS_PRICE, PILLARS, CHECKS, LEVEL_OF, founderScore, sectorFit, STAGES,
  useFounder, usePass, useMyApplications,
} from "./ventures";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", line: "#D7CCC8", cream: "#F5F2F0", shale: "#4E342E", good: "#2E7D32", goodSoft: "#E8F5E9", warn: "#B26A00", warnSoft: "#FFF4E0", bad: "#B23B2E", badSoft: "#FBE9E7", plum: "#6A4C93" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink, width: "100%", boxSizing: "border-box" };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const Card = ({ title, aside, children }) => <section style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, background: "#fff" }}>{title && <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}><strong style={{ color: C.ink, fontSize: 15 }}>{title}</strong>{aside && <span style={{ fontSize: 12, color: C.muted }}>{aside}</span>}</div>}{children}</section>;
const Locked = ({ children }) => <div style={{ fontSize: 13, color: C.muted, background: C.cream, borderRadius: 10, padding: "8px 12px" }}>{children}</div>;
const LEVEL_PILL = { Proven: [C.good, C.goodSoft], Ready: [C.good, C.goodSoft], Emerging: [C.warn, C.warnSoft], "Awaiting committee": [C.warn, C.warnSoft], "Not approved": [C.bad, C.badSoft], "Not started": [C.muted, "#F2F2F2"] };

function useUser() {
  const [u, setU] = useState({ plan: "Free", name: "" });
  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try { const s = await getDoc(doc(db, "users", user.uid)); const d = s.exists() ? s.data() : {}; setU({ plan: d.currentSubscription?.plan || "Free", name: d.fullName || d.name || user.email || "" }); } catch { /* keep defaults */ }
  }), []);
  return u;
}

function PassPanel({ pass, setPass }) {
  return (
    <Card title="Venture Pass" aside="Separate from your SME plan">
      {pass.active ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", fontSize: 13, color: C.body }}>
          <Pill fg={C.good} bg={C.goodSoft}>Active ({pass.cycle})</Pill>
          <span>You can apply, open the walkthroughs and model summaries, and get a scored result with feedback.</span>
          <button onClick={() => setPass({ ...pass, active: false })} style={btn}>Cancel (applications in progress carry on)</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8, fontSize: 13, color: C.body }}>
          <div>Scout as many ventures as you like. The pass lets you apply, see the MVP walkthrough, model summary and screening rubric, and get BIG's help preparing your application. There is no fee when a deal is signed: BIG earns through equity agreed for that venture.</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <strong style={{ color: C.ink }}>R{PASS_PRICE.monthly} a month or R{PASS_PRICE.annual.toLocaleString("en-ZA")} a year</strong><span style={{ fontSize: 12, color: C.muted }}>Placeholder price. Payments open after legal review.</span>
          </div>
          <label style={{ display: "flex", gap: 6, alignItems: "flex-start" }}><input type="checkbox" checked={pass.accepted} onChange={(e) => setPass({ ...pass, accepted: e.target.checked })} />I will keep venture materials confidential and not use them outside BIG Ventures. Every view is logged and watermarked with my name.</label>
          <div style={{ display: "flex", gap: 8 }}>
            {["monthly", "annual"].map((c) => <button key={c} disabled={!pass.accepted} onClick={() => setPass({ ...pass, active: true, cycle: c })} style={{ ...dark, opacity: pass.accepted ? 1 : 0.45 }}>Start {c} pass (preview, no charge)</button>)}
          </div>
        </div>
      )}
    </Card>
  );
}

function FileRow({ name, level, plan, pass, app, viewer }) {
  const rank = planRank(plan);
  const open = level === "Standard" ? rank >= 2 : level === "Premium" ? rank >= 3 : level === "pass" ? pass.active : level === "shortlist" ? app && ["Shortlisted", "Interview and case", "Due diligence (30-day reservation)", "Offer and terms", "Launched"].includes(app.stage) && app.nda : level === "selected" ? app?.stage === "Launched" : false;
  const why = level === "Standard" ? `With the ${planLabel("Standard")} plan` : level === "Premium" ? `With the ${planLabel("Premium")} plan` : level === "pass" ? "With a Venture Pass" : level === "shortlist" ? "When shortlisted, after signing the NDA" : "When selected, at handover";
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${C.line}`, fontSize: 13 }}>
      <span style={{ color: C.ink }}>{name}<span style={{ display: "block", fontSize: 11, color: C.muted }}>{why}</span></span>
      {open ? <button onClick={() => viewer(name)} style={btn}>View (watermarked)</button> : <Pill fg={C.muted} bg="#F2F2F2">Locked</Pill>}
    </div>
  );
}

function VentureDetail({ v, plan, pass, founder, apps, setApps, onClose, userName }) {
  const rank = planRank(plan);
  const fs = founderScore(founder);
  const level = founder.submitted ? LEVEL_OF(fs.total, founder.committee) : "Not started";
  const app = apps[v.id];
  const [viewing, setViewing] = useState("");
  const canApply = pass.active && founder.submitted && founder.committee !== "veto";
  const row = (k, val) => <div style={{ display: "grid", gridTemplateColumns: "140px minmax(0, 1fr)", gap: 8, fontSize: 13, padding: "4px 0" }}><span style={{ color: C.muted }}>{k}</span><span style={{ color: C.ink }}>{val}</span></div>;
  return (
    <div role="dialog" aria-modal="true" aria-label={v.name} onKeyDown={(e) => e.key === "Escape" && onClose()} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(30,20,15,0.45)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(780px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22, boxSizing: "border-box", display: "grid", gap: 12, alignContent: "start" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div><div style={{ display: "flex", gap: 6, marginBottom: 6 }}><Pill fg="#fff" bg={C.plum}>{VENTURE_TYPES[v.type].label}</Pill><Pill>{v.sector}</Pill><Pill>{v.version}</Pill></div><h2 style={{ margin: 0, fontSize: 22, color: C.ink }}>{v.name}</h2><div style={{ fontSize: 14, color: C.body, marginTop: 4 }}>{v.oneLiner}</div></div>
          <button autoFocus onClick={onClose} style={{ ...btn, alignSelf: "start" }}>Close</button>
        </div>
        <Card title="Summary" aside={`Everyone sees this. You are on ${planLabel(plan)}.`}>
          {row("Problem", v.problem)}{row("Where", v.place)}{row("Founder role", v.role)}{row("Stage", v.stage)}{row("Commitment", v.commitment)}{row("Funding", v.funding)}{row("Equity", v.equity)}{row("Timeline", `${v.timeline}. Closes ${v.closes}.`)}
        </Card>
        <Card title="Evidence gaps and selection criteria" aside={`${planLabel("Verified")} and above`}>
          {rank >= 1 ? <><ul style={{ margin: "0 0 8px", paddingLeft: 18, fontSize: 13, color: C.body }}>{v.evidenceGaps.map((g) => <li key={g}>{g}</li>)}</ul><div style={{ fontSize: 13, color: C.body }}>Founders are assessed on: {v.criteria.join(", ")}. Paying more earns no points.</div></> : <Locked>The evidence gaps and selection criteria show from the {planLabel("Verified")} plan.</Locked>}
        </Card>
        <Card title="Materials" aside="Each opens view-only, watermarked with your name and the date; views are logged">
          {v.files.map(([name, level]) => <FileRow key={name} name={name} level={level} plan={plan} pass={pass} app={app} viewer={setViewing} />)}
          {viewing && (
            <div style={{ position: "relative", marginTop: 10, border: `1px solid ${C.line}`, borderRadius: 10, height: 180, overflow: "hidden", background: C.cream }}>
              <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", transform: "rotate(-18deg)", fontSize: 18, fontWeight: 800, color: "rgba(78,52,46,0.15)", whiteSpace: "nowrap" }}>{userName || "Your name"} · {new Date().toLocaleDateString("en-ZA")} · view only</div>
              <div style={{ position: "relative", padding: 14, fontSize: 13, color: C.body }}><strong style={{ color: C.ink }}>{viewing}</strong><br />The file opens here from secure storage once BIG uploads it. Downloads are switched off; this view is logged.<br /><button onClick={() => setViewing("")} style={{ ...btn, marginTop: 8 }}>Close viewer</button></div>
            </div>
          )}
        </Card>
        <Card title="Apply" aside="Venture Pass plus a founder BIG Score">
          {app ? (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{STAGES.map((s) => { const i = STAGES.indexOf(s), at = STAGES.indexOf(app.stage); return <Pill key={s} fg={i <= at ? "#fff" : C.muted} bg={i < at ? C.good : i === at ? C.shale : "#F2F2F2"}>{s}</Pill>; })}</div>
              <div style={{ fontSize: 13, color: C.body }}>Applied {app.date}. BIG targets a decision within 10 working days of closing. Other applicants are never shown to you.</div>
              {app.stage === "Shortlisted" && !app.nda && <button onClick={() => setApps({ ...apps, [v.id]: { ...app, nda: true } })} style={{ ...dark, justifySelf: "start" }}>Sign the NDA to open the shortlist materials</button>}
              <button onClick={() => { const n = { ...apps }; delete n[v.id]; setApps(n); }} style={{ ...btn, justifySelf: "start" }}>Withdraw (access to materials ends)</button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8, fontSize: 13, color: C.body }}>
              <div>Your founder BIG Score: <Pill fg={(LEVEL_PILL[level] || LEVEL_PILL["Not started"])[0]} bg={(LEVEL_PILL[level] || LEVEL_PILL["Not started"])[1]}>{founder.submitted ? `${fs.total} · ${level}` : "Not started"}</Pill></div>
              {!founder.submitted && <Locked>Complete your founder BIG Score first (the "My founder score" tab). BIG pre-vets founders before any venture.</Locked>}
              {!pass.active && <Locked>Applying needs a Venture Pass.</Locked>}
              <button disabled={!canApply} onClick={() => setApps({ ...apps, [v.id]: { stage: "Applied", date: new Date().toLocaleDateString("en-ZA"), nda: false } })} style={{ ...dark, justifySelf: "start", opacity: canApply ? 1 : 0.45 }}>Apply for {v.name}</button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function FounderScoreTab({ founder, setFounder }) {
  const fs = founderScore(founder);
  const level = founder.submitted ? LEVEL_OF(fs.total, founder.committee) : "Not started";
  const set = (k, v) => setFounder({ ...founder, [k]: v });
  const fit = sectorFit(founder);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Your founder BIG Score" aside="Free for everyone. Scored automatically; a BIG committee approves or vetoes.">
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: C.ink }}>{fs.total}<span style={{ fontSize: 16, color: C.muted }}> / 100</span></div>
          <Pill fg={(LEVEL_PILL[level] || LEVEL_PILL["Not started"])[0]} bg={(LEVEL_PILL[level] || LEVEL_PILL["Not started"])[1]}>{level}</Pill>
          <span style={{ fontSize: 13, color: C.body }}>{fit.length ? `Sector fit: ${fit.join(", ")}` : "Sector fit appears as you add evidence."}</span>
        </div>
        <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Levels: Emerging under 65, Ready 65 to 79, Proven 80 and above, once the committee approves. Capital you could bring is recorded but never scored.</div>
      </Card>
      <Card title="About you">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
          <label style={{ fontSize: 12, color: C.muted, fontWeight: 600, display: "grid", gap: 4, gridColumn: "1 / -1" }}>Background: roles, sectors and what you achieved<textarea rows={3} value={founder.background} onChange={(e) => set("background", e.target.value)} style={fld} /></label>
          <label style={{ fontSize: 12, color: C.muted, fontWeight: 600, display: "grid", gap: 4 }}>Sectors you want to build in<input value={founder.sectors} onChange={(e) => set("sectors", e.target.value)} style={fld} /></label>
          <label style={{ fontSize: 12, color: C.muted, fontWeight: 600, display: "grid", gap: 4 }}>Availability<select value={founder.availability} onChange={(e) => set("availability", e.target.value)} style={fld}><option>Full time</option><option>Full time within 3 months</option><option>Part time</option></select></label>
          <label style={{ fontSize: 12, color: C.muted, fontWeight: 600, display: "grid", gap: 4 }}>Capital you could bring (not scored)<input value={founder.capital} onChange={(e) => set("capital", e.target.value)} style={fld} placeholder="Optional" /></label>
        </div>
      </Card>
      <Card title="Six pillars" aside="Rate yourself 0 to 5 and give evidence; short or missing evidence caps the rating">
        {PILLARS.map(([k, label, max, ask]) => { const part = fs.parts.find((x) => x.k === k); return (
          <div key={k} style={{ borderBottom: `1px solid ${C.line}`, padding: "8px 0", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong style={{ color: C.ink, fontSize: 13 }}>{label} <span style={{ color: C.muted, fontWeight: 500 }}>({max} points)</span></strong><span style={{ fontSize: 12, color: C.muted }}>{part.pts} of {max} · {part.note}</span></div>
            <div style={{ fontSize: 12, color: C.muted }}>{ask}</div>
            <div style={{ display: "grid", gridTemplateColumns: "120px minmax(0, 1fr)", gap: 8 }}>
              <select aria-label={`${label}: self-rating`} value={founder.ratings[k] ?? ""} onChange={(e) => set("ratings", { ...founder.ratings, [k]: Number(e.target.value) })} style={fld}><option value="">Rate</option>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} of 5</option>)}</select>
              <textarea aria-label={`${label}: evidence`} rows={2} value={founder.evidence[k] || ""} onChange={(e) => set("evidence", { ...founder.evidence, [k]: e.target.value })} style={fld} placeholder="A specific example with a result. Upload proof in My Documents." />
            </div>
          </div>
        ); })}
      </Card>
      <Card title="Checks" aside="Run with your consent, like the business BIG Score checks">
        <label style={{ display: "flex", gap: 6, alignItems: "flex-start", fontSize: 13, color: C.body, marginBottom: 8 }}><input type="checkbox" checked={founder.consent} onChange={(e) => set("consent", e.target.checked)} />I consent to BIG checking my identity, credit record and criminal record, and contacting two references. My information is used only for founder vetting, under POPIA.</label>
        {CHECKS.map(([k, l]) => { const st = founder.checks[k] || (founder.consent && founder.submitted ? "in progress" : "not started"); return <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 13, borderBottom: `1px solid ${C.line}` }}><span style={{ color: C.ink }}>{l}</span><Pill fg={st === "passed" ? C.good : st === "failed" ? C.bad : C.muted} bg={st === "passed" ? C.goodSoft : st === "failed" ? C.badSoft : "#F2F2F2"}>{st}</Pill></div>; })}
        <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>A failed check holds the score at 40 or below until the committee reviews it. Results come from the check providers in the backend round.</div>
      </Card>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button disabled={!founder.consent || !founder.background.trim()} onClick={() => set("submitted", true)} style={{ ...dark, opacity: founder.consent && founder.background.trim() ? 1 : 0.45 }}>{founder.submitted ? "Update my submission" : "Submit for pre-vetting"}</button>
        <a href="/growth/improve-big-score" style={btn}>Improve my BIG Score: founder track</a>
        {founder.submitted && <span role="status" style={{ fontSize: 13, color: C.good, fontWeight: 600 }}>Submitted. The committee reviews automated scores weekly.</span>}
      </div>
    </div>
  );
}

export default function VenturesPage() {
  const user = useUser();
  const [founder, setFounder] = useFounder();
  const [pass, setPass] = usePass();
  const [apps, setApps] = useMyApplications();
  const [tab, setTab] = useState("catalogue");
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ sector: "all", province: "all", type: "all" });
  const live = VENTURES.filter((v) => (f.sector === "all" || v.sector === f.sector) && (f.province === "all" || v.province === f.province) && (f.type === "all" || v.type === f.type));
  const fs = founderScore(founder);
  const level = founder.submitted ? LEVEL_OF(fs.total, founder.committee) : "Not started";
  const fit = sectorFit(founder);
  const v = open && VENTURES.find((x) => x.id === open);
  return (
    <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
      <p style={{ margin: 0, fontSize: 14, color: C.body }}>Ventures BIG has designed and built to MVP, looking for founders to run them. Get pre-vetted with a founder BIG Score, scout the ventures, and apply with a Venture Pass. BIG takes an agreed equity stake and supports the venture through the platform.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {[["Open ventures", VENTURES.filter((x) => x.status === "open").length], ["Your founder score", founder.submitted ? `${fs.total} · ${level}` : "Not started"], ["Venture Pass", pass.active ? "Active" : "Not active"], ["Your applications", Object.keys(apps).length]].map(([l, n]) => <div key={l} style={{ flex: "1 1 150px", boxSizing: "border-box", border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 14px" }}><div style={{ fontSize: 20, fontWeight: 800, color: C.ink }}>{n}</div><div style={{ fontSize: 12, color: C.muted }}>{l}</div></div>)}
      </div>
      <div role="tablist" aria-label="BIG Ventures" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["catalogue", "Ventures"], ["score", "My founder score"], ["apps", "My applications"], ["pass", "Venture Pass"]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={tab === k ? dark : btn}>{l}</button>)}
      </div>

      {tab === "catalogue" && <>
        <div role="group" aria-label="Filters" style={{ display: "flex", gap: 8, flexWrap: "wrap", background: C.cream, borderRadius: 12, padding: "10px 12px" }}>
          <select aria-label="Sector" value={f.sector} onChange={(e) => setF({ ...f, sector: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">All sectors</option>{[...new Set(VENTURES.map((x) => x.sector))].map((s) => <option key={s}>{s}</option>)}</select>
          <select aria-label="Province" value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">All provinces</option>{[...new Set(VENTURES.map((x) => x.province))].map((s) => <option key={s}>{s}</option>)}</select>
          <select aria-label="Venture type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">All venture types</option>{Object.entries(VENTURE_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}{t.live ? "" : " (coming)"}</option>)}</select>
        </div>
        <div style={{ fontSize: 12, color: C.muted }}>You are on {planLabel(user.plan)}. {LEVELS.find((l) => l[0] === user.plan)?.[1] || LEVELS[0][1]}.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
          {live.map((x) => (
            <article key={x.id} style={{ border: `1px solid ${C.line}`, borderTop: `5px solid ${x.status === "open" ? C.plum : C.line}`, borderRadius: 12, padding: 14, display: "grid", gap: 8, alignContent: "start", background: x.status === "open" ? "#fff" : C.cream }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill>{x.sector}</Pill>{x.status === "open" ? <Pill fg={C.good} bg={C.goodSoft}>Open for founders</Pill> : <Pill fg={C.muted} bg="#F2F2F2">Coming soon</Pill>}{fit.includes(x.sector) && <Pill fg="#fff" bg={C.plum}>Fits your profile</Pill>}{apps[x.id] && <Pill fg="#fff" bg={C.shale}>{apps[x.id].stage}</Pill>}</div>
              <strong style={{ fontSize: 17, color: C.ink }}>{x.name}</strong>
              <div style={{ fontSize: 13, color: C.body }}>{x.oneLiner}</div>
              <div style={{ fontSize: 12, color: C.muted }}>{x.place}</div>
              <div style={{ fontSize: 12, color: C.body }}><strong style={{ color: C.ink }}>Founder role:</strong> {x.role}</div>
              {x.status === "open" ? <button onClick={() => setOpen(x.id)} style={{ ...dark, justifySelf: "start" }} aria-label={`View ${x.name}`}>View venture</button> : <span style={{ fontSize: 12, color: C.muted }}>{x.stage}</span>}
            </article>
          ))}
        </div>
        <div style={{ fontSize: 12, color: C.muted }}>Coming later: co-founder matching, equity stakes (including B-BBEE transactions), acquisitions and co-investment. These need legal review before they open.</div>
      </>}
      {tab === "score" && <FounderScoreTab founder={founder} setFounder={setFounder} />}
      {tab === "apps" && (Object.keys(apps).length ? (
        <div style={{ display: "grid", gap: 8 }}>{Object.entries(apps).map(([id, a]) => { const x = VENTURES.find((y) => y.id === id); return <Card key={id} title={x.name} aside={`Applied ${a.date}`}><div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{STAGES.map((s) => { const i = STAGES.indexOf(s), at = STAGES.indexOf(a.stage); return <Pill key={s} fg={i <= at ? "#fff" : C.muted} bg={i < at ? C.good : i === at ? C.shale : "#F2F2F2"}>{s}</Pill>; })}</div><button onClick={() => setOpen(id)} style={{ ...btn, marginTop: 8 }}>Open</button></Card>; })}</div>
      ) : <Locked>No applications yet. Complete your founder BIG Score, then apply from a venture with a Venture Pass.</Locked>)}
      {tab === "pass" && <PassPanel pass={pass} setPass={setPass} />}
      {v && <VentureDetail v={v} plan={user.plan} pass={pass} founder={founder} apps={apps} setApps={setApps} userName={user.name} onClose={() => setOpen(null)} />}
    </div>
  );
}
