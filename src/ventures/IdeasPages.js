/**
 * BIG Ideas public pages: /ideas (landing), /ideas/new (wizard), /ideas/i/:slug (approved teaser) and
 * /me/ideas (contributor dashboard, also shown in My Opportunities → BIG Ventures → My ideas). Rules in ideas.js.
 */
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebaseConfig";
import Header from "../main_pages/Header";
import Footer from "../main_pages/Footer";
import { VENTURES } from "./ventures";
import { GATES } from "./cases";
import { BRAND, INK, STATUS, ACCENTS } from "../design/kit";
import { VentureCover } from "./covers";
import { ROUTES, SUPPORT, SUPPORT_MODE, COMP, PROPOSED_STAKE, compLabel, SECTORS, STAGE_OPTIONS, LIMITS, validate, newRef, newClaimCode, slugOf, EMPTY_DRAFT, useDraft, useIdeas, VISIBILITY, STATUS_LABEL, stamp } from "./ideas";

// Colours from the shared design kit (src/design/kit.js).
const C = { ink: INK.ink, body: INK.body, muted: INK.muted, line: INK.line, cream: INK.warm, shale: BRAND.birch, good: STATUS.good, goodSoft: STATUS.goodSoft, warn: STATUS.warn, warnSoft: STATUS.warnSoft, bad: STATUS.bad, badSoft: STATUS.badSoft, plum: ACCENTS.violet, teal: ACCENTS.teal };
const btn = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "8px 14px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "9px 10px", fontSize: 14, fontFamily: "inherit", background: "#fff", color: C.ink, width: "100%", boxSizing: "border-box" };
const lab = { display: "grid", gap: 5, fontSize: 13, fontWeight: 700, color: C.ink };
const hint = { fontSize: 12, fontWeight: 400, color: C.muted };
const errS = { fontSize: 12, fontWeight: 600, color: C.bad };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const Page = ({ children }) => <><Header /><main style={{ background: C.cream, minHeight: "70vh", padding: "28px 16px" }}><div style={{ maxWidth: 1000, margin: "0 auto", display: "grid", gap: 20 }}>{children}</div></main><Footer /></>;

function useUser() {
  const [u, setU] = useState(auth.currentUser || null);
  useEffect(() => onAuthStateChanged(auth, (x) => setU(x)), []);
  return u;
}

// ---------- /ideas ----------
const FAQ = [
  ["Does submitting an idea earn me a reward?", "No. A submission records your preference. A reward exists only once terms are agreed in writing and the agreed milestone is reached."],
  ["What can I ask for?", `If BIG finds a founder for your idea, you can keep a small stake (proposed ${PROPOSED_STAKE}%), keep a stake and stay involved as an adviser or co-founder, or donate the idea with no reward. BIG shows its own proposed share separately from yours.`],
  ["When is a stake earned?", "When the founder signs and the venture is set up, not when you submit. It can be diluted later like other shares, for example when investors join."],
  ["Who sees my idea?", "Only BIG reviewers. Nothing is public unless you request a listing and approve the exact short summary. Founder candidates see a founder-search idea only if you give a separate match mandate."],
  ["Can I stay anonymous?", "Yes. You can submit without an account and keep the receipt BIG shows you. Without an account BIG cannot send updates, credit or pay you, and a lost receipt cannot be recovered automatically."],
  ["What if I want to run it myself?", "Choose \"I want to run it\". BIG assesses the idea and you as its founder. If we think someone else is better placed, we will say so and explain why. We only look for another founder if you agree in writing, and you keep a stake. If you say no, we stop."],
];
export function IdeasLanding() {
  const [ideas] = useIdeas();
  const teasers = ideas.filter((i) => i.teaser?.state === "approved");
  const open = VENTURES.filter((v) => v.status === "open");
  return (
    <Page>
      <header style={{ display: "grid", gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: "clamp(28px, 5vw, 38px)", fontWeight: 700, color: C.ink, lineHeight: 1.15 }}>Have a business idea?</h1>
        <p style={{ margin: 0, fontSize: 17, color: C.body, maxWidth: 680 }}>Build it with BIG's support or let us find a founder. You choose what we can share. Submit for free.</p>
        <a href="/me/ideas" style={{ ...btn, justifySelf: "start" }}>Track my ideas</a>
      </header>
      <section aria-label="Choose a route" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
        {Object.entries(ROUTES).map(([k, r]) => (
          <article key={k} style={{ background: "#fff", border: `1px solid ${C.line}`, borderTop: `6px solid ${k === "run" ? C.teal : C.plum}`, borderRadius: 14, padding: 20, display: "grid", gap: 10, alignContent: "start" }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>{r.label}</h2>
            <p style={{ margin: 0, fontSize: 15, color: C.body }}>{r.intent}</p>
            <ul style={{ listStyle: "disc", margin: 0, paddingLeft: 18, fontSize: 14, color: C.body, display: "grid", gap: 4 }}>
              {(k === "run" ? ["Ask for validation, feasibility, a full package, an MVP or funding readiness", "BIG assesses the idea and you as its founder", "Another founder only with your written agreement, and you keep a stake"] : ["BIG tests demand, costs the business and packages it", "A founder is chosen by reviewers and a panel", `Keep a stake (proposed ${PROPOSED_STAKE}%), stay involved, or donate the idea`]).map((x) => <li key={x}>{x}</li>)}
            </ul>
            <a href={`/ideas/new?route=${k}`} style={{ ...dark, justifySelf: "start" }}>{k === "run" ? "Start: I want to run it" : "Start: find a founder"}</a>
          </article>
        ))}
      </section>
      <section style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>How BIG assesses ideas</h2>
        <ol style={{ listStyle: "decimal", margin: 0, paddingLeft: 20, fontSize: 14, color: C.body, display: "grid", gap: 4 }}>
          <li>Intake: we check consent, completeness and similar ideas, and confirm the concept.</li>
          <li>Feasibility: we test demand with people who are not connected to you, and check technical, operational and legal limits.</li>
          <li>Competition: who else solves this, at what price, and why someone would switch.</li>
          <li>Market and economics: the market sized bottom-up, unit economics and a downside case.</li>
          <li>Business model: how it makes money, who should run it, and the budget to build it.</li>
          <li>Development and release: the package is built and checked independently, and a person approves publication.</li>
          <li>Founder selection and launch, with reviews at 30, 60 and 90 days.</li>
        </ol>
        <p style={{ margin: 0, fontSize: 13, color: C.muted }}>Every decision has a named reviewer and a reason you can see. You can ask for reconsideration.</p>
      </section>
      {teasers.length > 0 && <section style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>Ideas in progress</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>{teasers.map((i) => (
          <a key={i.ref} href={`/ideas/i/${i.teaser.slug}`} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, display: "grid", gap: 6, textDecoration: "none" }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill>{i.sector}</Pill><Pill fg="#fff" bg={i.route === "run" ? C.teal : C.plum}>{ROUTES[i.route].short}</Pill></div>
            <strong style={{ fontSize: 16, color: C.ink }}>{i.teaser.title}</strong><span style={{ fontSize: 14, color: C.body }}>{i.teaser.summary}</span>
          </a>
        ))}</div>
      </section>}
      <section style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 12, padding: 16, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
        <span style={{ fontSize: 15, color: C.body }}><strong style={{ color: C.ink }}>Want to run a venture rather than start one?</strong> {open.length} packaged ventures are looking for founders.</span>
        <a href="/big-opportunities" style={btn}>See BIG Opportunities</a>
      </section>
      <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>Rewards and credit</h2>
        {FAQ.map(([q, a]) => <details key={q} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 10, padding: "10px 14px" }}><summary style={{ cursor: "pointer", fontWeight: 700, color: C.ink, fontSize: 14 }}>{q}</summary><p style={{ margin: "8px 0 0", fontSize: 14, color: C.body }}>{a}</p></details>)}
      </section>
    </Page>
  );
}

