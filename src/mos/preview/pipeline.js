/**
 * Commercial pipeline: target list, leads and bids in one editable table, and the revenue it could add.
 * Weighted value = contract value x probability. Revenue by month spreads each deal's monthly value over its term from the expected start.
 */
import React, { useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceLine } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { Target, Percent, CalendarClock, Plus, X, TrendingUp } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, ViewSwitch, PALETTE as P, th, td } from "./ui";
import { legend } from "./period";
import { useKpiSource } from "./report";
import { COMMERCIAL_BY } from "./commercialData";
import { useSession } from "./session";

// Stage, default probability and colour. Probability can be overridden per deal.
export const STAGES = [
  ["Target", 5, P.slate], ["Lead", 15, P.petrol], ["Qualified", 30, P.teal], ["Bid submitted", 50, P.violet], ["Negotiation", 75, P.copper], ["Won", 100, P.sage], ["Lost", 0, "#9E9E9E"],
];
const stageOf = (s) => STAGES.find((x) => x[0] === s) || STAGES[0];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Months from Jan 2027 (index 0) for 12 months.
const HORIZON = MON.map((m) => `${m} 27`);

// [id, client, opportunity, scope, stage, probability %, R m per month, term months, start month index from Jan 2027, owner, next step, next date]
export const PIPELINE = [
  ["P-01", "Sable Coal", "Pit 5 load and haul, full scope", "Load and haul", "Negotiation", 75, 4.2, 36, 1, "Thabo M.", "Final rates meeting", "15 Dec"],
  ["P-02", "Inyanga Coal", "Pit 6 extension, new scope", "Load and haul", "Qualified", 60, 2.0, 36, 6, "Lindiwe N.", "Submit the bid", "18 Dec"],
  ["P-03", "Mafube Colliery", "Overburden stripping, east block", "Overburden", "Bid submitted", 40, 2.4, 24, 3, "Thabo M.", "Awaiting adjudication", "20 Jan"],
  ["P-04", "Kriel Aggregates", "Drill and blast services", "Drill and blast", "Qualified", 35, 0.8, 24, 4, "Lerato S.", "Site visit", "12 Jan"],
  ["P-05", "Leeuwpan Mining", "Coal haulage to rail siding", "Haulage", "Qualified", 25, 1.5, 36, 6, "Lindiwe N.", "Request for tender expected", "Feb"],
  ["P-06", "Msobo Coal", "Rehabilitation and dozing", "Rehabilitation", "Lead", 15, 0.6, 18, 5, "Lerato S.", "Intro meeting with mine manager", "14 Jan"],
  ["P-07", "Glencore Tweefontein", "Supplier development: load and haul", "Load and haul", "Lead", 10, 2.0, 36, 9, "Lindiwe N.", "Register on supplier portal", "Jan"],
  ["P-08", "Exxaro Belfast", "Overburden and coal, contractor panel", "Overburden", "Target", 5, 1.2, 48, 11, "Thabo M.", "Find the procurement lead", "Q1"],
  ["P-09", "Seriti Klipspruit", "Haul road maintenance", "Support services", "Target", 5, 0.3, 24, 8, "Lerato S.", "Warm intro via the chamber", "Q1"],
  ["P-10", "Inyanga Coal", "Weighbridge and stockpile management", "Support services", "Won", 100, 0.6, 12, 0, "Lindiwe N.", "Mobilise", "4 Jan"],
  ["P-11", "Kangra Coal", "Load and haul, Savmore", "Load and haul", "Lost", 0, 3.6, 36, 2, "Thabo M.", "Lost on price; debrief held", "Nov"],
  ["P-12", "Zibulo Colliery", "Overburden trial, north pit", "Overburden", "Lost", 0, 0.9, 6, 0, "Thabo M.", "Lost on mobilisation time", "Aug"],
];
const toObj = (r) => ({ id: r[0], client: r[1], opp: r[2], scope: r[3], stage: r[4], prob: r[5], monthly: r[6], term: r[7], start: r[8], owner: r[9], next: r[10], when: r[11] });
const rm = (v) => (v >= 1000 ? `R${(v / 1000).toFixed(2)}bn` : `R${v.toFixed(1)}m`);
const tcv = (d) => d.monthly * d.term;
const open = (d) => d.stage !== "Won" && d.stage !== "Lost";

