/**
 * MOS ERP preview: Setup. Done once at the start, then changed when the business changes.
 * A checklist page plus one page per setup area, shown with a settings-style side menu.
 */
import { useAccess } from "./access";
import { ImportReview, CaptureFields } from "./acceptance";
import React, { createContext, useContext, useState } from "react";
import { ArrowRight, Check, CircleCheck, CircleDashed, Circle, ChevronRight, Plus, Upload, Download, MapPin, X, FileText } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Progress, BuildsOn, th, td, tint } from "./ui";
import {
  COMPANY, MODULES, SITES, CONTRACT, DOWNTIME_CODES, ASSETS, SHIFT_PATTERN, ROLES,
  SEVEN_PS, moduleById, BENCHMARKS, BENCHMARK_TYPES, benchName, BENCHMARK_SOURCES, KPIS,
  SECTOR_PACKS, STRUCTURES, ASSET_MODELS,
} from "./data";
import { MEETINGS_DEFAULT, hasDate, mergeMeetings, newCompanyMeeting } from "./meetingList";
import { useCompanyRecords } from "./company";
import { OrgContext } from "./orgWords";
import { nextPart, stepOf, stepsWithStatus } from "./setupSteps";
import { REPEAT_OPTIONS } from "../../smses/MyGrowthTools/shared/recurrence";
import { CompanyDetails, SiteTree, ContractsEditor, EditableCard, ImportCsv, downloadCsv, useSession, btn, dark, fld } from "./setupEdit";
import { SAMPLE_REGISTERS } from "./sample";
import { DiagramTree, STRUCTURE_NODES, ORG_NODES } from "./views";
import { SourcingCard, SOURCING_DEFAULT } from "./serviceContracts";
import { SectorSetup, LegalAppointments, OCEAN_BLUE, KAROO, WASHBAY, SHUTDOWNS, FUELSERV, SITESERV, CIVILS, PLANT, HAULAGE, SECTOR_LIBRARY, DIV_COLORS, SITE_INFO } from "./sectorSetup";
import { INTERCO, KAROO_DIVS } from "./karoo";
import { AccessPage } from "./accessPages";


const Table = ({ children }) => <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>{children}</table></div>;
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;

const STEP_STATUS = {
  done: { icon: CircleCheck, color: T.good, label: "Done" },
  progress: { icon: CircleDashed, color: T.warn, label: "In progress" },
  todo: { icon: Circle, color: T.muted, label: "Not started" },
};

// Setup choices shared by every setup page (and the header's "where" selector).
const SetupContext = createContext(null);
// Which functions a group runs once for everyone, and which each division runs itself.
const FN_DEFAULT = { finance: "shared", people: "shared", it: "shared", legal: "shared", esg: "shared", supply: "shared", commercial: "division", production: "division", engineering: "division", safety: "division" };
// Karoo Ridge: E&C and Logistics have no production team of their own in the mining sense; Logistics has no engineering workshop (maintenance is outsourced).
const KAROO_APPLIES = { production: { k3: false }, engineering: { k4: false } };

