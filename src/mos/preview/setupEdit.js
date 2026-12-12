/**
 * Editable Setup: company details (prefilled from the Universal Profile), the site tree, contracts, assets and
 * OEM models, shifts and crews, people, meetings, history uploads and benchmarks. Spreadsheet import reads a
 * CSV in the browser and shows the rows before adding them; templates download as CSV.
 * Edits last for the session; saving them is in the backend list.
 */
import React, { useEffect, useRef, useState } from "react";
import { Plus, Upload, Download, PenLine, MapPin, X, Check, FileText, ArrowRight } from "lucide-react";
import { T, Card, Pill, th, td, tint } from "./ui";
import { useCanEdit } from "./access";

export const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
export const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
export const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink, width: "100%", boxSizing: "border-box" };
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;
const Done = ({ children }) => children ? <span role="status" style={{ fontSize: 12, color: T.good, fontWeight: 600 }}>{children}</span> : null;

// ─── Session store: survives moving between Setup pages ───────────────────────
const STORE = {};
const LISTENERS = {};
export function useSession(key, init) {
  const [, bump] = useState(0);
  if (!(key in STORE)) STORE[key] = typeof init === "function" ? init() : init;
  // Every component showing the same record re-renders when any of them changes it.
  useEffect(() => {
    const fn = () => bump((n) => n + 1);
    (LISTENERS[key] = LISTENERS[key] || new Set()).add(fn);
    return () => LISTENERS[key].delete(fn);
  }, [key]);
  return [STORE[key], (v) => { STORE[key] = typeof v === "function" ? v(STORE[key]) : v; (LISTENERS[key] || new Set()).forEach((f) => f()); }];
}

/** Read another page's session data without creating it. */
export const peekSession = (key) => STORE[key];

// ─── CSV in and out ───────────────────────────────────────────────────────────
const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
export function downloadCsv(name, cols, example) {
  const text = [cols.map((c) => esc(c.label)).join(","), ...(example ? [cols.map((c) => esc(example[c.key] ?? "")).join(",")] : [])].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** Import from a CSV: match columns by heading, show the rows, then add them. */
export function ImportCsv({ cols, onRows, label = "Import from spreadsheet", template }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState(null);
  const [msg, setMsg] = useState("");
  const read = (file) => {
    const r = new FileReader();
    r.onload = () => {
      const all = parseCsv(String(r.result));
      if (!all.length) { setMsg("The file is empty."); return; }
      const head = all[0].map((h) => h.trim().toLowerCase());
      const idx = cols.map((c) => head.indexOf(c.label.toLowerCase()));
      const missing = cols.filter((c, i) => c.required && idx[i] < 0).map((c) => c.label);
      if (missing.length) { setMsg(`Missing columns: ${missing.join(", ")}. Download the template to see the headings.`); return; }
      const rows = all.slice(1).map((r2) => Object.fromEntries(cols.map((c, i) => [c.key, idx[i] >= 0 ? (r2[idx[i]] || "").trim() : ""])));
      setPreview({ name: file.name, rows }); setMsg("");
    };
    r.readAsText(file);
  };
  return (
    <>
      <input ref={ref} type="file" accept=".csv,text/csv" aria-label={`${label}: choose a CSV file`} style={{ display: "none" }} onChange={(e) => { if (e.target.files[0]) read(e.target.files[0]); e.target.value = ""; }} />
      <button onClick={() => ref.current.click()} style={btn}><Upload size={15} aria-hidden="true" /> {label}</button>
      {template && <button onClick={() => downloadCsv(template.name, cols, template.example)} style={btn}><Download size={15} aria-hidden="true" /> Download template</button>}
      {msg && <span role="alert" style={{ fontSize: 12, color: T.bad }}>{msg}</span>}
      {preview && (
        <div role="dialog" aria-modal="true" aria-label="Check the imported rows" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: 20, width: "min(860px, 100%)", maxHeight: "80vh", overflow: "auto", display: "grid", gap: 12 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: T.ink }}>Check before adding: {preview.rows.length} row{preview.rows.length === 1 ? "" : "s"} from {preview.name}</div>
            <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{cols.map((c) => <th key={c.key} style={th}>{c.label}</th>)}</tr></thead>
              <tbody>{preview.rows.slice(0, 50).map((r2, i) => <tr key={i}>{cols.map((c) => <td key={c.key} style={{ ...td, color: c.required && !r2[c.key] ? T.bad : T.body }}>{r2[c.key] || (c.required ? "Missing" : "")}</td>)}</tr>)}</tbody>
            </table></div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button onClick={() => setPreview(null)} style={btn}>Cancel</button>
              <button onClick={() => { onRows(preview.rows.filter((r2) => cols.every((c) => !c.required || r2[c.key]))); setPreview(null); }} style={dark}><Check size={14} aria-hidden="true" /> Add the complete rows</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** A table whose rows can be edited, added and removed. Columns: { key, label, options?, num?, width? }. */
export function EditTable({ cols, rows, onChange, label, editing, render = {}, action }) {
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{cols.map((c) => <th key={c.key} style={th}>{c.label}</th>)}{action && !editing && <th style={th}>{action.label}</th>}{editing && <th style={th}><span style={{ position: "absolute", left: -9999 }}>Remove</span></th>}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}>
            {cols.map((c, j) => (
              <td key={c.key} style={{ ...td, padding: editing ? 5 : td.padding, fontWeight: j === 0 && !editing ? 700 : 400, color: j === 0 ? T.ink : T.body, minWidth: editing ? c.width || 110 : undefined }}>
                {!editing ? (render[c.key] ? render[c.key](r[c.key], r) : r[c.key])
                  : c.options ? <select aria-label={`${c.label}, ${label} ${i + 1}`} style={fld} value={r[c.key]} onChange={(e) => set(i, c.key, e.target.value)}>{[...new Set([r[c.key], ...c.options])].filter((x) => x !== "" && x != null).map((o) => <option key={o}>{o}</option>)}</select>
                  : <input aria-label={`${c.label}, ${label} ${i + 1}`} style={fld} value={r[c.key] ?? ""} onChange={(e) => set(i, c.key, c.num ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)} />}
              </td>
            ))}
            {action && !editing && <td style={td}>{action.render(r, i)}</td>}
            {editing && <td style={{ ...td, padding: 5, width: 34 }}><button aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} style={{ ...btn, padding: "5px 7px" }}><X size={13} aria-hidden="true" /></button></td>}
          </tr>
        ))}</tbody>
      </table>
      {!rows.length && <div style={{ fontSize: 13, color: T.muted, padding: "10px 2px" }}>Nothing here yet. {editing ? "Use Add to start." : "Click Edit to add."}</div>}
    </div>
  );
}

