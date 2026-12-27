/**
 * POST /api/summary/refresh   (signed-in users only)   body: { profileId }   updates the caller's own company, or any for a BIG admin
 * POST /api/summary/all       BIG admins only: every company, from Admin > Settings > Profile privacy. Counts come back
 * GET  /api/summary/daily     Vercel's daily job only: it sends the CRON_SECRET setting. Off until that is set.
 */
const crypto = require("crypto");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { requireUser } = require("../middleware/gates");
const { mayScore } = require("../score/saveScore");
const { isAdmin } = require("../services/isAdmin");
const { connectFirebase } = require("../services/firebaseSettings");
const { saveSummary, saveAllSummaries } = require("../summary/saveSummary");

const router = express.Router();
const OFF = { success: false, code: "summary_off", error: "Company summaries are not switched on yet." };

const perPerson = rateLimit({
  windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, validate: false,
  keyGenerator: (req) => req.user.uid,
  message: { success: false, code: "slow_down", error: "Too many updates. Try again in a minute." },
});

router.post("/refresh", requireUser, perPerson, async (req, res) => {
  const uid = req.user.uid;
  const profileId = req.body?.profileId || uid;
  if (typeof profileId !== "string" || !/^[\w-]{1,128}$/.test(profileId)) return res.status(400).json({ success: false, code: "bad_request", error: "That company could not be read." });
  const db = connectFirebase()?.firestore();
  if (!db) return res.status(503).json(OFF);
  try {
    if (!(await mayScore(db, uid, profileId)) && !(await isAdmin(db, req.user))) return res.status(403).json({ success: false, code: "not_yours", error: "You can only update your own organisation's summary." });
    res.json({ success: true, result: (await saveSummary(db, profileId)).result });
  } catch (error) {
    console.error("Summary could not be saved:", error.message);
    res.status(500).json({ success: false, code: "not_saved", error: "The summary could not be saved. Try again later." });
  }
});

router.post("/all", requireUser, perPerson, async (req, res) => {
  const db = connectFirebase()?.firestore();
  if (!db) return res.status(503).json(OFF);
  try {
    if (!(await isAdmin(db, req.user))) return res.status(403).json({ success: false, code: "admins_only", error: "Only BIG admins can do this." });
    res.json({ success: true, ...(await saveAllSummaries(db)) });
  } catch (error) {
    console.error("Summaries could not be saved:", error.message);
    res.status(500).json({ success: false, code: "not_saved", error: "The summaries could not be saved. Try again later." });
  }
});

const digest = (v) => crypto.createHash("sha256").update(v).digest();
const fromVercel = (req, secret) => crypto.timingSafeEqual(digest(req.headers.authorization || ""), digest(`Bearer ${secret}`));

router.get("/daily", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json(OFF);
  if (!fromVercel(req, secret)) return res.status(401).json({ success: false, code: "not_allowed", error: "Only the daily job can start this." });
  const db = connectFirebase()?.firestore();
  if (!db) return res.status(503).json(OFF);
  try {
    const counts = await saveAllSummaries(db);
    console.log("Company summaries:", JSON.stringify(counts));
    res.status(counts.failed ? 500 : 200).json({ success: !counts.failed, ...counts });
  } catch (error) {
    console.error("Daily summaries failed:", error.message);
    res.status(500).json({ success: false, code: "not_saved", error: "The daily run failed." });
  }
});

module.exports = router;
