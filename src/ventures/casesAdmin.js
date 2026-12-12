/**
 * BIG Opportunities admin: Idea Bank intake, the case register with gates 0 to 7, the localisation matrix and the
 * board report. Rules in cases.js. Front-end round: sample data, kept in this browser.
 */
import React, { useEffect, useState } from "react";
import { SOURCES, sourceLabel, GATES, CRITERIA, scoreCase, band, OUTCOMES, outcomeLabel, EQUITY_STAGES, useCases, PRODUCTS, quadrant, gateAdvice } from "./cases";
import { useIdeas, ROUTES, compLabel, stamp } from "./ideas";
import { SAMPLE_PORTFOLIO } from "./ventures";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", line: "#D7CCC8", cream: "#F5F2F0", shale: "#4E342E", good: "#2E7D32", goodSoft: "#E8F5E9", warn: "#B26A00", warnSoft: "#FFF4E0", bad: "#B23B2E", badSoft: "#FBE9E7", plum: "#6A4C93", teal: "#00796B" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "5px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink, boxSizing: "border-box" };
const th = { textAlign: "left", fontSize: 12, color: C.muted, fontWeight: 700, padding: "8px 10px", borderBottom: `2px solid ${C.line}` };
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.body, verticalAlign: "top" };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const Card = ({ title, aside, children }) => <section style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, background: "#fff" }}>{title && <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}><strong style={{ color: C.ink, fontSize: 15 }}>{title}</strong>{aside && <span style={{ fontSize: 12, color: C.muted }}>{aside}</span>}</div>}{children}</section>;
const TONE = { good: [C.good, C.goodSoft], warn: [C.warn, C.warnSoft], bad: [C.bad, C.badSoft] };
const STATUS = { active: ["Active", C.good, C.goodSoft], hold: ["On hold", C.warn, C.warnSoft], declined: ["Declined", C.bad, C.badSoft], routed: ["Routed", C.teal, "#E0F2F1"], released: ["Released", C.plum, "#EDE7F6"] };
const R = (n) => `R${Math.round(n || 0).toLocaleString("en-ZA")}`;
const today = () => new Date().toISOString().slice(0, 10);
const words = (t) => new Set((t || "").toLowerCase().match(/[a-z]{5,}/g) || []);
const similar = (a, b) => { const x = words(a), y = words(b); let n = 0; x.forEach((w) => y.has(w) && n++); return n >= 2; };

// ---------- BIG Ideas intake (Gate 0) and listings ----------
const note = (idea, text) => [...(idea.timeline || []), { date: stamp(), who: "BIG", text }];
export function Intake({ goCase }) {
  const [ideas, setIdeas] = useIdeas();
  const [cases, setCases] = useCases();
  const [act, setAct] = useState(null);
  const waiting = ideas.filter((x) => ["received", "question"].includes(x.status));
  const upd = (ref, patch, text) => setIdeas(ideas.map((x) => (x.ref === ref ? { ...x, ...patch, timeline: text ? note(x, text) : x.timeline } : x)));
  const register = (idea) => {
    const id = `OPP-${String(12 + cases.length).padStart(4, "0")}`;
    const c = { id, title: idea.title, source: "idea", route: idea.route, ideaRef: idea.ref, contributor: idea.guest ? `Guest (${idea.ref})` : `${idea.consent?.displayName || "Registered contributor"} (${idea.ref})`, gate: 1, status: "active", outcome: "", summary: idea.problem, ratings: {}, evidence: {}, owner: "Screening analyst", nextTest: "Identify the user, payer, current alternative and reason to change", due: "", maxSpend: 3000, spent: 0, funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 }, log: [{ date: stamp(), gate: 0, decision: "Registered", by: "Intake coordinator", reason: `From ${idea.ref} (${ROUTES[idea.route].label}); assessment permission and authority recorded on version ${idea.version || 1}${idea.route === "run" ? "; founder role reserved for the contributor" : idea.consent?.mandate ? "; match mandate given" : "; no match mandate yet"}` }], links: [], conflicts: [], contributorPrefs: { reward: !!idea.reward }, ...(idea.route === "search" ? { terms: { documented: false, comp: idea.comp, status: idea.reward ? "Requested" : "None requested" }, contributions: [{ who: idea.consent?.displayName || idea.ref, share: "Originator", date: idea.date }] } : {}) };
    setCases([...cases, c]); upd(idea.ref, { status: "in_review", stage: 1, caseId: id, nextAction: "Screening", actionOwner: "BIG screening analyst" }, `Registered for screening as ${id}`); goCase(id);
  };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ fontSize: 13, color: C.body }}>New BIG Ideas submissions. Similar cases are flagged automatically; a person decides whether to link them, and linked records keep separate owners. A cluster of complaints is a reason to investigate, not proof that anyone will pay. Disputes go on hold.</div>
      {waiting.length === 0 && <div style={{ fontSize: 13, color: C.muted }}>No ideas waiting.</div>}
      {waiting.map((x) => { const like = cases.filter((c) => similar(`${x.title} ${x.problem}`, `${c.title} ${c.summary}`)); const missing = [!x.consent?.assess && "assessment permission", !x.consent?.authority && "authority to submit"].filter(Boolean); return (
        <Card key={x.ref} title={`${x.ref}: ${x.title}`} aside={`${x.date} · ${x.guest ? "Guest" : "Verified account"}${x.status === "question" ? " · waiting for an answer" : ""}`}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}><Pill fg="#fff" bg={x.route === "run" ? C.teal : C.plum}>{ROUTES[x.route].label}</Pill>{x.route === "search" && <Pill>{compLabel(x.comp)}</Pill>}{x.route === "search" && <Pill>{x.consent?.mandate ? "Match mandate given" : "No match mandate"}</Pill>}{x.teaser?.state === "requested" && <Pill>Listing requested</Pill>}{like.map((c) => <Pill key={c.id} fg={C.plum} bg="#EDE7F6">Possibly similar: {c.id}</Pill>)}{missing.map((m) => <Pill key={m} fg={C.bad} bg={C.badSoft}>Missing {m}</Pill>)}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 6, fontSize: 13, color: C.body }}>
            <span><strong>Problem:</strong> {x.problem}</span><span><strong>Affected:</strong> {x.customer}</span><span><strong>Today:</strong> {x.workaround}</span><span><strong>Solution:</strong> {x.solution}</span>{x.restrictions && <span><strong>Restrictions:</strong> {x.restrictions}</span>}{x.contributors && <span><strong>Other contributors:</strong> {x.contributors}</span>}
          </div>
          {x.question && <div style={{ fontSize: 13, color: C.warn, marginTop: 6 }}>Asked: {x.question}</div>}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            <button disabled={missing.length > 0} onClick={() => register(x)} style={{ ...dark, opacity: missing.length ? 0.45 : 1 }}>Register as a case</button>
            {like.map((c) => <button key={c.id} onClick={() => { upd(x.ref, { status: "in_review", stage: c.gate, caseId: c.id, nextAction: "Reviewed with a related case", actionOwner: "BIG" }, `Linked to a related case (${c.id}); your ownership is kept separate`); setCases(cases.map((y) => (y.id === c.id ? { ...y, contributions: [...(y.contributions || []), { who: x.consent?.displayName || x.ref, share: "Related submission", date: x.date }], log: [...y.log, { date: stamp(), gate: y.gate, decision: "Idea linked", by: "Intake coordinator", reason: `${x.ref} linked without combining owners` }] } : y))); }} style={btn}>Link to {c.id}</button>)}
            <button onClick={() => setAct({ ref: x.ref, kind: "question", text: "" })} style={btn}>Ask a question</button>
            <button onClick={() => setAct({ ref: x.ref, kind: "decline", text: "", resubmit: "" })} style={btn}>Decline</button>
          </div>
          {act?.ref === x.ref && (
            <form onSubmit={(e) => { e.preventDefault(); if (!act.text.trim()) return; if (act.kind === "question") upd(x.ref, { status: "question", question: act.text, nextAction: "Answer BIG's question", actionOwner: "You" }, `Question: ${act.text}`); else upd(x.ref, { status: "declined", nextAction: "Resubmit with new evidence if you wish", actionOwner: "You" }, `Not taken forward: ${act.text}. ${act.resubmit}`); setAct(null); }} style={{ display: "grid", gap: 6, marginTop: 8, background: C.cream, borderRadius: 10, padding: 10 }}>
              <input aria-label={act.kind === "question" ? "Question" : "Reason"} value={act.text} onChange={(e) => setAct({ ...act, text: e.target.value })} style={fld} placeholder={act.kind === "question" ? "What do you need to know?" : "Reason (shown to the contributor)"} />
              {act.kind === "decline" && <input aria-label="How to resubmit" value={act.resubmit} onChange={(e) => setAct({ ...act, resubmit: e.target.value })} style={fld} placeholder="What new evidence would reopen it?" />}
              <div style={{ display: "flex", gap: 6 }}><button type="submit" style={dark}>{act.kind === "question" ? "Send question" : "Decline with reason"}</button><button type="button" onClick={() => setAct(null)} style={btn}>Cancel</button></div>
            </form>
          )}
        </Card>
      ); })}
    </div>
  );
}

