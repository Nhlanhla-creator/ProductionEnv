/**
 * The /api server. Vercel loads it through api/index.js; `node backend/server.js` runs it locally.
 *
 * Rules for this file:
 *  - Loading it must never fail. No setting is required at load, and each route group loads on first use,
 *    so a problem in one group answers 503 there and leaves the others working.
 *  - Nothing runs in the background on load (no listening port, timer or scraping). Serverless copies start and stop at any time.
 *  - Routes that move money, change a plan or send mail stay behind a switch (middleware/gates.js).
 */
const express = require("express");
const cors = require("cors");

require("dotenv").config({ quiet: true });

const { paymentsSwitch, emailSwitch, requireUser } = require("./middleware/gates");

const app = express();

// Request log: method, path and origin only. Bodies can hold personal details, so they are never logged.
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`, { origin: req.headers.origin });
  next();
});

const allowedOrigins = [
  "https://bigmarketplace.biz",
  "https://www.bigmarketplace.biz",
  "https://bigmarketplace.africa",
  "https://www.bigmarketplace.africa",
  process.env.FRONTEND_URL,
  "https://testsecure.peachpayments.com",
  "https://checkout.peachpayments.com",
  "https://sandbox-dashboard.peachpayments.com",
  ...(process.env.VERCEL_ENV === "production" ? [] : ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"]),
].filter(Boolean);

app.use(cors({
  // An unknown site gets no CORS headers, so its browser blocks the reply. Throwing here used to return a 500.
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "ngrok-skip-browser-warning", "X-Requested-With", "Accept", "Origin", "X-Peach-Signature", "x-vercel-protection-bypass"],
}));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ---------- Health ----------
// Works with no settings at all. Says what is switched on, never the values.
const health = (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
    switches: {
      payments: process.env.PAYMENTS_LIVE === "true",
      email: process.env.EMAIL_API_LIVE === "true",
    },
  });
};
app.get("/health", health);
app.get("/api/health", health);

// ---------- Route groups, each loaded on first use ----------
// Keep the literal require() inside each arrow function: Vercel reads them to decide which files to ship.
const lazy = (name, load) => {
  let router;
  return (req, res, next) => {
    try {
      router = router || load();
    } catch (error) {
      console.error(`API group "${name}" could not start:`, error.message);
      return res.status(503).json({ success: false, code: "unavailable", error: "This service is not available right now." });
    }
    return router(req, res, next);
  };
};

app.use("/api/tenders", lazy("tenders", () => require("./routes/tenders").router));
app.use("/api/payments", paymentsSwitch, lazy("payments", () => require("./routes/peachPayments")));
app.use("/api/email", emailSwitch, requireUser, lazy("email", () => require("./routes/email")));
app.use("/api/calendar", lazy("calendar", () => require("./routes/calendarFeed")));
app.use("/api/score", requireUser, lazy("score", () => require("./routes/score")));
app.use("/api/summary", lazy("summary", () => require("./routes/summary")));
app.use("/api/matching", lazy("matching", () => require("./routes/matching")));
app.use("/api/deletion", lazy("deletion", () => require("./routes/deletion")));
app.use("/api/association", lazy("association", () => require("./routes/association")));
app.use("/api/university", lazy("university", () => require("./routes/university")));
app.use("/api/simulator", requireUser, lazy("simulator", () => require("./routes/simulator")));
app.use("/api/website", requireUser, lazy("website", () => require("./routes/websiteCheck")));

// ---------- Not found and errors ----------
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Route not found" });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  console.error("API error:", error.message);
  res.status(status).json({ success: false, error: status === 500 ? "Something went wrong on our side." : "The request could not be read." });
});

// ---------- Local run only ----------
if (require.main === module) {
  const PORT = process.env.PORT || 8000;
  app.listen(PORT, () => console.log(`API running on port ${PORT}`));
}

module.exports = app;
