/**
 * One switch for taking money on BIG Marketplace (agreed 13 Dec 2026: paid checkout is off until Peach Payments is
 * connected server-side in the backend round).
 *
 * While PAYMENTS_LIVE is false, no screen may start a paid plan, a free trial of a paid plan, an add-on module or a
 * paid service, because every checkout today is a mock (or a Paystack test key) that would unlock paid features
 * without charging. People can still browse plans, use a sponsor's voucher, move down to a free plan, and ask us to
 * set them up. Flip to true only when real payment is confirmed on the server.
 */
import React from "react";

export const PAYMENTS_LIVE = false;
export const PAYMENTS_CONTACT = "hello@bigmarketplace.africa";
export const PAYMENTS_OFF_TITLE = "Paid upgrades open soon";
export const PAYMENTS_OFF_LINE = "We're switching on secure card payments. Until then nothing can be bought here and nothing is charged. Tell us what you'd like and we'll set you up.";
export const mailtoFor = (what) => `mailto:${PAYMENTS_CONTACT}?subject=${encodeURIComponent(`I'd like ${what}`)}`;

const box = { fontFamily: "'Inter', system-ui, sans-serif", background: "#FFF1DC", color: "#5C3A00", borderRadius: 12, padding: "14px 16px", display: "grid", gap: 8, fontSize: 14, lineHeight: 1.5 };
const link = { justifySelf: "start", display: "inline-flex", alignItems: "center", minHeight: 40, padding: "0 14px", borderRadius: 8, background: "#372C27", color: "#FFFFFF", fontWeight: 600, textDecoration: "none" };

/** Inline note shown where a "Pay" or "Buy" button would be. */
export function PaymentsOffNote({ what = "a paid plan" }) {
  return (
    <div role="status" style={box}>
      <strong style={{ color: "#3D2700" }}>{PAYMENTS_OFF_TITLE}</strong>
      <span>{PAYMENTS_OFF_LINE}</span>
      <a href={mailtoFor(what)} style={link}>Talk to us</a>
    </div>
  );
}

/** The same note as a small dialog, for older screens whose pay buttons open a payment step. */
export function PaymentsOffDialog({ what, onClose }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={PAYMENTS_OFF_TITLE} onKeyDown={(e) => e.key === "Escape" && onClose()} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(28,28,28,0.45)", display: "grid", placeItems: "center", padding: 16 }}>
      <div style={{ background: "#FFFFFF", borderRadius: 14, padding: 22, maxWidth: 440, width: "100%", display: "grid", gap: 12, boxShadow: "0 12px 40px rgba(0,0,0,0.2)" }}>
        <PaymentsOffNote what={what} />
        <button type="button" autoFocus onClick={onClose} style={{ justifySelf: "end", minHeight: 40, padding: "0 16px", borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Close</button>
      </div>
    </div>
  );
}
