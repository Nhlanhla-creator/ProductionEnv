"use client"

import React from "react"
import { X } from "lucide-react"
import { isBigFile, showRand } from "../../opportunities/corporateTenders"
import { dayAndTime } from "../data/words"
import { plainButton } from "./TenderForm"

/** One bid as the supplier sent it: price, message and documents. */
export default function BidDetail({ supplier, needed = [], onClose, onOpenSupplier }) {
  if (!supplier?.bid) return null
  const { bid } = supplier
  const sent = (bid.documents || []).filter((d) => d?.label && isBigFile(d.url))
  const missing = needed.filter((label) => !sent.some((d) => d.label === label))
  const text = { color: "var(--wl-text, #4A352F)", fontSize: "0.9rem", lineHeight: 1.5 }
  const heading = { fontSize: "0.95rem", fontWeight: 600, margin: "0 0 6px", color: "var(--wl-primary, #4A352F)" }
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0, 0, 0, 0.48)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000, padding: "20px" }}>
      <div role="dialog" aria-modal="true" aria-label={`Bid from ${supplier.name}`} onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "560px", maxHeight: "88vh", overflowY: "auto", background: "var(--wl-surface, #FFFFFF)", borderRadius: "12px", padding: "22px 24px", display: "grid", gap: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "flex-start" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>{supplier.name}</h2>
            <div style={{ ...text, fontSize: "0.8rem", color: "var(--wl-text-muted, #6D4C41)" }}>Sent {dayAndTime(bid.sentAt)}{bid.updatedAt && bid.updatedAt !== bid.sentAt ? `, changed ${dayAndTime(bid.updatedAt)}` : ""}</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...plainButton, padding: "9px 12px" }}><X size={16} aria-hidden="true" /></button>
        </div>
        <div style={text}><h3 style={heading}>Price, without VAT</h3><strong style={{ fontSize: "1.4rem", fontWeight: 600 }}>{showRand(bid.price)}</strong></div>
        <div style={text}><h3 style={heading}>Message</h3><div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{bid.message || "No message."}</div></div>
        <div style={text}>
          <h3 style={heading}>Match to this tender{Number.isFinite(supplier.match?.score) ? `: ${supplier.match.score}%` : ""}</h3>
          {supplier.match ? <ul style={{ margin: 0, paddingLeft: "18px" }}>{supplier.match.reasons.map((r) => <li key={r.key} style={{ padding: "2px 0" }}>{r.them}</li>)}</ul> : "This supplier has left the directory, so there is nothing to compare."}
          {supplier.match && <p style={{ margin: "8px 0 0", fontSize: "0.8rem", color: "var(--wl-text-muted, #6D4C41)" }}>The supplier sees the same match. It isn't a judgement of the bid.</p>}
        </div>
        <div style={text}>
          <h3 style={heading}>Documents</h3>
          {sent.length ? <ul style={{ margin: 0, paddingLeft: "18px" }}>{sent.map((d) => <li key={d.label} style={{ padding: "4px 0" }}><a href={d.url} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>{d.label}</a></li>)}</ul> : "None sent."}
          {missing.length > 0 && <p style={{ margin: "8px 0 0" }}>You asked for these too: {missing.join(", ")}.</p>}
          <p style={{ margin: "8px 0 0", fontSize: "0.8rem", color: "var(--wl-text-muted, #6D4C41)" }}>BIG hasn't checked these for this bid.</p>
        </div>
        {onOpenSupplier && <button type="button" onClick={onOpenSupplier} style={{ ...plainButton, justifySelf: "start" }}>Open the supplier's profile</button>}
      </div>
    </div>
  )
}