const CHECKS_LISTING = ["No confidential or employer information", "No ownership flags or disputes", "No contact details or customer names"];
export function Listings() {
  const [ideas, setIdeas] = useIdeas();
  const [ticks, setTicks] = useState({});
  const [why, setWhy] = useState({});
  const queue = ideas.filter((x) => ["requested", "revision"].includes(x.teaser?.state));
  const decide = (x, approve) => setIdeas(ideas.map((y) => {
    if (y.ref !== x.ref) return y;
    const p = y.teaser.pending || { title: y.teaser.title, summary: y.teaser.summary };
    const teaser = approve ? { ...y.teaser, state: "approved", title: p.title, summary: p.summary, pending: null } : { ...y.teaser, state: y.teaser.state === "revision" ? "approved" : "none", pending: null };
    return { ...y, teaser, timeline: [...y.timeline, { date: stamp(), who: "BIG", text: approve ? "Teaser approved and published" : `Teaser not approved: ${why[x.ref] || "see guidance"}` }] };
  }));
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ fontSize: 13, color: C.body }}>Only the approved short title and summary are published, with the contributor's opt-in display name. Unpublishing hides a teaser at once.</div>
      {!queue.length && <div style={{ fontSize: 13, color: C.muted }}>No listings waiting.</div>}
      {queue.map((x) => { const p = x.teaser.pending || x.teaser; const t = ticks[x.ref] || []; const all = CHECKS_LISTING.every((c) => t.includes(c)); return (
        <Card key={x.ref} title={`${x.ref}: ${x.teaser.state === "revision" ? "teaser edit" : "new listing"}`} aside={x.consent?.attribution === "name" ? `Credit: ${x.consent.displayName}` : "Credit: anonymous"}>
          <div style={{ border: `1px dashed ${C.muted}`, borderRadius: 8, padding: 10, fontSize: 13, color: C.body, marginBottom: 8 }}><strong style={{ color: C.ink }}>{p.title}</strong><br />{p.summary}</div>
          {CHECKS_LISTING.map((c) => <label key={c} style={{ display: "flex", gap: 8, fontSize: 13, color: C.body }}><input type="checkbox" checked={t.includes(c)} onChange={(e) => setTicks({ ...ticks, [x.ref]: e.target.checked ? [...t, c] : t.filter((y) => y !== c) })} />{c}</label>)}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}><button disabled={!all} onClick={() => decide(x, true)} style={{ ...dark, opacity: all ? 1 : 0.45 }}>Approve and publish</button><input aria-label={`Reason for ${x.ref}`} value={why[x.ref] || ""} onChange={(e) => setWhy({ ...why, [x.ref]: e.target.value })} style={fld} placeholder="Reason if not approved" /><button disabled={!(why[x.ref] || "").trim()} onClick={() => decide(x, false)} style={btn}>Do not approve</button></div>
        </Card>
      ); })}
    </div>
  );
}

