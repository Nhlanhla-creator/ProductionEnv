/**
 * MOS ERP preview: KPI setup in four parts.
 *  1. Suggested KPIs: calculated automatically, drawn from strategy, the value driver tree,
 *     the operating model and industry history. People opt in or out.
 *  2. Your own KPIs: added by hand, in categories that make people think (customers and SLAs,
 *     process efficiency, improvement and savings, cost, behaviour, safety).
 *  3. Value driver tree: how input KPIs drive the results.
 *  4. Balance check: inputs against outputs per module, with a push towards inputs.
 * Everything stays on screen only; nothing saves.
 */
import React, { useState } from "react";
import { Plus, Sparkles, Zap, PenLine } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Icon, Progress, BuildsOn, th, td , ViewSwitch } from "./ui";
import { MODULES, moduleById, KPI_SOURCES, SUGGESTED_KPIS, KPI_CATEGORIES, OWN_KPIS, VDT_NODES } from "./data";
import { DiagramTree } from "./views";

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

function Suggested({ list, setList }) {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: T.cream, border: `1px solid ${T.line}`, borderRadius: 14, padding: 16, display: "flex", gap: 12, alignItems: "flex-start" }}>
        <Zap size={20} color={T.brand} aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
        <div style={{ fontSize: 13, color: T.body, lineHeight: 1.5 }}>
          <strong style={{ color: T.ink }}>These KPIs are calculated for you.</strong> They come from your strategy, your value driver tree, your operating model and what similar
          companies track. Nobody types them in. Switch off any you don't need.
        </div>
      </section>
      {Object.entries(KPI_SOURCES).map(([src, meta]) => {
        const rows = list.filter((k) => k.source === src);
        return (
          <Card key={src} title={meta.label} aside={meta.why}>
            {rows.map((k, i) => (
              <div key={k.id} style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1.4fr) minmax(160px, 1.2fr) auto auto auto auto", gap: 12, alignItems: "center", padding: "10px 0", borderTop: i ? `1px solid ${T.line}` : "none", opacity: k.on ? 1 : 0.55 }}>
                <div><div style={{ fontWeight: 700, color: T.ink, fontSize: 14 }}>{k.kpi}</div><div style={{ fontSize: 12, color: T.muted }}>Target {k.target}</div></div>
                <div style={{ fontSize: 12, color: T.body }}>{k.from}</div>
                <ModuleTag module={moduleById(k.module)} />
                <KindPill kind={k.kind} />
                <Pill color={T.good} bg={T.goodSoft}><Zap size={11} aria-hidden="true" /> Automatic</Pill>
                <Toggle on={k.on} label={`Use ${k.kpi}`} onChange={(v) => setList(list.map((x) => (x.id === k.id ? { ...x, on: v } : x)))} />
              </div>
            ))}
          </Card>
        );
      })}
    </div>
  );
}

