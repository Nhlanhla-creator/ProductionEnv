/**
 * Report extras. Donut "mix" charts for every function, and Finance's statements: cash first (cash is king),
 * then the balance sheet, loan accounts with covenants, and equity and dividends. Sample figures.
 */
import React, { useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceLine, Cell, BarChart } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { Wallet, Banknote, TrendingUp, Landmark } from "lucide-react";
import { T, Card, Pill, StatCard, ViewSwitch, Banner, PALETTE as P } from "./ui";
import { legend } from "./period";
import { PIPELINE } from "./pipeline";
import { KAROO_DIVS, INTERCO, intercoTotal } from "./karoo";
import { EditableCard, useSession } from "./setupEdit";

const C = [P.wine, P.copper, P.teal, P.violet, P.sage, P.petrol, P.plum, P.sienna, "#9E9E9E"];

/** Donut with a legend. data: [[label, value]]. Drawn in SVG so it works everywhere. */
export function Donut({ title, data, unit = "%", size = 132 }) {
  const total = data.reduce((n, d) => n + d[1], 0) || 1;
  const r = size / 2 - 12, c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div style={{ display: "grid", gap: 8, justifyItems: "center", minWidth: 0 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: T.ink, textAlign: "center" }}>{title}</div>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${title}: ${data.map((d) => `${d[0]} ${Math.round((d[1] / total) * 100)}%`).join(", ")}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F0F0F0" strokeWidth="22" />
        {data.map(([label, v], i) => {
          const len = (v / total) * c; const el = (
            <circle key={label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C[i % C.length]} strokeWidth="22"
              strokeDasharray={`${Math.max(len - 1.5, 0)} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`}><title>{`${label}: ${v}${unit === "%" ? "%" : ` ${unit}`}`}</title></circle>
          );
          off += len; return el;
        })}
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="800" fill={T.ink}>{unit === "%" ? `${data.length} parts` : `${Math.round(total).toLocaleString("en-ZA")} ${unit}`}</text>
      </svg>
      <div style={{ display: "grid", gap: 3, width: "100%" }}>
        {data.map(([label, v], i) => (
          <div key={label} style={{ display: "grid", gridTemplateColumns: "10px 1fr auto", gap: 6, alignItems: "center", fontSize: 12 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: C[i % C.length] }} />
            <span style={{ color: T.body, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
            <strong style={{ color: T.ink }}>{Math.round((v / total) * 100)}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

// Splits that matter to each function, shown under its trend chart.
export const MIX = {
  finance: [["Revenue by stream", [["Load and haul coal", 52], ["Overburden", 35], ["Drill and blast", 10], ["Standby and claims", 3]]],
    ["Revenue by contract", [["Inyanga: load and haul", 87], ["Inyanga: drill and blast", 10], ["Sable: trial", 3]]],
    ["Where the money goes", [["Labour", 33], ["Fleet finance", 25], ["Fuel", 18], ["Maintenance", 13], ["Tyres", 5], ["Explosives", 4], ["Overheads", 2]]]],
  commercial: [["Revenue by customer", [["Inyanga Coal", 97], ["Sable Coal (trial)", 3]]], ["Open pipeline by stage", ["Target", "Lead", "Qualified", "Bid submitted", "Negotiation"].map((st) => [st, Math.round(PIPELINE.filter((r) => r[4] === st).reduce((n, r) => n + r[6] * r[7], 0))])]],
  production: [["Tonnes by pit", [["Pit 2 North", 52], ["Pit 2 South", 35], ["Pit 5", 13]]], ["Tonnes by shift", [["Day", 56], ["Night", 44]]], ["Material", [["Coal", 58], ["Overburden", 42]]]],
  engineering: [["Downtime by cause", [["Hydraulics", 46], ["No operator", 31], ["Waiting on blast", 22], ["Rain", 18], ["Weighbridge", 12], ["Tyres", 9]]], ["Maintenance hours", [["Planned", 62], ["Breakdown", 38]]]],
  supply: [["Spend by category", [["Fuel", 50], ["Parts", 38], ["Tyres", 13]]], ["Spend by supplier type", [["Local and B-BBEE", 72], ["Other", 28]]]],
  safety: [["Events this quarter", [["Near misses", 6], ["First aid", 3], ["Property damage", 2]]], ["Observations by area", [["Haul roads", 40], ["Loading", 30], ["Workshop", 20], ["Office", 10]]]],
  people: [["Head count by function", [["Production", 112], ["Engineering", 38], ["Support", 36]]], ["Employment type", [["Permanent", 164], ["Contract", 22]]]],
  esg: [["Emissions by source", [["Haul trucks", 68], ["Excavators", 20], ["Other", 12]]], ["Procurement", [["Black-owned", 46], ["Other B-BBEE", 26], ["Other", 28]]]],
  legal: [["Obligations by regulator", [["Mineral resources", 35], ["Water and sanitation", 20], ["Labour", 20], ["SARS", 15], ["Municipal", 10]]], ["Legal matters", [["Labour", 2], ["Commercial", 1]]]],
  it: [["Support requests", [["Shift capture", 45], ["Access", 25], ["Hardware", 20], ["Other", 10]]], ["Systems", [["Cloud", 60], ["On site", 40]]]],
};

export function MixCard({ moduleId, list: given }) {
  const list = given || MIX[moduleId];
  if (!list) return null;
  return (
    <Card title="The mix" aside="How the totals split">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 16 }}>
        {list.map(([t, d]) => <Donut key={t} title={t} data={d} size={120} />)}
      </div>
    </Card>
  );
}

// ─── Finance statements ───────────────────────────────────────────────────────
const WEEKS = ["W51", "W52", "W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11"];
const IN = [2, 34, 1, 1, 2, 31, 1, 2, 1, 36, 1, 1, 2];
const OUT = [8, 11, 7, 16, 8, 9, 8, 12, 8, 9, 8, 16, 8];
const CASH = (() => { let b = 44.8; return WEEKS.map((w, i) => { b = +(b + IN[i] - OUT[i]).toFixed(1); return { w, in: IN[i], out: -OUT[i], balance: b }; }); })();
const CF = [["Cash from operations", 5.3, "EBITDA R7.3m, less R1.2m more tied up in debtors and R0.8m tax"], ["Investing", -2.4, "HT-07 rebuild kit and workshop tools"], ["Financing", -3.8, "Loan repayments R2.9m and interest R0.9m; no dividend"]];
const BS = {
  assets: [["Fleet and equipment", 312], ["Other property and equipment", 18], ["Stores and inventory", 14], ["Debtors", 60], ["Cash", 44.8]],
  liabilities: [["Fleet finance and loans, long term", 191], ["Loans, due within 12 months", 35], ["Creditors", 28], ["Provisions and tax", 21]],
  equity: [["Share capital", 20], ["Retained earnings", 153.8]],
};
const LOANS = [
  ["Cat Financial", "Fleet finance: Cat 777G trucks", 96, "11.25%", 2.6, "Jun 2029", "Secured on the trucks"],
  ["Komatsu Finance", "Fleet finance: PC2000 and HD785", 48, "10.90%", 1.4, "Mar 2030", "Secured on the machines"],
  ["Bank term loan", "Working capital and rebuilds", 52, "Prime + 1%", 1.3, "Nov 2028", "Covenants below"],
  ["Shareholder loan", "Founders, subordinated", 30, "0%", 0, "No fixed term", "Ranks behind the bank"],
];
const COVENANTS = [["Debt service cover (bank formula)", "1.3x or more", "1.5x (1.6x on our own formula, target 1.4x)", true], ["Debt to equity", "1.5x or less", "1.3x", true], ["Current ratio", "1.2x or more", "1.4x", true], ["Dividends", "Only if debt service cover stays above 1.5x", "Allowed", true]];
const HOLDERS = [["Founder A", 51, "Black-owned; managing director"], ["Founder B", 34, "Operations director"], ["Employee share trust", 15, "186 employees, vesting over 5 years"]];
const DIVIDENDS = [["FY2024", 6.0, 22, "Paid"], ["FY2025", 8.0, 25, "Paid"], ["FY2026", 0, 0, "Retained for fleet rebuilds"], ["FY2027 interim", null, null, "Board decides in March 2027"]];

const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const rm = (v) => `R${Number.isInteger(v) ? v : v.toFixed(1)}m`;

// Forecast scenarios: changes to weekly receipts and payments (R m) against the base case.
const SCENARIOS = {
  base: ["Base case", {}, "Customer pays on day 45; costs as budgeted."],
  late: ["Inyanga pays 2 weeks late", { 5: -31, 7: 31, 9: -36, 11: 36 }, "Both January and February payments slip two weeks."],
  fuel: ["Diesel up 10%", Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i, -0.8])), "About R0.8m more on fuel every week."],
};
const BUFFER = 30;
/** The first week the balance is below the buffer. The lowest week can come much later, so warn on this one. */
export const firstBelow = (rows, buffer) => rows.find((r) => r.balance < buffer) || null;
/** The next 13 weeks for one scenario, with anything people added to the forecast. */
export function cashRows(scenario = "base", adds = []) {
  const delta = { ...SCENARIOS[scenario][1] };
  adds.forEach((a) => { const i = WEEKS.indexOf(a.week); const v = Math.abs(Number(a.amount) || 0); if (i >= 0) delta[i] = (delta[i] || 0) + (a.kind === "Receipt" ? v : -v); });
  let b = 44.8;
  return WEEKS.map((w, i) => { const net = IN[i] - OUT[i] + (delta[i] || 0); b = +(b + net).toFixed(1); return { w, in: IN[i] + Math.max(0, delta[i] || 0), out: -(OUT[i] - Math.min(0, delta[i] || 0)), balance: b }; });
}
/** The first cash warning worth showing: the forecast itself, then a late customer payment. Null when both stay above the buffer. */
export function cashWarning(adds) {
  for (const id of ["base", "late"]) { const rows = cashRows(id, adds), breach = firstBelow(rows, BUFFER); if (breach) return { scenario: id, rows, breach, lowest: rows.reduce((a, r) => (r.balance < a.balance ? r : a)), buffer: BUFFER }; }
  return null;
}
const weekYear = (w) => `${w} ${/^W5\d$/.test(w) ? 2026 : 2027}`;
/** Forecast, Finance: the next 13 weeks of cash, its lowest point, the date and how far above the buffer it stays. */
export function CashForecast() {
  const [sc, setSc] = useState("base");
  const [adds, setAdds] = useSession("finance:cashAdds", []);
  const [label, , why] = SCENARIOS[sc];
  const rows = cashRows(sc, adds);
  const low = Math.min(...rows.map((r) => r.balance)); const lowW = rows.find((r) => r.balance === low).w; const head = +(low - BUFFER).toFixed(1);
  const breach = firstBelow(rows, BUFFER);
  return (
    <>
    <Card title="Cash: the next 13 weeks" aside="Weekly receipts and payments; closing balance against the R30m buffer" accent={T.shale}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: T.body }}>Scenario</span>
        {Object.entries(SCENARIOS).map(([id, [l]]) => <button key={id} aria-pressed={sc === id} onClick={() => setSc(id)} style={{ border: `1px solid ${sc === id ? T.shale : T.line}`, background: sc === id ? T.shale : "#fff", color: sc === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 11px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{l}</button>)}
        <span style={{ fontSize: 12, color: T.muted }}>{why}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginBottom: 8 }}>
        {[["First week below the buffer", breach ? weekYear(breach.w) : "None", breach ? T.bad : T.good], ["Lowest balance", `R${low}m`, head < 0 ? T.bad : head < 5 ? T.warn : T.good], ["Lowest week", weekYear(lowW), T.ink], ["Headroom over the R30m buffer", `${head < 0 ? "−" : ""}R${Math.abs(head)}m`, head < 0 ? T.bad : head < 5 ? T.warn : T.good], ["Cash today", "R44.8m", T.ink]].map(([l, v, c]) => (
          <div key={l} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 11, color: T.muted }}>{l}</div><div style={{ fontSize: 20, fontWeight: 800, color: c }}>{v}</div></div>
        ))}
      </div>
      {breach && <div role="alert" style={{ background: T.badSoft, borderLeft: `5px solid ${T.bad}`, borderRadius: 10, padding: "8px 12px", fontSize: 13, color: T.ink, marginBottom: 8 }}><strong>Cash drops below the R{BUFFER}m buffer in {weekYear(breach.w)}, to {rm(breach.balance)}.</strong>{breach.w !== lowW ? ` It is lowest in ${weekYear(lowW)}, at ${rm(low)}. Act before the first date.` : ""}</div>}
      <ResponsiveContainer width="100%" height={250}>
        <ComposedChart data={rows} margin={{ top: 10, right: 12, left: -6 }} stackOffset="sign">
          <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="w" {...axis} /><YAxis {...axis} />
          <Tooltip contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} formatter={(v, n) => [rm(Math.abs(v)), n]} /><Legend {...legend} />
          <Bar dataKey="in" name="Receipts" fill={P.sage} stackId="c" barSize={16} />
          <Bar dataKey="out" name="Payments" fill={P.copper} stackId="c" barSize={16} />
          <Line dataKey="balance" name="Closing balance" stroke={T.ink} strokeWidth={3} dot={{ r: 3 }} />
          <ReferenceLine y={30} stroke={T.bad} strokeDasharray="5 4" label={{ value: "Buffer R30m", position: "insideTopRight", fontSize: 11, fill: T.bad }} />
          {breach && breach.w !== lowW && <ReferenceLine x={breach.w} stroke={T.bad} strokeWidth={2} label={{ value: `Below buffer ${breach.w}`, position: "insideTop", fontSize: 11, fill: T.bad }} />}
          <ReferenceLine x={lowW} stroke={T.warn} strokeDasharray="3 3" label={{ value: `Low point ${lowW}`, position: "insideTop", fontSize: 11, fill: T.warn }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{label}. Includes confirmed receipts, the payment runs, wages, VAT, loan instalments and approved capex. {adds.length ? ` Includes ${adds.length} item${adds.length === 1 ? "" : "s"} added below.` : ""} {head < 5 ? "Too close to the buffer: see the funding case on Fundability, or agree what to move." : "Stays above the buffer."}</div>
    </Card>
    <EditableCard title="Receipts and payments added to the forecast" aside="Anything the accounts do not know about yet; the chart above updates" label="item"
      cols={[{ key: "what", label: "What", width: 220 }, { key: "kind", label: "Receipt or payment", options: ["Payment", "Receipt"] }, { key: "week", label: "Week", options: WEEKS }, { key: "amount", label: "Amount (R m)", num: true }]}
      rows={adds} setRows={setAdds} blank={{ what: "", kind: "Payment", week: WEEKS[2], amount: "" }} render={{ amount: (v, r) => (v === "" ? "–" : `${r.kind === "Receipt" ? "+" : "−"}R${v}m`) }}
      note="Receipts and payments from the accounting system load automatically. Use this for what they cannot know yet, such as a deposit you have agreed or a payment a customer has promised." />
    </>
  );
}

