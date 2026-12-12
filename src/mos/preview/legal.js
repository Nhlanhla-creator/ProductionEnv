/**
 * Legal MOS pieces built from the Legal brief:
 *  - Obligations register: one place for licences, filings, contract notices and renewals. Each keeps the legal
 *    deadline, the last day to give notice and our own decision date apart. Legal appointments from Setup feed in.
 *  - Legal requests: questions and contract reviews with whoever has them now (us or counsel); counsel never has to
 *    log in, we record what was sent and received.
 *  - Delegations of authority and the policy register.
 *  - Decisions coming up, taken at the existing board or directors' meetings.
 * Every register can be edited (session only until the backend). Registrations held in the Universal Profile
 * (tax, B-BBEE, COIDA, CIPC) create their renewal obligations automatically; the policy list starts from the profile.
 */
import React, { useState } from "react";
import { T, Pill, tint } from "./ui";
import { useSetup } from "./setup";
import { appointmentRows, APPOINTED } from "./sectorSetup";
import { EditableCard, useSession } from "./setupEdit";

// [obligation, kind, comes from, legal deadline, last day for notice, our decision date, owner, who has it now, status, evidence]
const OBLIGATIONS = [
  ["Drill and blast contract with Inyanga", "Contract renewal", "Contract, clause 21", "31 Mar 2027 (expiry)", "31 Dec 2026", "20 Dec 2026", "Managing director", "Managing director", "Decision due", "Signed notice"],
  ["Water use licence", "Licence renewal", "National Water Act licence conditions", "15 Mar 2027 (expiry)", "–", "6 Jan 2027 (lodge)", "Company secretary", "Mokoena Attorneys", "With counsel", "Lodged application and receipt"],
  ["CIPC annual return", "Filing", "Universal Profile: legal and compliance (Companies Act)", "13 Jan 2027", "–", "6 Jan 2027", "Company secretary", "Company secretary", "On track", "CIPC confirmation"],
  ["Explosives magazine permit", "Permit", "Explosives Act", "28 Feb 2027 (expiry)", "–", "15 Jan 2027", "Mine overseer", "Mine overseer", "On track", "Renewed permit"],
  ["Cat Financial fleet agreement: annual insurance certificate", "Contract obligation", "Fleet finance agreement, clause 9", "31 Jan 2027", "–", "20 Jan 2027", "Financial manager", "Broker", "Waiting on broker", "Insurance certificate sent"],
  ["Tax compliance status (SARS PIN)", "Registration renewal", "Universal Profile: legal and compliance", "14 Mar 2027 (PIN expires)", "–", "28 Feb 2027", "Financial manager", "Financial manager", "On track", "New PIN on the profile"],
  ["B-BBEE certificate (level 3)", "Registration renewal", "Universal Profile: legal and compliance", "30 Jun 2027 (expiry)", "–", "15 May 2027 (book verification)", "Corporate affairs lead", "Corporate affairs lead", "Planned", "New certificate on the profile"],
  ["COIDA letter of good standing", "Registration renewal", "Universal Profile: legal and compliance", "30 Nov 2026 (expired)", "–", "18 Dec 2026", "HR manager", "HR manager", "Overdue", "Letter on the profile"],
  ["POPIA: annual review of personal information processing", "Compliance", "Protection of Personal Information Act", "No fixed date", "–", "28 Feb 2027", "Information officer", "Information officer", "Planned", "Review record"],
];
const OB_COLS = [{ key: "o", label: "Obligation", width: 220 }, { key: "k", label: "Kind", options: ["Contract renewal", "Licence renewal", "Registration renewal", "Filing", "Permit", "Contract obligation", "Compliance"] }, { key: "src", label: "Comes from", width: 170 }, { key: "legal", label: "Legal deadline" }, { key: "notice", label: "Last day for notice" }, { key: "ours", label: "Our decision date" }, { key: "own", label: "Owner" }, { key: "now", label: "Who has it now" }, { key: "st", label: "Status", options: ["On track", "Planned", "Decision due", "With counsel", "Waiting on broker", "Overdue", "Done"] }, { key: "ev", label: "Closes with", width: 160 }];
export function ObligationsRegister() {
  const { divisions, siteInfo } = useSetup();
  const { rows } = appointmentRows(divisions, siteInfo);
  const open = rows.filter((r) => !(APPOINTED[r.key] || "").trim());
  const [obs, setObs] = useSession("legal:obligations", () => OBLIGATIONS.map(([o, k, src, legal, notice, ours, own, now, st, ev]) => ({ o, k, src, legal, notice, ours, own, now, st, ev })));
  const tone = (s2) => (/Overdue/.test(s2) ? T.bad : /due|Waiting|With counsel/i.test(s2) ? T.warn : T.good);
  return (
    <EditableCard title="Obligations register" aside="The legal deadline, the last day to give notice and our own decision date are kept apart" label="obligation" cols={OB_COLS} rows={obs} setRows={setObs}
      blank={{ o: "", k: "Compliance", src: "", legal: "", notice: "–", ours: "", own: "", now: "", st: "Planned", ev: "" }}
      render={{
        src: (v) => <span style={{ fontSize: 12 }}>{v}{/^Universal Profile/.test(v) && <div><Pill color={T.good} bg={T.goodSoft}>Added automatically</Pill></div>}</span>,
        legal: (v) => <strong style={{ color: T.ink, whiteSpace: "nowrap" }}>{v}</strong>,
        notice: (v) => <span style={{ whiteSpace: "nowrap", fontWeight: v !== "–" ? 700 : 400, color: v !== "–" ? T.bad : T.muted }}>{v}</span>,
        st: (v) => <strong style={{ color: tone(v), whiteSpace: "nowrap" }}>{v}</strong>,
      }}
      note={<>
        <span style={{ display: "block", background: tint("#5D4037", "0D"), borderRadius: 8, padding: "8px 10px", marginBottom: 6, color: T.body }}>
          <strong style={{ color: T.ink }}>Legal appointments (from Setup):</strong> {rows.length - open.length} of {rows.length} filled.
          {open.length > 0 && <span> Still needed: {open.slice(0, 4).map((r) => `${r.a}: ${r.pl.replace(" (", ", ").replace(/\)$/, "")}`).join("; ")}{open.length > 4 ? `; and ${open.length - 4} more` : ""}. Legal deadline: before work starts at that site.</span>}
        </span>
        Registrations in the Universal Profile (tax, B-BBEE, COIDA, CIPC) add their renewals here automatically when the expiry date is captured. Moving our own decision date never moves the legal deadline; both keep their history.
      </>} />
  );
}

