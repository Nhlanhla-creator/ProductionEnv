/**
 * MOS ERP preview: Setup. Done once at the start, then changed when the business changes.
 * A checklist page plus one page per setup area, shown with a settings-style side menu.
 */
import { ImportReview, CaptureFields } from "./acceptance";
import React, { createContext, useContext, useState } from "react";
import { CircleCheck, CircleDashed, Circle, ChevronRight, Plus, Upload, Download, PenLine, MapPin } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Progress, BuildsOn, th, td, tint } from "./ui";
import {
  SETUP, SETUP_STEPS, COMPANY, MODULES, SITES, CONTRACT, DOWNTIME_CODES, ASSETS, SHIFT_PATTERN, ROLES,
  MEETING_SETUP, SEVEN_PS, moduleById, BENCHMARKS, BENCHMARK_TYPES, benchName, BENCHMARK_SOURCES, KPIS,
  SECTOR_PACKS, STRUCTURES, ASSET_MODELS,
} from "./data";
import { DiagramTree, STRUCTURE_NODES, ORG_NODES } from "./views";
import { SourcingCard, SOURCING_DEFAULT } from "./serviceContracts";
import { SectorSetup, LegalAppointments, OCEAN_BLUE, KELE, WASHBAY, SHUTDOWNS, FUELSERV, SITESERV, CIVILS, PLANT, HAULAGE, SECTOR_LIBRARY, DIV_COLORS, SITE_INFO } from "./sectorSetup";
import { INTERCO, KELE_DIVS } from "./kele";


const Table = ({ children }) => <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>{children}</table></div>;
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;

// Buttons look real but do nothing in the preview.
function GhostButton({ icon: I, children }) {
  return (
    <button type="button" title="Available when the MOS goes live" style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "not-allowed" }}>
      {I && <I size={15} aria-hidden="true" />} {children}
    </button>
  );
}

const STEP_STATUS = {
  done: { icon: CircleCheck, color: T.good, label: "Done" },
  progress: { icon: CircleDashed, color: T.warn, label: "In progress" },
  todo: { icon: Circle, color: T.muted, label: "Not started" },
};

// Setup choices shared by every setup page (and the header's "where" selector).
const SetupContext = createContext(null);
// Which functions a group runs once for everyone, and which each division runs itself.
const FN_DEFAULT = { finance: "shared", people: "shared", it: "shared", legal: "shared", esg: "shared", supply: "shared", commercial: "division", production: "division", engineering: "division", safety: "division" };
// KELE: E&C and Logistics have no production team of their own in the mining sense; Logistics has no engineering workshop (maintenance is outsourced).
const KELE_APPLIES = { production: { k3: false }, engineering: { k4: false } };

function IntercoCard() {
  const { divisions } = useSetup();
  const [rows, setRows] = useState(INTERCO);
  const [d, setD] = useState({ from: "", to: "", what: "", v: "" });
  if (divisions.length < 2) return null;
  const name = (id) => (KELE_DIVS[id] ? KELE_DIVS[id].name : divisions.find((x) => x.id === id)?.name || id);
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
            <thead><tr><th style={th}>Function</th><th style={th}>How it is run</th>{divisions.map((d, i) => <th key={d.id} style={{ ...th, textAlign: "center", background: DIV_COLORS[i % DIV_COLORS.length], color: "#fff" }}>{d.name.replace(/^KELE /, "")}</th>)}</tr></thead>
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
      {!single && <Note>Shared functions show one MOS for the group, with each division's share when you filter by division. Functions run by each division get their own KPIs, plans and RAPs per division; a division that does not need one does not see it.</Note>}
    </Card>
  );
}
export function SetupProvider({ children }) {
  const [divisions, setDivisions] = useState(OCEAN_BLUE);
  const [fnModes, setFnModes] = useState(FN_DEFAULT);
  const [fnApplies, setFnApplies] = useState({});
  const [siteInfo, setSiteInfo] = useState(SITE_INFO);
  const [reportCur, setReportCur] = useState("ZAR");
  const [sourcing, setSourcing] = useState(SOURCING_DEFAULT);
  const [structure, setStructure] = useState("multi");
  const [levels, setLevels] = useState(() => Object.fromEntries(STRUCTURES.map((x) => [x.id, x.levels])));
  const sector = divisions[0]?.sector || "mining";
  const setSector = (v) => setDivisions(divisions.map((d, i) => (i ? d : { ...d, sector: v, sel: {} })));
  return <SetupContext.Provider value={{ sector, setSector, structure, setStructure, levels, setLevels, divisions, setDivisions, fnModes, setFnModes, fnApplies, setFnApplies, siteInfo, setSiteInfo, reportCur, setReportCur, sourcing, setSourcing }}>{children}</SetupContext.Provider>;
}
export const useSetup = () => useContext(SetupContext) || { sector: "mining", setSector() {}, structure: "multi", setStructure() {}, levels: Object.fromEntries(STRUCTURES.map((x) => [x.id, x.levels])), setLevels() {}, divisions: OCEAN_BLUE, setDivisions() {}, fnModes: FN_DEFAULT, setFnModes() {}, fnApplies: {}, setFnApplies() {}, siteInfo: SITE_INFO, setSiteInfo() {}, reportCur: "ZAR", setReportCur() {}, sourcing: SOURCING_DEFAULT, setSourcing() {} };

