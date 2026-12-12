/**
 * Documents and BIG Score, round 8. A preview of My Documents as the single document vault, and the log of how
 * Growth Suite evidence moves the BIG Score.
 *  - One record per document, with versions. The same file arriving from another place is linked, not copied;
 *    a new file of the same type becomes a new version and the old one is kept.
 *  - Each record shows where it came from, who added it, its dates, whether it has been checked, what is wrong and
 *    what has to happen next, and everywhere it is used.
 *  - Only checked evidence moves the BIG Score. Unchecked evidence shows as pending with the points it would add.
 * Sample data for Ocean Blue, 11 December 2026. In the live product this replaces the separate document slots.
 */
import React, { useState } from "react";
import { FileText, Link2, Upload, History, TrendingUp, TrendingDown, Clock } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, ViewSwitch, PALETTE as P, th, td, tint } from "./ui";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };

export const SOURCES = ["Profile", "Funding application", "Growth Suite", "Improve Your BIG Score", "BIG Academy"];
export const AREAS = ["Compliance", "Legitimacy", "Governance and leadership", "Operational strength", "Capital appeal"];
const STATUS = {
  checked: ["Checked", T.good, T.goodSoft], issuer: ["Confirmed with the issuer", T.good, T.goodSoft], unchecked: ["Uploaded, not checked", T.warn, T.warnSoft],
  expiring: ["Expiring", T.warn, T.warnSoft], expired: ["Expired", T.bad, T.badSoft], missing: ["Missing", T.bad, T.badSoft], problem: ["Problem found", T.bad, T.badSoft],
};
const STATUS_FILTERS = [["all", "All"], ["current", "Current and checked"], ["pending", "Not yet checked"], ["attention", "Needs attention"]];
const inFilter = (d, f) => f === "all" || (f === "current" ? ["checked", "issuer"].includes(d.status) : f === "pending" ? d.status === "unchecked" : ["expiring", "expired", "missing", "problem"].includes(d.status));

