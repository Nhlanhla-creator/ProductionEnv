/**
 * Operating model: how the business actually makes money and delivers.
 * One canvas overview, then views for revenue, cost structure, value chain, site structure,
 * org chart, and assets and systems.
 */
import React, { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, PieChart, Pie } from "recharts";
import { Users, Target, Coins, Wallet, Workflow, Boxes, Handshake, Clock3 } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Icon, BuildsOn, th, td , ViewSwitch } from "./ui";
import { FLEET, PEOPLE_BY_MODULE, SYSTEMS, moduleById } from "./data";
import { DiagramTree, ValueChainMap, STRUCTURE_NODES, ORG_NODES } from "./views";

const REVENUE = [
  { stream: "Load and haul coal", basis: "R18.40 per tonne", share: 52, monthly: 21.4, color: "#3E2723" },
  { stream: "Load and haul overburden", basis: "R24.90 per bcm", share: 35, monthly: 14.4, color: "#6D4C41" },
  { stream: "Drill and blast", basis: "R86 per metre drilled", share: 10, monthly: 4.1, color: "#9E9E9E" },
  { stream: "Standby and claims", basis: "R1 450 per machine hour", share: 3, monthly: 1.3, color: "#D0D0D0" },
];
const COSTS = [
  { item: "Labour", amount: 11.6, type: "Fixed" }, { item: "Fleet finance and leases", amount: 8.9, type: "Fixed" },
  { item: "Fuel", amount: 6.2, type: "Variable" }, { item: "Maintenance and parts", amount: 4.7, type: "Variable" },
  { item: "Tyres", amount: 1.6, type: "Variable" }, { item: "Explosives", amount: 1.4, type: "Variable" },
  { item: "Overheads and insurance", amount: 0.9, type: "Fixed" },
];
const CANVAS = [
  { key: "customers", title: "Customers", icon: Users, items: ["Inyanga Coal: 5-year contract, year 2", "Target: second coal client", "Target: construction earthworks by 2030"] },
  { key: "value", title: "What we promise", icon: Target, items: ["Planned tonnes every month", "85%+ fleet availability", "Zero harm", "Shift report by 08:00"] },
  { key: "revenue", title: "How we earn", icon: Coins, items: ["Rate per tonne, bcm and metre", "Monthly invoice on measured tonnes", "Claims for client-caused delays", "Paid in 45 days (contract says 30)"] },
  { key: "cost", title: "Cost structure", icon: Wallet, items: ["58% fixed: labour, fleet finance", "42% variable: fuel, parts, tyres", "Break-even: about 82% of planned tonnes"] },
  { key: "activities", title: "Key activities", icon: Workflow, items: ["Drill and blast", "Load and haul", "Maintain the fleet", "Measure and invoice"] },
  { key: "resources", title: "Key resources", icon: Boxes, items: ["35 machines (24 owned)", "154 people in 4 crews", "Workshop and stores on site", "Telematics and weighbridge data"] },
  { key: "partners", title: "Key partners and suppliers", icon: Handshake, items: ["Equipment dealer: parts and support", "Fuel and explosives suppliers", "Tyre supplier", "Bank: fleet finance"] },
  { key: "rhythm", title: "How we run it", icon: Clock3, items: ["Two 12-hour shifts, 4 crews", "Tiered RAPs: shift to board", "Monthly client meeting"] },
];

