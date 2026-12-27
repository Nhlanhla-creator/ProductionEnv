/**
 * Saves the short summary other members see, worked out from the company's own profile. The browser sends no content.
 * Takes the database as an argument, so tests run without one.
 */
const crypto = require("crypto");
const { companySummary, offeringsCarried } = require("../generated/companySummary");

const PAGE = 200;
const hashOf = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);

/** { result: "saved", "same" or "removed", offerings }. Reads and writes in one transaction, so an older profile can't overwrite a newer one. */
async function saveSummary(db, id, now = new Date()) {
  const ref = db.collection("companySummaries").doc(id);
  return db.runTransaction(async (tx) => {
    const [profile, score, before] = [await tx.get(db.collection("universalProfiles").doc(id)), await tx.get(db.collection("bigEvaluations").doc(id)), await tx.get(ref)];
    // From the score record, which members can't write. Never the number in the profile, which they can.
    const bigScore = score.exists ? score.data().scores?.bigScore : undefined;
    const summary = profile.exists ? companySummary(profile.data(), { bigScore, now: now.getTime() }) : null;
    if (!summary) {
      if (!before.exists) return { result: "same" };
      tx.delete(ref);
      return { result: "removed" };
    }
    const offerings = offeringsCarried(profile.data(), summary);
    const hash = hashOf(summary);
    if (before.exists && before.get("hash") === hash) return { result: "same", offerings };
    tx.set(ref, { ...summary, hash, updatedAt: now.toISOString() }); // replaced whole, so nothing old is left behind
    return { result: "saved", offerings };
  });
}

async function eachId(db, name, fn) {
  const col = db.collection(name);
  let last = null;
  for (;;) {
    let q = col.orderBy("__name__").select().limit(PAGE);
    if (last) q = q.startAfter(last);
    const { docs } = await q.get();
    for (let i = 0; i < docs.length; i += 10) await Promise.all(docs.slice(i, i + 10).map((d) => fn(d.id)));
    if (docs.length < PAGE) return;
    last = docs[docs.length - 1];
  }
}

/** The daily run: brings every company up to date, and removes summaries whose company has gone. Counts only. */
async function saveAllSummaries(db, now = new Date()) {
  const counts = { saved: 0, same: 0, removed: 0, failed: 0, offeringsBlank: 0, offeringsLost: 0 };
  const seen = new Set();
  const one = async (id) => {
    seen.add(id);
    try {
      const { result, offerings } = await saveSummary(db, id, now);
      counts[result] += 1;
      if (offerings === "blank") counts.offeringsBlank += 1;
      if (offerings === "lost") { counts.offeringsLost += 1; console.error("Offerings didn't reach the summary:", id); }
    } catch (error) { counts.failed += 1; console.error("Summary not saved:", id, error.message); }
  };
  await eachId(db, "universalProfiles", one);
  await eachId(db, "companySummaries", (id) => (seen.has(id) ? null : one(id)));
  return counts;
}

module.exports = { saveSummary, saveAllSummaries };
