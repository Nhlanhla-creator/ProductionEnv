/**
 * Strategy: vision, mission and values; company goals under customisable headings; the strategy map by
 * function (each function's ultimate goal and three priorities); and strategy execution, which turns those
 * into milestones and pushes them into each function's own plan. Everything here is editable in the preview
 * and held in one shared store, so a change on one page shows on the others.
 */
import React, { createContext, useContext, useMemo, useState } from "react";
import { Pencil, Check, Plus, Trash2, Send, CircleCheck, ArrowRight, Info, X } from "lucide-react";
import { T, Card, Pill, Progress, Icon, BuildsOn, StatusDot, PALETTE as P, tint } from "./ui";
import {
  MODULES, moduleById, VISION, MISSION, VALUES, GOAL_CATEGORIES, GOALS, FUNCTION_STRATEGY, PUSHED_DEFAULT,
  HORIZONS, STRATEGY_START, ROADMAP,
} from "./data";
import { useSession } from "./session";

// ─── Shared store ─────────────────────────────────────────────────────────────
const StrategyContext = createContext(null);

export function StrategyProvider({ children }) {
  const [vision, setVision] = useSession("strategy:vision", VISION);
  const [mission, setMission] = useSession("strategy:mission", MISSION);
  const [values, setValues] = useSession("strategy:values", VALUES);
  const [categories, setCategories] = useSession("strategy:categories", GOAL_CATEGORIES);
  const [goals] = useState(GOALS);
  const [functions, setFunctions] = useSession("strategy:functions", FUNCTION_STRATEGY);
  const [pushed, setPushed] = useSession("strategy:pushed", () => Object.fromEntries(PUSHED_DEFAULT.map((m) => [m, "3 Dec 2026"])));
  const value = useMemo(() => ({
    vision, setVision, mission, setMission, values, setValues, categories, setCategories, goals, functions, pushed,
    updateFunction: (id, patch) => setFunctions((list) => list.map((f) => (f.module === id ? { ...f, ...patch } : f))),
    push: (ids) => setPushed((p) => ({ ...p, ...Object.fromEntries(ids.map((id) => [id, "Today"])) })),
  }), [vision, mission, values, categories, goals, functions, pushed]); // eslint-disable-line react-hooks/exhaustive-deps
  return <StrategyContext.Provider value={value}>{children}</StrategyContext.Provider>;
}
const FALLBACK = {
  vision: VISION, mission: MISSION, values: VALUES, categories: GOAL_CATEGORIES, goals: GOALS, functions: FUNCTION_STRATEGY,
  pushed: Object.fromEntries(PUSHED_DEFAULT.map((m) => [m, "3 Dec 2026"])),
  setVision() {}, setMission() {}, setValues() {}, setCategories() {}, updateFunction() {}, push() {},
};
export const useStrategy = () => useContext(StrategyContext) || FALLBACK;

