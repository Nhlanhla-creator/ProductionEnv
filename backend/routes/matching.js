/** GET /api/matching/funder-pool   (signed-in users only)   how many companies fit the caller's own funder criteria. A number, never who. */
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { requireUser } = require("../middleware/gates");
const { connectFirebase } = require("../services/firebaseSettings");
const { countFunderPool } = require("../matching/funderPool");

const router = express.Router();
const perPerson = rateLimit({
  windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, validate: false,
  keyGenerator: (req) => req.user.uid,
  message: { success: false, code: "slow_down", error: "Too many requests. Try again in a minute." },
});

router.get("/funder-pool", requireUser, perPerson, async (req, res) => {
  const db = connectFirebase()?.firestore();
  if (!db) return res.status(503).json({ success: false, code: "matching_off", error: "Matching is not switched on yet." });
  try {
    res.set("Cache-Control", "private, no-store").json({ success: true, count: await countFunderPool(db, req.user.uid) });
  } catch (error) {
    console.error("Funder pool could not be counted:", error.message);
    res.status(500).json({ success: false, code: "not_counted", error: "Matches could not be counted. Try again later." });
  }
});

module.exports = router;
