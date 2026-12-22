// Compliance scoring, with no page code, so the browser and the server work out the same number.
// Moved here unchanged from the score card (22 Dec 2026).
import { getDocumentId } from "../../utils/documentMapping";
import { getDocumentUrlFromAnyLocation } from "../../utils/documentLocations";
import { annualRevenueRand } from "../../utils/revenueFigures";

// Compulsory VAT registration: yearly sales above R2.3 million since 1 April 2026 (SARS; it was R1 million before).
const VAT_THRESHOLD = 2300000;

const PROFILE_ROUTE = "/profile";
export const DOCUMENTS_ROUTE = "/my-documents";

// The profile page renders every section from one route via `activeSection`.
const SECTION_TARGETS = {
  "My Documents": DOCUMENTS_ROUTE,
  "Legal & Compliance": `${PROFILE_ROUTE}?section=legalCompliance`,
  "Entity Overview": `${PROFILE_ROUTE}?section=entityOverview`,
  "Contact Details": `${PROFILE_ROUTE}?section=contactDetails`,
  Profile: PROFILE_ROUTE,
};

// "My Documents → upload your CIPC registration certificate"
//
// My Documents filters rows by `searchTerm` against the document LABEL, and
// by `filter` against a category list that does not contain every item scored
// here (Share Register and Director IDs sit under Governance, Industry
// Accreditations under Operations). So the deep link carries the exact label
// rather than a category, and `doc` as the stable id for highlighting.
const buildDocRoute = (documentId, docLabel) => {
  const qs = new URLSearchParams();
  if (documentId) qs.set("doc", documentId);
  if (docLabel) qs.set("search", docLabel);
  const s = qs.toString();
  return s ? `${DOCUMENTS_ROUTE}?${s}` : DOCUMENTS_ROUTE;
};

export const parseWhere = (where, documentId, docLabel) => {
  const parts = String(where || "").split("→");
  const section = (parts[0] || "").trim();
  const base = SECTION_TARGETS[section] || null;
  return {
    section,
    action: (parts.slice(1).join("→") || where || "").trim(),
    route:
      base === DOCUMENTS_ROUTE
        ? buildDocRoute(documentId, docLabel)
        : base,
  };
};

const cleanStr = (v) =>
  typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();

const urlOf = (v) => {
  if (!v) return "";
  if (typeof v === "string") return cleanStr(v);
  if (typeof v === "object") return cleanStr(v.url);
  return "";
};

// validateMyDocument's own vocabulary. Only these two are a pass.
const PASS_STATUSES = new Set(["verified", "verified:not_audited"]);

// What each failure means, in the same words used in My Documents.
const DOC_FAIL = {
  expired: {
    reason: "This document has expired.",
    fix: "Upload a current copy — My Documents → find the row → Update.",
  },
  incomplete: {
    reason:
      "This is the right document, but required details could not be read off it.",
    fix: "Check every page is included, then re-upload it in My Documents.",
  },
  name_mismatch: {
    reason:
      "The company name on this document does not match your registered name.",
    fix: "Upload the copy issued in your registered company name, or correct the registered name under Entity Overview.",
  },
  wrong_type: {
    reason: "The file uploaded is not this document.",
    fix: "Upload the correct document in My Documents.",
  },
  rejected: {
    reason: "This document could not be verified.",
    fix: "Re-upload a clear, complete copy in My Documents.",
  },
};