const field = { width: "100%", border: `1px solid ${T.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, color: T.ink, background: "#fff", boxSizing: "border-box" };
const lbl = { fontSize: 12, fontWeight: 600, color: T.body, display: "grid", gap: 4 };

function AddKpiForm({ category, onAdd, onCancel }) {
  const [f, setF] = useState({ kpi: "", customerType: "internal", customer: "", module: "production", kind: "input", target: "", freq: "Weekly" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.kpi.trim() && f.target.trim() && (category !== "customer" || f.customer.trim());
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) onAdd({ ...f, customer: f.customer ? `${f.customer} (${f.customerType})` : "", category }); }}
      style={{ display: "grid", gap: 10, background: T.cream, border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, marginTop: 10 }}>
      <Grid min={180} gap={10}>
        <label style={lbl}>KPI name<input style={field} value={f.kpi} onChange={set("kpi")} placeholder="Say what you count, e.g. machines ready by 06:00" /></label>
        <label style={lbl}>Who is the customer?
          <div style={{ display: "flex", gap: 6 }}>
            <select style={{ ...field, width: 110 }} value={f.customerType} onChange={set("customerType")}><option value="internal">Internal</option><option value="external">External</option></select>
            <input style={field} value={f.customer} onChange={set("customer")} placeholder={f.customerType === "internal" ? "e.g. Production" : "e.g. the client"} />
          </div>
        </label>
        <label style={lbl}>Module<select style={field} value={f.module} onChange={set("module")}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
        <label style={lbl}>Type<select style={field} value={f.kind} onChange={set("kind")}><option value="input">Input: something we do</option><option value="output">Output: a result</option></select></label>
        <label style={lbl}>Target<input style={field} value={f.target} onChange={set("target")} placeholder="e.g. 95%" /></label>
        <label style={lbl}>Measured<select style={field} value={f.freq} onChange={set("freq")}>{["Shift", "Daily", "Weekly", "Monthly"].map((x) => <option key={x}>{x}</option>)}</select></label>
      </Grid>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" onClick={onCancel} style={{ border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "7px 14px", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
        <button type="submit" disabled={!valid} style={{ border: "none", background: valid ? T.shale : "#BDBDBD", color: "#fff", borderRadius: 8, padding: "7px 14px", fontWeight: 700, cursor: valid ? "pointer" : "not-allowed" }}>Add KPI</button>
      </div>
      {category === "customer" && <div style={{ fontSize: 12, color: T.muted }}>Every customer KPI needs a named customer, so the service level has an owner on both sides.</div>}
    </form>
  );
}

function OwnKpis({ list, setList }) {
  const [adding, setAdding] = useState(null);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: T.cream, border: `1px solid ${T.line}`, borderRadius: 14, padding: 16, display: "flex", gap: 12, alignItems: "flex-start" }}>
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
            <Card key={c.id} pad={16}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
                <span style={{ width: 34, height: 34, borderRadius: 9, background: T.creamDeep, display: "grid", placeItems: "center" }}><Icon name={c.icon} size={18} color={T.shale} /></span>
                <div style={{ fontWeight: 700, color: T.ink, fontSize: 15 }}>{c.title}</div>
                <Pill style={{ marginLeft: "auto" }}>{rows.length}</Pill>
              </div>
              <div style={{ fontSize: 13, color: T.body, fontStyle: "italic", marginBottom: 10 }}>{c.question}</div>
              {rows.map((k) => (
                <div key={k.id} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px", marginBottom: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ fontSize: 13, color: T.ink }}>{k.kpi}</strong><KindPill kind={k.kind} /></div>
                  <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{k.customer ? `For ${k.customer} · ` : ""}target {k.target} · {k.freq.toLowerCase()}</div>
                  <div style={{ marginTop: 6 }}><ModuleTag module={moduleById(k.module)} /></div>
                </div>
              ))}
              {!rows.length && <div style={{ fontSize: 12, color: T.muted, marginBottom: 6 }}>Ideas: {c.examples.join("; ")}.</div>}
              {adding === c.id
                ? <AddKpiForm category={c.id} onCancel={() => setAdding(null)} onAdd={(k) => { setList([...list, { ...k, id: `m${Date.now()}` }]); setAdding(null); }} />
                : <button onClick={() => setAdding(c.id)} style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px dashed #CFCFCF`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", marginTop: 4 }}>
                    <Plus size={15} aria-hidden="true" /> Add KPI
                  </button>}
            </Card>
          );
        })}
      </Grid>
      <Note>Added KPIs stay on this screen only in the preview. When live, each one gets an owner and appears in that module's RAP pack.</Note>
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

const KPI_VIEWS = [
  { id: "suggested", label: "1. Suggested (automatic)" },
  { id: "own", label: "2. Your own KPIs" },
  { id: "vdt", label: "3. Value driver tree" },
  { id: "balance", label: "4. Balance check" },
];

export default function KpiSetupPage({ go, mod }) {
  const [view, setView] = useState("suggested");
  const [suggested, setSuggested] = useState(() => (mod ? SUGGESTED_KPIS.filter((k) => k.module === mod.id) : SUGGESTED_KPIS));
  const [own, setOwn] = useState(() => (mod ? OWN_KPIS.filter((k) => k.module === mod.id) : OWN_KPIS));
  const onCount = suggested.filter((k) => k.on).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Financial Performance", "/FinancialPerformance"], ["People Performance", "/People"], ["Commercial Performance", "/MarketingSales"]]} />
      <Grid min={180} gap={10}>
        {[["Automatic KPIs in use", `${onCount} of ${suggested.length}`, Zap], ["Your own KPIs", `${own.length}`, PenLine], ["Inputs", `${Math.round((([...suggested.filter((k) => k.on), ...own].filter((k) => k.kind === "input").length) / Math.max(1, onCount + own.length)) * 100)}%`, Sparkles]].map(([label, value, I]) => (
          <div key={label} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, display: "flex", gap: 12, alignItems: "center", background: "#fff" }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: T.creamDeep, display: "grid", placeItems: "center" }}><I size={18} color={T.shale} aria-hidden="true" /></span>
            <div><div style={{ fontSize: 22, fontWeight: 700, color: T.ink }}>{value}</div><div style={{ fontSize: 12, color: T.muted }}>{label}</div></div>
          </div>
        ))}
      </Grid>
      <ViewSwitch views={KPI_VIEWS} active={view} onPick={setView} />
      {view === "suggested" && <Suggested list={suggested} setList={setSuggested} />}
      {view === "own" && <OwnKpis list={own} setList={setOwn} />}
      {view === "vdt" && (
        <Card title="Value driver tree" aside="Dark boxes are results (outputs); white boxes are what teams do (inputs)">
          <DiagramTree initial={VDT_NODES} note="Every box is a KPI. Moving an input at the bottom moves the result above it. KPIs here are offered automatically under Suggested." />
        </Card>
      )}
      {view === "balance" && <Balance suggested={suggested} own={own} />}
    </div>
  );
}
