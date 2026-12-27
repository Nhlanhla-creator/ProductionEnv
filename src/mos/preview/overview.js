/**
 * Overview, at a glance: where we stand against the baseline, the strategy and our risks, in one place.
 * Also the health scorecard (per area, drill-down) and the health heat map used on Health now.
 */
import React, { useState } from "react";
import { HeartPulse, ShieldCheck, Target, TriangleAlert, ListChecks, Coins, ChevronDown, ChevronRight } from "lucide-react";
import { T, Card, Pill, ViewSwitch, StatusDot, ModuleTag, Progress, StatCard, PALETTE as P, tint, th, td, actionState } from "./ui";
import { HEALTH, HEALTH_CATS, HEALTH_PEERS, DIAGNOSTIC, RISKS, KPIS, moduleById, MODULES } from "./data";
import { useActions } from "./actions";
import { useStrategy } from "./strategy";
import { useSession } from "./session";

const scoreColor = (v) => (v == null ? "#BDBDBD" : v >= 75 ? T.good : v >= 50 ? T.warn : T.bad);
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;
const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ─── Pieces shared with Health now ────────────────────────────────────────────
/** Baseline, now and target on one line per area: the gap closed is visible at a glance. */
export function BaselineDumbbell({ onPick }) {
  const rows = HEALTH_CATS;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "grid", gridTemplateColumns: "130px 1fr 70px", gap: 10, fontSize: 11, color: T.muted }}>
        <span /><div style={{ display: "flex", justifyContent: "space-between" }}><span>0</span><span>50</span><span>75 healthy</span><span>100</span></div><span style={{ textAlign: "right" }}>Change</span>
      </div>
      {rows.map((r) => {
        const m = moduleById(r.module);
        const d = r.now != null && r.base != null ? r.now - r.base : null;
        return (
          <button key={r.area} onClick={() => onPick && onPick(r.area)} style={{ all: "unset", cursor: onPick ? "pointer" : "default", display: "grid", gridTemplateColumns: "130px 1fr 70px", gap: 10, alignItems: "center", padding: "4px 0" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.ink, display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: m.color }} />{r.area}</span>
            <div style={{ position: "relative", height: 22 }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 10, height: 3, background: "#ECECEC", borderRadius: 2 }} />
              <div style={{ position: "absolute", left: "75%", top: 2, bottom: 2, width: 2, background: T.good, opacity: 0.5 }} />
              {r.now != null && r.base != null && <div style={{ position: "absolute", left: `${Math.min(r.base, r.now)}%`, width: `${Math.abs(r.now - r.base)}%`, top: 9, height: 5, background: tint(scoreColor(r.now), "66"), borderRadius: 3 }} />}
              {HEALTH_PEERS[r.area] != null && <div title={`Market median ${HEALTH_PEERS[r.area]}`} style={{ position: "absolute", left: `calc(${HEALTH_PEERS[r.area]}% - 1px)`, top: 4, height: 14, width: 3, background: P.violet, borderRadius: 1 }} />}
              {r.base != null && <div title={`Baseline ${r.base}`} style={{ position: "absolute", left: `calc(${r.base}% - 6px)`, top: 5, width: 12, height: 12, borderRadius: "50%", background: "#fff", border: `2px solid ${T.brand}` }} />}
              {r.now != null ? <div title={`Now ${r.now}`} style={{ position: "absolute", left: `calc(${r.now}% - 8px)`, top: 3, width: 16, height: 16, borderRadius: "50%", background: scoreColor(r.now), border: "2px solid #fff", boxShadow: "0 0 0 1px rgba(0,0,0,0.15)" }} />
                : <span style={{ position: "absolute", left: 0, top: 3, fontSize: 12, color: T.muted }}>Not connected yet</span>}
            </div>
            <span style={{ textAlign: "right", fontSize: 13, fontWeight: 700, color: d == null ? T.muted : d >= 0 ? T.good : T.bad }}>{d == null ? "–" : `${d > 0 ? "+" : ""}${d}`}</span>
          </button>
        );
      })}
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 6 }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", border: `2px solid ${T.brand}`, marginRight: 5, verticalAlign: -1 }} />Baseline, {DIAGNOSTIC.frozen}</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: T.warn, marginRight: 5, verticalAlign: -1 }} />Now</span>
        <span><span style={{ display: "inline-block", width: 3, height: 12, background: P.violet, marginRight: 5, verticalAlign: -2 }} />Market median (sample)</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", border: `2px solid ${T.good}`, background: T.goodSoft, marginRight: 5, verticalAlign: -1 }} />Target: healthy from 75</span>
      </div>
    </div>
  );
}

