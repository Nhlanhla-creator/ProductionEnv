/**
 * mos/models/store.js
 *
 * Where MOS data lives in Firestore. One tree per company:
 *
 *   mos/{companyId}                      company switch: enabled, sectorPack, pilot (admins only)
 *   mos/{companyId}/{section}/{id}       MOS records, sections below
 *   mos/{companyId}/auditLog/{id}        append-only change log
 *
 * companyId is the owner's uid, the same key the twin (digitalTwinTenants) and the
 * current Growth Suite (governanceCalendar) use. The security rules in src/firestore.rules
 * use the same section list; keep the two in step.
 */

export const MOS_ROOT = "mos";

export const MOS_SECTIONS = Object.freeze({
  MEETINGS: "meetings",
  MEETING_INSTANCES: "meetingInstances",
  ACTIONS: "actions",
  KPI_DEFINITIONS: "kpiDefinitions",
  KPI_TARGETS: "kpiTargets",
  RAP_PACKS: "rapPacks",
  OWNER_OVERRIDES: "ownerOverrides",
  HEALTH_BASELINES: "healthBaselines",
  MIGRATIONS: "migrations",
  AUDIT_LOG: "auditLog",
});

/** Saved screen records: mos/{companyId}/state/{record}. Its own rule block, because only the company's own editors read it. */
export const MOS_STATE = "state";

/** Sections that can't be deleted: actions are cancelled, not removed; logs are permanent. */
export const MOS_NO_DELETE = Object.freeze([
  MOS_SECTIONS.ACTIONS, MOS_SECTIONS.MIGRATIONS, MOS_SECTIONS.AUDIT_LOG,
]);

/** Sector packs. Mining is the first; each pack brings its own equipment groups and downtime codes. */
export const SECTOR_PACKS = Object.freeze(["mining", "construction", "manufacturing"]);

/** Firestore IDs: letters, digits, underscores and hyphens only. */
export function safeId(...parts) {
  return parts
    .map((p) => String(p ?? "").trim().replace(/[^a-zA-Z0-9_-]/g, "-"))
    .filter(Boolean)
    .join("_")
    .slice(0, 400);
}

/** Reads the company switch. MOS screens stay hidden unless an admin turned the company on. */
export function mosSwitch(rootDoc) {
  const d = rootDoc || {};
  return {
    enabled: d.enabled === true,
    sectorPack: SECTOR_PACKS.includes(d.sectorPack) ? d.sectorPack : null,
    pilot: d.pilot || null,
  };
}