/** Card wrapper with Edit / Done and Add row. */
export function EditableCard({ title, aside, cols, rows, setRows, label, blank, render, extra, note, onEdit, action, accent }) {
  const [editing, setEditing] = useState(false);
  const canEdit = useCanEdit();
  return (
    <Card title={title} aside={aside} accent={accent}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        {!canEdit && <Pill>View only for your role</Pill>}
        {canEdit && <button onClick={() => { setEditing(!editing); if (onEdit) onEdit(!editing); }} style={editing ? dark : btn} aria-pressed={editing}>{editing ? <><Check size={14} aria-hidden="true" /> Done</> : <><PenLine size={14} aria-hidden="true" /> Edit</>}</button>}
        {canEdit && editing && <button onClick={() => setRows([...rows, { ...blank }])} style={btn}><Plus size={14} aria-hidden="true" /> Add {label}</button>}
        {canEdit && extra}
      </div>
      <EditTable cols={cols} rows={rows} onChange={setRows} label={label} editing={canEdit && editing} render={render} action={action} />
      {note && <Note>{note}</Note>}
    </Card>
  );
}

// ─── Company details from the Universal Profile ──────────────────────────────
const PROFILE = {
  ob: { registered: "Ocean Blue Mining (Pty) Ltd", reg: "2014/123456/07", entity: "Private company", size: "Medium", years: "12", address: "Plot 14, Kriel Road, Ogies, Mpumalanga", provinces: "Mpumalanga, Limpopo", fye: "End of February", currency: "Rand (ZAR)" },
};
const profileFor = (key, name, sites) => PROFILE[key] || { registered: `${name.replace(/ \(made-up data\)/, "")} (Pty) Ltd`, reg: "2019/402117/07", entity: "Private company", size: "Small", years: "7", address: sites[0] || "Not in the profile yet", provinces: "Not in the profile yet", fye: "End of February", currency: "Rand (ZAR)" };
const FIELDS = [["registered", "Registered name"], ["trading", "Name used in Growth Suite"], ["reg", "Registration number"], ["entity", "Entity type"], ["size", "Size band"], ["years", "Years in operation"], ["address", "Physical address"], ["provinces", "Provinces"], ["fye", "Financial year end"], ["currency", "Reporting currency"]];

