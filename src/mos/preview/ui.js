/**
 * Visual building blocks for the MOS ERP preview.
 * Palette: shale ink and cool canvas for a site-office feel, BIG brown for brand,
 * hi-vis amber as the one strong accent (attention, the current step).
 */
import React from "react";
import {
  Compass, HeartPulse, Gauge, TrendingUp, GraduationCap, Truck, Wrench, ShieldCheck, Users, Coins,
  Handshake, Package, Pickaxe, Drill, Construction, Car, Building2, ArrowUpRight, ArrowDownRight, Minus,
  CircleCheck, CircleDashed, Circle, TriangleAlert, ExternalLink, Settings, Leaf, Scale, Server, LayoutGrid, ListChecks,
} from "lucide-react";
import { ACTIONS, BENCHMARKS, benchName } from "./data";

export const T = {
  // Brand: chocolate browns, cream-white, neutral greys and near-black. No beige.
  ink: "#1C1C1C", body: "#424242", muted: "#757575", line: "#E4E4E4", canvas: "#F3F3F3", card: "#FFFFFF",
  brand: "#5D4037", hivis: "#9E9E9E", hivisSoft: "#F5F5F5", cream: "#FCFBF8", creamDeep: "#F1F1F1",
  good: "#2E7D5B", goodSoft: "#E6F3EC", bad: "#C2352B", badSoft: "#FBE9E7", warn: "#B86E00", warnSoft: "#FFF1DC",
  shale: "#3E2723", shale2: "#5D4037",
};

// Accent colours chosen round the colour wheel from the chocolate-brown anchor (hue about 15°):
// analogous sienna and copper, complementary teal and petrol, triadic sage and violet, plus plum and wine.
// Muted to the same depth as the browns. No yellow, beige or navy.
export const PALETTE = {
  sienna: "#8C4A2F", copper: "#B0683A", olive: "#5E7D45", sage: "#5F8A64", teal: "#2A8077",
  petrol: "#2F7A8C", slate: "#546E7A", violet: "#5E5A8C", plum: "#7E4F7A", wine: "#7D3C52",
};
export const SERIES = [PALETTE.teal, PALETTE.copper, PALETTE.violet, PALETTE.sage, PALETTE.plum, PALETTE.petrol, PALETTE.sienna, PALETTE.wine];
export const tint = (hex, a = "1A") => `${hex}${a}`;

export const ICONS = {
  compass: Compass, heart: HeartPulse, gauge: Gauge, trending: TrendingUp, cap: GraduationCap,
  truck: Truck, wrench: Wrench, shield: ShieldCheck, users: Users, coins: Coins, handshake: Handshake, package: Package,
  excavator: Pickaxe, drill: Drill, dozer: Construction, ldv: Car, building: Building2, settings: Settings, leaf: Leaf, scale: Scale, server: Server, grid: LayoutGrid, list: ListChecks,
};
export const Icon = ({ name, size = 18, color, strokeWidth = 2 }) => {
  const C = ICONS[name] || Circle;
  return <C size={size} color={color} strokeWidth={strokeWidth} aria-hidden="true" />;
};

export const STATUS = {
  red: { fg: T.bad, bg: T.badSoft, label: "Off plan" },
  amber: { fg: T.warn, bg: T.warnSoft, label: "Watch" },
  green: { fg: T.good, bg: T.goodSoft, label: "On plan" },
};

export function statusOfKpi(k) {
  const good = k.better === "up" ? k.actual >= k.plan : k.actual <= k.plan;
  if (good) return "green";
  const gap = Math.abs(k.actual - k.plan) / (Math.abs(k.plan) || 1);
  return k.plan === 0 || gap > 0.05 ? "red" : "amber";
}

export function fmt(v, unit) {
  const n = typeof v === "number" && Math.abs(v) >= 1000 ? v.toLocaleString("en-ZA") : v;
  if (unit === "%") return `${n}%`;
  if (unit === "R/t") return `R${n}/t`;
  if (unit === "t") return `${n} t`;
  return unit ? `${n} ${unit}` : `${n}`;
}
export const rands = (v) => (v >= 1e6 ? `R${(v / 1e6).toFixed(1)}m` : `R${Math.round(v / 1000)}k`);

// Accent for a section: the same title always gets the same colour from the wheel.
const ACCENTS = ["#2A8077", "#B0683A", "#5E5A8C", "#2F7A8C", "#7E4F7A", "#5F8A64", "#8C4A2F", "#7D3C52"];
export const accentFor = (text) => { const t = typeof text === "string" ? text : ""; let h = 0; for (let i = 0; i < t.length; i += 1) h = (h * 31 + t.charCodeAt(i)) % 9973; return ACCENTS[h % ACCENTS.length]; };

