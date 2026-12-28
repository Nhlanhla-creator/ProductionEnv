/**
 * The investors, catalysts and advisors who chose an association in their profile (association round, 28 Dec 2026).
 * An association gets the few facts below and nothing else: no phone, email, address, contact person, amount or file.
 * To add a fact, add it here; a new profile field stays private until then.
 */
const OTHER = "Other"; // "not on the list": it names no association, so it never matches anyone

const text = (v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
const list = (v) => [].concat(v || []).map((x) => text(x && typeof x === "object" ? x.label || x.value : x)).filter(Boolean);
const nameOf = (e) => text(e.tradingName) || text(e.registeredName);

const KINDS = {
  investor: {
    collection: "MyuniversalProfiles", section: "fundManageOverview",
    facts: (f, e) => ({ name: nameOf(e), type: text(e.firmType), focus: list((f.generalInvestmentPreference || {}).investmentStage), about: text(e.briefDescription) }),
  },
  catalyst: {
    collection: "catalystProfiles", section: "entityOverview",
    facts: (f, e, d) => ({ name: nameOf(e), type: list(d.catalystTypes), focus: list(e.industrySector), province: text((f.contactDetails || {}).province), about: text(e.briefDescription) }),
  },
  advisor: {
    collection: "advisorProfiles", section: "personalProfessionalOverview",
    // Only with the advisor's recorded yes to being shown, as on the SME/NGO side (24 Dec 2026)
    shown: (f) => (f.declarationConsent || {}).dataSharingConsent === true,
    facts: (f, e) => ({ name: [(f.contactDetails || {}).name, (f.contactDetails || {}).surname].map(text).filter(Boolean).join(" "), type: text(e.professionalHeadline), focus: list(e.functionalExpertise), experience: text(e.yearsOfExperience), about: text(e.briefBio) }),
  },
};

/** The association's name from its own profile, or "" when it has none that can be matched. */
function associationName(profile) {
  if (!profile || (profile.isAssociation !== true && profile.userType !== "association")) return "";
  const name = text((profile.entityOverview || {}).industryAssociation);
  return name === OTHER ? "" : name;
}

function personFor(kind, name, id, d = {}) {
  const k = KINDS[kind];
  const f = d.formData || {};
  const e = f[k.section] || {};
  if (d.deletionPending === true || d.anonymised === true) return null;
  if (e.memberOfAssociation !== "yes" || !list(e.industryAssociations).includes(name)) return null;
  if (k.shown && !k.shown(f)) return null;
  return { id, ...k.facts(f, e, d) };
}

async function peopleFor(db, uid, kind) {
  const own = await db.collection("universalProfiles").doc(uid).get();
  const name = associationName(own.data());
  if (!name) return { name: "", people: [] };
  const k = KINDS[kind];
  const found = await db.collection(k.collection).where(`formData.${k.section}.industryAssociations`, "array-contains", name).get();
  const people = found.docs.filter((d) => d.id !== uid).map((d) => personFor(kind, name, d.id, d.data())).filter(Boolean);
  return { name, people: people.sort((a, b) => a.name.localeCompare(b.name)) };
}

module.exports = { KINDS, associationName, personFor, peopleFor };
