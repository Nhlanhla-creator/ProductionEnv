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
| KPIs | `kpiSchema.js` factory, validation, recompute rule, `kpiEngine` | `mos/models/mosKpis.js`: 16 MOS KPIs, input/output and focus-area classification |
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
    __tests__/          49 Jest tests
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

## Decisions needed from the team

1. **Standby in utilisation.** The twin's `kpi.utilisation` v2 says "standby is not deducted", so
   operating time includes standby. The MOS design deducts standby, so client-caused standby shows
   as lost utilisation that can be claimed. `toShiftComponents` defaults to the twin's current
   rule until this is decided. If the MOS rule is adopted, it should be `kpi.utilisation` v3, not
   an edit to v2.
2. **Level-1 delay codes.** The MOS adopts the twin's ten level-1 codes rather than the seven in the
   design doc. `LEVEL1_BUCKET` maps each code to a time bucket and default owner; please check
   the mapping, especially `commercial_or_strategic_standby` (mapped to "not required", owner client).
3. **Roles.** `TWIN_ROLES` has no planner, shift supervisor, operator or tally clerk. The MOS needs
   these; propose adding them to the twin's roles rather than keeping a second list.
4. **Stack.** The build spec in the design doc assumed a separate Next.js app. Building inside
   this app, on the twin, is faster and avoids duplicating the hierarchy, measurements and KPI
   engine. The spec will be updated to match once you agree.

## Next changes (release 1 sprints)

1. Contract baselines and SLA lines; week schedule and line-up (services and screens).
2. Time-state capture on the operator tablet and supervisor shift board, offline, using `timeModel`.
3. Work orders on top of `maintenance.js`; maintenance slots on the week board.
4. RAP definitions, pack build, meeting mode and board mode for meeting-room screens, using
   `actionRegister` and `rapPack`.
5. Company health fed live, using `healthScore`.