// sources: [source, detail]; versions: [version, date, by, note]; used: where the record is used.
const DOCS = [
  { id: "D-01", name: "Company registration (CIPC)", area: "Compliance", status: "issuer", dates: "Registered 2019", next: "", sources: [["Profile", "Universal Profile"]],
    versions: [["v1", "Mar 2024", "Jomo K.", "Confirmed with CIPC"]], used: ["BIG Score: company registration", "Supplier passport: every buyer", "Tender NDM/2027/04: returnables"] },
  { id: "D-02", name: "Tax compliance status (SARS PIN)", area: "Compliance", status: "checked", dates: "Expires 14 Mar 2027", next: "Renew in February", sources: [["Profile", "Universal Profile"], ["Funding application", "Linked 3 Oct: the same file, not copied"], ["Growth Suite", "Finance"]],
    versions: [["v3", "Nov 2026", "Accountant", "Current"], ["v2", "Mar 2026", "Accountant", "Replaced"], ["v1", "Sep 2025", "Jomo K.", "Replaced"]], used: ["BIG Score: tax clearance", "Supplier passport: every buyer", "Pit 6 bid: returnables", "Tender NDM/2027/04: returnables"] },
  { id: "D-03", name: "B-BBEE certificate, level 3", area: "Compliance", status: "checked", dates: "Expires 30 Jun 2027", next: "", sources: [["Profile", "Universal Profile"], ["Growth Suite", "ESG"]],
    versions: [["v2", "Jul 2026", "ESG officer", "Current"], ["v1", "Jul 2025", "ESG officer", "Replaced"]], used: ["BIG Score: B-BBEE", "Tender NDM/2027/04: 51% black-owned goal (10 points)", "Supplier passport: every buyer"] },
  { id: "D-04", name: "COIDA letter of good standing", area: "Compliance", status: "expired", dates: "Expired 30 Nov 2026", next: "People renews it with the Compensation Fund by 18 Dec", sources: [["Growth Suite", "People"]],
    versions: [["v1", "Dec 2025", "HR officer", "Expired"]], used: ["BIG Score: COIDA", "Pit 6 bid: returnables", "Tender NDM/2027/04: returnables", "Supplier passport: every buyer"] },
  { id: "D-05", name: "Certified IDs of directors", area: "Compliance", status: "checked", dates: "Certified Feb 2026", next: "", sources: [["Profile", "Universal Profile"]],
    versions: [["v1", "Feb 2026", "Jomo K.", "Current"]], used: ["BIG Score: director IDs"] },
  { id: "D-06", name: "Share register", area: "Compliance", status: "checked", dates: "Updated Jun 2026", next: "", sources: [["Profile", "Universal Profile"], ["Growth Suite", "Governance"]],
    versions: [["v2", "Jun 2026", "Company secretary", "Current"]], used: ["BIG Score: share register", "Tender NDM/2027/04: 30% women-owned goal (not met: 18%)"] },
  { id: "D-07", name: "Proof of address", area: "Compliance", status: "unchecked", dates: "Municipal account, Nov 2026", next: "BIG checks it against the municipal account", sources: [["Profile", "Universal Profile"]],
    versions: [["v2", "Dec 2026", "Jomo K.", "Waiting for a check"], ["v1", "Jan 2025", "Jomo K.", "Replaced"]], used: ["BIG Score: proof of address (pending)", "Tender NDM/2027/04: located in Nkangala goal (3 points pending)"] },
  { id: "D-08", name: "Bank confirmation letter", area: "Compliance", status: "checked", dates: "Issued Nov 2026", next: "", sources: [["Profile", "Universal Profile"], ["Funding application", "Linked: the same file"]],
    versions: [["v2", "Nov 2026", "Accountant", "Current"]], used: ["BIG Score: bank letter", "Supplier passport: every buyer"] },
  { id: "D-09", name: "Bank rating letter", area: "Capital appeal", status: "missing", dates: "–", next: "Finance asks the bank today: 5 working days, needed for the Pit 6 bid on 18 Dec", sources: [],
    versions: [], used: ["Pit 6 bid: returnables"] },
  { id: "D-10", name: "Public liability insurance", area: "Operational strength", status: "expiring", dates: "Expires 31 Jan 2027", next: "Finance renews with the broker in January", sources: [["Profile", "Universal Profile"]],
    versions: [["v1", "Feb 2026", "Accountant", "Current"]], used: ["Supplier passport: every buyer", "Pit 6 bid: returnables"] },
  { id: "D-11", name: "Audited financial statements, FY2026", area: "Capital appeal", status: "checked", dates: "Signed Aug 2026", next: "", sources: [["Funding application", "Funding application, Aug 2026"], ["Growth Suite", "Finance"]],
    versions: [["v1", "Aug 2026", "Financial manager", "Current"]], used: ["BIG Score: financial records", "Fundability: term debt", "Supplier passport: preferred supplier"] },
  { id: "D-12", name: "Management accounts and 13-week cash forecast, November", area: "Capital appeal", status: "checked", dates: "November 2026", next: "", sources: [["Growth Suite", "Finance"]],
    versions: [["v1", "4 Dec 2026", "Financial manager", "Checked by a BIG analyst"]], used: ["BIG Score: financial resilience", "Funding case fc1"] },
  { id: "D-13", name: "Business plan 2027 to 2031", area: "Capital appeal", status: "problem", dates: "v2, Sep 2026", next: "2027 revenue is R600m in the plan but the Commercial forecast base case is R528m: update the plan before the next funding application", sources: [["Funding application", "Funding application, Sep 2026"]],
    versions: [["v2", "Sep 2026", "Managing director", "Problem found"], ["v1", "Mar 2026", "Managing director", "Replaced"]], used: ["BIG Score: business plan", "Fundability: equity and term debt"] },
  { id: "D-14", name: "Delegations of authority", area: "Governance and leadership", status: "unchecked", dates: "Board approved 24 Jun 2026", next: "BIG checks the board resolution that approved it", sources: [["Growth Suite", "Governance"]],
    versions: [["v1", "8 Dec 2026", "Company secretary", "Waiting for a check"]], used: ["BIG Score: policies and delegations (pending)", "Supply: who approves"] },
  { id: "D-15", name: "Procurement policy", area: "Governance and leadership", status: "problem", dates: "Approved Jun 2025", next: "Review overdue since Jun 2026: Financial manager updates it for the board on 21 Jan", sources: [["Growth Suite", "Governance"]],
    versions: [["v1", "Jun 2025", "Financial manager", "Review overdue"]], used: ["BIG Score: policies", "Supply: buying rules"] },
  { id: "D-16", name: "Safety file and SHE plan", area: "Operational strength", status: "checked", dates: "Reviewed Sep 2026", next: "", sources: [["Growth Suite", "Safety"]],
    versions: [["v4", "Sep 2026", "SHEQ officer", "Current"]], used: ["BIG Score: safety", "Supplier passport: mining contractor", "Pit 6 bid: returnables"] },
  { id: "D-17", name: "Capability statement, mining", area: "Legitimacy", status: "unchecked", dates: "v2, Mar 2026", next: "BIG checks the claims that can be checked; review due 31 Dec", sources: [["Growth Suite", "Commercial"]],
    versions: [["v2", "Mar 2026", "R. Pillay", "Waiting for a check"], ["v1", "Jun 2024", "R. Pillay", "Replaced"]], used: ["BIG Score: company profile (pending)", "Commercial: materials library"] },
  { id: "D-18", name: "Customer reference letter, Inyanga Coal", area: "Legitimacy", status: "issuer", dates: "Oct 2026", next: "", sources: [["Growth Suite", "Commercial"]],
    versions: [["v1", "Oct 2026", "R. Pillay", "Confirmed with the issuer 10 Dec"]], used: ["BIG Score: third-party references", "Supplier passport: customer references"] },
  { id: "D-19", name: "Company profile and website copy", area: "Legitimacy", status: "checked", dates: "Mar 2026", next: "", sources: [["Improve Your BIG Score", "First Impressions, bought Mar 2026"]],
    versions: [["v1", "Mar 2026", "BIG First Impressions team", "Current"]], used: ["BIG Score: digital presence"] },
  { id: "D-20", name: "BIG Academy certificate: Running a RAP", area: "Governance and leadership", status: "checked", dates: "Issued 2 Dec 2026", next: "", sources: [["BIG Academy", "R. Pillay"]],
    versions: [["v1", "2 Dec 2026", "BIG Academy", "Issued by BIG"]], used: ["BIG Score: leadership credentials"] },
];

