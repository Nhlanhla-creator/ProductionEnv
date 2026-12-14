/**
 * Placeholder cover marks for each venture: simple line drawings in the brand colours, no people.
 * Agreed 13 Dec 2026: these stand in until BIG approves real venture images and wordmarks.
 */
import React from "react";
import { ACCENTS, BRAND } from "../design/kit";

const tint = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

const LINE = { fill: "none", stroke: BRAND.birch, strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" };

// Trust and independence: a route between two points, with a shield.
const Mobility = ({ a }) => (
  <g>
    <path d="M40 120 C 110 120, 110 50, 180 50 S 250 95, 290 60" {...LINE} strokeDasharray="2 9" />
    <circle cx="40" cy="120" r="7" fill={a} />
    <path d="M290 34 c-9 0-15 7-15 15 0 12 15 25 15 25 s15-13 15-25 c0-8-6-15-15-15z" {...LINE} />
    <circle cx="290" cy="49" r="5" fill={a} />
    <path d="M166 70 l14-6 14 6 v12 c0 10-7 17-14 20 -7-3-14-10-14-20z" {...LINE} fill={tint(a, 0.18)} />
    <path d="M174 82 l5 5 9-10" {...LINE} />
  </g>
);

// Science and identity: flowing strands with a measured profile.
const StrandIQ = ({ a }) => (
  <g>
    {[0, 1, 2, 3, 4].map((i) => (
      <path key={i} d={`M${60 + i * 14} 140 C ${40 + i * 14} 100, ${110 + i * 14} 80, ${80 + i * 14} 24`} {...LINE} stroke={i === 2 ? a : BRAND.birch} strokeWidth={i === 2 ? 3 : 2} />
    ))}
    {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => <circle key={`${r}${c}`} cx={200 + c * 18} cy={50 + r * 18} r={r === 1 && c === 3 ? 5 : 2.5} fill={r === 1 && c === 3 ? a : BRAND.heatheredGrey} />))}
    <path d="M190 120 h100" {...LINE} strokeWidth="2" />
    <path d="M190 120 l25 -14 25 6 25 -20 25 8" {...LINE} stroke={a} />
  </g>
);

// Transformation: a mirror with a crown of arcs.
const CrownMirror = ({ a }) => (
  <g>
    <ellipse cx="160" cy="92" rx="44" ry="54" {...LINE} />
    <ellipse cx="160" cy="92" rx="33" ry="42" fill={tint(a, 0.15)} stroke="none" />
    <path d="M128 34 l10 -18 11 14 11 -18 11 18 11 -14 10 18" {...LINE} stroke={a} strokeWidth="3" />
    <path d="M140 70 q6 -16 20 -20 M138 84 q4 -8 10 -12" {...LINE} strokeWidth="2" stroke="#FFFFFF" />
    <path d="M70 60 l6 6 M76 60 l-6 6 M246 110 l8 8 M254 110 l-8 8" {...LINE} strokeWidth="2" stroke={a} />
  </g>
);

// Connection: two paths that keep pace and meet.
const FitnessBuddy = ({ a }) => (
  <g>
    <path d="M30 120 C 90 120, 120 70, 160 70" {...LINE} />
    <path d="M30 40 C 90 40, 120 70, 160 70" {...LINE} stroke={a} strokeWidth="3" />
    <path d="M160 70 H 290" {...LINE} />
    <path d="M160 76 H 290" {...LINE} stroke={a} strokeWidth="3" />
    <circle cx="160" cy="73" r="10" fill="#FFFFFF" stroke={BRAND.birch} strokeWidth="2.5" />
    {[200, 230, 260].map((x) => <path key={x} d={`M${x} 58 v-10`} {...LINE} strokeWidth="2" />)}
  </g>
);

// Attainable luxury: a chair and a pendant lamp on one floor line.
const InteriorDecor = ({ a }) => (
  <g>
    <path d="M40 136 H 280" {...LINE} />
    <path d="M110 136 V 92 h48 v44 M110 110 h48 M114 92 V 56 q20 -10 40 0 V 92" {...LINE} />
    <path d="M220 18 V 52" {...LINE} strokeWidth="2" />
    <path d="M200 70 q20 -26 40 0 z" {...LINE} fill={tint(a, 0.25)} />
    <path d="M196 100 h48 v36 M200 100 v36" {...LINE} strokeWidth="2" />
    <circle cx="220" cy="80" r="4" fill={a} />
  </g>
);

const MARKS = { mobility: Mobility, strandiq: StrandIQ, crownmirror: CrownMirror, fitnessbuddy: FitnessBuddy, interiordecor: InteriorDecor };

export function VentureCover({ v, height = 150, rounded = true }) {
  const a = ACCENTS[v.accent] || ACCENTS.teal;
  const Mark = MARKS[v.mark];
  return (
    <svg role="img" aria-label={`${v.name} cover`} viewBox="0 0 320 160" preserveAspectRatio="xMidYMid meet" style={{ display: "block", width: "100%", height, background: tint(a, 0.1), borderRadius: rounded ? "12px 12px 0 0" : 0 }}>
      <rect x="-200" y="-40" width="720" height="44" fill={a} />
      {Mark ? <Mark a={a} /> : <text x="160" y="90" textAnchor="middle" fontSize="28" fontWeight="600" fill={BRAND.birch}>{v.name}</text>}
    </svg>
  );
}

export const accentOf = (v) => ACCENTS[v.accent] || ACCENTS.teal;
