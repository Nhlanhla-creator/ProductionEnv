/**
 * Outsourced functions and consultants: who does each function, and the contract and SLAs that manage them.
 * Setup says which functions are in-house, outsourced or run by a consultant and picks the supplier; Supply,
 * Execute and each function's dashboard then track the supplier against the contract. Sample figures.
 */
import React, { useState } from "react";
import { T, Card, Pill, ModuleTag, tint, th, td } from "./ui";
import { MODULES, moduleById } from "./data";
import { useSetup } from "./setup";

export const HOW = [["inhouse", "Own team"], ["outsourced", "Outsourced"], ["consultant", "Consultant"], ["mixed", "Own team plus a supplier"]];
// Suppliers on BIG that offer each function (from matchmaking); people can also type their own.
const SUPPLIERS = {
  it: ["Netsure IT Services", "Cloudline Managed IT"], legal: ["Mokoena Attorneys", "Comply360 Company Secretarial"], finance: ["Ledger and Co Accountants", "Payroll Plus"],
  people: ["Payroll Plus", "Thrive HR Consulting"], safety: ["SafeSite SHEQ Consultants"], esg: ["Ubuntu ESG Advisory"], supply: ["ProcureHub"], engineering: ["Mpumalanga Reliability Services"],
  commercial: ["Tender Desk Consulting"], production: [], strategy: ["Growth Partners Advisory"],
};
export const SOURCING_DEFAULT = {
  it: { how: "outsourced", supplier: "Netsure IT Services", scope: "Help desk, network, backups and cyber security" },
  legal: { how: "consultant", supplier: "Mokoena Attorneys", scope: "Contracts, company secretarial and permits" },
  people: { how: "mixed", supplier: "Payroll Plus", scope: "Payroll and UIF/COIDA returns; HR stays in-house" },
};
// SLA lines per function: [measure, target, last month, better when higher].
const SLAS = {
  it: [["Core system uptime", 99.5, 98.9, true], ["Tickets fixed within 8 hours", 90, 84, true], ["Backups tested monthly", 100, 100, true], ["Staff security-trained", 100, 64, true]],
  legal: [["Contracts reviewed within 5 days", 90, 93, true], ["Filings on time", 100, 100, true], ["Open matters past due date", 0, 1, false]],
  people: [["Payroll paid on time", 100, 100, true], ["Payroll errors a month", 0, 2, false], ["Statutory returns on time", 100, 100, true]],
  finance: [["Month-end close, working days", 5, 7, false], ["Management accounts on time", 100, 83, true]],
  safety: [["Audits done as planned", 100, 92, true], ["Findings closed within 30 days", 90, 76, true]],
};
const CONTRACT = { it: ["R38 500 a month", "31 Mar 2027", "1% fee credit per 0.1% uptime below target"], legal: ["Retainer R12 000 a month plus hourly", "30 Jun 2027", "None"], people: ["R95 a payslip", "31 Jan 2027", "Errors fixed at the supplier's cost"] };

const slaScore = (rows) => Math.round((rows.filter(([, t, a, up]) => (up ? a >= t : a <= t)).length / rows.length) * 100);

