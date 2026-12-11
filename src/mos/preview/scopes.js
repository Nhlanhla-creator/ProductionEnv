/**
 * The header's Where options, built from Setup. A single company keeps its sites and contracts; a group gets
 * the group, each division, and each division's sites, coloured by division. Each scope carries a path into the
 * asset register and which sample register it reads.
 */
import { SCOPES } from "./data";
import { useSetup } from "./setup";
import { DIV_COLORS } from "./sectorSetup";
import { tint } from "./ui";

export function useScopes() {
  const { divisions, structure } = useSetup();
  if (structure !== "group" || divisions.length < 2) return SCOPES.map((s) => ({ ...s, register: "ob" }));
  const register = divisions.every((d) => d.name.startsWith("KELE")) ? "kele" : null;
  const groupName = register === "kele" ? "KELE Group" : "The group";
  const out = [{ id: "all", label: `${groupName}: all divisions`, path: [], color: "#5D4037", register }];
  divisions.forEach((d, i) => {
    const c = DIV_COLORS[i % DIV_COLORS.length];
    out.push({ id: `div:${d.id}`, label: d.name, path: [d.name], color: c, register, division: d.id });
    d.sites.forEach((st, j) => out.push({ id: `site:${d.id}:${j}`, label: `${d.name}: ${st}`, short: st, path: [d.name, st], color: tint(c, "CC"), register, division: d.id, site: true }));
  });
  return out;
}
