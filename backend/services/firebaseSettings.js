/**
 * The one place that reads the server's Firebase settings (27 Dec 2026). They are pasted into Vercel by hand from the
 * service account file, so stray quotes, commas and spaces are ignored, and a wrong setting is named.
 * A problem never contains any part of a value.
 */
const crypto = require("crypto");

const NAMES = { projectId: "FIREBASE_PROJECT_ID", clientEmail: "FIREBASE_CLIENT_EMAIL", key: "FIREBASE_PRIVATE_KEY" };
const IN_FILE = { projectId: "project_id", clientEmail: "client_email", key: "private_key" };

/** What was pasted, without what came along with it: quotes, a comma, the line's name, or the whole file. */
function clean(raw, field) {
  let v = String(raw || "").trim();
  if (v.startsWith("{")) {
    try { v = String(JSON.parse(v)[IN_FILE[field]] || "").trim(); } catch { /* not the whole file: checked below */ }
  }
  v = v.replace(new RegExp(`^["']?${IN_FILE[field]}["']?\\s*:\\s*`), "");
  return v.replace(/^[\s"',]+|[\s"',]+$/g, "");
}

const MARK = (end) => `-----${end} PRIVATE KEY-----`;
function keyProblem(key) {
  if (!key.includes(MARK("BEGIN"))) return "doesn't start with the BEGIN PRIVATE KEY part";
  if (!key.includes(MARK("END"))) return "is cut off: the END PRIVATE KEY part is missing";
  try { crypto.createPrivateKey(key); return null; } catch { return "can't be read. Part of it is missing or changed, so copy it again"; }
}

/** The cleaned settings, and what is wrong with them: [{ setting, problem }]. */
function readSettings(env = process.env) {
  const s = Object.fromEntries(Object.keys(NAMES).map((f) => [f, clean(env[NAMES[f]], f)]));
  s.key = s.key.replace(/\\n/g, "\n");
  const problems = [];
  const wrong = (field, problem) => problems.push({ setting: NAMES[field], problem });
  const project = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(s.projectId);
  if (!s.projectId) wrong("projectId", "is missing");
  else if (!project) wrong("projectId", "isn't a Firebase project ID");
  // App Engine's default account names the project before the @ instead of after it.
  const account = /^[^\s@]+@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/.exec(s.clientEmail)
    || /^([a-z0-9-]+)@appspot\.gserviceaccount\.com$/.exec(s.clientEmail);
  if (!s.clientEmail) wrong("clientEmail", "is missing");
  else if (!account) wrong("clientEmail", "isn't the client_email from the file. It ends in .iam.gserviceaccount.com");
  else if (project && account[1] !== s.projectId) wrong("clientEmail", "belongs to a different Firebase project from FIREBASE_PROJECT_ID");
  if (!s.key) wrong("key", "is missing");
  else { const p = keyProblem(s.key); if (p) wrong("key", p); }
  return { ...s, problems };
}

/** The server's own connection, or null when a setting is missing or wrong. */
function connectFirebase(env = process.env) {
  const { projectId, clientEmail, key, problems } = readSettings(env);
  if (problems.length) return null;
  const admin = require("firebase-admin");
  return admin.apps.find((a) => a.name === "server-data")
    || admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey: key }) }, "server-data");
}

/** Plain words when the settings look right but Google refuses them. Null for any other error. */
function refusalReason(error) {
  const text = `${error?.code ?? ""} ${error?.message ?? ""}`;
  if (/invalid_grant|UNAUTHENTICATED|invalid.{0,20}(jwt|credential)|account not found/i.test(text)) return "Google didn't accept the key. It may have been deleted, or the email and the key come from different files.";
  if (/PERMISSION_DENIED/i.test(text)) return "The service account isn't allowed to use the database.";
  return null;
}

/** The project whose sign-ins the server accepts. */
const projectName = (env = process.env) => clean(env.FIREBASE_PROJECT_ID, "projectId") || "tuts-7ea8c";

module.exports = { readSettings, connectFirebase, refusalReason, projectName };