function IntercoCard() {
  const { divisions } = useSetup();
  const [rows, setRows] = useSession("setup:interco", INTERCO);
  const [d, setD] = useState({ from: "", to: "", what: "", v: "" });
  if (divisions.length < 2) return null;
  const name = (id) => (KAROO_DIVS[id] ? KAROO_DIVS[id].name : divisions.find((x) => x.id === id)?.name || id);
  const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
  return (
    <Card title="Work between divisions" aside="Left out of group totals so nothing is counted twice">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Done by", "For", "What", "A month"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(([f, t, w, v], i) => <tr key={i}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{name(f)}</td><td style={td}>{name(t)}</td><td style={td}>{w}</td><td style={{ ...td, fontWeight: 700 }}>R{v}m</td></tr>)}</tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10, background: T.cream, borderRadius: 10, padding: 10 }}>
        <select aria-label="Done by" value={d.from} onChange={(e) => setD({ ...d, from: e.target.value })} style={fld}><option value="">Done by…</option>{divisions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select aria-label="For" value={d.to} onChange={(e) => setD({ ...d, to: e.target.value })} style={fld}><option value="">For…</option>{divisions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <input aria-label="What" placeholder="What, e.g. haulage to the siding" value={d.what} onChange={(e) => setD({ ...d, what: e.target.value })} style={{ ...fld, flex: "1 1 200px" }} />
        <input aria-label="Rand million a month" placeholder="R m a month" type="number" value={d.v} onChange={(e) => setD({ ...d, v: e.target.value })} style={{ ...fld, width: 110 }} />
        <button onClick={() => { if (d.from && d.to && d.from !== d.to && d.what.trim()) { setRows([...rows, [d.from, d.to, d.what.trim(), Number(d.v) || 0]]); setD({ from: "", to: "", what: "", v: "" }); } }} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Add</button>
      </div>
      <Note>It stays as revenue for the division doing the work and cost for the one receiving it, so each division is judged on its own results. Group finance leaves it out.</Note>
    </Card>
  );
}

function FunctionsGrid() {
  const { divisions, fnModes, setFnModes, fnApplies, setFnApplies } = useSetup();
  const single = divisions.length < 2;
  const applies = (f, d) => !(fnApplies[f] && fnApplies[f][d] === false);
  return (
    <Card title="Who runs each function" aside={single ? "One company: every function is run once" : "Run once for the whole group, or by each division"}>
      {single ? <div style={{ fontSize: 13, color: T.body }}>With one division, each function is run once for the company. Add divisions in the sector pack step to share some functions across a group.</div> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
            <thead><tr><th style={th}>Function</th><th style={th}>How it is run</th>{divisions.map((d, i) => <th key={d.id} style={{ ...th, textAlign: "center", background: DIV_COLORS[i % DIV_COLORS.length], color: "#fff" }}>{d.name.replace(/^Karoo Ridge /, "")}</th>)}</tr></thead>
            <tbody>{MODULES.map((m) => {
              const shared = fnModes[m.id] === "shared";
              return (
                <tr key={m.id}>
                  <td style={td}><ModuleTag module={m} /></td>
                  <td style={td}>
                    <div role="radiogroup" aria-label={`How ${m.label} is run`} style={{ display: "inline-flex", gap: 3, padding: 3, background: "#F2F2F2", borderRadius: 8 }}>
                      {[["shared", "Once for the group"], ["division", "By each division"]].map(([v, l]) => <button key={v} role="radio" aria-checked={fnModes[m.id] === v} onClick={() => setFnModes({ ...fnModes, [m.id]: v })} style={{ border: "none", borderRadius: 6, padding: "4px 9px", fontSize: 12, fontWeight: 700, cursor: "pointer", background: fnModes[m.id] === v ? T.shale : "transparent", color: fnModes[m.id] === v ? "#fff" : T.body }}>{l}</button>)}
                    </div>
                  </td>
                  {divisions.map((d, i) => (
                    <td key={d.id} style={{ ...td, textAlign: "center", background: tint(DIV_COLORS[i % DIV_COLORS.length], "0D") }}>
                      {shared ? <span style={{ fontSize: 11, fontWeight: 700, color: T.muted }}>From the group</span> : (
                        <label style={{ display: "inline-flex", gap: 5, alignItems: "center", fontSize: 12, cursor: "pointer", color: applies(m.id, d.id) ? T.ink : T.muted }}>
                          <input type="checkbox" checked={applies(m.id, d.id)} onChange={(e) => setFnApplies({ ...fnApplies, [m.id]: { ...(fnApplies[m.id] || {}), [d.id]: e.target.checked } })} />
                          {applies(m.id, d.id) ? "Own team" : "Not needed"}
                        </label>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      {!single && <Note>Shared functions run once for the group, with each division's share when you filter by division. Functions run by each division get their own KPIs, plans and RAPs per division; a division that does not need one does not see it.</Note>}
    </Card>
  );
}
/** Which company is set up: Ocean Blue, a sample company, or another. */
export function useCompany() {
  const { divisions } = useSetup();
  const d0 = divisions[0] || {};
  const key = d0.id === "d1" ? "ob" : divisions.length > 1 ? "group" : d0.id || "none";
  const sample = SAMPLE_REGISTERS[key] ? key : null;
  const name = key === "ob" ? COMPANY.name : divisions.length > 1 ? (d0.name.startsWith("Karoo Ridge") ? "Karoo Ridge Group" : `${d0.name} group`) : d0.name || "This company";
  const sites = divisions.flatMap((d) => d.sites || []);
  return { key, sample, name, sites, divisions };
}

export function SetupProvider({ children }) {
  const [divisions, setDivisions] = useSession("setup:divisions", OCEAN_BLUE);
  const [fnModes, setFnModes] = useSession("setup:fnModes", FN_DEFAULT);
  const [fnApplies, setFnApplies] = useSession("setup:fnApplies", {});
  const [siteInfo, setSiteInfo] = useSession("setup:siteInfo", SITE_INFO);
  const [reportCur, setReportCur] = useSession("setup:reportCur", "ZAR");
  const [sourcing, setSourcing] = useSession("setup:sourcing", SOURCING_DEFAULT);
  const [structure, setStructure] = useSession("setup:structure", "multi");
  const [meetings, setMeetings] = useSession("setup:meetings", MEETINGS_DEFAULT);
  const [levels, setLevels] = useSession("setup:levels", () => Object.fromEntries(STRUCTURES.map((x) => [x.id, x.levels])));
  const sector = divisions[0]?.sector || "mining";
  const setSector = (v) => setDivisions(divisions.map((d, i) => (i ? d : { ...d, sector: v, sel: {} })));
  return <SetupContext.Provider value={{ sector, setSector, structure, setStructure, levels, setLevels, divisions, setDivisions, fnModes, setFnModes, fnApplies, setFnApplies, siteInfo, setSiteInfo, reportCur, setReportCur, sourcing, setSourcing, meetings, setMeetings }}>{children}</SetupContext.Provider>;
}
export const useSetup = () => useContext(SetupContext) || { sector: "mining", setSector() {}, structure: "multi", setStructure() {}, levels: Object.fromEntries(STRUCTURES.map((x) => [x.id, x.levels])), setLevels() {}, divisions: OCEAN_BLUE, setDivisions() {}, fnModes: FN_DEFAULT, setFnModes() {}, fnApplies: {}, setFnApplies() {}, siteInfo: SITE_INFO, setSiteInfo() {}, reportCur: "ZAR", setReportCur() {}, sourcing: SOURCING_DEFAULT, setSourcing() {}, meetings: MEETINGS_DEFAULT, setMeetings() {} };

/** The seven setup steps and their pages, saved with the company. Example companies start part-way. */
export function useSetupSteps() {
  const co = useCompany();
  const { meetings } = useCompanyRecords();
  const example = co.key === "ob" || !!co.sample || co.name === "Karoo Ridge Group";
  const [marks, setMarks] = useSession(`setup:progress:${co.key}`, {});
  const steps = stepsWithStatus(marks, example, { "/mos/meetings": meetings.some((m) => m.isRecurring) });
  return [steps, (paths, status) => setMarks((m) => ({ ...m, ...Object.fromEntries([].concat(paths).map((p) => [p, status])) }))];
}

/** Opens a page of a step, and notes that it has been started. */
const openPart = (part, mark, go) => { if (part.status === "todo" && !part.later) mark(part.path, "progress"); go(part.path, part.module || null); };
const quietBtn = { minHeight: 44, border: "1px solid #BDBDBD", borderRadius: 10, background: "#fff", color: T.ink, padding: "8px 14px", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 };
const mainBtn = { ...quietBtn, background: T.shale, borderColor: T.shale, color: "#fff" };

/** Under every setup page: finish it and go on to the next one. */
export function StepFooter({ path, go }) {
  const [steps, mark] = useSetupSteps();
  const { setup } = useAccess();
  const part = stepOf(steps, path)?.parts.find((p) => p.path === path);
  if (!setup || !part || part.later) return null;
  const next = nextPart(steps, path);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
      <button onClick={() => { if (part.status !== "done") mark(path, "progress"); go("/mos/setup", null); }} style={quietBtn}>Finish later</button>
      <button onClick={() => { mark(path, "done"); if (next) openPart(next, mark, go); else go("/mos/setup", null); }} style={mainBtn}>{next ? `Done, next: ${next.label}` : "Done, back to checklist"} <ArrowRight size={16} aria-hidden="true" /></button>
    </div>
  );
}

/** On a page outside Setup that a step has opened (goals, budget, meetings): where you are, and the way on. */
export function StepStrip({ path, mod, go }) {
  const [steps] = useSetupSteps();
  const { setup } = useAccess();
  const step = stepOf(steps, path), part = step?.parts.find((p) => p.path === path);
  if (!setup || !part?.elsewhere || (part.module || null) !== (part.module ? mod?.id : null)) return null;
  // The page is in daily use too, so this shows only while its setup step is being worked on.
  if (part.status !== "progress" && path !== "/mos/meetings") return null;
  return (
    <section aria-label="Setup step" style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", alignItems: "center", justifyContent: "space-between", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: "10px 16px 14px", marginBottom: 16 }}>
      <span style={{ fontSize: 14, color: T.ink }}><strong>Setup step {steps.indexOf(step) + 1} of {steps.length}: {step.title}</strong>{part.status === "done" ? ". Done" : ""}</span>
      <StepFooter path={path} go={go} />
    </section>
  );
}

export function Checklist({ go, firstDay = false }) {
  const org = useContext(OrgContext);
  const [steps, mark] = useSetupSteps();
  const { setup: canMark } = useAccess();
  const { team, me } = useCompanyRecords();
  const [all, setAll] = useState(false);
  const first = steps.filter((s) => s.first), ready = first.every((s) => s.status === "done");
  const showAll = all || ready;
  const list = showAll ? steps : first;
  const done = list.filter((s) => s.status === "done").length;
  const next = nextPart(steps, null);
  const nextStep = next && stepOf(steps, next.path);
  const name = (team.find((t) => t.uid === me)?.name || "").split(" ")[0];
  const finished = done === steps.length;
  const title = firstDay ? `Welcome${name && !name.includes("@") ? `, ${name}` : ""}` : finished ? "Setup is done" : ready ? "You can run your first meeting" : steps.some((s) => s.status === "done") ? "Set up your organisation" : `Welcome${name && !name.includes("@") ? `, ${name}` : ""}`;
  const sub = finished ? "Come back when your organisation changes." : ready ? "The steps below can wait. Do them when you have time." : "Four short steps, then you can run your first meeting.";
  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 860 }}>
      <header style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 300px" }}>
          <h1 style={{ margin: "0 0 4px", fontSize: 26, fontWeight: 700, color: T.ink }}>{title}</h1>
          <p style={{ margin: 0, fontSize: 15, color: T.body }}>{sub}</p>
        </div>
        {ready && <button onClick={() => go("/mos/review", null)} style={finished ? quietBtn : mainBtn}>Open my meetings</button>}
        <div style={{ minWidth: 180 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.ink, marginBottom: 6 }}>{done} of {list.length} setup steps done</div>
          <div aria-hidden="true" style={{ display: "flex", gap: 4 }}>{list.map((s) => <span key={s.id} style={{ flex: 1, height: 8, borderRadius: 8, background: s.status === "done" ? "#2A8077" : s.status === "progress" ? "#B0683A" : "#CFCFCF" }} />)}</div>
        </div>
      </header>
      <style>{"@media (max-width:760px){.gs-step{align-items:flex-start!important}.gs-step>div{flex-basis:calc(100% - 50px)!important}.gs-step>select{margin-left:50px}.gs-step>div+button{margin-left:50px}}"}</style>
      <ol aria-label="Setup steps" style={{ listStyle: "none", margin: 0, padding: "4px 20px", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 16 }}>
        {list.map((s, i) => {
          const isNext = nextStep?.id === s.id, isDone = s.status === "done";
          const part = s.parts.find((p) => !p.later && p.status !== "done") || s.parts[0];
          return (
            <li key={s.id} className="gs-step" style={{ display: "flex", flexWrap: "wrap", gap: "10px 14px", alignItems: "center", borderTop: i ? `1px solid ${T.line}` : "none", padding: "16px 0" }}>
              <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontSize: 15, fontWeight: 700, background: isDone ? "#2A8077" : isNext ? T.shale : "#EEEEEE", color: isDone || isNext ? "#fff" : T.ink }}>{isDone ? <Check size={18} strokeWidth={3} /> : i + 1}</span>
              <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: T.ink }}>{s.title}</div>
                <div style={{ fontSize: 14, color: T.body }}>{s.id === "org" && org.name ? `From your profile: ${[org.name, org.sectors?.[0]].filter(Boolean).join(", ")}` : s.detail}{!isDone && s.minutes ? `. About ${s.minutes} minutes` : ""}</div>
                {showAll && s.parts.length > 1 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>{s.parts.map((p) => { const st = STEP_STATUS[p.status], I = st.icon; return <button key={p.path} onClick={() => openPart(p, canMark ? mark : () => {}, go)} style={{ ...quietBtn, minHeight: 36, padding: "4px 10px", fontSize: 13, fontWeight: 600, gap: 6 }}>{!p.later && <I size={15} color={st.color} aria-hidden="true" />}{p.label}{!p.later && <span style={{ position: "absolute", left: -9999 }}>, {st.label.toLowerCase()}</span>}</button>; })}</div>}
              </div>
              {showAll && canMark && <select aria-label={`Status of ${s.title}`} value={s.status} onChange={(e) => mark(s.parts.filter((p) => !p.later).map((p) => p.path), e.target.value)} style={{ ...quietBtn, padding: "8px 10px", fontSize: 13, color: STEP_STATUS[s.status].color }}>
                {Object.entries(STEP_STATUS).map(([id, x]) => <option key={id} value={id}>{x.label}</option>)}
              </select>}
              <button onClick={() => openPart(part, canMark ? mark : () => {}, go)} aria-label={`${isDone ? "Open" : s.status === "progress" ? "Continue" : "Start"} ${s.title}`} style={{ ...(isNext ? mainBtn : quietBtn), minWidth: 96 }}>{isDone ? "Open" : s.status === "progress" ? "Continue" : "Start"}</button>
            </li>
          );
        })}
      </ol>
      {!ready && <p style={{ margin: 0, fontSize: 14, color: T.body }}>{all ? "You can do these in any order. " : "Goals, contracts and budgets can wait. "}<button onClick={() => setAll(!all)} style={{ border: 0, background: "none", padding: "8px 0", font: "inherit", fontWeight: 700, color: T.shale, textDecoration: "underline", cursor: "pointer" }}>{all ? "Show the first four only" : "See all seven steps"}</button></p>}
    </div>
  );
}

function Tree({ nodes, depth = 0 }) {
  return nodes.map((n) => (
    <div key={`${depth}-${n.name}`}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0 8px 10px", marginLeft: `min(${depth * 26}px, ${depth * 4}vw)`, borderLeft: depth ? `2px solid ${T.line}` : "none" }}>
        <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: 8, display: "grid", placeItems: "center", background: depth === 0 ? T.shale : depth === 1 ? T.hivisSoft : "#F2F2F2" }}>
          <MapPin size={15} color={depth === 0 ? "#fff" : T.ink} aria-hidden="true" />
        </span>
        <span style={{ fontWeight: depth < 2 ? 700 : 500, color: T.ink, fontSize: 14 }}>{n.name}</span>
        <Pill>{n.type}</Pill>
      </div>
      {n.children && <Tree nodes={n.children} depth={depth + 1} />}
    </div>
  ));
}

function CompanyPage({ go }) {
  const { sector, structure, setStructure, levels, setLevels, divisions } = useSetup();
  const co = useCompany();
  const pack = SECTOR_PACKS[sector] || SECTOR_PACKS.mining;
  const base = STRUCTURES.find((x) => x.id === structure);
  // A group's tree is built from the divisions chosen in the sector pack step.
  const groupName = divisions[0]?.name.startsWith("Karoo Ridge") ? "Karoo Ridge Group" : COMPANY.name;
  const t = structure === "group" && divisions.length ? { ...base, tree: [{ name: groupName, type: "Group", children: divisions.map((d) => ({ name: d.name, type: `Division: ${SECTOR_LIBRARY[d.sector].name}`, children: d.sites.map((st) => ({ name: st, type: "Site", children: (d.contracts || []).filter((c) => c.site === st).map((c) => ({ name: c.name, type: "Contract", children: c.services.map((sv) => ({ name: sv, type: "Service" })) })) })) })) }] } : base;
  const options = [...new Set(["Group", "Division", "Region", "Company", "Site", "Head office", ...pack.levels, "Contract", "Equipment group", "Asset"])];
  const setLevel = (i) => (e) => setLevels({ ...levels, [structure]: levels[structure].map((l, n) => (n === i ? e.target.value : l)) });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Operating structure", "/digital-twin/setup/guide"], ["My Profile", "/profile"]]} />
      <Card title="How is the organisation structured?" aside={`Using the ${pack.name.toLowerCase()} pack's level names`}>
        <div role="radiogroup" aria-label="Structure type" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {STRUCTURES.map((x) => {
            const on = x.id === structure;
            return (
              <button key={x.id} role="radio" aria-checked={on} onClick={() => setStructure(x.id)} style={{ all: "unset", cursor: "pointer", border: `2px solid ${on ? T.brand : T.line}`, borderRadius: 12, padding: 12, background: on ? T.cream : "#fff" }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: T.ink }}>{x.name}</div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 4, lineHeight: 1.4 }}>{x.detail}</div>
              </button>
            );
          })}
        </div>
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: T.muted, marginBottom: 6 }}>Levels, top to bottom (choose from your sector's names, or rename)</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {levels[structure].map((l, i) => (
              <React.Fragment key={i}>
                {i > 0 && <ChevronRight size={14} color={T.muted} aria-hidden="true" />}
                <select aria-label={`Level ${i + 1}`} value={l} onChange={setLevel(i)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, color: T.ink, background: "#fff" }}>
                  {[...new Set([l, ...options])].map((o) => <option key={o}>{o}</option>)}
                </select>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 16, marginTop: 16 }}>
          <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}><Tree nodes={t.tree} /></div>
          <div style={{ fontSize: 13, color: T.body, lineHeight: 1.6 }}>
            <strong style={{ color: T.ink }}>How Growth Suite handles this structure</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              <li>The header gets a <em>where</em> selector for each level, beside the function chips.</li>
              <li>Numbers roll up the tree: volumes and costs add; rates such as availability are weighted by hours.</li>
              <li>A level with only one member folds away, so a single operation never sees a scope picker.</li>
              <li>Head office is a site with no production: it carries overheads and people, not tonnes.</li>
              {structure === "group" && <li>Each division can use its own sector pack, and strategy cascades group, division, function.</li>}
              {structure === "integrated" && <li>Value-chain stages are both a level and a slicer, so you can see pit to port end to end or one stage at a time. Contractors running a stage use their own Growth Suite and feed it into the mine's view; hand-overs between stages (ROM to plant, plant to rail) are tracked like hand-overs between functions.</li>}
            </ul>
          </div>
        </div>
      </Card>
      <FunctionsGrid />
      <SourcingCard />
      <IntercoCard />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 16 }}>
        <CompanyDetails key={co.key} coKey={co.key} name={co.name} sites={co.sites} sector={pack.name} />
        <SiteTree key={`t${co.key}`} coKey={co.key} title={co.key === "ob" ? "Inside the sites" : "Sites and areas"} initial={co.key === "ob" ? SITES : co.sites.map((x) => ({ name: x, type: "Site" }))} />
      </div>
      <Card title="Structure diagram" aside="Drag to rearrange; everything else hangs off this structure">
        <DiagramTree saveAs="setup:structureTree" initial={STRUCTURE_NODES} editable />
      </Card>
    </div>
  );
}