// ---------- Case detail ----------
function Decision({ c, save }) {
  const g = GATES[c.gate];
  const ticks = c.checks?.[c.gate] || [];
  const allTicked = g.need.every((n) => ticks.includes(n));
  const funded = ["Signed scope", "Approved budget"].includes(c.funding?.status);
  const [ideas, setIdeas] = useIdeas();
  const idea = c.ideaRef && ideas.find((x) => x.ref === c.ideaRef);
  // Route rules from the BIG Ideas brief.
  const routeRules = [
    c.gate >= 2 && c.route === "run" && [idea?.founderFit === "confirmed", "BIG has confirmed the contributor as the founder"],
    c.gate === 4 && c.route === "run" && [(idea?.proposal?.status || c.proposal?.status) === "accepted", "The founder has accepted a support proposal"],
    c.gate === 4 && c.route === "search" && [!!c.terms?.documented, "Contributor terms are documented"],
    c.gate === 5 && c.route === "search" && [!!idea?.consent?.mandate, "The contributor's match mandate is valid"],
    c.gate === 6 && c.route === "run" && [ticks.includes("Original founder accepted"), "The original founder confirmed acceptance"],
    c.gate >= 4 && (idea?.status === "disputed" || c.dispute) && [false, "No unresolved ownership dispute"],
  ].filter(Boolean);
  const routeBlock = routeRules.filter(([ok]) => !ok).map(([, l]) => l);
  const [f, setF] = useState({ kind: "advance", reason: "", owner: GATES[Math.min(c.gate + 1, 7)].owner, nextTest: "", due: "", maxSpend: "", outcome: c.outcome || "venture", fact: "", who: "", review: "", resubmit: "" });
  const gate4Block = c.gate === 4 && f.kind === "advance" && (!allTicked || !funded);
  const missing = (f.kind === "advance" && (!f.nextTest.trim() || !f.due || !f.maxSpend)) || (f.kind === "hold" && (!f.fact.trim() || !f.who.trim() || !f.review)) || (f.kind === "decline" && !f.resubmit.trim());
  const ok = f.reason.trim() && !missing && !gate4Block && !(f.kind === "advance" && routeBlock.length) && c.status !== "declined";
  const tellIdea = (patch, text) => idea && setIdeas(ideas.map((x) => (x.ref === idea.ref ? { ...x, ...patch, timeline: [...x.timeline, { date: today(), who: "BIG", text }] } : x)));
  const apply = (e) => {
    e.preventDefault(); if (!ok) return;
    const entry = { date: today(), gate: c.gate, by: g.owner, reason: f.reason };
    if (f.kind === "advance") {
      const routed = c.gate === 3 && f.outcome !== "venture";
      const link = c.gate === 5 && c.route === "search" ? c.opportunityLink || { key: `${c.id}:release`, version: "1.0", status: "Draft opportunity", created: today() } : c.opportunityLink;
      const next = routed ? 3 : Math.min(c.gate + 1, 7);
      save({ ...c, gate: next, status: routed ? (f.outcome === "closed" ? "declined" : "routed") : c.gate === 5 ? "released" : "active", outcome: c.gate === 3 ? f.outcome : c.outcome, owner: f.owner, nextTest: f.nextTest, due: f.due, maxSpend: Number(f.maxSpend), hold: null, opportunityLink: link, log: [...c.log, { ...entry, decision: routed ? `Routed: ${outcomeLabel(f.outcome)}` : c.gate === 5 ? (c.route === "search" ? `Package released; draft opportunity ${link.key} (one per release)` : "Package released privately to the founder") : `Advanced to gate ${c.gate + 1}` }] });
      tellIdea({ stage: next, status: c.gate === 5 ? "released" : "in_review", nextAction: f.nextTest, actionOwner: f.owner, reviewDate: f.due }, routed ? `Routed to ${outcomeLabel(f.outcome).toLowerCase()}. Reason: ${f.public || f.reason}` : `Moved to ${GATES[next].short}. Reason: ${f.public || f.reason}`);
    } else if (f.kind === "hold") { save({ ...c, status: "hold", hold: { fact: f.fact, who: f.who, review: f.review }, log: [...c.log, { ...entry, decision: "Hold" }] }); tellIdea({ status: "hold", nextAction: f.fact, actionOwner: f.who, reviewDate: f.review }, `On hold until ${f.review}: ${f.public || f.fact}`); }
    else if (f.kind === "return") { save({ ...c, gate: Math.max(c.gate - 1, 0), status: "active", log: [...c.log, { ...entry, decision: "Returned for refinement" }] }); tellIdea({ stage: Math.max(c.gate - 1, 0) }, `Returned for refinement: ${f.public || f.reason}`); }
    else { save({ ...c, status: "declined", outcome: "closed", decline: { reason: f.reason, resubmit: f.resubmit }, log: [...c.log, { ...entry, decision: "Declined" }] }); tellIdea({ status: "declined", nextAction: "Resubmit with new evidence if you wish", actionOwner: "You" }, `Not taken forward: ${f.public || f.reason}. To resubmit: ${f.resubmit}`); }
  };
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Card title={`Gate ${g.n}: ${g.short}`} aside={`Decided by: ${g.owner}`}>
      <div style={{ fontSize: 13, color: C.body, marginBottom: 6 }}>Output: {g.out}{c.route && <> · Route: <strong>{ROUTES[c.route].label}</strong></>}</div>
      {routeRules.length > 0 && <div style={{ display: "grid", gap: 3, marginBottom: 8 }}>{routeRules.map(([okR, l]) => <span key={l} style={{ fontSize: 12, color: okR ? C.good : C.bad }}>{okR ? "Done" : "Not yet"}: {l}</span>)}</div>}
      <div role="group" aria-label="Evidence needed" style={{ display: "grid", gap: 4, marginBottom: 10 }}>
        {[...g.need, ...(c.gate === 6 && c.route === "run" ? ["Original founder accepted"] : [])].map((n) => <label key={n} style={{ display: "flex", gap: 8, fontSize: 13, color: C.body }}><input type="checkbox" checked={ticks.includes(n)} onChange={(e) => save({ ...c, checks: { ...(c.checks || {}), [c.gate]: e.target.checked ? [...ticks, n] : ticks.filter((t) => t !== n) } })} />{n}</label>)}
      </div>
      {c.status === "declined" ? <div style={{ fontSize: 13, color: C.bad }}>Declined: {c.decline?.reason}. Route to resubmit: {c.decline?.resubmit}</div> : (
        <form onSubmit={apply} style={{ display: "grid", gap: 8, background: C.cream, borderRadius: 10, padding: 10 }}>
          <div role="radiogroup" aria-label="Decision" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[["advance", c.gate === 3 ? "Recommend a route" : c.gate === 5 ? "Release the package" : "Advance"], ["hold", "Hold"], ["return", "Return for refinement"], ["decline", "Decline"]].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={f.kind === k} onClick={() => setF({ ...f, kind: k })} style={f.kind === k ? dark : btn}>{l}</button>)}
          </div>
          <input aria-label="Reason and evidence" value={f.reason} onChange={s("reason")} style={fld} placeholder="Reason, and the evidence it rests on (internal)" />
          {idea && <input aria-label="Reason shown to the contributor" value={f.public || ""} onChange={s("public")} style={fld} placeholder="Reason shown to the contributor (defaults to the reason above)" />}
          {f.kind === "advance" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 6 }}>
            {c.gate === 3 && <select aria-label="Route" value={f.outcome} onChange={s("outcome")} style={fld}>{OUTCOMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
            <input aria-label="Accountable owner" value={f.owner} onChange={s("owner")} style={fld} placeholder="Accountable owner" />
            <input aria-label="Next test" value={f.nextTest} onChange={s("nextTest")} style={fld} placeholder="Next test" />
            <input aria-label="Deadline" type="date" value={f.due} onChange={s("due")} style={fld} />
            <input aria-label="Maximum spend" type="number" min="0" value={f.maxSpend} onChange={s("maxSpend")} style={fld} placeholder="Maximum spend (R)" />
          </div>}
          {f.kind === "hold" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 6 }}>
            <input aria-label="Missing fact" value={f.fact} onChange={s("fact")} style={fld} placeholder="The specific missing fact" />
            <input aria-label="Person responsible" value={f.who} onChange={s("who")} style={fld} placeholder="Person responsible" />
            <input aria-label="Review date" type="date" value={f.review} onChange={s("review")} style={fld} />
          </div>}
          {f.kind === "decline" && <input aria-label="Route to resubmit" value={f.resubmit} onChange={s("resubmit")} style={fld} placeholder="What new evidence would let them resubmit?" />}
          {c.gate === 3 && f.kind === "advance" && f.outcome !== "venture" && <div style={{ fontSize: 12, color: C.teal }}>Only a new venture goes on to founder recruitment and an equity discussion. {f.outcome === "supplier" ? "This case goes to supplier matching." : f.outcome === "sme" ? "This case goes to the existing SME as a growth opportunity." : ""}</div>}
          {f.kind === "advance" && routeBlock.length > 0 && <div role="alert" style={{ fontSize: 12, color: C.bad }}>Needed first: {routeBlock.join("; ")}.</div>}
          {gate4Block && <div role="alert" style={{ fontSize: 12, color: C.bad }}>{!funded ? "Development needs a signed sponsor scope or an approved internal budget. " : ""}{!allTicked ? "Tick every minimum-evidence item before approving the package." : ""}</div>}
          <div><button type="submit" disabled={!ok} style={{ ...dark, opacity: ok ? 1 : 0.45 }}>Record decision</button></div>
        </form>
      )}
    </Card>
  );
}