// ---------- /big-opportunities ----------
/** "2027-02-28" as "28 Feb 2027". */
export const plainDate = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`; };
export function OpportunitiesPublic() {
  const user = useUser();
  const open = VENTURES.filter((v) => v.status === "open");
  const soon = VENTURES.filter((v) => v.status !== "open");
  return (
    <Page>
      <header style={{ display: "grid", gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: "clamp(28px, 5vw, 38px)", fontWeight: 700, color: C.ink, lineHeight: 1.15 }}>BIG Opportunities</h1>
        <p style={{ margin: 0, fontSize: 17, color: C.body, maxWidth: 700 }}>Ventures BIG has researched and packaged, looking for founders to run them. The founder leads the company. BIG contributes research, a business package and support for an agreed stake.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><a href="/opportunities/ventures" style={dark}>{user ? "See and apply" : "Sign in to apply"}</a><a href="/ideas" style={btn}>Have an idea instead?</a></div>
      </header>
      <section style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>Looking for founders</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 400px), 1fr))", gap: 16 }}>{open.map((v) => (
          <article key={v.id} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 12, overflow: "hidden", display: "grid", gridTemplateRows: "auto 1fr" }}>
            <VentureCover v={v} height={130} rounded={false} />
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill>{v.sector}</Pill><Pill>{v.province}</Pill></div>
            <strong style={{ fontSize: 18, color: C.ink }}>{v.name}</strong><span style={{ fontSize: 14, color: C.body }}>{v.oneLiner}</span>
            <span style={{ fontSize: 13, color: C.body }}><strong style={{ color: C.ink }}>Open role:</strong> {v.role}</span>
            <span style={{ fontSize: 13, color: C.body }}><strong style={{ color: C.ink }}>Stage:</strong> {v.stage}</span>
            <span style={{ fontSize: 13, color: C.body }}><strong style={{ color: C.ink }}>Proposed equity:</strong> {v.equity}</span>
            <span style={{ fontSize: 13, color: C.muted }}>Applications close {plainDate(v.closes)}. No application fee.</span>
            <a href="/opportunities/ventures" style={{ ...btn, alignSelf: "flex-start", marginTop: "auto", fontSize: 13 }} aria-label={`${user ? "See" : "Sign in to see"} more about ${v.name}`}>{user ? "See more" : "Sign in to see more"}</a>
            </div>
          </article>
        ))}</div>
      </section>
      {soon.length > 0 && <section style={{ display: "grid", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>Coming soon</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>{soon.map((v) => <div key={v.id} style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, display: "grid", gap: 4 }}><strong style={{ color: C.ink }}>{v.name}</strong><span style={{ fontSize: 13, color: C.body }}>{v.oneLiner}</span><span style={{ fontSize: 12, color: C.muted }}>Founder profile: {v.role}</span></div>)}</div>
      </section>}
      <section style={{ display: "grid", gap: 6 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: C.ink }}>How founders are chosen</h2>
        <p style={{ margin: 0, fontSize: 14, color: C.body, maxWidth: 760 }}>First, a free founder BIG Score pre-vets you. For each venture, two independent reviewers then score a practical task on a rubric published before applications open, and a panel decides. Paid BIG members see the full invitation, deck and model summary. No payment buys selection.</p>
      </section>
    </Page>
  );
}

// ---------- /ideas/new ----------
const STEPS = ["Intent", "Brief", "Proposal", "Preview", "Receipt"];
const Long = ({ k, label, help, d, set, e }) => (
  <label style={lab}>{label}{help && <span style={hint}>{help}</span>}<textarea rows={3} aria-invalid={!!e[k]} aria-describedby={e[k] ? `err-${k}` : undefined} value={d[k]} onChange={(x) => set({ [k]: x.target.value })} style={{ ...fld, borderColor: e[k] ? C.bad : C.line }} /><span style={hint}>{(d[k] || "").length} of {LIMITS.longMax}</span>{e[k] && <span id={`err-${k}`} style={errS}>{e[k]}</span>}</label>
);

export function IdeaWizard() {
  const user = useUser();
  const [d, setD] = useDraft();
  const [ideas, setIdeas] = useIdeas();
  const [errs, setErrs] = useState({});
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const r = new URLSearchParams(window.location.search).get("route"); if (r && ROUTES[r] && !d.route) setD({ ...d, route: r, step: 2 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch) => setD({ ...d, ...patch });
  const step = receipt ? 5 : d.route ? d.step : 1;
  const go = (n) => { const e = validate(d, n - 1); setErrs(e); if (Object.keys(e).length && n > step) return; set({ step: n }); window.scrollTo?.(0, 0); };
  const submit = () => {
    const e = validate(d, 4); setErrs(e); if (Object.keys(e).length || busy) return;
    setBusy(true);
    const key = d.submitKey || `${Date.now()}-${Math.random()}`;
    const dup = ideas.find((i) => i.submitKey === key);
    if (dup) { setReceipt({ ref: dup.ref, code: null, route: dup.route }); return; }
    const ref = newRef(); const code = user ? null : newClaimCode();
    const rec = { ...d, ...(d.route === "run" ? { founderFit: "pending" } : {}), submitKey: key, ref, owner: user?.uid || "", guest: !user, claim: code ? { code, expires: (() => { const x = new Date(); x.setDate(x.getDate() + 7); return x.toISOString().slice(0, 10); })() } : null, date: stamp(), stage: 0, status: "received", nextAction: "Intake check", actionOwner: "BIG intake coordinator", reviewDate: "", version: 1, teaser: { state: d.consent.publish ? "requested" : "none", title: d.title, summary: d.problem.slice(0, LIMITS.teaserMax), slug: slugOf(d.title) }, reward: d.route === "search" && d.comp !== "none" ? { basis: d.comp, status: "Requested" } : null, timeline: [{ date: stamp(), who: user ? "You" : "Guest", text: `Submitted (version 1). Route: ${ROUTES[d.route].label}.` }] };
    setIdeas([...ideas, rec]); setD({ ...EMPTY_DRAFT }); setReceipt({ ref, code, route: d.route }); setBusy(false);
  };
  const route = receipt?.route || d.route;
  return (
    <Page>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <h1 style={{ margin: 0, fontSize: 28, color: C.ink }}>Contribute an idea</h1>
        {route && <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Pill fg="#fff" bg={route === "run" ? C.teal : C.plum}>{ROUTES[route].label}</Pill>{!receipt && step < 5 && <button type="button" onClick={() => set({ route: "", step: 1 })} style={{ ...btn, padding: "4px 10px", fontSize: 12 }}>Change</button>}</span>}
      </div>
      <ol aria-label="Steps" style={{ display: "flex", gap: 6, flexWrap: "wrap", listStyle: "none", padding: 0, margin: 0 }}>{STEPS.map((s, i) => <li key={s}><Pill fg={i + 1 <= step ? "#fff" : C.muted} bg={i + 1 < step ? C.good : i + 1 === step ? C.shale : "#ECE7E4"}>{i + 1} {s}</Pill></li>)}</ol>
      <div style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 20, display: "grid", gap: 14 }}>
        {step === 1 && <>
          <h2 style={{ margin: 0, fontSize: 20, color: C.ink }}>Who should build this business?</h2>
          <div role="radiogroup" aria-label="Who should build this business?" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            {Object.entries(ROUTES).map(([k, r]) => <button key={k} type="button" role="radio" aria-checked={d.route === k} onClick={() => set({ route: k, step: 2 })} style={{ ...btn, display: "grid", justifyItems: "start", textAlign: "left", padding: 16, gap: 6, borderColor: d.route === k ? C.shale : C.line, borderWidth: 2 }}><strong style={{ fontSize: 16, color: C.ink }}>{r.label}</strong><span style={{ fontSize: 14, fontWeight: 400 }}>{r.intent}</span></button>)}
          </div>
          <span style={hint}>No sign-in needed. Your draft stays in this browser, including through sign-in.</span>
        </>}
        {step === 2 && <>
          <div style={{ fontSize: 13, color: C.warn, background: C.warnSoft, borderRadius: 10, padding: "8px 12px" }}>Do not include confidential information: trade secrets, your employer's documents, or personal details of customers or other people.</div>
          <label style={lab}>Working title<input aria-invalid={!!errs.title} value={d.title} onChange={(x) => set({ title: x.target.value })} style={{ ...fld, borderColor: errs.title ? C.bad : C.line }} maxLength={LIMITS.titleMax} />{errs.title && <span style={errS}>{errs.title}</span>}</label>
          <Long k="problem" label="The problem" help="What happens, how often, and what it costs." d={d} set={set} e={errs} />
          <Long k="customer" label="Who is affected" d={d} set={set} e={errs} />
          <Long k="solution" label="Your proposed solution" d={d} set={set} e={errs} />
          <Long k="workaround" label="How people cope today" d={d} set={set} e={errs} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label style={lab}>Sector<select value={d.sector} onChange={(x) => set({ sector: x.target.value })} style={fld}><option value="">Choose</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label style={lab}>Where<input value={d.geography} onChange={(x) => set({ geography: x.target.value })} style={fld} placeholder="Town, province or country" /></label>
            <label style={lab}>Who would pay<input value={d.payer} onChange={(x) => set({ payer: x.target.value })} style={fld} placeholder="Or Not sure" /></label>
          </div>
          <label style={lab}>Evidence you already have<span style={hint}>Conversations, prices, counts, photos you can describe. Optional.</span><input value={d.evidence} onChange={(x) => set({ evidence: x.target.value })} style={fld} /></label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            <label style={lab}>Other people who contributed<input value={d.contributors} onChange={(x) => set({ contributors: x.target.value })} style={fld} placeholder="Names or None" /></label>
            <label style={lab}>Employer or sponsor restrictions<input value={d.restrictions} onChange={(x) => set({ restrictions: x.target.value })} style={fld} placeholder="For example an employment contract. Or None, or Not sure" /></label>
          </div>
          {d.route === "run" ? (
            <fieldset style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, display: "grid", gap: 10 }}><legend style={{ fontWeight: 700, color: C.ink, fontSize: 13 }}>About you as the founder</legend>
              <label style={lab}>Your relevant experience<input value={d.run.experience} onChange={(x) => set({ run: { ...d.run, experience: x.target.value } })} style={fld} /></label>
              <label style={lab}>Your team so far<input value={d.run.team} onChange={(x) => set({ run: { ...d.run, team: x.target.value } })} style={fld} placeholder="Or Just me" /></label>
              <label style={lab}>Current stage<select value={d.run.stage} onChange={(x) => set({ run: { ...d.run, stage: x.target.value } })} style={fld}><option value="">Choose</option>{STAGE_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label style={lab}>Tests you have done<input value={d.run.tests} onChange={(x) => set({ run: { ...d.run, tests: x.target.value } })} style={fld} /></label>
            </fieldset>
          ) : (
            <fieldset style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, display: "grid", gap: 10 }}><legend style={{ fontWeight: 700, color: C.ink, fontSize: 13 }}>About the idea's origin</legend>
              <label style={lab}>Where the idea came from<input value={d.search.origin} onChange={(x) => set({ search: { ...d.search, origin: x.target.value } })} style={fld} /></label>
              <label style={lab}>How involved you want to be<select value={d.search.involvement} onChange={(x) => set({ search: { ...d.search, involvement: x.target.value } })} style={fld}><option value="">Choose</option>{["None", "Answer questions", "Advise in the first year", "Join the team", "Not sure"].map((s) => <option key={s}>{s}</option>)}</select></label>
            </fieldset>
          )}
        </>}
        {step === 3 && (d.route === "run" ? <>
          <h2 style={{ margin: 0, fontSize: 20, color: C.ink }}>What support do you need?</h2>
          <div role="group" aria-label="Support needed" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{SUPPORT.map(([k, l]) => { const on = d.support.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => set({ support: on ? d.support.filter((x) => x !== k) : [...d.support, k] })} style={on ? dark : btn}>{l}</button>; })}</div>
          {errs.support && <span style={errS}>{errs.support}</span>}
          <div role="radiogroup" aria-label="How it is paid for" style={{ display: "grid", gap: 6 }}>{SUPPORT_MODE.map(([k, l]) => <label key={k} style={{ display: "flex", gap: 8, fontSize: 14, color: C.body }}><input type="radio" name="mode" checked={d.supportMode === k} onChange={() => set({ supportMode: k })} />{l}</label>)}</div>
          <span style={hint}>You see the full quote, any sponsor contribution and what is left for you to pay before you accept. Declining a quote never lets BIG find another founder for your idea.</span>
        </> : <>
          <h2 style={{ margin: 0, fontSize: 20, color: C.ink }}>What would you like if it becomes a business?</h2>
          <div role="radiogroup" aria-label="Compensation preference" style={{ display: "grid", gap: 8 }}>{COMP.map(([k, l, help]) => <label key={k} style={{ display: "grid", gridTemplateColumns: "20px minmax(0,1fr)", gap: 8, fontSize: 14, color: C.body, border: `1px solid ${d.comp === k ? C.shale : C.line}`, borderRadius: 10, padding: 10 }}><input type="radio" name="comp" checked={d.comp === k} onChange={() => set({ comp: k })} /><span><strong style={{ color: C.ink }}>{l}</strong><br /><span style={{ fontSize: 13 }}>{help}</span></span></label>)}</div>
          {errs.comp && <span style={errS}>{errs.comp}</span>}
          {d.comp === "involved" && <label style={lab}>How you would like to be involved<select aria-invalid={!!errs.compDetail} value={d.compDetail} onChange={(x) => set({ compDetail: x.target.value })} style={fld}><option value="">Choose</option><option>Adviser</option><option>Co-founder</option><option>Not sure yet</option></select>{errs.compDetail && <span style={errS}>{errs.compDetail}</span>}</label>}
          <span style={hint}>This is a preference, not an agreement. No match is guaranteed. Any stake is agreed in writing before packaging and is a proposal subject to legal review.</span>
        </>)}
        {step === 4 && <>
          <h2 style={{ margin: 0, fontSize: 20, color: C.ink }}>Check what is private and what could be public</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
            <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, display: "grid", gap: 4, fontSize: 13, color: C.body }}><strong style={{ color: C.ink }}>Private record (BIG reviewers only)</strong><span><strong>{d.title}</strong></span><span>Problem: {d.problem}</span><span>Affected: {d.customer}</span><span>Solution: {d.solution}</span><span>Today: {d.workaround}</span>{d.route === "run" ? <span>Support: {d.support.map((k) => SUPPORT.find((s) => s[0] === k)[1]).join(", ")}</span> : <span>Preference: {compLabel(d.comp)}{d.compDetail ? ` (${d.compDetail})` : ""}</span>}</div>
            <div style={{ border: `1px dashed ${C.muted}`, borderRadius: 10, padding: 12, display: "grid", gap: 4, fontSize: 13, color: C.body }}><strong style={{ color: C.ink }}>Public teaser {d.consent.publish ? "(if approved)" : "(not requested)"}</strong>{d.consent.publish ? <><span><strong>{d.title}</strong></span><span>{d.problem.slice(0, LIMITS.teaserMax)}</span><span>Sector: {d.sector || "Not given"} · Credit: {d.consent.attribution === "name" && d.consent.displayName ? d.consent.displayName : "Anonymous contributor"}</span><span style={hint}>A moderator checks it first; you can edit the teaser later from My ideas.</span></> : <span>Nothing about this idea will be public.</span>}{d.route === "run" && <span style={hint}>Founder-led ideas never show founder applications.</span>}</div>
          </div>
          <fieldset style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, display: "grid", gap: 8 }}><legend style={{ fontWeight: 700, color: C.ink, fontSize: 13 }}>Your choices</legend>
            {[["assess", "BIG may assess this exact version of my idea."], ["authority", "I am allowed to share this idea (no employer or other restriction stops me, or I have described it above)."], ["publish", "Request a public teaser (off unless you tick it)."], ...(d.route === "search" ? [["mandate", "BIG may share this idea with founder candidates once it is released. You can withdraw this later."]] : []), ["updates", "Send me private updates about this idea (no idea text in emails)."]].map(([k, l]) => <label key={k} style={{ display: "flex", gap: 8, fontSize: 14, color: C.body, alignItems: "flex-start" }}><input type="checkbox" checked={!!d.consent[k]} onChange={(x) => set({ consent: { ...d.consent, [k]: x.target.checked } })} />{l}</label>)}
            {(errs.assess || errs.authority) && <span style={errS}>{errs.assess || errs.authority}</span>}
            <div role="radiogroup" aria-label="Credit" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", fontSize: 14, color: C.body }}>Credit:<label><input type="radio" name="attr" checked={d.consent.attribution === "anonymous"} onChange={() => set({ consent: { ...d.consent, attribution: "anonymous" } })} /> Anonymous</label><label><input type="radio" name="attr" checked={d.consent.attribution === "name"} onChange={() => set({ consent: { ...d.consent, attribution: "name" } })} /> Show a display name</label>{d.consent.attribution === "name" && <input aria-label="Display name" value={d.consent.displayName} onChange={(x) => set({ consent: { ...d.consent, displayName: x.target.value } })} style={{ ...fld, width: 200 }} />}</div>
          </fieldset>
          {!user && <label style={lab}>Email (optional)<span style={hint}>To verify an account and get updates, credit or any reward. Leave blank for an anonymous receipt only.</span><input type="email" value={d.email} onChange={(x) => set({ email: x.target.value })} style={fld} /></label>}
        </>}
        {step === 5 && receipt && <div role="status" style={{ display: "grid", gap: 8, fontSize: 15, color: C.ink }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>Received: {receipt.ref}</h2>
          <p style={{ margin: 0 }}>{ROUTES[receipt.route].receipt}</p>
          {receipt.code ? <div style={{ background: C.warnSoft, borderRadius: 10, padding: 12, display: "grid", gap: 4, fontSize: 14 }}><strong>Your claim code: {receipt.code}</strong><span>Save it now: it is shown once. Sign in within 7 days and enter your reference and this code under Track my ideas to link the idea to your account. Without an account or email, a lost code cannot be recovered automatically, and BIG cannot credit or pay you.</span></div> : <span>Follow it under <a href="/me/ideas" style={{ color: C.plum, fontWeight: 700 }}>Track my ideas</a>.</span>}
          <a href="/ideas" style={{ ...btn, justifySelf: "start" }}>Back to BIG Ideas</a>
        </div>}
        {step < 5 && step > 1 && (
          <div style={{ display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
            <button type="button" onClick={() => set({ step: step - 1 })} style={btn}>Back</button>
            {step < 4 ? <button type="button" onClick={() => go(step + 1)} style={dark}>Next</button> : <button type="button" disabled={busy} onClick={submit} style={dark}>Submit idea</button>}
          </div>
        )}
        {Object.keys(errs).length > 0 && step < 5 && <div role="alert" style={errS}>Check the highlighted fields.</div>}
      </div>
    </Page>
  );
}

// ---------- /ideas/i/:slug ----------
export function IdeaTeaser() {
  const { slug } = useParams();
  const [ideas, setIdeas] = useIdeas();
  const user = useUser();
  const [sent, setSent] = useState(false);
  const i = ideas.find((x) => x.teaser?.state === "approved" && x.teaser.slug === slug);
  if (!i) return <Page><h1 style={{ margin: 0, color: C.ink }}>This idea is not public</h1><p style={{ margin: 0, color: C.body }}>It may have been unpublished by its contributor. <a href="/ideas" style={{ color: C.plum }}>See BIG Ideas</a>.</p></Page>;
  const released = i.status === "released";
  return (
    <Page>
      <article style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 22, display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill>{i.sector}</Pill><Pill fg="#fff" bg={i.route === "run" ? C.teal : C.plum}>{ROUTES[i.route].short}</Pill><Pill>Stage: {GATES[i.stage].short}</Pill></div>
        <h1 style={{ margin: 0, fontSize: 28, color: C.ink }}>{i.teaser.title}</h1>
        <p style={{ margin: 0, fontSize: 16, color: C.body }}>{i.teaser.summary}</p>
        <span style={{ fontSize: 13, color: C.muted }}>Contributed by {i.consent?.attribution === "name" && i.consent.displayName ? i.consent.displayName : "an anonymous contributor"}</span>
        {i.route === "run" ? (sent ? <span role="status" style={{ color: C.good, fontWeight: 700, fontSize: 14 }}>Thank you. BIG will pass your offer to the founder privately.</span> : <button onClick={() => { if (!user) { window.location.href = "/login"; return; } setIdeas(ideas.map((x) => (x.ref === i.ref ? { ...x, timeline: [...x.timeline, { date: stamp(), who: "BIG", text: "Someone offered support through your public teaser" }] } : x))); setSent(true); }} style={{ ...dark, justifySelf: "start" }}>Offer support</button>)
          : released ? <a href="/opportunities/ventures" style={{ ...dark, justifySelf: "start" }}>Apply to run this venture</a> : <span style={{ fontSize: 13, color: C.muted }}>Founder applications open only once BIG has released a package.</span>}
      </article>
    </Page>
  );
}

function SwitchOffer({ i, upd }) {
  const [f, setF] = useState({ comp: "stake", role: "", mandate: false, sure: false });
  const ok = f.mandate && f.sure && (f.comp !== "involved" || f.role);
  return (
    <div style={{ background: C.warnSoft, borderRadius: 10, padding: 12, display: "grid", gap: 8, fontSize: 14, color: C.body }}>
      <strong style={{ color: C.ink }}>BIG recommends finding another founder</strong>
      <span>{i.fitReason}</span>
      <span>You decide. If you agree, BIG looks for a founder and you keep a stake. If you say no, BIG stops work on this idea: no package and no recruitment, and the idea stays yours.</span>
      <div role="radiogroup" aria-label="Your stake" style={{ display: "grid", gap: 4 }}>{COMP.filter((c) => c[0] !== "none").map(([k, l]) => <label key={k} style={{ display: "flex", gap: 8 }}><input type="radio" name={`sw-${i.ref}`} checked={f.comp === k} onChange={() => setF({ ...f, comp: k })} />{l}</label>)}</div>
      {f.comp === "involved" && <select aria-label="How you would like to be involved" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} style={{ ...fld, width: 220 }}><option value="">Choose a role</option><option>Adviser</option><option>Co-founder</option></select>}
      <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={f.mandate} onChange={(e) => setF({ ...f, mandate: e.target.checked })} />BIG may share this idea with founder candidates once it is released.</label>
      <label style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={f.sure} onChange={(e) => setF({ ...f, sure: e.target.checked })} />I agree in writing that BIG looks for another founder to run this idea.</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button disabled={!ok} onClick={() => upd(i.ref, { route: "search", founderFit: "switch_agreed", comp: f.comp, compDetail: f.role, reward: { basis: f.comp, status: "Requested" }, consent: { ...i.consent, mandate: true }, nextAction: "BIG records your stake and continues the assessment", actionOwner: "BIG" }, `Agreed in writing that BIG finds another founder. Your choice: ${compLabel(f.comp)}${f.role ? ` (${f.role})` : ""}.`)} style={{ ...dark, opacity: ok ? 1 : 0.45 }}>Agree: find another founder</button>
        <button onClick={() => upd(i.ref, { founderFit: "switch_declined", status: "withdrawn", nextAction: "None. The idea stays yours.", actionOwner: "You" }, "Declined the recommendation. BIG has stopped work on this idea.")} style={btn}>No: stop here</button>
      </div>
    </div>
  );
}

// ---------- /me/ideas ----------
export function MyIdeas({ embedded }) {
  const user = useUser();
  const [ideas, setIdeas] = useIdeas();
  const [f, setF] = useState({ route: "all", stage: "all" });
  const [openRef, setOpenRef] = useState("");
  const [claim, setClaim] = useState({ ref: "", code: "", msg: "" });
  const [edit, setEdit] = useState(null);
  const uidNow = user?.uid || (embedded ? "sample-user" : "");
  const mine = ideas.filter((i) => i.owner && (i.owner === uidNow || (i.owner === "sample-user" && !!user)));
  const list = mine.filter((i) => (f.route === "all" || i.route === f.route) && (f.stage === "all" || String(i.stage) === f.stage));
  const upd = (ref, patch, text) => setIdeas(ideas.map((x) => (x.ref === ref ? { ...x, ...patch, timeline: text ? [...x.timeline, { date: stamp(), who: "You", text }] : x.timeline } : x)));
  const doClaim = (e) => {
    e.preventDefault();
    const i = ideas.find((x) => x.ref === claim.ref.trim().toUpperCase());
    const ok = i && i.guest && i.claim && !i.claim.used && i.claim.code === claim.code.trim().toUpperCase() && i.claim.expires >= stamp();
    if (!ok) { setClaim({ ...claim, msg: "That reference and code do not match an idea that can be claimed. Expired claims go to manual review: contact BIG with your evidence." }); return; }
    setIdeas(ideas.map((x) => (x.ref === i.ref ? { ...x, owner: user.uid, guest: false, claim: { ...x.claim, used: stamp(), code: null }, timeline: [...x.timeline, { date: stamp(), who: "You", text: "Linked to your verified account; the claim code is used up" }] } : x)));
    setClaim({ ref: "", code: "", msg: `${i.ref} is now linked to your account.` });
  };
  const Wrap = embedded ? React.Fragment : Page;
  if (!user && !embedded) return <Page><h1 style={{ margin: 0, color: C.ink }}>Track my ideas</h1><p style={{ margin: 0, color: C.body }}>Sign in to see your ideas, decisions and requests. Submitted as a guest? Sign in, then link the idea with your reference and claim code.</p><a href="/login" style={{ ...dark, justifySelf: "start" }}>Sign in</a></Page>;
  return (
    <Wrap>
      <div style={{ display: "grid", gap: 12 }}>
        {!embedded && <h1 style={{ margin: 0, fontSize: 28, color: C.ink }}>My ideas</h1>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <a href="/ideas/new" style={dark}>Contribute an idea</a>
          <select aria-label="Route" value={f.route} onChange={(e) => setF({ ...f, route: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">Both routes</option>{Object.entries(ROUTES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}</select>
          <select aria-label="Stage" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })} style={{ ...fld, width: "auto" }}><option value="all">All stages</option>{GATES.map((g) => <option key={g.n} value={String(g.n)}>{g.short}</option>)}</select>
        </div>
        {list.map((i) => { const open = openRef === i.ref; return (
          <article key={i.ref} style={{ background: "#fff", border: `1px solid ${C.line}`, borderLeft: `5px solid ${i.route === "run" ? C.teal : C.plum}`, borderRadius: 12, padding: 14, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div><strong style={{ fontSize: 16, color: C.ink }}>{i.title}</strong><div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}><Pill>{i.ref}</Pill><Pill fg="#fff" bg={i.route === "run" ? C.teal : C.plum}>{ROUTES[i.route].short}</Pill><Pill>{STATUS_LABEL[i.status] || i.status}: {GATES[i.stage].short}</Pill><Pill>{VISIBILITY(i)}</Pill>{i.reward && <Pill fg={C.warn} bg={C.warnSoft}>{compLabel(i.reward.basis)}: {i.reward.status}</Pill>}</div></div>
              <button onClick={() => setOpenRef(open ? "" : i.ref)} aria-expanded={open} style={btn}>{open ? "Close" : "Open"}</button>
            </div>
            <div style={{ fontSize: 14, color: C.body }}><strong style={{ color: C.ink }}>Next:</strong> {i.nextAction} · <strong style={{ color: C.ink }}>{i.actionOwner}</strong>{i.reviewDate ? ` · review by ${i.reviewDate}` : ""}</div>
            {open && <div style={{ display: "grid", gap: 10, borderTop: `1px solid ${C.line}`, paddingTop: 10 }}>
              {i.route === "run" && i.founderFit === "offered" && <SwitchOffer i={i} upd={upd} />}
              {i.route === "run" && i.founderFit === "confirmed" && <span style={{ fontSize: 13, color: C.good, fontWeight: 600 }}>BIG confirmed you as the founder for this idea.</span>}
              {i.proposal && i.proposal.status === "quoted" && i.founderFit !== "offered" && <div style={{ background: C.cream, borderRadius: 10, padding: 12, display: "grid", gap: 6, fontSize: 14, color: C.body }}><strong style={{ color: C.ink }}>Quote from BIG</strong><span>{i.proposal.deliverables}: R{i.proposal.price.toLocaleString("en-ZA")}, sponsor contribution R{i.proposal.sponsor.toLocaleString("en-ZA")}. <strong>You would pay R{(i.proposal.price - i.proposal.sponsor).toLocaleString("en-ZA")}.</strong></span><span style={hint}>Prices in the preview are samples. Payment opens after legal review.</span><div style={{ display: "flex", gap: 8 }}><button onClick={() => upd(i.ref, { proposal: { ...i.proposal, status: "accepted" }, nextAction: "BIG schedules the work", actionOwner: "BIG" }, "Accepted the quote")} style={dark}>Accept quote</button><button onClick={() => upd(i.ref, { proposal: { ...i.proposal, status: "declined" }, nextAction: "Nothing further unless you ask", actionOwner: "You" }, "Declined the quote. BIG cannot recruit another founder for this idea.")} style={btn}>Decline</button></div></div>}
              {i.proposal && i.proposal.status !== "quoted" && <span style={{ fontSize: 13, color: C.body }}>Quote {i.proposal.status}.</span>}
              <div><strong style={{ fontSize: 13, color: C.ink }}>Timeline</strong>{[...i.timeline].reverse().map((t, n) => <div key={n} style={{ fontSize: 13, color: C.body, padding: "3px 0" }}>{t.date} · {t.who}: {t.text}</div>)}</div>
              {edit?.ref === i.ref ? (
                <form onSubmit={(e) => { e.preventDefault(); if (!edit.title.trim() || !edit.summary.trim()) return; upd(i.ref, { teaser: { ...i.teaser, state: i.teaser.state === "approved" ? "revision" : "requested", pending: { title: edit.title, summary: edit.summary }, slug: i.teaser.slug || slugOf(edit.title) } }, i.teaser.state === "approved" ? "Sent a teaser edit for approval (the approved version stays up meanwhile)" : "Requested a public listing"); setEdit(null); }} style={{ display: "grid", gap: 6, background: C.cream, borderRadius: 10, padding: 10 }}>
                  <label style={lab}>Short title<input value={edit.title} maxLength={LIMITS.titleMax} onChange={(e) => setEdit({ ...edit, title: e.target.value })} style={fld} /></label>
                  <label style={lab}>Summary<textarea rows={3} maxLength={LIMITS.teaserMax} value={edit.summary} onChange={(e) => setEdit({ ...edit, summary: e.target.value })} style={fld} /><span style={hint}>{edit.summary.length} of {LIMITS.teaserMax}. No confidential details, names of customers or contact details.</span></label>
                  <div style={{ border: `1px dashed ${C.muted}`, borderRadius: 8, padding: 8, fontSize: 13, color: C.body }}><strong>Exactly what can appear:</strong> {edit.title} · {edit.summary} · Sector {i.sector} · {i.consent?.attribution === "name" && i.consent.displayName ? i.consent.displayName : "Anonymous contributor"}</div>
                  <div style={{ display: "flex", gap: 6 }}><button type="submit" style={dark}>Send for approval</button><button type="button" onClick={() => setEdit(null)} style={btn}>Cancel</button></div>
                </form>
              ) : (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button onClick={() => setEdit({ ref: i.ref, title: i.teaser?.title || i.title, summary: i.teaser?.summary || i.problem.slice(0, LIMITS.teaserMax) })} style={btn}>{i.teaser?.state === "approved" ? "Edit teaser" : "Request a listing"}</button>
                  {i.teaser?.state === "approved" && <button onClick={() => upd(i.ref, { teaser: { ...i.teaser, state: "hidden" } }, "Unpublished the teaser. It is hidden now; copies others made may persist.")} style={btn}>Unpublish</button>}
                  <button onClick={() => upd(i.ref, { route: i.route === "run" ? "search" : "run", consent: { ...i.consent, mandate: false }, nextAction: "BIG re-reviews permissions for the new route", actionOwner: "BIG", ...(i.agreement ? { status: "hold" } : {}) }, `Changed route to "${ROUTES[i.route === "run" ? "search" : "run"].label}". Outreach paused; the previous mandate is no longer valid.${i.agreement ? " An agreement exists, so a person reviews rights before anything changes." : ""}`)} style={btn}>Change route</button>
                  {i.route === "search" && i.consent?.mandate && <button onClick={() => upd(i.ref, { consent: { ...i.consent, mandate: false } }, "Withdrew the match mandate: founder candidates will not see this idea")} style={btn}>Withdraw match mandate</button>}
                  <button onClick={() => upd(i.ref, { status: "withdrawn", nextAction: "None", actionOwner: "You" }, "Withdrew the idea. No new disclosures.")} style={btn}>Withdraw idea</button>
                  <button onClick={() => upd(i.ref, { status: "disputed", nextAction: "BIG reviews the dispute", actionOwner: "BIG" }, "Raised a dispute. New disclosures are paused.")} style={btn}>Raise a dispute</button>
                  {["declined", "hold"].includes(i.status) && <button onClick={() => upd(i.ref, { nextAction: "BIG reconsiders the decision", actionOwner: "BIG" }, "Asked BIG to reconsider")} style={btn}>Ask for reconsideration</button>}
                </div>
              )}
            </div>}
          </article>
        ); })}
        {!list.length && <div style={{ fontSize: 14, color: C.muted, background: "#fff", borderRadius: 10, padding: 12 }}>No ideas yet.</div>}
        {user && <form onSubmit={doClaim} aria-label="Link an idea you submitted as a guest" style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, display: "grid", gap: 8 }}>
          <strong style={{ color: C.ink }}>Link an idea you submitted as a guest</strong>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input aria-label="Reference" value={claim.ref} onChange={(e) => setClaim({ ...claim, ref: e.target.value })} style={{ ...fld, width: 180 }} placeholder="BI-XXXXXX" /><input aria-label="Claim code" value={claim.code} onChange={(e) => setClaim({ ...claim, code: e.target.value })} style={{ ...fld, width: 220 }} placeholder="XXXX-XXXX-XXXX" /><button type="submit" style={dark}>Link</button></div>
          {claim.msg && <span role="status" style={{ fontSize: 13, color: claim.msg.includes("now linked") ? C.good : C.bad }}>{claim.msg}</span>}
          <span style={hint}>A reference alone never opens an idea. Codes work once and expire after 7 days.</span>
        </form>}
      </div>
    </Wrap>
  );
}
