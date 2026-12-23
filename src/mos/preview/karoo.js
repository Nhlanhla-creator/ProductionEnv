/**
 * Karoo Ridge Group sample figures, so the preview follows the Where selector for a group with four divisions.
 * Functions run by each division have a KPI set per division; functions run once for the group have a group set,
 * and a division sees its share. Work between divisions is listed so group totals leave it out.
 * KPI format matches REPORT_KPIS: { category: [[KPI, unit, actual, target, "up" | "down", last six months]] }.
 */

export const KAROO_DIVS = {
  k1: { name: "Karoo Ridge Mining", short: "Mining", revenue: 182, share: 0.48, sites: ["Mine site A", "Mine site B"] },
  k2: { name: "Karoo Ridge Drilling", short: "Drilling", revenue: 46, share: 0.13, sites: ["Exploration camp", "Mine site A"] },
  k3: { name: "Karoo Ridge Engineering and Construction", short: "E&C", revenue: 61, share: 0.17, sites: ["Plant upgrade project"] },
  k4: { name: "Karoo Ridge Logistics", short: "Logistics", revenue: 72, share: 0.22, sites: ["Depot, Witbank"] },
};
/**
 * This example used to carry another name. A company that loaded it before then has the old name saved, so its setup
 * takes the new name as it opens. Any other setup is returned as it is.
 */
export function withExampleName(key, value) {
  const ids = Object.keys(KAROO_DIVS);
  if (key !== "setup:divisions" || !Array.isArray(value) || value.length !== ids.length || !value.every((d, i) => d?.id === ids[i])) return value;
  const old = (value[0].name || "").split(" ")[0];
  if (old === "Karoo" || !value.every((d) => d.name === `${old} ${KAROO_DIVS[d.id].name.replace("Karoo Ridge ", "")}`)) return value;
  const fix = (v) => (typeof v === "string" ? v.split(`${old} `).join("Karoo Ridge ") : Array.isArray(v) ? v.map(fix) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v);
  return fix(value);
}
// Work one division does for another. Group revenue and cost leave these out so nothing is counted twice.
export const INTERCO = [
  ["k4", "k1", "Coal haulage from Mine site A to the rail siding", 11.8],
  ["k3", "k1", "Plant maintenance at Mine site A", 4.6],
  ["k2", "k1", "Grade-control drilling at Mine site A", 2.1],
];
export const intercoTotal = INTERCO.reduce((n, x) => n + x[3], 0);
const series = (end, step, up = true) => Array.from({ length: 6 }, (_, i) => +(end - (up ? 1 : -1) * step * (5 - i)).toFixed(2));

// ─── Functions run once for the group ────────────────────────────────────────
const GROUP = {
  finance: {
    "Group results": [["Revenue, before eliminations", "R m", 361, 372, "up", series(361, 3)], ["Work between divisions eliminated", "R m", 18.5, 18.5, "down", [16.2, 17.0, 17.4, 18.0, 18.1, 18.5]], ["Group revenue", "R m", 342.5, 353, "up", series(342.5, 3)], ["Group EBITDA margin", "%", 15.8, 17, "up", series(15.8, 0.3)]],
    "Cash and funding": [["Group cash cover", "weeks", 6.2, 6, "up", series(6.2, 0.1)], ["Debtors days", "days", 52, 40, "down", series(52, 2, false)], ["Debt service cover", "x", 1.5, 1.3, "up", series(1.5, 0.03)]],
  },
  people: {
    "Workforce": [["Head count", "", 1140, 1180, "up", series(1140, 8)], ["Staff turnover, rolling 12 months", "%", 11, 9, "down", series(11, 0.3, false)], ["Absenteeism", "%", 4.1, 3.5, "down", series(4.1, 0.1, false)]],
    "Skills": [["Training compliance", "%", 86, 95, "up", series(86, 1.5)], ["Critical roles with a successor", "%", 48, 70, "up", series(48, 3)]],
  },
  supply: {
    "Buying": [["Group spend this month", "R m", 96, 92, "down", series(96, 1, false)], ["Spend on group contracts", "%", 74, 85, "up", series(74, 2)], ["Savings from group buying, year to date", "R m", 6.8, 9, "up", series(6.8, 0.9)]],
    "Stock": [["Stock-outs on critical spares, a week", "", 5, 1, "down", series(5, 0.6, false)], ["Stock value", "R m", 21, 18, "down", series(21, 0.3, false)]],
  },
  it: { "Systems": [["Core system uptime", "%", 99.1, 99.5, "up", series(99.1, 0.1)], ["Sites sending shift data by 08:00", "of 6", 4, 6, "up", [2, 2, 3, 3, 4, 4]]], "Security": [["Staff with multi-factor sign-in", "%", 71, 100, "up", series(71, 4)]] },
  legal: { "Compliance": [["Obligations met on time", "%", 91, 100, "up", series(91, 1.2)], ["Legal appointments filled", "of 29", 25, 29, "up", [18, 20, 21, 23, 24, 25]]], "Contracts": [["Contracts with owners and dates", "%", 88, 100, "up", series(88, 2)]] },
  esg: { "Environment": [["Diesel emissions per R m revenue", "t CO2e", 41, 38, "down", series(41, 0.6, false)], ["Rehabilitation on schedule", "%", 72, 90, "up", series(72, 3)]], "Social": [["Local procurement share", "%", 64, 70, "up", series(64, 1)], ["B-BBEE level", "", 2, 1, "down", [3, 3, 2, 2, 2, 2]]] },
};