/** Area by month since the baseline, coloured by health band. */
export function HealthHeatMap() {
  const cell = (v) => (v >= 75 ? ["#CFE8DA", "#1E5A40"] : v >= 65 ? ["#FBE3C2", "#7A4A00"] : v >= 50 ? ["#F6CBA3", "#7A3B00"] : ["#F3C0BA", "#7F1D16"]);
  return (
    <div style={{ overflowX: "auto" }}>
      <div role="table" aria-label="Health score by area and month" style={{ display: "grid", gridTemplateColumns: `110px repeat(${MONTHS.length}, minmax(56px, 1fr))`, gap: 4, minWidth: 480 }}>
        <div role="columnheader" style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>Area</div>
        {MONTHS.map((m) => <div key={m} role="columnheader" style={{ fontSize: 12, fontWeight: 700, color: T.muted, textAlign: "center" }}>{m}</div>)}
        {Object.entries(HEALTH.history).map(([area, vals]) => (
          <React.Fragment key={area}>
            <div role="rowheader" style={{ fontSize: 13, fontWeight: 600, color: T.ink, alignSelf: "center" }}>{area}</div>
            {vals.map((v, i) => { const [bg, fg] = cell(v); return <div key={i} role="cell" title={`${area}, ${MONTHS[i]}: ${v}`} style={{ background: bg, color: fg, textAlign: "center", fontWeight: 700, fontSize: 13, borderRadius: 6, padding: "7px 0" }}>{v}</div>; })}
          </React.Fragment>
        ))}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 6 }}>
        {[["75 and above", "#CFE8DA"], ["65 to 74", "#FBE3C2"], ["50 to 64", "#F6CBA3"], ["Below 50", "#F3C0BA"]].map(([l, c]) => <span key={l}><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: c, marginRight: 5, verticalAlign: -2 }} />{l}</span>)}
      </div>
    </div>
  );
}

/** Likelihood by impact, with the number of risks in each cell. */
export function RiskMini({ go }) {
  const count = (l, i) => RISKS.filter((r) => r.likelihood === l && r.impact === i).length;
  const col = (l, i) => { const s = l * i; return s >= 15 ? "#E57368" : s >= 10 ? "#F2A65A" : s >= 5 ? "#F6D7A7" : "#CFE8DA"; };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 6 }}>
      <div style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 11, color: T.muted, textAlign: "center" }}>Likelihood</div>
      <div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 3 }}>
          {[5, 4, 3, 2, 1].map((l) => [1, 2, 3, 4, 5].map((i) => {
            const n = count(l, i);
            return <button key={`${l}${i}`} onClick={() => go && go("/mos/risk")} title={`Likelihood ${l}, impact ${i}: ${n} risks`} style={{ all: "unset", cursor: "pointer", aspectRatio: "1.4", background: col(l, i), borderRadius: 5, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, color: n ? T.ink : "transparent" }}>{n || "·"}</button>;
          }))}
        </div>
        <div style={{ fontSize: 11, color: T.muted, textAlign: "center", marginTop: 4 }}>Impact</div>
      </div>
    </div>
  );
}

const DATA_TAG = { live: ["Live", T.good, T.goodSoft], partly: ["Partly manual", T.warn, T.warnSoft], pending: ["Not connected", T.body, "#EEEEEE"] };
const RISK_TONE = { Low: [T.good, T.goodSoft], Medium: [T.warn, T.warnSoft], High: [T.bad, T.badSoft], "Not assessed": [T.body, "#EEEEEE"] };

