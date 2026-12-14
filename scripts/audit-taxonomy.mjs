// Audit of the BIG master taxonomy: run before any change to src/smses/UniversalProfile/taxonomyData.js.
// node scripts/audit-taxonomy.mjs   → exits 1 when there are problems.
import { auditTaxonomy, activeLeaves, taxonomyLeaves } from "../src/smses/UniversalProfile/taxonomyData.js";
const problems = auditTaxonomy();
console.log(`${activeLeaves.length} offerings in use, ${taxonomyLeaves.length - activeLeaves.length} merged duplicates kept for old ids.`);
if (problems.length) { console.log(problems.map((p) => `- ${p}`).join("\n")); process.exit(1); }
console.log("No problems found.");
