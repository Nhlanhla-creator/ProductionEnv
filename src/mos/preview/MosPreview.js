/**
 * MOS preview: the front end of the MOS with sample data, so the pieces can be seen and
 * reviewed before they are wired to real data. Only companies an admin has switched on in
 * mos/{companyId} can open it. Nothing here saves.
 */
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { auth } from "../../firebaseConfig";
import { getMosSwitch } from "../services/mosStore";
import { COMPANY, CASCADE, SUPPORT, KPIS, TIERS, ALERTS, FUNCTIONS, MORE_KPIS, FUNCTION_MEETINGS, ALERT_FUNCTIONS } from "./sampleData";

const ALL_KPIS = [...KPIS, ...MORE_KPIS];
const kpiById = (id) => ALL_KPIS.find((k) => k.id === id);
const fnById = (id) => FUNCTIONS.find((f) => f.id === id) || FUNCTIONS[0];

export const C = {
  ink: "#3E2A24", text: "#4a352f", muted: "#8d6e63", line: "#e8ddd4", soft: "#F7F1EB", card: "#fff",
  red: "#C62828", redBg: "#FDECEA", amber: "#B26A00", amberBg: "#FFF4E0", green: "#2E7D32", greenBg: "#E8F5E9",
};
const card = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 };
const h2 = { fontSize: 16, fontWeight: 700, color: C.ink, margin: "0 0 12px" };

export const MOS_SECTIONS_NAV = [
  { path: "/mos", label: "Home" },
  { path: "/mos/plan", label: "Plan" },
  { path: "/mos/implement", label: "Implement" },
  { path: "/mos/review", label: "Review" },
  { path: "/mos/report", label: "Report" },
  { path: "/mos/health", label: "Health and risk" },
  { path: "/mos/improvement", label: "Improvement" },
  { path: "/mos/academy", label: "Academy" },
];

// What each section will hold. Shown until that section's preview screens are built.
const STEP_OF_PATH = { "/mos/plan": "plan", "/mos/implement": "implement", "/mos/review": "review", "/mos/report": "report" };

const SECTION_PLANS = {
  "/mos/plan": {
    title: "Forecast and plan",
    purpose: "Turns the contract into a year, month, week and shift plan, so every crew knows what good looks like before the shift starts.",
    screens: ["Contract baseline: scope, rates, volumes, SLAs and margin", "Annual budget and KPI targets", "Monthly and weekly plan by pit, activity and fleet", "Daily line-up: who runs which machine on which shift", "Planned maintenance windows booked into the line-up"],
  },
  "/mos/implement": {
    title: "Implement",
    purpose: "Captures what actually happened on each shift, from machines where possible and by hand where not, with a clear owner for every hour lost.",
    screens: ["Shift capture: tonnes, loads, engine and operating hours", "Time model: every shift hour tiled into productive, delays, standby and not required", "Downtime by code, with owner (contractor, client, force majeure)", "Machine status board for the shift", "Manual capture templates where there is no system"],
  },
  "/mos/review": {
    title: "Review",
    purpose: "The tiered RAP meetings: from the shift start to the board, each one reviewing results against plan and agreeing actions that are checked with evidence.",
    screens: ["Governance calendar of all tiers with the 7Ps for each meeting", "RAP pack: balanced input and output KPIs, highlights, lowlights, priorities", "Pack quality check: every red KPI has an action", "Action register: by whom, by when, revised date, status, evidence", "Escalation to the tier above when an action slips twice"],
  },
  "/mos/report": {
    title: "Report",
    purpose: "What the client, the executive team, the board and funders need to see, built from the same numbers the RAPs use.",
    screens: ["KPI dashboard with trend and status", "Downtime Pareto by code and owner", "Contract margin bridge: plan to actual", "SLA report for the client", "Monthly pack export (PDF)"],
  },
  "/mos/maintenance": {
    title: "Maintenance",
    purpose: "Keeps machines available: planned work first, backlog under control, and every breakdown traced to a cause.",
    screens: ["Work orders: request, plan, schedule, execute, close", "Backlog in crew-weeks with healthy range", "Services due by engine hours", "Planned work ratio and PM adherence", "Breakdown root cause and repeat failures"],
  },
  "/mos/health": {
    title: "Company health and risk",
    purpose: "One view of how healthy the business is, how sure we are of that, and which risks could knock it off course.",
    screens: ["Company score from indicators to areas to categories", "Coverage and confidence: how much is measured versus self-assessed", "Change since baseline", "Risk register and heat map", "Areas to watch and at risk"],
  },
  "/mos/improvement": {
    title: "Continuous improvement",
    purpose: "Ideas from anyone, tested and tracked to real savings or growth, across four tracks: opex, capex, growth and management processes.",
    screens: ["Ideas pipeline: raised, assessed, approved, in trial, proven", "Root cause analysis linked to downtime and red KPIs", "Value tracking: rand saved or earned", "Fleet and operator ranking", "Lessons shared across sites"],
  },
  "/mos/academy": {
    title: "Academy and people",
    purpose: "Builds the skills the MOS depends on and links each person's performance in the RAPs to their development.",
    screens: ["Training by role: running a RAP, writing an action, shift capture", "Input KPIs that change behaviour, per role", "Individual development plans", "Attendance and punctuality at RAPs", "Visual management for meeting-room screens"],
  },
};

