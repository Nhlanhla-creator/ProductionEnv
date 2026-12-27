/**
 * MOS ERP preview: KPI setup. "Every KPI" is the register (kpiRegister.js); the four parts help fill it.
 *  1. Suggested KPIs: calculated automatically, drawn from strategy, the value driver tree,
 *     the operating model and industry history. People opt in or out.
 *  2. Your own KPIs: added by hand, in categories that make people think (customers and SLAs,
 *     process efficiency, improvement and savings, cost, behaviour, safety).
 *  3. Value driver tree: how input KPIs drive the results.
 *  4. Balance check: inputs against outputs per module, with a push towards inputs.
 * Changes are saved with the company.
 */
import React, { useState } from "react";
import { Plus, Sparkles, Zap, PenLine } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Icon, Progress, BuildsOn, th, td, ViewSwitch, PALETTE as P, tint } from "./ui";
import { MODULES, moduleById, KPI_SOURCES, SUGGESTED_KPIS, KPI_CATEGORIES } from "./data";
import { ValueDriverTree } from "./vdt";
import { useSetup } from "./setup";
import { FORECAST_LIMIT, hasStartingFigures, isFlagged, isUsed, keyOf, MONTHS_FOR_TREND, useKpiRegister } from "./kpiRegister";
import { REPORT_KPIS } from "./kpiData";
import { hasNeed } from "./kpiWaiting";

// Each block gets its own colour so the page reads as sections, not a wall of text.
const CAT_COLOR = { customer: P.petrol, process: P.teal, improvement: P.sage, cost: P.copper, people: P.violet, safety: P.wine, supplier: P.olive };
const SRC_COLOR = { sectorPack: P.plum, strategy: P.violet, vdt: P.teal, operating: P.copper, industry: P.petrol, customerContracts: P.wine, funderContracts: P.sienna, supplierContracts: P.olive };
const SRC_ICON = { sectorPack: "compass", strategy: "compass", vdt: "grid", operating: "settings", industry: "building", customerContracts: "handshake", funderContracts: "coins", supplierContracts: "package" };

/** A block with a full-width coloured header row and a lightly tinted body. */
function Block({ color, icon, title, sub, count, children }) {
  return (
    <section style={{ borderRadius: 14, overflow: "hidden", border: `1px solid ${tint(color, "40")}`, background: tint(color, "0A"), boxShadow: "0 1px 3px rgba(28,28,28,0.06)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, background: color, color: "#fff", padding: "11px 14px" }}>
        <span style={{ width: 32, height: 32, borderRadius: 9, background: "rgba(255,255,255,0.18)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={icon} size={17} color="#fff" /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{title}</div>
          {sub && <div style={{ fontSize: 12, opacity: 0.85, marginTop: 1 }}>{sub}</div>}
        </div>
        {count != null && <span style={{ background: "rgba(255,255,255,0.2)", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 800 }}>{count}</span>}
      </div>
      <div style={{ padding: 14 }}>{children}</div>
    </section>
  );
}

const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;
const KindPill = ({ kind }) => (
  <Pill color={kind === "input" ? T.shale : T.brand} bg={kind === "input" ? "#EEEEEE" : "#EFEBE9"}>{kind === "input" ? "Input" : "Output"}</Pill>
);

function Toggle({ on, onChange, label }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} style={{
      width: 42, height: 24, borderRadius: 99, border: "none", cursor: "pointer", position: "relative", flexShrink: 0,
      background: on ? T.good : "#D0D0D0",
    }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "left 120ms ease" }} />
    </button>
  );
}

function Suggested({ list: all, setUse }) {
  const { divisions } = useSetup();
  const list = all.filter((k) => hasNeed(divisions, k.needs));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: tint(P.teal, "12"), borderLeft: `5px solid ${P.teal}`, borderRadius: 12, padding: 14, display: "flex", gap: 12, alignItems: "flex-start" }}>
        <Zap size={20} color={T.brand} aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
        <div style={{ fontSize: 13, color: T.body, lineHeight: 1.5 }}>
          <strong style={{ color: T.ink }}>These KPIs are calculated for you.</strong> They come from your strategy, your value driver tree, your operating model and what similar
          companies track. Nobody types them in. Switch off any you don't need.
        </div>
      </section>
      {Object.entries(KPI_SOURCES).map(([src, meta]) => {
        const rows = list.filter((k) => k.source === src);
        if (!rows.length) return null;
        return (
          <Block key={src} color={SRC_COLOR[src]} icon={SRC_ICON[src]} title={meta.label} sub={meta.why} count={`${rows.filter((k) => k.on).length} of ${rows.length} on`}>
            {rows.map((k, i) => (
              <div key={k.id} style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1.4fr) minmax(160px, 1.2fr) auto auto auto auto", gap: 12, alignItems: "center", padding: "10px 12px", marginTop: i ? 6 : 0, background: "#fff", borderRadius: 10, borderLeft: `4px solid ${k.on ? SRC_COLOR[src] : "#D0D0D0"}`, opacity: k.on ? 1 : 0.6 }}>
                <div><div style={{ fontWeight: 700, color: T.ink, fontSize: 14 }}>{k.kpi}</div><div style={{ fontSize: 12, color: T.muted }}>Target {k.target}</div></div>
                <div style={{ fontSize: 12, color: T.body }}>{k.from}</div>
                <ModuleTag module={moduleById(k.module)} />
                <KindPill kind={k.kind} />
                <Pill color={T.good} bg={T.goodSoft}><Zap size={11} aria-hidden="true" /> Automatic</Pill>
                <Toggle on={k.on} label={`Use ${k.kpi}`} onChange={(v) => setUse(keyOf(k.module, k.kpi), v)} />
              </div>
            ))}
          </Block>
        );
      })}
    </div>
  );
}

