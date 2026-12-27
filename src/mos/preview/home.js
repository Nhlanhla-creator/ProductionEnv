/**
 * The landing page (approved design 1, 27 Dec 2026): the one thing that matters most as a picture, what else needs you,
 * your day, and how the organisation is doing. A new member sees the four first setup steps instead.
 * Everything shown comes from the pages it links to; nothing is kept here.
 */
import React, { useContext, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { T, actionState } from "./ui";
import { HEALTH, moduleById } from "./data";
import { useAccess } from "./access";
import { useActions, AddActionButton } from "./actions";
import { useIsMine } from "./owners";
import { useCompanyRecords } from "./company";
import { useSession } from "./session";
import { ScopeContext } from "./drill";
import { useStrategy } from "./strategy";
import { Checklist, useSetupSteps } from "./setup";
import { nextPart, stepOf } from "./setupSteps";
import { MEETINGS_DEFAULT, meetingsOn } from "./meetingList";
import { cashWarning } from "./finance";
import { reached, useKpis } from "./kpiCascade";
import { companyKeys, isUsed, splitKey } from "./kpiRegister";
import { show, status } from "./report";

const CSS = `.gs-home-top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:28px;align-items:center}
.gs-home-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:18px;align-items:start}
.gs-home-four{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:14px}
.gs-home button:focus-visible{outline:3px solid #2F7A8C;outline-offset:2px}
@media (max-width:900px){.gs-home-top{grid-template-columns:minmax(0,1fr)}}`;
const panel = { background: "#fff", border: `1px solid ${T.line}`, borderRadius: 16, padding: "18px 20px" };
const btn = { minHeight: 44, border: "1px solid #BDBDBD", borderRadius: 10, background: "#fff", color: T.ink, padding: "8px 16px", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" };
const h2 = { margin: 0, fontSize: 18, fontWeight: 700, color: T.ink };
const NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** What needs someone, most urgent first. Pure, so the order can be tested. */
export function needsYou({ cash, offTarget, overdue, mineSoon, setup }) {
  const list = [];
  if (cash) list.push({ id: "cash", cash });
  offTarget.forEach((k) => list.push({ id: `kpi:${k.key}`, kpi: k }));
  if (overdue.length) list.push({ id: "overdue", overdue });
  if (mineSoon.length) list.push({ id: "mine", mineSoon });
  if (setup) list.push({ id: "setup", setup });
  return list;
}

/** A line against a limit, light on dark. `marks` are the points worth naming. */
function Picture({ points, labels, limit, limitLabel, marks, alt, danger }) {
  const W = 440, H = 190, all = [...points, limit], lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const x = (i) => 14 + (i * (W - 34)) / Math.max(1, points.length - 1), y = (v) => 24 + ((hi - v) / span) * 100;
  const ly = y(limit);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={alt} style={{ display: "block" }}>
      <rect x="0" y={danger === "above" ? 12 : ly} width={W} height={danger === "above" ? ly - 12 : 156 - ly} fill="#C2352B" opacity="0.28" />
      <line x1="0" y1={ly} x2={W} y2={ly} stroke="#fff" strokeWidth="1.5" strokeDasharray="5 5" />
      <text x="6" y={danger === "above" ? ly + 16 : ly - 7} fill="#fff" fontSize="12">{limitLabel}</text>
      <polyline points={points.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="#FFCCBC" strokeWidth="3" strokeLinejoin="round" />
      {marks.map(({ i, text }) => <g key={i}><circle cx={x(i)} cy={y(points[i])} r="6" fill="#fff" /><text x={x(i)} y={y(points[i]) + 22} textAnchor={i > points.length - 3 ? "end" : i < 2 ? "start" : "middle"} fill="#fff" fontSize="13" fontWeight="700">{text}</text></g>)}
      {labels.map(([i, text]) => <text key={i} x={x(i)} y={180} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fill="#F1F1F1" fontSize="12">{text}</text>)}
    </svg>
  );
}

const weekWords = (w) => { const n = Number(w.slice(1)); return n > 50 ? `week ${n} of 2026` : `week ${n} of 2027`; };
const rm = (v) => `R${v}m`;

/** The words, buttons and picture for one item, at the top of the page or in the list. */
function describe(item, { go, canAct }) {
  if (item.cash) {
    const { rows, breach, lowest, buffer, scenario } = item.cash, at = (r) => rows.indexOf(r);
    const same = breach.w === lowest.w;
    return {
      title: `Cash could run short in ${weekWords(breach.w)}`,
      text: `${scenario === "late" ? "If Inyanga pays two weeks late, cash" : "Cash"} drops below your ${rm(buffer)} buffer to ${rm(breach.balance)}.${same ? "" : ` The lowest point is ${rm(lowest.balance)}, in ${weekWords(lowest.w)}.`}`,
      plan: { text: `Agree how to keep cash above the ${rm(buffer)} buffer in ${weekWords(breach.w)}`, module: "finance" },
      open: ["See the cash forecast", () => go("/mos/forecast", "finance")],
      picture: <Picture points={rows.map((r) => r.balance)} limit={buffer} limitLabel={`Buffer ${rm(buffer)}`} danger="below" marks={[{ i: at(breach), text: rm(breach.balance) }, ...(same ? [] : [{ i: at(lowest), text: rm(lowest.balance) }])]} labels={[[0, rows[0].w], ...[...new Set([at(breach), at(lowest)])].filter((i) => i && i < rows.length - 1).map((i) => [i, rows[i].w]), [rows.length - 1, rows[rows.length - 1].w]]} alt={`Cash forecast for ${rows.length} weeks. Falls below the ${rm(buffer)} buffer in ${weekWords(breach.w)} at ${rm(breach.balance)}, lowest in ${weekWords(lowest.w)} at ${rm(lowest.balance)}.`} />,
    };
  }
  if (item.kpi) {
    const { name, module, fig } = item.kpi, m = moduleById(module);
    return {
      title: `${name} is off target`, text: `${show(fig[2], fig[1])} against a target of ${show(fig[3], fig[1])}. ${m.label} owns this one.`,
      plan: { text: `Agree how to get ${name.toLowerCase()} back to ${show(fig[3], fig[1])}`, module },
      open: ["See why", () => go("/mos/report", module)], bar: reached(fig),
      picture: <Picture points={fig[5]} limit={fig[3]} limitLabel={`Target ${show(fig[3], fig[1])}`} danger={fig[4] === "down" ? "above" : "below"} marks={[{ i: fig[5].length - 1, text: show(fig[2], fig[1]) }]} labels={[[0, "6 months ago"], [fig[5].length - 1, "Now"]]} alt={`${name} over six months, now ${show(fig[2], fig[1])} against a target of ${show(fig[3], fig[1])}.`} />,
    };
  }
  if (item.overdue) {
    const by = {}; item.overdue.forEach((a) => { by[a.module] = (by[a.module] || 0) + 1; });
    const parts = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([id, n]) => { const m = id !== "null" && moduleById(id); return `${n} ${m ? m.short || m.label : "Whole company"}`; });
    return { title: `${many(item.overdue.length, "action")} ${item.overdue.length === 1 ? "is" : "are"} overdue`, text: parts.slice(0, 3).join(", ") + (parts.length > 3 ? ` and ${parts.length - 3} more` : ""), open: ["Follow up", () => go("/mos/actions", null)] };
  }
  if (item.mineSoon) return { title: `You have ${many(item.mineSoon.length, "action")} due this week`, text: item.mineSoon[0].text, open: ["Open", () => go("/mos/actions", null)] };
  return { title: "Finish setting up", text: `Next: ${item.setup.title.toLowerCase()}`, open: canAct ? ["Continue", () => go("/mos/setup", null)] : null };
}

const PlanButton = ({ d, dark }) => <AddActionButton source="Today" module={d.plan.module} label="Make a plan" text={d.plan.text} style={{ ...btn, justifyContent: "center", ...(dark ? { background: "#FFCCBC", border: "1px solid #FFCCBC", color: T.ink } : {}) }} />;

function Figure({ label, value, unit, bar, note, onClick, color = "#2A8077" }) {
  return (
    <button onClick={onClick} style={{ ...panel, padding: 16, textAlign: "left", fontFamily: "inherit", cursor: "pointer", display: "grid", gap: 8, alignContent: "start", color: T.ink }}>
      <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
      <span style={{ fontSize: 26, fontWeight: 700 }}>{value} {unit && <span style={{ fontSize: 14, fontWeight: 500, color: "#616161" }}>{unit}</span>}</span>
      <span aria-hidden="true" style={{ height: 8, borderRadius: 8, background: "#EEEEEE" }}><span style={{ display: "block", height: 8, borderRadius: 8, width: `${bar}%`, background: color }} /></span>
      <span style={{ fontSize: 13, color: "#616161" }}>{note}</span>
    </button>
  );
}

/** `children` are the fuller overview pages, opened when someone wants them. */
export function Home({ go, startOpen, children }) {
  const acc = useAccess();
  const sc = useContext(ScopeContext) || { register: "ob" };
  const k = useKpis();
  const s = useStrategy();
  const { actions } = useActions();
  const isMine = useIsMine();
  const { meetings: company, team, me, state } = useCompanyRecords();
  const [starting] = useSession("setup:meetings", MEETINGS_DEFAULT);
  const [adds] = useSession("finance:cashAdds", []);
  const [steps] = useSetupSteps();
  const [more, setMore] = useState(startOpen);
  const first = steps.filter((x) => x.first), unfinished = first.some((x) => x.status !== "done");
  const details = (
    <>
      <button onClick={() => setMore(!more)} aria-expanded={more} style={{ ...btn, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", whiteSpace: "normal", textAlign: "left" }}>The full overview: health, strategy, functions and how the organisation runs {more ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}</button>
      {more && children}
    </>
  );
  if (state === "loading") return <div role="status" style={{ ...panel, color: T.body }}>Getting your day ready…</div>;
  // Before the first weekly meeting is booked there is no day to show, so setup comes first.
  if (acc.setup && unfinished && state === "ready" && !company.length) return <div style={{ display: "grid", gap: 20 }}><Checklist go={go} firstDay />{details}</div>;

  const now = new Date(), hour = now.getHours();
  const person = acc.person?.name || team.find((t) => t.uid === me)?.name || "";
  const name = person && !person.includes("@") ? person.split(" ")[0] : "";
  const ob = !sc.register || sc.register === "ob";
  const sees = (id) => acc.functions === "all" || acc.functions.includes(id);
  const kpis = companyKeys(k.r).filter((key) => isUsed(k.r, key)).map((key) => ({ key, ...splitKey(key), fig: k.figure(key) })).filter((x) => x.fig);
  const soon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7).toISOString().slice(0, 10);
  const cash = ob && sees("finance") ? cashWarning(adds) : null;
  const items = needsYou({
    cash,
    // The cash warning already covers cash cover, so it is not listed twice.
    offTarget: kpis.filter((x) => sees(x.module) && !(cash && x.key === "finance|Cash cover") && status(x.fig) === "red").sort((a, b) => reached(a.fig) - reached(b.fig)),
    overdue: actions.filter((a) => sees(a.module) && actionState(a) === "overdue"),
    mineSoon: actions.filter((a) => a.dueISO && a.dueISO <= soon && isMine(a) && !["done", "overdue"].includes(actionState(a))),
    setup: acc.setup && unfinished ? stepOf(steps, nextPart(steps, null).path) : null,
  });
  const today = meetingsOn(starting, company, now).filter((m) => !m.module || sees(m.module));
  const nextUp = today.find((m) => m.time >= `${String(hour).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
  const ctx = { go, canAct: acc.setup };
  const top = items[0] && describe(items[0], ctx), rest = items.slice(1).map((x) => ({ id: x.id, ...describe(x, ctx) }));
  const need = items.length ? `${items.length < 10 ? NUM[items.length] : items.length} thing${items.length === 1 ? " needs" : "s need"} you today.` : "Nothing needs you right now.";
  const onTrack = s.goals.filter((g) => g.progress >= 95).length;
  return (
    <div className="gs-home" style={{ display: "grid", gap: 20 }}>
      <style>{CSS}</style>
      <header style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: 26, fontWeight: 700, color: T.ink }}>Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}{name ? `, ${name}` : ""}</h1>
          <p style={{ margin: 0, fontSize: 15, color: T.body }}>{need} {!today.length ? "You have no meetings today." : nextUp ? `Your next meeting is at ${nextUp.time}.` : "Your meetings for today are done."}</p>
        </div>
        {acc.canPage("/mos/execute") && acc.role?.id !== "viewer" && <button onClick={() => go("/mos/execute")} style={btn}>Capture data</button>}
      </header>

      {top && <section aria-label="Most urgent" className={top.picture ? "gs-home-top" : undefined} style={{ background: T.shale, color: "#fff", borderRadius: 18, padding: 24 }}>
        <div>
          <h2 style={{ ...h2, color: "#fff", fontSize: 24, lineHeight: 1.25 }}>{top.title}</h2>
          <p style={{ margin: "10px 0 18px", fontSize: 15, lineHeight: 1.5, color: "#F5F0EE" }}>{top.text}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            {top.plan && acc.role?.id !== "viewer" && <PlanButton d={top} dark />}
            {top.open && <button onClick={top.open[1]} style={{ ...btn, background: "transparent", color: "#fff", borderColor: "#fff" }}>{top.open[0]}</button>}
          </div>
        </div>
        {top.picture}
      </section>}

      <div className="gs-home-two">
        <section aria-labelledby="hm-needs" style={panel}>
          <h2 id="hm-needs" style={h2}>Also needs you</h2>
          {rest.length ? rest.map((d) => (
            <div key={d.id} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", borderTop: `1px solid ${T.line}`, padding: "14px 0 0", marginTop: 14 }}>
              <div style={{ flex: "1 1 190px", minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: T.ink }}>{d.title}</div>
                <div style={{ fontSize: 14, color: T.body }}>{d.text}</div>
                {d.bar != null && <div aria-hidden="true" style={{ height: 8, borderRadius: 8, background: "#EEEEEE", marginTop: 8 }}><div style={{ height: 8, borderRadius: 8, width: `${d.bar}%`, background: "#C2352B" }} /></div>}
              </div>
              {d.open && <button onClick={d.open[1]} style={btn}>{d.open[0]}</button>}
            </div>
          )) : <p style={{ margin: "10px 0 0", fontSize: 14, color: T.body }}>Nothing else. Well done.</p>}
        </section>
        <section aria-labelledby="hm-day" style={panel}>
          <h2 id="hm-day" style={h2}>My day</h2>
          {today.length ? today.map((m) => (
            <div key={m.id} style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", borderTop: `1px solid ${T.line}`, padding: "14px 0 0", marginTop: 14 }}>
              <strong style={{ fontSize: 15, color: T.ink, width: 48 }}>{m.time}</strong>
              <div style={{ flex: "1 1 150px", minWidth: 0 }}><div style={{ fontSize: 15, fontWeight: 700, color: T.ink }}>{m.name}</div><div style={{ fontSize: 14, color: T.body }}>{m.chair}</div></div>
              <button onClick={() => go(`/mos/meeting-screens?meeting=${encodeURIComponent(m.id)}`, null)} aria-label={`Open ${m.name}`} style={btn}>Open meeting</button>
            </div>
          )) : <p style={{ margin: "10px 0 0", fontSize: 14, color: T.body }}>No meetings today.</p>}
        </section>
      </div>

      <section aria-labelledby="hm-how">
        <h2 id="hm-how" style={{ ...h2, marginBottom: 12 }}>How we are doing</h2>
        <div className="gs-home-four">
          {kpis.slice(0, 2).map(({ key, name: n, module, fig }) => <Figure key={key} label={n} value={show(fig[2], fig[1])} bar={reached(fig)} note={`Target ${show(fig[3], fig[1])}`} color={{ green: "#2A8077", amber: "#B86E00", red: "#C2352B" }[status(fig)]} onClick={() => go("/mos/report", module)} />)}
          <Figure label="Organisation health" value={HEALTH.score} unit="of 100" bar={HEALTH.score} note="See what moved it" onClick={() => setMore(true)} />
          <Figure label="Goals on track" value={onTrack} unit={`of ${s.goals.length}`} bar={(onTrack / Math.max(1, s.goals.length)) * 100} note={onTrack === s.goals.length ? "All on track" : `${s.goals.length - onTrack} need a push`} onClick={() => go("/mos/strategy", null)} />
        </div>
      </section>
      {details}
    </div>
  );
}
