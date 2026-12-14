import { MOS_OWNER, TIME_BUCKETS as B, bucketHours, bucketOf, ownerOf, setOwnerOverride, tileShift, toShiftComponents } from "../timeModel";
import { DOWNTIME_LEVEL_1 as L1, DOWNTIME_RESPONSIBILITY as OWNER } from "../../../digitalTwin/models/enums";

const day = "2026-12-14";
const t = (hhmm) => `${day}T${hhmm}:00.000Z`;

// A 12-hour day shift, 06:00-18:00 UTC for simplicity.
const shift = [
  { start: t("06:00"), end: t("06:30"), level1Code: L1.OPERATIONAL_DELAY, level2Code: "pre_start" },
  { start: t("06:30"), end: t("10:00"), bucket: B.PRODUCTIVE },
  { start: t("10:00"), end: t("12:00"), level1Code: L1.UNPLANNED_MECHANICAL, level2Code: "final_drive" },
  { start: t("12:00"), end: t("13:00"), level1Code: L1.EXTERNAL_DELAY, level2Code: "no_area" },
  { start: t("13:00"), end: t("13:30"), bucket: B.IDLE },
  { start: t("13:30"), end: t("17:00"), bucket: B.PRODUCTIVE },
  { start: t("17:00"), end: t("18:00"), level1Code: L1.PLANNED_MAINTENANCE, level2Code: "service_250h" },
];

describe("bucketOf", () => {
  test("maps level-1 codes to buckets", () => {
    expect(bucketOf({ level1Code: L1.UNPLANNED_MECHANICAL })).toBe(B.ENGINEERING_DELAY);
    expect(bucketOf({ level1Code: L1.EXTERNAL_DELAY })).toBe(B.STANDBY);
    expect(bucketOf({ level1Code: L1.COMMERCIAL_STANDBY })).toBe(B.NOT_REQUIRED);
  });
  test("rejects unknown buckets and codes", () => {
    expect(() => bucketOf({ bucket: "lunch" })).toThrow();
    expect(() => bucketOf({ level1Code: "nonsense" })).toThrow();
  });
});

describe("ownerOf", () => {
  test("uses the default owner, then contract overrides by level 1, then level 2", () => {
    const state = { level1Code: L1.OPERATIONAL_DELAY, level2Code: "blast_clearance" };
    expect(ownerOf(state)).toBe(OWNER.INTERNAL);
    expect(ownerOf(state, { level1: { [L1.OPERATIONAL_DELAY]: OWNER.CLIENT } })).toBe(OWNER.CLIENT);
    expect(ownerOf(state, { level1: { [L1.OPERATIONAL_DELAY]: OWNER.SUPPLIER }, level2: { blast_clearance: OWNER.CLIENT } })).toBe(OWNER.CLIENT);
  });
});

describe("tileShift", () => {
  test("accepts states that cover the shift exactly", () => {
    expect(tileShift(shift, t("06:00"), t("18:00")).ok).toBe(true);
  });
  test("finds gaps and overlaps", () => {
    const gappy = shift.filter((_, i) => i !== 3);
    const r1 = tileShift(gappy, t("06:00"), t("18:00"));
    expect(r1.ok).toBe(false);
    expect(r1.gaps).toHaveLength(1);
    const overlapping = [...shift, { start: t("09:00"), end: t("09:30"), bucket: B.IDLE }];
    const r2 = tileShift(overlapping, t("06:00"), t("18:00"));
    expect(r2.ok).toBe(false);
    expect(r2.overlaps).toHaveLength(1);
  });
  test("finds a short shift end", () => {
    expect(tileShift(shift.slice(0, -1), t("06:00"), t("18:00")).gaps).toHaveLength(1);
  });
});

describe("bucketHours and toShiftComponents", () => {
  const result = bucketHours(shift);
  test("sums hours per bucket", () => {
    expect(result.hours[B.PRODUCTIVE]).toBeCloseTo(7);
    expect(result.hours[B.IDLE]).toBeCloseTo(0.5);
    expect(result.hours[B.ENGINEERING_DELAY]).toBeCloseTo(3);
    expect(result.hours[B.OPERATIONAL_DELAY]).toBeCloseTo(0.5);
    expect(result.hours[B.STANDBY]).toBeCloseTo(1);
    expect(result.plannedEngineering).toBeCloseTo(1);
    expect(result.byOwner[OWNER.CLIENT]).toBeCloseTo(1);
  });
  test("produces twin components (utilisation keeps standby) and net utilisation components", () => {
    const c = toShiftComponents(result);
    expect(c.scheduled_time).toBeCloseTo(12);
    expect(c.available_time).toBeCloseTo(9); // engineering hours
    expect(c.operating_time).toBeCloseTo(8.5); // 9 − 0.5 production downtime; standby not deducted
    expect(c.planned_downtime).toBeCloseTo(1);
    expect(c.standby_time).toBeCloseTo(1);
    expect(c.total_downtime).toBeCloseTo(4.5); // 3 engineering + 0.5 production + 1 standby
    expect(c.net_operating_time).toBeCloseTo(7.5);
    // utilisation 8.5 / 9 = 94.4%; net utilisation 7.5 / 12 = 62.5%
    expect((c.operating_time / c.available_time) * 100).toBeCloseTo(94.44, 1);
    expect((c.net_operating_time / c.shift_time) * 100).toBeCloseTo(62.5);
  });
  test("commercial standby counts as standby in net utilisation", () => {
    const parked = bucketHours([
      { start: t("06:00"), end: t("12:00"), bucket: B.PRODUCTIVE },
      { start: t("12:00"), end: t("18:00"), level1Code: L1.COMMERCIAL_STANDBY },
    ]);
    const c = toShiftComponents(parked);
    expect(c.operating_time).toBeCloseTo(12);
    expect(c.net_operating_time).toBeCloseTo(6);
  });
});

describe("force majeure and owner overrides", () => {
  test("a contract can re-assign weather and strikes to force majeure, with an audit trail", () => {
    let o = setOwnerOverride({}, { level: "level1", code: L1.WEATHER_ENVIRONMENT, owner: MOS_OWNER.FORCE_MAJEURE, reason: "Clause 33: force majeure", by: "u-contract-mgr", at: "2026-12-10T09:00:00Z" });
    o = setOwnerOverride(o, { level: "level2", code: "strike", owner: MOS_OWNER.FORCE_MAJEURE, reason: "Clause 33", by: "u-contract-mgr" });
    expect(ownerOf({ level1Code: L1.WEATHER_ENVIRONMENT }, o)).toBe("force_majeure");
    expect(ownerOf({ level1Code: L1.EXTERNAL_DELAY, level2Code: "strike" }, o)).toBe("force_majeure");
    expect(o.history).toHaveLength(2);
    expect(o.history[0].previous).toBeNull();
  });
  test("refuses unknown owners and changes without a reason", () => {
    expect(() => setOwnerOverride({}, { level: "level1", code: L1.WEATHER_ENVIRONMENT, owner: "god", reason: "x", by: "u1" })).toThrow();
    expect(() => setOwnerOverride({}, { level: "level1", code: L1.WEATHER_ENVIRONMENT, owner: "force_majeure", reason: "", by: "u1" })).toThrow();
  });
});
