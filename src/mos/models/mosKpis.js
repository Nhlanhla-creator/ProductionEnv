/**
 * mos/models/mosKpis.js
 *
 * KPIs the MOS adds to the twin's canonical registry (digitalTwin/models/kpiSchema).
 * Built with the same createKpiDefinition factory, so the existing KPI engine,
 * validation and "recompute, never average" aggregation rules apply unchanged.
 *
 * Each KPI also carries a `mos` block used by RAP packs:
 *   kind: "input" (leading: what people control) | "output" (lagging: results)
 *   focusArea: safety | production | equipment | cost | people | client | governance
 *   drivenBy: input KPIs that drive an output KPI (used by the balance check)
 *
 * Thresholds are illustrative defaults; tenants set their own.
 */

import { createKpiDefinition, FORMULA_OPS } from "../../digitalTwin/models/kpiSchema";
import { AGGREGATION_METHOD, KPI_CATEGORY, KPI_DIRECTION } from "../../digitalTwin/models/enums";

/** Primitive components the MOS adds to the twin's COMPONENT_CATALOGUE. */
export const MOS_COMPONENTS = Object.freeze({
  shift_time: { label: "Shift hours (configured)", unit: "hours", category: "time" },
  total_downtime: { label: "Total downtime: engineering + production + standby", unit: "hours", category: "time" },
  net_operating_time: { label: "Shift hours − total downtime", unit: "hours", category: "time" },
  productive_time: { label: "Productive time", unit: "hours", category: "time" },
  client_standby_time: { label: "Standby owned by the client", unit: "hours", category: "time" },
  rated_output: { label: "Rated output (operating hours × rated rate)", unit: "tonnes", category: "production" },
  lineup_target: { label: "Line-up target", unit: "tonnes", category: "production" },
  asset_shifts_scheduled: { label: "Asset-shifts scheduled", unit: "count", category: "plan" },
  asset_shifts_as_planned: { label: "Asset-shifts worked as planned", unit: "count", category: "plan" },
  committed_assets: { label: "Assets committed to the contract", unit: "count", category: "contract" },
  committed_assets_available: { label: "Committed assets available", unit: "count", category: "contract" },
  shifts_due: { label: "Shifts due for capture", unit: "count", category: "governance" },
  shifts_captured_on_time: { label: "Shifts captured on time", unit: "count", category: "governance" },
  values_captured: { label: "Values captured by systems", unit: "count", category: "governance" },
  values_overridden: { label: "Values overridden", unit: "count", category: "governance" },
  actions_due: { label: "Actions due", unit: "count", category: "governance" },
  actions_closed_on_time: { label: "Actions closed on time", unit: "count", category: "governance" },
  red_kpis: { label: "Red KPIs", unit: "count", category: "governance" },
  red_kpis_with_action: { label: "Red KPIs with an action", unit: "count", category: "governance" },
  raps_scheduled: { label: "RAPs scheduled", unit: "count", category: "governance" },
  raps_held_on_schedule: { label: "RAPs held as scheduled", unit: "count", category: "governance" },
  closes_due: { label: "Month-end closes due", unit: "count", category: "governance" },
  closes_on_time: { label: "Month-end closes on time", unit: "count", category: "governance" },
  checks_due: { label: "Critical-control checks due", unit: "count", category: "safety" },
  checks_done: { label: "Critical-control checks done", unit: "count", category: "safety" },
  planned_maintenance_hours: { label: "Planned maintenance hours", unit: "hours", category: "maintenance" },
  total_maintenance_hours: { label: "All maintenance hours", unit: "hours", category: "maintenance" },
  scheduled_maintenance_hours: { label: "Scheduled maintenance hours", unit: "hours", category: "maintenance" },
  scheduled_maintenance_hours_done: { label: "Scheduled maintenance hours done as scheduled", unit: "hours", category: "maintenance" },
  backlog_labour_hours: { label: "Backlog labour hours", unit: "hours", category: "maintenance" },
  weekly_crew_capacity_hours: { label: "Weekly crew capacity", unit: "hours", category: "maintenance" },
});

