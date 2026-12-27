/**
 * My Requests and My Opportunities.
 *
 * My Requests: what the business is looking for (products and services, advisors and board members, interns).
 * My Opportunities: what the ecosystem offers the business, matched to it (BIG Marketplace Requests, tenders,
 * funding, support programmes, BIG Ventures and events).
 *
 * Each request or opportunity type is one page. Its match list is a tab on that page rather than a separate
 * menu item. The tab is kept in the URL as ?tab=, alongside any other query (for example ?applicationId=), so
 * links from older pages still land on the right list.
 */
import { useSearchParams, useLocation, Navigate } from "react-router-dom"
import ProductApplicationManager from "../ProductApplication/ProductApplicationManager"
import AdvisorApplicationManager from "../AdvisorApplication/AdvisorApplicationManager"
import InternApplicationManager from "../InternApplication/InternApplicationManager"
import FundingApplicationManager from "../FundingApplication/FundingApplicationManager"
import SupplierMatchesPage from "../MySupplierMatches/supplier-matches"
import SMSEAdvisorMatchesPage from "../MyAdvisorMatches/advisor-matches"
import InternMatchesPage from "../MyInternMatch/match"
import FundingMatchesPage from "../MyFunderMatches/funders-matches"
import CustomerMatchesPage from "../MyCustomerMatches/customer-matches"
import SupportProgramMatchesPage from "../MyAccelatorMatches/accelearator-matches"
import OpportunityHub from "../../opportunities/OpportunityHub"
import BidsPage from "../../opportunities/bids/BidsPage"
import EventsPage from "../../opportunities/events/EventsPage"
import VenturesPage from "../../ventures/VenturesPage"
import { PageHero, VisStyle } from "../../opportunities/visuals"
import MyActivity from "./MyActivity"
import { useNgoAccount } from "../ngo/useNgoAccount"
import { FundingRequestsList, AllFunderMatches } from "../../funding/sme/FundingPages"

const COPPER = "#754A2D" // kit Old Copper: the active tab underline

// The page gives one 24px gutter between the sidebar and everything on it. The lists and match tables inside
// the tab panel were built to stand alone and each pad themselves differently (0, 14 or 22px), so their own side
// padding is removed here.
const GUTTER_CSS = `
.big-tabpanel > * { padding-left: 0 !important; padding-right: 0 !important; margin-left: 0 !important; margin-right: 0 !important; max-width: 100%; box-sizing: border-box; }
.big-tabpanel { min-width: 0; }
`