// ─── Functions run by each division ──────────────────────────────────────────
const DIV = {
  k1: {
    production: { "Delivery": [["Tonnes moved", "kt", 2240, 2400, "up", series(2240, 30)], ["Tonnes vs plan", "%", 93, 100, "up", series(93, 0.8)]], "Productivity": [["Loads per hour", "", 5.6, 6.0, "up", series(5.6, 0.05)], ["Net utilisation", "%", 72, 75, "up", series(72, 0.5)]] },
    engineering: { "Fleet": [["Physical availability", "%", 85.4, 88, "up", series(85.4, 0.5)], ["MTBF, haul trucks", "h", 151, 170, "up", series(151, 2)]], "Maintenance": [["PM adherence", "%", 89, 95, "up", series(89, 1)]] },
    commercial: { "Customers": [["Revenue", "R m", 182, 188, "up", series(182, 2)], ["Order book", "months", 31, 36, "up", series(31, -0.3)]], "Delivery": [["SLAs met", "of 12", 10, 12, "up", [8, 9, 9, 10, 10, 10]]] },
    safety: { "Leading": [["Critical control checks done", "%", 94, 100, "up", series(94, 0.8)]], "Lagging": [["LTIFR", "", 0.32, 0.2, "down", series(0.32, 0.02, false)]] },
  },
  k2: {
    production: { "Delivery": [["Metres drilled", "m", 41200, 45000, "up", series(41200, 600)], ["Metres vs plan", "%", 92, 100, "up", series(92, 0.8)]], "Productivity": [["Metres per rig shift", "m", 118, 130, "up", series(118, 1.5)], ["Core recovery", "%", 96, 95, "up", series(96, 0.2)]] },
    engineering: { "Rigs": [["Rig availability", "%", 87, 90, "up", series(87, 0.4)], ["Rig downtime waiting for parts", "h", 64, 30, "down", series(64, 5, false)]], "Maintenance": [["Services done on time", "%", 91, 95, "up", series(91, 0.8)]] },
    commercial: { "Customers": [["Revenue", "R m", 46, 50, "up", series(46, 0.6)], ["Bids won, year to date", "of 9", 4, 5, "up", [1, 2, 2, 3, 3, 4]]], "Delivery": [["Samples to the lab on time", "%", 93, 98, "up", series(93, 0.8)]] },
    safety: { "Leading": [["Rig pre-start checks done", "%", 97, 100, "up", series(97, 0.4)]], "Lagging": [["LTIFR", "", 0.0, 0.2, "down", [0.4, 0.3, 0.2, 0, 0, 0]]] },
  },
  k3: {
    engineering: { "Plant": [["Crane and plant availability", "%", 92, 92, "up", series(92, 0.3)], ["Lifting equipment certified", "%", 100, 100, "up", [95, 96, 98, 100, 100, 100]]], "Maintenance": [["Breakdowns on site, a month", "", 3, 2, "down", series(3, 0.4, false)]] },
    commercial: { "Projects": [["Revenue", "R m", 61, 66, "up", series(61, 1)], ["Progress against programme", "%", 94, 100, "up", series(94, 0.7)], ["Earned value index", "", 0.96, 1.0, "up", series(0.96, 0.01)]], "Pipeline": [["Tenders submitted, a quarter", "", 6, 8, "up", [3, 4, 4, 5, 6, 6]]] },
    safety: { "Leading": [["Construction safety file current", "%", 100, 100, "up", [92, 95, 100, 100, 100, 100]]], "Lagging": [["LTIFR", "", 0.45, 0.2, "down", series(0.45, 0.03, false)]] },
  },
  k4: {
    production: { "Delivery": [["Tonnes delivered", "kt", 410, 440, "up", series(410, 6)], ["Loads delivered on time", "%", 91, 97, "up", series(91, 0.8)]], "Fleet use": [["Trips per truck a week", "", 5.2, 5.6, "up", series(5.2, 0.05)], ["Empty kilometres", "%", 38, 30, "down", series(38, 0.8, false)]] },
    commercial: { "Customers": [["Revenue", "R m", 72, 75, "up", series(72, 0.8)], ["Share from Karoo Ridge divisions", "%", 16, 20, "up", series(16, -0.3)]], "Delivery": [["Claims for short delivery", "", 2, 0, "down", series(2, 0.3, false)]] },
    safety: { "Leading": [["Drivers with fatigue checks", "%", 95, 100, "up", series(95, 0.6)]], "Lagging": [["Road incidents, a month", "", 1, 0, "down", [3, 2, 2, 1, 1, 1]]] },
  },
};
const ADDITIVE = new Set(["R m", "kt", "m", "h", ""]);
const share = (cats, f) => Object.fromEntries(Object.entries(cats).map(([c, list]) => [c, list.map((k) => (ADDITIVE.has(k[1]) && k[2] > 3 ? [k[0], k[1], +(k[2] * f).toFixed(1), +(k[3] * f).toFixed(1), k[4], k[5].map((v) => +(v * f).toFixed(1))] : k))]));