function ScoreCard({ c, save }) {
  const sc = scoreCase(c); const [label, tone] = band(sc.total);
  return (
    <Card title="Opportunity score" aside="Ranks cases for research time; evidence decides spending">
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
        <div style={{ fontSize: 34, fontWeight: 800, color: C.ink }}>{sc.total}<span style={{ fontSize: 14, color: C.muted }}> / 100</span></div>
        <Pill fg={TONE[tone][0]} bg={TONE[tone][1]}>{label}</Pill>
        <span style={{ fontSize: 13, color: sc.coverage < 50 ? C.warn : C.body }}>Evidence coverage {sc.coverage}%{sc.unknown.length ? ` · not rated: ${sc.unknown.join(", ")}` : ""}</span>
      </div>
      {sc.total >= 70 && sc.coverage < 50 && <div style={{ fontSize: 12, color: C.warn, marginBottom: 8 }}>High score on thin evidence: keep the case where it is until a buyer confirms a requirement or an independent test supports demand.</div>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Criterion", "Weight", "Rating", "Evidence"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{CRITERIA.map(([k, l, w, q]) => (
          <tr key={k}>
            <td style={{ ...td, color: C.ink }}>{l}<div style={{ fontSize: 11, color: C.muted }}>{q}</div></td>
            <td style={td}>{w}%</td>
            <td style={td}><select aria-label={`${l} rating`} value={c.ratings?.[k] ?? ""} onChange={(e) => save({ ...c, ratings: { ...c.ratings, [k]: e.target.value === "" ? "" : Number(e.target.value) } })} style={fld}><option value="">Unknown</option>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></td>
            <td style={td}><input aria-label={`${l} evidence`} value={c.evidence?.[k] || ""} onChange={(e) => save({ ...c, evidence: { ...c.evidence, [k]: e.target.value } })} style={{ ...fld, width: "100%" }} placeholder="Source and date" /></td>
          </tr>
        ))}</tbody>
      </table>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>0 unsupported, 3 plausible with a documented test, 5 independently demonstrated. 85 and above: prioritise review; 70 to 84: feasibility queue; 55 to 69: targeted revision; 40 to 54: park; below 40: archive with a reason. Any override is recorded with its approver in the decision log.</div>
    </Card>
  );
}

function ProposalCard({ c, save }) {
  const [ideas, setIdeas] = useIdeas();
  const [q, setQ] = useState({ deliverables: c.proposal?.deliverables || "", price: c.proposal?.price || "", sponsor: c.proposal?.sponsor || 0 });
  const st = c.proposal?.status || "none";
  const send = (e) => {
    e.preventDefault(); if (!q.deliverables.trim() || !Number(q.price)) return;
    const proposal = { deliverables: q.deliverables, price: Number(q.price), sponsor: Number(q.sponsor || 0), status: "quoted" };
    save({ ...c, proposal, log: [...c.log, { date: today(), gate: c.gate, decision: "Support quote sent", by: "Commercial lead", reason: `${q.deliverables}: ${R(proposal.price)} less sponsor ${R(proposal.sponsor)}` }] });
    if (c.ideaRef) setIdeas(ideas.map((x) => (x.ref === c.ideaRef ? { ...x, proposal, nextAction: "Review BIG's quote", actionOwner: "You", timeline: [...x.timeline, { date: today(), who: "BIG", text: "Quote sent for your support request" }] } : x)));
  };
  const idea = ideas.find((x) => x.ref === c.ideaRef);
  const live = idea?.proposal?.status || st;
  return (
    <Card title="Support proposal (founder-led)" aside={`Status: ${live}`}>
      <div style={{ fontSize: 13, color: C.body, marginBottom: 8 }}>The contributor runs this business. They see the full price, any sponsor contribution and what is left for them before accepting. If they decline, nothing here can start founder recruitment or transfer the idea.</div>
      {live === "declined" && <div role="status" style={{ fontSize: 13, color: C.bad, marginBottom: 8 }}>Declined by the founder. Founder recruitment and commercial transfer are switched off for this case.</div>}
      <form onSubmit={send} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 6, alignItems: "end" }}>
        <input aria-label="Deliverables" value={q.deliverables} onChange={(e) => setQ({ ...q, deliverables: e.target.value })} style={fld} placeholder="Deliverables" />
        <input aria-label="Price" type="number" min="0" value={q.price} onChange={(e) => setQ({ ...q, price: e.target.value })} style={fld} placeholder="Price (R)" />
        <input aria-label="Sponsor contribution" type="number" min="0" value={q.sponsor} onChange={(e) => setQ({ ...q, sponsor: e.target.value })} style={fld} placeholder="Sponsor contribution (R)" />
        <button type="submit" disabled={live === "accepted"} style={dark}>{st === "none" ? "Send quote" : "Send revised quote"}</button>
      </form>
      <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Founder pays {R((Number(q.price) || 0) - (Number(q.sponsor) || 0))}. A negotiated BIG stake is a separate, optional proposal.</div>
    </Card>
  );
}