const UNIT = { "R/t": "tonne", "R/bcm": "bcm", "R/m drilled": "metre drilled", "R/h per machine": "hour per machine" };
function ContractsPage({ go }) {
  const co = useCompany();
  const initial = co.key === "ob"
    ? [{ client: CONTRACT.client, name: "Load and haul, Pit 2", term: CONTRACT.term, value: CONTRACT.value, scope: CONTRACT.scope.map((x) => ({ line: x.line, rate: x.rate, unit: UNIT[x.unit] || x.unit, volume: x.volume })), slas: CONTRACT.slas.map(([what, target]) => ({ what, target })) }]
    : co.divisions.flatMap((d) => (d.contracts || []).map((c) => ({ client: c.client, name: c.name, term: "To confirm", value: "To confirm", scope: (c.services || []).map((sv) => ({ line: sv, rate: "", unit: "month", volume: "" })), slas: [] })));
  const awards = co.key === "ob" ? [{ client: "Sable Coal", name: "Pit 5 trial: load and haul", from: "Commercial: bid won", term: "6 months", value: "R14m", scope: [{ line: "Load and haul coal, trial", rate: 19.2, unit: "tonne", volume: "120 kt" }] }] : [];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Operating Model", "/Strategy"]]} />
      <ContractsEditor key={co.key} coKey={co.key} initial={initial.length ? initial : [{ client: "First customer", name: "Contract", term: "To confirm", value: "To confirm", scope: [], slas: [], draft: true }]} awards={awards}
        owners={DOWNTIME_CODES.map((d) => ({ code: d.code, owner: d.owner }))} ownerList={["Contractor", "Customer", "Force majeure"]} />
    </div>
  );
}

