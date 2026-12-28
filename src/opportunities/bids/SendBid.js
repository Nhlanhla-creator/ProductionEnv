/**
 * "Send my bid" for corporate tenders answered here on BIG: a price, a short message and documents already in My Documents.
 * Free on every plan. Only the corporate that asked can read the bid; it can be changed or withdrawn until the tender closes.
 */
import React, { useState } from "react";
import { INK, STATUS, TYPE, ui } from "../../design/kit";
import { getDocumentUrlFromAnyLocation } from "../../utils/documentSyncService";
import { fmtDate } from "../engine";
import { isBigFile, rand, sendBid, showRand, withdrawBid } from "../corporateTenders";
import { useTendersBidOn } from "../tenderNotices";

const small = { ...TYPE.small, color: INK.muted };
const error = { ...TYPE.small, color: "#9C2A22" };

export default function SendBid({ tender: o, profile, company, before, onBack, onSent }) {
  const docs = (o.returnables || []).map((label) => { const url = getDocumentUrlFromAnyLocation(label, profile); return { label, url: isBigFile(url) ? url : null }; });
  const [price, setPrice] = useState(before ? String(before.price).replace(".", ",") : "");
  const [message, setMessage] = useState(before?.message || "");
  const [off, setOff] = useState(() => (before ? docs.filter((d) => !(before.documents || []).some((x) => x.label === d.label)).map((d) => d.label) : []));
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const amount = rand(price);
  const send = docs.filter((d) => d.url && !off.includes(d.label));
  const missing = docs.filter((d) => !d.url);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (amount === null) { setProblem("Give your price as one amount in rand, for example 250 000."); document.getElementById("bid-price")?.focus(); return; }
    if (!company) { setProblem("Add your organisation's name to your profile first, so the buyer knows who is bidding."); return; }
    if (new Date(o.closing_datetime) <= new Date()) { setProblem("This tender has closed, so bids can't be sent any more."); return; }
    setProblem(""); setBusy(true);
    try { await sendBid({ tender: o, bidderName: company, price: amount, message, documents: send, before }); onSent(); }
    catch (err) { console.error("[tenders] bid not sent:", err); setProblem("Your bid wasn't sent. The tender may have closed or changed, or your connection dropped. Check the tender and try again."); setBusy(false); }
  };

  return (
    <form noValidate onSubmit={submit} style={{ display: "grid", gap: 20, maxWidth: 720 }}>
      <button type="button" onClick={onBack} style={{ ...ui.quiet, justifySelf: "start" }}>Back to the tender</button>
      <div style={{ display: "grid", gap: 4 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>{before ? "Change my bid" : "Send my bid"}</h1>
        <p style={{ margin: 0 }}>{o.title}, {o.issuer_name}. Closes {fmtDate(o.closing_datetime)}.</p>
      </div>
      <section style={{ ...ui.card, padding: 20, display: "grid", gap: 18 }}>
        <div>
          <label htmlFor="bid-price" style={ui.label}>Your total price in rand, without VAT</label>
          <input id="bid-price" type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 250 000" aria-describedby="bid-price-read" style={{ ...ui.field, maxWidth: 280 }} />
          <div id="bid-price-read" style={{ ...small, marginTop: 4 }}>{amount === null ? "" : `You're offering ${showRand(amount)}.`}</div>
        </div>
        <div>
          <label htmlFor="bid-message" style={ui.label}>A short message</label>
          <textarea id="bid-message" rows={5} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Why you're a good fit, how soon you can start, and anything your price leaves out" style={{ ...ui.field, resize: "vertical" }} />
        </div>
        {docs.length > 0 && (
          <fieldset style={{ border: "none", margin: 0, padding: 0, minWidth: 0, display: "grid", gap: 6 }}>
            <legend style={{ ...ui.label, padding: 0 }}>Documents they asked for</legend>
            {docs.map((d) => (
              <label key={d.label} style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 36, color: d.url ? INK.ink : INK.muted }}>
                <input type="checkbox" disabled={!d.url} checked={!!d.url && !off.includes(d.label)} onChange={() => setOff((x) => (x.includes(d.label) ? x.filter((l) => l !== d.label) : [...x, d.label]))} />
                <span style={{ flex: 1, minWidth: 0 }}>{d.label}</span>
                <span style={{ ...TYPE.meta, color: d.url ? STATUS.good : "#8A5300" }}>{d.url ? "In My Documents" : "Not uploaded"}</span>
              </label>
            ))}
            {missing.length > 0 && <div style={{ ...small, color: "#8A5300" }}>{missing.length === 1 ? "One document is" : `${missing.length} documents are`} missing. You can still send your bid, and add {missing.length === 1 ? "it" : "them"} before the tender closes. <a href="/my-documents" style={{ color: "inherit" }}>Open My Documents</a></div>}
          </fieldset>
        )}
      </section>
      <p style={{ margin: 0, ...small }}>Your bid goes to {o.issuer_name}, with the documents you tick. They can read it only after the tender closes, and no other supplier can see it. You can change or withdraw it until the tender closes.</p>
      {problem && <div role="alert" style={error}>{problem}</div>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="submit" disabled={busy} style={{ ...ui.primary, opacity: busy ? 0.6 : 1 }}>{busy ? "Sending…" : before ? "Send the changed bid" : "Send my bid"}</button>
        <button type="button" onClick={onBack} style={ui.button}>Cancel</button>
      </div>
    </form>
  );
}

