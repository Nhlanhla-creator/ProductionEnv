/**
 * IT and Data MOS pieces built from the IT review:
 *  - Devices and services: one register of physical devices (with who has each one and its custody history) and
 *    the services the business relies on (internet, software subscriptions), with provider, renewal and fallback.
 *  - Joiners, movers and leavers: access and devices tracked as separate steps, so a removed login does not hide
 *    an unreturned laptop.
 *  - Shift data and team-room screens: shift records complete by the cut-off are counted apart from device sync;
 *    each room screen shows when it last updated and has a dated fallback.
 * Sample starting data; changes are saved with the company.
 */
import React, { useState } from "react";
import { T, Card, Pill, th, td } from "./ui";
import { EditableCard, useSession, peekSession } from "./setupEdit";

// [id, type, model, with whom, site, status, warranty to, refresh due, custody history [[date, event]]]
const DEVICES = [
  ["LT-014", "Laptop", "Dell Latitude 5440", "L. Dlamini (Finance)", "Head office", "Assigned", "Mar 2027", "Mar 2028", [["2 Mar 2024", "Issued to L. Dlamini by IT"]]],
  ["LT-022", "Laptop", "Lenovo ThinkPad E14", "R. Pillay (left 10 Dec)", "Head office", "Not returned", "Jun 2026", "Jun 2027", [["14 Jun 2023", "Issued to R. Pillay"], ["10 Dec 2026", "Leaver: access removed; laptop not handed back"]]],
  ["T-11", "Tablet", "Samsung Galaxy Tab Active5", "Day supervisor (shared)", "Pit 2", "Assigned", "Aug 2027", "Aug 2028", [["1 Aug 2025", "Issued to the day supervisor's desk"], ["3 Nov 2026", "Screen replaced, returned to Pit 2"]]],
  ["T-14", "Tablet", "Samsung Galaxy Tab Active5", "Night supervisor (shared)", "Pit 2", "Assigned", "Aug 2027", "Aug 2028", [["1 Aug 2025", "Issued to the night supervisor's desk"]]],
  ["T-19", "Tablet", "Samsung Galaxy Tab Active5", "Workshop (shared)", "Pit 2", "In repair", "Aug 2027", "Aug 2028", [["1 Aug 2025", "Issued to the workshop"], ["9 Dec 2026", "Sent to Netsure for a charging fault"]]],
  ["WB-PC", "Desktop", "HP ProDesk (weighbridge)", "Weighbridge office", "Pit 2", "Assigned", "Expired", "Overdue: Jan 2026", [["4 Feb 2021", "Installed at the weighbridge"]]],
  ["SCR-1", "Screen", "55-inch display and mini PC", "Shift room (custodian: mine overseer)", "Pit 2", "Assigned", "Jan 2028", "Jan 2030", [["15 Jan 2025", "Installed in the shift room"]]],
  ["LT-031", "Laptop", "Dell Latitude 5440", "Stock", "Head office", "In stock", "Sep 2028", "Sep 2029", [["20 Sep 2026", "Received from supplier; prepared for the new planner"]]],
];
// [service, provider, business owner, sites, how critical, renews, fallback]
const SERVICES = [
  ["Internet, Pit 2", "Rural fibre provider", "IT coordinator", "Pit 2", "High", "Mar 2027", "LTE router (tested 2 Dec)"],
  ["Internet, Pit 5", "LTE only", "IT coordinator", "Pit 5", "High", "Monthly", "None: single link"],
  ["Accounting software", "Cloud subscription, 6 seats", "Financial manager", "All", "High", "Jul 2027", "Monthly export kept offline"],
  ["Email and office apps", "Cloud subscription, 64 seats", "IT coordinator", "All", "Medium", "Feb 2027", "–"],
  ["Weighbridge software", "Local install on WB-PC", "Mine overseer", "Pit 2", "High", "Support ends Jun 2027", "Paper tickets"],
  ["Managed IT support", "Netsure IT Services", "IT coordinator", "All", "Medium", "31 Mar 2027", "–"],
];
const ST = { Assigned: T.good, "In stock": T.body, "In repair": T.warn, "Not returned": T.bad, Lost: T.bad, Retired: T.muted };