export const buildDocumentAnalysisFields = (items) =>
  items.flatMap((item) =>
    (item.documentAnalysis || [])
      .map((copy, index, copies) => {
        const analysisSummary =
          typeof copy.analysis === "string"
            ? copy.analysis
            : cleanStr(copy.analysis?.summary);
        const failure = DOC_FAIL[copy.status];
        const rejectionReason = failure
          ? copy.message || failure.reason
          : "";
        const missingElements = Array.isArray(copy.missingLevel1Elements)
          ? copy.missingLevel1Elements.filter(Boolean)
          : [];
        const warnings = Array.isArray(copy.warnings)
          ? copy.warnings.filter(Boolean)
          : [];
        const details = [
          rejectionReason ? `Rejection reason: ${rejectionReason}` : "",
          analysisSummary,
          copy.identifiedDocumentType
            ? `Document type identified: ${copy.identifiedDocumentType}.`
            : "",
          copy.extractedCompanyName
            ? `Company name read: ${copy.extractedCompanyName}.`
            : "",
          missingElements.length
            ? `Missing required details: ${missingElements.join(", ")}.`
            : "",
          warnings.length ? `Warnings: ${warnings.join(" ")}` : "",
          !analysisSummary && !rejectionReason && copy.message ? copy.message : "",
        ].filter(Boolean);

        return {
          label: `${item.displayName}${copies.length > 1 ? ` · Copy ${index + 1}` : ""}`,
          text: details.join(" "),
          tone: failure ? "bad" : undefined,
        };
      })
      .filter((field) => field.text)
  );

const STATE_STYLE = {
  verified: { dot: "#4CAF50", label: "Verified at upload", text: "#2E7D32" },
  captured: { dot: "#4CAF50", label: "Captured", text: "#2E7D32" },
  partial: { dot: "#FF9800", label: "Partly counted", text: "#EF6C00" },
  expired: { dot: "#B71C1C", label: "Not counted — expired", text: "#B71C1C" },
  wrong_type: {
    dot: "#B71C1C",
    label: "Not counted — wrong document",
    text: "#B71C1C",
  },
  name_mismatch: {
    dot: "#B71C1C",
    label: "Not counted — name mismatch",
    text: "#B71C1C",
  },
  incomplete: {
    dot: "#B71C1C",
    label: "Not counted — incomplete",
    text: "#B71C1C",
  },
  rejected: { dot: "#B71C1C", label: "Not counted — rejected", text: "#B71C1C" },
  pending: { dot: "#90A4AE", label: "Awaiting check", text: "#546E7A" },
  missing: { dot: "#F44336", label: "Not uploaded", text: "#C62828" },
};

// ─────────────────────────────────────────────────────────────────────────
// Reading stored document verdicts
//
// Two storage locations, because MyDocuments has two upload paths:
//   Single upload → uploadDocumentWithSync → verification.{documentId}
//   Multi upload  → documents.{documentId}_multiple[i]
// ─────────────────────────────────────────────────────────────────────────

const docIdsFor = (docLabel) => {
  const ids = [];
  try {
    const id = getDocumentId(docLabel);
    if (id) ids.push(id);
  } catch (e) {
    /* fall back to the label itself */
  }
  ids.push(docLabel);
  return [...new Set(ids.filter(Boolean))];
};

const collectCopies = (data, ids, docLabel) => {
  const out = [];
  const docs = data?.documents || {};
  const legal = data?.legalCompliance || {};
  const entity = data?.entityOverview || {};

  // Same resolver My Documents uses, so "uploaded" means the same thing on
  // both pages. Falls back to the raw paths if the helper is unavailable.
  let resolved = "";
  try {
    resolved = cleanStr(getDocumentUrlFromAnyLocation(docLabel, data));
  } catch (e) {
    resolved = "";
  }

  ids.forEach((id) => {
    const arr = docs[`${id}_multiple`];
    if (Array.isArray(arr)) {
      arr
        .filter((d) => urlOf(d))
        .forEach((d) =>
          out.push({
            url: urlOf(d),
            status: cleanStr(d.status) || "verified", // pre-validation uploads count
            message: cleanStr(d.message),
            analysis: d.analysis || null,
            identifiedDocumentType: cleanStr(d.identifiedDocumentType),
            extractedCompanyName: cleanStr(d.extractedCompanyName),
            missingLevel1Elements: Array.isArray(d.missingLevel1Elements)
              ? d.missingLevel1Elements
              : [],
            warnings: Array.isArray(d.warnings) ? d.warnings : [],
          })
        );
    }

    const single =
      urlOf(docs[id]) || urlOf(legal[id]) || urlOf(entity[id]) || resolved;
    const verification = data?.verification?.[id];
    const storedDocument = docs[id];
    if (single || verification?.status) {
      out.push({
        url: single,
        status: cleanStr(verification?.status) || "verified",
        message: cleanStr(verification?.message),
        analysis: verification?.analysis || storedDocument?.analysis || null,
        identifiedDocumentType:
          cleanStr(verification?.identifiedDocumentType) ||
          cleanStr(storedDocument?.identifiedDocumentType),
        extractedCompanyName:
          cleanStr(verification?.extractedCompanyName) ||
          cleanStr(storedDocument?.extractedCompanyName),
        missingLevel1Elements:
          verification?.missingLevel1Elements ||
          storedDocument?.missingLevel1Elements ||
          [],
        warnings: verification?.warnings || storedDocument?.warnings || [],
      });
    }
  });

  const seen = new Set();
  return out.filter((d) => {
    const k = d.url || `${d.status}|${d.message}`;
    return seen.has(k) ? false : seen.add(k);
  });
};

