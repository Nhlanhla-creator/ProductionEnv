/**
 * Edit profile (advisor round 2, 24 Dec 2026; prototype approved 23 Dec): the choices on the form and the plain
 * functions behind it. The stored fields are the ones SME/NGO matching already reads, so nothing needs migrating.
 * Older answers this shorter form no longer asks for stay on file untouched.
 */
import { HELP_AREAS, helpIds } from "../advisorModel"

export const SECTORS = ["Generalist", "Agriculture", "Automotive", "Banking, Finance & Insurance", "Beauty / Cosmetics / Personal Care", "Construction", "Consulting", "Creative Arts / Design", "Customer Service", "Education & Training", "Engineering", "Environmental / Natural Sciences", "Government / Public Sector", "Healthcare / Medical", "Hospitality / Tourism", "Human Resources", "Information Technology (IT)", "Infrastructure", "Legal / Law", "Logistics / Supply Chain", "Manufacturing", "Marketing / Advertising / PR", "Media / Journalism / Broadcasting", "Mining", "Energy", "Oil & Gas", "Non-Profit / NGO", "Property / Real Estate", "Retail / Wholesale", "Safety & Security / Police / Defence", "Sales", "Science & Research", "Social Services / Social Work", "Sports / Recreation / Fitness", "Telecommunications", "Transport", "Utilities (Water, Electricity, Waste)"]
export const COUNTRIES = ["Algeria", "Angola", "Benin", "Botswana", "Burkina Faso", "Burundi", "Cabo Verde", "Cameroon", "Central African Republic", "Chad", "Comoros", "Congo", "Côte d'Ivoire", "Djibouti", "DR Congo", "Egypt", "Equatorial Guinea", "Eritrea", "Eswatini", "Ethiopia", "Gabon", "Gambia", "Ghana", "Guinea", "Guinea-Bissau", "Kenya", "Lesotho", "Liberia", "Libya", "Madagascar", "Malawi", "Mali", "Mauritania", "Mauritius", "Morocco", "Mozambique", "Namibia", "Niger", "Nigeria", "Rwanda", "São Tomé and Príncipe", "Senegal", "Seychelles", "Sierra Leone", "Somalia", "South Africa", "South Sudan", "Sudan", "Tanzania", "Togo", "Tunisia", "Uganda", "Zambia", "Zimbabwe"]
export const PROVINCES = [["gauteng", "Gauteng"], ["western_cape", "Western Cape"], ["kwazulu_natal", "KwaZulu-Natal"], ["eastern_cape", "Eastern Cape"], ["free_state", "Free State"], ["limpopo", "Limpopo"], ["mpumalanga", "Mpumalanga"], ["northern_cape", "Northern Cape"], ["north_west", "North West"]]
export const REGIONS = [["all_south_africa", "All of South Africa"], ...PROVINCES, ["southern_africa", "Southern Africa"], ["east_africa", "East Africa"], ["west_africa", "West Africa"], ["north_africa", "North Africa"], ["africa_wide", "Across Africa"]]
export const CLIENTS = [["smes", "SMEs"], ["ngos", "NGOs"]]
export const STAGES = [["startup", "Start-up"], ["growth", "Growing"], ["scaling", "Scaling up"], ["mature", "Established"], ["turnaround", "Turning around"]]
export const ACT_AS = [["mentor", "Mentor"], ["board-member", "Board member"], ["governance-advisor", "Governance advisor"], ["interim-cfo", "Interim CFO"], ["technical-expert", "Technical expert"], ["marketing-strategist", "Marketing strategist"], ["legal-compliance", "Legal and compliance"], ["subject-matter-expert", "Subject-matter expert"]]
export const YEARS = [["less_than_5", "Under 5"], ["5_to_10", "5 to 10"], ["10_to_20", "10 to 20"], ["20_plus", "20 or more"]]
export const HOURS = [["less_than_5", "Under 5"], ["5_to_10", "5 to 10"], ["10_plus", "10 or more"]]
export const CHARGES = [["hourly-rate", "By the hour"], ["retainer", "Monthly retainer"], ["fee-based", "Fixed fee"], ["equity", "Equity"], ["hybrid", "A mix"], ["pro-bono", "Free (pro bono)"], ["pre-revenue-pro-bono", "Free until they earn"]]
export const QUALIFICATIONS = [["ca_sa", "CA(SA)"], ["mba", "MBA"], ["phd", "PhD"], ["engineering_cert", "Engineering Cert"], ["cfa", "CFA"], ["acca", "ACCA"], ["cima", "CIMA"], ["llb", "LLB"], ["llm", "LLM"], ["bcom", "BCom"], ["bsc", "BSc"], ["ba", "BA"], ["masters_degree", "Master's Degree"], ["postgrad_diploma", "Postgrad Diploma"], ["other", "Other"]]
export const LANGUAGES = [["english", "English"], ["afrikaans", "Afrikaans"], ["zulu", "Zulu"], ["xhosa", "Xhosa"], ["sotho", "Sotho"], ["tswana", "Tswana"], ["french", "French"], ["portuguese", "Portuguese"], ["swahili", "Swahili"], ["arabic", "Arabic"]]
// The bands SME/NGO matching compares with; the old form saved "1_to_5m", which never matched anyone.
export const TURNOVER = [["less_than_1m", "Under R1m"], ["1m_to_5m", "R1m to R5m"], ["5m_to_10m", "R5m to R10m"], ["10m_plus", "Over R10m"]]
export const ENTITIES = [["(pty) Ltd", "Private company (Pty) Ltd"], ["NPC", "Non-profit company (NPC)"], ["Ltd", "Public company (Ltd)"], ["Sole Proprietor", "Sole proprietor"], ["Partnership", "Partnership"], ["CC", "Close corporation (CC)"], ["Trust", "Trust"], ["Cooperative", "Co-operative"], ["Joint Venture", "Joint venture"]]