function FounderFitCard({ c, save }) {
  const [ideas, setIdeas] = useIdeas();
  const [why, setWhy] = useState("");
  const idea = ideas.find((x) => x.ref === c.ideaRef);
  if (!idea) return null;
  const fit = idea.founderFit || "pending";
  const tell = (patch, text, decision) => { setIdeas(ideas.map((x) => (x.ref === idea.ref ? { ...x, ...patch, timeline: [...x.timeline, { date: today(), who: "BIG", text }] } : x))); save({ ...c, log: [...c.log, { date: today(), gate: c.gate, decision, by: "Founder assessment panel", reason: why || text }] }); setWhy(""); };
  const LABEL = { pending: "Not assessed yet", confirmed: "Confirmed as founder", offered: "Another founder recommended: waiting for the contributor", switch_agreed: "Contributor agreed in writing: find another founder", switch_declined: "Contributor said no: work stopped" };
  return (
    <Card title="Founder assessment" aside={LABEL[fit]}>
      <div style={{ fontSize: 13, color: C.body, marginBottom: 8 }}>The contributor wants to run this idea. Assess them against what this idea needs (founder BIG Score plus a review). If someone else is better placed, recommend it with a reason: the switch happens only if the contributor agrees in writing, and they keep a stake. If they say no, work stops.</div>
      {fit === "pending" && <div style={{ display: "grid", gap: 6 }}>
        <input aria-label="Assessment reason" value={why} onChange={(e) => setWhy(e.target.value)} style={fld} placeholder="Reason, shown to the contributor" />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button disabled={!why.trim()} onClick={() => tell({ founderFit: "confirmed" }, `Confirmed as the founder for this idea. ${why}`, "Founder confirmed")} style={{ ...dark, opacity: why.trim() ? 1 : 0.45 }}>Confirm as founder</button>
          <button disabled={!why.trim()} onClick={() => tell({ founderFit: "offered", fitReason: why, nextAction: "Decide on BIG's recommendation", actionOwner: "You" }, "BIG recommends finding another founder. Your decision is needed.", "Another founder recommended")} style={{ ...btn, opacity: why.trim() ? 1 : 0.45 }}>Recommend another founder</button>
        </div>
      </div>}
      {fit === "switch_agreed" && c.route === "run" && <button onClick={() => save({ ...c, route: "search", terms: { documented: false, comp: idea.comp, status: "Requested" }, contributions: [{ who: idea.consent?.displayName || idea.ref, share: `Originator (${compLabel(idea.comp)})`, date: idea.date }], log: [...c.log, { date: today(), gate: c.gate, decision: "Route changed to founder search", by: "Opportunity lead", reason: "Contributor's written agreement on file; permissions re-reviewed" }] })} style={dark}>Move the case to founder search</button>}
      {fit === "switch_declined" && <div style={{ fontSize: 13, color: C.bad }}>Stop all work: no package, no recruitment. Close the case with this reason.</div>}
    </Card>
  );
}

function ContributorCard({ c, save }) {
  const [ev, setEv] = useState({ milestone: "", evidence: "", by: "" });
  const [pay, setPay] = useState({});
  const t = c.terms || { documented: false, comp: "", status: "Requested" };
  const events = c.rewardEvents || [];
  const set = (patch, text) => save({ ...c, terms: { ...t, ...patch }, log: text ? [...c.log, { date: today(), gate: c.gate, decision: text, by: "Opportunity lead", reason: "Contributor terms" }] : c.log });
  const addEvent = (e) => {
    e.preventDefault(); if (!ev.milestone.trim() || !ev.by.trim()) return;
    const key = `${c.id}:${ev.milestone.trim().toLowerCase()}`;
    if (events.find((x) => x.key === key)) return;
    save({ ...c, rewardEvents: [...events, { key, milestone: ev.milestone.trim(), evidence: ev.evidence, recordedBy: ev.by.trim(), status: "Earned", date: today() }] }); setEv({ milestone: "", evidence: "", by: "" });
  };
  const markPaid = (k) => { const p = pay[k] || {}; const x = events.find((y) => y.key === k); if (!p.approver?.trim() || !p.proof?.trim() || p.approver.trim() === x.recordedBy) return; save({ ...c, rewardEvents: events.map((y) => (y.key === k ? { ...y, status: "Issued", approver: p.approver.trim(), proof: p.proof.trim() } : y)) }); };
  return (
    <Card title="Contributor terms" aside="Preference first, then a written agreement. Nothing is awarded automatically.">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}><Pill>Preference: {compLabel(t.comp)}</Pill><Pill fg={t.documented ? C.good : C.warn} bg={t.documented ? C.goodSoft : C.warnSoft}>{t.documented ? "Terms documented" : "Terms not documented"}</Pill><Pill>Status: {t.status}</Pill></div>
      <div style={{ fontSize: 13, color: C.body, display: "grid", gap: 4 }}>
        <span><strong style={{ color: C.ink }}>Contribution register:</strong> {(c.contributions || []).map((x) => `${x.who} (${x.share}, ${x.date})`).join("; ") || "None recorded"}</span>
        <span><strong style={{ color: C.ink }}>Illustrative split, before investors or an option pool</strong> (the committee chooses per venture; never automatic): founder 88%, BIG 10%, idea contributor 2%; or, if BIG gives the 2% from its own share, founder 90%, BIG 8%, contributor 2%.</span>
        <span>The stake is earned when the founder signs and the venture is set up, and dilutes like other shares. {c.terms?.comp === "involved" ? "The contributor also wants to stay involved; agree the role with the founder." : ""}</span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <button onClick={() => set({ documented: !t.documented }, t.documented ? "Contributor terms marked not documented" : "Contributor terms documented")} style={btn}>{t.documented ? "Mark not documented" : "Record terms as documented"}</button>
        <select aria-label="Agreement status" value={t.status} onChange={(e) => set({ status: e.target.value }, `Contributor terms: ${e.target.value}`)} style={fld}>{["None requested", "Requested", "Agreed", "Earned", "Issued"].map((x) => <option key={x}>{x}</option>)}</select>
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.ink, marginTop: 10 }}>Stake milestones</div>
      {events.map((x) => <div key={x.key} style={{ fontSize: 13, color: C.body, padding: "4px 0", borderBottom: `1px solid ${C.line}`, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><strong style={{ color: C.ink }}>{x.milestone}</strong>{x.status} · recorded by {x.recordedBy}{x.status === "Issued" ? ` · approved by ${x.approver}` : <><input aria-label={`Second approver for ${x.milestone}`} value={pay[x.key]?.approver || ""} onChange={(e) => setPay({ ...pay, [x.key]: { ...pay[x.key], approver: e.target.value } })} style={{ ...fld, width: 150 }} placeholder="Second approver" /><input aria-label={`Evidence for ${x.milestone}`} value={pay[x.key]?.proof || ""} onChange={(e) => setPay({ ...pay, [x.key]: { ...pay[x.key], proof: e.target.value } })} style={{ ...fld, width: 170 }} placeholder="Evidence, for example the share register" /><button onClick={() => markPaid(x.key)} style={btn}>Record shares issued</button>{pay[x.key]?.approver?.trim() === x.recordedBy && <span style={{ fontSize: 12, color: C.bad }}>The approver must be a different person.</span>}</>}</div>)}
      <form onSubmit={addEvent} style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
        <input aria-label="Milestone" value={ev.milestone} onChange={(e) => setEv({ ...ev, milestone: e.target.value })} style={fld} placeholder="Agreed milestone, for example founder signs" />
        <input aria-label="Recorded by" value={ev.by} onChange={(e) => setEv({ ...ev, by: e.target.value })} style={{ ...fld, width: 140 }} placeholder="Recorded by" />
        <button type="submit" disabled={!t.documented || c.dispute} style={{ ...btn, opacity: t.documented && !c.dispute ? 1 : 0.45 }}>Record milestone reached</button>
      </form>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Each milestone can be recorded once, so retries never create a second award. A dispute blocks awards. Issuing shares needs evidence and a second approver. Live agreements stay off until BIG's advisers approve the contracting entity, wording and tax treatment.</div>
    </Card>
  );
}