// The BEST copy wins — a valid certificate next to an old expired one is a
// business with a valid certificate.
export const readDocVerdict = (data, docLabel) => {
  const ids = docIdsFor(docLabel);
  const copies = collectCopies(data, ids, docLabel);
  const documentId = ids[0];

  if (!copies.length) {
    return { documentId, docLabel, present: false, credit: 0, state: "missing" };
  }

  const passing = copies.filter((d) => PASS_STATUSES.has(d.status));
  if (passing.length) {
    const stale = copies.length - passing.length;
    return {
      documentId,
      docLabel,
      present: true,
      credit: 1,
      state: "verified",
      evidence: `${copies.length} on file · ${passing.length} verified`,
      documentAnalysis: copies.map((copy) => ({
        status: copy.status,
        message: copy.message,
        analysis: copy.analysis,
        identifiedDocumentType: copy.identifiedDocumentType,
        extractedCompanyName: copy.extractedCompanyName,
        missingLevel1Elements: copy.missingLevel1Elements || [],
        warnings: copy.warnings || [],
      })),
      note: stale
        ? `${stale} older cop${
            stale === 1 ? "y is" : "ies are"
          } still on file with a failed status; the verified copy is what counts.`
        : null,
    };
  }

  const worst = copies[0];
  const fail = DOC_FAIL[worst.status] || DOC_FAIL.rejected;
  return {
    documentId,
    docLabel,
    present: true,
    credit: 0,
    state: DOC_FAIL[worst.status] ? worst.status : "rejected",
    evidence: `${copies.length} on file · none counted`,
    documentAnalysis: copies.map((copy) => ({
      status: copy.status,
      message: copy.message,
      analysis: copy.analysis,
      identifiedDocumentType: copy.identifiedDocumentType,
      extractedCompanyName: copy.extractedCompanyName,
      missingLevel1Elements: copy.missingLevel1Elements || [],
      warnings: copy.warnings || [],
    })),
    reason:
      worst.message && worst.message !== "Document verified"
        ? worst.message
        : fail.reason,
    fix: fail.fix,
  };
};

// ─────────────────────────────────────────────────────────────────────────
// THE RUBRIC
// ─────────────────────────────────────────────────────────────────────────

const PROFILE_SECTIONS = [
  "instructions",
  "entityOverview",
  "ownershipManagement",
  "contactDetails",
  "legalCompliance",
  "productsServices",
  "howDidYouHear",
  "documents",
  "declarationConsent",
];

// Five stages, per BIG Score Methodology v3 §3.1 / §4. Startup is under 3
// completed years, Growth 3 to under 6; Scaling, Turnaround and Mature come
// from the recorded stage in entityOverview.operationStage.
const STAGE_LABELS = {
  startup: "Startup",
  growth: "Growth",
  scaling: "Scaling",
  turnaround: "Turnaround",
  mature: "Mature",
};

