/**
 * Growth Suite preview (the MOS-first ERP): the front end with sample data, so the pieces can be seen and reviewed
 * before they are wired to real data. Only companies an admin has switched on in
 * mos/{companyId} can open it. Changes are saved for the company (session.js); the starting values stay samples.
 *
 * Navigation has two parts:
 *  - Bucket and page (what): Setup, Overview, Strategy, Run my business (forecast to review),
 *    Continuous improvement, Academy.
 *  - View (who): the whole company or one ERP module, kept in ?module=.
 */
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LayoutGrid, ChevronRight, Sparkles, Search, Settings, Target, TrendingUp, CalendarDays, Play, BarChart3, ListChecks, MapPin, Stethoscope, Banknote, BadgeCheck, ShieldAlert, Compass, Boxes, Flag } from "lucide-react";
import { auth } from "../../firebaseConfig";
import { getMosSwitch } from "../services/mosStore";
import { isNgoCompany } from "../services/orgType";
import { OrgContext, useSectionLabel } from "./orgWords";
import { T, Icon } from "./ui";
import { COMPANY, MODULES, moduleById, BUCKETS, bucketOfPath, PAGE_ALIAS } from "./data";
import { useScopes } from "./scopes";
import { companyKpis } from "./report";
import { fxRate } from "./sectorSetup";
import { ScopeContext } from "./drill";
import { PAGES } from "./pages";
import { SetupArea, SETUP_PATHS, SetupProvider, useSetup, useCompany, defaultPeople } from "./setup";
import { AccessProvider, useAccess, useAccessSettings, usePreviewAs, grantFor, permissionsOf, Blocked } from "./access";
import { useSession, openCompany, closeCompany, guardGrowthSuite, saveNow, useSaveStatus } from "./session";
import { rememberMosPage } from "./MosReturnBar";
import { ActionsProvider, AddActionButton } from "./actions";
import { CompanyProvider } from "./company";
import { InsightPanel } from "./insights";
import { opModelInsight } from "./opmodelData";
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
  "/mos/operating-model": ["What tonnage do we need to break even?", "Which customer or supplier are we most dependent on?", "What would a second customer do to our cost per tonne?"],
  "/mos/strategy-execution": ["Which milestones are late, and who owns them?", "What must happen in Q1 2027 to stay on track?", "Which priorities have no KPI yet?"],
  "/mos/forecast": ["Will we deliver the 2027 contract volume?", "Where are we short of capacity next quarter?", "What if the customer asks for 10% more tonnes?"],
  "/mos/plan": ["Is next week's plan possible with the fleet we have?", "Which shifts are short of operators?", "Which services clash with the plan?"],
  "/mos/execute": ["Why are tonnes behind plan this week?", "Which machines cost us the most hours this month?", "How did night shift compare with day shift?"],
  "/mos/kpis": ["Which KPIs have no target yet?", "Are our input and output KPIs balanced?", "Which KPIs come from the strategy?"],
  "/mos/review": ["Which actions have slipped twice?", "What will the board want to know on 21 January?", "Which red KPIs have no action?"],
  "/mos/report": ["How did margin compare with last year?", "Which KPIs got worse this month?", "Draft the monthly customer report for me."],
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