// ─── BIG Score: components and the change log ───────────────────────────────
// Methodology v3.0, growth stage weights. Component scores out of 100.
const COMPONENTS = [["Compliance", 20, 74], ["Legitimacy", 20, 66], ["Governance and leadership", 20, 61], ["Operational strength", 18, 72], ["Capital appeal", 22, 58]];
// [date, component, change in component points, what, source, document, status]
const LOG = [
  ["11 Dec", "Compliance", -3, "COIDA letter of good standing expired on 30 Nov", "Vault: expiry check", "D-04", "applied"],
  ["10 Dec", "Legitimacy", 4, "Customer reference letter confirmed with Inyanga Coal", "Growth Suite: Commercial", "D-18", "applied"],
  ["8 Dec", "Governance and leadership", 2.5, "Delegations of authority added", "Growth Suite: Governance", "D-14", "pending"],
  ["8 Dec", "Legitimacy", 3, "Capability statement v2 added", "Growth Suite: Commercial", "D-17", "pending"],
  ["4 Dec", "Capital appeal", 2, "November management accounts and cash forecast checked", "Growth Suite: Finance", "D-12", "applied"],
  ["2 Dec", "Governance and leadership", 1, "BIG Academy certificate: Running a RAP", "BIG Academy", "D-20", "applied"],
  ["1 Dec", "Compliance", 2, "Proof of address updated", "Profile", "D-07", "pending"],
  ["30 Nov", "Legitimacy", -1, "Pit 2 case study removed: the customer's permission lapsed", "Growth Suite: Commercial", "–", "applied"],
];
const weightOf = (c) => COMPONENTS.find((x) => x[0] === c)[1];
const overall = (pts, c) => (pts * weightOf(c)) / 100;