export const CardTitle = React.createContext("");
export function Card({ title, aside, children, style, pad = 18, accent }) {
  const a = accent || accentFor(title);
  return (
    <section style={{ background: T.card, border: `1px solid ${T.line}`, borderRadius: 14, boxShadow: "0 1px 3px rgba(28,28,28,0.07)", minWidth: 0, overflow: "hidden", ...style }}>
      {(title || aside) && (
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: `11px ${pad}px`, background: `${a}12`, borderBottom: `2px solid ${a}40` }}>
          {title && <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: T.shale, display: "flex", alignItems: "center", gap: 9 }}>
            <span aria-hidden="true" style={{ width: 5, height: 18, borderRadius: 2, background: a, flexShrink: 0 }} />{title}</h3>}
          {aside && <div style={{ fontSize: 12, color: T.muted, textAlign: "right" }}>{aside}</div>}
        </header>
      )}
      <div style={{ padding: pad }}><CardTitle.Provider value={typeof title === "string" ? title : ""}>{children}</CardTitle.Provider></div>
    </section>
  );
}

/** KPI card (stat tile): one number that matters, with its context, trend and a link to the detail. */
export function StatCard({ icon: I, color = T.brand, label, value, unit, delta, good, spark, onClick }) {
  const tone = good === true ? [T.good, T.goodSoft] : good === false ? [T.bad, T.badSoft] : [T.body, "#F0F0F0"];
  return (
    <button onClick={onClick} disabled={!onClick} style={{ all: "unset", cursor: onClick ? "pointer" : "default", display: "grid", gap: 8, background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: "14px 16px", boxShadow: "0 1px 3px rgba(28,28,28,0.07)", position: "relative", overflow: "hidden" }}>
      <span aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 4, background: color }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {I && <span style={{ width: 34, height: 34, borderRadius: 10, background: `${color}1F`, display: "grid", placeItems: "center", flexShrink: 0 }}><I size={18} color={color} aria-hidden="true" /></span>}
        <span style={{ fontSize: 13, fontWeight: 700, color: T.body, lineHeight: 1.25 }}>{label}</span>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
        <div style={{ whiteSpace: "nowrap" }}>
          <span style={{ fontSize: 30, fontWeight: 800, color: T.ink, letterSpacing: -0.6, fontVariantNumeric: "tabular-nums" }}>{value}</span>
          {unit && <span style={{ fontSize: 12, color: T.muted, marginLeft: 5 }}>{unit}</span>}
        </div>
        {spark && <Sparkline data={spark} color={color} width={70} height={26} />}
      </div>
      {delta && <span style={{ justifySelf: "start", fontSize: 12, fontWeight: 600, color: tone[0], background: tone[1], borderRadius: 999, padding: "3px 9px" }}>{delta}</span>}
    </button>
  );
}

/** Full-width band that opens a group of sections on a long page. */
export function Banner({ title, sub, icon, color, aside }) {
  const a = accentFor(title);
  const bg = color || `linear-gradient(110deg, ${T.shale} 0%, ${T.shale} 55%, ${a} 140%)`;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, background: bg, color: "#fff", borderRadius: 12, padding: "12px 18px", marginTop: 6, borderLeft: color ? "none" : `6px solid ${a}` }}>
      {icon && <span style={{ width: 32, height: 32, borderRadius: 9, background: color ? "rgba(255,255,255,0.16)" : a, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={icon} size={17} color="#fff" /></span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, letterSpacing: -0.2 }}>{title}</h2>
        {sub && <div style={{ fontSize: 13, color: "rgba(255,255,255,0.78)", marginTop: 2 }}>{sub}</div>}
      </div>
      {aside}
    </div>
  );
}

export const Grid = ({ min = 220, gap = 16, children, style }) => (
  <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap, ...style }}>{children}</div>
);

