/**
 * "What this is telling us" for one function on any page. Built from that function's own data on that page,
 * so the analysis always matches what is on screen: its stage status, strategy priorities, risks, KPIs,
 * actions, diagnostic findings, fundability checks, passport items, ideas and training.
 */
import { STATUS, actionState } from "./ui";
import { FUNCTION_STRATEGY, RISKS, ACTIONS, ATTENDANCE, HEALTH_CATS, KPIS, TRAINING, PAGE_ALIAS } from "./data";
import { FUNCTION_STAGES } from "./stages";
import { functionKpis, status as kpiStatus } from "./report";
import { FUNDING, PASSPORT, SME_ITEMS, GOV_ITEMS } from "./readiness";
import { FINDINGS } from "./diagnostic";
import { SEED_IDEAS } from "./ideas";
import { ROLE } from "./opmodel";
import { QUADRANTS } from "./cranfield";

const low = (t) => (t && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const money = (v) => (v >= 1e6 ? `R${(v / 1e6).toFixed(1)}m` : `R${Math.round(v / 1000)}k`);
const show = (v, u) => (u === "R m" ? `R${v}m` : u === "R k" ? `R${v}k` : u === "R" ? `R${v}` : u === "%" ? `${v}%` : u ? `${v} ${u}` : `${v}`);
let KPI_SRC = null; // set per call when the Where scope uses a different sample, such as a group
const kpisOf = (id) => Object.values((KPI_SRC ? KPI_SRC(id) : functionKpis(id)) || {}).flat();
const offTarget = (k) => (k[4] === "up" ? k[2] < k[3] : k[2] > k[3]);
const slope = (k) => (k[5][5] - k[5][0]) / 5;
const worsening = (k) => (k[4] === "up" ? slope(k) < 0 : slope(k) > 0);
const fnOf = (id) => FUNCTION_STRATEGY.find((f) => f.module === id);
const nextSteps = (id) => (fnOf(id) ? fnOf(id).priorities.flatMap((p) => p.milestones.filter(([, , st]) => st !== "done").map(([q, t]) => `${t} (${q})`)) : []);
const pad = (list, fill) => (list.length ? list : [fill]);

function stage(stageId, mod) {
  // A company with its own sample figures gets a headline from its own KPIs, not Ocean Blue's words.
  if (KPI_SRC) {
    const ks = kpisOf(mod.id);
    if (!ks.length) return null;
    const k = ks.find(offTarget) || ks[0];
    const r1 = (v) => Math.round(v * 10) / 10;
    const f = ks.find(worsening) || ks[0];
    const pk = ks.filter(offTarget)[1] || ks[1] || ks[0];
    const head = stageId === "forecast"
      ? `${mod.label}. Trend: ${low(f[0])} is ${show(f[2], f[1])} now and heading for ${show(r1(f[2] + slope(f) * 3), f[1])} in three months, against a target of ${show(f[3], f[1])}.`
      : stageId === "plan"
        ? `${mod.label}. Plan: ${low(pk[0])} has to move from ${show(pk[2], pk[1])} to ${show(pk[3], pk[1])}${offTarget(pk) ? "" : ", already reached"}.`
        : `${mod.label}. Now: ${low(k[0])} is ${show(k[2], k[1])} against a target of ${show(k[3], k[1])}, ${offTarget(k) ? "off target" : "on target"}.`;
    const fmtK = (x) => `${x[0]} ${show(x[2], x[1])} against a target of ${show(x[3], x[1])}`;
    return {
      headline: head,
      observations: ks.slice(0, 3).map((x) => `${fmtK(x)}.`),
      complications: pad(ks.filter(worsening).slice(0, 3).map((x) => `${x[0]} is moving the wrong way: ${show(x[5][0], x[1])} to ${show(x[2], x[1])}.`), `No ${mod.label} KPI is getting worse.`),
      recommendations: pad(ks.filter(offTarget).slice(0, 2).map((x) => `Agree an action to bring ${low(x[0])} back to ${show(x[3], x[1])}.`), "Keep the current plan and review it at the next RAP."),
    };
  }
  const [value, label, status, items] = FUNCTION_STAGES[stageId][mod.id];
  const worse = kpisOf(mod.id).filter(worsening).map((k) => `${k[0]} is moving the wrong way: ${show(k[5][0], k[1])} to ${show(k[2], k[1])}.`);
  const off = kpisOf(mod.id).filter(offTarget).slice(0, 2).map((k) => `${k[0]} at ${show(k[2], k[1])} against ${show(k[3], k[1])}.`);
  return {
    headline: `${mod.label}: ${value} ${low(label)}, ${low(STATUS[status].label)}.`,
    observations: items,
    complications: pad([...worse, ...off].slice(0, 3), `No ${mod.label} KPI is getting worse.`),
    recommendations: pad(nextSteps(mod.id).slice(0, 3), "Keep the current plan and review it at the next RAP."),
  };
}

const BUILD = {
  "/mos/diagnostic": (mod) => {
    const f = FINDINGS[mod.id];
    return { headline: `${mod.label}'s biggest gap is ${low(f[0][0])}; the main cause is ${low(f[1][0])}.`, observations: f[0], complications: f[1], recommendations: f[2] };
  },
  "/mos/fundability": (mod) => {
    const own = FUNDING.flatMap((x) => x.checks.filter((c) => c[4] === mod.id).map((c) => ({ f: x.name, c })));
    const open = own.filter((o) => o.c[3] !== "met");
    return {
      headline: `${mod.label} owns ${own.length} fundability ${own.length === 1 ? "check" : "checks"}; ${open.length ? `${open.length} still ${open.length === 1 ? "needs" : "need"} work` : "all are met"}.`,
      observations: pad(own.filter((o) => o.c[3] === "met").map((o) => `${o.c[0]} (${o.f}): ${o.c[2]}.`), "None met yet."),
      complications: pad(open.map((o) => `${o.c[0]} (${o.f}): ${o.c[2]}.`), "Nothing outstanding."),
      recommendations: open.length ? open.map((o) => `Close "${low(o.c[0])}" so ${o.f.toLowerCase()} becomes possible.`) : ["Keep the evidence current and raise it to V2 (source-verified)."],
    };
  },
  "/mos/passport": (mod) => {
    const own = [["corporates", PASSPORT], ["SMEs", SME_ITEMS], ["government", GOV_ITEMS]].flatMap(([w, l]) => l.filter((r) => r[r.length - 1] === mod.id).map((r) => ({ w, r })));
    const open = own.filter((o) => o.r[2] !== "met");
    if (!own.length) return { headline: `${mod.label} owns no supplier passport items directly.`, observations: [`${mod.label}'s results still feed the BIG Score supplier rating that other SMEs see.`], complications: ["Late or poor delivery would lower the supplier rating."], recommendations: ["Keep delivery and quality KPIs on target."] };
    return {
      headline: `${mod.label} keeps ${own.length} passport ${own.length === 1 ? "item" : "items"} current; ${open.length ? `${open.length} to fix` : "all in order"}.`,
      observations: pad(own.filter((o) => o.r[2] === "met").map((o) => `${o.r[0]} (for ${o.w}): ${o.r[4]}.`), "None in order yet."),
      complications: pad(open.map((o) => `${o.r[0]} (for ${o.w}): ${o.r[4]}.`), "Nothing outstanding."),
      recommendations: open.length ? open.map((o) => `Fix "${low(o.r[0])}" for ${o.w}.`) : ["Raise self-declared items to V2 (source-verified)."],
    };
  },
  "/mos/risk": (mod) => {
    const rs = RISKS.filter((r) => r.module === mod.id).sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact);
    if (!rs.length) return { headline: `No risk in the register is owned by ${mod.label} yet.`, observations: ["Business-level risks still apply to every function."], complications: [`${mod.label} risks may be missing rather than absent.`], recommendations: [`Run a 30-minute risk check at ${mod.label}'s next RAP.`] };
    return {
      headline: `${mod.label}'s top risk: ${low(rs[0].title)} (rated ${rs[0].likelihood * rs[0].impact}).`,
      observations: rs.slice(0, 3).map((r) => `${r.title}: likelihood ${r.likelihood}, impact ${r.impact}.`),
      complications: pad(rs.filter((r) => r.trend === "up").map((r) => `${r.title} is rising.`), "None of its risks are rising."),
      recommendations: [`Give every ${mod.label} risk rated 12 or more an owner and an open action.`, `Review the ${mod.label} risks monthly at its RAP.`],
    };
  },
  "/mos/strategy": (mod) => {
    const f = fnOf(mod.id);
    const lab = { green: "on track", amber: "watch", red: "off track" };
    const late = f.priorities.flatMap((p) => p.milestones.filter(([, , st]) => st === "late").map(([q, t]) => `${t} (${q}) is late.`));
    return {
      headline: `${f.goal}: ${f.priorities.filter((p) => p.status === "green").length} of 3 priorities on track.`,
      observations: f.priorities.map((p) => `${p.title}: ${p.kpi} target ${p.target}, ${lab[p.status]}.`),
      complications: pad([...late, ...f.priorities.filter((p) => p.status === "red").map((p) => `${p.title} is off track.`)], "No milestone is late."),
      recommendations: pad(nextSteps(mod.id).slice(0, 3), "Set the next milestones for each priority."),
    };
  },
  "/mos/strategy-execution": (mod) => {
    const ms = fnOf(mod.id).priorities.flatMap((p) => p.milestones.map(([q, t, st]) => ({ q, t, st })));
    const late = ms.filter((m) => m.st === "late");
    return {
      headline: `${ms.filter((m) => m.st === "done").length} of ${ms.length} ${mod.label} milestones done; ${late.length} late.`,
      observations: ms.filter((m) => m.st !== "done").slice(0, 3).map((m) => `${m.q}: ${m.t}.`),
      complications: pad(late.map((m) => `${m.t} slipped past ${m.q}.`), "Nothing is late."),
      recommendations: late.length ? late.map((m) => `Re-plan "${low(m.t)}" with an owner and a new date at the next RAP.`) : ["Keep the milestone dates and review them monthly."],
    };
  },
  "/mos/operating-model": (mod) => {
    const hc = HEALTH_CATS.find((c) => c.module === mod.id);
    return {
      headline: `${mod.label}'s part in the business model: ${low(ROLE[mod.id][0].replace(/\.$/, ""))}.`,
      observations: [ROLE[mod.id][0], hc && hc.now != null ? `${hc.area} health is ${hc.now}, up from ${hc.base} at the baseline.` : `${mod.label} is not scored yet.`],
      complications: [hc ? hc.why : "No health data yet."],
      recommendations: fnOf(mod.id).priorities.slice(0, 2).map((p) => p.title + "."),
    };
  },
  "/mos/kpis": (mod) => {
    const ks = kpisOf(mod.id); const off = ks.filter((k) => kpiStatus(k) === "red"); const close = ks.filter((k) => kpiStatus(k) === "amber");
    const live = KPIS.filter((k) => k.module === mod.id); const inputs = live.filter((k) => k.kind === "input").length;
    const on = ks.length - off.length - close.length;
    return {
      // Same status rules as the KPI table: on target, close (within the amber band) or off target.
      headline: `${mod.label} tracks ${ks.length} KPIs: ${on} on target, ${close.length} close, ${off.length} off target.`,
      observations: [...off, ...close].slice(0, 3).map((k) => `${k[0]}: ${show(k[2], k[1])} against ${show(k[3], k[1])}.`),
      complications: [inputs < 2 ? `Only ${inputs} input (leading) ${inputs === 1 ? "KPI" : "KPIs"} on the live board, so problems show late.` : `${inputs} input KPIs give early warning before results slip.`],
      recommendations: [inputs < 2 ? `Add a leading KPI for ${mod.label}, for example one of its strategy priorities.` : "Check every red KPI has an owner and an action.", "Set amber limits so issues show before they turn red."],
    };
  },
  "/mos/forecast": (mod) => stage("forecast", mod),
  "/mos/plan": (mod) => stage("plan", mod),
  "/mos/execute": (mod) => stage("execute", mod),
  "/mos/review": (mod) => {
    const as = ACTIONS.filter((a) => a.module === mod.id && a.status !== "done");
    const att = ATTENDANCE.find((a) => a.module === mod.id);
    const over = as.filter((a) => actionState(a) === "overdue");
    return {
      headline: `${mod.label}: ${as.length} open ${as.length === 1 ? "action" : "actions"}, ${over.length} overdue${att ? `; RAP attendance ${att.attended}%` : ""}.`,
      observations: pad(as.slice(0, 3).map((a) => `${a.text} (${a.owner}, due ${a.due}).`), "No open actions."),
      complications: pad([...as.filter((a) => a.slips > 1).map((a) => `"${a.text}" has slipped ${a.slips} times.`), ...(att && att.onTime < 90 ? [`Only ${att.onTime}% of ${mod.label} RAPs start on time.`] : [])], "Actions are closing on time."),
      recommendations: over.length ? ["Escalate overdue actions to the next tier up.", "Close actions only with evidence."] : ["Keep closing actions with evidence."],
    };
  },
  "/mos/report": (mod) => {
    const ks = kpisOf(mod.id); const on = ks.filter((k) => !offTarget(k));
    const gain = [...ks].sort((a, b) => (b[4] === "up" ? 1 : -1) * slope(b) / (Math.abs(b[3]) || 1) - (a[4] === "up" ? 1 : -1) * slope(a) / (Math.abs(a[3]) || 1))[0];
    return {
      headline: `${on.length} of ${ks.length} ${mod.label} KPIs are on target${gain ? `; the biggest gain is ${low(gain[0])}` : ""}.`,
      observations: on.length ? on.slice(0, 3).map((k) => `${k[0]} at ${show(k[2], k[1])}, target ${show(k[3], k[1])}.`) : [`No ${mod.label} KPI is on target yet.`, ...(gain ? [`${gain[0]} moved most in six months, now ${show(gain[2], gain[1])}.`] : [])],
      complications: pad(ks.filter(offTarget).slice(0, 3).map((k) => `${k[0]} at ${show(k[2], k[1])} against ${show(k[3], k[1])}.`), "Every KPI is on target."),
      recommendations: [`Send the ${mod.label} dashboard with the monthly pack.`, ...ks.filter(worsening).slice(0, 1).map((k) => `Find the cause behind ${low(k[0])} before the next review.`)],
    };
  },
  "/mos/improvement": (mod) => {
    const is = SEED_IDEAS.filter((i) => i.module === mod.id);
    if (!is.length) return { headline: `No ${mod.label} ideas in the pipeline yet.`, observations: ["Every function can raise ideas."], complications: [`${mod.label}'s KPIs that are off target have no improvement project behind them.`], recommendations: [`Run an idea session with the ${mod.label} team.`] };
    const v = is.reduce((n, i) => n + (i.value || 0), 0);
    return {
      headline: `${is.length} ${mod.label} ${is.length === 1 ? "idea" : "ideas"} worth ${money(v)} a year in the pipeline.`,
      observations: is.map((i) => `${i.id} ${i.title} (${QUADRANTS[i.cranfield].name.toLowerCase()}).`).slice(0, 3),
      complications: pad(is.filter((i) => i.gate === "g1" || i.gate === "g2").map((i) => `${i.id} is still at idea or evaluation.`).slice(0, 2), "Every idea is past evaluation."),
      recommendations: [`Rank ${mod.label}'s ideas on the Cranfield grid and start top left.`, "Name an owner and an end date for each idea in implementation."],
    };
  },
  "/mos/academy": (mod) => {
    const ppl = TRAINING.filter((t) => t.module === mod.id);
    if (!ppl.length) return { headline: `Nobody in ${mod.label} is enrolled in the MOS courses yet.`, observations: ["The MOS basics are open to everyone."], complications: [`${mod.label} cannot run good RAPs without them.`], recommendations: ["Start with Running a RAP and Writing actions that get done."] };
    const done = ppl.filter((p) => p.status.every((x) => x === "done")).length;
    return {
      headline: `${done} of ${ppl.length} ${mod.label} people have finished every MOS course.`,
      observations: ppl.map((p) => `${p.name}, ${p.role.toLowerCase()}: ${p.status.filter((x) => x === "done").length} of ${p.status.length} done.`),
      complications: pad(ppl.filter((p) => p.status.includes("none")).map((p) => `${p.name} has not started some courses.`), "Everyone has started."),
      recommendations: [`Book ${mod.label}'s outstanding courses before the next review cycle.`],
    };
  },
};

export function moduleInsight(path, mod, kpiSource = null) {
  KPI_SRC = kpiSource;
  const p = PAGE_ALIAS[path] || path;
  const f = mod && BUILD[p];
  return f ? f(mod) : null;
}