// Best-practice elements of a business model, drawn from the Business Model Canvas, the four-box model
// (customer value, profit formula, key resources, key processes), the Operating Model Canvas, Porter's
// competitive advantage and the Lean Canvas, and where each one lives in Growth Suite.
const ELEMENTS = [
  ["Customer segments", "Business Model Canvas", "customers", "done"],
  ["Value proposition", "Canvas, four-box model", "customers", "done"],
  ["Channels: how we win work", "Business Model Canvas", "customers", "done"],
  ["Customer relationships and contracts", "Business Model Canvas", "customers", "done"],
  ["Competitive advantage and competitors", "Porter, Lean Canvas", "customers", "partly"],
  ["Revenue streams and pricing", "Canvas, four-box model", "revenue", "done"],
  ["Cost structure", "Business Model Canvas", "cost", "done"],
  ["Profit formula and unit economics", "Four-box model", "cost", "done"],
  ["Key activities and value chain", "Canvas, Porter", "chain", "done"],
  ["Key resources: fleet, people, data", "Canvas, four-box model", "assets", "done"],
  ["Capabilities: what we must be good at", "Four-box model, Operating Model Canvas", "partners", "done"],
  ["Key partners and suppliers", "Business Model Canvas", "partners", "done"],
  ["Organisation and roles", "Operating Model Canvas", "org", "done"],
  ["Locations and sites", "Operating Model Canvas", "structure", "done"],
  ["Information and systems", "Operating Model Canvas", "assets", "done"],
  ["Management system (the MOS)", "Operating Model Canvas", "mos", "done"],
  ["Licence to operate and regulation", "Mining practice, ESG", "partners", "partly"],
  ["Capital and funding structure", "Finance practice", "funding", "partly"],
  ["Key risks and assumptions", "Lean Canvas", "risk", "done"],
  ["Growth options and scalability", "Strategy practice", "strategy", "partly"],
];
const SEGMENTS = [
  { seg: "Coal miners needing load and haul", who: "Inyanga Coal (current, 97% of revenue); Sable Coal (trial)", need: "Planned tonnes every month at a predictable rate", promise: "Planned tonnes, 85%+ availability, zero harm, shift report by 08:00", win: "Tender, then renewal on performance", rel: "5-year contract; monthly client meeting; SLA scorecard", share: 100 },
  { seg: "Second coal client", who: "Two mid-tier miners in Mpumalanga (target)", need: "A contractor who can start fast and report well", promise: "Mobilise in 6 weeks with MOS reporting from day one", win: "Invited tenders; referrals from Inyanga", rel: "Target: 3- to 5-year contract", share: 0 },
  { seg: "Construction earthworks", who: "Road and dam contractors (target, 2030)", need: "Bulk earthmoving on fixed programmes", promise: "Fleet and operators on short notice", win: "Subcontract tenders", rel: "Project-based", share: 0 },
];
const COMPETITORS = [
  ["Large listed contract miners", "Scale, balance sheet", "Higher overheads; less flexible on small pits"],
  ["Other local SME contractors", "Price, local presence", "Weaker reporting and safety systems"],
  ["Owner-operated fleets (client in-house)", "Control", "Capital tied up; fleet management burden"],
];
const PARTNERS = [
  ["Equipment dealer (Cat, Komatsu)", "Parts, support, warranty", "High", "Single dealer for the Cat fleet"],
  ["Fuel supplier", "Diesel on site every second day", "High", "No backup supplier contracted"],
  ["Explosives supplier", "Product and blasting services", "High", "Licensed suppliers are few"],
  ["Tyre supplier", "Tyres and tyre management", "Medium", "14-week lead time"],
  ["Bank", "Fleet finance and overdraft", "High", "Covenants on debt service cover"],
  ["Training provider", "Operator certification", "Medium", "MQA-accredited provider needed"],
];
const CAPABILITIES = [
  ["Run a reliable fleet", 3, 4], ["Plan and hit tonnes every week", 3, 4], ["Keep people safe", 4, 4], ["Measure and claim every hour", 2, 4],
  ["Win and mobilise new contracts", 2, 3], ["Develop operators and supervisors", 3, 4],
];

const VIEWS = [
  { id: "canvas", label: "Overview" },
  { id: "customers", label: "Customers, value and competition" },
  { id: "revenue", label: "How we earn" },
  { id: "cost", label: "Cost structure" },
  { id: "chain", label: "Value chain" },
  { id: "structure", label: "Site structure" },
  { id: "org", label: "Org chart" },
  { id: "assets", label: "Assets and systems" },
  { id: "partners", label: "Partners and capabilities" },
  { id: "check", label: "Best-practice check" },
];
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;