const fmt = (v, unit) => {
  const n = typeof v === "number" && Math.abs(v) >= 1000 ? v.toLocaleString("en-ZA") : v;
  if (unit === "%") return `${n}%`;
  if (unit === "R/t") return `R${n}/t`;
  if (unit === "t") return `${n} t`;
  return unit ? `${n} ${unit}` : `${n}`;
};
const statusOf = (k) => {
  if (k.actual === k.plan) return "green";
  const good = k.higherIsBetter ? k.actual >= k.plan : k.actual <= k.plan;
  if (good) return "green";
  const gap = Math.abs(k.actual - k.plan) / (Math.abs(k.plan) || 1);
  return gap > 0.05 || k.plan === 0 ? "red" : "amber";
};
const tone = (s) => (s === "red" ? [C.red, C.redBg] : s === "amber" ? [C.amber, C.amberBg] : [C.green, C.greenBg]);

export function PreviewBanner() {
  return (
    <div style={{ background: C.amberBg, border: `1px solid #F3D19C`, color: "#7A4B00", borderRadius: 8, padding: "8px 14px", fontSize: 13, marginBottom: 16 }}>
      <strong>Preview — sample data.</strong> These screens show how the MOS will look and fit together. Nothing here is saved yet.
    </div>
  );
}

function Pills({ items, active, onPick, label }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      {label && <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginRight: 4, minWidth: 64 }}>{label}</span>}
      {items.map((it) => {
        const on = it.id === active;
        return (
          <button key={it.id} onClick={() => onPick(it.id)} style={{
            padding: "6px 13px", borderRadius: 20, border: `1px solid ${on ? C.ink : C.line}`, cursor: "pointer",
            background: on ? C.ink : "#fff", color: on ? "#fff" : C.text, fontSize: 13, fontWeight: 600,
          }}>{it.label}</button>
        );
      })}
    </div>
  );
}

function KpiTile({ k }) {
  if (!k) return null;
  const [fg, bg] = tone(statusOf(k));
  return (
    <div style={{ border: `1px solid ${C.line}`, borderLeft: `4px solid ${fg}`, borderRadius: 8, padding: 10, background: bg }}>
      <div style={{ fontSize: 11, color: C.muted, display: "flex", justifyContent: "space-between", gap: 6 }}>
        <span>{k.label}</span>
        <span title={k.kind === "input" ? "Input (leading) KPI" : "Output (lagging) KPI"} style={{ fontWeight: 700 }}>{k.kind === "input" ? "IN" : "OUT"}</span>
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color: C.ink }}>{fmt(k.actual, k.unit)}</div>
      <div style={{ fontSize: 11, color: C.text }}>Plan {fmt(k.plan, k.unit)}</div>
    </div>
  );
}

function Alerts({ list }) {
  if (!list.length) return <div style={{ fontSize: 13, color: C.muted }}>Nothing needs attention.</div>;
  return list.map((a, i) => {
    const [fg, bg] = tone(a.level);
    return (
      <div key={i} style={{ background: bg, borderLeft: `4px solid ${fg}`, borderRadius: 6, padding: "8px 10px", marginBottom: 8, fontSize: 13, color: C.text }}>
        {a.text}<div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{a.where}</div>
      </div>
    );
  });
}