/** Components the MOS KPIs reuse from the twin, or derive without standby. */
const SHARED_COMPONENTS = Object.freeze({
  accepted_output: { label: "Accepted output", unit: "tonnes", category: "production" },
  operating_time_strict: { label: "Operating time excluding standby", unit: "hours", category: "time" },
});

const component = (id) => {
  const c = MOS_COMPONENTS[id] || SHARED_COMPONENTS[id];
  if (!c) throw new Error(`Unknown component "${id}".`);
  return { id, ...c };
};

const ratio = ({ kpiId, name, meaning, category, numerator, denominator, kind, focusArea, drivenBy = [], direction = KPI_DIRECTION.HIGHER_IS_BETTER, thresholds, time = "week" }) => ({
  ...createKpiDefinition({
    kpiId,
    version: 1,
    name,
    businessMeaning: meaning,
    category,
    type: "ratio",
    unit: "percent",
    direction,
    formula: { op: FORMULA_OPS.PERCENT, numerator, denominator },
    components: [component(numerator), component(denominator)],
    grain: { time, dimensions: ["asset", "contract", "site", "company"] },
    aggregation: AGGREGATION_METHOD.RECOMPUTE,
    weightField: denominator,
    thresholds: { ...thresholds, direction },
  }),
  mos: { kind, focusArea, drivenBy },
});