export function Sparkline({ data, color = T.ink, width = 88, height = 26 }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - 3 - ((v - min) / span) * (height - 6)}`).join(" ");
  const last = pts.split(" ").pop().split(",");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} />
    </svg>
  );
}

export function KpiCard({ k, onClick }) {
  if (!k) return null;
  const s = STATUS[statusOfKpi(k)];
  const trendUp = k.spark[k.spark.length - 1] >= k.spark[0];
  const TrendIcon = k.spark[k.spark.length - 1] === k.spark[0] ? Minus : trendUp ? ArrowUpRight : ArrowDownRight;
  return (
    <div onClick={onClick} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: "12px 14px", background: "#fff", position: "relative", overflow: "hidden", cursor: onClick ? "pointer" : "default" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: s.fg }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.3 }}>{k.label}</div>
        <span title={k.kind === "input" ? "Input KPI: a leading measure the team controls" : "Output KPI: a lagging result"}
          style={{ fontSize: 10, fontWeight: 700, color: k.kind === "input" ? T.shale : T.brand, background: k.kind === "input" ? "#EEEEEE" : "#EFEBE9", borderRadius: 6, padding: "2px 6px", whiteSpace: "nowrap" }}>
          {k.kind === "input" ? "Input" : "Output"}
        </span>
      </div>
      <div style={{ fontSize: 24, fontWeight: 700, color: T.ink, fontVariantNumeric: "tabular-nums", letterSpacing: -0.3, whiteSpace: "nowrap", marginTop: 6 }}>{fmt(k.actual, k.unit)}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 2 }}>
        <div style={{ fontSize: 12, color: T.body, display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
          <TrendIcon size={13} color={s.fg} aria-hidden="true" /> plan {fmt(k.plan, k.unit)}
        </div>
        <Sparkline data={k.spark} color={s.fg} width={72} height={22} />
      </div>
      {BENCHMARKS[k.id] && (
        <div title={BENCHMARKS[k.id].map((b) => `${benchName(b)}: ${b.source}`).join("\n")}
          style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", marginTop: 6, paddingTop: 6, borderTop: `1px dashed ${T.line}`, fontSize: 11, color: T.muted }}>
          {BENCHMARKS[k.id].map((b) => <span key={b.type} style={{ whiteSpace: "nowrap" }}>{benchName(b)} <strong style={{ color: T.body }}>{fmt(b.value, k.unit)}</strong></span>)}
        </div>
      )}
    </div>
  );
}

export function StatusDot({ status, size = 9 }) {
  const c = STATUS[status]?.fg || T.muted;
  return <span style={{ display: "inline-block", width: size, height: size, borderRadius: "50%", background: c, flexShrink: 0 }} />;
}

export function Pill({ children, color = T.body, bg = "#F2F2F2", style }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color, background: bg, borderRadius: 999, padding: "3px 10px", whiteSpace: "nowrap", ...style }}>{children}</span>;
}

export function ModuleTag({ module }) {
  if (!module) return <Pill>Whole company</Pill>;
  return (
    <Pill color={module.color} bg={`${module.color}18`}>
      <Icon name={module.icon} size={12} color={module.color} /> {module.label}
    </Pill>
  );
}

export function Progress({ value, color = T.good, height = 8 }) {
  return (
    <div style={{ background: "#EEEEEE", borderRadius: 99, height, overflow: "hidden" }}>
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color, height: "100%", borderRadius: 99 }} />
    </div>
  );
}

/** Half-ring gauge for scores out of 100. */
export function ScoreGauge({ score, baseline, size = 200 }) {
  const r = size / 2 - 14, cx = size / 2, cy = size / 2 + 6;
  const arc = (v) => {
    const a = Math.PI * (1 - v / 100);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  };
  const [ex, ey] = arc(score);
  const [bx, by] = arc(baseline);
  const color = score >= 75 ? T.good : score >= 50 ? T.warn : T.bad;
  return (
    <svg width={size} height={size / 2 + 34} viewBox={`0 0 ${size} ${size / 2 + 34}`} role="img" aria-label={`Health score ${score} out of 100`}>
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="#EEEEEE" strokeWidth="16" strokeLinecap="round" />
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${ex} ${ey}`} fill="none" stroke={color} strokeWidth="16" strokeLinecap="round" />
      <circle cx={bx} cy={by} r="5" fill="#fff" stroke={T.muted} strokeWidth="2" />
      <text x={cx} y={cy - 12} textAnchor="middle" fontSize="40" fontWeight="700" fill={T.ink}>{score}</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="12" fill={T.muted}>out of 100 · baseline {baseline}</text>
    </svg>
  );
}

