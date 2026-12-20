/**
 * Supply through the MOS cycle.
 * Forecast: demand from the production plan and inventory cover. Plan: the procurement plan, which says for each
 * category whether it is bought from a catalogue, on quotes or by tender. Execute: the sourcing workspace, where a
 * quote request or a tender is prepared, sent, received, adjudicated and awarded. Report: spend analytics.
 * Sample figures for Ocean Blue.
 */
import React, { useState } from "react";
import { ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { Package, Fuel, FileText, Gavel, Send, Inbox, Scale, Award, Plus, CircleCheck, TriangleAlert, Wallet, PiggyBank, ShieldCheck, Timer } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, PALETTE as P, tint, th, td } from "./ui";
import { useFnView, shows, FnViewChips } from "./fnView";
import { legend } from "./period";
import { Donut } from "./finance";
import { EditableCard, useSession } from "./setupEdit";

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

// Work views inside Supply, led by the same supply manager.
export const SUPPLY_VIEWS = [
  { id: "all", label: "All Supply" },
  { id: "buying", label: "Buying and sourcing" },
  { id: "suppliers", label: "Suppliers and contracts" },
  { id: "inventory", label: "Inventory and materials" },
];
export const SupplyViewChips = () => <FnViewChips fn="supply" views={SUPPLY_VIEWS} note="One Supply function, led by the supply manager. Start with what could stop delivery." />;

// Projected shortages, earliest impact first. Usable stock is net of reservations. Intermittent spares use a
// minimum holding and dated job demand, because days of cover would mislead.
// [item, basis, impact date, sort key, next receipt, receipt confirmed, gap, what it affects, owner]
const SHORTAGES = [
  ["Hydraulic pump, PC2000 and 777G (critical spare)", "Minimum holding 2; 0 usable", "Now", 0, "None: request waiting for quotes", false, "2 pumps", "HT-07 down since 04:10 (WO-4471)", "Buyer"],
  ["Hydraulic hose kit, PC2000", "2 usable, 1 reserved for the 22 Dec service", "22 Dec", 11, "30 Dec, estimated", false, "1 kit", "PC2000 22 Dec service", "Buyer"],
  ["Cat 777G tyres 27.00R49", "3 usable; about 1 fitted a week", "29 Dec", 18, "Mar 2027 after the tyre tender, estimated", false, "11 tyres to cover the 12-week lead time", "Haul trucks HT-01 to HT-12", "Supply manager"],
  ["Komatsu HD785 tyres", "4 usable; about 1 fitted every 2 weeks", "6 Feb", 57, "None ordered", false, "1 tyre", "HD785 haul trucks", "Supply manager"],
];