const field = { width: "100%", border: `1px solid ${T.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, color: T.ink, background: "#fff", boxSizing: "border-box" };
const lbl = { fontSize: 12, fontWeight: 600, color: T.body, display: "grid", gap: 4 };

// Data a calculated KPI can be built from (from the sector pack and the connected sources).
const MEASURES = ["Tonnes hauled", "Planned tonnes", "Loads", "Operating hours", "Available hours", "Calendar hours", "Downtime hours", "Fuel litres", "Revenue", "Total cost", "Headcount", "Hours worked", "Incidents"];
export const SOURCES = ["Entered by hand", "Weighbridge", "Fleet telematics", "Accounting ledger", "Timesheets and payroll", "Maintenance system", "Supplier invoices", "Other"];
const PERIODS = {
  Week: Array.from({ length: 13 }, (_, i) => `W${i + 1}`),
  Month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  Quarter: ["Q1", "Q2", "Q3", "Q4"],
  Year: ["2027", "2028", "2029", "2030", "2031"],
};
const chip = { border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 999, padding: "3px 9px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" };
const seg = (on) => ({ flex: 1, border: "none", borderRadius: 7, padding: "6px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer", background: on ? T.shale : "transparent", color: on ? "#fff" : T.body, fontFamily: "inherit" });

/** A short description of how a KPI is worked out and what its target is, for lists. */
export function kpiDefinitionText(k) {
  const how = k.calc === "calculated" ? `Calculated: ${k.formula || "formula not set"}` : `Measured: ${k.source || "entered by hand"}`;
  const tgt = k.targetMode === "varies" ? `target varies by ${k.targetPeriod.toLowerCase()} (${Object.entries(k.targets || {}).filter(([, v]) => v !== "").slice(0, 3).map(([p, v]) => `${p} ${v}`).join(", ")}${Object.values(k.targets || {}).filter((v) => v !== "").length > 3 ? ", …" : ""})` : `target ${k.target}`;
  return [how, k.better === "match" ? `${tgt}, must match${k.tolerance ? ` within ${k.tolerance}` : ""}` : tgt];
}

export function AddKpiForm({ category, onAdd, onCancel, module }) {
  const [f, setF] = useState({ kpi: "", tolerance: "", customerType: "internal", customer: "", module: module || "production", kind: "input", target: "", freq: "Weekly", unit: "", better: "higher", calc: "measured", source: SOURCES[0], formula: "", targetMode: "constant", targetPeriod: "Month", targets: {} });
  const [fill, setFill] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = (tok) => setF({ ...f, formula: `${f.formula}${f.formula && !/[\s(]$/.test(f.formula) ? " " : ""}${tok}` });
  const periods = PERIODS[f.targetPeriod];
  const filled = periods.filter((p) => (f.targets[p] ?? "") !== "").length;
  const targetOk = f.targetMode === "constant" ? f.target.trim() : filled === periods.length;
  const calcOk = f.calc === "measured" || f.formula.trim();
  const valid = f.kpi.trim() && targetOk && calcOk && (!["customer", "supplier"].includes(category) || f.customer.trim());
  const submit = () => onAdd({ ...f, target: f.targetMode === "constant" ? f.target : `by ${f.targetPeriod.toLowerCase()}`, customer: f.customer ? (category === "supplier" ? `${f.customer} (supplier)` : `${f.customer} (${f.customerType})`) : "", category });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) submit(); }}
      style={{ display: "grid", gap: 12, background: T.cream, border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, marginTop: 10 }}>
      <Grid min={180} gap={10}>
        <label style={lbl}>KPI name<input style={field} value={f.kpi} onChange={set("kpi")} placeholder="Say what you count, e.g. machines ready by 06:00" /></label>
        {category === "supplier" ? (
          <label style={lbl}>Which supplier?<input style={field} value={f.customer} onChange={set("customer")} placeholder="e.g. Bulk fuel contract" /></label>
        ) : (
          <label style={lbl}>Who is the customer?
            <div style={{ display: "flex", gap: 6 }}>
              <select style={{ ...field, width: 110 }} value={f.customerType} onChange={set("customerType")}><option value="internal">Internal</option><option value="external">External</option></select>
              <input style={field} value={f.customer} onChange={set("customer")} placeholder={f.customerType === "internal" ? "e.g. Production" : "e.g. the customer"} />
            </div>
          </label>
        )}
        <label style={lbl}>Module<select style={field} value={f.module} onChange={set("module")}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
        <label style={lbl}>Type<select style={field} value={f.kind} onChange={set("kind")}><option value="input">Input: something we do</option><option value="output">Output: a result</option></select></label>
        <label style={lbl}>Unit<input style={field} value={f.unit} onChange={set("unit")} placeholder="e.g. %, t, hours, R" /></label>
        <label style={lbl}>Good when<select style={field} value={f.better} onChange={set("better")}><option value="higher">Higher is better</option><option value="lower">Lower is better</option><option value="match">It matches the target</option></select></label>
        {f.better === "match" && <label style={lbl}>Allowed either side<input style={field} value={f.tolerance || ""} onChange={set("tolerance")} placeholder="e.g. 2 or 5%" /></label>}
        <label style={lbl}>Reported<select style={field} value={f.freq} onChange={set("freq")}>{["Shift", "Daily", "Weekly", "Monthly"].map((x) => <option key={x}>{x}</option>)}</select></label>
      </Grid>

      <div style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>How is it worked out?</div>
        <div role="radiogroup" aria-label="How it is worked out" style={{ display: "flex", gap: 3, padding: 3, background: "#F2F2F2", borderRadius: 9, maxWidth: 420 }}>
          <button type="button" role="radio" aria-checked={f.calc === "measured"} onClick={() => setF({ ...f, calc: "measured" })} style={seg(f.calc === "measured")}>Measured: we count or read it</button>
          <button type="button" role="radio" aria-checked={f.calc === "calculated"} onClick={() => setF({ ...f, calc: "calculated" })} style={seg(f.calc === "calculated")}>Calculated from other data</button>
        </div>
        {f.calc === "measured" ? (
          <label style={{ ...lbl, maxWidth: 320 }}>Where the number comes from<select style={field} value={f.source} onChange={set("source")}>{SOURCES.map((x) => <option key={x}>{x}</option>)}</select></label>
        ) : (
          <div style={{ display: "grid", gap: 6 }}>
            <label style={lbl}>Formula<input style={{ ...field, fontFamily: "inherit", fontWeight: 600 }} value={f.formula} onChange={set("formula")} placeholder="e.g. Tonnes hauled ÷ Planned tonnes × 100" /></label>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 11, color: T.muted, marginRight: 2 }}>Data</span>
              {MEASURES.map((m) => <button type="button" key={m} onClick={() => add(m)} style={chip}>{m}</button>)}
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 11, color: T.muted, marginRight: 2 }}>Maths</span>
              {["+", "−", "×", "÷", "(", ")", "× 100"].map((o) => <button type="button" key={o} onClick={() => add(o)} style={{ ...chip, fontWeight: 800, minWidth: 30 }}>{o}</button>)}
              <button type="button" onClick={() => setF({ ...f, formula: "" })} style={{ ...chip, color: T.muted }}>Clear</button>
            </div>
            {f.formula && <div style={{ fontSize: 12, color: T.body }}>{f.kpi || "This KPI"} = <strong>{f.formula}</strong>{f.unit ? `, in ${f.unit}` : ""}. Growth Suite works it out from the data each {f.freq.toLowerCase()}.</div>}
          </div>
        )}
      </div>

      <div style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Target</div>
        <div role="radiogroup" aria-label="Target type" style={{ display: "flex", gap: 3, padding: 3, background: "#F2F2F2", borderRadius: 9, maxWidth: 420 }}>
          <button type="button" role="radio" aria-checked={f.targetMode === "constant"} onClick={() => setF({ ...f, targetMode: "constant" })} style={seg(f.targetMode === "constant")}>The same every period</button>
          <button type="button" role="radio" aria-checked={f.targetMode === "varies"} onClick={() => setF({ ...f, targetMode: "varies" })} style={seg(f.targetMode === "varies")}>Changes by period</button>
        </div>
        {f.targetMode === "constant" ? (
          <label style={{ ...lbl, maxWidth: 200 }}>Target<input style={field} value={f.target} onChange={set("target")} placeholder="e.g. 95" /></label>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
              <label style={{ ...lbl, width: 160 }}>Changes by<select style={field} value={f.targetPeriod} onChange={(e) => setF({ ...f, targetPeriod: e.target.value, targets: {} })}>{Object.keys(PERIODS).map((p) => <option key={p}>{p}</option>)}</select></label>
              <label style={{ ...lbl, width: 120 }}>Fill all with<input style={field} value={fill} onChange={(e) => setFill(e.target.value)} placeholder="e.g. 90" /></label>
              <button type="button" onClick={() => setF({ ...f, targets: Object.fromEntries(periods.map((p) => [p, fill])) })} style={{ ...chip, padding: "7px 12px", borderRadius: 8 }}>Fill</button>
              <span style={{ fontSize: 12, color: filled === periods.length ? T.good : T.muted }}>{filled} of {periods.length} set</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${f.targetPeriod === "Week" ? 62 : 74}px, 1fr))`, gap: 6 }}>
              {periods.map((p) => (
                <label key={p} style={{ display: "grid", gap: 2, fontSize: 11, fontWeight: 700, color: T.muted, textAlign: "center" }}>{p}
                  <input aria-label={`Target for ${p}`} value={f.targets[p] ?? ""} onChange={(e) => setF({ ...f, targets: { ...f.targets, [p]: e.target.value } })} style={{ ...field, padding: "6px 4px", textAlign: "center" }} />
                </label>
              ))}
            </div>
            <div style={{ fontSize: 12, color: T.muted }}>Use this for seasonal targets, such as fewer tonnes in the rainy months or a ramp-up on a new pit.</div>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center" }}>
        {!valid && <span style={{ fontSize: 12, color: T.muted, marginRight: "auto" }}>Still needed: {[!f.kpi.trim() && "a name", !calcOk && "the formula", !targetOk && (f.targetMode === "constant" ? "a target" : "a target for every period"), category === "customer" && !f.customer.trim() && "the customer", category === "supplier" && !f.customer.trim() && "the supplier"].filter(Boolean).join(", ")}</span>}
        <button type="button" onClick={onCancel} style={{ border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "7px 14px", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
        <button type="submit" disabled={!valid} style={{ border: "none", background: valid ? T.shale : "#BDBDBD", color: "#fff", borderRadius: 8, padding: "7px 14px", fontWeight: 700, cursor: valid ? "pointer" : "not-allowed" }}>Add KPI</button>
      </div>
      {category === "customer" && <div style={{ fontSize: 12, color: T.muted }}>Every customer KPI needs a named customer, so the service level has an owner on both sides.</div>}
    </form>
  );
}