// ─── Small parts ──────────────────────────────────────────────────────────────
const field = { width: "100%", boxSizing: "border-box", border: `1px solid ${T.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, color: T.ink, background: "#fff", fontFamily: "inherit" };
const ghost = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "6px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer" };
const solid = { ...ghost, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const MS = {
  done: { label: "Done", fg: T.good, bg: T.goodSoft },
  on_track: { label: "On track", fg: P.petrol, bg: tint(P.petrol, "1A") },
  planned: { label: "Planned", fg: T.body, bg: "#F2F2F2" },
  late: { label: "Late", fg: T.bad, bg: T.badSoft },
};
const QUARTERS = ["Q1 2027", "Q2 2027", "Q3 2027", "Q4 2027"];
const goalById = (goals, id) => goals.find((g) => g.id === id);

function Explain({ children }) {
  return (
    <div style={{ display: "flex", gap: 10, background: T.cream, border: `1px solid ${T.line}`, borderRadius: 12, padding: "12px 14px", fontSize: 13, color: T.body, lineHeight: 1.55 }}>
      <Info size={17} color={T.brand} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

function PushState({ fn, go, compact }) {
  const s = useStrategy();
  const mod = moduleById(fn.module);
  const when = s.pushed[fn.module];
  if (when) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: T.good }}><CircleCheck size={15} aria-hidden="true" /> In {mod.short || mod.label}'s plan{compact ? "" : `, ${when.toLowerCase() === "today" ? "today" : when}`}</span>
        {go && <button style={ghost} onClick={() => go("/mos", fn.module)}>Open <ArrowRight size={13} aria-hidden="true" /></button>}
      </div>
    );
  }
  return <button style={solid} onClick={() => s.push([fn.module])}><Send size={13} aria-hidden="true" /> Push to {mod.short || mod.label}</button>;
}

// ─── Vision, mission, values ──────────────────────────────────────────────────
function Purpose({ horizon, setHorizon }) {
  const s = useStrategy();
  const [edit, setEdit] = useState(false);
  const [why, setWhy] = useState(false);
  const end = STRATEGY_START + horizon - 1;
  const setValue = (i, k) => (e) => s.setValues(s.values.map((v, n) => (n === i ? { ...v, [k]: e.target.value } : v)));
  return (
    <section style={{ background: T.shale, color: "#fff", borderRadius: 16, padding: 22, display: "grid", gap: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 20, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 14 }}>
          <div>
            <div style={{ fontSize: 12, color: "#BCAAA4", marginBottom: 4 }}>Vision: where we are going, by {end}</div>
            {edit ? <textarea aria-label="Vision" rows={2} style={field} value={s.vision} onChange={(e) => s.setVision(e.target.value)} />
              : <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3, maxWidth: 780 }}>{s.vision}</div>}
          </div>
          <div>
            <div style={{ fontSize: 12, color: "#BCAAA4", marginBottom: 4 }}>Mission: what we do, for whom, every day</div>
            {edit ? <textarea aria-label="Mission" rows={2} style={field} value={s.mission} onChange={(e) => s.setMission(e.target.value)} />
              : <div style={{ fontSize: 15, lineHeight: 1.5, color: "#EFEBE9", maxWidth: 780 }}>{s.mission}</div>}
          </div>
        </div>
        <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
          <div role="radiogroup" aria-label="Strategy horizon" style={{ display: "inline-flex", gap: 4, padding: 4, background: "rgba(255,255,255,0.1)", borderRadius: 12 }}>
            {HORIZONS.map((h) => (
              <button key={h} role="radio" aria-checked={h === horizon} onClick={() => setHorizon(h)} style={{ border: "none", cursor: "pointer", borderRadius: 9, padding: "8px 14px", fontWeight: 700, fontSize: 13, background: h === horizon ? "#fff" : "transparent", color: h === horizon ? T.ink : "#E0E0E0" }}>{h} years</button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "#E0E0E0" }}>{STRATEGY_START} to {end}, reviewed every quarter</div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => setWhy(!why)} style={{ ...ghost, background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,0.3)" }}>{why ? "Hide" : "Why these matter"}</button>
            <button onClick={() => setEdit(!edit)} style={{ ...ghost, background: "#fff" }}>{edit ? <><Check size={13} aria-hidden="true" /> Done</> : <><Pencil size={13} aria-hidden="true" /> Edit</>}</button>
          </div>
        </div>
      </div>
      {why && (
        <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: "12px 14px", fontSize: 13, lineHeight: 1.6, color: "#EFEBE9" }}>
          The <strong>vision</strong> is the destination: it tells everyone, and every funder, where the company will be. The <strong>mission</strong> is the job we do
          today; it keeps decisions about which work to take on honest. The <strong>values</strong> say how we behave on the way, so people can make the right call
          when no rule covers it. In Growth Suite they do real work: goals must move us towards the vision, and RAP behaviours and reviews are checked against the values.
        </div>
      )}
      <div>
        <div style={{ fontSize: 12, color: "#BCAAA4", marginBottom: 8 }}>Values: how we behave on the way</div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${s.values.length + (edit ? 1 : 0)}, minmax(150px, 1fr))`, gap: 8, overflowX: "auto" }}>
          {s.values.map((v, i) => (
            <div key={i} style={{ background: "#fff", color: T.ink, borderRadius: 12, padding: "10px 12px", borderTop: `3px solid ${[P.teal, P.copper, P.violet, P.sage, P.plum, P.petrol][i % 6]}` }}>
              {edit ? (
                <div style={{ display: "grid", gap: 6 }}>
                  <input aria-label="Value name" style={field} value={v.name} onChange={setValue(i, "name")} />
                  <textarea aria-label="What it looks like" rows={3} style={field} value={v.means} onChange={setValue(i, "means")} />
                  <button style={{ ...ghost, justifySelf: "start" }} onClick={() => s.setValues(s.values.filter((_, n) => n !== i))}><Trash2 size={13} aria-hidden="true" /> Remove</button>
                </div>
              ) : (
                <>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{v.name}</div>
                  <div style={{ fontSize: 12, color: T.body, marginTop: 4, lineHeight: 1.45 }}>{v.means}</div>
                </>
              )}
            </div>
          ))}
          {edit && <button onClick={() => s.setValues([...s.values, { name: "New value", means: "What it looks like in practice" }])} style={{ ...ghost, justifyContent: "center", borderStyle: "dashed" }}><Plus size={14} aria-hidden="true" /> Add value</button>}
        </div>
      </div>
    </section>
  );
}

