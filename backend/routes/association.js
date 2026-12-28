/**
 * GET /api/association/people?kind=investor|catalyst|advisor   signed in as an association
 * The browser never receives a whole profile: see ../association/people.js for what is shared.
 */
const express = require("express");
const { connectFirebase } = require("../services/firebaseSettings");
const { requireUser } = require("../middleware/gates");
const { KINDS, peopleFor } = require("../association/people");

const router = express.Router();

router.get("/people", requireUser, async (req, res) => {
  const kind = String(req.query.kind || "");
  if (!Object.prototype.hasOwnProperty.call(KINDS, kind)) return res.status(400).json({ success: false, code: "bad_kind", error: "Choose investors, catalysts or advisors." });
  const app = connectFirebase();
  if (!app) return res.status(503).json({ success: false, code: "association_off", error: "This isn't switched on yet." });
  try {
    res.json({ success: true, ...(await peopleFor(app.firestore(), req.user.uid, kind)) });
  } catch (error) {
    console.error("Association route failed:", error.message);
    res.status(500).json({ success: false, code: "not_done", error: "That didn't work. Please try again." });
  }
});

module.exports = router;