export function SupplyForecast() {
  const [view] = useFnView("supply");
  const [cat, setCat] = useState("diesel");
  const [raised, setRaised] = useSession("supply:raised", {});
  const rows = STOCK.map(([item, unit, oh, use, lead, min, max, src]) => {
    const days = use ? oh / use : 999;
    const status = days < lead ? "red" : oh <= min ? "amber" : "green";
    return { item, unit, oh, use, lead, min, max, src, days, status };
  });
  const red = rows.filter((r) => r.status === "red");
  const amber = rows.filter((r) => r.status === "amber").length;
  const CATS = { diesel: ["Diesel", "million litres", P.copper], tyres: ["Tyres", "tyres fitted", P.teal], parts: ["Parts", "R million", P.violet] };
  return (
    <>
      <Banner title="Demand and inventory" sub="What the plan will use, and what runs short before the next delivery" icon="package" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard icon={Fuel} color={P.copper} label="Diesel, Jan to Jun 2027" value="6.9" unit="million litres" delta="Up 14% with the Pit 5 ramp-up" spark={DEMAND.map((d) => d.diesel)} />
        <StatCard icon={TriangleAlert} color={P.wine} label="Projected to run out before delivery" value={`${red.length} of ${rows.length}`} unit={`stock items; ${amber} at minimum`} good={red.length === 0} delta="Two tyre sizes and the hose kit" />
        <StatCard icon={Package} color={P.teal} label="Stock-outs this month (observed)" value="3" unit="requests that could not be filled" good={false} />
        <StatCard icon={Wallet} color={P.violet} label="Stock value, today" value="R6.4m" unit="target R5.5m" good={false} delta="Slow movers R0.9m" />
      </div>
      {shows(view, "inventory", "buying") && (
        <Card title="Projected shortages, earliest impact first" aside="An alert raises a request for the buyer. It never places an order by itself.">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
              <thead><tr>{["Item", "Short from", "Next receipt", "Gap", "Affects", "Owner", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{SHORTAGES.map((r) => (
                <tr key={r[0]}>
                  <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{r[0]}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{r[1]}</div></td>
                  <td style={{ ...td, fontWeight: 800, color: r[3] <= 14 ? T.bad : T.warn, whiteSpace: "nowrap" }}>{r[2]}</td>
                  <td style={{ ...td, fontSize: 12 }}>{r[4]}<div style={{ color: r[5] ? T.good : T.muted }}>{r[5] ? "Confirmed by the supplier" : "Not confirmed"}</div></td>
                  <td style={{ ...td, fontSize: 12 }}>{r[6]}</td>
                  <td style={{ ...td, fontSize: 12 }}>{r[7]}</td>
                  <td style={{ ...td, fontSize: 12 }}>{r[8]}</td>
                  <td style={td}>{raised[r[0]] ? <Pill color={T.good} bg={T.goodSoft}>Request raised</Pill> : <button style={btn} onClick={() => setRaised({ ...raised, [r[0]]: true })}>Raise request</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
      <div style={grid("minmax(0, 1fr) minmax(0, 1.25fr)")}>
        {shows(view, "buying") && <Card title="Demand forecast, Jan to Jun 2027" aside="From the production and maintenance plans">
          <div role="radiogroup" aria-label="Demand category" style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            {Object.entries(CATS).map(([k, [l]]) => <button key={k} role="radio" aria-checked={cat === k} onClick={() => setCat(k)} style={cat === k ? { ...dark, padding: "3px 10px" } : { ...btn, padding: "3px 10px" }}>{l}</button>)}
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={DEMAND} margin={{ top: 10, right: 6, left: -12 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} />
              <Tooltip {...tip} />
              <Bar dataKey={cat} name={`${CATS[cat][0]}, ${CATS[cat][1]}`} fill={CATS[cat][2]} barSize={26} radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 12, color: T.muted }}>{CATS[cat][0]} in {CATS[cat][1]}. Diesel at 1.4 L a tonne, tyres at 5 000 h each, parts by service hours. One unit per chart.</div>
        </Card>}
        {shows(view, "inventory") && <Card title="Inventory cover" aside="Days of usable stock against the supplier's lead time">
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
                  <td style={td}>{r.status === "red" ? <Pill color={T.bad} bg={T.badSoft}>Runs out first</Pill> : r.status === "amber" ? <Pill color={T.warn} bg={T.warnSoft}>At minimum</Pill> : <Pill color={T.good} bg={T.goodSoft}>Covered</Pill>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Cover uses the last 30 days' use. The black tick is the lead time: a bar that stops short of it runs out before a new order can arrive.</div>
        </Card>}
        {shows(view, "suppliers") && <Card title="Supplier contracts ending in 2027" aside="Renew, re-tender or replace">
          {[["Tyre contract", "Mar 2027", "Tender out in January"], ["Bulk fuel contract", "Jun 2027", "Tender scope in February"], ["Guarding contract", "Jul 2027", "Renew or re-tender in March"], ["Explosives contract", "Sep 2027", "Market scan in April"]].map(([c, e, n]) => (
            <div key={c} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span><strong style={{ color: T.ink }}>{c}</strong><span style={{ display: "block", fontSize: 12, color: T.muted }}>{n}</span></span><strong style={{ whiteSpace: "nowrap" }}>{e}</strong></div>
          ))}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Seven critical items have only one verified supplier; HT hydraulic pumps have none in stock locally.</div>
        </Card>}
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
  const [view] = useFnView("supply");
  const [limits, setLimits] = useSession("supply:limits", { quotes: 50, tender: 1000 });
  const [plan, setPlan] = useSession("supply:plan", PLAN);
  const total = plan.reduce((n, r) => n + r[1], 0);
  const by = Object.keys(ROUTES).map((r) => [r, plan.filter((x) => x[2] === r).reduce((n, x) => n + x[1], 0)]);
  const route = (v) => (v >= limits.tender ? "Tender" : v >= limits.quotes ? "Quotes" : "Catalogue");
  return (
    <>
      {shows(view, "buying") && <>
      <Banner title="Procurement plan" sub="What gets tendered, what goes out for quotes and what sits in a catalogue" icon="package" />
      <div style={grid("minmax(0, 1.7fr) minmax(260px, 1fr)")}>
        <Card title="Plan by category, 2027" aside={`${rk(total)} planned across ${plan.length} categories. The R36m outlook in Forecast adds expected price rises.`}>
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
          <Card title="Buying rules" aside="Procurement policy, approved Jun 2025. Review overdue since Jun 2026 (Governance's policy register).">
            <div style={{ display: "grid", gap: 10, fontSize: 13 }}>
              {Object.entries(ROUTES).map(([k, r]) => (
                <div key={k} style={{ borderLeft: `4px solid ${r.color}`, paddingLeft: 10 }}>
                  <strong style={{ color: T.ink }}>{k}</strong>
                  <div style={{ color: T.muted, fontSize: 12 }}>{r.how}</div>
                  <div style={{ color: T.body, fontSize: 12, marginTop: 3 }}>
                    {k === "Catalogue" && <>Any order on an agreed price list, or a single order below R{limits.quotes}k</>}
                    {k === "Quotes" && <>From R<input aria-label="Quotes from, R thousand" type="number" value={limits.quotes} onChange={(e) => setLimits({ ...limits, quotes: Number(e.target.value) })} style={{ ...fld, width: 64, padding: "2px 5px" }} />k for a single order: three written quotes</>}
                    {k === "Tender" && <>From R<input aria-label="Tender from, R thousand" type="number" value={limits.tender} onChange={(e) => setLimits({ ...limits, tender: Number(e.target.value) })} style={{ ...fld, width: 70, padding: "2px 5px" }} />k a year for a category or contract (all orders added up): formal tender</>}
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
      <Card title="Who approves" aside="From Governance's delegations register">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, fontSize: 13 }}>
          {[["Up to R250k", "Financial manager", "Managing director stands in"], ["Above R250k", "Managing director", "Board stands in"], ["Sole source or emergency", "Managing director", "Reason recorded; reported to the next board"]].map(([v, who, alt]) => (
            <div key={v} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px" }}><strong style={{ color: T.ink }}>{v}</strong><div style={{ color: T.body }}>{who}</div><div style={{ fontSize: 12, color: T.muted }}>{alt}</div></div>
          ))}
        </div>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>A request from R50k is approved before it goes out. One person may hold several roles where the delegations allow it.</div>
      </Card>
      </>}
      {shows(view, "suppliers", "inventory") && (
        <Card title="Coming up" aside="Supplier renewals, ordering windows and stock targets">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["What", "When", "Owner", "Workstream"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{[
                ["Tyre contract ends: award the new tender", "Mar 2027", "Supply manager", "suppliers"],
                ["Bulk fuel contract ends", "Jun 2027", "Supply manager", "suppliers"],
                ["Bulk fuel supplier: B-BBEE certificate expires", "31 Jan 2027", "Buyer", "suppliers"],
                ["Order 777G tyres 12 weeks before they are needed", "Every month", "Buyer", "inventory"],
                ["Monthly stock count", "31 Dec", "Stores controller", "inventory"],
                ["Bring stock value from R6.4m to R5.5m: sell or return slow movers", "Jun 2027", "Stores controller", "inventory"],
                ["Critical spares cover from 9 days to 21", "Jun 2027", "Supply manager with Engineering", "inventory"],
              ].filter((r) => shows(view, r[3])).map((r) => <tr key={r[0]}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{r[0]}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{r[1]}</td><td style={td}>{r[2]}</td><td style={td}><Pill>{SUPPLY_VIEWS.find((v) => v.id === r[3]).label}</Pill></td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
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
      { s: "GlobalTread Mining", price: 10600, scores: { "Lead time and stock": 5, "Technical and service": 7, "B-BBEE and local": 4 }, bbbee: 4, docs: false, reason: "no tax compliance status", note: "Imports, 16-week lead time" },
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

// Eligibility first: a bid without its returnable documents is set aside with its reason and never scored.
// Price points are then worked out against the lowest eligible bid only.
function scoreBids(ev) {
  const valid = ev.bids.filter((b) => b.docs);
  if (!valid.length) return [];
  const low = Math.min(...valid.map((b) => b.price));
  return valid.map((b) => {
    const parts = Object.entries(ev.weights).map(([k, w]) => [k, k === "Price" ? (low / b.price) * w : ((b.scores[k] || 0) / 10) * w]);
    return { ...b, parts, total: parts.reduce((n, p) => n + p[1], 0) };
  }).sort((a, b) => b.total - a.total);
}
const ineligible = (ev) => ev.bids.filter((b) => !b.docs);

// Same record as My Applications: Products and services. Who can see it, and who approved it going out.
const VISIBILITY = [
  ["invited", "Invited only", "Only the suppliers you invite, inside or outside BIG"],
  ["ecosystem", "Invited and BIG ecosystem", "Matched SMEs on BIG Marketplace can respond too"],
  ["public", "Public", "Also on your website and BIG's public opportunities page. A summary only; the full pack opens after sign-up to BIG."],
];
const approverFor = (v) => (v > 250 ? "Managing director" : "Financial manager");
const EXTRA = {
  "T-2027-01": { req: "REQ-2027-014", visibility: "ecosystem", approved: "Approved by the managing director, 20 Nov", steps: ["Recommended by the adjudication committee, 9 Dec", null, null] },
  "Q-0412": { req: "REQ-2026-311", visibility: "ecosystem", approved: "Approved by the financial manager, 2 Dec" },
  "Q-0413": { req: "REQ-2026-318", visibility: "public", approved: "Approved by the managing director, 4 Dec" },
  "T-2027-02": { req: "REQ-2027-021", visibility: "ecosystem", approved: null },
  "Q-0409": { req: "REQ-2026-296", visibility: "invited", approved: "Approved by the financial manager, 12 Nov" },
};

function VisibilityAndApproval({ ev, onChange }) {
  const [share, setShare] = useState(false);
  const needs = ev.value >= 50;
  return (
    <div style={{ display: "grid", gap: 10, border: `1px solid ${T.line}`, borderRadius: 10, padding: 12, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 12, color: T.muted }}>
        <span>Same request as <strong style={{ color: T.ink }}>My Applications: Products and services</strong> ({ev.req}). Change it in either place.</span>
      </div>
      <div role="radiogroup" aria-label="Who can see this request" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 6 }}>
        {VISIBILITY.map(([id, l, d]) => (
          <button key={id} role="radio" aria-checked={ev.visibility === id} onClick={() => onChange({ visibility: id })} style={{ all: "unset", cursor: "pointer", border: `1.5px solid ${ev.visibility === id ? T.shale : T.line}`, background: ev.visibility === id ? T.cream : "#fff", borderRadius: 10, padding: "7px 9px" }}>
            <strong style={{ fontSize: 12, color: T.ink }}>{l}</strong><div style={{ fontSize: 11, color: T.muted, lineHeight: 1.35 }}>{d}</div>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
        {!needs ? <Pill>Below R50k: no approval needed</Pill> : ev.approved ? <Pill color={T.good} bg={T.goodSoft}>{ev.approved}</Pill> : (
          <>
            <Pill color={T.warn} bg={T.warnSoft}>Needs approval before it goes out: {approverFor(ev.value)} (delegations register)</Pill>
            <button style={{ ...btn, padding: "3px 9px" }} onClick={() => onChange({ approved: `Approved by the ${approverFor(ev.value).toLowerCase()}, 11 Dec` })}>Record approval</button>
          </>
        )}
        {ev.visibility === "public" && <button style={{ ...btn, padding: "3px 9px" }} aria-expanded={share} onClick={() => setShare(!share)}>{share ? "Hide" : "Show"} what the public sees</button>}
      </div>
      {ev.visibility === "public" && share && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 12, alignItems: "start", background: T.cream, borderRadius: 10, padding: 12 }}>
          <div style={{ fontSize: 13, color: T.body, lineHeight: 1.5 }}>
            <strong style={{ color: T.ink }}>{ev.title}</strong><div>{ev.category}. Closes {ev.closes}. Emalahleni, Mpumalanga.</div>
            <div>Returnables: tax compliance status, B-BBEE certificate, CSD number.</div>
            <div style={{ color: T.muted, fontSize: 12 }}>No names or contact details. Questions go through BIG. Sign up to BIG to see the full pack and respond; everyone gets the same pack and closing date.</div>
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {["Copy link", "Embed code for your website", "QR code", "LinkedIn post", "WhatsApp message"].map((x) => <button key={x} style={{ ...btn, padding: "3px 9px" }}>{x}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

export function SourcingWorkspace() {
  const [view] = useFnView("supply");
  const [events, setEvents] = useSession("supply:sourcing", () => EVENTS.map((e) => ({ ...e, ...(EXTRA[e.id] || {}) })));
  const [pick, setPick] = useState(EVENTS[0].id);
  const [kindFilter, setKindFilter] = useState("all");
  const [draft, setDraft] = useState(null);
  const ev = events.find((e) => e.id === pick) || events[0];
  const ranked = scoreBids(ev);
  const shown = events.filter((e) => kindFilter === "all" || e.kind === kindFilter);
  const move = (stage, extra = {}) => setEvents(events.map((e) => (e.id === ev.id ? { ...e, stage, ...extra } : e)));
  const patch = (extra) => setEvents(events.map((e) => (e.id === ev.id ? { ...e, ...extra } : e)));
  const open = events.filter((e) => e.stage !== "Awarded").length;
  const create = () => {
    if (!draft.title.trim()) return;
    const n = { req: `REQ-2027-0${30 + events.length}`, visibility: "ecosystem", approved: null, id: `${draft.kind === "Tender" ? "T-2027-" : "Q-0"}${420 + events.length}`, kind: draft.kind, title: draft.title.trim(), category: draft.category, value: Number(draft.value) || 0, stage: "Draft", closes: draft.closes || "Not set", owner: "You", weights: draft.kind === "Tender" ? { Price: 60, "Lead time and stock": 15, "Technical and service": 15, "B-BBEE and local": 10 } : { Price: 70, "Lead time and stock": 30 }, bids: [] };
    setEvents([n, ...events]); setPick(n.id); setDraft(null);
  };
  if (!shows(view, "buying")) return null;
  return (
    <>
      <Banner title="Sourcing workspace" sub={`Prepare a quote request or a tender, send it, adjudicate and award. ${open} open now; ${events.length - open} awarded this quarter.`} icon="package" />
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
              <VisibilityAndApproval ev={ev} onChange={patch} />
              {ev.value >= 50 && !ev.approved
                ? <div style={{ fontSize: 12, color: T.bad }}>Record the approval before this request goes out.</div>
                : <button style={{ ...dark, justifySelf: "start" }} onClick={() => move("Sent")}><Send size={13} aria-hidden="true" /> Send{ev.visibility === "invited" ? " to invited suppliers" : ev.visibility === "public" ? " and publish" : " to suppliers and BIG matches"}</button>}
            </div>
          )}

          {ev.stage === "Sent" && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 13, color: T.body }}>Sent to {(ev.invited || ["3 suppliers"]).join(", ")}. Closes {ev.closes}.</div>
              <VisibilityAndApproval ev={ev} onChange={patch} />
              {(ev.invited || []).map((s, i) => <div key={s} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${T.line}` }}><span>{s}</span>{i === 0 ? <Pill color={T.good} bg={T.goodSoft}>Quote Received</Pill> : <Pill color={T.warn} bg={T.warnSoft}>Quote Requested</Pill>}</div>)}
              <div style={{ display: "flex", gap: 6 }}><button style={btn}>Send a reminder</button><button style={dark} onClick={() => move("Responses in")}>Close and open responses</button></div>
            </div>
          )}

          {["Responses in", "Adjudication", "Awarded"].includes(ev.stage) && ranked.length > 0 && (
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ fontSize: 12, color: T.muted }}>Weights: {Object.entries(ev.weights).map(([k, w]) => `${k} ${w}`).join(", ")}. Eligibility is checked first. Price points are worked out against the lowest eligible bid.</div>
              {ineligible(ev).length > 0 && <div style={{ fontSize: 13, color: T.ink, background: T.badSoft, borderRadius: 10, padding: "8px 10px" }}><strong>Not eligible, so not scored:</strong> {ineligible(ev).map((b) => `${b.s} (${rk(b.price)}): ${b.reason || "returnable documents missing"}`).join("; ")}.</div>}
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr>{["Rank", "Supplier", "Bid price", ...Object.entries(ev.weights).map(([k, w]) => `${k} (${w})`), "Total (100)", "Documents"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                  <tbody>{ranked.map((b, i) => (
                    <tr key={b.s} style={{ background: i === 0 ? T.goodSoft : "transparent" }}>
                      <td style={{ ...td, fontWeight: 800, color: T.ink }}>{i + 1}</td>
                      <td style={{ ...td, color: T.ink, fontWeight: 700, minWidth: 180 }}>{b.s}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>B-BBEE level {b.bbbee}. {b.note}</div></td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{rk(b.price)}</td>
                      {b.parts.map(([k, v]) => <td key={k} style={td}>{v.toFixed(1)}</td>)}
                      <td style={{ ...td, fontWeight: 800, color: T.ink }}>{b.total.toFixed(1)}</td>
                      <td style={td}>{b.docs ? <Pill color={T.good} bg={T.goodSoft}>Complete</Pill> : <Pill color={T.bad} bg={T.badSoft}>Missing</Pill>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                {["Recommendation", "Approved award", "Signed contract"].map((k, i) => { const v = (ev.steps || [])[i]; return (
                  <div key={k} style={{ border: `1px solid ${v ? T.good : T.line}`, background: v ? T.goodSoft : "#fff", borderRadius: 10, padding: "7px 10px" }}>
                    <strong style={{ fontSize: 12, color: T.ink }}>{k}</strong><div style={{ fontSize: 11, color: v ? T.good : T.muted }}>{v || (i === 2 ? "Legal, after the award is approved" : "Not yet")}</div>
                  </div>
                ); })}
              </div>
              {ev.stage !== "Awarded" ? (
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: T.cream, borderRadius: 10, padding: "10px 12px" }}>
                  <Gavel size={18} color={T.ink} aria-hidden="true" />
                  <div style={{ flex: 1, fontSize: 13, color: T.ink, minWidth: 240 }}>
                    <strong>Recommendation:</strong> award to {ranked[0].s} at {rk(ranked[0].price)}.
                    {` Award needs approval by the ${approverFor(ev.value).toLowerCase()} (delegations register).`}
                  </div>
                  {ev.stage === "Responses in" && <button style={btn} onClick={() => move("Adjudication")}>Send to adjudication</button>}
                  <button style={dark} onClick={() => move("Awarded", { award: ranked[0].s, steps: [(ev.steps || [])[0] || "Recommended, 11 Dec", `Approved by the ${approverFor(ev.value).toLowerCase()}, 11 Dec`, null] })}><Award size={13} aria-hidden="true" /> Record approved award</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 10, alignItems: "center", background: T.goodSoft, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: T.ink }}>
                  <CircleCheck size={18} color={T.good} aria-hidden="true" /> Award approved for <strong>{ev.award}</strong>. {ev.kind === "Tender" ? "The contract goes to Legal for signature, then the prices load into the catalogue." : "Purchase order raised."} Unsuccessful suppliers are told why.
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
// [what, R k this quarter, evidence, who it belongs to, stage]. Kept apart so nothing is counted twice.
const SAVINGS = [["Hoses: 3 quotes instead of the dealer", 33, "Q-0412", "Procurement", "Realised"], ["Bucket teeth catalogue price", 18, "Q-0409", "Procurement", "Negotiated"], ["Diesel rebate claimed on time", 410, "SARS refund", "Finance rebate", "Realised"], ["Tyre rotation, fewer early scraps", 120, "Engineering", "Engineering efficiency", "Projected"]];

export function SpendAnalytics() {
  const [view] = useFnView("supply");
  const cats = ["Fuel", "Tyres", "Parts", "Explosives", "Other"];
  const colors = [P.copper, P.teal, P.violet, P.wine, P.slate];
  const total = SPEND_MONTHS.reduce((n, r) => n + cats.reduce((s, c) => s + r[c], 0), 0);
  const last = SPEND_MONTHS[5];
  const lastTotal = cats.reduce((s, c) => s + last[c], 0);
  const top3 = SUPPLIERS.slice(0, 3).reduce((n, s) => n + s[1], 0);
  const proc = SAVINGS.filter((x) => x[3] === "Procurement").reduce((n, x) => n + x[1], 0);
  if (!shows(view, "buying", "suppliers")) return null;
  return (
    <>
      <Banner title="Spend analytics" sub="Materials and services bought through Supply, July to December 2026. Payroll, fleet finance and overheads are in Finance." icon="coins" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <StatCard icon={Wallet} color={P.copper} label="Supply spend, December" value={rk(lastTotal)} unit={`${rk(total)} Jul to Dec`} spark={SPEND_MONTHS.map((r) => cats.reduce((s, c) => s + r[c], 0))} />
        <StatCard icon={ShieldCheck} color={P.teal} label="Spend on contract or catalogue" value={`${last.onContract}%`} unit="target 90%" good={false} delta="14% bought off contract" spark={SPEND_MONTHS.map((r) => r.onContract)} />
        <StatCard icon={PiggyBank} color={P.sage} label="Procurement savings this quarter" value={rk(proc)} unit="against the last price paid" good delta="Rebates and efficiencies shown apart" />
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
        <Card title="Top suppliers, Jul to Dec" aside={`Top 3 take ${Math.round((top3 / total) * 100)}% of Supply spend: the same figure as the KPI`}>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={SUPPLIERS.map(([s, v]) => ({ s, v }))} layout="vertical" margin={{ top: 4, right: 20, left: 40 }}>
              <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="s" width={130} {...axis} />
              <Tooltip {...tip} formatter={(v) => [rk(v), "Spend"]} />
              <Bar dataKey="v" fill={P.petrol} radius={[0, 5, 5, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Savings and price movement" aside="This quarter. Each saving belongs to one function.">
          {SAVINGS.map(([k, v, src, who, stage]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, padding: "7px 0", borderBottom: `1px solid ${T.line}` }}><span style={{ color: T.body }}>{k}<span style={{ display: "block", fontSize: 11, color: T.muted }}>{who}. {stage}. {src}</span></span><strong style={{ color: T.good }}>{rk(v)}</strong></div>)}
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

// Supplier records: evidence each supplier must keep current before we buy from them.
// [supplier, evidence, status, date, owner]
const SUPPLIER_EVIDENCE = [
  ["Mpumalanga Tyre Services", "Onboarding: bank details confirmed with the bank", "Pending", "Needed before the first order", "Buyer"],
  ["GlobalTread Mining", "Tax compliance status", "Missing", "Not eligible for the tyre tender", "Buyer"],
  ["Bulk fuel contract", "B-BBEE certificate", "Expiring", "31 Jan 2027", "Buyer"],
  ["Cat dealer", "Tax compliance status and B-BBEE certificate", "Current", "Checked Nov 2026", "Buyer"],
  ["Guarding contract", "PSIRA registration", "Current", "Checked Oct 2026", "Admin manager"],
];
const EV_TONE = { Current: [T.good, T.goodSoft], Pending: [T.warn, T.warnSoft], Expiring: [T.warn, T.warnSoft], Missing: [T.bad, T.badSoft] };

export function SupplierManagement() {
  const [view] = useFnView("supply");
  const [pick, setPick] = useState(SUPPLIER_CONTRACTS[0][0]);
  const [cons, setCons] = useSession("supply:supplierContracts", () => SUPPLIER_CONTRACTS.map(([s2, c, end, spend, kpis]) => ({ s: s2, c, end, spend, kpis: kpis.map(([k, a, now, ok]) => ({ k, a, now, ok: ok ? "Met" : "Missed" })) })));
  const [evid, setEvid] = useSession("supply:supplierEvidence", () => SUPPLIER_EVIDENCE.map(([sup, ev, st, date, owner]) => ({ sup, ev, st, date, owner, src: /Cat dealer|Bulk fuel/.test(sup) ? "Supplier's BIG profile" : "Uploaded by the buyer" })));
  const [single, setSingle] = useSession("supply:singleSource", [
    { item: "Haul truck final drives", sup: "OEM dealer", only: "Yes", alt: "", lead: "10 weeks", risk: "High" },
    { item: "Emulsion explosives", sup: "Explosives supplier", only: "Yes", alt: "Second licensed supplier (quote requested)", lead: "2 weeks", risk: "High" },
    { item: "Diesel", sup: "Bulk fuel supplier", only: "No", alt: "Two approved fuel suppliers", lead: "3 days", risk: "Medium" },
    { item: "Tyres, 27.00R49", sup: "Tyre supplier", only: "No", alt: "Second tyre importer", lead: "6 weeks", risk: "Medium" },
  ]);
  const [add, setAdd] = useState(null);
  const rows = cons.map((x) => ({ ...x, met: x.kpis.filter((k) => k.ok === "Met").length }));
  const sel = rows.find((r) => r.s === pick) || rows[0];
  if (!shows(view, "suppliers")) return null;
  return (
    <>
      <Banner title="Suppliers and their contracts" sub="Each supplier is held to what their contract says. These KPIs are pulled from the contracts automatically." icon="handshake" />
      <div style={grid("minmax(0, 1.1fr) minmax(0, 1fr)")}>
        <Card title="Key suppliers" aside="Select one to see its contract KPIs">
          <div style={{ display: "grid", gap: 8 }}>
            {rows.map((r) => {
              const p = r.kpis.length ? Math.round((r.met / r.kpis.length) * 100) : 0; const c = !r.kpis.length ? T.muted : p === 100 ? T.good : p >= 50 ? T.warn : T.bad;
              return (
                <button key={r.s} onClick={() => setPick(r.s)} style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", background: r.s === pick ? tint(P.olive, "14") : "#fff", border: `1px solid ${r.s === pick ? P.olive : T.line}`, borderLeft: `5px solid ${c}`, borderRadius: 10, padding: "9px 12px" }}>
                  <div><strong style={{ color: T.ink, fontSize: 13 }}>{r.s}</strong><div style={{ fontSize: 12, color: T.muted }}>{r.c}. Ends {r.end}. {rk(r.spend)} a year</div></div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ display: "flex", gap: 3, justifyContent: "flex-end" }}>{r.kpis.map((k, i) => <span key={i} title={k.k} style={{ width: 12, height: 12, borderRadius: 3, background: k.ok === "Met" ? T.good : T.bad }} />)}</div>
                    <div style={{ fontSize: 11, color: c, fontWeight: 700, marginTop: 3 }}>{r.kpis.length ? `${r.met} of ${r.kpis.length} met` : "No KPIs yet"}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 10 }}>{add ? (
            <form onSubmit={(e) => { e.preventDefault(); if (add.s.trim()) { setCons([...cons, { s: add.s.trim(), c: add.c || "Contract", end: add.end || "To confirm", spend: Number(add.spend) || 0, kpis: [] }]); setPick(add.s.trim()); setAdd(null); } }} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 6, background: T.cream, borderRadius: 10, padding: 10 }}>
              {[["s", "Supplier"], ["c", "Contract"], ["end", "Ends"], ["spend", "Spend a year (R k)"]].map(([k, l]) => <input key={k} aria-label={l} placeholder={l} value={add[k]} onChange={(e) => setAdd({ ...add, [k]: k === "spend" ? e.target.value.replace(/[^\d]/g, "") : e.target.value })} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit" }} />)}
              <span style={{ display: "flex", gap: 6 }}><button type="submit" style={{ ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` }}>Add</button><button type="button" onClick={() => setAdd(null)} style={btn}>Cancel</button></span>
            </form>
          ) : <button onClick={() => setAdd({ s: "", c: "", end: "", spend: "" })} style={btn}>Add a supplier contract</button>}</div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>An award in Sourcing adds the supplier and its contract here.</div>
        </Card>
        <EditableCard key={sel.s} title={`${sel.s}: what the contract promises`} aside={`${sel.c}, ends ${sel.end}`} label="contract KPI"
          cols={[{ key: "k", label: "Agreed in the contract", width: 200 }, { key: "a", label: "Agreed" }, { key: "now", label: "This month" }, { key: "ok", label: "Met", options: ["Met", "Missed"] }]}
          rows={sel.kpis} setRows={(k) => setCons(cons.map((x) => (x.s === sel.s ? { ...x, kpis: k } : x)))} blank={{ k: "", a: "", now: "", ok: "Met" }}
          render={{ now: (v, r) => <strong style={{ color: r.ok === "Met" ? T.good : T.bad }}>{v}</strong>, ok: (v) => <Pill color={v === "Met" ? T.good : T.bad} bg={v === "Met" ? T.goodSoft : T.badSoft}>{v}</Pill> }}
          note={sel.met < sel.kpis.length ? "Next step: raise the misses at the monthly supplier meeting, and check whether the contract allows a penalty or credit. Only what the contract says is tracked here." : "Only what the contract says is tracked here. Add other supplier KPIs under KPIs and targets, Suppliers."} />
      </div>
      <EditableCard title="Supplier records and evidence" aside="Checked before we buy, and kept current. Verified evidence is reused if the supplier is also on BIG Marketplace." label="evidence item"
        cols={[{ key: "sup", label: "Supplier" }, { key: "ev", label: "Evidence", width: 220 }, { key: "st", label: "Status", options: ["Current", "Pending", "Expiring", "Missing"] }, { key: "date", label: "Date" }, { key: "owner", label: "Owner" }, { key: "src", label: "Comes from", options: ["Supplier's BIG profile", "Uploaded by the buyer"] }]}
        rows={evid} setRows={setEvid} blank={{ sup: "", ev: "", st: "Pending", date: "", owner: "Buyer", src: "Uploaded by the buyer" }}
        render={{ sup: (v) => <strong style={{ color: T.ink }}>{v}</strong>, st: (v) => <Pill color={(EV_TONE[v] || EV_TONE.Pending)[0]} bg={(EV_TONE[v] || EV_TONE.Pending)[1]}>{v}</Pill>, src: (v) => <span style={{ fontSize: 12, color: v === "Supplier's BIG profile" ? T.good : T.body, fontWeight: v === "Supplier's BIG profile" ? 700 : 400 }}>{v}</span> }}
        note="When a supplier is on BIG, its tax, B-BBEE and registration documents come from its own Universal Profile and refresh when it updates them." />
      <EditableCard title="Single-source and critical items" aside={`${single.filter((x) => x.only === "Yes").length} single-source · disruption risk index 38 of 100`} label="item"
        cols={[{ key: "item", label: "Item" }, { key: "sup", label: "Supplier" }, { key: "only", label: "Single source", options: ["Yes", "No"] }, { key: "alt", label: "Alternative supplier", width: 180 }, { key: "lead", label: "Lead time" }, { key: "risk", label: "Disruption risk", options: ["High", "Medium", "Low"] }]}
        rows={single} setRows={setSingle} blank={{ item: "", sup: "", only: "Yes", alt: "", lead: "", risk: "Medium" }}
        render={{ item: (v) => <strong style={{ color: T.ink }}>{v}</strong>, only: (v) => <Pill color={v === "Yes" ? T.bad : T.good} bg={v === "Yes" ? T.badSoft : T.goodSoft}>{v}</Pill>, risk: (v) => <span style={{ color: v === "High" ? T.bad : v === "Medium" ? T.warn : T.good, fontWeight: 700 }}>{v}</span> }}
        note="The disruption risk index weighs single-source items, lead times and supplier concentration. Give every single-source critical item an alternative or a buffer stock." />
    </>
  );
}