function TabbedPage({ title, intro, tabs, hero, activity }) {
  const [params, setParams] = useSearchParams()
  const active = tabs.some((t) => t.id === params.get("tab")) ? params.get("tab") : tabs[0].id
  // `fresh` drops the rest of the query: after a new request is sent, an older request's filter must not stay on.
  const pick = (id, { fresh = false } = {}) => {
    const next = new URLSearchParams(fresh ? "" : params)
    if (id === tabs[0].id) next.delete("tab")
    else next.set("tab", id)
    setParams(next)
  }
  const tab = tabs.find((t) => t.id === active)
  return (
    <div className="big-tabbed-page" style={{ padding: "20px 24px 32px", boxSizing: "border-box", maxWidth: "100%", minWidth: 0 }}>
      <style>{GUTTER_CSS}</style>
      {hero ? (
        <div style={{ margin: "0 0 16px", fontFamily: "'Inter', system-ui, sans-serif" }}><VisStyle /><PageHero title={title} line={intro} kind={hero} /></div>
      ) : (
        <div style={{ margin: "0 0 12px" }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: "#1C1C1C", margin: 0 }}>{title}</h1>
          {intro && <p style={{ fontSize: 14, color: "#616161", margin: "4px 0 0" }}>{intro}</p>}
        </div>
      )}
      {activity && <MyActivity current={activity} />}
      {tabs.length > 1 && (
        <div role="tablist" aria-label={title} style={{ display: "flex", gap: 6, borderBottom: "1px solid #E4E4E4", marginBottom: 16, flexWrap: "wrap" }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === active}
              onClick={() => pick(t.id)}
              style={{
                border: "none",
                background: "none",
                padding: "10px 14px",
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                color: t.id === active ? "#1C1C1C" : "#6B6B6B",
                borderBottom: t.id === active ? `3px solid ${COPPER}` : "3px solid transparent",
                fontFamily: "inherit",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <div role="tabpanel" className="big-tabpanel">{tab.render(pick)}</div>
    </div>
  )
}

// ─── My Requests ──────────────────────────────────────────────────────────────
export function RequestFunding() {
  // NGO words (QA NGO-12, 23 Dec 2026); SMEs unchanged.
  const { isNgo } = useNgoAccount()
  return (
    <TabbedPage
      title={isNgo ? "Grants and donors" : "Funding"}
      intro={isNgo ? "What your organisation needs to raise from grants, donors and CSI. Each request is matched to funders in My Opportunities." : "What your organisation's needs to raise. Each request is matched to funders in My Opportunities."}
      tabs={[
        { id: "requests", label: "My funding requests", render: () => <FundingRequestsList /> },
        // The old profile-based form, kept until its applications are moved into funding requests.
        { id: "earlier", label: "Earlier applications", render: () => <FundingApplicationManager /> },
      ]}
    />
  )
}

export function RequestProductsServices() {
  return (
    <TabbedPage
      title="Products and services"
      activity="products"
      intro="What you want to buy. Each request is matched with suppliers on BIG Marketplace; Growth Suite companies see the same requests in Supply."
      tabs={[
        { id: "requests", label: "My requests", render: (pick) => <ProductApplicationManager embedded onNavigateToMatches={() => pick("suppliers")} /> },
        { id: "suppliers", label: "Supplier matches", render: () => <SupplierMatchesPage /> },
      ]}
    />
  )
}

export function RequestAdvisors() {
  const { isNgo } = useNgoAccount()
  return (
    <TabbedPage
      title={isNgo ? "Advisors and trustees" : "Advisors and board members"}
      activity="advisors"
      intro={isNgo ? "The advisors, mentors and trustees you are looking for, and who matches." : "The advisors, mentors and board members you are looking for, and who matches."}
      tabs={[
        { id: "requests", label: "My requests", render: (pick) => <AdvisorApplicationManager onNavigateToMatches={() => pick("matches", { fresh: true })} /> },
        { id: "matches", label: "Advisor matches", render: () => <SMSEAdvisorMatchesPage /> },
      ]}
    />
  )
}

export function RequestInterns() {
  return (
    <TabbedPage
      title="Interns"
      activity="interns"
      intro="The internships you are offering, and the interns who match."
      tabs={[
        { id: "requests", label: "My requests", render: (pick) => <InternApplicationManager onNavigateToMatches={() => pick("matches", { fresh: true })} /> },
        { id: "matches", label: "Intern matches", render: () => <InternMatchesPage /> },
      ]}
    />
  )
}

// ─── My Opportunities ─────────────────────────────────────────────────────────
export function OpportunityCustomers() {
  return (
    <TabbedPage
      title="BIG Marketplace Requests"
      intro="Discover SMEs/NGOs looking for the products and services your company offers."
      hero="customers"
      tabs={[{ id: "matches", label: "Matched requests", render: () => <CustomerMatchesPage /> }]}
    />
  )
}

export function OpportunityTenders() {
  // BIG BIDS has its own headings and navigation (For you, Explore, My bids), so it sits in the page gutter
  // without the shared title and tabs. The old eTenders search tab is folded into Explore (agreed 13 Dec 2026).
  return (
    <div className="big-tabbed-page" style={{ padding: "20px 24px 32px", boxSizing: "border-box", maxWidth: "100%", minWidth: 0 }}>
      <BidsPage />
    </div>
  )
}

export function OpportunityFunding() {
  const { isNgo } = useNgoAccount()
  return (
    <TabbedPage
      title={isNgo ? "Find grants, donors and CSI funding." : "Find the capital to grow."}
      intro={isNgo ? "Funders matched to your grant requests, and open funding calls." : "Funders matched to your funding requests, with your BIG Score as each funder weighs it, and open calls."}
      hero="finance"
      tabs={[
        // Funding redesign (14 Dec 2026): requests moved to My Requests > Funding. Until the new matching is
        // connected, the current funder matching stays as its own tab so nothing live is lost.
        { id: "matches", label: "Funder matches", render: () => <AllFunderMatches /> },
        { id: "current", label: "Current matching", render: () => <FundingMatchesPage /> },
        { id: "calls", label: "Open calls", render: () => <OpportunityHub types={["funding"]} intro="BIG RADAR: funding calls, grants and competitions from funders, DFIs and corporates, matched to your organisation." /> },
      ]}
    />
  )
}

export function OpportunitySupport() {
  const { isNgo } = useNgoAccount()
  return (
    <TabbedPage
      title="Get the support to grow."
      intro={isNgo ? "Capacity-building, incubation and development programmes that match your organisation." : "Accelerators, incubators and supplier development programmes that match your organisation."}
      hero="growth"
      tabs={[
        { id: "matches", label: "Programme matches", render: () => <SupportProgramMatchesPage /> },
        { id: "calls", label: "Open calls", render: () => <OpportunityHub types={["programme", "training"]} intro="BIG RADAR: accelerator, supplier development and training intakes that are open now." /> },
      ]}
    />
  )
}

export function OpportunityVentures() {
  // BIG Ventures has its own hero and tabs, so it sits in the page gutter like BIG BIDS and Events.
  return (
    <div className="big-tabbed-page" style={{ padding: "20px 24px 32px", boxSizing: "border-box", maxWidth: "100%", minWidth: 0 }}>
      <VenturesPage />
    </div>
  )
}

export function OpportunityEvents() {
  // BIG Events has its own headings and navigation (For you, Explore, My events), like BIG BIDS (approved 13 Dec 2026).
  return (
    <div className="big-tabbed-page" style={{ padding: "20px 24px 32px", boxSizing: "border-box", maxWidth: "100%", minWidth: 0 }}>
      <EventsPage />
    </div>
  )
}

/** Sends an old link to its new page, keeping its query string and state, and opening the right tab. */
export function MovedTo({ to, tab }) {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  if (tab && !params.get("tab")) params.set("tab", tab)
  const search = params.toString()
  return <Navigate to={`${to}${search ? `?${search}` : ""}`} replace state={location.state} />
}
