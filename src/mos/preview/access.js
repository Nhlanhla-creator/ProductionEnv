/**
 * Growth Suite access control (agreed 12 Dec 2026).
 * - The SME owner is the superuser and can name several company admins; together they manage access.
 * - Five starting roles (managing director, functional head, supervisor, data capturer, viewer), and the superuser
 *   can add more. Each person gets a role, the functions and sites they cover, and can be widened or narrowed.
 * - Actions per function: view, capture, edit, approve. Captured data is locked once a supervisor signs it off; any
 *   later change goes through an approval workflow with a record of who asked, who approved and what changed.
 * Front-end round: settings and the "preview as" switch are kept in this browser. Logins and invites stay in
 * Settings, Team; the backend round enforces these permissions on the server.
 */
import React, { createContext, useContext } from "react";
import { useSession } from "./setupEdit";
import { MODULES } from "./data";

export const ACTIONS = [["view", "View"], ["capture", "Capture"], ["edit", "Edit plans and targets"], ["approve", "Approve and sign off"]];
// pages: which Growth Suite areas the role opens. own/other: actions on its own functions and on the rest.
export const BASE_ROLES = [
  { id: "md", label: "Managing director", own: ["view", "capture", "edit", "approve"], other: ["view", "capture", "edit", "approve"], scope: "all", pages: "all", setup: true, blurb: "Everything: all functions, strategy, targets, approvals, EXCO and board." },
  { id: "head", label: "Functional head", own: ["view", "capture", "edit", "approve"], other: ["view"], scope: "own", pages: "mos", setup: false, blurb: "Runs their own functions: KPIs and targets, plans, forecasts, actions and approvals. Sees the rest read-only." },
  { id: "supervisor", label: "Supervisor", own: ["view", "capture", "approve"], other: [], scope: "own", pages: ["/mos/start", "/mos/execute", "/mos/review", "/mos/report", "/mos/plan", "/mos/academy"], setup: false, blurb: "Captures and signs off for their sites and shifts, runs shift and daily meetings, raises actions." },
  { id: "capturer", label: "Data capturer", own: ["view", "capture"], other: [], scope: "own", pages: ["/mos/start", "/mos/execute", "/mos/academy"], setup: false, blurb: "Captures daily tally sheets, downtime, fuel and attendance for the sites and forms assigned. No reports or finance." },
  { id: "viewer", label: "Viewer", own: ["view"], other: [], scope: "own", pages: ["/mos/start", "/mos", "/mos/report", "/mos/review"], setup: false, blurb: "Read-only reports and meeting screens for the functions they are given, for example a board member or auditor." },
];
const JOB_TO_ROLE = [[/managing director|owner|\bceo\b/i, "md"], [/supervisor|overseer|foreman|shift boss/i, "supervisor"], [/clerk|capturer|timekeeper|operator/i, "capturer"], [/investor|advisor|board|auditor/i, "viewer"], [/manager|officer|planner|head|engineer|accountant/i, "head"]];
export const roleForJob = (job = "") => (JOB_TO_ROLE.find(([re]) => re.test(job)) || [null, "viewer"])[1];
const JOB_TO_FUNCTIONS = [[/production|overseer|supervisor|tally|operator|shift/i, ["production"]], [/engineer|maintenance|workshop|planner|foreman/i, ["engineering"]], [/financ|account/i, ["finance"]], [/sheq|safety/i, ["safety", "esg"]], [/hr|people/i, ["people"]], [/commercial|contract|sales/i, ["commercial"]]];
export const functionsForJob = (job = "") => (JOB_TO_FUNCTIONS.find(([re]) => re.test(job)) || [null, []])[1];

export const OWNER = { name: "T. Mokoena", email: "owner@oceanblue.example", job: "Managing director" };

/** Access settings for a company: roles (base plus custom), company admins, and each person's grant. */
export function useAccessSettings(coKey) {
  return useSession(`access:${coKey}`, () => ({ custom: [], admins: [], people: {} }));
}
export const usePreviewAs = () => useSession("access:previewAs", "");

export function grantFor(person, settings) {
  const g = settings.people[person.email || person.name] || {};
  const roleId = g.role || roleForJob(person.role || person.job);
  return { role: roleId, functions: g.functions || functionsForJob(person.role || person.job), sites: g.sites || "all", extra: g.extra || [], removed: g.removed || [] };
}
export const allRoles = (settings) => [...BASE_ROLES, ...settings.custom];

/** What one person can do, worked out from their role and grant. */
export function permissionsOf(grant, settings, isSuperuser) {
  if (isSuperuser) return { superuser: true, role: BASE_ROLES[0], can: () => true, canPage: () => true, functions: "all", setup: true };
  const role = allRoles(settings).find((r) => r.id === grant.role) || BASE_ROLES[4];
  const fns = role.scope === "all" ? "all" : grant.functions;
  const mine = (fnId) => fns === "all" || (fnId && fns.includes(fnId));
  const can = (action, fnId) => {
    if (grant.removed.includes(`${fnId || "*"}:${action}`)) return false;
    if (grant.extra.includes(`${fnId || "*"}:${action}`)) return true;
    if (!fnId) return role.scope === "all" ? role.own.includes(action) : action === "view";
    return mine(fnId) ? role.own.includes(action) : role.other.includes(action);
  };
  const canPage = (path) => role.pages === "all" || (role.pages === "mos" ? !/^\/mos\/setup/.test(path) : role.pages.some((p) => path === p || path.startsWith(`${p}/`)));
  return { superuser: false, role, can, canPage, functions: fns, setup: role.setup };
}

// The person being previewed (or the superuser) and what they can do, shared with every Growth Suite page.
const AccessContext = createContext({ superuser: true, can: () => true, canPage: () => true, functions: "all", setup: true, person: null, mod: null });
export const AccessProvider = AccessContext.Provider;
export const useAccess = () => useContext(AccessContext);
/** Can the current person edit what is on this page, for the function in view? */
export const useCanEdit = () => { const a = useAccess(); return a.superuser || a.can("edit", a.mod?.id); };

export const fnLabel = (id) => (MODULES.find((m) => m.id === id) || { label: id }).label;
export function Blocked({ person, role, go, first }) {
  return (
    <div role="status" style={{ background: "#fff", border: "1px solid #D7CCC8", borderRadius: 14, padding: 20, display: "grid", gap: 8 }}>
      <strong style={{ color: "#3E2723", fontSize: 16 }}>Not part of {person}'s role</strong>
      <span style={{ fontSize: 14, color: "#5D4037" }}>As {role}, this page is not available. The company owner or an admin can change this under Setup, Access and roles.</span>
      {first && <button onClick={() => go(first)} style={{ justifySelf: "start", border: "1px solid #4E342E", background: "#4E342E", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Go to my first page</button>}
    </div>
  );
}