// [commitment, kind, amount, date, decision owner, approved by, status]
const COMMITMENTS = [
  ["2027 budget: revenue R494m, cost per tonne R37.50", "Budget", "R494m", "21 Jan 2027", "Financial manager", "Board (pending)", "To approve"],
  ["Weekly payment run, Thursdays", "Payments", "R3.1m next run", "Every Thursday", "Financial manager", "Managing director", "Approved"],
  ["Collect the Inyanga December claim by day 45", "Collections", "R12.9m", "24 Jan 2027", "Credit controller", "Financial manager", "On track"],
  ["Keep at least R30m cash (buffer)", "Cash", "R30m minimum", "All year", "Financial manager", "Board", "Approved"],
  ["HT-07 engine rebuild", "Capex", "R2.4m", "Nov 2027", "Engineering manager", "Managing director", "Approved"],
  ["Two haul trucks (asset finance case)", "Funding", "R19.2m", "1 Mar 2027", "Financial manager", "Board (pending)", "Case in draft"],
  ["Overdraft facility renewal", "Funding", "R15m facility", "30 Sep 2027", "Financial manager", "Board", "Not started"],
  ["Q4 covenant certificate to the bank", "Obligation", "DSCR 1.3x or more", "23 Dec 2026", "Financial manager", "Managing director", "Due"],
  ["Provisional tax, second payment", "Obligation", "R3.8m", "28 Feb 2027", "Financial manager", "Managing director", "Planned"],
];
const BUDGET_VS = [["Dec", 42.0, 40.2], ["Jan", 39.5, 38.9], ["Feb", 37.0, 34.6], ["Mar", 43.5, 43.9]];
/** Plan, Finance: what Finance has committed to (money, dates, who decides), then the approved budget against the forecast. */
const COMMIT_STATUS = ["To approve", "Approved", "On track", "Due", "Case in draft", "Planned", "Not started", "Done"];
export function FinanceCommitments() {
  const tone = { Approved: T.good, "On track": T.good, Done: T.good, "To approve": T.warn, Due: T.warn, "Case in draft": T.warn, Planned: T.body, "Not started": T.muted };
  const [rows, setRows] = useSession("finance:commitments", () => COMMITMENTS.map(([c, k, a, d, o, ap, st]) => ({ c, k, a, d, o, ap, st })));
  const [budget, setBudget] = useSession("finance:budget", () => BUDGET_VS.map(([m, b, f]) => ({ m, b, f })));
  return (
    <>
      <EditableCard title="Finance commitments" aside="Money, dates and who decides; approved items become work in Execute" label="commitment"
        cols={[{ key: "c", label: "Commitment", width: 240 }, { key: "k", label: "Type", options: ["Budget", "Payments", "Collections", "Cash", "Capex", "Funding", "Obligation"] }, { key: "a", label: "Amount" }, { key: "d", label: "By when" }, { key: "o", label: "Decision owner" }, { key: "ap", label: "Approved by" }, { key: "st", label: "Status", options: COMMIT_STATUS }]}
        rows={rows} setRows={setRows} blank={{ c: "", k: "Capex", a: "", d: "", o: "Financial manager", ap: "", st: "To approve" }}
        render={{ k: (v) => <Pill>{v}</Pill>, a: (v) => <strong style={{ color: T.ink, whiteSpace: "nowrap" }}>{v}</strong>, st: (v) => <strong style={{ color: tone[v] || T.body, whiteSpace: "nowrap" }}>{v}</strong> }} />
      <EditableCard title="Revenue: approved budget against the forecast" aside="R million a month; the budget does not move, the forecast does" label="month"
        cols={[{ key: "m", label: "Month" }, { key: "b", label: "Approved budget (R m)", num: true }, { key: "f", label: "Latest forecast (R m)", num: true }, { key: "d", label: "Difference" }]}
        rows={budget.map((x) => ({ ...x, d: x.b === "" || x.f === "" ? "" : +(Number(x.f) - Number(x.b)).toFixed(1) }))} setRows={(rs) => setBudget(rs.map(({ d, ...x }) => x))} blank={{ m: "", b: "", f: "" }}
        render={{ b: (v) => `R${v}m`, f: (v) => `R${v}m`, d: (v) => (v === "" ? "–" : <strong style={{ color: v < 0 ? T.bad : T.good }}>{v < 0 ? "−" : "+"}R{Math.abs(v)}m</strong>) }}
        note="November actual was R40.8m against a R42.0m budget. February's gap is the rain season. A budget change needs the board's approval; the forecast is Finance's to update." />
    </>
  );
}
export function CashFirst() {
  const low = Math.min(...CASH.map((c) => c.balance)); const lowW = CASH.find((c) => c.balance === low).w;
  return (
    <>
      <Banner title="Cash is king" sub="Cash on hand, how long it lasts, and the next 13 weeks" icon="coins" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard icon={Wallet} color={P.teal} label="Cash in the bank" value="R44.8m" unit="today" delta="Down R0.9m this month" good={false} spark={[47.2, 46.1, 45.9, 46.4, 45.7, 44.8]} />
        <StatCard icon={Banknote} color={P.copper} label="Cash cover" value="5.5" unit="weeks of costs" delta="Target 6 weeks" good={false} spark={[4.6, 4.9, 5.0, 5.3, 5.4, 5.5]} />
        <StatCard icon={TrendingUp} color={P.wine} label="Free cash flow" value="R2.9m" unit="this month" delta="Operations less capex" good spark={[1.2, 2.0, 2.4, 1.8, 2.6, 2.9]} />
        <StatCard icon={Landmark} color={P.violet} label="Lowest point, next 13 weeks" value={rm(low)} unit={lowW} delta="Buffer R30m" good={low >= 30} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="13-week cash forecast" aside="Weekly receipts and payments, closing balance against the R30m buffer">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={CASH} margin={{ top: 10, right: 12, left: -6 }} stackOffset="sign">
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="w" {...axis} /><YAxis {...axis} />
              <Tooltip contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} formatter={(v, n) => [rm(Math.abs(v)), n]} /><Legend {...legend} />
              <Bar dataKey="in" name="Receipts" fill={P.sage} stackId="c" barSize={16} />
              <Bar dataKey="out" name="Payments" fill={P.copper} stackId="c" barSize={16} />
              <Line dataKey="balance" name="Closing balance" stroke={T.ink} strokeWidth={3} dot={{ r: 3 }} />
              <ReferenceLine y={30} stroke={T.bad} strokeDasharray="5 4" label={{ value: "Buffer R30m", position: "insideTopRight", fontSize: 11, fill: T.bad }} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Big receipts are the customer's monthly payments; the dips are wages, loan instalments and VAT. Lowest point {rm(low)} in {lowW}.</div>
        </Card>
        <Card title="Cash flow this month" aside="Where cash came from and went">
          {CF.map(([k, v, why]) => (
            <div key={k} style={{ padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><strong style={{ color: T.ink }}>{k}</strong><strong style={{ color: v >= 0 ? T.good : T.bad }}>{v >= 0 ? "+" : "−"}{rm(Math.abs(v))}</strong></div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{why}</div>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "10px 0 2px" }}><strong style={{ color: T.ink }}>Net change in cash</strong><strong style={{ color: T.bad }}>−R0.9m</strong></div>
          <div style={{ fontSize: 12, color: T.muted }}>Opening R45.7m, closing R44.8m. Debtors at 45 days hold back about R20m.</div>
        </Card>
      </div>
    </>
  );
}

function BalanceSheet() {
  const sum = (l) => l.reduce((n, x) => n + x[1], 0);
  const A = sum(BS.assets), L = sum(BS.liabilities), E = sum(BS.equity);
  const col = (title, rows, total, color) => (
    <div style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${color}`, borderRadius: 12, padding: 12 }}>
      <div style={{ fontWeight: 800, color, marginBottom: 6 }}>{title}</div>
      {rows.map(([k, v]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "5px 0", borderBottom: `1px solid ${T.line}` }}><span style={{ color: T.body }}>{k}</span><strong style={{ color: T.ink }}>{rm(v)}</strong></div>)}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, paddingTop: 8 }}><strong>Total</strong><strong>{rm(total)}</strong></div>
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
        {col("What we own", BS.assets, A, P.teal)}
        {col("What we owe", BS.liabilities, L, P.copper)}
        {col("Owners' equity", BS.equity, E, P.violet)}
      </div>
      <Card title="Assets funded by debt and equity" aside={`Assets ${rm(A)} = liabilities ${rm(L)} + equity ${rm(E)}`}>
        <div style={{ display: "flex", height: 26, borderRadius: 8, overflow: "hidden" }}>
          {[["Loans", 226, P.copper], ["Creditors and provisions", 49, "#D7A17E"], ["Equity", E, P.violet]].map(([k, v, c]) => <div key={k} title={`${k}: ${rm(v)}`} style={{ width: `${(v / A) * 100}%`, background: c, color: "#fff", fontSize: 12, fontWeight: 700, display: "grid", placeItems: "center" }}>{Math.round((v / A) * 100)}%</div>)}
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.muted, marginTop: 6, flexWrap: "wrap" }}>
          {[["Loans", P.copper], ["Creditors and provisions", "#D7A17E"], ["Equity", P.violet]].map(([k, c]) => <span key={k}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: c, marginRight: 5 }} />{k}</span>)}
          <span>Debt to equity 1.3x · current ratio 1.4x · net asset value {rm(E)}</span>
        </div>
      </Card>
    </div>
  );
}

const num = (v) => Number(String(v).replace(/[^\d.-]/g, "")) || 0;
function Loans() {
  const [loans, setLoans] = useSession("finance:loans", () => LOANS.map(([l, f, b, r, m, e, sec]) => ({ l, f, b, r, m, e, sec })));
  const [cov, setCov] = useSession("finance:covenants", () => COVENANTS.map(([k, need, now, ok]) => ({ k, need, now, st: ok ? "Met" : "Breach" })));
  const total = loans.reduce((n, l) => n + num(l.b), 0), monthly = loans.reduce((n, l) => n + num(l.m), 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <EditableCard title="Loan accounts" aside={`${rm(total)} owed · ${rm(monthly)} a month in instalments`} label="loan"
        cols={[{ key: "l", label: "Lender" }, { key: "f", label: "What for", width: 190 }, { key: "b", label: "Balance (R m)", num: true }, { key: "r", label: "Rate" }, { key: "m", label: "Instalment a month (R m)", num: true }, { key: "e", label: "Ends" }, { key: "sec", label: "Security", width: 170 }]}
        rows={loans} setRows={setLoans} blank={{ l: "", f: "", b: "", r: "", m: "", e: "", sec: "" }}
        render={{ b: (v) => <strong>{rm(num(v))}</strong>, m: (v) => (num(v) ? rm(num(v)) : "None") }}
        note="Overdraft facility: R20m limit, nothing drawn. Balances update from the lenders' statements when Growth Suite is live; edit them here until then." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 16, alignItems: "start" }}>
        <EditableCard title="Bank covenants" aside="Checked monthly" label="covenant"
          cols={[{ key: "k", label: "Covenant", width: 190 }, { key: "need", label: "Requirement" }, { key: "now", label: "Now" }, { key: "st", label: "Status", options: ["Met", "At risk", "Breach"] }]}
          rows={cov} setRows={setCov} blank={{ k: "", need: "", now: "", st: "Met" }}
          render={{ st: (v) => <Pill color={v === "Met" ? T.good : v === "At risk" ? T.warn : T.bad} bg={v === "Met" ? T.goodSoft : v === "At risk" ? T.warnSoft : T.badSoft}>{v}</Pill> }} />
        <Card title="Debt falling due" aside="Principal by year, R million">
          <ResponsiveContainer width="100%" height={190}>
            <BarChart data={[{ y: "2027", v: 35 }, { y: "2028", v: 52 }, { y: "2029", v: 61 }, { y: "2030", v: 48 }, { y: "Later", v: 30 }]} margin={{ top: 10, right: 10, left: -18 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="y" {...axis} /><YAxis {...axis} /><Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} formatter={(v) => [rm(v), "Principal"]} />
              <Bar dataKey="v" radius={[6, 6, 0, 0]} barSize={30}>{["2027", "2028", "2029", "2030", "Later"].map((y, i) => <Cell key={y} fill={C[i]} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function Equity() {
  const [divs, setDivs] = useSession("finance:dividends", () => DIVIDENDS.map(([y, v, pct, st]) => ({ y, v: v == null ? "" : v, pct: pct == null ? "" : pct, st })));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 0.9fr) minmax(0, 1.2fr)", gap: 16, alignItems: "start" }}>
      <Card title="Who owns the company" aside={<Pill color={T.body} bg="#F2F2F2">From your Universal Profile</Pill>}>
        <Donut title="Shareholding" data={HOLDERS.map(([n, p]) => [n, p])} size={150} />
        {HOLDERS.map(([n, p, note]) => <div key={n} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${T.line}` }}><span><strong style={{ color: T.ink }}>{n}</strong><span style={{ display: "block", fontSize: 12, color: T.muted }}>{note}</span></span><strong>{p}%</strong></div>)}
        <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>51% black-owned, which counts towards B-BBEE ownership. Shareholding comes from Ownership and management in the Universal Profile; change it there so funders and buyers see the same figures.</div>
      </Card>
      <EditableCard title="Dividends" aside="Policy: up to 30% of profit after debt service, only while debt service cover stays above 1.5x" label="year"
        cols={[{ key: "y", label: "Year" }, { key: "v", label: "Declared (R m)", num: true }, { key: "pct", label: "Share of profit (%)", num: true }, { key: "st", label: "Status", width: 190 }]}
        rows={divs} setRows={setDivs} blank={{ y: "", v: "", pct: "", st: "Proposed" }} render={{ v: (v) => (v === "" ? "–" : rm(num(v))), pct: (v) => (v === "" ? "–" : `${v}%`) }}
        note="FY2026 profit was kept in the organisation for fleet rebuilds. The board looks at an interim dividend in March 2027 once cash cover is back above 6 weeks." />
    </div>
  );
}