function Roadmap({ horizon }) {
  const end = STRATEGY_START + horizon - 1;
  const years = Array.from({ length: horizon }, (_, i) => STRATEGY_START + i);
  const byYear = (y) => ROADMAP.find((r) => r.year === y)?.items || [];
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${years.length}, minmax(${horizon > 5 ? 120 : 160}px, 1fr))`, minWidth: horizon > 5 ? 1100 : 0, position: "relative" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 21, height: 3, background: T.creamDeep, borderRadius: 3 }} />
        {years.map((y) => {
          const items = byYear(y); const now = y === STRATEGY_START; const last = y === end;
          return (
            <div key={y} style={{ position: "relative", padding: "0 8px" }}>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <span style={{ position: "relative", width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 12,
                  background: now ? T.shale : last ? P.teal : "#fff", color: now || last ? "#fff" : T.ink, border: `2px solid ${now || last ? "transparent" : "#D6D6D6"}` }}>{String(y).slice(2)}</span>
              </div>
              <div style={{ textAlign: "center", fontSize: 12, color: T.muted, margin: "6px 0 8px" }}>{y}{now ? ", now" : last ? ", horizon" : ""}</div>
              {items.map((t) => <div key={t} style={{ background: now ? T.creamDeep : T.cream, border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px", fontSize: 12, color: T.ink, marginBottom: 6, textAlign: "center" }}>{t}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Company goals under customisable headings ────────────────────────────────
const CAT_COLORS = [P.wine, P.copper, P.petrol, P.plum, P.teal, P.violet, P.sage, P.sienna];

function CategoryEditor({ onClose }) {
  const s = useStrategy();
  const used = (id) => s.goals.some((g) => g.category === id);
  const set = (i, k) => (e) => s.setCategories(s.categories.map((c, n) => (n === i ? { ...c, [k]: e.target.value } : c)));
  return (
    <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 14, background: T.cream, display: "grid", gap: 8, marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 14, color: T.ink }}>Goal headings</strong>
        <button onClick={onClose} aria-label="Close goal headings" style={{ ...ghost, padding: 6 }}><X size={14} aria-hidden="true" /></button>
      </div>
      <div style={{ fontSize: 12, color: T.muted }}>These are the usual balanced-scorecard headings. Rename them to your own words, add your own, or remove ones you do not use.</div>
      {s.categories.map((c, i) => (
        <div key={c.id} style={{ display: "grid", gridTemplateColumns: "14px minmax(160px, 1fr) minmax(200px, 2fr) auto", gap: 8, alignItems: "center" }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: CAT_COLORS[i % CAT_COLORS.length] }} />
          <input aria-label="Heading" style={field} value={c.label} onChange={set(i, "label")} />
          <input aria-label="Question it answers" style={field} value={c.question} onChange={set(i, "question")} />
          <button disabled={used(c.id)} title={used(c.id) ? "Move its goals first" : "Remove heading"} onClick={() => s.setCategories(s.categories.filter((x) => x.id !== c.id))}
            style={{ ...ghost, padding: 6, opacity: used(c.id) ? 0.4 : 1, cursor: used(c.id) ? "not-allowed" : "pointer" }} aria-label={`Remove ${c.label}`}><Trash2 size={14} aria-hidden="true" /></button>
        </div>
      ))}
      <button style={{ ...ghost, justifySelf: "start" }} onClick={() => s.setCategories([...s.categories, { id: `c${Date.now()}`, label: "New heading", question: "What question does it answer?" }])}><Plus size={14} aria-hidden="true" /> Add heading</button>
    </div>
  );
}

function CompanyGoals() {
  const s = useStrategy();
  const [editing, setEditing] = useState(false);
  return (
    <Card title="Company goals" aside={<button style={ghost} onClick={() => setEditing(!editing)}><Pencil size={13} aria-hidden="true" /> Customise headings</button>}>
      {editing && <CategoryEditor onClose={() => setEditing(false)} />}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(s.categories.length, 6)}, minmax(170px, 1fr))`, gap: 10, overflowX: "auto" }}>
        {s.categories.map((c, i) => {
          const color = CAT_COLORS[i % CAT_COLORS.length];
          const goals = s.goals.filter((g) => g.category === c.id);
          return (
            <div key={c.id} style={{ display: "grid", alignContent: "start", gap: 8 }}>
              <div style={{ borderTop: `4px solid ${color}`, paddingTop: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: T.ink }}>{c.label}</div>
                <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.4 }}>{c.question}</div>
              </div>
              {goals.map((g) => (
                <div key={g.id} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, background: "#fff" }}>
                  <div style={{ fontWeight: 700, color: T.ink, fontSize: 14 }}>{g.title}</div>
                  <div style={{ fontSize: 12, color: T.body, margin: "6px 0" }}>{g.measure}</div>
                  <div style={{ fontSize: 12, color: T.muted, marginBottom: 6 }}><strong style={{ color: T.ink }}>{g.actual}</strong> of {g.target}</div>
                  <Progress value={g.progress} color={g.progress >= 95 ? T.good : g.progress >= 85 ? T.warn : T.bad} />
                </div>
              ))}
              {!goals.length && <div style={{ fontSize: 12, color: T.muted, border: `1px dashed ${T.line}`, borderRadius: 12, padding: 12 }}>No goals under this heading yet.</div>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ─── Strategy map by function ─────────────────────────────────────────────────
function FunctionCard({ fn, go, expanded }) {
  const s = useStrategy();
  const mod = moduleById(fn.module);
  const [edit, setEdit] = useState(false);
  const setPriority = (i, k) => (e) => s.updateFunction(fn.module, { priorities: fn.priorities.map((p, n) => (n === i ? { ...p, [k]: e.target.value } : p)) });
  return (
    <div style={{ border: `1px solid ${T.line}`, borderRadius: 14, background: "#fff", overflow: "hidden", display: "grid", gridTemplateRows: "auto 1fr auto" }}>
      <div style={{ background: tint(mod.color, "14"), borderBottom: `3px solid ${mod.color}`, padding: "10px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 28, height: 28, borderRadius: 8, background: mod.color, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={mod.icon} size={15} color="#fff" /></span>
        <strong style={{ fontSize: 14, color: T.ink, flex: 1 }}>{mod.short || mod.label}</strong>
        <button onClick={() => setEdit(!edit)} aria-label={edit ? "Finish editing" : `Edit ${mod.label} strategy`} style={{ ...ghost, padding: 5 }}>{edit ? <Check size={13} aria-hidden="true" /> : <Pencil size={13} aria-hidden="true" />}</button>
      </div>
      <div style={{ padding: 12, display: "grid", gap: 10, alignContent: "start" }}>
        <div>
          <div style={{ fontSize: 11, color: T.muted, marginBottom: 2 }}>Ultimate goal</div>
          {edit ? <input aria-label="Ultimate goal" style={field} value={fn.goal} onChange={(e) => s.updateFunction(fn.module, { goal: e.target.value })} />
            : <div style={{ fontSize: 15, fontWeight: 700, color: T.ink, lineHeight: 1.3 }}>{fn.goal}</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
            {fn.serves.map((id) => { const g = goalById(s.goals, id); return g ? <Pill key={id} style={{ fontSize: 11 }}>Serves: {g.title}</Pill> : null; })}
          </div>
        </div>
        <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
          {fn.priorities.map((p, i) => (
            <li key={i} style={{ display: "grid", gridTemplateColumns: "22px 1fr", gap: 8, alignItems: "start" }}>
              <span style={{ width: 22, height: 22, borderRadius: "50%", background: tint(mod.color, "22"), color: mod.color, fontSize: 12, fontWeight: 700, display: "grid", placeItems: "center" }}>{i + 1}</span>
              <div>
                {edit ? (
                  <div style={{ display: "grid", gap: 4 }}>
                    <input aria-label={`Priority ${i + 1}`} style={field} value={p.title} onChange={setPriority(i, "title")} />
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: 4 }}>
                      <input aria-label="KPI" style={field} value={p.kpi} onChange={setPriority(i, "kpi")} />
                      <input aria-label="Target" style={field} value={p.target} onChange={setPriority(i, "target")} />
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 13, color: T.ink, lineHeight: 1.35 }}>{p.title}</div>
                    <div style={{ fontSize: 12, color: T.muted, display: "flex", alignItems: "center", gap: 5, marginTop: 2 }}><StatusDot status={p.status} size={7} /> {p.kpi}: {p.target}</div>
                    {expanded && p.milestones.map(([q, t, st]) => (
                      <div key={t} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, fontSize: 12 }}>
                        <Pill color={MS[st].fg} bg={MS[st].bg} style={{ fontSize: 11 }}>{MS[st].label}</Pill><span style={{ color: T.body }}>{q}: {t}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div style={{ padding: "10px 12px", borderTop: `1px solid ${T.line}`, background: T.cream }}><PushState fn={fn} go={go} /></div>
    </div>
  );
}

function StrategyMap({ go }) {
  const s = useStrategy();
  const notPushed = s.functions.filter((f) => !s.pushed[f.module]).map((f) => f.module);
  return (
    <Card title="Strategy map by function" aside={`${s.functions.length - notPushed.length} of ${s.functions.length} functions have their strategy`}>
      <Explain>
        Each function has one <strong>ultimate goal</strong> that serves a company goal, and <strong>three priorities</strong> to get there. Push them into the function's own plan, where they
        become its KPIs, milestones and actions. Use the pencil to change any goal or priority.
      </Explain>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "12px 0" }}>
        {notPushed.length ? <button style={solid} onClick={() => s.push(notPushed)}><Send size={13} aria-hidden="true" /> Push all {notPushed.length} remaining to their functions</button>
          : <Pill color={T.good} bg={T.goodSoft}>Every function has its strategy</Pill>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
        {MODULES.map((m) => s.functions.find((f) => f.module === m.id)).filter(Boolean).map((fn) => <FunctionCard key={fn.module} fn={fn} go={go} />)}
      </div>
    </Card>
  );
}

/** Used by module views: what this function received from the company strategy. */
export function FunctionStrategyPanel({ mod, go }) {
  const s = useStrategy();
  const fn = s.functions.find((f) => f.module === mod.id);
  if (!fn) return null;
  const when = s.pushed[mod.id];
  return (
    <Card title={`${mod.label} strategy`} aside={when ? `From the company strategy, ${when.toLowerCase() === "today" ? "today" : when}` : "Not pushed from the company strategy yet"}>
      {when ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 1fr) minmax(0, 3fr)", gap: 14, alignItems: "start" }}>
          <div style={{ background: tint(mod.color, "14"), borderLeft: `4px solid ${mod.color}`, borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 11, color: T.muted }}>Ultimate goal</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: T.ink, lineHeight: 1.3, marginTop: 2 }}>{fn.goal}</div>
            <div style={{ fontSize: 12, color: T.body, marginTop: 6 }}>Serves {fn.serves.map((id) => goalById(s.goals, id)?.title).filter(Boolean).join(" and ")}</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
            {fn.priorities.map((p, i) => (
              <div key={i} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}>
                <div style={{ fontSize: 12, color: mod.color, fontWeight: 700 }}>Priority {i + 1}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.ink, margin: "2px 0 4px" }}>{p.title}</div>
                <div style={{ fontSize: 12, color: T.muted, display: "flex", alignItems: "center", gap: 5 }}><StatusDot status={p.status} size={7} /> {p.kpi}: {p.target}</div>
                {p.milestones.map(([q, t, st]) => <div key={t} style={{ fontSize: 12, color: T.body, marginTop: 4 }}><span style={{ color: MS[st].fg, fontWeight: 700 }}>{MS[st].label}</span> · {q}: {t}</div>)}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div style={{ fontSize: 13, color: T.body }}>The company strategy sets {mod.label}'s goal as <strong>{fn.goal}</strong>, with three priorities. Push it here to turn them into KPIs, milestones and actions.</div>
          <PushState fn={fn} />
        </div>
      )}
      {go && <div style={{ marginTop: 10 }}><button style={ghost} onClick={() => go("/mos/strategy-execution", mod.id)}>See milestones in strategy execution <ArrowRight size={13} aria-hidden="true" /></button></div>}
    </Card>
  );
}

export function StrategyPage({ mod, go }) {
  const [horizon, setHorizon] = useState(5);
  const end = STRATEGY_START + horizon - 1;
  const s = useStrategy();
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Strategic Clarity", "/Strategy"], ["Milestones", "/Strategy"]]} />
      <Purpose horizon={horizon} setHorizon={setHorizon} />
      {mod ? (
        <>
          <FunctionStrategyPanel mod={mod} go={go} />
          <div style={{ maxWidth: 420 }}><FunctionCard fn={s.functions.find((f) => f.module === mod.id)} go={go} expanded /></div>
        </>
      ) : (
        <>
          <Card title={`Roadmap: ${STRATEGY_START} to ${end}`} aside="Milestones by year; each becomes goals, KPIs and actions"><Roadmap horizon={horizon} /></Card>
          <CompanyGoals />
          <StrategyMap go={go} />
        </>
      )}
    </div>
  );
}