function Checklist({ go }) {
  const done = SETUP_STEPS.filter((s) => s.status === "done").length;
  const pct = Math.round((done / SETUP_STEPS.length) * 100);
  const next = SETUP_STEPS.find((s) => s.status !== "done");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: 20, display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{done} of {SETUP_STEPS.length} setup steps done</div>
          <div style={{ fontSize: 13, color: "#E0E0E0", margin: "4px 0 12px" }}>Next: {next.title.toLowerCase()}, about {next.minutes} minutes, led by the {next.owner.toLowerCase()}.</div>
          <div style={{ maxWidth: 460 }}><Progress value={pct} color={T.hivis} height={10} /></div>
        </div>
        <button onClick={() => go(next.path)} style={{ background: T.hivis, color: T.ink, border: "none", borderRadius: 10, padding: "10px 16px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
          Continue setup <ChevronRight size={16} aria-hidden="true" />
        </button>
      </section>
      <Card title="Setup checklist" aside="Do these in order. You can come back to any step later.">
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {SETUP_STEPS.map((s, i) => {
            const st = STEP_STATUS[s.status]; const I = st.icon;
            return (
              <li key={s.path}>
                <button onClick={() => go(s.path)} style={{ width: "100%", display: "grid", gridTemplateColumns: "34px 1fr auto auto", gap: 14, alignItems: "center", textAlign: "left", cursor: "pointer", background: "none", border: "none", borderBottom: i < SETUP_STEPS.length - 1 ? `1px solid ${T.line}` : "none", padding: "12px 4px" }}>
                  <I size={24} color={st.color} aria-hidden="true" />
                  <span>
                    <span style={{ display: "block", fontWeight: 700, color: T.ink, fontSize: 14 }}>{i + 1}. {s.title}</span>
                    <span style={{ display: "block", fontSize: 13, color: T.body }}>{s.detail}</span>
                  </span>
                  <span style={{ fontSize: 12, color: T.muted, whiteSpace: "nowrap" }}>{s.owner} · {s.minutes} min</span>
                  <Pill color={st.color} bg={`${st.color}18`}>{st.label}</Pill>
                </button>
              </li>
            );
          })}
        </ol>
        <Note>The order follows the implementation journey: structure first, then contracts and assets, then people, then targets and meetings, then data feeds.</Note>
      </Card>
    </div>
  );
}

function Tree({ nodes, depth = 0 }) {
  return nodes.map((n) => (
    <div key={`${depth}-${n.name}`}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", marginLeft: depth * 26, borderLeft: depth ? `2px solid ${T.line}` : "none" }}>
        <span style={{ width: 28, height: 28, borderRadius: 8, display: "grid", placeItems: "center", background: depth === 0 ? T.shale : depth === 1 ? T.hivisSoft : "#F2F2F2" }}>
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
  const pack = SECTOR_PACKS[sector] || SECTOR_PACKS.mining;
  const base = STRUCTURES.find((x) => x.id === structure);
  // A group's tree is built from the divisions chosen in the sector pack step.
  const groupName = divisions[0]?.name.startsWith("KELE") ? "KELE Group" : COMPANY.name;
  const t = structure === "group" && divisions.length ? { ...base, tree: [{ name: groupName, type: "Group", children: divisions.map((d) => ({ name: d.name, type: `Division: ${SECTOR_LIBRARY[d.sector].name}`, children: d.sites.map((st) => ({ name: st, type: "Site", children: (d.contracts || []).filter((c) => c.site === st).map((c) => ({ name: c.name, type: "Contract", children: c.services.map((sv) => ({ name: sv, type: "Service" })) })) })) })) }] } : base;
  const options = [...new Set(["Group", "Division", "Region", "Company", "Site", "Head office", ...pack.levels, "Contract", "Equipment group", "Asset"])];
  const setLevel = (i) => (e) => setLevels({ ...levels, [structure]: levels[structure].map((l, n) => (n === i ? e.target.value : l)) });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Operating structure", "/digital-twin/setup/guide"], ["My Profile", "/profile"]]} />
      <Card title="How is the business structured?" aside={`Using the ${pack.name.toLowerCase()} pack's level names`}>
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
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(240px, 0.8fr)", gap: 16, marginTop: 16 }}>
          <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}><Tree nodes={t.tree} /></div>
          <div style={{ fontSize: 13, color: T.body, lineHeight: 1.6 }}>
            <strong style={{ color: T.ink }}>How Growth Suite handles this structure</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              <li>The header gets a <em>where</em> selector for each level, beside the function chips.</li>
              <li>Numbers roll up the tree: volumes and costs add; rates such as availability are weighted by hours.</li>
              <li>A level with only one member folds away, so a single operation never sees a scope picker.</li>
              <li>Head office is a site with no production: it carries overheads and people, not tonnes.</li>
              {structure === "group" && <li>Each division can use its own sector pack, and strategy cascades group, division, function.</li>}
              {structure === "integrated" && <li>Value-chain stages are both a level and a slicer, so you can see pit to port end to end or one stage at a time. Contractors running a stage keep their own MOS and feed it into the mine's view; hand-overs between stages (ROM to plant, plant to rail) are tracked like hand-overs between functions.</li>}
            </ul>
          </div>
        </div>
      </Card>
      <FunctionsGrid />
      <SourcingCard />
      <IntercoCard />
      <Grid min={260}>
        <Card title="Company">
          {[["Name", COMPANY.name], ["Sector", `${pack.name}: contract miner`], ["Country", "South Africa"], ["Financial year", "March to February"], ["Currency", "Rand (ZAR)"]].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.muted }}>{k}</span><span style={{ color: T.ink, fontWeight: 600, textAlign: "right" }}>{v}</span></div>
          ))}
          <div style={{ marginTop: 12 }}><GhostButton icon={PenLine}>Edit details</GhostButton></div>
        </Card>
        <Card title="Inside Pit 2" aside="Pits and areas below the site">
          <Tree nodes={SITES} />
          <div style={{ marginTop: 12 }}><GhostButton icon={Plus}>Add a pit, plant or area</GhostButton></div>
        </Card>
      </Grid>
      <Card title="Structure diagram" aside="Drag to rearrange; everything else hangs off this structure">
        <DiagramTree initial={STRUCTURE_NODES} editable />
      </Card>
    </div>
  );
}

