/**
 * The header's Where options, built from Setup. A single company keeps its sites and contracts; a group gets
 * the group, each division, and each division's sites, coloured by division. Each scope carries a path into the
 * asset register and which sample register it reads.
 */
import { SCOPES } from "./data";
import { useSetup } from "./setup";
import { DIV_COLORS } from "./sectorSetup";
import { REGISTERS, serviceOf } from "./drill";
import { tint } from "./ui";

export function useScopes() {
  const { divisions, structure } = useSetup();
  const servicesOf = (reg) => [...new Set(REGISTERS[reg].rows.map((r) => serviceOf(r[reg === "kele" ? 2 : 1])))].filter((x) => x !== "Other");
  if (structure !== "group" || divisions.length < 2) {
    return [...SCOPES.map((s) => ({ ...s, register: "ob" })), ...servicesOf("ob").map((sv) => ({ id: `svc:${sv}`, label: `${sv}, every site`, path: [], color: "#455A64", register: "ob", service: sv, kind: "service" }))];
  }
  const register = divisions.every((d) => d.name.startsWith("KELE")) ? "kele" : null;
  const groupName = register === "kele" ? "KELE Group" : "The group";
  const out = [{ id: "all", label: `${groupName}: all divisions`, path: [], color: "#5D4037", register }];
  divisions.forEach((d, i) => {
    const c = DIV_COLORS[i % DIV_COLORS.length];
    out.push({ id: `div:${d.id}`, label: d.name, path: [d.name], color: c, register, division: d.id });
    d.sites.forEach((st, j) => out.push({ id: `site:${d.id}:${j}`, label: `${d.name}: ${st}`, short: st, path: [d.name, st], color: tint(c, "CC"), register, division: d.id, site: true }));
  });
  // A site several divisions work at, seen across all of them.
  const bySite = {};
  divisions.forEach((d) => d.sites.forEach((st) => { (bySite[st] = bySite[st] || []).push(d); }));
  Object.entries(bySite).filter(([, ds]) => ds.length > 1).forEach(([st, ds]) => out.push({ id: `shared:${st}`, label: `${st}, shared by ${ds.map((d) => d.name.replace(/^KELE /, "")).join(" and ")}`, path: [], color: "#37474F", register, siteAcross: st, siteDivs: ds.map((d) => d.id), kind: "shared" }));
  if (register) servicesOf(register).forEach((sv) => out.push({ id: `svc:${sv}`, label: `${sv}, every division and site`, path: [], color: "#455A64", register, service: sv, kind: "service" }));
  return out;
}
