/**
 * Marketing Studio: previews of what the studio makes for the SME, in the SME's own brand colours.
 * Agreed 13 Dec 2026: an SME's brand colours appear only on its own outputs (graphics, covers, slides), never in
 * BIG's interface. Until the SME's brand is captured in Strategy and brand, a neutral sample brand is used.
 */
import React from "react";
import { Scene } from "../../opportunities/visuals";

export const SAMPLE_BRAND = { primary: "#203B4A", accent: "#C9A27A", light: "#F5F2EC", ink: "#2B2B2B" };

export function MilestoneTile({ brand = SAMPLE_BRAND, company, n = "412", line: full = "days without a lost-time injury", size = 220, style }) {
  const line = size < 140 ? "days, no lost-time injury" : full;
  return (
    <div role="img" aria-label={`Graphic: ${n} ${line}`} style={{ width: size, height: size, borderRadius: 16, background: brand.primary, color: "#FFFFFF", padding: size * 0.09, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between", overflow: "hidden", ...style }}>
      <span style={{ fontSize: Math.max(8, size * 0.05), fontWeight: 700, letterSpacing: "0.06em", color: brand.accent }}>{(company || "Your company").toUpperCase()}</span>
      <div><div style={{ fontSize: size * 0.32, fontWeight: 700, lineHeight: 0.9, letterSpacing: "-0.03em" }}>{n}</div><div style={{ fontSize: Math.max(9, size * 0.068), fontWeight: 600, marginTop: size < 140 ? 2 : 6, lineHeight: 1.25 }}>{line}</div></div>
      <div style={{ height: 4, width: size * 0.27, background: brand.accent, borderRadius: 2 }} />
    </div>
  );
}

export function VideoThumb({ brand = SAMPLE_BRAND, height = 150, length = "0:45", style }) {
  return (
    <div role="img" aria-label="Video thumbnail" style={{ position: "relative", height, borderRadius: 12, background: "#DCE6EA", padding: `${height * 0.12}px ${height * 0.16}px 0`, boxSizing: "border-box", overflow: "hidden", ...style }}>
      <Scene kind="haul" accent={brand.accent} />
      <span style={{ position: "absolute", left: "50%", top: "50%", width: 44, height: 44, margin: "-22px 0 0 -22px", borderRadius: "50%", background: "rgba(28,28,28,0.75)", display: "grid", placeItems: "center" }}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2 L14 8 L4 14 Z" fill="#FFFFFF" /></svg></span>
      {length && <span style={{ position: "absolute", right: 8, bottom: 8, background: "rgba(28,28,28,0.75)", color: "#FFFFFF", fontSize: 12, borderRadius: 4, padding: "1px 6px" }}>{length}</span>}
    </div>
  );
}

export function Slides({ brand = SAMPLE_BRAND, slides, size = 120 }) {
  const looks = [[brand.primary, "#FFFFFF"], [brand.light, brand.primary], [brand.accent, brand.primary], [brand.light, brand.primary], [brand.primary, "#FFFFFF"]];
  return (
    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
      {slides.map((t, i) => { const [bg, fg] = looks[i % looks.length]; return (
        <div key={i} role="img" aria-label={`Slide ${i + 1}: ${t}`} style={{ flex: `0 0 ${size}px`, height: size, borderRadius: 8, background: bg, color: fg, padding: 10, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between", border: "1px solid #E4E4E4" }}>
          <span style={{ fontSize: 11, fontWeight: 700 }}>{i + 1}/{slides.length}</span>
          <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.2 }}>{t}</span>
        </div>
      ); })}
    </div>
  );
}

export function ArticleCover({ brand = SAMPLE_BRAND, company, title, height = 220 }) {
  return (
    <div role="img" aria-label={`Cover for ${title}`} style={{ position: "relative", borderRadius: 12, overflow: "hidden", background: brand.primary, height, display: "flex", alignItems: "flex-end" }}>
      <div style={{ position: "absolute", right: 20, bottom: 0, width: "45%", maxWidth: 360, height: height * 0.78 }}><Scene kind="haul" tone="dark" accent={brand.accent} /></div>
      <div style={{ position: "relative", padding: Math.min(22, height * 0.1), color: "#FFFFFF", maxWidth: "52%" }}>
        <span style={{ fontSize: Math.max(8, height * 0.055), fontWeight: 700, letterSpacing: "0.06em", color: brand.accent }}>{(company || "Your company").toUpperCase()}</span>
        <div style={{ fontSize: Math.max(11, Math.min(21, height * 0.095)), fontWeight: 600, lineHeight: 1.2, marginTop: height * 0.03 }}>{title}</div>
      </div>
    </div>
  );
}

export function NewsletterHead({ brand = SAMPLE_BRAND, company, subject }) {
  return (
    <div role="img" aria-label={`Newsletter header: ${subject}`} style={{ borderRadius: 10, overflow: "hidden", border: "1px solid #E4E4E4" }}>
      <div style={{ background: brand.primary, color: "#FFFFFF", padding: "10px 14px", fontWeight: 600, fontSize: 14 }}>{company || "Your company"} <span style={{ color: brand.accent, fontWeight: 500 }}>· Monthly update</span></div>
      <div style={{ display: "flex" }}>
        <div style={{ flex: 1, height: 84, background: brand.light, padding: 8, boxSizing: "border-box" }}><Scene kind="haul" accent={brand.accent} /></div>
        <div style={{ flex: 1, background: brand.accent, padding: 10, display: "flex", alignItems: "flex-end", color: brand.primary, fontWeight: 700, fontSize: 13 }}>{subject}</div>
      </div>
    </div>
  );
}

export function Avatar({ name = "", bg = "#372C27", size = 40 }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: "50%", background: bg, color: "#F2F0E6", fontWeight: 600, fontSize: size * 0.36, display: "grid", placeItems: "center", flexShrink: 0 }}>{ini}</span>;
}