function CaseDetail({ c, save, onClose }) {
  const [sp, setSp] = useState("");
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const [st, label, fg, bg] = [c.status, ...(STATUS[c.status] || STATUS.active)];
  return (
    <div role="dialog" aria-modal="true" aria-label={`${c.id} ${c.title}`} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(30,20,15,0.45)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "min(900px, 100%)", height: "100%", overflowY: "auto", background: C.cream, padding: 20, boxSizing: "border-box", display: "grid", gap: 12, alignContent: "start" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div><div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}><Pill>{c.id}</Pill><Pill>{sourceLabel(c.source)}</Pill><Pill fg={fg} bg={bg}>{label}</Pill>{c.outcome && <Pill fg={C.teal} bg="#E0F2F1">{outcomeLabel(c.outcome)}</Pill>}</div><h2 style={{ margin: 0, fontSize: 21, color: C.ink }}>{c.title}</h2><div style={{ fontSize: 13, color: C.body, marginTop: 4 }}>{c.summary} · Contributor: {c.contributor}</div></div>
          <button autoFocus onClick={onClose} style={{ ...btn, alignSelf: "start" }}>Close</button>
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{GATES.map((g) => <Pill key={g.n} fg={g.n <= c.gate ? "#fff" : C.muted} bg={g.n < c.gate ? C.good : g.n === c.gate ? C.shale : "#ECE7E4"}>{g.n} {g.short}</Pill>)}</div>
        {st === "hold" && c.hold && <div role="status" style={{ fontSize: 13, color: C.warn, background: C.warnSoft, borderRadius: 10, padding: "8px 12px" }}>On hold until {c.hold.review}: {c.hold.fact} ({c.hold.who})</div>}
        <Decision c={c} save={save} />
        <ScoreCard c={c} save={save} />
        <Card title="Spend and funding" aside="Track every rand against the case">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>{[["Spent to date", R(c.spent)], ["Maximum for this gate", R(c.maxSpend)], ["Funding", `${c.funding?.who} (${c.funding?.status})`], ["Invoiced", R(c.funding?.invoiced)], ["Collected", R(c.funding?.collected)]].map(([l, v]) => <div key={l} style={{ flex: "1 1 140px", border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px", background: "#fff" }}><div style={{ fontSize: 15, fontWeight: 800, color: l === "Spent to date" && c.spent > c.maxSpend ? C.bad : C.ink }}>{v}</div><div style={{ fontSize: 11, color: C.muted }}>{l}</div></div>)}</div>
          <form onSubmit={(e) => { e.preventDefault(); const n = Number(sp); if (!n) return; save({ ...c, spent: (c.spent || 0) + n, log: [...c.log, { date: today(), gate: c.gate, decision: `Spend recorded: ${R(n)}`, by: c.owner, reason: "Hours and costs against this gate" }] }); setSp(""); }} style={{ display: "flex", gap: 6 }}>
            <input aria-label="Add spend" type="number" min="0" value={sp} onChange={(e) => setSp(e.target.value)} style={fld} placeholder="Add spend (R)" /><button type="submit" style={btn}>Record</button>
          </form>
          {c.spent > c.maxSpend && c.maxSpend > 0 && <div role="alert" style={{ fontSize: 12, color: C.bad, marginTop: 6 }}>Over the gate's spending limit: stop work or record a decision that raises it.</div>}
          <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Cash counts only when collected. Work funded by a sponsor is never invoiced twice, and support promised for equity is never invoiced later.</div>
        </Card>
        {c.ideaRef && (c.route === "run" || c.contributions?.[0]?.share?.startsWith("Originator (")) && <FounderFitCard c={c} save={save} />}
        {c.route === "run" && <ProposalCard c={c} save={save} />}
        {c.route === "search" && <ContributorCard c={c} save={save} />}
        {c.opportunityLink && <Card title="Linked opportunity" aside="One per release"><div style={{ fontSize: 13, color: C.body }}>{c.opportunityLink.key} · package version {c.opportunityLink.version} · {c.opportunityLink.status} (created {c.opportunityLink.created}). Publishing it as a founder search needs a separate authorised publication in BIG Ventures.</div></Card>}
        {c.gate >= 4 && c.outcome === "venture" && c.route !== "run" && (
          <Card title="Proposed founder terms" aside="Proposal for testing. Needs legal review before anyone signs.">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>{EQUITY_STAGES.map(([m, p]) => <Pill key={m}>{m}: {p} points</Pill>)}<Pill fg={C.ink} bg="#fff">Ceiling: 10%</Pill></div>
            <div style={{ fontSize: 13, color: C.body }}>Each stage is earned only when BIG's delivery for that stage is accepted. Unearned stages expire. The founder sees what each point buys. Cash investment or full-time BIG staff need a separate proposal.</div>
            {c.terms && c.terms.comp !== "none" && <div style={{ fontSize: 13, color: C.body, marginTop: 6 }}>Idea contributor: {compLabel(c.terms.comp)}, shown separately from BIG's share.</div>}
          </Card>
        )}
        <Card title="Decision log" aside={`${c.log.length} entries`}>
          {[...c.log].reverse().map((l, i) => <div key={i} style={{ fontSize: 13, color: C.body, padding: "5px 0", borderBottom: `1px solid ${C.line}` }}><strong style={{ color: C.ink }}>{l.date} · Gate {l.gate} · {l.decision}</strong> · {l.by}<div>{l.reason}</div></div>)}
          {!!c.links?.length && <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Linked cases: {c.links.join(", ")}. Linked cases keep their own histories.</div>}
        </Card>
      </div>
    </div>
  );
}

// ---------- Case register ----------
export function Register({ openId, setOpenId }) {
  const [cases, setCases] = useCases();
  const [f, setF] = useState({ source: "all", gate: "all", status: "all" });
  const list = cases.filter((c) => (f.source === "all" || c.source === f.source) && (f.gate === "all" || String(c.gate) === f.gate) && (f.status === "all" || c.status === f.status));
  const open = cases.find((c) => c.id === openId);
  const save = (n) => setCases(cases.map((c) => (c.id === n.id ? n : c)));
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div role="group" aria-label="Case filters" style={{ display: "flex", gap: 8, flexWrap: "wrap", background: C.cream, borderRadius: 12, padding: "10px 12px" }}>
        <select aria-label="Source" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} style={fld}><option value="all">All sources</option>{SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Gate" value={f.gate} onChange={(e) => setF({ ...f, gate: e.target.value })} style={fld}><option value="all">All gates</option>{GATES.map((g) => <option key={g.n} value={String(g.n)}>Gate {g.n}: {g.short}</option>)}</select>
        <select aria-label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} style={fld}><option value="all">All statuses</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000, background: "#fff" }}>
          <thead><tr>{["Case", "Source", "Gate", "Score", "Owner and next test", "Due", "Spend", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{list.map((c) => { const sc = scoreCase(c); const [l, fg, bg] = STATUS[c.status] || STATUS.active; const late = c.due && c.due < today() && c.status === "active"; return (
            <tr key={c.id}>
              <td style={td}><button onClick={() => setOpenId(c.id)} style={{ background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: C.ink, fontWeight: 700, fontSize: 13 }}>{c.id}: {c.title}</button></td>
              <td style={td}>{sourceLabel(c.source)}</td>
              <td style={td}>{c.gate} {GATES[c.gate].short}</td>
              <td style={td}>{sc.total}<div style={{ fontSize: 11, color: C.muted }}>evidence {sc.coverage}%</div></td>
              <td style={td}>{c.owner}<div style={{ fontSize: 11, color: C.muted }}>{c.hold ? `Hold: ${c.hold.fact}` : c.decline ? `Declined: ${c.decline.reason}` : c.nextTest}</div></td>
              <td style={{ ...td, color: late ? C.bad : C.body }}>{c.hold?.review || c.due || "–"}</td>
              <td style={{ ...td, color: c.maxSpend && c.spent > c.maxSpend ? C.bad : C.body }}>{R(c.spent)}<div style={{ fontSize: 11, color: C.muted }}>limit {R(c.maxSpend)}</div></td>
              <td style={td}><Pill fg={fg} bg={bg}>{l}</Pill></td>
            </tr>
          ); })}{!list.length && <tr><td colSpan={8} style={{ ...td, color: C.muted }}>No cases match these filters.</td></tr>}</tbody>
        </table>
      </div>
      {open && <CaseDetail c={open} save={save} onClose={() => setOpenId(null)} />}
    </div>
  );
}

// ---------- Localisation matrix ----------
export function Localisation({ goCase }) {
  const [cases, setCases] = useCases();
  const [pick, setPick] = useState(PRODUCTS[0].id);
  const [share, setShare] = useState({ replace: 40, win: 5 });
  const p = PRODUCTS.find((x) => x.id === pick);
  const FUND = { strong: C.good, some: C.warn, none: C.muted };
  const W = 640, H = 380, pad = 44, x = (v) => pad + (v / 10) * (W - pad * 2), y = (v) => H - pad - (v / 10) * (H - pad * 2);
  const pool = (p.imports * share.replace) / 100, sales = (pool * share.win) / 100;
  const [action] = quadrant(p); const [advice, route] = gateAdvice(p);
  const existing = cases.find((c) => c.product === p.id);
  const openCase = () => {
    const id = `OPP-${String(12 + cases.length).padStart(4, "0")}`;
    setCases([...cases, { id, title: `Local supply: ${p.name}`, source: p.source, product: p.id, contributor: p.source === "prism" ? "BIG Prism analyst" : "BIG analyst", gate: route === "venture" ? 2 : 1, status: route === "supplier" || route === "closed" ? (route === "closed" ? "declined" : "routed") : "active", outcome: route === "supplier" ? "supplier" : route === "closed" ? "closed" : "", summary: `${p.why}. Imports R${p.imports}m a year (sample figures, ${p.age}).`, ratings: {}, evidence: {}, owner: route === "venture" ? "Research lead" : "Screening analyst", nextTest: route === "venture" ? "Buyer sample test and acceptance criteria" : route === "supplier" ? "Introduce the buyer to the local SMEs" : "", due: "", maxSpend: 5000, spent: 0, funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 }, log: [{ date: today(), gate: 0, decision: "Registered from the localisation matrix", by: "Intake coordinator", reason: advice }], links: [], conflicts: [] }]);
    goCase(id);
  };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ fontSize: 13, color: C.body }}>Five-year import and export averages by product, checked with buyers, producers and sector specialists. Higher means a more attractive market; further right means easier to make locally. Bubble size is annual imports; colour is funding alignment. A funding match is a lead to investigate, not a commitment. <strong>All figures here are sample figures.</strong></div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(260px, 2fr)", gap: 12 }}>
        <Card title="Localisation matrix">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Localisation matrix: market attractiveness against ease of localisation" style={{ width: "100%", height: "auto" }}>
            <rect x={x(5)} y={y(10)} width={x(10) - x(5)} height={y(5) - y(10)} fill={C.goodSoft} />
            <line x1={x(5)} x2={x(5)} y1={y(0)} y2={y(10)} stroke={C.line} /><line x1={x(0)} x2={x(10)} y1={y(5)} y2={y(5)} stroke={C.line} />
            <rect x={x(0)} y={y(10)} width={x(10) - x(0)} height={y(0) - y(10)} fill="none" stroke={C.line} />
            {[["Partner, licence or joint venture", 2.5, 9.6], ["Sample and buyer trial", 7.5, 9.6], ["Park", 2.5, 0.5], ["Existing SME line", 7.5, 0.5]].map(([t, a, b]) => <text key={t} x={x(a)} y={y(b)} textAnchor="middle" fontSize="12" fill={C.muted}>{t}</text>)}
            <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="12" fill={C.body}>Ease of localisation</text>
            <text x={12} y={H / 2} textAnchor="middle" fontSize="12" fill={C.body} transform={`rotate(-90 12 ${H / 2})`}>Market attractiveness</text>
            {PRODUCTS.map((q) => <g key={q.id} onClick={() => setPick(q.id)} style={{ cursor: "pointer" }}><circle cx={x(q.ease)} cy={y(q.attract)} r={6 + Math.sqrt(q.imports) * 0.9} fill={FUND[q.funding]} fillOpacity={q.id === pick ? 0.85 : 0.45} stroke={q.id === pick ? C.ink : "#fff"} strokeWidth={q.id === pick ? 2.5 : 1} /><text x={x(q.ease)} y={y(q.attract) + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={C.ink}>{q.name.split(" ")[0]}</text></g>)}
          </svg>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12, color: C.muted }}>{[["strong", "Strong funding alignment"], ["some", "Some"], ["none", "None"]].map(([k, l]) => <span key={k} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}><span style={{ width: 10, height: 10, borderRadius: 99, background: FUND[k] }} />{l}</span>)}</div>
        </Card>
        <Card title={p.name} aside={`${p.code} · evidence from ${p.age}`}>
          <label style={{ fontSize: 12, color: C.muted, display: "grid", gap: 4, marginBottom: 8 }}>Product<select aria-label="Product" value={pick} onChange={(e) => setPick(e.target.value)} style={fld}>{PRODUCTS.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</select></label>
          <div style={{ display: "grid", gap: 4, fontSize: 13, color: C.body }}>
            <span>Imports R{p.imports}m · exports R{p.exports}m · deficit R{p.imports - p.exports}m a year</span>
            <span>Source: {sourceLabel(p.source)}. {p.why}.</span>
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
              <label>Replaceable share of imports <input aria-label="Replaceable share" type="number" min="0" max="100" value={share.replace} onChange={(e) => setShare({ ...share, replace: Number(e.target.value) })} style={{ ...fld, width: 64 }} />%</label>
              <label>Share won <input aria-label="Share won" type="number" min="0" max="100" value={share.win} onChange={(e) => setShare({ ...share, win: Number(e.target.value) })} style={{ ...fld, width: 56 }} />%</label>
            </div>
            <span>Addressable pool R{pool.toFixed(0)}m; {share.win}% of it is <strong>R{sales.toFixed(1)}m</strong> in annual sales. Hypothetical: no order commitment.</span>
            <span style={{ marginTop: 6 }}><strong>Quadrant:</strong> {action}</span>
            <span style={{ color: route === "venture" ? C.good : route === "closed" ? C.bad : C.teal }}><strong>Gate advice:</strong> {advice}</span>
          </div>
          <div style={{ marginTop: 10 }}>{existing ? <button onClick={() => goCase(existing.id)} style={btn}>Open {existing.id}</button> : <button onClick={openCase} style={dark}>{route === "supplier" ? "Register and refer to supplier matching" : route === "closed" ? "Register as closed, with the reason" : "Register a case"}</button>}</div>
        </Card>
      </div>
    </div>
  );
}