// Methodology v3 §4 gives each requirement as points out of 100 per stage
// (Startup, Growth, Scaling, Turnaround, Mature). Stored as fractions so the
// rest of the scorer is unchanged.
const W = (startup, growth, scaling, turnaround, mature) => ({
  startup: startup / 100,
  growth: growth / 100,
  scaling: scaling / 100,
  turnaround: turnaround / 100,
  mature: mature / 100,
});

// Universal gate caps (v3 §4). A missing or invalid item caps the OVERALL BIG
// Score, not this card's own percentage; the card exposes the cap so the BIG
// Score aggregator can apply min(preCap, lowest active cap).
const GATES = [
  { key: "companyReg", cap: 40, label: "registration evidence" },
  { key: "taxClearance", cap: 50, label: "SARS tax status" },
  { key: "directorIds", cap: 60, label: "director and shareholder ID evidence" },
];

// Presentation-only grouping — buildComplianceAssessment stays flat.
// Regroup here if you'd rather split these differently; it changes nothing
// about scoring, only how the 11 requirements are bucketed on screen.
export const COMPLIANCE_GROUPS = [
  { key: "registrationTax", label: "Registration & Tax", items: ["companyReg", "taxClearance", "vat"] },
  { key: "bbbeeLabour", label: "B-BBEE & Labour Compliance", items: ["bbbee", "coida"] },
  { key: "financialOwnership", label: "Financial & Ownership", items: ["bankLetter", "shareRegister", "directorIds"] },
  { key: "locationLicensing", label: "Location & Licensing", items: ["proofOfAddress", "accreditation"] },
  { key: "profile", label: "Profile Completeness", items: ["profileCompletion"] },
];

const mapStageToWeightKey = (stageRaw) => {
  const s = cleanStr(stageRaw).toLowerCase();
  if (s === "growth") return "growth";
  if (["scaling", "scale-up", "scaleup", "scale"].includes(s)) return "scaling";
  if (s === "turnaround") return "turnaround";
  if (["mature", "established"].includes(s)) return "mature";
  return "startup";
};