// Finance facts held in the Universal Profile (sample).
const PROFILE_FIN = [["Financial year end", "End of February"], ["Auditor", "Mazars, Witbank office"], ["Accounting software", "Sage Business Cloud"], ["Books up to date", "Yes, to November 2026"], ["Overdraft facility", "R20m, Standard Bank"], ["Customer payment terms", "30 days (contract)"], ["Public liability insurance", "To 31 Jan 2027"]];
function ProfileFacts() {
  return (
    <Card title="From your Universal Profile" aside="Read-only here; change them in the profile so funders see the same">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
        {PROFILE_FIN.map(([k, v]) => <div key={k} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 11, color: T.muted }}>{k}</div><div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>{v}</div></div>)}
      </div>
    </Card>
  );
}

/** Finance only: balance sheet, loans, equity and dividends. */
export function FinancePosition() {
  const [view, setView] = useState("balance");
  return (
    <>
      <Banner title="Financial position" sub="Balance sheet, loans, equity and dividends" icon="building" />
      <ProfileFacts />
      <ViewSwitch views={[{ id: "balance", label: "Balance sheet" }, { id: "loans", label: "Loan accounts" }, { id: "equity", label: "Equity and dividends" }]} active={view} onPick={setView} />
      {view === "balance" && <BalanceSheet />}
      {view === "loans" && <Loans />}
      {view === "equity" && <Equity />}
    </>
  );
}