function Canvas() {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: "16px 20px", fontSize: 14, lineHeight: 1.55 }}>
        <strong>What the business model is for.</strong> It shows how the strategy is delivered day to day: who we serve and what we promise them, how we earn,
        what it costs, how the work gets done, and what we need to do it. Every KPI, plan and RAP in the MOS hangs off this picture.
      </section>
      <Grid min={240} gap={12}>
        {CANVAS.map((c) => {
          const I = c.icon;
          const strong = c.key === "revenue" || c.key === "cost";
          return (
            <div key={c.key} style={{ background: strong ? "#FCFBF8" : "#fff", border: `1px solid ${T.line}`, borderTop: `4px solid ${strong ? T.shale : "#BDBDBD"}`, borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: T.ink, marginBottom: 8 }}><I size={17} color={T.brand} aria-hidden="true" /> {c.title}</div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: T.body, lineHeight: 1.6 }}>{c.items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          );
        })}
      </Grid>
    </div>
  );
}

function Revenue() {
  const total = REVENUE.reduce((n, r) => n + r.monthly, 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 1.4fr)", gap: 16 }}>
        <Card title="Revenue by stream" aside={`R${total.toFixed(1)}m a month`}>
          <div style={{ display: "grid", placeItems: "center" }}>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={REVENUE} dataKey="monthly" nameKey="stream" innerRadius={60} outerRadius={95} paddingAngle={2}>
                  {REVENUE.map((r) => <Cell key={r.stream} fill={r.color} />)}
                </Pie>
                <Tooltip {...tip} formatter={(v) => [`R${v}m`, "Per month"]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="How each stream is earned">
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Stream", "Basis", "Share", "Per month"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{REVENUE.map((r) => (
              <tr key={r.stream}>
                <td style={{ ...td, fontWeight: 600, color: T.ink }}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: r.color, marginRight: 8 }} />{r.stream}</td>
                <td style={td}>{r.basis}</td><td style={td}>{r.share}%</td><td style={{ ...td, fontWeight: 700, color: T.ink }}>R{r.monthly}m</td>
              </tr>
            ))}</tbody>
          </table>
          <Note>Revenue is earned on measured tonnes, so every lost hour is lost revenue. Claims recover only client-caused delays.</Note>
        </Card>
      </div>
      <Card title="From work to cash" aside="The cash cycle">
        <div style={{ display: "flex", alignItems: "stretch", gap: 0, overflowX: "auto" }}>
          {[["Work done", "Every shift"], ["Measured", "Weighbridge, daily"], ["Invoiced", "Monthly, by day 3"], ["Paid", "Day 45 average"]].map(([a, b], i) => (
            <div key={a} style={{ flex: "1 0 150px", background: i === 3 ? T.bad : T.shale, color: "#fff", padding: "14px 22px 14px 28px", marginLeft: i ? -6 : 0,
              clipPath: i === 0 ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}>
              <div style={{ fontWeight: 700 }}>{a}</div><div style={{ fontSize: 12, opacity: 0.85 }}>{b}</div>
            </div>
          ))}
        </div>
        <Note>Payment is 15 days slower than the contract allows, which ties up about R12m of cash.</Note>
      </Card>
    </div>
  );
}

