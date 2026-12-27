/**
 * One match for each tender and supplier (product owner, 27 Dec 2026). The supplier's Tenders page and the corporate's
 * bids both read this, so both see the same figure for the same reasons. A supplier can match any number of tenders.
 *
 * What the supplier offers 40, where the work is 20, its size 20, the documents asked for 20. Anything the tender doesn't ask
 * for counts as met. The whole score is scaled by what the supplier offers, so the wrong kind of work can't score well.
 * Ownership and B-BBEE play no part: a tender has no such question, and nothing may favour any group unless the buyer asks.
 */
import { activeLeaves, suggestOfferings } from "../smses/UniversalProfile/taxonomyData";
import { calculateCategoryMatch, categoryRelevanceFactor, extractSupplierDescriptiveText } from "../smses/MySupplierMatches/supplierMatching";
import { getDocumentUrlFromAnyLocation } from "../utils/documentSyncService";
import { getDocumentId } from "../utils/documentMapping";
import { annualRevenueRand } from "../utils/revenueFigures";

/** A match from here up is shown as a match, on both sides. */
export const TENDER_MATCH = 50;

// The categories a corporate buys in, as the offerings suppliers choose from in their profile
const OFFERINGS = {
  "Catering & Hospitality": ["Catering", "Accommodation", "Food and beverages", "Events management"],
  "Cleaning & Waste Management": ["Cleaning", "Waste management", "Hygiene", "Pest control", "Laundry", "Cleaning and hygiene", "Waste recovery", "Portable toilets"],
  "Construction & Civil Works": ["Earthworks", "Civil works", "Building works", "Mechanical works", "Electrical works", "Specialist installation", "Project management", "Architecture", "Quantity surveying"],
  "Engineering & Fabrication": ["Engineering services", "Welding and fabrication", "Metal fabrication", "Machining", "Mechanical works", "Mechanical maintenance", "Electrical maintenance", "Instrumentation and control", "Conveyor services", "Pumps, valves and piping", "Shutdowns and turnarounds", "Condition monitoring", "Components", "Custom manufacture"],
  "Facilities Management": ["General building maintenance", "Cleaning", "Landscaping", "HVAC and refrigeration", "Hygiene", "Pest control", "Water delivery"],
  "Financial Services & Auditing": ["Accounting", "Audit", "Bookkeeping", "Payroll", "Tax", "Insurance broking"],
  "Human Resources & Training": ["HR", "Technical training", "Workplace readiness", "Compliance training", "Recruitment", "Staffing", "Labour hire", "Apprenticeships", "Coaching"],
  "Industrial Equipment & Spares": ["MRO parts", "Electrical components", "Hydraulic and pneumatic components", "Filters and wear parts", "Tyres", "Production machinery", "Mobile equipment", "Workshop tools", "Testing equipment", "Lifting and rigging", "Industrial chemicals and lubricants"],
  "Information Technology": ["Software", "Platforms", "IT support", "Cybersecurity", "Data and analytics", "Automation", "Telecommunications", "Systems integration", "Website development", "Mobile app development", "Hosting and domains"],
  "Legal & Advisory Services": ["Legal", "Business advisory", "Strategy", "Environmental", "Quality", "Research"],
  "Logistics & Freight": ["Road freight", "Courier", "Last mile", "Warehousing", "Cold chain", "Materials handling", "Distribution", "Customs and forwarding", "Fuel delivery"],
  "Marketing & Communications": ["Marketing", "Digital marketing services", "Branding and graphic design", "Photography and video", "Printing", "Translation", "Promotional products", "Corporate gifts", "Events management"],
  "Mining Consumables & Drilling": ["Drill consumables", "Exploration drilling", "Production drilling", "Blasting services"],
  "PPE & Safety Equipment": ["PPE and safety supplies", "Safety equipment", "Workwear and uniforms"],
  "Security & Guarding Services": ["Guarding", "Access control", "Surveillance", "Investigations", "Fire protection"],
  "Travel & Transport": ["Staff transport", "Vehicles", "Accommodation"],
};
const idOf = (name) => activeLeaves.find((l) => l.category.toLowerCase() === name.toLowerCase())?.id;

/** The offerings in one buying category. A category the corporate typed itself is read from its words. */
export const offeringsIn = (category) => (OFFERINGS[category] ? OFFERINGS[category].map(idOf).filter(Boolean) : suggestOfferings(category || "", { limit: 4 }).map((l) => l.id));
export const offeringsFor = (categories = []) => [...new Set((categories || []).flatMap(offeringsIn))];

/** The profile as matching reads it, without its target market: who a supplier sells to isn't what it sells. */
export const offerOnly = (profile) => (profile?.productsServices?.targetMarket ? { ...profile, productsServices: { ...profile.productsServices, targetMarket: "" } } : profile || {});
/** Has it said what it sells? Without that there is nothing to match. */
export const saysWhatItSells = (profile) => !!extractSupplierDescriptiveText(offerOnly(profile));

/** One document's status from My Documents: verified, checking (uploaded, not yet checked), rejected or missing. */
export const docStatusFrom = (profile) => (label) => {
  const url = getDocumentUrlFromAnyLocation(label, profile);
  if (!url) return "missing";
  const v = profile.verification?.[getDocumentId(label)]?.status;
  return v === "verified" || v === "verified:not_audited" ? "verified" : v && v !== "pending" ? "rejected" : "checking";
};

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const plain = (v) => String(v).toLowerCase().replace(/_/g, " ");