function ContractsPage({ go }) {
  const ownerColor = { Contractor: [T.shale, "#EEEEEE"], Client: [T.warn, T.warnSoft], "Force majeure": [T.muted, "#F2F2F2"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Operating Model", "/Strategy"]]} />
      <section style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `6px solid ${T.hivis}`, borderRadius: 14, padding: 18, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12, color: T.muted }}>Contract</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: T.ink }}>{CONTRACT.client}</div>
          <div style={{ fontSize: 13, color: T.body }}>{CONTRACT.term} · {CONTRACT.value}</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}><GhostButton icon={Upload}>Upload contract PDF</GhostButton><GhostButton icon={Plus}>Add contract</GhostButton></div>
      </section>
      <Card title="Scope and rates" aside="The contract baseline the plan and margin are measured against">
        <Table>
          <thead><tr>{["Scope line", "Rate", "Volume"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{CONTRACT.scope.map((s) => (
            <tr key={s.line}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{s.line}</td><td style={td}>R{s.rate >= 1000 ? s.rate.toLocaleString("en-ZA") : s.rate.toFixed(2)} {s.unit.replace("R/", "per ")}</td><td style={td}>{s.volume}</td></tr>
          ))}</tbody>
        </Table>
      </Card>
      <Grid min={320}>
        <Card title="Service levels (SLAs)">
          {CONTRACT.slas.map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "9px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.ink }}>{k}</span><strong style={{ color: T.body }}>{v}</strong></div>
          ))}
        </Card>
        <Card title="Who owns each kind of delay" aside="Decides what can be claimed">
          {DOWNTIME_CODES.map((d) => {
            const [fg, bg] = ownerColor[d.owner];
            return (
              <div key={d.code} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
                <span style={{ color: T.ink }}>{d.code}</span><Pill color={fg} bg={bg}>{d.owner}</Pill>
              </div>
            );
          })}
          <Note>Owners can be changed per contract, with a reason, for example when the client agrees weather is theirs.</Note>
        </Card>
      </Grid>
    </div>
  );
}

