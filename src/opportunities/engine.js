/**
 * BIG BIDS and BIG RADAR: one opportunity engine.
 *
 * One record type for every opportunity: tenders (BIG BIDS) and funding calls, programmes, events and training
 * (BIG RADAR). Tender-only fields sit on the tender type. The field names follow the backend spec in
 * docs/opportunity-engine-spec.md so the front end and the backend round share one shape.
 *
 * Front-end round: records live in this module (sample data plus the live eTenders feed), with admin edits and
 * each SME's follows, bids and alert settings kept in the browser. The backend round moves both to Firestore.
 */
import { useEffect, useState } from "react";
import { auth } from "../firebaseConfig";
import { samplesAllowed } from "../utils/siteMode";
import { linkSetting, PERSON, saveSetting } from "../services/settingsSync";

export const TYPES = {
  tender: { label: "Tender", brand: "BIG BIDS", color: "#5D4037" },
  funding: { label: "Funding call", brand: "BIG RADAR", color: "#2A8077" },
  programme: { label: "Programme", brand: "BIG RADAR", color: "#5E5A8C" },
  event: { label: "Event", brand: "BIG RADAR", color: "#2F7A8C" },
  training: { label: "Training", brand: "BIG RADAR", color: "#7E4F7A" },
};
export const STATUSES = [["draft", "Draft"], ["under_review", "Under review"], ["published", "Published"], ["closed", "Closed"], ["archived", "Archived"], ["cancelled", "Cancelled"]];
export const ENTITY_TYPES = { national_gov: "National government", provincial: "Provincial government", municipality: "Municipality", soe: "State-owned company", corporate: "Corporate", big_prism: "Corporate on BIG", dfi: "Development finance", accelerator: "Accelerator or incubator", university: "University", ngo: "Non-profit", other: "Other" };
export const SOURCE_CHANNELS = { etenders_api: "eTenders feed", email_parser: "Email inbox", linkedin_manual: "LinkedIn (intern)", google_alert: "Google Alert", partner_portal: "Partner portal", big_prism: "Posted on BIG Prism", website: "Website", manual: "Entered by hand" };
export const AUDIENCES = { public: "Public", big_ecosystem: "BIG ecosystem", preferred_suppliers: "Preferred suppliers only" };
export const PROVINCES = ["Eastern Cape", "Free State", "Gauteng", "KwaZulu-Natal", "Limpopo", "Mpumalanga", "North West", "Northern Cape", "Western Cape"];
export const TENDER_TYPES = ["RFQ", "RFP", "EOI", "BID", "RFI"];
// Government bid packs nearly always ask for these. Interns replace them with the pack's own list.
export const STANDARD_GOV_RETURNABLES = ["CSD Registration Report", "Tax Clearance Certificate", "B-BBEE Certificate", "SBD Forms", "Company Registration Certificate"];

const DAY = 86400000;
const at = (days, hour = 11) => { const d = new Date(Date.now() + days * DAY); d.setHours(hour, 0, 0, 0); return d.toISOString(); };

/** Fields that must be filled before a record can be published, by type. */
export function publishProblems(o) {
  const p = [];
  if (!o.title?.trim()) p.push("Title");
  if (!o.issuer_name?.trim()) p.push("Issuer or organiser");
  if (o.type === "tender") {
    if (!o.tender_number?.trim()) p.push("Tender number");
    if (!o.closing_datetime) p.push("Closing date and time");
    if (!o.submission_method) p.push("Submission method");
    if (!(o.submission_url || o.submission_email || o.submission_address)) p.push("Where to submit (portal link, email or address)");
    if (o.briefing_required && !o.briefing_datetime) p.push("Briefing date and time");
  } else {
    if (!(o.closing_datetime || o.event_start)) p.push("A deadline or event date");
    if (!o.application_url) p.push("Application or registration link");
  }
  return p;
}

export const dedupeKey = (o) => o.type === "tender" && o.tender_number
  ? `${(o.issuer_name || "").toLowerCase().replace(/[^a-z0-9]/g, "")}|${o.tender_number.toLowerCase().replace(/\s/g, "")}`
  : `${(o.title || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40)}|${(o.closing_datetime || o.event_start || "").slice(0, 10)}`;