export const BIO_WORDS = 200
export const wordCount = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length
const has = (v) => (Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()))
const list = (v) => (Array.isArray(v) ? v : v ? [v] : [])
export const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim())
export const phoneOk = (v) => String(v || "").replace(/\D/g, "").length >= 9
export const linkedinOk = (v) => /^(https?:\/\/)?([a-z]+\.)?linkedin\.com\/\S+$/i.test(String(v || "").trim())

/** Fills a new advisor's name and email from their account, and tidies answers saved by the old form. */
export function startForm(formData = {}, account = {}) {
  const c = formData.contactDetails || {}
  const s = formData.selectionCriteria || {}
  return {
    personalProfessionalOverview: { ...(formData.personalProfessionalOverview || {}) },
    contactDetails: {
      ...c,
      name: c.name || account.firstName || "",
      surname: c.surname || account.lastName || "",
      email: c.email || account.email || "",
      country: c.country || "",
    },
    selectionCriteria: { ...s, ...(s.revenueThreshold === "1_to_5m" && { revenueThreshold: "1m_to_5m" }) },
    professionalCredentials: { ...(formData.professionalCredentials || {}) },
    declarationConsent: { ...(formData.declarationConsent || {}) },
  }
}

/** Ticks or unticks one "I help with" area. It writes the words SMEs/NGOs use when they ask, so the two can match. */
export function toggleHelp(form, id) {
  const p = form.personalProfessionalOverview || {}
  const s = form.selectionCriteria || {}
  const area = HELP_AREAS.find((a) => a.id === id)
  const on = helpIds(form).includes(id)
  const expertise = list(p.functionalExpertise).filter((x) => !area.expertise.includes(x))
  const support = list(s.advisorySupportType).filter((x) => ![...area.support, ...(area.old || [])].includes(x))
  return {
    ...form,
    personalProfessionalOverview: { ...p, functionalExpertise: on ? expertise : [...expertise, ...area.expertise] },
    selectionCriteria: { ...s, advisorySupportType: on ? support : [...support, ...area.support] },
  }
}