function AssetsPage({ go }) {
  const owned = { Owned: [T.shale, "#EEEEEE"], Leased: [T.warn, T.warnSoft], Rented: ["#8E5BA8", "#F1E9F5"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Asset setup", "/digital-twin/setup/asset-setup"]]} />
      <Card title="Asset register" aside="35 machines in 9 groups">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <GhostButton icon={Plus}>Add asset</GhostButton><GhostButton icon={Upload}>Import from spreadsheet</GhostButton><GhostButton icon={Download}>Download template</GhostButton>
        </div>
        <Table>
          <thead><tr>{["Asset", "Group", "Make and model", "Ownership", "Engine hours", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{ASSETS.map((a) => {
            const [fg, bg] = owned[a.ownership];
            return (
              <tr key={a.id}>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{a.id}</td><td style={td}>{a.group}</td><td style={td}>{a.model}</td>
                <td style={td}><Pill color={fg} bg={bg}>{a.ownership}</Pill></td>
                <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{a.hours.toLocaleString("en-ZA")}</td>
                <td style={td}><Pill color={a.status === "Active" ? T.good : T.bad} bg={a.status === "Active" ? T.goodSoft : T.badSoft}>{a.status}</Pill></td>
              </tr>
            );
          })}</tbody>
        </Table>
        <Note>Showing 7 of 35. Ownership can be owned, leased, rented or loaned; it drives cost per hour and the capex view.</Note>
      </Card>
      <Card title="Models and OEM data" aside="Set once per model; it becomes the OEM benchmark on every chart">
        <Table>
          <thead><tr>{["Model", "Group", "Fleet", "Capacity", "Fill factor", "Fuel burn L/h (low, medium, high load)", "OEM availability", "Productivity", "Service interval", "Source"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{ASSET_MODELS.map((m) => (
            <tr key={m.model}>
              <td style={{ ...td, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>{m.model}</td><td style={td}>{m.group}</td><td style={td}>{m.count}</td><td style={td}>{m.capacity}</td><td style={td}>{m.fill}</td>
              <td style={{ ...td, whiteSpace: "nowrap" }}>{m.fuel.join(" · ")}</td><td style={td}>{m.avail}%</td><td style={td}>{m.rate}</td><td style={td}>{m.service}</td><td style={{ ...td, fontSize: 12, color: T.muted }}>{m.source}</td>
            </tr>
          ))}</tbody>
        </Table>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}><GhostButton icon={Plus}>Add model</GhostButton><GhostButton icon={Upload}>Upload OEM handbook</GhostButton></div>
        <Note>Sample figures. Fuel burn at the duty you run (medium for most haul roads) becomes the OEM line on fuel charts; OEM availability becomes the line on availability charts. Market and your-best benchmarks are worked out for you.</Note>
      </Card>
    </div>
  );
}

function TeamsPage({ go }) {
  const onColor = { Day: [T.ink, T.hivisSoft], Night: ["#fff", T.shale], Off: [T.muted, "#F2F2F2"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Team setup", "/digital-twin/setup/shifts"]]} />
      <Grid min={260}>
        <Card title="Shift pattern">
          <div style={{ fontSize: 16, fontWeight: 700, color: T.ink }}>{SHIFT_PATTERN.name}</div>
          <div style={{ fontSize: 13, color: T.body, marginBottom: 12 }}>{SHIFT_PATTERN.cycle}</div>
          {SHIFT_PATTERN.shifts.map((s) => (
            <div key={s.name} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.ink, fontWeight: 600 }}>{s.name} shift</span><span>{s.time}</span></div>
          ))}
          <div style={{ marginTop: 12 }}><GhostButton icon={PenLine}>Change pattern</GhostButton></div>
        </Card>
        <Card title="Crews" aside="Who is on today">
          <Grid min={150} gap={10}>
            {SHIFT_PATTERN.crews.map((c) => {
              const [fg, bg] = onColor[c.on];
              return (
                <div key={c.crew} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 22, fontWeight: 700, color: T.ink }}>Crew {c.crew}</span>
                    <Pill color={fg} bg={bg}>{c.on === "Off" ? "Off" : `${c.on} shift`}</Pill>
                  </div>
                  <div style={{ fontSize: 12, color: T.body, marginTop: 6 }}>{c.supervisor}, supervisor</div>
                  <div style={{ fontSize: 12, color: T.muted }}>{c.size} people</div>
                </div>
              );
            })}
          </Grid>
        </Card>
      </Grid>
    </div>
  );
}

function PeoplePage({ go }) {
  const { divisions, siteInfo } = useSetup();
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["People Performance", "/People"], ["Team setup", "/digital-twin/setup/shifts"]]} />
      <LegalAppointments divisions={divisions} siteInfo={siteInfo} />
      <Card title="MOS roles" aside="What each role can do">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}><GhostButton icon={Plus}>Invite a person</GhostButton><GhostButton icon={Upload}>Import staff list</GhostButton></div>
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
      <Card title="Org chart" aside="Drag people or teams to change who they report to">
        <DiagramTree initial={ORG_NODES} editable />
      </Card>
    </div>
  );
}

