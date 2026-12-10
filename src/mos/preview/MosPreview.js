/**
 * MOS ERP preview: the front end with sample data, so the pieces can be seen and reviewed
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
import { LayoutGrid, ChevronRight, Sparkles, Search, Settings, ListChecks } from "lucide-react";
import { auth } from "../../firebaseConfig";
import { getMosSwitch } from "../services/mosStore";
import { T, Icon, PitIllustration } from "./ui";
import { COMPANY, MODULES, moduleById, BUCKETS, bucketOfPath } from "./data";
import { PAGES } from "./pages";
import { SetupArea, SETUP_PATHS } from "./setup";
import { rememberMosPage } from "./MosReturnBar";
import { ActionsProvider, AddActionButton } from "./actions";
import { InsightPanel } from "./insights";

const ASK_EXAMPLES = [
  "Why are tonnes behind plan this week?",
  "Which machines cost us the most hours this month?",
  "What will the board want to know on 21 January?",
];

function AskBar() {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(false);
  return (
    <div style={{ position: "relative", marginTop: 16, maxWidth: 620 }}>
      <form onSubmit={(e) => { e.preventDefault(); setShown(true); }} style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.22)", borderRadius: 12, padding: "8px 12px" }}>
        <Sparkles size={17} color={T.hivis} aria-hidden="true" />
        <label htmlFor="mos-ask" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Ask the MOS</label>
        <input id="mos-ask" value={q} onChange={(e) => { setQ(e.target.value); setShown(false); }} placeholder={`Ask the MOS: ${ASK_EXAMPLES[0]}`}
          style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 14 }} />
        <button type="submit" aria-label="Ask" style={{ border: "none", background: T.hivis, color: T.ink, borderRadius: 8, padding: "5px 10px", cursor: "pointer", display: "inline-flex" }}><Search size={15} aria-hidden="true" /></button>
      </form>
      {shown && (
        <div style={{ marginTop: 8, background: "#fff", color: T.body, borderRadius: 12, padding: "12px 14px", fontSize: 13, lineHeight: 1.5, boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}>
          <strong style={{ color: T.ink }}>Sample answer.</strong> Tonnes are 13 600 t behind plan this week. Most of the gap is HT-07 down for 14 hours (hydraulic pump)
          and HT-09 without a night operator. Both have open actions: A-112 for Engineering and A-097 for People.
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>In the live MOS this answers from your own RAPs, KPIs, downtime and actions.</div>
        </div>
      )}
    </div>
  );
}

function Header({ pilot, mod, pickModule }) {
  return (
    <header style={{ position: "relative", overflow: "hidden", borderRadius: 16, background: `linear-gradient(135deg, ${T.shale} 0%, ${T.shale2} 100%)`, color: "#fff", padding: "22px 24px 18px", marginBottom: 14 }}>
      <div style={{ position: "absolute", right: 0, bottom: 0, width: "46%", maxWidth: 520, opacity: 0.5, pointerEvents: "none" }}><PitIllustration /></div>
      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: T.hivis, display: "grid", placeItems: "center" }}><Icon name="gauge" size={21} color={T.ink} /></span>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: -0.4 }}>MOS ERP</h1>
          </div>
          <div style={{ fontSize: 14, color: "#E0E0E0", marginTop: 8 }}>{pilot || COMPANY.name}, {COMPANY.site}</div>
          <div style={{ fontSize: 12, color: "#BDBDBD", marginTop: 2 }}>{COMPANY.week}. {COMPANY.shifts}.</div>
        </div>
        <div style={{ fontSize: 12, color: T.ink, background: T.hivis, borderRadius: 999, padding: "5px 12px", fontWeight: 700, alignSelf: "flex-start" }}>
          Preview with sample data. Nothing saves yet.
        </div>
      </div>
      <AskBar />
      <div style={{ position: "relative", display: "flex", gap: 6, flexWrap: "wrap", marginTop: 16 }} role="tablist" aria-label="View">
        <ViewChip active={!mod} onClick={() => pickModule(null)} label="Whole company" iconEl={<LayoutGrid size={14} aria-hidden="true" />} />
        {MODULES.map((m) => (
          <ViewChip key={m.id} active={mod?.id === m.id} onClick={() => pickModule(m.id)} label={m.short || m.label} iconEl={<Icon name={m.icon} size={14} />} dot={m.color} />
        ))}
      </div>
    </header>
  );
}

function ViewChip({ active, onClick, label, iconEl, dot }) {
  return (
    <button role="tab" aria-selected={active} onClick={onClick} style={{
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
  return (
    <nav aria-label="MOS ERP sections" style={{ display: "grid", gridTemplateColumns: `minmax(120px, 0.8fr) minmax(110px, 0.7fr) repeat(${BUCKETS.length}, minmax(140px, 1fr)) minmax(100px, 0.6fr)`, gap: 8, overflowX: "auto", marginBottom: 12 }}>
      <button onClick={() => go("/mos")} aria-current={path === "/mos" ? "page" : undefined} style={{
        position: "relative", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", borderRadius: 12, padding: "10px 12px",
        background: path === "/mos" ? "#fff" : "transparent", border: `1px solid ${path === "/mos" ? T.line : "transparent"}`,
      }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, display: "grid", placeItems: "center", background: path === "/mos" ? T.shale : "#F2F2F2" }}>
          <LayoutGrid size={18} color={path === "/mos" ? "#fff" : T.body} aria-hidden="true" />
        </span>
        <span style={{ fontSize: 14, fontWeight: 700, color: T.ink }}>Overview</span>
        {path === "/mos" && <span style={{ position: "absolute", left: 12, right: 12, bottom: -1, height: 3, borderRadius: 3, background: T.hivis }} />}
      </button>
      <button onClick={() => go("/mos/actions")} aria-current={path === "/mos/actions" ? "page" : undefined} style={{
        position: "relative", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", borderRadius: 12, padding: "10px 12px",
        background: path === "/mos/actions" ? "#fff" : "transparent", border: `1px solid ${path === "/mos/actions" ? T.line : "transparent"}`,
      }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, display: "grid", placeItems: "center", background: path === "/mos/actions" ? T.shale : "#F2F2F2" }}>
          <ListChecks size={18} color={path === "/mos/actions" ? "#fff" : T.body} aria-hidden="true" />
        </span>
        <span style={{ fontSize: 14, fontWeight: 700, color: T.ink }}>Actions</span>
        {path === "/mos/actions" && <span style={{ position: "absolute", left: 12, right: 12, bottom: -1, height: 3, borderRadius: 3, background: T.hivis }} />}
      </button>
      {BUCKETS.map((b, i) => {
        const on = current?.id === b.id;
        return (
          <button key={b.id} onClick={() => go(b.pages[0].path)} aria-current={on ? "page" : undefined} style={{
            position: "relative", display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer",
            background: on ? "#fff" : "transparent", border: `1px solid ${on ? T.line : "transparent"}`, borderRadius: 12, padding: "10px 12px",
            boxShadow: on ? "0 1px 2px rgba(62,39,35,0.06)" : "none",
          }}>
            <span style={{ width: 34, height: 34, borderRadius: 9, flexShrink: 0, display: "grid", placeItems: "center", background: on ? (b.id === "mos" ? T.hivis : T.shale) : "#F2F2F2" }}>
              <Icon name={b.icon} size={18} color={on ? (b.id === "mos" ? T.ink : "#fff") : T.body} />
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 11, color: T.muted }}>Step {i + 1}</span>
              <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: T.ink, lineHeight: 1.2 }}>{b.label}</span>
            </span>
            {on && <span style={{ position: "absolute", left: 12, right: 12, bottom: -1, height: 3, borderRadius: 3, background: T.hivis }} />}
          </button>
        );
      })}
      <button onClick={() => go("/mos/setup")} aria-current={current?.id === "setup" ? "page" : undefined} style={{
        position: "relative", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", borderRadius: 12, padding: "10px 12px",
        background: current?.id === "setup" ? "#fff" : "transparent", border: `1px solid ${current?.id === "setup" ? T.line : "transparent"}`,
        borderLeft: `1px solid ${current?.id === "setup" ? T.line : "#E0E0E0"}`,
      }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, display: "grid", placeItems: "center", background: current?.id === "setup" ? T.shale : "#F2F2F2" }}>
          <Settings size={18} color={current?.id === "setup" ? "#fff" : T.body} aria-hidden="true" />
        </span>
        <span style={{ fontSize: 14, fontWeight: 700, color: T.ink }}>Setup</span>
        {current?.id === "setup" && <span style={{ position: "absolute", left: 12, right: 12, bottom: -1, height: 3, borderRadius: 3, background: T.hivis }} />}
      </button>
    </nav>
  );
}

function PageTabs({ path, go }) {
  const b = bucketOfPath(path);
  if (!b || b.pages.length < 2) return null;
  const isMos = b.id === "mos";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap", margin: "0 0 16px", padding: 4, background: "#F2F2F2", borderRadius: 12, width: "fit-content", maxWidth: "100%" }}>
      {b.pages.map((p, i) => {
        const on = p.path === path;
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
      const here = bucketOfPath(path)?.pages.find((x) => x.path === path)?.label || "the MOS overview";
      rememberMosPage(`${location.pathname}${location.search}`, here);
    }
    const m = external ? null : moduleId === undefined ? mod?.id : moduleId;
    navigate(m ? `${p}?module=${m}` : p);
    window.scrollTo(0, 0);
  };
  const pickModule = (id) => go(path, id);

  const frame = { maxWidth: 1320, margin: "0 auto", color: T.body, background: T.canvas, borderRadius: 18 };
  if (access.loading) return <div style={{ ...frame, padding: 24 }}>Loading the MOS…</div>;
  if (!access.on) {
    return (
      <div style={{ ...frame, padding: 24 }}>
        <h1 style={{ color: T.ink, fontSize: 24, margin: "0 0 8px" }}>MOS ERP</h1>
        <p style={{ margin: 0 }}>The MOS is open to pilot companies first. Contact BIG Marketplace to join the pilot.</p>
      </div>
    );
  }

  const Page = PAGES[path] || PAGES["/mos"];
  const bucket = bucketOfPath(path);
  const pageLabel = bucket?.pages.find((x) => x.path === path)?.label || "Overview";
  return (
    <ActionsProvider>
    <div style={{ ...frame, padding: 12 }}>
      <Header pilot={access.pilot} mod={mod} pickModule={pickModule} />
      <BucketBar path={path} go={go} />
      {path === "/mos" ? (
        <div style={{ margin: "4px 2px 14px", fontSize: 13, color: T.muted }}>
          {mod ? `${mod.label} view: this module's MOS and how it connects to the others.` : "Overview: how strategy, health and risk, the MOS rhythm, improvement and the academy fit together."}
        </div>
      ) : (
        <>
          <div style={{ margin: "4px 2px 10px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, color: T.ink }}>{bucket.label}{mod && !isSetup ? `: ${mod.label}` : ""}</div>
              <div style={{ fontSize: 13, color: T.muted }}>{bucket.question}</div>
            </div>
            {!isSetup && <AddActionButton source={pageLabel} module={mod?.id} />}
          </div>
          {!isSetup && <PageTabs path={path} go={go} />}
        </>
      )}
      {!isSetup && !(path === "/mos" && mod) && <div style={{ marginBottom: 16 }}><InsightPanel path={path} /></div>}
      {isSetup ? <SetupArea path={path} go={go} /> : <Page mod={mod} go={go} />}
    </div>
    </ActionsProvider>
  );
}
