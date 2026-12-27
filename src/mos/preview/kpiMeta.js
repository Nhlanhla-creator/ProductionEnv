/**
 * What sits behind each KPI in the register: why we track it, who owns it, where the actuals come from (and what they
 * are counted against), who set the target, any client's target, and whether the data is current.
 * Worked out from the KPI's name and unit, with overrides for the KPIs where the detail matters. Sample content.
 */
import { peekSession } from "./session";
import { REGISTER, keyOf } from "./kpiRegister";

export const FN_OWNER = { finance: "Financial manager", commercial: "Commercial manager", production: "Mine overseer", engineering: "Engineering manager", supply: "Stores officer", safety: "SHEQ officer", people: "HR manager", esg: "Corporate affairs lead", legal: "Company secretary", it: "IT coordinator" };

// [pattern, where the actuals come from (and which Execute capture feeds it)]
const SOURCE_RULES = [
  [/revenue|margin|ebitda|profit|operating expenses|fixed costs|cost per tonne|per employee|labour cost|training spend/i, "Accounting system after month-end close (Finance Execute: close checklist)"],
  [/cash|debtors|ratio|debt|interest|service cover/i, "Bank feed, debtors ledger and facility statements (Finance Execute: bank match and collections)"],
  [/tonnes|volume|loads|blasts|utilisation|hot-seat|delay|rehandle/i, "Weighbridge, truck dispatch and shift logs (Production Execute: shift capture)"],
  [/availability|mtbf|mttr|pm adherence|breakdown|backlog|fuel burn|maintenance cost/i, "Downtime capture and maintenance system (Engineering Execute: job cards)"],
  [/stock|supplier|spend|savings|lead time|single-source|procurement|black-owned|women-owned/i, "Purchasing and stores records (Supply Execute: orders, receipts and counts)"],
  [/lti|injury|observation|near miss|safety action/i, "Safety queue: checks, observations and incidents (Safety Execute)"],
  [/head count|vacanc|contractor|overtime|training compliance|certified|turnover|absent|coverage/i, "HR, roster, clock-in and payroll records (People Execute)"],
  [/emission|water|csi|local|grievance|hdi|women/i, "ESG monitoring, Finance ledger and People records (ESG Execute)"],
  [/compliance|submission|audit|polic|conflict|oversight|management reports|contracts and permits|legal matters/i, "Obligations register and legal request queue (Legal Execute)"],
  [/uptime|shift data|security|patching|data-protection/i, "IT monitoring, device register and request log (IT Execute)"],
  [/sla|scorecard|claims|pipeline|bid|client|customer|order book/i, "Customer contracts, scorecards and the bid register (Commercial Execute)"],
];
// What a rate or share is counted against.
const BASIS = {
  "Total recordable injury rate": "Recordable injuries × 200 000, divided by hours worked by employees and contractors in the period. No hours, no rate.",
  "Debtors days": "Debtors at month end ÷ credit sales for the last 3 months × 91 days",
  "Physical availability": "Hours available ÷ calendar hours, per machine, haul trucks and excavators",
  "Tonnes vs plan": "Weighbridge tonnes ÷ approved weekly plan tonnes",
  "Operator coverage per shift": "Seats with a qualified operator present ÷ seats needing one, every shift (roster, clock-ins and licences)",
  "Training compliance": "People with every required course current ÷ people who need them",
  "Operators certified": "Operators with every required licence current ÷ operators on the roster",
  "Absenteeism": "Scheduled hours lost to unplanned absence ÷ scheduled hours",
  "Staff turnover, rolling 12 months": "Leavers in the last 12 months ÷ average head count",
  "Contractor dependence": "Contractor hours ÷ total hours worked",
  "Shift data captured by 08:00": "Shift records complete by 08:00 ÷ shift records due (device sync is tracked separately)",
  "Core system uptime": "Minutes up in the service window ÷ minutes in the window; planned downtime excluded",
  "Compliance obligations met": "Obligations completed by their legal deadline, with evidence ÷ obligations due",
  "Top customer share of revenue": "Revenue from the largest customer (all its contracts) ÷ total revenue",
  "B-BBEE procurement spend, % of total measured procurement spend": "B-BBEE procurement spend from all suppliers, weighted by each supplier's B-BBEE recognition level ÷ total measured procurement spend, as in the B-BBEE Codes (preferential procurement)",
  "Spend with suppliers at least 51% black-owned, % of measured procurement": "Spend with suppliers whose verified certificate or affidavit shows at least 51% black ownership ÷ total measured procurement spend",
  "Spend with suppliers at least 30% black women-owned, % of measured procurement": "Spend with suppliers whose verified certificate or affidavit shows at least 30% black women ownership ÷ total measured procurement spend",
  "Cash cover": "Unrestricted cash ÷ average weekly cash costs",
  "Debt service cover": "Cash available for debt service ÷ interest and capital due (our formula; the bank's covenant formula is shown separately)",
};
// Targets a client or funder has set in a signed agreement, alongside ours.
export const AGREEMENT_TARGETS = {
  "Physical availability": [["Inyanga Coal contract, schedule 2", "85%", "Monthly, haul fleet at Pit 2"]],
  "LTIs": [["Inyanga Coal site safety schedule", "0", "Pit 2, everyone on site"]],
  "Total recordable injury rate": [["Sable Coal trial contract", "Below 1.2", "Pit 5, per 200 000 hours"]],
  "SLAs met": [["Inyanga Coal contract, schedule 3", "10 of 10", "Monthly scorecard"]],
  "Debt service cover": [["Bank facility, clause 14 (covenant)", "1.3×", "Tested quarterly, bank formula"]],
  "Core system uptime": [["Netsure IT Services agreement", "99.5%", "Business hours, Mon to Sat"]],
};
// Data that is not current, so it is never mistaken for a zero.
export const DATA_STATE = {
  "Interest cover": ["stale", "31 Oct", "Bookkeeper: October close still open"],
  "Hot-seat change time": ["missing", null, "Mine overseer: not captured on night shift"],
  "Lead time variance": ["stale", "28 Nov", "Buyer: supplier file not imported this week"],
  "Training spend, % of payroll": ["na", null, "No training budget set for 2027 yet"],
  "Women on the board": ["stale", "30 Jun", "Company secretary: board register not updated since June"],
  "Data-protection requests closed in time": ["na", null, "No requests due this period"],
  "Near misses reported": ["missing", null, "SHEQ officer: Pit 5 forms not in for week 50"],
  "Bid win rate": ["current", "11 Dec", "From the pipeline: awarded of decided bids, last 12 months"],
};

