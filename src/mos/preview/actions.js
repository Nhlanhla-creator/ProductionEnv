/**
 * One action register for the whole MOS. Any page can raise an action with the
 * "Add action" button; all of them land in the Actions section, which everyone can see.
 * Actions raised in company meetings show here too and are changed where they live (actionModel.js).
 */
import React, { createContext, useContext, useMemo, useState } from "react";
import { Plus, X, ListChecks } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, ActionStatus, actionState, th, td } from "./ui";
import { ACTIONS, MODULES, moduleById } from "./data";
import { useSession } from "./session";
import { useCompanyRecords } from "./company";
import { changeInMeetings, changeOwn, meetingActions, named, nextId } from "./actionModel";
import { OwnerPicker, useIsMine } from "./owners";

const ActionsContext = createContext(null);

const SEED = ACTIONS.map((a) => ({ ...a, source: a.tier != null ? `T${a.tier} RAP` : "RAP" }));

export function ActionsProvider({ children }) {
  const [own, setOwn] = useSession("actions:register", SEED);
  const { meetings, team, change } = useCompanyRecords();
  const value = useMemo(() => ({
    actions: named([...own, ...meetingActions(meetings)], team),
    add: (a) => setOwn((list) => [{ ...a, id: nextId(list), status: "open", evidence: false, slips: 0 }, ...list]),
    /** Resolves once the change is made; rejects when a company meeting can't be saved. */
    update: (a, patch) => (a.home
      ? change((list) => changeInMeetings(list, a.home, patch))
      : Promise.resolve(setOwn((list) => list.map((x) => (x.id === a.id ? changeOwn(x, patch) : x))))),
  }), [own, meetings, team, change]); // eslint-disable-line react-hooks/exhaustive-deps
  return <ActionsContext.Provider value={value}>{children}</ActionsContext.Provider>;
}
export const useActions = () => useContext(ActionsContext);