function OwnKpis({ list, add }) {
  const [adding, setAdding] = useState(null);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: tint(P.copper, "12"), borderLeft: `5px solid ${P.copper}`, borderRadius: 12, padding: 14, display: "flex", gap: 12, alignItems: "flex-start" }}>
        <PenLine size={20} color={T.brand} aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
        <div style={{ fontSize: 13, color: T.body, lineHeight: 1.5 }}>
          <strong style={{ color: T.ink }}>Add the KPIs only you know you need.</strong> Work through each category and answer its question. Most of these should be inputs:
          things your team does every day that drive the results.
        </div>
      </section>
      <Grid min={340}>
        {KPI_CATEGORIES.map((c) => {
          const rows = list.filter((k) => k.category === c.id);
          return (
            <Block key={c.id} color={CAT_COLOR[c.id] || P.slate} icon={c.icon} title={c.title} count={rows.length}>
              <div style={{ fontSize: 13, color: CAT_COLOR[c.id] || T.body, fontWeight: 600, marginBottom: 10, lineHeight: 1.45 }}>{c.question}</div>
              {rows.map((k) => (
                <div key={k.id} style={{ background: "#fff", borderLeft: `4px solid ${CAT_COLOR[c.id] || P.slate}`, borderRadius: 10, padding: "8px 10px", marginBottom: 6, boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ fontSize: 13, color: T.ink }}>{k.kpi}</strong><KindPill kind={k.kind} /></div>
                  <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{k.customer ? `For ${k.customer}. ` : ""}{k.calc ? kpiDefinitionText(k)[1] : `target ${k.target}`}{k.unit ? ` ${k.unit}` : ""}, reported {k.freq.toLowerCase()}</div>
                  {k.calc && <div style={{ fontSize: 12, color: T.body, marginTop: 2 }}>{kpiDefinitionText(k)[0]}</div>}
                  <div style={{ marginTop: 6 }}><ModuleTag module={moduleById(k.module)} /></div>
                </div>
              ))}
              {!rows.length && <div style={{ fontSize: 12, color: T.muted, marginBottom: 6 }}>Ideas: {c.examples.join("; ")}.</div>}
              {adding === c.id
                ? <AddKpiForm category={c.id} onCancel={() => setAdding(null)} onAdd={(k) => { add(k); setAdding(null); }} />
                : <button onClick={() => setAdding(c.id)} style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px dashed #CFCFCF`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", marginTop: 4 }}>
                    <Plus size={15} aria-hidden="true" /> Add KPI
                  </button>}
            </Block>
          );
        })}
      </Grid>
      <Note>A KPI you add shows in Report under "Waiting for figures". It joins the charts, meetings and forecast after {MONTHS_FOR_TREND} months of figures.</Note>
    </div>
  );
}

