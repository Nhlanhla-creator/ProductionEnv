/**
 * Growth tools → Marketing studio (agreed 12 Dec 2026).
 * Articles, social posts, campaign plans and explainer scripts, drafted by AI from facts the business has proved.
 * - Only checked evidence (from My Documents and Growth Suite) can be used as a claim. Figures in a draft that no
 *   chosen fact supports are flagged and block approval.
 * - A person approves before anything is used, and the approver cannot be the person who drafted it.
 * - Video comes later as a paid extra, once a provider is chosen.
 * Front-end round: drafts are written from templates with sample facts; the AI model is connected in the backend round.
 */
import React, { useState } from "react";
import { C, btn, dark, fld, Pill, Card, useLocal } from "./common";

export const TYPES = [
  ["article", "Article", "A 400 to 600 word piece for your website or newsletter"],
  ["post", "Social post", "A short post for LinkedIn or Facebook"],
  ["campaign", "Campaign plan", "Audience, message, channels, four weeks of posts and how to measure it"],
  ["script", "Explainer script", "A 60 to 90 second script you can record or hand to a video maker"],
  ["video", "Explainer video", "Coming later as a paid extra"],
];
const AUDIENCES = ["Buyers and procurement teams", "Funders and investors", "Job seekers", "The local community"];

// Sample facts. In the backend round these come from My Documents (checked status and expiry) and Growth Suite KPIs.
export const FACTS = [
  { id: "bbbee", text: "B-BBEE Level 2 contributor", source: "B-BBEE certificate", status: "checked", expires: "2027-05-31" },
  { id: "safety", text: "412 days without a lost-time injury", source: "Safety register (Growth Suite)", status: "checked" },
  { id: "fleet", text: "A fleet of 14 haul trucks and 3 excavators", source: "Asset register (Growth Suite)", status: "checked" },
  { id: "avail", text: "Mechanical availability of 91% over the last 12 weeks", source: "Engineering KPIs (Growth Suite)", status: "checked" },
  { id: "local", text: "68% of employees from the local community", source: "Employee register", status: "checked" },
  { id: "iso", text: "ISO 9001 certified", source: "Not uploaded", status: "missing" },
  { id: "tax", text: "Tax compliant", source: "Tax clearance PIN", status: "expired", expires: "2026-11-30" },
];

const numbers = (t) => (t.match(/\d[\d\s,.]*%?/g) || []).map((x) => x.replace(/[\s,.]+$/, "").replace(/\s/g, ""));
export function unsupported(text, facts) {
  const ok = new Set(facts.flatMap((f) => numbers(f.text)));
  return [...new Set(numbers(text))].filter((n) => !ok.has(n) && !/^(19|20)\d\d$/.test(n));
}

function draftFrom({ type, audience, goal, message }, facts, company) {
  const lines = facts.map((f) => (/^[A-Z][a-z]/.test(f.text) ? f.text.charAt(0).toLowerCase() + f.text.slice(1) : f.text));
  const list = lines.length ? lines.join("; ") : "[add a proved fact]";
  const name = company || "Our company";
  if (type === "post") return `${message || `${name} is ready for your next project.`}\n\nWhat that means for ${audience.toLowerCase()}: ${list}.\n\n${goal ? `${goal}.` : "Get in touch to talk about your needs."}`;
  if (type === "campaign") return `Campaign: ${message || "Reliable local delivery"}\nAudience: ${audience}\nGoal: ${goal || "More qualified enquiries"}\n\nProof points: ${list}.\n\nWeek 1: introduce the company and the problem you solve.\nWeek 2: one proof point a post, with a photo from site.\nWeek 3: a short customer story (with the customer's written permission).\nWeek 4: a clear offer and how to contact you.\n\nChannels: LinkedIn, your website, email to past customers.\nMeasure: enquiries, meetings booked and quotes requested each week.`;
  if (type === "script") return `[Opening shot: the site at the start of a shift]\nVoice: ${message || `At ${name}, we keep work moving.`}\n\n[Shots of the team and machines]\nVoice: ${facts.length ? facts.map((f) => `${f.text}.`).join(" ") : "[add proved facts]"}\n\n[Close on the team]\nVoice: ${goal || "Talk to us about your next project."}\n\nLength: about 75 seconds.`;
  return `${message || `Why ${name} delivers`}\n\n${name} works with ${audience.toLowerCase()} who need dependable work on time. ${facts.length ? `Here is what we can show: ${list}.` : ""}\n\nEvery figure in this article comes from records we keep and update, so you can ask us for the evidence.\n\n${goal ? `${goal}.` : "Contact us to discuss your project."}`;
}

