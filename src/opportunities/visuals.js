/**
 * Visuals for every page under My Opportunities (visual-first standard, agreed 13 Dec 2026).
 *
 * People skim. Each page and card leads with a picture of what it is about, and numbers are drawn as rings, bars
 * and signal meters rather than written into sentences. Everything here is our own line illustration in the kit
 * colours: no stock photos, nothing that pretends to show a real site, event or person.
 *
 * - sceneFor(o) picks an illustration from what an opportunity is (tender, funding, programme, event...) and its
 *   sector, so a load and haul tender shows a haul truck and a webinar shows a screen.
 * - Scene draws it. CardArt is the tinted band at the top of a card. PageHero is the dark banner at the top of a page.
 * - Signal, Ring, DaysBar and Steps draw the numbers. Signal is a three-bar meter for words like Strong, Good and Low,
 *   so we never invent a percentage that the matching does not produce.
 */
import React from "react";
import { ACCENTS, BRAND, INK, STATUS, TYPE, FONT, RADIUS, SHADOW } from "../design/kit";

export const tint = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

// Hover lift, the ring fill and the entrance of hero stats. Reduced motion turns all of it off.
export const VIS_CSS = `
.big-lift { transition: transform .18s ease, box-shadow .18s ease; }
.big-lift:hover { transform: translateY(-3px); box-shadow: ${SHADOW.raised}; }
@keyframes bigRing { from { stroke-dashoffset: var(--big-ring-len); } }
.big-ring-arc { animation: bigRing .9s ease-out both; }
@keyframes bigRise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.big-rise { animation: bigRise .5s ease-out both; }
.big-rise-2 { animation: bigRise .5s .08s ease-out both; }
.big-rise-3 { animation: bigRise .5s .16s ease-out both; }
@media (max-width: 560px) { .big-hero-art { display: none; } }
@media (max-width: 980px) { .big-hero-art-wide { display: none; } }
@media (prefers-reduced-motion: reduce) { .big-lift, .big-ring-arc, .big-rise, .big-rise-2, .big-rise-3 { transition: none !important; animation: none !important; } }
`;
export const VisStyle = () => <style>{VIS_CSS}</style>;

// ---------- Which picture goes with what ----------
const has = (o, ...words) => {
  const hay = [o.category_name, o.event_type, o.title, ...(o.industries || [])].filter(Boolean).join(" ").toLowerCase();
  return words.some((w) => hay.includes(w));
};

export const KIND_COLOUR = {
  haul: ACCENTS.copper, plant: ACCENTS.copper, road: ACCENTS.sienna, ppe: ACCENTS.teal, gear: ACCENTS.slate, network: ACCENTS.petrol, document: ACCENTS.slate,
  finance: ACCENTS.olive, grant: ACCENTS.sage, growth: ACCENTS.violet, learn: ACCENTS.plum,
  stage: ACCENTS.violet, expo: ACCENTS.copper, screen: ACCENTS.petrol, people: ACCENTS.wine, pitch: ACCENTS.teal, handshake: ACCENTS.teal,
  customers: ACCENTS.teal, venture: ACCENTS.copper, calendar: ACCENTS.copper,
};

export function sceneFor(o = {}) {
  const t = o.type;
  if (t === "event") {
    const e = (o.event_type || "").toLowerCase();
    if (e.includes("webinar")) return "screen";
    if (e.includes("exhibition") || e.includes("expo")) return "expo";
    if (e.includes("network") || e.includes("breakfast")) return "people";
    if (e.includes("pitch")) return "pitch";
    if (e.includes("workshop") || e.includes("training")) return "learn";
    if (e.includes("open day")) return "handshake";
    return "stage";
  }
  if (t === "funding") return has(o, "grant") ? "grant" : "finance";
  if (t === "training") return "learn";
  if (t === "programme") return "growth";
  if (has(o, "load and haul", "contract mining", "overburden", "mining services")) return "haul";
  if (has(o, "road", "civil", "construction")) return "road";
  if (has(o, "plant hire", "yellow plant", "earthmoving", "equipment")) return "plant";
  if (has(o, "ppe", "safety", "workwear")) return "ppe";
  if (has(o, "engineering", "maintenance", "conveyor")) return "gear";
  if (has(o, "ict", "network", "software")) return "network";
  return "document";
}

