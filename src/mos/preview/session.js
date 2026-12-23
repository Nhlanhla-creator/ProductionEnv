/**
 * The Growth Suite's shared records. Every register, plan and setting a person can change lives here under a name
 * ("finance:loans", "risk:register"), so all screens showing it stay in step.
 *
 * Once a company is open, each change is saved to mos/{companyId}/state and comes back on the next visit and on other
 * devices. Records nobody has changed keep their sample starting values and are not saved.
 */
import { useEffect, useState } from "react";
import { auth } from "../../firebaseConfig";
import { stateRef } from "../services/mosStore";
import { guardPage, openCloudState } from "../../services/cloudState";
import { withExampleName } from "./karoo";

const STORE = {};
const LISTENERS = {};
const tell = (key) => (LISTENERS[key] || new Set()).forEach((f) => f());

// What one person is looking at, or a message on screen. Not company records.
const NOT_SAVED = new Set(["access:previewAs", "guide:pick", "setup:fromProfile", "chart:kinds"]);

let cloud = null;
let openFor = null;
let status = { state: "off", at: null };
const STATUS = new Set();
const setStatus = (s) => { status = s; STATUS.forEach((f) => f()); };

function put(key, value) {
  STORE[key] = value;
  tell(key);
  if (cloud && !NOT_SAVED.has(key)) cloud.save(key, value);
}

export function useSession(key, init) {
  const [, bump] = useState(0);
  if (!(key in STORE)) STORE[key] = typeof init === "function" ? init() : init;
  // Every component showing the same record re-renders when any of them changes it.
  useEffect(() => {
    const fn = () => bump((n) => n + 1);
    (LISTENERS[key] = LISTENERS[key] || new Set()).add(fn);
    return () => LISTENERS[key].delete(fn);
  }, [key]);
  return [STORE[key], (v) => put(key, typeof v === "function" ? v(STORE[key]) : v)];
}

/** Part of a shared list, for example one function's KPIs. Changing the part leaves the rest of the list alone. */
export function useSessionPart(key, all, mine) {
  const [list, setList] = useSession(key, all);
  return [list.filter(mine), (v) => setList((full) => {
    const next = typeof v === "function" ? v(full.filter(mine)) : v;
    const at = full.findIndex(mine);
    const rest = full.filter((x) => !mine(x));
    const before = at < 0 ? rest.length : full.slice(0, at).length;
    return [...rest.slice(0, before), ...next, ...rest.slice(before)];
  })];
}

/** Read another page's record without creating it. */
export const peekSession = (key) => STORE[key];

/** Forget everything in memory, so the next person to sign in on this computer never sees or saves over it. */
function clearAll() { Object.keys(STORE).forEach((k) => { delete STORE[k]; tell(k); }); }

/** Opens a company's saved records. Resolves when they are in place, or when saving turns out not to be available. */
export async function openCompany(companyId) {
  if (openFor === companyId && cloud) return cloud.ready;
  closeCompany();
  openFor = companyId;
  const uid = auth.currentUser?.uid;
  const mine = openCloudState({
    collectionRef: stateRef(companyId),
    stamp: () => ({ companyId, updatedBy: uid }),
    onRecord: (key, value) => { if (openFor === companyId) { STORE[key] = withExampleName(key, value); tell(key); } },
    onStatus: (s) => { if (openFor === companyId) setStatus(s); },
  });
  cloud = mine;
  const ok = await mine.ready;
  if (!ok && cloud === mine) cloud = null;
  return ok;
}

export function closeCompany() {
  cloud?.close();
  cloud = null;
  if (openFor) clearAll();
  openFor = null;
  setStatus({ state: "off", at: null });
}

export const saveNow = () => cloud?.flush();
export const guardGrowthSuite = () => guardPage(() => cloud);

export function useSaveStatus() {
  const [, bump] = useState(0);
  useEffect(() => { const fn = () => bump((n) => n + 1); STATUS.add(fn); return () => STATUS.delete(fn); }, []);
  return status;
}

/** For tests only: every record in memory. */
export const allRecords = () => ({ ...STORE });