export function CompanyDetails({ coKey, name, sites, sector }) {
  const [d, setD] = useSession(`company:${coKey}`, () => ({ ...profileFor(coKey, name, sites), trading: name, sector, src: {}, confirmed: false }));
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState("");
  const prof = profileFor(coKey, name, sites);
  return (
    <Card title="Company details" aside={d.confirmed ? <Pill color={T.good} bg={T.goodSoft}>Confirmed</Pill> : <Pill color={T.warn} bg={T.warnSoft}>Check and confirm</Pill>}>
      {edit ? (
        <div style={{ display: "grid", gap: 8 }}>
          {FIELDS.map(([k, l]) => (
            <label key={k} style={{ display: "grid", gridTemplateColumns: "170px 1fr", gap: 10, alignItems: "center", fontSize: 13, color: T.muted }}>
              {l}<input aria-label={l} style={fld} value={edit[k] || ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
            </label>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => { const src = { ...d.src }; FIELDS.forEach(([k]) => { if (edit[k] !== d[k]) src[k] = "edited"; }); setD({ ...edit, src, confirmed: false }); setEdit(null); setMsg("Saved. Confirm when everything is right."); }} style={dark}>Save</button>
            <button onClick={() => setEdit(null)} style={btn}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          {FIELDS.map(([k, l]) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: "170px 1fr auto", gap: 10, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <span style={{ color: T.muted }}>{l}</span><span style={{ color: T.ink, fontWeight: 600 }}>{d[k]}</span>
              <span style={{ fontSize: 11, color: d.src[k] === "edited" ? P2 : T.muted }}>{d.src[k] === "edited" ? "Edited here" : k === "trading" ? "Setup" : "Universal Profile"}</span>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
            <button onClick={() => { setEdit({ ...d }); setMsg(""); }} style={btn}><PenLine size={14} aria-hidden="true" /> Edit details</button>
            {!d.confirmed && <button onClick={() => { setD({ ...d, confirmed: true }); setMsg("Confirmed."); }} style={dark}><Check size={14} aria-hidden="true" /> Confirm details</button>}
            <button onClick={() => { setD({ ...d, ...prof, src: {}, confirmed: false }); setMsg("Refreshed from the Universal Profile."); }} style={btn}><ArrowRight size={14} aria-hidden="true" /> Refresh from profile</button>
            <Done>{msg}</Done>
          </div>
          <Note>Filled from your Universal Profile (sample figures in the preview). A change here does not change the profile: fix registration details in the profile so every application uses them.</Note>
        </>
      )}
    </Card>
  );
}
const P2 = "#8E5BA8";

// ─── Site tree ────────────────────────────────────────────────────────────────
export function SiteTree({ coKey, initial, title }) {
  const [tree, setTree] = useSession(`sites:${coKey}`, initial);
  const [adding, setAdding] = useState(null);
  const [f, setF] = useState({ name: "", type: "Area" });
  const at = (nodes, path, fn) => (path.length === 1 ? fn(nodes, path[0]) : nodes.map((n, i) => (i === path[0] ? { ...n, children: at(n.children || [], path.slice(1), fn) } : n)));
  const addChild = (path) => setTree(path.length ? at(tree, path, (ns, i) => ns.map((n, j) => (j === i ? { ...n, children: [...(n.children || []), { name: f.name.trim(), type: f.type }] } : n))) : [...tree, { name: f.name.trim(), type: f.type }]);
  const remove = (path) => setTree(at(tree, path, (ns, i) => ns.filter((_, j) => j !== i)));
  const form = (path) => (
    <form onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) { addChild(path); setAdding(null); setF({ name: "", type: "Area" }); } }} style={{ display: "flex", gap: 6, margin: "4px 0 8px", marginLeft: (path.length) * 26 + 10 }}>
      <input autoFocus aria-label="Name of the new place" placeholder="Name, e.g. Pit 2 East" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} style={{ ...fld, width: 220 }} />
      <select aria-label="Kind of place" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} style={{ ...fld, width: 120 }}>{["Site", "Pit", "Plant", "Area", "Workshop", "Office"].map((t) => <option key={t}>{t}</option>)}</select>
      <button type="submit" style={dark}>Add</button><button type="button" onClick={() => setAdding(null)} style={btn}>Cancel</button>
    </form>
  );
  const draw = (nodes, path = []) => nodes.map((n, i) => {
    const p = [...path, i]; const id = p.join(".");
    return (
      <div key={id}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", marginLeft: path.length * 26, borderLeft: path.length ? `2px solid ${T.line}` : "none" }}>
          <span style={{ width: 26, height: 26, borderRadius: 8, display: "grid", placeItems: "center", background: path.length === 0 ? T.shale : path.length === 1 ? T.hivisSoft : "#F2F2F2" }}><MapPin size={14} color={path.length === 0 ? "#fff" : T.ink} aria-hidden="true" /></span>
          <span style={{ fontWeight: path.length < 2 ? 700 : 500, color: T.ink, fontSize: 14 }}>{n.name}</span><Pill>{n.type}</Pill>
          <span style={{ marginLeft: "auto", display: "inline-flex", gap: 4 }}>
            <button onClick={() => { setAdding(id); setF({ name: "", type: "Area" }); }} aria-label={`Add a place under ${n.name}`} style={{ ...btn, padding: "3px 7px" }}><Plus size={12} aria-hidden="true" /></button>
            {path.length > 0 && <button onClick={() => remove(p)} aria-label={`Remove ${n.name}`} style={{ ...btn, padding: "3px 7px" }}><X size={12} aria-hidden="true" /></button>}
          </span>
        </div>
        {adding === id && form(p)}
        {n.children && draw(n.children, p)}
      </div>
    );
  });
  return (
    <Card title={title} aside="Sites, pits, plants and areas">
      {draw(tree)}
      <Note>Use + to add a pit, plant or area under any place. Removing a place moves its records to the place above it when the MOS goes live.</Note>
    </Card>
  );
}

