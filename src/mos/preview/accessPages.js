/**
 * Setup, Access and roles (owner and company admins only), and the capture sign-off and change-approval workflow
 * shown in Execute. See access.js for the rules.
 */
import React, { useState } from "react";
import { T, Card, Pill, th, td } from "./ui";
import { useSession } from "./setupEdit";
import { MODULES } from "./data";
import { useCompany, defaultPeople } from "./setup";
import { ACTIONS, OWNER, useAccessSettings, usePreviewAs, grantFor, allRoles, fnLabel, useAccess } from "./access";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };

function Chips({ all, value, onChange, label }) {
  const v = value === "all" ? all.map((a) => a[0]) : value;
  return (
    <div role="group" aria-label={label} style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {all.map(([id, l]) => { const on = v.includes(id); return <button key={id} type="button" aria-pressed={on} onClick={() => onChange(on ? v.filter((x) => x !== id) : [...v, id])} style={{ ...btn, padding: "2px 8px", fontWeight: 600, background: on ? T.shale : "#fff", color: on ? "#fff" : T.body }}>{l}</button>; })}
    </div>
  );
}

function RoleEditor({ settings, setSettings }) {
  const [f, setF] = useState(null);
  const pages = [["/mos/start", "Start here"], ["/mos", "Overview"], ["/mos/strategy", "Strategy"], ["/mos/kpis", "KPIs and targets"], ["/mos/forecast", "Forecast"], ["/mos/plan", "Plan"], ["/mos/execute", "Execute"], ["/mos/report", "Report"], ["/mos/review", "Review and actions"], ["/mos/improvement", "Continuous improvement"], ["/mos/academy", "Academy"]];
  return (
    <Card title="Roles" aside="Five to start with; add your own">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Role", "Own functions", "Other functions", "Pages", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
        <tbody>{allRoles(settings).map((r) => (
          <tr key={r.id}>
            <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{r.label}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{r.blurb}</div></td>
            <td style={{ ...td, fontSize: 12 }}>{r.own.map((a) => ACTIONS.find((x) => x[0] === a)[1]).join(", ") || "None"}</td>
            <td style={{ ...td, fontSize: 12 }}>{r.scope === "all" ? "Same as own" : r.other.map((a) => ACTIONS.find((x) => x[0] === a)[1]).join(", ") || "None"}</td>
            <td style={{ ...td, fontSize: 12 }}>{r.pages === "all" ? "All, including Setup" : r.pages === "mos" ? "All except Setup" : r.pages.map((p) => (pages.find((x) => x[0] === p) || [p, p])[1]).join(", ")}</td>
            <td style={{ ...td, textAlign: "right" }}>{r.custom && <button onClick={() => setSettings({ ...settings, custom: settings.custom.filter((x) => x.id !== r.id) })} style={btn}>Remove</button>}</td>
          </tr>
        ))}</tbody>
      </table>
      {!f ? <button onClick={() => setF({ label: "", base: "head", own: ["view", "capture"], other: ["view"], pages: ["/mos/execute", "/mos/report"] })} style={{ ...btn, marginTop: 10 }}>Add a role</button> : (
        <form onSubmit={(e) => { e.preventDefault(); if (!f.label.trim()) return; setSettings({ ...settings, custom: [...settings.custom, { id: `c${Date.now()}`, custom: true, label: f.label.trim(), own: f.own, other: f.other, scope: "own", pages: f.pages, setup: false, blurb: "Custom role" }] }); setF(null); }} style={{ display: "grid", gap: 8, marginTop: 10, background: T.cream, borderRadius: 10, padding: 12 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: T.ink, display: "grid", gap: 4 }}>Role name<input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} style={fld} placeholder="For example Safety officer or External accountant" /></label>
          <div style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>On their own functions</div><Chips label="Own functions actions" all={ACTIONS} value={f.own} onChange={(v) => setF({ ...f, own: v })} />
          <div style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>On other functions</div><Chips label="Other functions actions" all={ACTIONS} value={f.other} onChange={(v) => setF({ ...f, other: v })} />
          <div style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>Pages they open</div><Chips label="Pages" all={pages} value={f.pages} onChange={(v) => setF({ ...f, pages: v })} />
          <div style={{ display: "flex", gap: 8 }}><button type="submit" style={dark}>Save role</button><button type="button" onClick={() => setF(null)} style={btn}>Cancel</button></div>
        </form>
      )}
    </Card>
  );
}