// One definition, shown in more than one function: who owns it.
export const SHARED_OWNER = {
  "B-BBEE procurement spend, % of total measured procurement spend": ["supply", "Stores officer (Supply owns it; ESG reports it)"],
  "Spend with suppliers at least 51% black-owned, % of measured procurement": ["supply", "Stores officer (Supply owns it; ESG reports it)"],
  "Spend with suppliers at least 30% black women-owned, % of measured procurement": ["supply", "Stores officer (Supply owns it; ESG reports it)"],
};
export function metaFor(mod, k, strategyPriority) {
  const [name] = k;
  const saved = peekSession(REGISTER) || {}, key = keyOf(mod.id, name);
  const shared = SHARED_OWNER[name];
  const src = (SOURCE_RULES.find(([re]) => re.test(name)) || [null, "Manual entry each month (no system mapped yet)"])[1];
  const why = strategyPriority ? `Strategy: ${strategyPriority}` : "Sector pack: standard for contract miners";
  const role = FN_OWNER[mod.id].replace(/^([A-Z])([a-z])/, (_, a, b) => a.toLowerCase() + b);
  const authority = strategyPriority ? `${mod.label}'s strategy priority, approved at the board on 21 Jan 2026` : `Set by the ${role} from the sector pack default; approved at the monthly ${mod.label} RAP, Nov 2026`;
  const history = [["Jan to Dec 2026", k[3]], ["From Jan 2027 (proposed)", k[4] === "up" ? +(k[3] * 1.03).toFixed(2) : +(k[3] * 0.97).toFixed(2)]];
  const [state, asOf, gap] = DATA_STATE[name] || ["current", "10 Dec", null];
  return { owner: saved.owner?.[key] || (shared ? shared[1] : FN_OWNER[mod.id]), shared: shared && shared[0] !== mod.id ? shared[0] : null, why, source: saved.source?.[key] || src, basis: BASIS[name], authority, history, agreements: AGREEMENT_TARGETS[name] || [], state, asOf, gap };
}

export const DATA_LABEL = { current: ["Current", "#2E7D5B"], stale: ["Out of date", "#B86E00"], missing: ["Missing data", "#C2352B"], na: ["Not applicable", "#9E9E9E"] };