export const MOS_KPIS = [
  ratio({
    kpiId: "kpi.mos.net_utilisation", name: "Net utilisation",
    meaning: "Shift hours less total downtime (engineering, production and standby), divided by shift hours. Unlike utilisation, standby is deducted.",
    category: KPI_CATEGORY.TIME_UTILISATION, numerator: "net_operating_time", denominator: "shift_time",
    kind: "output", focusArea: "production",
    drivenBy: ["kpi.mos.schedule_adherence", "kpi.mos.commitment_fill", "kpi.pm_adherence"],
    thresholds: { target: 65, warning: 60, critical: 55 }, time: "shift",
  }),
  ratio({
    kpiId: "kpi.mos.efficiency", name: "Efficiency",
    meaning: "Productive time divided by operating time.",
    category: KPI_CATEGORY.TIME_UTILISATION, numerator: "productive_time", denominator: "operating_time_strict",
    kind: "input", focusArea: "production", thresholds: { target: 90, warning: 85, critical: 80 }, time: "shift",
  }),
  ratio({
    kpiId: "kpi.mos.performance", name: "Performance against rated capacity",
    meaning: "Accepted output divided by what the asset would produce at its rated rate in the same operating hours.",
    category: KPI_CATEGORY.PRODUCTION, numerator: "accepted_output", denominator: "rated_output",
    kind: "input", focusArea: "production", thresholds: { target: 90, warning: 85, critical: 80 }, time: "shift",
  }),
  ratio({
    kpiId: "kpi.mos.lineup_achievement", name: "Line-up achievement",
    meaning: "Accepted output against the line-up target, per asset and shift.",
    category: KPI_CATEGORY.PRODUCTION, numerator: "accepted_output", denominator: "lineup_target",
    kind: "input", focusArea: "production", thresholds: { target: 100, warning: 95, critical: 90 }, time: "shift",
  }),
  ratio({
    kpiId: "kpi.mos.schedule_adherence", name: "Schedule adherence",
    meaning: "Scheduled asset-shifts worked as planned, divided by asset-shifts scheduled.",
    category: KPI_CATEGORY.PRODUCTION, numerator: "asset_shifts_as_planned", denominator: "asset_shifts_scheduled",
    kind: "input", focusArea: "production", thresholds: { target: 90, warning: 85, critical: 80 },
  }),
  ratio({
    kpiId: "kpi.mos.commitment_fill", name: "Committed fleet available",
    meaning: "Assets committed to a contract that were available, per shift.",
    category: KPI_CATEGORY.COST, numerator: "committed_assets_available", denominator: "committed_assets",
    kind: "input", focusArea: "client", thresholds: { target: 100, warning: 95, critical: 90 }, time: "shift",
  }),
  ratio({
    kpiId: "kpi.mos.capture_on_time", name: "Shift capture on time",
    meaning: "Shifts captured within the allowed lag, divided by shifts due.",
    category: KPI_CATEGORY.PEOPLE, numerator: "shifts_captured_on_time", denominator: "shifts_due",
    kind: "input", focusArea: "governance", thresholds: { target: 95, warning: 90, critical: 80 },
  }),
  ratio({
    kpiId: "kpi.mos.override_rate", name: "Override rate",
    meaning: "System or imported values overridden by a person, divided by values captured.",
    category: KPI_CATEGORY.PEOPLE, numerator: "values_overridden", denominator: "values_captured",
    kind: "input", focusArea: "governance", direction: KPI_DIRECTION.LOWER_IS_BETTER,
    thresholds: { target: 2, warning: 5, critical: 10 },
  }),
  ratio({
    kpiId: "kpi.mos.actions_on_time", name: "Actions closed on time",
    meaning: "Actions closed by their due date with checked evidence, divided by actions due.",
    category: KPI_CATEGORY.PEOPLE, numerator: "actions_closed_on_time", denominator: "actions_due",
    kind: "input", focusArea: "governance", thresholds: { target: 90, warning: 80, critical: 70 },
  }),
  ratio({
    kpiId: "kpi.mos.reds_with_action", name: "Red KPIs with an action",
    meaning: "Red KPIs linked to a next-period action or improvement problem, divided by red KPIs.",
    category: KPI_CATEGORY.PEOPLE, numerator: "red_kpis_with_action", denominator: "red_kpis",
    kind: "input", focusArea: "governance", thresholds: { target: 100, warning: 90, critical: 75 },
  }),
  ratio({
    kpiId: "kpi.mos.raps_held", name: "RAPs held as scheduled",
    meaning: "RAPs held on their scheduled day, divided by RAPs scheduled.",
    category: KPI_CATEGORY.PEOPLE, numerator: "raps_held_on_schedule", denominator: "raps_scheduled",
    kind: "input", focusArea: "governance", thresholds: { target: 95, warning: 90, critical: 80 }, time: "month",
  }),
  ratio({
    kpiId: "kpi.mos.month_end_on_time", name: "Month-end closed on time",
    meaning: "Month-end closes completed by the agreed working day, divided by closes due.",
    category: KPI_CATEGORY.COST, numerator: "closes_on_time", denominator: "closes_due",
    kind: "input", focusArea: "cost", thresholds: { target: 100, warning: 90, critical: 75 }, time: "month",
  }),
  ratio({
    kpiId: "kpi.mos.critical_control_checks", name: "Critical-control checks done",
    meaning: "Critical-control checks done, divided by checks due.",
    category: KPI_CATEGORY.SAFETY, numerator: "checks_done", denominator: "checks_due",
    kind: "input", focusArea: "safety", thresholds: { target: 100, warning: 95, critical: 90 },
  }),
  ratio({
    kpiId: "kpi.mos.planned_work_ratio", name: "Planned work ratio",
    meaning: "Planned maintenance hours divided by all maintenance hours.",
    category: KPI_CATEGORY.MAINTENANCE, numerator: "planned_maintenance_hours", denominator: "total_maintenance_hours",
    kind: "input", focusArea: "equipment", thresholds: { target: 80, warning: 70, critical: 60 }, time: "month",
  }),
  ratio({
    kpiId: "kpi.mos.maintenance_schedule_compliance", name: "Maintenance schedule compliance",
    meaning: "Scheduled maintenance hours done as scheduled, divided by scheduled maintenance hours.",
    category: KPI_CATEGORY.MAINTENANCE, numerator: "scheduled_maintenance_hours_done", denominator: "scheduled_maintenance_hours",
    kind: "input", focusArea: "equipment", thresholds: { target: 90, warning: 80, critical: 70 },
  }),
  {
    ...createKpiDefinition({
      kpiId: "kpi.mos.backlog_weeks",
      version: 1,
      name: "Maintenance backlog",
      businessMeaning: "Approved work not yet done, in crew-weeks: backlog labour hours divided by weekly crew capacity.",
      category: KPI_CATEGORY.MAINTENANCE,
      type: "rate",
      unit: "crew_weeks",
      direction: KPI_DIRECTION.WITHIN_RANGE,
      formula: { op: FORMULA_OPS.DIVIDE, numerator: "backlog_labour_hours", denominator: "weekly_crew_capacity_hours" },
      components: [
        { id: "backlog_labour_hours", ...MOS_COMPONENTS.backlog_labour_hours },
        { id: "weekly_crew_capacity_hours", ...MOS_COMPONENTS.weekly_crew_capacity_hours },
      ],
      grain: { time: "week", dimensions: ["site", "contract", "company"] },
      aggregation: AGGREGATION_METHOD.RECOMPUTE,
      thresholds: { target: null, warning: null, critical: null, range: { min: 2, max: 4 }, direction: KPI_DIRECTION.WITHIN_RANGE },
    }),
    mos: { kind: "input", focusArea: "equipment", drivenBy: [] },
  },
  {
    ...createKpiDefinition({
      kpiId: "kpi.mos.client_standby_hours",
      version: 1,
      name: "Client standby hours",
      businessMeaning: "Standby hours owned by the client, which may be claimable under the contract.",
      category: KPI_CATEGORY.COST,
      type: "input",
      unit: "hours",
      direction: KPI_DIRECTION.INFORMATIONAL,
      formula: { op: FORMULA_OPS.SUM, components: ["client_standby_time"] },
      components: [{ id: "client_standby_time", ...MOS_COMPONENTS.client_standby_time }],
      grain: { time: "shift", dimensions: ["asset", "contract", "site", "company"] },
      aggregation: AGGREGATION_METHOD.SUM,
    }),
    mos: { kind: "output", focusArea: "client", drivenBy: [] },
  },
];