/** Setup: which functions are done by our own team, outsourced or by a consultant, and by whom. */
export function SourcingCard() {
  const { sourcing, setSourcing } = useSetup();
  const set = (id, patch) => setSourcing({ ...sourcing, [id]: { how: "inhouse", supplier: "", scope: "", ...(sourcing[id] || {}), ...patch } });
  const inp = { border: `1px solid ${T.line}`, borderRadius: 7, padding: "5px 8px", fontSize: 12, fontFamily: "inherit", background: "#fff", color: T.ink };
  return (
    <Card title="Own team, outsourced or consultant" aside="A supplier who runs a function is managed by contract and SLA">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
          <thead><tr>{["Function", "Who does the work", "Supplier", "What they cover"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{MODULES.map((m) => {
            const s = sourcing[m.id] || { how: "inhouse" };
            const ext = s.how !== "inhouse";
            return (
              <tr key={m.id}>
                <td style={td}><ModuleTag module={m} /></td>
                <td style={td}><select aria-label={`Who does ${m.label}`} value={s.how} onChange={(e) => set(m.id, { how: e.target.value })} style={inp}>{HOW.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
                <td style={td}>{ext ? <>
                  <input list={`sup-${m.id}`} aria-label={`Supplier for ${m.label}`} placeholder="Pick from BIG or type a name" value={s.supplier || ""} onChange={(e) => set(m.id, { supplier: e.target.value })} style={{ ...inp, width: 190, borderColor: s.supplier ? T.line : T.bad }} />
                  <datalist id={`sup-${m.id}`}>{(SUPPLIERS[m.id] || []).map((x) => <option key={x} value={x} />)}</datalist>
                </> : <span style={{ fontSize: 12, color: T.muted }}>–</span>}</td>
                <td style={td}>{ext ? <input aria-label={`What the supplier covers for ${m.label}`} value={s.scope || ""} onChange={(e) => set(m.id, { scope: e.target.value })} placeholder="e.g. payroll only" style={{ ...inp, width: "100%", minWidth: 200, boxSizing: "border-box" }} /> : <span style={{ fontSize: 12, color: T.muted }}>–</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>The function keeps its KPIs and RAPs; the supplier's contract and SLAs are added to it, and its contract shows under Supply, Execute, Contracts and SLAs. Suppliers on BIG come from your matches; you can also type your own.</div>
    </Card>
  );
}

/** Contracts and SLAs for every supplier that runs a function. */
export function ServiceContracts({ only }) {
  const { sourcing } = useSetup();
  const list = Object.entries(sourcing).filter(([id, s]) => s.how !== "inhouse" && s.supplier && (!only || id === only));
  const [pick, setPick] = useState(null);
  if (!list.length) return only ? null : <Card title="Contracts and SLAs: outsourced functions"><div style={{ fontSize: 13, color: T.muted }}>Every function is run by your own team. Mark outsourced functions under Setup, Company and structure.</div></Card>;
  const cur = list.find(([id]) => id === pick) || list[0];
  const [cid, cs] = cur;
  const rows = SLAS[cid] || [["Deliverables on time", 95, 91, true], ["Issues resolved within agreed time", 90, 88, true]];
  const [fee, renews, penalty] = CONTRACT[cid] || ["Not loaded", "Not loaded", "Not set"];
  const score = (id) => slaScore(SLAS[id] || [["", 95, 91, true], ["", 90, 88, true]]);
  return (
    <Card title={only ? `${moduleById(only).label} is run by ${cs.supplier}` : "Contracts and SLAs: outsourced functions"} aside={only ? "Managed by contract and SLA" : `${list.length} supplier${list.length > 1 ? "s" : ""} running part of the organisation`}>
      {!only && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {list.map(([id, s]) => { const m = moduleById(id), sc = score(id), on = id === cid; return (
          <button key={id} aria-pressed={on} onClick={() => setPick(id)} style={{ border: `1px solid ${on ? m.color : T.line}`, background: on ? tint(m.color, "14") : "#fff", borderRadius: 10, padding: "8px 12px", textAlign: "left", cursor: "pointer", minWidth: 180 }}>
            <div style={{ fontSize: 12, color: T.muted }}>{m.label}: {HOW.find(([v]) => v === s.how)[1].toLowerCase()}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: T.ink }}>{s.supplier}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: sc >= 75 ? T.good : sc >= 50 ? T.warn : T.bad }}>{sc}% of SLAs met</div>
          </button>
        ); })}
      </div>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(0, 2fr)", gap: 14, alignItems: "start" }}>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, display: "grid", gap: 6, fontSize: 13 }}>
          <div style={{ color: T.muted, fontSize: 12 }}>Scope</div><div style={{ color: T.ink }}>{cs.scope || "Not described yet"}</div>
          <div style={{ color: T.muted, fontSize: 12 }}>Fee</div><div style={{ color: T.ink }}>{fee}</div>
          <div style={{ color: T.muted, fontSize: 12 }}>Contract ends</div><div style={{ color: T.ink }}>{renews}</div>
          <div style={{ color: T.muted, fontSize: 12 }}>Penalties and credits</div><div style={{ color: T.ink }}>{penalty}</div>
          <div><Pill>Reviewed at the {moduleById(cid).label} monthly RAP</Pill></div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Service level", "Target", "Last month", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(([k, t, a, up]) => { const ok = up ? a >= t : a <= t; return (
              <tr key={k}>
                <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{k}</td><td style={td}>{t}</td>
                <td style={{ ...td, fontWeight: 700, color: ok ? T.good : T.bad }}>{a}</td>
                <td style={td}>{ok ? <Pill color={T.good} bg={T.goodSoft}>Met</Pill> : <Pill color={T.bad} bg={T.badSoft}>Missed: raise at the RAP</Pill>}</td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