function MeetingsTable({ rows, go }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, color: C.text }}>
        <thead>
          <tr style={{ textAlign: "left", color: C.muted, fontSize: 11, textTransform: "uppercase" }}>
            {["Tier", "Meeting", "When", "Chair", "Next"].map((h) => <th key={h} style={{ padding: "6px 8px" }}>{h}</th>)}
            <th style={{ padding: "6px 8px", textAlign: "right" }}>Open actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={i} onClick={() => go("/mos/review")} style={{ borderTop: `1px solid ${C.line}`, cursor: "pointer" }}>
              <td style={{ padding: 8 }}><span style={{ background: C.ink, color: "#fff", borderRadius: 12, padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>T{t.tier}</span></td>
              <td style={{ padding: 8, fontWeight: 600 }}>{t.name}</td>
              <td style={{ padding: 8 }}>{t.cadence}</td>
              <td style={{ padding: 8 }}>{t.chair}</td>
              <td style={{ padding: 8 }}>{t.next}</td>
              <td style={{ padding: 8, textAlign: "right", fontWeight: 700 }}>{t.open}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MODULES = FUNCTIONS.filter((f) => f.id !== "integrated");
const alertsFor = (fnId) => ALERTS.filter((_, i) => fnId === "integrated" || (ALERT_FUNCTIONS[i] || []).includes(fnId));
const meetingsFor = (fn) => [
  ...TIERS.filter((t) => fn.tiers.includes(t.tier)),
  ...(FUNCTION_MEETINGS[fn.id] || []),
].sort((a, b) => a.tier - b.tier);

/** Whole company: the ERP modules joined by the MOS. */
function IntegratedHome({ go, pickModule }) {
  const handoffs = MODULES.flatMap((m) => m.gives.map(([to, what]) => ({ from: m.label, to, what })));
  return (
    <>
      <div style={{ ...card, marginBottom: 16 }}>
        <h2 style={h2}>The MOS: one operating rhythm for every module</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: 10 }}>
          {CASCADE.map((col, i) => (
            <button key={col.id} onClick={() => go(col.route)} style={{
              textAlign: "left", cursor: "pointer", border: `1px solid ${C.line}`, borderTop: `4px solid ${col.tone}`,
              borderRadius: 8, background: C.soft, padding: 12,
            }}>
              <div style={{ fontSize: 11, color: C.muted, fontWeight: 700 }}>STEP {i + 1}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: col.tone, margin: "2px 0 4px" }}>{col.title}</div>
              <div style={{ fontSize: 12, color: C.text, fontStyle: "italic", marginBottom: 8 }}>{col.question}</div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: C.text, lineHeight: 1.6 }}>
                {col.items.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: C.muted, marginTop: 10 }}>
          Every module follows the same five steps. Review closes the loop: what the RAPs learn changes the next plan.
        </div>
      </div>

      <div style={{ ...card, marginBottom: 16 }}>
        <h2 style={h2}>ERP modules joined by the MOS</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {MODULES.map((m) => {
            const head = kpiById(m.kpis[0]); const [fg] = tone(statusOf(head));
            const open = meetingsFor(m).reduce((n, t) => n + t.open, 0);
            return (
              <button key={m.id} onClick={() => pickModule(m.id)} style={{ textAlign: "left", cursor: "pointer", border: `1px solid ${C.line}`, borderLeft: `4px solid ${fg}`, borderRadius: 8, background: "#fff", padding: 12 }}>
                <div style={{ fontWeight: 700, color: C.ink }}>{m.label}</div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>{m.lead}</div>
                <div style={{ fontSize: 12, color: C.text }}>{head.label}: <strong>{fmt(head.actual, head.unit)}</strong> (plan {fmt(head.plan, head.unit)})</div>
                <div style={{ fontSize: 12, color: C.text }}>Open actions: <strong>{open}</strong> · Feeds {m.gives.length} modules</div>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 16, marginBottom: 16 }}>
        <div style={card}>
          <h2 style={h2}>Company KPIs · {COMPANY.week}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            {KPIS.map((k) => <KpiTile key={k.id} k={k} />)}
          </div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>IN = input (leading) KPIs the team controls today. OUT = output (lagging) results. Each RAP pack keeps the two in balance.</div>
        </div>
        <div style={card}><h2 style={h2}>Needs attention</h2><Alerts list={alertsFor("integrated")} /></div>
      </div>

      <div style={{ ...card, marginBottom: 16 }}>
        <h2 style={h2}>How the modules hand over to each other</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, color: C.text }}>
            <thead><tr style={{ textAlign: "left", color: C.muted, fontSize: 11, textTransform: "uppercase" }}>
              <th style={{ padding: "6px 8px" }}>From</th><th style={{ padding: "6px 8px" }}>To</th><th style={{ padding: "6px 8px" }}>What</th>
            </tr></thead>
            <tbody>
              {handoffs.map((h, i) => (
                <tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td style={{ padding: 8, fontWeight: 600 }}>{h.from}</td><td style={{ padding: 8, fontWeight: 600 }}>{h.to === "Integrated" ? "Whole company" : h.to}</td><td style={{ padding: 8 }}>{h.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>Each hand-over has an owner and a time. When one is late, it shows as an alert in both modules.</div>
      </div>

      <div style={{ ...card, marginBottom: 16 }}>
        <h2 style={h2}>Tiered RAPs</h2>
        <MeetingsTable rows={TIERS} go={go} />
        <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>Module meetings feed these tiers. Results and actions move up a tier when they need more authority or money, or slip twice.</div>
      </div>

      <div style={card}>
        <h2 style={h2}>Running across all modules</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {SUPPORT.filter((x) => x.id !== "maintenance").map((x) => (
            <button key={x.id} onClick={() => go(x.route)} style={{ textAlign: "left", cursor: "pointer", border: `1px solid ${C.line}`, borderRadius: 8, background: C.soft, padding: 12 }}>
              <div style={{ fontWeight: 700, color: C.ink, marginBottom: 4 }}>{x.title}</div>
              <div style={{ fontSize: 12, color: C.text }}>{x.text}</div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** One module: that function's own MOS, and how it connects to the others. */
function ModuleHome({ fn, go, pickModule }) {
  return (
    <>
      <div style={{ ...card, marginBottom: 16, borderLeft: `4px solid ${C.ink}` }}>
        <div style={{ fontSize: 12, color: C.muted }}>{fn.lead}</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: C.ink, margin: "2px 0 6px" }}>{fn.label} MOS</div>
        <div style={{ fontSize: 14, color: C.text }}>{fn.focus}</div>
      </div>

      <div style={{ ...card, marginBottom: 16 }}>
        <h2 style={h2}>{fn.label} through the five steps</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: 10 }}>
          {CASCADE.map((col) => (
            <button key={col.id} onClick={() => go(col.route)} style={{ textAlign: "left", cursor: "pointer", border: `1px solid ${C.line}`, borderTop: `4px solid ${col.tone}`, borderRadius: 8, background: C.soft, padding: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: col.tone, marginBottom: 6 }}>{col.title}</div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: C.text, lineHeight: 1.6 }}>
                {(fn.cascade[col.id] || []).map((t) => <li key={t}>{t}</li>)}
              </ul>
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 16, marginBottom: 16 }}>
        <div style={card}>
          <h2 style={h2}>{fn.label} KPIs</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            {fn.kpis.map((id) => <KpiTile key={id} k={kpiById(id)} />)}
          </div>
        </div>
        <div style={card}><h2 style={h2}>Needs attention</h2><Alerts list={alertsFor(fn.id)} /></div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        {[["Receives from", fn.receives], ["Gives to", fn.gives]].map(([title, rows]) => (
          <div key={title} style={card}>
            <h2 style={h2}>{title}</h2>
            {rows.map(([who, what], i) => {
              const target = FUNCTIONS.find((f) => f.label.startsWith(who));
              return (
                <div key={i} style={{ borderTop: i ? `1px solid ${C.line}` : "none", padding: "8px 0", fontSize: 13, color: C.text }}>
                  {target && target.id !== "integrated"
                    ? <button onClick={() => pickModule(target.id)} style={{ background: "none", border: "none", padding: 0, color: "#1E5A8A", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>{who}</button>
                    : <strong>{who === "Integrated" ? "Whole company" : who}</strong>}
                  <div>{what}</div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div style={card}>
        <h2 style={h2}>{fn.label} meetings</h2>
        <MeetingsTable rows={meetingsFor(fn)} go={go} />
      </div>
    </>
  );
}

function Planned({ plan, fn, step }) {
  const items = fn.id !== "integrated" && step ? fn.cascade[step] || [] : [];
  return (
    <div style={card}>
      <h2 style={h2}>{plan.title}{fn.id !== "integrated" ? ` · ${fn.label}` : ""}</h2>
      <p style={{ fontSize: 14, color: C.text, marginTop: 0 }}>{plan.purpose}</p>
      {items.length > 0 && (
        <>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", margin: "14px 0 6px" }}>What {fn.label} does here</div>
          <ul style={{ margin: 0, paddingLeft: 20, color: C.text, fontSize: 14, lineHeight: 1.8 }}>{items.map((x) => <li key={x}>{x}</li>)}</ul>
        </>
      )}
      <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", margin: "14px 0 6px" }}>Screens in this step</div>
      <ol style={{ margin: 0, paddingLeft: 20, color: C.text, fontSize: 14, lineHeight: 1.8 }}>
        {plan.screens.map((x) => <li key={x}>{x}</li>)}
      </ol>
      <div style={{ marginTop: 14, fontSize: 12, color: C.muted }}>These screens arrive in the next preview releases, filled with Ocean Blue Mine sample data.</div>
    </div>
  );
}

export default function MosPreview() {
  const location = useLocation();
  const navigate = useNavigate();
  const [access, setAccess] = useState({ loading: true, on: false, pilot: null });

  useEffect(() => {
    let alive = true;
    const unsub = auth.onAuthStateChanged(async (u) => {
      const sw = u ? await getMosSwitch(u.uid) : { enabled: false };
      if (alive) setAccess({ loading: false, on: sw.enabled, pilot: sw.pilot });
    });
    return () => { alive = false; unsub(); };
  }, []);

  const path = location.pathname.replace(/\/+$/, "") || "/mos";
  const moduleId = new URLSearchParams(location.search).get("module") || "integrated";
  const fn = fnById(moduleId);
  const go = (p, m = moduleId) => { navigate(m && m !== "integrated" ? `${p}?module=${m}` : p); window.scrollTo(0, 0); };
  const pickModule = (m) => go(path, m);

  const wrap = { padding: "8px 4px 40px", color: C.text, maxWidth: 1280, margin: "0 auto" };
  if (access.loading) return <div style={wrap}>Loading…</div>;
  if (!access.on) {
    return (
      <div style={wrap}>
        <div style={card}>
          <h2 style={h2}>MOS</h2>
          <p style={{ margin: 0 }}>The MOS is available to pilot companies first. Contact BIG Marketplace to join the pilot.</p>
        </div>
      </div>
    );
  }

  const step = STEP_OF_PATH[path];
  const plan = SECTION_PLANS[path];
  return (
    <div style={wrap}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
        <div>
          <h1 style={{ color: C.ink, fontSize: 28, fontWeight: 700, margin: 0 }}>MOS</h1>
          <div style={{ color: C.muted, fontSize: 14, marginTop: 4 }}>
            The operating system that joins every part of the business · {access.pilot || COMPANY.name}
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.muted, textAlign: "right" }}>{COMPANY.site}<br />{COMPANY.shifts.join(" · ")}</div>
      </div>
      <PreviewBanner />
      <div style={{ ...card, padding: 12, marginBottom: 16, display: "grid", gap: 10 }}>
        <Pills label="View" items={FUNCTIONS} active={fn.id} onPick={pickModule} />
        <Pills label="Step" items={MOS_SECTIONS_NAV.map((x) => ({ id: x.path, label: x.label }))} active={path} onPick={(p) => go(p)} />
      </div>
      {path === "/mos" || !plan
        ? (fn.id === "integrated" ? <IntegratedHome go={go} pickModule={pickModule} /> : <ModuleHome fn={fn} go={go} pickModule={pickModule} />)
        : <Planned plan={plan} fn={fn} step={step} />}
    </div>
  );
}