function Balance({ suggested, own }) {
  const all = [...suggested.filter((k) => k.on), ...own];
  const inputs = all.filter((k) => k.kind === "input").length;
  const share = all.length ? Math.round((inputs / all.length) * 100) : 0;
  const perModule = MODULES.map((m) => {
    const ks = all.filter((k) => k.module === m.id);
    return { m, inputs: ks.filter((k) => k.kind === "input").length, outputs: ks.filter((k) => k.kind === "output").length };
  });
  const covered = new Set(own.map((k) => k.category));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={260}>
        <Card title="Inputs versus outputs">
          <div style={{ fontSize: 34, fontWeight: 700, color: T.ink }}>{share}% inputs</div>
          <div style={{ fontSize: 13, color: T.body, margin: "4px 0 10px" }}>{inputs} input and {all.length - inputs} output KPIs in use. Aim for at least half inputs.</div>
          <Progress value={share} color={share >= 50 ? T.good : T.warn} height={10} />
          <Note>Output KPIs are calculated from what happened. Input KPIs are the daily behaviours that make the outputs move, so they are where improvement starts.</Note>
        </Card>
        <Card title="Categories covered" aside={`${covered.size} of ${KPI_CATEGORIES.length}`}>
          {KPI_CATEGORIES.map((c) => (
            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", fontSize: 13 }}>
              <span style={{ color: T.ink }}>{c.title}</span>
              <Pill color={covered.has(c.id) ? T.good : T.warn} bg={covered.has(c.id) ? T.goodSoft : T.warnSoft}>{covered.has(c.id) ? "Covered" : "None yet"}</Pill>
            </div>
          ))}
        </Card>
      </Grid>
      <Card title="Balance by module" aside="Each module needs at least two inputs and two outputs">
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Module", "Inputs", "Outputs", "Balance", "What to do"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{perModule.map(({ m, inputs: i, outputs: o }) => {
            const ok = i >= 2 && o >= 2;
            const tip = ok ? "Balanced" : i < 2 ? `Add ${2 - i} input KPI${2 - i > 1 ? "s" : ""}: what does this team do every day?` : `Add ${2 - o} output KPI${2 - o > 1 ? "s" : ""}`;
            return (
              <tr key={m.id}>
                <td style={td}><ModuleTag module={m} /></td>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{i}</td>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{o}</td>
                <td style={{ ...td, minWidth: 140 }}>
                  <div style={{ display: "flex", height: 10, borderRadius: 9, overflow: "hidden", background: "#EEEEEE" }}>
                    <div style={{ width: `${(i / Math.max(1, i + o)) * 100}%`, background: T.shale }} /><div style={{ flex: 1, background: "#CFCFCF" }} />
                  </div>
                </td>
                <td style={{ ...td, color: ok ? T.good : T.warn, fontWeight: 600 }}>{tip}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </Card>
    </div>
  );
}