export function AccessPage() {
  const co = useCompany();
  const [settings, setSettings] = useAccessSettings(co.key);
  const [people] = useSession(`people:${co.key}`, () => defaultPeople(co.key));
  const [preview, setPreview] = usePreviewAs();
  const access = useAccess();
  const sites = co.sites.map((s) => [s.id || s.name, s.name || s.id]);
  const roles = allRoles(settings);
  const setGrant = (p, patch) => { const key = p.email || p.name; setSettings({ ...settings, people: { ...settings.people, [key]: { ...grantFor(p, settings), ...patch } } }); };
  if (!access.superuser) return <Card title="Access and roles"><div style={{ fontSize: 13, color: T.body }}>Only the company owner and company admins manage access.</div></Card>;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Who manages access" aside="The owner is the superuser; company admins help">
        <div style={{ display: "grid", gap: 8, fontSize: 13, color: T.body }}>
          <div><strong style={{ color: T.ink }}>{OWNER.name}</strong>, {OWNER.job} <Pill color={T.good} bg={T.goodSoft}>Owner (superuser)</Pill></div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>Company admins:{settings.admins.length ? settings.admins.map((a) => <Pill key={a}>{(people.find((p) => (p.email || p.name) === a) || { name: a }).name}</Pill>) : <span style={{ color: T.muted }}>none yet</span>}</div>
          <div style={{ fontSize: 12, color: T.muted }}>Logins and invitations are in Settings, Team. This page sets what each person does in Growth Suite.</div>
        </div>
      </Card>
      <RoleEditor settings={settings} setSettings={setSettings} />
      <Card title="People" aside="Role, functions and sites; preview any person's view">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead><tr>{["Person", "Growth Suite role", "Functions", "Sites", "Company admin", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
            <tbody>{people.filter((p) => p.status !== "Left").map((p) => { const key = p.email || p.name; const g = grantFor(p, settings); const role = roles.find((r) => r.id === g.role) || roles[0]; return (
              <tr key={key}>
                <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{p.name}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{p.role}</div></td>
                <td style={td}><select aria-label={`Role for ${p.name}`} value={g.role} onChange={(e) => setGrant(p, { role: e.target.value })} style={fld}>{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></td>
                <td style={td}>{role.scope === "all" ? <span style={{ fontSize: 12, color: T.muted }}>All functions</span> : <Chips label={`Functions for ${p.name}`} all={MODULES.map((m) => [m.id, m.short || m.label])} value={g.functions} onChange={(v) => setGrant(p, { functions: v })} />}</td>
                <td style={td}>{sites.length > 1 ? <Chips label={`Sites for ${p.name}`} all={sites} value={g.sites} onChange={(v) => setGrant(p, { sites: v.length === sites.length ? "all" : v })} /> : <span style={{ fontSize: 12, color: T.muted }}>{sites[0]?.[1] || "All sites"}</span>}</td>
                <td style={td}><input type="checkbox" aria-label={`${p.name} is a company admin`} checked={settings.admins.includes(key)} onChange={(e) => setSettings({ ...settings, admins: e.target.checked ? [...settings.admins, key] : settings.admins.filter((a) => a !== key) })} /></td>
                <td style={{ ...td, textAlign: "right" }}><button onClick={() => setPreview(key)} style={preview === key ? dark : btn}>{preview === key ? "Previewing" : "Preview as"}</button></td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Roles are starting points: functions and sites can be widened or narrowed for any person. People come from Setup, People and roles.</div>
      </Card>
    </div>
  );
}

// ---------- Capture, sign-off and change approval ----------
// [id, function, what, shift, captured by, values]
const RECORDS = [
  { id: "r1", fn: "production", what: "Tally sheet: loads and tonnes", when: "11 Dec, day shift, Pit 2", by: "N. Khumalo", value: "212 loads, 19 080 t", status: "signed", signedBy: "S. Dlamini", signedAt: "11 Dec 18:20" },
  { id: "r2", fn: "production", what: "Tally sheet: loads and tonnes", when: "12 Dec, day shift, Pit 2", by: "N. Khumalo", value: "198 loads, 17 820 t", status: "draft" },
  { id: "r3", fn: "engineering", what: "Downtime: HT-07 hydraulic pump", when: "12 Dec, 06:40 to 20:40", by: "B. Mthembu", value: "14.0 h, engineering delay", status: "draft" },
  { id: "r4", fn: "production", what: "Fuel issued", when: "11 Dec, day shift", by: "N. Khumalo", value: "18 450 l", status: "signed", signedBy: "S. Dlamini", signedAt: "11 Dec 18:25" },
  { id: "r5", fn: "people", what: "Attendance", when: "12 Dec, day shift, Crew A", by: "S. Dlamini", value: "41 of 44 present", status: "draft" },
];
const ST = { draft: ["Draft: can still be edited", T.warn, T.warnSoft], signed: ["Signed off: locked", T.good, T.goodSoft], change: ["Change requested", T.bad, T.badSoft] };

export function CaptureSignOff({ mod, go }) {
  const access = useAccess();
  const [recs, setRecs] = useSession("capture:records", RECORDS);
  const [log, setLog] = useSession("capture:audit", [{ at: "11 Dec 18:20", who: "S. Dlamini", what: "Signed off tally sheet, 11 Dec day shift" }]);
  const [ask, setAsk] = useState(null);
  const me = access.person?.name || OWNER.name;
  const list = recs.filter((r) => (!mod || r.fn === mod.id) && access.can("view", r.fn));
  if (!list.length) return null;
  const now = () => new Date().toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const update = (id, patch, note) => { setRecs(recs.map((r) => (r.id === id ? { ...r, ...patch } : r))); setLog([{ at: now(), who: me, what: note }, ...log]); };
  return (
    <Card title="Captured data and sign-off" aside={<span>Drafts can be edited; signed-off records change only through an approval · <a href="#start" onClick={(e) => { e.preventDefault(); go && go("/mos/start"); }} style={{ color: "inherit", fontWeight: 700 }}>How to capture</a></span>}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
          <thead><tr>{["Record", "Captured by", "Value", "Status", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{list.map((r) => { const [l, fg, bg] = ST[r.status]; const canCap = access.can("capture", r.fn), canSign = access.can("approve", r.fn); return (
            <tr key={r.id}>
              <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{r.what}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{r.when} · {fnLabel(r.fn)}</div></td>
              <td style={td}>{r.by}{r.signedBy && <div style={{ fontSize: 11, color: T.muted }}>Signed off by {r.signedBy}, {r.signedAt}</div>}</td>
              <td style={td}>{r.status === "draft" && canCap ? <input aria-label={`Value for ${r.what}, ${r.when}`} value={r.value} onChange={(e) => setRecs(recs.map((x) => (x.id === r.id ? { ...x, value: e.target.value } : x)))} style={{ ...fld, width: 170 }} /> : r.value}{r.change && <div style={{ fontSize: 11, color: T.bad }}>Proposed: {r.change.value} ({r.change.reason}), asked by {r.change.by}</div>}</td>
              <td style={td}><Pill color={fg} bg={bg}>{l}</Pill></td>
              <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                {r.status === "draft" && (canSign ? <button onClick={() => update(r.id, { status: "signed", signedBy: me, signedAt: now() }, `Signed off ${r.what}, ${r.when}`)} style={dark}>Sign off</button> : <span style={{ fontSize: 12, color: T.muted }}>Waiting for a supervisor</span>)}
                {r.status === "signed" && canCap && <button onClick={() => setAsk({ id: r.id, value: r.value, reason: "" })} style={btn}>Request a change</button>}
                {r.status === "change" && (canSign && r.change.by !== me ? <span style={{ display: "inline-flex", gap: 6 }}><button onClick={() => update(r.id, { status: "signed", value: r.change.value, change: null, signedBy: me, signedAt: now() }, `Approved change to ${r.what}, ${r.when}: ${r.value} to ${r.change.value} (${r.change.reason})`)} style={dark}>Approve</button><button onClick={() => update(r.id, { status: "signed", change: null }, `Rejected change to ${r.what}, ${r.when}`)} style={btn}>Reject</button></span> : <span style={{ fontSize: 12, color: T.muted }}>Waiting for an approver{r.change.by === me ? " (not the person who asked)" : ""}</span>)}
              </td>
            </tr>
          ); })}</tbody>
        </table>
      </div>
      {ask && (
        <form onSubmit={(e) => { e.preventDefault(); if (!ask.reason.trim()) return; const r = recs.find((x) => x.id === ask.id); update(ask.id, { status: "change", change: { value: ask.value, reason: ask.reason.trim(), by: me } }, `Asked to change ${r.what}, ${r.when}: ${r.value} to ${ask.value}`); setAsk(null); }} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", background: T.cream, borderRadius: 10, padding: 10, marginTop: 10 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: T.ink, display: "grid", gap: 4 }}>Correct value<input aria-label="Correct value" value={ask.value} onChange={(e) => setAsk({ ...ask, value: e.target.value })} style={fld} /></label>
          <label style={{ fontSize: 12, fontWeight: 700, color: T.ink, display: "grid", gap: 4, flex: "1 1 240px" }}>Reason (required)<input aria-label="Reason for the change" value={ask.reason} onChange={(e) => setAsk({ ...ask, reason: e.target.value })} style={fld} placeholder="For example weighbridge ticket 4471 was missed" /></label>
          <button type="submit" disabled={!ask.reason.trim()} style={{ ...dark, opacity: ask.reason.trim() ? 1 : 0.45 }}>Send for approval</button><button type="button" onClick={() => setAsk(null)} style={btn}>Cancel</button>
        </form>
      )}
      <details style={{ marginTop: 10 }}><summary style={{ fontSize: 12, fontWeight: 700, color: T.ink, cursor: "pointer" }}>Record of changes ({log.length})</summary>
        {log.map((x, i) => <div key={i} style={{ fontSize: 12, color: T.body, padding: "3px 0" }}>{x.at} · {x.who}: {x.what}</div>)}
      </details>
    </Card>
  );
}