/** Says whether changes are safe: saving, saved and when, or not saved and what to do. */
const SAVE_WORDS = { saving: "Saving…", saved: "Saved", error: "Not saved", unavailable: "Changes won't be saved" };
function SaveChip() {
  const { state, at } = useSaveStatus();
  const word = SAVE_WORDS[state];
  const bad = state === "error" || state === "unavailable";
  const chip = { fontSize: 11, borderRadius: 999, padding: "2px 9px", fontFamily: "inherit", fontWeight: bad ? 700 : 400, color: bad ? T.ink : "rgba(255,255,255,0.85)", background: bad ? "#FFCCBC" : "transparent", border: "none" };
  return (
    <span role="status" aria-live="polite" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
      {word && <span style={chip} title={state === "unavailable" ? "We couldn't reach your saved work, so changes last for this visit only. Reload the page to try again." : undefined}>{word}{state === "saved" ? ` ${at.toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}` : ""}</span>}
      {state === "error" && <button type="button" onClick={() => saveNow()} style={{ ...chip, cursor: "pointer", background: "#fff" }}>Try again</button>}
    </span>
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
      // Saved records are put in place before any page opens, so nobody edits sample values over their own.
      if (!alive) return;
      let ngo = false;
      if (sw.enabled) [ngo] = await Promise.all([isNgoCompany(u.uid), openCompany(u.uid)]); else closeCompany();
      if (alive && (auth.currentUser?.uid || null) === (u?.uid || null)) setAccess({ loading: false, on: sw.enabled, pilot: sw.pilot, ngo });
    });
    const unguard = guardGrowthSuite();
    return () => { alive = false; unsub(); unguard(); saveNow(); };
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
    <OrgContext.Provider value={{ ngo: !!access.ngo }}>
    <CompanyProvider>
    <ActionsProvider>
    <StrategyProvider>
    <SetupProvider>
    <Shell {...{ access, mod, path, isSetup, go, pickModule, Page, bucket, pageLabel, moduleHome, frame, scope, setScope }} />
    </SetupProvider>
    </StrategyProvider>
    </ActionsProvider>
    </CompanyProvider>
    </OrgContext.Provider>
  );
}

/**
 * Proposed compact layout, shown on one page first (Finance, Execute) so it can be judged before it goes everywhere.
 * One sticky bar holds the company, Where, function, period and the stage tabs; the AI prompts open from a button.
 */
// An icon on every stage so none of them is missed.
const STAGE_ICONS = { "/mos": LayoutGrid, "/mos/diagnostic": Stethoscope, "/mos/fundability": Banknote, "/mos/passport": BadgeCheck, "/mos/risk": ShieldAlert, "/mos/strategy": Compass, "/mos/operating-model": Boxes, "/mos/strategy-execution": Flag, "/mos/kpis": Target, "/mos/forecast": TrendingUp, "/mos/plan": CalendarDays, "/mos/execute": Play, "/mos/report": BarChart3, "/mos/review": ListChecks };
const SECTION_COLORS = { setup: "#90A4AE", overview: "#80CBC4", strategy: "#FFAB91", mos: "#81D4FA", improvement: "#A5D6A7" };

/**
 * The one header on every Growth Suite page: a compact sticky bar.
 * Row 1: company, Where, Function, Ask Growth Suite (opens on click) and Add action.
 * Row 2: the sections (Setup, Overview, Strategy, Run my business, Continuous improvement).
 * Row 3: the pages in the current section, each with an icon (the five stages).
 */
