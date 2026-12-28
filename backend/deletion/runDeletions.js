/**
 * The daily deletion run (B33, agreed 27 Dec 2026; plan: claude/account-deletion-plan.md, step 2).
 * - Roles that reached day 30 lose their personal data, with the same steps as the admin's "Remove personal data".
 * - When no member role is left, the sign-in account is deleted too (a BIG admin keeps theirs).
 * - Every BIG admin gets one in-app message per account and day: day 7 (closed) and day 30 (removed, or would be).
 * Report-only until the Vercel setting DELETION_RUN_LIVE is "true": it reads everything, counts what it would remove,
 * and changes nothing except the admin messages and the note that each was sent.
 * Takes the database, sign-in service and bucket as arguments, so tests run without Firebase.
 */
const steps = require("../generated/deletionSteps");
const { adminStore } = require("./adminStore");

const ADMIN = ["Admin", "admin"];

/** Every BIG admin's id, the same roles the security rules accept. Anonymised records are left out. */
async function adminIds(db) {
  const ids = new Set();
  for (const q of [db.collection("users").where("roleArray", "array-contains-any", ADMIN), db.collection("users").where("role", "in", ADMIN)]) {
    const { docs } = await q.get();
    docs.filter((d) => d.get("anonymised") !== true).forEach((d) => ids.add(d.id));
  }
  return [...ids];
}

function message(to, { subject, text }, now) {
  return {
    from: "system", fromName: "BIG Marketplace", fromEmail: null, to, toName: "BIG admin", subject, content: text,
    attachments: [], attachmentNames: [], date: new Date(now).toISOString(), kind: "account-deletion",
    linkTo: "/admin/pending-deletion", type: "inbox", read: false, sender: "BIG Marketplace",
  };
}

async function tell(db, admins, words, now) {
  const batch = db.batch();
  for (const id of admins) batch.set(db.collection("messages").doc(), message(id, words, now));
  await batch.commit();
  return admins.length;
}

const markSent = (db, uid, role, kind, now) => db.collection("users").doc(uid).update({ [`deletionNotices.${role}.${kind}`]: now });

async function deleteSignIn(auth, uid) {
  try { await auth.deleteUser(uid); return true; } catch (error) {
    if (error?.code === "auth/user-not-found") return true; // already gone
    throw error;
  }
}

const nothing = (problem) => ({ records: 0, linked: 0, messages: 0, files: 0, tenders: 0, finished: false, problems: [problem] });

/** Removes one account's due roles for real, and the sign-in when no member role is left. The daily run and the admin's button both use it. */
async function removeDue(db, store, auth, uid, roles, now) {
  let result;
  try { result = await steps.removeRoles(store, uid, roles, { now }); } catch (error) { return nothing(error.message); }
  if (!result.finished || !result.wholeAccount || !auth) return result;
  try {
    result.signInRemoved = await deleteSignIn(auth, uid);
    await db.collection("users").doc(uid).update({ signInAccountRemoved: true });
  } catch (error) { result.problems.push(`sign-in: ${error.message}`); }
  return result;
}

/** "Remove personal data": the roles come from the member's record, never from the browser. */
async function removeNow(db, { auth, bucket = null, uid, now = Date.now() }) {
  const snap = await db.collection("users").doc(uid).get();
  const roles = snap.exists ? steps.dueRoles(steps.pendingItem(uid, snap.data(), now)) : [];
  if (!roles.length) return null;
  return { ...(await removeDue(db, adminStore(db, bucket), auth, uid, roles, now)), roles };
}

async function runDeletions(db, { auth, bucket = null, live = false, now = Date.now() } = {}) {
  const store = adminStore(db, bucket);
  const run = live ? "live" : "report";
  const out = { live, pending: 0, due: 0, removed: 0, signInRemoved: 0, messages: 0, problems: 0 };
  const admins = await adminIds(db);
  const { docs } = await db.collection("users").where("deletionPending", "==", true).get();
  out.pending = docs.length;

  for (const d of docs) {
    const item = steps.pendingItem(d.id, d.data(), now);
    const due = steps.dueRoles(item);
    let result = null;
    if (due.length) {
      out.due += due.length;
      if (live) {
        result = await removeDue(db, store, auth, item.uid, due, now);
        if (result.finished) out.removed += due.length;
        if (result.signInRemoved) out.signInRemoved++;
      } else {
        try { result = await steps.removeRoles(steps.reportOnly(store), item.uid, due, { now }); } catch (error) { result = nothing(error.message); }
      }
      if (result.problems.length) {
        out.problems += result.problems.length;
        console.error("Deletion run:", item.uid, JSON.stringify(result.problems));
      }
    }

    // One message per account and day, to every admin. A live removal is always reported, even if day 30 was told before.
    const notices = steps.noticesDue(item).filter((n) => n.kind === "day7" || !live);
    if (live) for (const role of due) notices.push({ role, kind: "day30", removeOn: item.roles.find((r) => r.role === role)?.removeOn });
    for (const notice of notices) {
      try {
        out.messages += await tell(db, admins, steps.noticeText(item, notice, { run, result }), now);
        await markSent(db, item.uid, notice.role, notice.kind, now);
      } catch (error) {
        out.problems++;
        console.error("Deletion notice not sent:", item.uid, notice.kind, error.message);
      }
    }
  }
  // Accounts whose data is gone but whose sign-in couldn't be deleted at the time: try again.
  if (live && auth) {
    const left = await db.collection("users").where("signInAccountRemoved", "==", false).get();
    for (const d of left.docs) {
      try { await deleteSignIn(auth, d.id); await d.ref.update({ signInAccountRemoved: true }); out.signInRemoved++; } catch (error) {
        out.problems++;
        console.error("Sign-in not deleted:", d.id, error.message);
      }
    }
  }
  return out;
}

module.exports = { runDeletions, removeNow, adminIds };
