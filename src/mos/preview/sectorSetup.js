/**
 * Sector setup: a company is one or more divisions, and each division picks its own sector and then works down
 * the sector's levels (for mining: operating conditions, commodities, value-chain stages, services, equipment
 * groups). Each level is a dynamic list that depends on the choices above it, and most allow several choices.
 * Legal appointments follow from what each division does and where it operates. Sample data.
 */
import React, { useState } from "react";
import { Plus, X, Building2, ChevronDown, ChevronRight, Sparkles, UserCheck } from "lucide-react";
import { T, Card, Pill, Banner, tint, PALETTE as P, th, td } from "./ui";
import { useSession } from "./session";

const pick = (map, keys) => [...new Set(keys.flatMap((k) => map[k] || []))];

// ─── Sector library ───────────────────────────────────────────────────────────
// status: full | preview | soon. Each level: id, label, multi, options(sel) returning the list to choose from.
const M_COMMODITY = { "Open cast": ["Coal", "Iron ore", "Manganese", "Chrome", "Copper", "Diamonds", "Gold", "PGMs", "Vanadium"], Underground: ["Gold", "PGMs", "Coal", "Chrome", "Copper", "Diamonds", "Manganese"], Quarry: ["Aggregates", "Limestone", "Dimension stone"], Alluvial: ["Diamonds", "Gold", "Heavy minerals", "Sand"], "Tailings retreatment": ["Gold", "PGMs", "Chrome", "Coal discards"] };
const M_SERVICES = {
  Exploration: ["Core drilling", "Reverse circulation drilling", "Geological services", "Surveying"],
  "Mine development": ["Shaft sinking", "Box-cut and ramps", "Haul road construction", "Development drilling"],
  "Mining (extraction)": ["Production drilling", "Blasting", "Load and haul", "Overburden removal", "Dozing and grading", "Water management", "Stoping", "Mucking", "Roof and support installation", "Ventilation"],
  "Processing and beneficiation": ["Crushing and screening", "Wash plant", "Concentrator", "Smelting"],
  "Logistics and export": ["Road haulage", "Rail loading", "Stockpile management", "Weighbridge"],
  "Rehabilitation and closure": ["Backfilling", "Topsoil and shaping", "Revegetation", "Water treatment"],
  "Technical support services": ["Haul road construction and maintenance", "Dust suppression", "Water management and pumping", "Equipment wash bays", "Fuel supply and management", "Lubricants management", "Tyre management", "Shutdowns and planned maintenance", "Electrical and instrumentation", "Plant and equipment hire", "Project management", "Technical consulting (engineering, geology, mine planning)", "Surveying and drone mapping", "Laboratory and assay", "Environmental monitoring", "IT and OT support", "Warehouse and stores management"],
  "Non-technical support services": ["Clinic and occupational health", "Security", "Business consulting (HR, finance, legal, B-BBEE)", "Training and skills development", "Procurement services", "Cleaning and hygiene", "Catering and canteens", "Camp and accommodation", "Laundry", "Personnel transport", "Labour hire", "Waste management and recycling", "Landscaping and grounds"],
};
const UG_ONLY = ["Stoping", "Mucking", "Roof and support installation", "Ventilation", "Shaft sinking"];
const SURFACE_ONLY = ["Load and haul", "Overburden removal", "Dozing and grading", "Box-cut and ramps"];
const M_EQUIP = {
  "Production drilling": ["Drill rigs", "Compressors"], "Core drilling": ["Core drill rigs", "Support vehicles"], "Reverse circulation drilling": ["RC drill rigs", "Compressors"], "Development drilling": ["Drill rigs"],
  Blasting: ["Explosives trucks", "Charging units"], "Load and haul": ["Haul trucks", "Excavators", "Front-end loaders"], "Overburden removal": ["Haul trucks", "Excavators", "Dozers"],
  "Dozing and grading": ["Dozers", "Graders"], "Water management": ["Water bowsers", "Pumps"], "Haul road construction": ["Graders", "Rollers", "Water bowsers"],
  Stoping: ["Rock drills", "Scraper winches"], Mucking: ["LHDs", "Underground trucks"], "Roof and support installation": ["Roof bolters"], Ventilation: ["Fans"], "Shaft sinking": ["Winders", "Sinking stages"],
  "Crushing and screening": ["Mobile crushers", "Screens"], "Wash plant": ["Plant"], "Road haulage": ["Side tippers", "Interlinks"], "Rail loading": ["Front-end loaders"], "Stockpile management": ["Front-end loaders", "Dozers"],
  Backfilling: ["Haul trucks", "Dozers"], "Topsoil and shaping": ["Dozers", "Graders"],
  "Haul road construction and maintenance": ["Graders", "Rollers", "Water bowsers"], "Dust suppression": ["Water bowsers", "Dust suppression units"], "Water management and pumping": ["Pumps", "Pipelines"],
  "Electrical and instrumentation": ["Cherry pickers", "Test equipment"], "Surveying and drone mapping": ["Drones", "GNSS survey kits"], "Laboratory and assay": ["Lab equipment"], "IT and OT support": ["Network equipment"], "Warehouse and stores management": ["Forklifts", "Racking", "Stores system"],
  "Clinic and occupational health": ["Clinic equipment", "Ambulances"], "Catering and canteens": ["Kitchens"], "Camp and accommodation": ["Accommodation units"], "Laundry": ["Laundry machines"], "Waste management and recycling": ["Skip trucks", "Compactors"], "Landscaping and grounds": ["Mowers", "Tractors"],
  "Equipment wash bays": ["Wash bays", "High-pressure washers", "Water recycling plant"], "Fuel supply and management": ["Fuel bowsers", "Fuel tanks", "Dispensing units", "Fuel management system"],
  "Lubricants management": ["Lube trucks", "Lube bays"], "Shutdowns and planned maintenance": ["Cranes", "Scaffolding", "Welding plant", "Specialised tooling"], "Tyre management": ["Tyre handlers", "Service trucks"],
  "Plant and equipment hire": ["Hire fleet"], "Personnel transport": ["Buses", "Personnel carriers"], "Camp and catering": ["Kitchens"], "Security": ["Patrol vehicles"], "Environmental monitoring": ["Monitoring stations"],
};
const C_SERV = { "Civil works": ["Earthworks", "Concrete works", "Pipelines", "Drainage"], Roads: ["Earthworks", "Layer works", "Asphalt", "Road markings"], Buildings: ["Concrete works", "Structural steel", "Building finishes"], "Mining infrastructure": ["Earthworks", "Structural steel", "Mechanical installation", "Plant maintenance", "Electrical installation"], Energy: ["Electrical installation", "Structural steel", "Civil works for solar"] };
const C_EQUIP = { Earthworks: ["Excavators", "ADTs", "Dozers", "Graders"], "Layer works": ["Graders", "Rollers", "Water bowsers"], Asphalt: ["Pavers", "Rollers"], "Concrete works": ["Concrete mixers", "Concrete pumps"], "Structural steel": ["Cranes", "Welding plant"], "Mechanical installation": ["Cranes", "Telehandlers"], "Plant maintenance": ["Service trucks", "Welding plant"], "Electrical installation": ["Cherry pickers"], Pipelines: ["Excavators", "Pipe layers"], Drainage: ["TLBs"], "Civil works for solar": ["Pile drivers", "TLBs"], "Building finishes": ["Scaffolding"], "Road markings": ["Marking machines"] };
const L_CARGO = { "Road freight": ["Bulk minerals", "Containers", "Fuel and chemicals", "Abnormal loads", "General freight"], Rail: ["Bulk minerals", "Containers"], "Port and terminal": ["Bulk minerals", "Containers"], Warehousing: ["General freight", "Spares and consumables"] };
const L_SERV = { "Bulk minerals": ["Bulk haulage", "Cross-border haulage", "Stockpile loading"], Containers: ["Container haulage", "Depot handling"], "Fuel and chemicals": ["Tanker haulage (dangerous goods)"], "Abnormal loads": ["Abnormal load transport", "Escort services"], "General freight": ["Distribution", "Cross-border haulage"], "Spares and consumables": ["Warehousing", "Inventory management"] };
const L_EQUIP = { "Bulk haulage": ["Side tippers", "Interlinks"], "Cross-border haulage": ["Interlinks", "Tautliners"], "Stockpile loading": ["Front-end loaders"], "Container haulage": ["Skeletal trailers"], "Depot handling": ["Reach stackers", "Forklifts"], "Tanker haulage (dangerous goods)": ["Fuel tankers"], "Abnormal load transport": ["Lowbeds", "Prime movers"], "Escort services": ["Escort vehicles"], Distribution: ["Rigid trucks"], Warehousing: ["Forklifts"], "Inventory management": ["Forklifts"] };