/**
 * MOS classification for the twin's existing canonical KPIs, so RAP packs can
 * balance them with the MOS KPIs above without changing kpiSchema.js.
 */
export const TWIN_KPI_CLASSIFICATION = Object.freeze({
  "kpi.physical_availability": { kind: "output", focusArea: "equipment", drivenBy: ["kpi.pm_adherence", "kpi.mos.planned_work_ratio", "kpi.mos.maintenance_schedule_compliance"] },
  "kpi.utilisation": { kind: "output", focusArea: "production", drivenBy: ["kpi.mos.schedule_adherence"] },
  "kpi.productivity": { kind: "output", focusArea: "production", drivenBy: ["kpi.mos.efficiency", "kpi.mos.performance"] },
  "kpi.target_attainment": { kind: "output", focusArea: "production", drivenBy: ["kpi.mos.lineup_achievement", "kpi.mos.schedule_adherence"] },
  "kpi.mtbf": { kind: "output", focusArea: "equipment", drivenBy: ["kpi.pm_adherence"] },
  "kpi.mttr": { kind: "output", focusArea: "equipment", drivenBy: ["kpi.mos.backlog_weeks"] },
  "kpi.pm_adherence": { kind: "input", focusArea: "equipment", drivenBy: [] },
  "kpi.fuel_intensity": { kind: "output", focusArea: "cost", drivenBy: ["kpi.mos.efficiency"] },
  "kpi.energy_intensity": { kind: "output", focusArea: "cost", drivenBy: [] },
  "kpi.cost_per_unit": { kind: "output", focusArea: "cost", drivenBy: ["kpi.mos.month_end_on_time"] },
  "kpi.downtime_hours": { kind: "output", focusArea: "equipment", drivenBy: ["kpi.pm_adherence"] },
  "kpi.availability_loss_by_category": { kind: "output", focusArea: "equipment", drivenBy: [] },
  "kpi.oee": { kind: "output", focusArea: "production", drivenBy: ["kpi.mos.performance"] },
});

export const MOS_KPI_BY_ID = Object.fromEntries(MOS_KPIS.map((k) => [k.kpiId, k]));

/** MOS view of any KPI id: MOS KPIs carry it; twin KPIs get it from the classification. */
export function mosClassOf(kpiId) {
  return MOS_KPI_BY_ID[kpiId]?.mos || TWIN_KPI_CLASSIFICATION[kpiId] || null;
}
