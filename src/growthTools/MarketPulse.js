/**
 * Growth tools → My market pulse (agreed 12 Dec 2026).
 * Opt-in market news for the business. Off until the business turns it on.
 * - Everyone: a weekly email digest on topics taken from their profile and Growth Suite.
 * - Growth Suite: custom topics, a daily option, and "What this may mean for you" (marked as AI-written).
 * - Each item: our own short summary, the source, the date and a link to the original. No copied articles.
 * - Tenders and funding stay in BIG BIDS and BIG RADAR; news links to them instead of repeating them.
 * - Automatic: no editor step. Email now; WhatsApp later.
 * Front-end round: sample items. Live feeds need a news licence and come in the backend round.
 */
import React, { useState } from "react";
import { C, btn, fld, Pill, Card, usePlan, useLocal } from "./common";
import { useNgoAccount } from "../smses/ngo/useNgoAccount";
import { NGO_GOAL_EARN_INCOME } from "../smses/ngo/ngoMenu";

// Topics found from the profile and Growth Suite (sample).
export const AUTO_TOPICS = [
  ["sector", "Mining contracting"], ["province", "Mpumalanga"], ["commodity", "Coal prices"], ["commodity", "Diesel price"],
  ["customer", "Sample Colliery (your customer)"], ["rule", "B-BBEE"], ["rule", "Mining Charter"], ["rule", "Mine health and safety"],
];
const KIND = { sector: "Sector", province: "Province", commodity: "Commodity", customer: "Customer", rule: "Rules", custom: "Your topic" };

// Sample items only. Headlines, summaries and sources are made up for the preview.
export const SAMPLE_NEWS = [
  { id: "n1", topic: "Diesel price", headline: "Sample: diesel price set to rise next month", summary: "Fuel prices are expected to increase at the start of next month because of oil prices and the exchange rate.", source: "Sample energy department notice", date: "2026-12-10", mean: "Fuel is about a fifth of your haul cost. Check whether your contracts let you pass on fuel increases, and update the forecast." },
  { id: "n2", topic: "Coal prices", headline: "Sample: export coal prices ease for a third week", summary: "Prices for export thermal coal fell slightly as demand in two large markets softened.", source: "Sample commodity price service", date: "2026-12-09", mean: "Your main customer may slow volumes if prices keep falling. Watch its weekly tonnage requests." },
  { id: "n3", topic: "Mine health and safety", headline: "Sample: new guidance on traffic management at mines", summary: "Draft guidance proposes stricter separation of light vehicles and haul trucks, with comments due in February.", source: "Sample mine safety regulator", date: "2026-12-08", mean: "Your traffic management plan may need updating. Add a review to the Safety actions." },
  { id: "n4", topic: "Mpumalanga", headline: "Sample: provincial road repairs on a coal route", summary: "Repairs will close one lane on a regional road used by coal trucks for six weeks from January.", source: "Sample provincial roads department", date: "2026-12-07", mean: "Longer cycle times are likely on that route. Plan extra truck hours for January." },
  { id: "n5", topic: "B-BBEE", headline: "Sample: changes proposed to sector code scorecards", summary: "A draft amendment would change how enterprise and supplier development points are counted.", source: "Sample trade department gazette", date: "2026-12-05", mean: "Your Level 2 status is safe until your certificate expires in May 2027. Ask your verification agency about the draft." },
];

