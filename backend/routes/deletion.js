/**
 * GET /api/deletion/daily   Vercel's daily job only: it sends the CRON_SECRET setting (B33, account deletion step 2).
 * Report-only until the Vercel setting DELETION_RUN_LIVE is "true". Counts come back, never names.
 */
const crypto = require("crypto");
const express = require("express");
const { connectFirebase } = require("../services/firebaseSettings");
const { runDeletions } = require("../deletion/runDeletions");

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

module.exports = router;
module.exports.bucketOf = bucketOf;