// Fuel and energy services to mines and industry (for example a fuel supplier that also runs the client's fuel farm).
const E_SERV = { Diesel: ["Fuel supply and management", "Bulk fuel delivery", "Fuel farm build and operate", "Fuel quality testing", "Fuel loss control"], Lubricants: ["Lubricants management", "Oil analysis"], "Solar and storage": ["Solar PV and batteries, operate and maintain"], Generators: ["Generator hire and maintenance"] };
const E_EQUIP = { "Fuel supply and management": ["Fuel bowsers", "Dispensing units", "Fuel management system"], "Bulk fuel delivery": ["Fuel tankers"], "Fuel farm build and operate": ["Fuel tanks", "Dispensing units"], "Fuel quality testing": ["Test kits"], "Fuel loss control": ["Fuel management system", "Tank probes"], "Lubricants management": ["Lube trucks"], "Oil analysis": ["Test kits"], "Solar PV and batteries, operate and maintain": ["Inverters", "Battery banks"], "Generator hire and maintenance": ["Generators"] };
export const SECTOR_LIBRARY = {
  mining: { name: "Mining and minerals", status: "full", levels: [
    { id: "conditions", label: "Operating conditions", multi: true, hint: "Where your customers mine. Optional for support services", options: () => Object.keys(M_COMMODITY) },
    { id: "commodities", label: "Commodities", multi: true, hint: "Optional for support services", options: (s) => pick(M_COMMODITY, (s.conditions || []).length ? s.conditions : Object.keys(M_COMMODITY)) },
    { id: "stages", label: "Value-chain stages", multi: true, whole: "The entire value chain", options: () => Object.keys(M_SERVICES), hint: "Choosing a service below adds its stage" },
    { id: "services", label: "Services you can offer", multi: true, stageKey: "stages",
      groups: (s) => { const ug = (s.conditions || []).includes("Underground"), surf = !(s.conditions || []).length || (s.conditions || []).some((c) => c !== "Underground"); return Object.fromEntries(Object.entries(M_SERVICES).map(([st, list]) => [st, list.filter((x) => (ug || !UG_ONLY.includes(x)) && (surf || !SURFACE_ONLY.includes(x)))])); },
      options: (s) => Object.values(SECTOR_LIBRARY.mining.levels[3].groups(s)).flat() },
    { id: "equipment", label: "Equipment groups", multi: true, options: (s) => pick(M_EQUIP, s.services || []) },
  ] },
  construction: { name: "Construction and engineering", status: "preview", levels: [
    { id: "types", label: "Type of work", multi: true, options: () => Object.keys(C_SERV) },
    { id: "services", label: "Services", multi: true, options: (s) => pick(C_SERV, s.types || []) },
    { id: "equipment", label: "Equipment groups", multi: true, options: (s) => pick(C_EQUIP, s.services || []) },
  ] },
  logistics: { name: "Logistics and transport", status: "preview", levels: [
    { id: "modes", label: "Modes", multi: true, options: () => Object.keys(L_CARGO) },
    { id: "cargo", label: "Cargo", multi: true, options: (s) => pick(L_CARGO, s.modes || []) },
    { id: "services", label: "Services", multi: true, options: (s) => pick(L_SERV, s.cargo || []) },
    { id: "equipment", label: "Equipment groups", multi: true, options: (s) => pick(L_EQUIP, s.services || []) },
  ] },
  agriculture: { name: "Agriculture", status: "preview", levels: [
    { id: "types", label: "Farming type", multi: true, options: () => ["Field crops", "Fruit", "Livestock", "Forestry"] },
    { id: "equipment", label: "Equipment groups", multi: true, options: () => ["Tractors", "Harvesters", "Sprayers", "Irrigation pumps", "Bakkies"] },
  ] },
  manufacturing: { name: "Manufacturing", status: "preview", levels: [
    { id: "types", label: "What you make", multi: true, options: () => ["Metal products", "Food and beverage", "Plastics", "Chemicals"] },
    { id: "equipment", label: "Equipment groups", multi: true, options: () => ["Production lines", "Presses", "CNC machines", "Packing machines", "Forklifts"] },
  ] },
  energy: { name: "Energy and fuel services", status: "preview", levels: [
    { id: "products", label: "Products", multi: true, options: () => Object.keys(E_SERV) },
    { id: "services", label: "Services", multi: true, options: (s) => pick(E_SERV, s.products || []) },
    { id: "equipment", label: "Equipment groups", multi: true, options: (s) => pick(E_EQUIP, s.services || []) },
  ] },
  oilgas: { name: "Oil and gas", status: "soon" }, water: { name: "Water and waste", status: "soon" },
  forestry: { name: "Forestry and timber", status: "soon" }, telecoms: { name: "Telecoms infrastructure", status: "soon" },
};
export const ROLES_IN_CHAIN = ["Contractor to the owner", "Owner and operator", "Service provider", "Supplier"];

// Whose site each one is. On a client's mine the client makes the mine's statutory appointments; we appoint ours under them.
export const SITE_INFO = {
  "Mine to rail siding route": { owner: "customer", client: "Mine", region: "Limpopo", country: "South Africa" },
  "Mine processing plant, Limpopo": { owner: "customer", client: "Mine", region: "Limpopo", country: "South Africa" }, "Aggregates quarry, Gauteng": { owner: "customer", client: "Quarry owner", region: "Gauteng", country: "South Africa" },
  "District road upgrade, Emalahleni": { owner: "customer", client: "Municipality", region: "Mpumalanga", country: "South Africa" }, "Mine access road, Middelburg": { owner: "customer", client: "Coal mine", region: "Mpumalanga", country: "South Africa" }, "Plant yard, Witbank": { owner: "customer", client: "Plant owner", region: "Mpumalanga", country: "South Africa" },
  "Pit 2, Mpumalanga": { owner: "customer", client: "Inyanga Coal", region: "Mpumalanga", country: "South Africa" }, "Pit 5, Limpopo": { owner: "customer", client: "Sable Coal", region: "Limpopo", country: "South Africa" },
  "Mine site A": { owner: "customer", client: "Customer A", region: "Mpumalanga", country: "South Africa" }, "Mine site B": { owner: "customer", client: "Customer B", region: "Limpopo", country: "South Africa" }, "Exploration camp": { owner: "customer", client: "Customer C", region: "North West", country: "South Africa" },
  "Plant upgrade project": { owner: "customer", client: "Customer A", region: "Mpumalanga", country: "South Africa" }, "Depot, Witbank": { owner: "ours", client: "", region: "Mpumalanga", country: "South Africa" },
  // Wash bay operator: one contract on one site.
  "Leeuwfontein Colliery": { owner: "customer", client: "Leeuwfontein Coal", region: "Mpumalanga", country: "South Africa" },
  // Shutdown specialist: many short contracts at clients' plants.
  "Secunda smelter": { owner: "customer", client: "Customer E", region: "Mpumalanga", country: "South Africa" }, "Rustenburg concentrator": { owner: "customer", client: "Customer F", region: "North West", country: "South Africa" }, "Kathu sinter plant": { owner: "customer", client: "Customer G", region: "Northern Cape", country: "South Africa" },
  // Fuel services: many clients, provinces and countries.
  "Mogalakwena": { owner: "customer", client: "Customer H", region: "Limpopo", country: "South Africa" }, "Sishen": { owner: "customer", client: "Customer G", region: "Northern Cape", country: "South Africa" },
  "Kolwezi": { owner: "customer", client: "Customer J", region: "Lualaba", country: "DR Congo" }, "Jwaneng": { owner: "customer", client: "Customer K", region: "Southern", country: "Botswana" }, "Fuel depot, Polokwane": { owner: "ours", client: "", region: "Limpopo", country: "South Africa" },
};

