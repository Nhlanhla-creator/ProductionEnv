/**
 * Universities and their students (catalyst round step 3, product owner's decisions of 28 Dec 2026).
 *   GET  /api/university/list      signed in: the universities on BIG, for the student's picker
 *   GET  /api/university/link      signed in: the student's own choice
 *   POST /api/university/link      signed in: { universityId, share } or { otherName }
 *   GET  /api/university/students  signed in as a university: its students who ticked "share my progress"
 * Only the server reads or writes `universityLinks`; the browser has no rule for it. A university sees a student
 * only while that student's tick is on. A university that isn't on BIG yet is reported to every BIG admin once.
 */
const express = require("express");
const { connectFirebase } = require("../services/firebaseSettings");
const { requireUser } = require("../middleware/gates");
const rows = require("../generated/universityStudents");
const { adminIds } = require("../deletion/runDeletions");

const router = express.Router();
const OFF = { success: false, code: "university_off", error: "This isn't switched on yet." };

const isUniversityRecord = (d) => Array.isArray(d?.catalystTypes) && d.catalystTypes.includes("university");
const leaving = (d) => d?.deletionPending === true || d?.anonymised === true;
const nameOf = (profile, user) => {
  const e = profile?.formData?.entityOverview || {};
  return (e.tradingName || e.registeredName || user?.companyName || user?.organisationName || user?.username || user?.displayName || "").trim();
};

/** Every university on BIG, from the kinds saved at sign-up or on the catalyst profile. */
async function universities(db) {
  const [users, profiles] = await Promise.all([
    db.collection("users").where("catalystTypes", "array-contains", "university").get(),
    db.collection("catalystProfiles").where("catalystTypes", "array-contains", "university").get(),
  ]);
  const ids = new Set([...users.docs.map((d) => d.id), ...profiles.docs.map((d) => d.id)]);
  const out = [];
  for (const id of ids) {
    const [u, p] = await Promise.all([db.collection("users").doc(id).get(), db.collection("catalystProfiles").doc(id).get()]);
    if (leaving(u.data())) continue;
    out.push({ id, name: nameOf(p.data(), u.data()) || "University (name not set yet)" });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

async function isUniversity(db, uid) {
  const [u, p] = await Promise.all([db.collection("users").doc(uid).get(), db.collection("catalystProfiles").doc(uid).get()]);
  return !leaving(u.data()) && (isUniversityRecord(p.data()) || isUniversityRecord(u.data()));
}

/** A student named a university that isn't on BIG: tell every BIG admin the first time, count the rest. */
async function askForUniversity(db, name, now = Date.now()) {
  const key = rows.universityKey(name);
  if (!key) return;
  const ref = db.collection("universityRequests").doc(key);
  const first = await db.runTransaction(async (t) => {
    const s = await t.get(ref);
    if (s.exists) { t.update(ref, { students: (s.data().students || 1) + 1, lastAskedAt: now }); return false; }
    t.set(ref, { name: name.trim().slice(0, 120), students: 1, firstAskedAt: now, lastAskedAt: now });
    return true;
  });
  if (!first) return;
  const batch = db.batch();
  for (const id of await adminIds(db)) {
    batch.set(db.collection("messages").doc(), {
      from: "system", fromName: "BIG Marketplace", fromEmail: null, to: id, toName: "BIG admin",
      subject: `A student's university isn't on BIG: ${name.trim().slice(0, 120)}`,
      content: `A student picked "${name.trim().slice(0, 120)}" as their university, which isn't on BIG yet. It may be worth inviting them: universities use BIG for free. Further students who name it are counted in universityRequests.`,
      attachments: [], attachmentNames: [], date: new Date(now).toISOString(), kind: "university-request",
      type: "inbox", read: false, sender: "BIG Marketplace",
    });
  }
  await batch.commit();
}

const withDb = (handler) => async (req, res) => {
  const app = connectFirebase();
  if (!app) return res.status(503).json(OFF);
  try {
    await handler(app.firestore(), req, res);
  } catch (error) {
    console.error("University route failed:", error.message);
    res.status(500).json({ success: false, code: "not_done", error: "That didn't work. Please try again." });
  }
};

router.get("/list", requireUser, withDb(async (db, req, res) => {
  res.json({ success: true, universities: await universities(db) });
}));

router.get("/link", requireUser, withDb(async (db, req, res) => {
  const s = await db.collection("universityLinks").doc(req.user.uid).get();
  const link = s.exists ? s.data() : null;
  // The university's name as it is now, not as it was when the student saved (it may have filled in its profile since).
  if (link?.universityId) {
    const uni = (await universities(db)).find((u) => u.id === link.universityId);
    if (uni) link.universityName = uni.name;
  }
  res.json({ success: true, link });
}));

router.post("/link", requireUser, withDb(async (db, req, res) => {
  const uid = req.user.uid;
  const intern = await db.collection("internProfiles").doc(uid).get();
  if (!intern.exists) return res.status(403).json({ success: false, code: "not_intern", error: "Save your intern profile first." });
  const { universityId = "", otherName = "", share = false } = req.body || {};
  const now = Date.now();
  let link;
  if (universityId) {
    const list = await universities(db);
    const uni = list.find((u) => u.id === universityId);
    if (!uni) return res.status(400).json({ success: false, code: "not_university", error: "That university isn't on BIG." });
    link = { universityId, universityName: uni.name, otherName: null, share: share === true, updatedAt: now };
  } else if (String(otherName).trim()) {
    link = { universityId: null, universityName: null, otherName: String(otherName).trim().slice(0, 120), share: false, updatedAt: now };
  } else {
    link = { universityId: null, universityName: null, otherName: null, share: false, updatedAt: now };
  }
  const before = await db.collection("universityLinks").doc(uid).get();
  await db.collection("universityLinks").doc(uid).set(link);
  const askedBefore = before.exists && before.data().otherName && rows.universityKey(before.data().otherName) === rows.universityKey(link.otherName || "");
  if (link.otherName && !askedBefore) await askForUniversity(db, link.otherName, now);
  res.json({ success: true, link });
}));

router.get("/students", requireUser, withDb(async (db, req, res) => {
  const uid = req.user.uid;
  if (!(await isUniversity(db, uid))) return res.status(403).json({ success: false, code: "not_university", error: "Only a university can see this." });
  const links = await db.collection("universityLinks").where("universityId", "==", uid).where("share", "==", true).get();
  const out = [];
  for (const l of links.docs) {
    const [user, profile, apps] = await Promise.all([
      db.collection("users").doc(l.id).get(),
      db.collection("internProfiles").doc(l.id).get(),
      db.collection("internshipApplications").where("applicantId", "==", l.id).get(),
    ]);
    if (leaving(user.data()) || !profile.exists) continue;
    out.push(rows.studentRow(l.id, profile.data(), apps.docs.map((d) => d.data())));
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  res.json({ success: true, students: out, counts: rows.countGroups(out) });
}));

module.exports = router;
module.exports.universities = universities;
module.exports.askForUniversity = askForUniversity;