function CostStructure() {
  const fixed = COSTS.filter((c) => c.type === "Fixed").reduce((n, c) => n + c.amount, 0);
  const total = COSTS.reduce((n, c) => n + c.amount, 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={200} gap={12}>
        {[["Total cost a month", `R${total.toFixed(1)}m`], ["Fixed", `${Math.round((fixed / total) * 100)}%`], ["Variable", `${Math.round(((total - fixed) / total) * 100)}%`], ["Break-even", "82% of planned tonnes"]].map(([l, v]) => (
          <div key={l} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: T.ink }}>{v}</div><div style={{ fontSize: 12, color: T.muted }}>{l}</div>
          </div>
        ))}
      </Grid>
      <Card title="Where the money goes" aside="R million a month">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={COSTS} layout="vertical" margin={{ left: 20, right: 20 }}>
            <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="item" width={150} {...axis} />
            <Tooltip {...tip} formatter={(v) => [`R${v}m`, "Per month"]} />
            <Bar dataKey="amount" radius={[0, 6, 6, 0]} barSize={18}>{COSTS.map((c) => <Cell key={c.item} fill={c.type === "Fixed" ? T.shale : "#9E9E9E"} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
        <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.muted }}>
          <span><span style={{ display: "inline-block", width: 10, height: 10, background: T.shale, borderRadius: 2, marginRight: 6 }} />Fixed</span>
          <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#9E9E9E", borderRadius: 2, marginRight: 6 }} />Variable</span>
        </div>
        <Note>Fixed costs carry on whether the trucks run or not, so availability and operator coverage are the biggest margin levers.</Note>
      </Card>
    </div>
  );
}

function AssetsAndSystems() {
  const total = FLEET.reduce((n, f) => n + f.count, 0), owned = FLEET.reduce((n, f) => n + f.owned, 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Fleet" aside={`${total} machines · ${owned} owned, ${total - owned} leased`}>
          <Grid min={140} gap={10}>
            {FLEET.map((f) => (
              <div key={f.group} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: "#F2F2F2", display: "grid", placeItems: "center", marginBottom: 8 }}><Icon name={f.icon} size={19} color={T.ink} /></span>
                <div style={{ fontSize: 26, fontWeight: 700, color: T.ink }}>{f.count}</div>
                <div style={{ fontSize: 12, color: T.body }}>{f.group}</div>
                <div style={{ display: "flex", height: 6, borderRadius: 9, overflow: "hidden", marginTop: 8 }}>
                  <div style={{ width: `${(f.owned / f.count) * 100}%`, background: T.shale }} /><div style={{ flex: 1, background: "#BDBDBD" }} />
                </div>
                <div style={{ fontSize: 11, color: T.muted, marginTop: 4 }}>{f.owned} owned · {f.leased} leased</div>
              </div>
            ))}
          </Grid>
        </Card>
        <Card title="People by module" aside="154 people">
          {PEOPLE_BY_MODULE.map((p) => {
            const m = moduleById(p.module);
            return (
              <div key={p.module} style={{ display: "grid", gridTemplateColumns: "140px 1fr 36px", gap: 10, alignItems: "center", padding: "5px 0" }}>
                <ModuleTag module={m} />
                <div style={{ height: 10, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${(p.count / 96) * 100}%`, height: "100%", background: m.color, borderRadius: 9 }} /></div>
                <strong style={{ fontSize: 13, color: T.ink, textAlign: "right" }}>{p.count}</strong>
              </div>
            );
          })}
        </Card>
      </div>
      <Card title="Systems register" aside="Where each piece of data comes from">
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Data", "Source", "How it arrives"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{SYSTEMS.map((s) => (
            <tr key={s.area}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{s.area}</td><td style={td}>{s.system}</td>
              <td style={td}><Pill color={s.mode === "Automatic" ? T.good : s.mode === "Import" ? T.ink : T.warn} bg={s.mode === "Automatic" ? T.goodSoft : s.mode === "Import" ? "#EEEEEE" : T.warnSoft}>{s.mode}</Pill></td></tr>
          ))}</tbody>
        </table>
      </Card>
    </div>
  );
}

function Customers() {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Who we serve, what we promise and how we win" aside="Customer segments, value proposition, channels and relationships">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Segment", "Who", "What they need", "What we promise", "How we win the work", "Relationship", "Revenue"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{SEGMENTS.map((r) => (
              <tr key={r.seg}>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{r.seg}</td><td style={td}>{r.who}</td><td style={td}>{r.need}</td><td style={td}>{r.promise}</td><td style={td}>{r.win}</td><td style={td}>{r.rel}</td>
                <td style={{ ...td, fontWeight: 700, color: r.share ? T.ink : T.muted }}>{r.share ? `${r.share}%` : "Target"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <Note>One client brings all the revenue today: the biggest single risk in the business model. The second-client segment is where the strategy points.</Note>
      </Card>
      <Card title="Competitive position" aside="Why clients choose us, and who else they could choose">
        <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(0, 2fr)", gap: 16 }}>
          <div style={{ background: T.shale, color: "#fff", borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 12, color: "#D7CCC8" }}>Our edge</div>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
              <li>Local, flexible and quick to mobilise</li><li>MOS reporting the client can see daily</li><li>Safety record: no LTIs in 18 months</li>
            </ul>
            <div style={{ fontSize: 12, color: "#FFCCBC", marginTop: 10 }}>Still to prove: cost per tonne below larger rivals.</div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Alternative", "Their strength", "Their weakness"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{COMPETITORS.map(([a, b, c]) => <tr key={a}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{a}</td><td style={td}>{b}</td><td style={td}>{c}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Partners() {
  const dep = { High: [T.bad, T.badSoft], Medium: [T.warn, T.warnSoft], Low: [T.good, T.goodSoft] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Key partners and suppliers" aside="Who we depend on, and how much">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Partner", "What they give us", "Dependency", "Watch-out"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{PARTNERS.map(([a, b, c, d]) => <tr key={a}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{a}</td><td style={td}>{b}</td><td style={td}><Pill color={dep[c][0]} bg={dep[c][1]}>{c}</Pill></td><td style={td}>{d}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>
      <Card title="Capabilities: what we must be good at" aside="Maturity 1 to 5: now and where the strategy needs us">
        {CAPABILITIES.map(([c, now, need]) => (
          <div key={c} style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) 2fr 80px", gap: 12, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.line}` }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{c}</span>
            <div style={{ display: "flex", gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => <span key={n} style={{ flex: 1, height: 12, borderRadius: 3, background: n <= now ? "#2A8077" : n <= need ? "#2A807733" : "#EEEEEE", outline: n === need ? `2px solid ${T.ink}` : "none" }} />)}</div>
            <span style={{ fontSize: 12, color: now < need ? T.bad : T.good, fontWeight: 700, textAlign: "right" }}>{now < need ? `${need - now} to go` : "There"}</span>
          </div>
        ))}
        <Note>Filled is today; pale is the level the strategy needs; the outlined block is the target. Gaps become Academy courses and improvement ideas.</Note>
      </Card>
    </div>
  );
}