// ─── Contracts ────────────────────────────────────────────────────────────────
export function ContractsEditor({ coKey, initial, awards, owners, ownerList }) {
  const [list, setList] = useSession(`contracts:${coKey}`, initial);
  const [pick, setPick] = useState(0);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useSession(`awards:${coKey}`, awards);
  const [own, setOwn] = useSession(`owners:${coKey}`, owners);
  const fileRef = useRef(null);
  const c = list[Math.min(pick, list.length - 1)];
  const upd = (patch) => setList(list.map((x, i) => (i === pick ? { ...x, ...patch } : x)));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `6px solid ${T.hivis}`, borderRadius: 14, padding: 16, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div role="radiogroup" aria-label="Contract" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {list.map((x, i) => <button key={i} role="radio" aria-checked={i === pick} onClick={() => setPick(i)} style={i === pick ? dark : btn}>{x.client}{x.draft ? " (draft)" : ""}</button>)}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input ref={fileRef} type="file" accept=".pdf,application/pdf" aria-label="Choose a contract PDF" style={{ display: "none" }} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) { setList([...list, { client: f.name.replace(/\.pdf$/i, ""), name: "From uploaded contract", term: "To confirm", value: "To confirm", scope: [], slas: [], file: f.name, draft: true }]); setPick(list.length); setMsg(`${f.name} attached as a draft contract. When the MOS is live, AI reads it and fills scope, rates and SLAs for you to confirm; for now fill them in below.`); } }} />
            <button onClick={() => fileRef.current.click()} style={btn}><Upload size={15} aria-hidden="true" /> Upload contract PDF</button>
            <button onClick={() => setForm({ client: "", name: "", term: "", value: "" })} style={btn}><Plus size={15} aria-hidden="true" /> Add contract</button>
          </div>
        </div>
        {form && (
          <form onSubmit={(e) => { e.preventDefault(); if (form.client.trim()) { setList([...list, { ...form, scope: [], slas: [], draft: true }]); setPick(list.length); setForm(null); setMsg("Contract added. Add its scope lines, rates and SLAs."); } }} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8, background: T.cream, borderRadius: 10, padding: 10 }}>
            {[["customer", "Customer"], ["name", "Contract name"], ["term", "Term, e.g. 1 Mar 2027 to 28 Feb 2030"], ["value", "Value"]].map(([k, l]) => <input key={k} aria-label={l} placeholder={l} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} style={fld} />)}
            <span style={{ display: "flex", gap: 6 }}><button type="submit" style={dark}>Add</button><button type="button" onClick={() => setForm(null)} style={btn}>Cancel</button></span>
          </form>
        )}
        <Done>{msg}</Done>
        {pending.length > 0 && (
          <div style={{ display: "grid", gap: 6, background: tint(T.good, "10"), borderRadius: 10, padding: 10 }}>
            <strong style={{ fontSize: 13, color: T.ink }}>Awarded work waiting to become a contract</strong>
            {pending.map((a, i) => (
              <div key={a.client} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", fontSize: 13, flexWrap: "wrap" }}>
                <span>{a.client}: {a.name} <span style={{ color: T.muted }}>· {a.from}</span></span>
                <button onClick={() => { setList([...list, { ...a, scope: a.scope || [], slas: [], draft: true }]); setPending(pending.filter((_, j) => j !== i)); setPick(list.length); setMsg(`Contract created from the award (${a.from}). Check scope, rates and SLAs.`); }} style={dark}><Plus size={13} aria-hidden="true" /> Create contract</button>
              </div>
            ))}
          </div>
        )}
        {c && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
            {[["customer", "Customer"], ["name", "Contract"], ["term", "Term"], ["value", "Value"]].map(([k, l]) => (
              <label key={k} style={{ display: "grid", gap: 3, fontSize: 12, color: T.muted }}>{l}<input aria-label={`${l} of the contract`} style={fld} value={c[k] || ""} onChange={(e) => upd({ [k]: e.target.value })} /></label>
            ))}
            {c.file && <span style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12, color: T.body }}><FileText size={14} aria-hidden="true" /> {c.file}</span>}
          </div>
        )}
      </section>
      {c && <EditableCard key={`s${pick}`} title="Scope and rates" aside="The baseline the plan and margin are measured against" label="scope line"
        cols={[{ key: "line", label: "Scope line", width: 200 }, { key: "rate", label: "Rate", num: true }, { key: "unit", label: "Per", options: ["tonne", "bcm", "m³", "metre drilled", "hour per machine", "load", "wash", "month", "meal", "trade hour", "litre"] }, { key: "volume", label: "Volume" }]}
        rows={c.scope} setRows={(r) => upd({ scope: r })} blank={{ line: "", rate: "", unit: "tonne", volume: "" }}
        render={{ rate: (v, r) => (v === "" ? "–" : `R${Number(v).toLocaleString("en-ZA")}`), unit: (v) => `per ${v}` }} />}
      {c && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16 }}>
        <EditableCard key={`l${pick}`} title="Service levels (SLAs)" label="SLA" cols={[{ key: "what", label: "Service level", width: 200 }, { key: "target", label: "Target" }]} rows={c.slas} setRows={(r) => upd({ slas: r })} blank={{ what: "", target: "" }} />
        <OwnerCard own={own} setOwn={setOwn} ownerList={ownerList} />
      </div>}
    </div>
  );
}

