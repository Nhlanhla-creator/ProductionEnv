/**
 * GET /api/deletion/daily   Vercel's daily job only: it sends the CRON_SECRET setting (B33, account deletion step 2).
 * POST /api/deletion/remove  BIG admins only   body: { uid }   "Remove personal data" in Pending deletion: removes that account's
 *                            roles that reached day 30, now. It isn't held back by the daily run's report-only setting.
 * GET /trial, POST /trial/start, POST /trial/clear   BIG admins, test project only: a made-up member to try the removal on.
 * The daily run is report-only until the Vercel setting DELETION_RUN_LIVE is "true". Counts come back, never names.
 */
const crypto = require("crypto");
const express = require("express");
const { connectFirebase } = require("../services/firebaseSettings");
const { rateLimit } = require("express-rate-limit");
const { requireUser } = require("../middleware/gates");
const { isAdmin } = require("../services/isAdmin");
const { onTestProject } = require("./simulator");
const trial = require("../deletion/trial");
const { runDeletions, removeNow } = require("../deletion/runDeletions");

const router = express.Router();
const OFF = { success: false, code: "deletion_off", error: "The daily deletion run is not switched on yet." };

/** The files bucket for this Firebase project: the FIREBASE_STORAGE_BUCKET setting, or the project's usual one. */
const BUCKETS = { "tuts-7ea8c": "tuts-7ea8c.appspot.com", "production-environment-cf7da": "production-environment-cf7da.firebasestorage.app" };
function bucketOf(app, env = process.env) {
  const name = String(env.FIREBASE_STORAGE_BUCKET || "").trim() || BUCKETS[app.options.credential?.projectId || app.options.projectId] || null;
  return name ? app.storage().bucket(name) : null;
}

const digest = (v) => crypto.createHash("sha256").update(v).digest();
const fromVercel = (req, secret) => crypto.timingSafeEqual(digest(req.headers.authorization || ""), digest(`Bearer ${secret}`));

router.get("/daily", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json(OFF);
  if (!fromVercel(req, secret)) return res.status(401).json({ success: false, code: "not_allowed", error: "Only the daily job can start this." });
  const app = connectFirebase();
  if (!app) return res.status(503).json(OFF);
  try {
    const live = String(process.env.DELETION_RUN_LIVE || "").trim().toLowerCase() === "true";
    const counts = await runDeletions(app.firestore(), { auth: app.auth(), bucket: bucketOf(app), live });
    console.log("Deletion run:", JSON.stringify(counts));
    res.status(counts.problems ? 500 : 200).json({ success: !counts.problems, ...counts });
  } catch (error) {
    console.error("Daily deletion run failed:", error.message);
    res.status(500).json({ success: false, code: "not_done", error: "The daily deletion run failed." });
  }
});

const perPerson = rateLimit({
  windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, validate: false,
  keyGenerator: (req) => req.user.uid,
  message: { success: false, code: "slow_down", error: "Too many removals at once. Try again in a minute." },
});

router.post("/remove", requireUser, perPerson, async (req, res) => {
  const uid = req.body?.uid;
  if (typeof uid !== "string" || !/^[\w-]{1,128}$/.test(uid)) return res.status(400).json({ success: false, code: "bad_request", error: "That account could not be read." });
  const app = connectFirebase();
  if (!app) return res.status(503).json({ success: false, code: "deletion_off", error: "BIG's server isn't connected to the database, so nothing was removed." });
  const db = app.firestore();
  try {
    if (!(await isAdmin(db, req.user))) return res.status(403).json({ success: false, code: "admins_only", error: "Only BIG admins can do this." });
    const result = await removeNow(db, { auth: app.auth(), bucket: bucketOf(app), uid });
    if (!result) return res.status(409).json({ success: false, code: "not_due", error: "Nothing on this account has reached 30 days yet, so nothing was removed." });
    console.log("Personal data removed by an admin:", JSON.stringify({ by: req.user.uid, uid, roles: result.roles, finished: result.finished, problems: result.problems.length }));
    if (result.problems.length) console.error("Removal problems:", uid, JSON.stringify(result.problems));
    res.json({ success: true, ...result });
  } catch (error) {
    console.error("Removal failed:", error.message);
    res.status(500).json({ success: false, code: "not_done", error: "The removal stopped before it finished. The account stays in the list, so try again." });
  }
});

const forTrial = (work) => [requireUser, perPerson, async (req, res) => {
  if (!onTestProject()) return res.status(403).json({ success: false, code: "test_site_only", error: "The deletion trial runs on the test site only." });
  const app = connectFirebase();
  if (!app) return res.status(503).json({ success: false, code: "deletion_off", error: "BIG's server isn't connected to the test database." });
  const parts = { db: app.firestore(), auth: app.auth(), bucket: bucketOf(app) };
  try {
    if (!(await isAdmin(parts.db, req.user))) return res.status(403).json({ success: false, code: "admins_only", error: "Only BIG admins can do this." });
    res.json({ success: true, ...(await work(parts, req.user.uid)) });
  } catch (error) {
    console.error("Deletion trial:", error.message);
    res.status(500).json({ success: false, code: "not_done", error: "The trial stopped before it finished. Clear it and try again." });
  }
}];
router.get("/trial", ...forTrial(async (parts) => ({ trials: await trial.list(parts) })));
router.post("/trial/start", ...forTrial(async (parts, by) => ({ trial: await trial.start(parts, by) })));
router.post("/trial/clear", ...forTrial(async (parts) => {
  const all = await trial.list(parts);
  for (const t of all) await trial.clear(parts, t.uid);
  return { cleared: all.length };
}));

module.exports = router;
module.exports.bucketOf = bucketOf;