/** The register itself: every KPI, and whether it is used, forecast and planned. */
function AllKpis({ mod }) {
  const { r, setUse, setFlag } = useKpiRegister();
  const { divisions } = useSetup();
  const [find, setFind] = useState("");
  const mods = mod ? [mod] : MODULES;
  const rowsFor = (id) => {
    const seen = new Set();
    return [
      ...Object.values(REPORT_KPIS[id] || {}).flat().map((k) => k[0]),
      ...r.own.filter((k) => (k.module || "company") === id).map((k) => k.kpi),
      ...SUGGESTED_KPIS.filter((k) => k.module === id && hasNeed(divisions, k.needs)).map((k) => k.kpi),
    ].map((name) => ({ name, key: keyOf(id, name) })).filter((x) => !seen.has(x.key) && seen.add(x.key) && x.name.toLowerCase().includes(find.trim().toLowerCase()));
  };
  const groups = [...mods, ...(mod ? [] : [{ id: "company", label: "Whole company", color: T.shale }])].map((m) => ({ m, rows: rowsFor(m.id) })).filter((g) => g.rows.length);
  const box = (label, on, set, off) => <input type="checkbox" aria-label={label} title={off || undefined} checked={on} disabled={!!off} onChange={(e) => set(e.target.checked)} style={{ width: 18, height: 18, accentColor: T.shale, cursor: off ? "not-allowed" : "pointer" }} />;
  return (
    <Card title="Every KPI in one list" aside="Changes here reach targets, forecast, plan, Report and the meeting screens">
      <input aria-label="Find a KPI" placeholder="Find a KPI" value={find} onChange={(e) => setFind(e.target.value)} style={{ ...field, maxWidth: 260, marginBottom: 10 }} />
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["KPI", "Use", "Forecast", "Plan"].map((h, i) => <th key={h} style={{ ...th, textAlign: i ? "center" : "left", width: i ? 76 : undefined }}>{h}</th>)}</tr></thead>
          <tbody>{groups.map(({ m, rows }) => {
            const nForecast = rows.filter((x) => isFlagged(r, "forecast", m.id, x.name)).length;
            const charted = rows.filter((x) => hasStartingFigures(x.key) && isUsed(r, x.key)).length;
            return (
              <React.Fragment key={m.id}>
                <tr><td colSpan={4} style={{ background: m.color, color: "#fff", fontWeight: 700, fontSize: 13, padding: "7px 12px" }}>{m.label} <span style={{ fontWeight: 500, opacity: 0.85 }}>· {rows.filter((x) => isUsed(r, x.key)).length} of {rows.length} in use, {nForecast} forecast</span></td></tr>
                {nForecast > FORECAST_LIMIT && <tr><td colSpan={4} role="status" style={{ ...td, background: T.warnSoft, color: T.ink }}>{nForecast} KPIs is a lot to forecast. Keep to {FORECAST_LIMIT} or fewer, so planning stays on what matters most.</td></tr>}
                {rows.map((x) => {
                  const on = isUsed(r, x.key), figures = hasStartingFigures(x.key), charts = figures || (r.figures[x.key] || []).length >= MONTHS_FOR_TREND;
                  const why = !on ? "Use this KPI first" : m.id === "company" ? "Choose a function for this KPI first" : null;
                  return (
                    <tr key={x.key}>
                      <td style={{ ...td, color: on ? T.ink : T.muted, fontWeight: 600 }}>{x.name}{on && !charts && <div style={{ fontSize: 12, fontWeight: 400, color: T.muted }}>Waiting for figures</div>}</td>
                      <td style={{ ...td, textAlign: "center" }}>{box(`Use ${x.name}`, on, (v) => setUse(x.key, v), on && figures && charted === 1 ? "A function keeps at least one KPI" : null)}</td>
                      <td style={{ ...td, textAlign: "center" }}>{box(`Forecast ${x.name}`, isFlagged(r, "forecast", m.id, x.name), (v) => setFlag("forecast", x.key, v), why || (!charts ? "Needs six months of figures first" : null))}</td>
                      <td style={{ ...td, textAlign: "center" }}>{box(`Plan ${x.name}`, isFlagged(r, "plan", m.id, x.name), (v) => setFlag("plan", x.key, v), why)}</td>
                    </tr>
                  );
                })}
              </React.Fragment>
            );
          })}</tbody>
        </table>
      </div>
      {!groups.length && <Note>No KPI has that name.</Note>}
    </Card>
  );
}