const ASSET_COLS = [{ key: "id", label: "Asset", required: true }, { key: "group", label: "Group", required: true }, { key: "model", label: "Make and model", width: 170 }, { key: "ownership", label: "Ownership", options: ["Owned", "Leased", "Rented", "Loaned", "Hired"] }, { key: "hours", label: "Engine hours", num: true }, { key: "status", label: "Status", options: ["Active", "Down", "Standby", "Disposed"] }];
const MODEL_COLS = [{ key: "model", label: "Model", width: 140 }, { key: "group", label: "Group" }, { key: "count", label: "Fleet", num: true }, { key: "capacity", label: "Capacity" }, { key: "fill", label: "Fill factor" }, { key: "fuel", label: "Fuel burn L/h (low, medium, high)", width: 150 }, { key: "avail", label: "OEM availability %", num: true }, { key: "rate", label: "Productivity", width: 150 }, { key: "service", label: "Service interval" }, { key: "source", label: "Source", width: 150 }];
function AssetsPage({ go }) {
  const co = useCompany();
  const owned = { Owned: [T.shale, "#EEEEEE"], Leased: [T.warn, T.warnSoft], Rented: ["#8E5BA8", "#F1E9F5"], Hired: ["#8E5BA8", "#F1E9F5"], Loaned: [T.muted, "#F2F2F2"] };
  const init = co.key === "ob" ? ASSETS.map((a) => ({ ...a })) : co.sample ? SAMPLE_REGISTERS[co.sample].rows.map((r) => ({ id: r[4], group: r[2], model: r[3], ownership: "Owned", hours: "", status: "Active" })) : [];
  const [assets, setAssets] = useSession(`assets:${co.key}`, init);
  const [models, setModels] = useSession(`models:${co.key}`, () => (co.key === "ob" ? ASSET_MODELS.map((m) => ({ ...m, fuel: m.fuel.join(" · ") })) : []));
  const [awards, setAwards] = useSession(`assetAwards:${co.key}`, co.key === "ob" ? [{ id: "WB-01", group: "Water bowsers", model: "Volvo A40 water bowser", ownership: "Hired", hours: "", status: "Active", from: "Supply award: water bowser hire, 6 months" }] : []);
  const [msg, setMsg] = useState("");
  const hb = React.useRef(null);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Asset setup", "/digital-twin/setup/asset-setup"]]} />
      {awards.length > 0 && (
        <Card title="Bought or hired through Supply" aside="Add them to the register">
          {awards.map((a, i) => (
            <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", fontSize: 13, flexWrap: "wrap" }}>
              <span><strong style={{ color: T.ink }}>{a.id}</strong> {a.model} · <span style={{ color: T.muted }}>{a.from}</span></span>
              <button onClick={() => { const { from, ...rest } = a; setAssets([...assets, rest]); setAwards(awards.filter((_, j) => j !== i)); setMsg(`${a.id} added to the register.`); }} style={dark}><Plus size={13} aria-hidden="true" /> Add to register</button>
            </div>
          ))}
        </Card>
      )}
      <EditableCard title="Asset register" aside={`${assets.length} asset${assets.length === 1 ? "" : "s"} in ${new Set(assets.map((a) => a.group)).size} groups`} label="asset"
        cols={ASSET_COLS} rows={assets} setRows={setAssets} blank={{ id: "", group: "", model: "", ownership: "Owned", hours: "", status: "Active" }}
        render={{ ownership: (v) => <Pill color={(owned[v] || owned.Owned)[0]} bg={(owned[v] || owned.Owned)[1]}>{v}</Pill>, hours: (v) => (v === "" ? "–" : Number(v).toLocaleString("en-ZA")), status: (v) => <Pill color={v === "Active" ? T.good : v === "Down" ? T.bad : T.muted} bg={v === "Active" ? T.goodSoft : v === "Down" ? T.badSoft : "#F2F2F2"}>{v}</Pill> }}
        extra={<><ImportCsv cols={ASSET_COLS} onRows={(rows) => { setAssets([...assets, ...rows.map((r) => ({ ownership: "Owned", status: "Active", ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== "")) }))]); setMsg(`${rows.length} asset${rows.length === 1 ? "" : "s"} imported.`); }} template={{ name: "Asset register template.csv", example: { id: "HT-21", group: "Haul trucks", model: "Cat 777G", ownership: "Owned", hours: "12400", status: "Active" } }} />{msg && <span role="status" style={{ fontSize: 12, color: T.good, fontWeight: 600 }}>{msg}</span>}</>}
        note="Ownership can be owned, leased, rented, hired or loaned; it drives cost per hour and the capex view." />
      <EditableCard title="Models and OEM data" aside="Set once per model; it becomes the OEM benchmark on every chart" label="model" cols={MODEL_COLS} rows={models} setRows={setModels}
        blank={{ model: "", group: "", count: "", capacity: "", fill: "", fuel: "", avail: "", rate: "", service: "", source: "" }} render={{ avail: (v) => (v === "" ? "–" : `${v}%`) }}
        extra={<><input ref={hb} type="file" accept=".pdf,application/pdf" aria-label="Choose an OEM handbook" style={{ display: "none" }} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setMsg(`${f.name} attached. When Growth Suite is live, AI reads it and suggests model figures for you to confirm.`); }} /><button onClick={() => hb.current.click()} style={btn}><Upload size={15} aria-hidden="true" /> Upload OEM handbook</button></>}
        note="Fuel burn at the duty you run becomes the OEM line on fuel charts; OEM availability becomes the line on availability charts." />
    </div>
  );
}

function TeamsPage({ go }) {
  const co = useCompany();
  const onColor = { Day: [T.ink, T.hivisSoft], Night: ["#fff", T.shale], Off: [T.muted, "#F2F2F2"] };
  const [pat, setPat] = useSession(`pattern:${co.key}`, () => ({ name: SHIFT_PATTERN.name, cycle: SHIFT_PATTERN.cycle }));
  const [shifts, setShifts] = useSession(`shifts:${co.key}`, () => SHIFT_PATTERN.shifts.map((x) => ({ ...x })));
  const [crews, setCrews] = useSession(`crews:${co.key}`, () => SHIFT_PATTERN.crews.map((x) => ({ ...x })));
  const [edit, setEdit] = useState(false);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Team setup", "/digital-twin/setup/shifts"]]} />
      <Card title="Shift pattern" aside={<button onClick={() => setEdit(!edit)} style={edit ? dark : btn} aria-pressed={edit}>{edit ? "Done" : "Change pattern"}</button>}>
        {edit
          ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
              <label style={{ display: "grid", gap: 3, fontSize: 12, color: T.muted }}>Pattern<input aria-label="Pattern" style={fld} value={pat.name} onChange={(e) => setPat({ ...pat, name: e.target.value })} /></label>
              <label style={{ display: "grid", gap: 3, fontSize: 12, color: T.muted }}>Cycle<input aria-label="Cycle" style={fld} value={pat.cycle} onChange={(e) => setPat({ ...pat, cycle: e.target.value })} /></label>
            </div>
          : <><div style={{ fontSize: 16, fontWeight: 700, color: T.ink }}>{pat.name}</div><div style={{ fontSize: 13, color: T.body }}>{pat.cycle}</div></>}
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16 }}>
        <EditableCard title="Shifts" label="shift" cols={[{ key: "name", label: "Shift" }, { key: "time", label: "Times" }]} rows={shifts} setRows={setShifts} blank={{ name: "", time: "" }} />
        <EditableCard title="Crews" aside="Who is on today" label="crew" cols={[{ key: "crew", label: "Crew" }, { key: "supervisor", label: "Supervisor" }, { key: "size", label: "People", num: true }, { key: "on", label: "On today", options: ["Day", "Night", "Off"] }]}
          rows={crews} setRows={setCrews} blank={{ crew: "", supervisor: "", size: "", on: "Off" }} render={{ crew: (v) => `Crew ${v}`, on: (v) => <Pill color={(onColor[v] || onColor.Off)[0]} bg={(onColor[v] || onColor.Off)[1]}>{v === "Off" ? "Off" : `${v} shift`}</Pill> }} />
      </div>
    </div>
  );
}