// ---------- Illustrations (viewBox 240 x 120) ----------
// p: { ink, light, accent, soft } so each drawing works on a pale card band and on the dark hero.
const Ground = ({ p }) => <rect x="0" y="104" width="240" height="16" fill={p.soft} />;

const SCENES = {
  haul: (p) => (
    <g>
      <Ground p={p} />
      <path d="M42 40 H140 L156 74 H42 Z" fill={p.accent} />
      <path d="M52 40 L72 26 H130 L140 40 Z" fill={p.ink} opacity="0.55" />
      <rect x="156" y="50" width="44" height="30" rx="4" fill={p.light} />
      <rect x="164" y="56" width="18" height="11" rx="2" fill={p.ink} />
      <rect x="34" y="74" width="172" height="13" rx="3" fill={p.light} />
      {[66, 176].map((x) => <g key={x}><circle cx={x} cy="94" r="16" fill={p.ink} /><circle cx={x} cy="94" r="6" fill={p.accent} /></g>)}
    </g>
  ),
  plant: (p) => (
    <g>
      <Ground p={p} />
      <rect x="40" y="82" width="110" height="16" rx="8" fill={p.ink} />
      {[52, 72, 92, 112, 132].map((x) => <circle key={x} cx={x} cy="90" r="4" fill={p.light} />)}
      <rect x="56" y="54" width="64" height="28" rx="4" fill={p.accent} />
      <rect x="92" y="38" width="28" height="22" rx="3" fill={p.light} />
      <path d="M120 56 L170 30 L196 62" fill="none" stroke={p.accent} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M190 58 L208 62 L200 80 L184 74 Z" fill={p.ink} />
    </g>
  ),
  road: (p) => (
    <g>
      <path d="M70 120 L108 30 H132 L170 120 Z" fill={p.ink} opacity="0.85" />
      {[40, 64, 92].map((y, i) => <rect key={y} x={118 - i} y={y} width={4 + i * 2} height={10 + i * 4} fill={p.light} />)}
      <path d="M180 104 L196 66 L212 104 Z" fill={p.accent} />
      <rect x="186" y="84" width="20" height="5" fill={p.light} />
      <path d="M28 104 L44 66 L60 104 Z" fill={p.accent} />
      <rect x="34" y="84" width="20" height="5" fill={p.light} />
    </g>
  ),
  ppe: (p) => (
    <g>
      <Ground p={p} />
      <path d="M60 78 C60 44 84 26 120 26 C156 26 180 44 180 78 Z" fill={p.accent} />
      <rect x="112" y="22" width="16" height="56" rx="6" fill={p.ink} opacity="0.25" />
      <rect x="44" y="76" width="152" height="14" rx="7" fill={p.ink} />
      <path d="M200 40 L222 48 V66 C222 80 212 88 200 94 C188 88 178 80 178 66 V48 Z" fill={p.light} />
      <path d="M190 66 L198 74 L212 58" fill="none" stroke={p.accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  gear: (p) => (
    <g>
      <Ground p={p} />
      <circle cx="90" cy="60" r="30" fill="none" stroke={p.accent} strokeWidth="14" strokeDasharray="10 7" />
      <circle cx="90" cy="60" r="12" fill={p.ink} />
      <circle cx="160" cy="72" r="20" fill="none" stroke={p.ink} strokeWidth="10" strokeDasharray="7 6" opacity="0.8" />
      <circle cx="160" cy="72" r="7" fill={p.accent} />
      <rect x="20" y="96" width="200" height="8" rx="4" fill={p.ink} opacity="0.5" />
    </g>
  ),
  network: (p) => (
    <g>
      {[[60, 40], [120, 24], [180, 40], [90, 86], [150, 86]].map(([x, y], i, a) => a.slice(i + 1).map(([x2, y2]) => <line key={`${x}${y}${x2}${y2}`} x1={x} y1={y} x2={x2} y2={y2} stroke={p.ink} strokeWidth="2" opacity="0.35" />))}
      {[[60, 40], [120, 24], [180, 40], [90, 86], [150, 86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 1 ? 14 : 10} fill={i === 1 ? p.accent : p.light} stroke={p.ink} strokeWidth="2" />)}
    </g>
  ),
  document: (p) => (
    <g>
      <rect x="70" y="14" width="80" height="100" rx="6" fill={p.light} stroke={p.ink} strokeWidth="2" />
      {[34, 46, 58, 70].map((y, i) => <rect key={y} x="82" y={y} width={i === 0 ? 40 : 56} height="5" rx="2.5" fill={i === 0 ? p.accent : p.ink} opacity={i === 0 ? 1 : 0.3} />)}
      <circle cx="160" cy="88" r="22" fill={p.accent} />
      <path d="M150 88 L158 96 L172 80" fill="none" stroke={p.light} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  finance: (p) => (
    <g>
      <Ground p={p} />
      {[[50, 3], [86, 5], [122, 7]].map(([x, n]) => Array.from({ length: n }, (_, i) => <ellipse key={`${x}${i}`} cx={x} cy={98 - i * 9} rx="16" ry="5" fill={i === n - 1 ? p.accent : p.ink} opacity={i === n - 1 ? 1 : 0.75} />))}
      <path d="M150 92 L176 64 L192 74 L220 36" fill="none" stroke={p.accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M206 34 H222 V50" fill="none" stroke={p.accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  grant: (p) => (
    <g>
      <Ground p={p} />
      <rect x="64" y="52" width="112" height="52" rx="6" fill={p.accent} />
      <rect x="56" y="40" width="128" height="16" rx="4" fill={p.ink} />
      <rect x="114" y="40" width="12" height="64" fill={p.light} />
      <path d="M120 40 C100 14 82 24 96 38 M120 40 C140 14 158 24 144 38" fill="none" stroke={p.light} strokeWidth="6" strokeLinecap="round" />
    </g>
  ),
  growth: (p) => (
    <g>
      <Ground p={p} />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={40 + i * 40} y={86 - i * 18} width="40" height={18 + i * 18} fill={i === 3 ? p.accent : p.ink} opacity={i === 3 ? 1 : 0.35 + i * 0.15} />)}
      <line x1="180" y1="32" x2="180" y2="6" stroke={p.ink} strokeWidth="3" />
      <path d="M180 6 L204 13 L180 20 Z" fill={p.accent} />
    </g>
  ),
  learn: (p) => (
    <g>
      <Ground p={p} />
      <rect x="40" y="18" width="130" height="74" rx="6" fill={p.ink} />
      <path d="M56 70 L80 50 L100 60 L128 36 L152 46" fill="none" stroke={p.accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="56" y="30" width="44" height="6" rx="3" fill={p.light} opacity="0.8" />
      <circle cx="196" cy="56" r="12" fill={p.accent} />
      <path d="M178 104 C178 82 214 82 214 104 Z" fill={p.accent} />
    </g>
  ),
  stage: (p) => (
    <g>
      <rect x="20" y="78" width="200" height="12" fill={p.ink} />
      <path d="M30 10 H210 V22 C180 30 60 30 30 22 Z" fill={p.accent} />
      <rect x="104" y="58" width="32" height="20" rx="3" fill={p.light} />
      <circle cx="120" cy="40" r="9" fill={p.ink} />
      <path d="M108 58 C108 48 132 48 132 58 Z" fill={p.ink} />
      {[44, 70, 96, 144, 170, 196].map((x) => <g key={x}><circle cx={x} cy="102" r="7" fill={p.ink} opacity="0.55" /><path d={`M${x - 10} 120 C${x - 10} 108 ${x + 10} 108 ${x + 10} 120 Z`} fill={p.ink} opacity="0.55" /></g>)}
    </g>
  ),
  expo: (p) => (
    <g>
      <Ground p={p} />
      {[30, 94, 158].map((x, i) => (
        <g key={x}>
          <rect x={x} y="34" width="54" height="70" fill={p.light} stroke={p.ink} strokeWidth="2" />
          <rect x={x} y="24" width="54" height="16" fill={i === 1 ? p.accent : p.ink} opacity={i === 1 ? 1 : 0.7} />
          <rect x={x + 10} y="62" width="34" height="22" rx="2" fill={p.ink} opacity="0.25" />
        </g>
      ))}
    </g>
  ),
  screen: (p) => (
    <g>
      <rect x="44" y="14" width="152" height="84" rx="8" fill={p.ink} />
      <rect x="54" y="24" width="64" height="64" rx="4" fill={p.accent} />
      <circle cx="86" cy="48" r="10" fill={p.light} />
      <path d="M68 88 C68 70 104 70 104 88 Z" fill={p.light} />
      {[24, 46, 68].map((y) => <rect key={y} x="128" y={y} width="58" height="16" rx="3" fill={p.light} opacity="0.35" />)}
      <rect x="100" y="98" width="40" height="8" fill={p.ink} />
      <rect x="84" y="106" width="72" height="6" rx="3" fill={p.ink} />
    </g>
  ),
  people: (p) => (
    <g>
      <Ground p={p} />
      {[[60, p.ink], [100, p.accent], [140, p.ink], [180, p.accent]].map(([x, c], i) => (
        <g key={x} opacity={i % 2 ? 1 : 0.8}><circle cx={x} cy={44 + (i % 2) * 6} r="14" fill={c} /><path d={`M${x - 22} 104 C${x - 22} ${70 + (i % 2) * 6} ${x + 22} ${70 + (i % 2) * 6} ${x + 22} 104 Z`} fill={c} /></g>
      ))}
      <path d="M96 20 h48 a6 6 0 0 1 6 6 v12 a6 6 0 0 1 -6 6 h-20 l-8 8 v-8 h-20 a6 6 0 0 1 -6 -6 v-12 a6 6 0 0 1 6 -6z" fill={p.light} stroke={p.ink} strokeWidth="2" />
    </g>
  ),
  pitch: (p) => (
    <g>
      <Ground p={p} />
      <path d="M96 104 L104 64 H136 L144 104 Z" fill={p.ink} />
      <rect x="98" y="56" width="44" height="10" rx="3" fill={p.accent} />
      <line x1="120" y1="56" x2="120" y2="36" stroke={p.ink} strokeWidth="3" />
      <rect x="114" y="22" width="12" height="18" rx="6" fill={p.accent} />
      <path d="M160 76 L182 52 L196 62 L222 30" fill="none" stroke={p.accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="18" y="40" width="58" height="40" rx="4" fill={p.light} stroke={p.ink} strokeWidth="2" />
      {[50, 60, 70].map((y, i) => <rect key={y} x="26" y={y} width={14 + i * 12} height="5" rx="2.5" fill={p.ink} opacity="0.35" />)}
    </g>
  ),
  handshake: (p) => (
    <g>
      <Ground p={p} />
      <path d="M20 62 L70 52 L112 70 L96 84 L64 72" fill={p.ink} />
      <path d="M220 62 L170 52 L118 66 L140 88 L176 74" fill={p.accent} />
      <path d="M96 84 C104 92 114 92 122 86 L140 88 C130 100 110 104 96 96 Z" fill={p.light} stroke={p.ink} strokeWidth="2" />
      <rect x="92" y="14" width="56" height="30" rx="4" fill={p.light} stroke={p.ink} strokeWidth="2" />
      <path d="M104 30 L114 38 L136 22" fill="none" stroke={p.accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  customers: (p) => (
    <g>
      <Ground p={p} />
      {[[40, 50, 48], [96, 30, 56], [160, 60, 44]].map(([x, y, w], i) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={104 - y} fill={i === 1 ? p.accent : p.ink} opacity={i === 1 ? 1 : 0.7} />
          {Array.from({ length: Math.floor((104 - y - 12) / 14) }, (_, r) => <rect key={r} x={x + 8} y={y + 8 + r * 14} width={w - 16} height="6" fill={p.light} opacity="0.5" />)}
        </g>
      ))}
      <circle cx="206" cy="30" r="14" fill={p.light} stroke={p.accent} strokeWidth="3" />
      <path d="M200 30 L205 35 L213 25" fill="none" stroke={p.accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  venture: (p) => (
    <g>
      <Ground p={p} />
      <path d="M120 10 C140 24 146 52 138 80 H102 C94 52 100 24 120 10 Z" fill={p.light} stroke={p.ink} strokeWidth="2" />
      <circle cx="120" cy="44" r="9" fill={p.accent} />
      <path d="M102 68 L86 88 L102 84 Z M138 68 L154 88 L138 84 Z" fill={p.accent} />
      <path d="M110 82 C110 96 120 104 120 104 C120 104 130 96 130 82 Z" fill={p.accent} opacity="0.7" />
    </g>
  ),
  calendar: (p) => (
    <g>
      <rect x="64" y="18" width="112" height="92" rx="8" fill={p.light} stroke={p.ink} strokeWidth="2" />
      <rect x="64" y="18" width="112" height="22" rx="8" fill={p.accent} />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => <rect key={`${r}${c}`} x={74 + c * 19} y={50 + r * 14} width="12" height="8" rx="2" fill={r === 1 && c === 2 ? p.accent : p.ink} opacity={r === 1 && c === 2 ? 1 : 0.2} />))}
    </g>
  ),
};

export function Scene({ kind = "document", tone = "light", accent, style, label }) {
  const a = accent || KIND_COLOUR[kind] || ACCENTS.copper;
  const p = tone === "dark"
    ? { ink: BRAND.merino, light: "rgba(242,240,230,0.16)", accent: a === ACCENTS.copper ? BRAND.earth : a, soft: "rgba(242,240,230,0.08)" }
    : { ink: BRAND.birch, light: "#FFFFFF", accent: a, soft: tint(a, 0.14) };
  const draw = SCENES[kind] || SCENES.document;
  return (
    <svg viewBox="0 0 240 120" style={{ display: "block", width: "100%", height: "100%", ...style }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {draw(p)}
    </svg>
  );
}

/** The tinted picture band at the top of a card, with an optional chip on the left and a date tile on the right. */
export function CardArt({ kind, height = 120, chip, date, accent }) {
  const a = accent || KIND_COLOUR[kind] || ACCENTS.copper;
  return (
    <div style={{ position: "relative", height, background: tint(a, 0.13), overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: "14px 22% 0" }}><Scene kind={kind} accent={a} /></div>
      {chip && <span style={{ position: "absolute", left: 12, top: 12, fontSize: 12, fontWeight: 600, color: "#FFFFFF", background: a, borderRadius: RADIUS.pill, padding: "3px 10px", fontFamily: FONT.body }}>{chip}</span>}
      {date && <DateTile iso={date} style={{ position: "absolute", right: 12, top: 12 }} />}
    </div>
  );
}

export function DateTile({ iso, style }) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return (
    <span style={{ display: "grid", justifyItems: "center", minWidth: 46, background: "#FFFFFF", borderRadius: 10, padding: "4px 8px", boxShadow: SHADOW.raised, fontFamily: FONT.body, ...style }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: STATUS.bad, textTransform: "uppercase", letterSpacing: "0.04em" }}>{d.toLocaleDateString("en-ZA", { month: "short", timeZone: "Africa/Johannesburg" })}</span>
      <span style={{ fontSize: 20, fontWeight: 700, color: INK.ink, lineHeight: 1.1 }}>{d.toLocaleDateString("en-ZA", { day: "numeric", timeZone: "Africa/Johannesburg" })}</span>
    </span>
  );
}

/**
 * The banner at the top of each Opportunities page: one big line, one short line, a few numbers as tiles, and a
 * picture of what the page is about. Children sit under the line (buttons).
 */
export function PageHero({ title, line, kind = "document", stats = [], children, accent }) {
  return (
    <section style={{ position: "relative", overflow: "hidden", background: BRAND.birch, color: "#FFFFFF", borderRadius: 18, padding: "28px 30px", display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
      <svg aria-hidden="true" viewBox="0 0 200 200" style={{ position: "absolute", right: -60, top: -70, width: 260, height: 260, opacity: 0.12 }}>
        {[90, 64, 38].map((r) => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={BRAND.merino} strokeWidth="1.5" />)}
      </svg>
      <div style={{ flex: "999 1 380px", minWidth: 0, display: "grid", gap: 14, position: "relative" }}>
        <div style={{ display: "grid", gap: 6 }}>
          <h1 style={{ ...TYPE.display, fontSize: 34, margin: 0, color: "#FFFFFF" }}>{title}</h1>
          {line && <p style={{ ...TYPE.body, fontSize: 16, margin: 0, color: BRAND.greyGoose, maxWidth: 560 }}>{line}</p>}
        </div>
        {stats.length > 0 && (
          <div className="big-rise-2" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {stats.map((s) => (
              <div key={s.label} style={{ background: "rgba(242,240,230,0.08)", border: "1px solid rgba(242,240,230,0.14)", borderRadius: 12, padding: "10px 14px", minWidth: 96 }}>
                <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1, color: s.colour || "#FFFFFF" }}>{s.n}</div>
                <div style={{ fontSize: 12, color: BRAND.greyGoose }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}
        {children && <div className="big-rise-3" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>{children}</div>}
      </div>
      <div className="big-hero-art" style={{ flex: "1 1 220px", maxWidth: 320, height: 160, position: "relative" }}><Scene kind={kind} tone="dark" accent={accent} /></div>
    </section>
  );
}

// ---------- Numbers as graphics ----------
const LEVEL = { Strong: 3, Good: 2, "Worth a look": 1, Low: 1, Unknown: 0 };
/** Three-bar meter for a word-based rating. */
export function Signal({ word, colour = STATUS.good, label }) {
  const lvl = LEVEL[word] ?? 0;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }} aria-label={label ? `${label}: ${word}` : word}>
      <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "flex-end", gap: 3, height: 18 }}>
        {[1, 2, 3].map((i) => <span key={i} style={{ width: 6, height: 6 + i * 4, borderRadius: 2, background: i <= lvl ? colour : INK.line }} />)}
      </span>
      <strong style={{ fontSize: 13, color: lvl ? colour : INK.muted }}>{word}</strong>
    </span>
  );
}

/** A progress ring, for real fractions only (documents ready, steps done). */
export function Ring({ value = 0, total = 1, size = 56, colour = STATUS.good, label, centre }) {
  const r = (size - 8) / 2;
  const len = 2 * Math.PI * r;
  const share = total ? Math.max(0, Math.min(1, value / total)) : 0;
  return (
    <span style={{ position: "relative", display: "inline-grid", placeItems: "center", width: size, height: size, flexShrink: 0 }} role="img" aria-label={label || `${value} of ${total}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK.line} strokeWidth="6" />
        <circle className="big-ring-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth="6" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - share)} style={{ "--big-ring-len": len }} />
      </svg>
      <span style={{ fontSize: size > 60 ? 16 : 13, fontWeight: 700, color: INK.ink, fontFamily: FONT.body }}>{centre ?? `${value}/${total}`}</span>
    </span>
  );
}

/** Time left before a date, as a bar that empties. Red under a week, amber under three weeks. */
export function DaysBar({ days, span = 60, label = "left" }) {
  if (days == null) return <span style={{ fontSize: 12, color: INK.muted }}>No closing date</span>;
  const closed = days < 0;
  const colour = closed ? INK.muted : days <= 7 ? STATUS.bad : days <= 21 ? STATUS.warn : STATUS.good;
  const share = closed ? 0 : Math.max(0.04, Math.min(1, days / span));
  return (
    <span style={{ display: "grid", gap: 4, minWidth: 0 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: colour === STATUS.warn ? "#8A5300" : colour }}>{closed ? "Closed" : days === 0 ? "Closes today" : `${days} day${days === 1 ? "" : "s"} ${label}`}</span>
      <span aria-hidden="true" style={{ height: 6, background: INK.line, borderRadius: 3, overflow: "hidden" }}><span style={{ display: "block", height: 6, width: `${share * 100}%`, background: colour, borderRadius: 3 }} /></span>
    </span>
  );
}

/** A row of stages with the current one marked: used for bid and application pipelines. */
export function Steps({ steps, current }) {
  const at = Math.max(0, steps.indexOf(current));
  return (
    <ol aria-label="Progress" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", alignItems: "center", gap: 0, minWidth: 0 }}>
      {steps.map((s, i) => (
        <li key={s} style={{ display: "flex", alignItems: "center", flex: i < steps.length - 1 ? 1 : "0 0 auto", minWidth: 0 }} aria-current={i === at ? "step" : undefined}>
          <span title={s} style={{ width: 14, height: 14, borderRadius: "50%", flexShrink: 0, background: i <= at ? STATUS.good : "#FFFFFF", border: `2px solid ${i <= at ? STATUS.good : INK.line}` }} />
          {i < steps.length - 1 && <span aria-hidden="true" style={{ flex: 1, height: 3, background: i < at ? STATUS.good : INK.line, margin: "0 2px" }} />}
        </li>
      ))}
    </ol>
  );
}

/** Small icon tile used in empty states and tips. */
export function EmptyArt({ kind = "calendar", title, line, children }) {
  return (
    <section style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap", border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: "#FFFFFF", padding: 20 }}>
      <div style={{ flex: "0 0 180px", height: 100 }}><Scene kind={kind} /></div>
      <div style={{ flex: "999 1 280px", display: "grid", gap: 8 }}>
        <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{title}</h2>
        {line && <p style={{ ...TYPE.small, fontSize: 14, margin: 0 }}>{line}</p>}
        {children && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{children}</div>}
      </div>
    </section>
  );
}
