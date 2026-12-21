/** Shared bits for Growth tools pages: colours, buttons, the signed-in user's plan, and a browser store. */
import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebaseConfig";
import { effectivePlanName } from "../billing/billingLogic";

// Design kit colours (13 Dec 2026); names kept so Market Pulse is unchanged.
export const C = { ink: "#1C1C1C", body: "#424242", muted: "#6B6B6B", line: "#E4E4E4", cream: "#F6F5F2", shale: "#372C27", good: "#2E7D5B", goodSoft: "#E6F3EC", warn: "#8A5300", warnSoft: "#FFF1DC", bad: "#C2352B", badSoft: "#FBE9E7", plum: "#7E4F7A", teal: "#2A8077" };
export const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" };
export const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
export const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink, width: "100%", boxSizing: "border-box" };
export const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
export const Card = ({ title, aside, children }) => <section style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, background: "#fff" }}>{title && <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}><strong style={{ color: C.ink, fontSize: 15 }}>{title}</strong>{aside && <span style={{ fontSize: 12, color: C.muted }}>{aside}</span>}</div>}{children}</section>;

export function usePlan() {
  const [u, setU] = useState({ plan: "Free", name: "", company: "" });
  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try { const s = await getDoc(doc(db, "users", user.uid)); const d = s.exists() ? s.data() : {}; setU({ plan: effectivePlanName(d.currentSubscription), name: d.fullName || d.name || "", company: d.companyName || "" }); } catch { /* keep defaults */ }
  }), []);
  return { ...u, growthSuite: u.plan === "Premium" };
}

export function useLocal(key, init) {
  const [v, setV] = useState(() => { try { const x = localStorage.getItem(key); return x ? JSON.parse(x) : init; } catch { return init; } });
  const set = (n) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* storage unavailable */ } };
  return [v, set];
}
