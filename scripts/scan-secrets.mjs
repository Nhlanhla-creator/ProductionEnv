#!/usr/bin/env node
/**
 * scripts/scan-secrets.mjs — find secrets before they are committed.
 *
 * No installs needed. Usage:
 *   node scripts/scan-secrets.mjs            # scan the whole repository
 *   node scripts/scan-secrets.mjs functions  # scan one folder
 *
 * Exits with code 1 if anything is found, so CI can block the pull request.
 * Matches are masked in the output; the scanner never prints a full secret.
 *
 * Firebase web config keys (AIza...) in client config files are public by
 * design and are reported as "info" only.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, extname, basename } from "node:path";

const targets = process.argv.slice(2).length ? process.argv.slice(2) : ["."];
const SKIP_DIRS = new Set(["node_modules", ".git", "build", "dist", "coverage", ".next", ".vercel"]);
const SKIP_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg", ".ico", ".mp4", ".mov", ".pdf",
  ".docx", ".xlsx", ".pptx", ".zip", ".woff", ".woff2", ".ttf", ".eot", ".map", ".lock"]);
const SKIP_FILES = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml", "scan-secrets.mjs"]);
const MAX_BYTES = 2 * 1024 * 1024;

const RULES = [
  { id: "private-key-block", level: "high", re: /-----BEGIN (RSA |EC |OPENSSH |PGP |)PRIVATE KEY-----/ },
  { id: "service-account-json", level: "high", re: /"private_key"\s*:\s*"-----BEGIN/ },
  { id: "service-account-file", level: "high", file: /(serviceAccount|service-account|firebase-adminsdk)[^/]*\.json$/i },
  { id: "env-file", level: "high", file: /(^|\/)\.env(\.[^/]*)?$/ },
  { id: "openai-key", level: "high", re: /\bsk-(proj-)?[A-Za-z0-9_-]{20,}\b/ },
  { id: "brevo-sendinblue-key", level: "high", re: /\bxkeysib-[a-f0-9]{40,}/i },
  { id: "aws-access-key", level: "high", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: "github-token", level: "high", re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  { id: "slack-token", level: "high", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { id: "stripe-key", level: "high", re: /\b(sk|rk)_live_[A-Za-z0-9]{20,}/ },
  { id: "google-oauth-secret", level: "high", re: /\bGOCSPX-[A-Za-z0-9_-]{20,}/ },
  { id: "jwt", level: "medium", re: /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/ },
  { id: "password-or-secret-assignment", level: "medium",
    re: /\b(pass(word)?|passwd|secret|client_?secret|api_?secret|auth_?token|access_?token|private_?key|smtp_?pass)\b\s*[:=]\s*["'`][^"'`\s$]{8,}["'`]/i },
  // A real value written in as the fallback for a server setting: process.env.X || "value". REACT_APP_ settings are public anyway.
  { id: "hardcoded-env-fallback", level: "high", re: /process\.env\.(?!REACT_APP_)\w+\s*\|\|\s*["'`][A-Za-z0-9+/=_-]{24,}["'`]/ },
  { id: "google-api-key", level: "info", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
];

// Values that are obviously placeholders, not secrets.
const PLACEHOLDER = /^["'`]?(•+|\*+|x+|\.{3,}|.*(your[_-]?|example|placeholder|changeme|<|\$\{|process\.env).*)["'`]?$/i;
const valueOf = (match) => (match.match(/[:=]\s*(["'`].*["'`])$/) || [])[1] || "";

const mask = (s) => (s.length <= 8 ? "****" : `${s.slice(0, 4)}…${s.slice(-2)} (${s.length} chars)`);
const findings = [];

function scanPath(path) {
  let st;
  try { st = statSync(path); } catch { return; }
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) if (!SKIP_DIRS.has(name)) scanPath(join(path, name));
    return;
  }
  scanFile(path, st);
}

function scanFile(path, st) {
  const name = basename(path);
  {
    const rel = relative(".", path).split("\\").join("/");
    for (const rule of RULES.filter((r) => r.file)) if (rule.file.test(rel)) findings.push({ rel, line: 0, id: rule.id, level: rule.level, sample: "(file name)" });
    if (SKIP_FILES.has(name) || SKIP_EXT.has(extname(name).toLowerCase()) || st.size > MAX_BYTES) return;
    let text;
    try { text = readFileSync(path, "utf8"); } catch { return; }
    if (text.includes("\u0000")) return; // binary
    const lines = text.split(/\r?\n/);
    lines.forEach((line, i) => {
      for (const rule of RULES.filter((r) => r.re)) {
        const m = line.match(rule.re);
        // The public Firebase web key belongs in browser code only. In server code a Google key is a secret.
        if (m && rule.id === "google-api-key" && /^(backend|api|functions)\//.test(rel)) { findings.push({ rel, line: i + 1, id: "google-key-in-server-code", level: "high", sample: mask(m[0]) }); continue; }
        if (m && rule.id === "password-or-secret-assignment" && PLACEHOLDER.test(valueOf(m[0]))) continue;
        if (m) findings.push({ rel, line: i + 1, id: rule.id, level: rule.level, sample: mask(m[0]) });
      }
    });
  }
}

targets.forEach(scanPath);
const order = { high: 0, medium: 1, info: 2 };
findings.sort((a, b) => order[a.level] - order[b.level] || a.rel.localeCompare(b.rel) || a.line - b.line);
for (const f of findings) console.log(`${f.level.toUpperCase().padEnd(6)} ${f.id.padEnd(30)} ${f.rel}${f.line ? `:${f.line}` : ""}  ${f.sample}`);
const blocking = findings.filter((f) => f.level !== "info");
console.log(`\n${blocking.length} possible secret(s), ${findings.length - blocking.length} info.`);
process.exit(blocking.length ? 1 : 0);