const KPI_VIEWS = [
  { id: "all", label: "Every KPI" },
  { id: "suggested", label: "1. Suggested (automatic)" },
  { id: "own", label: "2. Your own KPIs" },
  { id: "vdt", label: "3. Value driver tree" },
  { id: "balance", label: "4. Balance check" },
];

/** `mod`: a function's own list is at the top of the page, so "Every KPI" shows for the whole company only. */
export default function KpiSetupPage({ go, mod }) {
  const views = KPI_VIEWS.filter((v) => !mod || v.id !== "all");
  const [view, setView] = useState(views[0].id);
  const { r, setUse, addOwn } = useKpiRegister();
  const { divisions } = useSetup();
  const suggested = SUGGESTED_KPIS.filter((k) => (!mod || k.module === mod.id) && hasNeed(divisions, k.needs)).map((k) => ({ ...k, on: isUsed(r, keyOf(k.module, k.kpi)) }));
  const own = r.own.filter((k) => (!mod || k.module === mod.id) && isUsed(r, keyOf(k.module, k.kpi)));
  const onCount = suggested.filter((k) => k.on).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Financial Performance", "/FinancialPerformance"], ["People Performance", "/People"], ["Commercial Performance", "/MarketingSales"]]} />
      <Grid min={180} gap={10}>
        {[["Automatic KPIs in use", `${onCount} of ${suggested.length}`, Zap, P.teal], ["Your own KPIs", `${own.length}`, PenLine, P.copper], ["Inputs", `${Math.round((([...suggested.filter((k) => k.on), ...own].filter((k) => k.kind === "input").length) / Math.max(1, onCount + own.length)) * 100)}%`, Sparkles, P.violet]].map(([label, value, I, c]) => (
          <div key={label} style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${c}`, borderRadius: 12, padding: 14, display: "flex", gap: 12, alignItems: "center", background: "#fff" }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: tint(c, "1F"), display: "grid", placeItems: "center" }}><I size={18} color={c} aria-hidden="true" /></span>
            <div><div style={{ fontSize: 22, fontWeight: 700, color: T.ink }}>{value}</div><div style={{ fontSize: 12, color: T.muted }}>{label}</div></div>
          </div>
        ))}
      </Grid>
      <ViewSwitch views={views} active={view} onPick={setView} />
      {view === "all" && <AllKpis mod={mod} />}
      {view === "suggested" && <Suggested list={suggested} setUse={setUse} />}
      {view === "own" && <OwnKpis list={own} add={addOwn} />}
      {view === "vdt" && <ValueDriverTree />}
      {view === "balance" && <Balance suggested={suggested} own={own} />}
    </div>
  );
}