// Each country's currency (sample rates, rand per unit) and the local laws that stand in for South Africa's.
// A starting list to check with a local legal adviser; anything not mapped is flagged to find.
export const COUNTRIES = {
  "South Africa": { cur: "ZAR", sym: "R", zar: 1, laws: {} },
  Botswana: { cur: "BWP", sym: "P", zar: 1.33, laws: { "Mine Health and Safety Act": "Mines, Quarries, Works and Machinery Act", "Occupational Health and Safety Act": "Factories Act", "Explosives Act": "Explosives Act", "Protection of Personal Information Act": "Data Protection Act, 2018", "National Road Traffic Act": "Road Traffic Act", "Petroleum Products Act": "Botswana Energy Regulatory Authority Act, 2016", "National Water Act": "Water Act, 2018", "Private Security Industry Regulation Act": "Control of Security Guard Services Act", "Construction Regulations": "Factories Act" } },
  "DR Congo": { cur: "USD", sym: "US$", zar: 18.2, laws: { "Mine Health and Safety Act": "Mining Code, 2018 and Mining Regulations", "Occupational Health and Safety Act": "Labour Code", "Explosives Act": "Mining Regulations (explosives)", "Protection of Personal Information Act": "Digital Code, 2023", "National Road Traffic Act": "Road traffic law", "Petroleum Products Act": "Hydrocarbons Law, 2015", "National Water Act": "Water Law, 2015" } },
  Zambia: { cur: "ZMW", sym: "K", zar: 0.68, laws: { "Mine Health and Safety Act": "Mines and Minerals Development Act, 2015", "Occupational Health and Safety Act": "Occupational Health and Safety Act, 2010", "Protection of Personal Information Act": "Data Protection Act, 2021", "National Road Traffic Act": "Road Traffic Act, 2002", "Petroleum Products Act": "Energy Regulation Act, 2019", "National Water Act": "Water Resources Management Act, 2011" } },
  Namibia: { cur: "NAD", sym: "N$", zar: 1, laws: { "Mine Health and Safety Act": "Minerals (Prospecting and Mining) Act, 1992 and mine health and safety regulations", "Occupational Health and Safety Act": "Labour Act, 2007 (health and safety regulations)", "National Road Traffic Act": "Road Traffic and Transport Act, 1999", "Petroleum Products Act": "Petroleum Products and Energy Act, 1990", "National Water Act": "Water Resources Management Act, 2013" } },
  Zimbabwe: { cur: "USD", sym: "US$", zar: 18.2, laws: { "Mine Health and Safety Act": "Mines and Minerals Act and Mining (Health and Safety) Regulations", "Occupational Health and Safety Act": "Labour Act and NSSA safety regulations", "Protection of Personal Information Act": "Cyber and Data Protection Act, 2021", "National Road Traffic Act": "Road Traffic Act", "Petroleum Products Act": "Petroleum Act" } },
};
export const CURRENCIES = [...new Set(Object.values(COUNTRIES).map((c) => c.cur))];
const zarPer = (cur) => Object.values(COUNTRIES).find((c) => c.cur === cur)?.zar || 1;
/** Sample conversion rate: units of `to` for one unit of `from`. */
export const fxRate = (from, to) => +(zarPer(from) / zarPer(to)).toFixed(2);
export const currencyOf = (info) => (info && (info.currency || COUNTRIES[info.country]?.cur)) || "ZAR";
/** The law that applies in a country, part by part. */
export function lawFor(law, country) {
  const c = COUNTRIES[country];
  if (!country || country === "South Africa") return law;
  return law.split("; ").map((part) => {
    const key = Object.keys(c?.laws || {}).find((k) => part.startsWith(k));
    return key ? c.laws[key] : `${part}: find the ${country} equivalent`;
  }).filter((x, i, a) => a.indexOf(x) === i).join("; ");
}

