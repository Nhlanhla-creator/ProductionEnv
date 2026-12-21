/**
 * GET /api/website/check?url=<address>   (signed-in users only)
 *
 * Says whether a company website is actually live, so My Website can show "not active" instead of opening a dead
 * address. The browser can't check this itself (other sites block it), so the server looks the address up and asks
 * for the page. Only public http(s) addresses are checked: private, local and internal networks are refused.
 */
const express = require("express");
const dns = require("dns").promises;
const net = require("net");

const router = express.Router();

/** Private, local and reserved addresses that must never be fetched from the server. Exported for tests. */
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
}

async function check(raw) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return { live: false, reason: "invalid" }; }
  if (!["http:", "https:"].includes(u.protocol) || net.isIP(u.hostname)) return { live: false, reason: "invalid" };
  let addrs = [];
  try { addrs = (await dns.lookup(u.hostname, { all: true })).map((a) => a.address); } catch { return { live: false, reason: "no_domain" }; }
  if (!addrs.length) return { live: false, reason: "no_domain" };
  if (addrs.some(isPrivateIp)) return { live: false, reason: "invalid" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(u.href, { method: "GET", redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": "BIG Marketplace website check" } });
    // Anything the site answers below 500 means it is there (some sites refuse automated checks with 401/403).
    return res.status < 500 ? { live: true, status: res.status } : { live: false, reason: "server_error", status: res.status };
  } catch {
    return { live: false, reason: "no_answer" };
  } finally {
    clearTimeout(timer);
  }
}

router.get("/check", async (req, res) => {
  const url = String(req.query.url || "").slice(0, 300);
  if (!url) return res.status(400).json({ live: false, reason: "invalid" });
  res.set("Cache-Control", "private, max-age=600");
  res.json(await check(url));
});

module.exports = router;
module.exports.isPrivateIp = isPrivateIp;