const field = { width: "100%", border: `1px solid ${T.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, color: T.ink, background: "#fff", boxSizing: "border-box" };
const lbl = { fontSize: 12, fontWeight: 600, color: T.body, display: "grid", gap: 4 };
const VERB_HINT = "Start with a verb that can be checked: complete, replace, submit, train…";

/** Button plus pop-up form. `source` says where the action was raised (page name). */
export function AddActionButton({ source, module, label = "Add action", text = "", style }) {
  const ctx = useActions();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ text, owner: "", ownerUid: null, due: "", module: module || "production", tier: "2" });
  const [done, setDone] = useState(null);
  if (!ctx) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.text.trim() && f.owner.trim() && f.due;
  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    const due = new Date(f.due).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
    ctx.add({ text: f.text.trim(), owner: f.owner.trim(), ownerUid: f.ownerUid, module: f.module, due, original: due, dueISO: f.due, originalISO: f.due, tier: Number(f.tier), source });
    setDone(f.text.trim()); setOpen(false); setF({ ...f, text: "", owner: "", ownerUid: null, due: "" });
  };
  return (
    <>
      <button onClick={() => { setOpen(true); setDone(null); }} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: T.shale, color: "#fff", border: "none", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" , ...style }}>
        {label === "Add action" && <Plus size={15} aria-hidden="true" />} {label}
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
              <div style={lbl}>By whom<OwnerPicker owner={f.owner} onPick={(p) => setF({ ...f, ...p })} style={field} /></div>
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

/** Change an action: its owner, its date (with a reason), or close it with evidence. */
export function ActionEditor({ a, onClose }) {
  const { update } = useActions();
  const [f, setF] = useState({ owner: a.owner === "Unassigned" || a.owner === "To assign" ? "" : a.owner, ownerUid: a.ownerUid || null, dueISO: a.dueISO || "", reason: "", proof: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const moved = !!f.dueISO && f.dueISO !== (a.dueISO || "");
  const newOwner = !!f.owner.trim() && f.owner.trim() !== a.owner;
  // The first date on an action that never had one isn't a move, so it needs no reason.
  const needsReason = moved && a.due !== "No date" && a.due !== "Next RAP";
  const canSave = (moved || newOwner) && (!needsReason || f.reason.trim()) && !busy;
  const run = async (patch) => {
    setBusy(true); setErr("");
    try { await update(a, patch); onClose(); }
    catch (e) { console.error("Could not change the action:", e?.code || e?.message); setErr("We couldn't save this change. Check your connection and try again."); setBusy(false); }
  };
  const btn = (on, dark) => ({ border: dark ? "none" : `1px solid ${T.line}`, background: dark ? (on ? T.shale : "#BDBDBD") : "#fff", color: dark ? "#fff" : T.ink, borderRadius: 8, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: on ? "pointer" : "not-allowed", justifySelf: "start" });
  return (
    <div role="dialog" aria-modal="true" aria-label={`Update ${a.id}`} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 20, width: "min(520px, 100%)", maxHeight: "90vh", overflowY: "auto", boxSizing: "border-box", display: "grid", gap: 14, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div><div style={{ fontSize: 16, fontWeight: 700, color: T.ink }}>{a.text}</div><div style={{ fontSize: 12, color: T.muted }}>{a.id} · raised in {a.source}</div></div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", alignSelf: "flex-start" }}><X size={18} color={T.muted} aria-hidden="true" /></button>
        </div>
        {err && <div role="alert" style={{ fontSize: 13, color: T.bad }}>{err}</div>}
        {a.status === "done" ? (
          <>
            <div style={{ fontSize: 13, color: T.body }}>{a.evidenceNote ? `Evidence: ${a.evidenceNote}` : "Closed without evidence."}</div>
            <button type="button" disabled={busy} onClick={() => run({ reopen: true })} style={btn(!busy)}>Reopen this action</button>
          </>
        ) : (
          <>
            <Grid min={180} gap={10}>
              <div style={lbl}>By whom<OwnerPicker owner={f.owner} onPick={(p) => setF({ ...f, ...p })} style={field} /></div>
              <label style={{ ...lbl, alignContent: "start" }}>By when<input type="date" style={field} value={f.dueISO} onChange={(e) => setF({ ...f, dueISO: e.target.value })} /></label>
            </Grid>
            {needsReason && <label style={lbl}>Why is the date moving?<input style={field} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. The pump arrives a week late" /></label>}
            <button type="button" disabled={!canSave} onClick={() => run({ ...(newOwner ? { owner: f.owner.trim(), ownerUid: f.ownerUid } : {}), ...(moved ? { dueISO: f.dueISO, reason: f.reason.trim() } : {}) })} style={btn(canSave, true)}>Save changes</button>
            <div style={{ borderTop: `1px solid ${T.line}`, paddingTop: 12, display: "grid", gap: 10 }}>
              <label style={lbl}>What shows it is done?<input style={field} value={f.proof} onChange={(e) => setF({ ...f, proof: e.target.value })} placeholder="e.g. Job card WO-4471 signed" /></label>
              <button type="button" disabled={!f.proof.trim() || busy} onClick={() => run({ close: f.proof.trim() })} style={btn(!!f.proof.trim() && !busy, true)}>Close with evidence</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** The standalone Actions section: every action in the company, whoever raised it. */
export function ActionsPage({ mod }) {
  const { actions } = useActions();
  const isMine = useIsMine();
  const [who, setWho] = useState("all");
  const [edit, setEdit] = useState(null);
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const sources = [...new Set(actions.map((a) => a.source))];
  // Statuses come from the dates (see actionState), so overdue and rescheduled always agree with the due column.
  const st = (a) => { const x = actionState(a); return x === "missed" ? "rescheduled" : x; };
  const rows = actions.filter((a) => (!mod || a.module === mod.id) && (status === "all" || st(a) === status) && (source === "all" || a.source === source) && (who === "all" || isMine(a)));
  const count = (s) => actions.filter((a) => (!mod || a.module === mod.id) && st(a) === s).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={170} gap={10}>
        {[["Open", count("open"), T.ink], ["At risk", count("at_risk"), T.warn], ["Rescheduled", count("rescheduled"), T.warn], ["Overdue", count("overdue"), T.bad], ["Closed", count("done"), T.good]].map(([l, n, c]) => (
          <div key={l} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: c }}>{n}</div><div style={{ fontSize: 12, color: T.muted }}>{l}</div>
          </div>
        ))}
      </Grid>
      <Card title="Integrated action register" aside="Everyone can see this. Each action is reviewed at its owner's RAP.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
          <ListChecks size={17} color={T.brand} aria-hidden="true" />
          <select aria-label="Whose actions" style={sel} value={who} onChange={(e) => setWho(e.target.value)}><option value="all">Everyone's actions</option><option value="mine">My actions</option></select>
          <select aria-label="Status" style={sel} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option><option value="open">Open</option><option value="at_risk">At risk</option><option value="rescheduled">Rescheduled</option><option value="overdue">Overdue</option><option value="done">Closed</option>
          </select>
          <select aria-label="Raised from" style={sel} value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">Raised anywhere</option>{sources.map((s) => <option key={s}>{s}</option>)}
          </select>
          <span style={{ marginLeft: "auto", fontSize: 12, color: T.muted }}>{rows.length} action{rows.length === 1 ? "" : "s"}</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["ID", "Action", "Raised from", "By whom", "By when", "Status", "Evidence", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.home ? `${a.home.meetingId}/${a.home.actionId}` : a.id}>
                <td style={{ ...td, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>{a.id}</td>
                <td style={{ ...td, color: T.ink, minWidth: 240 }}>{a.text}<div style={{ marginTop: 4, display: "flex", gap: 6, flexWrap: "wrap" }}><ModuleTag module={moduleById(a.module)} /><Pill>T{a.tier}</Pill></div></td>
                <td style={td}>{a.source}</td>
                <td style={td}>{a.owner}</td>
                <td style={td}>{a.due}{a.slips > 0 && <div style={{ fontSize: 11, color: a.slips > 1 ? T.bad : T.warn }}>Original date {a.original}, moved {a.slips === 1 ? "once" : `${a.slips} times`}</div>}</td>
                <td style={td}><ActionStatus a={a} /></td>
                <td style={td}>{a.evidenceNote ? <span style={{ fontSize: 12 }}>{a.evidenceNote}</span> : a.evidence ? <Pill color={T.good} bg={T.goodSoft}>Checked</Pill> : <span style={{ color: T.muted, fontSize: 12 }}>None yet</span>}</td>
                <td style={td}><button onClick={() => setEdit(a)} aria-label={`Update ${a.id}`} style={{ ...sel, padding: "5px 10px", fontWeight: 600, cursor: "pointer" }}>Update</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!rows.length && <div style={{ fontSize: 13, color: T.muted, padding: "12px 0" }}>{who === "mine" ? "No actions are in your name here." : "No actions match these filters."}</div>}
      </Card>
      {edit && <ActionEditor a={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
