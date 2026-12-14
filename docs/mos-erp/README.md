# MOS ERP

The MOS ERP is a Management Operating System layer built on top of the Digital Twin module
(`src/digitalTwin`). The twin describes the business: hierarchy, assets, measurements, downtime
and KPIs. The MOS runs it: forecast, plan, implement, review and report, from strategy down to
each shift and asset.

The full design is in the BIG design doc, "BIG ERP + MOS: Build Blueprint". Read these tabs
first: **Mining MOS map** (and its sub-tabs 1 to 8), **Build spec R1**, **Company health** and
**Implementation journey**.

## How the MOS builds on the twin

Nothing in `src/digitalTwin` changes. The MOS reuses it and adds to it.

| MOS need | Reused from the twin | Added by the MOS |
|---|---|---|
| Company structure, contracts, sites, assets | `NODE_TYPES`, hierarchy, effective-dated assignments, asset register | Contract baselines and SLA lines; ownership status on assets |
| Shift capture | `shiftCapture.js`, `measurementService`, measurement states, data confidence | Line-ups, time states that tile the shift, offline tablet capture |
| Time model | `DOWNTIME_LEVEL_1`, `DOWNTIME_RESPONSIBILITY`, `SHIFT_COMPONENTS` | `mos/models/timeModel.js`: buckets, default owners, contract overrides, shift tiling |
| KPIs | `kpiSchema.js` factory, validation, recompute rule, `kpiEngine` | `mos/models/mosKpis.js`: 17 MOS KPIs (including net utilisation), input/output and focus-area classification |
| Status and trends | `VARIANCE_STATUS`, KPI thresholds | `mos/models/status.js`: red/amber/green and the three-period trend flag |
| Review | — | `actionRegister.js` (six fields plus evidence), `rapPack.js` (pack quality and KPI balance checks) |
| Company health | — | `healthScore.js`: indicator to company scores, coverage, confidence, baseline change |
| Maintenance | `kpi.pm_adherence`, `kpi.mtbf`, `kpi.mttr` | `maintenance.js`: work order lifecycle, backlog in crew-weeks, services due, planned work ratio |

## What is in this first change

Pure, tested domain logic only: no screens, no Firestore writes, no changes to existing files,
nothing imported by the app yet. It can't affect production.

```
src/mos/
  index.js
  models/
    timeModel.js        time buckets, owners, shift tiling, twin shift components
    mosKpis.js          MOS KPI definitions built with the twin's createKpiDefinition
    status.js           KPI status and trend flag
    actionRegister.js   actions: wording check, revised dates, evidence to close, escalation
    rapPack.js          RAP pack quality checks and KPI balance check
    healthScore.js      company health scoring
    maintenance.js      work orders, backlog, services due, planned work ratio
    __tests__/          52 Jest tests
docs/mos-erp/README.md  this file
```

Run the tests with the app's existing runner:

```
CI=true npm test -- src/mos
```

(`CI=true` runs once instead of in watch mode.)

## Conventions

- Firestore: MOS collections go under the twin's tenant root, `digitalTwinTenants/{tenantId}/…`,
  for example `…/raps`, `…/actions`, `…/workOrders`, `…/contractBaselines`.
- Calculations live in `src/mos/models` as pure functions with tests. Services and screens call
  them; screens never calculate KPIs themselves.
- KPI ids for MOS KPIs start with `kpi.mos.`. Ratios always use `aggregation: recompute`.

## Decisions made (10 December 2026)

1. **Utilisation and net utilisation.** `kpi.utilisation` stays as it is:
   (engineering hours − production downtime) ÷ engineering hours, standby not deducted.
   A separate KPI, `kpi.mos.net_utilisation`, is added:
   (shift hours − total downtime) ÷ shift hours, where total downtime is engineering downtime,
   production downtime and standby (including commercial standby).
   `toShiftComponents` returns the components for both.
2. **Level-1 delay codes.** The twin's ten level-1 codes are used, mapped by `LEVEL1_BUCKET`.
   Owners are editable per contract with `setOwnerOverride` (audited, reason required). Owners
   include **force majeure** (`MOS_OWNER.FORCE_MAJEURE`) for "acts of God" such as severe weather
   and strikes; `FORCE_MAJEURE_SUGGESTIONS` lists codes contracts commonly re-assign.
3. **Roles.** Planner, shift supervisor, operator and tally clerk are added to `TWIN_ROLES`
   (one role list for the twin and the MOS).
4. **Stack.** The MOS is built inside this app, on the twin. The design doc's build spec is being
   updated to match.

## Next changes (release 1 sprints)

1. Contract baselines and SLA lines; week schedule and line-up (services and screens).
2. Time-state capture on the operator tablet and supervisor shift board, offline, using `timeModel`.
3. Work orders on top of `maintenance.js`; maintenance slots on the week board.
4. RAP definitions, pack build, meeting mode and board mode for meeting-room screens, using
   `actionRegister` and `rapPack`.
5. Company health fed live, using `healthScore`.

## Firestore: `mos/{companyId}`

`companyId` is the owner's uid, the same key used by `digitalTwinTenants` and `governanceCalendar`.

| Path | What | Who writes |
|---|---|---|
| `mos/{companyId}` | Company switch: `enabled`, `sectorPack` (`mining` first), `pilot` | Admins only |
| `mos/{companyId}/meetings`, `meetingInstances`, `kpiDefinitions`, `kpiTargets`, `rapPacks`, `ownerOverrides`, `healthBaselines` | MOS records | Company editors, once the company is switched on |
| `mos/{companyId}/actions` | Action register | Editors. Never deleted (cancel instead). `byWhen` never changes. `done` needs evidence and `checkedBy` |
| `mos/{companyId}/migrations` | One record per migration run | Written once |
| `mos/{companyId}/auditLog` | Change log | Written once, never changed |

Readers are the same as the Growth Suite RAPs today (`growthSuiteRead`): the owner, company
members, and investors, catalysts and advisors the company has given access.

Every record carries `companyId` and `updatedBy` (the signed-in user); the rules check both.
All MOS reads and writes go through `src/mos/services/mosStore.js` and its single `mosDb()` handle.

### Switching on the pilot (Ocean Blue Mine)

The pilot runs on the demo site as **Ocean Blue Mine**, a demo company standing in for the first contract-miner client.

1. An admin creates `mos/{Ocean Blue Mine owner uid}` with `{ enabled: true, sectorPack: "mining", pilot: "Ocean Blue Mine" }`
   in the Firebase project the demo site uses.
2. Signed in as the Ocean Blue Mine owner, open the Governance Calendar and click **Bring in new RAPs**
   on the MOS pilot card (`syncGovernanceCalendar`). It copies meetings, meeting dates and actions that
   are not yet in the MOS from `governanceCalendar/{uid}`, skips anything already there and leaves the
   source unchanged. It is safe to run as often as needed; each run that adds something writes a
   `migrations/gc_sync_<time>` record and an audit log entry. Changes to items already brought in
   are not copied: during the pilot the calendar remains the place to edit them.
3. After migration, link each action's `byWhomName` to a person (the Growth Suite stored names, not users).
   Actions that were Done before the MOS are kept as done with `legacyClosedWithoutEvidence: true`.