/** What was sent, on the tender page. */
export function SentBid({ bid, tender, onChange }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const open = tender && tender.status === "published" && new Date(tender.closing_datetime) > new Date();
  const withdraw = async () => { try { await withdrawBid(bid.tenderId); } catch (err) { console.error("[tenders] bid not withdrawn:", err); setProblem("Your bid wasn't withdrawn. Try again."); } };
  return (
    <section role="status" style={{ background: STATUS.goodSoft, borderRadius: 12, padding: "14px 18px", display: "grid", gap: 8, color: INK.ink }}>
      <span><strong style={{ fontWeight: 600 }}>Your bid of {showRand(bid.price)} is with {bid.issuerName}.</strong> Sent {fmtDate(bid.sentAt)}{bid.updatedAt && bid.updatedAt !== bid.sentAt ? `, changed ${fmtDate(bid.updatedAt)}` : ""}.</span>
      {open && !asking && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button type="button" onClick={onChange} style={ui.button}>Change my bid</button><button type="button" onClick={() => setAsking(true)} style={ui.quiet}>Withdraw it</button></div>}
      {open && asking && <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}><span>Withdraw this bid? {bid.issuerName} won't see it any more.</span><button type="button" onClick={withdraw} style={ui.primary}>Yes, withdraw</button><button type="button" onClick={() => setAsking(false)} style={ui.button}>Keep it</button></div>}
      {!open && <span style={small}>The tender has closed, so the bid can't be changed.</span>}
      {problem && <span role="alert" style={error}>{problem}</span>}
    </section>
  );
}

/** Every bid sent on BIG, closed tenders included. Free on every plan. */
export function BidsSent({ sent, known, onOpen }) {
  const asked = useTendersBidOn(sent);
  if (!sent.length) return null;
  return (
    <section style={{ ...ui.card, padding: 20, display: "grid", gap: 4 }}>
      <h2 style={{ ...TYPE.h3, margin: "0 0 6px", color: INK.ink }}>Bids you sent on BIG</h2>
      {[...sent].sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt))).map((b) => (
        <div key={b.id} style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", alignItems: "center", justifyContent: "space-between", padding: "10px 0", borderTop: `1px solid ${INK.line}` }}>
          <span style={{ display: "grid", gap: 2, minWidth: 0 }}><strong style={{ fontWeight: 600, color: INK.ink }}>{b.tenderTitle}</strong><span style={small}>{b.issuerName}, sent {fmtDate(b.sentAt, false)}</span></span>
          <span style={{ display: "flex", gap: 12, alignItems: "center" }}><strong style={{ fontWeight: 600 }}>{showRand(b.price)}</strong>{asked[b.tenderId]?.bids_opened_at ? <span style={small}>Bids opened</span> : !known(b.tenderId) && <span style={small}>Closed</span>}{known(b.tenderId) && <button type="button" onClick={() => onOpen(b.tenderId)} aria-label={`See the tender: ${b.tenderTitle}`} style={ui.button}>See the tender</button>}</span>
        </div>
      ))}
    </section>
  );
}
