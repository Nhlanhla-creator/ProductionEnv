/**
 * Supply through the MOS cycle.
 * Forecast: demand from the production plan and inventory cover. Plan: the procurement plan, which says for each
 * category whether it is bought from a catalogue, on quotes or by tender. Execute: the sourcing workspace, where a
 * quote request or a tender is prepared, sent, received, adjudicated and awarded. Report: spend analytics.
 * Sample figures for Ocean Blue.
 */
import React, { useState } from "react";
import { ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { Package, Fuel, FileText, Gavel, Send, Inbox, Scale, Award, Plus, CircleCheck, TriangleAlert, Wallet, PiggyBank, ShieldCheck, Timer } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, PALETTE as P, tint, th, td } from "./ui";
import { legend } from "./period";
import { Donut } from "./finance";

const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 } };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "6px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const rk = (v) => (v >= 1000 ? `R${(v / 1000).toFixed(1)}m` : `R${Math.round(v)}k`);
const grid = (cols) => ({ display: "grid", gridTemplateColumns: cols, gap: 16, alignItems: "start" });

// ─── Forecast: demand and inventory ───────────────────────────────────────────
// Demand follows the production plan: litres a tonne, tyre hours, parts by service hours.
const DEMAND = [
  { m: "Jan", tonnes: 760, diesel: 1.06, tyres: 4, parts: 1.9 }, { m: "Feb", tonnes: 790, diesel: 1.10, tyres: 6, parts: 2.0 },
  { m: "Mar", tonnes: 840, diesel: 1.18, tyres: 5, parts: 2.4 }, { m: "Apr", tonnes: 820, diesel: 1.15, tyres: 8, parts: 2.2 },
  { m: "May", tonnes: 860, diesel: 1.21, tyres: 6, parts: 2.3 }, { m: "Jun", tonnes: 880, diesel: 1.24, tyres: 7, parts: 2.6 },
];
// [item, unit, on hand, daily use, lead time days, min, max, supplier]
const STOCK = [
  ["Diesel 50ppm", "kL", 92, 35, 2, 70, 140, "Bulk fuel contract"],
  ["Cat 777G tyres 27.00R49", "each", 3, 0.17, 84, 4, 8, "Tyre contract"],
  ["Komatsu HD785 tyres", "each", 4, 0.07, 70, 2, 4, "Tyre contract"],
  ["Engine oil 15W-40", "L", 2400, 95, 7, 1500, 4000, "Lubricants catalogue"],
  ["Hydraulic hoses, PC2000 kit", "kit", 2, 0.1, 21, 3, 6, "OEM dealer"],
  ["Ground engaging tools, bucket teeth", "set", 6, 0.2, 14, 4, 10, "Catalogue"],
  ["Emulsion explosives", "t", 38, 4.2, 5, 25, 60, "Explosives contract"],
  ["Air filters, 777G", "each", 9, 0.6, 10, 8, 20, "OEM dealer"],
];

export function SupplyForecast() {
  const rows = STOCK.map(([item, unit, oh, use, lead, min, max, src]) => {
    const days = use ? oh / use : 999;
    const status = days < lead ? "red" : oh <= min ? "amber" : "green";
    return { item, unit, oh, use, lead, min, max, src, days, status };
  });
  const red = rows.filter((r) => r.status === "red").length, amber = rows.filter((r) => r.status === "amber").length;
  return (
    <>
      <Banner title="Demand and inventory" sub="What the production plan will use, and whether stock lasts until the next delivery" icon="package" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard icon={Fuel} color={P.copper} label="Diesel, next 6 months" value="6.9" unit="million litres" delta="Up 14% with the Pit 5 ramp-up" spark={DEMAND.map((d) => d.diesel)} />
        <StatCard icon={Package} color={P.teal} label="Tyres, next 6 months" value="36" unit="tyres" delta="Lead time 12 weeks" spark={DEMAND.map((d) => d.tyres)} />
        <StatCard icon={TriangleAlert} color={P.wine} label="Items that run out before delivery" value={`${red}`} unit={`of ${rows.length}, ${amber} at minimum`} good={red === 0} delta="Order now" />
        <StatCard icon={Wallet} color={P.violet} label="Stock value" value="R6.4m" unit="target R5.5m" good={false} delta="Slow movers R0.9m" />
      </div>
      <div style={grid("minmax(0, 1fr) minmax(0, 1.25fr)")}>
        <Card title="Demand forecast" aside="From the production plan, next 6 months">
          <ResponsiveContainer width="100%" height={240}>
            <ComposedChart data={DEMAND} margin={{ top: 10, right: 6, left: -12 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis yAxisId="l" {...axis} /><YAxis yAxisId="r" orientation="right" {...axis} />
              <Tooltip {...tip} /><Legend {...legend} />
              <Bar yAxisId="l" dataKey="diesel" name="Diesel, million L" fill={P.copper} barSize={20} radius={[5, 5, 0, 0]} />
              <Line yAxisId="r" dataKey="tyres" name="Tyres" stroke={P.teal} strokeWidth={2} />
              <Line yAxisId="l" dataKey="parts" name="Parts, R m" stroke={P.violet} strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 12, color: T.muted }}>Diesel at 1.4 L a tonne, tyres at 5 000 h each, parts by service hours. Change the plan and this updates.</div>
        </Card>
        <Card title="Inventory cover" aside="Days of stock against the supplier's lead time">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Item", "On hand", "Days of cover", "Lead time", "Min to max", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.item}>
                  <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{r.item}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{r.src}</div></td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{r.oh.toLocaleString("en-ZA")} {r.unit}</td>
                  <td style={td}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ position: "relative", width: 70, height: 8, background: "#EEE", borderRadius: 4 }}>
                        <span style={{ position: "absolute", left: 0, top: 0, height: 8, width: `${Math.min(r.days / 90, 1) * 100}%`, background: r.status === "red" ? T.bad : r.status === "amber" ? T.warn : T.good, borderRadius: 4 }} />
                        <span style={{ position: "absolute", top: -3, height: 14, width: 2, left: `${Math.min(r.lead / 90, 1) * 100}%`, background: T.ink }} title="Lead time" />
                      </span>
                      <strong style={{ color: T.ink }}>{Math.round(r.days)}</strong>
                    </div>
                  </td>
                  <td style={td}>{r.lead} days</td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{r.min} to {r.max}</td>
                  <td style={td}>{r.status === "red" ? <Pill color={T.bad} bg={T.badSoft}>Order now</Pill> : r.status === "amber" ? <Pill color={T.warn} bg={T.warnSoft}>At minimum</Pill> : <Pill color={T.good} bg={T.goodSoft}>Covered</Pill>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>The black tick is the lead time. A bar that stops short of it means the item runs out before a new order can arrive.</div>
        </Card>
      </div>
    </>
  );
}

