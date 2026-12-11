/**
 * Growth Suite preview (the MOS-first ERP): the front end with sample data, so the pieces can be seen and reviewed
 * before they are wired to real data. Only companies an admin has switched on in
 * mos/{companyId} can open it. Nothing here saves.
 *
 * Navigation has two parts:
 *  - Bucket and page (what): Strategy, Health and risk, MOS (forecast to report),
 *    Continuous improvement, Academy.
 *  - View (who): the whole company or one ERP module, kept in ?module=.
 */
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LayoutGrid, ChevronRight, Sparkles, Search, Settings, Target, TrendingUp, CalendarDays, Play, BarChart3, ListChecks, MapPin } from "lucide-react";
import { auth } from "../../firebaseConfig";
import { getMosSwitch } from "../services/mosStore";
import { T, Icon, PitIllustration } from "./ui";
import { COMPANY, MODULES, moduleById, BUCKETS, bucketOfPath, PAGE_ALIAS } from "./data";
import { useScopes } from "./scopes";
import { companyKpis } from "./report";
import { fxRate } from "./sectorSetup";
import { ScopeContext } from "./drill";
import { PAGES } from "./pages";
import { SetupArea, SETUP_PATHS, SetupProvider, useSetup } from "./setup";
import { rememberMosPage } from "./MosReturnBar";
import { ActionsProvider, AddActionButton } from "./actions";
import { InsightPanel } from "./insights";
import { moduleInsight } from "./insightsByModule";
import { StrategyProvider } from "./strategy";

// Example questions follow the page and the function in view, so people can see where they are.
const ASK = {
  "/mos": ["What has changed most since the baseline?", "Which function is furthest behind its goals?", "What should the board focus on this month?"],
  "/mos/diagnostic": ["What went wrong in Engineering, and what do we do?", "Which findings are still in draft?", "Where is our BIG Score evidence weakest?"],
  "/mos/health": ["Why is fleet health still below 75?", "Which areas fell since last quarter?", "How do we compare with other contract miners?"],
  "/mos/fundability": ["Which funding can we get today, and how much?", "What stops us getting a bank loan?", "What would make us ready for equity?"],
  "/mos/passport": ["Which passport documents expire next?", "What do we need to supply a mining major?", "Which items are only self-declared?"],
  "/mos/risk": ["Which risks are rising, and who owns them?", "Which high risks have no open action?", "What happens to margin if coal demand drops 10%?"],
  "/mos/strategy": ["Which company goals are off track for 2027?", "Does every function's priority serve a company goal?", "Which functions still need their strategy pushed?"],
  "/mos/operating-model": ["What tonnage do we need to break even?", "Which client or supplier are we most dependent on?", "What would a second client do to our cost per tonne?"],
  "/mos/strategy-execution": ["Which milestones are late, and who owns them?", "What must happen in Q1 2027 to stay on track?", "Which priorities have no KPI yet?"],
  "/mos/forecast": ["Will we deliver the 2027 contract volume?", "Where are we short of capacity next quarter?", "What if the client asks for 10% more tonnes?"],
  "/mos/plan": ["Is next week's plan possible with the fleet we have?", "Which shifts are short of operators?", "Which services clash with the plan?"],
  "/mos/execute": ["Why are tonnes behind plan this week?", "Which machines cost us the most hours this month?", "How did night shift compare with day shift?"],
  "/mos/kpis": ["Which KPIs have no target yet?", "Are our input and output KPIs balanced?", "Which KPIs come from the strategy?"],
  "/mos/review": ["Which actions have slipped twice?", "What will the board want to know on 21 January?", "Which red KPIs have no action?"],
  "/mos/report": ["How did margin compare with last year?", "Which KPIs got worse this month?", "Draft the monthly client report for me."],
  "/mos/improvement": ["Which ideas will pay back fastest?", "How much benefit have we banked this year?", "Which ideas are stuck at a gate?"],
  "/mos/academy": ["Who is overdue on MOS training?", "Which course would close our biggest skills gap?", "Are supervisors ready to chair RAPs?"],
};
const ASK_FOR_MODULE = {
  overview: (n) => [`How has ${n} improved since the baseline?`, `What is ${n}'s biggest risk right now?`],
  strategy: (n) => [`Are ${n}'s three priorities on track?`, `Which ${n} milestones are due this quarter?`],
  "/mos/forecast": (n) => [`What does ${n} need for next quarter's forecast?`, `Where will ${n} be short of capacity?`],
  "/mos/plan": (n) => [`Is ${n} ready for next week's plan?`, `What could stop ${n} delivering the plan?`],
  "/mos/execute": (n, shifts) => [`What is holding ${n} back this week?`, shifts ? `How did ${n} do on each shift?` : `What is overdue in ${n}, and who has it?`],
  "/mos/review": (n) => [`Which ${n} actions are overdue?`, `What should ${n} raise at the next RAP?`],
  "/mos/report": (n) => [`How did ${n} do this month against plan?`, `Which ${n} KPIs moved most?`],
  improvement: (n) => [`Which ${n} ideas are worth the most?`, `Where can ${n} save money next?`],
  academy: (n) => [`Who in ${n} needs training next?`, `Which ${n} skills are we short of?`],
};
function examplesFor(path, mod) {
  const p = PAGE_ALIAS[path] || path;
  const base = ASK[p] || ["What is still missing from setup?", "Which data feeds are still manual?", "Who still needs access?"];
  if (!mod) return base;
  const b = bucketOfPath(p);
  const f = ASK_FOR_MODULE[p] || (b && ASK_FOR_MODULE[b.id]);
  const name = mod.short || mod.label;
  // Functions that do not run the fleet or shifts get no tonnes or shift prompts.
  const ops = ["production", "engineering", "safety", "people", "supply"].includes(mod.id);
  return f ? [...f(name, ops), ...(ops ? [base[0]] : [])] : base;
}

