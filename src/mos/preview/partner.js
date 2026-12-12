/**
 * The partner route on the supplier passport: when an SME cannot close a corporate or government gap itself, it
 * can partner (joint venture, consortium or subcontract) with someone who has what is missing.
 * Not every requirement can be covered by a partner. Rules here follow the CIDB regulations (a joint venture's grade
 * is worked out from the members' combined turnover, capital and people, and every member must be registered) and
 * B-BBEE practice for unincorporated joint ventures (one consolidated certificate, each member weighted by its share).
 * A tender's own conditions always win, so each partnership is checked against the tender it is used for.
 * The partner shares items from its own Universal Profile, each one approved by the partner, for the tenders the
 * partnership is set up for; access ends when the last of those tenders closes. Partner evidence never changes the
 * SME's own passport or BIG Score.
 */
import React, { useState } from "react";
import { Handshake, Users, Check, Upload, Send, Info } from "lucide-react";
import { T, Card, Pill, tint, th, td } from "./ui";
import { useSession } from "./setupEdit";

// How a requirement can be met in a partnership. cover: the partner can bring it; combined: worked out for the
// partnership as a whole; each: every party must have its own.
export function partnerRule(name) {
  if (/CIDB/i.test(name)) return ["combined", "The joint venture's grade is worked out from all members' turnover, capital and qualified people. Every member must still be registered with the CIDB."];
  if (/B-BBEE/i.test(name)) return ["combined", "An unincorporated joint venture needs one consolidated certificate, with each member's score weighted by its share of the work."];
  if (/Audited|financial statements|Financial capacity/i.test(name)) return ["combined", "Tenders usually look at the partnership's combined financial capacity, but each member still hands in its own statements."];
  if (/insurance/i.test(name)) return ["combined", "A joint policy, or the lead partner's policy naming the partnership."];
  if (/ISO|references|Past public|track record|Environmental management|Customer references/i.test(name)) return ["cover", "Counts when the partner does the part of the work it relates to."];
  if (/CSD|Tax|COIDA|CIPC|registration|Bank|rates and taxes|declarations|SBD|POPIA|Safety file|Anti-bribery|code of conduct|ESG and sustainability/i.test(name)) return ["each", "Every party must have its own; a partner cannot hold it for you."];
  return ["cover", "Counts when the partner does the part of the work it relates to."];
}
export const RULE_LABEL = { cover: ["Partner can cover", "#2F7A8C", "#E3F0F4"], combined: ["Combined for the partnership", "#5E5A8C", "#ECEBF4"], each: ["Each party needs its own", T.bad, T.badSoft] };

// Sample partners on BIG Marketplace with what they hold.
const PARTNERS = [
  { id: "p1", name: "Mahlangu Civils", onBig: true, holds: ["CIDB grading (construction works only)", "Past public-sector work and references", "Audited financial statements, 3 years"], note: "CIDB 6CE PE; four municipal roads contracts", match: 92 },
  { id: "p2", name: "Thuthuka Mining Services", onBig: true, holds: ["ISO 45001 safety management", "ISO 9001 quality management", "Customer references"], note: "ISO 45001 and 9001 certified; three major-mine references", match: 88 },
  { id: "p3", name: "Nkomati Earthworks", onBig: false, holds: ["CIDB grading (construction works only)"], note: "CIDB 5CE; not on BIG yet", match: 74 },
];
const TYPES = [["jv", "Joint venture", "Both parties sign the contract and share the work and the risk"], ["consortium", "Consortium", "Several companies bid together, each doing its own part"], ["sub_we_lead", "Subcontract: we lead", "We hold the contract; the partner does part of the work"], ["sub_they_lead", "Subcontract: they lead", "The partner holds the contract; we do part of the work"]];
const TENDERS = [["NDM/2027/04", "Gravel access road, Nkangala District Municipality", "29 Jan 2027"], ["DM-2027-11", "Stormwater upgrade, Emalahleni", "18 Mar 2027"], ["SANRAL-2027-07", "Road maintenance, N4 section", "30 Apr 2027"]];
const RETURNABLES = { jv: ["Signed joint venture agreement with each member's share of the work", "Joint venture disclosure form", "Resolution naming the lead partner and who signs", "Consolidated B-BBEE certificate for the joint venture", "Each member's CSD report and tax compliance PIN"], consortium: ["Signed consortium agreement", "Each member's CSD report and tax compliance PIN", "Who leads and signs for the consortium"], sub_we_lead: ["Signed subcontract agreement", "The subcontractor's CSD report, tax PIN and COIDA letter", "The share of the work being subcontracted, declared in the bid"], sub_they_lead: ["Our signed subcontract with the main contractor", "Our CSD report, tax PIN and COIDA letter for their bid"] };

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };

/** Guidance: what a partnership can and cannot close. */
export function PartnerGuidance({ rows }) {
  const groups = ["cover", "combined", "each"].map((k) => [k, rows.filter((r) => partnerRule(r[0])[0] === k)]);
  return (
    <Card title="Partnering to close gaps: what it can and cannot cover" aside="Guidance; the tender's own conditions always win">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 10 }}>
        {groups.map(([k, list]) => { const [label, fg, bg] = RULE_LABEL[k]; return (
          <div key={k} style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${fg}`, borderRadius: 12, padding: 12, background: bg }}>
            <strong style={{ color: fg, fontSize: 14 }}>{label}</strong>
            <div style={{ fontSize: 12, color: T.body, margin: "4px 0 8px" }}>{k === "cover" ? "The partner brings it, as long as the partner does that part of the work." : k === "combined" ? "Worked out for the partnership as a whole; each member still needs its own registration." : "A partner cannot hold these for you. Close them yourselves before bidding."}</div>
            {list.map((r) => <div key={r[0]} style={{ fontSize: 12, color: T.ink, padding: "2px 0" }}>• {r[0]}</div>)}
          </div>
        ); })}
      </div>
      <div style={{ display: "grid", gap: 4, fontSize: 12, color: T.body, marginTop: 10 }}>
        <span><Info size={12} aria-hidden="true" /> A partner's evidence counts only for the tenders the partnership is set up for. It never changes your own passport or BIG Score.</span>
        <span><Info size={12} aria-hidden="true" /> The partner must really do its share of the work. A partner used only for its certificate or ownership is fronting, which the B-BBEE Commission investigates.</span>
        <span><Info size={12} aria-hidden="true" /> CIDB: every member must be registered, and the joint venture's grade comes from the members' combined turnover, capital and qualified people. B-BBEE: an unincorporated joint venture needs a consolidated certificate weighted by each member's share.</span>
      </div>
    </Card>
  );
}

/** The partner route for one set of gaps: type, partner, items shared, which tenders, and the combined result. */
export function PartnerRoute({ rows, gaps, onClose }) {
  const [p, setP] = useSession("passport:partnership", { type: "jv", partner: null, items: {}, tenders: [TENDERS[0][0]], posted: false, uploads: {} });
  const [pick, setPick] = useState(null);
  const coverable = gaps.filter((g) => partnerRule(g)[0] !== "each");
  const notCoverable = gaps.filter((g) => partnerRule(g)[0] === "each");
  const partner = PARTNERS.find((x) => x.id === p.partner);
  const suggestions = PARTNERS.map((x) => ({ ...x, covers: coverable.filter((g) => x.holds.includes(g)) })).filter((x) => x.covers.length).sort((a, b) => b.covers.length - a.covers.length || b.match - a.match);
  const set = (patch) => setP({ ...p, ...patch });
  const lastClose = TENDERS.filter((t) => p.tenders.includes(t[0])).map((t) => t[2]).slice(-1)[0];
  const covered = (g) => partner && partner.holds.includes(g) && (p.items[g] === "shared" || p.uploads[g]);
  const stillOpen = gaps.filter((g) => !covered(g));
  return (
    <Card title="Close gaps with a partner" aside={<button onClick={onClose} style={btn}>Close</button>} accent="#2F7A8C">
      <div style={{ display: "grid", gap: 14 }}>
        {notCoverable.length > 0 && <div style={{ fontSize: 13, background: T.badSoft, borderRadius: 10, padding: "8px 10px", color: T.ink }}><strong>Close these yourselves first:</strong> {notCoverable.join("; ")}. Each party needs its own.</div>}
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>1. How you will partner</div>
          <div role="radiogroup" aria-label="Kind of partnership" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
            {TYPES.map(([id, l, d]) => <button key={id} role="radio" aria-checked={p.type === id} onClick={() => set({ type: id })} style={{ all: "unset", cursor: "pointer", border: `2px solid ${p.type === id ? "#2F7A8C" : T.line}`, borderRadius: 10, padding: 10, background: p.type === id ? "#E3F0F4" : "#fff" }}><strong style={{ fontSize: 13, color: T.ink }}>{l}</strong><div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{d}</div></button>)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>2. Find a partner who has what is missing</div>
          {suggestions.map((x) => (
            <div key={x.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.line}`, flexWrap: "wrap", fontSize: 13 }}>
              <span><strong style={{ color: T.ink }}>{x.name}</strong> <span style={{ color: T.muted }}>· {x.match}% match · {x.note}</span><div style={{ fontSize: 12, color: T.body }}>Covers: {x.covers.join("; ")}{x.onBig ? "" : " · not on BIG yet"}</div></span>
              {p.partner === x.id ? <Pill color={T.good} bg={T.goodSoft}>Chosen partner</Pill> : <button onClick={() => set({ partner: x.id, items: {}, uploads: {} })} style={dark}><Handshake size={13} aria-hidden="true" /> Choose</button>}
            </div>
          ))}
          <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {p.posted ? <Pill color={T.good} bg={T.goodSoft}>Posted in My Requests: Partner for a tender</Pill> : <button onClick={() => set({ posted: true })} style={btn}><Users size={13} aria-hidden="true" /> Post "Partner for a tender" in My Requests</button>}
            <span style={{ fontSize: 12, color: T.muted }}>Matches come back to My Requests, like other requests.</span>
          </div>
        </div>
        {partner && (
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>3. Bring in {partner.name}'s evidence</div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Gap", "How it counts", "From the partner", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
              <tbody>{coverable.map((g) => { const has = partner.holds.includes(g); const [k] = partnerRule(g); const st = p.items[g]; return (
                <tr key={g}>
                  <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{g}</td>
                  <td style={td}><Pill color={RULE_LABEL[k][1]} bg={RULE_LABEL[k][2]}>{RULE_LABEL[k][0]}</Pill></td>
                  <td style={{ ...td, fontSize: 12 }}>{!has ? <span style={{ color: T.muted }}>{partner.name} does not hold this</span> : partner.onBig ? (st === "shared" ? <span style={{ color: T.good, fontWeight: 700 }}>Shared from their Universal Profile</span> : st === "requested" ? <span style={{ color: T.warn, fontWeight: 700 }}>Waiting for {partner.name} to approve</span> : "On their Universal Profile") : p.uploads[g] ? <span style={{ color: T.warn, fontWeight: 700 }}>Uploaded as a partner document, not checked yet</span> : "Not on BIG: invite them, or upload their document"}</td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{has && (partner.onBig
                    ? (!st ? <button onClick={() => set({ items: { ...p.items, [g]: "requested" } })} style={btn}><Send size={12} aria-hidden="true" /> Ask to share</button> : st === "requested" ? <button onClick={() => set({ items: { ...p.items, [g]: "shared" } })} style={btn} title="In the preview you can play the partner's approval">Approve (as partner)</button> : <Check size={16} color={T.good} aria-label="Shared" />)
                    : (!p.uploads[g] ? <span style={{ display: "flex", gap: 4 }}><button onClick={() => setPick(g)} style={btn}><Upload size={12} aria-hidden="true" /> Upload</button><button onClick={() => set({ posted: true })} style={btn}>Invite to BIG</button></span> : <Check size={16} color={T.warn} aria-label="Uploaded" />))}
                    {pick === g && <input type="file" aria-label={`Upload ${partner.name}'s document for ${g}`} onChange={(e) => { if (e.target.files[0]) { set({ uploads: { ...p.uploads, [g]: e.target.files[0].name } }); setPick(null); } }} style={{ display: "block", marginTop: 4, fontSize: 11 }} />}</td>
                </tr>
              ); })}</tbody>
            </table>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>The partner approves each item separately. Uploaded partner documents go through the same checks as your own, marked as partner documents.</div>
          </div>
        )}
        {partner && (
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>4. Which tenders this partnership is for</div>
            {TENDERS.map(([id, title, closes]) => (
              <label key={id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, padding: "3px 0" }}>
                <input type="checkbox" checked={p.tenders.includes(id)} onChange={(e) => set({ tenders: e.target.checked ? [...p.tenders, id] : p.tenders.filter((x) => x !== id) })} />
                <span><strong style={{ color: T.ink }}>{id}</strong> {title} <span style={{ color: T.muted }}>· closes {closes}</span></span>
              </label>
            ))}
            <div style={{ fontSize: 12, color: T.body, marginTop: 4 }}>{p.tenders.length ? `Shared items can be used for ${p.tenders.length} tender${p.tenders.length === 1 ? "" : "s"}. Access ends when the last one closes (${lastClose}), unless both sides add another tender.` : "Choose at least one tender."}</div>
          </div>
        )}
        {partner && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
            <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, background: tint("#2F7A8C", "0D") }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>Combined passport for {p.tenders.length === 1 ? p.tenders[0] : "these tenders"}</div>
              {gaps.map((g) => <div key={g} style={{ fontSize: 12, padding: "2px 0", color: covered(g) ? T.good : T.bad, fontWeight: 600 }}>{covered(g) ? "✓" : "✗"} {g}{covered(g) ? ` (from ${partner.name})` : partnerRule(g)[0] === "each" ? " (yours to close)" : ""}</div>)}
              <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{stillOpen.length ? `${stillOpen.length} still open.` : "No gaps left for these tenders."} Your own passport and BIG Score do not change.</div>
            </div>
            <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>Added to the returnables</div>
              {RETURNABLES[p.type].map((x) => <div key={x} style={{ fontSize: 12, color: T.ink, padding: "2px 0" }}>• {x}</div>)}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

/** Used by the tender check: what a chosen partner covers. */
export function usePartnerCover() {
  const [p] = useSession("passport:partnership", { type: "jv", partner: null, items: {}, tenders: [TENDERS[0][0]], posted: false, uploads: {} });
  const partner = PARTNERS.find((x) => x.id === p.partner);
  return { partner, covers: (name, tenderId) => !!(partner && p.tenders.includes(tenderId) && partner.holds.some((h) => h.split(" (")[0].toLowerCase().includes(name.split(" ")[0].toLowerCase())) && Object.entries({ ...p.items, ...Object.fromEntries(Object.keys(p.uploads).map((k) => [k, "shared"])) }).some(([g, st]) => st === "shared" && g.split(" ")[0].toLowerCase() === name.split(" ")[0].toLowerCase())) };
}
