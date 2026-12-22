/**
 * POST /api/score/recalculate   (signed-in users only)   body: { profileId }
 *
 * Works out the BIG Score of the caller's own company from its records and saves it. Needs the server's service
 * account with write access; without it the answer is 503 and pages carry on as before.
 */
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { mayScore, saveScore } = require("../score/saveScore");

const router = express.Router();

function firestore() {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) return null;
  const admin = require("firebase-admin");
  const app = admin.apps.find((a) => a.name === "score") || admin.initializeApp({
    credential: admin.credential.cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }),
  }, "score");
  return app.firestore();
}

// Per person, and per running copy of the server.
router.use(rateLimit({
  windowMs: 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, validate: false,
  keyGenerator: (req) => req.user.uid,
  message: { success: false, code: "slow_down", error: "Too many score updates. Try again in a minute." },
}));

router.post("/recalculate", async (req, res) => {
  const uid = req.user.uid;
  const profileId = req.body?.profileId || uid;
  if (typeof profileId !== "string" || !/^[\w-]{1,128}$/.test(profileId)) return res.status(400).json({ success: false, code: "bad_request", error: "That company could not be read." });
  const db = firestore();
  if (!db) return res.status(503).json({ success: false, code: "score_off", error: "Saving scores is not switched on yet." });
  try {
    if (!(await mayScore(db, uid, profileId))) return res.status(403).json({ success: false, code: "not_yours", error: "You can only update your own organisation's score." });
    res.json({ success: true, ...(await saveScore(db, profileId)) });
  } catch (error) {
    console.error("Score could not be saved:", error.message);
    res.status(500).json({ success: false, code: "not_saved", error: "The score could not be saved. Try again later." });
  }
});

module.exports = router;