function SectorPackPage({ go }) {
  const { divisions, setDivisions, setStructure, setFnApplies, setFnModes, siteInfo, setSiteInfo, reportCur, setReportCur } = useSetup();
  const bucketColor = { "Engineering delay": T.bad, "Operational delay": T.hivis, Standby: "#BDBDBD" };
  const sector = divisions[0]?.sector || "mining";
  const pack = SECTOR_PACKS[sector] || SECTOR_PACKS.mining;
  const example = (k) => {
    const presets = { kele: [KELE, "group", KELE_APPLIES], ob: [OCEAN_BLUE, "multi", {}], wash: [WASHBAY, "single", {}], shut: [SHUTDOWNS, "multi", {}], fuel: [FUELSERV, "multi", {}], site: [SITESERV, "multi", {}], civils: [CIVILS, "multi", {}], plant: [PLANT, "multi", {}], haul: [HAULAGE, "single", {}] };
    const [d, st, ap] = presets[k] || presets.ob;
    setDivisions(d); setStructure(st); setFnApplies(ap); setFnModes(FN_DEFAULT);
  };
  return (
    <div style={{ display: "grid", gap: 16 }}>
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
      <Note>Default KPIs for each sector and service are switched on under MOS, KPIs and targets, so they are set up in one place.</Note>
    </div>
  );
}