// Dates and times are South African, wherever the reader is: a closing time is the buyer's, not the reader's
const SA = "Africa/Johannesburg";
const saDay = (when) => Date.parse(new Date(when).toLocaleDateString("en-CA", { timeZone: SA, year: "numeric", month: "2-digit", day: "2-digit" }));
/** Calendar days from today: 0 is today, 1 is tomorrow, below 0 is past. */
export const daysTo = (iso) => (iso && !Number.isNaN(new Date(iso).getTime()) ? Math.round((saDay(iso) - saDay(Date.now())) / DAY) : null);
export const fmtDate = (iso, time = true) => (iso ? new Date(iso).toLocaleString("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: SA, ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "–");
export const fmtRand = (n) => (n == null ? "" : n >= 1e6 ? `R${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}m` : `R${Math.round(n / 1e3)}k`);
export const valueText = (o) => (o.estimated_value_min || o.estimated_value_max ? [o.estimated_value_min, o.estimated_value_max].filter((x) => x != null).map(fmtRand).join(" to ") : "Not stated");

// Sample records: realistic South African opportunities, clearly marked as samples in the UI.
const S = (o) => ({ country: "South Africa", status: "published", sample: true, returnables: [], industries: [], target_segments: [], documents: [], ...o });
export const SAMPLE = [
  S({ id: "s-t1", type: "tender", title: "Load and haul of overburden, Pit 4 extension (36 months)", tender_number: "PRISM-RFQ-2027-014", issuer_name: "Thaba Coal (sample, on BIG Prism)", entity_type: "big_prism", category_name: "Mining services", industries: ["Mining", "Earthmoving", "Load and haul"], tender_type: "RFQ", province: "Mpumalanga", municipality: "eMalahleni", closing_datetime: at(16, 12), briefing_required: true, briefing_datetime: at(5, 10), briefing_location: "Thaba Coal mine office, eMalahleni (compulsory)", submission_method: "portal", submission_url: "https://www.bigmarketplace.biz/opportunities/tenders", estimated_value_min: 45e6, estimated_value_max: 60e6, description_short: "Load and haul of 4.5 million bcm with 3 excavators and 12 haul trucks, day and night shift.", returnables: ["Company Registration Certificate", "Tax Clearance Certificate", "B-BBEE Certificate", "COIDA Letter of Good Standing", "Safety File", "Public Liability Insurance", "Financial Statements", "Client References & Support Letters"], source_channel: "big_prism", audience: "preferred_suppliers", invited: true, sme_fit_tags: ["Host community preference", "Level 1 or 2 B-BBEE"] , plain_summary: "Thaba Coal wants a contractor to move about 4.5 million cubic metres of overburden over 36 months, with at least 3 excavators and 12 haul trucks on day and night shift. It invited preferred suppliers through BIG Prism, so fewer firms will be bidding.", questions_deadline: at(26, 16), scoring: { scheme: "80/20, functionality threshold 70", rows: [["Functionality: comparable load and haul contracts", "40", "Threshold applies"], ["Functionality: fleet and availability", "30", "Threshold applies"], ["Functionality: safety record", "30", "Threshold applies"], ["Price", "80", "Lowest acceptable price scores most"], ["Specific goal: 51% or more black-owned", "10", ""], ["Specific goal: based in eMalahleni", "5", ""], ["Specific goal: 30% or more women-owned", "5", ""]], confirmed: "Confirmed by a BIG reviewer from the tender pack" }}),
  S({ id: "s-t2", type: "tender", title: "Supply and delivery of mining PPE and flame-retardant workwear", tender_number: "PRISM-RFP-2027-021", issuer_name: "Sable Platinum (sample, on BIG Prism)", entity_type: "big_prism", category_name: "PPE and safety equipment", industries: ["PPE", "Safety", "Mining"], tender_type: "RFP", province: "Limpopo", closing_datetime: at(23, 12), submission_method: "portal", submission_url: "https://www.bigmarketplace.biz/opportunities/tenders", estimated_value_min: 3e6, estimated_value_max: 4.5e6, description_short: "Three-year framework for PPE to two shafts. SANS-certified garments.", returnables: ["Company Registration Certificate", "Tax Clearance Certificate", "B-BBEE Certificate", "ISO Certificates", "Bank Details Confirmation Letter"], source_channel: "big_prism", audience: "big_ecosystem", sme_fit_tags: ["SME friendly", "Women-owned preference"] , plain_summary: "A three-year framework to supply SANS-certified PPE and flame-retardant workwear to two shafts.", scoring: { scheme: "80/20", rows: [["Price", "80", ""], ["Specific goal: women-owned", "20", ""]], confirmed: "Confirmed by a BIG reviewer from the tender pack" }}),
  S({ id: "s-t3", type: "tender", title: "Rehabilitation of access road D2274 including gravel wearing course", tender_number: "PRD-0412/2026", issuer_name: "Provincial roads department (sample)", entity_type: "provincial", category_name: "Construction", industries: ["Civil works", "Roads", "Earthmoving"], tender_type: "BID", province: "Mpumalanga", closing_datetime: at(9, 11), briefing_required: true, briefing_datetime: at(2, 10), briefing_location: "Regional roads office (compulsory)", cidb_min_grade: "6CE", submission_method: "physical", submission_address: "Tender box, provincial roads office (sample address)", estimated_value_min: 18e6, estimated_value_max: 25e6, description_short: "Blading, gravelling and drainage over 14 km.", returnables: [...STANDARD_GOV_RETURNABLES, "CIDB Grading Certificate", "COIDA Letter of Good Standing", "Financial Statements"], source_channel: "email_parser", audience: "public", sme_fit_tags: ["CIDB 6CE or higher", "30% subcontracting to EMEs"] , plain_summary: "Blading, gravelling and drainage over 14 km of a provincial access road. The contractor must subcontract at least 30% of the work to small local firms.", questions_deadline: at(4, 16), scoring: { scheme: "80/20, CIDB 6CE required", rows: [["Price", "80", ""], ["Specific goal: 30% subcontracted to local EMEs", "10", ""], ["Specific goal: black-owned", "10", ""]], confirmed: "Confirmed by a BIG reviewer from the tender pack" }}),
  S({ id: "s-t4", type: "tender", title: "Hire of yellow plant for municipal landfill operations (24 months)", tender_number: "HLM/SCM/T38/2026", issuer_name: "Highveld Local Municipality (sample)", entity_type: "municipality", category_name: "Plant hire", industries: ["Plant hire", "Earthmoving", "Waste"], tender_type: "BID", province: "Mpumalanga", municipality: "Highveld", closing_datetime: at(4, 12), submission_method: "physical", submission_address: "Tender box, civic centre (sample address)", estimated_value_min: 6e6, estimated_value_max: 8e6, description_short: "Dozer, compactor and TLB with operators, wet hire.", returnables: [...STANDARD_GOV_RETURNABLES, "Municipal Rates Clearance", "COIDA Letter of Good Standing"], source_channel: "etenders_api", source_url: "https://www.etenders.gov.za", audience: "public", sme_fit_tags: ["Local suppliers preferred"] , plain_summary: "The municipality wants a dozer, a compactor and a TLB with operators for its landfill site, for 24 months. Bids go by hand into the tender box at the civic centre.", questions_deadline: at(1, 12), scoring: { scheme: "80/20, no functionality threshold", rows: [["Price", "80", ""], ["Specific goal: local enterprise", "10", ""], ["Specific goal: youth-owned", "10", ""]], confirmed: "Confirmed by a BIG reviewer from the tender pack" }}),
  S({ id: "s-t5", type: "tender", title: "Conveyor belt splicing and maintenance services", tender_number: "INP-RFP-0931", issuer_name: "Inyanga Power (sample)", entity_type: "soe", category_name: "Engineering and maintenance", industries: ["Engineering", "Maintenance", "Conveyors"], tender_type: "RFP", province: "Mpumalanga", closing_datetime: at(30, 10), briefing_required: true, briefing_datetime: at(12, 9), briefing_location: "Power station site (optional)", submission_method: "portal", submission_url: "https://www.bigmarketplace.biz/opportunities/tenders", estimated_value_min: 12e6, description_short: "Three-year services contract for belt splicing, pulley lagging and inspections.", returnables: [...STANDARD_GOV_RETURNABLES, "ISO Certificates", "Safety File", "Public Liability Insurance"], source_channel: "linkedin_manual", source_url: "https://www.bigmarketplace.biz/opportunities/tenders", audience: "public", sme_fit_tags: ["Supplier development candidates"] , plain_summary: "A three-year services contract for belt splicing, pulley lagging and inspections at a power station.", questions_deadline: at(18, 16), amendments: [{ date: at(-2, 9), text: "Addendum 1: the optional briefing moved by one week. Closing date unchanged." }], scoring: { scheme: "90/10, functionality threshold 65", rows: [["Functionality: splicing experience and accreditation", "100", "Threshold 65"], ["Price", "90", ""], ["Specific goal: black-owned", "10", ""]], confirmed: "Confirmed by a BIG reviewer from the tender pack" }}),
  S({ id: "s-t6", type: "tender", title: "ICT network refresh for district offices", tender_number: "PHD-RFQ-552", issuer_name: "Provincial health department (sample)", entity_type: "provincial", category_name: "ICT", industries: ["ICT", "Networking"], tender_type: "RFQ", province: "Gauteng", closing_datetime: at(7, 11), submission_method: "email", submission_email: "tenders@example.gov.za", estimated_value_min: 1.2e6, description_short: "Switches, Wi-Fi and cabling for 6 offices.", returnables: STANDARD_GOV_RETURNABLES, source_channel: "etenders_api", source_url: "https://www.etenders.gov.za", audience: "public" , plain_summary: "Switches, Wi-Fi and cabling for six district offices."}),
  S({ id: "s-f1", type: "funding", title: "Asset finance for black-owned mining contractors", issuer_name: "Mining sector development fund", entity_type: "dfi", category_name: "Asset finance", industries: ["Mining", "Earthmoving", "Plant hire"], province: null, online_in_person: "online", closing_datetime: at(41, 17), application_url: "https://www.bigmarketplace.biz/opportunities/funding", target_segments: ["Black-owned", "Turnover R5m to R100m"], eligibility_summary: "51% black-owned, two years trading, signed contract or letter of award.", description_short: "Finance for yellow fleet against a contract, up to R30m.", source_channel: "email_parser", returnables: ["Financial Statements", "Management Accounts", "Equipment Quotes", "B-BBEE Certificate"] }),
  S({ id: "s-f2", type: "funding", title: "Women in industry growth grant, 2027 intake", issuer_name: "Enterprise development trust", entity_type: "ngo", category_name: "Grant", industries: ["Manufacturing", "Engineering", "Mining"], online_in_person: "online", closing_datetime: at(20, 17), application_url: "https://www.bigmarketplace.biz/opportunities/funding", target_segments: ["Women-owned"], eligibility_summary: "At least 51% women-owned, turnover under R50m.", description_short: "Grants of R250k to R1m for equipment and certification.", source_channel: "google_alert" }),
  S({ id: "s-p1", type: "programme", title: "Mining supplier development programme, cohort 6", issuer_name: "Mining ESD hub", entity_type: "accelerator", category_name: "Supplier development", industries: ["Mining", "Engineering", "Earthmoving"], province: "Mpumalanga", online_in_person: "hybrid", closing_datetime: at(26, 17), event_start: at(60, 9), application_url: "https://www.bigmarketplace.biz/opportunities/support", target_segments: ["Host community"], eligibility_summary: "Suppliers in host communities with a contract or bid in progress.", description_short: "Nine months: ISO readiness, safety systems and a buyer introduction.", source_channel: "partner_portal" }),
  S({ id: "s-p2", type: "training", title: "Tender writing bootcamp for construction SMEs", issuer_name: "Construction industry development partner", entity_type: "ngo", category_name: "Training", industries: ["Construction", "Civil works"], online_in_person: "online", event_start: at(11, 9), event_end: at(12, 13), closing_datetime: at(9, 17), application_url: "https://www.bigmarketplace.biz/opportunities/support", cost_type: "free", description_short: "Two mornings on pricing, returnables and SBD forms.", source_channel: "linkedin_manual" }),
  // Events (BIG Events, 13 Dec 2026): every organiser is fictional. closing_datetime is when registration closes.
  S({ id: "s-e1", type: "event", event_type: "Supplier open day", title: "Highveld mining procurement open day", issuer_name: "Highveld mining forum (sample)", entity_type: "other", category_name: "Supplier open day", industries: ["Mining", "Load and haul", "Earthmoving", "Plant hire", "Engineering"], goals: ["customers", "partners"], province: "Mpumalanga", city: "eMalahleni", online_in_person: "in_person", event_start: at(39, 9), event_end: at(39, 15), closing_datetime: at(32, 17), cost_type: "free", description_short: "Buyers from five mines present their 2027 contractor pipelines, with one-on-one slots.", plain: "A one-day open day where mine procurement teams explain what they will buy in 2027 and how to get on their supplier lists. One-on-one slots with buyers are booked when you register.", room: ["Procurement heads from five mines in the Highveld coalfields", "Supplier development officers", "About 150 contractors and suppliers"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "email_parser", series_id: "highveld-open-day" }),
  S({ id: "s-e2", type: "event", event_type: "Conference", title: "Southern Africa mining contractors summit", issuer_name: "Contractors summit organisers (sample)", entity_type: "other", category_name: "Conference", industries: ["Mining", "Load and haul", "Contract mining", "Fleet"], goals: ["customers", "learn", "speak", "funders"], province: "Gauteng", city: "Johannesburg", online_in_person: "in_person", event_start: at(72, 8), event_end: at(74, 17), closing_datetime: at(70, 17), speaker_deadline: at(33, 17), exhibitor_deadline: at(49, 17), early_bird_ends: at(47, 17), cost_type: "paid", cost_amount: 4950, description_short: "Three days of talks and an exhibition for contract miners and their customers.", plain: "Three days of talks and an exhibition for contract miners and their customers, with a call for speakers on productivity and safety.", room: ["Mine operations and procurement leaders", "Contract miners and equipment suppliers", "Lenders with asset finance desks"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "linkedin_manual", series_id: "contractors-summit" }),
  S({ id: "s-e3", type: "event", event_type: "Webinar", title: "Asset finance for contractors, explained", issuer_name: "BIG Marketplace", entity_type: "other", category_name: "Webinar", industries: ["Plant hire", "Earthmoving", "Load and haul", "Fleet"], goals: ["funders", "learn"], online_in_person: "online", event_start: at(37, 14), event_end: at(37, 15), cost_type: "free", description_short: "Two lenders explain how they assess equipment finance, and how your BIG Score helps.", plain: "A one-hour webinar on what lenders look at before financing yellow plant, and how your BIG Score helps.", room: ["Two asset finance lenders", "SMEs planning fleet growth"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "manual" }),
  S({ id: "s-e4", type: "event", event_type: "Exhibition", title: "Yellow plant and equipment expo", issuer_name: "Plant expo organisers (sample)", entity_type: "other", category_name: "Exhibition", industries: ["Plant hire", "Equipment", "Earthmoving"], goals: ["partners", "learn"], province: "Gauteng", city: "Midrand", online_in_person: "in_person", event_start: at(87, 9), event_end: at(89, 17), cost_type: "paid", cost_amount: 250, description_short: "Equipment makers and dealers showing new machines.", plain: "Three days of equipment makers and dealers showing new machines, with demonstrations outside.", room: ["Equipment makers and dealers", "Plant hire firms"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "google_alert" }),
  S({ id: "s-e5", type: "event", event_type: "Networking", title: "Women in mining business breakfast", issuer_name: "Women in mining network (sample)", entity_type: "ngo", category_name: "Networking", industries: ["Mining"], goals: ["customers", "partners"], province: "Gauteng", city: "Johannesburg", online_in_person: "in_person", event_start: at(53, 7), closing_datetime: at(46, 17), cost_type: "paid", cost_amount: 450, target_segments: ["Women-owned"], description_short: "Networking with mine procurement leads.", plain: "A breakfast for women-led SMEs/NGOs and mine procurement teams.", room: ["Mine procurement leads", "Women-led suppliers"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "linkedin_manual" }),
  S({ id: "s-e6", type: "event", event_type: "Pitch event", title: "Pitch night: mining services and tech", issuer_name: "Cape tech hub (sample)", entity_type: "accelerator", category_name: "Pitch event", industries: ["Mining", "Technology"], goals: ["funders"], province: "Western Cape", city: "Cape Town", online_in_person: "in_person", event_start: at(67, 18), cost_type: "free", description_short: "Ten SMEs/NGOs pitch to investors in mining services.", plain: "Ten SMEs/NGOs pitch to investors in mining services and technology.", room: ["Investors in mining services"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "website" }),
  S({ id: "s-e7", type: "event", event_type: "Workshop", title: "Tender writing workshop for contractors", issuer_name: "Contractor development partner (sample)", entity_type: "ngo", category_name: "Workshop", industries: ["Construction", "Mining", "Earthmoving"], goals: ["learn", "customers"], online_in_person: "online", event_start: at(45, 9), event_end: at(45, 13), cost_type: "free", description_short: "A half-day workshop on writing tender responses.", plain: "A half-day online workshop on writing tender responses that score well on functionality.", room: ["Contractors preparing bids"], application_url: "https://www.bigmarketplace.biz/opportunities/events", source_channel: "email_parser" }),
  S({ id: "s-d1", type: "tender", title: "Rehabilitation of access road D2274", tender_number: "PRD-0412/2026", issuer_name: "Provincial roads department (sample)", entity_type: "provincial", category_name: "Construction", industries: ["Roads"], province: "Mpumalanga", closing_datetime: at(9, 11), submission_method: "physical", status: "draft", source_channel: "linkedin_manual", description_short: "Duplicate picked up from LinkedIn." }),
  S({ id: "s-d2", type: "funding", title: "Green manufacturing support fund", issuer_name: "", entity_type: "dfi", category_name: "Grant", closing_datetime: at(35, 17), status: "draft", source_channel: "email_parser", description_short: "Raw from the inbox: issuer and link still to add." }),
];

// ---------- Store: admin records (shared) and each SME's own state ----------
const LS_RECORDS = "bigOpps:records:v3"; // v3: BIG Events samples with every date (13 Dec 2026); v2 renamed sample buyers
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const listeners = new Set();
const emit = () => listeners.forEach((f) => f());
let records = (() => { const saved = read(LS_RECORDS, null); if (!saved) return SAMPLE.map((o) => ({ ...o, dedupe_key: dedupeKey(o) })); const ids = new Set(saved.map((o) => o.id)); return [...saved, ...SAMPLE.filter((o) => !ids.has(o.id))]; })();
let feed = [];
let corporate = []; // published from BIG Prism, see corporateTenders.js

export function saveRecord(o) {
  const next = { ...o, dedupe_key: dedupeKey(o), updated_at: new Date().toISOString() };
  records = records.some((x) => x.id === o.id) ? records.map((x) => (x.id === o.id ? next : x)) : [next, ...records];
  write(LS_RECORDS, records.filter((x) => !x.feed));
  emit();
}
export const newRecord = (type = "tender") => ({ id: `n-${Date.now()}`, type, status: "draft", source_channel: "manual", country: "South Africa", industries: [], returnables: type === "tender" ? [...STANDARD_GOV_RETURNABLES] : [], target_segments: [], documents: [], audience: "public", created_at: new Date().toISOString() });

/** Map the existing eTenders feed (backend /tenders/search) into the shared record. Its fallback samples are dropped. */
export function mapFeed(list = []) {
  return list.filter((t) => t && !String(t.id || "").startsWith("sample_")).map((t) => ({
    id: `et-${t.id}`, feed: true, type: "tender", status: "published", title: t.title, tender_number: String(t.tenderNumber || "").startsWith("ET-") ? "" : t.tenderNumber,
    issuer_name: t.issuingEntity, entity_type: t.entity_type || "national_gov", category_name: t.category, industries: [t.category].filter(Boolean),
    tender_type: t.tenderType, province: t.province, country: "South Africa", closing_datetime: t.closingInDays != null ? at(Number(t.closingInDays), 11) : null,
    submission_method: t.submission_method, submission_url: t.sourceUrl, description_short: t.description, returnables: STANDARD_GOV_RETURNABLES, returnables_assumed: true,
    source_channel: "etenders_api", source_url: t.sourceUrl, audience: "public", estimated_value_min: t.estimated_value_min, estimated_value_max: t.estimated_value_max,
  }));
}
export function setFeed(list) { feed = mapFeed(list); emit(); }
export function setCorporate(list) { if (list.length || corporate.length) { corporate = list; emit(); } }

export function useRecords() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  // Samples are for the test site only. Nothing made up may show on the live site, not even a copy kept in this browser.
  const shown = samplesAllowed() ? records : records.filter((r) => !r.sample);
  return [...corporate, ...shown, ...feed.filter((f) => !shown.some((r) => r.dedupe_key && r.dedupe_key === dedupeKey(f)))];
}

const userKey = () => `bigOpps:user:v1:${auth.currentUser?.uid || "anon"}`;
const MINE = "opportunities:mine";
const EMPTY_USER = { followed: [], saved: [], bids: {}, events: {}, eventGoals: null, alerts: { on: false, types: ["tender"], provinces: [], minScore: 60, digest: "weekly" } };
export function useMine() {
  const [state, setState] = useState(() => ({ ...EMPTY_USER, ...read(userKey(), {}) }));
  useEffect(() => { const f = () => setState({ ...EMPTY_USER, ...read(userKey(), {}) }); listeners.add(f); return () => listeners.delete(f); }, []);
  // Saved tenders, events, bids and alerts follow the person to their other devices.
  const uid = auth.currentUser?.uid || null;
  useEffect(() => linkSetting(PERSON, uid, MINE, userKey(), emit), [uid]);
  const update = (fn) => { const next = fn({ ...EMPTY_USER, ...read(userKey(), {}) }); saveSetting(PERSON, uid, MINE, userKey(), next); setState(next); emit(); };
  return [state, update];
}
export const readMine = () => ({ ...EMPTY_USER, ...read(userKey(), {}) });

// ---------- Matching ----------
// Words too general to show a fit on their own ("services", "supply", "mining" matches nearly every mining supplier).
const GENERIC = new Set(["services", "service", "supply", "supplies", "delivery", "general", "management", "solutions", "mining", "industry", "industrial", "contractor", "contracting", "other", "products", "company"]);
const words = (arr) => [...new Set(arr.filter(Boolean).flatMap((x) => String(x).toLowerCase().split(/[^a-z0-9]+/)).filter((w) => w.length > 3 && !GENERIC.has(w)))];
const flat = (v) => (Array.isArray(v) ? v.flatMap(flat) : v && typeof v === "object" ? Object.values(v).flatMap(flat) : typeof v === "string" ? [v] : []);
export function parseMoney(v) {
  if (typeof v === "number") return v;
  const s = String(v || "").toLowerCase().replace(/,/g, "");
  const nums = [...s.matchAll(/(\d+(?:\.\d+)?)\s*(m|mil|million|k|bn|b)?/g)].map(([, n, u]) => Number(n) * (u?.startsWith("m") ? 1e6 : u === "k" ? 1e3 : u?.startsWith("b") ? 1e9 : 1));
  return nums.length ? Math.max(...nums) : null;
}

/** What matching needs from the Universal Profile. */
export function profileFacts(p = {}) {
  const eo = p.entityOverview || {}, ps = p.productsServices || {}, fo = p.financialOverview || {};
  const offer = [...flat(eo.economicSectors), ...flat(eo.industrySector), ...flat(ps.productCategories), ...flat(ps.serviceCategories), ...flat(ps.offerings)];
  return {
    name: eo.tradingName || eo.registeredName || "",
    offer, offerWords: words(offer),
    province: eo.province || "",
    regions: flat(eo.regionCovered).map((x) => x.toLowerCase()),
    revenue: parseMoney(fo.annualRevenue || fo.incomeTurnoverCurrent),
    bbbee: p.legalCompliance?.bbbeeLevel || "",
  };
}

const NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, nine: 9, twelve: 12 };
/** How long the work runs, in months, when the tender says so: "(36 months)", "three-year contract", "for 24 months". Null when it doesn't. */
export function monthsOf(o) {
  const n = "(\\d{1,2}|one|two|three|four|five|six|nine|twelve)[\\s-]*(month|year)";
  const said = new RegExp(`\\b${n}`, "i").exec(o.title || "")
    || new RegExp(`\\b(?:for|over) (?:a period of )?${n}|\\b${n}s? (?:framework|(?:\\w+ )?contract)`, "i").exec(`${o.description_short || ""} ${o.plain_summary || ""}`);
  if (!said) return null;
  const [count, unit] = said.slice(1).filter(Boolean);
  return (NUMBERS[count.toLowerCase()] || Number(count)) * (/year/i.test(unit) ? 12 : 1) || null;
}

/** What a tender is worth in its busiest year, and the words for it. Three years is assumed, and said, when no length is given. */
function yearly(o, value) {
  const months = monthsOf(o);
  if (!months) return [value / 3, `About ${fmtRand(value / 3)} a year if it runs three years`];
  return months <= 12 ? [value, `Up to ${fmtRand(value)} over ${months} ${months === 1 ? "month" : "months"}`] : [value / (months / 12), `About ${fmtRand(value / (months / 12))} a year over ${months} months`];
}

/**
 * Score an opportunity for an SME, 0 to 100, with the reasons. Tenders: fit 40, where 20, size 20, can bid 20.
 * Other types: fit 50, where 30, eligibility 20 (eligibility is shown, not judged, until the backend reads it).
 */
export function matchScore(o, facts, docStatus) {
  const reasons = [];
  const oWords = words([o.category_name, ...(o.industries || []), o.title]);
  const hits = oWords.filter((w) => facts.offerWords.includes(w));
  const fitMax = o.type === "tender" ? 40 : 50;
  let fit;
  if (!facts.offerWords.length) { fit = fitMax * 0.4; reasons.push(["unknown", "Add your products, services and sectors to the Universal Profile for a sharper match."]); }
  else if (!o.industries?.length && !o.category_name) { fit = fitMax * 0.6; reasons.push(["partly", "Open to any sector."]); }
  else { const share = Math.min(1, hits.length / Math.max(2, Math.min(4, oWords.length / 2))); fit = Math.round(fitMax * share); reasons.push([share >= 0.7 ? "good" : share > 0 ? "partly" : "poor", share > 0 ? `Fits what you offer: ${[...new Set(hits)].slice(0, 4).join(", ")}.` : `Outside what your profile says you offer (${o.category_name || "this category"}).`]); }

  const whereMax = o.type === "tender" ? 20 : 30;
  let where;
  const prov = (o.province || "").toLowerCase();
  if (o.online_in_person === "online") { where = whereMax; reasons.push(["good", "Online, so location does not matter."]); }
  else if (!prov) { where = whereMax; reasons.push(["good", "National: open to any province."]); }
  else if (!facts.province) { where = whereMax * 0.5; reasons.push(["unknown", "Add your province to the Universal Profile."]); }
  else if (facts.province.toLowerCase() === prov || facts.regions.some((r) => r.includes(prov) || r.includes("national"))) { where = whereMax; reasons.push(["good", `In ${o.province}, where you operate.`]); }
  else { where = whereMax * 0.25; reasons.push(["poor", `In ${o.province}; you are based in ${facts.province}.`]); }

  let size = 0, bid = 0, can = null;
  if (o.type === "tender") {
    const v = o.estimated_value_max || o.estimated_value_min;
    if (!v) { size = 12; reasons.push(["unknown", "Value not stated."]); }
    else if (!facts.revenue) { size = 10; reasons.push(["unknown", "Add your annual turnover to the Universal Profile to check the contract size."]); }
    else {
      const [perYear, says] = yearly(o, v);
      if (perYear <= facts.revenue * 1.5) { size = 20; reasons.push(["good", `${says}: within your size.`]); }
      else if (perYear <= facts.revenue * 3) { size = 10; reasons.push(["partly", `${says}: large for your turnover; a partner would help.`]); }
      else { size = 3; reasons.push(["poor", `${says}: well above your turnover. Bid with a partner.`]); }
    }
    can = canBid(o, docStatus);
    bid = Math.round(20 * can.share);
    reasons.push([can.share === 1 ? "good" : can.share >= 0.6 ? "partly" : "poor", can.share === 1 ? "You hold every listed returnable." : `${can.missing.length} of ${can.items.length} returnables still to get.`]);
  } else {
    size = 20 * 0.6;
    if (o.eligibility_summary || o.target_segments?.length) reasons.push(["unknown", `Check eligibility: ${o.eligibility_summary || o.target_segments.join(", ")}.`]);
  }
  const score = Math.max(0, Math.min(100, Math.round(fit + where + size + bid)));
  return { score, band: score >= 70 ? "Strong" : score >= 50 ? "Good" : "Weak", reasons, can };
}

/** Returnables against My Documents. CIDB gaps can be closed through a partner (joint venture or subcontract). */
export function canBid(o, docStatus) {
  const items = (o.returnables || []).map((label) => ({ label, status: docStatus(label), partner: /CIDB|ISO|Financial Statements|References/i.test(label) }));
  const have = items.filter((i) => i.status === "verified" || i.status === "checking");
  const missing = items.filter((i) => !(i.status === "verified" || i.status === "checking"));
  return { items, missing, share: items.length ? have.length / items.length : 1, partnerCanCover: missing.some((m) => m.partner) };
}

/** Corporate tenders are only loaded on the Tenders page, so the dates of a followed one are kept with the follow. */
export const keepDates = (s, o) => (o?.corporate ? { ...s, kept: { ...s.kept, [o.id]: { id: o.id, type: o.type, title: o.title, issuer_name: o.issuer_name, closing_datetime: o.closing_datetime, briefing_datetime: o.briefing_datetime || null, briefing_required: !!o.briefing_required, briefing_location: o.briefing_location || "" } } } : s);

/** Dates an SME has followed or saved, shaped for My Calendar's external events. */
export function calendarItems(all, mine) {
  const out = [];
  [...all, ...Object.values(mine.kept || {}).filter((k) => !all.some((o) => o.id === k.id))].filter((o) => mine.followed.includes(o.id) || mine.saved.includes(o.id) || (mine.bids[o.id] && mine.bids[o.id].stage !== "nobid")).forEach((o) => {
    const t = TYPES[o.type]?.label || "Opportunity";
    if (o.briefing_datetime) out.push({ id: `opp-b-${o.id}`, title: `Briefing: ${o.title}`, date: new Date(o.briefing_datetime), time: new Date(o.briefing_datetime).toTimeString().slice(0, 5), with: o.issuer_name, type: "Customer", status: o.briefing_required ? "compulsory" : "optional", where: o.briefing_location || "", duration: 90, from: "My Opportunities" });
    if (o.event_start) out.push({ id: `opp-e-${o.id}`, title: `${t}: ${o.title}`, date: new Date(o.event_start), time: new Date(o.event_start).toTimeString().slice(0, 5), with: o.issuer_name, type: "Catalyst", status: "saved", where: o.city || (o.online_in_person === "online" ? "Online" : ""), duration: o.event_end ? Math.max(30, Math.round((new Date(o.event_end) - new Date(o.event_start)) / 60000)) : 60, from: "My Opportunities" });
    if (o.speaker_deadline) out.push({ id: `opp-s-${o.id}`, title: `Speaker applications close: ${o.title}`, date: new Date(o.speaker_deadline), time: new Date(o.speaker_deadline).toTimeString().slice(0, 5), with: o.issuer_name, type: "Catalyst", status: "saved", where: "", duration: 30, from: "My Opportunities" });
    if (o.exhibitor_deadline) out.push({ id: `opp-x-${o.id}`, title: `Exhibitor bookings close: ${o.title}`, date: new Date(o.exhibitor_deadline), time: new Date(o.exhibitor_deadline).toTimeString().slice(0, 5), with: o.issuer_name, type: "Catalyst", status: "saved", where: "", duration: 30, from: "My Opportunities" });
    if (o.closing_datetime) out.push({ id: `opp-c-${o.id}`, title: `${o.type === "event" ? "Registration closes" : "Closes"}: ${o.title}`, date: new Date(o.closing_datetime), time: new Date(o.closing_datetime).toTimeString().slice(0, 5), with: o.issuer_name, type: "Supplier", status: mine.bids[o.id] ? "bid in progress" : "following", where: o.submission_url || o.submission_address || "", duration: 30, from: "My Opportunities" });
  });
  return out;
}