function AskBar({ path, mod, light = false }) {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(false);
  const examples = examplesFor(path, mod);
  return (
    <div style={{ position: "relative", marginTop: light ? 0 : 16, maxWidth: 680 }}>
      <form onSubmit={(e) => { e.preventDefault(); setShown(true); }} style={{ display: "flex", alignItems: "center", gap: 10, background: light ? "#fff" : "rgba(255,255,255,0.1)", border: light ? `1px solid ${T.line}` : "1px solid rgba(255,255,255,0.22)", borderRadius: 12, padding: "8px 12px" }}>
        <Sparkles size={17} color={T.hivis} aria-hidden="true" />
        <label htmlFor="mos-ask" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Ask Growth Suite</label>
        <input id="mos-ask" value={q} onChange={(e) => { setQ(e.target.value); setShown(false); }} placeholder={`Ask Growth Suite: ${examples[0]}`}
          style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: light ? T.ink : "#fff", fontSize: 14 }} />
        <button type="submit" aria-label="Ask" style={{ border: "none", background: T.hivis, color: T.ink, borderRadius: 8, padding: "5px 10px", cursor: "pointer", display: "inline-flex" }}><Search size={15} aria-hidden="true" /></button>
      </form>
      <div style={{ display: "flex", flexWrap: "nowrap", gap: 6, marginTop: 8, overflowX: "auto", scrollbarWidth: "none", width: "max-content", maxWidth: "calc(100vw - 120px)" }}>
        <span style={{ fontSize: 12, color: light ? T.muted : "#A1887F", alignSelf: "center", flexShrink: 0 }}>Try</span>
        {examples.map((x) => (
          <button key={x} type="button" onClick={() => { setQ(x); setShown(true); }} style={{ flexShrink: 0, whiteSpace: "nowrap", border: "none", background: "transparent", color: light ? T.body : "#D7CCC8", borderRadius: 999, padding: "3px 8px", fontSize: 12, cursor: "pointer", textDecoration: "underline", textDecorationColor: "rgba(215,204,200,0.35)", textUnderlineOffset: 3 }}>{x}</button>
        ))}
      </div>
      {shown && (
        <div style={{ marginTop: 8, background: "#fff", color: T.body, borderRadius: 12, padding: "12px 14px", fontSize: 13, lineHeight: 1.5, boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}>
          <strong style={{ color: T.ink }}>{q || examples[0]}</strong>
          <div style={{ marginTop: 4 }}>In the live Growth Suite the answer comes from your own goals, RAPs, KPIs, downtime and actions, with links to the numbers behind it. This preview does not answer questions yet.</div>
        </div>
      )}
    </div>
  );
}