export function MeetingsSetupPage({ go }) {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Governance Calendar", "/governance-calendar"]]} />
      <Card title="RAP meetings and the 7Ps" aside="A meeting is ready when all seven are set">
        <div style={{ marginBottom: 14 }}><GhostButton icon={Plus}>Add meeting</GhostButton></div>
        <Table>
          <thead><tr><th style={th}>Meeting</th>{SEVEN_PS.map((p) => <th key={p} style={{ ...th, textAlign: "center" }}>{p}</th>)}<th style={th}>Ready</th></tr></thead>
          <tbody>{MEETING_SETUP.map((m) => {
            const ready = m.ps.every(Boolean);
            return (
              <tr key={m.name}>
                <td style={td}><span style={{ display: "inline-grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, background: T.shale, color: "#fff", fontWeight: 700, fontSize: 11, marginRight: 8 }}>T{m.tier}</span><strong style={{ color: T.ink }}>{m.name}</strong></td>
                {m.ps.map((ok, i) => <td key={i} style={{ ...td, textAlign: "center" }}>{ok ? <CircleCheck size={18} color={T.good} aria-label="Set" /> : <Circle size={18} color="#D0D0D0" aria-label="Not set" />}</td>)}
                <td style={td}><Pill color={ready ? T.good : T.warn} bg={ready ? T.goodSoft : T.warnSoft}>{ready ? "Ready" : "Incomplete"}</Pill></td>
              </tr>
            );
          })}</tbody>
        </Table>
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

function DataSourcesPage({ go }) {
  const st = { connected: [T.good, T.goodSoft, "Connected"], import: [T.shale, "#EEEEEE", "Import"], manual: [T.warn, T.warnSoft, "Manual capture"] };
  const [systems, setSystems] = useState(SYSTEMS);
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
                  <td style={td}>{r[3] === "manual" ? <GhostButton icon={Download}>Template</GhostButton> : <GhostButton icon={Upload}>Upload history</GhostButton>}</td>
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
      <Note>Every number in the MOS shows where it came from and how sure we are of it: system, import or manual. Bests and the baseline are worked out from this history and shown on each KPI chart in Report, and they update as new data arrives.</Note>
    </div>
  );
}

// Equipment (OEM) benchmarks only mean something for functions that run or buy for the fleet.
export const ASSET_FUNCTIONS = ["production", "engineering", "supply"];
const CHART_BENCH_MODULE = { tonnes_week: "production", savings_month: "supply", health: null };
export function BenchmarksPage({ mod }) {
  const all = Object.entries(BENCHMARKS).flatMap(([key, list]) => list.map((b) => ({ key, ...b, kpi: KPIS.find((k) => k.id === key) })));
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
        <div style={{ marginTop: 12 }}><GhostButton icon={Plus}>Add a market or industry benchmark</GhostButton></div>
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
};

/** Settings-style layout: menu on the left, the chosen setup page on the right. */
export function SetupArea({ path, go }) {
  const Page = SETUP_PAGES[path] || Checklist;
  const statusOf = (p) => SETUP_STEPS.find((s) => s.path === p)?.status;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 230px) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <nav aria-label="Setup" style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: 8, position: "sticky", top: 12 }}>
        {SETUP.pages.map((p) => {
          const on = p.path === path; const s = statusOf(p.path); const I = s ? STEP_STATUS[s].icon : null;
          return (
            <button key={p.path} onClick={() => go(p.path)} aria-current={on ? "page" : undefined} style={{
              width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left", cursor: "pointer",
              border: "none", borderRadius: 9, padding: "9px 10px", fontSize: 13, fontWeight: on ? 700 : 500,
              background: on ? T.creamDeep : "transparent", color: T.ink,
            }}>
              <span>{p.label}</span>
              {I && <I size={15} color={STEP_STATUS[s].color} aria-hidden="true" />}
            </button>
          );
        })}
      </nav>
      <Page go={go} />
    </div>
  );
}

export const SETUP_PATHS = Object.keys(SETUP_PAGES);