const PEOPLE_COLS = [{ key: "name", label: "Name", required: true }, { key: "email", label: "Email", width: 190 }, { key: "role", label: "Growth Suite role", options: ROLES.map((r) => r.role) }, { key: "crew", label: "Team or crew" }, { key: "status", label: "Status", options: ["Active", "Invite ready", "Left"] }];
/** The people on the MOS for a company; Ocean Blue has sample people. Shared with Access and roles. */
export const defaultPeople = (key) => (key === "ob" ? [{ name: "S. Dlamini", email: "s.dlamini@oceanblue.example", role: "Shift supervisor", crew: "Crew A", status: "Active" }, { name: "B. Mthembu", email: "b.mthembu@oceanblue.example", role: "Engineering foreman", crew: "Workshop", status: "Active" }, { name: "K. Ndlovu", email: "k.ndlovu@oceanblue.example", role: "Planner", crew: "Engineering", status: "Active" }, { name: "N. Khumalo", email: "n.khumalo@oceanblue.example", role: "Tally clerk", crew: "Crew A", status: "Active" }, { name: "R. Naidoo", email: "r.naidoo@oceanblue.example", role: "Financial manager", crew: "Head office", status: "Active" }] : []);

function PeopleList() {
  const co = useCompany();
  const [people, setPeople] = useSession(`people:${co.key}`, () => defaultPeople(co.key));
  const [from, setFrom] = useSession(`peopleFrom:${co.key}`, co.key === "ob" ? [{ name: "T. Ndaba", role: "Engineering intern", crew: "Workshop", from: "My Requests: Interns (placed)" }, { name: "Dr L. Moyo", role: "Advisory board member", crew: "Board", from: "My Requests: Advisors (appointed)" }] : []);
  const [inv, setInv] = useState(null);
  const [msg, setMsg] = useState("");
  return (
    <>
      {from.length > 0 && (
        <Card title="Placed or appointed through My Requests" aside="Add them so they count in coverage and the org chart">
          {from.map((p, i) => (
            <div key={p.name} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", fontSize: 13, padding: "4px 0", flexWrap: "wrap" }}>
              <span><strong style={{ color: T.ink }}>{p.name}</strong>, {p.role} · <span style={{ color: T.muted }}>{p.from}</span></span>
              <button onClick={() => { setPeople([...people, { name: p.name, email: "", role: p.role.includes("intern") ? "Shift supervisor" : "Managing director", crew: p.crew, status: "Invite ready" }]); setFrom(from.filter((_, j) => j !== i)); setMsg(`${p.name} added. Check their role.`); }} style={dark}><Plus size={13} aria-hidden="true" /> Add</button>
            </div>
          ))}
        </Card>
      )}
      <EditableCard title="People" aside={`${people.length} in Growth Suite`} label="person" cols={PEOPLE_COLS} rows={people} setRows={setPeople} blank={{ name: "", email: "", role: ROLES[0].role, crew: "", status: "Invite ready" }}
        render={{ status: (v) => <Pill color={v === "Active" ? T.good : v === "Left" ? T.muted : T.warn} bg={v === "Active" ? T.goodSoft : v === "Left" ? "#F2F2F2" : T.warnSoft}>{v}</Pill> }}
        extra={<>
          <button onClick={() => setInv({ name: "", email: "", role: ROLES[2].role })} style={btn}><Plus size={15} aria-hidden="true" /> Invite a person</button>
          <ImportCsv label="Import staff list" cols={PEOPLE_COLS.slice(0, 4)} onRows={(rows) => { setPeople([...people, ...rows.map((r) => ({ ...r, role: ROLES.some((x) => x.role === r.role) ? r.role : ROLES[2].role, status: "Invite ready" }))]); setMsg(`${rows.length} people imported.`); }} template={{ name: "Staff list template.csv", example: { name: "N. Zulu", email: "n.zulu@company.co.za", role: "Shift supervisor", crew: "Crew B" } }} />
          {msg && <span role="status" style={{ fontSize: 12, color: T.good, fontWeight: 600 }}>{msg}</span>}
        </>}
        note="Invites go out when Growth Suite is live. A person who leaves stays in the history; IT gets the leaver handoff." />
      {inv && (
        <form onSubmit={(e) => { e.preventDefault(); if (inv.name.trim() && /@/.test(inv.email)) { setPeople([...people, { ...inv, crew: "", status: "Invite ready" }]); setInv(null); setMsg(`Invite ready for ${inv.name}.`); } }} style={{ display: "flex", gap: 8, flexWrap: "wrap", background: T.cream, borderRadius: 12, padding: 12 }}>
          <input aria-label="Name" placeholder="Name" value={inv.name} onChange={(e) => setInv({ ...inv, name: e.target.value })} style={{ ...fld, width: 180 }} />
          <input aria-label="Email" placeholder="Email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} style={{ ...fld, width: 220 }} />
          <select aria-label="Growth Suite role" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })} style={{ ...fld, width: 200 }}>{ROLES.map((r) => <option key={r.role}>{r.role}</option>)}</select>
          <button type="submit" style={dark}>Invite</button><button type="button" onClick={() => setInv(null)} style={btn}>Cancel</button>
        </form>
      )}
    </>
  );
}

function PeoplePage({ go }) {
  const { divisions, siteInfo } = useSetup();
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["People Performance", "/People"], ["Team setup", "/digital-twin/setup/shifts"]]} />
      <PeopleList />
      <Card title="Roles" aside="What each role can do">
        <Table>
          <thead><tr>{["Role", "Module", "Can do"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{ROLES.map((r) => (
            <tr key={r.role}>
              <td style={{ ...td, fontWeight: 700, color: T.ink }}>{r.role}</td>
              <td style={td}><ModuleTag module={moduleById(r.module)} /></td>
              <td style={td}><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{r.rights.map((x) => <Pill key={x}>{x}</Pill>)}</div></td>
            </tr>
          ))}</tbody>
        </Table>
        <Note>People only see what their role allows. Investors, catalysts and advisors see only what the company shares with them.</Note>
      </Card>
      <LegalAppointments divisions={divisions} siteInfo={siteInfo} />
      <Card title="Org chart" aside="Drag people or teams to change who they report to">
        <DiagramTree saveAs="setup:orgTree" initial={ORG_NODES} editable />
      </Card>
    </div>
  );
}

// Start from your profile: the offerings on the business's BIG profile become a first draft of the operating
// structure (replaces the old capability-to-twin converter). Nothing is written until the person confirms.
const OFFERINGS = [
  { id: "haul", name: "Coal and overburden haulage", groups: ["Haul trucks", "Excavators", "Water bowsers"], crews: ["Day shift", "Night shift"] },
  { id: "hire", name: "Plant hire with operators", groups: ["Excavators", "Front-end loaders", "Graders"], crews: ["Operators pool"] },
  { id: "roads", name: "Haul road maintenance", groups: ["Graders", "Water bowsers", "Rollers"], crews: ["Roads crew"] },
];
function StartFromProfile({ go }) {
  const [f, setF] = useState({ offer: "", site: "", contract: "", client: "" });
  const [done, setDone] = useSession("setup:fromProfile", "");
  const o = OFFERINGS.find((x) => x.id === f.offer);
  const fld2 = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit" };
  return (
    <Card title="Start from your profile" aside="Optional: drafts the structure from what you offer on BIG">
      {done ? <div role="status" style={{ fontSize: 13, color: T.good }}>{done} Review it in Company and structure, then Assets. <button onClick={() => go && go("/mos/setup/company")} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Go there</button></div> : <div style={{ display: "grid", gap: 8 }}>
        <div role="radiogroup" aria-label="Offering from your profile" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{OFFERINGS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={f.offer === x.id} onClick={() => setF({ ...f, offer: x.id })} style={{ border: `1px solid ${f.offer === x.id ? T.shale : T.line}`, background: f.offer === x.id ? T.shale : "#fff", color: f.offer === x.id ? "#fff" : T.ink, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{x.name}</button>)}</div>
        {o && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{[["site", "Site"], ["contract", "Contract"], ["client", "Client"]].map(([k, l]) => <input key={k} aria-label={`${l} for the draft`} placeholder={l} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} style={fld2} />)}</div>}
        {o && f.site && <div style={{ fontSize: 13, color: T.body, background: T.cream, borderRadius: 10, padding: 10 }}><strong style={{ color: T.ink }}>Draft:</strong> {f.site}{f.contract ? ` → ${f.contract}` : ""}{f.client ? ` for ${f.client}` : ""} → equipment groups: {o.groups.join(", ")} → crews: {o.crews.join(", ")}. Nothing is saved until you confirm.</div>}
        <div><button disabled={!o || !f.site} onClick={() => setDone(`Draft created for ${o.name} at ${f.site}.`)} style={{ border: "none", background: o && f.site ? T.shale : "#BDBDBD", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: o && f.site ? "pointer" : "not-allowed" }}>Use this draft</button></div>
      </div>}
    </Card>
  );
}

