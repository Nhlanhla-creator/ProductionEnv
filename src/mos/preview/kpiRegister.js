/**
 * The company's one KPI register. KPI setup, KPIs and targets, Forecast, Plan, Report and the meeting screens all read
 * it, so a KPI switched on, off or added once changes everywhere.
 *
 * Saved as one record that holds only what the company changed:
 *   use, forecast, plan   { "finance|Revenue": true | false }   anything missing keeps its starting setting
 *   own                   KPIs the company added
 *   figures               { "finance|Fuel loss": [{ period: "2026-12", value: 1.2 }] } for KPIs with no feed yet
 *   categories            { finance: ["Our category"] } added on Report
 *   company               the KPIs the whole organisation must achieve, as keys; missing means the starting four
 *   supports              { "engineering|PM adherence": "production|Production volume, month" } the company KPI a
 *                         function's KPI helps deliver; "" means it is the function's own KPI
 *   owner, source         who owns a KPI and where its figure comes from, where the company changed them
 * Targets stay in kpis:targets:{function} (report.js).
 */
import { SUGGESTED_KPIS, OWN_KPIS } from "./data";
import { REPORT_KPIS, PLAN_KPIS } from "./kpiData";
import { peekSession, useSession } from "./session";

export const REGISTER = "kpis:register";
export const MONTHS_FOR_TREND = 6;
/** More forecast KPIs than this in one function and planning loses focus. */
export const FORECAST_LIMIT = 5;

// The same KPI under two names in the starting lists.
const SAME = { "commercial|Delay claims notified within 7 days": "Claims raised within 7 days", "supply|Procurement savings vs last year": "Procurement savings, year to date" };
export const keyOf = (module, name) => { const m = module || "company"; return `${m}|${SAME[`${m}|${name}`] || name}`; };

const names = (id) => Object.values(REPORT_KPIS[id] || {}).flat().map((k) => k[0]);
const withFigures = new Set(Object.keys(REPORT_KPIS).flatMap((id) => names(id).map((n) => keyOf(id, n))));
const suggestedByKey = Object.fromEntries(SUGGESTED_KPIS.map((k) => [keyOf(k.module, k.kpi), k]));
const STARTERS = new Set([...SUGGESTED_KPIS, ...OWN_KPIS].map((k) => k.id));
/** Added by the company, not one of the starting suggestions. */
export const isAdded = (k) => !STARTERS.has(k.id);
export const hasStartingFigures = (key) => withFigures.has(key);

/** The register as it stands before anyone changes it, taking over choices saved in the three older lists. */
export function startingRegister(peek = peekSession) {
  const use = {}, categories = {};
  (peek("kpis:suggested") || []).forEach((k) => { const was = suggestedByKey[keyOf(k.module, k.kpi)]; if (was && was.on !== k.on) use[keyOf(k.module, k.kpi)] = k.on; });
  const own = [...(peek("kpis:own") || OWN_KPIS)];
  Object.keys(REPORT_KPIS).forEach((id) => {
    const saved = peek(`report:kpis:${id}:all`);
    if (!saved) return;
    const list = Object.values(saved).flat().map((k) => k[0]);
    // A saved list from a sample company has its own KPI names, so it says nothing about these.
    if (names(id).filter((n) => list.includes(n)).length < names(id).length / 2) return;
    names(id).filter((n) => !list.includes(n)).forEach((n) => { use[keyOf(id, n)] = false; });
    Object.entries(saved).forEach(([cat, ks]) => {
      if (!REPORT_KPIS[id][cat]) categories[id] = [...(categories[id] || []), cat];
      ks.filter((k) => !names(id).includes(k[0]) && !own.some((o) => keyOf(o.module, o.kpi) === keyOf(id, k[0])))
        .forEach((k) => own.push({ id: `r-${id}-${k[0]}`, kpi: k[0], unit: k[1], module: id, kind: "output", better: k[4] === "down" ? "lower" : k[4] === "match" ? "match" : "higher", target: String(k[3]), tolerance: k[6] ? String(k[6]) : "", freq: "Monthly", cat }));
    });
  });
  return { use, forecast: {}, plan: {}, own, figures: {}, categories };
}
const whole = (r) => ({ use: {}, forecast: {}, plan: {}, own: [], figures: {}, categories: {}, supports: {}, owner: {}, source: {}, ...r });
export const readRegister = () => whole(peekSession(REGISTER) || startingRegister());

