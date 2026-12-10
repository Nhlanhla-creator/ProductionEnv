import { validateKpiDefinition } from "../../../digitalTwin/models/kpiSchema";
import { MOS_KPIS, MOS_KPI_BY_ID, TWIN_KPI_CLASSIFICATION, mosClassOf } from "../mosKpis";

describe("MOS KPI definitions", () => {
  test("every MOS KPI passes the twin's own validation", () => {
    for (const def of MOS_KPIS) {
      const result = validateKpiDefinition(def);
      if (!result.ok) throw new Error(`${def.kpiId}: ${JSON.stringify(result.errors)}`);
      expect(result.ok).toBe(true);
    }
  });
  test("ids are unique and namespaced", () => {
    const ids = MOS_KPIS.map((k) => k.kpiId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith("kpi.mos.")).toBe(true);
  });
  test("ratios are recomputed, never averaged", () => {
    for (const def of MOS_KPIS.filter((k) => k.type === "ratio")) expect(def.aggregation).toBe("recompute");
  });
  test("every KPI is classified as input or output with a focus area", () => {
    for (const def of MOS_KPIS) {
      expect(["input", "output"]).toContain(def.mos.kind);
      expect(def.mos.focusArea).toBeTruthy();
    }
  });
  test("twin KPIs are classified, and their drivers exist", () => {
    for (const [id, c] of Object.entries(TWIN_KPI_CLASSIFICATION)) {
      expect(mosClassOf(id)).toBe(c);
      for (const driver of c.drivenBy) expect(Boolean(MOS_KPI_BY_ID[driver] || TWIN_KPI_CLASSIFICATION[driver])).toBe(true);
    }
  });
});