export function DeviceRegister() {
  const [view, setView] = useState("devices");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [devices, setDevices] = useSession("it:devices", () => DEVICES.map(([id, type, model, who, site, st, war, ref, hist]) => ({ id, type, model, who, site, st, war, ref, hist })));
  const [services, setServices] = useSession("it:services", () => SERVICES.map(([sv, prov, own, sites, crit, ren, fb]) => ({ sv, prov, own, sites, crit, ren, fb })));
  const rows = devices.filter((d) => !q || [d.id, d.type, d.model, d.who, d.site, d.st].join(" ").toLowerCase().includes(q.toLowerCase()));
  const setRows = (rs) => { const shown = new Set(rows); setDevices([...devices.filter((d) => !shown.has(d)), ...rs.map((r) => {
    const old = devices.find((d) => d.id === r.id);
    const hist = r.hist || [];
    return old && old.who !== r.who ? { ...r, hist: [...hist, ["11 Dec 2026", `Now with ${r.who || "nobody"}`]] } : old && old.st !== r.st ? { ...r, hist: [...hist, ["11 Dec 2026", `Status: ${r.st}`]] } : { ...r, hist };
  })]); };
  const chip = (id, l) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)} style={{ border: `1px solid ${view === id ? T.shale : T.line}`, background: view === id ? T.shale : "#fff", color: view === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{l}</button>;
  const chips = <span style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>{chip("devices", `Devices (${devices.length})`)}{chip("services", `Services (${services.length})`)}{view === "devices" && <input aria-label="Find a device or person" placeholder="Find a device or person" value={q} onChange={(e) => setQ(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: "inherit" }} />}</span>;
  return view === "devices" ? (
    <EditableCard title="Devices and services" aside="Who has each device, and what the organisation relies on" accent="#455A64" label="device" extra={chips}
      cols={[{ key: "id", label: "Device" }, { key: "type", label: "Type", options: ["Laptop", "Tablet", "Desktop", "Phone", "Screen", "Radio", "Printer"] }, { key: "model", label: "Model", width: 170 }, { key: "who", label: "With whom", width: 170 }, { key: "site", label: "Site" }, { key: "st", label: "Status", options: Object.keys(ST) }, { key: "war", label: "Warranty to" }, { key: "ref", label: "Replace by" }]}
      rows={rows} setRows={setRows} blank={{ id: `LT-0${32 + devices.length - DEVICES.length}`, type: "Laptop", model: "", who: "Stock", site: "Head office", st: "In stock", war: "", ref: "", hist: [["11 Dec 2026", "Added to the register"]] }}
      render={{ id: (v) => <strong style={{ color: T.ink }}>{v}</strong>, st: (v) => <strong style={{ color: ST[v] || T.body }}>{v}</strong>, war: (v) => <span style={{ color: v === "Expired" ? T.bad : T.body }}>{v}</span>, ref: (v) => <span style={{ color: /Overdue/.test(v) ? T.bad : T.body, fontWeight: /Overdue/.test(v) ? 700 : 400 }}>{v}</span> }}
      action={{ label: "Custody", render: (d) => (
        <span style={{ display: "grid", gap: 3 }}>
          <button onClick={() => setOpen(open === d.id ? null : d.id)} aria-expanded={open === d.id} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 8px", fontSize: 11, fontWeight: 600, cursor: "pointer", justifySelf: "start" }}>{open === d.id ? "Hide history" : "History"}</button>
          {open === d.id && (d.hist || []).map(([dt, e]) => <span key={dt + e} style={{ fontSize: 11, color: T.body }}><strong style={{ color: T.ink }}>{dt}</strong>: {e}</span>)}
        </span>
      ) }}
      note="A change of person or status is added to the custody history. A device is reissued only after it is returned and prepared. Logins and passwords are never kept here; they stay in the company's password manager." />
  ) : (
    <EditableCard title="Devices and services" aside="Who has each device, and what the organisation relies on" accent="#455A64" label="service" extra={chips}
      cols={[{ key: "sv", label: "Service", width: 170 }, { key: "prov", label: "Provider" }, { key: "own", label: "Business owner" }, { key: "sites", label: "Sites" }, { key: "crit", label: "How critical", options: ["High", "Medium", "Low"] }, { key: "ren", label: "Renews or support ends" }, { key: "fb", label: "If it fails", width: 170 }]}
      rows={services} setRows={setServices} blank={{ sv: "", prov: "", own: "IT coordinator", sites: "All", crit: "Medium", ren: "", fb: "–" }}
      render={{ sv: (v) => <strong style={{ color: T.ink }}>{v}</strong>, crit: (v) => <strong style={{ color: v === "High" ? T.bad : v === "Medium" ? T.warn : T.body }}>{v}</strong>, fb: (v) => <span style={{ color: /None/.test(v) ? T.bad : T.body, fontWeight: /None/.test(v) ? 700 : 400 }}>{v}</span> }} />
  );
}

// [person, change, effective, access step, access state, device step, device state]
const JML = [
  ["R. Pillay", "Leaver", "10 Dec", "Remove email, accounting and site app access", "Done 10 Dec", "Return laptop LT-022", "Not returned"],
  ["New planner (S. Moyo)", "Joiner", "4 Jan", "Email and planning software, approved by the engineering manager", "Requested", "Issue laptop LT-031 from stock", "Prepared"],
  ["T. Mokoena", "Mover: overseer to contract manager", "1 Jan", "Add contract register; remove the shift-log admin role", "Approved", "No change", "–"],
  ["Two night-shift operators", "Joiners", "15 Jan", "Operator app logins", "Waiting for start dates", "Shared tablet already on site", "–"],
];
export function JoinersLeavers() {
  const tone = (x) => (/Done|Prepared|–|Approved/.test(x) ? T.good : /Not returned|Missing/.test(x) ? T.bad : T.warn);
  const [rows, setRows] = useSession("it:jml", () => JML.map(([who, ch, eff, acc, accS, dev, devS]) => ({ who, ch, eff, acc, accS, dev, devS })));
  // Joiners and leavers recorded under Setup, People arrive here automatically.
  const people = peekSession("people:ob") || [];
  const fromPeople = people.filter((p) => (p.status === "Invite ready" || p.status === "Left") && !rows.some((r) => r.who === p.name))
    .map((p) => ({ who: p.name, ch: p.status === "Left" ? "Leaver" : "Joiner", eff: "To confirm", acc: p.status === "Left" ? "Remove all access" : `Logins for the ${p.role.toLowerCase()} role`, accS: "Requested", dev: p.status === "Left" ? "Collect devices" : "Issue a device if needed", devS: "To do", auto: true }));
  return (
    <EditableCard title="Joiners, movers and leavers" aside="Access and devices are separate steps; one closing does not close the other" accent="#455A64" label="change"
      cols={[{ key: "who", label: "Who" }, { key: "ch", label: "Change" }, { key: "eff", label: "From" }, { key: "acc", label: "Access", width: 200 }, { key: "accS", label: "Access state", options: ["Requested", "Approved", "Waiting for start dates", "Done"] }, { key: "dev", label: "Device", width: 170 }, { key: "devS", label: "Device state", options: ["To do", "Prepared", "Issued", "Not returned", "Returned", "–"] }]}
      rows={[...fromPeople, ...rows]} setRows={(rs) => setRows(rs.map(({ auto, ...x }) => x))} blank={{ who: "", ch: "Joiner", eff: "", acc: "", accS: "Requested", dev: "", devS: "To do" }}
      render={{ who: (v, r) => <span><strong style={{ color: T.ink }}>{v}</strong>{r.auto && <div><Pill color={T.good} bg={T.goodSoft}>From People</Pill></div>}</span>, accS: (v) => <strong style={{ color: tone(v), whiteSpace: "nowrap" }}>{v}</strong>, devS: (v) => <strong style={{ color: tone(v), whiteSpace: "nowrap" }}>{v}</strong> }}
      note="A person invited or marked as left under Setup, People appears here automatically. People confirms dates; the manager approves access; IT or Netsure does the work." />
  );
}

// Shift data by site: [site, shift records due, complete by 08:00, tablets synced since 06:00, tablets on site]
const SHIFT_DATA = [["Pit 2", 8, 7, 3, 3], ["Pit 5", 4, 4, 0, 2], ["Workshop", 2, 1, 0, 1]];
// Room screens: [room, device, dashboard, last updated, state, fallback]
const ROOMS = [["Pit 2 shift room", "SCR-1", "Production and safety, this shift", "06:58", "Live", "Printed pack from 06:00"], ["Pit 5 site office", "Laptop and TV", "Production, this shift", "Yesterday 18:04", "Out of date", "Yesterday's pack (dated)"]];
export function ShiftDataAndRooms() {
  const [room, setRoom] = useState(null);
  return (
    <Card title="Shift data and team-room screens" aside="Complete records by the cut-off are counted apart from device sync" accent="#455A64">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Site", "Shift records complete by 08:00", "Tablets synced since 06:00"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{SHIFT_DATA.map(([s, due, done, sync, tabs]) => (
              <tr key={s}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{s}</td><td style={{ ...td, fontWeight: 700, color: done < due ? T.bad : T.good }}>{done} of {due}</td><td style={{ ...td, color: sync < tabs ? T.warn : T.good }}>{sync} of {tabs}</td></tr>
            ))}</tbody>
          </table>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Operations owns the records; IT owns getting them here. Pit 5 shows why they differ: all records are in, but two tablets have not synced since 06:00, so the next records may be late.</div>
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          {ROOMS.map(([r, dev, dash, upd, st, fb]) => (
            <div key={r} style={{ border: `1px solid ${T.line}`, borderLeft: `5px solid ${st === "Live" ? T.good : T.bad}`, borderRadius: 10, padding: "8px 10px", fontSize: 13 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}><strong style={{ color: T.ink, flex: 1 }}>{r}</strong><Pill color={st === "Live" ? T.good : T.bad} bg={st === "Live" ? T.goodSoft : T.badSoft}>{st}</Pill></div>
              <div style={{ color: T.body }}>{dash} · {dev} · updated {upd}</div>
              <div style={{ fontSize: 12, color: T.muted }}>Fallback: {fb}</div>
              <button onClick={() => setRoom(r)} style={{ marginTop: 4, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 9px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Open the room view</button>
            </div>
          ))}
        </div>
      </div>
      {room && (() => { const [r, , , upd, st] = ROOMS.find((x) => x[0] === room); const stale = st !== "Live"; return (
        <div role="dialog" aria-modal="true" aria-label={`${r} screen`} onClick={() => setRoom(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 1000, display: "grid", placeItems: "center", padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "min(1000px, 100%)", background: "#1C1C1C", color: "#fff", borderRadius: 16, padding: 24, display: "grid", gap: 16, border: stale ? `6px solid ${T.bad}` : "6px solid transparent" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}><strong style={{ fontSize: 26, flex: 1 }}>{r}: day shift</strong><span style={{ fontSize: 18, color: stale ? "#FF8A80" : "#A5D6A7", fontWeight: 800 }}>{stale ? `OUT OF DATE: last updated ${upd}` : `Updated ${upd}`}</span><button onClick={() => setRoom(null)} style={{ border: "none", background: "rgba(255,255,255,0.15)", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 14, cursor: "pointer" }}>Close</button></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
              {[["Tonnes this shift", "6 820 t", "Plan 7 000 t"], ["Loads per hour", "5.4", "Plan 6.0"], ["Pre-start checks", "26 of 28", "2 missing"]].map(([k, v, p]) => (
                <div key={k} style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 16 }}><div style={{ fontSize: 18, color: "#D7CCC8" }}>{k}</div><div style={{ fontSize: 44, fontWeight: 800 }}>{v}</div><div style={{ fontSize: 18, color: "#BDBDBD" }}>{p}</div></div>
              ))}
            </div>
            <div style={{ fontSize: 20 }}>Actions due this shift: HT-07 pump fitted (K. Venter); berm check, ramp 3 (S. Nkosi)</div>
            <div style={{ fontSize: 13, color: "#BDBDBD" }}>Read-only view for this room and shift only.</div>
          </div>
        </div>
      ); })()}
    </Card>
  );
}
