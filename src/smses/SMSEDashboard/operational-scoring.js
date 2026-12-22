// Operational strength scoring, with no page code, so the browser and the server work out the same number.
// Moved here unchanged from the score card (22 Dec 2026).

const PROFILE_ROUTE = "/profile";
const OPS_SECTION = "operationsOverview";

// The profile page renders every section from one route via `activeSection`,
// so we deep-link with ?section=<id>. `field` lets the form scroll to and
// highlight the exact question, the same way My Documents highlights a row.
const routeToField = (field) =>
  `${PROFILE_ROUTE}?section=${OPS_SECTION}${field ? `&field=${encodeURIComponent(field)}` : ""}`;

const CATEGORY_LABELS = {
  supplierContinuity: "Supplier & Continuity Risk",
  delivery: "Delivery (Productivity & Reliability)",
  safety: "Safety (Risk & Compliance)",
  premises: "Premises & Facilities",
};

// Methodology v3 §7 — category weights by stage (each column sums to 100).
const CATEGORY_WEIGHTS_BY_STAGE = {
  startup:    { delivery: 30, supplierContinuity: 25, premises: 25, safety: 20 },
  growth:     { delivery: 30, supplierContinuity: 25, premises: 23, safety: 22 },
  scaling:    { delivery: 30, supplierContinuity: 30, premises: 20, safety: 20 },
  turnaround: { delivery: 35, supplierContinuity: 30, premises: 15, safety: 20 },
  mature:     { delivery: 30, supplierContinuity: 25, premises: 20, safety: 25 },
};

const STAGE_LABELS = {
  startup: "Startup",
  growth: "Growth",
  scaling: "Scaling",
  turnaround: "Turnaround",
  mature: "Mature",
};

const stageKeyOf = (raw) => {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "growth") return "growth";
  if (["scaling", "scale-up", "scaleup", "scale"].includes(s)) return "scaling";
  if (s === "turnaround") return "turnaround";
  if (["mature", "established"].includes(s)) return "mature";
  return "startup";
};

const CATEGORY_COLORS = {
  supplierContinuity: "#6B6B6B",
  delivery: "#4A3B34",
  safety: "#9E6E3C",
  premises: "#E4E4E4",
};

// Which form section each category comes from, for the "where" text.
const CATEGORY_SECTION = {
  supplierContinuity: "Section 4",
  delivery: "Section 6",
  safety: "Section 7",
  premises: "Section 5",
};

const STATE_STYLE = {
  counted: { dot: "#4CAF50", label: "Counted in full", text: "#2E7D32" },
  partial: { dot: "#FF9800", label: "Partly counted", text: "#EF6C00" },
  missing: { dot: "#F44336", label: "Not answered", text: "#C62828" },
  negative: { dot: "#B71C1C", label: "Answered — counts against you", text: "#B71C1C" },
  na: { dot: "#90A4AE", label: "Not applicable", text: "#546E7A" },
};

// Sectors where a business realistically needs production/storage/workshop
// space — used only to check whether the declared premises type fits the
// declared business, never to penalise a services business for using an office.
const PHYSICAL_SECTOR_KEYWORDS = [
  "manufactur", "agricult", "construction", "mining", "logistics",
  "warehous", "food", "industrial", "fabrication", "processing",
];

const sectorNeedsPhysicalPremises = (sectors = []) =>
  (sectors || []).some((s) =>
    PHYSICAL_SECTOR_KEYWORDS.some((k) => String(s || "").toLowerCase().includes(k))
  );

export const cleanStr = (v) =>
  typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();

export const isYes = (v) => v === true || /^yes$/i.test(cleanStr(v));
const isNo = (v) => v === false || /^no$/i.test(cleanStr(v));
const answered = (v) => cleanStr(v) !== "" && v !== null && v !== undefined;

// ─────────────────────────────────────────────────────────────────────────
// THE SCORER
//   earned     = round(points × credit)
//   pointValue = (points − earned) ÷ categoryPossible × categoryWeight
// ─────────────────────────────────────────────────────────────────────────
const mk = ({
  key, label, points, field, guidance, importance,
  credit, evidence, reason, fix, claimable = true, applicable = true, state,
}) => {
  const c = Math.max(0, Math.min(1, credit || 0));
  const earned = Math.round(points * c);
  return {
    key, label, points, field, guidance, importance,
    credit: c, earned, withheld: points - earned,
    evidence: evidence || "",
    reason: reason || null,
    fix: fix || null,
    claimable,
    applicable,
    where: routeToField(field),
    state: state || (c >= 1 ? "counted" : c > 0 ? "partial" : "missing"),
  };
};