export function useKpiRegister() {
  const [r, save] = useSession(REGISTER, () => startingRegister());
  const change = (patch) => save((cur) => { const c = whole(cur); return { ...c, ...patch(c) }; });
  return {
    r: whole(r),
    setUse: (key, on) => change((c) => ({ use: { ...c.use, [key]: on } })),
    setFlag: (flag, key, on) => change((c) => ({ [flag]: { ...c[flag], [key]: on } })),
    setText: (field, key, value) => change((c) => ({ [field]: { ...c[field], [key]: value } })),
    setSupport: (key, companyKey) => change((c) => ({ supports: { ...c.supports, [key]: companyKey } })),
    addCompany: (key) => change((c) => ({ company: [...companyKeys(c).filter((k) => k !== key), key], use: { ...c.use, [key]: true } })),
    removeCompany: (key) => change((c) => ({ company: companyKeys(c).filter((k) => k !== key) })),
    setOwn: (fn) => change((c) => ({ own: fn(c.own) })),
    addOwn: (k) => change((c) => ({ own: [...c.own, { ...k, id: `m${Date.now()}` }], use: { ...c.use, [keyOf(k.module, k.kpi)]: true } })),
    addCategory: (id, name) => change((c) => ({ categories: { ...c.categories, [id]: [...(c.categories[id] || []), name] } })),
    removeCategory: (id, name) => change((c) => ({ categories: { ...c.categories, [id]: (c.categories[id] || []).filter((x) => x !== name) } })),
    /** One figure a month; entering the same month again corrects it. */
    addFigure: (key, period, value) => change((c) => ({ figures: { ...c.figures, [key]: [...(c.figures[key] || []).filter((f) => f.period !== period), { period, value }].sort((a, b) => a.period.localeCompare(b.period)) } })),
  };
}

/** Is a KPI in use? */
export function isUsed(r, key) {
  if (key in r.use) return r.use[key];
  if (withFigures.has(key)) return true;
  return key in suggestedByKey ? suggestedByKey[key].on : true;
}

// ─── The cascade: company KPIs, and the function KPIs that help deliver them ──
const VOLUME = "production|Production volume, month", MARGIN = "finance|Gross profit margin", CASH = "finance|Cash cover", INJURY = "safety|Total recordable injury rate";
const STARTING_COMPANY = [VOLUME, MARGIN, CASH, INJURY];
const STARTING_SUPPORTS = {
  "production|Loads per hour": VOLUME, "engineering|Physical availability": VOLUME, "people|Operator coverage per shift": VOLUME,
  "supply|Spend on fuel, tyres and parts, month": MARGIN, "engineering|Maintenance cost per hour": MARGIN, "commercial|Claims raised within 7 days": MARGIN,
  "finance|Debtors days": CASH, "finance|Daily cash collected": CASH,
  "safety|Task observations a week": INJURY, "people|Training compliance": INJURY,
};
export const splitKey = (key) => { const i = key.indexOf("|"); return { module: key.slice(0, i), name: key.slice(i + 1) }; };
export const companyKeys = (r) => r.company || STARTING_COMPANY;
/** The company KPI a function's KPI helps deliver, or "" when it is the function's own. */
export function supportOf(r, key) {
  const list = companyKeys(r);
  if (list.includes(key)) return "";
  const to = key in (r.supports || {}) ? r.supports[key] : STARTING_SUPPORTS[key];
  return to && list.includes(to) ? to : "";
}
/** The function KPIs in use that help deliver one company KPI. */
export const driversOf = (r, companyKey) => [...new Set([...Object.keys(STARTING_SUPPORTS), ...Object.keys(r.supports || {})])].filter((k) => supportOf(r, k) === companyKey && isUsed(r, k));