/** Every chosen area in full, so an answer from the old form also gets the words matching needs. */
export function completeHelp(form) {
  return helpIds(form).reduce((f, id) => toggleHelp(toggleHelp(f, id), id), form)
}

/** The four parts, what each still needs, and which score sections it feeds. */
export function partsOf(form = {}) {
  const p = form.personalProfessionalOverview || {}
  const c = form.contactDetails || {}
  const s = form.selectionCriteria || {}
  const need = (rows) => rows.filter(([, ok]) => !ok).map(([label]) => label)
  return [
    { id: "about", title: "About you", short: "About you", missing: need([["first name", has(c.name)], ["last name", has(c.surname)], ["headline", has(p.professionalHeadline)], ["short bio", has(p.briefBio)], ["qualifications", has((form.professionalCredentials || {}).qualifications)]]) },
    { id: "help", title: "What you help with", short: "Help with", missing: need([["what you help with", helpIds(form).length > 0], ["who you work with", has(s.clientTypes)], ["their stage", has(s.smeStageFit)]]) },
    { id: "where", title: "Where and how", short: "Where, how", missing: need([["country", has(c.country)], ["years of experience", has(p.yearsOfExperience)], ["hours a month", has(s.timeCommitment)], ["how you charge", has(s.compensationModel)]]) },
    { id: "contact", title: "Your contact details", short: "Contact", missing: need([["phone", has(c.mobile)], ["email", has(c.email)], ["your agreement", agreed(form)]]) },
  ]
}
const agreed = (form) => {
  const d = form.declarationConsent || {}
  return d.codeOfConduct === true && d.dataSharingConsent === true
}

/** The five profile sections of the verification score, 5 points each, worked out from what is on the form. */
export function completedFrom(form = {}) {
  const p = form.personalProfessionalOverview || {}
  const c = form.contactDetails || {}
  const s = form.selectionCriteria || {}
  return {
    personalProfessionalOverview: has(p.professionalHeadline) && has(p.briefBio) && wordCount(p.briefBio) <= BIO_WORDS && has(p.yearsOfExperience),
    contactDetails: [c.name, c.surname, c.mobile, c.email, c.country].every(has),
    selectionCriteria: helpIds(form).length > 0 && [s.smeStageFit, s.timeCommitment, s.compensationModel].every(has),
    professionalCredentials: has((form.professionalCredentials || {}).qualifications),
    declarationConsent: agreed(form),
  }
}

// The parts of the form each score section draws on, the most likely first.
const PARTS_FOR = {
  personalProfessionalOverview: ["about", "where"], contactDetails: ["contact", "where", "about"], selectionCriteria: ["help", "where"],
  professionalCredentials: ["about"], declarationConsent: ["contact"],
}
/** Where "Do this" and "Edit" on My Profile open the form: the first of a section's parts that still needs something. */
export function partFor(section, form = {}) {
  const ids = PARTS_FOR[section] || ["about"]
  const parts = partsOf(form)
  return ids.find((id) => parts.find((x) => x.id === id).missing.length) || ids[0]
}

/** Answers that can't be saved as they are, by field. Missing answers are fine: the form can be finished later. */
export function problems(form = {}) {
  const c = form.contactDetails || {}
  const over = wordCount((form.personalProfessionalOverview || {}).briefBio) - BIO_WORDS
  return {
    ...(over > 0 && { briefBio: `Take out ${over} ${over === 1 ? "word" : "words"}: the limit is ${BIO_WORDS}.` }),
    ...(has(c.mobile) && !phoneOk(c.mobile) && { mobile: "Enter the full number, for example 082 000 0000." }),
    ...(has(c.email) && !emailOk(c.email) && { email: "Check the email address." }),
    ...(has(c.linkedinProfile) && !linkedinOk(c.linkedinProfile) && { linkedinProfile: "Use your linkedin.com address." }),
  }
}
export const PART_OF_FIELD = { briefBio: "about", mobile: "contact", email: "contact", linkedinProfile: "contact" }