const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 7px", fontSize: 12, fontFamily: "inherit", background: "#fff", color: T.ink };
const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: T.ink, fontFamily: "inherit" };
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };

export function PipelineSection({ readOnly = false }) {
  const reg = useKpiSource().sc.register || "none";
  const rows = reg === "ob" ? PIPELINE : COMMERCIAL_BY[reg] ? COMMERCIAL_BY[reg].pipeline : [];
  return <PipelineFor key={reg} reg={reg} rows={rows} readOnly={readOnly} />;
}
function PipelineFor({ reg, rows: initialRows, readOnly }) {
  const [deals, setDeals] = useSession(`commercial:pipeline:${reg}`, () => initialRows.map(toObj));
  const [filter, setFilter] = useState("open");
  const [view, setView] = useState(readOnly ? "revenue" : "table");
  const set = (id, patch) => setDeals(deals.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const add = () => {
    const n = deals.length + 1;
    setDeals([...deals, { id: `P-${String(n).padStart(2, "0")}`, client: "New target", opp: "Describe the opportunity", scope: "Load and haul", stage: "Target", prob: 5, monthly: 1, term: 12, start: 6, owner: "", next: "", when: "" }]);
  };

  const live = deals.filter(open);
  const total = live.reduce((n, d) => n + tcv(d), 0);
  const weighted = live.reduce((n, d) => n + (tcv(d) * d.prob) / 100, 0);
  const won = deals.filter((d) => d.stage === "Won"), lost = deals.filter((d) => d.stage === "Lost");
  const annual = live.reduce((n, d) => n + d.monthly * 12, 0);
  const annualW = live.reduce((n, d) => n + (d.monthly * 12 * d.prob) / 100, 0);
  const top = [...live].sort((a, b) => b.monthly * b.prob - a.monthly * a.prob).slice(0, 2);
  const topShare = Math.round((top.reduce((n, d) => n + d.monthly * d.prob, 0) / (live.reduce((n, d) => n + d.monthly * d.prob, 0) || 1)) * 100);
  const winRate = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0;

  // Weighted revenue per month in the next 12 months, stacked by stage.
  const byMonth = useMemo(() => HORIZON.map((m, i) => {
    const row = { m };
    deals.filter((d) => d.stage !== "Lost").forEach((d) => {
      if (i >= d.start && i < d.start + d.term) row[d.stage] = +(((row[d.stage] || 0) + (d.monthly * d.prob) / 100).toFixed(2));
    });
    return row;
  }), [deals]);
  const next12 = byMonth.reduce((n, r) => n + STAGES.reduce((s, [k]) => s + (r[k] || 0), 0), 0);
  const runRate = byMonth[11] ? STAGES.reduce((s, [k]) => s + (byMonth[11][k] || 0), 0) : 0;
  const stagesUsed = STAGES.filter(([k]) => k !== "Lost" && deals.some((d) => d.stage === k));

  const rows = deals.filter((d) => (filter === "open" ? open(d) : filter === "all" ? true : d.stage === filter));
  const funnel = STAGES.filter(([k]) => k !== "Won" && k !== "Lost").map(([k, , c]) => {
    const ds = deals.filter((d) => d.stage === k);
    return { k, c, n: ds.length, v: ds.reduce((s, d) => s + tcv(d), 0), w: ds.reduce((s, d) => s + (tcv(d) * d.prob) / 100, 0) };
  });
  const maxV = Math.max(...funnel.map((f) => f.v), 1);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Pipeline and revenue potential" sub={readOnly ? "Read from the pipeline kept in Execute: Sales and bids" : "Targets, leads and bids in one list, and the revenue they could add"} icon="handshake" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard icon={Target} color={P.violet} label="Open pipeline, a year" value={rm(annual)} unit={`${live.length} opportunities; ${rm(total)} over full terms`} />
        <StatCard icon={Percent} color={P.copper} label="Weighted by probability, a year" value={rm(annualW)} unit={`${rm(weighted)} over full terms`} />
        <StatCard icon={CalendarClock} color={P.teal} label="Expected revenue, next 12 months" value={rm(next12)} unit="weighted, includes won" />
        <StatCard icon={TrendingUp} color={P.sage} label="Monthly run rate by Dec 2027" value={rm(runRate)} unit="on top of today's R40.8m" delta={`Win rate ${winRate}% (${won.length} of ${won.length + lost.length} decided)`} good={winRate >= 30} />
      </div>
      {!readOnly && <ViewSwitch views={[{ id: "table", label: "Pipeline table" }, { id: "revenue", label: "Revenue potential" }]} active={view} onPick={setView} />}

      {view === "table" && !readOnly && (
        <Card title="Pipeline" aside="Edit any cell. Changing the stage resets the probability to the stage default.">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10, alignItems: "center" }}>
            {[["open", "Open"], ["all", "All"], ...STAGES.map(([k]) => [k, k])].map(([id, l]) => (
              <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id} style={{ ...btn, padding: "3px 10px", background: filter === id ? T.shale : "#fff", color: filter === id ? "#fff" : T.ink }}>{l}</button>
            ))}
            <span style={{ flex: 1 }} />
            <button style={{ ...btn, background: T.shale, color: "#fff" }} onClick={add}><Plus size={14} aria-hidden="true" /> Add target</button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1180 }}>
              <thead><tr>{["Customer or target", "Opportunity", "Stage", "Probability", "R m a month", "Term", "Contract value", "Weighted", "Start", "Owner", "Next step", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((d) => {
                  const [, , c] = stageOf(d.stage);
                  return (
                    <tr key={d.id}>
                      <td style={td}><input aria-label="Customer" value={d.client} onChange={(e) => set(d.id, { client: e.target.value })} style={{ ...fld, fontWeight: 700, width: 150 }} /></td>
                      <td style={td}><input aria-label="Opportunity" value={d.opp} onChange={(e) => set(d.id, { opp: e.target.value })} style={{ ...fld, width: 210 }} /><div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{d.scope}</div></td>
                      <td style={td}><select aria-label="Stage" value={d.stage} onChange={(e) => set(d.id, { stage: e.target.value, prob: stageOf(e.target.value)[1] })} style={{ ...fld, borderLeft: `4px solid ${c}` }}>{STAGES.map(([k]) => <option key={k}>{k}</option>)}</select></td>
                      <td style={td}><div style={{ display: "flex", alignItems: "center", gap: 6 }}><input aria-label="Probability" type="number" min={0} max={100} value={d.prob} onChange={(e) => set(d.id, { prob: Math.max(0, Math.min(100, Number(e.target.value))) })} style={{ ...fld, width: 52 }} /><span style={{ width: 40, height: 6, background: "#EEE", borderRadius: 3 }}><span style={{ display: "block", width: `${d.prob}%`, height: 6, background: c, borderRadius: 3 }} /></span></div></td>
                      <td style={td}><input aria-label="Rand million per month" type="number" step="0.1" value={d.monthly} onChange={(e) => set(d.id, { monthly: Number(e.target.value) })} style={{ ...fld, width: 62 }} /></td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}><input aria-label="Term in months" type="number" value={d.term} onChange={(e) => set(d.id, { term: Number(e.target.value) })} style={{ ...fld, width: 50 }} /> mo</td>
                      <td style={{ ...td, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>{rm(tcv(d))}</td>
                      <td style={{ ...td, fontWeight: 700, color: c, whiteSpace: "nowrap" }}>{rm((tcv(d) * d.prob) / 100)}</td>
                      <td style={td}><select aria-label="Expected start" value={d.start} onChange={(e) => set(d.id, { start: Number(e.target.value) })} style={fld}>{HORIZON.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></td>
                      <td style={td}><input aria-label="Owner" value={d.owner} onChange={(e) => set(d.id, { owner: e.target.value })} style={{ ...fld, width: 84 }} /></td>
                      <td style={td}><input aria-label="Next step" value={d.next} onChange={(e) => set(d.id, { next: e.target.value })} style={{ ...fld, width: 170 }} /><div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{d.when}</div></td>
                      <td style={td}><button aria-label={`Remove ${d.client}`} title="Remove" onClick={() => setDeals(deals.filter((x) => x.id !== d.id))} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted }}><X size={14} aria-hidden="true" /></button></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr>
                <td colSpan={6} style={{ ...td, fontWeight: 800, color: T.ink }}>Shown: {rows.length}</td>
                <td style={{ ...td, fontWeight: 800, color: T.ink }}>{rm(rows.reduce((n, d) => n + tcv(d), 0))}</td>
                <td style={{ ...td, fontWeight: 800, color: T.ink }}>{rm(rows.reduce((n, d) => n + (tcv(d) * d.prob) / 100, 0))}</td>
                <td colSpan={4} style={td} />
              </tr></tfoot>
            </table>
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Values in R million. Contract value = per month × term. Weighted = contract value × probability.</div>
        </Card>
      )}

      {view === "revenue" && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          <Card title="Revenue the pipeline could add, 2027" aside="Weighted R million per month, by stage">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byMonth} margin={{ top: 10, right: 10, left: -10 }}>
                <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} />
                <Tooltip contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} formatter={(v, n) => [rm(v), n]} /><Legend {...legend} />
                {stagesUsed.map(([k, , c]) => <Bar key={k} dataKey={k} stackId="s" fill={c} barSize={22} />)}
                <ReferenceLine y={4} stroke={T.ink} strokeDasharray="5 4" label={{ value: "Growth goal +R4m a month", position: "insideTopLeft", fontSize: 11, fill: T.ink }} />
              </BarChart>
            </ResponsiveContainer>
            <div style={{ fontSize: 13, color: T.ink, background: T.cream, borderRadius: 10, padding: "10px 12px", marginTop: 8, lineHeight: 1.5 }}>
              <strong>What this tells us.</strong> Weighted, the pipeline adds {rm(next12)} in 2027 and {rm(runRate)} a month by December. {top.map((d) => `${d.client} (${d.opp.split(",")[0]})`).join(" and ")} make up {topShare}% of the weighted value, so they are the deals to close first. The targets and leads add little until they move to a bid.
            </div>
          </Card>
          <Card title="Pipeline by stage" aside="Contract value, and weighted">
            {funnel.map((f) => (
              <div key={f.k} style={{ padding: "6px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><strong style={{ color: T.ink }}>{f.k} <span style={{ color: T.muted, fontWeight: 500 }}>({f.n})</span></strong><span>{rm(f.v)} <span style={{ color: T.muted }}>· {rm(f.w)} weighted</span></span></div>
                <div style={{ position: "relative", height: 12, background: "#F0F0F0", borderRadius: 6, marginTop: 4 }}>
                  <div style={{ position: "absolute", inset: 0, width: `${(f.v / maxV) * 100}%`, background: `${f.c}55`, borderRadius: 6 }} />
                  <div style={{ position: "absolute", inset: 0, width: `${(f.w / maxV) * 100}%`, background: f.c, borderRadius: 6 }} />
                </div>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <Pill color={T.good} bg={T.goodSoft}>Awarded, last 12 months: {won.length}</Pill><Pill color={T.bad} bg={T.badSoft}>Lost: {lost.length}</Pill><Pill>Win rate {winRate}%: awarded of decided bids</Pill>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
