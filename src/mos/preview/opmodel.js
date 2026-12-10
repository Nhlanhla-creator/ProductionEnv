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

const VIEWS = [
  { id: "canvas", label: "Overview" },
  { id: "revenue", label: "How we earn" },
  { id: "cost", label: "Cost structure" },
  { id: "chain", label: "Value chain" },
  { id: "structure", label: "Site structure" },
  { id: "org", label: "Org chart" },
  { id: "assets", label: "Assets and systems" },
];
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;

function Canvas() {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: "16px 20px", fontSize: 14, lineHeight: 1.55 }}>
        <strong>What the operating model is for.</strong> It shows how the strategy is delivered day to day: who we serve and what we promise them, how we earn,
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

export default function OperatingModelPage({ go }) {
  const [view, setView] = useState("canvas");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Operating Model", "/Strategy"], ["Business model canvas", "/Strategy"], ["Operating structure", "/digital-twin/setup/guide"], ["Asset setup", "/digital-twin/setup/asset-setup"], ["Financial Performance", "/FinancialPerformance"]]} />
      <ViewSwitch views={VIEWS} active={view} onPick={setView} />
      {view === "canvas" && <Canvas />}
      {view === "revenue" && <Revenue />}
      {view === "cost" && <CostStructure />}
      {view === "chain" && <Card title="The whole operation" aside="Core activities and the modules that support them"><ValueChainMap go={go} /></Card>}
      {view === "structure" && <Card title="Site structure" aside="Company, sites, pits and areas"><DiagramTree initial={STRUCTURE_NODES} note="Change the structure under Setup, Company and sites." /></Card>}
      {view === "org" && <Card title="Org chart" aside="Who leads each module, with crews and teams"><DiagramTree initial={ORG_NODES} note="Change reporting lines under Setup, People and roles." /></Card>}
      {view === "assets" && <AssetsAndSystems />}
    </div>
  );
}
