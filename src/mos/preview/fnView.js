/**
 * Work views inside one function (for example Marketing within Commercial), shown as filter chips.
 * The chosen view is kept per function as the user moves between Forecast, Plan, Execute and Report.
 */
import React, { useEffect, useState } from "react";
import { Filter } from "lucide-react";
import { T } from "./ui";

const current = {};
const listeners = new Set();
export function useFnView(fn) {
  const [v, setV] = useState(current[fn] || "all");
  useEffect(() => { const f = (k, x) => { if (k === fn) setV(x); }; listeners.add(f); return () => listeners.delete(f); }, [fn]);
  return [v, (x) => { current[fn] = x; listeners.forEach((f) => f(fn, x)); }];
}
/** True when a section tagged with these views should show. */
export const shows = (view, ...tags) => view === "all" || tags.includes(view);

export function FnViewChips({ fn, views, note }) {
  const [view, setView] = useFnView(fn);
  return (
    <div role="radiogroup" aria-label="Work view" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: T.muted }}><Filter size={14} aria-hidden="true" /> Show</span>
      {views.map((v) => (
        <button key={v.id} role="radio" aria-checked={view === v.id} onClick={() => setView(v.id)}
          style={{ border: `1.5px solid ${view === v.id ? T.shale : T.line}`, background: view === v.id ? T.shale : "#fff", color: view === v.id ? "#fff" : T.ink, borderRadius: 999, padding: "5px 13px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          {v.label}
        </button>
      ))}
      {note && <span style={{ fontSize: 12, color: T.muted }}>{note}</span>}
    </div>
  );
}

export function FnShow({ fn, tags, children }) {
  const [view] = useFnView(fn);
  return shows(view, ...tags) ? children : null;
}