function Header({ pilot, mod, pickModule, path, scope, setScope, setup, scopes, sc }) {
  const { structure, fnModes, fnApplies } = useSetup();
  return (
    <header style={{ position: "relative", overflow: "hidden", borderRadius: 16, background: `linear-gradient(135deg, ${T.shale} 0%, ${T.shale2} 100%)`, color: "#fff", padding: "22px 24px 18px", marginBottom: 14 }}>
      <div style={{ position: "absolute", right: 0, top: 30, width: "40%", maxWidth: 460, opacity: 0.35, pointerEvents: "none" }}><PitIllustration /></div>
      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: T.hivis, display: "grid", placeItems: "center" }}><Icon name="gauge" size={21} color={T.ink} /></span>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: -0.4 }}>Growth Suite</h1>
          </div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#EFEBE9", marginTop: 10 }}>{pilot || COMPANY.name}, {COMPANY.site}</div>
          <div style={{ fontSize: 12, color: "#A1887F", marginTop: 3 }}>{COMPANY.week}. {COMPANY.shifts}.</div>
        </div>
        <div style={{ fontSize: 11, color: "#D7CCC8", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 999, padding: "4px 10px", fontWeight: 600, alignSelf: "flex-start" }}>
          Preview with sample data. Nothing saves yet.
        </div>
      </div>
      <AskBar key={path + (mod ? mod.id : "")} path={path} mod={mod} />
      <div style={{ position: "relative", margin: "20px -24px -18px", padding: "14px 24px 16px", background: "rgba(0,0,0,0.24)", borderTop: "1px solid rgba(255,255,255,0.08)", display: "grid", gap: 12 }}>
        {structure !== "single" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <label htmlFor="mos-where" style={{ fontSize: 12, fontWeight: 600, color: "#A1887F", width: 64 }}>Site</label>
            <select id="mos-where" value={sc.id} onChange={(e) => setScope(e.target.value)} style={{ background: sc.id === "all" ? "rgba(255,255,255,0.1)" : sc.color, color: "#fff", border: `1px solid ${sc.id === "all" ? "rgba(255,255,255,0.25)" : "#fff"}`, borderRadius: 9, padding: "6px 10px", fontSize: 13, fontWeight: 700 }}>
              {[[null, "Where"], ["shared", "Sites shared between divisions"], ["country", "By country"], ["region", "By province or region"], ["service", "One service, everywhere"]].map(([kind, title]) => {
                const list = scopes.filter((x) => (x.kind || null) === kind);
                const opts = list.map((x) => <option key={x.id} value={x.id} style={{ color: "#fff", background: x.color, fontWeight: 700 }}>{x.site ? `\u00a0\u00a0\u00a0${x.short}` : x.label}</option>);
                return !list.length ? null : kind ? <optgroup key={kind} label={title}>{opts}</optgroup> : opts;
              })}
            </select>
            <span style={{ display: "flex", gap: 5, alignItems: "center" }} aria-label="Site colours">
              {scopes.filter((x) => !x.kind).map((x) => <button key={x.id} title={x.label} aria-label={`Show ${x.label}`} onClick={() => setScope(x.id)} style={{ width: x.site ? 12 : 16, height: x.site ? 12 : 16, borderRadius: 8, background: x.color, border: sc.id === x.id ? "2px solid #fff" : "2px solid rgba(255,255,255,0.2)", cursor: "pointer", padding: 0 }} />)}
            </span>
          </div>
        )}
        {setup ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#A1887F", width: 64, flexShrink: 0 }}>Function</span>
            <span style={{ fontSize: 13, color: "#D7CCC8" }}>Setup is for the whole company. Each function's own settings (KPIs, plans, capture) live in its MOS pages.</span>
          </div>
        ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "#A1887F", width: 64, flexShrink: 0 }}>Function</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="tablist" aria-label="Function">
            <ViewChip active={!mod} onClick={() => pickModule(null)} label="Whole company" iconEl={<LayoutGrid size={14} aria-hidden="true" />} />
            {MODULES.map((m) => {
              const off = sc.division && fnModes[m.id] === "division" && fnApplies[m.id] && fnApplies[m.id][sc.division] === false;
              return <ViewChip key={m.id} active={mod?.id === m.id} onClick={() => !off && pickModule(m.id)} label={`${m.short || m.label}${sc.division && fnModes[m.id] === "shared" ? " (group)" : ""}`} iconEl={<Icon name={m.icon} size={14} />} dot={m.color} disabled={off} />;
            })}
          </div>
        </div>
        )}
      </div>
    </header>
  );
}

