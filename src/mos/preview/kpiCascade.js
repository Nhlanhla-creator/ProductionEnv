/**
 * Setup, KPIs and targets: what the whole organisation must achieve, then what each function does about it.
 * Approved design 2a (whole organisation) and 2b (one function), 27 Dec 2026. A function's KPI either helps deliver one
 * company KPI or is the function's own. Everything is kept in the one register (kpiRegister.js).
 */
import React, { useContext, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { T, tint } from "./ui";
import { MODULES, moduleById, SUGGESTED_KPIS, KPI_CATEGORIES } from "./data";
import { defaultPeople, useCompany, useSetup, useSetupSteps } from "./setup";
import { useAccess } from "./access";
import { useSession } from "./session";
import { ScopeContext } from "./drill";
import { hasNeed } from "./kpiWaiting";
import { metaFor } from "./kpiMeta";
import { AddKpiForm, SOURCES } from "./kpiSetup";
import { companyKpis, show, startingKpis, status, targetIdsOf, targetsKey, withTargets } from "./report";
import { FORECAST_LIMIT, MONTHS_FOR_TREND, companyKeys, driversOf, hasStartingFigures, isFlagged, isUsed, keyOf, splitKey, supportOf, useKpiRegister, withRegister } from "./kpiRegister";

const STEP = "/mos/kpis", NEXT_STEP = "/mos/setup/data-sources";
const CSS = `.kc{display:grid;grid-template-columns:minmax(190px,230px) minmax(0,1fr);gap:18px;align-items:start}
.kc-fns{background:#fff;border:1px solid ${T.line};border-radius:16px;padding:8px}.kc-pick{display:none}
.kc-row{display:grid;grid-template-columns:minmax(0,1fr) 28px minmax(0,1.35fr);gap:14px;align-items:center}
.kc-fn{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(250px,1fr);gap:18px;align-items:start}
.kc button:focus-visible,.kc select:focus-visible,.kc input:focus-visible{outline:3px solid #2F7A8C;outline-offset:2px}
@media (max-width:1180px){.kc-fn{grid-template-columns:minmax(0,1fr)}}
@media (max-width:760px){.kc{grid-template-columns:minmax(0,1fr)}.kc-fns{display:none}.kc-pick{display:block}.kc-row{grid-template-columns:minmax(0,1fr);gap:8px}.kc-row>svg,.kc-heads{display:none}}`;
const panel = { background: "#fff", border: `1px solid ${T.line}`, borderRadius: 16 };
const control = { width: "100%", minHeight: 44, border: `1px solid #9E9E9E`, borderRadius: 10, padding: "8px 10px", fontSize: 14, fontFamily: "inherit", color: T.ink, background: "#fff", boxSizing: "border-box" };
const quiet = { minHeight: 44, border: "1px solid #BDBDBD", borderRadius: 10, background: "#fff", color: T.ink, padding: "8px 14px", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 };
const label = { display: "grid", gap: 6, fontSize: 13, fontWeight: 700, color: T.ink };

/** True when the screen is too narrow for the KPI's details to sit beside the list. */
function useNarrow() {
  const query = "(max-width:1180px)";
  const [narrow, setNarrow] = useState(() => !!window.matchMedia?.(query)?.matches);
  useEffect(() => {
    const m = window.matchMedia?.(query);
    if (!m?.addEventListener) return undefined;
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** How far the actual has come towards its target, 0 to 100. */
export function reached([, , actual, target, better]) {
  if (better === "match") return actual === target ? 100 : Math.max(0, 100 - (Math.abs(actual - target) / (Math.abs(target) || 1)) * 100);
  const part = better === "down" ? (actual <= target ? 1 : target / actual) : target ? actual / target : 1;
  return Math.max(0, Math.min(100, Math.round(part * 100)));
}

/** Every KPI by function at the current Where, with its figures when it has any. */
function useKpis() {
  const sc = useContext(ScopeContext) || { register: "ob" };
  const { fnModes, divisions } = useSetup();
  const reg = useKpiRegister();
  const own = !!sc.register && sc.register !== "ob"; // a company with its own sample figures and KPI names
  const start = (id) => startingKpis(sc, fnModes, id);
  const charted = (id) => (start(id) ? Object.values(companyKpis(sc, fnModes, id)).flat() : []);
  const rows = (id) => {
    if (!start(id)) return [];
    const seen = new Set();
    return [
      ...Object.values(start(id)).flat().map((k) => k[0]),
      ...reg.r.own.filter((k) => k.module === id).map((k) => k.kpi),
      ...(own ? [] : SUGGESTED_KPIS.filter((k) => k.module === id && hasNeed(divisions, k.needs)).map((k) => k.kpi)),
    ].map((name) => ({ name, key: keyOf(id, name) })).filter((x) => !seen.has(x.key) && seen.add(x.key));
  };
  const figure = (key) => { const { module, name } = splitKey(key); return charted(module).find((k) => k[0] === name); };
  return { ...reg, sc, fnModes, rows, figure, start };
}

function Progress({ steps }) {
  const done = steps.filter((s) => s.status === "done").length;
  return (
    <div style={{ minWidth: 200 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: T.ink, marginBottom: 6 }}>Setup: {done} of {steps.length} done</div>
      <div aria-hidden="true" style={{ display: "flex", gap: 4 }}>
        {steps.map((s) => <span key={s.path} style={{ flex: 1, height: 8, borderRadius: 8, background: s.status === "done" ? "#2A8077" : s.path === STEP ? "#B0683A" : "#CFCFCF" }} />)}
      </div>
    </div>
  );
}

const usable = (acc, id) => acc.functions === "all" || acc.functions.includes(id);

/** The company's KPIs, each with the function KPIs that help deliver it. */
function WholeOrganisation({ k, open }) {
  const acc = useAccess();
  const canEdit = acc.superuser || acc.can("edit");
  const list = companyKeys(k.r).filter((key) => isUsed(k.r, key));
  const choices = (keep) => MODULES.map((m) => ({ m, rows: k.rows(m.id).filter((x) => isUsed(k.r, x.key) && !list.includes(x.key) && keep(x.key)) })).filter((g) => g.rows.length);
  const options = (keep) => choices(keep).map(({ m, rows }) => <optgroup key={m.id} label={m.label}>{rows.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</optgroup>);
  return (
    <section aria-label="Whole organisation KPIs" style={{ ...panel, padding: "18px 20px" }}>
      <div className="kc-row kc-heads" style={{ fontSize: 13, fontWeight: 700, color: T.body, paddingBottom: 12 }}><span>What the organisation must achieve</span><span /><span>What each function does about it</span></div>
      {!list.length && <p style={{ margin: "8px 0 16px", fontSize: 14, color: T.body }}>No company KPIs yet. Choose the few results the whole organisation is judged on. About five is enough.</p>}
      {list.map((key) => {
        const { module, name } = splitKey(key), fig = k.figure(key), drivers = driversOf(k.r, key);
        return (
          <div key={key} role="group" aria-label={name} className="kc-row" style={{ borderTop: `1px solid ${T.line}`, padding: "16px 0" }}>
            <div style={{ position: "relative", background: T.shale, color: "#fff", borderRadius: 12, padding: "14px 16px" }}>
              <button onClick={() => open(module, key)} style={{ border: 0, background: "none", color: "#fff", padding: 0, paddingRight: 36, fontSize: 15, fontWeight: 700, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>{name}</button>
              {canEdit && <button aria-label={`Take ${name} off the company KPIs`} title="Take off the company KPIs. The function keeps it." onClick={() => k.removeCompany(key)} style={{ position: "absolute", top: 2, right: 2, width: 40, height: 40, border: 0, background: "none", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><X size={16} aria-hidden="true" /></button>}
              <div style={{ fontSize: 13, marginTop: 4 }}>{fig ? `${show(fig[2], fig[1])}, target ${show(fig[3], fig[1])}` : "Waiting for figures"}</div>
              {fig && <div aria-hidden="true" style={{ height: 8, borderRadius: 8, background: "#6D5650", marginTop: 10 }}><div style={{ height: 8, borderRadius: 8, width: `${reached(fig)}%`, background: "#FFCCBC" }} /></div>}
            </div>
            <svg viewBox="0 0 28 20" aria-hidden="true" width="28"><path d="M1 10h22M17 4l7 6-7 6" fill="none" stroke="#6B6B6B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div style={{ display: "grid", gap: 6 }}>
              {drivers.map((d) => {
                const x = splitKey(d), m = moduleById(x.module);
                return <button key={d} onClick={() => open(x.module, d)} disabled={!usable(acc, x.module)} style={{ ...quiet, width: "100%", gap: 10, borderColor: "#D0D0D0", padding: "6px 12px", textAlign: "left", fontWeight: 600 }}><span aria-hidden="true" style={{ width: 10, height: 24, borderRadius: 3, background: m.color, flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0 }}>{x.name}</span><span style={{ fontSize: 13, fontWeight: 400, color: "#616161" }}>{m.short || m.label}</span></button>;
              })}
              {!drivers.length && <div style={{ fontSize: 13, color: T.body }}>No function KPI helps deliver this yet.</div>}
              {canEdit && <select aria-label={`Add a function KPI that helps deliver ${name}`} value="" onChange={(e) => k.setSupport(e.target.value, key)} style={{ ...control, borderStyle: "dashed", fontWeight: 600 }}><option value="">Add a function KPI</option>{options((x) => supportOf(k.r, x) !== key)}</select>}
            </div>
          </div>
        );
      })}
      {canEdit && <div style={{ borderTop: `1px solid ${T.line}`, paddingTop: 16 }}><label style={{ ...label, maxWidth: 380 }}>Add a company KPI<select value="" onChange={(e) => k.addCompany(e.target.value)} style={control}><option value="">Choose a KPI</option>{options(() => true)}</select></label></div>}
    </section>
  );
}

/** One KPI: how it is doing, what it helps deliver, its target, owner and source. */
function Detail({ k, mod, row, go, canEdit }) {
  const co = useCompany();
  const [people] = useSession(`people:${co.key}`, () => defaultPeople(co.key));
  const [targets, setTargets] = useSession(targetsKey(mod.id, k.sc), {});
  const { key, name } = row;
  const cats = withRegister(k.start(mod.id), mod.id, k.r);
  const [cat, base] = Object.entries(cats).flatMap(([c, list]) => list.map((x) => [c, x])).find(([, x]) => keyOf(mod.id, x[0]) === key) || [];
  const tid = base && targetIdsOf(cats)(cat, base[0]);
  const fig = base && Object.values(withTargets(cats, targets)).flat()[Object.values(cats).flat().indexOf(base)];
  const company = companyKeys(k.r), on = isUsed(k.r, key);
  const added = k.r.own.find((o) => keyOf(o.module, o.kpi) === key), suggested = SUGGESTED_KPIS.find((o) => keyOf(o.module, o.kpi) === key);
  const meta = metaFor(mod, base || [name, "", 0, 0, "up"]);
  const source = k.r.source[key] || (base ? meta.source : added?.source || meta.source);
  const owners = [...new Set([meta.owner, mod.lead, ...people.map((p) => p.name)])].filter(Boolean);
  const places = [on && "Report", on && fig && "Meetings", isFlagged(k.r, "forecast", mod.id, name) && "Forecast", isFlagged(k.r, "plan", mod.id, name) && "Plan"].filter(Boolean);
  const bar = (text, v, color, width) => <div style={{ display: "grid", gridTemplateColumns: "56px minmax(0,1fr) auto", gap: 10, alignItems: "center", fontSize: 13, color: T.ink }}><span>{text}</span><span aria-hidden="true" style={{ height: 12, borderRadius: 4, background: "#EEEEEE" }}><span style={{ display: "block", height: 12, borderRadius: 4, width: `${width}%`, background: color }} /></span><strong>{v}</strong></div>;
  const top = fig ? Math.max(Math.abs(fig[2]), Math.abs(fig[3])) || 1 : 1;
  const tone = fig && { green: ["On target", "#2A8077"], amber: ["Close to target", "#A85F00"], red: ["Off target", "#C2352B"] }[status(fig)];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 18, color: T.ink }}>{name}</h3>
        {tone && <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700, color: tone[1] }}>{tone[0]}</div>}
      </div>
      {fig ? <div style={{ display: "grid", gap: 8 }}>{bar("Target", show(fig[3], fig[1]), "#6B6B6B", (Math.abs(fig[3]) / top) * 100)}{bar("Actual", show(fig[2], fig[1]), tone[1], (Math.abs(fig[2]) / top) * 100)}</div>
        : <div style={{ fontSize: 13, color: T.body }}>{on ? <>Target {added?.target || suggested?.target || "not set"}. Waiting for figures: it joins the charts after {MONTHS_FOR_TREND} months. <button onClick={() => go("/mos/report", mod.id)} style={{ border: 0, background: "none", padding: 0, font: "inherit", fontWeight: 700, color: T.ink, textDecoration: "underline", cursor: "pointer" }}>Record a figure in Report</button></> : "Not in use. Tick Use to start measuring it."}</div>}
      {company.includes(key)
        ? <div style={{ fontSize: 13, fontWeight: 700, color: "#1D5563" }}>This is a company KPI</div>
        : <label style={label}>Helps deliver<select disabled={!canEdit || !on} value={supportOf(k.r, key)} onChange={(e) => k.setSupport(key, e.target.value)} style={control}><option value="">{mod.short || mod.label}'s own KPI</option>{company.map((c) => <option key={c} value={c}>{splitKey(c).name}</option>)}</select></label>}
      {fig && <label style={label}>Target{fig[1] ? `, in ${fig[1]}` : ""}<input aria-label={`Target for ${name}`} type="number" step="any" disabled={!canEdit} value={targets[tid] ?? base[3]} onChange={(e) => setTargets({ ...targets, [tid]: e.target.value })} style={control} /></label>}
      <label style={label}>Who owns it<select disabled={!canEdit} value={meta.owner} onChange={(e) => k.setText("owner", key, e.target.value)} style={control}>{owners.map((o) => <option key={o}>{o}</option>)}</select></label>
      <label style={label}>Where the figure comes from<select disabled={!canEdit} value={source} onChange={(e) => k.setText("source", key, e.target.value)} style={control}>{[...new Set([source, ...SOURCES])].map((o) => <option key={o}>{o}</option>)}</select></label>
      {places.length > 0 && <div><div style={{ fontSize: 13, fontWeight: 700, color: T.ink, marginBottom: 6 }}>You will see it in</div><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{places.map((p) => <span key={p} style={{ background: "#E1F0F3", color: "#1D5563", borderRadius: 8, padding: "4px 10px", fontSize: 13, fontWeight: 600 }}>{p}</span>)}</div></div>}
    </div>
  );
}

function OneFunction({ k, mod, go, picked, pick }) {
  const acc = useAccess();
  const canEdit = acc.superuser || acc.can("edit", mod.id);
  const narrow = useNarrow();
  const [adding, setAdding] = useState(false);
  const [about, setAbout] = useState("process");
  const rows = k.rows(mod.id);
  const sel = rows.find((x) => x.key === picked) || (narrow ? null : rows[0]);
  const nForecast = rows.filter((x) => isFlagged(k.r, "forecast", mod.id, x.name)).length;
  const nCharted = rows.filter((x) => hasStartingFigures(x.key) && isUsed(k.r, x.key)).length;
  const detail = sel && <Detail key={sel.key} {...{ k, mod, go, canEdit }} row={sel} />;
  const tick = (text, on, set, why) => <span style={{ display: "grid", placeItems: "center" }} title={why || undefined}><input type="checkbox" aria-label={text} checked={on} disabled={!canEdit || !!why} onChange={(e) => set(e.target.checked)} style={{ width: 20, height: 20, accentColor: T.shale, cursor: why ? "not-allowed" : "pointer" }} /></span>;
  const grid = { display: "grid", gridTemplateColumns: "minmax(0,1fr) 48px 64px 44px", gap: 6, alignItems: "center", padding: "0 16px" };
  if (!rows.length) return <section style={{ ...panel, padding: 20, fontSize: 14, color: T.body }}>{mod.label} is not run here. Change this in Setup, Company and structure.</section>;
  return (
    <div className="kc-fn">
      <section aria-label={`${mod.label} KPIs`} style={{ ...panel, overflow: "hidden" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "baseline", padding: "16px 16px 12px" }}>
          <h2 style={{ margin: 0, fontSize: 18, color: T.ink }}>{mod.label}</h2>
          <span role="status" style={{ fontSize: 13, fontWeight: 700, color: nForecast > FORECAST_LIMIT ? "#A85F00" : "#23604B" }}>{nForecast} forecast. {nForecast > FORECAST_LIMIT ? `That is a lot: keep to ${FORECAST_LIMIT} or fewer.` : `Best kept to ${FORECAST_LIMIT} or fewer`}</span>
        </div>
        <div aria-hidden="true" style={{ ...grid, background: "#EEEEEE", minHeight: 38, fontSize: 13, fontWeight: 700, color: T.ink }}><span>KPI</span><span style={{ textAlign: "center" }}>Use</span><span style={{ textAlign: "center" }}>Forecast</span><span style={{ textAlign: "center" }}>Plan</span></div>
        {rows.map((x) => {
          const on = isUsed(k.r, x.key), figures = hasStartingFigures(x.key), open = sel?.key === x.key;
          const charts = figures || !!k.figure(x.key), to = supportOf(k.r, x.key), company = companyKeys(k.r).includes(x.key);
          const off = on ? null : "Use this KPI first";
          return (
            <div key={x.key} style={{ borderTop: `1px solid ${T.line}`, background: open ? tint(mod.color, "12") : "#fff" }}>
              <div style={grid}>
                <button onClick={() => pick(open && narrow ? null : x.key)} aria-expanded={narrow ? open : undefined} aria-pressed={narrow ? undefined : open} style={{ border: 0, background: "none", textAlign: "left", fontFamily: "inherit", cursor: "pointer", padding: "10px 0", minHeight: 52, color: on ? T.ink : "#616161" }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{x.name}</span>
                  <span style={{ display: "block", fontSize: 13, color: on && (company || to) ? "#1D5563" : "#616161" }}>{!on ? "Not in use" : company ? "Company KPI" : to ? `Helps deliver: ${splitKey(to).name}` : `${mod.short || mod.label}'s own KPI`}{on && !charts ? ". Waiting for figures" : ""}</span>
                </button>
                {tick(`Use ${x.name}`, on, (v) => k.setUse(x.key, v), on && figures && nCharted === 1 ? "A function keeps at least one KPI" : null)}
                {tick(`Forecast ${x.name}`, isFlagged(k.r, "forecast", mod.id, x.name), (v) => k.setFlag("forecast", x.key, v), off || (!charts ? "Needs six months of figures first" : null))}
                {tick(`Plan ${x.name}`, isFlagged(k.r, "plan", mod.id, x.name), (v) => k.setFlag("plan", x.key, v), off)}
              </div>
              {narrow && open && <div style={{ padding: "4px 16px 18px" }}>{detail}</div>}
            </div>
          );
        })}
        {canEdit && <div style={{ borderTop: `1px solid ${T.line}`, padding: 16 }}>
          {!adding ? <button onClick={() => setAdding(true)} style={quiet}><Plus size={16} aria-hidden="true" /> Add your own KPI</button> : <>
            <label style={{ ...label, maxWidth: 320 }}>What is it about?<select value={about} onChange={(e) => setAbout(e.target.value)} style={control}>{KPI_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
            <AddKpiForm key={about} category={about} module={mod.id} onCancel={() => setAdding(false)} onAdd={(n) => { k.addOwn(n); setAdding(false); if (n.module === mod.id) pick(keyOf(n.module, n.kpi)); }} />
          </>}
        </div>}
      </section>
      {!narrow && <section aria-label="KPI details" style={{ ...panel, padding: 20, position: "sticky", top: 150, maxHeight: "calc(100vh - 170px)", overflowY: "auto" }}>{detail}</section>}
    </div>
  );
}

/** `children` are the deeper KPI tools, opened when someone wants them. */
export function KpiChooser({ go, mod, children }) {
  const k = useKpis();
  const acc = useAccess();
  const [steps, mark] = useSetupSteps();
  const [picked, setPicked] = useState(null);
  const [more, setMore] = useState(false);
  const open = (id, key = null) => { setPicked(key); go(STEP, id); };
  const count = (n) => `${n} KPI${n === 1 ? "" : "s"}`;
  const used = (id) => k.rows(id).filter((x) => isUsed(k.r, x.key)).length;
  const fns = [...(acc.functions === "all" ? [{ id: null, label: "Whole organisation", n: companyKeys(k.r).filter((key) => isUsed(k.r, key)).length }] : []), ...MODULES.filter((m) => usable(acc, m.id)).map((m) => ({ id: m.id, label: m.label, n: used(m.id) }))];
  return (
    <div style={{ display: "grid", gap: 18 }}>
      <style>{CSS}</style>
      <header style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-between", alignItems: "flex-end", padding: "4px 2px 0" }}>
        <div>
          {acc.setup && <button onClick={() => go("/mos/setup", null)} style={{ border: 0, background: "none", padding: "6px 0", fontFamily: "inherit", fontSize: 14, fontWeight: 700, color: T.shale, textDecoration: "underline", cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}><ArrowLeft size={15} aria-hidden="true" /> Back to setup checklist</button>}
          <h1 style={{ margin: "2px 0 4px", fontSize: 26, color: T.ink }}>Choose what to measure</h1>
          <p style={{ margin: 0, fontSize: 14, color: T.body }}>Start with the whole organisation, then set each function.</p>
        </div>
        {acc.setup && <Progress steps={steps} />}
      </header>
      <div className="kc">
        <nav className="kc-fns" aria-label="Whole organisation and functions">
          {fns.map((f) => { const on = (mod?.id || null) === f.id; return <button key={f.label} onClick={() => open(f.id)} aria-current={on ? "page" : undefined} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 44, border: 0, borderRadius: 10, padding: "6px 12px", textAlign: "left", fontFamily: "inherit", fontSize: 14, cursor: "pointer", fontWeight: f.id && !on ? 500 : 700, background: on ? T.shale : "transparent", color: on ? "#fff" : T.ink }}><span style={{ flex: 1 }}>{f.label}</span><span style={{ fontSize: 12, fontWeight: 600, whiteSpace: "nowrap", color: on ? "#fff" : "#616161" }}>{count(f.n)}</span></button>; })}
        </nav>
        <label className="kc-pick" style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Show KPIs for<select value={mod?.id || ""} onChange={(e) => open(e.target.value || null)} style={{ ...control, marginTop: 6, minHeight: 48, fontSize: 16, fontWeight: 700 }}>{fns.map((f) => <option key={f.label} value={f.id || ""}>{f.label}</option>)}</select></label>
        {mod ? <OneFunction key={mod.id} {...{ k, mod, go, picked }} pick={setPicked} /> : <WholeOrganisation k={k} open={open} />}
      </div>
      {acc.setup && <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "flex-end" }}>
        <button onClick={() => { if (steps.find((s) => s.path === STEP)?.status !== "done") mark(STEP, "progress"); go("/mos/setup", null); }} style={quiet}>Finish later</button>
        <button onClick={() => { mark(STEP, "done"); go(NEXT_STEP, null); }} style={{ ...quiet, background: T.shale, borderColor: T.shale, color: "#fff" }}>Done, next step <ArrowRight size={16} aria-hidden="true" /></button>
      </div>}
      <button onClick={() => setMore(!more)} aria-expanded={more} style={{ ...quiet, justifyContent: "space-between", width: "100%" }}>More KPI tools: suggestions, value driver tree, balance and benchmarks {more ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}</button>
      {more && <div style={{ display: "grid", gap: 16 }}>{children}</div>}
    </div>
  );
}
