// BIG Score regression: identical profiles must give identical results before and after a profile change.
// node scripts/regression/run.mjs > /tmp/after.json   then diff with scripts/regression/baseline.json
import { buildComplianceAssessment } from "../../src/smses/SMSEDashboard/compliance-score.js";
import { buildLegitimacyAssessment } from "../../src/smses/SMSEDashboard/legitimacy-scoring.js";
import { computeAll } from "../../src/smses/SMSEDashboard/governance-scoring.js";
import { calculateOriginalBIG } from "../../src/smses/SMSEDashboard/big-score-methodology.js";
import { PROFILES } from "./profiles.mjs";
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in (o || {})).map((k) => [k, o[k]]));
const out = {};
for (const [name, p] of Object.entries(PROFILES)) {
  const c = buildComplianceAssessment(p);
  const l = buildLegitimacyAssessment(p, {});
  let g = null; try { g = computeAll(p, []); } catch (e) { g = { error: String(e.message || e) }; }
  const scores = { compliance: c.score, legitimacy: l.totalScore, governanceLeadership: g?.leadershipPercent ?? g?.overall ?? null, operational: 50, capitalAppeal: 50 };
  const m = calculateOriginalBIG({ profileData: p, scores, complianceItems: c.documents });
  out[name] = { compliance: pick(c, ["score", "gateCap", "totalRaw"]), complianceItems: (c.documents || []).map((d) => [d.key, d.present, d.state, d.credit]), legitimacy: Object.fromEntries(Object.entries(l).filter(([, v]) => typeof v === "number")), governance: g && !g.error ? Object.fromEntries(Object.entries(g).filter(([, v]) => typeof v === "number")) : g, method: { ...pick(m, ["status", "display", "final", "preCap", "missing"]), stage: m.stageInfo } };
}
console.log(JSON.stringify(out, null, 1));