// ─── Plan: procurement plan and buying rules ─────────────────────────────────
export const ROUTES = {
  Catalogue: { color: P.sage, how: "Order from an agreed price list. No quotes needed." },
  Quotes: { color: P.petrol, how: "Ask suppliers for written quotes and pick the best value." },
  Tender: { color: P.violet, how: "Formal tender with a scope, closing date, adjudication and an award." },
};
// [category, annual spend R k, route, current arrangement, ends, next step, when, owner]
const PLAN = [
  ["Diesel", 14800, "Tender", "Bulk fuel contract", "Jun 2027", "Write the tender scope for the 3-year contract", "Feb 2027", "Supply manager"],
  ["Tyres, haul trucks", 3900, "Tender", "Tyre contract", "Mar 2027", "Tender out to 4 suppliers", "Jan 2027", "Supply manager"],
  ["OEM parts, Cat and Komatsu", 6100, "Catalogue", "Dealer price lists", "Rolling", "Check prices against last year", "Mar 2027", "Buyer"],
  ["Lubricants", 1300, "Catalogue", "Lubricants price list", "Dec 2027", "Add the new hydraulic oil to the catalogue", "Jan 2027", "Buyer"],
  ["Explosives and blasting", 3400, "Tender", "Explosives contract", "Sep 2027", "Start the market scan", "Apr 2027", "Drill and blast manager"],
  ["Ground engaging tools", 900, "Quotes", "Ad hoc", "–", "Move to a catalogue with 2 suppliers", "Feb 2027", "Buyer"],
  ["Hydraulic hoses and fittings", 640, "Quotes", "Ad hoc", "–", "Get 3 quotes each month", "Monthly", "Buyer"],
  ["PPE and workwear", 520, "Quotes", "Ad hoc", "–", "Quote round for 2027 sizes", "Jan 2027", "Buyer"],
  ["Security services", 1800, "Tender", "Guarding contract", "Jul 2027", "Renew or re-tender", "Mar 2027", "Admin manager"],
  ["Equipment hire", 2200, "Quotes", "Hire on demand", "–", "Framework with 2 hire firms", "Feb 2027", "Supply manager"],
];