const buildRubric = () => [
  {
    key: "companyReg",
    kind: "document",
    docLabel: "Company Registration Certificate",
    displayName: "Company Registration Certificate",
    description: "CIPC registration document",
    importance: "Non-negotiable – proves legal existence",
    compulsory: true,
    weights: W(20, 16, 13, 13, 11),
    where: "My Documents → upload your CIPC registration certificate",
    guidance:
      "The CoR 14.3 or CIPC disclosure certificate. Download a fresh copy from the CIPC portal if you cannot find the original.",
  },
  {
    key: "taxClearance",
    kind: "document",
    docLabel: "Tax Clearance Certificate",
    displayName: "SARS Tax Clearance",
    description: "Valid tax clearance certificate",
    importance: "Critical – shows financial/legal integrity",
    compulsory: true,
    weights: W(20, 19, 16, 19, 17),
    where: "My Documents → upload your SARS tax clearance certificate",
    guidance:
      "SARS issues a tax compliance status PIN online at no cost — usually within a day.",
  },
  {
    key: "vat",
    kind: "field",
    displayName: "VAT registration",
    description: "VAT number captured",
    importance: "Compulsory for turnover above R2.3m",
    weights: W(0, 6, 9, 9, 9),
    where: "Legal & Compliance → add your VAT number",
    guidance:
      "Your declared turnover is above the R2.3m threshold, so SARS registration is compulsory rather than optional.",
    condition: (data) =>
      annualRevenueRand(data) > VAT_THRESHOLD,
    read: (data) => {
      const vat = cleanStr(data?.legalCompliance?.vatNumber);
      return vat
        ? { present: true, credit: 1, state: "captured", evidence: vat }
        : { present: false, credit: 0, state: "missing" };
    },
  },
  {
    key: "bbbee",
    kind: "document",
    docLabel: "B-BBEE Certificate",
    displayName: "B-BBEE Certification",
    description: "Valid B-BBEE certificate or affidavit",
    importance: "Essential for corporate procurement",
    compulsory: true,
    weights: W(10, 13, 13, 13, 13),
    where: "My Documents → upload your B-BBEE certificate or affidavit",
    guidance:
      "Turnover under R10m qualifies as an Exempted Micro Enterprise — a sworn affidavit counts in full and costs nothing at a police station or Commissioner of Oaths.",
  },
  {
    key: "coida",
    kind: "compound",
    docLabel: "COIDA Letter of Good Standing",
    displayName: "COIDA registration",
    description: "Letter of good standing plus UIF number",
    importance: "Shows compliance with labour laws",
    weights: W(0, 5, 9, 9, 9),
    where: "My Documents → upload your COIDA letter of good standing",
    guidance:
      "This item needs two things: the letter of good standing from the Compensation Fund, and your UIF number under Legal & Compliance.",
    read: (data) => {
      const docv = readDocVerdict(data, "COIDA Letter of Good Standing");
      const uif = cleanStr(data?.legalCompliance?.uifNumber);
      if (docv.credit === 1 && uif)
        return {
          ...docv,
          credit: 1,
          state: "verified",
          evidence: `${docv.evidence} · UIF ${uif}`,
        };
      if (docv.credit === 1 && !uif)
        return {
          ...docv,
          credit: 0,
          state: "incomplete",
          reason:
            "The letter of good standing is verified, but no UIF number is captured on the profile.",
          fix: "Add your UIF reference number under Legal & Compliance — the letter already on file then counts in full.",
          where: "Legal & Compliance → add your UIF number",
        };
      if (docv.present) return docv;
      return {
        ...docv,
        present: false,
        credit: 0,
        state: "missing",
        reason: uif
          ? "Your UIF number is captured, but the COIDA letter of good standing has not been uploaded."
          : null,
      };
    },
  },
  {
    key: "bankLetter",
    kind: "document",
    docLabel: "Bank Details Confirmation Letter",
    displayName: "Business bank account",
    description: "Bank confirmation letter in the company name",
    importance: "Confirms financial separation from owners",
    weights: W(10, 8, 6, 7, 6),
    where: "My Documents → upload your bank confirmation letter",
    guidance:
      "Any branch or your banking app can issue a stamped confirmation letter, usually the same day.",
  },
  {
    key: "shareRegister",
    kind: "document",
    docLabel: "Share Register",
    displayName: "Share register",
    description: "Official share register document",
    importance: "Ensures ownership transparency",
    compulsory: true,
    weights: W(10, 9, 9, 9, 9),
    where: "My Documents → upload your share register",
    guidance:
      "The securities register listing every shareholder and their holding, signed by a director.",
  },
  {
    key: "directorIds",
    kind: "document",
    docLabel: "IDs of Directors & Shareholders",
    displayName: "Director & shareholder IDs",
    description: "Certified copies of ID documents",
    importance: "Verifies accountable individuals",
    compulsory: true,
    weights: W(10, 9, 6, 6, 6),
    where: "My Documents → upload certified IDs for every director",
    guidance:
      "Certification must be within three months. Any police station certifies free of charge.",
  },
  {
    key: "proofOfAddress",
    kind: "document",
    docLabel: "Proof of Address",
    displayName: "Proof of address",
    description: "Business address verification",
    importance: "Confirms physical business location",
    compulsory: true,
    weights: W(10, 7, 5, 5, 6),
    where: "My Documents → upload proof of address",
    guidance:
      "A municipal bill or signed lease in the company name, dated within three months.",
  },
  {
    key: "accreditation",
    kind: "document",
    docLabel: "Industry Accreditations",
    displayName: "Industry licences",
    description: "Sector-specific permits and accreditations",
    importance: "Required for regulated industries",
    weights: W(0, 0, 8, 4, 8),
    where: "My Documents → upload your industry accreditations",
    guidance:
      "CIDB, PSIRA, liquor, health or transport permits — whatever your sector requires to trade lawfully.",
  },
  {
    key: "profileCompletion",
    kind: "profile",
    displayName: "Complete business profile",
    description: "All profile sections completed",
    importance: "Tells funders who they are dealing with",
    weights: W(10, 8, 6, 6, 6),
    where: "Profile → complete the remaining sections",
    guidance:
      "This one is scored proportionally — every section you finish adds part of the weight.",
    read: (data) => {
      const completedMap = data?.completedSections || {};
      const done = PROFILE_SECTIONS.filter((k) => completedMap[k]).length;
      const ratio = done / PROFILE_SECTIONS.length;
      return {
        present: done > 0,
        credit: ratio,
        state: ratio >= 1 ? "captured" : ratio > 0 ? "partial" : "missing",
        evidence: `${done} of ${PROFILE_SECTIONS.length} sections complete`,
        reason:
          ratio < 1
            ? `${PROFILE_SECTIONS.length - done} section${
                PROFILE_SECTIONS.length - done === 1 ? "" : "s"
              } still incomplete.`
            : null,
        fix: ratio < 1 ? "Finish the outstanding sections on your profile." : null,
      };
    },
  },
];