function Vault() {
  const [docs, setDocs] = useState(DOCS);
  const [src, setSrc] = useState("all");
  const [area, setArea] = useState("all");
  const [st, setSt] = useState("all");
  const [pick, setPick] = useState("D-02");
  const [add, setAdd] = useState(null);
  const [msg, setMsg] = useState("");
  const rows = docs.filter((d) => (src === "all" || d.sources.some((s) => s[0] === src)) && (area === "all" || d.area === area) && inFilter(d, st));
  const sel = docs.find((d) => d.id === pick) || docs[0];
  const count = (f) => docs.filter((d) => inFilter(d, f)).length;
  const save = () => {
    const d = docs.find((x) => x.name === add.type);
    if (add.same && d) {
      setDocs(docs.map((x) => (x.id === d.id ? { ...x, sources: x.sources.some((s) => s[0] === add.from) ? x.sources : [...x.sources, [add.from, "Linked 11 Dec: the same file, not copied"]] } : x)));
      setMsg(`This is the same file as ${d.name} ${d.versions[0] ? d.versions[0][0] : ""}. It is linked to the existing record, not copied.`);
    } else if (d) {
      const v = `v${d.versions.length + 1}`;
      setDocs(docs.map((x) => (x.id === d.id ? { ...x, status: "unchecked", next: "BIG checks the new version", versions: [[v, "11 Dec 2026", "You", "Waiting for a check"], ...x.versions.map((y, i) => (i === 0 ? [y[0], y[1], y[2], "Replaced"] : y))], sources: x.sources.length ? x.sources : [[add.from, add.from]] } : x)));
      setMsg(`${d.name} ${v} added. The earlier version is kept. It counts towards the BIG Score once it is checked.`);
    }
    setPick(d ? d.id : pick); setAdd(null);
  };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <StatCard icon={FileText} color={P.slate} label="Documents in the vault" value={`${docs.length}`} unit="one record each, with versions" />
        <StatCard color={P.sage} label="Current and checked" value={`${count("current")}`} unit="count towards the BIG Score" good />
        <StatCard color={P.copper} label="Not yet checked" value={`${count("pending")}`} unit="pending: they do not move the score yet" />
        <StatCard color={P.wine} label="Need attention" value={`${count("attention")}`} unit="expired, expiring, missing or a problem found" good={false} />
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 12px" }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>Source <select aria-label="Source" value={src} onChange={(e) => setSrc(e.target.value)} style={fld}><option value="all">All sources</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>BIG Score area <select aria-label="BIG Score area" value={area} onChange={(e) => setArea(e.target.value)} style={fld}><option value="all">All areas</option>{AREAS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{STATUS_FILTERS.map(([id, l]) => <button key={id} aria-pressed={st === id} onClick={() => setSt(id)} style={st === id ? dark : btn}>{l}</button>)}</span>
        <span style={{ flex: 1 }} />
        <button style={dark} onClick={() => { setMsg(""); setAdd({ type: DOCS[1].name, from: "Growth Suite", same: false }); }}><Upload size={13} aria-hidden="true" /> Add a document</button>
      </div>
      {add && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: T.cream, borderRadius: 10, padding: 10 }}>
          <select aria-label="Document type" value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value })} style={fld}>{docs.map((d) => <option key={d.id}>{d.name}</option>)}</select>
          <select aria-label="Added from" value={add.from} onChange={(e) => setAdd({ ...add, from: e.target.value })} style={fld}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
          <label style={{ fontSize: 12, color: T.body, display: "inline-flex", gap: 5, alignItems: "center" }}><input type="checkbox" checked={add.same} onChange={(e) => setAdd({ ...add, same: e.target.checked })} /> The same file as the one on record</label>
          <button style={btn} onClick={() => setAdd(null)}>Cancel</button><button style={dark} onClick={save}>Add</button>
        </div>
      )}
      {msg && <div style={{ fontSize: 13, color: T.ink, background: T.goodSoft, borderRadius: 10, padding: "8px 12px", display: "flex", gap: 8, alignItems: "center" }}><Link2 size={15} aria-hidden="true" /> {msg}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(300px, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="Document vault" aside={`${rows.length} shown. Each document is stored once, whatever page it was added from.`}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
              <thead><tr>{["Document", "Sources", "Dates", "Status and next step"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((d) => { const [l, fg, bg] = STATUS[d.status]; return (
                <tr key={d.id} onClick={() => setPick(d.id)} style={{ cursor: "pointer", background: d.id === sel.id ? T.cream : "transparent" }}>
                  <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{d.name}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{d.area}{d.versions.length ? `. ${d.versions[0][0]}` : ""}</div></td>
                  <td style={td}><span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{d.sources.length ? d.sources.map((s) => <Pill key={s[0]}>{s[0] === "Growth Suite" ? `Growth Suite: ${s[1]}` : s[0]}</Pill>) : <span style={{ fontSize: 12, color: T.muted }}>Not added yet</span>}</span></td>
                  <td style={{ ...td, fontSize: 12, whiteSpace: "nowrap" }}>{d.dates}</td>
                  <td style={td}><Pill color={fg} bg={bg}>{l}</Pill>{d.next && <div style={{ fontSize: 11, color: T.body, marginTop: 3 }}>{d.next}</div>}</td>
                </tr>
              ); })}</tbody>
            </table>
          </div>
        </Card>
        <Card title={sel.name} aside={sel.area}>
          <div style={{ marginBottom: 8 }}><Pill color={STATUS[sel.status][1]} bg={STATUS[sel.status][2]}>{STATUS[sel.status][0]}</Pill>{sel.next && <div style={{ fontSize: 12, color: T.ink, marginTop: 6 }}><strong>Next:</strong> {sel.next}</div>}</div>
          <div style={{ fontSize: 12, fontWeight: 800, color: T.ink, margin: "8px 0 4px", display: "flex", gap: 5, alignItems: "center" }}><History size={13} aria-hidden="true" /> Versions</div>
          {sel.versions.length ? sel.versions.map(([v, dt, by, note]) => <div key={v + dt} style={{ display: "grid", gridTemplateColumns: "30px 90px 1fr", gap: 6, fontSize: 12, padding: "3px 0" }}><strong>{v}</strong><span style={{ color: T.muted }}>{dt}</span><span>{by}: {note}</span></div>) : <div style={{ fontSize: 12, color: T.muted }}>No file yet.</div>}
          <div style={{ fontSize: 12, fontWeight: 800, color: T.ink, margin: "10px 0 4px", display: "flex", gap: 5, alignItems: "center" }}><Link2 size={13} aria-hidden="true" /> Where it came from</div>
          {sel.sources.length ? sel.sources.map(([s, d]) => <div key={s} style={{ fontSize: 12, padding: "2px 0" }}><strong>{s}</strong>: {d}</div>) : <div style={{ fontSize: 12, color: T.muted }}>Nowhere yet.</div>}
          <div style={{ fontSize: 12, fontWeight: 800, color: T.ink, margin: "10px 0 4px" }}>Where it is used</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: T.body, lineHeight: 1.6 }}>{sel.used.map((u) => <li key={u}>{u}</li>)}</ul>
        </Card>
      </div>
    </div>
  );
}