export default function MarketingStudio() {
  const [drafts, setDrafts] = useLocal("bigStudio:drafts", []);
  const [f, setF] = useState({ type: "post", audience: AUDIENCES[0], goal: "", message: "", facts: ["bbbee", "safety"], by: "" });
  const [open, setOpen] = useState(null);
  const chosen = FACTS.filter((x) => f.facts.includes(x.id));
  const make = () => {
    if (f.type === "video" || !f.by.trim()) return;
    const d = { id: `d${Date.now()}`, type: f.type, audience: f.audience, title: f.message || TYPES.find((t) => t[0] === f.type)[1], text: draftFrom(f, chosen, ""), facts: f.facts, by: f.by.trim(), status: "Draft", date: new Date().toISOString().slice(0, 10), log: [`Drafted by AI for ${f.by.trim()}`] };
    setDrafts([d, ...drafts]); setOpen(d.id);
  };
  const upd = (id, patch, note) => setDrafts(drafts.map((d) => (d.id === id ? { ...d, ...patch, log: note ? [...d.log, note] : d.log } : d)));
  return (
    <div style={{ padding: 20, display: "grid", gap: 14, maxWidth: 1200 }}>
      <div><h1 style={{ margin: 0, fontSize: 26, color: C.ink }}>Marketing studio</h1><p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>Draft articles, posts, campaign plans and explainer scripts from facts you have proved. Every claim comes from checked evidence, and a person approves before anything is used.</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14, alignItems: "start" }}>
        <Card title="1. What do you want to make?">
          <div role="radiogroup" aria-label="Content type" style={{ display: "grid", gap: 6 }}>{TYPES.map(([k, l, help]) => <label key={k} style={{ display: "grid", gridTemplateColumns: "20px minmax(0,1fr)", gap: 8, fontSize: 13, color: k === "video" ? C.muted : C.body, border: `1px solid ${f.type === k ? C.shale : C.line}`, borderRadius: 10, padding: 8 }}><input type="radio" name="type" disabled={k === "video"} checked={f.type === k} onChange={() => setF({ ...f, type: k })} /><span><strong style={{ color: k === "video" ? C.muted : C.ink }}>{l}</strong>{k === "video" && <> <Pill>Later</Pill></>}<br />{help}</span></label>)}</div>
          <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: C.ink, display: "grid", gap: 4 }}>Audience<select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })} style={fld}>{AUDIENCES.map((a) => <option key={a}>{a}</option>)}</select></label>
            <label style={{ fontSize: 12, fontWeight: 700, color: C.ink, display: "grid", gap: 4 }}>Main message<input value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} style={fld} placeholder="For example: Safe, reliable hauling for your mine" /></label>
            <label style={{ fontSize: 12, fontWeight: 700, color: C.ink, display: "grid", gap: 4 }}>What should readers do?<input value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} style={fld} placeholder="For example: Ask us for a quote" /></label>
            <label style={{ fontSize: 12, fontWeight: 700, color: C.ink, display: "grid", gap: 4 }}>Your name<input value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })} style={fld} /></label>
          </div>
        </Card>
        <Card title="2. Choose the facts to use" aside="Only checked evidence can be used">
          {FACTS.map((x) => { const usable = x.status === "checked"; return (
            <label key={x.id} style={{ display: "grid", gridTemplateColumns: "20px minmax(0,1fr) auto", gap: 8, alignItems: "start", padding: "6px 0", borderBottom: `1px solid ${C.line}`, fontSize: 13, color: usable ? C.body : C.muted }}>
              <input type="checkbox" disabled={!usable} checked={f.facts.includes(x.id)} onChange={(e) => setF({ ...f, facts: e.target.checked ? [...f.facts, x.id] : f.facts.filter((y) => y !== x.id) })} />
              <span><strong style={{ color: usable ? C.ink : C.muted }}>{x.text}</strong><br />{x.source}{x.expires ? ` · expires ${x.expires}` : ""}</span>
              {usable ? <Pill fg={C.good} bg={C.goodSoft}>Checked</Pill> : <a href="/my-documents" style={{ fontSize: 12, color: C.plum, fontWeight: 700 }}>{x.status === "expired" ? "Expired: upload a new one" : "Upload evidence"}</a>}
            </label>
          ); })}
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
            <button disabled={!f.by.trim() || f.type === "video"} onClick={make} style={{ ...dark, opacity: f.by.trim() ? 1 : 0.45 }}>Draft it</button>
            {!f.by.trim() && <span style={{ fontSize: 12, color: C.muted }}>Add your name so the approval can be checked.</span>}
          </div>
        </Card>
      </div>
      <Card title="Drafts" aside={`${drafts.length} saved`}>
        {!drafts.length && <div style={{ fontSize: 13, color: C.muted }}>No drafts yet.</div>}
        {drafts.map((d) => <Draft key={d.id} d={d} open={open === d.id} toggle={() => setOpen(open === d.id ? null : d.id)} upd={upd} />)}
      </Card>
    </div>
  );
}