function ViewChip({ active, onClick, label, iconEl, dot, disabled }) {
  return (
    <button role="tab" aria-selected={active} aria-disabled={disabled || undefined} title={disabled ? "This division does not run this function" : undefined} onClick={onClick} style={{ opacity: disabled ? 0.35 : 1,
      display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 13, fontWeight: 600,
      borderRadius: 999, padding: "6px 12px", border: `1px solid ${active ? "#fff" : "rgba(255,255,255,0.22)"}`,
      background: active ? "#fff" : "rgba(255,255,255,0.08)", color: active ? T.ink : "#EEEEEE",
    }}>
      <span style={{ color: active && dot ? dot : "inherit", display: "inline-flex" }}>{iconEl}</span>{label}
    </button>
  );
}

function BucketBar({ path, go }) {
  const current = bucketOfPath(path);
  // The Academy is a Growth tool (learning), so it is reached from Growth tools, not as a Growth Suite step.
  const steps = BUCKETS.filter((b) => b.id !== "overview" && b.id !== "academy");
  const STEP_COLORS = { setup: "#546E7A", overview: "#2A8077", strategy: "#B0683A", mos: "#2F7A8C", improvement: "#5F8A64", academy: "#7E4F7A" };
  const tile = (on, iconEl, label, step, onClick, key) => (
    <button key={key} onClick={onClick} aria-current={on ? "page" : undefined} style={{
      position: "relative", display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer",
      background: on ? "#fff" : "transparent", border: `1px solid ${on ? T.line : "transparent"}`, borderRadius: 12, padding: "10px 12px",
      boxShadow: on ? "0 1px 3px rgba(28,28,28,0.08)" : "none",
    }}>
      <span style={{ width: 34, height: 34, borderRadius: 9, flexShrink: 0, display: "grid", placeItems: "center", background: on ? STEP_COLORS[key] : `${STEP_COLORS[key]}22` }}>{iconEl(on, STEP_COLORS[key])}</span>
      <span style={{ minWidth: 0 }}>
        {step && <span style={{ display: "block", fontSize: 11, color: T.muted }}>{step}</span>}
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: T.ink, lineHeight: 1.2 }}>{label}</span>
      </span>
      {on && <span style={{ position: "absolute", left: 12, right: 12, bottom: -1, height: 3, borderRadius: 3, background: STEP_COLORS[key] }} />}
    </button>
  );
  return (
    <nav aria-label="Growth Suite sections" style={{ display: "grid", gridTemplateColumns: `minmax(120px, 0.8fr) minmax(130px, 0.9fr) repeat(${steps.length}, minmax(150px, 1fr))`, gap: 8, overflowX: "auto", marginBottom: 12 }}>
      {tile(current?.id === "setup", (on, c) => <Settings size={18} color={on ? "#fff" : c} aria-hidden="true" />, "Setup", "Start here", () => go("/mos/setup"), "setup")}
      {tile(current?.id === "overview", (on, c) => <LayoutGrid size={18} color={on ? "#fff" : c} aria-hidden="true" />, "Overview", "Where we stand", () => go("/mos"), "overview")}
      {steps.map((b, i) => tile(current?.id === b.id, (on, c) => <Icon name={b.icon} size={18} color={on ? "#fff" : c} />, b.label, `Step ${i + 1}`, () => go(b.pages[0].path), b.id))}
    </nav>
  );
}