/** One row per area: baseline, now, status, risk and data, with a drill-down into what was assessed. */
export function HealthScorecard({ mod, open: openProp, compact = false, onPick, picked, cats }) {
  const src = cats || HEALTH_CATS;
  const rows = mod ? src.filter((c) => c.module === mod.id) : src;
  const [open, setOpen] = useState(openProp || null);
  const [tab, setTab] = useState("sections");
  const [notes, setNotes] = useSession("health:notes", {});
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
        <thead><tr>{(compact ? ["Department", "Baseline, now and target", "Change", "Risk", ""] : ["Area", "Owner", "Baseline, now and market", "Change", "Status", "Risk", "Data", ""]).map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => {
            const d = r.now != null && r.base != null ? r.now - r.base : null;
            const status = r.now == null ? "Pending" : r.now >= 75 ? "Healthy" : r.now >= 50 ? "Watch" : "At risk";
            const isOpen = open === r.area;
            const [dl, dfg, dbg] = DATA_TAG[r.data]; const [rfg, rbg] = RISK_TONE[r.risk];
            return (
              <React.Fragment key={r.area}>
                <tr onClick={() => { setOpen(isOpen ? null : r.area); if (onPick) onPick(r.area); }} style={{ cursor: "pointer", background: isOpen || picked === r.area ? T.cream : "transparent" }}>
                  <td style={{ ...td, fontWeight: 700, color: T.ink, borderLeft: `4px solid ${moduleById(r.module)?.color || T.line}` }}>{r.area}{compact && (moduleById(r.module)?.short || moduleById(r.module)?.label) !== r.area && <div style={{ fontSize: 11, color: T.muted, fontWeight: 500 }}>{moduleById(r.module)?.short || moduleById(r.module)?.label}</div>}</td>
                  {!compact && <td style={td}><ModuleTag module={moduleById(r.module)} /></td>}
                  <td style={{ ...td, minWidth: compact ? 320 : 230 }}>
                    {r.now == null ? <span style={{ fontSize: 12, color: T.muted }}>Not connected yet</span> : (
                      <div style={{ position: "relative", height: 30 }} title={`Baseline ${r.base ?? "–"}, now ${r.now}, market ${HEALTH_PEERS[r.area] ?? "–"}`}>
                        <div style={{ position: "absolute", left: 0, right: 0, top: 13, height: 4, background: "#ECECEC", borderRadius: 2 }} />
                        <div title="Target 75" style={{ position: "absolute", left: "calc(75% - 6px)", top: 9, width: 12, height: 12, borderRadius: "50%", background: T.goodSoft, border: `2px solid ${T.good}` }} />
                        {r.base != null && <div style={{ position: "absolute", left: `${Math.min(r.base, r.now)}%`, width: `${Math.abs(r.now - r.base)}%`, top: 12, height: 6, background: tint(scoreColor(r.now), "66"), borderRadius: 3 }} />}
                        {!compact && HEALTH_PEERS[r.area] != null && <div style={{ position: "absolute", left: `calc(${HEALTH_PEERS[r.area]}% - 1px)`, top: 7, height: 16, width: 3, background: P.violet, borderRadius: 1 }} />}
                        {r.base != null && <div style={{ position: "absolute", left: `calc(${r.base}% - 6px)`, top: 9, width: 12, height: 12, borderRadius: "50%", background: "#fff", border: `2px solid ${T.brand}` }} />}
                        <div style={{ position: "absolute", left: `calc(${r.now}% - 8px)`, top: 7, width: 16, height: 16, borderRadius: "50%", background: scoreColor(r.now), border: "2px solid #fff", boxShadow: "0 0 0 1px rgba(0,0,0,0.15)" }} />
                        <span style={{ position: "absolute", left: `calc(${r.now}% - 10px)`, top: -6, fontSize: 11, fontWeight: 800, color: scoreColor(r.now) }}>{r.now}</span>
                      </div>
                    )}
                  </td>
                  <td style={{ ...td, fontWeight: 700, color: d == null ? T.muted : d >= 0 ? T.good : T.bad }}>{d == null ? "–" : `${d > 0 ? "+" : ""}${d}`}</td>
                  {!compact && <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: scoreColor(r.now) }} />{status}</span></td>}
                  <td style={td}><Pill color={rfg} bg={rbg}>{r.risk}</Pill>{compact && <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{(() => { const n = RISKS.filter((k) => k.module === r.module).length; return `${n} open risk${n === 1 ? "" : "s"}`; })()}</div>}</td>
                  {!compact && <td style={td}><Pill color={dfg} bg={dbg}>{dl}</Pill></td>}
                  <td style={{ ...td, color: T.brand, fontWeight: 700, whiteSpace: "nowrap" }}>{isOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}<span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>{isOpen ? "Hide detail" : "Show detail"}</span></td>
                </tr>
                {isOpen && (
                  <tr><td colSpan={compact ? 5 : 8} style={{ padding: 0, borderBottom: `1px solid ${T.line}` }}>
                    <div style={{ background: T.cream, padding: "12px 16px", display: "grid", gap: 10 }}>
                      <ViewSwitch views={[{ id: "sections", label: "Sections assessed" }, { id: "analysis", label: "Analysis" }, { id: "how", label: "How it is scored" }, { id: "notes", label: "Notes" }]} active={tab} onPick={setTab} />
                      {tab === "sections" && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
                          {r.sections.map(([name, v]) => (
                            <div key={name} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: "10px 12px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: T.ink, fontWeight: 600 }}>{name}</span><strong style={{ color: scoreColor(v) }}>{v ?? "–"}</strong></div>
                              <div style={{ marginTop: 6 }}><Progress value={v || 0} color={scoreColor(v)} /></div>
                            </div>
                          ))}
                        </div>
                      )}
                      {tab === "analysis" && <div style={{ fontSize: 14, color: T.ink, lineHeight: 1.5 }}>{r.why}</div>}
                      {tab === "how" && <div style={{ fontSize: 13, color: T.body, lineHeight: 1.5 }}>{r.how} Scores run 0 to 100: 75 and above is healthy, 50 to 74 is watch, below 50 is at risk. The baseline is locked from the diagnostic on {DIAGNOSTIC.frozen}.</div>}
                      {tab === "notes" && <textarea aria-label={`Notes on ${r.area}`} rows={3} value={notes[r.area] || ""} onChange={(e) => setNotes({ ...notes, [r.area]: e.target.value })} placeholder="Add a note for the next review" style={{ width: "100%", boxSizing: "border-box", border: `1px solid ${T.line}`, borderRadius: 8, padding: 10, fontSize: 13, fontFamily: "inherit" }} />}
                    </div>
                  </td></tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 8 }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", border: `2px solid ${T.brand}`, marginRight: 5, verticalAlign: -1 }} />Baseline, {DIAGNOSTIC.frozen}</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: T.warn, marginRight: 5, verticalAlign: -1 }} />Now</span>
        {!compact && <span><span style={{ display: "inline-block", width: 3, height: 12, background: P.violet, marginRight: 5, verticalAlign: -2 }} />Market median (sample)</span>}
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", border: `2px solid ${T.good}`, background: T.goodSoft, marginRight: 5, verticalAlign: -1 }} />Target: healthy from 75</span>
      </div>
      <Note>Select a row to see what was assessed, the analysis, how it is scored and notes. "Not connected" areas start scoring once their data feed is connected under Setup.</Note>
    </div>
  );
}

