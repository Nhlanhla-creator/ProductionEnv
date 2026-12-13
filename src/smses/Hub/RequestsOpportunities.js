/**
 * My Requests and My Opportunities.
 *
 * My Requests: what the business is looking for (products and services, advisors and board members, interns).
 * My Opportunities: what the business applies or bids for (customers, tenders, funding, support programmes).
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
import OpportunityMatchesPage from "../MyOpportunityMatches/opportunity-matches"
import SupportProgramMatchesPage from "../MyAccelatorMatches/accelearator-matches"
import OpportunityHub from "../../opportunities/OpportunityHub"
import VenturesPage from "../../ventures/VenturesPage"

const BROWN = "#5D4037"

// The page gives one 24px gutter between the sidebar and everything on it. The lists and match tables inside
// the tab panel were built to stand alone and each pad themselves differently (0, 14 or 22px), so their own side
// padding is removed here.
const GUTTER_CSS = `
.big-tabpanel > * { padding-left: 0 !important; padding-right: 0 !important; margin-left: 0 !important; margin-right: 0 !important; max-width: 100%; box-sizing: border-box; }
.big-tabpanel { min-width: 0; }
`

function TabbedPage({ title, intro, tabs }) {
  const [params, setParams] = useSearchParams()
  const active = tabs.some((t) => t.id === params.get("tab")) ? params.get("tab") : tabs[0].id
  const pick = (id) => {
    const next = new URLSearchParams(params)
    if (id === tabs[0].id) next.delete("tab")
    else next.set("tab", id)
    setParams(next)
  }
  const tab = tabs.find((t) => t.id === active)
  return (
    <div className="big-tabbed-page" style={{ padding: "20px 24px 32px", boxSizing: "border-box", maxWidth: "100%", minWidth: 0 }}>
      <style>{GUTTER_CSS}</style>
      <div style={{ margin: "0 0 12px" }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: "#3E2723", margin: 0 }}>{title}</h1>
        {intro && <p style={{ fontSize: 14, color: "#616161", margin: "4px 0 0" }}>{intro}</p>}
      </div>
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
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer",
                color: t.id === active ? BROWN : "#757575",
                borderBottom: t.id === active ? `3px solid ${BROWN}` : "3px solid transparent",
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
export function RequestProductsServices() {
  return (
    <TabbedPage
      title="Products and services"
      intro="What you want to buy. Each request is matched with suppliers on BIG Marketplace; Growth Suite companies see the same requests in Supply."
      tabs={[
        { id: "requests", label: "My requests", render: (pick) => <ProductApplicationManager embedded onNavigateToMatches={() => pick("suppliers")} /> },
        { id: "suppliers", label: "Supplier matches", render: () => <SupplierMatchesPage /> },
      ]}
    />
  )
}

export function RequestAdvisors() {
  return (
    <TabbedPage
      title="Advisors and board members"
      intro="The advisors, mentors and board members you are looking for, and who matches."
      tabs={[
        { id: "requests", label: "My requests", render: () => <AdvisorApplicationManager /> },
        { id: "matches", label: "Advisor matches", render: () => <SMSEAdvisorMatchesPage /> },
      ]}
    />
  )
}

export function RequestInterns() {
  return (
    <TabbedPage
      title="Interns"
      intro="The internships you are offering, and the interns who match."
      tabs={[
        { id: "requests", label: "My requests", render: () => <InternApplicationManager /> },
        { id: "matches", label: "Intern matches", render: () => <InternMatchesPage /> },
      ]}
    />
  )
}

// ─── My Opportunities ─────────────────────────────────────────────────────────
export function OpportunityCustomers() {
  return (
    <TabbedPage
      title="Customers"
      intro="Businesses on BIG Marketplace whose requests match what you offer."
      tabs={[{ id: "matches", label: "Customer matches", render: () => <CustomerMatchesPage /> }]}
    />
  )
}

export function OpportunityTenders() {
  return (
    <TabbedPage
      title="Tenders"
      intro="Public and private tenders that fit what you do, with their closing dates."
      tabs={[
        { id: "tenders", label: "BIG BIDS: matched tenders", render: () => <OpportunityHub types={["tender"]} liveFeed intro="Government, SOE and corporate tenders, including tenders posted by corporates on BIG. Each one shows how well it fits you and whether you hold its returnables." /> },
        { id: "search", label: "eTenders search", render: () => <OpportunityMatchesPage /> },
      ]}
    />
  )
}

export function OpportunityFunding() {
  return (
    <TabbedPage
      title="Funding"
      intro="Your funding applications, and the funders who match them."
      tabs={[
        { id: "applications", label: "My funding applications", render: () => <FundingApplicationManager /> },
        { id: "matches", label: "Funder matches", render: () => <FundingMatchesPage /> },
        { id: "calls", label: "Open calls", render: () => <OpportunityHub types={["funding"]} intro="BIG RADAR: funding calls, grants and competitions from funders, DFIs and corporates, matched to your business." /> },
      ]}
    />
  )
}

export function OpportunitySupport() {
  return (
    <TabbedPage
      title="Support programmes"
      intro="Accelerators, incubators and enterprise development programmes that match your business."
      tabs={[
        { id: "matches", label: "Programme matches", render: () => <SupportProgramMatchesPage /> },
        { id: "calls", label: "Open calls", render: () => <OpportunityHub types={["programme", "training"]} intro="BIG RADAR: accelerator, supplier development and training intakes that are open now." /> },
      ]}
    />
  )
}

export function OpportunityVentures() {
  return (
    <TabbedPage
      title="BIG Ventures"
      intro="Lead a business BIG has researched and built. Exploring, checking your fit and your founder profile are free; applying needs any paid BIG plan, with no application fee."
      tabs={[{ id: "ventures", label: "BIG Ventures", render: () => <VenturesPage /> }]}
    />
  )
}

export function OpportunityEvents() {
  return (
    <TabbedPage
      title="Events"
      intro="BIG RADAR: supplier open days, procurement briefings, webinars and networking events. Save one to put it in My Calendar."
      tabs={[{ id: "events", label: "Events for you", render: () => <OpportunityHub types={["event"]} /> }]}
    />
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
