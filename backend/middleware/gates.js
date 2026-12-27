/**
 * Switches and sign-in checks for API routes that can move money, change a plan or send mail.
 * Both switches are off unless the server setting is exactly "true".
 */
const { projectName } = require("../services/firebaseSettings");

const FIREBASE_PROJECT = projectName();

function requireSwitch(setting, code, message) {
  return (req, res, next) => {
    if (process.env[setting] === "true") return next();
    res.status(503).json({ success: false, code, error: message });
  };
}

/** Checks the caller's Firebase ID token. This needs only the project id (public), not a service account. */
async function requireUser(req, res, next) {
  const token = (/^Bearer (.+)$/.exec(req.headers.authorization || "") || [])[1];
  if (!token) return res.status(401).json({ success: false, code: "sign_in_required", error: "Sign in to use this." });
  try {
    const admin = require("firebase-admin");
    const app = admin.apps.find((a) => a.name === "token-check") || admin.initializeApp({ projectId: FIREBASE_PROJECT }, "token-check");
    req.user = await app.auth().verifyIdToken(token);
  } catch (error) {
    return res.status(401).json({ success: false, code: "sign_in_required", error: "Your session has expired. Sign in again." });
  }
  next();
}

const paymentsSwitch = requireSwitch("PAYMENTS_LIVE", "payments_off", "Online payments are not switched on yet.");
const emailSwitch = requireSwitch("EMAIL_API_LIVE", "email_off", "Sending email from this address is not switched on yet.");

module.exports = { paymentsSwitch, emailSwitch, requireUser };