function SectorPackPage({ go }) {
  const { divisions, setDivisions, setStructure, setFnApplies, setFnModes, siteInfo, setSiteInfo, reportCur, setReportCur } = useSetup();
  const bucketColor = { "Engineering delay": T.bad, "Operational delay": T.hivis, Standby: "#BDBDBD" };
  const sector = divisions[0]?.sector || "mining";
  const pack = SECTOR_PACKS[sector] || SECTOR_PACKS.mining;
  const example = (k) => {
    const presets = { karoo: [KAROO, "group", KAROO_APPLIES], ob: [OCEAN_BLUE, "multi", {}], wash: [WASHBAY, "single", {}], shut: [SHUTDOWNS, "multi", {}], fuel: [FUELSERV, "multi", {}], site: [SITESERV, "multi", {}], civils: [CIVILS, "multi", {}], plant: [PLANT, "multi", {}], haul: [HAULAGE, "single", {}] };
    const [d, st, ap] = presets[k] || presets.ob;
    setDivisions(d); setStructure(st); setFnApplies(ap); setFnModes(FN_DEFAULT);
  };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <StartFromProfile go={go} />
      <BuildsOn go={go} items={[["Downtime master codes", "/digital-twin/operations/downtime"], ["Asset setup: equipment groups", "/digital-twin/setup/asset-setup"]]} />
      <SectorSetup divisions={divisions} setDivisions={setDivisions} onExample={example} siteInfo={siteInfo} setSiteInfo={setSiteInfo} reportCur={reportCur} setReportCur={setReportCur} />
      <Card title="Downtime codes" aside="Top level shown; each has detailed codes underneath">
        {sector === "mining" ? (
          <Grid min={240} gap={10}>
            {DOWNTIME_CODES.map((d) => (
              <div key={d.code} style={{ border: `1px solid ${T.line}`, borderLeft: `4px solid ${bucketColor[d.bucket]}`, borderRadius: 10, padding: "10px 12px" }}>
                <div style={{ fontWeight: 600, color: T.ink, fontSize: 14 }}>{d.code}</div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{d.bucket}{d.planned ? ", planned" : ""} · owner: {d.owner}</div>
              </div>
            ))}
          </Grid>
        ) : <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{pack.downtime.map((d) => <Pill key={d} color={T.ink} bg="#F2F2F2">{d}</Pill>)}</div>}
        <Note>Each code maps to a time bucket, so every lost hour lands in availability or utilisation automatically.</Note>
      </Card>
      <Note>Default KPIs for each sector and service are switched on under KPIs and targets, so they are set up in one place.</Note>
    </div>
  );
}

const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const BLANK_MEETING = { name: "", tier: "2", chair: "", module: "", repeat: "weekly", startDate: "", time: "09:00" };
const REPEAT_TIER = { daily: "1", weekdays: "1", weekly: "2", monthly: "3", quarterly: "3" };
const TIER_WORDS = ["0: shift", "1: daily", "2: weekly", "3: monthly", "4: board"];
const flabel = { display: "grid", gap: 4, fontSize: 12, fontWeight: 600, color: T.body };

