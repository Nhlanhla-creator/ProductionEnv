"use client"

/**
 * ════════════════════════════════════════════════════════════════════════════
 * procurementColumns.js
 *
 * Approved column definitions and metadata for the BIG Prism Procurement
 * Matched Suppliers Grid, complying with the Core Developer Brief.
 * ════════════════════════════════════════════════════════════════════════════
 */

export const PROCUREMENT_COLUMN_DEFS = {
  offeringCategory: {
    label: "Category",
    width: 170,
    filterType: "category",
    visible: true,
    priority: 1,
    sortable: true,
    tooltip: "Primary product or service category declared in supplier universal profile.",
  },
  location: {
    label: "Location",
    width: 140,
    filterType: "location",
    visible: true,
    priority: 2,
    sortable: true,
    tooltip: "Operating site and geographic delivery capabilities.",
  },
  bbbeeLevel: {
    label: "B-BBEE level",
    width: 120,
    filterType: "bbbeeLevel",
    visible: true,
    priority: 2,
    sortable: true,
    tooltip: "The B-BBEE level the supplier states. Ask for the certificate.",
  },
  bigScore: {
    label: "BIG Score",
    align: "center",
    width: 120,
    filterType: "bigScore",
    visible: true,
    priority: 1,
    sortable: true,
    tooltip: "Platform readiness BIG Score (0–100). Click to see what makes it up.",
  },
  requirementFit: {
    label: "Match to what you buy",
    align: "center",
    width: 150,
    filterType: "match",
    visible: true,
    priority: 1,
    sortable: true,
    tooltip: "How well a supplier fits what you said you buy in Our profile. Each tender has its own match. Click for the reasons.",
  },
  passportStatus: {
    label: "Passport",
    align: "center",
    width: 170,
    filterType: "passport",
    visible: true,
    priority: 1,
    sortable: true,
    tooltip: "Active when all core documents are uploaded and the BIG Score is 50 or more. Click for the list.",
  },
  capacity: {
    label: "Capacity and lead time",
    width: 160,
    filterType: "capacity",
    visible: false,
    priority: 3,
    sortable: true,
    tooltip: "Production volume capacity and standard delivery lead times.",
  },
  ownershipProfile: {
    label: "Ownership",
    width: 170,
    filterType: "ownership",
    visible: false,
    priority: 3,
    sortable: false,
    tooltip: "Shareholding distribution: Black, Women, Youth, and Disability ownership.",
  },
  lastUpdated: {
    label: "Last updated",
    width: 130,
    filterType: "date",
    visible: false,
    priority: 4,
    sortable: true,
    tooltip: "When the supplier last updated its profile.",
  },
}

export const DEFAULT_PROCUREMENT_COLUMN_ORDER = Object.keys(PROCUREMENT_COLUMN_DEFS)

export const DEFAULT_PROCUREMENT_VISIBILITY = Object.fromEntries(
  DEFAULT_PROCUREMENT_COLUMN_ORDER.map((k) => [k, PROCUREMENT_COLUMN_DEFS[k].visible !== false])
)

export const DEFAULT_PROCUREMENT_WIDTHS = Object.fromEntries(
  DEFAULT_PROCUREMENT_COLUMN_ORDER.map((k) => [k, PROCUREMENT_COLUMN_DEFS[k].width])
)

export const DEFAULT_PROCUREMENT_PINNED = Object.fromEntries(
  DEFAULT_PROCUREMENT_COLUMN_ORDER.map((k) => [k, null])
)

export const SUPPLIER_KEY = "__supplier__"
export const ACTION_KEY = "__action__"
export const FIXED_WIDTHS = { [SUPPLIER_KEY]: 220, [ACTION_KEY]: 180 }
export const MIN_COLUMN_WIDTH = 84