function ScoreChanges() {
  const [show, setShow] = useState("all");
  const applied = LOG.filter((r) => r[6] === "applied"), pending = LOG.filter((r) => r[6] === "pending");
  const score = COMPONENTS.reduce((n, [, w, s]) => n + (w * s) / 100, 0);
  const pendingPts = pending.reduce((n, r) => n + overall(r[2], r[1]), 0);
  const month = applied.reduce((n, r) => n + overall(r[2], r[1]), 0);
  const rows = LOG.filter((r) => show === "all" || r[6] === show);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard icon={TrendingUp} color={P.teal} label="BIG Score" value={score.toFixed(1)} unit="growth stage, methodology v3.0" />
        <StatCard icon={month >= 0 ? TrendingUp : TrendingDown} color={P.sage} label="Change since 30 Nov" value={`${month >= 0 ? "+" : ""}${month.toFixed(1)}`} unit="from checked evidence only" good={month >= 0} />
        <StatCard icon={Clock} color={P.copper} label="Pending" value={`+${pendingPts.toFixed(1)}`} unit={`${pending.length} documents waiting to be checked`} />
      </div>
      <Card title="How the score is made up" aside="Weights for a growth-stage company. Each component is out of 100.">
        {COMPONENTS.map(([c, w, s]) => (
          <div key={c} style={{ display: "grid", gridTemplateColumns: "190px 1fr 120px", gap: 10, alignItems: "center", padding: "6px 0" }}>
            <span style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{c} <span style={{ color: T.muted, fontWeight: 400 }}>({w}%)</span></span>
            <div style={{ height: 10, background: "#F0F0F0", borderRadius: 5 }}><div style={{ width: `${s}%`, height: 10, borderRadius: 5, background: s >= 70 ? T.good : s >= 60 ? T.warn : T.bad }} /></div>
            <span style={{ fontSize: 12, color: T.body, textAlign: "right" }}><strong style={{ color: T.ink }}>{s}</strong> adds {((w * s) / 100).toFixed(1)}</span>
          </div>
        ))}
        <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Company registration, tax clearance and director IDs are on record, so the score is not capped.</div>
      </Card>
      <Card title="Change log" aside="Every change, with the document and the page it came from">
        <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>{[["all", "All"], ["applied", "Applied"], ["pending", "Pending a check"]].map(([id, l]) => <button key={id} aria-pressed={show === id} onClick={() => setShow(id)} style={show === id ? dark : btn}>{l}</button>)}</div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
            <thead><tr>{["Date", "What changed", "Component", "Score effect", "From", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => { const eff = overall(r[2], r[1]); const pend = r[6] === "pending"; return (
              <tr key={r[0] + r[3]} style={{ background: pend ? tint(T.warn, "0D") : "transparent" }}>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{r[0]}</td>
                <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{r[3]}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{r[5] === "–" ? "Document removed from use" : `Document ${r[5]}`}</div></td>
                <td style={{ ...td, fontSize: 12 }}>{r[1]} {r[2] > 0 ? "+" : ""}{r[2]}</td>
                <td style={{ ...td, fontWeight: 800, color: pend ? T.warn : eff >= 0 ? T.good : T.bad, whiteSpace: "nowrap" }}>{pend ? `+${eff.toFixed(1)} once checked` : `${eff >= 0 ? "+" : ""}${eff.toFixed(1)}`}</td>
                <td style={{ ...td, fontSize: 12 }}>{r[4]}</td>
                <td style={td}>{pend ? <Pill color={T.warn} bg={T.warnSoft}>Pending a check</Pill> : <Pill color={T.good} bg={T.goodSoft}>Applied</Pill>}</td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Funders see the BIG Score, so only checked evidence moves it. A self-reported Growth Suite record waits as pending until it is checked.</div>
      </Card>
    </div>
  );
}

export function DocumentsPage() {
  const [view, setView] = useState("vault");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Documents and BIG Score" sub="My Documents as one vault: every document once, with its versions, sources and uses. Checked documents move the BIG Score." icon="shield" />
      <ViewSwitch views={[{ id: "vault", label: "Document vault" }, { id: "score", label: "BIG Score changes" }]} active={view} onPick={setView} />
      {view === "vault" ? <Vault /> : <ScoreChanges />}
    </div>
  );
}