// The preview's "today" (week 50 of the sample data). Action dates like "18 Dec" fall between July 2026 and June 2027.
export const PREVIEW_TODAY = new Date(2026, 11, 11);
const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const actionDate = (s) => { const m = String(s || "").match(/(\d{1,2})\s+([A-Z][a-z]{2})/); if (!m) return null; const mo = MON3.indexOf(m[2]); return mo < 0 ? null : new Date(mo >= 6 ? 2026 : 2027, mo, +m[1]); };
// The sample actions belong to the sample week. Actions people add are judged against the real date.
const SAMPLE_ACTIONS = new Set(ACTIONS.map((a) => a.id));
export const todayFor = (a) => { if (SAMPLE_ACTIONS.has(a.id)) return PREVIEW_TODAY; const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const actionDue = (a) => (a.dueISO ? new Date(`${a.dueISO}T00:00:00`) : actionDate(a.due));
/** Status from the dates: overdue is judged on the current due date; a moved action says so. */
export function actionState(a) {
  if (a.status === "done") return "done";
  const day = (iso, text) => (iso ? new Date(`${iso}T00:00:00`) : actionDate(text));
  const due = day(a.dueISO, a.due), orig = day(a.originalISO, a.original), today = todayFor(a);
  if (due && due < today) return "overdue";
  if (a.slips > 0) return orig && orig < today ? "missed" : "rescheduled";
  return a.status === "at_risk" ? "at_risk" : a.status === "overdue" ? "overdue" : "open";
}
export function ActionStatus({ a }) {
  const map = {
    done: { icon: CircleCheck, c: T.good, t: "Closed with evidence" },
    open: { icon: CircleDashed, c: T.body, t: "Open" },
    at_risk: { icon: TriangleAlert, c: T.warn, t: "At risk" },
    overdue: { icon: TriangleAlert, c: T.bad, t: "Overdue" },
    missed: { icon: TriangleAlert, c: T.warn, t: "Rescheduled: missed original date" },
    rescheduled: { icon: CircleDashed, c: T.warn, t: "Rescheduled" },
  }[actionState(a)];
  if (a.status === "done" && !a.evidence) Object.assign(map, { t: "Closed, no evidence", c: T.warn });
  const I = map.icon;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: map.c, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}><I size={15} aria-hidden="true" />{map.t}</span>;
}

