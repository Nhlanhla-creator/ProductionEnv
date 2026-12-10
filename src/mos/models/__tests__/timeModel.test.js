import { TIME_BUCKETS as B, bucketHours, bucketOf, ownerOf, tileShift, toShiftComponents } from "../timeModel";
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
  test("produces twin shift components; standby handling is switchable", () => {
    const twin = toShiftComponents(result);
    expect(twin.scheduled_time).toBeCloseTo(12);
    expect(twin.available_time).toBeCloseTo(9);
    expect(twin.operating_time).toBeCloseTo(8.5); // 7 + 0.5 + standby 1, matching kpi.utilisation v2
    expect(twin.planned_downtime).toBeCloseTo(1);
    const strict = toShiftComponents(result, { standbyCountsAsOperating: false });
    expect(strict.operating_time).toBeCloseTo(7.5);
  });
});