export function SitesCard({ divisions, siteInfo, setSiteInfo, reportCur = "ZAR", setReportCur }) {
  const sites = {};
  divisions.forEach((d, i) => d.sites.forEach((st) => { (sites[st] = sites[st] || []).push([d, i]); }));
  const set = (st, patch) => setSiteInfo({ ...siteInfo, [st]: { ...(siteInfo[st] || { owner: "ours", client: "" }), ...patch } });
  return (
    <Card title="Sites, who works there and whose site it is" aside="A site several divisions share is set up once">
      <datalist id="mos-countries">{Object.keys(COUNTRIES).map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="mos-customers">{[...new Set([...Object.values(siteInfo).map((x) => x && x.client), ...divisions.flatMap((d) => (d.contracts || []).map((c) => c.client))].filter(Boolean))].map((c) => <option key={c} value={c} />)}</datalist>
      {setReportCur && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10, fontSize: 13, color: T.body }}>
        <label htmlFor="mos-report-cur" style={{ fontWeight: 700, color: T.ink }}>Report in</label>
        <select id="mos-report-cur" value={reportCur} onChange={(e) => setReportCur(e.target.value)} style={sel}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
        <span style={{ fontSize: 12, color: T.muted }}>Each site keeps its own currency; group figures are converted to this one at the month's average rate.</span>
      </div>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Site", "Divisions working there", "Province or region", "Country", "Currency", "Whose site", "Customer"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{Object.entries(sites).map(([st, ds]) => {
            const info = siteInfo[st] || { owner: "ours", client: "" };
            return (
              <tr key={st}>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{st}{ds.length > 1 && <div style={{ fontSize: 11, color: P.petrol, fontWeight: 700 }}>Shared by {ds.length} divisions</div>}</td>
                <td style={td}><div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{ds.map(([d, i]) => <Pill key={d.id} color="#fff" bg={DIV_COLORS[i % DIV_COLORS.length]}>{d.name.replace(/^Karoo Ridge /, "")}</Pill>)}</div></td>
                <td style={td}><input aria-label={`Province or region of ${st}`} value={info.region || ""} onChange={(e) => set(st, { region: e.target.value })} style={{ ...sel, width: 120 }} /></td>
                <td style={td}><input list="mos-countries" aria-label={`Country of ${st}`} value={info.country || ""} onChange={(e) => set(st, { country: e.target.value, currency: undefined })} style={{ ...sel, width: 110 }} /></td>
                <td style={td}><select aria-label={`Currency at ${st}`} value={currencyOf(info)} onChange={(e) => set(st, { currency: e.target.value })} style={sel}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></td>
                <td style={td}><select aria-label={`Whose site is ${st}`} value={info.owner} onChange={(e) => set(st, { owner: e.target.value })} style={sel}><option value="ours">Ours</option><option value="customer">A customer's site</option></select></td>
                <td style={td}>{info.owner === "customer" ? <input list="mos-customers" aria-label={`Customer at ${st}`} value={info.client} onChange={(e) => set(st, { client: e.target.value })} style={{ ...sel, width: 150 }} /> : <span style={{ fontSize: 12, color: T.muted }}>–</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>A shared site appears once in the Where selector under "Sites shared between divisions", so you can see everyone working there together. Sites in more than one province or country can also be viewed by province and by country. On a customer's site, the customer makes the mine's own legal appointments and you appoint yours under them.</div>
    </Card>
  );
}

export const OCEAN_BLUE = [
  { id: "d1", name: "Contract mining", sector: "mining", role: "Contractor to the owner", sites: ["Pit 2, Mpumalanga", "Pit 5, Limpopo"], contracts: [
    { id: "c1", name: "Inyanga load and haul", client: "Inyanga Coal", site: "Pit 2, Mpumalanga", services: ["Load and haul", "Overburden removal"] },
    { id: "c2", name: "Inyanga drill and blast", client: "Inyanga Coal", site: "Pit 2, Mpumalanga", services: ["Production drilling", "Blasting"] },
    { id: "c3", name: "Sable overburden trial", client: "Sable Coal", site: "Pit 5, Limpopo", services: ["Overburden removal"] },
  ], sel: { conditions: ["Open cast"], commodities: ["Coal"], stages: ["Mining (extraction)"], services: ["Production drilling", "Blasting", "Load and haul", "Overburden removal"], equipment: ["Drill rigs", "Compressors", "Explosives trucks", "Charging units", "Haul trucks", "Excavators", "Front-end loaders", "Dozers"] } },
];
export const WASHBAY = [
  { id: "w1", name: "Wash bay services", sector: "mining", role: "Service provider", sites: ["Leeuwfontein Colliery"], contracts: [
    { id: "c1", name: "Leeuwfontein wash bays", client: "Leeuwfontein Coal", site: "Leeuwfontein Colliery", type: "Fixed term", when: "Mar 2025 to Feb 2028", services: ["Equipment wash bays"] },
  ], sel: { conditions: ["Open cast"], commodities: ["Coal"], stages: ["Technical support services"], services: ["Equipment wash bays"], equipment: ["Wash bays", "High-pressure washers", "Water recycling plant"] } },
];
export const SHUTDOWNS = [
  { id: "s1", name: "Shutdown services", sector: "mining", role: "Service provider", sites: ["Secunda smelter", "Rustenburg concentrator", "Kathu sinter plant"], contracts: [
    { id: "c1", name: "Furnace 3 reline", client: "Customer E", site: "Secunda smelter", type: "Project or shutdown", when: "3 to 21 Feb 2027", services: ["Shutdowns and planned maintenance"] },
    { id: "c2", name: "Mill shutdown", client: "Customer F", site: "Rustenburg concentrator", type: "Project or shutdown", when: "14 to 20 Mar 2027", services: ["Shutdowns and planned maintenance"] },
    { id: "c3", name: "Annual sinter plant shutdown", client: "Customer G", site: "Kathu sinter plant", type: "Project or shutdown", when: "May 2027", services: ["Shutdowns and planned maintenance", "Plant and equipment hire"] },
    { id: "c5", name: "Kiln 2 shutdown", client: "Customer E", site: "Secunda smelter", type: "Project or shutdown", when: "9 to 22 Nov 2026", services: ["Shutdowns and planned maintenance"] },
    { id: "c4", name: "Standby call-out", client: "Customer F", site: "Rustenburg concentrator", type: "Call-off", when: "All year", services: ["Shutdowns and planned maintenance"] },
  ], sel: { conditions: ["Open cast", "Underground"], commodities: ["PGMs", "Iron ore", "Chrome"], stages: ["Processing and beneficiation", "Technical support services"], services: ["Shutdowns and planned maintenance", "Plant and equipment hire"], equipment: ["Cranes", "Scaffolding", "Welding plant", "Specialised tooling", "Hire fleet"] } },
];
export const FUELSERV = [
  { id: "f1", name: "Fuel supply and management", sector: "energy", role: "Supplier", sites: ["Fuel depot, Polokwane", "Mogalakwena", "Sishen", "Kolwezi", "Jwaneng"], contracts: [
    { id: "c1", name: "Mogalakwena fuel management", client: "Customer H", site: "Mogalakwena", type: "Fixed term", when: "2024 to 2029", services: ["Fuel supply and management", "Lubricants management"] },
    { id: "c2", name: "Sishen diesel supply", client: "Customer G", site: "Sishen", type: "Fixed term", when: "2025 to 2028", services: ["Fuel supply and management"] },
    { id: "c3", name: "Kolwezi fuel farm", client: "Customer J", site: "Kolwezi", type: "Fixed term", when: "2026 to 2031", services: ["Fuel supply and management", "Fuel farm build and operate"] },
    { id: "c4", name: "Jwaneng diesel and lubes", client: "Customer K", site: "Jwaneng", type: "Fixed term", when: "2025 to 2027", services: ["Fuel supply and management", "Lubricants management"] },
  ], sel: { products: ["Diesel", "Lubricants"], services: ["Fuel supply and management", "Fuel farm build and operate", "Lubricants management"], equipment: ["Fuel bowsers", "Fuel tanks", "Dispensing units", "Fuel management system", "Lube trucks"] } },
];

export const SITESERV = [
  { id: "n1", name: "Site services", sector: "mining", role: "Service provider", sites: ["Leeuwfontein Colliery", "Mogalakwena", "Sishen"], contracts: [
    { id: "c1", name: "Leeuwfontein clinic and security", client: "Leeuwfontein Coal", site: "Leeuwfontein Colliery", type: "Fixed term", when: "2025 to 2028", services: ["Clinic and occupational health", "Security"] },
    { id: "c2", name: "Mogalakwena canteens and cleaning", client: "Customer H", site: "Mogalakwena", type: "Fixed term", when: "2026 to 2029", services: ["Catering and canteens", "Cleaning and hygiene"] },
    { id: "c3", name: "Sishen HR and B-BBEE advisory", client: "Customer G", site: "Sishen", type: "Call-off", when: "As needed", services: ["Business consulting (HR, finance, legal, B-BBEE)"] },
  ], sel: { conditions: [], commodities: ["Coal", "PGMs", "Iron ore"], stages: ["Non-technical support services"], services: ["Clinic and occupational health", "Security", "Catering and canteens", "Cleaning and hygiene", "Business consulting (HR, finance, legal, B-BBEE)"], equipment: ["Clinic equipment", "Ambulances", "Kitchens", "Patrol vehicles"] } },
];

export const CIVILS = [
  { id: "e1", name: "Earthworks and civils", sector: "construction", role: "Contractor to the owner", sites: ["District road upgrade, Emalahleni", "Mine access road, Middelburg", "Plant yard, Witbank"], contracts: [
    { id: "c1", name: "Road upgrade, phase 2", client: "Municipality", site: "District road upgrade, Emalahleni", type: "Project or shutdown", when: "Aug 2026 to Sep 2027", services: ["Earthworks", "Layer works"] },
    { id: "c2", name: "Mine access road", client: "Coal mine", site: "Mine access road, Middelburg", type: "Project or shutdown", when: "Oct 2026 to May 2027", services: ["Earthworks", "Layer works", "Drainage"] },
    { id: "c3", name: "Plant yard terraces", client: "Plant owner", site: "Plant yard, Witbank", type: "Project or shutdown", when: "Nov 2026 to Mar 2027", services: ["Earthworks", "Drainage"] },
  ], sel: { types: ["Civil works", "Roads"], services: ["Earthworks", "Layer works", "Drainage"], equipment: ["Excavators", "ADTs", "Dozers", "Graders", "Rollers", "Water bowsers", "TLBs"] } },
];

export const PLANT = [
  { id: "p1", name: "Crushing and screening", sector: "mining", role: "Service provider", sites: ["Mine processing plant, Limpopo", "Aggregates quarry, Gauteng"], contracts: [
    { id: "c1", name: "Ore crushing contract", client: "Mine", site: "Mine processing plant, Limpopo", type: "Fixed term", when: "2025 to 2029", services: ["Crushing and screening", "Plant maintenance"] },
    { id: "c2", name: "Quarry crushing contract", client: "Quarry owner", site: "Aggregates quarry, Gauteng", type: "Fixed term", when: "2026 to 2028", services: ["Crushing and screening"] },
  ], sel: { conditions: ["Open cast"], commodities: ["Iron ore", "Aggregates"], stages: ["Processing and beneficiation"], services: ["Crushing and screening", "Plant maintenance"], equipment: ["Crushers", "Screens", "Conveyors", "Front-end loaders"] } },
];

export const HAULAGE = [
  { id: "h1", name: "Haulage (made-up data)", sector: "logistics", role: "Contractor to the owner", sites: ["Mine to rail siding route"], contracts: [
    { id: "c1", name: "Ore haulage contract", client: "Mine", site: "Mine to rail siding route", type: "Fixed term", when: "2025 to 2027", services: ["Bulk haulage"] },
  ], sel: { modes: ["Road freight"], cargo: ["Bulk minerals"], services: ["Bulk haulage"], equipment: ["Side tippers", "Interlinks"] } },
];

export const KAROO = [
  { id: "k1", name: "Karoo Ridge Mining", sector: "mining", role: "Contractor to the owner", sites: ["Mine site A", "Mine site B"], contracts: [
    { id: "c1", name: "Customer A: load and haul", client: "Customer A", site: "Mine site A", services: ["Load and haul", "Crushing and screening"] },
    { id: "c2", name: "Customer B: box-cut and overburden", client: "Customer B", site: "Mine site B", services: ["Box-cut and ramps", "Haul road construction", "Overburden removal", "Dozing and grading", "Topsoil and shaping"] },
  ], sel: { conditions: ["Open cast"], commodities: ["Coal", "Chrome"], stages: ["Mine development", "Mining (extraction)", "Processing and beneficiation", "Rehabilitation and closure"], services: ["Box-cut and ramps", "Haul road construction", "Load and haul", "Overburden removal", "Dozing and grading", "Crushing and screening", "Topsoil and shaping"], equipment: ["Haul trucks", "Excavators", "Front-end loaders", "Dozers", "Graders", "Rollers", "Water bowsers", "Mobile crushers", "Screens"] } },
  { id: "k2", name: "Karoo Ridge Drilling", sector: "mining", role: "Service provider", sites: ["Exploration camp", "Mine site A"], contracts: [
    { id: "c1", name: "Exploration programme", client: "Customer C", site: "Exploration camp", services: ["Core drilling", "Reverse circulation drilling"] },
    { id: "c2", name: "Customer A: production drilling", client: "Customer A", site: "Mine site A", services: ["Production drilling"] },
  ], sel: { conditions: ["Open cast", "Underground"], commodities: ["Coal", "Gold", "PGMs"], stages: ["Exploration", "Mining (extraction)"], services: ["Core drilling", "Reverse circulation drilling", "Production drilling"], equipment: ["Core drill rigs", "Support vehicles", "RC drill rigs", "Compressors", "Drill rigs"] } },
  { id: "k3", name: "Karoo Ridge Engineering and Construction", sector: "construction", role: "Contractor to the owner", sites: ["Plant upgrade project"], contracts: [
    { id: "c1", name: "Plant upgrade", client: "Customer A", site: "Plant upgrade project", type: "Project or shutdown", when: "Jul 2026 to Jun 2027", services: ["Earthworks", "Structural steel", "Mechanical installation", "Concrete works"] },
    { id: "c2", name: "Plant maintenance (for Karoo Ridge Mining)", client: "Karoo Ridge Mining", site: "Plant upgrade project", services: ["Plant maintenance"] },
  ], sel: { types: ["Mining infrastructure", "Civil works"], services: ["Earthworks", "Structural steel", "Mechanical installation", "Plant maintenance", "Concrete works"], equipment: ["Excavators", "ADTs", "Dozers", "Graders", "Cranes", "Welding plant", "Telehandlers", "Service trucks", "Concrete mixers", "Concrete pumps"] } },
  { id: "k4", name: "Karoo Ridge Logistics", sector: "logistics", role: "Service provider", sites: ["Depot, Witbank"], contracts: [
    { id: "c1", name: "Bulk coal to Richards Bay", client: "Customer D", site: "Depot, Witbank", services: ["Bulk haulage", "Cross-border haulage"] },
    { id: "c2", name: "Coal haulage for Karoo Ridge Mining", client: "Karoo Ridge Mining", site: "Depot, Witbank", services: ["Bulk haulage"] },
    { id: "c3", name: "Abnormal loads", client: "Various", site: "Depot, Witbank", services: ["Abnormal load transport"] },
  ], sel: { modes: ["Road freight"], cargo: ["Bulk minerals", "Abnormal loads"], services: ["Bulk haulage", "Cross-border haulage", "Abnormal load transport"], equipment: ["Side tippers", "Interlinks", "Tautliners", "Lowbeds", "Prime movers"] } },
];

const sel = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "6px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
export const DIV_COLORS = [P.sienna, P.petrol, P.olive, P.violet, P.wine, P.teal];

function SectorSelect({ value, onChange }) {
  return (
    <select aria-label="Sector" value={value} onChange={(e) => onChange(e.target.value)} style={{ ...sel, fontWeight: 700, minWidth: 260 }}>
      {Object.entries(SECTOR_LIBRARY).map(([id, s]) => <option key={id} value={id} disabled={s.status === "soon"}>{s.name}{s.status === "preview" ? " (preview)" : s.status === "soon" ? " (coming soon)" : ""}</option>)}
    </select>
  );
}

function Level({ level, sel: s, onSet, onSetMany, color, n }) {
  const [custom, setCustom] = useState("");
  if (level.groups) return <GroupedLevel level={level} sel={s} onSetMany={onSetMany} color={color} n={n} />;
  const opts = level.options(s);
  const chosen = (s[level.id] || []).filter((x) => opts.includes(x));
  const toggle = (o) => onSet(chosen.includes(o) ? chosen.filter((x) => x !== o) : [...chosen, o]);
  const extra = (s[level.id] || []).filter((x) => !opts.includes(x) && x.startsWith("+ "));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "28px 190px minmax(0, 1fr)", gap: 10, alignItems: "start", padding: "10px 0", borderTop: n ? `1px dashed ${T.line}` : "none" }}>
      <span style={{ width: 24, height: 24, borderRadius: 12, background: chosen.length || extra.length ? color : "#E0E0E0", color: "#fff", fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center" }}>{n + 1}</span>
      <div><div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>{level.label}</div><div style={{ fontSize: 11, color: T.muted }}>{level.hint || (level.multi ? "Choose all that apply" : "Choose one")}</div></div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {!opts.length && <span style={{ fontSize: 12, color: T.muted }}>Choose the level above first.</span>}
        {level.whole && opts.length > 0 && <button onClick={() => onSet(chosen.length === opts.length ? [] : opts)} style={{ ...btn, borderRadius: 999, borderStyle: "dashed", color }}>{chosen.length === opts.length ? "Clear" : level.whole}</button>}
        {opts.map((o) => { const on = chosen.includes(o); return <button key={o} aria-pressed={on} onClick={() => toggle(o)} style={{ border: `1px solid ${on ? color : T.line}`, background: on ? color : "#fff", color: on ? "#fff" : T.body, borderRadius: 999, padding: "4px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>{o}</button>; })}
        {extra.map((o) => <span key={o} style={{ border: `1px solid ${color}`, background: tint(color, "18"), color: T.ink, borderRadius: 999, padding: "4px 6px 4px 11px", fontSize: 12, fontWeight: 600, display: "inline-flex", gap: 4, alignItems: "center" }}>{o.slice(2)}<button aria-label={`Remove ${o.slice(2)}`} onClick={() => onSet((s[level.id] || []).filter((x) => x !== o))} style={{ border: "none", background: "none", cursor: "pointer", padding: 0, color: T.muted }}><X size={12} /></button></span>)}
        {opts.length > 0 && <span style={{ display: "inline-flex", gap: 4 }}><input aria-label={`Add your own ${level.label.toLowerCase()}`} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Add your own" style={{ ...sel, padding: "4px 8px", fontSize: 12, width: 120 }} /><button style={{ ...btn, padding: "4px 8px" }} onClick={() => { if (custom.trim()) { onSet([...(s[level.id] || []), `+ ${custom.trim()}`]); setCustom(""); } }}><Plus size={12} aria-hidden="true" /></button></span>}
      </div>
    </div>
  );
}

/** Services grouped by value-chain stage. Every stage is offered; picking a service also ticks its stage. */
function GroupedLevel({ level, sel: s, onSetMany, color, n }) {
  const groups = level.groups(s);
  const chosen = s[level.id] || [];
  const toggle = (stage, o) => {
    const on = chosen.includes(o);
    const next = on ? chosen.filter((x) => x !== o) : [...chosen, o];
    const stages = s[level.stageKey] || [];
    onSetMany({ [level.id]: next, ...(on || stages.includes(stage) ? {} : { [level.stageKey]: [...stages, stage] }) });
  };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "28px 190px minmax(0, 1fr)", gap: 10, alignItems: "start", padding: "10px 0", borderTop: `1px dashed ${T.line}` }}>
      <span style={{ width: 24, height: 24, borderRadius: 12, background: chosen.length ? color : "#E0E0E0", color: "#fff", fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center" }}>{n + 1}</span>
      <div><div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>{level.label}</div><div style={{ fontSize: 11, color: T.muted }}>All you can do, at any stage. Each contract then picks the ones it uses.</div></div>
      <div style={{ display: "grid", gap: 8 }}>
        {Object.entries(groups).filter(([, list]) => list.length).map(([stage, list]) => {
          const inStage = (s[level.stageKey] || []).includes(stage);
          return (
            <div key={stage} style={{ display: "grid", gridTemplateColumns: "150px minmax(0, 1fr)", gap: 8, alignItems: "start" }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: inStage ? color : T.muted, paddingTop: 5 }}>{stage}</span>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {list.map((o) => { const on = chosen.includes(o); return <button key={o} aria-pressed={on} onClick={() => toggle(stage, o)} style={{ border: `1px solid ${on ? color : T.line}`, background: on ? color : "#fff", color: on ? "#fff" : T.body, borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>{o}</button>; })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Contracts a division holds, each using some of the division's services. */
function ContractsBlock({ d, onChange, color }) {
  const services = (d.sel.services || []).map((x) => x.replace(/^\+ /, ""));
  const list = d.contracts || [];
  const set = (id, patch) => onChange({ ...d, contracts: list.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const add = () => onChange({ ...d, contracts: [...list, { id: `c${Date.now()}`, name: "New contract", client: "", site: d.sites[0] || "", services: services.slice(0, 1) }] });
  const inp = { border: `1px solid ${T.line}`, borderRadius: 7, padding: "4px 7px", fontSize: 12, fontFamily: "inherit", background: "#fff", color: T.ink };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "28px 190px minmax(0, 1fr)", gap: 10, alignItems: "start", paddingTop: 10, borderTop: `1px dashed ${T.line}` }}>
      <span />
      <div><div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Contracts</div><div style={{ fontSize: 11, color: T.muted }}>Which services each contract uses</div></div>
      <div style={{ display: "grid", gap: 6 }}>
        {list.map((c) => (
          <div key={c.id} style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `4px solid ${color}`, borderRadius: 9, padding: "7px 9px", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <input aria-label="Contract" value={c.name} onChange={(e) => set(c.id, { name: e.target.value })} style={{ ...inp, fontWeight: 700, flex: "1 1 180px" }} />
              <input list="mos-customers" aria-label="Customer" placeholder="Customer" value={c.client} onChange={(e) => set(c.id, { client: e.target.value })} style={{ ...inp, width: 120 }} />
              <select aria-label="Site" value={c.site} onChange={(e) => set(c.id, { site: e.target.value })} style={inp}>{d.sites.map((st) => <option key={st}>{st}</option>)}</select>
              <select aria-label="Contract type" value={c.type || "Ongoing"} onChange={(e) => set(c.id, { type: e.target.value })} style={inp}>{["Ongoing", "Fixed term", "Project or shutdown", "Call-off"].map((x) => <option key={x}>{x}</option>)}</select>
              <input aria-label="Runs" placeholder="Runs, e.g. 3 to 21 Feb" value={c.when || ""} onChange={(e) => set(c.id, { when: e.target.value })} style={{ ...inp, width: 130 }} />
              <button aria-label="Remove contract" onClick={() => onChange({ ...d, contracts: list.filter((x) => x.id !== c.id) })} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted }}><X size={13} /></button>
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {services.map((sv) => { const on = c.services.includes(sv); return <button key={sv} aria-pressed={on} onClick={() => set(c.id, { services: on ? c.services.filter((x) => x !== sv) : [...c.services, sv] })} style={{ border: `1px solid ${on ? color : T.line}`, background: on ? tint(color, "22") : "#fff", color: T.ink, borderRadius: 999, padding: "2px 9px", fontSize: 11, fontWeight: on ? 700 : 500, cursor: "pointer", fontFamily: "inherit" }}>{sv}</button>; })}
            </div>
          </div>
        ))}
        <button onClick={add} style={{ ...btn, justifySelf: "start", borderStyle: "dashed", padding: "4px 9px" }}><Plus size={12} aria-hidden="true" /> Add a contract</button>
      </div>
    </div>
  );
}

function DivisionCard({ d, i, onChange, onRemove, single, known = [] }) {
  const [open, setOpen] = useState(true);
  const lib = SECTOR_LIBRARY[d.sector];
  const color = DIV_COLORS[i % DIV_COLORS.length];
  const setSel = (lvl, v) => onChange({ ...d, sel: { ...d.sel, [lvl]: v } });
  const summary = lib.levels ? lib.levels.map((l) => (d.sel[l.id] || []).length).join(" › ") : "";
  return (
    <section style={{ border: `1px solid ${tint(color, "55")}`, borderRadius: 14, overflow: "hidden", background: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", background: color, color: "#fff", padding: "10px 14px" }}>
        <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Collapse" : "Expand"} style={{ border: "none", background: "rgba(255,255,255,0.18)", color: "#fff", borderRadius: 7, width: 26, height: 26, cursor: "pointer", display: "grid", placeItems: "center" }}>{open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
        <Building2 size={17} aria-hidden="true" />
        <input aria-label="Division name" value={d.name} onChange={(e) => onChange({ ...d, name: e.target.value })} style={{ border: "none", background: "rgba(255,255,255,0.14)", color: "#fff", fontWeight: 800, fontSize: 15, borderRadius: 7, padding: "4px 8px", fontFamily: "inherit", width: `${Math.max(d.name.length + 2, 14)}ch` }} />
        <span style={{ fontSize: 12, opacity: 0.85 }}>{lib.name}{summary ? `: ${summary} chosen` : ""}</span>
        <span style={{ flex: 1 }} />
        {!single && <button onClick={onRemove} style={{ border: "none", background: "rgba(255,255,255,0.18)", color: "#fff", borderRadius: 7, padding: "4px 9px", fontSize: 12, cursor: "pointer" }}>Remove</button>}
      </div>
      {open && (
        <div style={{ padding: "8px 14px 12px", background: tint(color, "08") }}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", padding: "6px 0 10px" }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "flex", gap: 6, alignItems: "center" }}>Sector <SectorSelect value={d.sector} onChange={(v) => onChange({ ...d, sector: v, sel: {} })} /></label>
            <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "flex", gap: 6, alignItems: "center" }}>Our role <select style={sel} value={d.role} onChange={(e) => onChange({ ...d, role: e.target.value })}>{ROLES_IN_CHAIN.map((r) => <option key={r}>{r}</option>)}</select></label>
            {lib.status === "preview" && <Pill color={T.warn} bg={T.warnSoft}>Preview pack: fewer options for now</Pill>}
          </div>
          {lib.levels.map((l, n) => <Level key={l.id} level={l} sel={d.sel} n={n} color={color} onSet={(v) => setSel(l.id, v)} onSetMany={(patch) => onChange({ ...d, sel: { ...d.sel, ...patch } })} />)}
          <div style={{ display: "grid", gridTemplateColumns: "28px 190px minmax(0, 1fr)", gap: 10, alignItems: "center", paddingTop: 10, borderTop: `1px dashed ${T.line}` }}>
            <span /><div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Sites</div>
            <input aria-label="Sites, separated by commas" value={d.sites.join(", ")} onChange={(e) => onChange({ ...d, sites: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} style={{ ...sel, width: "100%", boxSizing: "border-box" }} placeholder="e.g. Pit 2, Pit 5" />
          </div>
          {known.filter((st) => !d.sites.includes(st)).length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "28px 190px minmax(0, 1fr)", gap: 10, alignItems: "center", paddingTop: 6 }}>
              <span /><div style={{ fontSize: 11, color: T.muted }}>Sites already set up</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{known.filter((st) => !d.sites.includes(st)).map((st) => <button key={st} onClick={() => onChange({ ...d, sites: [...d.sites, st] })} style={{ ...btn, padding: "2px 9px", fontSize: 11, borderStyle: "dashed" }}><Plus size={11} aria-hidden="true" /> {st}</button>)}</div>
            </div>
          )}
          <ContractsBlock d={d} onChange={onChange} color={color} />
        </div>
      )}
    </section>
  );
}

/** The structure the choices build: division, then each level down to equipment groups. */
function StructurePreview({ divisions }) {
  return (
    <Card title="The structure this builds" aside="Used for Company and structure, the Where filter, assets and drill-downs">
      <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${divisions.length > 2 ? 240 : 300}px, 1fr))`, gap: 12 }}>
        {divisions.map((d, i) => {
          const lib = SECTOR_LIBRARY[d.sector]; const color = DIV_COLORS[i % DIV_COLORS.length];
          return (
            <div key={d.id} style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${color}`, borderRadius: 12, padding: 12, display: "grid", gap: 6 }}>
              <strong style={{ color: T.ink, fontSize: 14 }}>{d.name}</strong>
              <div style={{ fontSize: 12, color: T.muted }}>{lib.name}. {d.role}. {d.sites.length} site{d.sites.length === 1 ? "" : "s"}</div>
              {(d.contracts || []).length > 0 && (
                <div style={{ background: tint(color, "10"), borderRadius: 8, padding: "6px 8px", display: "grid", gap: 4 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color }}>Contracts</div>
                  {d.contracts.map((c) => <div key={c.id} style={{ fontSize: 12, color: T.body }}><strong style={{ color: T.ink }}>{c.name}</strong> at {c.site}: {c.services.join(", ") || "no services yet"}</div>)}
                </div>
              )}
              {lib.levels.map((l, n) => {
                const v = (d.sel[l.id] || []).map((x) => x.replace(/^\+ /, ""));
                return (
                  <div key={l.id} style={{ marginLeft: n * 10, borderLeft: `2px solid ${tint(color, "66")}`, paddingLeft: 8 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color }}>{l.label}</div>
                    <div style={{ fontSize: 12, color: v.length ? T.body : T.muted }}>{v.length ? v.join(", ") : "Not chosen yet"}</div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function SectorSetup({ divisions, setDivisions, onExample, siteInfo, setSiteInfo, reportCur, setReportCur }) {
  const known = [...new Set(divisions.flatMap((d) => d.sites))];
  const add = () => setDivisions([...divisions, { id: `d${Date.now()}`, name: `Division ${divisions.length + 1}`, sector: "mining", role: ROLES_IN_CHAIN[0], sites: [], sel: {} }]);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="1. Sector pack and what you do" sub="Pick the sector, then work down: where you operate, what you mine or move, which value-chain stages and services, and the equipment that does it" icon="compass" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: tint(P.teal, "10"), borderLeft: `5px solid ${P.teal}`, borderRadius: 12, padding: "10px 14px", fontSize: 13, color: T.body }}>
        <span style={{ flex: 1, minWidth: 260 }}>A company that does more than one thing adds a division for each: a different value chain, service or sector. Each division gets its own sector pack, so its words, KPIs, downtime codes and legal appointments fit.</span>
        <button style={btn} onClick={() => onExample("karoo")}><Sparkles size={13} aria-hidden="true" /> Load the Karoo Ridge Group example</button>
        <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "inline-flex", gap: 6, alignItems: "center" }}>More examples
          <select aria-label="Load an example company" value="" onChange={(e) => e.target.value && onExample(e.target.value)} style={sel}>
            <option value="">Choose…</option>
            <option value="ob">Ocean Blue: contract miner, two sites</option>
            <option value="karoo">Karoo Ridge Group: four divisions</option>
            <option value="wash">Wash bay operator: one contract, one site</option>
            <option value="shut">Shutdown specialist: many short contracts</option>
            <option value="fuel">Fuel supply and management: customers in three countries</option>
            <option value="site">Site services: clinic, security, canteens and consulting</option>
            <option value="civils">Earthworks and civils: construction, three projects</option>
            <option value="plant">Crushing and screening: a mine plant and a quarry</option>
            <option value="haul">Haulage replay: made-up data in a customer's tally layout</option>
          </select>
        </label>
      </div>
      {divisions.map((d, i) => <DivisionCard key={d.id} d={d} i={i} known={known} single={divisions.length === 1} onChange={(nd) => setDivisions(divisions.map((x) => (x.id === d.id ? nd : x)))} onRemove={() => setDivisions(divisions.filter((x) => x.id !== d.id))} />)}
      <button onClick={add} style={{ ...btn, justifySelf: "start", borderStyle: "dashed", padding: "9px 14px", fontSize: 13 }}><Plus size={15} aria-hidden="true" /> Add another division, value chain or sector</button>
      <StructurePreview divisions={divisions} />
      {siteInfo && <SitesCard divisions={divisions} siteInfo={siteInfo} setSiteInfo={setSiteInfo} reportCur={reportCur} setReportCur={setReportCur} />}
    </div>
  );
}

// ─── Legal appointments ───────────────────────────────────────────────────────
// [appointment, scope: company | site, applies(division) → boolean, law]
const APPOINTMENTS = [
  ["Chief executive officer, accountable for health and safety", "company", () => true, "Mine Health and Safety Act; Occupational Health and Safety Act"],
  ["Mine manager or contractor's responsible manager", "site", (d) => d.sector === "mining", "Mine Health and Safety Act"],
  ["Engineer responsible for machinery", "site", (d) => d.sector === "mining" && (d.sel.equipment || []).length > 0 && (d.sel.stages || []).some((st) => st !== "Non-technical support services"), "Mine Health and Safety Act regulations"],
  ["Mine overseer or surface supervisor", "site", (d) => d.sector === "mining" && (d.sel.stages || []).some((st) => ["Mine development", "Mining (extraction)"].includes(st)), "Mine Health and Safety Act regulations"],
  ["Blasting supervisor and licensed shot-firer", "site", (d) => (d.sel.services || []).includes("Blasting"), "Explosives Act; Mine Health and Safety Act", "Blasting"],
  ["Explosives magazine master", "site", (d) => (d.sel.services || []).includes("Blasting"), "Explosives Act", "Blasting"],
  ["Ventilation officer", "site", (d) => (d.sel.conditions || []).includes("Underground"), "Mine Health and Safety Act regulations"],
  ["Rock engineering practitioner", "site", (d) => (d.sel.conditions || []).includes("Underground"), "Mine Health and Safety Act regulations"],
  ["Mine surveyor", "site", (d) => d.sector === "mining" && (d.sel.stages || []).some((st) => ["Mine development", "Mining (extraction)", "Rehabilitation and closure"].includes(st)), "Mine Health and Safety Act regulations"],
  ["Construction manager", "site", (d) => d.sector === "construction", "Construction Regulations"],
  ["Construction health and safety officer", "site", (d) => d.sector === "construction", "Construction Regulations"],
  ["Crane and lifting equipment inspector", "site", (d) => (d.sel.equipment || []).includes("Cranes"), "Driven Machinery Regulations"],
  ["Operator's responsible person (vehicle operator registration)", "company", (d) => d.sector === "logistics", "National Road Traffic Act"],
  ["Dangerous goods responsible person", "company", (d) => (d.sel.services || []).some((s) => s.includes("dangerous goods") || s === "Fuel supply and management" || s === "Bulk fuel delivery"), "National Road Traffic Act regulations"],
  ["Fuel installation responsible person (site licence and tank inspections)", "site", (d) => (d.sel.services || []).includes("Fuel supply and management"), "Petroleum Products Act; fire and environmental by-laws", "Fuel supply and management"],
  ["Petroleum wholesale and site licence holder", "company", (d) => d.sector === "energy" && (d.sel.products || []).includes("Diesel"), "Petroleum Products Act"],
  ["Lifting and rigging supervisor", "site", (d) => (d.sel.services || []).includes("Shutdowns and planned maintenance"), "Driven Machinery Regulations", "Shutdowns and planned maintenance"],
  ["Wastewater and discharge responsible person", "site", (d) => (d.sel.services || []).includes("Equipment wash bays"), "National Water Act", "Equipment wash bays"],
  ["Clinic: registered nurse or doctor in charge", "site", (d) => (d.sel.services || []).includes("Clinic and occupational health"), "Health Professions Act; Nursing Act", "Clinic and occupational health"],
  ["Registered security provider and site supervisor", "site", (d) => (d.sel.services || []).includes("Security"), "Private Security Industry Regulation Act", "Security"],
  ["Food premises certificate holder", "site", (d) => (d.sel.services || []).includes("Catering and canteens"), "Foodstuffs regulations, Health Act", "Catering and canteens"],
  ["Waste transporter and site licence holder", "company", (d) => (d.sel.services || []).includes("Waste management and recycling"), "National Environmental Management: Waste Act"],
  ["Abnormal load permit holder", "company", (d) => (d.sel.services || []).includes("Abnormal load transport"), "National Road Traffic Act"],
  ["Health and safety representatives", "site", () => true, "Mine Health and Safety Act; Occupational Health and Safety Act"],
  ["Occupational medical practitioner", "company", (d) => d.sector === "mining", "Mine Health and Safety Act"],
  ["Information officer", "company", () => true, "Protection of Personal Information Act"],
];
const FILLED = { "Chief executive officer, accountable for health and safety|Company": "L. Ndlovu", "Mine manager or contractor's responsible manager|Pit 2, Mpumalanga": "P. Mahlangu", "Engineer responsible for machinery|Pit 2, Mpumalanga": "R. Naidoo", "Mine overseer or surface supervisor|Pit 2, Mpumalanga": "S. Nkosi", "Blasting supervisor and licensed shot-firer|Pit 2, Mpumalanga": "T. Mokoena", "Health and safety representatives|Pit 2, Mpumalanga": "4 elected", "Information officer|Company": "L. Dlamini", "Mine surveyor|Pit 2, Mpumalanga": "Contract surveyor" };

const MINE_ONLY = new Set(["Mine manager or contractor's responsible manager", "Mine overseer or surface supervisor", "Mine surveyor", "Ventilation officer", "Rock engineering practitioner", "Engineer responsible for machinery"]);
// On a client's site these are the client's appointments; the contractor appoints its own responsible person instead.
const CLIENT_MAKES = { "Mine manager or contractor's responsible manager": "Contractor's responsible person (the mine manager is the customer's)", "Mine surveyor": null, "Ventilation officer": null, "Rock engineering practitioner": null };
/** The legal appointments a company needs, worked out from Setup. Also feeds Legal's obligations register. */
export function appointmentRows(divisions, siteInfo = {}) {
  const rows = [];
  const countryOf = (pl) => siteInfo[pl]?.country || "South Africa";
  // Company-wide appointments follow the home country: where our own sites are, else South Africa.
  const home = Object.entries(siteInfo).find(([st, x]) => x?.owner === "ours" && divisions.some((d) => d.sites.includes(st)))?.[1]?.country || "South Africa";
  const abroad = [...new Set(divisions.flatMap((d) => d.sites).map(countryOf))].filter((c) => c !== home);
  divisions.forEach((d, i) => APPOINTMENTS.filter((a) => a[2](d)).forEach(([a0, scope, , law, svc]) => {
    // A service-driven appointment is only needed where a contract uses that service.
    const svcSites = svc && (d.contracts || []).length ? [...new Set(d.contracts.filter((c) => c.services.includes(svc)).map((c) => c.site))] : null;
    const places = scope === "company" ? ["Company"] : svcSites || (d.sites.length ? d.sites : ["Site not named yet"]);
    places.forEach((pl) => {
      const client = scope === "site" && siteInfo[pl]?.owner === "customer" ? siteInfo[pl].client || "the customer" : null;
      // Our own depot or yard is not a mine unless this division mines or processes there.
      const mines = (d.sel.stages || []).some((st) => ["Mine development", "Mining (extraction)", "Processing and beneficiation"].includes(st));
      if (scope === "site" && !client && !mines && d.sector === "mining" && MINE_ONLY.has(a0)) return;
      let a = a0;
      if (client && a0 in CLIENT_MAKES) { if (CLIENT_MAKES[a0] === null) return; a = CLIENT_MAKES[a0]; }
      const key = `${a0}|${pl}`;
      const where = scope === "company" ? home : countryOf(pl);
      if (!rows.some((r) => r.key === key)) rows.push({ key, a, pl: client ? `${pl} (${client}'s site)` : pl, law: lawFor(law, where), country: where, div: scope === "company" ? "All divisions" : d.name, color: DIV_COLORS[i % DIV_COLORS.length] });
    });
  }));
  // Working in another country needs a registered local presence and someone accountable there.
  abroad.forEach((c) => rows.push({ key: `Local registration|${c}`, a: `Local company registration and country representative, ${c}`, pl: "Company", law: `Company and investment law of ${c}`, country: c, div: "All divisions", color: T.shale }));
  rows.sort((a, b) => (a.div === "All divisions" ? -1 : 0) - (b.div === "All divisions" ? -1 : 0));
  return { rows, abroad, home };
}
export const APPOINTED = FILLED;

export function LegalAppointments({ divisions, siteInfo = {} }) {
  const [names, setNames] = useSession("legal:appointments", FILLED);
  const { rows, abroad, home } = appointmentRows(divisions, siteInfo);
  const missing = rows.filter((r) => !(names[r.key] || "").trim()).length;
  return (
    <Card title="Legal appointments" aside={`${rows.length - missing} of ${rows.length} filled. Worked out from what each division does and where`}>
      {missing > 0 && <div style={{ display: "flex", gap: 8, alignItems: "center", background: T.badSoft, color: T.bad, borderRadius: 10, padding: "8px 12px", fontSize: 13, fontWeight: 600, marginBottom: 10 }}><UserCheck size={16} aria-hidden="true" /> {missing} appointment{missing > 1 ? "s" : ""} still need a person. A site should not operate without them.</div>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Appointment", "Where", "Person appointed", abroad.length ? "Required by (country)" : "Required by"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => {
            const v = names[r.key] || "";
            const head = i === 0 || rows[i - 1].div !== r.div;
            return (
              <React.Fragment key={r.key}>
              {head && <tr><td colSpan={4} style={{ background: r.div === "All divisions" ? T.shale : r.color, color: "#fff", fontWeight: 800, fontSize: 13, padding: "7px 12px", borderTop: "4px solid #fff" }}>{r.div === "All divisions" ? "Company-wide" : r.div}</td></tr>}
              <tr style={{ background: v ? "transparent" : tint(T.bad, "08") }}>
                <td style={{ ...td, color: T.ink, fontWeight: 600, borderLeft: `4px solid ${r.color}` }}>{r.a}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{r.pl}</td>
                <td style={td}><input aria-label={`Person for ${r.a}, ${r.pl}`} value={v} onChange={(e) => setNames({ ...names, [r.key]: e.target.value })} placeholder="Name and appointment letter" style={{ border: `1px solid ${v ? T.line : T.bad}`, borderRadius: 7, padding: "5px 8px", fontSize: 13, width: 190, fontFamily: "inherit" }} /></td>
                <td style={{ ...td, fontSize: 12, color: T.muted }}>{abroad.length > 0 && <strong style={{ color: r.country === home ? T.body : P.petrol }}>{r.country}: </strong>}{r.law}</td>
              </tr>
              </React.Fragment>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>A starting list from the sector packs and each country's laws. Check the exact appointments and sections that apply to you with your legal or safety adviser, and add any we missed.</div>
    </Card>
  );
}
