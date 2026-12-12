/**
 * My Documents in three layers.
 *  1. BIG Score pre-vetting: the documents the BIG Score uses, by pillar. Every SME, every plan.
 *  2. Opportunity packs: funding, corporate supply chain, government tenders and selling to SMEs on BIG.
 *     A pack opens for the SMEs who chose that opportunity (onboarding interests or primary objective);
 *     the others sit under "Not needed yet". Plans decide what an SME can do with an opportunity, not which
 *     documents it can prepare.
 *  3. Growth Suite documents: contracts and the other files the MOS runs on. Only for SMEs who chose Growth
 *     Suite and are on Standard or Premium. Sample records until the backend round stores them.
 * A document is stored once and shows in every layer and pack that uses it, with one status and one expiry.
 */
import React, { useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";
import { BIG_SCORE_DOCUMENT_CATEGORIES } from "../../utils/smeObjectiveView";
import { planLabel } from "../../config/subscriptionsConfig";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", line: "#D7CCC8", cream: "#F5F2F0", shale: "#4E342E", good: "#2E7D32", goodSoft: "#E8F5E9", warn: "#B26A00", warnSoft: "#FFF4E0", bad: "#B23B2E", badSoft: "#FBE9E7" };

// Layer 2 packs. Each document says why the pack needs it.
export const PACKS = [
  {
    id: "funding", title: "Funding", for: "Funders and lenders assessing an application",
    docs: [
      ["Financial Statements", "Last three years, audited or reviewed"], ["Management Accounts", "Year to date, not older than three months"], ["Cash Flow Forecast", "Twelve months ahead"],
      ["5 Year Budget", "Shows how the funding is repaid"], ["Business Plan", "Use of funds and the growth case"], ["Pitch Deck", "For equity and impact investors"],
      ["Debtors Age Analysis", "For invoice discounting and working capital"], ["Asset Register", "For asset finance and security"], ["Equipment Quotes", "For asset finance: what is being bought"],
      ["Loan Agreements", "Existing debt and its terms"], ["Guarantee/Collateral", "Security offered"], ["Bank Details Confirmation Letter", "Where funds are paid"],
      ["IDs of Directors & Shareholders", "Know-your-customer checks"], ["Share Register", "Who owns the business"], ["Tax Clearance Certificate", "Tax compliance status"], ["B-BBEE Certificate", "For development funders and ESD funds"],
    ],
  },
  {
    id: "corporate", title: "Corporate supply chain", for: "Corporate buyers vetting a supplier: your supplier passport",
    docs: [
      ["Company Registration Certificate", "Vendor registration"], ["Tax Clearance Certificate", "Vendor registration"], ["Bank Details Confirmation Letter", "Vendor registration"], ["B-BBEE Certificate", "Preferential procurement"],
      ["COIDA Letter of Good Standing", "Safety and people"], ["Health & Safety Policy", "Safety and people"], ["Safety File", "Work on a mine or construction site"], ["Public Liability Insurance", "Insurance"],
      ["Financial Statements", "Financial stability for larger contracts"], ["ISO Certificates", "Preferred supplier to a major: ISO 9001, 45001, 14001"], ["Environmental Management Plan", "Mining and environmental requirements"],
      ["Privacy & Data Protection Policy", "POPIA"], ["Conflict of Interest Policy", "Governance"], ["Employee Code of Conduct", "Anti-bribery and conduct"], ["Client References & Support Letters", "Track record"], ["Industry Accreditations", "Sector registrations"],
    ],
  },
  {
    id: "government", title: "Government tenders", for: "Organs of state checking a bid pack",
    docs: [
      ["CSD Registration Report", "Central Supplier Database"], ["Tax Clearance Certificate", "Tax compliance status PIN"], ["B-BBEE Certificate", "Preference points: SANAS certificate or sworn affidavit"],
      ["SBD Forms", "SBD 1, SBD 4 declarations of interest, SBD 6.1 preference claim"], ["COIDA Letter of Good Standing", "Compliance"], ["Municipal Rates Clearance", "Municipal tenders"],
      ["CIDB Grading Certificate", "Construction works tenders"], ["Financial Statements", "Usually three years"], ["Public Liability Insurance", "Most works and services tenders"],
      ["Client References & Support Letters", "Past public-sector work"], ["Company Registration Certificate", "Proof of the entity"],
    ],
  },
  {
    id: "seller", title: "Selling to SMEs on BIG", for: "Other SMEs buying from you on BIG Marketplace",
    docs: [
      ["Company Registration Certificate", "Trust"], ["Tax Clearance Certificate", "Trust"], ["Bank Details Confirmation Letter", "Paid to the right account"], ["Proof of Address", "Trust"],
      ["B-BBEE Certificate", "Buyers' own B-BBEE spend"], ["Company Profile / Brochure", "What you sell"], ["Industry Accreditations", "Sector registrations"],
    ],
  },
];


// Layer 3: Growth Suite documents (sample until the backend round). [document, function, status, note]
const GROWTH_SUITE = [
  ["Customer contracts", [["Inyanga Coal: load and haul, Pit 2", "Commercial", "checked", "Ends 31 Jan 2030; rates feed Setup, Contracts"], ["Sable Coal: Pit 5 trial", "Commercial", "draft", "Created from an award; scope and SLAs to confirm"]]],
  ["Supplier contracts and subcontracts", [["Bulk fuel contract", "Supply", "checked", "Ends Jun 2027"], ["Tyre Corp SA", "Supply", "checked", "Ends Mar 2027"]]],
  ["Partnership agreements", [["Joint venture with Mahlangu Civils (NDM/2027/04)", "Commercial", "draft", "From the partner route on the supplier passport"]]],
  ["Licences and permits", [["Water use licence", "Governance", "expiring", "Expires 15 Mar 2027; renewal lodged by counsel"], ["Explosives magazine permit", "Governance", "checked", "Expires 28 Feb 2027"]]],
  ["Policies from the Governance registers", [["Procurement policy", "Governance", "problem", "Review overdue since Jun 2026"], ["Delegations of authority", "Governance", "checked", "Board approved 24 Jun 2026"]]],
  ["Equipment and data", [["Cat 777G performance handbook", "Engineering", "checked", "OEM figures in Setup, Assets"], ["Weighbridge history, 30 months", "Production", "checked", "Loaded in Setup, Data and history"]]],
];

const STATUS = {
  verified: ["Checked", C.good, C.goodSoft], checking: ["Uploaded, being checked", C.warn, C.warnSoft], rejected: ["Needs attention", C.bad, C.badSoft], missing: ["Not uploaded", C.muted, "#F2F2F2"],
  checked: ["Checked", C.good, C.goodSoft], draft: ["Draft", C.warn, C.warnSoft], expiring: ["Expiring", C.warn, C.warnSoft], problem: ["Needs attention", C.bad, C.badSoft],
};
const Pill = ({ s }) => { const [l, fg, bg] = STATUS[s] || STATUS.missing; return <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{l}</span>; };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "5px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };

function UploadButton({ label, onUpload, disabled, replace }) {
  const ref = useRef(null);
  return (
    <>
      <input ref={ref} type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: "none" }} aria-label={`Upload ${label}`} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) onUpload(label, f); }} />
      <button type="button" disabled={disabled} onClick={() => ref.current.click()} style={{ ...btn, opacity: disabled ? 0.5 : 1 }}>{replace ? "Replace" : "Upload"}</button>
    </>
  );
}