/** The KPI set for a function at a scope. sc is the header scope; fnModes says shared or per division. */
export function karooKpis(moduleId, sc, fnModes, fallback) {
  const shared = fnModes[moduleId] === "shared";
  if (shared) return sc.division ? share(GROUP[moduleId] || fallback, KAROO_DIVS[sc.division].share) : GROUP[moduleId] || fallback;
  if (sc.division) {
    const own = DIV[sc.division][moduleId];
    if (!own) return null;
    return sc.site ? share(own, 1 / KAROO_DIVS[sc.division].sites.length) : own;
  }
  // Group view of a function each division runs: one category per division (only those at a shared site).
  return Object.fromEntries(Object.entries(DIV).filter(([id, d]) => d[moduleId] && (!sc.siteDivs || sc.siteDivs.includes(id))).map(([id, d]) => [KAROO_DIVS[id].name, Object.values(d[moduleId]).flat().slice(0, 3)]));
}

/** Donuts for the report's mix card. */
export function karooMix(moduleId, sc) {
  if (!sc.division) {
    const rev = Object.entries(KAROO_DIVS).map(([, d]) => [d.short, d.revenue]);
    const map = {
      finance: [["Revenue by division", rev], ["Before and after eliminations", [["External revenue", 342.5], ["Work between divisions", intercoTotal]]]],
      production: [["Output by division (revenue)", rev.filter(([n]) => n !== "E&C")]],
      people: [["Head count by division", [["Mining", 560], ["Drilling", 140], ["E&C", 230], ["Logistics", 180], ["Group office", 30]]]],
      supply: [["Spend by division", [["Mining", 52], ["Drilling", 11], ["E&C", 16], ["Logistics", 17]]]],
    };
    return map[moduleId] || [["Revenue by division", rev]];
  }
  const d = KAROO_DIVS[sc.division];
  return d.sites.length > 1 ? [["By site", d.sites.map((st, i) => [st, i ? 38 : 62])]] : [["By site", [[d.sites[0], 100]]]];
}

// ─── Health ───────────────────────────────────────────────────────────────────
// [area, module, baseline, now] for the group; a division's scores move by its offset.
const HEALTH_BASE = [["Finance", "finance", 60, 68], ["Customer", "commercial", 66, 72], ["Production", "production", 58, 66], ["Fleet", "engineering", 56, 63], ["Supply", "supply", 55, 61], ["Safety", "safety", 74, 81], ["People", "people", 62, 67], ["ESG", "esg", 57, 63], ["Governance", "legal", 59, 66]];
const OFFSET = { k1: [0, 0], k2: [3, 4], k3: [-2, -3], k4: [1, 2] };
export function karooHealth(sc, cats) {
  const [ob, on] = sc.division ? OFFSET[sc.division] : [0, 0];
  const list = HEALTH_BASE.map(([area, module, b, n]) => {
    const tpl = cats.find((c) => c.area === area) || {};
    return { ...tpl, area, module, base: b + ob, now: n + on, why: `${area} at ${n + on} for ${sc.division ? KAROO_DIVS[sc.division].name : "Karoo Ridge Group"}, up ${n + on - b - ob} since the baseline.` };
  });
  const avg = (k) => Math.round(list.reduce((t, c) => t + c[k], 0) / list.length);
  return { cats: list, score: avg("now"), baseline: avg("base"), offset: avg("now") - 72 };
}
