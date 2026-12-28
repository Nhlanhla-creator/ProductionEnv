#!/usr/bin/env node
/**
 * Starts the API exactly as Vercel does (api/index.js) with no settings at all, and checks that it answers.
 * Run before any change to backend/ or api/:  node scripts/check-api.mjs
 */
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
if (!process.env.CHECK_API_CHILD) {
  // A clean child process, so a developer's own settings can't hide a missing one.
  const r = spawnSync(process.execPath, [self], { stdio: "inherit", env: { PATH: process.env.PATH, HOME: process.env.HOME, VERCEL: "1", VERCEL_ENV: "production", NODE_ENV: "production", CHECK_API_CHILD: "1" } });
  process.exit(r.status ?? 1);
}

console.log = () => {};
const out = (s) => process.stdout.write(s + "\n");
const app = createRequire(import.meta.url)("../api/index.js");
const server = app.listen(0, "127.0.0.1", async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const json = { "Content-Type": "application/json" };
  const post = (body, headers = {}) => ({ method: "POST", headers: { ...json, ...headers }, body });
  let failed = 0;
  const check = async (name, path, init, want, test = () => true) => {
    const r = await fetch(base + path, init);
    const body = await r.json().catch(() => ({}));
    const ok = want.includes(r.status) && test(body, r);
    if (!ok) failed++;
    out(`${ok ? "pass" : "FAIL"}  ${name} (${r.status}${body.code ? ` ${body.code}` : ""})`);
  };
  await check("health answers with no settings", "/api/health", {}, [200], (b) => b.status === "healthy" && !b.switches.payments && !b.switches.email);
  await check("payments stay off", "/api/payments/handle-payment-success", post('{"userId":"x"}'), [503], (b) => b.code === "payments_off");
  await check("payment result link can't activate a plan", "/api/payments/result?status=success&type=subscription&userId=x", {}, [503], (b) => b.code === "payments_off");
  await check("email stays off", "/api/email/send-email", post("{}"), [503], (b) => b.code === "email_off");
  process.env.EMAIL_API_LIVE = "true";
  await check("email needs sign-in when switched on", "/api/email/send-email", post("{}"), [401]);
  await check("email refuses a made-up token", "/api/email/send-email", post("{}", { Authorization: "Bearer a.b.c" }), [401]);
  delete process.env.EMAIL_API_LIVE;
  process.env.PAYMENTS_LIVE = "true";
  await check("payments load without Peach settings", "/api/payments/health", {}, [200]);
  delete process.env.PAYMENTS_LIVE;
  await check("a score needs sign-in", "/api/score/recalculate", post("{}"), [401]);
  await check("a score refuses a made-up token", "/api/score/recalculate", post("{}", { Authorization: "Bearer a.b.c" }), [401]);
  await check("a company summary needs sign-in", "/api/summary/refresh", post("{}"), [401]);
  await check("counting a funder's matches needs sign-in", "/api/matching/funder-pool", {}, [401]);
  await check("creating every summary needs sign-in", "/api/summary/all", post("{}"), [401]);
  await check("the daily summary job is off without its secret", "/api/summary/daily", {}, [503], (b) => b.code === "summary_off");
  await check("removing personal data needs sign-in", "/api/deletion/remove", post("{}"), [401]);
  await check("the deletion trial needs sign-in", "/api/deletion/trial/start", post("{}"), [401]);
  await check("the daily deletion run is off without its secret", "/api/deletion/daily", {}, [503], (b) => b.code === "deletion_off");
  process.env.CRON_SECRET = "test-only";
  await check("the daily summary job refuses anyone else", "/api/summary/daily", { headers: { Authorization: "Bearer wrong" } }, [401]);
  await check("the daily deletion run refuses anyone else", "/api/deletion/daily", { headers: { Authorization: "Bearer wrong" } }, [401]);
  await check("an association's people need sign-in", "/api/association/people?kind=investor", {}, [401]);
  await check("the university list needs sign-in", "/api/university/list", {}, [401]);
  await check("a university's students need sign-in", "/api/university/students", {}, [401]);
  delete process.env.CRON_SECRET;
  await check("the simulator needs sign-in", "/api/simulator/start", post("{}"), [401]);
  await check("the simulator refuses a made-up token", "/api/simulator/start", post("{}", { Authorization: "Bearer a.b.c" }), [401]);
  await check("tenders never shows samples as real", "/api/tenders/search?limit=5", {}, [200, 503], (b) => !JSON.stringify(b).includes("sample_"));
  await check("our own site may call it", "/api/health", { headers: { Origin: "https://www.bigmarketplace.biz" } }, [200], (b, r) => r.headers.get("access-control-allow-origin") === "https://www.bigmarketplace.biz");
  await check("another site may not read it", "/api/health", { headers: { Origin: "https://example.com" } }, [200], (b, r) => !r.headers.get("access-control-allow-origin"));
  await check("broken JSON is a 400, not a crash", "/api/health", post("{oops"), [400]);
  await check("unknown route is a 404", "/api/nope", {}, [404]);
  await new Promise((r) => setTimeout(r, 500)); // let any unhandled background failure surface
  out(failed ? `${failed} failed` : "All API checks passed");
  process.exit(failed ? 1 : 0);
});
