/**
 * One action register for the whole MOS. Any page can raise an action with the
 * "Add action" button; all of them land in the Actions section, which everyone can see.
 * Saved with the company (session.js).
 */
import React, { createContext, useContext, useMemo, useState } from "react";
import { Plus, X, ListChecks } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, ActionStatus, actionState, th, td } from "./ui";
import { ACTIONS, MODULES, moduleById } from "./data";
import { useSession } from "./session";

const ActionsContext = createContext(null);

const SEED = ACTIONS.map((a) => ({ ...a, source: a.tier != null ? `T${a.tier} RAP` : "RAP" }));

export function ActionsProvider({ children }) {
  const [actions, setActions] = useSession("actions:register", SEED);
  const value = useMemo(() => ({
    actions,
    add: (a) => setActions((list) => [{ ...a, id: `A-${120 + list.length}`, status: "open", evidence: false, slips: 0 }, ...list]),
  }), [actions]); // eslint-disable-line react-hooks/exhaustive-deps
  return <ActionsContext.Provider value={value}>{children}</ActionsContext.Provider>;
}
export const useActions = () => useContext(ActionsContext);

const field = { width: "100%", border: `1px solid ${T.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, color: T.ink, background: "#fff", boxSizing: "border-box" };
const lbl = { fontSize: 12, fontWeight: 600, color: T.body, display: "grid", gap: 4 };
const VERB_HINT = "Start with a verb that can be checked: complete, replace, submit, train…";

/** Button plus pop-up form. `source` says where the action was raised (page name). */
export function AddActionButton({ source, module }) {
  const ctx = useActions();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ text: "", owner: "", due: "", module: module || "production", tier: "2" });
  const [done, setDone] = useState(null);
  if (!ctx) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.text.trim() && f.owner.trim() && f.due;
  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    const due = new Date(f.due).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
    ctx.add({ text: f.text.trim(), owner: f.owner.trim(), module: f.module, due, original: due, dueISO: f.due, originalISO: f.due, tier: Number(f.tier), source });
    setDone(f.text.trim()); setOpen(false); setF({ ...f, text: "", owner: "", due: "" });
  };
  return (
    <>
      <button onClick={() => { setOpen(true); setDone(null); }} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: T.shale, color: "#fff", border: "none", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
        <Plus size={15} aria-hidden="true" /> Add action
      </button>
      {done && <span role="status" style={{ fontSize: 12, color: T.good, marginLeft: 8 }}>Added to the Actions register.</span>}
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Add action" onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submit} style={{ background: "#fff", borderRadius: 16, padding: 20, width: "min(560px, 100%)", display: "grid", gap: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div><div style={{ fontSize: 18, fontWeight: 700, color: T.ink }}>Add action</div><div style={{ fontSize: 12, color: T.muted }}>Raised from {source}. It goes to the Actions register and the owner's next RAP.</div></div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer" }}><X size={18} color={T.muted} aria-hidden="true" /></button>
            </div>
            <label style={lbl}>Action<input autoFocus style={field} value={f.text} onChange={set("text")} placeholder={VERB_HINT} /></label>
            <Grid min={150} gap={10}>
              <label style={lbl}>By whom<input style={field} value={f.owner} onChange={set("owner")} placeholder="Name" /></label>
              <label style={lbl}>By when<input type="date" style={field} value={f.due} onChange={set("due")} /></label>
              <label style={lbl}>Module<select style={field} value={f.module} onChange={set("module")}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
              <label style={lbl}>Review at<select style={field} value={f.tier} onChange={set("tier")}>{[0, 1, 2, 3, 4].map((t) => <option key={t} value={t}>T{t} RAP</option>)}</select></label>
            </Grid>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" onClick={() => setOpen(false)} style={{ border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "8px 14px", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
              <button type="submit" disabled={!valid} style={{ border: "none", background: valid ? T.shale : "#BDBDBD", color: "#fff", borderRadius: 8, padding: "8px 14px", fontWeight: 700, cursor: valid ? "pointer" : "not-allowed" }}>Add action</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

const sel = { border: `1px solid ${T.line}`, borderRadius: 9, padding: "7px 10px", fontSize: 13, color: T.ink, background: "#fff" };

/** The standalone Actions section: every action in the company, whoever raised it. */
export function ActionsPage({ mod }) {
  const { actions } = useActions();
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const sources = [...new Set(actions.map((a) => a.source))];
  // Statuses come from the dates (see actionState), so overdue and rescheduled always agree with the due column.
  const st = (a) => { const x = actionState(a); return x === "missed" ? "rescheduled" : x; };
  const rows = actions.filter((a) => (!mod || a.module === mod.id) && (status === "all" || st(a) === status) && (source === "all" || a.source === source));
  const count = (s) => actions.filter((a) => (!mod || a.module === mod.id) && st(a) === s).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={170} gap={10}>
        {[["Open", count("open"), T.ink], ["At risk", count("at_risk"), T.warn], ["Rescheduled", count("rescheduled"), T.warn], ["Overdue", count("overdue"), T.bad], ["Closed with evidence", count("done"), T.good]].map(([l, n, c]) => (
          <div key={l} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: c }}>{n}</div><div style={{ fontSize: 12, color: T.muted }}>{l}</div>
          </div>
        ))}
      </Grid>
      <Card title="Integrated action register" aside="Everyone can see this. Each action is reviewed at its owner's RAP.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
          <ListChecks size={17} color={T.brand} aria-hidden="true" />
          <select aria-label="Status" style={sel} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option><option value="open">Open</option><option value="at_risk">At risk</option><option value="rescheduled">Rescheduled</option><option value="overdue">Overdue</option><option value="done">Closed</option>
          </select>
          <select aria-label="Raised from" style={sel} value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">Raised anywhere</option>{sources.map((s) => <option key={s}>{s}</option>)}
          </select>
          <span style={{ marginLeft: "auto", fontSize: 12, color: T.muted }}>{rows.length} actions</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["ID", "Action", "Raised from", "By whom", "By when", "Status", "Evidence"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id}>
                <td style={{ ...td, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>{a.id}</td>
                <td style={{ ...td, color: T.ink, minWidth: 240 }}>{a.text}<div style={{ marginTop: 4, display: "flex", gap: 6, flexWrap: "wrap" }}><ModuleTag module={moduleById(a.module)} /><Pill>T{a.tier}</Pill></div></td>
                <td style={td}>{a.source}</td>
                <td style={td}>{a.owner}</td>
                <td style={td}>{a.due}{a.slips > 0 && <div style={{ fontSize: 11, color: a.slips > 1 ? T.bad : T.warn }}>Original date {a.original}, moved {a.slips === 1 ? "once" : `${a.slips} times`}</div>}</td>
                <td style={td}><ActionStatus a={a} /></td>
                <td style={td}>{a.evidence ? <Pill color={T.good} bg={T.goodSoft}>Checked</Pill> : <span style={{ color: T.muted, fontSize: 12 }}>None yet</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
