/**
 * The header's Where options, built from Setup.
 *  - Ocean Blue (the sample contract miner) keeps its sites and contracts.
 *  - A group gets the group, each division and its sites, coloured by division.
 *  - Any other company gets its sites.
 * Every company also gets: sites shared by divisions, provinces and countries when there is more than one,
 * and each service across every site. Each scope carries a path into the asset register, which sample register
 * it reads (or null when the company has no sample data yet), and any filters (sites, service).
 */
import { SCOPES } from "./data";
import { useSetup } from "./setup";
import { DIV_COLORS } from "./sectorSetup";
import { REGISTERS, serviceOf } from "./drill";
import { tint } from "./ui";
import { sampleKey } from "./sample";
import { currencyOf } from "./sectorSetup";

const servicesOf = (reg) => [...new Set(REGISTERS[reg].rows.map((r) => serviceOf(r[reg === "karoo" ? 2 : 1])))].filter((x) => x !== "Other");

export function useScopes() {
  const { divisions, structure, siteInfo } = useSetup();
  const isOB = divisions.length === 1 && divisions[0].id === "d1";
  const isKaroo = divisions.length > 1 && divisions.every((d) => d.name.startsWith("Karoo Ridge"));
  const register = isOB ? "ob" : isKaroo ? "karoo" : sampleKey(divisions);
  let out;
  if (isOB) out = SCOPES.map((s) => ({ ...s, register }));
  else {
    const groupName = isKaroo ? "Karoo Ridge Group" : divisions.length > 1 ? "The group" : divisions[0]?.name || "The company";
    out = [{ id: "all", label: `${groupName}: ${divisions.length > 1 ? "all divisions" : "all sites"}`, path: [], color: "#5D4037", register }];
    if (divisions.length > 1 || structure === "group") {
      divisions.forEach((d, i) => {
        const c = DIV_COLORS[i % DIV_COLORS.length];
        out.push({ id: `div:${d.id}`, label: d.name, path: [d.name], color: c, register, division: d.id });
        d.sites.forEach((st, j) => out.push({ id: `site:${d.id}:${j}`, label: `${d.name}: ${st}`, short: st, path: [d.name, st], color: tint(c, "CC"), register, division: d.id, site: true }));
      });
    } else {
      (divisions[0]?.sites || []).forEach((st, j) => out.push({ id: `site:${j}`, label: st, path: [st], color: DIV_COLORS[j % DIV_COLORS.length], register, sites: [st] }));
    }
  }
  const allSites = [...new Set(divisions.flatMap((d) => d.sites))];
  // Sites several divisions work at.
  const bySite = {};
  divisions.forEach((d) => d.sites.forEach((st) => { (bySite[st] = bySite[st] || []).push(d); }));
  Object.entries(bySite).filter(([, ds]) => ds.length > 1).forEach(([st, ds]) => out.push({ id: `shared:${st}`, label: `${st}, shared by ${ds.map((d) => d.name.replace(/^Karoo Ridge /, "")).join(" and ")}`, path: [], color: "#37474F", register, siteAcross: st, siteDivs: ds.map((d) => d.id), kind: "shared" }));
  // Provinces and countries, when the sites span more than one.
  ["country", "region"].forEach((key) => {
    const groups = {};
    allSites.forEach((st) => { const v = siteInfo[st]?.[key]; if (v) (groups[v] = groups[v] || []).push(st); });
    const useful = Object.keys(groups).length > 1 && (key === "country" || Object.values(groups).some((g) => g.length > 1));
    if (useful) Object.entries(groups).forEach(([v, sts]) => { const cur = key === "country" ? currencyOf(siteInfo[sts[0]]) : null; out.push({ id: `${key}:${v}`, label: `${v} (${sts.length} site${sts.length > 1 ? "s" : ""}${cur && cur !== "ZAR" ? `, ${cur}` : ""})`, path: [], color: key === "country" ? "#4E342E" : "#6D4C41", register, sites: sts, kind: key, currency: cur }); });
  });
  // Each service across every site.
  const services = register === "ob" || register === "karoo" ? servicesOf(register) : [...new Set(divisions.flatMap((d) => (d.contracts || []).flatMap((c) => c.services)))];
  if (services.length > 1) services.forEach((sv) => out.push({ id: `svc:${sv}`, label: `${sv}, every site`, path: [], color: "#455A64", register, service: sv, kind: "service" }));
  return out;
}