function PageTabs({ path, go }) {
  const b = bucketOfPath(path);
  if (!b || b.pages.length < 2) return null;
  const here = PAGE_ALIAS[path] || path;
  const isMos = b.id === "mos";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap", margin: "0 0 16px", padding: 4, background: "#F2F2F2", borderRadius: 12, width: "fit-content", maxWidth: "100%" }}>
      {b.pages.map((p, i) => {
        const on = p.path === here;
        return (
          <React.Fragment key={p.path}>
            <button onClick={() => go(p.path)} aria-current={on ? "page" : undefined} style={{
              border: "none", cursor: "pointer", borderRadius: 9, padding: "7px 14px", fontSize: 13, fontWeight: 600,
              background: on ? "#fff" : "transparent", color: on ? T.ink : T.body, boxShadow: on ? "0 1px 2px rgba(62,39,35,0.08)" : "none",
            }}>{p.label}</button>
            {isMos && i < b.pages.length - 1 && <ChevronRight size={14} color={T.muted} aria-hidden="true" />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default function MosPreview() {
  const location = useLocation();
  const navigate = useNavigate();
  const [access, setAccess] = useState({ loading: true, on: false, pilot: null });
  const [scope, setScope] = useState("all");

  useEffect(() => {
    let alive = true;
    const unsub = auth.onAuthStateChanged(async (u) => {
      const sw = u ? await getMosSwitch(u.uid) : { enabled: false };
      if (alive) setAccess({ loading: false, on: sw.enabled, pilot: sw.pilot });
    });
    return () => { alive = false; unsub(); };
  }, []);

  const rawPath = location.pathname.replace(/\/+$/, "") || "/mos";
  const isSetup = SETUP_PATHS.includes(rawPath);
  const path = PAGES[rawPath] || isSetup ? rawPath : "/mos";
  const mod = moduleById(new URLSearchParams(location.search).get("module"));

  // go(page) keeps the current module; go(page, id) switches module; external opens a Growth Suite screen.
  const go = (p, moduleId, external = false) => {
    if (external) {
      const here = bucketOfPath(path)?.pages.find((x) => x.path === (PAGE_ALIAS[path] || path))?.label || "the overview";
      rememberMosPage(`${location.pathname}${location.search}`, here);
    }
    const m = external ? null : moduleId === undefined ? mod?.id : moduleId;
    navigate(m ? `${p}?module=${m}` : p);
    window.scrollTo(0, 0);
  };
  const pickModule = (id) => go(path, id);

  const frame = { maxWidth: 1320, margin: "0 auto", color: T.body, background: T.canvas, borderRadius: 18 };
  if (access.loading) return <div style={{ ...frame, padding: 24 }}>Loading Growth Suite…</div>;
  if (!access.on) {
    return (
      <div style={{ ...frame, padding: 24 }}>
        <h1 style={{ color: T.ink, fontSize: 24, margin: "0 0 8px" }}>Growth Suite</h1>
        <p style={{ margin: 0 }}>The new Growth Suite is open to pilot companies first. Contact BIG Marketplace to join the pilot.</p>
      </div>
    );
  }

  const Page = PAGES[path] || PAGES["/mos"];
  const bucket = bucketOfPath(path);
  const pageLabel = bucket?.pages.find((x) => x.path === (PAGE_ALIAS[path] || path))?.label || "Overview";
  const moduleHome = path === "/mos" && mod;
  return (
    <ActionsProvider>
    <StrategyProvider>
    <SetupProvider>
    <Shell {...{ access, mod, path, isSetup, go, pickModule, Page, bucket, pageLabel, moduleHome, frame, scope, setScope }} />
    </SetupProvider>
    </StrategyProvider>
    </ActionsProvider>
  );
}

/**
 * Proposed compact layout, shown on one page first (Finance, Execute) so it can be judged before it goes everywhere.
 * One sticky bar holds the company, Where, function, period and the stage tabs; the AI prompts open from a button.
 */
// An icon on every stage so none of them is missed.
const STAGE_ICONS = { "/mos/kpis": Target, "/mos/forecast": TrendingUp, "/mos/plan": CalendarDays, "/mos/execute": Play, "/mos/report": BarChart3, "/mos/review": ListChecks };
function CompactBar({ mod, path, go, pickModule, scopes, scope, setScope, pilot, bucket, pageLabel }) {
  const [ask, setAsk] = useState(false);
  const sel = { border: "1px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.10)", color: "#fff", borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit" };
  const here = PAGE_ALIAS[path] || path;
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 50, marginBottom: 12 }}>
      <header style={{ background: T.shale, color: "#fff", borderRadius: 12, padding: "10px 14px", display: "grid", gap: 8, boxShadow: "0 2px 6px rgba(0,0,0,0.18)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 16 }}>Growth Suite</strong>
          <span style={{ fontSize: 12, color: "#D7CCC8" }}>{pilot || COMPANY.name} · {COMPANY.week.split(",")[0]}</span>
          <span style={{ flex: 1 }} />
          <label style={{ fontSize: 12, color: "#D7CCC8", display: "inline-flex", gap: 6, alignItems: "center" }}><MapPin size={15} color="#FFCCBC" aria-hidden="true" />Where <select aria-label="Where" value={scope} onChange={(e) => setScope(e.target.value)} style={sel}>{scopes.map((x) => <option key={x.id} value={x.id} style={{ color: T.ink }}>{x.label}</option>)}</select></label>
          <label style={{ fontSize: 12, color: "#D7CCC8", display: "inline-flex", gap: 6, alignItems: "center" }}><LayoutGrid size={15} color="#FFCCBC" aria-hidden="true" />Function <select aria-label="Function" value={mod ? mod.id : ""} onChange={(e) => pickModule(e.target.value || null)} style={sel}><option value="" style={{ color: T.ink }}>Whole company</option>{MODULES.map((m) => <option key={m.id} value={m.id} style={{ color: T.ink }}>{m.label}</option>)}</select></label>
          <button onClick={() => setAsk(!ask)} aria-expanded={ask} style={{ border: "none", background: ask ? "#fff" : "#FFCCBC", color: T.ink, borderRadius: 999, padding: "6px 12px", fontSize: 13, fontWeight: 800, cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}><Sparkles size={15} color={T.ink} aria-hidden="true" /> {ask ? "Close" : "Ask Growth Suite"}</button>
          <AddActionButton source={pageLabel} module={mod?.id} />
        </div>
        <nav aria-label="MOS stages" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {bucket.pages.map((pg) => { const on = pg.path === here; const I = STAGE_ICONS[pg.path] || ChevronRight; return <button key={pg.path} onClick={() => go(pg.path)} aria-current={on ? "page" : undefined} style={{ border: on ? "none" : "1px solid rgba(255,255,255,0.18)", background: on ? "#fff" : "rgba(255,255,255,0.06)", color: on ? T.ink : "#EFEBE9", borderRadius: 9, padding: "6px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", display: "inline-flex", gap: 7, alignItems: "center" }}><I size={16} color={on ? T.shale : "#FFCCBC"} aria-hidden="true" />{pg.label}</button>; })}
        </nav>
      </header>
      {ask && <div style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, marginTop: 6, boxShadow: "0 4px 12px rgba(0,0,0,0.10)" }}><AskBar path={path} mod={mod} light /></div>}
    </div>
  );
}

/** Everything inside the providers, so the Where options can follow Setup. */
function Shell({ access, mod, path, isSetup, go, pickModule, Page, bucket, pageLabel, moduleHome, frame, scope, setScope }) {
  const scopes = useScopes();
  const setupCtx = useSetup();
  const sc = scopes.find((x) => x.id === scope) || scopes[0];
  // The sample page for the proposed layout; a switch lets you compare it with the current one.
  const samplePage = path === "/mos/execute" && mod?.id === "finance";
  const [newLayout, setNewLayout] = useState(true);
  const compact = samplePage && newLayout;
  return (
    <ScopeContext.Provider value={sc}>
    <div style={{ ...frame, padding: 14, boxShadow: !isSetup && sc.id !== "all" ? `inset 0 0 0 3px ${sc.color}` : frame.boxShadow }}>
      {samplePage && <div role="note" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: "#FFF8E1", border: "1px solid #E0C068", borderRadius: 10, padding: "6px 12px", marginBottom: 10, fontSize: 13, color: T.ink }}>
        <strong>Layout sample.</strong> This page shows the proposed compact layout. Compare it with the current one, then tell us whether to use it everywhere.
        <span style={{ flex: 1 }} />
        <button onClick={() => setNewLayout(!newLayout)} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Show the {newLayout ? "current" : "proposed"} layout</button>
      </div>}
      {compact ? <CompactBar {...{ mod, path, go, pickModule, scopes, scope, setScope, pilot: access.pilot, bucket, pageLabel }} /> : <Header pilot={access.pilot} mod={mod} pickModule={pickModule} path={path} scope={scope} setScope={setScope} setup={isSetup} scopes={scopes} sc={sc} />}
      {!isSetup && sc.id !== "all" && (() => { return (
        <div role="status" style={{ display: "flex", alignItems: "center", gap: 10, background: sc.color, color: "#fff", borderRadius: 10, padding: "8px 14px", margin: "10px 0 0", fontSize: 13 }}>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: "#fff" }} aria-hidden="true" />
          <span>You are looking at <strong>{sc.label}</strong>. {sc.kind === "service" ? "Numbers are for this service across every site." : sc.kind === "country" || sc.kind === "region" ? "Numbers are for every site here." : sc.kind === "shared" ? "Numbers are for every division working at this site." : `Numbers are for this ${sc.site ? "site" : sc.division ? "division" : "site"} only.`}{mod && sc.division && setupCtx.fnModes[mod.id] === "shared" ? ` ${mod.label} is run once for the whole group, so this is ${sc.site ? "the site's" : "the division's"} share.` : ""}</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => setScope("all")} style={{ background: "rgba(255,255,255,0.18)", color: "#fff", border: "1px solid rgba(255,255,255,0.5)", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Back to {sc.division ? "the whole group" : "all sites"}</button>
        </div>
      ); })()}
      {!isSetup && sc.currency && sc.currency !== setupCtx.reportCur && <div style={{ margin: "10px 0 0", fontSize: 12, color: T.body, background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "7px 12px" }}>{sc.label.replace(/ \(.*/, "")} trades in {sc.currency}. Money is shown in {setupCtx.reportCur}, converted at the month's average rate (sample: {fxRate(sc.currency, setupCtx.reportCur)} {setupCtx.reportCur} per {sc.currency}).</div>}
      {!isSetup && sc.register && sc.register !== "ob" && ["/mos/forecast", "/mos/plan", "/mos/execute"].includes(path) && <div style={{ margin: "10px 0 0", fontSize: 12, color: T.body, background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "7px 12px" }}>KPIs, projects, contracts and the drill-downs follow {sc.label.replace(/: all (divisions|sites)$/, "")}. The shift-level views on this page (machines, line-up, loads) still use Ocean Blue's sample until this company's shift data is loaded.</div>}
      {!isSetup && sc.register === null && <div style={{ margin: "10px 0 0", fontSize: 12, color: T.body, background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "7px 12px" }}>This company is set up, but the preview has no sample figures for it yet, so the numbers below are Ocean Blue's. Its own figures appear once its data is loaded under Setup, Data and history.</div>}
      {!compact && <BucketBar path={path} go={go} />}
      {!compact && <div style={{ margin: "4px 2px 10px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: T.shale }}>{moduleHome ? `${mod.label} at a glance` : `${bucket.label}${mod && !isSetup ? `: ${mod.label}` : ""}`}{!isSetup && sc.id !== "all" && <span style={{ fontSize: 13, fontWeight: 700, color: "#fff", background: sc.color, borderRadius: 999, padding: "3px 10px", marginLeft: 10, verticalAlign: "middle" }}>{sc.label}</span>}</div>
          <div style={{ fontSize: 13, color: T.muted }}>{moduleHome ? "This function's MOS and how it connects to the others." : bucket.question}</div>
        </div>
        {!isSetup && <AddActionButton source={pageLabel} module={mod?.id} />}
      </div>}
      {!isSetup && !compact && <PageTabs path={path} go={go} />}
      {!isSetup && !moduleHome && <div style={{ marginBottom: 16 }}><InsightPanel defaultOpen={!compact} key={path + (mod ? mod.id : "") + (compact ? "c" : "")} path={PAGE_ALIAS[path] || path} insight={moduleInsight(path, mod, sc.register && sc.register !== "ob" ? (id) => companyKpis(sc, setupCtx.fnModes, id) : null) || undefined} /></div>}
      {isSetup ? <SetupArea path={path} go={go} /> : <Page key={sc.id} mod={mod} go={go} />}
    </div>
    </ScopeContext.Provider>
  );
}
