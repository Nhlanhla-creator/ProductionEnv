"use client"
/* Improve Your BIG Score (/growth/improve-big-score and /growth/shop).
   Rebuilt 14 Dec 2026: one tab row, v1.1 prices, bundles, free capital templates. The services and
   templates live in ImproveShop.js; "My purchases" is unchanged. The old tab files (compliance-tab,
   legitimacy-tab, fundability-tab, governance-tab) are no longer used here.
   NGOs get their own version (ngo/NgoImprove.js, QA NGO-03, 23 Dec 2026): gaps from the donor-readiness
   score and the catalogue services that fit an NGO. SMEs are unchanged. */
import { useState } from "react"
import { ShoppingBag, Wrench } from "lucide-react"
import MyToolsPage from "./my-tools"
import ImproveShop from "./ImproveShop"
import NgoImprove from "../ngo/NgoImprove"
import { useNgoAccount } from "../ngo/useNgoAccount"

const ShopToolsPage = () => {
  const [view, setView] = useState("shop")
  const ngo = useNgoAccount()
  const tab = (id, label, Icon) => (
    <button key={id} type="button" onClick={() => setView(id)} aria-pressed={view === id}
      style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, padding: "0 16px", border: "none", borderRadius: 10, cursor: "pointer", fontWeight: 600, fontSize: 14.5, fontFamily: "Inter, system-ui, sans-serif", background: view === id ? "#372C27" : "#FFFFFF", color: view === id ? "#FFFFFF" : "#424242" }}>
      <Icon size={18} aria-hidden="true" /> {label}
    </button>
  )
  return (
    <div style={{ padding: "20px 24px 32px", boxSizing: "border-box", fontFamily: "Inter, system-ui, sans-serif", background: "#F6F5F2", minHeight: "100vh" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <div style={{ display: "inline-flex", gap: 6, background: "#FFFFFF", border: "1px solid #E4E4E4", borderRadius: 12, padding: 4 }}>
          {tab("shop", "Services and templates", Wrench)}
          {tab("purchases", "My purchases", ShoppingBag)}
        </div>
      </div>
      {view === "purchases" ? <MyToolsPage /> : ngo.loading ? null : ngo.isNgo ? <NgoImprove /> : <ImproveShop />}
    </div>
  )
}

export default ShopToolsPage