function offerFit(tender, profile) {
  const inTitle = suggestOfferings(tender.title || "", { limit: 3 }).map((l) => l.id);
  const ids = [...new Set([...inTitle, ...offeringsIn(tender.category_name)])];
  const words = [tender.category_name, tender.title].filter(Boolean);
  // Neither the title nor the category is on the master list: compare the words themselves
  if (!ids.length) return calculateCategoryMatch({ requestOverview: { categories: words } }, profile).score;
  const fits = calculateCategoryMatch({ requestOverview: { offerings: ids } }, profile).offeringFit;
  // The very thing named counts in full, something else in the same category 0.8, only the same broad field 0.2
  return Math.max(0, ...ids.map((id, i) => (fits[i] === 1 ? (inTitle.includes(id) ? 1 : 0.8) : fits[i] >= 0.7 ? 0.7 : fits[i] > 0 ? 0.2 : 0)));
}

function placeFit(tender, profile) {
  if (!tender.province) return 1;
  const e = profile.entityOverview || {};
  const ps = profile.productsServices || {};
  const places = [e.province, e.location, e.regionCovered, e.operatingProvinces, e.serviceArea, ps.serviceAreas, ps.deliveryAreas].flatMap(list).filter((x) => typeof x === "string" && x.trim()).map(plain);
  if (!places.length) return null;
  return places.some((p) => p.includes(plain(tender.province)) || /national|countrywide|all provinces|anywhere/.test(p)) ? 1 : 0.25;
}

function sizeFit(tender, profile) {
  const value = Number(tender.estimated_value_max || tender.estimated_value_min) || 0;
  if (!value) return 1;
  const turnover = annualRevenueRand(profile);
  if (!(turnover > 0)) return null;
  return value <= turnover * 1.5 ? 1 : value <= turnover * 3 ? 0.5 : 0.15;
}

const tone = (f) => (f === null ? "unknown" : f >= 0.7 ? "good" : f >= 0.4 ? "partly" : "poor");

/**
 * { score, reasons }: 0 to 100, or null when the supplier hasn't said what it offers.
 * Each reason has a key, a tone (good, partly, poor, unknown) and one line for each reader: `you` for the supplier, `them` for the
 * corporate. The corporate's line never gives the supplier's turnover, only whether the size suits it.
 */
export function tenderMatch(tender, profile) {
  const p = offerOnly(profile);
  if (!saysWhatItSells(p)) {
    return { score: null, reasons: [{ key: "offer", tone: "unknown", you: "Add your products and services to your profile to see how well this fits.", them: "This supplier hasn't said what it offers." }] };
  }
  const offer = offerFit(tender, p);
  const place = placeFit(tender, p);
  const size = sizeFit(tender, p);
  const status = docStatusFrom(p);
  const asked = tender.returnables || [];
  const states = asked.map(status);
  const ready = states.filter((s) => s === "verified" || s === "checking").length;
  const flagged = states.filter((s) => s === "rejected").length;
  const docs = asked.length ? ready / asked.length : 1;

  const points = 40 * offer + 20 * (place ?? 0.5) + 20 * (size ?? 0.5) + 20 * docs;
  const score = Math.round(points * categoryRelevanceFactor(offer));

  const what = tender.category_name || "this work";
  const where = tender.province;
  const reasons = [
    { key: "offer", tone: tone(offer), ...(offer >= 0.7
      ? { you: `You offer ${what}.`, them: `Offers ${what}.` }
      : offer > 0 ? { you: `You work in the same field, but don't list ${what}.`, them: `Works in the same field, but doesn't list ${what}.` }
        : { you: `${what} isn't in what you offer.`, them: `Doesn't list ${what}.` }) },
    { key: "place", tone: tone(place), ...(!where
      ? { you: "Open to any province.", them: "Any province suits this tender." }
      : place === null ? { you: "Add the provinces you work in to your profile.", them: "Hasn't said where it works." }
        : place === 1 ? { you: `You work in ${where}.`, them: `Works in ${where}.` } : { you: `You don't list ${where} as a place you work.`, them: `Doesn't list ${where} as a place it works.` }) },
    { key: "size", tone: tone(size), ...(!(tender.estimated_value_max || tender.estimated_value_min)
      ? { you: "No value given, so size doesn't count against you.", them: "You gave no value, so size wasn't compared." }
      : size === null ? { you: "Add your yearly turnover to check the size.", them: "No turnover on record to compare." }
        : size === 1 ? { you: "The size suits your turnover.", them: "The size suits this supplier." }
          : size === 0.5 ? { you: "Large for your turnover. A partner could help.", them: "Large for this supplier." } : { you: "Well above your turnover. Bid with a partner.", them: "Well above this supplier's size." }) },
    { key: "documents", tone: tone(docs), ...(!asked.length
      ? { you: "No documents asked for.", them: "You asked for no documents." }
      : { you: `${ready} of ${asked.length} documents ready${flagged ? `, ${flagged} need attention` : ""}.`, them: `${ready} of ${asked.length} documents on BIG${flagged ? `, ${flagged} need attention` : ""}.` }) },
  ];
  return { score, reasons };
}

export const matchWord = (score) => (score === null || score === undefined ? "Unknown" : score >= 70 ? "Strong" : score >= TENDER_MATCH ? "Good" : "Low");
