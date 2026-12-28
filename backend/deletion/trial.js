/**
 * A made-up member to try "Remove personal data" on (28 Dec 2026). Test project only; the route checks that.
 * Its deletion started 31 days ago, and it has one of each kind of record. After the removal, `check` reads them back.
 * Every id starts "trial-", and nothing here accepts any other id, so a real member can't be touched.
 */
const crypto = require("crypto");

const TRIALS = "deletionTrials";
const ID = /^trial-[a-f0-9]{8}$/;
const DAY = 86400000;

/** Personal details in the records below. None of them may be left, except where a rule says so. */
const PERSONAL = ["Lindiwe Trial", "Sipho Trial", "Trial Bakery", "trial.owner@example.test", "082 555 0199", "8001015009087", "12 Example Street"];

/** [path, data, what it is, what should happen]. "kept" means kept without anything personal; "same" means untouched. */
function records(uid, now = Date.now()) {
  const old = now - 31 * DAY;
  const other = `${uid}-other`;
  return [
    [`users/${uid}`, {
      email: "trial.owner@example.test", companyName: "Trial Bakery", displayName: "Lindiwe Trial", role: "SME", roleArray: ["SME"], currentRole: "SME",
      roles: { SME: { deletedStatus: true, deletedAt: old, signInUntil: old + 7 * DAY, removeOn: old + 30 * DAY, deletedBy: "self" } },
      deletionPending: true, deletionRoles: ["SME"], createdAt: new Date(old - 90 * DAY).toISOString(), trial: true,
    }, "Account", "kept"],
    [`universalProfiles/${uid}`, {
      entityOverview: { registeredName: "Trial Bakery", province: "Gauteng", economicSectors: ["Manufacturing"], location: "12 Example Street" },
      contactDetails: { primaryContactName: "Lindiwe Trial", email: "trial.owner@example.test", phone: "082 555 0199" },
      ownershipManagement: { directors: [{ name: "Sipho Trial", blackOwned: true }] }, deletionPending: true,
    }, "Company profile", "kept"],
    [`universalProfiles/${uid}/private/registers`, { people: { p1: { idNumber: "8001015009087", address: "12 Example Street" } } }, "Directors' ID numbers", "gone"],
    [`bigEvaluations/${uid}`, { scores: { bigScore: 64 }, companyName: "Trial Bakery" }, "BIG Score", "kept"],
    [`cap-table/${uid}`, { investors: [{ name: "Sipho Trial", amount: 250000 }] }, "Ownership table", "kept"],
    [`financialData/${uid}_pnlManual_2026`, { userId: uid, revenue: 1234567, preparedBy: "Lindiwe Trial" }, "Finance figures", "kept"],
    [`peopleData/${uid}_workforceRegister`, { userId: uid, headcount: 14, rows: [{ name: "Sipho Trial", department: "Bakery", active: true, hoursPerWeek: 40 }] }, "Staff register", "kept"],
    [`mos/${uid}/actions/a1`, { title: "Ask Sipho Trial about ovens", status: "open", priority: "high", owner: "Sipho Trial" }, "Growth Suite action", "kept"],
    [`digitalTwinTenants/${uid}/downtimeEvents/d1`, { minutes: 45, reason: "mechanical", operator: "Sipho Trial", note: "Call 082 555 0199" }, "Digital twin downtime", "kept"],
    [`fundingApplicationsV2/${uid}-f1`, { userId: uid, amountRequested: 500000, status: "Submitted", purpose: "Lindiwe Trial wants an oven", contactEmail: "trial.owner@example.test" }, "Funding application", "kept"],
    [`investorApplications/${uid}-d1`, { smeId: uid, funderId: other, smeName: "Trial Bakery", funderName: "Example Capital", amount: 500000, notes: "Met Lindiwe Trial of Trial Bakery" }, "Funder's deal record", "kept"],
    [`messages/${uid}-m1`, { from: uid, to: other, type: "inbox", fromName: "Trial Bakery", subject: "Hello from Trial Bakery", content: "Call me on 082 555 0199" }, "Message in another inbox", "kept"],
    [`payments/${uid}-p1`, { userId: uid, customerName: "Trial Bakery", amount: 199, status: "paid" }, "Payment record", "same"],
    [`shared_nda/${uid}-n1`, { smeId: uid, catalystId: other, smeName: "Trial Bakery" }, "Contract another member holds", "same"],
  ];
}
const files = (uid) => [
  [`universalProfiles/documents/${uid}/registration.txt`, "Uploaded document", "gone"],
  [`cv_documents/${uid}/directors/cv.txt`, "Director's CV", "gone"],
  [`company_logos/${uid}/logo.txt`, "Logo", "gone"],
  [`support_termsheets/${uid}/term-sheet.txt`, "Term sheet from another member", "same"],
];

