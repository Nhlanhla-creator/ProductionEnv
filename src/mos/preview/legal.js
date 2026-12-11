/**
 * Legal MOS pieces built from the Legal brief:
 *  - Obligations register: one place for licences, filings, contract notices and renewals. Each keeps the legal
 *    deadline, the last day to give notice and our own decision date apart. Legal appointments from Setup feed in.
 *  - Legal requests: questions and contract reviews with whoever has them now (us or counsel); counsel never has to
 *    log in, we record what was sent and received.
 *  - Delegations of authority and the policy register.
 *  - Decisions coming up, taken at the existing board or directors' meetings.
 * Sample data; nothing saves yet.
 */
import React, { useState } from "react";
import { T, Card, Pill, tint, th, td } from "./ui";
import { useSetup } from "./setup";
import { appointmentRows, APPOINTED } from "./sectorSetup";

// [obligation, kind, comes from, legal deadline, last day for notice, our decision date, owner, who has it now, status, evidence]
const OBLIGATIONS = [
  ["Drill and blast contract with Inyanga", "Contract renewal", "Contract, clause 21", "31 Mar 2027 (expiry)", "31 Dec 2026", "20 Dec 2026", "Managing director", "Managing director", "Decision due", "Signed notice"],
  ["Water use licence", "Licence renewal", "National Water Act licence conditions", "15 Mar 2027 (expiry)", "–", "6 Jan 2027 (lodge)", "Company secretary", "Mokoena Attorneys", "With counsel", "Lodged application and receipt"],
  ["CIPC annual return", "Filing", "Companies Act", "13 Jan 2027", "–", "6 Jan 2027", "Company secretary", "Company secretary", "On track", "CIPC confirmation"],
  ["Explosives magazine permit", "Permit", "Explosives Act", "28 Feb 2027 (expiry)", "–", "15 Jan 2027", "Mine overseer", "Mine overseer", "On track", "Renewed permit"],
  ["Cat Financial fleet agreement: annual insurance certificate", "Contract obligation", "Fleet finance agreement, clause 9", "31 Jan 2027", "–", "20 Jan 2027", "Financial manager", "Broker", "Waiting on broker", "Insurance certificate sent"],
  ["POPIA: annual review of personal information processing", "Compliance", "Protection of Personal Information Act", "No fixed date", "–", "28 Feb 2027", "Information officer", "Information officer", "Planned", "Review record"],
];
export function ObligationsRegister() {
  const { divisions, siteInfo } = useSetup();
  const { rows } = appointmentRows(divisions, siteInfo);
  const open = rows.filter((r) => !(APPOINTED[r.key] || "").trim());
  const tone = (s) => (/due|Waiting|With counsel/i.test(s) ? T.warn : /Overdue/.test(s) ? T.bad : T.good);
  return (
    <Card title="Obligations register" aside="The legal deadline, the last day to give notice and our own decision date are kept apart" accent="#5D4037">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 960 }}>
          <thead><tr>{["Obligation", "Comes from", "Legal deadline", "Last day for notice", "Our decision date", "Owner", "Who has it now", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{OBLIGATIONS.map(([o, k, src, legal, notice, ours, own, now, st, ev]) => (
            <tr key={o}>
              <td style={{ ...td, fontWeight: 600, color: T.ink }}>{o}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{k} · closes with: {ev}</div></td>
              <td style={{ ...td, fontSize: 12 }}>{src}</td>
              <td style={{ ...td, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>{legal}</td>
              <td style={{ ...td, whiteSpace: "nowrap", fontWeight: notice !== "–" ? 700 : 400, color: notice !== "–" ? T.bad : T.muted }}>{notice}</td>
              <td style={{ ...td, whiteSpace: "nowrap" }}>{ours}</td>
              <td style={td}>{own}</td><td style={td}>{now}</td>
              <td style={{ ...td, fontWeight: 700, color: tone(st), whiteSpace: "nowrap" }}>{st}</td>
            </tr>
          ))}
          <tr><td colSpan={8} style={{ ...td, background: tint("#5D4037", "0D") }}>
            <strong style={{ color: T.ink }}>Legal appointments (from Setup):</strong> {rows.length - open.length} of {rows.length} filled.
            {open.length > 0 && <span> Still needed: {open.slice(0, 4).map((r) => `${r.a}: ${r.pl.replace(" (", ", ").replace(/\)$/, "")}`).join("; ")}{open.length > 4 ? `; and ${open.length - 4} more` : ""}. Legal deadline: before work starts at that site.</span>}
          </td></tr>
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Moving our own decision date never moves the legal deadline; both keep their history. Each date also shows on the governance calendar as a critical event.</div>
    </Card>
  );
}

// [ref, request, from, with whom now, waiting on, sent, last heard, next step, due]
const REQUESTS = [
  ["LR-14", "Can we subcontract part of the Sable trial?", "Commercial manager", "Mokoena Attorneys", "counsel", "4 Dec", "4 Dec", "Counsel to reply with written advice", "9 Dec"],
  ["LR-15", "Review the Sable contract variation (second crew)", "Commercial manager", "Mokoena Attorneys", "counsel", "8 Dec", "10 Dec: questions back", "We answer counsel's two questions", "15 Dec"],
  ["LR-16", "Client's request for consent to cession (invoice discounting)", "Financial manager", "Company secretary", "us", "10 Dec", "–", "Draft the consent request to Inyanga", "16 Dec"],
  ["LR-12", "Employment contract template for fixed-term operators", "HR manager", "Mokoena Attorneys", "done", "20 Nov", "2 Dec: template received", "Closed: template in the document vault", "–"],
];
export function LegalRequests() {
  const [filter, setFilter] = useState("open");
  const rows = REQUESTS.filter((r) => (filter === "open" ? r[4] !== "done" : filter === "all" ? true : r[4] === filter));
  const chip = (id, l) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)} style={{ border: `1px solid ${filter === id ? T.shale : T.line}`, background: filter === id ? T.shale : "#fff", color: filter === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{l} ({REQUESTS.filter((r) => (id === "open" ? r[4] !== "done" : id === "all" ? true : r[4] === id)).length})</button>;
  return (
    <Card title="Legal requests" aside="Who has each one now; counsel works by email, we record what was sent and received" accent="#5D4037">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>{chip("open", "Open")}{chip("counsel", "Waiting on counsel")}{chip("us", "Waiting on us")}{chip("all", "All")}</div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
          <thead><tr>{["Ref", "Request", "Raised by", "With", "Sent", "Last heard", "Next step", "Due"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(([ref, q, from, withWhom, wait, sent, heard, next, due]) => (
            <tr key={ref}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{ref}</td><td style={{ ...td, color: T.ink }}>{q}</td><td style={td}>{from}</td>
              <td style={td}>{withWhom}<div><Pill color={wait === "counsel" ? "#5F7D95" : wait === "us" ? T.warn : T.good} bg={wait === "counsel" ? "#E3EBF1" : wait === "us" ? T.warnSoft : T.goodSoft}>{wait === "counsel" ? "Waiting on counsel" : wait === "us" ? "Waiting on us" : "Done"}</Pill></div></td>
              <td style={td}>{sent}</td><td style={td}>{heard}</td><td style={td}>{next}</td><td style={{ ...td, whiteSpace: "nowrap", fontWeight: 700, color: due === "9 Dec" ? T.bad : T.ink }}>{due}{due === "9 Dec" && <div style={{ fontSize: 11, color: T.bad }}>2 days late</div>}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Advice and drafts stay with the people allowed to see them; this list shows status and dates only.</div>
    </Card>
  );
}

// Delegations: [what, limit, who may approve, alternate, from, approved by]
const DELEGATIONS = [
  ["Sign client contracts and variations", "Any value", "Managing director", "Operations director", "1 Jul 2026", "Board, 24 Jun 2026"],
  ["Approve purchases", "Up to R250k", "Financial manager", "Managing director", "1 Jul 2026", "Board, 24 Jun 2026"],
  ["Approve purchases", "Above R250k", "Managing director", "Board", "1 Jul 2026", "Board, 24 Jun 2026"],
  ["Release payroll", "Monthly payroll", "Managing director", "None yet (risk R12)", "1 Jul 2026", "Board, 24 Jun 2026"],
  ["Appoint and dismiss staff", "Below management", "HR manager with the line manager", "Operations director", "1 Jul 2026", "Board, 24 Jun 2026"],
];
// Policies: [policy, owner, last approved, next review, applies to, acknowledged]
const POLICIES = [
  ["Conflicts of interest", "Company secretary", "Mar 2026", "Mar 2027", "Managers and buyers", "18 of 21"],
  ["Procurement", "Financial manager", "Jun 2025", "Overdue (Jun 2026)", "Everyone who buys", "–"],
  ["Safety, health and environment", "SHEQ officer", "Sep 2026", "Sep 2027", "Everyone", "176 of 186"],
  ["Information and privacy (POPIA)", "Information officer", "Feb 2026", "Feb 2027", "Everyone with a login", "58 of 64"],
  ["Signing authority", "Company secretary", "Jun 2026", "Jun 2027", "Managers", "9 of 9"],
];
export function GovernanceRegisters() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <Card title="Delegations of authority" aside="Who may approve what, from when; the version used at signing is kept">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["What", "Limit", "Who", "Alternate", "From"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{DELEGATIONS.map(([w, l, who, alt, from, by]) => (
              <tr key={w + l}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{w}</td><td style={td}>{l}</td><td style={td}>{who}</td><td style={{ ...td, color: /None/.test(alt) ? T.bad : T.body, fontWeight: /None/.test(alt) ? 700 : 400 }}>{alt}</td><td style={{ ...td, fontSize: 12 }}>{from}<div style={{ color: T.muted }}>{by}</div></td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <Card title="Policy register" aside="Owner, review date and who has acknowledged it">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Policy", "Owner", "Next review", "Acknowledged"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{POLICIES.map(([p, o, last, next, who, ack]) => (
              <tr key={p}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{p}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>Approved {last} · {who}</div></td><td style={td}>{o}</td><td style={{ ...td, fontWeight: /Overdue/.test(next) ? 700 : 400, color: /Overdue/.test(next) ? T.bad : T.body }}>{next}</td><td style={td}>{ack}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// Decisions coming up: [decision, why now, at which meeting, pack owner, legal input]
const DECISIONS = [
  ["Renew, renegotiate or exit the drill and blast contract", "Notice deadline 31 Dec", "Directors' decision by round robin, by 20 Dec", "Company secretary", "Counsel on clause 21"],
  ["Approve the 2027 budget", "Budget year starts in January", "Quarterly board and strategy, 21 Jan", "Financial manager", "None needed"],
  ["Name a deputy who can release payroll", "Risk R12: single signatory", "Quarterly board and strategy, 21 Jan", "Company secretary", "Update the delegations of authority"],
  ["Approve asset finance for two haul trucks", "Funding case, needed by 1 Mar", "Quarterly board and strategy, 21 Jan", "Financial manager", "Counsel reviews the agreement"],
];
export function DecisionsComingUp() {
  return (
    <Card title="Decisions coming up" aside="Taken at the board or directors' meetings already on the governance calendar" accent="#5D4037">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Decision", "Why now", "Where it is decided", "Pack owner", "Legal input"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{DECISIONS.map(([d, why, where, own, legal]) => (
          <tr key={d}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{d}</td><td style={td}>{why}</td><td style={td}>{where}</td><td style={td}>{own}</td><td style={{ ...td, fontSize: 12 }}>{legal}</td></tr>
        ))}</tbody>
      </table>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Papers and minutes stay with the company secretary. A small company without a board uses the same list for its directors' or owners' decisions.</div>
    </Card>
  );
}