export const buildOperationalAssessment = (data) => {
  const ops = data?.operationsOverview || {};
  const stage = stageKeyOf(data?.entityOverview?.operationStage);
  const CATEGORY_WEIGHTS = CATEGORY_WEIGHTS_BY_STAGE[stage];
  const sectors = data?.entityOverview?.economicSectors || [];

  // ── 1. Supplier & Continuity Risk ──
  const multi = ops.multipleSuppliers;
  const namedSuppliers = [1, 2, 3].filter((n) => cleanStr(ops[`supplier${n}Name`])).length;
  const SUPPLIER_TARGET = 2;

  const supplierItems = [
    mk({
      key: "multipleSuppliers",
      label: "More than one key supplier for critical inputs",
      points: 35,
      field: "multipleSuppliers",
      importance:
        "Single-supplier dependency is the most common way a small business stops trading overnight.",
      guidance:
        "A second approved supplier for your most critical input is enough to answer yes — it does not have to be one you buy from every month.",
      credit: isYes(multi) ? 1 : 0,
      evidence: answered(multi) ? cleanStr(multi) : "",
      state: isNo(multi) ? "negative" : undefined,
      reason: isNo(multi)
        ? "You rely on a single key supplier, which a funder reads as concentration risk."
        : null,
      fix: isNo(multi)
        ? "Identify and record a second approved supplier for your most critical input, then update this answer."
        : null,
    }),
    mk({
      key: "supplierNames",
      label: `Named supplier references (${namedSuppliers} of ${SUPPLIER_TARGET} expected)`,
      points: 25,
      field: "supplier1Name",
      applicable: isYes(multi), // the form only asks for names when this is yes
      importance:
        "A yes with no names behind it is an assertion; names make it verifiable.",
      credit: Math.min(namedSuppliers / SUPPLIER_TARGET, 1),
      evidence: namedSuppliers
        ? [1, 2, 3].map((n) => cleanStr(ops[`supplier${n}Name`])).filter(Boolean).join(", ")
        : "",
      reason:
        isYes(multi) && namedSuppliers < SUPPLIER_TARGET
          ? "You indicated multiple suppliers, but fewer than two are named."
          : null,
      fix:
        isYes(multi) && namedSuppliers < SUPPLIER_TARGET
          ? `Add ${SUPPLIER_TARGET - namedSuppliers} more supplier name${SUPPLIER_TARGET - namedSuppliers === 1 ? "" : "s"} under Section 4.`
          : null,
    }),
    mk({
      key: "contingencyPlan",
      label: "Documented contingency or continuity plan",
      points: 40,
      field: "contingencyPlan",
      importance:
        "Shows a funder you have thought about what happens when something goes wrong, before it does.",
      guidance:
        "A one-page document naming your backup supplier, backup premises and who decides in a crisis satisfies this.",
      credit: isYes(ops.contingencyPlan) ? 1 : 0,
      evidence: answered(ops.contingencyPlan) ? cleanStr(ops.contingencyPlan) : "",
    }),
  ];

  // ── 2. Delivery ──
  const deliveryItems = [
    mk({
      key: "trackPerformanceMetrics",
      label: "Tracks operational performance metrics",
      points: 35,
      field: "trackPerformanceMetrics",
      importance: "An organisation that measures delivery can prove delivery.",
      guidance:
        "On-time delivery rate, defect rate or job completion time counts — a spreadsheet is enough.",
      credit: isYes(ops.trackPerformanceMetrics) ? 1 : 0,
      evidence: answered(ops.trackPerformanceMetrics) ? cleanStr(ops.trackPerformanceMetrics) : "",
    }),
    mk({
      key: "threeSuccessfulDeliveries",
      label: "Three or more contracts delivered in the past 12 months",
      points: 35,
      field: "threeSuccessfulDeliveries",
      importance: "The single strongest evidence of real commercial delivery.",
      credit: isYes(ops.threeSuccessfulDeliveries) ? 1 : 0,
      evidence: answered(ops.threeSuccessfulDeliveries) ? cleanStr(ops.threeSuccessfulDeliveries) : "",
    }),
    mk({
      key: "hasCapacityToIncrease",
      label: "Capacity to increase output without compromising quality",
      points: 30,
      field: "hasCapacityToIncrease",
      importance:
        "Funders lend against growth. Headroom is what makes the funding usable.",
      credit: isYes(ops.hasCapacityToIncrease) ? 1 : 0,
      evidence: answered(ops.hasCapacityToIncrease) ? cleanStr(ops.hasCapacityToIncrease) : "",
    }),
  ];

  // ── 3. Safety ──
  const hadIncidents = isYes(ops.hasMajorIncidents);
  const safetyItems = [
    mk({
      key: "hasFormalProcedures",
      label: "Formal safety, risk or compliance procedures",
      points: 60,
      field: "hasFormalProcedures",
      importance:
        "Required before most corporates will place you on a supplier database at all.",
      guidance:
        "A written health and safety procedure with a named responsible person satisfies this.",
      credit: isYes(ops.hasFormalProcedures) ? 1 : 0,
      evidence: answered(ops.hasFormalProcedures) ? cleanStr(ops.hasFormalProcedures) : "",
    }),
    mk({
      key: "hasMajorIncidents",
      label: "No major operational incidents in the past 24 months",
      points: 40,
      field: "hasMajorIncidents",
      importance: "A clean 24-month record is what an insurer and a funder both check.",
      credit: isNo(ops.hasMajorIncidents) ? 1 : 0,
      claimable: !hadIncidents, // a disclosed incident cannot be un-disclosed
      state: hadIncidents ? "negative" : undefined,
      evidence: answered(ops.hasMajorIncidents) ? cleanStr(ops.hasMajorIncidents) : "",
      reason: hadIncidents
        ? "You disclosed a major incident in the past 24 months. Disclosure is the right call — these points cannot be recovered by editing the form, and they return once the incident falls outside the 24-month window."
        : null,
      fix: hadIncidents
        ? null
        : "Answer the incident question under Section 7.",
    }),
  ];

  // ── 4. Premises & Facilities ──
  const needsPhysical = sectorNeedsPhysicalPremises(sectors);
  const fitTypes = ["warehouse", "factory", "workshop"];
  const hasFitPremises = fitTypes.includes(cleanStr(ops.premisesType).toLowerCase());
  const expiry = ops.leaseExpiryDate ? new Date(ops.leaseExpiryDate) : null;
  const monthsToExpiry =
    expiry && !isNaN(expiry.getTime())
      ? (expiry - new Date()) / (1000 * 60 * 60 * 24 * 30)
      : null;

  let tenureCredit = 0;
  let tenureReason = null;
  let tenureFix = null;
  let tenureField = "premisesStatus";

  if (cleanStr(ops.premisesStatus).toLowerCase() === "owned") {
    tenureCredit = 1;
  } else if (cleanStr(ops.premisesStatus).toLowerCase() === "rented") {
    tenureField = "leaseExpiryDate";
    if (monthsToExpiry === null) {
      tenureCredit = 0.5;
      tenureReason = "Premises are rented, but no lease expiry date is recorded.";
      tenureFix = "Add the lease expiry date under Section 5.";
    } else if (monthsToExpiry > 6) {
      tenureCredit = 0.85;
      tenureReason = null;
    } else {
      tenureCredit = 0.15;
      tenureReason = `The lease expires in about ${Math.max(0, Math.round(monthsToExpiry))} month${Math.round(monthsToExpiry) === 1 ? "" : "s"}, which reads as a continuity risk.`;
      tenureFix = "Renew or extend the lease, then update the expiry date under Section 5.";
    }
  }

  const premisesItems = [
    mk({
      key: "tenure",
      label: "Security of tenure",
      points: 30,
      field: tenureField,
      importance: "A funder wants to know you will still be at this address next year.",
      credit: tenureCredit,
      evidence: [
        cleanStr(ops.premisesStatus),
        expiry && !isNaN(expiry.getTime()) ? `lease to ${expiry.toLocaleDateString()}` : "",
      ].filter(Boolean).join(" · "),
      reason: tenureReason,
      fix: tenureFix,
    }),
    mk({
      key: "premisesFit",
      label: "Premises suited to the organisation",
      points: 30,
      field: "premisesType",
      importance: needsPhysical
        ? "Your declared sector needs production or storage space; an office alone leaves capacity unverified."
        : "Recording the premises type tells a funder how you operate.",
      guidance: needsPhysical
        ? "If you have a workshop, warehouse or factory, record it here — it is often simply unrecorded rather than absent."
        : null,
      credit: needsPhysical
        ? (hasFitPremises ? 1 : 0.15)
        : (cleanStr(ops.premisesType) ? 1 : 0.5),
      evidence: cleanStr(ops.premisesType),
      reason:
        needsPhysical && !hasFitPremises
          ? `Your sector normally needs production or storage space, but the premises recorded ${cleanStr(ops.premisesType) ? `is "${cleanStr(ops.premisesType)}"` : "is blank"}.`
          : null,
      fix:
        needsPhysical && !hasFitPremises
          ? "Record your workshop, warehouse or factory under Section 5, or explain the arrangement in Operational Challenges."
          : null,
    }),
    mk({
      key: "premisesSize",
      label: "Premises size recorded",
      points: 20,
      field: "premisesSize",
      importance: "Gives scale to everything else you claim about capacity.",
      credit: Number(ops.premisesSize) > 0 ? 1 : 0,
      evidence: Number(ops.premisesSize) > 0 ? `${ops.premisesSize} sqm` : "",
    }),
    mk({
      key: "branches",
      label: "Branch footprint recorded",
      points: 20,
      field: "hasBranches",
      importance: "Multiple sites are an asset, but only if a funder can see where they are.",
      credit: isYes(ops.hasBranches)
        ? (cleanStr(ops.numberOfBranches) && cleanStr(ops.branchLocations) ? 1 : 0.3)
        : isNo(ops.hasBranches)
          ? 1
          : 0,
      evidence: isYes(ops.hasBranches)
        ? `${cleanStr(ops.numberOfBranches) || "?"} branch(es)${cleanStr(ops.branchLocations) ? ` · ${cleanStr(ops.branchLocations)}` : ""}`
        : answered(ops.hasBranches)
          ? "No branches"
          : "",
      reason:
        isYes(ops.hasBranches) && !(cleanStr(ops.numberOfBranches) && cleanStr(ops.branchLocations))
          ? "Branches are indicated, but the number and locations are incomplete."
          : null,
      fix:
        isYes(ops.hasBranches) && !(cleanStr(ops.numberOfBranches) && cleanStr(ops.branchLocations))
          ? "Add the number of branches and their locations under Section 5."
          : null,
    }),
  ];

  // ── Assemble ──
  const groups = {
    supplierContinuity: supplierItems,
    delivery: deliveryItems,
    safety: safetyItems,
    premises: premisesItems,
  };

  let totalRaw = 0;

  const categories = Object.entries(groups).map(([key, all]) => {
    const items = all.filter((i) => i.applicable);
    const possible = items.reduce((s, i) => s + i.points, 0) || 1;
    const earned = items.reduce((s, i) => s + i.earned, 0);
    const percent = (earned / possible) * 100;
    const weight = CATEGORY_WEIGHTS[key];
    totalRaw += percent * (weight / 100);

    const scored = items.map((i) => ({
      ...i,
      pointValue: (i.withheld / possible) * weight,
      maxPointValue: (i.points / possible) * weight,
      category: key,
      categoryLabel: CATEGORY_LABELS[key],
      formSection: CATEGORY_SECTION[key],
    }));

    return {
      key,
      label: CATEGORY_LABELS[key],
      color: CATEGORY_COLORS[key],
      formSection: CATEGORY_SECTION[key],
      weight,
      items: scored,
      earned,
      possible,
      percent: Math.round(percent),
      rawScore: Math.round((percent / 20) * 10) / 10,
      weightedScore: Math.round(percent * (weight / 100) * 10) / 10,
      headroom: Math.round((100 - percent) * (weight / 100) * 10) / 10,
    };
  });

  const allItems = categories.flatMap((c) => c.items);
  const withheldItems = allItems.filter((i) => i.withheld > 0);
  const outstanding = withheldItems
    .filter((i) => i.claimable)
    .sort((x, y) => y.pointValue - x.pointValue);
  const locked = withheldItems.filter((i) => !i.claimable);

  return {
    ops,
    stage,
    stageLabel: STAGE_LABELS[stage],
    categories,
    allItems,
    outstanding,
    locked,
    totalRaw,
    totalScore: Math.round(totalRaw),
    availablePoints:
      Math.round(outstanding.reduce((s, i) => s + i.pointValue, 0) * 10) / 10,
    lockedPoints:
      Math.round(locked.reduce((s, i) => s + i.pointValue, 0) * 10) / 10,
  };
};