async function start({ db, auth, bucket }, by, now = Date.now()) {
  const uid = `trial-${crypto.randomBytes(4).toString("hex")}`;
  // Written first, so a start that stops half way can still be found and cleared.
  await db.collection(TRIALS).doc(uid).set({ by, at: new Date(now).toISOString() });
  await auth.createUser({ uid, email: `${uid}@example.test`, disabled: true }); // nobody can sign in to it
  const batch = db.batch();
  for (const [path, data] of records(uid, now)) batch.set(db.doc(path), data);
  await batch.commit();
  if (bucket) await Promise.all(files(uid).map(([path]) => bucket.file(path).save("A made-up file for the deletion trial.", { contentType: "text/plain" })));
  return { uid };
}

/** Reads every record and file back: is it there, does it still name anyone, and is that what should have happened? */
async function check({ db, auth, bucket }, uid) {
  if (!ID.test(uid)) throw new Error("That isn't a trial account.");
  const removed = (await db.collection("users").doc(uid).get()).data()?.anonymised === true;
  const rows = [];
  for (const [path, , what, expected] of records(uid)) {
    const s = await db.doc(path).get();
    const text = s.exists ? JSON.stringify(s.data()).toLowerCase() : "";
    const left = PERSONAL.filter((p) => text.includes(p.toLowerCase()));
    const state = !s.exists ? "gone" : expected === "same" ? "same" : "kept";
    rows.push({ what, state, left, ok: state === expected && (expected === "same" ? left.length > 0 : left.length === 0) });
  }
  for (const [path, what, expected] of bucket ? files(uid) : []) {
    const [exists] = await bucket.file(path).exists();
    rows.push({ what, state: exists ? "same" : "gone", left: [], ok: (exists ? "same" : "gone") === expected });
  }
  let signIn = true;
  try { await auth.getUser(uid); } catch (error) { if (error?.code !== "auth/user-not-found") throw error; signIn = false; }
  rows.push({ what: "Sign-in account", state: signIn ? "same" : "gone", left: [], ok: !signIn });
  return { uid, removed, rows: removed ? rows : [] };
}

/** Takes away everything the trial made, so made-up figures never reach BIG Insights. */
async function clear({ db, auth, bucket }, uid) {
  if (!ID.test(uid)) throw new Error("That isn't a trial account.");
  for (const top of [`universalProfiles/${uid}`, `mos/${uid}`, `digitalTwinTenants/${uid}`, `users/${uid}`]) await db.recursiveDelete(db.doc(top));
  const batch = db.batch();
  for (const [path] of records(uid)) batch.delete(db.doc(path));
  await batch.commit();
  // The day 7 and day 30 notes to BIG admins name the account in their words only, so they stay, like any message.
  if (bucket) await Promise.all(files(uid).map(([path]) => bucket.file(path).delete({ ignoreNotFound: true })));
  try { await auth.deleteUser(uid); } catch (error) { if (error?.code !== "auth/user-not-found") throw error; }
  await db.collection(TRIALS).doc(uid).delete();
}

async function list(parts) {
  const { docs } = await parts.db.collection(TRIALS).get();
  return Promise.all(docs.filter((d) => ID.test(d.id)).map((d) => check(parts, d.id)));
}

module.exports = { start, check, clear, list, records, PERSONAL };
