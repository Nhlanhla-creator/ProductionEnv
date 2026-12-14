/**
 * Venture studio (/admin/ideas): portfolio, review inbox, case register (gates G0 to G8), jobs, BIG Ideas intake,
 * public listings, the localisation
 * matrix and the board report. Released founder searches hand over to BIG Ventures (/admin/ventures).
 */
import React, { useState } from "react";
import { Intake, Listings, Register, Localisation, Board } from "./casesAdmin";
import { Portfolio, ReviewInbox, JobMonitor } from "./studio";
import { useIdeas } from "./ideas";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", shale: "#4E342E" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };

export default function IdeasAdmin() {
  const [tab, setTab] = useState("portfolio");
  const [openId, setOpenId] = useState(null);
  const [ideas] = useIdeas();
  const goCase = (id) => { setTab("cases"); setOpenId(id); };
  const waiting = ideas.filter((x) => ["received", "question"].includes(x.status)).length;
  const listings = ideas.filter((x) => ["requested", "revision"].includes(x.teaser?.state)).length;
  return (
    <div style={{ padding: 24, display: "grid", gap: 14, maxWidth: 1300 }}>
      <div><h1 style={{ margin: 0, fontSize: 26, color: C.ink }}>Venture studio</h1><p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>From an idea or a demand signal to a released, founder-ready package, through nine gates. Every decision has a named person, a reason, a budget and a review date; nothing publishes, appoints or spends on its own. Released ventures continue in <a href="/admin/ventures">BIG Ventures</a>.</p></div>
      <div role="tablist" aria-label="Venture studio" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["portfolio", "Portfolio"], ["inbox", "Review inbox"], ["cases", "Cases and gates"], ["intake", `BIG Ideas intake (${waiting})`], ["listings", `Public listings (${listings})`], ["jobs", "Jobs"], ["matrix", "Localisation matrix"], ["board", "Board report"]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={tab === k ? dark : btn}>{l}</button>)}
      </div>
      {tab === "portfolio" && <Portfolio goCase={goCase} />}
      {tab === "inbox" && <ReviewInbox goCase={goCase} />}
      {tab === "jobs" && <JobMonitor goCase={goCase} />}
      {tab === "intake" && <Intake goCase={goCase} />}
      {tab === "listings" && <Listings />}
      {tab === "cases" && <Register openId={openId} setOpenId={setOpenId} />}
      {tab === "matrix" && <Localisation goCase={goCase} />}
      {tab === "board" && <Board />}
    </div>
  );
}