/** A group's revenue by division, less work one division does for another. */
export function GroupConsolidation() {
  const divs = Object.entries(KAROO_DIVS);
  const gross = divs.reduce((n, [, d]) => n + d.revenue, 0);
  const max = Math.max(...divs.map(([, d]) => d.revenue));
  const C2 = [P.sienna, P.petrol, P.olive, P.violet];
  return (
    <>
      <Banner title="Group results" sub="Revenue by division, less work the divisions do for each other" icon="building" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="Revenue this month, R million" aside="Before and after eliminations">
          {divs.map(([id, d], i) => (
            <div key={id} style={{ display: "grid", gridTemplateColumns: "190px 1fr 70px", gap: 10, alignItems: "center", padding: "6px 0" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>{d.name}</span>
              <span style={{ height: 14, background: "#F2F2F2", borderRadius: 7 }}><span style={{ display: "block", width: `${(d.revenue / max) * 100}%`, height: 14, background: C2[i], borderRadius: 7 }} /></span>
              <strong style={{ fontSize: 13, textAlign: "right" }}>R{d.revenue}m</strong>
            </div>
          ))}
          <div style={{ borderTop: `1px solid ${T.line}`, marginTop: 6, paddingTop: 8, display: "grid", gap: 4, fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>All divisions</span><strong>R{gross}m</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", color: T.bad }}><span>Less work between divisions</span><strong>−R{intercoTotal.toFixed(1)}m</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}><strong>Group revenue</strong><strong>R{(gross - intercoTotal).toFixed(1)}m</strong></div>
          </div>
        </Card>
        <Card title="Work between divisions" aside="Left out of group totals, kept in each division's own figures">
          {INTERCO.map(([from, to, what, v]) => (
            <div key={what} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <span><strong style={{ color: T.ink }}>{KAROO_DIVS[from].short} → {KAROO_DIVS[to].short}</strong><span style={{ display: "block", fontSize: 12, color: T.muted }}>{what}</span></span>
              <strong>R{v}m</strong>
            </div>
          ))}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Record these in Setup, Company and structure. Each one counts as revenue for the division doing the work and cost for the one receiving it, so divisions are still judged fairly.</div>
        </Card>
      </div>
    </>
  );
}