// ---------- Board report ----------
export function Board() {
  const [cases] = useCases();
  const [ideas] = useIdeas();
  const by = (fn) => cases.reduce((m, c) => { const k = fn(c); m[k] = (m[k] || 0) + 1; return m; }, {});
  const bySource = by((c) => sourceLabel(c.source));
  const reached2 = cases.filter((c) => c.gate >= 2).length;
  const spendByGate = GATES.map((g) => [g.short, cases.filter((c) => c.gate === g.n).reduce((a, c) => a + (c.spent || 0), 0), cases.filter((c) => c.gate === g.n).length]);
  const inv = cases.reduce((a, c) => a + (c.funding?.invoiced || 0), 0), col = cases.reduce((a, c) => a + (c.funding?.collected || 0), 0), spent = cases.reduce((a, c) => a + (c.spent || 0), 0);
  const earned = SAMPLE_PORTFOLIO.reduce((a, p) => a + p.milestones.filter((m) => m[2] === "earned").reduce((b, m) => b + m[1], 0), 0);
  const max = Math.max(...spendByGate.map((x) => x[1]), 1);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{[["Ideas received", ideas.length], ["Cases", cases.length], ["Reached the demand test", `${reached2} of ${cases.length}`], ["Direct spend", R(spent)], ["Invoiced", R(inv)], ["Cash collected", R(col)], ["Equity earned (points)", earned], ["Cash from equity", R(0)]].map(([l, v]) => <div key={l} style={{ flex: "1 1 150px", border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 14px", background: "#fff" }}><div style={{ fontSize: 20, fontWeight: 800, color: C.ink }}>{v}</div><div style={{ fontSize: 12, color: C.muted }}>{l}</div></div>)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12 }}>
        <Card title="Cases by source">{Object.entries(bySource).map(([k, n]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.line}` }}><span>{k}</span><strong style={{ color: C.ink }}>{n}</strong></div>)}</Card>
        <Card title="Spend by current gate" aside="Direct cost, including staff time">{spendByGate.map(([g, v, n]) => <div key={g} style={{ display: "grid", gridTemplateColumns: "130px minmax(0, 1fr) 90px", gap: 8, alignItems: "center", fontSize: 12, padding: "3px 0" }}><span>{g} ({n})</span><span style={{ background: C.cream, borderRadius: 4, height: 10 }}><span style={{ display: "block", width: `${(v / max) * 100}%`, height: 10, borderRadius: 4, background: C.shale }} /></span><span style={{ textAlign: "right" }}>{R(v)}</span></div>)}</Card>
        <Card title="Reasons for holds and declines">{cases.filter((c) => c.hold || c.decline).map((c) => <div key={c.id} style={{ fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.line}` }}><strong style={{ color: C.ink }}>{c.id}</strong> {c.hold ? `Hold: ${c.hold.fact}` : `Declined: ${c.decline.reason}`}</div>)}</Card>
        <Card title="Routes chosen">{OUTCOMES.map(([k, l]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.line}` }}><span>{l}</span><strong style={{ color: C.ink }}>{cases.filter((c) => c.outcome === k).length}</strong></div>)}</Card>
      </div>
      <div style={{ fontSize: 12, color: C.muted }}>Equity earned and cash realised are tracked separately; paper gains and possible exit values never enter the operating budget. Scale only when a buyer pays again, a founder can use a package alone, and the work fits an approved cash budget.</div>
    </div>
  );
}
