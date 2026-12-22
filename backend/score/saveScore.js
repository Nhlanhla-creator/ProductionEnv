/**
 * Works out a company's BIG Score from its records and saves it. Nothing the browser says about a score is used.
 * Takes the database as an argument, so tests run without one.
 */
const { scoreCompany } = require("../generated/scoreEngine");

const HISTORY = 24;

/** Whose score may this person refresh: their own, or that of the company they belong to. */
async function mayScore(db, uid, profileId) {
  if (profileId === uid) return true;
  const me = await db.collection("users").doc(uid).get();
  const companyId = me.exists ? me.get("companyId") : "";
  if (!companyId) return false;
  const company = await db.collection("companies").doc(companyId).get();
  return company.exists && (company.get("createdBy") || company.get("ownerId")) === profileId;
}

const data = (snap) => (snap.exists ? snap.data() : null);

async function readRecords(db, id, now) {
  const own = (name) => db.collection(name).where("userId", "==", id).get();
  const first = (snap) => (snap.empty ? null : snap.docs[0].data());
  const withId = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const solvency = async () => {
    for (const year of [now.getFullYear(), now.getFullYear() - 1]) {
      const snap = await db.collection("users").doc(id).collection("solvencyScores").doc(String(year)).get();
      if (snap.exists) return snap.data().rawMetrics || {};
    }
    return null;
  };
  // Any failed read stops the save: a score with evidence missing must not replace a good one.
  const [profile, cvs, verdicts, applications, statements, plan, pitch, credit, solvencyMetrics] = await Promise.all([
    db.collection("universalProfiles").doc(id).get(),
    db.collection("userCVData").doc(id).collection("cvs").get(),
    db.collection("legitimacyVerdicts").doc(id).get(),
    own("fundingApplicationsV2"),
    db.collection("aiFinancialEvaluations").doc(id).get(),
    own("aiEvaluations"), own("aiPitchEvaluations"), own("creditAnalyses"),
    solvency(),
  ]);
  return {
    profile: data(profile), cvs: withId(cvs), verdicts: data(verdicts)?.verdicts || {}, applications: withId(applications),
    financialStatements: data(statements), businessPlan: first(plan), pitchDeck: first(pitch), creditReport: first(credit), solvencyMetrics,
  };
}

const PILLARS = ["compliance", "legitimacy", "leadership", "operational", "fundability"];

async function saveScore(db, id, now = new Date()) {
  const records = await readRecords(db, id, now);
  if (!records.profile) return { saved: false, code: "no_profile" };
  const r = scoreCompany(records);
  if (!Number.isFinite(r.bigScore) || PILLARS.some((k) => !Number.isFinite(r.scores[k]))) throw new Error("The score could not be worked out.");

  const at = now.toISOString();
  const ref = db.collection("bigEvaluations").doc(id);
  const profileRef = db.collection("universalProfiles").doc(id);
  const saved = await db.runTransaction(async (tx) => {
    const before = data(await tx.get(ref)) || {};
    const old = before.scores || {};
    const same = old.bigScore === r.bigScore && PILLARS.every((k) => old[k] === r.scores[k])
      && (before.gateCap ?? null) === r.gateCap && (before.stage ?? null) === r.stage && (before.unchecked ?? null) === r.unchecked;
    if (same) return false;
    const history = Array.isArray(before.scoreHistory) ? before.scoreHistory : [];
    const { fundability, ...rest } = r.scores;
    // One entry each time the score itself moves; a change inside the pillars alone updates the record only.
    const moved = !history.length || history[history.length - 1].score !== r.bigScore;
    tx.set(ref, {
      smeName: records.profile.entityOverview?.registeredName || "Unnamed SME",
      scores: { ...r.scores, governanceLeadership: r.scores.leadership, bigScore: r.bigScore, lastUpdated: at },
      stage: r.stage, gateCap: r.gateCap, unchecked: r.unchecked, methodologyVersion: r.methodologyVersion, status: r.status,
      scoreHistory: moved
        ? [...history, { score: r.bigScore, timestamp: at, pillars: { ...rest, capitalAppeal: fundability }, methodologyVersion: r.methodologyVersion, status: r.status }].slice(-HISTORY)
        : history,
      savedBy: "server", updatedAt: at, createdAt: before.createdAt || at,
    }, { merge: true });
    tx.update(profileRef, { bigScore: r.bigScore, bigScoreUpdatedAt: at });
    return true;
  });
  return { saved, bigScore: r.bigScore, scores: r.scores, stage: r.stage, gateCap: r.gateCap, unchecked: r.unchecked };
}

module.exports = { mayScore, saveScore, readRecords };