function CompactBar({ mod, path, go, pickModule, scopes, sc, setScope, pilot, bucket, pageLabel, isSetup }) {
  const { structure, fnModes, fnApplies } = useSetup();
  const [ask, setAsk] = useState(false);
  const sel = { border: "1px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.10)", color: "#fff", borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit", maxWidth: 260 };
  const here = PAGE_ALIAS[path] || path;
  const acc = useAccess();
  const sections = [{ id: "setup", label: "Setup", icon: "settings", to: acc.setup ? "/mos/setup" : "/mos/kpis" }, ...BUCKETS.filter((x) => x.id !== "academy").map((x) => ({ id: x.id, label: x.label, icon: x.icon, to: x.id === "overview" ? "/mos" : x.pages[0].path }))];
  const sectionLabel = useSectionLabel();
  const visibleSections = sections.filter((x) => (x.id === "setup" ? acc.setup || acc.canPage("/mos/kpis") : acc.canPage(x.to) || (BUCKETS.find((b) => b.id === x.id)?.pages || []).some((pg) => acc.canPage(pg.path))));
  const pages = (bucket && bucket.id !== "setup" && bucket.pages.length > 1 ? bucket.pages : []).filter((pg) => acc.canPage(pg.path));
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 50, marginBottom: 12 }}>
      <header style={{ background: T.shale, color: "#fff", borderRadius: 12, padding: "10px 14px", display: "grid", gap: 8, boxShadow: "0 2px 6px rgba(0,0,0,0.18)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 16 }}>Growth Suite</strong>
          <span style={{ fontSize: 12, color: "#D7CCC8" }}>{pilot || (sc.register === "ob" || !scopes?.[0] ? COMPANY.name : scopes[0].label.replace(/: all (divisions|sites)$/, ""))} · {COMPANY.week.split(",")[0]} of 2026</span>
          <span title="The starting figures are samples that stop on Friday 11 December 2026. My Calendar uses today's date. Changes you make are saved for your company." style={{ fontSize: 11, color: "#D7CCC8", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 999, padding: "1px 8px" }}>Sample data to 11 Dec 2026</span>
          <SaveChip />
          <span style={{ flex: 1 }} />
          {structure !== "single" && <label style={{ fontSize: 12, color: "#D7CCC8", display: "inline-flex", gap: 6, alignItems: "center" }}><MapPin size={15} color="#FFCCBC" aria-hidden="true" />Where
            <select id="mos-where" aria-label="Where" value={sc.id} onChange={(e) => setScope(e.target.value)} style={{ ...sel, background: sc.id === "all" ? sel.background : sc.color, borderColor: sc.id === "all" ? "rgba(255,255,255,0.35)" : "#fff", fontWeight: 700 }}>
              {[[null, "Where"], ["shared", "Sites shared between divisions"], ["country", "By country"], ["region", "By province or region"], ["service", "One service, everywhere"]].map(([kind, title]) => {
                const list = scopes.filter((x) => (x.kind || null) === kind);
                const opts = list.map((x) => <option key={x.id} value={x.id} style={{ color: "#fff", background: x.color, fontWeight: 700 }}>{x.site ? `\u00a0\u00a0\u00a0${x.short}` : x.label}</option>);
                return !list.length ? null : kind ? <optgroup key={kind} label={title}>{opts}</optgroup> : opts;
              })}
            </select></label>}
          <label style={{ fontSize: 12, color: "#D7CCC8", display: "inline-flex", gap: 6, alignItems: "center" }} title={isSetup ? "Setup is for the whole company. To set up one function, open KPIs and targets and choose it." : undefined}><LayoutGrid size={15} color="#FFCCBC" aria-hidden="true" />Function
            <select aria-label="Function" disabled={isSetup} value={mod ? mod.id : ""} onChange={(e) => pickModule(e.target.value || null)} style={{ ...sel, opacity: isSetup ? 0.6 : 1 }}>
              <option value="" style={{ color: T.ink }}>{isSetup ? "Whole company (Setup)" : "Whole company"}</option>
              {MODULES.map((m) => {
                const off = (sc.division && fnModes[m.id] === "division" && fnApplies[m.id] && fnApplies[m.id][sc.division] === false) || (acc.functions !== "all" && !acc.functions.includes(m.id));
                return <option key={m.id} value={m.id} disabled={off} style={{ color: T.ink }}>{m.label}{sc.division && fnModes[m.id] === "shared" ? " (group)" : ""}{off ? " (not run here)" : ""}</option>;
              })}
            </select></label>
          <button onClick={() => setAsk(!ask)} aria-expanded={ask} style={{ border: "none", background: ask ? "#fff" : "#FFCCBC", color: T.ink, borderRadius: 999, padding: "6px 12px", fontSize: 13, fontWeight: 800, cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}><Sparkles size={15} color={T.ink} aria-hidden="true" /> {ask ? "Close" : "Ask Growth Suite"}</button>
          {acc.canPage("/mos/start") && path !== "/mos/start" && <button onClick={() => go("/mos/start")} style={{ border: "1px solid rgba(255,255,255,0.35)", background: "transparent", color: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Start here</button>}
          {!isSetup && <AddActionButton source={pageLabel} module={mod?.id} />}
        </div>
        <nav aria-label="Growth Suite sections" style={{ display: "flex", gap: 4, flexWrap: "wrap", borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: 7 }}>
          {visibleSections.map((x) => { const on = isSetup ? x.id === "setup" : bucket?.id === x.id; return (
            <button key={x.id} onClick={() => go(x.to)} aria-current={on ? "true" : undefined} style={{ border: "none", background: on ? "rgba(255,255,255,0.16)" : "transparent", color: on ? "#fff" : "#D7CCC8", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: on ? 800 : 600, cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center", boxShadow: on ? `inset 0 -2px 0 ${SECTION_COLORS[x.id]}` : "none" }}>
              {x.id === "setup" ? <Settings size={14} color={SECTION_COLORS[x.id]} aria-hidden="true" /> : <Icon name={x.icon} size={14} color={SECTION_COLORS[x.id]} />}{sectionLabel(x)}
            </button>
          ); })}
        </nav>
        {!isSetup && pages.length > 0 && <nav aria-label={`${sectionLabel(bucket)} pages`} style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {pages.map((pg) => { const on = pg.path === here; const I = STAGE_ICONS[pg.path] || ChevronRight; return <button key={pg.path} onClick={() => go(pg.path)} aria-current={on ? "page" : undefined} style={{ border: on ? "none" : "1px solid rgba(255,255,255,0.18)", background: on ? "#fff" : "rgba(255,255,255,0.06)", color: on ? T.ink : "#EFEBE9", borderRadius: 9, padding: "6px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", display: "inline-flex", gap: 7, alignItems: "center" }}><I size={16} color={on ? T.shale : "#FFCCBC"} aria-hidden="true" />{pg.label}</button>; })}
        </nav>}
      </header>
      {ask && <div style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, marginTop: 6, boxShadow: "0 4px 12px rgba(0,0,0,0.10)" }}><AskBar key={path + (mod ? mod.id : "")} path={path} mod={mod} light /></div>}
    </div>
  );
}

/** Everything inside the providers, so the Where options can follow Setup. */
function Shell(props) {
  // Who is using Growth Suite: the owner (superuser) or, when previewing, one of the company's people.
  const co = useCompany();
  const [settings] = useAccessSettings(co.key);
  const [people] = useSession(`people:${co.key}`, () => defaultPeople(co.key));
  const [preview, setPreview] = usePreviewAs();
  const person = preview ? people.find((p) => (p.email || p.name) === preview) : null;
  const perms = person ? permissionsOf(grantFor(person, settings), settings, settings.admins.includes(preview)) : permissionsOf(null, settings, true);
  return <AccessProvider value={{ ...perms, person, mod: props.mod, stopPreview: () => setPreview("") }}><ShellInner {...props} /></AccessProvider>;
}

function ShellInner({ access, mod, path, isSetup, go, pickModule, Page, bucket, pageLabel, moduleHome, frame, scope, setScope }) {
  const scopes = useScopes();
  const setupCtx = useSetup();
  const acc = useAccess();
  const allowed = isSetup ? acc.setup || acc.superuser : acc.canPage(PAGE_ALIAS[path] || path);
  // A person limited to some functions never lands on the whole-company view or another function.
  const fnLock = !acc.superuser && acc.functions !== "all" && acc.functions.length && (!mod || !acc.functions.includes(mod.id)) ? acc.functions[0] : null;
  useEffect(() => { if (fnLock && !isSetup) pickModule(fnLock); }, [fnLock, isSetup]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstAllowed = acc.superuser ? null : [...BUCKETS.flatMap((b) => b.pages.map((pg) => pg.path))].find((p2) => acc.canPage(p2));
  const sc = scopes.find((x) => x.id === scope) || scopes[0];
  return (
    <ScopeContext.Provider value={sc}>
    <div style={{ ...frame, padding: 14, boxShadow: !isSetup && sc.id !== "all" ? `inset 0 0 0 3px ${sc.color}` : frame.boxShadow }}>
      <CompactBar {...{ mod, path, go, pickModule, scopes, sc, setScope, pilot: access.pilot, bucket, pageLabel, isSetup }} />
      {!isSetup && sc.id !== "all" && (() => { return (
        <div role="status" style={{ display: "flex", alignItems: "center", gap: 10, background: sc.color, color: "#fff", borderRadius: 10, padding: "8px 14px", margin: "10px 0 0", fontSize: 13 }}>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: "#fff" }} aria-hidden="true" />
          <span>You are looking at <strong>{sc.label}</strong>. {sc.kind === "service" ? "Numbers are for this service across every site." : sc.kind === "country" || sc.kind === "region" ? "Numbers are for every site here." : sc.kind === "shared" ? "Numbers are for every division working at this site." : `Numbers are for this ${sc.site ? "site" : sc.division ? "division" : "site"} only.`}{mod && sc.division && setupCtx.fnModes[mod.id] === "shared" ? ` ${mod.label} is run once for the whole group, so this is ${sc.site ? "the site's" : "the division's"} share.` : ""}</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => setScope("all")} style={{ background: "rgba(255,255,255,0.18)", color: "#fff", border: "1px solid rgba(255,255,255,0.5)", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Back to {sc.division ? "the whole group" : "all sites"}</button>
        </div>
      ); })()}
      {!isSetup && sc.currency && sc.currency !== setupCtx.reportCur && <div style={{ margin: "10px 0 0", fontSize: 12, color: T.body, background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "7px 12px" }}>{sc.label.replace(/ \(.*/, "")} trades in {sc.currency}. Money is shown in {setupCtx.reportCur}, converted at the month's average rate (sample: {fxRate(sc.currency, setupCtx.reportCur)} {setupCtx.reportCur} per {sc.currency}).</div>}
      {!isSetup && sc.register && !["ob", "e1", "p1", "h1"].includes(sc.register) && ["/mos/forecast", "/mos/plan", "/mos/execute"].includes(path) && <div style={{ margin: "10px 0 0", fontSize: 12, color: T.body, background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "7px 12px" }}>KPIs, projects, contracts and the drill-downs follow {sc.label.replace(/: all (divisions|sites)$/, "")}. The shift-level views on this page (machines, line-up, loads) still use Ocean Blue's sample until this company's shift data is loaded.</div>}
      {!isSetup && sc.register === null && <div style={{ margin: "10px 0 0", fontSize: 12, color: T.body, background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "7px 12px" }}>This company is set up, but the preview has no sample figures for it yet, so the numbers below are Ocean Blue's. Its own figures appear once its data is loaded under Setup, Data and history.</div>}
      {!isSetup && (moduleHome || sc.id !== "all") && <div style={{ margin: "0 2px 10px" }}>
        <div style={{ fontSize: 18, fontWeight: 800, color: T.shale }}>{moduleHome ? `${mod.label} at a glance` : `${pageLabel}${mod ? `: ${mod.label}` : ""}`}{sc.id !== "all" && <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", background: sc.color, borderRadius: 999, padding: "3px 10px", marginLeft: 10, verticalAlign: "middle" }}>{sc.label}</span>}</div>
        {moduleHome && <div style={{ fontSize: 13, color: T.muted }}>How this function runs and how it connects to the others.</div>}
      </div>}
      {!isSetup && !moduleHome && <div style={{ marginBottom: 16 }}><InsightPanel defaultOpen={false} key={path + (mod ? mod.id : "")} path={PAGE_ALIAS[path] || path} insight={moduleInsight(path, mod, sc.register && sc.register !== "ob" ? (id) => companyKpis(sc, setupCtx.fnModes, id) : null) || (path === "/mos/operating-model" && !mod ? opModelInsight(sc.register) : null) || undefined} /></div>}
      {acc.person && <div role="status" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", background: "#5E5A8C", color: "#fff", borderRadius: 10, padding: "8px 14px", margin: "0 0 12px", fontSize: 13 }}><span>Previewing as <strong>{acc.person.name}</strong> ({acc.superuser ? "company admin" : acc.role.label}). Pages, functions and buttons are what this person gets.</span><span style={{ flex: 1 }} /><button onClick={acc.stopPreview} style={{ background: "rgba(255,255,255,0.18)", color: "#fff", border: "1px solid rgba(255,255,255,0.5)", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Back to my view</button></div>}
      {!allowed ? <Blocked person={acc.person?.name || "This person"} role={acc.role?.label || ""} go={go} first={firstAllowed} /> : isSetup ? <SetupArea path={path} go={go} /> : bucket?.id === "setup" ? <SetupArea path={PAGE_ALIAS[path] || path} go={go}><Page key={sc.id} mod={mod} go={go} /></SetupArea> : <Page key={sc.id} mod={mod} go={go} />}
    </div>
    </ScopeContext.Provider>
  );
}
