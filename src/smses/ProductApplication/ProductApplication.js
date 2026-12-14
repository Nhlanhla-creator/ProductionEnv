"use client"

/* The products and services request. Since 14 Dec 2026 this is one page (ProductRequestForm); this wrapper
   keeps the props every caller already passes, opens the request's matches after "Find matching
   suppliers", and runs the AI match scores in the background without holding the person up. */

import ProductRequestForm from "./ProductRequestForm"
import { fetchAllSuppliers } from "../hooks/useMatches"
import { runAiAnalysisForApplication } from "../MySupplierMatches/supplier-table"
import { auth } from "../../firebaseConfig"

// Must match the constants exported by the supplier matches table (kept as literals to avoid an import cycle).
const SUPPLIER_APPLICATION_FILTER_EVENT = "supplier-application-filter"
const SUPPLIER_MATCH_RANGE_EVENT = "supplier-match-range-filter"
const MATCHES_ROUTE = "/supplier-matches"

const ProductApplication = ({
  onNavigateToMatches,
  onNavigateBack,
  applicationId = null,
  onAnalysisComplete = null,
}) => {
  const openMatches = (id) => {
    // The table may mount after these events fire, so the id also goes in the address for it to read.
    try {
      const url = new URL(window.location.href)
      url.searchParams.set("applicationId", id)
      url.searchParams.delete("matchMin")
      url.searchParams.delete("matchMax")
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`)
    } catch {
      /* the address is a convenience only */
    }
    window.dispatchEvent(new CustomEvent(SUPPLIER_APPLICATION_FILTER_EVENT, { detail: id }))
    window.dispatchEvent(new CustomEvent(SUPPLIER_MATCH_RANGE_EVENT, { detail: [0, 100] }))
    if (typeof onNavigateToMatches === "function") onNavigateToMatches(id, [0, 100])
    else window.location.assign(`${MATCHES_ROUTE}?applicationId=${encodeURIComponent(id)}`)
  }

  const runAi = async (id, stored) => {
    try {
      const suppliers = await fetchAllSuppliers()
      if (!suppliers.length) return
      await runAiAnalysisForApplication({ id, ...stored }, suppliers, { currentUserId: auth.currentUser?.uid })
      if (onAnalysisComplete) onAnalysisComplete(id)
    } catch (err) {
      // The structured matches already show; the AI scores are an extra.
      console.warn("[ProductApplication] AI match scores did not finish:", err?.message || err)
    }
  }

  return (
    <ProductRequestForm
      applicationId={applicationId}
      onNavigateBack={onNavigateBack}
      onFindMatches={openMatches}
      onAnalysis={runAi}
    />
  )
}

export default ProductApplication