const num = (v) => { const m = String(v ?? "").replace(/(\d)[\s\u00a0](?=\d{3})/g, "$1").match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The target as a number for one month (YYYY-MM), or null when it is words such as "Every day". */
export function targetOf(k, period) {
  if (k.targetMode === "varies" && k.targets) {
    const mo = Number(String(period || "").slice(5, 7)), year = String(period || "").slice(0, 4);
    const slot = { Month: MON[mo - 1], Quarter: `Q${Math.ceil(mo / 3)}`, Year: year }[k.targetPeriod];
    return num(k.targets[slot]);
  }
  return num(k.target);
}
const directionOf = (k) => {
  if (k.better) return k.better === "lower" ? "down" : k.better === "match" ? "match" : "up";
  return /below|or less|within|\bmin(utes)?\b/i.test(String(k.target)) || num(k.target) === 0 ? "down" : "up";
};
const unitOf = (k) => k.unit || (/%/.test(String(k.target)) ? "%" : "");
/** A register KPI in the shape the charts use: [name, unit, actual, target, better, last six, tolerance]. */
const asTuple = (k, figs) => {
  const last = figs.slice(-MONTHS_FOR_TREND);
  return [k.kpi, unitOf(k), last[last.length - 1].value, targetOf(k, last[last.length - 1].period), directionOf(k), last.map((f) => f.value), num(k.tolerance) || 0];
};

/** Every KPI outside the starting figures that this function uses: its own, and suggested ones that apply to it. */
function extras(r, id, applies) {
  const own = r.own.filter((k) => (k.module || "company") === id && applies(k));
  const ownKeys = new Set(own.map((k) => keyOf(k.module, k.kpi)));
  const sug = SUGGESTED_KPIS.filter((k) => k.module === id && applies(k) && !ownKeys.has(keyOf(k.module, k.kpi)));
  return [...own, ...sug].filter((k) => { const key = keyOf(k.module, k.kpi); return !withFigures.has(key) && isUsed(r, key); });
}
const ready = (r, k) => (r.figures[keyOf(k.module, k.kpi)] || []).length >= MONTHS_FOR_TREND && targetOf(k, "2026-12") != null;

/** A function's KPIs as every screen shows them: switched-off ones left out, added ones in once they have six figures. */
export function withRegister(cats, id, r = readRegister()) {
  if (!cats) return cats;
  const out = {};
  Object.entries(cats).forEach(([cat, list]) => { const on = list.filter((k) => isUsed(r, keyOf(id, k[0]))); if (on.length) out[cat] = on; });
  extras(r, id, () => true).filter((k) => ready(r, k)).forEach((k) => {
    const cat = k.cat || "Added by your organisation";
    out[cat] = [...(out[cat] || []), asTuple(k, r.figures[keyOf(k.module, k.kpi)])];
  });
  // The screens need at least one KPI, so a function always keeps its first.
  if (!Object.keys(out).length) { const [cat, list] = Object.entries(cats)[0]; out[cat] = [list[0]]; }
  return out;
}

/** KPIs in use that can't be charted yet. `latest` is the newest figure recorded, if any. */
export const waitingKpis = (r, id, applies = () => true) => extras(r, id, applies).filter((k) => !ready(r, k)).map((k) => {
  const key = keyOf(k.module, k.kpi), figs = r.figures[key] || [];
  return { key, name: k.kpi, unit: unitOf(k), target: k.targetMode === "varies" ? `changes by ${String(k.targetPeriod).toLowerCase()}` : k.target, figures: figs, latest: figs[figs.length - 1] || null };
});

const planned = (id, name) => (PLAN_KPIS[id] || []).find((p) => p[0] === name);
/** `flag` is "forecast" or "plan". Both start from the same short list. */
export const isFlagged = (r, flag, id, name) => { const key = keyOf(id, name); return isUsed(r, key) && (key in r[flag] ? r[flag][key] : !!planned(id, name)); };
export const isForecastKpi = (id, name) => isFlagged(readRegister(), "forecast", id, name);
/** The KPIs a function forecasts or plans: [name, levels, why]. */
export function planKpis(id, flag = "plan", r = readRegister()) {
  const rest = [...names(id), ...r.own.filter((k) => k.module === id).map((k) => k.kpi), ...SUGGESTED_KPIS.filter((k) => k.module === id).map((k) => k.kpi)];
  const order = [...new Set([...(PLAN_KPIS[id] || []).map((p) => p[0]), ...rest])];
  const seen = new Set();
  return order.filter((n) => { const key = keyOf(id, n); if (seen.has(key)) return false; seen.add(key); return isFlagged(r, flag, id, n); })
    .map((n) => planned(id, n) || [n, ["Year", "Month"], "Chosen in KPI setup"]);
}