// ─── At a glance ──────────────────────────────────────────────────────────────
function AgainstStrategy({ go }) {
  const s = useStrategy();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)", gap: 16, alignItems: "start" }}>
      <Card title="Company goals" aside={<button onClick={() => go("/mos/strategy")} style={{ border: "none", background: "none", color: T.brand, fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Open strategy</button>}>
        {s.categories.map((c) => {
          const gs = s.goals.filter((g) => g.category === c.id);
          if (!gs.length) return null;
          return (
            <div key={c.id} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.muted, marginBottom: 4 }}>{c.label}</div>
              {gs.map((g) => (
                <div key={g.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px 44px", gap: 10, alignItems: "center", padding: "4px 0" }}>
                  <span style={{ fontSize: 13, color: T.ink }}>{g.title}</span>
                  <Progress value={g.progress} color={g.progress >= 95 ? T.good : g.progress >= 85 ? T.warn : T.bad} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: T.ink, textAlign: "right" }}>{g.progress}%</span>
                </div>
              ))}
            </div>
          );
        })}
      </Card>
      <Card title="Functions against their priorities" aside="Three priorities each; dots show status">
        <div style={{ display: "grid", gap: 6 }}>
          {MODULES.map((m) => {
            const f = s.functions.find((x) => x.module === m.id);
            if (!f) return null;
            const late = f.priorities.flatMap((p) => p.milestones).filter(([, , st]) => st === "late").length;
            return (
              <button key={m.id} onClick={() => go("/mos/strategy", m.id)} style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "110px minmax(0, 1fr) 60px 90px", gap: 10, alignItems: "center", padding: "7px 8px", borderRadius: 8, borderLeft: `4px solid ${m.color}`, background: "#FAFAFA" }}>
                <strong style={{ fontSize: 13, color: T.ink }}>{m.short || m.label}</strong>
                <span style={{ fontSize: 12, color: T.body, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.goal}</span>
                <span style={{ display: "flex", gap: 4 }}>{f.priorities.map((p, i) => <StatusDot key={i} status={p.status} size={11} />)}</span>
                <span style={{ fontSize: 12, color: late ? T.bad : T.muted, textAlign: "right" }}>{late ? `${late} late` : s.pushed[m.id] ? "In its plan" : "Not pushed"}</span>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export default function AtAGlance({ go, byFunction, howItRuns, healthNow, initial }) {
  const s = useStrategy();
  const shared = useActions();
  const [view, setView] = useState(initial || "health");
  const overdue = (shared ? shared.actions : []).filter((a) => actionState(a) === "overdue").length;
  const highRisks = RISKS.filter((r) => r.likelihood * r.impact >= 12).length;
  const onTrack = s.goals.filter((g) => g.progress >= 95).length;
  const redPriorities = s.functions.flatMap((f) => f.priorities).filter((p) => p.status === "red").length;
  const margin = KPIS.find((k) => k.id === "margin");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        <StatCard icon={HeartPulse} color={P.teal} label="Company health" value={HEALTH.score} unit="of 100" delta={`+${HEALTH.score - HEALTH.baseline} since baseline`} good spark={HEALTH.trend.map((t) => t.s)} onClick={() => setView("health")} />
        <StatCard icon={ShieldCheck} color={P.petrol} label="BIG Score" value={DIAGNOSTIC.bigScore.score} unit="of 100" delta="Mostly V1 evidence" onClick={() => go("/mos/diagnostic")} />
        <StatCard icon={Target} color={P.copper} label="Goals on track" value={onTrack} unit={`of ${s.goals.length}`} delta={`${redPriorities} priorities off track`} good={redPriorities === 0} onClick={() => go("/mos/strategy")} />
        <StatCard icon={Coins} color={P.wine} label="Contract margin" value={`${margin.actual}%`} unit={`plan ${margin.plan}%`} delta={`${(margin.actual - margin.plan).toFixed(1)} pts to plan`} good={false} spark={margin.spark} onClick={() => go("/mos/report")} />
        <StatCard icon={TriangleAlert} color={P.sienna} label="High risks" value={highRisks} unit="rated 12+" delta={`${RISKS.filter((r) => r.trend === "up").length} rising`} good={false} onClick={() => go("/mos/risk")} />
        <StatCard icon={ListChecks} color={P.plum} label="Overdue actions" value={overdue} unit="company-wide" delta={overdue ? "Raise at the next RAP" : "None overdue"} good={!overdue} onClick={() => go("/mos/review")} />
      </div>
      <ViewSwitch views={[{ id: "health", label: "Health against the baseline" }, { id: "strategy", label: "Against the strategy" }, { id: "functions", label: "By function" }, { id: "runs", label: "How the organisation runs" }]} active={view} onPick={setView} />
      {view === "health" && healthNow}
      {view === "strategy" && <AgainstStrategy go={go} />}
      {view === "functions" && byFunction}
      {view === "runs" && howItRuns}
    </div>
  );
}