// Which packs a document appears in, so the SME sees one upload serving several purposes.
const usedIn = (label) => {
  const out = [];
  if (Object.values(BIG_SCORE_DOCUMENT_CATEGORIES).some((l) => l.includes(label))) out.push("BIG Score");
  PACKS.forEach((p) => { if (p.docs.some((d) => d[0] === label)) out.push(p.title); });
  return out;
};

function DocTable({ rows, statusOf, onUpload, uploading, current }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
        <thead><tr>{["Document", "Why it is needed", "Also used for", "Status", ""].map((h, i) => <th key={i} style={{ textAlign: "left", fontSize: 12, color: C.muted, fontWeight: 700, padding: "8px 10px", borderBottom: `2px solid ${C.line}` }}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(([label, why]) => {
          const s = statusOf(label);
          const also = usedIn(label).filter((x) => x !== current);
          return (
            <tr key={label}>
              <td style={{ padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 14, fontWeight: 600, color: C.ink }}>{label}</td>
              <td style={{ padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.body }}>{why}</td>
              <td style={{ padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 12, color: C.muted }}>{also.length ? also.join(", ") : "–"}</td>
              <td style={{ padding: "8px 10px", borderBottom: `1px solid ${C.line}` }}><Pill s={s} /></td>
              <td style={{ padding: "8px 10px", borderBottom: `1px solid ${C.line}`, textAlign: "right" }}>{s !== "verified" && <UploadButton label={label} onUpload={onUpload} disabled={uploading} replace={s !== "missing"} />}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

// The five BIG Score components; Leadership documents count under Governance and leadership.
const COMPONENTS = [["Compliance", ["Compliance"]], ["Legitimacy", ["Legitimacy"]], ["Governance and leadership", ["Governance", "Leadership"]], ["Operations", ["Operations"]], ["Capital appeal", ["Capital Appeal"]]];
const DOC_STATUS_FILTERS = [["all", "All statuses"], ["verified", "Checked"], ["checking", "Being checked"], ["rejected", "Needs attention"], ["missing", "Not uploaded"]];
const GS_STATUS_FILTERS = [["all", "All statuses"], ["checked", "Checked"], ["draft", "Draft"], ["expiring", "Expiring"], ["problem", "Needs attention"]];

function FilterBar({ label, chips, chip, setChip, statuses, status, setStatus, q, setQ, shown }) {
  return (
    <div role="group" aria-label={`${label} filters`} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: C.cream, borderRadius: 12, padding: "10px 12px" }}>
      {["All", ...chips].map((c) => <button key={c} type="button" aria-pressed={chip === c} onClick={() => setChip(c)} style={{ ...btn, borderRadius: 999, background: chip === c ? C.shale : "#fff", color: chip === c ? "#fff" : C.body, borderColor: chip === c ? C.shale : C.line }}>{c}</button>)}
      <select aria-label={`${label}: status`} value={status} onChange={(e) => setStatus(e.target.value)} style={{ ...btn, fontWeight: 500 }}>{statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <input type="search" aria-label={`${label}: search documents`} placeholder="Search documents" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...btn, fontWeight: 500, minWidth: 170, cursor: "text" }} />
      <span style={{ fontSize: 12, color: C.muted, marginLeft: "auto" }}>{shown}</span>
    </div>
  );
}

const Summary = ({ rows, statusOf }) => {
  const st = rows.map(([l]) => statusOf(l));
  const n = (k) => st.filter((x) => x === k).length;
  return <span style={{ fontSize: 12, color: C.muted }}>{n("verified")} of {rows.length} checked{n("checking") ? ` · ${n("checking")} being checked` : ""}{n("rejected") ? ` · ${n("rejected")} needing attention` : ""}{n("missing") ? ` · ${n("missing")} not uploaded` : ""}</span>;
};

export default function DocumentLayers({ statusOf, onUpload, uploading, primaryObjective }) {
  const [layer, setLayer] = useState("big");
  const [user, setUser] = useState({ interests: [], matches: [], plan: "" });
  const [openPack, setOpenPack] = useState({});
  const [f, setF] = useState({ big: { chip: "All", status: "all", q: "" }, packs: { chip: "All", status: "all", q: "" }, growth: { chip: "All", status: "all", q: "" } });
  const set = (l, k) => (v) => setF((x) => ({ ...x, [l]: { ...x[l], [k]: v } }));
  const fb = (l) => ({ chip: f[l].chip, setChip: set(l, "chip"), status: f[l].status, setStatus: set(l, "status"), q: f[l].q, setQ: set(l, "q") });
  const keep = (l, label, st) => (f[l].status === "all" || st === f[l].status) && (!f[l].q.trim() || label.toLowerCase().includes(f[l].q.trim().toLowerCase()));
  useEffect(() => {
    let live = true;
    const uid = auth.currentUser?.uid;
    if (!uid) return undefined;
    getDoc(doc(db, "users", uid)).then((snap) => {
      if (!live || !snap.exists()) return;
      const d = snap.data();
      setUser({ interests: d.onboardingInterests?.primary || [], matches: d.onboardingInterests?.matches || [], plan: d.currentSubscription?.plan || "Free" });
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  const obj = String(primaryObjective || "").toLowerCase();
  const chose = {
    funding: user.interests.includes("fundingMatchmaking") || ["capital", "funding", "o2"].includes(obj),
    corporate: user.interests.includes("procurementMatchmaking") || ["customer", "corporate-customers", "o3"].includes(obj),
    government: user.interests.includes("procurementMatchmaking") || ["customer", "corporate-customers", "o3"].includes(obj),
    seller: ["seller", "sell-b2b", "o4"].includes(obj) || user.matches.includes("customers"),
  };
  const growthChosen = user.interests.includes("growthSuite");
  const growthPlan = ["Standard", "Premium"].includes(user.plan);
  const bigRows = COMPONENTS.map(([name, cats]) => [name, [...new Set(cats.flatMap((c) => BIG_SCORE_DOCUMENT_CATEGORIES[c] || []))]]);
  const bigShown = bigRows.filter(([c]) => f.big.chip === "All" || f.big.chip === c).map(([c, labels]) => [c, labels.filter((l) => keep("big", l, statusOf(l)))]).filter(([, l]) => l.length);
  const packFiltered = f.packs.chip !== "All" || f.packs.status !== "all" || f.packs.q.trim();
  const packShown = [...PACKS.filter((p) => chose[p.id]), ...PACKS.filter((p) => !chose[p.id])].filter((p) => f.packs.chip === "All" || f.packs.chip === p.title).map((p) => ({ ...p, rows: p.docs.filter(([l]) => keep("packs", l, statusOf(l))) })).filter((p) => p.rows.length);
  const gsShown = GROWTH_SUITE.filter(([g]) => f.growth.chip === "All" || f.growth.chip === g).map(([g, rows]) => [g, rows.filter(([d, fn, st]) => keep("growth", `${d} ${fn}`, st))]).filter(([, r]) => r.length);
  const count = (n, what) => `${n} ${what}${n === 1 ? "" : "s"} shown`;
  const Empty = () => <div style={{ fontSize: 14, color: C.body, padding: "10px 2px" }}>No documents match these filters. Choose All or clear the search to see everything.</div>;
  const tabs = [["big", "1. BIG Score pre-vetting"], ["packs", "2. Opportunity packs"], ["growth", "3. Growth Suite documents"]];
  return (
    <section style={{ minWidth: 0, maxWidth: "100%", boxSizing: "border-box", background: "#fff", border: `2px solid ${C.line}`, borderRadius: 16, padding: 20, marginBottom: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
        <h2 style={{ margin: 0, fontSize: 20, color: C.ink }}>Your documents, by what they are for</h2>
        <span style={{ fontSize: 13, color: C.muted }}>Each document is uploaded once and counts everywhere it is used.</span>
      </div>
      <div role="tablist" aria-label="Document layers" style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "14px 0" }}>
        {tabs.map(([id, l]) => <button key={id} role="tab" aria-selected={layer === id} onClick={() => setLayer(id)} style={{ ...btn, fontSize: 13, padding: "7px 14px", background: layer === id ? C.shale : "#fff", color: layer === id ? "#fff" : C.body, borderColor: layer === id ? C.shale : C.line }}>{l}</button>)}
      </div>

      {layer === "big" && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
          <p style={{ margin: 0, fontSize: 14, color: C.body }}>The BIG Score is the first line of vetting. These are the documents it uses, by pillar. Every business needs these, on every plan.</p>
          {user.plan === "Free" && <div style={{ fontSize: 13, color: C.body, background: C.cream, borderRadius: 10, padding: "8px 12px" }}>On the Start plan you can upload. Document checks, expiry tracking and alerts come with Verified and above.</div>}
          <div style={{ fontSize: 13, color: C.body, border: `1px dashed ${C.line}`, borderRadius: 10, padding: "8px 12px" }}><strong style={{ color: C.ink }}>BIG Score changes</strong>: each checked, expired or replaced document will show here with the points it moved. Coming with the next backend update.</div>
          <FilterBar label="BIG Score" chips={COMPONENTS.map((c) => c[0])} statuses={DOC_STATUS_FILTERS} shown={count(bigShown.reduce((a, [, l]) => a + l.length, 0), "document")} {...fb("big")} />
          {!bigShown.length && <Empty />}
          {bigShown.map(([pillar, labels]) => {
            const rows = labels.map((l) => [l, `Counts towards ${pillar.toLowerCase()}`]);
            return (
              <div key={pillar} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 6 }}><strong style={{ color: C.ink, fontSize: 15 }}>{pillar}</strong><Summary rows={rows} statusOf={statusOf} /></div>
                <DocTable rows={rows} statusOf={statusOf} onUpload={onUpload} uploading={uploading} current="BIG Score" />
              </div>
            );
          })}
        </div>
      )}

      {layer === "packs" && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
          <p style={{ margin: 0, fontSize: 14, color: C.body }}>The next layer of documents, for the opportunities you go after. Packs for the opportunities you chose are open; the others wait under "Not needed yet". Documents you already have for the BIG Score count here too.</p>
          <FilterBar label="Opportunity packs" chips={PACKS.map((p) => p.title)} statuses={DOC_STATUS_FILTERS} shown={count(packShown.reduce((a, p) => a + p.rows.length, 0), "document")} {...fb("packs")} />
          {!packShown.length && <Empty />}
          {packShown.map((p) => {
            const open = packFiltered ? true : openPack[p.id] ?? chose[p.id];
            return (
              <div key={p.id} style={{ border: `1px solid ${C.line}`, borderLeft: `5px solid ${chose[p.id] ? C.shale : C.line}`, borderRadius: 12, padding: 12, background: chose[p.id] ? "#fff" : C.cream }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <div><strong style={{ color: C.ink, fontSize: 15 }}>{p.title}</strong> <span style={{ fontSize: 12, color: C.muted }}>· {p.for}</span>{!chose[p.id] && <span style={{ fontSize: 12, color: C.muted, marginLeft: 6 }}>· Not needed yet</span>}</div>
                  <span style={{ display: "flex", gap: 10, alignItems: "center" }}><Summary rows={p.docs} statusOf={statusOf} />{!packFiltered && <button type="button" onClick={() => setOpenPack({ ...openPack, [p.id]: !open })} aria-expanded={open} style={btn}>{open ? "Hide" : "Show"}</button>}</span>
                </div>
                {open && <div style={{ marginTop: 8 }}><DocTable rows={p.rows} statusOf={statusOf} onUpload={onUpload} uploading={uploading} current={p.title} /></div>}
              </div>
            );
          })}
        </div>
      )}

      {layer === "growth" && (
        !growthChosen || !growthPlan ? (
          <div style={{ fontSize: 14, color: C.body, background: C.cream, borderRadius: 12, padding: 14 }}>
            {!growthChosen ? "Growth Suite documents (contracts, licences, policies and the files the MOS runs on) appear here once you opt into Growth Suite." : `Growth Suite documents come with the Matchmaking or Growth Suite plan. You are on ${planLabel(user.plan)}.`}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14, color: C.body }}>The documents Growth Suite runs on, grouped by what they are. Growth Suite pages link here instead of keeping their own copies. <em>Sample records until they are stored for real.</em></p>
            <FilterBar label="Growth Suite documents" chips={GROWTH_SUITE.map((g) => g[0])} statuses={GS_STATUS_FILTERS} shown={count(gsShown.reduce((a, [, r]) => a + r.length, 0), "document")} {...fb("growth")} />
            {!gsShown.length && <Empty />}
            {gsShown.map(([group, rows]) => (
              <div key={group} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12 }}>
                <strong style={{ color: C.ink, fontSize: 15 }}>{group}</strong>
                {rows.map(([d, fn, st, note]) => (
                  <div key={d} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) 110px minmax(0, 1.6fr) 130px", gap: 10, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${C.line}`, fontSize: 13 }}>
                    <span style={{ color: C.ink, fontWeight: 600 }}>{d}</span><span style={{ color: C.muted }}>{fn}</span><span style={{ color: C.body }}>{note}</span><span style={{ justifySelf: "end" }}><Pill s={st} /></span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
}