/** Links to the existing Growth Suite screens a page builds on. */
export function BuildsOn({ items, go }) {
  if (!items?.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: "0 0 18px", fontSize: 12, color: T.muted }}>
      <span>Builds on Growth tools:</span>
      {items.map(([label, route]) => (
        <button key={label} onClick={() => go(route, null, true)} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.body, borderRadius: 999, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>
          {label} <ExternalLink size={11} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

// Headers carry their own background and colour: the app's global CSS styles every thead.
export const th = { textAlign: "left", fontSize: 12, fontWeight: 700, color: T.brand, background: T.creamDeep, padding: "9px 10px", borderBottom: `1px solid ${T.line}`, whiteSpace: "nowrap" };
export const td = { padding: "10px", borderBottom: `1px solid ${T.line}`, fontSize: 13, color: T.body, verticalAlign: "middle" };

/** Open-pit benches with a haul truck: the hero illustration. */
export function PitIllustration({ width = 420, height = 150 }) {
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="mosBench" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#6D4C41" /><stop offset="1" stopColor="#3E2723" />
        </linearGradient>
      </defs>
      <path d={`M0 ${height} L0 40 L70 40 L90 62 L160 62 L180 84 L250 84 L270 106 L330 106 L350 128 L${width} 128 L${width} ${height} Z`} fill="url(#mosBench)" opacity="0.9" />
      <path d="M0 40 L70 40 L90 62 L160 62 L180 84 L250 84 L270 106 L330 106 L350 128 L420 128" fill="none" stroke="#E0E0E0" strokeWidth="2" strokeDasharray="5 6" opacity="0.8" />
      <g transform="translate(186 58)">
        <rect x="0" y="6" width="40" height="15" rx="2" fill="#E0E0E0" />
        <path d="M40 9 L52 9 L56 16 L56 21 L40 21 Z" fill="#8A8A8A" />
        <rect x="43" y="11" width="8" height="5" fill="#3E2723" />
        <circle cx="10" cy="24" r="5" fill="#1C1C1C" /><circle cx="46" cy="24" r="5" fill="#1C1C1C" />
        <circle cx="10" cy="24" r="2" fill="#9E9E9E" /><circle cx="46" cy="24" r="2" fill="#9E9E9E" />
      </g>
      <g transform="translate(60 18)" stroke="#E0E0E0" strokeWidth="2" fill="none">
        <path d="M0 22 L10 22 L10 10 L16 4 L26 10" /><path d="M26 10 L30 18 L22 20" />
      </g>
    </svg>
  );
}

export function ViewSwitch({ views, active, onPick }) {
  return (
    <div role="tablist" aria-label="Views" style={{ display: "inline-flex", gap: 4, padding: 4, background: "#F2F2F2", borderRadius: 12, flexWrap: "wrap" }}>
      {views.map((v) => {
        const on = v.id === active;
        return (
          <button key={v.id} role="tab" aria-selected={on} onClick={() => onPick(v.id)} style={{
            border: "none", cursor: "pointer", borderRadius: 9, padding: "7px 14px", fontSize: 13, fontWeight: 600,
            background: on ? T.shale : "transparent", color: on ? "#fff" : T.body,
          }}>{v.label}</button>
        );
      })}
    </div>
  );
}

// ─── Infographic helpers ──────────────────────────────────────────────────────
/** First number in a label such as "R2.68m", "5 380" or "12 of 14". */
export const numOf = (s) => { const m = String(s).replace(/(\d)\s(?=\d{3}\b)/g, "$1").match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
/** How much of the plan was achieved, whichever direction is better. ok tells us which side of the plan is good. */
// Pass `better` ("up" or "down") when known; otherwise the side of the plan is guessed from ok.
export const attainment = (actual, plan, ok, better) => {
  const a = numOf(actual), p = numOf(plan);
  if (!isFinite(a) || !isFinite(p) || !a || !p) return ok ? 100 : 0;
  if (better) return Math.round((better === "down" ? p / a : a / p) * 100);
  const higher = ok ? a >= p : a < p;
  return Math.round((higher ? a / p : p / a) * 100);
};
const attColor = (att, ok) => (ok || att >= 100 ? T.good : att >= 95 ? T.warn : T.bad);

/** Half-dial showing actual against plan, with the plan marked. */
export function PlanGauge({ label, actual, plan, ok, size = 132 }) {
  const att = attainment(actual, plan, ok); const c = attColor(att, ok);
  const w = size, h = size * 0.58, r = size / 2 - 10, cx = w / 2, cy = h - 4;
  const pt = (f) => [cx - r * Math.cos(Math.PI * f), cy - r * Math.sin(Math.PI * f)];
  const arc = (f0, f1) => { const [x0, y0] = pt(f0), [x1, y1] = pt(f1); return `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`; };
  const fill = Math.min(att, 120) / 120, planF = 100 / 120;
  const [tx0, ty0] = [cx - (r - 9) * Math.cos(Math.PI * planF), cy - (r - 9) * Math.sin(Math.PI * planF)], [tx1, ty1] = [cx - (r + 7) * Math.cos(Math.PI * planF), cy - (r + 7) * Math.sin(Math.PI * planF)];
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 2, background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: "12px 10px 10px" }}>
      <div style={{ fontSize: 12, color: T.body, fontWeight: 600, textAlign: "center", minHeight: 30, lineHeight: 1.25 }}>{label}</div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label}: ${actual} against a plan of ${plan}, ${att}% of plan`}>
        <path d={arc(0, 1)} fill="none" stroke="#EEE" strokeWidth="11" strokeLinecap="round" />
        {fill > 0 && <path d={arc(0, Math.max(fill, 0.01))} fill="none" stroke={c} strokeWidth="11" strokeLinecap="round" />}
        <line x1={tx0} y1={ty0} x2={tx1} y2={ty1} stroke={T.ink} strokeWidth="2.5" />
        <text x={cx} y={cy - 16} textAnchor="middle" fontSize="18" fontWeight="800" fill={T.ink}>{actual}</text>
        <text x={cx} y={cy - 2} textAnchor="middle" fontSize="10" fill={T.muted}>plan {plan}</text>
      </svg>
      <span style={{ fontSize: 11, fontWeight: 800, color: c, background: `${c}1A`, borderRadius: 999, padding: "2px 8px" }}>{att}% of plan</span>
    </div>
  );
}

/** A thin bar of actual against plan, with the plan line, for tables. */
export function PlanBar({ actual, plan, ok, better, width = 110 }) {
  const att = attainment(actual, plan, ok, better); const c = attColor(att, better ? att >= 100 : ok);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }} title={`${att}% of plan`}>
      <span style={{ position: "relative", width, height: 8, background: "#EEE", borderRadius: 4 }}>
        <span style={{ position: "absolute", left: 0, top: 0, height: 8, width: `${Math.min(att, 120) / 1.2}%`, background: c, borderRadius: 4 }} />
        <span style={{ position: "absolute", left: `${100 / 1.2}%`, top: -3, width: 2, height: 14, background: T.ink }} />
      </span>
      <span style={{ fontSize: 11, fontWeight: 800, color: c }}>{att}%</span>
    </span>
  );
}

/** A score out of 100 as a ring. */
export function ScoreRing({ value, color, size = 62, suffix = "" }) {
  const r = size / 2 - 6, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  const col = color || (v >= 75 ? T.good : v >= 50 ? T.warn : T.bad);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEE" strokeWidth="7" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size > 70 ? 16 : 13} fontWeight="800" fill={T.ink}>{value}{suffix}</text>
    </svg>
  );
}