// [ref, request, from, with whom now, waiting on, sent, last heard, next step, due]
const REQUESTS = [
  ["LR-14", "Can we subcontract part of the Sable trial?", "Commercial manager", "Mokoena Attorneys", "counsel", "4 Dec", "4 Dec", "Counsel to reply with written advice", "9 Dec"],
  ["LR-15", "Review the Sable contract variation (second crew)", "Commercial manager", "Mokoena Attorneys", "counsel", "8 Dec", "10 Dec: questions back", "We answer counsel's two questions", "15 Dec"],
  ["LR-16", "Customer's request for consent to cession (invoice discounting)", "Financial manager", "Company secretary", "us", "10 Dec", "–", "Draft the consent request to Inyanga", "16 Dec"],
  ["LR-12", "Employment contract template for fixed-term operators", "HR manager", "Mokoena Attorneys", "done", "20 Nov", "2 Dec: template received", "Closed: template in the document vault", "–"],
];
export function LegalRequests() {
  const [reqs, setReqs] = useSession("legal:requests", () => REQUESTS.map(([ref, q, from, withWhom, wait, sent, heard, next, due]) => ({ ref, q, from, withWhom, wait, sent, heard, next, due })));
  const [filter, setFilter] = useState("open");
  const match = (r, id) => (id === "open" ? r.wait !== "done" : id === "all" ? true : r.wait === id);
  const chip = (id, l) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)} style={{ border: `1px solid ${filter === id ? T.shale : T.line}`, background: filter === id ? T.shale : "#fff", color: filter === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{l} ({reqs.filter((r) => match(r, id)).length})</button>;
  const shown = reqs.filter((r) => match(r, filter));
  return (
    <EditableCard title="Legal requests" aside="Who has each one now; counsel works by email, we record what was sent and received" label="request"
      cols={[{ key: "ref", label: "Ref" }, { key: "q", label: "Request", width: 220 }, { key: "from", label: "Raised by" }, { key: "withWhom", label: "With" }, { key: "wait", label: "Waiting on", options: ["counsel", "us", "done"] }, { key: "sent", label: "Sent" }, { key: "heard", label: "Last heard" }, { key: "next", label: "Next step", width: 190 }, { key: "due", label: "Due" }]}
      rows={shown} setRows={(rs) => setReqs([...reqs.filter((r) => !match(r, filter)), ...rs])}
      blank={{ ref: `LR-${17 + reqs.length - REQUESTS.length}`, q: "", from: "", withWhom: "Mokoena Attorneys", wait: "counsel", sent: "", heard: "–", next: "", due: "" }}
      render={{ wait: (v) => <Pill color={v === "counsel" ? "#5F7D95" : v === "us" ? T.warn : T.good} bg={v === "counsel" ? "#E3EBF1" : v === "us" ? T.warnSoft : T.goodSoft}>{v === "counsel" ? "Waiting on counsel" : v === "us" ? "Waiting on us" : "Done"}</Pill> }}
      extra={<span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{chip("open", "Open")}{chip("counsel", "Waiting on counsel")}{chip("us", "Waiting on us")}{chip("all", "All")}</span>}
      note="Advice and drafts stay with the people allowed to see them; this list shows status and dates only." />
  );
}

// Delegations: [what, limit, who may approve, alternate, from, approved by]
const DELEGATIONS = [
  ["Sign customer contracts and variations", "Any value", "Managing director", "Operations director", "1 Jul 2026", "Board, 24 Jun 2026"],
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
  const [dels, setDels] = useSession("legal:delegations", () => DELEGATIONS.map(([w, l, who, alt, from, by]) => ({ w, l, who, alt, from, by })));
  const [pols, setPols] = useSession("legal:policies", () => POLICIES.map(([p, o, last, next, who, ack]) => ({ p, o, last, next, who, ack })));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 16, alignItems: "start" }}>
      <EditableCard title="Delegations of authority" aside="Who may approve what, from when; the version used at signing is kept" label="delegation"
        cols={[{ key: "w", label: "What", width: 180 }, { key: "l", label: "Limit" }, { key: "who", label: "Who" }, { key: "alt", label: "Alternate" }, { key: "from", label: "From" }, { key: "by", label: "Approved by" }]}
        rows={dels} setRows={setDels} blank={{ w: "", l: "", who: "", alt: "", from: "", by: "Board" }}
        render={{ alt: (v) => <span style={{ color: /None/.test(v) ? T.bad : T.body, fontWeight: /None/.test(v) ? 700 : 400 }}>{v}</span> }} />
      <EditableCard title="Policy register" aside="Owner, review date and who has acknowledged it" label="policy"
        cols={[{ key: "p", label: "Policy", width: 180 }, { key: "o", label: "Owner" }, { key: "last", label: "Last approved" }, { key: "next", label: "Next review" }, { key: "who", label: "Applies to" }, { key: "ack", label: "Acknowledged" }]}
        rows={pols} setRows={setPols} blank={{ p: "", o: "", last: "", next: "", who: "Everyone", ack: "–" }}
        render={{ next: (v) => <span style={{ fontWeight: /Overdue/.test(v) ? 700 : 400, color: /Overdue/.test(v) ? T.bad : T.body }}>{v}</span> }}
        note="The list starts from the policies ticked under Governance in the Universal Profile." />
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
  const [rows, setRows] = useSession("legal:decisions", () => DECISIONS.map(([d, why, where, own, legal]) => ({ d, why, where, own, legal })));
  return (
    <EditableCard title="Decisions coming up" aside="Taken at the board or directors' meetings already on the governance calendar" label="decision"
      cols={[{ key: "d", label: "Decision", width: 220 }, { key: "why", label: "Why now" }, { key: "where", label: "Where it is decided", width: 190 }, { key: "own", label: "Pack owner" }, { key: "legal", label: "Legal input" }]}
      rows={rows} setRows={setRows} blank={{ d: "", why: "", where: "Quarterly board and strategy", own: "Company secretary", legal: "" }}
      note="Papers and minutes stay with the company secretary. A small company without a board uses the same list for its directors' or owners' decisions." />
  );
}