export default function MarketPulse() {
  const { growthSuite } = usePlan();
  // NGOs: no link to Tenders unless they earn income, and NGO words (QA NGO-09, 23 Dec 2026).
  const ngo = useNgoAccount();
  const showTenders = !ngo.isNgo || ngo.goals.has(NGO_GOAL_EARN_INCOME);
  const [cfg, setCfg] = useLocal("bigPulse:settings", { on: false, email: true, freq: "weekly", whatsapp: false, off: [], custom: [] });
  const [add, setAdd] = useState("");
  const [topic, setTopic] = useState("all");
  const topics = [...AUTO_TOPICS.filter(([, t]) => !cfg.off.includes(t)), ...cfg.custom.map((t) => ["custom", t])];
  const names = topics.map(([, t]) => t);
  const feed = SAMPLE_NEWS.filter((n) => names.includes(n.topic) && (topic === "all" || n.topic === topic));
  const set = (patch) => setCfg({ ...cfg, ...patch });
  return (
    <div style={{ padding: 20, display: "grid", gap: 14, maxWidth: 1100 }}>
      <div><h1 style={{ margin: 0, fontSize: 26, color: C.ink }}>My market pulse</h1><p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>{ngo.isNgo ? "News that affects your organisation: your focus areas, provinces, funders and the rules you work under." : "News that affects your organisation: your sector, provinces, commodities, customers and the rules you work under."} {showTenders
        ? <>Tenders and funding calls stay in <a href="/opportunities/tenders" style={{ color: C.plum }}>Tenders</a> and <a href="/opportunities/funding" style={{ color: C.plum }}>Funding</a>.</>
        : <>Funding calls stay in <a href="/opportunities/funding" style={{ color: C.plum }}>Funding calls</a>.</>}</p></div>
      <Card title="Your settings" aside={cfg.on ? "On" : "Off until you turn it on"}>
        <div style={{ display: "grid", gap: 8, fontSize: 14, color: C.body }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={cfg.on} onChange={(e) => set({ on: e.target.checked })} /><strong style={{ color: C.ink }}>{ngo.isNgo ? "Send me news for my organisation" : "Send me market news for my business"}</strong></label>
          {cfg.on && <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ display: "flex", gap: 6 }}><input type="checkbox" checked={cfg.email} onChange={(e) => set({ email: e.target.checked })} />Email digest</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>How often<select aria-label="How often" value={cfg.freq} onChange={(e) => set({ freq: e.target.value })} style={{ ...fld, width: "auto" }}><option value="weekly">Weekly</option><option value="daily" disabled={!growthSuite}>Daily{growthSuite ? "" : " (Growth Suite)"}</option></select></label>
            <span style={{ display: "flex", gap: 6, alignItems: "center", color: C.muted }}><input type="checkbox" disabled />WhatsApp <Pill>Later</Pill></span>
          </div>}
          <span style={{ fontSize: 12, color: C.muted }}>News is chosen automatically. Emails never include your organisation data.</span>
        </div>
      </Card>
      {cfg.on && <>
        <Card title="Topics" aside={growthSuite ? "Add or remove topics" : "From your profile. Custom topics come with Growth Suite."}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {AUTO_TOPICS.map(([k, t]) => { const on = !cfg.off.includes(t); return <button key={t} disabled={!growthSuite} aria-pressed={on} onClick={() => set({ off: on ? [...cfg.off, t] : cfg.off.filter((x) => x !== t) })} style={{ ...btn, padding: "3px 10px", fontSize: 12, background: on ? C.shale : "#fff", color: on ? "#fff" : C.muted, opacity: growthSuite ? 1 : 0.85 }}>{KIND[k]}: {t}</button>; })}
            {cfg.custom.map((t) => <button key={t} onClick={() => set({ custom: cfg.custom.filter((x) => x !== t) })} style={{ ...btn, padding: "3px 10px", fontSize: 12, background: C.teal, color: "#fff", borderColor: C.teal }} aria-label={`Remove ${t}`}>{t} ×</button>)}
          </div>
          {growthSuite && <form onSubmit={(e) => { e.preventDefault(); const t = add.trim(); if (t && !cfg.custom.includes(t)) set({ custom: [...cfg.custom, t] }); setAdd(""); }} style={{ display: "flex", gap: 6, marginTop: 8 }}><input aria-label="Add a topic" value={add} onChange={(e) => setAdd(e.target.value)} style={{ ...fld, width: 260 }} placeholder="For example: chrome, tyres, a competitor" /><button type="submit" style={btn}>Add topic</button></form>}
        </Card>
        <Card title="This week" aside="Sample items in the preview">
          <select aria-label="Filter by topic" value={topic} onChange={(e) => setTopic(e.target.value)} style={{ ...fld, width: "auto", marginBottom: 8 }}><option value="all">All topics</option>{names.map((t) => <option key={t}>{t}</option>)}</select>
          {feed.map((n) => (
            <article key={n.id} style={{ borderBottom: `1px solid ${C.line}`, padding: "10px 0", display: "grid", gap: 4 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill>{n.topic}</Pill><span style={{ fontSize: 12, color: C.muted }}>{n.source} · {n.date}</span></div>
              <strong style={{ fontSize: 15, color: C.ink }}>{n.headline}</strong>
              <span style={{ fontSize: 14, color: C.body }}>{n.summary}</span>
              {growthSuite ? <div style={{ fontSize: 13, color: C.ink, background: C.cream, borderRadius: 8, padding: "6px 10px" }}><strong>What this may mean for you</strong> <Pill fg={C.plum} bg="#EDE7F6">AI-written</Pill><br />{n.mean}</div> : <span style={{ fontSize: 12, color: C.muted }}>With Growth Suite: what this may mean for your organisation.</span>}
              <span style={{ fontSize: 12, color: C.muted }}>Read the original at the source (links open in the live version).</span>
            </article>
          ))}
          {!feed.length && <div style={{ fontSize: 13, color: C.muted }}>No news for these topics this week.</div>}
        </Card>
      </>}
      {!cfg.on && <div style={{ fontSize: 13, color: C.muted }}>Turn it on to see your topics and this week's news.</div>}
    </div>
  );
}
