/**
 * MOS ERP preview: Setup. Done once at the start, then changed when the business changes.
 * A checklist page plus one page per setup area, shown with a settings-style side menu.
 */
import React from "react";
import { CircleCheck, CircleDashed, Circle, ChevronRight, Plus, Upload, Download, Link2, PenLine, MapPin } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Progress, Icon, BuildsOn, th, td } from "./ui";
import {
  SETUP, SETUP_STEPS, COMPANY, SITES, CONTRACT, DOWNTIME_CODES, EQUIPMENT_GROUPS, ASSETS, SHIFT_PATTERN, ROLES,
  MEETING_SETUP, SEVEN_PS, DATA_SOURCES, moduleById, BENCHMARKS, BENCHMARK_TYPES, benchName, BENCHMARK_SOURCES, KPIS,
} from "./data";
import { DiagramTree, STRUCTURE_NODES, ORG_NODES } from "./views";
import KpiSetupPage from "./kpiSetup";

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
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Operating structure", "/digital-twin/setup/guide"], ["My Profile", "/profile"]]} />
      <Grid min={260}>
        <Card title="Company">
          {[["Name", COMPANY.name], ["Sector", "Mining: contract miner"], ["Country", "South Africa"], ["Financial year", "March to February"], ["Currency", "Rand (ZAR)"]].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.muted }}>{k}</span><span style={{ color: T.ink, fontWeight: 600, textAlign: "right" }}>{v}</span></div>
          ))}
          <div style={{ marginTop: 12 }}><GhostButton icon={PenLine}>Edit details</GhostButton></div>
        </Card>
        <Card title="Sites list" aside="The same structure as a list">
          <Tree nodes={SITES} />
          <div style={{ marginTop: 12 }}><GhostButton icon={Plus}>Add site or area</GhostButton></div>
        </Card>
      </Grid>
      <Card title="Structure diagram" aside="Everything else hangs off this structure">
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
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["People Performance", "/People"], ["Team setup", "/digital-twin/setup/shifts"]]} />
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
  const bucketColor = { "Engineering delay": T.bad, "Operational delay": T.hivis, Standby: "#BDBDBD" };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Downtime master codes", "/digital-twin/operations/downtime"], ["Asset setup: equipment groups", "/digital-twin/setup/asset-setup"]]} />
      <Grid min={180}>
        {[["Mining", "In use", true, "excavator"], ["Construction", "Coming next", false, "dozer"], ["Manufacturing", "Planned", false, "building"]].map(([name, state, on, icon]) => (
          <div key={name} style={{ border: `2px solid ${on ? T.hivis : T.line}`, background: on ? T.hivisSoft : "#fff", borderRadius: 14, padding: 16 }}>
            <span style={{ width: 40, height: 40, borderRadius: 10, display: "grid", placeItems: "center", background: on ? T.hivis : "#F2F2F2", marginBottom: 10 }}><Icon name={icon} size={20} color={T.ink} /></span>
            <div style={{ fontWeight: 700, color: T.ink, fontSize: 16 }}>{name}</div>
            <div style={{ fontSize: 12, color: on ? T.ink : T.muted }}>{state}</div>
          </div>
        ))}
      </Grid>
      <Card title="Equipment groups" aside="From the mining pack; add or rename your own">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {EQUIPMENT_GROUPS.map((g) => <Pill key={g} color={T.ink} bg="#F2F2F2" style={{ fontSize: 13, padding: "6px 12px" }}>{g}</Pill>)}
          <GhostButton icon={Plus}>Add group</GhostButton>
        </div>
      </Card>
      <Card title="Downtime codes" aside="Top level shown; each has detailed codes underneath">
        <Grid min={240} gap={10}>
          {DOWNTIME_CODES.map((d) => (
            <div key={d.code} style={{ border: `1px solid ${T.line}`, borderLeft: `4px solid ${bucketColor[d.bucket]}`, borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ fontWeight: 600, color: T.ink, fontSize: 14 }}>{d.code}</div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{d.bucket}{d.planned ? ", planned" : ""} · owner: {d.owner}</div>
            </div>
          ))}
        </Grid>
        <Note>Each code maps to a time bucket, so every lost hour lands in availability or utilisation automatically.</Note>
      </Card>
    </div>
  );
}

function MeetingsSetupPage({ go }) {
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

function DataSourcesPage({ go }) {
  const st = { connected: [T.good, T.goodSoft, "Connected"], import: [T.shale, "#EEEEEE", "Import"], manual: [T.warn, T.warnSoft, "Manual capture"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Operational data sources", "/digital-twin/setup/imports"]]} />
      <Grid min={260}>
        {DATA_SOURCES.map((d) => {
          const [fg, bg, label] = st[d.status];
          return (
            <Card key={d.name} pad={16}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div><div style={{ fontWeight: 700, color: T.ink, fontSize: 15 }}>{d.name}</div><div style={{ fontSize: 12, color: T.muted }}>{d.vendor}</div></div>
                <Pill color={fg} bg={bg}>{label}</Pill>
              </div>
              <div style={{ fontSize: 13, color: T.body, margin: "10px 0 4px" }}>{d.feeds}</div>
              <div style={{ fontSize: 12, color: T.muted }}>{d.last}</div>
              <div style={{ marginTop: 12 }}>
                {d.status === "manual" ? <GhostButton icon={Download}>Download capture template</GhostButton> : <GhostButton icon={Link2}>Manage connection</GhostButton>}
              </div>
            </Card>
          );
        })}
      </Grid>
      <Note>Every number in the MOS shows where it came from and how sure we are of it: system, import or manual.</Note>
    </div>
  );
}

function BenchmarksPage() {
  const rows = Object.entries(BENCHMARKS).flatMap(([key, list]) => list.map((b) => ({ key, ...b, kpi: KPIS.find((k) => k.id === key) })));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={230}>
        {BENCHMARK_SOURCES.map((src) => {
          const bt = BENCHMARK_TYPES[src.type];
          return (
            <Card key={src.name} pad={16} style={{ borderTop: `3px solid ${bt.color}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                <div style={{ fontWeight: 700, color: T.ink, fontSize: 15 }}>{src.name}</div>
                <Pill color={src.status === "Live" ? T.good : T.body} bg={src.status === "Live" ? T.goodSoft : "#F2F2F2"}>{src.status}</Pill>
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
      <Card title="Benchmarks in use" aside="Each one shows on the matching KPI card and chart">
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
        <div style={{ marginTop: 12 }}><GhostButton icon={Plus}>Add a benchmark</GhostButton></div>
        <Note>Market benchmarks appear only when at least 5 peers in the same sector and size band report, and no single company can be identified. Every value in the preview is a sample, not a published figure.</Note>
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
  "/mos/setup/kpis": KpiSetupPage,
  "/mos/setup/meetings": MeetingsSetupPage,
  "/mos/setup/data-sources": DataSourcesPage,
  "/mos/setup/benchmarks": BenchmarksPage,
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
              background: on ? T.hivisSoft : "transparent", color: T.ink,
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