export function MeetingsSetupPage({ go }) {
  const { meetings: starting, setMeetings } = useSetup();
  const { meetings: company, change, state, team, me } = useCompanyRecords();
  const meetings = mergeMeetings(starting, company);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { text, bad }
  const failed = (e) => { console.error("Could not save the meeting:", e?.code || e?.message); setMsg({ bad: true, text: e?.code || !e?.message ? "We couldn't save this meeting. Check your connection and try again." : e.message }); };
  // Booked as a company meeting, the same record My Calendar uses.
  const book = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.chair.trim() || !f.startDate || busy) return;
    setBusy(true); setMsg(null);
    try {
      const m = newCompanyMeeting(f);
      await change((list) => [...list, m]);
      setMsg({ text: `${m.title} is booked. It is on My Calendar and in Meeting screens.` }); setF(null);
    } catch (x) { failed(x); }
    setBusy(false);
  };
  const openInCalendar = (m) => go(`/calendar?meeting=${encodeURIComponent(m.companyMeetingId)}#company-meetings`, null, true);
  const toggle = (m, j) => {
    if (!m.companyMeetingId) { setMeetings(starting.map((x) => (x.id === m.id ? { ...x, ps: x.ps.map((v, k) => (k === j ? !v : v)) } : x))); return; }
    const field = { 5: "placeSet", 6: "payoffSet" }[j];
    if (!field) { openInCalendar(m); return; }
    change((list) => list.map((x) => (x.id === m.companyMeetingId ? { ...x, [field]: !x[field], updatedAt: new Date().toISOString() } : x))).catch(failed);
  };
  const startForm = (patch) => { setMsg(null); setF({ ...BLANK_MEETING, ...patch }); };
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ready = f && f.name.trim() && f.chair.trim() && f.startDate && !busy;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Company meetings and actions", "/calendar#company-meetings"]]} />
      <Card title="Meetings and the 7Ps" aside="The same meetings show on My Calendar, the meeting screens and each function's page. A meeting is ready when all seven are set.">
        <div style={{ marginBottom: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={() => startForm({})} disabled={state === "unavailable"} style={btn}><Plus size={15} aria-hidden="true" /> Add meeting</button>
          {state === "ready" && !f && !company.some((m) => m.isRecurring) && <button onClick={() => startForm({ screenId: "scorecard", name: "Weekly management scorecard", chair: team.find((t) => t.uid === me)?.name || "Managing director", startDate: nextMonday(), time: "08:00" })} style={dark}>Book our suggested weekly meeting</button>}
          {state === "unavailable" && <span role="status" style={{ fontSize: 12, color: T.warn }}>We can't reach your company meetings right now. Reload the page to try again.</span>}
          {msg && <span role={msg.bad ? "alert" : "status"} style={{ fontSize: 13, color: msg.bad ? T.bad : T.good }}>{msg.text}</span>}
        </div>
        {f && (
          <form onSubmit={book} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, alignItems: "end", background: T.cream, borderRadius: 12, padding: 12, marginBottom: 12 }}>
            <label style={flabel}>Meeting<input placeholder="e.g. Weekly fuel review" value={f.name} onChange={on("name")} style={fld} /></label>
            <label style={flabel}>Chair<input placeholder="e.g. Stores officer" value={f.chair} onChange={on("chair")} style={fld} /></label>
            <label style={flabel}>Function<select value={f.module} onChange={on("module")} style={fld}><option value="">Whole company</option>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
            <label style={flabel}>How often<select value={f.repeat} onChange={(e) => setF({ ...f, repeat: e.target.value, tier: REPEAT_TIER[e.target.value] || f.tier })} style={fld}>{REPEAT_OPTIONS.filter((o) => o.value !== "custom").map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
            <label style={flabel}>First date<input type="date" min={todayISO()} value={f.startDate} onChange={on("startDate")} style={fld} /></label>
            <label style={flabel}>Time<input type="time" value={f.time} onChange={on("time")} style={fld} /></label>
            <label style={flabel}>Tier<select value={f.tier} onChange={on("tier")} style={fld}>{TIER_WORDS.map((l, t) => <option key={t} value={t}>{l}</option>)}</select></label>
            <div style={{ display: "flex", gap: 6 }}><button type="submit" disabled={!ready} style={{ ...dark, opacity: ready ? 1 : 0.5 }}>{busy ? "Booking…" : "Book meeting"}</button><button type="button" onClick={() => setF(null)} style={btn}>Cancel</button></div>
          </form>
        )}
        <Table>
          <thead><tr><th style={th}>Meeting</th>{SEVEN_PS.map((p) => <th key={p} style={{ ...th, textAlign: "center" }}>{p}</th>)}<th style={th}>Ready</th><th style={th}><span style={{ position: "absolute", left: -9999 }}>Remove</span></th></tr></thead>
          <tbody>{meetings.map((m) => {
            const ready = m.ps.every(Boolean);
            return (
              <tr key={m.id}>
                <td style={td}><span style={{ display: "inline-grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, background: T.shale, color: "#fff", fontWeight: 700, fontSize: 11, marginRight: 8 }}>T{m.tier}</span><strong style={{ color: T.ink }}>{m.name}</strong><div style={{ fontSize: 11, color: T.muted, marginLeft: 36 }}>{m.cadence} · {m.chair}{!hasDate(m) && <> · <strong style={{ color: T.warn }}>No date, so not on the calendar</strong> <button onClick={() => { startForm({ name: m.name, chair: m.chair, module: m.module || "", tier: String(m.tier), screenId: m.id }); window.scrollTo(0, 0); }} style={{ ...btn, padding: "2px 8px", fontSize: 11 }}>Give it a date</button></>}</div></td>
                {m.ps.map((ok, j) => <td key={j} style={{ ...td, textAlign: "center" }}><button onClick={() => toggle(m, j)} aria-label={`${SEVEN_PS[j]} for ${m.name}: ${ok ? "set" : "not set"}`} aria-pressed={ok} style={{ all: "unset", cursor: "pointer" }}>{ok ? <CircleCheck size={18} color={T.good} aria-hidden="true" /> : <Circle size={18} color="#D0D0D0" aria-hidden="true" />}</button></td>)}
                <td style={td}><Pill color={ready ? T.good : T.warn} bg={ready ? T.goodSoft : T.warnSoft}>{ready ? "Ready" : "Incomplete"}</Pill></td>
                <td style={td}>{m.companyMeetingId ? <button onClick={() => openInCalendar(m)} aria-label={`Open ${m.name} in My Calendar`} style={{ ...btn, padding: "4px 9px" }}>Open</button> : <button onClick={() => setMeetings(starting.filter((x) => x.id !== m.id))} aria-label={`Remove ${m.name}`} style={{ ...btn, padding: "4px 7px" }}><X size={13} aria-hidden="true" /></button>}</td>
              </tr>
            );
          })}</tbody>
        </Table>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Click a circle to mark one of the 7Ps as set or not set. For a meeting booked with a date, the first five fill in from the meeting itself: click one to open it.</div>
      </Card>
    </div>
  );
}

// Systems a company might run, with the history we ask for. [name, product, what it feeds, status, how often its data comes, months of history loaded]
const SYSTEMS = [
  ["Fleet telematics", "Cat VisionLink", "Machine hours, fuel, location", "connected", "Daily", 36],
  ["Weighbridge", "Export file (CSV)", "Tonnes per load", "connected", "Daily", 30],
  ["Accounting", "Sage Business Cloud", "Costs, invoices, debtors", "import", "Monthly", 36],
  ["Payroll", "Sage Payroll", "Hours, overtime, leave", "import", "Weekly", 18],
  ["Procurement", "Not chosen yet", "Requests, orders, receipts, supplier invoices", "manual", "Daily", 0],
  ["Downtime", "No system", "Delays by code and owner", "manual", "Daily", 14],
  ["Work orders", "No system", "Maintenance jobs and parts", "manual", "Daily", 6],
];
const HISTORY_OPTIONS = [36, 24, 18, 12, 6, 0];

function HistoryUpload({ name, got, onFile }) {
  const ref = React.useRef(null);
  return (
    <span style={{ display: "inline-grid", gap: 3 }}>
      <input ref={ref} type="file" aria-label={`Choose a history file for ${name}`} style={{ display: "none" }} onChange={(e) => { if (e.target.files[0]) onFile(e.target.files[0].name); e.target.value = ""; }} />
      <button onClick={() => ref.current.click()} style={btn}><Upload size={14} aria-hidden="true" /> Upload history</button>
      {got && <span role="status" style={{ fontSize: 11, color: T.good, display: "inline-flex", gap: 4, alignItems: "center" }}><FileText size={11} aria-hidden="true" />{got} received; months are counted after it is checked</span>}
    </span>
  );
}

function DataSourcesPage({ go }) {
  const st = { connected: [T.good, T.goodSoft, "Connected"], import: [T.shale, "#EEEEEE", "Import"], manual: [T.warn, T.warnSoft, "Manual capture"] };
  const [systems, setSystems] = useSession("setup:systems", SYSTEMS);
  const [draft, setDraft] = useState({ name: "", product: "", feeds: "" });
  const setRow = (i, k, v) => setSystems(systems.map((r, j) => (j === i ? Object.assign([...r], { [k]: v }) : r)));
  const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
  const full = systems.filter((r) => r[5] >= 36).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Operational data sources", "/digital-twin/setup/imports"]]} />
      <div style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: "14px 18px", fontSize: 14, lineHeight: 1.55 }}>
        <strong>Load three years of history from each system if you can.</strong> If you only have 24 months, or less, load what you have. Growth Suite uses it for the baseline, for your best day, week and month on every KPI chart, and for forecasts.
      </div>
      <Card title="Your systems" aside={`${full} of ${systems.length} with three years of history`}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead><tr>{["System", "Feeds", "Status", "Data comes", "History loaded", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{systems.map((r, i) => {
              const [fg, bg, label] = st[r[3]];
              const h = r[5]; const hc = h >= 36 ? T.good : h >= 12 ? T.warn : T.bad;
              return (
                <tr key={r[0] + i}>
                  <td style={td}><strong style={{ color: T.ink }}>{r[0]}</strong><div style={{ fontSize: 12, color: T.muted }}>{r[1]}</div></td>
                  <td style={{ ...td, fontSize: 12 }}>{r[2]}</td>
                  <td style={td}><Pill color={fg} bg={bg}>{label}</Pill></td>
                  <td style={td}><select aria-label={`How often ${r[0]} data comes`} value={r[4]} onChange={(e) => setRow(i, 4, e.target.value)} style={fld}>{["Every shift", "Daily", "Weekly", "Monthly"].map((x) => <option key={x}>{x}</option>)}</select></td>
                  <td style={td}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <select aria-label={`History loaded for ${r[0]}`} value={h} onChange={(e) => setRow(i, 5, Number(e.target.value))} style={fld}>{HISTORY_OPTIONS.map((m) => <option key={m} value={m}>{m ? `${m} months` : "None yet"}</option>)}</select>
                      <span style={{ width: 80, height: 7, background: "#EEE", borderRadius: 4 }}><span style={{ display: "block", width: `${Math.min(h / 36, 1) * 100}%`, height: 7, background: hc, borderRadius: 4 }} /></span>
                    </div>
                  </td>
                  <td style={td}>{r[3] === "manual"
                    ? <button onClick={() => downloadCsv(`${r[0]} template.csv`, [{ key: "d", label: "Date" }, { key: "s", label: "Shift" }, { key: "w", label: "Where" }, { key: "a", label: "Asset or item" }, { key: "v", label: "Value" }, { key: "u", label: "Unit" }, { key: "n", label: "Note" }])} style={btn}><Download size={14} aria-hidden="true" /> Template</button>
                    : <HistoryUpload name={r[0]} got={r[6]} onFile={(f) => setRow(i, 6, f)} />}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 12, background: T.cream, borderRadius: 10, padding: 10 }}>
          <strong style={{ fontSize: 13, color: T.ink, marginRight: 4 }}>Another system</strong>
          <input aria-label="System" placeholder="What it is, e.g. Fuel management" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={{ ...fld, flex: "1 1 180px" }} />
          <input aria-label="Product" placeholder="Product, e.g. FMS Pro" value={draft.product} onChange={(e) => setDraft({ ...draft, product: e.target.value })} style={{ ...fld, flex: "1 1 140px" }} />
          <input aria-label="What it feeds" placeholder="What it feeds" value={draft.feeds} onChange={(e) => setDraft({ ...draft, feeds: e.target.value })} style={{ ...fld, flex: "1 1 180px" }} />
          <button onClick={() => { if (draft.name.trim()) { setSystems([...systems, [draft.name.trim(), draft.product || "Not set", draft.feeds || "–", "import", "Monthly", 0]]); setDraft({ name: "", product: "", feeds: "" }); } }} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Add system</button>
        </div>
      </Card>
      <Note>Every number in Growth Suite shows where it came from and how sure we are of it: system, import or manual. Bests and the baseline are worked out from this history and shown on each KPI chart in Report, and they update as new data arrives.</Note>
    </div>
  );
}

// Equipment (OEM) benchmarks only mean something for functions that run or buy for the fleet.
export const ASSET_FUNCTIONS = ["production", "engineering", "supply"];
const CHART_BENCH_MODULE = { tonnes_week: "production", savings_month: "supply", health: null };
export function BenchmarksPage({ mod }) {
  const [added, setAdded] = useSession("benchmarks:added", []);
  const [f, setF] = useState(null);
  const all = [...Object.entries(BENCHMARKS).flatMap(([key, list]) => list.map((b) => ({ key, ...b, kpi: KPIS.find((k) => k.id === key) }))), ...added.map((b) => ({ ...b, kpi: KPIS.find((k) => k.id === b.key) }))];
  const rows = mod ? all.filter((r) => (r.kpi ? r.kpi.module : CHART_BENCH_MODULE[r.key]) === mod.id) : all;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={230}>
        {BENCHMARK_SOURCES.filter((src) => src.type !== "oem" || !mod || ASSET_FUNCTIONS.includes(mod.id)).map((src) => {
          const bt = BENCHMARK_TYPES[src.type];
          return (
            <Card key={src.name} pad={16} style={{ borderTop: `3px solid ${bt.color}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <div style={{ fontWeight: 700, color: T.ink, fontSize: 15 }}>{src.name}</div>
                <Pill color={src.status === "Calculated" ? T.good : T.body} bg={src.status === "Calculated" ? T.goodSoft : "#F2F2F2"}>{src.status}</Pill>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "8px 0", fontSize: 12, color: bt.color, fontWeight: 700 }}>
                <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke={bt.color} strokeWidth="2.5" strokeDasharray={bt.dash} /></svg>{bt.label} line on charts
              </div>
              <div style={{ fontSize: 13, color: T.body }}>{src.covers}</div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Refreshed: {src.refresh}</div>
            </Card>
          );
        })}
      </Grid>
      <Card title="Benchmarks in use" aside={mod ? `${rows.length} on ${mod.label} KPIs` : "Each one shows on the matching KPI card and chart"}>
        {mod && !rows.length && <div style={{ fontSize: 13, color: T.muted, marginBottom: 8 }}>No benchmarks on {mod.label} KPIs yet. Market benchmarks appear once enough peers report the same KPI.</div>}
        <Table>
          <thead><tr>{["KPI", "Type", "Value", "Source", "Date", "Show"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => {
            const bt = BENCHMARK_TYPES[r.type];
            return (
              <tr key={r.key + r.type + r.source}>
                <td style={{ ...td, fontWeight: 600, color: T.ink }}>{r.kpi ? r.kpi.label : ({ health: "Company health score", tonnes_week: "Tonnes a week (thousand)", savings_month: "Procurement savings a month (R thousand)" }[r.key] || r.key)}</td>
                <td style={td}><Pill color={bt.color} bg={`${bt.color}1A`}>{benchName(r)}</Pill></td>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{r.value}{r.kpi && r.kpi.unit ? ` ${r.kpi.unit}` : ""}</td>
                <td style={td}>{r.source}</td>
                <td style={td}>{r.date || "Ongoing"}</td>
                <td style={td}><input type="checkbox" defaultChecked aria-label={`Show ${bt.label} benchmark`} /></td>
              </tr>
            );
          })}</tbody>
        </Table>
        <div style={{ marginTop: 12 }}>
          {f ? (
            <form onSubmit={(e) => { e.preventDefault(); if (f.key && f.value && f.source.trim()) { setAdded([...added, { key: f.key, type: f.type, value: f.value, source: f.source.trim(), date: f.date }]); setF(null); } }} style={{ display: "flex", gap: 8, flexWrap: "wrap", background: T.cream, borderRadius: 12, padding: 12 }}>
              <select aria-label="KPI" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} style={{ ...fld, width: 230 }}><option value="">Choose the KPI</option>{KPIS.filter((k) => !mod || k.module === mod.id).map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
              <select aria-label="Benchmark type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} style={{ ...fld, width: 150 }}>{Object.keys(BENCHMARK_TYPES).filter((t) => t === "market" || t === "industry" || t === "oem").map((t) => <option key={t} value={t}>{BENCHMARK_TYPES[t].label}</option>)}</select>
              <input aria-label="Value" placeholder="Value" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} style={{ ...fld, width: 100 }} />
              <input aria-label="Source" placeholder="Source, e.g. Minerals Council 2026" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} style={{ ...fld, width: 230 }} />
              <input aria-label="Date" placeholder="Date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} style={{ ...fld, width: 110 }} />
              <button type="submit" style={dark}>Add</button><button type="button" onClick={() => setF(null)} style={btn}>Cancel</button>
            </form>
          ) : <button onClick={() => setF({ key: "", type: Object.keys(BENCHMARK_TYPES).find((t) => t === "industry") || Object.keys(BENCHMARK_TYPES)[0], value: "", source: "", date: "" })} style={btn}><Plus size={15} aria-hidden="true" /> Add a market or industry benchmark</button>}
        </div>
        <Note>{!mod || ASSET_FUNCTIONS.includes(mod.id) ? "OEM figures come from the asset register (Setup, Assets and OEM data). " : ""}Your bests are calculated from the history loaded for the baseline. Market benchmarks appear only when at least 5 peers in the same sector and size band report, and no single company can be identified. Every value in the preview is a sample, not a published figure.</Note>
      </Card>
    </div>
  );
}

const SETUP_PAGES = {
  "/mos/setup": Checklist,
  "/mos/setup/company": CompanyPage,
  "/mos/setup/contracts": ContractsPage,
  "/mos/setup/assets": AssetsPage,
  "/mos/setup/teams": TeamsPage,
  "/mos/setup/people": PeoplePage,
  "/mos/setup/sector-pack": SectorPackPage,
  "/mos/setup/data-sources": DataSourcesPage,
  "/mos/setup/import": ImportReview,
  "/mos/setup/capture-fields": CaptureFields,
  "/mos/setup/access": AccessPage,
};

// Side by side on a computer; on a phone the menu is one row to swipe above the page.
const SETUP_CSS = `.gs-setup{display:grid;grid-template-columns:minmax(200px,230px) minmax(0,1fr);gap:16px;align-items:start}
.gs-setup>nav{position:sticky;top:12px}
@media (max-width:760px){.gs-setup{grid-template-columns:minmax(0,1fr)}.gs-setup>nav{position:static;display:flex;gap:4px;overflow-x:auto}.gs-group{display:contents}.gs-head{display:none}.gs-setup>nav button{width:auto!important;flex:none;min-height:44px;white-space:nowrap}}`;

/** Settings-style layout: menu on the left, the chosen setup page on the right. */
// On a phone, brings the open page into view in the row without moving the screen.
const showInRow = (el) => { const row = el?.parentElement; if (row && row.scrollWidth > row.clientWidth) row.scrollLeft = el.offsetLeft - row.offsetLeft - 12; };

export function SetupArea({ path, go }) {
  const Page = SETUP_PAGES[path] || Checklist;
  const [steps] = useSetupSteps();
  const item = (p) => {
    const on = p.path === path, I = p.status && !p.later ? STEP_STATUS[p.status].icon : null;
    return (
      <button key={p.path} ref={on ? showInRow : undefined} onClick={() => go(p.path, p.module || null)} aria-current={on ? "page" : undefined} style={{
        width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left", cursor: "pointer", fontFamily: "inherit",
        border: "none", borderRadius: 9, padding: "8px 10px", fontSize: 13, fontWeight: on ? 700 : 500,
        background: on ? T.creamDeep : "transparent", color: T.ink,
      }}>
        <span>{p.label}</span>
        {I && <I size={15} color={STEP_STATUS[p.status].color} aria-hidden="true" />}
      </button>
    );
  };
  // The checklist is its own menu, so it has the page to itself.
  if (Page === Checklist) return <Checklist go={go} />;
  return (
    <div className="gs-setup">
      <style>{SETUP_CSS}</style>
      <nav aria-label="Setup" style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: 8 }}>
        {item({ path: "/mos/setup", label: "Back to setup checklist" })}
        {steps.map((s, i) => <div key={s.id} className="gs-group"><div className="gs-head" style={{ fontSize: 12, fontWeight: 700, color: T.body, padding: "10px 10px 2px" }}>{i + 1}. {s.title}</div>{s.parts.map(item)}</div>)}
      </nav>
      <div style={{ minWidth: 0 }}><Page go={go} /><StepFooter path={path} go={go} /></div>
    </div>
  );
}

export const SETUP_PATHS = Object.keys(SETUP_PAGES);