function OwnerCard({ own, setOwn, ownerList }) {
  const [chg, setChg] = useState(null);
  const colors = { Contractor: [T.shale, "#EEEEEE"], Customer: [T.warn, T.warnSoft], "Force majeure": [T.muted, "#F2F2F2"] };
  return (
    <Card title="Who owns each kind of delay" aside="Decides what can be claimed">
      {own.map((d, i) => (
        <div key={d.code} style={{ padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
            <span style={{ color: T.ink }}>{d.code}</span>
            {chg?.i === i
              ? <span style={{ display: "flex", gap: 6 }}><select aria-label={`Owner of ${d.code}`} value={chg.owner} onChange={(e) => setChg({ ...chg, owner: e.target.value })} style={{ ...fld, width: 140 }}>{ownerList.map((o) => <option key={o}>{o}</option>)}</select></span>
              : <button onClick={() => setChg({ i, owner: d.owner, why: "" })} aria-label={`Change who owns ${d.code}`} style={{ all: "unset", cursor: "pointer" }}><Pill color={(colors[d.owner] || colors.Contractor)[0]} bg={(colors[d.owner] || colors.Contractor)[1]}>{d.owner}</Pill></button>}
          </div>
          {chg?.i === i && (
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <input aria-label="Reason for the change" placeholder="Reason, e.g. customer agreed rain is theirs (clause 14.2)" value={chg.why} onChange={(e) => setChg({ ...chg, why: e.target.value })} style={fld} />
              <button disabled={!chg.why.trim()} onClick={() => { setOwn(own.map((x, j) => (j === i ? { ...x, owner: chg.owner, why: chg.why.trim() } : x))); setChg(null); }} style={chg.why.trim() ? dark : { ...btn, opacity: 0.5 }}>Save</button>
              <button onClick={() => setChg(null)} style={btn}>Cancel</button>
            </div>
          )}
          {d.why && <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>Changed: {d.why}</div>}
        </div>
      ))}
      <Note>Click an owner to change it. A reason is needed, because it decides which hours can be claimed.</Note>
    </Card>
  );
}
