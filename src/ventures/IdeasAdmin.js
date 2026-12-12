/**
 * BIG Ideas admin (/admin/ideas): intake, public listings, the case register (gates 0 to 7), the localisation
 * matrix and the board report. Released founder searches hand over to BIG Ventures (/admin/ventures).
 */
import React, { useState } from "react";
import { Intake, Listings, Register, Localisation, Board } from "./casesAdmin";
import { useIdeas } from "./ideas";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", shale: "#4E342E" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };

export default function IdeasAdmin() {
  const [tab, setTab] = useState("intake");
  const [openId, setOpenId] = useState(null);
  const [ideas] = useIdeas();
  const goCase = (id) => { setTab("cases"); setOpenId(id); };
  const waiting = ideas.filter((x) => ["received", "question"].includes(x.status)).length;
  const listings = ideas.filter((x) => ["requested", "revision"].includes(x.teaser?.state)).length;
  return (
    <div style={{ padding: 24, display: "grid", gap: 14, maxWidth: 1300 }}>
      <div><h1 style={{ margin: 0, fontSize: 26, color: C.ink }}>BIG Ideas</h1><p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>From an idea or a demand signal to a released package. Every decision has a named reviewer, a reason, a spending limit and a review date. Released founder searches continue in <a href="/admin/ventures">BIG Ventures</a>.</p></div>
      <div role="tablist" aria-label="BIG Ideas admin" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["intake", `Intake (${waiting})`], ["listings", `Public listings (${listings})`], ["cases", "Cases and gates"], ["matrix", "Localisation matrix"], ["board", "Board report"]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={tab === k ? dark : btn}>{l}</button>)}
      </div>
      {tab === "intake" && <Intake goCase={goCase} />}
      {tab === "listings" && <Listings />}
      {tab === "cases" && <Register openId={openId} setOpenId={setOpenId} />}
      {tab === "matrix" && <Localisation goCase={goCase} />}
      {tab === "board" && <Board />}
    </div>
  );
}