// ─── Strategy execution ───────────────────────────────────────────────────────
function Stat({ value, label, sub, color = T.ink }) {
  return (
    <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: "12px 14px", background: "#fff" }}>
      <div style={{ fontSize: 26, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{label}</div>
      {sub && <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export function StrategyExecutionPage({ mod, go }) {
  const s = useStrategy();
  const fns = mod ? s.functions.filter((f) => f.module === mod.id) : s.functions;
  const priorities = fns.flatMap((f) => f.priorities.map((p) => ({ ...p, module: f.module })));
  const milestones = priorities.flatMap((p) => p.milestones.map(([q, t, st]) => ({ q, t, st, module: p.module, priority: p.title })));
  const count = (st) => milestones.filter((m) => m.st === st).length;
  const pushedN = fns.filter((f) => s.pushed[f.module]).length;
  const notPushed = fns.filter((f) => !s.pushed[f.module]).map((f) => f.module);
  const goals = mod ? s.goals.filter((g) => fns.some((f) => f.serves.includes(g.id))) : s.goals;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy Operationalisation", "/Strategy"], ["Milestones", "/Strategy"]]} />
      <Card title={mod ? `${mod.label}: strategy execution summary` : "Strategy execution summary"} aside="From vision to goals, priorities, milestones and actions">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
          <Stat value={goals.length} label="Company goals" sub={mod ? `that ${mod.label} serves` : `under ${s.categories.length} headings`} />
          <Stat value={fns.length} label="Functional goals" sub="one per function" />
          <Stat value={priorities.length} label="Priorities" sub={`${priorities.filter((p) => p.status === "red").length} off track`} />
          <Stat value={milestones.length} label="Milestones" sub={`${count("done")} done, ${count("late")} late`} color={count("late") ? T.bad : T.ink} />
          <Stat value={`${pushedN} of ${fns.length}`} label="In function plans" sub={notPushed.length ? "the rest still to push" : "fully cascaded"} color={notPushed.length ? T.warn : T.good} />
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ display: "flex", height: 12, borderRadius: 8, overflow: "hidden", background: "#F2F2F2" }}>
              {["done", "on_track", "planned", "late"].map((st) => <div key={st} title={`${MS[st].label}: ${count(st)}`} style={{ width: `${(count(st) / (milestones.length || 1)) * 100}%`, background: st === "planned" ? "#BDBDBD" : MS[st].fg }} />)}
            </div>
            <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.muted, marginTop: 6, flexWrap: "wrap" }}>
              {["done", "on_track", "planned", "late"].map((st) => <span key={st}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: st === "planned" ? "#BDBDBD" : MS[st].fg, marginRight: 5 }} />{MS[st].label} {count(st)}</span>)}
            </div>
          </div>
          {notPushed.length > 0 && <button style={solid} onClick={() => s.push(notPushed)}><Send size={13} aria-hidden="true" /> Push {notPushed.length === 1 ? "it" : `all ${notPushed.length}`} to {notPushed.length === 1 ? (moduleById(notPushed[0]).short || moduleById(notPushed[0]).label) : "their functions"}</button>}
        </div>
      </Card>

      <Card title="Milestones by quarter" aside="2027; each milestone belongs to a function's priority">
        <div style={{ overflowX: "auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: `150px repeat(${QUARTERS.length}, minmax(170px, 1fr))`, minWidth: 820 }}>
            <div />
            {QUARTERS.map((q) => <div key={q} style={{ fontSize: 12, fontWeight: 700, color: T.muted, padding: "0 8px 8px" }}>{q}</div>)}
            {fns.map((f) => {
              const m = moduleById(f.module);
              return (
                <React.Fragment key={f.module}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: `1px solid ${T.line}` }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: m.color }} /><strong style={{ fontSize: 13, color: T.ink }}>{m.short || m.label}</strong>
                  </div>
                  {QUARTERS.map((q) => (
                    <div key={q} style={{ borderTop: `1px solid ${T.line}`, borderLeft: `1px dashed ${T.line}`, padding: 6, display: "grid", gap: 4, alignContent: "start" }}>
                      {milestones.filter((x) => x.module === f.module && x.q === q).map((x) => (
                        <div key={x.t} title={`Priority: ${x.priority}`} style={{ fontSize: 12, lineHeight: 1.35, color: T.ink, background: MS[x.st].bg, borderLeft: `3px solid ${x.st === "planned" ? "#BDBDBD" : MS[x.st].fg}`, borderRadius: 6, padding: "5px 7px" }}>{x.t}</div>
                      ))}
                    </div>
                  ))}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </Card>

      <Card title="The cascade: company goal to function to priority" aside="Push sends each function its goal, priorities and milestones">
        <div style={{ display: "grid", gap: 14 }}>
          {s.categories.map((c, ci) => {
            const cg = goals.filter((g) => g.category === c.id);
            if (!cg.length) return null;
            return (
              <div key={c.id} style={{ display: "grid", gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: CAT_COLORS[ci % CAT_COLORS.length] }}>{c.label}</div>
                {cg.map((g) => {
                  const serving = fns.filter((f) => f.serves.includes(g.id));
                  return (
                    <div key={g.id} style={{ display: "grid", gridTemplateColumns: "minmax(170px, 220px) minmax(0, 1fr)", gap: 12 }}>
                      <div style={{ background: T.shale, color: "#fff", borderRadius: 12, padding: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{g.title}</div>
                        <div style={{ fontSize: 12, color: "#D7CCC8", marginTop: 4 }}>{g.measure}: {g.actual} of {g.target}</div>
                      </div>
                      <div style={{ display: "grid", gap: 8 }}>
                        {serving.map((f) => {
                          const m = moduleById(f.module);
                          return (
                            <div key={f.module} style={{ border: `1px solid ${T.line}`, borderLeft: `4px solid ${m.color}`, borderRadius: 10, padding: "10px 12px", display: "grid", gridTemplateColumns: "minmax(160px, 1fr) minmax(0, 2.2fr) auto", gap: 12, alignItems: "start" }}>
                              <div><div style={{ fontSize: 12, color: m.color, fontWeight: 700 }}>{m.short || m.label}</div><div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{f.goal}</div></div>
                              <div style={{ display: "grid", gap: 4 }}>
                                {f.priorities.map((p, i) => {
                                  const next = p.milestones.find(([, , st]) => st !== "done") || p.milestones[p.milestones.length - 1];
                                  return (
                                    <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 8, fontSize: 12 }}>
                                      <span style={{ color: T.ink, display: "flex", gap: 6, alignItems: "center" }}><StatusDot status={p.status} size={7} /> {p.title}</span>
                                      <span style={{ color: T.muted }}>{next ? `${next[0]}: ${next[1]}` : ""}</span>
                                    </div>
                                  );
                                })}
                              </div>
                              <div style={{ minWidth: 150 }}><PushState fn={f} go={go} compact /></div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