function Checklist({ setView, go }) {
  const tone = { done: ["Captured", T.good, T.goodSoft], partly: ["Partly", T.warn, T.warnSoft], missing: ["Missing", T.bad, T.badSoft] };
  const open = (where) => {
    if (where === "mos") go("/mos/forecast"); else if (where === "funding") go("/mos/fundability"); else if (where === "risk") go("/mos/risk"); else if (where === "strategy") go("/mos/strategy"); else setView(where);
  };
  const done = ELEMENTS.filter((e) => e[3] === "done").length;
  return (
    <Card title="Is anything missing from our business model?" aside={`${done} of ${ELEMENTS.length} elements fully captured`}>
      <div style={{ fontSize: 13, color: T.body, lineHeight: 1.55, marginBottom: 12 }}>
        Growth Suite does not use the Business Model Canvas as a form to fill in. It keeps the elements that best practice agrees on, from the canvas, the four-box model, the Operating Model Canvas, Porter and the Lean Canvas, and puts each where it is used: in the business model views, the MOS, risk or fundability.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 8 }}>
        {ELEMENTS.map(([name, source, where, st]) => (
          <button key={name} onClick={() => open(where)} style={{ all: "unset", cursor: "pointer", border: `1px solid ${T.line}`, borderLeft: `4px solid ${tone[st][1]}`, borderRadius: 10, padding: "9px 12px", display: "grid", gap: 3, background: "#fff" }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ fontSize: 13, color: T.ink }}>{name}</strong><Pill color={tone[st][1]} bg={tone[st][2]}>{tone[st][0]}</Pill></span>
            <span style={{ fontSize: 12, color: T.muted }}>From: {source}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

// Each function's part in the business model, and the views that matter most to it.
export const ROLE = {
  finance: ["How we earn, what it costs and the profit formula: rates, cost structure, cash cycle and break-even.", ["revenue", "cost", "check"]],
  commercial: ["Who we serve, what we promise and how we win and keep work, against the competition.", ["customers", "revenue", "check"]],
  production: ["The value chain: turning the plan into tonnes moved, safely, shift after shift.", ["chain", "structure", "canvas"]],
  engineering: ["The key resources: the fleet and workshop that make the value chain possible.", ["assets", "chain", "partners"]],
  supply: ["Key partners and suppliers: fuel, tyres, parts and explosives on site at the right cost.", ["partners", "cost", "chain"]],
  safety: ["The licence to keep operating: safe work is part of what we promise every client.", ["customers", "partners", "chain"]],
  people: ["The organisation and capabilities: the people, roles and skills the model depends on.", ["org", "partners", "canvas"]],
  esg: ["Licence to operate: communities, environment and transformation that keep the model viable.", ["partners", "customers", "check"]],
  legal: ["Contracts, permits and regulation: the rules the model runs within.", ["customers", "partners", "check"]],
  it: ["Information and systems: the data the whole model runs on.", ["assets", "chain", "check"]],
};

export default function OperatingModelPage({ go, mod }) {
  const [view, setView] = useState(mod ? ROLE[mod.id][1][0] : "canvas");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Operating Model", "/Strategy"], ["Business model canvas", "/Strategy"], ["Operating structure", "/digital-twin/setup/guide"], ["Asset setup", "/digital-twin/setup/asset-setup"], ["Financial Performance", "/FinancialPerformance"]]} />
      {mod && (
        <section style={{ background: `linear-gradient(110deg, ${mod.color}22, #fff 70%)`, border: `1px solid ${T.line}`, borderLeft: `6px solid ${mod.color}`, borderRadius: 14, padding: "14px 18px", display: "grid", gap: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>{mod.label}'s part in the business model</div>
          <div style={{ fontSize: 13, color: T.body }}>{ROLE[mod.id][0]}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, color: T.muted, alignSelf: "center" }}>Most relevant:</span>
            {ROLE[mod.id][1].map((id) => <button key={id} onClick={() => setView(id)} style={{ border: `1px solid ${mod.color}`, background: view === id ? mod.color : "#fff", color: view === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>{VIEWS.find((v) => v.id === id).label}</button>)}
          </div>
        </section>
      )}
      <ViewSwitch views={VIEWS} active={view} onPick={setView} />
      {view === "canvas" && <Canvas />}
      {view === "revenue" && <Revenue />}
      {view === "cost" && <CostStructure />}
      {view === "chain" && <Card title="The whole operation" aside="Core activities and the modules that support them"><ValueChainMap go={go} /></Card>}
      {view === "structure" && <Card title="Site structure" aside="Company, sites, pits and areas"><DiagramTree initial={STRUCTURE_NODES} note="Change the structure under Setup, Company and sites." /></Card>}
      {view === "org" && <Card title="Org chart" aside="Who leads each module, with crews and teams"><DiagramTree initial={ORG_NODES} note="Change reporting lines under Setup, People and roles." /></Card>}
      {view === "assets" && <AssetsAndSystems />}
      {view === "customers" && <Customers />}
      {view === "partners" && <Partners />}
      {view === "check" && <Checklist setView={setView} go={go} />}
    </div>
  );
}