export function ProcurementPlan() {
  const [limits, setLimits] = useState({ quotes: 50, tender: 1000 });
  const [plan, setPlan] = useState(PLAN);
  const total = plan.reduce((n, r) => n + r[1], 0);
  const by = Object.keys(ROUTES).map((r) => [r, plan.filter((x) => x[2] === r).reduce((n, x) => n + x[1], 0)]);
  const route = (v) => (v >= limits.tender ? "Tender" : v >= limits.quotes ? "Quotes" : "Catalogue");
  return (
    <>
      <Banner title="Procurement plan" sub="What gets tendered, what goes out for quotes and what sits in a catalogue" icon="package" />
      <div style={grid("minmax(0, 1.7fr) minmax(260px, 1fr)")}>
        <Card title="Plan by category" aside={`${rk(total)} a year across ${plan.length} categories`}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Category", "Spend a year", "How we buy", "Now on", "Ends", "Next step", "When", "Owner"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{plan.map((r, i) => {
                const rule = route(r[1] / (r[2] === "Catalogue" ? 12 : 1));
                return (
                  <tr key={r[0]}>
                    <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{r[0]}</td>
                    <td style={td}>{rk(r[1])}</td>
                    <td style={td}>
                      <select aria-label={`How we buy ${r[0]}`} value={r[2]} onChange={(e) => setPlan(plan.map((x, j) => (j === i ? [x[0], x[1], e.target.value, ...x.slice(3)] : x)))} style={{ ...fld, borderLeft: `4px solid ${ROUTES[r[2]].color}`, padding: "4px 6px" }}>{Object.keys(ROUTES).map((k) => <option key={k}>{k}</option>)}</select>
                      {r[2] === "Quotes" && rule === "Tender" && <div style={{ fontSize: 11, color: T.bad, marginTop: 2 }}>Above the tender limit</div>}
                    </td>
                    <td style={{ ...td, fontSize: 12 }}>{r[3]}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{r[4]}</td>
                    <td style={{ ...td, fontSize: 12 }}>{r[5]}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{r[6]}</td>
                    <td style={{ ...td, fontSize: 12 }}>{r[7]}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Card>
        <div style={{ display: "grid", gap: 16 }}>
          <Card title="Buying rules" aside="Your procurement policy">
            <div style={{ display: "grid", gap: 10, fontSize: 13 }}>
              {Object.entries(ROUTES).map(([k, r]) => (
                <div key={k} style={{ borderLeft: `4px solid ${r.color}`, paddingLeft: 10 }}>
                  <strong style={{ color: T.ink }}>{k}</strong>
                  <div style={{ color: T.muted, fontSize: 12 }}>{r.how}</div>
                  <div style={{ color: T.body, fontSize: 12, marginTop: 3 }}>
                    {k === "Catalogue" && <>Any order on an agreed price list, or below R{limits.quotes}k</>}
                    {k === "Quotes" && <>From R<input aria-label="Quotes from, R thousand" type="number" value={limits.quotes} onChange={(e) => setLimits({ ...limits, quotes: Number(e.target.value) })} style={{ ...fld, width: 64, padding: "2px 5px" }} />k: three written quotes</>}
                    {k === "Tender" && <>From R<input aria-label="Tender from, R thousand" type="number" value={limits.tender} onChange={(e) => setLimits({ ...limits, tender: Number(e.target.value) })} style={{ ...fld, width: 70, padding: "2px 5px" }} />k a year: formal tender</>}
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Spend by route" aside="Share of the year's spend">
            <Donut title="How the money is bought" data={by.filter((b) => b[1])} />
          </Card>
        </div>
      </div>
    </>
  );
}

// ─── Execute: sourcing workspace ─────────────────────────────────────────────
export const SOURCING_STAGES = ["Draft", "Sent", "Responses in", "Adjudication", "Awarded"];
const STAGE_ICON = { Draft: FileText, Sent: Send, "Responses in": Inbox, Adjudication: Scale, Awarded: Award };
const EVENTS = [
  {
    id: "T-2027-01", kind: "Tender", title: "Haul truck tyres, 3-year supply", category: "Tyres, haul trucks", value: 11700, stage: "Adjudication", closes: "4 Dec 2026", owner: "Supply manager",
    weights: { Price: 60, "Lead time and stock": 15, "Technical and service": 15, "B-BBEE and local": 10 },
    bids: [
      { s: "Tyre Corp SA", price: 11200, scores: { "Lead time and stock": 8, "Technical and service": 9, "B-BBEE and local": 6 }, bbbee: 2, docs: true, note: "Holds 6 tyres in Witbank" },
      { s: "Mpumalanga Tyre Services", price: 11850, scores: { "Lead time and stock": 9, "Technical and service": 8, "B-BBEE and local": 10 }, bbbee: 1, docs: true, note: "Black-owned, Emalahleni; fitting on site" },
      { s: "GlobalTread Mining", price: 10600, scores: { "Lead time and stock": 5, "Technical and service": 7, "B-BBEE and local": 4 }, bbbee: 4, docs: false, note: "No tax clearance yet; imports, 16-week lead time" },
      { s: "Bandag Highveld", price: 12400, scores: { "Lead time and stock": 7, "Technical and service": 8, "B-BBEE and local": 7 }, bbbee: 2, docs: true, note: "Includes retreading" },
    ],
  },
  {
    id: "Q-0412", kind: "Quotes", title: "Hydraulic hoses for PC2000, December", category: "Hydraulic hoses and fittings", value: 85, stage: "Responses in", closes: "11 Dec 2026", owner: "Buyer",
    weights: { Price: 70, "Lead time and stock": 30 },
    bids: [
      { s: "Hosetech Witbank", price: 79, scores: { "Lead time and stock": 9 }, bbbee: 1, docs: true, note: "Same-day" },
      { s: "Pirtek Middelburg", price: 84, scores: { "Lead time and stock": 8 }, bbbee: 3, docs: true, note: "Next day" },
      { s: "OEM dealer", price: 112, scores: { "Lead time and stock": 7 }, bbbee: 4, docs: true, note: "Genuine parts, 3 days" },
    ],
  },
  { id: "Q-0413", kind: "Quotes", title: "PPE and workwear, 2027 issue", category: "PPE and workwear", value: 410, stage: "Sent", closes: "18 Dec 2026", owner: "Buyer", weights: { Price: 70, "Lead time and stock": 30 }, bids: [], invited: ["Workwear Direct", "SafeCo Emalahleni", "Khumalo PPE Supplies"] },
  { id: "T-2027-02", kind: "Tender", title: "Bulk diesel supply, 3 years", category: "Diesel", value: 44400, stage: "Draft", closes: "Mar 2027", owner: "Supply manager", weights: { Price: 70, "Lead time and stock": 10, "Technical and service": 10, "B-BBEE and local": 10 }, bids: [] },
  { id: "Q-0409", kind: "Quotes", title: "Bucket teeth, PC2000", category: "Ground engaging tools", value: 120, stage: "Awarded", closes: "27 Nov 2026", owner: "Buyer", weights: { Price: 80, "Lead time and stock": 20 }, bids: [{ s: "GET Supplies", price: 112, scores: { "Lead time and stock": 8 }, bbbee: 1, docs: true, note: "Awarded" }], award: "GET Supplies" },
];

function scoreBids(ev) {
  if (!ev.bids.length) return [];
  const low = Math.min(...ev.bids.map((b) => b.price));
  return ev.bids.map((b) => {
    const parts = Object.entries(ev.weights).map(([k, w]) => [k, k === "Price" ? (low / b.price) * w : ((b.scores[k] || 0) / 10) * w]);
    return { ...b, parts, total: b.docs ? parts.reduce((n, p) => n + p[1], 0) : 0 };
  }).sort((a, b) => b.total - a.total);
}

export function SourcingWorkspace() {
  const [events, setEvents] = useState(EVENTS);
  const [pick, setPick] = useState(EVENTS[0].id);
  const [kindFilter, setKindFilter] = useState("all");
  const [draft, setDraft] = useState(null);
  const ev = events.find((e) => e.id === pick) || events[0];
  const ranked = scoreBids(ev);
  const shown = events.filter((e) => kindFilter === "all" || e.kind === kindFilter);
  const move = (stage, extra = {}) => setEvents(events.map((e) => (e.id === ev.id ? { ...e, stage, ...extra } : e)));
  const create = () => {
    if (!draft.title.trim()) return;
    const n = { id: `${draft.kind === "Tender" ? "T-2027-" : "Q-0"}${420 + events.length}`, kind: draft.kind, title: draft.title.trim(), category: draft.category, value: Number(draft.value) || 0, stage: "Draft", closes: draft.closes || "Not set", owner: "You", weights: draft.kind === "Tender" ? { Price: 60, "Lead time and stock": 15, "Technical and service": 15, "B-BBEE and local": 10 } : { Price: 70, "Lead time and stock": 30 }, bids: [] };
    setEvents([n, ...events]); setPick(n.id); setDraft(null);
  };
  return (
    <>
      <Banner title="Sourcing workspace" sub="Prepare a quote request or a tender, send it, take in responses, adjudicate and award" icon="package" />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {SOURCING_STAGES.map((s, i) => {
          const I = STAGE_ICON[s]; const n = events.filter((e) => e.stage === s).length;
          return (
            <div key={s} style={{ flex: "1 1 150px", display: "flex", alignItems: "center", gap: 10, background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 12px" }}>
              <span style={{ width: 32, height: 32, borderRadius: 9, background: `${[P.slate, P.petrol, P.teal, P.violet, P.sage][i]}1F`, display: "grid", placeItems: "center" }}><I size={16} color={[P.slate, P.petrol, P.teal, P.violet, P.sage][i]} aria-hidden="true" /></span>
              <div><div style={{ fontSize: 20, fontWeight: 800, color: T.ink, lineHeight: 1 }}>{n}</div><div style={{ fontSize: 12, color: T.muted }}>{s}</div></div>
            </div>
          );
        })}
      </div>
      <div style={grid("minmax(260px, 0.8fr) minmax(0, 2fr)")}>
        <Card title="Sourcing events" aside={`${events.length} this quarter`}>
          <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
            {[["all", "All"], ["Quotes", "Quotes"], ["Tender", "Tenders"]].map(([id, l]) => <button key={id} aria-pressed={kindFilter === id} onClick={() => setKindFilter(id)} style={kindFilter === id ? { ...dark, padding: "3px 10px" } : { ...btn, padding: "3px 10px" }}>{l}</button>)}
            <span style={{ flex: 1 }} />
            <button style={dark} onClick={() => setDraft({ kind: "Quotes", title: "", category: PLAN[5][0], value: "", closes: "" })}><Plus size={13} aria-hidden="true" /> New</button>
          </div>
          {draft && (
            <div style={{ display: "grid", gap: 6, background: T.cream, borderRadius: 10, padding: 10, marginBottom: 10 }}>
              <div style={{ display: "flex", gap: 6 }}>
                {["Quotes", "Tender"].map((k) => <button key={k} aria-pressed={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })} style={draft.kind === k ? { ...dark, flex: 1, justifyContent: "center", background: ROUTES[k].color, borderColor: ROUTES[k].color } : { ...btn, flex: 1, justifyContent: "center" }}>{k === "Quotes" ? "Request quotes" : "Run a tender"}</button>)}
              </div>
              <div style={{ fontSize: 12, color: T.muted }}>{ROUTES[draft.kind].how} It also appears in My Applications: Products and services, so matched suppliers can respond.</div>
              <input aria-label="What are you buying" placeholder="What are you buying?" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} style={fld} />
              <select aria-label="Category" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} style={fld}>{PLAN.map((r) => <option key={r[0]}>{r[0]}</option>)}</select>
              <div style={{ display: "flex", gap: 6 }}>
                <input aria-label="Estimated value, R thousand" placeholder="Value, R k" type="number" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} style={{ ...fld, flex: 1, minWidth: 0 }} />
                <input aria-label="Closing date" placeholder="Closes" value={draft.closes} onChange={(e) => setDraft({ ...draft, closes: e.target.value })} style={{ ...fld, flex: 1, minWidth: 0 }} />
              </div>
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}><button style={btn} onClick={() => setDraft(null)}>Cancel</button><button style={dark} onClick={create}>Create draft</button></div>
            </div>
          )}
          <div style={{ display: "grid", gap: 6 }}>
            {shown.map((e) => (
              <button key={e.id} onClick={() => setPick(e.id)} style={{ all: "unset", cursor: "pointer", border: `1px solid ${e.id === ev.id ? ROUTES[e.kind].color : T.line}`, borderLeft: `5px solid ${ROUTES[e.kind].color}`, background: e.id === ev.id ? `${ROUTES[e.kind].color}12` : "#fff", borderRadius: 10, padding: "8px 10px", display: "grid", gap: 3 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 6, fontSize: 11, color: T.muted }}><span>{e.id} · {e.kind === "Tender" ? "Tender" : "Quotes"}</span><span>{rk(e.value)}</span></div>
                <strong style={{ fontSize: 13, color: T.ink }}>{e.title}</strong>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span style={{ color: T.body }}>{e.stage}</span><span style={{ color: T.muted }}>Closes {e.closes}</span></div>
              </button>
            ))}
          </div>
        </Card>

        <Card title={ev.title} aside={`${ev.id} · ${ev.category} · ${rk(ev.value)} · owner ${ev.owner}`}>
          <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 14, flexWrap: "wrap" }}>
            {SOURCING_STAGES.map((s, i) => {
              const at = SOURCING_STAGES.indexOf(ev.stage); const done = i < at, on = i === at;
              return (
                <React.Fragment key={s}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: on ? 800 : 600, color: on ? "#fff" : done ? T.good : T.muted, background: on ? ROUTES[ev.kind].color : "transparent", borderRadius: 999, padding: "4px 10px" }}>{done ? <CircleCheck size={13} aria-hidden="true" /> : null}{s}</span>
                  {i < SOURCING_STAGES.length - 1 && <span style={{ width: 18, height: 2, background: done ? T.good : T.line }} />}
                </React.Fragment>
              );
            })}
          </div>

          {ev.stage === "Draft" && (
            <div style={{ display: "grid", gap: 10 }}>
              <div style={grid("minmax(0, 1fr) minmax(0, 1fr)")}>
                <div style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 12 }}>
                  <strong style={{ color: T.ink, fontSize: 13 }}>Pack to send</strong>
                  {(ev.kind === "Tender" ? ["Scope of work and quantities", "Specification and standards", "Commercial terms and draft contract", "Returnable documents: tax clearance, B-BBEE certificate, CSD number", "Evaluation criteria and weights", "Briefing date and closing date"] : ["What, how many, by when", "Delivery address", "Quote valid for 30 days"]).map((x, i) => (
                    <label key={x} style={{ display: "flex", gap: 6, fontSize: 13, color: T.body, marginTop: 6 }}><input type="checkbox" defaultChecked={i < 2} /> {x}</label>
                  ))}
                </div>
                <div style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 12 }}>
                  <strong style={{ color: T.ink, fontSize: 13 }}>Suppliers to invite</strong>
                  {[["Masakhane Fuels", 91, "Level 1, black-owned, Emalahleni", "Shortlisted"], ["Engen Bulk", 86, "Level 2, national", "Shortlisted"], ["Sasol Fuel Supply", 82, "Level 2, Secunda", "Viewed"], ["Total Energies Mining", 74, "Level 4, national", "New Match"]].map(([n, m, d, st], i) => (
                    <label key={n} style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 8, alignItems: "center", fontSize: 13, color: T.body, marginTop: 8 }}>
                      <input type="checkbox" defaultChecked={i !== 3} />
                      <span><strong style={{ color: T.ink }}>{n}</strong><span style={{ display: "block", fontSize: 11, color: T.muted }}>{d}. {st}</span></span>
                      <Pill color={m >= 85 ? T.good : T.body} bg={m >= 85 ? T.goodSoft : "#F2F2F2"}>{m}% match</Pill>
                    </label>
                  ))}
                  <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>From My Matches: Suppliers. Match % scores each supplier against this request; their tax clearance and B-BBEE certificate come from their profile.</div>
                </div>
              </div>
              <button style={{ ...dark, justifySelf: "start" }} onClick={() => move("Sent")}><Send size={13} aria-hidden="true" /> Send to suppliers</button>
            </div>
          )}

          {ev.stage === "Sent" && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 13, color: T.body }}>Sent to {(ev.invited || ["3 suppliers"]).join(", ")}. Closes {ev.closes}.</div>
              {(ev.invited || []).map((s, i) => <div key={s} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${T.line}` }}><span>{s}</span>{i === 0 ? <Pill color={T.good} bg={T.goodSoft}>Quote Received</Pill> : <Pill color={T.warn} bg={T.warnSoft}>Quote Requested</Pill>}</div>)}
              <div style={{ display: "flex", gap: 6 }}><button style={btn}>Send a reminder</button><button style={dark} onClick={() => move("Responses in")}>Close and open responses</button></div>
            </div>
          )}

          {["Responses in", "Adjudication", "Awarded"].includes(ev.stage) && ranked.length > 0 && (
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ fontSize: 12, color: T.muted }}>Weights: {Object.entries(ev.weights).map(([k, w]) => `${k} ${w}`).join(", ")}. Price scores the lowest valid bid in full. A bid missing returnable documents scores zero.</div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr>{["Rank", "Supplier", "Bid price", ...Object.entries(ev.weights).map(([k, w]) => `${k} (${w})`), "Total (100)", "Documents"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                  <tbody>{ranked.map((b, i) => (
                    <tr key={b.s} style={{ background: i === 0 && b.docs ? T.goodSoft : "transparent" }}>
                      <td style={{ ...td, fontWeight: 800, color: T.ink }}>{b.docs ? i + 1 : "–"}</td>
                      <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{b.s}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>B-BBEE level {b.bbbee}. {b.note}</div></td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{rk(b.price)}</td>
                      {b.parts.map(([k, v]) => <td key={k} style={td}>{v.toFixed(1)}</td>)}
                      <td style={{ ...td, fontWeight: 800, color: T.ink }}>{b.total.toFixed(1)}</td>
                      <td style={td}>{b.docs ? <Pill color={T.good} bg={T.goodSoft}>Complete</Pill> : <Pill color={T.bad} bg={T.badSoft}>Missing</Pill>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              {ev.stage !== "Awarded" ? (
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: T.cream, borderRadius: 10, padding: "10px 12px" }}>
                  <Gavel size={18} color={T.ink} aria-hidden="true" />
                  <div style={{ flex: 1, fontSize: 13, color: T.ink, minWidth: 240 }}>
                    <strong>Recommendation:</strong> award to {ranked[0].s} at {rk(ranked[0].price)}.
                    {ranked.find((b) => !b.docs) && ` ${ranked.find((b) => !b.docs).s} was cheapest but is disqualified for missing documents.`}
                    {ev.kind === "Tender" && " Needs sign-off by the managing director (above R1m)."}
                  </div>
                  {ev.stage === "Responses in" && <button style={btn} onClick={() => move("Adjudication")}>Send to adjudication</button>}
                  <button style={dark} onClick={() => move("Awarded", { award: ranked[0].s })}><Award size={13} aria-hidden="true" /> Award</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 10, alignItems: "center", background: T.goodSoft, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: T.ink }}>
                  <CircleCheck size={18} color={T.good} aria-hidden="true" /> Awarded to <strong>{ev.award}</strong>. {ev.kind === "Tender" ? "Contract goes to Legal for signature; the prices load into the catalogue." : "Purchase order raised."} Unsuccessful suppliers are told why.
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

// ─── Report: spend analytics ─────────────────────────────────────────────────
const SPEND_MONTHS = [
  { m: "Jul", Fuel: 1180, Tyres: 290, Parts: 520, Explosives: 270, Other: 410, onContract: 82 },
  { m: "Aug", Fuel: 1210, Tyres: 340, Parts: 610, Explosives: 280, Other: 430, onContract: 80 },
  { m: "Sep", Fuel: 1240, Tyres: 310, Parts: 480, Explosives: 300, Other: 390, onContract: 84 },
  { m: "Oct", Fuel: 1090, Tyres: 260, Parts: 540, Explosives: 240, Other: 450, onContract: 79 },
  { m: "Nov", Fuel: 1250, Tyres: 380, Parts: 500, Explosives: 290, Other: 420, onContract: 85 },
  { m: "Dec", Fuel: 1230, Tyres: 330, Parts: 560, Explosives: 285, Other: 400, onContract: 86 },
];
const SUPPLIERS = [["Bulk fuel contract", 7200, "Contract", 2], ["Cat dealer", 2100, "Catalogue", 4], ["Tyre Corp SA", 1900, "Contract", 2], ["Explosives contract", 1665, "Contract", 1], ["Komatsu dealer", 1060, "Catalogue", 4], ["Hosetech Witbank", 420, "Quotes", 1], ["Equipment hire firms", 390, "Quotes", 3], ["Other (64 suppliers)", 1580, "Mixed", null]];
const SAVINGS = [["Hoses: 3 quotes instead of the dealer", 33, "Q-0412"], ["Bucket teeth catalogue price", 18, "Q-0409"], ["Diesel rebate claimed on time", 410, "SARS"], ["Tyre rotation, fewer early scraps", 120, "Engineering"]];

export function SpendAnalytics() {
  const cats = ["Fuel", "Tyres", "Parts", "Explosives", "Other"];
  const colors = [P.copper, P.teal, P.violet, P.wine, P.slate];
  const total = SPEND_MONTHS.reduce((n, r) => n + cats.reduce((s, c) => s + r[c], 0), 0);
  const last = SPEND_MONTHS[5];
  const lastTotal = cats.reduce((s, c) => s + last[c], 0);
  const top3 = SUPPLIERS.slice(0, 3).reduce((n, s) => n + s[1], 0);
  return (
    <>
      <Banner title="Spend analytics" sub="What we spent, with whom, how we bought it and what we saved" icon="coins" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <StatCard icon={Wallet} color={P.copper} label="Spend this month" value={rk(lastTotal)} unit={`${rk(total)} in six months`} spark={SPEND_MONTHS.map((r) => cats.reduce((s, c) => s + r[c], 0))} />
        <StatCard icon={ShieldCheck} color={P.teal} label="Spend on contract or catalogue" value={`${last.onContract}%`} unit="target 90%" good={false} delta="14% bought off contract" spark={SPEND_MONTHS.map((r) => r.onContract)} />
        <StatCard icon={PiggyBank} color={P.sage} label="Savings this quarter" value={rk(SAVINGS.reduce((n, s) => n + s[1], 0))} unit="against last price paid" good delta="4 initiatives" />
        <StatCard icon={Scale} color={P.violet} label="Local and B-BBEE spend" value="72%" unit="target 70%" good delta="Black-owned 46%" />
        <StatCard icon={Timer} color={P.petrol} label="Request to order" value="3.2" unit="days, target 2" good={false} delta="Tenders excluded" />
      </div>
      <div style={grid("minmax(0, 1.5fr) minmax(0, 1fr)")}>
        <Card title="Spend by category" aside="R thousand a month, with share bought on contract">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={SPEND_MONTHS} margin={{ top: 10, right: 6, left: -6 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis yAxisId="l" {...axis} /><YAxis yAxisId="r" orientation="right" domain={[60, 100]} {...axis} />
              <Tooltip {...tip} /><Legend {...legend} />
              {cats.map((c, i) => <Bar key={c} yAxisId="l" dataKey={c} stackId="s" fill={colors[i]} barSize={26} />)}
              <Line yAxisId="r" dataKey="onContract" name="On contract, %" stroke={T.ink} strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Where the money went" aside="Six months">
          <div style={grid("1fr 1fr")}>
            <Donut title="By category" data={cats.map((c) => [c, SPEND_MONTHS.reduce((n, r) => n + r[c], 0)])} size={116} />
            <Donut title="By how we bought" data={[["Contract", 10765], ["Catalogue", 3160], ["Quotes", 810], ["Off contract", 1580]]} size={116} />
          </div>
        </Card>
      </div>
      <div style={grid("minmax(0, 1.3fr) minmax(0, 1fr)")}>
        <Card title="Top suppliers" aside={`Top 3 take ${Math.round((top3 / total) * 100)}% of spend`}>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={SUPPLIERS.map(([s, v]) => ({ s, v }))} layout="vertical" margin={{ top: 4, right: 20, left: 40 }}>
              <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="s" width={130} {...axis} />
              <Tooltip {...tip} formatter={(v) => [rk(v), "Spend"]} />
              <Bar dataKey="v" fill={P.petrol} radius={[0, 5, 5, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Savings and price movement" aside="This quarter">
          {SAVINGS.map(([k, v, src]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, padding: "7px 0", borderBottom: `1px solid ${T.line}` }}><span style={{ color: T.body }}>{k}<span style={{ display: "block", fontSize: 11, color: T.muted }}>{src}</span></span><strong style={{ color: T.good }}>{rk(v)}</strong></div>)}
          <div style={{ display: "grid", gap: 4, marginTop: 10, fontSize: 12 }}>
            {[["Diesel price a litre", "+3.8%", false], ["777G tyre price", "+6.1%", false], ["Engine oil", "−2.0%", true]].map(([k, v, ok]) => <div key={k} style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: T.muted }}>{k}, vs six months ago</span><strong style={{ color: ok ? T.good : T.bad }}>{v}</strong></div>)}
          </div>
        </Card>
      </div>
    </>
  );
}

// ─── Execute: suppliers and what their contracts promise ─────────────────────
// [supplier, contract, ends, spend a year R k, [[KPI agreed in the contract, agreed, actual, met]]]
const SUPPLIER_CONTRACTS = [
  ["Bulk fuel contract", "Diesel supply", "Jun 2027", 14800, [["Delivered within 24 hours of order", "98%", "96%", false], ["Fuel quality certificate per load", "100%", "100%", true], ["Invoice matches delivery note", "99%", "97%", false]]],
  ["Tyre Corp SA", "777G and HD785 tyres", "Mar 2027", 3900, [["777G tyres held in Witbank stock", "6", "3", false], ["Fitting on site within 8 hours", "95%", "92%", false], ["Scrap report per tyre", "100%", "100%", true]]],
  ["Explosives contract", "Bulk emulsion and accessories", "Sep 2027", 3400, [["Delivered for the blast plan", "100%", "100%", true], ["Shot-firer on site", "Every blast", "Every blast", true]]],
  ["Cat dealer", "Parts and support agreement", "Rolling", 2100, [["Parts filled first time", "90%", "81%", false], ["Critical parts within 48 hours", "95%", "88%", false], ["Field technician within 24 hours", "95%", "97%", true]]],
  ["Guarding contract", "Site security", "Jul 2027", 1800, [["Guards on post per shift", "6", "6", true], ["Incident reports within 2 hours", "100%", "100%", true]]],
];

export function SupplierManagement() {
  const [pick, setPick] = useState(SUPPLIER_CONTRACTS[0][0]);
  const rows = SUPPLIER_CONTRACTS.map(([s, c, end, spend, kpis]) => ({ s, c, end, spend, kpis, met: kpis.filter((k) => k[3]).length }));
  const sel = rows.find((r) => r.s === pick);
  return (
    <>
      <Banner title="Suppliers and their contracts" sub="Each supplier is held to what their contract says. These KPIs are pulled from the contracts automatically." icon="handshake" />
      <div style={grid("minmax(0, 1.1fr) minmax(0, 1fr)")}>
        <Card title="Key suppliers" aside="Select one to see its contract KPIs">
          <div style={{ display: "grid", gap: 8 }}>
            {rows.map((r) => {
              const p = Math.round((r.met / r.kpis.length) * 100); const c = p === 100 ? T.good : p >= 50 ? T.warn : T.bad;
              return (
                <button key={r.s} onClick={() => setPick(r.s)} style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", background: r.s === pick ? tint(P.olive, "14") : "#fff", border: `1px solid ${r.s === pick ? P.olive : T.line}`, borderLeft: `5px solid ${c}`, borderRadius: 10, padding: "9px 12px" }}>
                  <div><strong style={{ color: T.ink, fontSize: 13 }}>{r.s}</strong><div style={{ fontSize: 12, color: T.muted }}>{r.c}. Ends {r.end}. {rk(r.spend)} a year</div></div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ display: "flex", gap: 3, justifyContent: "flex-end" }}>{r.kpis.map((k) => <span key={k[0]} title={k[0]} style={{ width: 12, height: 12, borderRadius: 3, background: k[3] ? T.good : T.bad }} />)}</div>
                    <div style={{ fontSize: 11, color: c, fontWeight: 700, marginTop: 3 }}>{r.met} of {r.kpis.length} met</div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
        <Card title={`${sel.s}: what the contract promises`} aside={`${sel.c}, ends ${sel.end}`}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Agreed in the contract", "Agreed", "This month", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{sel.kpis.map(([k, a, now, ok]) => (
                <tr key={k}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{k}</td><td style={td}>{a}</td><td style={{ ...td, fontWeight: 800, color: ok ? T.good : T.bad }}>{now}</td><td style={td}>{ok ? <Pill color={T.good} bg={T.goodSoft}>Met</Pill> : <Pill color={T.bad} bg={T.badSoft}>Missed</Pill>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          {sel.met < sel.kpis.length && <div style={{ marginTop: 10, fontSize: 13, color: T.ink, background: T.cream, borderRadius: 10, padding: "8px 10px" }}><strong>Next step:</strong> raise the misses at the monthly supplier meeting, and check whether the contract allows a penalty or credit.</div>}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Only what the contract says is tracked here. Add other supplier KPIs under KPIs and targets, Suppliers.</div>
        </Card>
      </div>
    </>
  );
}
