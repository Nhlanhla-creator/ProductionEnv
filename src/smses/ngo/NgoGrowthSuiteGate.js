/* ════════════════════════════════════════════════════════════════════════════
   Growth Suite pages for NGOs (product owner, 23 Dec 2026). The NGO menu already hides the
   Growth Suite items below Growth Suite (NGO) (#127); this closes the pages themselves, so an
   address typed or bookmarked shows what the plan includes instead of the page.

   SMEs are not affected: the gate only acts when the account is an NGO without the plan
   (trial and voucher count, as in the menu). It wraps the routes in App.js and doesn't touch the
   Growth Suite (MOS) pages, which are being reworked for SMEs.
   ════════════════════════════════════════════════════════════════════════ */
import { useNgoAccount } from "./useNgoAccount"
import { PageHero, VisStyle } from "../../opportunities/visuals"
import { INK, TYPE, FONT, KIT_CSS, ui } from "../../design/kit"

const INCLUDES = [
  "Your organisation's health at a glance, from your own figures",
  "Income and fundraising, people, operations and impact in one place",
  "Strategy, actions and board meetings that stay connected",
  "Reports you can share with funders and trustees",
]

export function NgoGrowthSuiteLocked() {
  return (
    <div className="big-kit" style={{ fontFamily: FONT.body, color: INK.body, ...TYPE.body, display: "grid", gap: 20, maxWidth: 960, padding: "24px 24px 40px", boxSizing: "border-box" }}>
      <style>{KIT_CSS}</style><VisStyle />
      <PageHero title="This comes with Growth Suite (NGO)." kind="stage"
        line="Run your organisation in one place, and show funders the evidence behind your work." />
      <div style={{ ...ui.card, display: "grid", gap: 12, padding: 20 }}>
        <strong style={{ color: INK.ink }}>What's included</strong>
        <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
          {INCLUDES.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
          <a href="/billing/subscriptions" style={{ ...ui.primary, textDecoration: "none" }}>See plans and the free trial</a>
          <a href="/growth/improve-big-score" style={{ ...ui.quiet, textDecoration: "none" }}>Improve your BIG Score instead</a>
        </div>
      </div>
    </div>
  )
}

/** Renders the page, or the "comes with Growth Suite (NGO)" page for an NGO without the plan. */
export default function NgoGrowthSuiteGate({ children }) {
  const ngo = useNgoAccount()
  if (ngo.loading) return null
  if (ngo.isNgo && !ngo.growthSuite) return <NgoGrowthSuiteLocked />
  return children
}
