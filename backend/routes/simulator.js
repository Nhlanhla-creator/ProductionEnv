/**
 * The BIG Simulator's server side (24 Dec 2026). Signed-in BIG admins only, test project only.
 *
 *   GET  /api/simulator/status   can it run here, and is anything left over?
 *   POST /api/simulator/start    makes temporary members and a short-lived sign-in for each
 *   POST /api/simulator/finish   { run }  removes everything that run made
 *   POST /api/simulator/clear    removes what unfinished runs left behind
 *
 * The browser then acts as each member through the normal code and the live security rules. This route can only sign in
 * accounts it has just made up itself (ids starting "sim-"), and it never accepts an id from the caller.
 */
const crypto = require("crypto");
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const TEST_PROJECT = "tuts-7ea8c"; // bigmarketplace.biz. Never the live project.
const RUNS = "simulatorRuns";
const HOUR = 3600000;
const CAST = { host: "SMSE", intern: "Intern", stranger: "Intern" };
const RUN_ID = /^[a-f0-9]{12}$/;
const uidsOf = (run) => Object.keys(CAST).map((who) => `sim-${run}-${who}`);

/** Everything a journey can write. By record id, or by a field that names the member. */
const BY_ID = ["users", "internProfiles", "internSummaries"];
const BY_FIELD = [
  ["messages", "to"], ["messages", "from"],
  ["internCalendarEvents", "internId"], ["internCalendarEvents", "sponsorId"],
  ["internshipApplications", "applicantId"], ["internshipApplications", "sponsorId"],
  ["internApplicationsV2", "userId"],
];

/** Both the project and the service account must belong to the test project. */
function onTestProject(env = process.env) {
  const account = env.FIREBASE_CLIENT_EMAIL || "";
  return env.FIREBASE_PROJECT_ID === TEST_PROJECT
    && (account.endsWith(`@${TEST_PROJECT}.iam.gserviceaccount.com`) || account === `${TEST_PROJECT}@appspot.gserviceaccount.com`);
}

function connect() {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) return null;
  const admin = require("firebase-admin");
  const app = admin.apps.find((a) => a.name === "simulator") || admin.initializeApp({
    credential: admin.credential.cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }),
  }, "simulator");
  return { db: app.firestore(), auth: app.auth() };
}

/** The same test the security rules use for a BIG admin. */
async function isAdmin(db, user) {
  if (user.admin === true) return true;
  const snap = await db.collection("users").doc(user.uid).get();
  const d = snap.exists ? snap.data() : {};
  const named = (list) => Array.isArray(list) && list.some((r) => r === "Admin" || r === "admin");
  return named(d.roleArray) || named(d.roles) || (typeof d.role === "string" && named(d.role.split(",").map((r) => r.trim())));
}

async function start({ db, auth }, by) {
  const run = crypto.randomBytes(6).toString("hex");
  const at = new Date().toISOString();
  // Written first, so a run that stops half way can still be found and removed.
  await db.collection(RUNS).doc(run).set({ by, at });
  const people = {};
  for (const [who, role] of Object.entries(CAST)) {
    const uid = `sim-${run}-${who}`;
    await db.collection("users").doc(uid).set({ role, roleArray: [role], currentRole: role, simulated: true, createdAt: at });
    people[who] = { uid, token: await auth.createCustomToken(uid, { simulated: true }) };
  }
  return { run, people };
}

/** Removes one run. The run's own record goes last, so a failed clean-up can be tried again. */
async function remove({ db, auth }, run) {
  const uids = uidsOf(run);
  const found = new Map();
  await Promise.all(BY_FIELD.map(async ([name, field]) => {
    const s = await db.collection(name).where(field, "in", uids).get();
    s.docs.forEach((d) => found.set(d.ref.path, d.ref));
  }));
  BY_ID.forEach((name) => uids.forEach((uid) => { const ref = db.collection(name).doc(uid); found.set(ref.path, ref); }));
  const refs = [...found.values()];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  const { errors = [] } = await auth.deleteUsers(uids); // someone who never signed in has no account, which is fine
  if (errors.length) throw new Error(`${errors.length} temporary accounts could not be removed`);
  await db.collection(RUNS).doc(run).delete();
}

/** Runs that never finished. Someone else's run counts only after an hour, because it may still be going. */
async function leftovers(db, by, now = Date.now()) {
  const s = await db.collection(RUNS).get();
  return s.docs.filter((d) => RUN_ID.test(d.id) && (d.get("by") === by || now - Date.parse(d.get("at")) > HOUR)).map((d) => d.id);
}

function makeRouter({ connection = connect, allowed = onTestProject } = {}) {
  const router = express.Router();
  router.use(rateLimit({
    windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, validate: false,
    keyGenerator: (req) => req.user.uid,
    message: { success: false, code: "slow_down", error: "Too many runs. Try again in a minute." },
  }));
  router.use(async (req, res, next) => {
    try {
      if (!process.env.FIREBASE_PRIVATE_KEY && connection === connect) return res.status(503).json({ success: false, code: "simulator_off", error: "The server has no access to the test database yet." });
      if (!allowed()) return res.status(403).json({ success: false, code: "test_site_only", error: "The simulator runs on the test site only." });
      req.sim = connection();
      if (!req.sim) return res.status(503).json({ success: false, code: "simulator_off", error: "The server has no access to the test database yet." });
      if (!(await isAdmin(req.sim.db, req.user))) return res.status(403).json({ success: false, code: "admins_only", error: "Only BIG admins can use the simulator." });
      next();
    } catch (error) {
      console.error("Simulator could not start:", error.message);
      res.status(500).json({ success: false, code: "failed", error: "The simulator could not start. Try again later." });
    }
  });
  const answer = (work) => async (req, res) => {
    try { res.json({ success: true, ...(await work(req)) }); } catch (error) {
      console.error("Simulator:", error.message);
      res.status(error.status || 500).json({ success: false, code: "failed", error: error.status ? error.message : "That didn't work. Try again, or remove leftovers." });
    }
  };
  router.get("/status", answer(async ({ sim, user }) => ({ leftovers: (await leftovers(sim.db, user.uid)).length })));
  router.post("/start", answer(({ sim, user }) => start(sim, user.uid)));
  router.post("/finish", answer(async ({ sim, user, body }) => {
    const run = body?.run;
    if (typeof run !== "string" || !RUN_ID.test(run)) throw Object.assign(new Error("That run could not be read."), { status: 400 });
    const record = await sim.db.collection(RUNS).doc(run).get();
    if (record.exists && record.get("by") !== user.uid) throw Object.assign(new Error("That run belongs to another admin."), { status: 403 });
    if (record.exists) await remove(sim, run);
    return { removed: record.exists ? 1 : 0 };
  }));
  router.post("/clear", answer(async ({ sim, user }) => {
    const runs = await leftovers(sim.db, user.uid);
    for (const run of runs) await remove(sim, run);
    return { removed: runs.length };
  }));
  return router;
}

module.exports = makeRouter();
module.exports.makeRouter = makeRouter;
module.exports.onTestProject = onTestProject;
