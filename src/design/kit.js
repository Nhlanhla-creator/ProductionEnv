/**
 * BIG Marketplace design kit: one set of colours, type and spacing for every section.
 *
 * Agreed 13 Dec 2026:
 * - The brand palette comes from the Brown Ivory brand book v3.0 (Old Copper, Earth, Birch, Merino, Heathered Grey,
 *   Grey Goose). It carries the corporate identity: dark surfaces, primary actions, links and warm backgrounds.
 * - The colour-wheel accents from the new Growth Suite add contrast for charts, tags and category marks, so screens
 *   are no longer all beige and brown. Green, amber and red are kept for status only.
 * - Neutrals are the Growth Suite greys, so text and lines read cleanly against white cards.
 * - Fonts: Neue Haas Grotesk Text Pro for headings (licensed; used when installed, Inter otherwise) and Inter for
 *   body text, loaded in public/index.html.
 * - Old sand, beige, yellow and navy values are banned; `node scripts/check-colours.mjs <files>` reports them.
 */

// Brand book v3.0, page 15.
export const BRAND = {
  oldCopper: "#754A2D",
  earth: "#9E6E3C",
  birch: "#372C27",
  merino: "#F2F0E6",
  heatheredGrey: "#BCAE9C",
  greyGoose: "#D3D2CE",
};

// Neutrals and surfaces.
export const INK = {
  ink: "#1C1C1C", // headings and key numbers
  body: "#424242", // body text
  muted: "#6B6B6B", // secondary text; passes AA on white and on canvas
  line: "#E4E4E4", // borders and dividers
  canvas: "#F6F5F2", // page background, a cooler step from Merino
  card: "#FFFFFF",
  warm: BRAND.merino, // warm panels and highlighted rows
};

// Colour-wheel accents for charts, category marks and tags. Ordered so neighbours contrast.
export const ACCENTS = {
  teal: "#2A8077",
  sienna: "#8C4A2F",
  violet: "#5E5A8C",
  olive: "#5E7D45",
  petrol: "#2F7A8C",
  copper: "#B0683A",
  plum: "#7E4F7A",
  sage: "#5F8A64",
  slate: "#546E7A",
  wine: "#7D3C52",
};
export const CHART_SERIES = Object.values(ACCENTS);

// Status colours: meaning only, never decoration.
export const STATUS = {
  good: "#2E7D5B",
  goodSoft: "#E6F3EC",
  warn: "#B86E00",
  warnSoft: "#FFF1DC",
  bad: "#C2352B",
  badSoft: "#FBE9E7",
  info: "#2F7A8C",
  infoSoft: "#E3F1F4",
};

// Roles: what each colour is for.
export const ROLE = {
  surfaceDark: BRAND.birch, // hero panels, primary buttons, dark bars
  action: BRAND.birch,
  actionHover: "#4A3B34",
  link: BRAND.oldCopper,
  accent: BRAND.earth, // thin rules, small highlights
  tagBg: "#F1EFEA",
  focus: ACCENTS.petrol,
};

export const FONT = {
  heading: "'Neue Haas Grotesk Text Pro', 'Neue Haas Grotesk Text', 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  body: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
};

// Type scale (px). Body 15, meta 12-13, line height 1.55.
export const TYPE = {
  display: { fontSize: 40, lineHeight: 1.1, fontWeight: 600, letterSpacing: "-0.02em", fontFamily: FONT.heading },
  h1: { fontSize: 30, lineHeight: 1.2, fontWeight: 600, letterSpacing: "-0.015em", fontFamily: FONT.heading },
  h2: { fontSize: 22, lineHeight: 1.25, fontWeight: 600, letterSpacing: "-0.01em", fontFamily: FONT.heading },
  h3: { fontSize: 18, lineHeight: 1.3, fontWeight: 600, fontFamily: FONT.heading },
  body: { fontSize: 15, lineHeight: 1.55, fontWeight: 400, fontFamily: FONT.body },
  small: { fontSize: 13, lineHeight: 1.5, fontWeight: 400, fontFamily: FONT.body },
  meta: { fontSize: 12, lineHeight: 1.45, fontWeight: 500, fontFamily: FONT.body },
};

export const SPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
export const RADIUS = { control: 8, card: 12, pill: 999 };
export const SHADOW = { card: "0 1px 2px rgba(28, 28, 28, 0.06)", raised: "0 6px 20px rgba(28, 28, 28, 0.08)" };

// Old values to remove as each section is restyled. Lower case, no shorthand.
export const BANNED = [
  "#e6d7c3", "#faf7f2", "#c8b6a6", "#a67c52", "#a89482", "#f5f0e1", "#f1e297", "#f5f2f0", "#d7ccc8", "#efebe9",
  "#000080", "#1a237e", "#0d47a1", "#283593", "#ffeb3b", "#fff59d", "#fdd835",
];

// Common control styles built from the tokens.
export const ui = {
  button: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, border: `1px solid ${INK.line}`, background: INK.card, color: INK.ink, borderRadius: RADIUS.control, padding: "9px 16px", fontSize: 14, fontWeight: 600, fontFamily: FONT.body, cursor: "pointer", textDecoration: "none", lineHeight: 1.2 },
  primary: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, border: `1px solid ${ROLE.action}`, background: ROLE.action, color: "#FFFFFF", borderRadius: RADIUS.control, padding: "9px 16px", fontSize: 14, fontWeight: 600, fontFamily: FONT.body, cursor: "pointer", textDecoration: "none", lineHeight: 1.2 },
  quiet: { display: "inline-flex", alignItems: "center", gap: 6, border: "none", background: "none", color: ROLE.link, padding: 0, fontSize: 14, fontWeight: 600, fontFamily: FONT.body, cursor: "pointer", textDecoration: "none" },
  field: { border: `1px solid ${INK.line}`, borderRadius: RADIUS.control, padding: "9px 11px", fontSize: 14, fontFamily: FONT.body, background: INK.card, color: INK.ink, width: "100%", boxSizing: "border-box" },
  card: { border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: INK.card, boxShadow: SHADOW.card },
  label: { display: "grid", gap: 6, fontSize: 13, fontWeight: 600, color: INK.ink, fontFamily: FONT.body },
};

// Shared focus ring and reduced-motion rule, injected once per page that uses the kit.
export const KIT_CSS = `
.big-kit :focus-visible { outline: 2px solid ${ROLE.focus}; outline-offset: 2px; }
.big-kit button:disabled { cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .big-kit * { transition: none !important; animation: none !important; } }
`;