// ─────────────────────────────────────────────────────────────────────────
// THE SCORER
//   earned     = weight × credit
//   pointValue = (weight − earned) ÷ total applicable weight × 100
// ─────────────────────────────────────────────────────────────────────────
export const buildComplianceAssessment = (data) => {
  const weightKey = mapStageToWeightKey(data?.entityOverview?.operationStage);

  const graded = buildRubric().map((item) => {
    const applicable = item.condition ? !!item.condition(data) : true;
    const weight = applicable ? item.weights[weightKey] || 0 : 0;

    const v =
      typeof item.read === "function"
        ? item.read(data)
        : readDocVerdict(data, item.docLabel);

    const credit = Math.max(0, Math.min(1, v.credit || 0));
    const earned = weight * credit;

    return {
      ...item,
      documentId: v.documentId || null,
      docLabelResolved: v.docLabel || item.docLabel || null,
      applicable,
      weight,
      credit,
      earned,
      withheldWeight: weight - earned,
      verified: credit >= 1,
      present: !!v.present,
      state: v.state || (credit >= 1 ? "captured" : "missing"),
      evidence: v.evidence || "",
      reason: v.reason || null,
      fix: v.fix || null,
      note: v.note || null,
      documentAnalysis: v.documentAnalysis || [],
      where: v.where || item.where,
    };
  });

  // Universal gate caps — lowest active cap wins. "Missing or invalid" means
  // the item earned no credit at all (absent, expired, rejected, wrong type).
  const gates = GATES.filter((g) => {
    const it = graded.find((x) => x.key === g.key);
    return it && it.credit <= 0;
  });
  const gateCap = gates.length ? Math.min(...gates.map((g) => g.cap)) : null;

  const scored = graded.filter((i) => i.weight > 0);
  const maxWeight = scored.reduce((s, i) => s + i.weight, 0);
  const totalEarned = scored.reduce((s, i) => s + i.earned, 0);

  const documents = scored.map((i) => ({
    ...i,
    weightPct: Math.round(i.weight * 100),
    pointValue: maxWeight > 0 ? (i.withheldWeight / maxWeight) * 100 : 0,
    maxPointValue: maxWeight > 0 ? (i.weight / maxWeight) * 100 : 0,
  }));

  const totalRaw = maxWeight > 0 ? (totalEarned / maxWeight) * 100 : 0;
  const outstanding = documents
    .filter((i) => i.pointValue > 0.05)
    .sort((a, b) => b.pointValue - a.pointValue);

  return {
    weightKey,
    gates,
    gateCap,
    stageLabel: STAGE_LABELS[weightKey],
    rawStage: cleanStr(data?.entityOverview?.operationStage) || "Ideation",
    documents,
    outstanding,
    blocked: outstanding.filter((i) => i.present), // supplied but not counting
    missing: outstanding.filter((i) => !i.present),
    totalRaw,
    score: Math.round(totalRaw),
    availablePoints:
      Math.round(outstanding.reduce((s, i) => s + i.pointValue, 0) * 10) / 10,
    blockedPoints:
      Math.round(
        outstanding
          .filter((i) => i.present)
          .reduce((s, i) => s + i.pointValue, 0) * 10
      ) / 10,
  };
};