function Draft({ d, open, toggle, upd }) {
  const [approver, setApprover] = useState("");
  const facts = FACTS.filter((x) => d.facts.includes(x.id));
  const flags = unsupported(d.text, facts);
  const tone = d.status === "Approved" ? [C.good, C.goodSoft] : d.status === "In review" ? [C.warn, C.warnSoft] : [C.body, C.cream];
  const canApprove = d.status === "In review" && !flags.length && approver.trim() && approver.trim() !== d.by;
  return (
    <div style={{ borderBottom: `1px solid ${C.line}`, padding: "8px 0", display: "grid", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}><strong style={{ color: C.ink }}>{d.title}</strong><Pill>{TYPES.find((t) => t[0] === d.type)[1]}</Pill><Pill fg={tone[0]} bg={tone[1]}>{d.status}</Pill>{flags.length > 0 && <Pill fg={C.bad} bg={C.badSoft}>{flags.length} unsupported figure{flags.length > 1 ? "s" : ""}</Pill>}</span>
        <button onClick={toggle} aria-expanded={open} style={btn}>{open ? "Close" : "Open"}</button>
      </div>
      {open && <>
        <div style={{ fontSize: 12, color: C.warn }}>AI draft. Check every word before you use it.</div>
        <textarea aria-label={`Text of ${d.title}`} rows={10} value={d.text} disabled={d.status === "Approved"} onChange={(e) => upd(d.id, { text: e.target.value, status: d.status === "In review" ? "Draft" : d.status })} style={{ ...fld, fontFamily: "inherit", lineHeight: 1.5 }} />
        {flags.length > 0 && <div role="alert" style={{ fontSize: 13, color: C.bad }}>These figures are not backed by a chosen fact: {flags.join(", ")}. Remove them, or add the evidence in My Documents and choose that fact.</div>}
        <div style={{ fontSize: 12, color: C.muted }}>Sources: {facts.map((x) => `${x.text} (${x.source})`).join("; ") || "none"}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {d.status === "Draft" && <button disabled={flags.length > 0} onClick={() => upd(d.id, { status: "In review" }, "Sent for approval")} style={{ ...dark, opacity: flags.length ? 0.45 : 1 }}>Send for approval</button>}
          {d.status === "In review" && <><input aria-label="Approver" value={approver} onChange={(e) => setApprover(e.target.value)} style={{ ...fld, width: 180 }} placeholder="Approver's name" /><button disabled={!canApprove} onClick={() => upd(d.id, { status: "Approved", approver: approver.trim() }, `Approved by ${approver.trim()}`)} style={{ ...dark, opacity: canApprove ? 1 : 0.45 }}>Approve</button>{approver.trim() && approver.trim() === d.by && <span style={{ fontSize: 12, color: C.bad }}>Someone other than the drafter must approve.</span>}</>}
          {d.status === "Approved" && <button onClick={() => { try { navigator.clipboard.writeText(d.text); } catch { /* clipboard unavailable */ } upd(d.id, {}, "Copied for use"); }} style={btn}>Copy text</button>}
          {d.status === "Approved" && <button onClick={() => upd(d.id, { status: "Draft" }, "Reopened for changes")} style={btn}>Reopen</button>}
        </div>
        <div style={{ fontSize: 12, color: C.muted }}>{d.log.join(" · ")}</div>
      </>}
    </div>
  );
}
