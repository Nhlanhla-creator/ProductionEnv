/**
 * How many companies fit a funder's criteria: the "Matches" number on My Matches. Worked out here because it needs what each
 * company wants to raise, which other members may not see. Only the number leaves the server.
 */
const THRESHOLD = 50;
const FIELDS = ["entityOverview.economicSectors", "applicationOverview.fundingStage", "useOfFunds.amountRequested", "useOfFunds.fundingInstruments", "deletionPending", "anonymised"];
const PAGE = 300;

const word = (v) => (typeof v === "string" ? v.toLowerCase().trim() : "");
const words = (v) => (Array.isArray(v) ? v.map(word).filter(Boolean) : []);
const overlap = (a, b) => a.some((x) => b.some((y) => x.includes(y) || y.includes(x)));
const amount = (v, otherwise) => { const s = String(v ?? "").replace(/[^\d.]/g, ""); return s ? Number.parseFloat(s) : otherwise; };

/** 0 to 100. Sector 30, stage 25, amount 25, funding type 20. */
function funderFit(funder, company) {
  const wants = funder?.generalInvestmentPreference || {}, fund = funder?.fundDetails?.funds?.[0] || {};
  const min = amount(fund.minimumTicket, 0), max = amount(fund.maximumTicket, Infinity), asked = amount(company?.useOfFunds?.amountRequested, 0);
  let ticket = 0;
  if (asked >= min && asked <= max) ticket = 25;
  else if (min > 0 && max < Infinity) ticket = Math.max(0, 25 - Math.min(((asked < min ? min - asked : asked - max) / (max - min || 1)) * 25, 25));
  return Math.round((overlap(words(wants.sectorFocus), words(company?.entityOverview?.economicSectors)) ? 30 : 0)
    + (overlap(words(wants.investmentStage), words([company?.applicationOverview?.fundingStage])) ? 25 : 0)
    + ticket
    + (overlap(words(wants.investmentFocusSubtype), words(company?.useOfFunds?.fundingInstruments)) ? 20 : 0));
}

/** The number, or null when this member has no funder profile. */
async function countFunderPool(db, uid) {
  const own = await db.collection("MyuniversalProfiles").doc(uid).get();
  const funder = own.exists ? own.data().formData : null;
  if (!funder) return null;
  let count = 0, last = null;
  for (;;) {
    let q = db.collection("universalProfiles").orderBy("__name__").select(...FIELDS).limit(PAGE);
    if (last) q = q.startAfter(last);
    const { docs } = await q.get();
    docs.forEach((d) => {
      const company = d.data();
      if (company.deletionPending !== true && company.anonymised !== true && funderFit(funder, company) > THRESHOLD) count += 1;
    });
    if (docs.length < PAGE) return count;
    last = docs[docs.length - 1];
  }
}

module.exports = { funderFit, countFunderPool };
